import {budgetState} from './lib.js'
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
// 시계와 배터리가 있는 맨 윗줄도 스킨 색으로 이어지게 한다.
const tops={miser:'#3a2113',tissue:'#abcebd',pet:'#b9c790',ticket:'#ffc526',mp3:'#f8f6f0'}
function top(color){document.querySelector('meta[name=theme-color]')?.setAttribute('content',color)}
// 앱 전체가 고른 스킨의 색과 재질을 입는다. 모양은 skins.css에 있다.
export function dress(over,on=true){
  const set=document.documentElement.dataset, id=currentSkin()
  if(!on||id==='water'){delete set.skin;delete set.over;top('');return}
  set.skin=id
  if(over===true)set.over=''
  if(over===false)delete set.over
  top(id==='pet'&&set.over===''?'#1f3231':tops[id])
}
// 데모에서 고른 스킨은 저장하지 않는다.
export function demoSkin(){saved=false}
export function chooseSkin(id){
  memory=id
  if(saved)try {localStorage.setItem(key,id)} catch {}
}
const plain=n=>(n<0n?-n:n).toLocaleString('ko-KR')
// 스킨에는 화면에 보일 값만 넘긴다. 계정·키·알림 원문은 넘기지 않는다.
export function skinData(budget,net,today){
  const state=budgetState(budget,net,today), over=state.remaining<0n
  return {over,amount:plain(state.remaining),today:over?'0':plain(state.limit),days:state.days,
    day:Number(today.slice(5,7))+'월 '+Number(today.slice(8))+'일',dayNumber:Number(today.slice(8)),
    spent:Math.max(0,Math.min(1,Number(net)/Number(budget)))}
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
  if(e.data.type==='ready'){clearTimeout(timer);ready=true;sent=null;send()}
}
export function showSkin(id,data,onFail){
  latest=data;handler=onFail
  if(frame?.dataset.skin!==id){
    frame?.remove()
    ready=false;sent=null
    if(!showSkin.bound){window.addEventListener('message',receive);showSkin.bound=true}
    frame=el('iframe','skin')
    frame.dataset.skin=id
    // 그림만 보여 준다. 읽기와 누르기는 바로 위에 겹친 앱 버튼이 맡는다.
    frame.setAttribute('aria-hidden','true')
    frame.setAttribute('inert','')
    frame.tabIndex=-1
    frame.setAttribute('sandbox','allow-scripts')
    frame.src='./skins/'+id+'.html'
    document.querySelector('main').before(frame)
    // 스킨이 안 열려도 가계부는 쓸 수 있어야 한다.
    clearTimeout(timer)
    timer=setTimeout(()=>{if(!ready)handler?.()},5000)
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
