import {categories} from './lib.js'
const paths={
  홈:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2',
  카테고리:'M4 20V10h3v10zm6 0V4h3v16zm6 0V8h3v12z',
  확인:'M3 14l3-10h12l3 10v6H3zM3 14h5l2 3h4l2-3h5M9 9l2 2 4-4',
  설정:'M9 4l1-2h4l1 2 2 1 2-.2 2 3.5-1.5 2v3.4l1.5 2-2 3.5-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2-3.5 1.5-2v-3.4L3 8.3l2-3.5 2 .2zM16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
  식비:'M4 3v5a3 3 0 0 0 6 0V3M7 3v18m11 0V3q-5 2-4 11h4',
  카페:'M3 8h14v7q0 5-5 5H8q-5 0-5-5zM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2',
  교통:'M8 3h8q4 0 4 4v8q0 3-3 3H7q-3 0-3-3V7q0-4 4-4M4 11h16M8 14h.5m7 0h.5M8 18l-3 3m11-3 3 3',
  쇼핑:'M5 7h14l2 14H3zM9 9V6a3 3 0 0 1 6 0v3',
  생활:'M2 11l10-9 10 9m-17-2v12h5v-7h4v7h5V9',
  의료:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M7 12h10m-5-5v10',
  운동:'M2 10v4m3-8h3v12H5zm11 0h3v12h-3zm6 4v4M8 12h8',
  구독:'M3 11a9 9 0 0 1 16-5l2 3m0-5v5h-5M21 13a9 9 0 0 1-16 5l-2-3m0 5v-5h5',
  문화:'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2',
  기타:'M5 12h1m5 0h1m5 0h1',
  이전:'M15 5l-7 7 7 7', 다음:'M9 5l7 7-7 7', 추가:'M12 3v18M3 12h18',
  보기:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  완료:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M7 12l3 3 7-7',
  경고:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 7v6m0 3v.2'
}
export function el(tag,cls='',...kids) {
  const node=document.createElement(tag)
  node.className=cls
  for(const k of kids) {
    if(k==null) continue
    if(k instanceof Node) node.append(k)
    else {
      const text=document.createElement('span')
      text.textContent=k
      node.append(text)
    }
  }
  return node
}
export function icon(name) {
  const make=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
  const svg=make('svg'),path=make('path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  path.setAttribute('d',paths[name])
  svg.append(path)
  return svg
}
export const color=c=>'c'+categories.indexOf(c)
export const badge=c=>el('span','symbol '+color(c),icon(c))
export function btn(label,fn,cls='',aria) {
  const b=el('button',cls,label)
  b.type='button'
  b.onclick=fn
  if(aria) b.setAttribute('aria-label',aria)
  return b
}
export function field(label,props) {
  const i=Object.assign(el('input'),props)
  i.setAttribute('aria-label',label)
  return i
}
export function choices(labels,initial,change,cls='segments') {
  const group=el('div',cls)
  function select(value) {
    labels.forEach((v,i)=>group.children[i].setAttribute('aria-pressed',v===value))
  }
  for(const v of labels) group.append(btn(categories.includes(v)?el('span',color(v),icon(v),v):v,
    ()=>{select(v);change(v)}))
  select(initial)
  return group
}
export function sheet(title,close='닫기') {
  const d=el('dialog'), head=el('div','sheetHead'), body=el('div','sheetBody')
  const error=el('div','error')
  error.setAttribute('role','alert')
  d.setAttribute('aria-label',title)
  head.append(btn(close,()=>d.close(),'muted'),el('strong','',title))
  body.append(error)
  d.append(head,body)
  d.oncancel=e=>{if(d.busy)e.preventDefault()}
  d.onclose=()=>{d.replaceChildren();d.remove()}
  document.body.append(d)
  d.showModal()
  // 열자마자 '닫기'에 테두리가 생기지 않게 창 자체에 초점을 둔다.
  d.tabIndex=-1
  d.focus()
  return {d,head,body,error}
}
export function toast(message,undo) {
  const t=document.querySelector('#toast')
  clearTimeout(t.timer)
  t.replaceChildren(el('span','',message))
  if(undo) t.append(btn('실행 취소',async e=>{
    clearTimeout(t.timer)
    e.currentTarget.disabled=true
    try {await undo(); toast('거래를 복원했습니다')}
    catch {toast('복원 실패 · 다시 시도해 주세요',undo)}
  }))
  t.timer=setTimeout(()=>t.replaceChildren(),undo?9000:3500)
}
export async function busy(root,task,error) {
  if(root.busy) return
  root.busy=true
  root.setAttribute('aria-busy','true')
  const enabled=root.querySelectorAll('button:enabled,input:enabled,select:enabled,textarea:enabled')
  enabled.forEach(n=>n.disabled=true)
  if(error) error.textContent=''
  try {await task()}
  catch {
    const msg='요청을 완료하지 못했습니다. 연결과 처리 결과를 확인해 주세요.'
    if(error) error.textContent=msg
    else toast(msg)
  } finally {
    enabled.forEach(n=>n.disabled=false)
    root.busy=false
    root.removeAttribute('aria-busy')
  }
}
export function confirmAction(title,description,label,task) {
  const {d,body,error}=sheet(title,'취소')
  body.append(el('p','',description),btn(label,()=>busy(d,async()=>{
    await task()
    d.close()
  },error),'danger full'))
}
