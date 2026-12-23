// 예산 초과 화면의 불. 작은 WebGL 화면에 그린 뒤 2D 캔버스에 확대해서 얹는다.
const vertex='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const fragment=`precision highp float;
uniform vec2 size;uniform float t,power,rise;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float s=0.,a=.5;
  for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}
  return s;
}
void main(){
  vec2 uv=gl_FragCoord.xy/size,p=vec2(uv.x*size.x/size.y,uv.y);
  vec2 q=p*vec2(5.6,2.);
  float bend=fbm(q*.8+vec2(0.,-t*.7));
  q.x+=(bend-.5)*(.7+1.5*uv.y);
  float n=fbm(q+vec2(2.*sin(t*.13),-t*1.75));
  float lick=fbm(q*vec2(1.7,.9)+vec2(7.,-t*2.6));
  float reach=mix(.62,1.12,power);
  float heat=(n-.5)*1.7+(lick-.5)*1.25+.72-uv.y/reach;
  float smoke=fbm(p*vec2(2.2,1.7)+vec2(t*.05,-t*.32));
  vec3 c=mix(vec3(.075,.008,.014),vec3(.25,.02,.022),smoke*(1.15-.55*uv.y));
  c=mix(c,vec3(.52,.035,.02),smoothstep(-.22,.2,heat));
  c=mix(c,vec3(.86,.15,.02),smoothstep(.12,.42,heat));
  c=mix(c,vec3(1.,.43,.06),smoothstep(.4,.68,heat));
  c=mix(c,vec3(1.,.8,.32),smoothstep(.72,1.15,heat));
  float edge=rise*1.75-.35-uv.y+(n-.5)*.75;
  float a=rise>=1.?1.:smoothstep(0.,.07,edge);
  c+=(1.-smoothstep(0.,.3,edge))*(1.-step(1.,rise))*vec3(1.,.5,.12);
  gl_FragColor=vec4(min(c,1.)*a,a);
}`
let shared
function start(){
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false})
  if(!gl)return null
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const place=gl.getAttribLocation(program,'a')
  gl.enableVertexAttribArray(place)
  gl.vertexAttribPointer(place,2,gl.FLOAT,false,0,0)
  const at=Object.fromEntries(['size','t','power','rise'].map(n=>[n,gl.getUniformLocation(program,n)]))
  return {canvas,gl,at}
}
// 그렸으면 캔버스를, WebGL을 쓸 수 없으면 null을 돌려준다.
export function fire(width,height,seconds,power,rise){
  if(shared===undefined||shared?.gl.isContextLost())shared=start()
  if(!shared)return null
  const {canvas,gl,at}=shared
  const w=Math.round(width),h=Math.round(height)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  gl.viewport(0,0,w,h)
  gl.uniform2f(at.size,w,h)
  gl.uniform1f(at.t,seconds%900)
  gl.uniform1f(at.power,power)
  gl.uniform1f(at.rise,rise)
  gl.drawArrays(gl.TRIANGLES,0,3)
  return canvas
}
