import { actionButton, createGameShell, element, labelledInput, setStatus, sidePanel, t } from "./shared.js";

const moves = { 0:[4,6], 1:[6,8], 2:[7,9], 3:[4,8], 4:[0,3,9], 5:[], 6:[0,1,7], 7:[2,6], 8:[1,3], 9:[2,4] };
const mod = 1000000007;
export function mount(root) {
  const shell = createGameShell(root, { title: "Knight Dialer", description: t("นับจำนวนลำดับตัวเลขที่ม้าเดินถึงได้บนแป้นโทรศัพท์ ทีละก้าว","Count digit sequences a knight can dial on a phone keypad, one move at a time.") });
  let n=4, step=0, dp=Array(10).fill(1), prevDp=dp.slice(), timer, ops=[], layer=Array(10).fill(0);
  const nControl=labelledInput(t("จำนวนตัวเลข n (รวมเลขเริ่มต้น)","Sequence length n (including start digit)"),{type:"number",value:n,min:2,max:30,step:1});
  nControl.input.addEventListener("change",()=>{const value=nControl.input.valueAsNumber;if(!Number.isInteger(value)||value<2||value>30){nControl.input.value=n;return}stop();n=value;step=0;replay();render()});
  const style=element("style");style.textContent='.kd-stage{display:grid;grid-template-columns:1fr 1fr;gap:1rem;align-items:start}.kd-table-panel{min-width:0}.kd-stage>.kp-step-card{grid-column:1/-1}.kd-grid{display:grid;grid-template-columns:repeat(3,minmax(64px,1fr));gap:8px;padding:12px;border-radius:20px;background:var(--surface,#f3f6f8)}.kd-cell{min-height:74px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border:1px solid #cbd5e1;border-radius:14px;background:white;color:#17212b}.kd-cell strong{font-size:.85rem}.kd-cell.is-source{outline:3px solid #e3a72f;background:#fff3d4}.kd-cell.is-target{background:#d8f2e6;border-color:#32835e}.kd-cell.is-inactive{opacity:.45}.kd-blank{min-height:1px}.kd-legend{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.75rem}.kd-legend span{padding:.3rem .6rem;border-radius:99px;background:#f3f6f8;font-size:.85rem}.kd-legend .kd-source-key{background:#fff3d4}.kd-legend .kd-target-key{background:#d8f2e6}@media(max-width:760px){.kd-stage{grid-template-columns:1fr}.kd-stage>.kp-step-card{grid-column:auto}.kd-grid{max-width:360px;width:100%;margin:auto}}';
  let stage=element("section","kd-stage"), summary=element("section","kp-step-card"), grid=element("div","kd-grid"), beforeGrid=element("div","kd-grid");
  const beforePanel=element("section","kd-table-panel"), afterPanel=element("section","kd-table-panel");
  beforePanel.append(element("h3","kp-step-title",t("ก้าวก่อนหน้า","Previous step")),beforeGrid);afterPanel.append(element("h3","kp-step-title",t("กำลังสะสมก้าวถัดไป","Building next step")),grid);
  shell.board.append(nControl.label,style,stage);stage.append(beforePanel,afterPanel,summary);
  const prev=actionButton(t("ขั้นก่อนหน้า","Previous step"),()=>{stop();step=Math.max(0,step-1);replay();render()},"button-outline");
  const next=actionButton(t("ขั้นถัดไป","Next step"),()=>advance(),"button-primary");
  const auto=actionButton(t("เล่นอัตโนมัติ","Auto play"),toggle,"button-secondary");
  const result=actionButton(t("ไปที่ผลลัพธ์","Jump to result"),()=>{while(step<ops.length)advance(false);render()},"button-outline");
  const restart=actionButton(t("เริ่มใหม่","Restart"),()=>{stop();step=0;replay();render()},"button-outline");
  const random=actionButton(t("สุ่มพารามิเตอร์","Randomize parameters"),()=>{stop();n=2+Math.floor(Math.random()*8);nControl.input.value=n;step=0;replay();render()},"button-outline");
  shell.actions.append(prev,next,auto,result,restart,random);
  sidePanel(shell.sidebar,t("วิธีคิด","DP idea"),t("สถานะของแต่ละเลข","Count for each digit"),t("เริ่มต้นเลข 0–9 ได้เลขละ 1 วิธี ในแต่ละก้าว จำนวนวิธีที่มาถึงเลขหนึ่งคือผลรวมจากเลขที่ม้าเดินมาถึงได้ แล้วหารเอาเศษด้วย 1,000,000,007","Each digit 0–9 starts with one sequence. At each move, sum counts from digits that can jump to it, modulo 1,000,000,007."));
  function replay(){
    ops=[];let current=Array(10).fill(1);
    for(let move=1;move<n;move++){let next=Array(10).fill(0);for(let from=0;from<10;from++)for(const to of moves[from]){ops.push({move,from,to,value:current[from]});next[to]=(next[to]+current[from])%mod}current=next}
    dp=Array(10).fill(1);prevDp=dp.slice();layer=Array(10).fill(0);
    let activeMove=1;
    for(let i=0;i<step;i++){const o=ops[i];if(o.move!==activeMove){dp=layer.slice();prevDp=dp.slice();layer=Array(10).fill(0);activeMove=o.move}layer[o.to]=(layer[o.to]+o.value)%mod}
    if(step===ops.length){dp=layer.slice();prevDp=dp.slice();layer=Array(10).fill(0)}
  }
  function stop(){if(timer)clearInterval(timer);timer=null;auto.textContent=t("เล่นอัตโนมัติ","Auto play")}
  function advance(draw=true){if(step>=ops.length)return;const o=ops[step];if(step===0||ops[step-1].move!==o.move){if(step>0){dp=layer.slice();prevDp=dp.slice()}layer=Array(10).fill(0)}layer[o.to]=(layer[o.to]+o.value)%mod;step++;if(step===ops.length){dp=layer.slice();prevDp=dp.slice();layer=Array(10).fill(0)}if(draw)render()}
  function toggle(){if(timer){stop();return}auto.textContent=t("หยุดอัตโนมัติ","Stop auto");timer=setInterval(()=>{if(step>=ops.length)stop();else advance()},800)}
  function render(){
    const layout=[1,2,3,4,5,6,7,8,9,null,0,null];
    const op=ops[step-1];
    const fill=(targetGrid,values,active)=>targetGrid.replaceChildren(...layout.map((d)=>{
      if(d===null)return element("div","kd-blank");
      const source=active&&d===active.from, target=active&&d===active.to;
      const c=element("div",`kd-cell${source?" is-source":""}${target?" is-target":""}${active&&!source&&!target?" is-inactive":""}`);
      c.append(element("span","",String(d)),element("strong","",`${values[d]} ${t("วิธี","ways")}`));return c;
    }));
    fill(beforeGrid,prevDp,op);fill(grid,step===ops.length?dp:layer,op);
    const sum=dp.reduce((a,b)=>(a+b)%mod,0), legend=element("div","kd-legend");
    legend.append(element("span","kd-source-key",t("ต้นทางของการเดินนี้","Source for this move")),element("span","kd-target-key",t("ช่องที่รับค่าจากการเดินนี้","Destination of this move")));
    summary.replaceChildren(element("p","kp-step-kicker",t(`n = ${n} · `,`n = ${n} · `)+(step===0?t("สถานะเริ่มต้น","Initial state"):t(`ก้าว ${ops[step-1].move} · คู่ที่ ${step} / ${ops.length}`,`Move ${ops[step-1].move} · transition ${step} / ${ops.length}`))),element("h3","kp-step-title",t(`จำนวนลำดับ: ${sum}`,`Dialable sequences: ${sum}`)),element("p","kp-step-body",step===0?t("เริ่มต้น: แต่ละเลขมี 1 วิธี เลือกคู่การเดินทีละเส้นเพื่อดูการอัปเดต","Start: each digit has one sequence. Follow each knight edge to see the count update."):t(`${ops[step-1].from} → ${ops[step-1].to}: เพิ่ม ${ops[step-1].value} วิธีให้เลข ${ops[step-1].to}`,`${ops[step-1].from} → ${ops[step-1].to}: add ${ops[step-1].value} sequence(s) to digit ${ops[step-1].to}`)),legend);
    prev.disabled=step===0;next.disabled=step===ops.length;result.disabled=step===ops.length;setStatus(shell,t(`รายการเดิน ${step} / ${ops.length} · รวม ${sum} ลำดับ`,`Transitions ${step} / ${ops.length} · ${sum} sequences`),step===ops.length?"success":"");
  }
  replay();
  render();
}
