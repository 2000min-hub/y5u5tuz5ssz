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
  form.append(logo,el('h1','','가계부'),el('p','muted','1인용 개인 지출 기록'),email,el('div','password',pw,toggle),info,submit)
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
function copyRow(value,label) {
  const code=el('code','',value)
  const b=btn('복사',async()=>{
    try {await navigator.clipboard.writeText(value);b.textContent='복사됨'}
    catch {
      const range=document.createRange()
      range.selectNodeContents(code)
      const selection=getSelection()
      selection.removeAllRanges();selection.addRange(range)
      b.textContent='직접 복사'
    }
  },'link',label+' 복사')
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
    el('p','','발급한 토큰으로 <토큰> 부분을 바꾸세요. Bearer 뒤에 공백 한 칸을 둡니다.'),
    copyRow('Authorization','인증 헤더 이름'),copyRow('Bearer <토큰>','인증 헤더 값'),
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
function tokenDisplay(secret) {
  const {body}=sheet('단축어 토큰')
  body.append(el('p','','이 화면에서만 볼 수 있습니다. 닫기 전에 복사해 단축어에 넣어 주세요.'),
    copyRow(secret,'토큰'))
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
export function settings(main,db,month,today,show,demo,budget,editBudget) {
  const group=(name,...items)=>main.append(el('h2','sectionTitle',name),el('section','card settings',...items))
  const row=(name,value)=>el('label','line',name,value)
  const tokens=el('div')
  async function load() {
    tokens.replaceChildren(el('small','line','토큰 상태 확인 중…'))
    try {
      const stamp=await db.issued()
      async function rotate(issue) {
        const secret=await db.rotate(issue)
        if(issue)tokenDisplay(secret)
        else toast('토큰을 폐기했습니다')
        load()
      }
      function ask(issue) {
        const label=issue?'재발급':'폐기'
        confirmAction('토큰 '+label,'기존 토큰을 사용하는 단축어가 더 이상 작동하지 않습니다.',label,()=>rotate(issue))
      }
      tokens.replaceChildren(row('단축어 토큰',el('small','',stamp?seoul(stamp).slice(0,10)+' 발급':'발급 안 됨')))
      if(stamp)tokens.append(btn('토큰 재발급',()=>ask(true),'danger'),btn('토큰 폐기',()=>ask(false),'danger'))
      else tokens.append(btn('토큰 발급',()=>busy(tokens,()=>rotate(true)),'link'))
    } catch {tokens.replaceChildren(btn('토큰 상태 다시 확인',load,'link'))}
  }
  if(demo)main.append(el('p','privacy','미리보기 · 데이터와 토큰은 임시 예시입니다.'))
  group('예산',btn(el('span','line','한 달 예산',el('small','',budget===undefined?'다시 조회':budget?won(budget):'설정 안 함',icon('다음'))),editBudget))
  main.append(el('small','foot','하루 한도를 지킨 날마다 물고기가 한 마리씩 늘어요.'))
  const skinName=el('small','')
  const showName=()=>skinName.replaceChildren(el('span','',skins.find(([id])=>id===currentSkin())[1]),icon('다음'))
  showName()
  group('꾸미기',btn(el('span','line','스킨',skinName),()=>skinPicker(showName)))
  main.append(el('small','foot skin-note','스킨을 입는 동안에는 스킨 색이 먼저예요. 화면 모드는 물 스킨에서 바뀌어요.'))
  if(!budget)main.append(el('small','foot','한 달 예산을 정하면 첫 화면에 스킨 그림이 나타나요.'))
  group('iOS 단축어 연동',tokens,btn(el('span','line','단축어 설정 방법',icon('다음')),guide))
  main.append(el('small','foot','토큰은 발급 직후 한 번만 표시됩니다.'))
  load()
  const current=today.slice(0,7)
  const period=select({month:month.replace('-','년 ')+'월',current:'이번 달',last:'지난 달',year:'올해 전체',all:'전체 기간'},'month',()=>{})
  const download=btn('CSV 파일 내보내기',()=>busy(download.parentNode,async()=>{
    download.textContent='내보내는 중…'
    try {await exportFile(db,period.value,month,current)}
    finally {download.textContent='CSV 파일 내보내기'}
  }),'link')
  group('데이터 내보내기',row('내보낼 기간',period),download)
  main.append(el('small','foot','UTF-8(BOM) · 미확인 거래도 상태와 함께 포함하며 환불은 음수로 표시합니다.'))
  group('화면 및 계정',row('화면 모드',select({system:'시스템',light:'라이트',dark:'다크'},document.documentElement.dataset.theme||'system',theme)),
    row('로그인 계정',el('small','',db.email)),
    btn('로그아웃',()=>confirmAction('로그아웃','이 기기에서 로그아웃할까요?','로그아웃',async()=>{
      const revoked=db.logout()
      show()
      if(await revoked===false)alert('이 기기에서 로그아웃했습니다. 서버 세션을 폐기하지 못했습니다.')
    }),'danger'))
}
