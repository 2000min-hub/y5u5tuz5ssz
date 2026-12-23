// 영상 원본과 같은 중심선을 피부와 뼈에 함께 적용한다.
function pose(g,phase){
  const spine=x=>{
    const u=(x+155)/310
    return (3+25*u**2.5)*Math.sin(phase-6.2*u)-6*Math.sin(Math.PI*u)
  }
  const point=(x,y)=>[x,spine(x)+y]
  function start(x,y){g.beginPath();g.moveTo(...point(x,y))}
  function curve(a,b,c,d,x,y){g.bezierCurveTo(...point(a,b),...point(c,d),...point(x,y))}
  function stroke(color,width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
  function solid(color){g.closePath();g.fillStyle=color;g.fill()}
  function wash(a,b,...colors){
    const grad=g.createLinearGradient(0,a,0,b)
    colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color))
    return grad
  }
  function fan(x,y,dx,dy,endX,endY,n){
    start(x,y)
    curve(x+dx*.4,y+dy*.06,x+dx*.52,y+dy,x+dx,y+dy)
    curve(x+dx*.96,y+dy*.58,endX+9,endY,endX,endY)
    curve(endX-15,endY+dy*.1,x+16,y,x,y)
    solid(wash(-68,66,'#ffbd7eac','#ed531bd9','#ffab67ab'))
    for(let j=1;j<n;j++){
      const t=j/n
      start(x+t*(endX-x)*.33,y)
      curve(x+dx*.44,y+dy*.1,x+dx*.7,y+dy*(1-t),x+dx+(endX-x-dx)*t,y+dy+(endY-y-dy)*t)
      stroke('#ffe5b047',.85)
    }
  }
  function skin(){
    fan(43,-4,112,-74,92,8,12)
    fan(43,5,105,67,92,-8,11)
    fan(-89,-36,72,-49,28,-21,10)
    fan(-38,35,52,34,9,32,6)
    // Sample both contours at 40 vertebral stations.
    const side=(i,sign)=>{
      const u=i/40, x=-155+220*u
      const radius=49*Math.sin(Math.PI*u)**.56*(1.44-1.04*u)+10*u**4
      return point(x,sign*radius*(sign<0?1:.93))
    }
    g.beginPath();g.moveTo(...side(0,-1))
    for(let i=1;i<=40;i++)g.lineTo(...side(i,-1))
    for(let i=40;i>=0;i--)g.lineTo(...side(i,1))
    solid(wash(-59,46,'#d84a1e','#F0642A','#FFB36B'))
    for(let i=0;i<7;i++){
      const x=-80+i*15
      for(let j=-2;j<=2;j++){
        if(i+Math.abs(j)*1.6>7)continue
        const y=j*14+(i%2)*5
        start(x,y-7);curve(x+9,y-4,x+9,y+4,x,y+7)
        stroke('#fff3cb38',1.15)
      }
    }
    start(-106,-30);curve(-84,-17,-88,18,-111,31);stroke('#932e1559',1.8)
    fan(-95,9,61,35,-46,18,7)
    g.beginPath();g.arc(...point(-127,-10),5.2,0,7);solid('#382419')
    g.beginPath();g.arc(...point(-128,-11),1.2,0,7);solid('#ffce83')
  }
  function bones(){
    const bone=wash(-8,58,'#F4EAD6','#ffe1ac','#ff984b')
    // Tapered rays and ribs, with a wider root at each joint.
    function ray(x,y,a,b,dx,dy,w){
      w*=1.75
      start(x,y-w/2)
      curve(x+a*.55,y+b*.55,x+a,y+b,x+dx,y+dy)
      curve(x+a+1,y+b+w*.32,x+a*.55+w*.54,y+b*.55+w*.63,x,y+w/2)
      solid(bone)
    }
    for(let i=0;i<14;i++){
      const x=-101+i*11.5, t=i/13, r=7-3.2*t
      start(x,-r);g.lineTo(...point(x+5,-r*.55));g.lineTo(...point(x+11,-r))
      g.lineTo(...point(x+11,r));g.lineTo(...point(x+5,r*.55));g.lineTo(...point(x,r));solid(bone)
      if(i<12){
        const h=48-36*t**1.65
        ray(x+4,1,4,h*.83,21,h,4.7-2*t)
        ray(x+4,-1,9,-h*.77,17,-h*.94,3.7-1.6*t)
      }
      if(i>=2 && i<=7)ray(x+4,-2,16,-50,34,-77+5*(i-2),2.9)
    }
    for(let i=-7;i<=7;i++){
      const v=i/7
      ray(57,0,41,48*v,48+49*Math.abs(v)**1.6,70*v,3)
    }
    start(-155,2);curve(-149,-22,-119,-51,-94,-29)
    curve(-85,-13,-100,4,-103,21);curve(-122,7,-131,0,-155,2);g.closePath()
    const [ex,ey]=point(-127,-10)
    g.moveTo(ex+9,ey);g.arc(ex,ey,9,0,Math.PI*2)
    g.fillStyle=bone;g.fill('evenodd')
    start(-153,6);curve(-142,21,-119,30,-105,19)
    curve(-127,20,-136,12,-153,6);solid(bone)
  }
  return {skin,bones}
}

