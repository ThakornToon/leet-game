import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("วางควีน", "N-Queens"),
    description: t("วางควีน N ตัวบนกระดาน N×N โดยไม่มีคู่ใดโจมตีกัน", "Place N queens on an N×N board so that no pair can attack each other."),
  });
  let n = 5;
  let queens = new Set();
  const board = element("div", "queen-board");
  const boardScroll = element("div", "matrix-scroll");
  boardScroll.append(board);
  shell.board.append(boardScroll);
  shell.actions.append(actionButton(t("ล้างกระดาน", "Clear board"), () => { queens.clear(); clearFeedback(shell); render(); }, "button-outline"));
  sidePanel(shell.sidebar, t("กติกา", "Rules"), t("ห้ามอยู่แถว คอลัมน์ หรือแนวทแยงเดียวกัน", "No shared row, column, or diagonal"), t("แตะช่องเพื่อวางหรือเอาควีนออก วางครบแล้วตรวจความปลอดภัยของทุกคู่", "Click a square to place or remove a queen. Place all queens to check every pair."));
  gridDimensionsControl(shell.sidebar, { rows: n, cols: n, minRows: 1, maxRows: 9, square: true, onApply: (size) => { n = size; queens.clear(); clearFeedback(shell); render(); } });
  const check = actionButton(t("ตรวจตำแหน่ง", "Check positions"), checkBoard, "button-primary");
  shell.actions.prepend(check);
  function render() {
    board.style.setProperty("--queen-size", n);
    const attacked = new Map();
    for (const key of queens) {
      const [queenRow, queenCol] = key.split(",").map(Number);
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]) {
        for (let row = queenRow + dr, col = queenCol + dc; row >= 0 && row < n && col >= 0 && col < n; row += dr, col += dc) {
          const attackedKey = `${row},${col}`;
          attacked.set(attackedKey, (attacked.get(attackedKey) ?? 0) + 1);
        }
      }
    }
    board.replaceChildren(...Array.from({ length: n * n }, (_, index) => {
      const row = Math.floor(index / n); const col = index % n; const key = `${row},${col}`;
      const isQueen = queens.has(key);
      const attackCount = attacked.get(key) ?? 0;
      const cell = actionButton(queens.has(key) ? "♛" : "", () => {
        if (queens.has(key)) queens.delete(key); else queens.add(key);
        clearFeedback(shell); render();
      }, `queen-cell${attackCount ? " is-attacked" : ""}${isQueen && attackCount ? " is-conflict" : ""}`);
      const description = isQueen ? t("มีควีน", "queen") : t("ว่าง", "empty");
      const attackDescription = attackCount ? t(`อยู่ในแนวโจมตีของควีน ${attackCount} ตัว`, `in the attack line of ${attackCount} queen(s)`) : "";
      cell.setAttribute("aria-label", t(`แถว ${row + 1} คอลัมน์ ${col + 1}: ${description}${attackDescription ? `, ${attackDescription}` : ""}`, `Row ${row + 1}, column ${col + 1}: ${description}${attackDescription ? `, ${attackDescription}` : ""}`));
      return cell;
    }));
  }
  function checkBoard() {
    if (n === 2 || n === 3) {
      setStatus(shell, t(`ไม่มีคำตอบสำหรับกระดาน ${n}×${n}`, `There is no solution for an ${n}×${n} board.`), "error");
      showFeedback(shell, "error", t("โจทย์ N-Queens ไม่มีการจัดวางที่ปลอดภัยเมื่อ N เท่ากับ 2 หรือ 3", "N-Queens has no valid arrangement when N is 2 or 3."));
      return;
    }
    const spots = [...queens].map((key) => key.split(",").map(Number));
    const safe = spots.length === n && spots.every(([r, c], i) => spots.slice(i + 1).every(([rr, cc]) => r !== rr && c !== cc && Math.abs(r - rr) !== Math.abs(c - cc)));
    if (safe) { setStatus(shell, t("วางควีนได้ปลอดภัยครบทุกตัว!", "All queens are placed safely!"), "success"); showFeedback(shell, "success", t("ไม่มีคู่ใดโจมตีกัน", "No queens attack each other.")); }
    else { setStatus(shell, t(`วางอยู่ ${spots.length}/${n} ตัว หรือมีคู่ที่โจมตีกัน`, `${spots.length}/${n} queens placed, or some queens attack each other.`), "error"); showFeedback(shell, "error", t("ตรวจแถว คอลัมน์ และแนวทแยง", "Check rows, columns, and diagonals.")); }
  }
  render();
}
