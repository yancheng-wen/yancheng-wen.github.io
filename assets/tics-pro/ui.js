(() => {
  const root = document.getElementById('lmk-tool');
  const en = document.documentElement.lang === 'en';
  const t = (zh, english) => en ? english : zh;
  root.innerHTML = `
    <div class="lm-row"><label>${t('选择或拖入文件','Choose or drop file')} <input type="file"></label>
    <button id="lm-example">${t('加载示波器示例 · 131 条','Scope example · 131 words')}</button></div>
    <label>${t('粘贴 TICS Pro 导出表或 HEX，每行一个 24 位写入字。文件只在本机读取。','Paste a TICS Pro export or HEX. One 24-bit write per line. Local only.')}
    <textarea spellcheck="false" placeholder="R0 (INIT)    0x000090&#10;R0    0x000010"></textarea></label>
    <div class="lm-row"><select aria-label="Format"><option value="lmk04828_ctrl.v">${t("上电配置 + SPI","Power-up + SPI")} · Verilog</option><option value="lmk_rom.v">Verilog ROM</option><option value="lmk_case.v">Verilog Case</option><option value="profile.hex">HEX</option><option value="registers.csv">${t('地址与数据','Address & data')} · CSV</option></select>
    <button id="lm-save">${t('下载文件','Download')}</button></div>
    <output aria-live="polite"></output>
    <textarea readonly aria-label="Preview" spellcheck="false"></textarea>
    <small>${t('默认生成自启动控制器和 SPI。100 MHz 输入时 SCLK 为 5 MHz。请核对 RESET 极性、SYNC 电平和板级时序。','Automatic startup and SPI by default. 100 MHz input gives 5 MHz SCLK. Check RESET polarity, SYNC level and board timing.')}</small>`;
  const get = s => root.querySelector(s);
  const input = get('textarea'), preview = get('[readonly]'), format = get('select');
  const save = get('#lm-save'), status = get('output');
  let revision = 0;
  function clear(message) {
    preview.value = '';
    save.disabled = true;
    status.textContent = message;
  }
  function update() {
    revision++;
    try {
      const result = convert(input.value,en);
      preview.value = result.files[format.value];
      save.disabled = false;
      status.textContent = [result.n+t(' 条命令',' writes'), ...result.notes].join(' · ');
    } catch(e) { clear(e.message); }
  }
  async function load(file) {
    if (!file) return;
    const id = ++revision;
    input.value = '';
    clear('…');
    try {
      if (file.size > 1048576) throw Error('Max 1 MiB');
      const raw = await file.text();
      if (id === revision) { input.value = raw; update(); }
    } catch(e) { if (id === revision) clear(e.message); }
  }
  root.ondragover = e => e.preventDefault();
  root.ondrop = e => { e.preventDefault(); load(e.dataTransfer.files[0]); };
  get('input').onchange = e => { load(e.target.files[0]); e.target.value = ''; };
  get('#lm-example').onclick = () => {
    input.value = '000090 000080 000200 000306 0004D0 00055B 000600 000C51 000D04 010078 010155 010255 010300 010422 010500 0106F9 010701 010866 010955 010A55 010B00 010C22 010D00 010EF8 010F11 01106F 011155 011255 011300 011422 011500 0116F1 011711 01186F 011955 011A55 011B00 011C22 011D00 011EF1 011F01 012078 012155 012255 012300 012422 012500 0126F8 012711 01287E 012955 012A55 012B00 012C02 012D00 012EF9 012F01 013078 013155 013255 013300 013402 013500 0136F9 013701 013825 013900 013A00 013BC0 013C00 013D08 013E03 013F00 014085 014100 014200 014301 0144FF 01457F 014600 01470B 01480B 01494B 014A02 014B36 014C00 014D00 014EC0 014F7F 015043 015102 015200 015300 015401 015500 015601 015700 01580A 015900 015A00 015BD4 015C20 015D00 015E00 015F0B 016000 016101 0162A4 016300 016400 016508 0171AA 017202 017C15 017D33 016600 016700 01680F 016959 016A20 016B00 016C00 016D00 016E13 017300 018200 018300 018400 018500 018800 018900'.split(' ').map((w,i)=>'R'+parseInt(w.slice(0,4),16)+(i?'':' (INIT)')+'  0x'+w).join('\n');
    update();
  };
  input.oninput = format.onchange = update;
  save.onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([preview.value],{type:'text/plain'}));
    a.download = format.value;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  update();
})();

