import {el,btn} from './ui.js'

// 추억의 MP3: 첫 화면 전체가 기기 한 대다. 액정은 점 172×206개짜리 그림이고,
// 누르기와 읽기는 그 위에 겹친 투명한 진짜 버튼이 맡는다.
// 한글은 점 하나를 넷으로 쪼개 찍어야 획이 뭉개지지 않는다.
const FINE=2
const W=172, H=206, SHOWN=7, ROW=22
const INK='#16233a', PAPER='#b4cbdc', NIGHT='#1a2740', GLOW='#b9cfe0'
// 숫자는 어느 폰에서나 같게 보이도록 점으로 직접 찍는다.
const small={0:'111101101101111',1:'010110010010111',2:'111001111100111',3:'111001111001111',4:'101101111001001',
  5:'111100111001111',6:'111100111101111',7:'111001001010010',8:'111101111101111',9:'111101111001111','-':'000000111000000'}
const large={0:'01110100011000110001100011000101110',1:'00100011000010000100001000010001110',2:'01110100010000100110010001000011111',
  3:'01110100010000100110000011000101110',4:'00010001100101010010111110001000010',5:'11111100001111000001000011000101110',
  6:'01110100001000011110100011000101110',7:'11111000010001000100010000100001000',8:'01110100011000101110100011000101110',
  9:'01110100011000101111000010000101110','-':'00000000000000011111000000000000000'}
const units={만:'1110100101010010101101110100000010010000001111100',억:'0100010101011101000100100010000000001111100000100'}
const sum=(s,f)=>[...s].reduce((n,c)=>n+f(c),0)
const smallWidth=s=>sum(s,c=>c===','||c==='.'?2:units[c]?8:4)-1
const largeWidth=(s,k)=>(sum(s,c=>c===','?2:6)-1)*k

// 휠을 돌린 각도를 칸 수로 바꾼다. 한 바퀴에 15칸.
export const STEP=24
export function turn(last,next,rest=0) {
  let d=next-last
  if(d>180)d-=360
  if(d<-180)d+=360
  const all=rest+d, steps=Math.trunc(all/STEP)+0
  return {steps,rest:all-steps*STEP}
}
export const clamp=(n,max)=>Math.max(0,Math.min(max,n))

let view='cal', index=0, unit, root, screen, hits, live, model, slide=0
const helpKey='ledger-mp3-help'
let helped=false
function needHelp() {
  try {return !helped&&!localStorage.getItem(helpKey)} catch {return !helped}
}
export function resetPlayer(clear) {
  view='cal';index=0
  // 로그아웃하면 거래 내용이 메모리에 남지 않게 비운다.
  if(clear&&root){cancelAnimationFrame(slide);root=screen=hits=live=model=null}
}
export const playerOn=()=>Boolean(root?.isConnected)

