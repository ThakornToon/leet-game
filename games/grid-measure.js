import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem = Number(new URLSearchParams(location.search).get("problem"));

export function mount(root) {
  if (problem === 74) return mountMatrixSearch(root);
  if (problem === 221) return mountMaximalSquare(root);
  return mountIslandPerimeter(root);
}

function mountMatrixSearch(root) {
  const shell=createGameShell(root,{title:t("ค้นหาในเมทริกซ์","Search a 2D Matrix"),description:t("เมทริกซ์เรียงจากซ้ายไปขวาและแถวต่อแถว ใช้ binary search เพื่อหาค่าเป้าหมาย","Values are sorted left to right and row by row. Use binary search to find the target.")});
  let rows=5,cols=6,values,target,low=0,high=0;function newValues(){values=Array.from({length:rows*cols},(_,i)=>i*3+2);target=values[randomInteger(0,values.length-1)];low=0;high=values.length-1;}newValues();const board=element("div","path-count-grid");const info=element("p","target-label");shell.board.append(info,board);
  shell.actions.append(actionButton(t("เริ่มค้นหาอีกครั้ง","Reset search"),reset,"button-secondary"));sidePanel(shell.sidebar,t("ช่วงค้นหา","Search interval"),t("ลดครึ่งช่วงทุกครั้ง","Halve the interval each time"),t("แปลง index กลับเป็นแถวและคอลัมน์หลังพบค่ากลาง","Convert the flat index back to a row and column when you inspect the midpoint."));
  gridDimensionsControl(shell.sidebar,{rows,cols,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;newValues();clearFeedback(shell);render();}});
  function render(){board.style.setProperty("--path-cols",cols);const mid=Math.floor((low+high)/2);board.replaceChildren(...values.map((v,i)=>{const c=actionButton(String(v),()=>inspect(i),`matrix-cell${i>=low&&i<=high?" is-selected":""}`);c.classList.toggle("is-current",i===mid&&low<=high);return c;}));info.textContent=t(`เป้าหมาย: ${target} · ช่วง index ${low}–${high}`,`Target: ${target} · index range ${low}–${high}`);}
  function inspect(i){if(i!==Math.floor((low+high)/2)){setStatus(shell,t("ตรวจช่องกลางของช่วงปัจจุบันก่อน","Inspect the midpoint of the current interval first."),"error");return;}const v=values[i];if(v===target){setStatus(shell,t(`พบ ${target} ที่แถว ${Math.floor(i/cols)+1} คอลัมน์ ${i%cols+1}`,`Found ${target} at row ${Math.floor(i/cols)+1}, column ${i%cols+1}.`),"success");showFeedback(shell,"success",t("การค้นหาแบบ binary search สำเร็จ","Binary search complete."));return;}if(v<target)low=i+1;else high=i-1;setStatus(shell,t(`${v} ${v<target?"น้อยกว่า":"มากกว่า"}เป้าหมาย จึงตัดครึ่งหนึ่งทิ้ง`,`${v} is ${v<target?"below":"above"} the target; discard half the interval.`));render();}
  function reset(){newValues();clearFeedback(shell);render();}render();
}

