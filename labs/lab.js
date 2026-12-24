const $=id=>document.getElementById(id), A='#70ecd2',B='#ffcb76',C='#8dbbff',R='#ff9190',pi=Math.PI
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),fmt=(x,d=2)=>x.toFixed(d)
let svg='',timer
function line(x,y,u,v,c='#395266',w=1){svg+='<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+c+'" stroke-width="'+w+'"/>'}
function rect(x,y,w,h,c){svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'}
function dot(x,y,c=A,r=4){svg+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'}
function txt(x,y,s,c='#d7e7ef',anchor='start'){svg+='<text x="'+x+'" y="'+y+'" font-size="15" fill="'+c+'" text-anchor="'+anchor+'">'+s+'</text>'}
function curve(n,f,c=A,w=2){svg+='<polyline points="'+seq(n,i=>f(i).join(',')).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>'}
function bus(name,y,arr,c=A){txt(8,y,name,c);let dx=660/arr.length;arr.forEach((v,i)=>{let x=105+i*dx;rect(x,y-25,dx-1,37,c+'20');txt(x+dx/2,y,v,c,'middle')})}
function wave(name,y,bits,c=A){txt(8,y,name,c);let dx=660/bits.length;curve(bits.length*2,i=>[105+Math.ceil(i/2)*dx,y+10-32*bits[i>>1]],c)}
function report(stats,desc){$('stats').innerHTML=stats.map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('');$('result').innerHTML=desc}
function lab(fields,examples,steps,draw){
const controls=fields.map(([label,min,max,step,unit],i)=>{
let select=Array.isArray(min)
$('controls').insertAdjacentHTML('beforeend','<label>'+label+'<output id="v'+i+'"></output>'+(select?'<select>'+min.map((x,k)=>'<option value="'+k+'">'+x+'</option>').join('')+'</select>':'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'">')+'</label>')
return $('controls').lastChild.lastChild})
const pos=$('pos');pos.max=steps
function update(){svg='';let vals=controls.map((el,i)=>{if(el.tagName==='INPUT')$('v'+i).textContent=el.value+' '+(fields[i][4]||'');return +el.value})
for(let i=0;i<=16;i++)line(10+i*48,10,10+i*48,306,'#1c3c4e')
for(let y=18;y<310;y+=36)line(10,y,778,y,'#1c3c4e')
draw(vals,+pos.value);$('plot').innerHTML=svg;$('tick').textContent=pos.value+' / '+steps}
function pause(){clearInterval(timer);timer=null;$('play').textContent='▶ 播放'}
function set(i){pause();controls.forEach((el,j)=>el.value=examples[i][j+1]);pos.value=examples[i][controls.length+1]??0;update()}
examples.forEach(([name],i)=>{let b=document.createElement('button');b.className='preset';b.textContent=name;b.onclick=()=>set(i);$('presets').append(b)})
controls.forEach(el=>el.oninput=update);pos.oninput=()=>{pause();update()}
function next(){pos.value=(+pos.value+1)%(steps+1);update()}
$('next').onclick=()=>{pause();next()};$('play').onclick=()=>{if(timer)return pause();$('play').textContent='Ⅱ 暂停';timer=setInterval(next,Math.max(55,6000/steps))}
set(0)}

