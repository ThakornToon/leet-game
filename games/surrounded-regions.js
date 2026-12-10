import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, { title: t("พื้นที่ที่ถูกล้อม", "Surrounded Regions"), description: t("พื้นที่ O ที่ไม่เชื่อมถึงขอบกระดานจะถูกล้อมและเปลี่ยนเป็น X", "O regions that do not connect to the board edge are surrounded and captured as X.") });
  let n = 6; let board = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.random() < 0.62 ? "O" : "X"));
  const grid = element("div", "capture-grid"); shell.board.append(grid);
  shell.actions.append(actionButton(t("จับพื้นที่ที่ถูกล้อม", "Capture surrounded regions"), capture, "button-primary"), actionButton(t("สุ่มกระดานใหม่", "New board"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("เอาตัวรอดจากขอบ", "Stay connected to an edge"), t("O ที่แตะขอบจะปลอดภัย", "O cells connected to an edge survive"), t("เริ่มจาก O รอบขอบ แล้วไล่หาช่องที่เชื่อมกัน", "Start from border O cells and follow connected neighbors."));
  gridDimensionsControl(shell.sidebar,{rows:n,cols:n,maxRows:20,maxCols:20,square:true,onApply:size=>{n=size;reset();}});
  function render() { grid.style.setProperty("--capture-size", n); grid.replaceChildren(...board.flatMap((row, r) => row.map((v, c) => actionButton(v, () => {}, `capture-cell ${v === "O" ? "is-open" : ""}`)))); }
  function capture() { const safe = new Set(); const queue = []; for (let i = 0; i < n; i += 1) for (const [r, c] of [[0, i], [n - 1, i], [i, 0], [i, n - 1]]) if (board[r][c] === "O") { const k = `${r},${c}`; if (!safe.has(k)) { safe.add(k); queue.push([r, c]); } }
    for (let p = 0; p < queue.length; p += 1) { const [r, c] = queue[p]; for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) { const k = `${rr},${cc}`; if (rr >= 0 && rr < n && cc >= 0 && cc < n && board[rr][cc] === "O" && !safe.has(k)) { safe.add(k); queue.push([rr, cc]); } } }
    let captured = 0; board = board.map((row, r) => row.map((v, c) => { if (v === "O" && !safe.has(`${r},${c}`)) { captured += 1; return "X"; } return v; })); render(); setStatus(shell, t(`จับพื้นที่ได้ ${captured} ช่อง`, `Captured ${captured} cells.`), "success"); showFeedback(shell, "success", t("พื้นที่ที่เชื่อมถึงขอบยังคงเป็น O", "Regions connected to the edge remain O.")); }
  function reset() { board = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.random() < 0.65 ? "O" : "X")); clearFeedback(shell); render(); }
  render();
}
