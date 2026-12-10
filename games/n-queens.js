import { actionButton, clearFeedback, createGameShell, element, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("วางควีน", "N-Queens"),
    description: t("วางควีน N ตัวบนกระดาน N×N โดยไม่มีคู่ใดโจมตีกัน", "Place N queens on an N×N board so that no pair can attack each other."),
  });
  const n = 5;
  let queens = new Set();
  const board = element("div", "queen-board");
  shell.board.append(board);
  shell.actions.append(actionButton(t("ล้างกระดาน", "Clear board"), () => { queens.clear(); clearFeedback(shell); render(); }, "button-outline"));
  sidePanel(shell.sidebar, t("กติกา", "Rules"), t("ห้ามอยู่แถว คอลัมน์ หรือแนวทแยงเดียวกัน", "No shared row, column, or diagonal"), t("แตะช่องเพื่อวางหรือเอาควีนออก วางครบแล้วตรวจความปลอดภัยของทุกคู่", "Click a square to place or remove a queen. Place all queens to check every pair."));
  const check = actionButton(t("ตรวจตำแหน่ง", "Check positions"), checkBoard, "button-primary");
  shell.actions.prepend(check);
  function render() {
    board.style.setProperty("--queen-size", n);
    board.replaceChildren(...Array.from({ length: n * n }, (_, index) => {
      const row = Math.floor(index / n); const col = index % n; const key = `${row},${col}`;
      const cell = actionButton(queens.has(key) ? "♛" : "", () => {
        if (queens.has(key)) queens.delete(key); else queens.add(key);
        clearFeedback(shell); render();
      }, "queen-cell");
      cell.setAttribute("aria-label", t(`แถว ${row + 1} คอลัมน์ ${col + 1}${queens.has(key) ? " มีควีน" : " ว่าง"}`, `Row ${row + 1}, column ${col + 1}${queens.has(key) ? ", queen" : ", empty"}`));
      return cell;
    }));
  }
  function checkBoard() {
    const spots = [...queens].map((key) => key.split(",").map(Number));
    const safe = spots.length === n && spots.every(([r, c], i) => spots.slice(i + 1).every(([rr, cc]) => r !== rr && c !== cc && Math.abs(r - rr) !== Math.abs(c - cc)));
    if (safe) { setStatus(shell, t("วางควีนได้ปลอดภัยครบทุกตัว!", "All queens are placed safely!"), "success"); showFeedback(shell, "success", t("ไม่มีคู่ใดโจมตีกัน", "No queens attack each other.")); }
    else { setStatus(shell, t(`วางอยู่ ${spots.length}/${n} ตัว หรือมีคู่ที่โจมตีกัน`, `${spots.length}/${n} queens placed, or some queens attack each other.`), "error"); showFeedback(shell, "error", t("ตรวจแถว คอลัมน์ และแนวทแยง", "Check rows, columns, and diagonals.")); }
  }
  render();
}
