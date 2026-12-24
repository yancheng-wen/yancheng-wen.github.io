const {sin,cos,abs,round,floor,log10,min,max,sqrt,exp,atan,log}=Math
function view(labels,values,tip,k,formula){
 report(labels.split(' ').map((label,i)=>[label,values[i]]),tip)
 $('ex').textContent=formula
}
function lanes(k,rows,n=12){
 let x=105+660/n*(k+.5)
 rows.forEach(([label,array,type],i)=>{
  let y=48+i*50,c=[A,B,C,R,A][i]
  if(type)bus(label,y,array,c);else wave(label,y,array,c)
 })
 line(x,10,x,270,'white')
 txt(105,302,'第 '+k+' 格　·　从 0 开始，白线指向当前读数',C)
}
function graphs(t,list,axis){
 let h=268/list.length
 list.forEach(([name,f,c,unit='',scale],j)=>{
 let v=seq(501,i=>f(i/500)),m=scale||max(1e-12,...v.map(abs)),y=16+h*(j+.5)
 line(130,y,760,y)
 txt(9,y-7,name,c);txt(9,y+16,fmt(f(t),3)+unit,c)
 curve(2001,i=>[130+630*i/2000,y-.41*h*f(i/2000)/m],c)
 dot(130+630*t,y-.41*h*f(t)/m,c)
 })
 line(130+630*t,15,130+630*t,284,'white')
 txt(130,307,axis,C)
}
function block(x,y,w,h,name,on=false,c=A){
 rect(x,y,w,h,on?c:'#213f54')
 txt(x+w/2,y+h/2+5,name,on?'#071422':'white','middle')
}
function arrow(x,y,u,v,c=A){
 line(x,y,u,v,c,2)
 let q=Math.atan2(v-y,u-x)
 for(let s of [-.5,.5])line(u,v,u-10*cos(q+s),v-10*sin(q+s),c,2)
}
const bits=(x,n)=>((x%2**n+2**n)%2**n).toString(2).padStart(n,'0')
const ns=x=>fmt(x)+' ns'
const mhz=x=>fmt(x)+' MHz'
const pct=x=>fmt(100*x,1)+'%'
const tau=2*pi


// Narrow screens start with the complete diagram. Zoom preserves the original axis spacing.
const narrow=matchMedia('(max-width: 720px)')
const zoom=document.createElement('button')
zoom.type='button'
$('next').after(zoom)
function fit(whole){
 zoom.hidden=!narrow.matches
 zoom.textContent=whole?'放大':'全图'
 $('plot').style.minWidth=whole?'0':''
}
zoom.onclick=()=>fit(zoom.textContent==='全图')
narrow.onchange=()=>fit(narrow.matches)
fit(narrow.matches)
