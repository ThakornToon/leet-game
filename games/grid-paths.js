import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";

const problem = Number(new URLSearchParams(location.search).get("problem"));

export function mount(root) {
  if (problem === 59) return mountSpiral(root);
  if (problem === 63) return mountObstaclePaths(root);
  return mountMinimumPath(root);
}

function mountSpiral(root) {
  const shell = createGameShell(root, { title: t("สร้างเมทริกซ์แบบเกลียว", "Spiral Matrix II"), description: t("เติมเลข 1 ถึง n² ลงในกระดาน โดยเดินตามเข็มนาฬิกาจากขอบเข้าสู่กลาง", "Fill the board from 1 to n² in a clockwise spiral, moving from the edge inward.") });
  let n = 4, matrix, order;
  function makeOrder() { const cells = []; let top = 0, bottom = n - 1, left = 0, right = n - 1; while (top <= bottom && left <= right) { for (let c = left; c <= right; c += 1) cells.push([top, c]); top += 1; for (let r = top; r <= bottom; r += 1) cells.push([r, right]); right -= 1; if (top <= bottom) { for (let c = right; c >= left; c -= 1) cells.push([bottom, c]); bottom -= 1; } if (left <= right) { for (let r = bottom; r >= top; r -= 1) cells.push([r, left]); left += 1; } } return cells; }
  function makeBoard() { matrix = Array.from({ length: n }, () => Array(n).fill(0)); order = makeOrder(); step = 0; }
  let step = 0; const board = element("div", "path-count-grid"); shell.board.append(board);
  shell.actions.append(actionButton(t("ย้อนหนึ่งช่อง", "Undo one cell"), () => { if (step) { const [r,c] = order[--step]; matrix[r][c] = 0; render(); } }, "button-outline"), actionButton(t("เริ่มกระดานใหม่", "Restart board"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("ลำดับเกลียว", "Spiral order"), t("ขวา ลง ซ้าย ขึ้น", "Right, down, left, up"), t("เมื่อชนขอบหรือช่องที่เติมแล้ว ให้เลี้ยวเข้าด้านใน", "Turn inward whenever you reach an edge or a filled cell."));
  gridDimensionsControl(shell.sidebar, { rows: n, cols: n, minRows: 1, maxRows: 20, square: true, onApply: (size) => { n = size; makeBoard(); clearFeedback(shell); render(); } });
  function render() { board.style.setProperty("--path-cols", n); board.replaceChildren(...matrix.flatMap((row,r) => row.map((value,c) => { const cell = actionButton(value ? String(value) : "·", () => place(r,c), "matrix-cell"); cell.disabled = step === order.length; cell.classList.toggle("is-current", order[step]?.[0] === r && order[step]?.[1] === c); return cell; }))); }
  function place(r,c) { const [expectedR, expectedC] = order[step] ?? []; if (r !== expectedR || c !== expectedC) { setStatus(shell, t(`ช่องถัดไปอยู่ที่แถว ${expectedR + 1} คอลัมน์ ${expectedC + 1}`, `Next cell is row ${expectedR + 1}, column ${expectedC + 1}.`), "error"); return; } matrix[r][c] = ++step; setStatus(shell, t(`เติมแล้ว ${step}/${n*n} ช่อง`, `${step}/${n*n} cells filled.`)); if (step === order.length) { setStatus(shell, t("เติมเมทริกซ์ครบแล้ว!", "Matrix complete!"), "success"); showFeedback(shell, "success", t("เดินเป็นเกลียวจากขอบเข้าสู่กลาง", "You spiraled inward from the edge.")); } render(); }
  function reset() { makeBoard(); clearFeedback(shell); render(); }
  makeBoard();
  render();
}

function mountObstaclePaths(root) {
  const shell = createGameShell(root, { title: t("เส้นทางหลบสิ่งกีดขวาง", "Unique Paths II"), description: t("นับเส้นทางจากต้นทางถึงเป้าหมาย เมื่อเดินลงหรือขวาและห้ามผ่านช่องหิน", "Count routes to the goal moving down or right while avoiding blocked cells.") });
  let rows = 5, cols = 5, blocked = new Set(["1,2", "2,2", "3,1"]); const input = element("input", "module-input"); input.type = "number"; input.min = "1";
  const label = element("label", "module-field", t("จำนวนเส้นทาง", "Number of paths")); label.append(input); const board = element("div", "path-count-grid"); shell.board.append(board, label);
  shell.actions.append(actionButton(t("ตรวจคำตอบ", "Check answer"), check, "button-primary"), actionButton(t("สุ่มสิ่งกีดขวาง", "New obstacles"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("กติกา", "Rule"), t("หินปิดเส้นทาง", "Rocks block a route"), t("ช่องแต่ละช่องรับเส้นทางจากด้านบนและด้านซ้าย เว้นแต่เป็นสิ่งกีดขวาง", "Each cell receives paths from above and left unless it contains an obstacle."));
  gridDimensionsControl(shell.sidebar, { rows, cols, minRows: 2, minCols: 2, maxRows: 20, maxCols: 20, onApply: (nextRows, nextCols) => { rows = nextRows; cols = nextCols; reset(); } });
  function dp() { const ways = Array.from({length: rows}, () => Array(cols).fill(0)); ways[0][0] = blocked.has("0,0") ? 0 : 1; for(let r=0;r<rows;r++) for(let c=0;c<cols;c++) { if(blocked.has(`${r},${c}`)) { ways[r][c]=0; continue; } if(r||c) ways[r][c]=(r?ways[r-1][c]:0)+(c?ways[r][c-1]:0); } return ways; }
  function render() { board.style.setProperty("--path-cols", cols); board.replaceChildren(...Array.from({length:rows*cols},(_,i)=>{const r=Math.floor(i/cols),c=i%cols,k=`${r},${c}`;return element("span",`matrix-cell${blocked.has(k)?" is-blocked":""}`,blocked.has(k)?"■":r===0&&c===0?"S":r===rows-1&&c===cols-1?"G":"·");})); }
  function check() { if(Number(input.value)===dp().at(-1).at(-1)){setStatus(shell,t("นับถูกต้อง!","Correct count!"),"success");showFeedback(shell,"success",t(`${input.value} เส้นทาง`,`${input.value} paths`));} else {setStatus(shell,t("จำนวนยังไม่ถูก ลองรวมทางจากด้านบนและซ้าย","Not quite. Add paths from above and the left."),"error");} }
  function reset() { blocked=new Set(); const obstacleCount=Math.min(Math.floor(rows*cols/5),Math.max(1,Math.floor(rows*cols/8))); while(blocked.size<obstacleCount){const r=randomInteger(0,rows-1),c=randomInteger(0,cols-1);if((r||c)&&(r!==rows-1||c!==cols-1))blocked.add(`${r},${c}`);} input.value="";clearFeedback(shell);render(); }
  render();
}

function mountMinimumPath(root) {
  const shell = createGameShell(root, { title: t("เส้นทางต้นทุนต่ำสุด", "Minimum Path Sum"), description: t("เดินจากมุมซ้ายบนไปมุมขวาล่างด้วยการลงหรือขวา เลือกเส้นทางที่มีผลรวมต่ำที่สุด", "Move down or right from the top-left to the bottom-right, minimizing the sum of visited values.") });
  let n=5, values, path; function newValues(){values=Array.from({length:n},()=>Array.from({length:n},()=>randomInteger(1,9)));path=[[0,0]];} newValues(); const board=element("div","path-count-grid"); const route=element("p","module-side-description");shell.board.append(board,route);
  shell.actions.append(actionButton(t("ย้อนกลับ","Undo"),()=>{if(path.length>1)path.pop();render();},"button-outline"),actionButton(t("เริ่มเส้นทางใหม่","Restart path"),()=>{path=[[0,0]];render();},"button-secondary"),actionButton(t("สุ่มแผนที่ใหม่","New map"),reset,"button-secondary"));
  sidePanel(shell.sidebar,t("วางแผน","Plan your route"),t("หลบค่าที่สูง","Avoid high costs"),t("แตะช่องด้านขวาหรือด้านล่างจากตำแหน่งปัจจุบัน เส้นทางต้องถึงมุมขวาล่าง","Click the cell to the right or below your current position. Reach the bottom-right corner."));
  gridDimensionsControl(shell.sidebar, { rows:n, cols:n, maxRows:20, maxCols:20, square:true, onApply:(size)=>{n=size;newValues();clearFeedback(shell);render();} });
  function minCost(){const d=Array.from({length:n},()=>Array(n).fill(Infinity));d[0][0]=values[0][0];for(let r=0;r<n;r++)for(let c=0;c<n;c++){if(r)d[r][c]=Math.min(d[r][c],d[r-1][c]+values[r][c]);if(c)d[r][c]=Math.min(d[r][c],d[r][c-1]+values[r][c]);}return d[n-1][n-1];}
  function render(){board.style.setProperty("--path-cols",n);board.replaceChildren(...values.flatMap((row,r)=>row.map((v,c)=>{const visited=path.some(([rr,cc])=>rr===r&&cc===c);const b=actionButton(`${v}`,()=>move(r,c),`matrix-cell${visited?" is-selected":""}`);b.disabled=!(r===path.at(-1)[0]+1&&c===path.at(-1)[1]||c===path.at(-1)[1]+1&&r===path.at(-1)[0])||path.at(-1)[0]===n-1&&path.at(-1)[1]===n-1;return b;})));route.textContent=t(`เส้นทาง ${path.map(([r,c])=>values[r][c]).join(" + ")} = ${path.reduce((s,[r,c])=>s+values[r][c],0)}`,`Path ${path.map(([r,c])=>values[r][c]).join(" + ")} = ${path.reduce((s,[r,c])=>s+values[r][c],0)}`);}
  function move(r,c){path.push([r,c]);clearFeedback(shell);if(r===n-1&&c===n-1){const cost=path.reduce((s,[rr,cc])=>s+values[rr][cc],0);if(cost===minCost()){setStatus(shell,t("พบเส้นทางต้นทุนต่ำสุด!","Minimum-cost path found!"),"success");showFeedback(shell,"success",t(`ต้นทุน ${cost}`,`Cost ${cost}`));}else setStatus(shell,t(`ต้นทุน ${cost}; ค่าต่ำสุดคือ ${minCost()}`,`Cost ${cost}; the minimum is ${minCost()}.`),"error");}render();}
  function reset(){newValues();clearFeedback(shell);render();}
  render();
}