const tau=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const frames=24
// 각 자세는 처음 쓸 때 한 번만 그린다. 색조도 스프라이트에 포함한다.
const cache=new Map()
function sprite(frame,kind){
  const key=frame*3+kind
  if(cache.has(key))return cache.get(key)
  const canvas=document.createElement('canvas')
  canvas.width=180;canvas.height=130
  const g=canvas.getContext('2d')
  g.scale(.5,.5);g.translate(180,130)
  const body=pose(g,tau*frame/frames)
  if(kind===2)body.bones()
  else {
    body.skin()
    g.globalCompositeOperation='source-atop'
    g.fillStyle=kind===1?'#ffc24a70':'#3f8bff2e'
    g.fillRect(-180,-130,360,260)
  }
  cache.set(key,canvas)
  return canvas
}

// 물고기마다 정해진 집이 있어서 한 마리가 늘어도 나머지는 자리를 지킨다.
// [x, y, 길이, 좌우로 노니는 폭]. 글자 줄 사이와 양옆, 달력(y=306) 위의 빈 곳이다.
const homes=[
  [54,216,50,24],[232,284,48,40],[338,228,46,22],[176,226,34,52],[322,202,36,26],
  [84,296,36,38],[62,202,32,22],[262,262,34,40],[336,296,38,32],[128,262,32,38],
  [180,294,38,40],[40,248,36,16],[262,224,30,44],[356,254,34,14],[290,293,32,34],
  [96,229,30,30],[208,263,28,42],[136,293,30,36],[352,208,28,18],[36,297,28,16],
  [128,223,26,40],[300,250,28,30],[28,206,26,12],[246,297,26,40],[84,257,26,28],
  [212,224,24,50],[366,298,26,10],[166,265,24,40],[308,218,24,26],[60,298,24,30],[196,298,24,44]
]
function position(i,n,time,level){
  const [hx,hy,size,roam]=homes[i%homes.length]
  // 물이 얕아지면 같은 배치를 남은 깊이 안으로 누른다.
  const top=Math.max(190,Math.min(296,level+15))
  const deep=clamp((300-top)/110)
  const phase=time*(.34+.13*Math.cos(i*2.1))+i*2.4
  const length=size*(1.22-.22*clamp((n-3)/12))*(1-(.24+.012*Math.min(n,20))*(1-smooth(deep*1.4)))
  // 얕은 물에서는 뭉치지 않게 좌우로 고르게 흩어진다.
  const shallow=1-smooth((deep-.62)/.26)
  const x=hx+(26+338*((i*.618+.31)%1)-hx)*shallow+roam*(1-.35*shallow)*Math.sin(phase)
  const y=top+(hy-190)/110*(300-top)+(.6+2.6*deep)*Math.sin(time*.9+i*2.8)
  return {x,y,length,left:hx<195,turn:Math.tanh(5*Math.cos(phase))}
}

// 피부를 가느다란 조각으로 나누어 차례로 흩어지게 한다.
function crumble(ctx,image,u){
  for(let j=0;j<12;j++){
    const age=clamp((u-(j*7%12)*.045)/.5)
    if(age===1)continue
    ctx.globalAlpha=.92*(1-age)
    const x=j*30-180+age*36*Math.sin(j*7)
    ctx.drawImage(image,j*15,0,15,130,x,-130-age*age*(22+j%4*13),30,260)
  }
}

export function drawFish(ctx,f,{count,seen,entering,leaving},fire){
  if(!count)return
  const burn=entering?smooth((f.age-490)/360):0
  const level=fire?entering?Math.min(282,f.level)*(1-burn)+82*burn:82:f.level
  for(let i=0;i<count;i++){
    // 불길을 타고 올라온 다음 한 마리씩 탄다.
    const ash=f.age-820-620*i/count
    const molt=entering?clamp(ash/420):Number(fire)
    // 탈피 중 자세를 고정하고 220ms 뒤에 다시 움직인다.
    const time=(f.t-(entering?Math.max(0,Math.min(640,ash)):0))/1000
    const {x,y,length,left,turn}=position(i,count,time,level)
    const frame=Math.floor((time*4.1+i*2.7)*frames/tau)%frames
    const entry=i<seen?1:smooth((f.open-(i-seen)*42)/920)
    const dir=left?1:-1
    const start=dir===1?-26:416
    const facing=dir+(turn-dir)*smooth((entry-.82)/.18)
    const scale=length/310
    ctx.save()
    ctx.translate(start+(x-start)*entry,y)
    ctx.scale(-scale*facing,scale)
    if(molt>0){
      ctx.globalAlpha=.92*molt*(leaving?f.red:1)
      ctx.drawImage(sprite(frame,2),-180,-130,360,260)
    }
    if(molt<1){
      if(molt>0)crumble(ctx,sprite(frame,f.warm>=.5?1:0),molt)
      else {
        const alpha=leaving?1-f.red:1
        if(f.warm<1){
          ctx.globalAlpha=.9*(1-f.warm)*alpha
          ctx.drawImage(sprite(frame,0),-180,-130,360,260)
        }
        if(f.warm>0){
          ctx.globalAlpha=.7*f.warm*alpha
          ctx.drawImage(sprite(frame,1),-180,-130,360,260)
        }
      }
    }
    ctx.restore()
  }
}
