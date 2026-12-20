(() => {
  const canvas = document.querySelector('#lab');
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.lineJoin = ctx.lineCap = 'round';
  const mint = '#57f2ce', blue = '#6abaff', amber = '#ffd17b', violet = '#c5a3ff';
  const colors = [mint, blue, amber, violet], muted = '#a6c2da', white = '#edf7ff';
  function text(value, x, y, color = muted, size = 17, align = 'left') {
    ctx.font = '600 ' + (canvas.clientWidth < 400 ? size + 2 : size) + 'px Consolas, "Microsoft YaHei", sans-serif';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }
  function box(x, y, w, h, color, radius = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }
  function line(x, y, u, v, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function grid(title, status) {
    ctx.clearRect(0, 0, 540, 280);
    text(title, 18, 29, white, 19);
    text(status, 521, 29, mint, 17, 'right');
    for (let x = 20; x <= 520; x += 25) line(x, 48, x, 238, '#19344b');
    for (let y = 48; y <= 238; y += 19) line(20, y, 520, y, '#19344b');
  }
  function cursor(x) {
    box(x-2, 48, 5, 190, '#fff2');
    line(x, 48, x, 238, white);
    for (let j=0; j<7; j++) line(x-j, 46-j, x+j, 46-j, white);
  }

  // Uniform sampling of two synthetic analog channels.
  function acquisition(t) {
    grid('Dual ADC capture', 'ADC  /  2.5 GSPS');
    line(20,143,520,143,'#52728a');
    for (let k=0; k<2; k++) {
      const color = colors[k];
      const y = x => 143 - (k ? 46 : 73) * Math.sin((x-20)*Math.PI/85 - t*1.55 + k*1.4);
      ctx.beginPath();
      for (let x=20; x<=520; x++) ctx.lineTo(x,y(x));
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;
      for (let x=20; x<=520; x+=20) {
        line(x,143,x,y(x),color+'45');
        box(x-3.4,y(x)-3.4,6.8,6.8,color,3.4);
      }
      text('● CH'+(k+1),20+k*92,265,color);
    }
    text('Sample interval  0.4 ns',520,265,muted,17,'right');
  }

  function timing(t) {
    const step = Math.floor(t*2)%8;
    const data = '10110100', enable = '01101011';
    let q = 0;
    grid('Rising edge', 'CLK ↑   /   EN = '+enable[step]);
    ['CLK','EN','D','Q'].forEach((name,i)=>text(name,20,80+i*46,colors[i],19));
    for (let i=0;i<8;i++) {
      const x=80+i*55;
      if (i===step) box(x,48,55,190,'#6abaff20');
      line(x+15,48,x+15,238,'#b1daff44');
      line(x,87,x+15,87,mint,3);
      line(x+15,87,x+15,60,mint,3);
      line(x+15,60,x+42,60,mint,3);
      line(x+42,60,x+42,87,mint,3);
      line(x+42,87,x+55,87,mint,3);
      for (const [k,bits] of [enable,data].entries()) {
        const low=133+k*46, y=low-27*bits[i];
        line(x,y,x+55,y,colors[k+1],3);
        if (i && bits[i]!==bits[i-1]) line(x,low,x,low-27,colors[k+1],3);
      }
      const next=enable[i]==='1' ? Number(data[i]) : q;
      line(x,225-q*27,x+15,225-q*27,violet,3);
      if (q!==next) line(x+15,198,x+15,225,violet,3);
      line(x+15,225-next*27,x+55,225-next*27,violet,3);
      q=next;
    }
    cursor(95+55*step);
    text(enable[step]==='1' ? 'EN high · latch D' : 'EN low · hold Q',20,265,white);
    text('D = '+data[step],520,265,amber,18,'right');
  }

  function trigger(t) {
    const x=80+440*(t%4)/4;
    grid('Shared trigger', 'T₀  /  Delay');
    colors.forEach((color,i)=>{
      const y=83+i*46, start=104+i*80;
      text('CH'+(i+1),20,y-6,color);
      line(80,y,start,y,color,3);
      line(start,y,start,y-28,color,3);
      line(start,y-28,start+82,y-28,color,3);
      line(start+82,y-28,start+82,y,color,3);
      line(start+82,y,520,y,color,3);
      text(i ? '+'+2*i+' μs' : 'T₀',start+94,y-10,color,16);
      if (x>=start && x<start+82) box(start,y-28,82,28,color+'54');
    });
    cursor(x);
    text('Reference T₀',20,265);
    text('Delay step  2 μs',520,265,white,17,'right');
  }

  // A single-producer, single-consumer ring, with one block per operation.
  function memory(t) {
    const n=Math.floor(t*3), phase=n%24, reading=phase>=12;
    const start=(Math.floor(n/24)*12+Math.max(0,phase-12))%16;
    const used=2+Math.min(phase,24-phase), end=(start+used)%16;
    grid('DDR ring buffer', 'Used  '+used+' / 16');
    for (let i=0;i<16;i++) {
      const x=23+31*i;
      box(x,109,25,66,(i-start+16)%16<used ? '#2d918c' : '#213d55',4);
      if (i===start) box(x,109,25,66,blue,4);
      if (i===end) box(x,109,25,66,mint+'55',4);
      text(i.toString(16).toUpperCase(),x+12,149,white,17,'center');
      if (i===end) text('▼',x+12,101,mint,19,'center');
      if (i===start) text('▲',x+12,199,blue,19,'center');
    }
    text('▼ Write  '+end.toString(16).toUpperCase(),23,75,mint);
    text('▲ Read  '+start.toString(16).toUpperCase(),23,226,blue);
    text(reading?'Read block':'Write block',515,75,reading?blue:mint,18,'right');
    box(20,252,500,9,'#213d55',5);
    box(20,252,500*used/16,9,reading?blue:mint,5);
  }

  function ethernet(t) {
    const clock=(t%6)*1.6;
    const received=Math.min(6,Math.max(0,Math.floor(clock-3)+1));
    grid('Gigabit Ethernet','UDP  /  RX '+received+' / 6');
    text('FPGA packets',20,78,mint);
    text('Host RX',520,78,blue,17,'right');
    for (let i=0;i<6;i++) {
      const color=colors[i%4];
      box(20+29*i,92,24,18,clock<i?color:'#203f55',3);
      box(351+29*i,92,24,18,received>i?color:'#203f55',3);
    }
    for (let y of [156,188]) line(59,y,481,y,'#396488',2);
    for (let i=0;i<6;i++) {
      const progress=(clock-i)/3;
      if (progress<0 || progress>=1) continue;
      const x=68+404*progress;
      box(x-30,151,60,42,colors[i%4],7);
      text('#0'+(i+1),x,179,'#081a28',20,'center');
    }
    for (let x of [20,460]) {
      box(x,137,60,70,'#284761',9);
      box(x+8,147,44,41,'#071626',4);
      for(let k=0;k<8;k++) box(x+12+5*k,150,2,14,amber);
      box(x+11,195,10,5,mint,2);
    }
    text('TX',50,232,mint,17,'center');
    text('Ethernet   →',270,232,white,17,'center');
    text('RX',490,232,blue,17,'center');
  }

  // One waveform buffer read back over a single four-lane link.
  function pcie(t) {
    const phase=t%7;
    const request=phase<1.4;
    const progress=Math.max(0,Math.min(1,(phase-2.6)/3.5));
    grid('PCIe Gen2 ×4', request?'Host request':progress<1?'Waveform data':'Read complete');
    text('FPGA',72,78,mint,19,'center');
    text('Host',468,78,blue,19,'center');
    text('←  Read request',270,69,amber,16,'center');
    line(125,82,415,82,'#786040',2);
    if (request) box(395-270*phase/1.4,77,20,10,amber,4);

    for (let i=0;i<4;i++) {
      const y=114+30*i;
      line(120,y,420,y,'#355572',3);
      line(398,y-5,405,y,muted,2);
      line(398,y+5,405,y,muted,2);
      for (let j=0;j<15;j++) {
        const travel=(phase-1.4-j*.25)/1.2;
        if (travel<0 || travel>1) continue;
        box(112+296*travel,y-7,24,14,colors[i],4);
      }
    }
    text('Samples  →',270,234,white,17,'center');
    for (const x of [20,416]) {
      box(x,91,104,133,'#284762',11);
      box(x+2,93,100,129,'#091b2d',10);
      const count=x===20?92:Math.round(92*progress);
      for (let i=0;i<count;i++) {
        const sample=n=>157-32*Math.sin(n*.16)-9*Math.sin(n*.32);
        line(x+6+i,sample(i),x+7+i,sample(i+1),x===20?mint:blue,2.5);
      }
    }
    text('DDR3',72,249,mint,17,'center');
    text('RAM',468,249,blue,17,'center');
    box(20,262,500,6,'#223e56',3);
    box(20,262,500*progress,6,blue,3);
  }

  const demos = [
    [acquisition,'Dots mark evenly spaced ADC samples on both analog inputs.'],
    [timing,'Q captures D on each rising clock edge while EN is high.'],
    [trigger,'Four pulses share one reference and start after 0, 2, 4 and 6 μs.'],
    [memory,'Writes fill the buffer and reads drain it. Both pointers wrap at the end.'],
    [ethernet,'The FPGA sends samples in UDP packets. The host uses sequence numbers to restore their order.'],
    [pcie,'On request, the FPGA transfers waveforms from DDR3 to host memory over PCIe ×4.']
  ];
  const buttons = [...document.querySelectorAll('.lab-modes button')];
  const play = document.querySelector('#lab-play');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let mode=0, elapsed=1.25, last=0, frame, running=!motion.matches, visible=false;
  function tick(now) {
    if (!last || now-last>=32) {
      if (last) elapsed+=(now-last)/1000;
      last=now;
      demos[mode][0](elapsed);
    }
    frame=requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    last=0;
    play.textContent=running?'Pause':'Play';
    demos[mode][0](elapsed);
    if (running && visible && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function select(i) {
    mode=i;
    elapsed=i===4?2.8:i===5?(running?0:4.2):1.25;
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
    canvas.setAttribute('aria-label',buttons[i].textContent+' diagram');
    document.querySelector('#lab-note').textContent=demos[i][1];
    update();
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
  play.addEventListener('click',()=>{ running=!running; update(); });
  motion.addEventListener('change',()=>{ running=!motion.matches; update(); });
  document.addEventListener('visibilitychange',update);
  new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; update(); }).observe(canvas);
  new ResizeObserver(update).observe(canvas);
  select(0);
})();
