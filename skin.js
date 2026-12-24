import {budgetState,valid} from './lib.js'
import {el} from './ui.js'

export const skins=[
  ['water','물','쓸수록 물이 줄고, 넘으면 지옥불'],
  ['miser','자린고비','굴비 한 번만 쳐다보기'],
  ['tissue','휴지','쓸수록 얇아지는 두루마리'],
  ['pet','다마고치','물고기를 지켜 주세요'],
  ['ticket','번호표','다음 달에 다시 오세요'],
  ['mp3','추억의 MP3','휠을 돌려 보세요']
]
let memory='water', saved=true, frame, ready=false, latest, sent, handler, timer
const key='ledger-skin'
export function currentSkin(){
  if(saved)try {memory=localStorage.getItem(key)||memory} catch {}
  return skins.some(([id])=>id===memory)?memory:'water'
}
// 데모에서 고른 스킨은 저장하지 않는다.
export function demoSkin(){saved=false}
export function chooseSkin(id){
  memory=id
  if(saved)try {localStorage.setItem(key,id)} catch {}
}
const places=['home','category','add','inbox','settings','history','budget']
const plain=n=>(n<0n?-n:n).toLocaleString('ko-KR')
// 스킨에는 화면에 보일 값만 넘긴다. 계정·키·알림 원문은 넘기지 않는다.
export function skinData(budget,net,rows,pending,today){
  const state=budgetState(budget,net,today), over=state.remaining<0n
  const recent=rows.filter(t=>t.status==='confirmed'&&!t.deleted_at&&valid(t))
    .sort((a,b)=>Date.parse(b.occurred_at)-Date.parse(a.occurred_at)).slice(0,3)
    .map(t=>({name:String(t.merchant||t.category).slice(0,60),category:t.category,amount:t.amount.toLocaleString('ko-KR')}))
  return {over,amount:plain(state.remaining),today:over?'0':plain(state.limit),days:state.days,
    day:Number(today.slice(5,7))+'월 '+Number(today.slice(8))+'일',dayNumber:Number(today.slice(8)),
    spent:Math.max(0,Math.min(1,Number(net)/Number(budget))),pending,recent}
}
// iOS에서는 iframe 안의 안전 여백이 0일 수 있어 바깥에서 잰 값을 넘긴다.
function sendSafe(){
  if(!ready)return
  const probe=el('div','safe-probe')
  document.body.append(probe)
  const s=getComputedStyle(probe), n=k=>parseFloat(s[k])||0
  const safe={type:'safe',top:n('paddingTop'),right:n('paddingRight'),bottom:n('paddingBottom'),left:n('paddingLeft')}
  probe.remove()
  frame.contentWindow.postMessage(safe,'*')
}
function send(){
  if(!ready||!latest)return
  const text=JSON.stringify(latest)
  if(text===sent)return
  frame.contentWindow.postMessage({type:'data',data:latest,instant:!sent},'*')
  sent=text
}
function receive(e){
  if(!frame||e.source!==frame.contentWindow||!e.data)return
  if(e.data.type==='ready'){clearTimeout(timer);ready=true;sent=null;sendSafe();send()}
  if(e.data.type==='go'&&!frame.hidden&&places.includes(e.data.to))handler?.(e.data.to)
}
export function showSkin(id,data,onGo){
  latest=data;handler=onGo
  if(frame?.dataset.skin!==id){
    frame?.remove()
    ready=false;sent=null
    if(!showSkin.bound){window.addEventListener('message',receive);window.addEventListener('resize',()=>{if(frame&&!frame.hidden)sendSafe()});showSkin.bound=true}
    frame=el('iframe','skin')
    frame.dataset.skin=id
    frame.title='이번 달 남은 돈'
    frame.setAttribute('sandbox','allow-scripts')
    frame.src='./skins/'+id+'.html'
    document.body.append(frame)
    // 스킨이 안 열려도 가계부는 쓸 수 있어야 한다.
    clearTimeout(timer)
    timer=setTimeout(()=>{if(!ready)handler?.('failed')},5000)
  }
  frame.hidden=false
  if(ready)frame.contentWindow.postMessage({type:'pause',on:false},'*')
  send()
}
export function hideSkin(remove){
  if(!frame)return
  // 안 보이는 동안 움직임을 멈춰 배터리를 아낀다.
  if(ready)frame.contentWindow.postMessage({type:'pause',on:true},'*')
  frame.hidden=true
  clearTimeout(timer)
  if(remove||!ready){frame.remove();frame=null;latest=sent=null;ready=false}
}
