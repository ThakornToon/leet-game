import { actionButton, clearFeedback, comparePanel, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===934)return mountBridge(root);if(problem===959)return mountSlashes(root);return mountDistanceOrder(root);}
function mountBridge(root){
  const shell=createGameShell(root,{title:t("สะพานสั้นที่สุด","Shortest Bridge"),description:t("ขยาย BFS ทีละชั้นจากเกาะ A เมื่อถึงเกาะ B ให้นับช่องน้ำในเส้นทางที่พบ","Expand BFS one layer at a time from island A. When it reaches island B, count the water cells on that path.")});
  let n=6,startIsland,goalIsland,steps=[],step=0,solution=new Set(),answer=0;
  const board=element("div","path-count-grid"),boardScroll=element("div","matrix-scroll"),explain=element("p","target-label"),legend=element("p","bridge-legend");boardScroll.append(board);shell.board.append(legend,boardScroll,explain);
  const prev=actionButton(t("ขั้นก่อนหน้า","Previous step"),()=>move(-1),"button-outline"),next=actionButton(t("ขั้นถัดไป","Next step"),()=>move(1),"button-primary"),resultButton=actionButton(t("ไปที่ผลลัพธ์","Jump to result"),()=>{step=steps.length-1;render();},"button-outline");
  shell.actions.append(prev,next,resultButton,actionButton(t("เริ่มใหม่","Restart"),()=>{step=0;clearFeedback(shell);render();},"button-outline"),actionButton(t("สุ่มพารามิเตอร์","Randomize parameters"),reset,"button-outline"));
  sidePanel(shell.sidebar,t("สัญลักษณ์","Legend"),t("A เกาะเริ่มต้น · B เกาะเป้าหมาย · ฟ้า ช่องน้ำที่ BFS กำลังสำรวจ · เหลือง เส้นทางสั้นสุด","A start island · B target island · Blue water explored by BFS · Yellow shortest path"),t("จำนวนช่องพลิกนับจากเส้นทางสั้นสุดที่ BFS พบ ไม่ใช่จำนวนช่องที่สำรวจ","The flip count comes from the shortest path found by BFS, not all explored cells."));
  gridDimensionsControl(shell.sidebar,{rows:n,cols:n,minRows:5,minCols:5,maxRows:20,maxCols:20,square:true,onApply:size=>{n=size;reset();}});
  const key=(r,c)=>`${r},${c}`;
  function reset(){
    const placements=[];for(let r=0;r<n;r++)for(let c=0;c<n-1;c++)placements.push([[r,c],[r,c+1]]);
    let a,b;do{a=placements[randomInteger(0,placements.length-1)];b=placements[randomInteger(0,placements.length-1)];}while(a.some(([r,c])=>b.some(([rr,cc])=>Math.abs(r-rr)+Math.abs(c-cc)<=1)));
    startIsland=new Set(a.map(([r,c])=>key(r,c)));goalIsland=new Set(b.map(([r,c])=>key(r,c)));
    const islands=new Set([...startIsland,...goalIsland]),queue=[...startIsland],parent=new Map(),dist=new Map();for(const cell of startIsland)dist.set(cell,0);
    const layers=[{frontier:new Set(startIsland),explored:new Set(),found:false}];let target=null;
    for(let head=0;head<queue.length&&!target;head++){const cell=queue[head],[r,c]=cell.split(",").map(Number),d=dist.get(cell);for(const [rr,cc] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){if(rr<0||rr>=n||cc<0||cc>=n)continue;const nk=key(rr,cc);if(goalIsland.has(nk)){parent.set(nk,cell);target=nk;break;}if(islands.has(nk)||dist.has(nk))continue;dist.set(nk,d+1);parent.set(nk,cell);queue.push(nk);while(layers.length<=d+1)layers.push({frontier:new Set(),explored:new Set(),found:false});layers[d+1].frontier.add(nk);layers[d+1].explored.add(nk);}}
    solution=new Set();answer=0;if(target){let cell=parent.get(target);while(cell&&!startIsland.has(cell)){solution.add(cell);answer++;cell=parent.get(cell);}const foundLayer=Math.max(1,...[...dist.values()]);while(layers.length<=foundLayer)layers.push({frontier:new Set(),explored:new Set(),found:false});layers[foundLayer].found=true;}
    steps=layers;step=0;clearFeedback(shell);render();
  }
  function render(){const st=steps[step]||steps.at(-1),done=st.found||step===steps.length-1;legend.textContent=t("A เกาะเริ่มต้น · B เกาะเป้าหมาย · ฟ้า กำลังสำรวจ · เหลือง เส้นทางสั้นสุด","A start island · B target island · Blue exploring · Yellow shortest path");board.style.setProperty("--path-cols",n);board.replaceChildren(...Array.from({length:n*n},(_,i)=>{const r=Math.floor(i/n),c=i%n,k=key(r,c),a=startIsland.has(k),b=goalIsland.has(k),path=done&&solution.has(k),active=!done&&st.frontier.has(k);return element("div",`matrix-cell${a?" bridge-start":b?" bridge-goal":path?" bridge-path":active?" bridge-water":""}`,a?"A":b?"B":path?"◆":active?"≈":"·");}));prev.disabled=step===0;next.disabled=step===steps.length-1;resultButton.disabled=step===steps.length-1;explain.textContent=done?t(`พบเกาะ B แล้ว: เส้นทางสั้นที่สุดพลิกช่องน้ำ ${answer} ช่อง`,`Reached island B: the shortest path flips ${answer} water cells.`):t(`ขั้น BFS ${step}: กำลังสำรวจช่องน้ำ ${st.frontier.size} ช่องในระยะนี้`,`BFS step ${step}: exploring ${st.frontier.size} water cells at this distance.`);setStatus(shell,t(`ชั้น ${step} จาก ${steps.length-1}`,`Layer ${step} of ${steps.length-1}`));}
  function move(delta){step=Math.max(0,Math.min(steps.length-1,step+delta));render();}reset();
}
function mountSlashes(root){
  const shell=createGameShell(root,{
    title:t("นับพื้นที่จากเส้นทแยง","Regions Cut By Slashes"),
    description:t("แต่ละช่องถูกแบ่งเป็นสามเหลี่ยมด้วย / หรือ \\\\ จึงเกิดพื้นที่หลาย ๆ พื้นที่ในกระดาน จงนับพื้นที่ที่เชื่อมต่อกันทั้งหมด และลองเปลี่ยนเส้นเพื่อดูจำนวนพื้นที่เปลี่ยนอย่างไร","Each cell is split into triangles by / or \\\\, so one grid holds several regions. Count every connected region, then change slashes to watch the count change."),
  });
  const EMPTY="·", SLASH1="/", SLASH2="\\";
  const STATES=[EMPTY,SLASH1,SLASH2];
  let n=3,grid=[],regions=[],cellRegions=new Map(),totalRegions=0,stepIndex=0,autoTimer=null;
  const board=element("div","slash-grid");
  const expandedBoard=element("div","slash-expanded-grid");
  const summary=element("p","target-label");
  const legend=element("p","module-side-description");
  const detail=element("p","module-side-description");
  const stepChips=element("div","slash-step-chips");
  shell.board.append(board,expandedBoard,summary,detail,legend,stepChips);
  const prev=actionButton(t("ขั้นก่อนหน้า","Previous step"),()=>move(-1),"button-outline");
  const next=actionButton(t("ขั้นถัดไป","Next step"),()=>move(1),"button-primary");
  const auto=actionButton(t("เล่นอัตโนมัติ","Auto play"),toggleAuto,"button-secondary");
  const resultButton=actionButton(t("ไปที่ผลลัพธ์","Jump to result"),()=>{stepIndex=regions.length-1;render();},"button-outline");
  const restart=actionButton(t("เริ่มใหม่","Restart"),restartGame,"button-outline");
  const random=actionButton(t("สุ่มพารามิเตอร์","Randomize parameters"),()=>{stopAuto();generate();},"button-outline");
  shell.actions.append(prev,next,auto,resultButton,restart,random);
  sidePanel(shell.sidebar,t("เส้นแบ่งพื้นที่","Region boundaries"),t("ว่าง → / → \\\\ → ว่าง","Blank → / → \\\\ → blank"),t("แตะช่องเพื่อเปลี่ยนเส้น แล้วกดขั้นถัดไปเพื่อดูพื้นที่ที่แยกออกทีละขั้น","Click a cell to change its slash, then walk the steps to see how regions split."));
  gridDimensionsControl(shell.sidebar,{rows:n,cols:n,minRows:1,maxRows:20,square:true,onApply:size=>{n=size;generate();}});

  function expandedGrid(){
    const size=n*3,cells=Array.from({length:size},()=>Array(size).fill(false));
    for(let r=0;r<n;r++)for(let c=0;c<n;c++){
      if(grid[r][c]===SLASH1)for(let k=0;k<3;k++)cells[r*3+2-k][c*3+k]=true;
      else if(grid[r][c]===SLASH2)for(let k=0;k<3;k++)cells[r*3+k][c*3+k]=true;
    }
    return cells;
  }

  function flood(start,expanded){
    const size=expanded.length,seen=new Set([`${start[0]},${start[1]}`]),queue=[start],cells=[];
    while(queue.length){
      const [r,c]=queue.shift();
      cells.push([r,c]);
      for(const [nr,nc] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){
        if(nr<0||nr>=size||nc<0||nc>=size||expanded[nr][nc])continue;
        const key=`${nr},${nc}`;
        if(seen.has(key))continue;
        seen.add(key);
        queue.push([nr,nc]);
      }
    }
    return cells;
  }

  function computeRegions(){
    const expanded=expandedGrid();
    const seen=new Set(),list=[];
    for(let r=0;r<expanded.length;r++)for(let c=0;c<expanded.length;c++){
      if(expanded[r][c]||seen.has(`${r},${c}`))continue;
      const cells=flood([r,c],expanded);
      cells.forEach(([rr,cc])=>seen.add(`${rr},${cc}`));
      list.push(cells);
    }
    const cellRegions=new Map();
    list.forEach((region,index)=>{
      for(const [r,c] of region){
        const key=`${Math.floor(r/3)},${Math.floor(c/3)}`;
        if(!cellRegions.has(key))cellRegions.set(key,[]);
        cellRegions.get(key).push(index);
      }
    });
    return {regions:list,cellRegions,total:list.length};
  }

  function recomputeFromGrid(){
    stopAuto();
    const result=computeRegions();
    regions=result.regions;
    cellRegions=result.cellRegions;
    totalRegions=result.total;
    stepIndex=0;
    clearFeedback(shell);
    setStatus(shell,t("กดขั้นถัดไปเพื่อดูพื้นที่ทีละพื้นที่","Press Next step to reveal each region one by one."));
    render();
  }

  function generate(){
    grid=Array.from({length:n},()=>Array.from({length:n},()=>STATES[randomInteger(0,2)]));
    recomputeFromGrid();
  }

  function restartGame(){
    stopAuto();
    stepIndex=0;
    clearFeedback(shell);
    setStatus(shell,t("เริ่มใหม่จากกระดานเดิม","Restarted from the same board."));
    render();
  }

  function stopAuto(){
    if(autoTimer){clearInterval(autoTimer);autoTimer=null;}
    auto.textContent=t("เล่นอัตโนมัติ","Auto play");
  }

  function toggleAuto(){
    if(autoTimer){stopAuto();return;}
    auto.textContent=t("หยุดอัตโนมัติ","Stop auto");
    autoTimer=setInterval(()=>{
      if(stepIndex>=regions.length-1){
        stopAuto();
        setStatus(shell,t(`จบแล้ว: กระดานนี้มี ${totalRegions} พื้นที่`,`Done: this board has ${totalRegions} regions.`),"success");
        showFeedback(shell,"success",t(`นับพื้นที่ทั้งหมด ${totalRegions} พื้นที่`,`Found ${totalRegions} regions in total.`));
        return;
      }
      stepIndex++;
      render();
    },900);
  }

  function move(delta){
    stopAuto();
    stepIndex=Math.max(0,Math.min(regions.length-1,stepIndex+delta));
    render();
  }

  function render(){
    board.style.setProperty("--slash-cols",String(n));
    board.hidden=true;
    const expanded=expandedGrid(),size=n*3,active=regions[stepIndex]||[],activeSet=new Set(active.map(([r,c])=>`${r},${c}`));
    expandedBoard.style.setProperty("--slash-expanded-cols",String(size));
    let seq=0;expandedBoard.replaceChildren(...Array.from({length:size*size},(_,i)=>{const r=Math.floor(i/size),c=i%size,key=`${r},${c}`,blocked=expanded[r][c],inRegion=activeSet.has(key);if(inRegion)seq++;const cell=element("div",`slash-expanded-cell${blocked?" is-wall":inRegion?` slash-region-${stepIndex%6}`:""}`,inRegion?String(seq):"");return cell;}));
    board.replaceChildren(...grid.flatMap((row,r)=>row.map((value,c)=>{
      const outer=element("div","slash-cell");
      const ids=cellRegions.get(`${r},${c}`)||[];
      const id=ids.find(regionId=>regionId===stepIndex);
      const mini=Array.from({length:9},(_,i)=>element("span",`slash-mini${id!==undefined&&((i+Math.floor(r/3)+Math.floor(c/3))%3)!==0?` slash-region-${id%6}`:""}`));
      const glyph=element("span","slash-glyph",value===EMPTY?"":value);
      mini.forEach(cell=>outer.append(cell));outer.append(glyph);
      outer.title=t(`ช่อง ${r+1}, ${c+1}: ${value===EMPTY?"ไม่มีเส้น":value}`,`Cell ${r+1}, ${c+1}: ${value===EMPTY?"no slash":value}`);
      outer.addEventListener("click",()=>{
        const at=(STATES.indexOf(value)+1)%STATES.length;
        grid[r][c]=STATES[at];
        recomputeFromGrid();
      });
      return outer;
    })));
    const regionsShown=Math.min(stepIndex+1,regions.length);
    const maxPerCell=Math.max(1,...[...cellRegions.values()].map(ids=>ids.length));
    summary.textContent=t(
      `ขั้น ${stepIndex+1}/${regions.length}: เปิดเผยพื้นที่ ${regionsShown} จาก ${regions.length} · แต่ละช่องมีสูงสุด ${maxPerCell} พื้นที่`,
      `Step ${stepIndex+1}/${regions.length}: ${regionsShown} of ${regions.length} regions revealed · each cell holds up to ${maxPerCell} regions`,
    );
    detail.textContent=t(`กำลังดูพื้นที่ ${stepIndex+1}: พบ ${regions[stepIndex]?.length||0} ช่องย่อยที่เชื่อมถึงกัน`, `Region ${stepIndex+1}: ${regions[stepIndex]?.length||0} connected mini-cells.`);
    detail.textContent+=t(" · ตัวเลขเรียงตามลำดับช่องที่เชื่อมกัน · เส้นหนาคือขอบช่องเดิม"," · Numbers order the connected cells · thick lines mark original cell borders");
    legend.textContent=t(
      `พื้นที่ที่ 1–${regionsShown}: แสดงสี · พื้นที่ ${regionsShown+1}–${regions.length}: ยังไม่เปิดเผย · แต่ละช่องที่มีหลายพื้นที่ใช้สีสลับ`,
      `Regions 1–${regionsShown}: highlighted · regions ${regionsShown+1}–${regions.length}: hidden · cells with several regions cycle through colors`,
    );
    prev.disabled=stepIndex===0;
    next.disabled=stepIndex===regions.length-1;
    stepChips.replaceChildren(...regions.map((_,index)=>element("span",`slash-chip${index<=stepIndex?" is-active":""}`,String(index+1))));
  }

  generate();
}
function mountDistanceOrder(root){
  const shell=createGameShell(root,{title:t("เรียงช่องตามระยะ","Matrix Cells in Distance Order"),description:t("เลือกช่องทุกช่องในกระดานตามระยะ Manhattan ที่เพิ่มขึ้นจากจุดเริ่ม แต่ช่องที่ระยะเท่ากันให้เรียงตามลำดับแถว-คอลัมน์; กดปุ่มถัดไปเพื่อแสดงผลทีละชั้นระยะ","Pick every cell in the board in increasing Manhattan distance from the start. Cells at the same distance come in row-then-column order, and Next shows one distance layer at a time.")});
  let rows=5,cols=6,start,cells=[],layers=[],step=0,distanceTimer=null,startCell;
  const board=element("div","path-count-grid");
  const boardScroll=element("div","matrix-scroll");
  boardScroll.append(board);
  const info=element("p","target-label","");
  const detail=element("p","module-side-description","");
  const showRow=element("div","dg-chips");
  shell.board.append(boardScroll,showRow,detail,info);
  const prev=actionButton(t("ขั้นก่อนหน้า","Previous step"),()=>distanceMove(-1),"button-outline");
  const next=actionButton(t("ขั้นถัดไป","Next step"),()=>distanceMove(1),"button-primary");
  const autoButton=actionButton(t("เล่นอัตโนมัติ","Auto play"),distanceAuto,"button-secondary");
  const resultButton=actionButton(t("ไปที่ผลลัพธ์","Jump to result"),()=>{distanceStopAuto();step=layers.length-1;distanceRender();},"button-outline");
  const restart=actionButton(t("เริ่มใหม่","Restart"),distanceRestart,"button-outline");
  const random=actionButton(t("สุ่มพารามิเตอร์","Randomize parameters"),distanceRandomize,"button-outline");
  shell.actions.append(prev,next,autoButton,resultButton,restart,random);
  sidePanel(shell.sidebar,t("กฎการเรียง","Ordering rules"),t("ระยะ Manhattan","Manhattan distance"),t("0 ≤ d ≤ (rows − 1) + (cols − 1) ด้วยระยะสั้นก่อน ถ้าเท่ากันให้เรียงตามแถวแล้วคอลัมน์ (ลำดับที่กำหนด) ไม่ใช่สุ่ม","0 <= d <= (rows-1)+(cols-1). Smaller distance first; ties are ordered by row then column, which is the convention, not a random tie-break."));
  comparePanel(shell.sidebar,t("ความซับซ้อน","Complexity"),t("ทุกช่องบนกระดาน","All cells on the board"),t("ห่างจากจุดเริ่มด้วย Manhattan แล้วจัดกลุ่มตามระยะ","Measure Manhattan from the start, then group by distance"),[[t("เวลา","Time"),`O(n*m*log(n*m))`,t("เรียงทุกช่อง","sort all cells")],[t("หน่วยความจำ","Space"),`O(n*m)`,t("เก็บช่องและรายชั้น","store cells and layers")]]);
  gridDimensionsControl(shell.sidebar,{rows,cols,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;distanceReset();}});
  function tieIndex([r,c]){return r*cols+c;}
  function distanceComputeLayers(chosenStart){
    start=chosenStart;
    startCell=start;
    cells=[];
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)cells.push([r,c]);
    cells.sort((a,b)=>(Math.abs(a[0]-startCell[0])+Math.abs(a[1]-startCell[1]))-(Math.abs(b[0]-startCell[0])+Math.abs(b[1]-startCell[1]))||tieIndex(a)-tieIndex(b));
    const groups=new Map();
    for(const cell of cells){const d=Math.abs(cell[0]-startCell[0])+Math.abs(cell[1]-startCell[1]);if(!groups.has(d))groups.set(d,[]);groups.get(d).push(cell);}
    return [...groups.entries()].map(([d,cs])=>({d,cells:cs}));
  }
  function distanceReset(){
    distanceStopAuto();
    layers=distanceComputeLayers([Math.floor(rows/2),Math.floor(cols/2)]);
    step=0;
    clearFeedback(shell);
    distanceRender();
  }
  function distanceRandomize(){
    distanceStopAuto();
    let nextStart=[randomInteger(0,rows-1),randomInteger(0,cols-1)];
    if(rows*cols>1&&startCell&&nextStart[0]===startCell[0]&&nextStart[1]===startCell[1]){
      nextStart=[(startCell[0]+randomInteger(0,rows-1))%rows,(startCell[1]+1)%cols];
    }
    layers=distanceComputeLayers(nextStart);
    step=0;
    clearFeedback(shell);
    distanceRender();
  }
  function distanceRestart(){
    distanceStopAuto();
    step=0;
    clearFeedback(shell);
    distanceRender();
  }
  function distanceMove(delta){step=Math.max(0,Math.min(layers.length-1,step+delta));distanceRender();}
  function distanceAuto(){
    if(distanceTimer){distanceStopAuto();setStatus(shell,t("หยุดการเล่นอัตโนมัติ","Auto play paused."));return;}
    if(step>=layers.length-1)step=0;
    autoButton.textContent=t("หยุดอัตโนมัติ","Stop auto");
    distanceTimer=setInterval(()=>{if(step>=layers.length-1){distanceStopAuto();setStatus(shell,t("เล่นอัตโนมัติจบแล้ว","Auto play finished."));return;}step+=1;distanceRender();},1100);
    setStatus(shell,t("กำลังเล่นอัตโนมัติ…","Auto playing…"));
  }
  function distanceStopAuto(){if(distanceTimer){clearInterval(distanceTimer);distanceTimer=null;}autoButton.textContent=t("เล่นอัตโนมัติ","Auto play");}
  function distanceIsDone(){return step>=layers.length-1;}
  function distanceText(layer){const d=layer.d;return d===0?t("ช่องเริ่ม","start cell"):d===1?t("ระยะ 1","distance 1"):t(`ระยะ ${d}`,`distance ${d}`);}
  function distanceRender(){
    const layer=layers[step];
    board.style.setProperty("--path-cols",cols);
    board.replaceChildren(...Array.from({length:rows*cols},(_,i)=>{
      const r=Math.floor(i/cols),c=i%cols;
      const dist=Math.abs(r-startCell[0])+Math.abs(c-startCell[1]);
      const inLayer=layer.cells.some(([rr,cc])=>rr===r&&cc===c);
      const isStart=r===startCell[0]&&c===startCell[1];
      const b=actionButton("",()=>{},"matrix-cell");
      if(isStart)b.classList.add("is-start");
      if(inLayer)b.classList.add(distanceIsDone()?"is-last":"is-current");
      else b.classList.add("is-pending");
      const label=r===startCell[0]&&c===startCell[1]?"S":inLayer?"●":"·";
      b.textContent=label;
      b.disabled=true;
      b.setAttribute("aria-label",t(`แถว ${r+1} คอลัมน์ ${c+1} ระยะ ${dist}`,`row ${r+1} column ${c+1} distance ${dist}`));
      return b;
    }));
    prev.disabled=step===0;
    next.disabled=distanceIsDone();
    resultButton.disabled=distanceIsDone();
    const remaining=layers.length-1-step;
    showRow.replaceChildren(
      element("span","dg-chip",t(`ชั้น ${step+1} / ${layers.length}`,`layer ${step+1} of ${layers.length}`)),
      element("span","dg-chip",distanceText(layer)),
      element("span","dg-chip",t(`เหลือ ${remaining} ชั้น`,`${remaining} layer(s) left`)),
      element("span","dg-chip",t(`จุดเริ่ม (${startCell[0]+1}, ${startCell[1]+1})`,`start (${startCell[0]+1}, ${startCell[1]+1})`)),
    );
    detail.textContent=t(`ชั้นนี้มี ${layer.cells.length} ช่อง: ${layer.cells.map(([r,c])=>`(${r+1}, ${c+1})`).join(", ")}`,`This layer has ${layer.cells.length} cells: ${layer.cells.map(([r,c])=>`(${r+1}, ${c+1})`).join(", ")}.`);
    info.textContent=distanceIsDone()?t(`เรียงครบทุกช่องแล้ว — ระยะที่ใช้คือ ${layer.d}`,`All cells are ordered — farthest distance is ${layer.d}.`):t(`กำลังแสดงระยะ ${layer.d}: ${layer.cells.length} ช่อง`,`Showing distance ${layer.d}: ${layer.cells.length} cells.`);
    setStatus(shell,t(`ชั้น ${step+1} จาก ${layers.length} (ระยะ ${layer.d})`,`Layer ${step+1} of ${layers.length} (distance ${layer.d})`),distanceIsDone()?"success":"");
  }
  distanceReset();
}
