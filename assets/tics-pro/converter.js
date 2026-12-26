'use strict';
function convert(text, en = false) {
  const words = [], seen = new Set(), notes = new Set();
  const t = (zh, english) => en ? english : zh;
  if (text.length > 1048576) throw Error(t('文件超过 1 MiB', 'File exceeds 1 MiB'));
  for (const [i, line] of text.split(/\r\n?|\n/).entries()) {
    const s = line.replace(/(?:\/\/|#).*$/, '').trim();
    if (!s) continue;
    const fail = msg => { throw Error(t('第 '+(i+1)+' 行：', 'Line '+(i+1)+' — ')+msg); };
    const m = /^(?:R(\d+)(?:\s+\(INIT\))?\s+)?(?:0x)?([0-9a-f]{6})$/i.exec(s);
    if (!m) fail(t('需要六位十六进制字。等待或控制指令请在状态机中单独实现。','Expected six hex digits. Handle waits and control commands separately.'));
    const hex = m[2].toUpperCase(), addr = parseInt(hex.slice(0,4),16);
    if (addr > 8191) fail(t('仅接受写操作，最高三位必须为 000','Write words only. Top three bits must be zero.'));
    if (m[1] && Number(m[1]) !== addr) fail(t('R 编号与地址不符','R number disagrees with address'));
    if (seen.has(addr)) notes.add(t('重复地址已按原顺序保留','Repeated writes preserved'));
    if (!addr && (parseInt(hex,16)&128)) notes.add(t('含 RESET，请检查复位顺序','RESET present. Check sequencing'));
    if (addr >= 8189) notes.add(t('含 SPI_LOCK，请核对 1FFD–1FFF 连续写入','Check consecutive SPI_LOCK writes at 1FFD–1FFF'));
    if (addr===0x143 || addr===0x139) notes.add(t('请核对 SYNC / SYSREF 触发时序','Review SYNC / SYSREF timing'));
    seen.add(addr);
    words.push(hex);
  }
  const n = words.length;
  if (!n) throw Error(t('请先输入寄存器表','Enter a register map'));
  const width = Math.max(1, Math.ceil(Math.log2(n)));
  const head = name => 'module '+name+' (\n    input wire ['+(width-1)+':0] index,\n    output reg [23:0] word,\n    output wire valid\n);\n    assign valid = index <= '+width+"'d"+(n-1)+';\n';
  const rom = head('lmk_rom')+'    reg [23:0] mem [0:'+(n-1)+'];\n    initial begin\n'+
    words.map((h,i)=>'        mem['+i+"] = 24'h"+h+';').join('\n')+
    "\n    end\n    always @* word = valid ? mem[index] : 24'h000000;\nendmodule\n";
  const cases = head('lmk_case')+'    always @* begin\n        case (index)\n'+
    words.map((h,i)=>'            '+width+"'d"+i+": word = 24'h"+h+';').join('\n')+
    "\n            default: word = 24'h000000;\n        endcase\n    end\nendmodule\n";
  const csv = 'Index,Address,Data,Word\n'+words.map((h,i)=>i+',0x'+h.slice(0,4)+',0x'+h.slice(4)+',0x'+h).join('\n')+'\n';
  return {n,notes:[...notes],files:{'lmk_rom.v':rom,'lmk_case.v':cases,'profile.hex':words.join('\n')+'\n','registers.csv':csv}};
}
if (typeof module !== 'undefined') module.exports = convert;