function painter(x,ink,bg) {
  const px=(a,b,w=1,h=1,c=ink)=>{x.fillStyle=c;x.fillRect(a,b,w,h)}
  const bits=(s,w,a,b,k,c)=>{for(let i=0;i<s.length;i++)if(s[i]==='1')px(a+i%w*k,b+Math.floor(i/w)*k,k,k,c)}
  function num(s,a,b,k=1,c=ink) {
    for(const ch of s) {
      if(ch===','){px(a,b+6*k,k,2*k,c);px(a-k,b+8*k,k,k,c);a+=2*k}
      else {bits(large[ch]||'',5,a,b,k,c);a+=6*k}
    }
    return a
  }
  function tiny(s,a,b,c) {
    for(const ch of s) {
      if(ch===','||ch==='.'){px(a,b+4,1,ch===','?2:1,c);a+=2}
      else if(units[ch]){bits(units[ch],7,a,b-1,1,c);a+=8}
      else {bits(small[ch]||'',3,a,b,1,c);a+=4}
    }
  }
  if(!unit){
    const c=el('canvas');c.width=W*FINE;c.height=20*FINE
    unit=c.getContext('2d',{willReadFrequently:true})
  }
  x.setTransform(FINE,0,0,FINE,0,0)
  x.imageSmoothingEnabled=false
  const wide=s=>Math.ceil(unit.measureText(s).width/FINE)
  function text(s,a,b,{size=12,c=ink,at='left',max=W}={}) {
    unit.font=`500 ${size*FINE}px "Apple SD Gothic Neo",sans-serif`
    unit.textBaseline='top'
    s=[...s].slice(0,40).join('')
    if(wide(s)>max) {
      while(s&&wide(s+'…')>max)s=[...s].slice(0,-1).join('')
      s=s.trimEnd()+'…'
    }
    const n=Math.min(W,wide(s)), w=W*FINE, h=20*FINE, dot=1/FINE
    unit.clearRect(0,0,w,h)
    unit.fillStyle='#000'
    unit.fillText(s,0,2*FINE)
    if(at==='right')a-=n
    if(at==='center')a-=n>>1
    const d=unit.getImageData(0,0,w,h).data
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(d[(j*w+i)*4+3]>115)px(a+i*dot,b+j*dot,dot,dot,c)
    return a+n
  }
  return {px,num,tiny,text,bg,ink}
}
function titleBar(p,title,left) {
  const {px,text,bg}=p
  if(left) {
    px(3,2,38,13)
    text(left,22,2,{size:11,c:bg,at:'center',max:36})
  } else for(let i=0;i<4;i++)px(5+i,5+i,1,7-2*i)
  text(title,86,2,{at:'center',max:86})
  px(149,4,17,9);px(150,5,15,7,bg);px(166,6,1,5)
  const cells=model.gauge===undefined?3:model.over?0:Math.ceil(model.gauge*3)
  for(let i=0;i<cells;i++)px(151+i*5,6,4,5)
  px(0,17,W,1)
}
function hit(label,x,y,w,h,run,current) {
  const b=btn('',run,'',label)
  b.style.left=`calc(var(--dot)*${x})`;b.style.top=`calc(var(--dot)*${y})`
  b.style.width=`calc(var(--dot)*${w})`;b.style.height=`calc(var(--dot)*${h})`
  if(current)b.setAttribute('aria-current','true')
  return b
}
const rowsOf=()=>view==='menu'?menu():
  [...model.items(model.date),{name:'+ 이 날짜에 추가',run:()=>model.add()}]
