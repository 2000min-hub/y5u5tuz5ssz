import {budgetState,budgetStage,dailyLimit,won} from './lib.js'
import {btn,el} from './ui.js'
import {drawFish} from './fish.js'
import {fire} from './fire.js'

// Geometry and timing from design/motion, in 390 × 330 logical pixels.
const W=390,H=330
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const out=x=>1-(1-clamp(x))**3
const {sin,cos,exp,PI}=Math
const tau=2*PI
// Closed-form underdamped step response. No integration or frame history.
function spring(ms){
  const s=Math.max(0,ms)/1000
  return 1-exp(-7.3*s)*(cos(7.7*s)+7.3/7.7*sin(7.7*s))
}
const blue=['#c3defe','#f3f9ff','#102340','#405a7c','#96c8ff','#508ff4','#236ce0','#104bb7','#072969','#addfff','#deefff']
const amber=['#ffc98f','#fff0dc','#3d1608','#7a3412','#ffc27a','#ff9445','#ee6426','#cf3f22','#8f1d24','#ffe6ae','#fff0dc']

const nightBlue=['#122844','#193658','#f0f7ff','#c1dcff',...blue.slice(4)]
const nightAmber=['#401c15','#592819','#fff6eb','#ffd4a4',...amber.slice(4)]
const interpolate=(a,b,u)=>u<=0?a:u>=1?b:a+BigInt(Math.round(Number(b-a)*u))

