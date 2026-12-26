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
  const controller = `\`timescale 1ns / 1ps
// LMK04828 write-only power-up sequencer for Xilinx FPGAs.
// Connect sys_clk to an independent clock. Tie sys_rst low for automatic start.
// All timing parameters count sys_clk cycles and must be positive.
// Defaults at 100 MHz: RESET 10 ms, recovery 10 ms, SPI 5 MHz, CS gap 10 us.
// SYNC_LEVEL is a static pin level. Special sync sequences need board logic.
// wr_over means the final frame completed. It is NOT a PLL lock indication.
module lmk04828_ctrl #(
    parameter integer HALF_CYCLES  = 10,
    parameter integer RESET_CYCLES = 1000000,
    parameter integer WAIT_CYCLES  = 1000000,
    parameter integer GAP_CYCLES   = 1000,
    parameter         SYNC_LEVEL   = 1'b0
) (
    input  wire sys_clk,
    input  wire sys_rst,     // synchronous, active high
    output reg  lmk_reset = 1'b1,
    output wire lmk_sync,
    output wire lmk_csn,
    output wire lmk_sclk,
    inout  wire lmk_sdio,
    output reg  wr_over = 1'b0
);
    localparam [2:0] RESET = 0, WAIT_READY = 1, ISSUE = 2,
                     WAIT_FRAME = 3, FINISHED = 4;
    localparam [${width-1}:0] LAST = ${width}'d${n-1};

    reg [2:0] state = RESET;
    reg [31:0] timer = 0;
    reg [${width-1}:0] index = 0;
    reg [23:0] word;
    wire frame_done;
    wire data_out;

    assign lmk_sync = SYNC_LEVEL;
    assign lmk_sdio = lmk_csn ? 1'bz : data_out;

    spi_lmk04828 #(.HALF_CYCLES(HALF_CYCLES)) writer (
        .clk   (sys_clk),
        .rst   (sys_rst || state == RESET),
        .start (state == ISSUE),
        .word  (word),
        .cs_n  (lmk_csn),
        .sclk  (lmk_sclk),
        .sdo   (data_out),
        .done  (frame_done)
    );

    always @(posedge sys_clk) begin
        if (sys_rst) begin
            state     <= RESET;
            index     <= 0;
            timer     <= 0;
            lmk_reset <= 1'b1;
            wr_over   <= 1'b0;
        end else begin
            case (state)
                RESET: begin
                    if (timer == RESET_CYCLES - 1) begin
                        lmk_reset <= 1'b0;
                        timer     <= WAIT_CYCLES - 1;
                        state     <= WAIT_READY;
                    end else timer <= timer + 1'b1;
                end

                WAIT_READY: begin
                    if (timer == 0) state <= ISSUE;
                    else timer <= timer - 1'b1;
                end

                ISSUE: state <= WAIT_FRAME;

                WAIT_FRAME: if (frame_done) begin
                    if (index == LAST) begin
                        wr_over <= 1'b1;
                        state   <= FINISHED;
                    end else begin
                        index <= index + 1'b1;
                        timer <= GAP_CYCLES - 1;
                        state <= WAIT_READY;
                    end
                end

                FINISHED: state <= FINISHED;
                default: state <= RESET;
            endcase
        end
    end

    // TICS Pro writes in file order. Never sort by address.
${cases.slice(cases.indexOf('    always'))}
// CPOL=0, CPHA=0. Drive the first bit before the first rising edge.
module spi_lmk04828 #(
    parameter integer HALF_CYCLES = 10
) (
    input  wire        clk,
    input  wire        rst,
    input  wire        start,
    input  wire [23:0] word,
    output reg         cs_n = 1'b1,
    output reg         sclk = 1'b0,
    output wire        sdo,
    output reg         done = 1'b0
);
    reg [23:0] shift = 0;
    reg [4:0] bits_left = 0;
    reg [31:0] ticks = 0;

    assign sdo = shift[23];

    always @(posedge clk) begin
        done <= 1'b0;
        if (rst) begin
            cs_n      <= 1'b1;
            sclk      <= 1'b0;
            bits_left <= 0;
            ticks     <= 0;
        end else if (cs_n) begin
            if (start) begin
                shift     <= word;
                bits_left <= 24;
                cs_n      <= 1'b0;
                ticks     <= HALF_CYCLES - 1;
            end
        end else if (ticks != 0) begin
            ticks <= ticks - 1'b1;
        end else begin
            ticks <= HALF_CYCLES - 1;
            if (bits_left == 0) begin
                cs_n <= 1'b1;
                done <= 1'b1;
            end else if (!sclk) begin
                sclk <= 1'b1;
            end else begin
                sclk      <= 1'b0;
                shift     <= shift << 1;
                bits_left <= bits_left - 1'b1;
            end
        end
    end
endmodule
`;
  const csv = 'Index,Address,Data,Word\n'+words.map((h,i)=>i+',0x'+h.slice(0,4)+',0x'+h.slice(4)+',0x'+h).join('\n')+'\n';
  return {n,notes:[...notes],files:{'lmk04828_ctrl.v':controller,'lmk_rom.v':rom,'lmk_case.v':cases,'profile.hex':words.join('\n')+'\n','registers.csv':csv}};
}
if (typeof module !== 'undefined') module.exports = convert;

