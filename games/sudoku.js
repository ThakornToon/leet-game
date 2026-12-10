import { actionButton, clearFeedback, createGameShell, element, setStatus, showFeedback, sidePanel, t } from "./shared.js";

const puzzle = [
  [5,3,0,0,7,0,0,0,0], [6,0,0,1,9,5,0,0,0], [0,9,8,0,0,0,0,6,0],
  [8,0,0,0,6,0,0,0,3], [4,0,0,8,0,3,0,0,1], [7,0,0,0,2,0,0,0,6],
  [0,6,0,0,0,0,2,8,0], [0,0,0,4,1,9,0,0,5], [0,0,0,0,8,0,0,7,9],
];
const solution = [
  [5,3,4,6,7,8,9,1,2], [6,7,2,1,9,5,3,4,8], [1,9,8,3,4,2,5,6,7],
  [8,5,9,7,6,1,4,2,3], [4,2,6,8,5,3,7,9,1], [7,1,3,9,2,4,8,5,6],
  [9,6,1,5,3,7,2,8,4], [2,8,7,4,1,9,6,3,5], [3,4,5,2,8,6,1,7,9],
];
const isSolver = Number(new URLSearchParams(location.search).get("problem")) === 37;

export function mount(root) {
  const shell = createGameShell(root, {
    title: isSolver ? t("แก้ Sudoku", "Sudoku Solver") : t("ตรวจ Sudoku", "Valid Sudoku"),
    description: isSolver ? t("เติมช่องว่างให้ครบโดยไม่ให้เลขซ้ำในแถว คอลัมน์ หรือกล่อง 3×3", "Fill every blank without repeating a digit in any row, column, or 3×3 box.") : t("ตรวจว่าตัวเลขที่เติมในกระดานซ้ำในแถว คอลัมน์ หรือกล่อง 3×3 หรือไม่", "Check whether any digit repeats in a row, column, or 3×3 box."),
  });
  let grid = puzzle.map((row) => [...row]);
  if (!isSolver && Math.random() < 0.5) grid[0][8] = 5;
  const board = element("div", "sudoku-board");
  const check = actionButton(isSolver ? t("ตรวจคำตอบ", "Check solution") : t("ตรวจความถูกต้อง", "Check validity"), validate, "button-primary");
  shell.board.append(board);
  shell.actions.append(check, actionButton(t("สุ่มกระดานใหม่", "New board"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("กติกา", "Rules"), t("เลข 1–9 ห้ามซ้ำ", "Digits 1–9 cannot repeat"), isSolver ? t("กดช่องว่างเพื่อใส่เลขถัดไป วนจาก 1 ถึง 9 แล้วกลับเป็นว่าง", "Click an empty cell to cycle through 1–9, then back to blank.") : t("ช่องว่างไม่ถือว่าซ้ำ ตรวจแต่ละแถว คอลัมน์ และกล่องแยกกัน", "Blanks do not count as repeats. Check each row, column, and box independently."));

  function render() {
    board.replaceChildren(...grid.flatMap((row, r) => row.map((value, c) => {
      const given = puzzle[r][c] !== 0;
      const cell = actionButton(value || "·", () => edit(r, c), `sudoku-cell${given ? " is-given" : ""}${isSolver && value && value !== solution[r][c] ? " is-wrong" : ""}`);
      cell.disabled = given || !isSolver;
      cell.setAttribute("aria-label", t(`แถว ${r + 1} คอลัมน์ ${c + 1}: ${value || "ว่าง"}`, `Row ${r + 1}, column ${c + 1}: ${value || "empty"}`));
      return cell;
    })));
  }
  function edit(r, c) {
    if (puzzle[r][c]) return;
    grid[r][c] = (grid[r][c] + 1) % 10;
    clearFeedback(shell);
    render();
  }
  function valid() {
    const groups = [];
    for (let i = 0; i < 9; i += 1) {
      groups.push(grid[i]);
      groups.push(grid.map((row) => row[i]));
      const box = [];
      for (let r = Math.floor(i / 3) * 3; r < Math.floor(i / 3) * 3 + 3; r += 1) {
        for (let c = (i % 3) * 3; c < (i % 3) * 3 + 3; c += 1) box.push(grid[r][c]);
      }
      groups.push(box);
    }
    return groups.every((group) => { const seen = new Set(); for (const value of group) { if (!value) continue; if (seen.has(value)) return false; seen.add(value); } return true; });
  }
  function validate() {
    if (isSolver) {
      const complete = grid.every((row) => row.every(Boolean));
      const solved = complete && grid.every((row, r) => row.every((value, c) => value === solution[r][c]));
      if (solved) { setStatus(shell, t("แก้ Sudoku ถูกต้องแล้ว!", "Sudoku solved correctly!"), "success"); showFeedback(shell, "success", t("ทุกแถว คอลัมน์ และกล่องถูกต้อง", "Every row, column, and box is valid.")); }
      else setStatus(shell, t(complete ? "มีตัวเลขไม่ตรงกับคำตอบ" : "ยังมีช่องว่างหรือเลขผิด", complete ? "Some digits do not match the solution." : "There are blanks or incorrect digits."), "error");
    } else {
      const answer = valid();
      const expected = grid[0][8] === 5 ? false : true;
      if (answer === expected) { setStatus(shell, answer ? t("กระดานนี้ถูกต้อง", "This board is valid.") : t("ถูกต้อง: พบเลขซ้ำ", "Correct: a duplicate was found."), "success"); showFeedback(shell, "success", answer ? t("ไม่พบเลขซ้ำในแถว คอลัมน์ หรือกล่อง", "No repeated digits in any row, column, or box.") : t("เลข 5 ซ้ำในแถวบนสุด", "The digit 5 repeats in the top row.")); }
      else setStatus(shell, t("ลองตรวจแต่ละแถว คอลัมน์ และกล่อง 3×3 อีกครั้ง", "Check each row, column, and 3×3 box again."), "error");
    }
  }
  function reset() { grid = puzzle.map((row) => [...row]); if (!isSolver && Math.random() < 0.5) grid[0][8] = 5; clearFeedback(shell); setStatus(shell, t("ตรวจความถูกต้องของกระดาน", "Check whether the board is valid.")); render(); }
  render();
}
