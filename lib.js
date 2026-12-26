export const categories = ['식비','카페','교통','쇼핑','생활','의료','운동','구독','문화','기타']
export const states = {confirmed:'확정', review:'확인 필요', suspected_duplicate:'중복 의심'}
export const pad = n => String(n).padStart(2,'0')
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
})
export function seoul(value) {
  const p = Object.fromEntries(clock.formatToParts(new Date(value)).map(x=>[x.type,x.value]))
  return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second
}
export function shift(month, delta) {
  const d = new Date(month+'-01T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth()+delta)
  return d.toISOString().slice(0,7)
}
export function bounds(month, count=1) {
  return [month,shift(month,count)].map(m=>m+'-01T00:00:00+09:00')
}
export const won = n => n.toLocaleString('ko-KR')+'원'
export function compact(n) {
  if(n == null) return ''
  const a = Math.abs(Number(n))
  const s = a<10000 ? a.toLocaleString('ko-KR') :
    a<100000 ? Math.round(a/1000)/10+'만' :
    a<99995000 ? Math.round(a/10000)+'만' : Math.round(a/1e7)/10+'억'
  return (n<0?'-':'')+s
}
export const valid = t => Number.isSafeInteger(t.amount) && t.amount!==0 && t.currency==='KRW'
const counted=t=>!t.deleted_at && t.status==='confirmed' && valid(t)
export function totals(rows) {
  let net=0n, refund=0n, count=0
  for(const t of rows) {
    if(!counted(t)) continue
    net+=BigInt(t.amount)
    if(t.amount<0) refund+=BigInt(t.amount)
    count++
  }
  return {net,refund,count}
}
function quote(value) {
  const s = String(value??'')
  return '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"'
}
export function csv(rows) {
  const lines=['거래 일시(서울),가맹점,금액,통화,카테고리,카드,메모,상태,출처']
  for(const t of rows) {
    if(t.deleted_at) continue
    lines.push([quote(seoul(t.occurred_at).replace('T',' ')), quote(t.merchant),
      Number.isSafeInteger(t.amount)?t.amount:'', ...[t.currency,t.category,t.card_name,
        t.memo,states[t.status],t.source].map(quote)].join(','))
  }
  return '\uFEFF'+lines.join('\r\n')+'\r\n'
}

export function comparisonRange(t) {
  const time=Date.parse(t.occurred_at)
  return [-120000,120000].map(n=>new Date(time+n).toISOString())
}
export async function bulkCandidates(db,pending) {
  const ready=[]
  for(const t of pending) {
    if(t.status!=='review'||t.deleted_at||!valid(t)||!t.merchant?.trim()||t.needs_edit||
      !Number.isFinite(Date.parse(t.occurred_at)))continue
    // Include confirmed rows, other months and other pending statuses.
    if(!(await db.rows(comparisonRange(t),false,t)).length)ready.push(t)
  }
  return ready
}
export const people=['혼자','2명','3명','4명','5명','6명','직접']
export const share=(full,n)=>Math.max(1,Math.round(full/n))
export function splitLabel(full,mine) {
  if(!full)return '혼자'
  return people.find((s,i)=>i&&parseInt(s)&&share(full,parseInt(s))===mine)||'직접'
}
export const isRefund=t=>t?.amount==null ? !!t?.is_refund : t.amount<0
export const resumedDate=(selected,previous,current)=>selected===previous?current:selected

export function dailyLimit(remaining,days) {
  return remaining>0n ? remaining/BigInt(days)/100n*100n : 0n
}
export function budgetStage(amount,spent) {
  return spent>amount?'over':spent*5n>=amount*4n?'warn':'normal'
}
function monthLength(month) {
  return new Date(Date.parse(shift(month,1)+'-01T00:00:00Z')-1).getUTCDate()
}
export function fishCount(amount,rows,today) {
  const month=today.slice(0,7), last=monthLength(month)
  const daily=Array(last+1).fill(0n)
  for(const t of rows) {
    if(!counted(t))continue
    const date=seoul(t.occurred_at)
    if(date.slice(0,7)===month)daily[Number(date.slice(8,10))]+=BigInt(t.amount)
  }
  let remaining=BigInt(amount), fish=0
  const day=Number(today.slice(8,10))
  for(let d=1;d<day;d++){
    if(remaining>0n && daily[d]<=dailyLimit(remaining,last-d+1))fish++
    remaining-=daily[d]
  }
  return fish
}
export function budgetState(amount,net,today) {
  const budget=BigInt(amount), spent=BigInt(net)
  const last=monthLength(today.slice(0,7))
  const days=last-Number(today.slice(8))+1
  const remaining=budget-spent
  return {budget,spent,remaining,days,limit:dailyLimit(remaining,days),stage:budgetStage(budget,spent)}
}
