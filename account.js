import {features} from './config.js'
import {skins,currentSkin,chooseSkin,dress} from './skin.js'
import {endpoint} from './api.js'
import {won,seoul,shift,bounds,csv} from './lib.js'
import {el,btn,field,icon,sheet,busy,toast,confirmAction} from './ui.js'
export function login(db,show,expiredEmail) {
  const form=el('form','login')
  const email=field('이메일',{type:'email',autocomplete:'username',name:'email',required:true,
    placeholder:'이메일',value:expiredEmail||'',readOnly:!!expiredEmail})
  const pw=field('비밀번호',{type:'password',name:'password',required:true,placeholder:'비밀번호'})
  const toggle=btn(icon('보기'),()=>{
    pw.type=pw.type==='password'?'text':'password'
    toggle.setAttribute('aria-label',pw.type==='password'?'비밀번호 표시':'비밀번호 숨기기')
  },'','비밀번호 표시')
  const logo=Object.assign(el('img'),{src:'./icons/180.png',alt:'',width:48,height:48})
  const info=el('p','error',expiredEmail?'로그인이 만료되었습니다. 다시 로그인해 주세요.':'')
  info.setAttribute('role','alert')
  const submit=btn('',null,'primary full')
  submit.type='submit'
  let signup=false
  const change=btn('',()=>{signup=!signup;info.textContent='';mode()},'link full')
  function mode() {
    pw.autocomplete=signup?'new-password':'current-password'
    submit.textContent=signup?'계정 만들기':'로그인'
    change.textContent=signup?'계정이 있으면 로그인':'처음이면 계정 만들기'
  }
  mode()
  form.append(logo,el('h1','','가계부'),el('p','muted','카드값이 한눈에 보이는 가계부'),email,el('div','password',pw,toggle),info,submit)
  let modal
  if(expiredEmail) {
    modal=el('dialog','reauth',form)
    modal.setAttribute('aria-label','다시 로그인')
    modal.oncancel=e=>e.preventDefault()
    modal.onclose=()=>modal.remove()
    document.body.append(modal)
    modal.showModal()
  } else {
    form.append(change)
    if(/Safari/.test(navigator.userAgent)&&!/Chrome|CriOS|FxiOS/.test(navigator.userAgent)&&!navigator.standalone)
      form.append(el('small','','공유 메뉴에서 홈 화면에 추가하면 앱처럼 사용할 수 있습니다.'))
    document.querySelector('main').replaceChildren(form)
  }
  form.onsubmit=e=>{
    e.preventDefault()
    busy(form,async()=>{
      try {
        if(await db.login(email.value.trim(),pw.value,signup)) {
          form.remove()
          if(modal)modal.close()
          show()
        } else {
          signup=false;mode();pw.value=''
          info.textContent='이메일로 받은 인증 링크를 연 뒤 로그인해 주세요.'
        }
      } catch(err) {
        const reason=err.reason+' '+err.message
        info.textContent=/signup.disabled|signups?.*(disabled|not allowed)|email_provider_disabled/i.test(reason)?'현재 신규 가입이 막혀 있습니다. 기존 계정으로 로그인해 주세요.':
          /email.not.confirmed/i.test(reason)?'이메일 인증 대기 중입니다. 메일의 인증 링크를 열어 주세요.':
          err.status===429?'요청이 많습니다. 잠시 후 다시 시도해 주세요.':
          !err.status||err.status>=500?'연결할 수 없습니다. 잠시 후 다시 시도해 주세요.':
          signup?'가입할 수 없습니다. 이메일과 비밀번호 조건을 확인해 주세요.':'이메일 또는 비밀번호를 확인해 주세요.'
      }
    },info)
  }
}
function copyRow(value,label,status) {
  const code=el('code','',value)
  async function copy(manual) {
    try {
      await navigator.clipboard.writeText(value)
      if(status)status.textContent='키를 복사했어요. 이 화면에서만 다시 복사할 수 있어요.'
      else b.textContent='복사됨'
    }
    catch {
      if(!manual) {
        status.textContent='자동 복사가 안 됐어요. 위의 ‘복사’를 눌러 주세요.'
        return
      }
      const range=document.createRange()
      range.selectNodeContents(code)
      const selection=getSelection()
      selection.removeAllRanges();selection.addRange(range)
      b.textContent='직접 복사'
      if(status)status.textContent='선택된 키를 직접 복사해 주세요.'
    }
  }
  const b=btn('복사',()=>copy(true),'link',label+' 복사')
  if(status)copy(false)
  return el('div','copy',code,b)
}
function guide() {
  const {body}=sheet('단축어 설정 방법')
  body.append(el('p','','iOS 버전에 따라 메뉴 이름과 제공되는 알림 항목이 다를 수 있습니다.'),
    el('h3','','1. 알림 자동화 선택'),
    el('p','','새 단축어를 만들고 자동화에서 알림을 선택한 뒤 사용할 카드 앱을 지정하세요.'),
    el('p','privacy','카카오톡을 추가할 때는 반드시 카드사 이름으로 필터하세요. 필터가 없으면 개인 대화도 서버로 전송됩니다.'),
    el('h3','','2. URL 요청 설정'),
    el('p','','URL의 콘텐츠를 가져오는 동작에서 아래 주소와 POST 방식을 사용하세요.'),
    copyRow(endpoint,'주소'),el('h3','','3. 요청 헤더'),
    el('p','','발급한 키로 <키> 부분을 바꾸세요. Bearer 뒤에 공백 한 칸을 둡니다.'),
    copyRow('Authorization','인증 헤더 이름'),copyRow('Bearer <키>','인증 헤더 값'),
    copyRow('Content-Type','형식 헤더 이름'),copyRow('application/json','형식 헤더 값'),
    el('h3','','4. JSON 본문'),
    el('p','','각 필드에 알림 변수를 연결하세요. 앱 이름과 제목·부제목·본문 중 하나 이상이 필요합니다.'))
  for(const [key,title] of Object.entries({app:'앱 이름',title:'제목',subtitle:'부제목',body:'본문'}))
    body.append(el('small','',title),copyRow(key,key))
  body.append(el('p','','receivedAt은 생략할 수 있습니다. 생략하면 서버 수신 시각을 사용합니다.'),
    el('h3','','5. 결과 알림'),
    el('p','','URL 응답에서 ‘사전 값 가져오기’로 message를 읽어 ‘시스템 알림 보기’ 본문에 넣으세요. 알림 자체의 소리는 꺼 주세요.'),
    el('h3','','6. 예산 경고음과 진동'),
    el('p','','‘URL 콘텐츠’에서 sound를 한 번 더 읽으세요. ‘조건문’에서 sound가 ‘값을 가지고 있음’일 때만 ‘사운드 재생’과 ‘기기 진동’을 실행하세요. 울려야 할 때만 sound가 들어옵니다.'))
}
// 이번 달에 자동으로 들어온 마지막 거래. 연결이 살아 있는지 보여 준다.
async function lastAuto(db,today) {
  const rows=await db.rows(bounds(today.slice(0,7)))
  return rows.filter(t=>t.source!=='manual').sort((a,b)=>Date.parse(b.occurred_at)-Date.parse(a.occurred_at))[0]
}
const shortDate=v=>{const s=seoul(v);return Number(s.slice(5,7))+'월 '+Number(s.slice(8,10))+'일 '+s.slice(11,16)}
const steps=items=>{const list=el('ol','steps');for(const v of items)list.append(el('li','',...v));return list}
const key=name=>el('b','',name)
async function connect(db,today,refresh) {
  const {d,body,error}=sheet('카드 자동 기록')
  const page=el('div','guide')
  body.append(page)
  function show(n,title,...items) {
    page.replaceChildren(...(n?[el('small','guideStep',n+' / 3')]:[]),el('h3','',title),...items)
  }
  function start() {
    async function issue() {
      const secret=await db.rotate(true)
      const status=el('small','','복사하는 중…')
      status.setAttribute('role','status')
      show(1,'키를 복사했는지 보세요',el('p','','이 키가 있어야 내 가계부로 들어와요. 다른 사람에게 보여 주지 마세요.'),
        copyRow(secret,'키',status),status,btn('다음',install,'primary full'))
      refresh()
    }
    const make=async()=>{
      if(await db.issued())
        confirmAction('키 다시 만들기','키를 새로 만들면 지금 연결된 단축어가 멈춰요. 잘 되고 있으면 그대로 두세요.','새로 만들기',issue)
      else await issue()
    }
    show(1,'키 만들기',el('p','','카드 알림이 오면 가계부에 저절로 적혀요. 세 단계면 끝나요.'),
      btn('키 만들고 복사',()=>busy(d,make,error),'primary full'),
      el('small','','카드 알림의 내용은 기록과 중복 확인을 위해 가계부 서버에 저장돼요.'+(features.accountRemoval?' 설정에서 계정을 삭제하면 모두 지워져요.':'')))
  }
  function install() {
    const get=el('a','primary full','단축어 받기')
    get.href='./ledger-auto.shortcut'
    show(2,'단축어 받기',steps([['아래 ',key('단축어 받기'),'를 눌러요.'],['키를 물으면 빈칸을 길게 눌러 ',key('붙여넣기'),'를 해요.'],[key('단축어 추가'),'를 눌러요.']]),
      get,btn('추가했어요',turnOn,'full'),btn('이전',start,'link full'))
  }
  function turnOn() {
    show(3,'알림이 오면 켜지게 하기',steps([['아이폰 ',key('단축어'),' 앱에서 ',key('가계부 자동기록'),'을 열고 ',key('편집'),'을 눌러요.'],
      ['아래 검색창에서 ',key('자동화'),'를 찾아 ',key('알림'),'을 골라요.'],['흐린 글자 ',key('앱'),'을 눌러 내 카드 앱을 골라요.'],['왼쪽 위 뒤로 가기를 누르면 저장돼요.']]),
      el('p','privacy','카카오톡으로 카드 알림을 받으면 ‘필터 추가’에 카드사 이름을 꼭 넣으세요. 안 넣으면 개인 대화도 서버로 가요.'),
      btn('다 했어요',done,'primary full'),btn('이전',install,'link full'))
  }
  function done() {
    show(0,'끝났어요',el('p','','다음에 카드를 쓰면 저절로 적혀요. 설정의 ‘카드 자동 기록’에서 마지막 기록을 볼 수 있어요.'),
      el('p','muted','안 적히면 카드 앱의 알림이 켜져 있는지 먼저 보세요.'),btn('닫기',()=>d.close(),'primary full'))
  }
  function connected(last) {
    show(0,last?'잘 되고 있어요':'첫 기록을 기다리고 있어요',
      el('p','',last?'마지막 기록 · '+shortDate(last.occurred_at)+' '+(last.merchant||'가맹점 미상'):'이번 달에는 아직 저절로 적힌 거래가 없어요.'),
      btn('자동화 켜는 법 다시 보기',turnOn,'full'),
      el('details','',el('summary','muted','문제가 있을 때'),
        btn('처음부터 다시 연결하기',start,'link full'),
        btn('직접 만드는 법(고급)',guide,'link full'),
        btn('연결 끊기',()=>confirmAction('연결 끊기','카드를 써도 저절로 적히지 않게 돼요. 이미 적힌 내역은 그대로예요.','연결 끊기',async()=>{
          await db.rotate(false)
          toast('연결을 끊었어요')
          refresh();start()
        }),'danger full')))
  }
  show(0,'확인하는 중…')
  try {
    const [stamp,last]=await Promise.all([db.issued(),lastAuto(db,today)])
    if(stamp)connected(last)
    else start()
  } catch {show(0,'연결 상태를 불러오지 못했어요',btn('닫고 다시 열기',()=>{d.close();connect(db,today,refresh)},'full'))}
}
function select(labels,value,change) {
  const s=el('select')
  for(const [v,label] of Object.entries(labels))s.append(new Option(label,v))
  s.value=value
  s.onchange=()=>change(s.value)
  return s
}
const systemTheme=matchMedia("(prefers-color-scheme: dark)")
const updateTheme=()=>document.documentElement.classList.toggle("dark",systemTheme.matches)
updateTheme()
systemTheme.addEventListener("change",updateTheme)
let persistTheme=false
function theme(v) {
  document.documentElement.dataset.theme=v
  if(persistTheme)try {localStorage.setItem('ledger-theme',v)} catch {}
}
export function initTheme(demo) {
  persistTheme=!demo
  if(!demo)try {theme(localStorage.getItem('ledger-theme')||'system')}catch {}
}
async function exportFile(db,period,month,current) {
  const range={month:bounds(month),current:bounds(current),last:bounds(shift(current,-1)),
    year:bounds(current.slice(0,4)+'-01',12),all:null}[period]
  const rows=await db.rows(range)
  if(!rows.length)return toast('선택한 기간에 내보낼 거래가 없습니다.')
  const name='가계부-'+(range?range[0].slice(0,period==='year'?4:7):'전체')+'.csv'
  const file=new File([csv(rows)],name,{type:'text/csv'})
  const data={files:[file]}
  try {
    if(navigator.share&&(!navigator.canShare||navigator.canShare(data))) {
      await navigator.share(data)
      return
    }
  } catch(err) {if(err.name==='AbortError')return}
  const a=el('a')
  a.href=URL.createObjectURL(file);a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function skinPicker(update) {
  const {d,body}=sheet('스킨')
  body.append(el('p','muted','앱 전체가 갈아입어요. 기록과 예산은 그대로예요.'),
    el('section','card settings skins',...skins.map(([id,name,note])=>{
      const b=btn(el('span','line',el('span','swatch '+id),el('span','grow',name,el('small','',note)),el('span','check',id===currentSkin()?'✓':'')),()=>{
        chooseSkin(id);dress();d.close();update();toast(name+' 스킨으로 바꿨어요')
      })
      b.setAttribute('aria-pressed',id===currentSkin())
      return b
    })))
}
function exportSheet(db,month,current) {
  const {d,body,error}=sheet('내역 파일로 받기')
  const period=select({month:month.replace('-','년 ')+'월',current:'이번 달',last:'지난달',year:'올해 전체',all:'전부'},'month',()=>{})
  body.append(el('p','muted','엑셀이나 숫자 앱에서 열 수 있어요.'),
    el('section','card settings',el('label','line','기간',period)),
    btn('파일 받기',()=>busy(d,()=>exportFile(db,period.value,month,current),error),'primary full'))
}
export function settings(main,db,month,today,show,demo,budget,editBudget) {
  const list=(...items)=>main.append(el('section','card settings',...items))
  const line=(name,value,run,cls)=>{
    const state=value instanceof Node?value:el('small','',value)
    return btn(el('span','line',name,el('span','state',state,icon('다음'))),run,cls)
  }
  if(demo)main.append(el('p','privacy','미리보기 · 데이터와 키는 임시 예시입니다.'))
  const skinName=el('small'), auto=el('small','','확인 중…')
  const showName=()=>{skinName.textContent=skins.find(([id])=>id===currentSkin())[1]}
  showName()
  async function load() {
    try {
      const [stamp,last]=await Promise.all([db.issued(),lastAuto(db,today)])
      auto.textContent=!stamp?'연결하기':last?'잘 되고 있어요':'기록 기다리는 중'
    } catch {auto.textContent='눌러서 확인'}
  }
  list(line('한 달 예산',budget===undefined?'다시 불러오기':budget?won(budget):'정하기',editBudget),
    line('스킨',skinName,()=>skinPicker(showName)),
    line('카드 자동 기록',auto,()=>connect(db,today,load)))
  load()
  if(!budget)main.append(el('small','foot','한 달 예산을 정하면 남은 돈이 첫 화면에 나와요.'))
  list(el('label','line water-only','화면 밝기',select({system:'아이폰 설정대로',light:'밝게',dark:'어둡게'},document.documentElement.dataset.theme||'system',theme)),
    line('내역 파일로 받기','',()=>exportSheet(db,month,today.slice(0,7))))
  list(el('div','line','로그인',el('small','',db.email)),
    btn('로그아웃',()=>confirmAction('로그아웃','이 기기에서 로그아웃할까요?','로그아웃',async()=>{
      const revoked=db.logout()
      show()
      if(await revoked===false)alert('이 기기에서 로그아웃했습니다. 서버 세션을 폐기하지 못했습니다.')
    }),'danger'),
    ...(demo||features.accountRemoval?[btn('계정 삭제',()=>confirmAction('계정 삭제','모든 거래, 예산, 키가 완전히 지워지고 되돌릴 수 없어요. 필요하면 먼저 내역을 파일로 받아 두세요.','모두 지우고 계정 삭제',async()=>{
      await db.removeAccount()
      show()
      toast('계정과 모든 기록을 지웠습니다')
    }),'danger')]:[]))
}
