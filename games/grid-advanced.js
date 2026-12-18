import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===807)return mountSkyline(root);return mountMagic(root);}
function mountSkyline(root){
  const shell=createGameShell(root,{title:t("เพิ่มความสูงตึก","Max Increase to Keep City Skyline"),description:t("เพิ่มความสูงของแต่ละตึกได้โดยห้ามเปลี่ยนเส้นขอบฟ้าที่มองจากสี่ทิศ","Increase building heights without changing the skyline viewed from any side.")});let n=4,grid;function newGrid(){grid=Array.from({length:n},()=>Array.from({length:n},()=>randomInteger(1,8)));}newGrid();const board=element("div","path-count-grid");const input=element("input","module-input");input.type="number";input.min="0";const label=element("label","module-field",t("ความสูงที่เพิ่มได้รวม","Total possible increase"));label.append(input);shell.board.append(board,label);shell.actions.append(actionButton(t("ตรวจผลรวม","Check total"),check,"button-primary"),actionButton(t("สร้างเมืองใหม่","New city"),reset,"button-secondary"));sidePanel(shell.sidebar,t("คง skyline เดิม","Preserve the skyline"),t("จำกัดด้วยค่าสูงสุดของแถวและคอลัมน์","Limited by each row and column maximum"),t("ความสูงใหม่ของตึกห้ามเกินค่าสูงสุดในแถวหรือคอลัมน์เดิม","A building cannot exceed the original maximum in its row or column."));gridDimensionsControl(shell.sidebar,{rows:n,cols:n,maxRows:20,maxCols:20,square:true,onApply:size=>{n=size;reset();}});
  function maximum(){const rows=grid.map(row=>Math.max(...row)),cols=grid[0].map((_,c)=>Math.max(...grid.map(row=>row[c])));let total=0;grid.forEach((row,r)=>row.forEach((v,c)=>total+=Math.min(rows[r],cols[c])-v));return total;}
  function render(){board.style.setProperty("--path-cols",n);board.replaceChildren(...grid.flatMap(row=>row.map(v=>element("span","matrix-cell",String(v)))));}
  function check(){if(Number(input.value)===maximum()){setStatus(shell,t("คำนวณได้ถูกต้อง!","Correct total!"),"success");showFeedback(shell,"success",t(`เพิ่มได้ ${input.value} หน่วย`,`Increase by ${input.value} units`));}else setStatus(shell,t(`เพิ่มได้สูงสุด ${maximum()} หน่วย`,`The maximum increase is ${maximum()}.`),"error");}
  function reset(){newGrid();input.value="";clearFeedback(shell);render();}render();
}
function mountMagic(root){
  const shell=createGameShell(root,{title:t("ค้นหา Magic Square","Magic Squares In Grid"),description:t("นับช่องย่อย 3×3 ที่ใช้เลข 1–9 ไม่ซ้ำและมีผลรวม 15 ทุกแถว คอลัมน์ และแนวทแยง","Count 3×3 subgrids using 1–9 once each with every row, column, and diagonal summing to 15.")});
  let rows=4,cols=4,grid,walkthrough=[],step=0;
  const board=element("div","path-count-grid magic-board");
  const input=element("input","module-input");input.type="number";input.min="0";
  const label=element("label","module-field",t("จำนวน magic square","Number of magic squares"));label.append(input);
  shell.board.append(board,label);
  shell.actions.append(actionButton(t("ตรวจจำนวน","Check count"),check,"button-primary"),actionButton(t("สุ่มกระดานใหม่","New board"),reset,"button-secondary"));
  sidePanel(shell.sidebar,t("เงื่อนไข","Conditions"),t("ผลรวมทุกแนวเท่ากับ 15","Every line sums to 15"),t("ช่องย่อยต้องมีตัวเลข 1 ถึง 9 ครบโดยไม่ซ้ำ","A valid subgrid contains each digit from 1 to 9 exactly once."));

  const guide=element("section","answer-card magic-guide");guide.setAttribute("aria-live","polite");
  const guideLabel=element("p","section-label",t("ไล่ตรวจบนกระดาน","WALK THROUGH THE BOARD"));
  const progress=element("p","magic-progress","");
  const guideTitle=element("h2","","");
  const guideText=element("p","magic-guide-copy","");
  const tally=element("p","magic-tally","");
  const guideControls=element("div","magic-guide-controls");
  const previous=actionButton(t("← ย้อนหนึ่งขั้น","← Previous step"),()=>move(-1),"button-secondary");
  const next=actionButton(t("ขั้นถัดไป →","Next step →"),()=>move(1),"button-primary");
  guideControls.append(previous,next);guide.append(guideLabel,progress,guideTitle,guideText,tally,guideControls);shell.sidebar.prepend(guide);

  const lineSpecs=[
    {name:["แถวบน","Top row"],cells:[[0,0],[0,1],[0,2]]},
    {name:["แถวกลาง","Middle row"],cells:[[1,0],[1,1],[1,2]]},
    {name:["แถวล่าง","Bottom row"],cells:[[2,0],[2,1],[2,2]]},
    {name:["คอลัมน์ซ้าย","Left column"],cells:[[0,0],[1,0],[2,0]]},
    {name:["คอลัมน์กลาง","Middle column"],cells:[[0,1],[1,1],[2,1]]},
    {name:["คอลัมน์ขวา","Right column"],cells:[[0,2],[1,2],[2,2]]},
    {name:["ทแยงซ้ายบนลงขวาล่าง","Top-left to bottom-right diagonal"],cells:[[0,0],[1,1],[2,2]]},
    {name:["ทแยงขวาบนลงซ้ายล่าง","Top-right to bottom-left diagonal"],cells:[[0,2],[1,1],[2,0]]}
  ];
  function makeWalkthrough(){
    const events=[];let accepted=0,windowNo=0;
    for(let r=0;r<=rows-3;r++)for(let c=0;c<=cols-3;c++){
      windowNo++;
      const cells=Array.from({length:3},(_,dr)=>Array.from({length:3},(_,dc)=>grid[r+dr][c+dc]));
      const flat=cells.flat();let valid=true;
      const add=(kind,titleTh,titleEn,textTh,textEn,details=[],passed=null)=>events.push({r,c,kind,title:[titleTh,titleEn],text:[textTh,textEn],details,passed});
      add("window",`กรอบที่ ${windowNo} · เริ่มตรวจ`,`Window ${windowNo} · Start checking`,`กรอบนี้ครอบแถว ${r+1}–${r+3} และคอลัมน์ ${c+1}–${c+3} ไฮไลต์ทั้งกรอบเพื่อแยกตรวจจากช่องอื่น`,`This window covers rows ${r+1}–${r+3} and columns ${c+1}–${c+3}. The highlighted cells are the only ones checked.`);
      const centerOk=cells[1][1]===5;
      add("center",centerOk?"จุดกึ่งกลางเป็น 5 · ผ่าน":"จุดกึ่งกลางไม่ใช่ 5 · ตัดกรอบนี้",centerOk?"Center is 5 · Pass":"Center is not 5 · Reject this window",`ตรงกลางเป็น ${cells[1][1]}${centerOk?" จึงผ่านเงื่อนไข":" แต่ Magic Square ต้องมี 5 ตรงกลาง จึงไม่ต้องตรวจต่อ"}`,`The center is ${cells[1][1]}${centerOk?" and passes":". A magic square needs 5 in the center, so this window fails"}`,[[1,1]],centerOk);
      if(!centerOk){valid=false;add("result","กรอบนี้ไม่ใช่ Magic Square","This is not a magic square","ข้ามไปตรวจกรอบถัดไป","Move on to the next window",[],false);continue;}
      const inRange=flat.every(v=>v>=1&&v<=9),unique=new Set(flat).size===9;
      const digitsOk=inRange&&unique;
      const digitDetails=Array.from({length:3},(_,dr)=>Array.from({length:3},(_,dc)=>[dr,dc])).flat();
      add("digits",digitsOk?"ตรวจเลข 1–9 ไม่ซ้ำ · ผ่าน":"เลขไม่ครบช่วงหรือมีเลขซ้ำ · ตัดกรอบนี้",digitsOk?"Check digits 1–9 with no duplicates · Pass":"Out-of-range or repeated digit · Reject this window",digitsOk?`พบเลข ${flat.join(", ")} ครบ 1 ถึง 9 และไม่มีตัวซ้ำ`:!inRange?`มีเลขนอกช่วง 1–9: ${flat.filter(v=>v<1||v>9).join(", ")}`:`มีเลขซ้ำในชุด ${flat.join(", ")} จึงไม่ผ่าน`,`The cells contain ${flat.join(", ")}${digitsOk?". All digits 1–9 appear once":". This set fails the digit rule"}`,digitDetails,digitsOk);
      if(!digitsOk){valid=false;add("result","กรอบนี้ไม่ใช่ Magic Square","This is not a magic square","ข้ามไปตรวจกรอบถัดไป","Move on to the next window",[],false);continue;}
      for(const spec of lineSpecs){const vals=spec.cells.map(([lr,lc])=>cells[lr][lc]);const sum=vals.reduce((a,b)=>a+b,0);const passed=sum===15;const [th,en]=spec.name;add("line",passed?`${th} รวมได้ 15 · ผ่าน`:`${th} รวมได้ ${sum} · ไม่ผ่าน`,passed?`${en} sums to 15 · Pass`:`${en} sums to ${sum} · Fail`,`${vals.join(" + ")} = ${sum}${passed?" ผ่าน":" ไม่เท่ากับ 15 จึงตัดกรอบนี้"}`,`${vals.join(" + ")} = ${sum}${passed?" passes":", not 15, so this window fails"}`,spec.cells,passed);if(!passed){valid=false;break;}}
      if(valid)accepted++;
      add(valid?"result":"result",valid?"ครบทุกเงื่อนไข · นับเพิ่ม 1":"กรอบนี้ไม่ใช่ Magic Square",valid?"All checks passed · Count 1":"This is not a magic square",valid?`กรอบนี้ผ่านครบ นับสะสม ${accepted} กรอบ`:"มีเงื่อนไขไม่ผ่าน ข้ามไปกรอบถัดไป",valid?`This window passed. Running count: ${accepted}`:"A check failed. Move on to the next window",[],valid);
    }
    events.push({r:0,c:0,kind:"total",title:["ตรวจครบทุกกรอบแล้ว","All windows checked"],text:[`คำตอบคือ ${accepted} Magic Square`,`The answer is ${accepted} magic square${accepted===1?"":"s"}`],details:[],passed:true});
    return events;
  }
  function move(delta){step=Math.max(0,Math.min(walkthrough.length-1,step+delta));render();}
  function render(){
    const event=walkthrough[step];if(!event)return;
    progress.textContent=t(`ขั้นที่ ${step+1} / ${walkthrough.length}`,`Step ${step+1} / ${walkthrough.length}`);
    guideTitle.textContent=t(event.title[0],event.title[1]);guideText.textContent=t(event.text[0],event.text[1]);
    const completed=walkthrough.slice(0,step+1).filter(item=>item.kind==="result"&&item.passed===true).length;
    tally.textContent=t(`นับได้แล้ว ${completed} กรอบ`,`Counted so far: ${completed}`);
    previous.disabled=step===0;next.disabled=step===walkthrough.length-1;
    board.style.setProperty("--path-cols",cols);
    board.replaceChildren(...grid.flatMap((row,rr)=>row.map((value,cc)=>{
      const cell=element("span","matrix-cell",String(value));
      if(rr>=event.r&&rr<event.r+3&&cc>=event.c&&cc<event.c+3)cell.classList.add("magic-window");
      if(event.details.some(([dr,dc])=>rr===event.r+dr&&cc===event.c+dc))cell.classList.add(event.passed===false?"magic-cell-fail":"magic-cell-active");
      return cell;
    })));
  }
  gridDimensionsControl(shell.sidebar,{rows,cols,minRows:3,minCols:3,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;reset();}});
  function isMagic(r,c){const cells=Array.from({length:3},(_,dr)=>Array.from({length:3},(_,dc)=>grid[r+dr][c+dc]));const flat=cells.flat();if(new Set(flat).size!==9||flat.some(v=>v<1||v>9)||cells[1][1]!==5)return false;const lines=[...cells,...[0,1,2].map(i=>cells.map(row=>row[i])),[0,1,2].map(i=>cells[i][i]),[0,1,2].map(i=>cells[i][2-i])];return lines.every(line=>line.reduce((a,b)=>a+b,0)===15);}
  function count(){let total=0;for(let r=0;r<=rows-3;r++)for(let c=0;c<=cols-3;c++)if(isMagic(r,c))total++;return total;}
  function check(){if(Number(input.value)===count()){setStatus(shell,t("นับถูกต้อง!","Correct count!"),"success");showFeedback(shell,"success",t(`${input.value} ช่อง`,` ${input.value} subgrids`));}else setStatus(shell,t(`พบ ${count()} magic square`,`There are ${count()} magic squares.`),"error");}
  function reset(){grid=Array.from({length:rows},()=>Array.from({length:cols},()=>randomInteger(1,9)));const lo=[[8,1,6],[3,5,7],[4,9,2]];for(let r=0;r<3;r++)for(let c=0;c<3;c++)grid[r][c]=lo[r][c];if(rows>=4&&cols>=4){grid[1][2]=7;grid[2][1]=9;grid[2][2]=2;}input.value="";step=0;clearFeedback(shell);walkthrough=makeWalkthrough();render();}reset();
}
