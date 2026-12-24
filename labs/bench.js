const hex=(v,n=2)=>v.toString(16).toUpperCase().padStart(n,'0')
function rows(k,n,labels,data,buses=[]){
 lanes(k,labels.split(' ').map((l,i)=>[l,data.map(x=>x[i]),buses.includes(i)]),n)
}
function stages(names,j,fail=false){
 let w=750/names.length
 names.forEach((s,i)=>{
  block(18+i*w,23,w-27,52,s,i===j,fail?R:A)
  if(i+1<names.length)arrow(18+i*w+w-26,49,16+(i+1)*w,49,i<j?A:C)
 })
}
function meter(y,name,r,color,label){
 txt(12,y+5,name,color);rect(145,y-12,435,24,'#294559')
 rect(145,y-12,435*max(0,min(1,r)),24,color)
 txt(600,y+5,label,color)
}
function points(f,t,n,y,h,col,scale=1){
 line(110,y,755,y)
 curve(601,i=>[110+645*i/600,y-h*f(i*n/600)/scale],col)
 for(let i=0;i<=n;i++)dot(110+645*i/n,y-h*f(i)/scale,i===t?B:col,i===t?6:3)
}
function chain(names,states,k,desc){
 let j=states[k],n=states.length
 stages(names,j)
 txt(35,132,desc[j],B)
 for(let i=0;i<n;i++){
  let w=720/n,x=36+i*w
  rect(x,176-states[i]*13,w-3,74+states[i]*13,i===k?A:'#28546b')
  txt(x+w/2,226,names[states[i]].slice(0,3),i===k?'#102238':'white','middle')
  txt(x+w/2,275,i,C,'middle')
 }
 txt(36,308,'步骤 →　方块高度表示当前阶段，时间比例仅作示意')
}

