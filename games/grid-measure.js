import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";
const problem = Number(new URLSearchParams(location.search).get("problem"));

export function mount(root) {
  if (problem === 74) return mountMatrixSearch(root);
  return mountMaximalSquare(root);
}

function mountMatrixSearch(root) {
  const shell=createGameShell(root,{title:t("ค้นหาในเมทริกซ์","Search a 2D Matrix"),description:t("เมทริกซ์เรียงจากซ้ายไปขวาและแถวต่อแถว ใช้ binary search เพื่อหาค่าเป้าหมาย","Values are sorted left to right and row by row. Use binary search to find the target.")});
  let rows=5,cols=6,values,target,low=0,high=0;function newValues(){values=Array.from({length:rows*cols},(_,i)=>i*3+2);target=values[randomInteger(0,values.length-1)];low=0;high=values.length-1;}newValues();const board=element("div","path-count-grid");const info=element("p","target-label");shell.board.append(info,board);
  shell.actions.append(actionButton(t("เริ่มค้นหาอีกครั้ง","Reset search"),reset,"button-secondary"));sidePanel(shell.sidebar,t("ช่วงค้นหา","Search interval"),t("ลดครึ่งช่วงทุกครั้ง","Halve the interval each time"),t("แปลง index กลับเป็นแถวและคอลัมน์หลังพบค่ากลาง","Convert the flat index back to a row and column when you inspect the midpoint."));
  gridDimensionsControl(shell.sidebar,{rows,cols,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;newValues();clearFeedback(shell);render();}});
  function render(){board.style.setProperty("--path-cols",cols);const mid=Math.floor((low+high)/2);board.replaceChildren(...values.map((v,i)=>{const active=low<=high&&i>=low&&i<=high;const c=actionButton(String(v),()=>inspect(i),`matrix-cell binary-cell${active?" is-in-range":" is-out-of-range"}${i===low&&active?" is-low-bound":""}${i===high&&active?" is-high-bound":""}${i===mid&&active?" is-mid-bound":""}`);c.disabled=!active;c.setAttribute("aria-label",`${v}${i===low&&active?", low boundary":""}${i===high&&active?", high boundary":""}${i===mid&&active?", midpoint":""}`);return c;}));info.textContent=t(`เป้าหมาย: ${target} · ขอบเขตต่ำ ${low} · กลาง ${low<=high?mid:"–"} · สูง ${high}`,`Target: ${target} · low ${low} · midpoint ${low<=high?mid:"–"} · high ${high}`);}
  function inspect(i){if(i!==Math.floor((low+high)/2)){setStatus(shell,t("ตรวจช่องกลางของช่วงปัจจุบันก่อน","Inspect the midpoint of the current interval first."),"error");return;}const v=values[i];if(v===target){setStatus(shell,t(`พบ ${target} ที่แถว ${Math.floor(i/cols)+1} คอลัมน์ ${i%cols+1}`,`Found ${target} at row ${Math.floor(i/cols)+1}, column ${i%cols+1}.`),"success");showFeedback(shell,"success",t("การค้นหาแบบ binary search สำเร็จ","Binary search complete."));return;}if(v<target)low=i+1;else high=i-1;setStatus(shell,t(`${v} ${v<target?"น้อยกว่า":"มากกว่า"}เป้าหมาย จึงตัดครึ่งหนึ่งทิ้ง`,`${v} is ${v<target?"below":"above"} the target; discard half the interval.`));render();}
  function reset(){newValues();clearFeedback(shell);render();}render();
}

function mountMaximalSquare(root){
  const shell=createGameShell(root,{title:t("สี่เหลี่ยมจัตุรัสใหญ่สุด","Maximal Square"),description:t("หาพื้นที่สี่เหลี่ยมจัตุรัสที่ใหญ่ที่สุดซึ่งประกอบด้วยช่อง 1 ทั้งหมด","Find the largest square containing only 1s.")});
  let rows=6,cols=6,grid;function newGrid(){grid=Array.from({length:rows},()=>Array.from({length:cols},()=>Math.random()<.62?1:0));}newGrid();const board=element("div","path-count-grid");const input=element("input","module-input");input.type="number";input.min="0";const label=element("label","module-field",t("พื้นที่สี่เหลี่ยมสูงสุด","Maximum square area"));label.append(input);shell.board.append(board,label);shell.actions.append(actionButton(t("ตรวจพื้นที่","Check area"),check,"button-primary"),actionButton(t("สุ่มกระดานใหม่","New board"),reset,"button-secondary"));sidePanel(shell.sidebar,t("Dynamic programming","Dynamic programming"),t("ต่อมุมของสี่เหลี่ยมจากสามช่อง","Build each square from three neighbors"),t("ด้านของสี่เหลี่ยมที่จบตรงช่องนี้ขึ้นกับด้านบน ซ้าย และแนวทแยงซ้ายบน","The square ending here depends on the top, left, and top-left neighbors."));
  gridDimensionsControl(shell.sidebar,{rows,cols,maxRows:20,maxCols:20,onApply:(r,c)=>{rows=r;cols=c;newGrid();input.value="";clearFeedback(shell);render();}});
  function maximumArea(){const dp=Array.from({length:rows},()=>Array(cols).fill(0));let best=0;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(grid[r][c]){dp[r][c]=r&&c?1+Math.min(dp[r-1][c],dp[r][c-1],dp[r-1][c-1]):1;best=Math.max(best,dp[r][c]);}return best*best;}
  function render(){board.style.setProperty("--path-cols",cols);board.replaceChildren(...grid.flatMap(row=>row.map(v=>element("span",`matrix-cell${v?" is-open":" is-blocked"}`,String(v)))));}
  function check(){const raw=input.value.trim();if(raw===""){setStatus(shell,t("กรอกพื้นที่ก่อนตรวจ","Enter the area first."),"error");return;}if(Number(raw)===maximumArea()){setStatus(shell,t("ถูกต้อง!","Correct!"),"success");showFeedback(shell,"success",t(`พื้นที่ ${raw}`,`Area ${raw}`));}else setStatus(shell,t(`พื้นที่สูงสุดคือ ${maximumArea()}`,`The maximum area is ${maximumArea()}.`),"error");}
  function reset(){newGrid();input.value="";clearFeedback(shell);render();}render();
}
