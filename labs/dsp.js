const decimal=(v,n=2)=>fmt(abs(v)<.5*10**(-n)?0:v,n)
// Normalized plots keep axis limits independent of the selected sample.
const sumOf=xs=>xs.reduce((s,x)=>s+x,0)
const energy=xs=>sumOf(xs.map(x=>x*x))/xs.length
const norm=xs=>max(1e-9,...xs.map(abs))
const deg=x=>decimal(x,1)+'°'
const wrapDeg=x=>x-360*floor((x+180+1e-8)/360)
function strip(name,values,y,h,color,k,scale=norm(values),stems=false){
 const x=i=>118+632*i/(values.length-1), Y=i=>y-h*values[i]/scale
 txt(8,y-5,name,color)
 txt(8,y+15,decimal(values[k],2),color)
 line(118,y,750,y)
 if(stems)values.forEach((v,i)=>{line(x(i),y,x(i),Y(i),color,2);dot(x(i),Y(i),color,2.5)})
 else curve(values.length,i=>[x(i),Y(i)],color)
 line(x(k),y-h-4,x(k),min(285,y+h+4),'#ffffff70')
 dot(x(k),Y(k),'white',4)
}
function spectrum(xs){
 const n=xs.length
 return seq(n/2+1,j=>{
  let u=0,v=0
  xs.forEach((x,i)=>{u+=x*cos(tau*j*i/n);v+=x*sin(tau*j*i/n)})
  return Math.hypot(u,v)*(j===0||j===n/2?1:2)/n
 })
}
// Fixed seed keeps the same realization when moving the cursor.
function gaussian(n,seed){
 let r=seed
 const rand=()=>((r=(Math.imul(1664525,r)+1013904223)>>>0)+.5)/4294967296
 return seq(n,()=>sqrt(-2*log(rand()))*cos(tau*rand()))
}
function sinc(x){return abs(x)<1e-10?1:sin(pi*x)/(pi*x)}
function phaseSeries(step,amplitude,mode){
 let phase=0,previous=0
 return seq(49,j=>{
  const angle=step*(mode?min(j,48-j):j)
  const raw=seq(16,i=>amplitude*cos(tau*i/16+angle*pi/180))
  const mixI=raw.map((x,i)=>2*x*cos(tau*i/16))
  const mixQ=raw.map((x,i)=>-2*x*sin(tau*i/16))
  const I=sumOf(mixI)/16,Q=sumOf(mixQ)/16
  const w=wrapDeg(Math.atan2(Q,I)*180/pi),diff=wrapDeg(w-previous)
  phase+=diff;previous=w
  return {raw,mixI,mixQ,I,Q,w,phase,diff,angle}
 })
}
function linkPhase(a,b,c,k){
 for(const el of document.querySelectorAll('.phase-hop')){
  el.href=el.dataset.page+'.html?frame='+[a,b,c,k].join(',')+'#start'
 }
}
const family=['iq','unwrap','interferometer']
const pageKey=location.pathname.split('/').pop().split('.')[0]
if(family.includes(pageKey)){
 const box=document.createElement('div')
 box.className='start'
 box.innerHTML=family.map((page,i)=>{
  const text=['① IQ 解调','② 相位展开','③ 镜面位移'][i]
  return page===pageKey?'<b>'+text+'</b>　':'<a class="phase-hop" data-page="'+page+'">'+text+'</a>'
 }).join('')+'<br>切换步骤时保留相位步长、幅度、运动方向和观察帧。'
 $('start').after(box)
 document.addEventListener('DOMContentLoaded',()=>{
  const v=new URLSearchParams(location.search).get('frame')?.split(',').map(Number)
  if(!v||v.length!==4||!v.every(Number.isFinite))return
  const controls=[...document.querySelectorAll('#controls input,#controls select')]
  if(![0,1].includes(v[2]))return
  controls.slice(0,3).forEach((el,i)=>el.value=v[i])
  $('pos').value=v[3]
  $('pos').dispatchEvent(new Event('input'))
 })
}

