import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem=Number(new URLSearchParams(location.search).get("problem"));
export function mount(root){if(problem===934)return mountBridge(root);if(problem===959)return mountSlashes(root);return mountDistanceOrder(root);}
function mountBridge(root){
  const shell=createGameShell(root,{title:t("สะพานสั้นที่สุด","Shortest Bridge"),description:t("ขยาย BFS ทีละชั้นจากเกาะ A เมื่อถึงเกาะ B ให้นับช่องน้ำในเส้นทางที่พบ","Expand BFS one layer at a time from island A. When it reaches island B, count the water cells on that path.")});
  let n=6,startIsland,goalIsland,steps=[],step=0,solution=new Set(),answer=0;
  const board=element("div","path-count-grid"),explain=element("p","target-label"),legend=element("p","bridge-legend");shell.board.append(legend,board,explain);
  const prev=actionButton(t("ขั้นก่อนหน้า","Previous step"),()=>move(-1)),next=actionButton(t("ขั้นถัดไป","Next step"),()=>move(1),"button-primary");
  shell.actions.append(prev,next,actionButton(t("ไปที่ผลลัพธ์","Jump to result"),()=>{step=steps.length-1;render();}),actionButton(t("เริ่มใหม่","Restart"),()=>{step=0;clearFeedback(shell);render();}),actionButton(t("สุ่มพารามิเตอร์","Randomize parameters"),reset));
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
  function render(){const st=steps[step]||steps.at(-1),done=st.found||step===steps.length-1;legend.textContent=t("A เกาะเริ่มต้น · B เกาะเป้าหมาย · ฟ้า กำลังสำรวจ · เหลือง เส้นทางสั้นสุด","A start island · B target island · Blue exploring · Yellow shortest path");board.style.setProperty("--path-cols",n);board.replaceChildren(...Array.from({length:n*n},(_,i)=>{const r=Math.floor(i/n),c=i%n,k=key(r,c),a=startIsland.has(k),b=goalIsland.has(k),path=done&&solution.has(k),active=!done&&st.frontier.has(k);return element("div",`matrix-cell${a?" bridge-start":b?" bridge-goal":path?" bridge-path":active?" bridge-water":""}`,a?"A":b?"B":path?"◆":active?"≈":"·");}));prev.disabled=step===0;next.disabled=step===steps.length-1;explain.textContent=done?t(`พบเกาะ B แล้ว: เส้นทางสั้นที่สุดพลิกช่องน้ำ ${answer} ช่อง`,`Reached island B: the shortest path flips ${answer} water cells.`):t(`ขั้น BFS ${step}: กำลังสำรวจช่องน้ำ ${st.frontier.size} ช่องในระยะนี้`,`BFS step ${step}: exploring ${st.frontier.size} water cells at this distance.`);setStatus(shell,t(`ชั้น ${step} จาก ${steps.length-1}`,`Layer ${step} of ${steps.length-1}`));}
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
  sidePanel(shell.sidebar,t("เส้นแบ่งพื้นที่","Region boundaries"),t("ว่าง → / → \\\\ → ว่าง","Blank → / → \\\\ → blank"),t("แตะช่องเพื่อเปลี่ยนเส้น แล้วเดินขั้นเพื่อดูพื้นที่ที่แยกออกทีละขั้น","Click a cell to change its slash, then walk the steps to see how regions split."));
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

  function generate(){
    stopAuto();
    grid=Array.from({length:n},()=>Array.from({length:n},()=>STATES[randomInteger(0,2)]));
    const result=computeRegions();
    regions=result.regions;
    cellRegions=result.cellRegions;
    totalRegions=result.total;
    stepIndex=0;
    clearFeedback(shell);
    setStatus(shell,t("กดขั้นถัดไปเพื่อดูพื้นที่ทีละพื้นที่","Press Next step to reveal each region one by one."));
    render();
  }

  function restartGame(){
    stopAuto();
    generate();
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
        generate();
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
  const shell=createGameShell(root,{title:t("เรียงช่องตามระยะ","Matrix Cells in Distance Order"),description:t("เลือกช่องทั้งหมดโดยเรียงตามระยะ Manhattan จากจุดเริ่ม","Select every cell in order of Manhattan distance from the starting point.")});let rows=5,cols=6,start,cells,step=0;const board=element("div","path-count-grid");shell.board.append(board);shell.actions.append(actionButton(t("เริ่มใหม่","Restart"),()=>{step=0;render();},"button-secondary"));sidePanel(shell.sidebar,t("ระยะ Manhattan","Manhattan distance"),t("แนวนอน + แนวตั้ง","Horizontal + vertical"),t("นับจำนวนแถวและคอลัมน์ที่ต่างกัน ไม่เดินทแยง","Count row and column differences; diagonal distance is not direct."));gridDimensionsControl(shell.sidebar,{rows,cols,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;reset();}});
  function reset(){start=[Math.floor(rows/2),Math.floor(cols/2)];cells=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)cells.push([r,c]);cells.sort((a,b)=>(Math.abs(a[0]-start[0])+Math.abs(a[1]-start[1]))-(Math.abs(b[0]-start[0])+Math.abs(b[1]-start[1])));step=0;clearFeedback(shell);render();}
  function render(){board.style.setProperty("--path-cols",cols);board.replaceChildren(...Array.from({length:rows*cols},(_,i)=>{const r=Math.floor(i/cols),c=i%cols;const b=actionButton(r===start[0]&&c===start[1]?"S":"·",()=>visit(r,c),`matrix-cell${step>0&&cells[step-1]?.[0]===r&&cells[step-1]?.[1]===c?" is-selected":""}`);b.disabled=step===cells.length;return b;}));}
  function visit(r,c){const [er,ec]=cells[step]||[];if(r!==er||c!==ec){setStatus(shell,t("เลือกช่องที่อยู่ใกล้จุดเริ่มที่สุดในบรรดาที่ยังเหลือ","Choose a closest remaining cell to the start."),"error");return;}step++;if(step===cells.length){setStatus(shell,t("เรียงครบทุกช่องแล้ว!","All cells are ordered!"),"success");showFeedback(shell,"success",t("ระยะ Manhattan จากน้อยไปมาก","Manhattan distance, ascending."));}render();}reset();
}
