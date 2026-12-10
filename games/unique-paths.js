import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("นับเส้นทางบนกริด", "Unique Paths"),
    description: t("เริ่มมุมซ้ายบนและเดินได้แค่ลงหรือขวา นับจำนวนเส้นทางที่ไปถึงมุมขวาล่าง", "Start at the top-left and move only down or right. Count the paths to the bottom-right."),
  });
  let rows = 4; let cols = 5;
  const board = element("div", "path-count-grid");
  const answer = element("p", "target-label");
  shell.board.append(board, answer);
  const field = element("input", "module-input"); field.type = "number"; field.min = "1";
  const label = element("label", "module-field", t("จำนวนเส้นทางทั้งหมด", "Total number of paths")); label.append(field);
  shell.actions.append(label, actionButton(t("ตรวจจำนวน", "Check count"), check, "button-primary"), actionButton(t("สุ่มกริดใหม่", "New grid"), newRound, "button-secondary"));
  sidePanel(shell.sidebar, t("วิธีคิด", "Think it through"), t("จำนวนทางเข้าช่อง = ด้านบน + ด้านซ้าย", "Ways to a cell = from above + from the left"), t("ทุกเส้นทางสุดท้ายต้องเข้าจากช่องด้านบนหรือด้านซ้าย", "Every path reaches a cell from either above or the left."));
  gridDimensionsControl(shell.sidebar, { rows, cols, maxRows: 20, maxCols: 20, onApply: (r, c) => { rows = r; cols = c; field.value = ""; clearFeedback(shell); render(); } });
  function paths() { const dp = Array.from({ length: rows }, () => Array(cols).fill(1)); for (let r = 1; r < rows; r += 1) for (let c = 1; c < cols; c += 1) dp[r][c] = dp[r - 1][c] + dp[r][c - 1]; return dp; }
  function render() {
    const dp = paths(); board.style.setProperty("--path-cols", cols);
    board.replaceChildren(...dp.flatMap((row, r) => row.map((value, c) => element("span", "matrix-cell", `${r === 0 && c === 0 ? "S " : r === rows - 1 && c === cols - 1 ? "G " : ""}${value}`))));
    answer.textContent = t(`${rows} × ${cols} ช่อง · คำตอบซ่อนอยู่ที่เป้าหมาย`, `${rows} × ${cols} grid · the answer is at the goal`);
  }
  function check() { if (Number(field.value) === paths().at(-1).at(-1)) { setStatus(shell, t("ถูกต้อง!", "Correct!"), "success"); showFeedback(shell, "success", t(`มี ${field.value} เส้นทาง`, `${field.value} possible paths`)); } else { setStatus(shell, t("ยังไม่ใช่ ลองบวกจำนวนทางจากด้านบนและซ้าย", "Not quite. Add the ways from above and the left."), "error"); showFeedback(shell, "error", t("เริ่มจากใส่ 1 ตามขอบ แล้วเติมช่องด้านใน", "Start with 1 along the edges, then fill each inner cell.")); } }
  function newRound() { rows = randomInteger(3, 6); cols = randomInteger(3, 6); field.value = ""; clearFeedback(shell); setStatus(shell, t("เติมค่าตามหลักบนกระดาน แล้วนับเส้นทางถึงเป้าหมาย", "Use the rule on the board to count paths to the goal.")); render(); }
  render();
}