function menu() {
  return [{name:'카테고리',value:'>',run:()=>model.go(1)},
    {name:'확인할 거래',value:model.pending?String(model.pending):'>',run:()=>model.go(2)},
    {name:'설정',value:'>',run:()=>model.go(3)},
    {name:'한 달 예산',value:'>',run:model.budget},
    {name:'월 선택',value:'>',run:model.pick},
    {name:'휠 쓰는 법',value:'>',run:()=>change('help')}]
}
function calendar(p) {
  const {px,num,tiny,text,bg,ink}=p, m=model, areas=[]
  titleBar(p,m.title,m.unsure?'확인 '+(m.unsure>99?'99+':m.unsure):'')
  if(m.unsure)areas.push(hit('확인할 거래 '+m.unsure+'건은 합계에 미포함',0,0,46,18,()=>m.go(2)))
  areas.push(hit(m.title+', 월 선택',48,0,76,18,m.pick))
  const k=largeWidth(m.amount,2)+66<=W?2:1
  text(m.label,6,k===2?23:22,{max:52})
  num(m.amount,W-19-largeWidth(m.amount,k),k===2?22:26,k)
  text('원',W-5,24,{at:'right'})
  if(m.gauge!==undefined) {
    px(6,43,160,7);px(7,44,158,5,bg)
    for(let i=0;i<Math.round(m.gauge*31);i++)px(8+i*5,45,4,3)
  } else px(6,46,160,1)
  if(m.today!==undefined) {
    const end=num(m.today,text('오늘',6,53,{size:11})+2,55)
    text('원',end,53,{size:11})
    const a=text('일 남음',W-6,53,{size:11,at:'right'})-Math.ceil(unit.measureText('일 남음').width/FINE)
    num(String(m.left),a-1-largeWidth(String(m.left),1),55)
  } else text(m.note,6,53,{size:11,max:160})
  areas.push(hit(m.summary,0,18,W,50,m.budget))
  px(0,68,W,13);
  [...'일월화수목금토'].forEach((c,i)=>text(c,14+i*24,69,{size:11,c:bg,at:'center'}))
  const tall=m.start+m.days.length>35?20:24
  m.days.forEach((d,i)=>{
    const n=m.start+i,x=2+n%7*24,y=82+Math.floor(n/7)*tall,on=d.key===m.date,c=on?bg:ink
    if(on)px(x,y,24,tall)
    else if(d.now){px(x+1,y,22,1);px(x+1,y+tall-1,22,1);px(x,y+1,1,tall-2);px(x+23,y+1,1,tall-2)}
    const t=String(i+1)
    num(t,x+12-Math.ceil(largeWidth(t,1)/2),y+3,1,c)
    let s=d.text
    if(smallWidth(s)>23)s=s.replace(/\.\d/,'')
    // 그래도 칸보다 넓으면(-1234만) 억으로 줄인다. 정확한 금액은 내역에 있다.
    if(smallWidth(s)>23&&s.endsWith('만'))s=(parseInt(s)/10000).toFixed(1)+'억'
    if(s)tiny(s,x+12-Math.ceil(smallWidth(s)/2),y+(tall===20?13:14),c)
    areas.push(hit(d.label,x,y,24,tall,()=>{m.select(d.key);change('day')},on))
  })
  return areas
}
function list(p) {
  const {px,num,text,bg,ink}=p, rows=rowsOf(), day=view==='day', areas=[]
  index=clamp(index,rows.length-1)
  const room=day?SHOWN:SHOWN+1, top=clamp(index-room+1,Math.max(0,rows.length-room))
  titleBar(p,day?model.dayTitle(model.date):'메뉴')
  rows.slice(top,top+room).forEach((r,i)=>{
    const y=19+i*ROW,on=top+i===index,c=on?bg:ink
    if(on)px(0,y,W,ROW)
    let right=W-6
    if(top>0||rows.length>room)right-=5
    let room2=right-6
    if(r.value==='>'){for(let j=0;j<4;j++){px(right-4+j,y+7+j,1,1,c);px(right-4+j,y+14-j,1,1,c)}room2-=12}
    else if(r.value) {
      const digits=/^[-\d,]+$/.test(r.value)
      if(digits){const w=largeWidth(r.value,1);num(r.value,right-w,y+8,1,c);room2-=w+6}
      else {text(r.value,right,y+4,{c,at:'right',size:12,max:60});room2-=Math.ceil(unit.measureText(r.value).width/FINE)+6}
    }
    text(r.name,6,y+3,{size:13,c,max:room2})
    areas.push(hit(r.label||r.name+(r.value&&r.value!=='>'?' '+r.value:''),0,y,W,ROW,()=>{index=top+i;draw();r.run()},on))
  })
  if(rows.length>room) {
    const h=room*ROW,b=Math.max(8,Math.round(h*room/rows.length))
    px(W-4,19,1,h)
    px(W-5,19+Math.round((h-b)*top/(rows.length-room)),3,b)
  }
  if(day) {
    const s=model.sum(model.date)
    px(0,185,W,1)
    if(rows.length>room)areas.push(hit('내역 더 보기',0,185,W,21,()=>{index=top+room<rows.length?Math.min(top+room*2,rows.length)-1:0;draw();say()}))
    text('합계',6,187,{size:13})
    num(s,W-6-largeWidth(s,1),193)
  }
  return areas
}
function help(p) {
  const {text,px}=p
  titleBar(p,'휠 쓰는 법');
  [['돌리기','날짜 옮기기'],['날짜 누르기','그날 내역'],['가운데 +','거래 추가'],['MENU','메뉴 · 뒤로'],['앞뒤 버튼','지난달·다음 달'],['재생 버튼','오늘로']].forEach(([a,b],i)=>{
    text(a,6,22+i*24,{size:12})
    text(b,W-6,22+i*24,{size:12,at:'right'})
    px(6,42+i*24,160,1)
  })
  text('아무 데나 누르면 시작',86,180,{size:12,at:'center'})
  return [hit('휠을 돌리면 날짜가 움직이고, 날짜를 누르면 그날 내역이 나와요. 가운데는 거래 추가, 메뉴는 메뉴와 뒤로 가기, 앞뒤 버튼은 지난달과 다음 달, 재생 버튼은 오늘이에요. 시작하기',0,0,W,H,closeHelp)]
}
function closeHelp() {
  helped=true
  if(!model.demo)try {localStorage.setItem(helpKey,'1')} catch {}
  change('cal',-1)
}
function draw(move=0) {
  const x=screen.getContext('2d'), night=model.over&&view!=='help'
  const before=move&&!matchMedia('(prefers-reduced-motion: reduce)').matches?copy(screen):null
  const p=painter(x,night?GLOW:INK,night?NIGHT:PAPER)
  p.px(0,0,W,H,p.bg)
  hits.replaceChildren(...(view==='cal'?calendar:view==='help'?help:list)(p))
  root.dataset.view=view
  if(night)root.dataset.night='';else delete root.dataset.night
  const center=root.querySelector('.mp3-center')
  center.setAttribute('aria-label',view==='cal'?model.dayTitle(model.date)+'에 거래 추가':view==='help'?'시작하기':'선택')
  cancelAnimationFrame(slide)
  if(!before)return
  // 진짜 기기처럼 액정 안만 옆으로 넘어간다.
  const after=copy(screen),began=performance.now()
  function step(now) {
    const t=Math.min(1,Math.max(0,(now-began)/190)),d=Math.round(W*(1-(1-t)**2))*move
    x.drawImage(before,-d,0,W,H);x.drawImage(after,W*move-d,0,W,H)
    if(t<1)slide=requestAnimationFrame(step)
  }
  step(began)
}
function copy(from) {
  const c=el('canvas');c.width=W*FINE;c.height=H*FINE
  c.getContext('2d').drawImage(from,0,0)
  return c
}
function change(next,move=1) {
  view=next;index=0
  draw(move)
}
function say() {
  live.textContent=view==='cal'?model.days.find(d=>d.key===model.date)?.label||'':rowsOf()[index]?.name||''
}
function step(n) {
  if(!model||view==='help')return
  if(view==='cal') {
    const at=model.days.findIndex(d=>d.key===model.date)
    model.select(model.days[clamp(at+n,model.days.length-1)].key)
  } else index=clamp(index+n,rowsOf().length-1)
  draw();say()
}
function skip(n) {
  if(!model)return
  if(view!=='day')return model.shift(n)
  const at=model.days.findIndex(d=>d.key===model.date)+n
  if(!model.days[at])return
  model.select(model.days[at].key)
  index=0;draw(n);say()
}
function press(kind) {
  if(!model)return
  if(view==='help')return closeHelp()
  if(kind==='menu')return view==='cal'?change('menu',-1):change('cal',view==='menu'?1:-1)
  if(kind==='play') {
    const now=model.days.find(d=>d.now)
    if(!now){view='cal';index=0;return model.home()}
    model.select(now.key)
    change('cal',view==='cal'?0:-1)
    return say()
  }
  if(view==='cal')return model.add()
  rowsOf()[index].run()
}
function wheel() {
  const svg=(cls,d)=>{
    const make=t=>document.createElementNS('http://www.w3.org/2000/svg',t),s=make('svg'),q=make('path')
    s.setAttribute('viewBox','0 0 34 16');s.setAttribute('aria-hidden','true');q.setAttribute('d',d);s.append(q)
    s.setAttribute('class',cls)
    return s
  }
  const ring=el('div','mp3-wheel',
    btn('MENU',()=>press('menu'),'mp3-menu','메뉴, 뒤로'),
    btn(svg('','M18 8l12-7v14zM6 8l12-7v14zM4 1h2v14H4z'),()=>skip(-1),'mp3-back','이전'),
    btn(svg('','M16 8L4 1v14zM28 8L16 1v14zM28 1h2v14h-2z'),()=>skip(1),'mp3-next','다음'),
    btn(svg('','M7 1l12 7-12 7zM21 1h3.5v14H21zM27 1h3.5v14H27z'),()=>press('play'),'mp3-play','오늘로'),
    btn('',()=>press('center'),'mp3-center'))
  let angle=null, rest=0, moved=0, id
  const read=e=>{
    const r=ring.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
    return {deg:Math.atan2(y,x)*180/Math.PI,far:Math.hypot(x,y)/r.width}
  }
  ring.onpointerdown=e=>{
    if(!e.isPrimary)return
    const {deg,far}=read(e)
    moved=0;rest=0;id=e.pointerId
    angle=far>.17?deg:null
  }
  ring.onpointermove=e=>{
    if(angle===null||e.pointerId!==id)return
    if(e.pointerType==='mouse'&&!e.buttons){angle=null;return}
    const {deg,far}=read(e)
    // 가운데를 지나면 각도가 튀므로 건너뛴다.
    if(far<.17){angle=undefined;return}
    if(angle===undefined){angle=deg;return}
    const old=rest,t=turn(angle,deg,rest)
    moved+=Math.abs(t.steps*STEP+t.rest-old)
    angle=deg;rest=t.rest
    if(moved>10)ring.setPointerCapture(id)
    if(t.steps)step(t.steps)
  }
  ring.onpointerup=ring.onpointercancel=()=>{angle=null}
  // 돌리다 손을 뗀 것은 누른 것이 아니다.
  ring.addEventListener('click',e=>{
    if(moved>10&&e.detail){e.stopPropagation();e.preventDefault()}
    moved=0
  },true)
  return ring
}
function fit() {
  if(!playerOn())return
  const s=getComputedStyle(root),ratio=window.devicePixelRatio||1
  const wide=root.clientWidth-26,high=root.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom)
  // 점 하나가 화면 점 여러 개와 딱 맞아야 글씨가 번지지 않는다.
  let n=Math.floor(Math.min(wide/W,2.34)*ratio/FINE)*FINE
  while(n>ratio&&n>FINE&&H*n/ratio+12+200>high)n-=FINE
  const dot=Math.max(1,n)/ratio
  root.style.setProperty('--dot',dot+'px')
  root.style.setProperty('--wheel',clamp(high-H*dot-12-28,Math.min(300,root.clientWidth-84))+'px')
}
export function mountPlayer(main,next) {
  model=next
  if(needHelp()&&view==='cal')view='help'
  if(!playerOn()) {
    screen=el('canvas');screen.width=W*FINE;screen.height=H*FINE
    screen.setAttribute('aria-hidden','true')
    hits=el('div','mp3-hits');live=el('div','mp3-say');live.setAttribute('role','status')
    const glass=el('div','mp3-glass',screen,hits)
    let from
    glass.ontouchstart=e=>{from=e.touches[0]}
    glass.ontouchend=e=>{
      const to=e.changedTouches[0],dx=to.clientX-from.clientX
      const dy=to.clientY-from.clientY
      if(view==='help')return
      if(Math.abs(dx)>60&&Math.abs(dy)<35){e.preventDefault();skip(dx>0?-1:1)}
      else if(view!=='cal'&&Math.abs(dy)>30){e.preventDefault();step(-Math.round(dy/35)||-Math.sign(dy))}
    }
    root=el('section','mp3-box',el('div','mp3-lcd',glass),wheel(),live)
    // 키보드에서는 화살표가 휠을 대신한다.
    root.onkeydown=e=>{
      const n={ArrowRight:1,ArrowDown:view==='cal'?7:1,ArrowLeft:-1,ArrowUp:view==='cal'?-7:-1}[e.key]
      if(!n||!model)return
      e.preventDefault()
      step(n)
      hits.querySelector('[aria-current]')?.focus()
    }
    if(!mountPlayer.bound){window.addEventListener('resize',fit);mountPlayer.bound=true}
    main.replaceChildren(root)
  }
  fit()
  draw()
}
// 다른 달을 읽는 동안 기기는 그대로 두고 액정만 바꾼다.
export function playerWait(title) {
  cancelAnimationFrame(slide)
  const p=painter(screen.getContext('2d'),INK,PAPER)
  model={}
  p.px(0,0,W,H,PAPER)
  titleBar(p,title)
  p.text('불러오는 중…',86,92,{at:'center'})
  hits.replaceChildren()
  delete root.dataset.night
  live.textContent=title+' 불러오는 중'
  model=null
}
