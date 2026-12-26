'use strict';
// One transaction per WRITE. Delays belong to the preceding transaction.
function generate(cfg, text, english=false) {
  const {hz, rate, aw, dw, mode, three, lsb, active, reset, hold, settle, gap} = cfg;
  const t = (cn,en)=>english ? en : cn;
  const integer = (n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  if (!integer(hz,1,1e9)||!integer(rate,1,Math.floor(hz/2))||
      !integer(aw,0,32)||!integer(dw,1,32)||!integer(mode,0,3)||
      ![active,reset].every(n=>integer(n,0,1))||
      ![hold,settle,gap].every(n=>integer(n,0,1e9)))
    throw Error(t('检查整数参数，SPI 频率不得超过输入时钟的一半。','Check integer settings. SPI must not exceed half the input clock.'));
  const half=Math.ceil(hz/(2*rate)), bits=aw+dw, pol=mode>>1, phase=mode&1;
  const limit=4294967295;
  function cycles(n,scale) {
    const d=BigInt(scale);
    return Number((BigInt(n)*BigInt(hz)+d-1n)/d);
  }
  const boot=cycles(hold,1e6);
  let before=cycles(settle,1e6);
  const frames=[];
  if (text.length>1048576) throw Error('Max 1 MiB');
  for(const [i,line] of text.split(/\r\n?|\n/).entries()) {
    const s=line.replace(/#.*|\/\/.*/,'').trim();
    if(!s) continue;
    const fail=msg=>{throw Error(t('第 '+(i+1)+' 行 · ','Line '+(i+1)+' · ')+msg)};
    const wait=/^delay\s+(\d{1,12})\s*(ns|us|ms|s)$/i.exec(s);
    if(wait) {
      const n=cycles(wait[1],{ns:1e9,us:1e6,ms:1e3,s:1}[wait[2].toLowerCase()]);
      if(frames.length) frames.at(-1).delay+=n;
      else before+=n;
      if((frames.at(-1)?.delay??before)>limit) fail(t('等待超过 32 位计数范围','Wait exceeds 32 bits'));
      continue;
    }
    const parts=s.split(/\s+/);
    if(parts.shift().toUpperCase()!=='WRITE'||parts.length!==(aw?2:1))
      fail(aw?'WRITE 0x01 0x80 / DELAY 10us':'WRITE 0x80 / DELAY 10us');
    function field(v,w) {
      if(!/^(?:0x)?[a-f\d]{1,16}$/i.test(v)||parseInt(v,16)>=2**w)
        fail(t('十六进制格式有误或数值超过位宽','Invalid hex or field overflow'));
      const str=parseInt(v,16).toString(2).padStart(w,'0');
      return lsb ? [...str].reverse().join('') : str;
    }
    const serial=(aw?field(parts[0],aw):'')+field(parts.at(-1),dw);
    frames.push({serial,delay:cycles(gap,1e6)});
    if(frames.length>4096) fail('Max 4096 WRITE');
  }
  if(!frames.length) throw Error(t('请输入至少一条 WRITE','Enter at least one WRITE'));
  if(Math.max(boot,before,...frames.map(f=>f.delay))>limit) throw Error(t('等待超过 32 位计数范围','Wait exceeds 32 bits'));
  const n=frames.length, iw=Math.max(1,Math.ceil(Math.log2(n)));
  const edge=pol===phase?'posedge':'negedge';
  const pins=three?'inout  wire spi_sdio':'output wire spi_mosi,\n    input  wire spi_miso  // unused in write-only mode';
  const signal=three?'spi_sdio':'spi_mosi';
  const map=three?'.spi_sdio     (spi_sdio)':'.spi_mosi     (spi_mosi),\n        .spi_miso     (spi_miso)';
  const header="`timescale 1ns / 1ps\n// "+hz+" Hz input, SPI mode "+mode+", SCLK = sys_clk / "+2*half+"\n";
  const master=header+`
// Data is pre-ordered on the wire. A full half-cycle separates each edge.
module spi_master (
    input  wire clk,
    input  wire rst,
    input  wire start,
    input  wire [${bits-1}:0] frame,
    output reg  cs   = 1'b${1-active},
    output reg  sclk = 1'b${pol},
    output reg  tx   = 1'b0,
    output reg  done = 1'b0
);
    localparam HALF = ${half};
    localparam CPOL = 1'b${pol}, CPHA = 1'b${phase}, ACTIVE = 1'b${active};
    reg [${bits-1}:0] shift = 0;
    reg [6:0] remaining = 0;
    reg [31:0] divider = 0;

    always @(posedge clk) begin
        done <= 1'b0;
        if (rst) begin
            cs        <= !ACTIVE;
            sclk      <= CPOL;
            remaining <= 0;
            divider   <= 0;
            tx        <= 0;
        end else if (cs != ACTIVE) begin
            if (start) begin
                cs        <= ACTIVE;
                shift     <= frame;
                remaining <= ${bits};
                divider   <= HALF - 1;
                if (!CPHA) tx <= frame[${bits-1}];
            end
        end else if (divider != 0) begin
            divider <= divider - 1'b1;
        end else begin
            divider <= HALF - 1;
            if (remaining == 0) begin
                cs   <= !ACTIVE;
                done <= 1'b1;
            end else if (sclk == CPOL) begin
                sclk <= !CPOL;
                if (CPHA) tx <= shift[${bits-1}];
            end else begin
                sclk      <= CPOL;
                remaining <= remaining - 1'b1;
                shift     <= shift << 1;
                if (!CPHA && remaining > 1) tx <= ${bits>1?'shift['+(bits-2)+']':"1'b0"};
            end
        end
    end
endmodule
`;
  const controller=header+`
// FPGA startup: tie sys_rst low or pulse it high synchronously to restart.
module spi_device_ctrl (
    input  wire sys_clk,
    input  wire sys_rst,
    output wire device_reset,
    output wire spi_cs,
    output wire spi_clk,
    output wire configured,
    ${pins}
);
    localparam HOLD = 0, WAITING = 1, ISSUE = 2, BUSY = 3, FINISHED = 4;
    reg [2:0] state = ${boot?'HOLD':'WAITING'};
    reg [31:0] count = 32'd${boot?boot-1:before};
    reg [${iw-1}:0] index = 0;
    reg [${bits-1}:0] frame;
    reg [31:0] delay_cycles;
    reg last_sent = 0;
    wire tx, done;

    assign device_reset = (state == HOLD) ? 1'b${reset} : 1'b${1-reset};
    assign configured = (state == FINISHED);
    assign ${signal} = ${three?"(spi_cs == 1'b"+active+") ? tx : 1'bz":"tx"};

    spi_master bus (
        .clk   (sys_clk),
        .rst   (sys_rst),
        .start (state == ISSUE),
        .frame (frame),
        .cs    (spi_cs),
        .sclk  (spi_clk),
        .tx    (tx),
        .done  (done)
    );

    always @(posedge sys_clk) begin
        if (sys_rst) begin
            state     <= ${boot?'HOLD':'WAITING'};
            count     <= 32'd${boot?boot-1:before};
            index     <= 0;
            last_sent <= 0;
        end else begin
            case (state)
                HOLD: if (count != 0) count <= count - 1'b1;
                      else begin
                          count <= 32'd${before};
                          state <= WAITING;
                      end

                WAITING: if (count != 0) count <= count - 1'b1;
                         else state <= last_sent ? FINISHED : ISSUE;

                ISSUE: state <= BUSY;

                BUSY: if (done) begin
                    count <= delay_cycles;
                    if (index == ${n-1}) last_sent <= 1'b1;
                    else index <= index + 1'b1;
                    state <= WAITING;
                end

                FINISHED: state <= FINISHED;
                default:  state <= WAITING;
            endcase
        end
    end

    // Ordered wire bits: address (${aw}) then data (${dw}), ${lsb?'LSB':'MSB'} first within each field.
    always @* begin
        frame = 0;
        delay_cycles = 0;
        case (index)
${frames.map((f,i)=>"            "+i+": begin\n                frame        = "+bits+"'b"+f.serial+";\n                delay_cycles = 32'd"+f.delay+";\n            end").join('\n')}
            default: frame = 0;
        endcase
    end
endmodule
`;
  const instance=`    spi_device_ctrl u_config (
        .sys_clk      (sys_clk),
        .sys_rst      (1'b0),
        .device_reset (device_reset),
        .spi_cs       (spi_cs),
        .spi_clk      (spi_clk),
        .configured   (configured),
        ${map}
    );`;
  const top=header+`
module top_example (
    input  wire sys_clk,
    output wire device_reset,
    output wire spi_cs,
    output wire spi_clk,
    output wire configured,
    ${pins}
);
${instance}
endmodule
`;
  const sim=header+`
module tb_spi_device;
    reg sys_clk = 0;
    wire device_reset, spi_cs, spi_clk, configured, ${signal};
    reg [${bits-1}:0] expected [0:${n-1}];
    reg [${bits-1}:0] received;
    reg [31:0] waits [0:${n-1}];
    integer k = 0, samples = 0;
    reg [63:0] cycles = 0, previous = 0;

    always #${(5e8/hz).toFixed(3)} sys_clk = ~sys_clk;
    always @(posedge sys_clk) cycles <= cycles + 1;

    top_example dut (
        .sys_clk      (sys_clk),
        .device_reset (device_reset),
        .spi_cs       (spi_cs),
        .spi_clk      (spi_clk),
        .configured   (configured),
        ${map.replace('(spi_miso)',"(1'b0)")}
    );

    initial begin
${frames.map((f,i)=>"        expected["+i+"] = "+bits+"'b"+f.serial+"; waits["+i+"] = 32'd"+f.delay+";").join('\n')}
    end

    always @(${active?'pos':'neg'}edge spi_cs) if (cycles > 0) begin
        if (device_reset !== 1'b${1-reset} || spi_clk !== 1'b${pol})
            $fatal(1, "Bad idle state");
        if (k == 0 && cycles < 64'd${boot+before}) $fatal(1, "Early first write");
        if (k > 0 && cycles - previous < waits[k-1]) $fatal(1, "Short gap");
        samples = 0;
        received = 0;
    end

    always @(${edge} spi_clk) if (spi_cs === 1'b${active}) begin
        received = received << 1;
        received[0] = ${signal};
        samples = samples + 1;
    end

    always @(${active?'neg':'pos'}edge spi_cs) if (cycles > 0) begin
        if (samples != ${bits} || k >= ${n} || received !== expected[k])
            $fatal(1, "Frame %0d failed: %h", k, received);
        k = k + 1;
        previous = cycles;
    end

    initial begin
        wait (configured);
        if (k != ${n} || cycles - previous < waits[${n-1}])
            $fatal(1, "Incorrect completion");
        $display("PASS: %0d SPI writes", k);
        $finish;
    end

    initial begin
        wait (cycles > 64'd${boot+before+frames.reduce((v,f)=>v+f.delay+half*(2*bits+1)+10,100)});
        $fatal(1, "Timeout");
    end
endmodule
`;
  return {instance,half,actual:hz/(2*half),bits,n,frames,files:{
    'spi_device_ctrl.v':controller,'spi_master.v':master,'top_example.v':top,'tb_spi_device.v':sim
  }};
}
if(typeof module!=='undefined') module.exports=generate;

