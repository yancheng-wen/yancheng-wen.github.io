(() => {
  const host=document.querySelector('#spi-tool');
  const en=document.documentElement.lang==='en';
  const t=(zh,eng)=>en?eng:zh;
  const example='WRITE 0x00 0x81\nDELAY 10ms\nWRITE 0x01 0x05\nWRITE 0x02 0x30\nDELAY 100us\nWRITE 0x03 0xFF';
  const fields=[
    ['hz','系统时钟 · Hz','System clock · Hz',100000000],
    ['rate','SPI 频率上限 · Hz','SPI limit · Hz',5000000],
    ['mode','模式 · CPOL / CPHA','Mode · CPOL / CPHA',['0 · 0 / 0','1 · 0 / 1','2 · 1 / 0','3 · 1 / 1']],
    ['three','数据接线','Bus',[t('四线 · MOSI / MISO','4-wire · MOSI / MISO'),t('三线 · SDIO','3-wire · SDIO')]],
    ['aw','地址位宽 · 0–32','Address bits · 0–32',8],
    ['dw','数据位宽 · 1–32','Data bits · 1–32',8],
    ['lsb','字段内位序','Within each field',['MSB first','LSB first']],
    ...['active','reset'].map((k,i)=>[k,i?'器件复位极性':'片选极性',i?'Reset polarity':'CS polarity',[t('低有效','Active low'),t('高有效','Active high')]]),
    ['hold','复位保持 · µs','Reset hold · µs',1000],
    ['settle','释放后等待 · µs','After reset · µs',1000],
    ['gap','每帧后等待 · µs','After each frame · µs',10]
  ];
  host.innerHTML=`
    <h3>01　${t('接口与时序','Bus and timing')}</h3>
    <div class="spi-fields">${fields.map(([k,z,e,v])=>'<label>'+t(z,e)+(Array.isArray(v)?'<select id="sp-'+k+'">'+v.map((str,i)=>'<option value="'+i+'">'+str+'</option>').join('')+'</select>':'<input type="number" min="0" required id="sp-'+k+'" value="'+v+'">')+'</label>').join('')}</div>
    <div class="spi-row"><h3>02　${t('配置序列','Write sequence')}</h3>
    <button id="sp-demo">${t('恢复示例','Reset example')}</button>
    <label class="spi-open">${t('导入 TXT','Open TXT')}<input type="file" accept=".txt,.hex" id="sp-file"></label></div>
    <textarea aria-label="SPI commands" spellcheck="false" id="sp-text"></textarea>
    <small>${t('拖入 TXT 或直接编辑。WRITE 地址 数据，数字按十六进制解析。地址位宽为 0 时仅填数据。DELAY 支持整数 ns、us、ms、s。','Drop TXT or edit here. WRITE address data in hex. Omit the address for zero address bits. DELAY accepts whole ns, us, ms or s.')}</small>
    <output aria-live="polite"></output>
    <div class="spi-row"><h3>03　${t('生成文件','Generated files')}</h3>
    <button id="sp-zip">${t('下载全部 · ZIP','Download ZIP')}</button></div>
    <div class="spi-row"><select aria-label="Verilog" id="sp-format">${['spi_device_ctrl.v','spi_master.v','top_example.v','tb_spi_device.v'].map(n=>'<option>'+n+'</option>').join('')}</select>
    <button id="sp-save">${t('下载当前文件','Save file')}</button></div>
    <textarea aria-label="Verilog preview" spellcheck="false" id="sp-code" readonly></textarea>
    <h3>04　${t('在自己的顶层例化','Instance for your top')}</h3>
    <pre id="sp-instance"></pre>`;
  const el=k=>host.querySelector('#sp-'+k);
  const status=host.querySelector('output');
  let result,revision=0;
  function clear(msg) {
    result=null;
    el('code').value=el('instance').textContent='';
    el('save').disabled=el('zip').disabled=true;
    status.textContent=msg;
  }
  function update() {
    revision++;
    const cfg=Object.fromEntries(fields.map(([k])=>[k,el(k).value===''?NaN:Number(el(k).value)]));
    try{
      result=generate(cfg,el('text').value,en);
      el('code').value=result.files[el('format').value];
      el('instance').textContent=result.instance;
      el('save').disabled=el('zip').disabled=false;
      status.textContent=[result.n+t(' 帧',' frames'),result.bits+' bit', 'SCLK ≈ '+result.actual.toLocaleString(en?'en-US':'zh-CN')+' Hz', [0,3].includes(cfg.mode)?t('上升沿采样','Rising edge'):t('下降沿采样','Falling edge')].join('   ·   ');
    }catch(e){clear(e.message)}
  }
  async function load(f){
    if(!f)return;
    const id=++revision;
    el('text').value='';
    clear('…');
    try{
      if(f.size>1048576)throw Error('Max 1 MiB');
      const text=await f.text();
      if(id===revision){el('text').value=text;update()}
    }catch(e){if(id===revision)clear(e.message)}
  }
  host.oninput=e=>{if(e.target!==el('file'))update()};
  host.ondragover=e=>e.preventDefault();
  host.ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])};
  el('file').onchange=e=>{load(e.target.files[0]);e.target.value=''};
  el('demo').onclick=()=>{
    for(const [k,,,v] of fields)el(k).value=Array.isArray(v)?0:v;
    el('text').value=example;update();
  };
  function download(name,blob){
    const a=document.createElement('a');
    a.download=name;a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  el('save').onclick=()=>download(el('format').value,new Blob([el('code').value]));
  el('zip').onclick=()=>download('spi_config.zip',zipFiles(result.files));
  el('demo').click();
})();

// ZIP store mode. Filenames and RTL are ASCII.
function zipFiles(files){
  const enc=new TextEncoder(), parts=[], directory=[];
  const u16=n=>Uint8Array.of(n,n>>>8);
  const u32=n=>Uint8Array.of(n,n>>>8,n>>>16,n>>>24);
  let offset=0;
  for(const [name,text] of Object.entries(files)){
    const data=enc.encode(text), path=enc.encode(name);
    let crc=-1;
    for(const byte of data){
      crc^=byte;
      for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    const common=[u16(20),u16(0),u16(0),u16(0),u16(33),u32(~crc),u32(data.length),u32(data.length),u16(path.length),u16(0)];
    parts.push(u32(0x04034b50),...common,path,data);
    directory.push(u32(0x02014b50),u16(20),...common,u16(0),u16(0),u16(0),u32(0),u32(offset),path);
    offset+=30+path.length+data.length;
  }
  const count=Object.keys(files).length;
  const central=new Blob(directory);
  return new Blob([...parts,central,u32(0x06054b50),u32(0),u16(count),u16(count),u32(central.size),u32(offset),u16(0)],{type:'application/zip'});
}

