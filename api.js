import {SUPABASE_KEY, SUPABASE_URL} from './config.js'
export const endpoint = SUPABASE_URL.replace(/\/$/,'')+'/functions/v1/ingest'
const storageKey = 'ledger-session'
export async function pages(fetchPage) {
  const rows=[]
  for(;;) {
    const page=await fetchPage(rows.length,1000)
    rows.push(...page)
    // 조회 중 새 거래가 끼어들면 경계의 행이 두 번 올 수 있다.
    if(page.length<1000) return [...new Map(rows.map((r,i)=>[r?.id??i,r])).values()]
  }
}

export function backend(expired) {
  let session, timer, refreshing
  try { session=JSON.parse(localStorage.getItem(storageKey)) } catch {}
  function schedule(delay) {
    clearTimeout(timer)
    if(session) timer=setTimeout(()=>refresh().catch(()=>{}),
      delay ?? Math.max(1000, session.until-Date.now()-60000))
  }
  schedule()
  function save(data) {
    session=data ? {access:data.access_token, refresh:data.refresh_token, email:data.user.email,
      until:data.expires_at*1000 || Date.now()+data.expires_in*1000} : null
    try {
      if(session) localStorage.setItem(storageKey,JSON.stringify(session))
      else localStorage.removeItem(storageKey)
    } catch {}
    schedule()
  }
  async function request(path,method,body,token) {
    const headers={apikey:SUPABASE_KEY,'Content-Type':'application/json'}
    if(token) headers.Authorization='Bearer '+token
    if(method==='PATCH') headers.Prefer='return=representation'
    const res=await fetch(SUPABASE_URL+path,{method,headers,body:JSON.stringify(body),
      cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)})
    const data=await res.text()
    let result
    try { result=data?JSON.parse(data):null } catch { if(res.ok) throw Error() }
    if(!res.ok) throw Object.assign(Error(result?.msg||result?.message||result?.error_description||''),
      {status:res.status,reason:result?.error_code||result?.code})
    return result
  }
  function refresh() {
    if(refreshing) return refreshing
    const old=session
    if(!old) return Promise.reject(Error())
    refreshing=request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:old.refresh})
      .then(data=>{if(session===old) save(data)})
      .catch(e=>{
        if(session===old) {
          if([400,401,403].includes(e.status) && /refresh.token|session.not.found|session.expired|user.not.found|invalid.grant/i.test(e.reason+' '+e.message)) {
            save(null)
            expired(old.email)
          } else schedule(15000)
        }
        throw e
      }).finally(()=>{refreshing=null})
    return refreshing
  }
  async function authorized(path,method,body) {
    if(!session) throw Error()
    if(refreshing || session.until-Date.now()<60000) await refresh()
    const original=session
    const run=()=>request(path,method,body,session.access)
    try {return await run()} catch(e) {
      if(e.status!==401 || !session || original.email!==session.email) throw e
      if(session===original) await refresh()
      return run()
    }
  }
  const rest=(path,method='GET',body)=>authorized('/rest/v1/'+path,method,body)
  function list(table,params,order) {
    return pages((offset,limit)=>rest(table+'?'+new URLSearchParams([...params,['order',order],
      ['offset',offset],['limit',limit]])))
  }
  return {
    get email(){return session?.email},
    async login(email,password,signup) {
      const result=await request('/auth/v1/'+(signup?'signup':'token?grant_type=password'),'POST',{email,password})
      if(result.access_token) save(result)
      return !!result.access_token
    },
    async logout() {
      const token=session?.access
      save(null)
      if(token) {
        try {await request('/auth/v1/logout?scope=local','POST',undefined,token)}
        catch {return false}
      }
      return true
    },
    rows(range,flags=false,match) {
      const params=[['deleted_at','is.null']]
      if(range) params.push(['occurred_at','gte.'+range[0]],['occurred_at',(match?'lte.':'lt.')+range[1]])
      if(flags) params.push(['status','in.(review,suspected_duplicate)'])
      if(match) params.push(['amount','eq.'+match.amount],['id','neq.'+match.id],['currency','eq.KRW'])
      return list('transactions',params,'occurred_at.desc,id.desc')
    },
    logs(id) {
      return list('notification_log',[['select','raw'],['transaction_id','eq.'+id]],'received_at.desc,id.desc')
    },
    async write(id,values) {
      if(!id) return rest('transactions','POST',values)
      const result=await rest('transactions?id=eq.'+encodeURIComponent(id)+'&deleted_at='+
        (values.deleted_at===null?'not.is.null':'is.null'),'PATCH',values)
      if(!result.length) throw Error()
    },
    async budget() {
      const [row]=await rest('budgets?select=monthly_amount&limit=1')
      if(!row)return null
      if(!Number.isSafeInteger(row.monthly_amount)||row.monthly_amount<=0)throw Error()
      return row.monthly_amount
    },
    setBudget(amount) {return rest('rpc/set_monthly_budget','POST',{p_amount:amount})},
    async issued() {
      return (await rest('ingest_tokens?select=created_at&revoked_at=is.null&limit=1'))[0]?.created_at
    },
    async removeAccount() {
      await rest('rpc/delete_my_account','POST',{})
      save(null)
    },
    rotate(issue) {return rest('rpc/'+(issue?'issue':'revoke')+'_ingest_token','POST',{})}
  }
}
