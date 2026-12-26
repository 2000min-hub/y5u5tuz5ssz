import {mountBudget} from './budget.js'
import {backend} from './api.js'
import {preview} from './demo.js'
import {categories,states,pad,seoul,fishCount,budgetState,bounds,shift,won,compact,valid,totals,comparisonRange,bulkCandidates,isRefund,resumedDate,people,share,splitLabel} from './lib.js'
import {el,icon,btn,field,choices,badge,color,sheet,busy,toast,confirmAction} from './ui.js'
import {settings,login,initTheme} from './account.js'
import {currentSkin,showSkin,hideSkin,skinData,demoSkin,dress} from './skin.js'
import {mountPlayer,playerOn,playerWait,resetPlayer} from './mp3.js'

const params=new URLSearchParams(location.search)
const demo=['localhost','127.0.0.1'].includes(location.hostname) &&
  params.get('demo')==='1'
initTheme(demo)
if(demo)demoSkin()
const now=()=>demo?'2026-12-23T18:30:00':seoul(Date.now())
const today=()=>now().slice(0,10)
const main=document.querySelector('main'), header=document.querySelector('header'), nav=document.querySelector('nav')
const db=demo?preview(params.get('spent'),params.get('fish')):backend(email=>login(db,show,email))
const tabs=['홈','카테고리','확인','설정']
const weekdays='일월화수목금토'
const monthTitle=m=>m.slice(0,4)+'년 '+Number(m.slice(5))+'월'
const dayOfWeek=date=>new Date(date+'T00:00:00Z').getUTCDay()
const dayTitle=date=>Number(date.slice(5,7))+'월 '+Number(date.slice(8))+'일 ('+weekdays[dayOfWeek(date)]+')'
const money=n=>el('strong',n<0?'refund':'',won(n))
let tab=0, date=today(), month=date.slice(0,7), focusCategory='', filter='전체'
let lastToday=date, budget, disposeBudget, heroKey
const balanceKey=()=> 'ledger-balance:'+(demo?'demo:':'user:')+db.email+':'+month
function unmount() {
  disposeBudget?.()
  disposeBudget=null
  heroKey=null
  header.className=''
}
const currentHome=()=>tab===0&&month===today().slice(0,7)
let rows=[], pending=[], version=0, deferred=false, skinFailed=false
function show() {
  if(!db.email) {
    unmount()
    hideSkin(true)
    ++version
    tab=0;skinFailed=false
    date=today();month=date.slice(0,7);budget=null
    resetPlayer(true)
    dress(false,false)
    filter='전체';focusCategory=''
    document.querySelector('#toast').replaceChildren()
    rows=[];pending=[]
    header.replaceChildren();nav.replaceChildren();main.replaceChildren()
    document.body.className=''
    login(db,show)
  } else reload()
}
function go(i) {
  // 스킨을 못 열었어도 다른 탭에 다녀오면 다시 시도한다.
  if(i)skinFailed=false
  resetPlayer()
  tab=i
  filter='전체'
  focusCategory=''
  scrollTo(0,0)
  reload()
}
function navigate(m) {
  if(!/^\d{4}-\d\d$/.test(m)||m<'1000-01'||m>'9998-12') return
  month=m
  date=today().startsWith(m)?today():m+'-01'
  focusCategory=''
  scrollTo(0,0)
  reload()
}
function pickMonth() {
  const {d,body}=sheet('월 선택')
  const input=field('연도와 월',{type:'month',value:month,min:'1000-01',max:'9998-12',required:true,pattern:'[0-9]{4}-(0[1-9]|1[0-2])'})
  body.append(input,btn('선택',()=>{if(input.reportValidity()){d.close();navigate(input.value)}},'primary full'),
    btn('이번 달로 이동',()=>{d.close();navigate(today().slice(0,7))},'link full'))
}
function chrome() {
  document.body.className=tab?'grouped':''
  const menu=tabs.map((v,i)=>{
    const b=btn(icon(v),()=>go(i))
    b.append(el('span','',v))
    if(i===tab)b.setAttribute('aria-current','page')
    if(i===2&&pending.length){
      b.append(el('b','count',pending.length>99?'99+':pending.length))
      b.setAttribute('aria-label','확인 '+pending.length+'건')
    }
    return b
  })
  // 스킨을 입으면 위쪽 추가 버튼 대신 메뉴 가운데 버튼을 쓴다(skins.css).
  menu.splice(2,0,btn(icon('추가'),()=>edit(),'plus','거래 추가'))
  nav.replaceChildren(...menu)
  header.replaceChildren()
  if(tab<2) {
    header.append(btn(icon('이전'),()=>navigate(shift(month,-1)),'link','이전 달'),
      btn(monthTitle(month),pickMonth,'month'),btn(icon('다음'),()=>navigate(shift(month,1)),'link','다음 달'),
      btn(icon('추가'),()=>edit(),'link push add','거래 추가'))
  } else header.append(el('h1','',tab===2?'확인 필요':'설정'))
}
function empty(title,desc,action,name='홈') {
  return el('section','empty',icon(name),el('strong','',title),el('small','',desc),action)
}
async function reload() {
  if(!db.email)return
  const id=++version
  // Keep the last frame in place while refreshing the same account and month.
  if(!currentHome()||heroKey!==balanceKey()){
    unmount()
    if(tab===0&&currentSkin()==='mp3'&&playerOn())playerWait(monthTitle(month))
    else {
      hideSkin()
      chrome()
      main.replaceChildren(el('p','loading','불러오는 중…'))
    }
  }
  try {
    const [flags,data,amount]=await Promise.all([
      db.rows(null,true),tab<2?db.rows(bounds(month)):null,
      currentHome()||tab===3||tab===0&&currentSkin()==='mp3'?db.budget().catch(()=>undefined):null
    ])
    if(id!==version)return
    unmount()
    budget=amount
    pending=flags
    rows=data||[]
    render()
  } catch {
    if(id!==version)return
    unmount()
    hideSkin()
    chrome()
    main.replaceChildren(empty('내역을 불러오지 못했습니다','연결을 확인한 뒤 다시 시도해 주세요.',
      btn('다시 시도',reload,'link'),'경고'))
  }
}
function skinFail() {
  skinFailed=true
  toast('스킨 그림을 열지 못했어요. 기록은 그대로예요')
  render()
}
function render() {
  const skin=currentSkin()
  const now=currentHome()&&budget?budgetState(budget,totals(rows).net,today()):null
  // 초과 옷은 이번 달 예산을 넘겼을 때만. 예산을 모르는 탭에서는 마지막 상태를 둔다.
  dress(now?now.remaining<0n:tab===0||budget===null&&tab===3?false:undefined)
  const flat=skin==='water'||skin==='mp3'
  if(!now||skinFailed||flat)hideSkin(flat||(currentHome()&&!budget))
  chrome()
  if(tab===0&&skin==='mp3')return player()
  main.replaceChildren()
  if(tab===0)home()
  if(tab===1)breakdown()
  if(tab===2)inbox()
  if(tab===3)settings(main,db,month,today(),show,demo,budget,editBudget)
}
function summary() {
  const {net,count,refund}=totals(rows)
  const meta=el('small','',tab?'지출 '+won(net-refund):count+'건')
  if(refund)meta.append(el('span','',' · '),el('span','refund','환불 '+won(refund)))
  return el('section',tab?'summary card':'summary',
    el('div','muted',month===today().slice(0,7)&&!tab?'이번 달 지출':Number(month.slice(5))+'월 순지출'),
    money(net),meta)
}
function transaction(t,full=false) {
  const local=seoul(t.occurred_at)
  const meta=el('small','meta')
  if(isRefund(t))meta.append(el('b','tag green','취소'))
  if(t.status!=='confirmed')meta.append(flag(t))
  meta.append(el('span','',full?local.slice(0,16).replace('T',' ')+' · '+({app:'앱',kakao:'카카오톡',manual:'수동'}[t.source]):t.category+' · '+local.slice(11,16)))
  if(t.full_amount)meta.append(el('span','','· 총 '+won(Math.abs(t.full_amount))+' 중 내 몫'))
  const label=el('div','grow',el('div',full?'':'truncate',t.merchant||'가맹점 미상'),meta)
  if(full)label.append(el('small','',t.category+(t.card_name?' · '+t.card_name:'')))
  const b=btn(badge(t.category),()=>edit(t),'row')
  b.append(label,valid(t)?money(t.amount):el('strong','warn','금액 입력'))
  return b
}
function byDay() {
  const days=new Map()
  for(const r of rows) {
    const k=seoul(r.occurred_at).slice(0,10)
    if(!days.has(k))days.set(k,[])
    days.get(k).push(r)
  }
  return days
}
const monthDays=()=>new Date(Date.parse(shift(month,1)+'-01T00:00:00Z')-1).getUTCDate()
// 추억의 MP3를 고르면 첫 화면이 기기 한 대가 된다. 그리는 일은 mp3.js가 한다.
function player() {
  document.body.className='mp3-home'
  if(currentHome())heroKey=balanceKey()
  const days=byDay(), {net,count,refund}=totals(rows), plain=n=>n.toLocaleString('ko-KR')
  const state=currentHome()&&budget?skinData(budget,net,today()):null
  const note=currentHome()?budget===undefined?'예산 다시 불러오기':'눌러서 한 달 예산 정하기':count+'건'+(refund?' · 환불 '+won(-refund):'')
  mountPlayer(main,{
    demo,date,title:monthTitle(month),pending:pending.length,start:dayOfWeek(month+'-01'),
    unsure:rows.filter(t=>t.status!=='confirmed').length,
    ...(state?{over:state.over,label:state.over?'예산 초과':'남은 돈',amount:(state.over?'-':'')+state.amount,
      gauge:state.over?0:1-state.spent,today:state.today,left:state.days,
      summary:(state.over?'이번 달 예산 '+state.amount+'원 초과':'이번 달 남은 돈 '+state.amount+'원')+
        ', 오늘 쓸 수 있는 돈 '+state.today+'원, '+state.days+'일 남음, 한 달 예산 편집'}
      :{over:false,label:'쓴 돈',amount:plain(net),note,summary:monthTitle(month)+' 지출 '+won(net)+', '+note}),
    days:Array.from({length:monthDays()},(_,i)=>{
      const key=month+'-'+pad(i+1), t=totals(days.get(key)||[])
      return {key,now:key===today(),text:t.count?compact(t.net):'',label:dayTitle(key)+(t.count?' '+won(t.net):'')}
    }),
    dayTitle,sum:k=>plain(totals(days.get(k)||[]).net),
    items:k=>(days.get(k)||[]).map(t=>({name:t.merchant||'가맹점 미상',value:t.status==='confirmed'&&valid(t)?plain(t.amount):'확인',
      label:(t.merchant||'가맹점 미상')+' '+(valid(t)?won(t.amount):'금액 입력')+(t.status==='confirmed'?'':', '+states[t.status]),run:()=>edit(t)})),
    select(k){date=k;this.date=k},add(){date=this.date;edit()},budget:editBudget,pick:pickMonth,go,
    shift:n=>navigate(shift(month,n)),home:()=>navigate(today().slice(0,7))
  })
}
function home() {
  const days=byDay()
  let content=main
  const skin=currentSkin()
  if(skin!=='water') {
    content=el('div','skin-sheet')
    if(currentHome()&&budget&&!skinFailed) {
      document.body.className='skin-home'
      heroKey=balanceKey()
      const net=totals(rows).net, d=skinData(budget,net,today())
      showSkin(skin,d,skinFail)
      main.append(btn('',editBudget,'skin-stage',(d.over?'이번 달 예산 '+d.amount+'원 초과':'이번 달 남은 돈 '+d.amount+'원')+
        ', 오늘 쓸 수 있는 돈 '+d.today+'원, '+d.days+'일 남음, 이번 달 지출 '+won(net)+', 한 달 예산 편집'))
    } else {
      content.append(summary())
      if(currentHome()&&!budget)content.append(btn(budget===undefined?'예산 다시 불러오기':'한 달 예산 정하기',editBudget,'link budget-set'))
    }
    main.append(content)
  } else if(currentHome()&&budget) {
    document.body.className='budget-home'
    content=el('div','budget-calendar')
    heroKey=balanceKey()
    const day=today()
    const fish=db.previewFish??fishCount(budget,rows,day)
    disposeBudget=mountBudget(main,header,heroKey,budget,totals(rows),day,editBudget,fish)
    main.append(content)
  } else {
    main.append(summary())
    if(currentHome())main.append(btn(budget===undefined?'예산 다시 불러오기':'한 달 예산 정하기',editBudget,'link budget-set'))
  }
  const n=rows.filter(t=>t.status!=='confirmed').length
  if(n)content.append(btn(el('span','line',icon('경고'),'확인할 거래 '+n+'건은 합계에 미포함',icon('다음')),()=>go(2),'notice'))
  const grid=el('section','calendar')
  for(const w of weekdays)grid.append(el('span','weekday',w))
  for(let i=0;i<dayOfWeek(month+'-01');i++)grid.append(el('span'))
  const last=monthDays()
  const list=el('section','daily')
  function selectDay(k) {
    date=k
    for(const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed',b.dataset.day===date)
    const items=days.get(date)||[]
    list.replaceChildren(el('h2','line',dayTitle(date),money(totals(items).net)),...items.map(t=>transaction(t)))
    if(!items.length)list.append(empty('기록된 지출이 없습니다','',btn(rows.length?'이 날짜에 추가':'첫 거래 기록하기',()=>edit(),'link')))
  }
  for(let i=1;i<=last;i++) {
    const k=month+'-'+pad(i), {net,count}=totals(days.get(k)||[])
    const b=btn(el('span','num',i),()=>selectDay(k),k===today()?'today':'',dayTitle(k)+(count?' '+won(net):''))
    b.dataset.day=k
    b.append(el('span',net<0?'refund':'',count?compact(net):''))
    grid.append(b)
  }
  let start
  grid.ontouchstart=e=>{start=e.touches[0]}
  grid.ontouchend=e=>{
    const end=e.changedTouches[0],dx=end.clientX-start.clientX
    if(Math.abs(dx)>60&&Math.abs(end.clientY-start.clientY)<35)navigate(shift(month,dx>0?-1:1))
  }
  selectDay(date)
  content.append(grid,list)
}
function breakdown() {
  if(focusCategory) {
    const items=rows.filter(t=>t.category===focusCategory)
    main.append(btn('‹ 카테고리 전체',()=>{focusCategory='';render()},'link'),
      el('h2','line',focusCategory,money(totals(items).net)),
      el('section','card',...items.map(t=>transaction(t,true))))
    if(!items.length)main.append(empty('거래가 없습니다','',btn('거래 추가',()=>edit(),'link')))
    return
  }
  const hero=summary()
  main.append(hero)
  if(!rows.length) {
    main.append(empty('이번 달 지출 내역이 없습니다','지출을 기록하면 카테고리별 비중이 표시됩니다.',btn('거래 추가',()=>edit(),'link'),'카테고리'))
    return
  }
  const groups=categories.map(c=>({c,...totals(rows.filter(t=>t.category===c))})).sort((a,b)=>Number(b.net-a.net))
  const positives=groups.filter(g=>g.net>0)
  const total=positives.reduce((s,g)=>s+Number(g.net),0)
  const bar=el('div','bar')
  for(const {c,net} of positives.slice(0,5)){
    const part=el('span',color(c))
    part.style.flexGrow=String(Number(net)/total)
    bar.append(part)
  }
  if(positives.length>5){
    const part=el('span',color('기타'))
    part.style.flexGrow=String(positives.slice(5).reduce((s,g)=>s+Number(g.net),0)/total)
    bar.append(part)
  }
  if(total)hero.append(bar)
  const card=el('section','card'), zero=groups.filter(g=>!g.net)
  function row({c,count,net}) {
    const note=net<0?'환불 초과':net?(100*Number(net)/total).toFixed(1)+'%':'0원'
    const b=btn(badge(c),()=>{focusCategory=c;render();scrollTo(0,0)},'row')
    b.append(el('div','grow',c,el('small','',count+'건 · '+note)),money(net),icon('다음'))
    return b
  }
  card.append(...groups.filter(g=>g.net).map(row))
  if(zero.length)card.append(el('details','',el('summary','muted','순지출 0원 카테고리 '+zero.length+'개 보기'),...zero.map(row)))
  main.append(card)
}
function flag(t) {
  return el('b','tag '+(t.status==='review'?'warn':'red'),states[t.status])
}
function remove(t,dialog) {
  confirmAction('거래를 삭제할까요?',(t.merchant||'가맹점 미상')+(valid(t)?' · '+won(t.amount):''),'삭제',async()=>{
    await db.write(t.id,{deleted_at:new Date().toISOString()})
    dialog?.close()
    reload()
    toast('거래를 삭제했습니다',async()=>{await db.write(t.id,{deleted_at:null});reload()})
  })
}
function inbox() {
  const review=pending.filter(t=>t.status==='review')
  if(review.length>=2&&filter!=='중복 의심') {
    const bulk=btn('',()=>{},'link push')
    bulk.hidden=true
    header.append(bulk)
    bulkCandidates(db,review).then(ready=>{
      if(ready.length<2||!bulk.isConnected)return
      bulk.textContent=ready.length+'건 일괄 확정'
      bulk.hidden=false
      bulk.onclick=()=>confirmAction('거래 일괄 확정',
        '모든 달에서 가맹점과 원화 금액이 있고 전후 2분 내 같은 금액이 없는 '+ready.length+'건을 확정합니다.','확정',async()=>{
          const checked=await bulkCandidates(db,ready)
          for(const t of checked)await db.write(t.id,{status:'confirmed'})
          if(checked.length!==ready.length)toast('새로 발견한 중복 후보는 제외했습니다.')
          reload()
        })
    }).catch(()=>{if(bulk.isConnected)toast('중복 여부를 확인할 수 없어 일괄 확정을 중단했습니다.')})
  }
  const labels=['전체','확인 필요','중복 의심']
  const opts=labels.map((s,i)=>s+' '+[pending.length,review.length,pending.length-review.length][i])
  main.append(choices(opts,opts[labels.indexOf(filter)],v=>{filter=labels[opts.indexOf(v)];render()}))
  const items=pending.filter(t=>filter==='전체'||states[t.status]===filter)
  if(!items.length)main.append(empty(filter==='전체'?'확인할 항목이 없습니다':filter+' 항목이 없습니다',
    '모든 달의 미처리 거래가 여기에 표시됩니다.',null,'완료'))
  for(const t of items) {
    const dup=t.status==='suspected_duplicate'
    const card=el('article','card review')
    if(dup) {
      const compare=el('div','compare')
      async function lookup() {
        compare.replaceChildren(el('small','','비슷한 거래 찾는 중…'))
        try {
          const time=Date.parse(t.occurred_at)
          const matches=valid(t)?await db.rows(comparisonRange(t),false,t):[]
          matches.sort((a,b)=>Math.abs(Date.parse(a.occurred_at)-time)-Math.abs(Date.parse(b.occurred_at)-time))
          compare.replaceChildren(el('small','',matches.length?'비교 거래 · 동일 금액, 전후 2분 이내':'비교할 거래가 없습니다. 전에 삭제한 거래와 비슷하거나 기존 거래가 수정되었을 수 있습니다.'),
            ...matches.map(r=>transaction(r,true)),el('small','','신규 거래'))
        } catch {compare.replaceChildren(btn('비교 거래 다시 찾기',lookup,'link'))}
      }
      card.append(compare)
      lookup()
    }
    const block=el('pre')
    const raw=el('details','',el('summary','','알림 원문 보기'),block)
    raw.ontoggle=async()=>{
      if(!raw.open||raw.loaded)return
      raw.loaded=true
      block.textContent='불러오는 중…'
      try {
        const logs=await db.logs(t.id)
        block.textContent=logs.map(l=>JSON.stringify(l.raw,null,2)).join('\n\n')||'연결된 알림이 없습니다.'
      } catch {
        block.textContent='닫았다가 다시 열어 주세요.'
        raw.loaded=false
      }
    }
    const confirm=btn(dup?'신규 유지':'확정',()=>busy(card,async()=>{
      await db.write(t.id,{status:'confirmed'})
      toast('1건 확정됨');reload()
    }),'link')
    confirm.disabled=!valid(t)
    card.append(transaction(t,true))
    if(!valid(t))card.append(el('small','hint','수정에서 원화 금액을 입력해 주세요.'))
    card.append(raw,el('div','actions',dup?btn('신규 삭제',()=>remove(t),'danger'):null,btn('수정',()=>edit(t)),confirm))
    main.append(card)
  }
}
function moneyInput(label,initial,save,error,negative=()=>false) {
  const amount=field(label,{inputMode:'numeric',placeholder:'0',required:true,
    value:initial?initial.toLocaleString('ko-KR'):''})
  const sign=el('span')
  const amountRow=el('div','amount',sign,amount,'원')
  const value=()=>Number(amount.value.replaceAll(',',''))
  function validate() {
    sign.textContent=negative()?'-':''
    amountRow.classList.toggle('refund',negative())
    save.disabled=!/^[\d,]+$/.test(amount.value)||!Number.isSafeInteger(value())||value()<=0
    error.textContent=amount.value&&save.disabled?'0보다 큰 원 단위 정수를 입력해 주세요.':''
  }
  amount.oninput=()=>{
    const digits=amount.value.replaceAll(',','')
    if(/^\d+$/.test(digits)&&Number.isSafeInteger(Number(digits))) {
      const right=amount.value.slice(amount.selectionStart).replaceAll(',','').length
      amount.value=Number(digits).toLocaleString('ko-KR')
      let pos=amount.value.length
      for(let i=0;i<right&&pos>0;)if(amount.value[--pos]!==',')i++
      amount.setSelectionRange(pos,pos)
    }
    validate()
  }
  validate()
  return {amount,amountRow,value,validate}
}
function editBudget() {
  if(budget===undefined)return reload()
  const {d,head,body,error}=sheet('한 달 예산','취소')
  const form=el('form','editor')
  form.id='budget-editor'
  const save=btn('저장',null,'link')
  save.type='submit'
  save.setAttribute('form',form.id)
  head.append(save)
  const {amount,amountRow,value}=moneyInput('한 달 예산 금액',budget,save,error)
  function update(next) {
    return busy(d,async()=>{
      await db.setBudget(next)
      d.close()
      toast(next?'한 달 예산을 저장했습니다':'예산을 해제했습니다')
      reload()
    },error)
  }
  form.onsubmit=e=>{
    e.preventDefault()
    if(!save.disabled)update(value())
  }
  form.append(amountRow,el('small','','매달 같은 예산을 사용합니다. 이번 달 확정 지출에서 환불을 뺀 금액이 반영됩니다.'))
  if(budget)form.append(btn('예산 해제',()=>update(null),'danger full'))
  body.append(form)
  amount.focus()
}
function rollDate() {
  const current=today()
  date=resumedDate(date,lastToday,current)
  lastToday=current
}
function edit(t) {
  if(!t)rollDate()
  const resolving=t&&t.status!=='confirmed'
  const {d,body,head,error}=sheet(t?'거래 수정':'거래 추가','취소')
  const form=el('form','editor')
  form.id='transaction-editor'
  let refund=isRefund(t), category=t?.category||focusCategory||'기타'
  const save=btn(resolving?'저장·확정':'저장',null,'link')
  save.type='submit'
  save.setAttribute('form',form.id)
  head.append(save)
  const {amount,amountRow,value,validate}=moneyInput('원화 금액',t&&valid(t)?Math.abs(t.amount):null,save,error,()=>refund)
  // 모임 결제는 내 몫만 지출로 저장하고 전체 금액을 따로 남긴다.
  let whole=t?.full_amount?Math.abs(t.full_amount):null
  const owed=el('small','hint'), splits=el('div','split')
  function note() {
    if(whole&&!save.disabled&&value()>whole) {
      save.disabled=true
      error.textContent='내 몫이 전체 금액 '+won(whole)+'보다 큽니다.'
    }
    owed.textContent=!whole?'함께 쓴 돈이면 인원을 고르세요. 내 몫만 지출로 계산합니다.':
      '총 '+won(whole)+' · 받을 돈 '+won(Math.max(0,whole-value()))
  }
  function drawSplit() {
    splits.replaceChildren(el('small','','나누기'),choices(people,splitLabel(whole,value()),pick),owed)
    note()
  }
  function pick(label) {
    validate()
    if(!whole&&(save.disabled||label==='혼자')) {
      if(label!=='혼자')toast('전체 금액을 먼저 입력해 주세요')
      return drawSplit()
    }
    const full=whole||value(), n=parseInt(label)
    whole=label==='혼자'?null:full
    if(label!=='직접')amount.value=(n?share(full,n):full).toLocaleString('ko-KR')
    validate()
    note()
    if(label==='직접'){amount.focus();amount.select()}
  }
  const typed=amount.oninput
  amount.oninput=()=>{typed();note()}
  drawSplit()
  const initial=t?seoul(t.occurred_at).slice(0,16):date+'T'+now().slice(11,16)
  const when=field('일시 (서울)',{type:'datetime-local',required:true,value:initial,min:'1000-01-01T00:00',max:'9998-12-31T23:59'})
  const merchant=field('가맹점',{placeholder:'가맹점 또는 내역',value:t?.merchant||'',maxLength:512})
  const card=field('카드',{placeholder:'선택 사항',value:t?.card_name||''})
  const memo=Object.assign(el('textarea'),{placeholder:'선택 사항',rows:2,value:t?.memo||''})
  const line=(name,input)=>el('label','line',name,input)
  form.append(choices(['지출','취소·환불'],refund?'취소·환불':'지출',v=>{refund=v!=='지출';validate();note()}),
    amountRow,splits,el('small','','카테고리'),choices(categories,category,v=>category=v,'categories'),
    el('div','fields',line('일시 (서울)',when),line('내용',merchant),line('카드',card),line('메모',memo)))
  if(t)form.append(btn('거래 삭제',()=>remove(t,d),'danger full'))
  form.onsubmit=e=>{
    e.preventDefault()
    if(save.disabled||d.busy)return
    const data={amount:value()*(refund?-1:1),category,merchant:merchant.value.trim()||null,
      card_name:card.value.trim()||null,memo:memo.value||null,
      occurred_at:t&&when.value===initial?t.occurred_at:when.value+':00+09:00'}
    if(whole||t?.full_amount)data.full_amount=whole?whole*(refund?-1:1):null
    if(resolving)data.status='confirmed'
    busy(d,async()=>{
      await db.write(t?.id,data)
      d.close()
      if(tab<2) {
        date=when.value.slice(0,10);month=date.slice(0,7)
        if(focusCategory)focusCategory=category
      }
      toast(resolving?'거래를 확정했습니다':'저장했습니다')
      reload()
    },error)
  }
  body.append(form)
  if(!t||!valid(t))amount.focus()
  else merchant.focus({preventScroll:true})
}
function visible() {
  document.querySelector('#offline').hidden=demo||navigator.onLine
  if(document.hidden||!db.email)return
  rollDate()
  month=date.slice(0,7)
  if(document.querySelector('dialog[open]'))deferred=true
  else reload()
}
document.addEventListener('close',()=>{
  if(deferred&&!document.querySelector('dialog[open]')){deferred=false;visible()}
},true)
// 화면을 켜 둔 채 서울 자정이 지나면 날짜와 예산을 새로 읽는다.
function midnight() {
  setTimeout(()=>{visible();midnight()},86400000-(Date.now()+9*3600000)%86400000+500)
}
midnight()
document.addEventListener('visibilitychange',visible)
window.addEventListener('pageshow',e=>{if(e.persisted)visible()})
window.addEventListener('online',visible)
window.addEventListener('offline',()=>{document.querySelector('#offline').hidden=demo})
document.querySelector('#offline').hidden=demo||navigator.onLine
show()