function mountMaximalSquare(root){
  const shell=createGameShell(root,{title:t("สี่เหลี่ยมจัตุรัสใหญ่สุด","Maximal Square"),description:t("หาพื้นที่สี่เหลี่ยมจัตุรัสที่ใหญ่ที่สุดซึ่งประกอบด้วยช่อง 1 ทั้งหมด","Find the largest square containing only 1s.")});
  let rows=6,cols=6,grid;function newGrid(){grid=Array.from({length:rows},()=>Array.from({length:cols},()=>Math.random()<.62?1:0));}newGrid();const board=element("div","path-count-grid");const input=element("input","module-input");input.type="number";input.min="0";const label=element("label","module-field",t("พื้นที่สี่เหลี่ยมสูงสุด","Maximum square area"));label.append(input);shell.board.append(board,label);shell.actions.append(actionButton(t("ตรวจพื้นที่","Check area"),check,"button-primary"),actionButton(t("สุ่มกระดานใหม่","New board"),reset,"button-secondary"));sidePanel(shell.sidebar,t("Dynamic programming","Dynamic programming"),t("ต่อมุมของสี่เหลี่ยมจากสามช่อง","Build each square from three neighbors"),t("ด้านของสี่เหลี่ยมที่จบตรงช่องนี้ขึ้นกับด้านบน ซ้าย และแนวทแยงซ้ายบน","The square ending here depends on the top, left, and top-left neighbors."));
  gridDimensionsControl(shell.sidebar,{rows,cols,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;newGrid();input.value="";clearFeedback(shell);render();}});
  function maximumArea(){const dp=Array.from({length:rows},()=>Array(cols).fill(0));let best=0;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(grid[r][c]){dp[r][c]=r&&c?1+Math.min(dp[r-1][c],dp[r][c-1],dp[r-1][c-1]):1;best=Math.max(best,dp[r][c]);}return best*best;}
  function render(){board.style.setProperty("--path-cols",cols);board.replaceChildren(...grid.flatMap(row=>row.map(v=>element("span",`matrix-cell${v?" is-open":" is-blocked"}`,String(v)))));}
  function check(){if(Number(input.value)===maximumArea()){setStatus(shell,t("ถูกต้อง!","Correct!"),"success");showFeedback(shell,"success",t(`พื้นที่ ${input.value}`,`Area ${input.value}`));}else setStatus(shell,t(`พื้นที่สูงสุดคือ ${maximumArea()}`,`The maximum area is ${maximumArea()}.`),"error");}
  function reset(){newGrid();input.value="";clearFeedback(shell);render();}render();
}

function mountIslandPerimeter(root){
  const shell=createGameShell(root,{title:t("เส้นรอบเกาะ","Island Perimeter"),description:t("หาความยาวขอบชายฝั่งของเกาะ โดยแต่ละด้านที่ติดน้ำหรือขอบกระดานนับหนึ่ง","Find the island's coastline. Each side touching water or the grid edge contributes one.")});
  let rows=5,cols=5,grid;function newIsland(){grid=Array.from({length:rows},()=>Array(cols).fill(0));const start=[Math.floor(rows/2),Math.floor(cols/2)];grid[start[0]][start[1]]=1;let land=[start];const target=Math.max(1,Math.floor(rows*cols*.32));while(land.length<target){const [r,c]=land[randomInteger(0,land.length-1)];const candidates=[[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([rr,cc])=>rr>=0&&rr<rows&&cc>=0&&cc<cols&&!grid[rr][cc]);if(!candidates.length)break;const cell=candidates[randomInteger(0,candidates.length-1)];grid[cell[0]][cell[1]]=1;land.push(cell);}}newIsland();const board=element("div","path-count-grid");const input=element("input","module-input");input.type="number";input.min="0";const label=element("label","module-field",t("ความยาวชายฝั่ง","Coastline length"));label.append(input);shell.board.append(board,label);shell.actions.append(actionButton(t("ตรวจคำตอบ","Check perimeter"),check,"button-primary"),actionButton(t("สร้างเกาะใหม่","New island"),reset,"button-secondary"));sidePanel(shell.sidebar,t("ขอบของแต่ละช่อง","Edges per land cell"),t("ลบด้านที่ติดกับดิน","Subtract edges shared with land"),t("แต่ละช่องดินเริ่มต้นมี 4 ด้าน ด้านที่ติดกับดินอีกช่องจะไม่ใช่ชายฝั่ง","Each land cell starts with four sides. A side shared with another land cell is not coastline."));
  gridDimensionsControl(shell.sidebar,{rows,cols,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;newIsland();input.value="";clearFeedback(shell);render();}});
  function perimeter(){let p=0;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(grid[r][c]){p+=4;if(r&&grid[r-1][c])p-=2;if(c&&grid[r][c-1])p-=2;}return p;}
  function render(){board.style.setProperty("--path-cols",cols);board.replaceChildren(...grid.flatMap(row=>row.map(v=>element("span",`matrix-cell${v?" is-open":" is-blocked"}`,v?"■":"·"))));}
  function check(){if(Number(input.value)===perimeter()){setStatus(shell,t("คำนวณชายฝั่งถูกต้อง!","Correct coastline!"),"success");showFeedback(shell,"success",t(`${input.value} หน่วย`,`${input.value} units`));}else setStatus(shell,t(`ลองตรวจด้านที่ติดกับดินร่วมกัน คำตอบคือ ${perimeter()}`,`Check shared land edges. The perimeter is ${perimeter()}.`),"error");}
  function reset(){newIsland();input.value="";clearFeedback(shell);render();}render();
}