function painter(ctx,header,state,count,from,fish,seenFish) {
  const {budget,remaining,days,stage}=state
  const prior=budgetStage(budget,budget-from)
  const entering=stage==='over'&&prior!=='over'
  const leaving=stage!=='over'&&prior==='over'
  const school={count:fish,seen:seenFish,entering,leaving}
  const changed=from!==remaining
  const strength=Math.min(30,11+48*Math.abs(Number(from-remaining)/Number(budget)))
  const height=n=>282-200*clamp(Number(n)/Number(budget))
  function stateAt(t) {
    const age=changed?t:5000
    const start=leaving?0n:from
    const end=entering?0n:remaining
    const move=age-(leaving?200:0)
    const drain=clamp(age/520)
    const level=entering?height(from)+(387-height(from))*drain**2.3:
      height(start)+(height(end)-height(start))*spring(move-105)
    const shown=interpolate(start,end,smooth(entering?age/445:(move-120)/590))
    const warm=entering?Number(prior==='warn'):
      prior===stage||leaving&&stage==='warn'?Number(stage==='warn'):stage==='warn'?smooth((age-260)/740):1-smooth((age-260)/740)
    const red=entering?smooth((age-300)/300):leaving?1-smooth(age/380):Number(stage==='over')
    return {t,age,move,level,shown,warm,red,start,end}
  }

  function gradient(y,end,colors){
    const g=ctx.createLinearGradient(0,y,0,end)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    return g
  }
  function light(x,y,rx,ry,color,alpha){
    ctx.save()
    ctx.translate(x,y);ctx.scale(rx,ry)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(1,'rgb(from '+color+' r g b / 0)')
    ctx.globalAlpha*=alpha;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  // Superpose the first basin mode and shorter reflected waves with phase lag at depth.
  function surface(f,k){
    const s=f.t/1000,amp=1-.22*f.warm
    const a=f.move
    const u=Math.max(0,a-90-55*k)/1000
    const impulse=strength*(1-.21*k)*exp(-u/.68)
    const tilt=impulse*sin(10.6*u),ripple=impulse*sin(14*u)*exp(-u*.75)
    return x=>{
      const v=x/W
      let h=k===0?4.9*sin(tau*(x-59*s)/305)+1.45*sin(tau*(x-85*s)/156+.4):
        k===1?-3+6.4*sin(tau*(x+43*s)/365+1.1)+1.9*cos(12*v-2*s):
        -6+8*sin(tau*(x-29*s)/482+3.9)
      h+=tilt*cos(PI*v)+ripple*.46*cos(3*PI*v+.55*k)
      return f.level+amp*h
    }
  }
  function path(fn,dy=0){
    const line=new Path2D()
    line.moveTo(-2,fn(-2)+dy)
    for(let x=0;x<=392;x+=2)line.lineTo(x,fn(x)+dy)
    return line
  }
  function fillBelow(line,color){
    const area=new Path2D(line)
    area.lineTo(392,H+40);area.lineTo(-2,H+40);area.closePath()
    ctx.fillStyle=color;ctx.fill(area)
    return area
  }
  function fillPath(line){
    const area=new Path2D(line)
    area.lineTo(392,H+60);area.lineTo(-2,H+60);area.closePath()
    return area
  }
  function bubbles(f,front){
    function dot(x,u,r,a){
      const y=312-(312-front(x))*u
      ctx.globalAlpha=a*sin(PI*u)**.65
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
    }
    ctx.save();ctx.fillStyle='white'
    for(let i=0;i<17;i++){
      const u=(i*.618+f.t/(4200+i%6*860))%1
      dot((i*139+16)%390+4*sin(i+u*7),u,.65+(i*7%11)*.14,(i%2?1-f.warm:1)*.31)
    }
    const age=f.move
    for(let i=0;i<6;i++){
      const u=clamp((age-126-i*43)/(850+i*61))
      if(u>0&&u<1)dot(25+i*69+7*sin(6*u+i),u,1+i%3*.46,.34)
    }
    ctx.restore()
  }
  function water(f,p,front,line,top,dark){
    const y=f.level
    ctx.fillStyle=gradient(0,255,p.slice(0,2));ctx.fillRect(0,-top,W,H+top)
    light(310,100,247,152,'white',dark ? .07 : .68)
    if(y>349)return
    ctx.save()
    ctx.globalAlpha=.48;fillBelow(path(surface(f,2)),p[4])
    ctx.globalAlpha=.58;fillBelow(path(surface(f,1)),gradient(y-15,y+32,[p[4],p[5]]))
    ctx.restore()
    const sea=fillBelow(line,gradient(y-8,329,p.slice(6,9)))
    ctx.save();ctx.clip(sea)
    light(44+28*sin(f.t/910),y-8,220,122,p[5],.57)
    light(352,y+49,153,115,p[8],.32)
    // Subsurface refraction follows the same contour, tapering across each crest.
    for(const [width,alpha] of [[17,.06],[9,.09],[4,.16],[1.8,.82]]){
      ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.strokeStyle=p[9];ctx.stroke(line)
    }
    ctx.globalAlpha=1
    if(!entering||!f.red)drawFish(ctx,f,school,false)
    bubbles(f,front)
    ctx.fillStyle=gradient(287,313,['#00173200','#00173233']);ctx.fillRect(0,287,W,40)
    ctx.restore()
    return sea
  }
  function label(str,x,y,size,weight,color,align='center',max=350){
    ctx.font=weight+' '+size+'px system-ui, "Apple SD Gothic Neo", sans-serif'
    ctx.textAlign=align;ctx.fillStyle=color
    ctx.fillText(str,x,y,max)
  }
  function amount(n,color,over=false,roll=null){
    // Right-align place values even when a leading digit or separator disappears.
    const target=n.toLocaleString('ko-KR'),source=roll?roll.from.toLocaleString('ko-KR'):target
    const length=Math.max(source.length,target.length)
    const before=source.padStart(length),after=target.padStart(length)
    ctx.font='700 50px system-ui, sans-serif'
    const digit=ctx.measureText('0').width-1.6
    const width=c=>c===' '?0:c===','?11:digit
    const progress=roll?smooth((roll.age-115)/510):1
    const widths=Array.from(after,(c,i)=>width(before[i])*(1-progress)+width(c)*progress)
    const total=widths.reduce((a,b)=>a+b,0)+28+(over?28:0)
    const scale=Math.min(1,346/total)
    ctx.save()
    ctx.translate(195,156)
    ctx.scale(scale,scale)
    ctx.translate(-195,-156)
    let x=195-total/2
    if(over){label('+',x+12,173,34,550,color);x+=28}
    for(const [i,c] of [...after].entries()){
      const mid=x+widths[i]/2
      if(roll && before[i]!==c){
        const u=smooth((roll.age-115-35*(1-Math.min(4,i)))/510)
        ctx.save()
        ctx.beginPath();ctx.rect(x-2,131,widths[i]+4,51);ctx.clip()
        const alpha=ctx.globalAlpha
        ctx.globalAlpha=alpha*(1-u*u)
        label(before[i],mid,175+48*u,50,700,color)
        ctx.globalAlpha=alpha*(1-(1-u)**2)
        label(c,mid,175-48*(1-u),50,700,color)
        ctx.restore()
      }else label(c,mid,175,50,700,color)
      x+=widths[i]
    }
    label('원',x+16,174,26,650,color)
    ctx.restore()
  }
  function footer(shown,sub,color){
    const spent=budget-shown
    const percent=Number(spent)/Number(budget)*100
    label('이번 달 지출 '+won(spent)+' · '+count+'건',195,246,13,560,color)
    label('월 예산  '+won(budget),21,280,13,520,sub,'left',198)
    label(percent.toFixed(shown<0n?1:0)+'% 사용',369,280,13,650,color,'right',140)
  }
  function ink(f,p,wet){
    const color=wet?'#fff':p[2],sub=wet?p[10]:p[3]
    ctx.save()
    if(entering)ctx.globalAlpha=1-smooth((f.age-360)/130)
    label('이번 달 남은 예산',195,113,15,600,sub)
    if(!entering&&f.move<710)amount(f.end,color,false,{age:f.move,from:f.start})
    else amount(f.shown,color)
    label('하루 '+won(dailyLimit(f.shown,days))+'까지',195,208,15,560,color)
    footer(f.shown,sub,color)
    ctx.restore()
  }
  function sparks(f,power,top){
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    const s=f.t/1000,total=Math.round(16+26*power)
    for(let i=0;i<total;i++){
      const u=(i*.618+s/(2.1+i%7*.42))%1
      const x=(i*97+31)%390+15*sin(u*6+i)+9*sin(s*1.7+i*2.4)
      const y=H-(H+top)*(.05+.95*u)
      ctx.globalAlpha=f.red*sin(PI*u)**.7*(.45+.4*sin(s*9+i*1.9)**2)
      ctx.fillStyle=i%3?'#ff8a2b':'#ffd27a'
      ctx.beginPath();ctx.ellipse(x,y,.7+i%4*.35,1.2+i%4*.7,.35*sin(u*6+i),0,tau);ctx.fill()
    }
    ctx.restore()
  }
  function overdraw(f,top){
    const a=entering?f.age:5000,u=Math.max(0,a-540)
    // 돌아갈 때는 물의 숫자가 드러나기 전에 초과 금액을 먼저 지운다.
    const fade=leaving?smooth((f.red-.7)/.3):1
    // 많이 넘을수록 불이 커진다. 두 배를 쓰면 최대.
    const power=.3+.7*Math.sqrt(clamp(Number(-(remaining<0n?remaining:from))/Number(budget)))
    ctx.save()
    const flames=fire(W,H+top,f.t/1000,power,f.red)
    if(flames)ctx.drawImage(flames,0,-top,W,H+top)
    else {
      const edge=H+24-(H+48+top)*f.red
      ctx.clip(fillPath(path(x=>edge+9*sin(tau*x/300+a/90)+4*sin(tau*x/140-a/70))))
      ctx.fillStyle=gradient(0,H,['#2a0508','#761112','#d8420f'])
      ctx.fillRect(0,-top,W,H+top)
    }
    sparks(f,power,top)
    // 글자 뒤만 살짝 눌러서 불 위에서도 읽히게 한다.
    light(195,160,250,120,'#1c0203',.58*f.red)
    light(60,276,190,52,'#7d1003',.72*f.red)
    light(335,276,170,52,'#7d1003',.72*f.red)
    if(entering&&u<2500){
      light(195,300,380,330,'#ff9a3c',.55*exp(-u/235))
      ctx.translate(0,7*exp(-u/136)*sin(u/30))
    }
    drawFish(ctx,f,school,true)
    ctx.shadowColor='#1a0204cc';ctx.shadowBlur=9
    ctx.globalAlpha=out((a-480)/280)*fade
    label('이번 달 예산 초과',195,113,15,600,'#ffe0c4')
    ctx.globalAlpha=out((a-520)/340)*fade
    ctx.translate(0,9*(1-out((a-520)/340)))
    const excess=entering?interpolate(0n,-remaining,out((a-525)/420)):
      interpolate(-from,leaving?0n:-remaining,smooth(f.age/(leaving?380:590)))
    amount(excess,'white',true)
    ctx.globalAlpha=out((a-660)/340)*fade
    label('이번 달 지출 '+won(budget+excess)+' · '+count+'건',195,208,15,550,'#ffe6d2')
    label('월 예산  '+won(budget),21,280,13,520,'#ffe0c4','left',198)
    label((Number(budget+excess)/Number(budget)*100).toFixed(1)+'% 사용',369,280,13,650,'white','right',140)
    ctx.restore()
  }
  return function draw(ms,top,dark,open){
    const f=stateAt(ms)
    f.open=open
    header.classList.toggle('light',dark||f.red>.83)
    if(f.red<1){
      const front=surface(f,0),line=path(front)
      const cool=dark?nightBlue:blue,hot=dark?nightAmber:amber
      const p=cool.map((c,i)=>f.warm===0?c:f.warm===1?hot[i]:
        'color-mix(in oklab, '+c+', '+hot[i]+' '+f.warm*100+'%)')
      const sea=water(f,p,front,line,top,dark)
      ctx.save()
      if(sea){
        const air=new Path2D(sea);air.rect(0,0,W,H);ctx.clip(air,'evenodd')
      }
      ink(f,p,false);ctx.restore()
      if(sea){ctx.save();ctx.clip(sea);ink(f,p,true);ctx.restore()}
    }
    if(f.red)overdraw(f,top)
  }
}

export function mountBudget(main,header,key,amount,{net,count},today,edit,fish=0) {
  const state=budgetState(amount,net,today)
  const {budget,remaining,stage,limit}=state
  const status=stage==='over'?'이번 달 예산 '+won(-remaining)+' 초과':
    '이번 달 남은 예산 '+won(remaining)+', 하루 '+won(limit)+'까지'+(stage==='warn'?', 80% 이상 사용':'')
  const schoolLabel=(stage==='over'?'물고기 뼈 ':'물고기 ')+fish+'마리'
  const label=status+', '+schoolLabel+', 월 예산 '+won(budget)+', 이번 달 지출 '+won(net)+' '+count+'건, 한 달 예산 편집'
  const canvas=el('canvas')
  canvas.setAttribute('aria-hidden','true')
  main.append(btn(canvas,edit,'budget-hero',label))
  const fishKey=key+':fish'
  let from=budget,seenFish=fish
  try {
    const saved=localStorage.getItem(key)
    const savedFish=localStorage.getItem(fishKey)
    if(/^\d+$/.test(savedFish))seenFish=Number(savedFish)
    if(/^-?\d+$/.test(saved))from=BigInt(saved)
  } catch {}
  const ctx=canvas.getContext('2d')
  const draw=painter(ctx,header,state,count,from,fish,seenFish)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const rect=canvas.getBoundingClientRect()
  let active=rect.bottom>0&&rect.top<window.innerHeight
  let disposed=false,seen=false,frame,previous,lastDraw,top,dark
  const offset=from===remaining?5000:0
  let elapsed=offset
  function paint(){
    if(!seen){
      seen=true
      try {localStorage.setItem(key,String(remaining))} catch {}
      try {localStorage.setItem(fishKey,String(fish))} catch {}
    }
    draw(elapsed,top,dark,reduced.matches?5000:elapsed-offset)
  }
  function tick(now){
    if(previous!=null)elapsed+=now-previous
    previous=now
    if(elapsed<1800||lastDraw==null||now-lastDraw>=1000/30-.1){
      paint()
      lastDraw=now
    }
    frame=requestAnimationFrame(tick)
  }
  function refresh(){
    cancelAnimationFrame(frame)
    previous=lastDraw=null
    if(disposed||!active||document.hidden)return
    const ratio=Math.min(3,window.devicePixelRatio||1)
    const {width,height}=canvas.getBoundingClientRect()
    if(!width||!height)return
    top=height-H
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    ctx.setTransform(canvas.width/W,0,0,ratio,0,top*ratio)
    dark=getComputedStyle(document.documentElement).colorScheme==='dark'
    if(reduced.matches)elapsed=Math.max(elapsed,5000)
    paint()
    if(!reduced.matches)frame=requestAnimationFrame(tick)
  }
  const visibility=new IntersectionObserver(entries=>{
    const visible=entries.at(-1).isIntersecting
    if(visible===active)return
    active=visible
    refresh()
  })
  const resize=new ResizeObserver(refresh)
  const theme=new MutationObserver(refresh)
  refresh()
  visibility.observe(canvas)
  resize.observe(canvas)
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme']})
  reduced.addEventListener('change',refresh)
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('resize',refresh)
  return ()=>{
    disposed=true
    cancelAnimationFrame(frame)
    visibility.disconnect()
    resize.disconnect()
    theme.disconnect()
    reduced.removeEventListener('change',refresh)
    document.removeEventListener('visibilitychange',refresh)
    window.removeEventListener('resize',refresh)
  }
}
