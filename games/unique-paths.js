import { actionButton, clearFeedback, createGameShell, element, gridDimensionsControl, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("นับเส้นทางบนกริด", "Unique Paths"),
    description: t("เริ่มมุมซ้ายบนและเดินได้แค่ลงหรือขวา นับจำนวนเส้นทางที่ไปถึงมุมขวาล่าง", "Start at the top-left and move only down or right. Count the paths to the bottom-right."),
  });
  let rows = 4;
  let cols = 5;
  let work = [];
  const board = element("div", "path-count-grid is-prefix-cell");
  const boardScroll = element("div", "matrix-scroll");
  boardScroll.append(board);
  const answer = element("p", "target-label");
  const field = element("input", "module-input");
  field.type = "number";
  field.min = "1";
  const label = element("label", "module-field", t("จำนวนเส้นทางทั้งหมด", "Total number of paths"));
  label.append(field);
  shell.board.append(boardScroll, label, answer);
  shell.actions.append(actionButton(t("ตรวจจำนวน", "Check count"), check, "button-primary"), actionButton(t("สุ่มกริดใหม่", "New grid"), newRound, "button-secondary"));
  sidePanel(shell.sidebar, t("เครื่องช่วยนับ", "Counting helper"), t("เติมช่องจากซ้ายไปขวา บนลงล่าง", "Fill cells left to right, top to bottom"), t("แตะช่องเพื่อคำนวณ: ขอบมีค่า 1 ส่วนช่องด้านในเท่ากับค่าด้านบนบวกด้านซ้าย แตะช่องที่เติมแล้วเพื่อล้างช่องนั้นและช่องถัดไป", "Tap a cell to calculate it: edge cells are 1; each inner cell is the sum above and to the left. Tap a filled cell to clear it and all later cells."));
  gridDimensionsControl(shell.sidebar, { rows, cols, maxRows: 20, maxCols: 20, onApply: (r, c) => { rows = r; cols = c; field.value = ""; resetWork(); clearFeedback(shell); render(); } });

  function paths() {
    const dp = Array.from({ length: rows }, () => Array(cols).fill(1));
    for (let r = 1; r < rows; r += 1) for (let c = 1; c < cols; c += 1) dp[r][c] = dp[r - 1][c] + dp[r][c - 1];
    return dp;
  }
  function resetWork() { work = Array.from({ length: rows }, () => Array(cols).fill(null)); }
  function render() {
    board.style.setProperty("--path-cols", cols);
    board.replaceChildren(...work.flatMap((row, r) => row.map((value, c) => {
      const start = r === 0 && c === 0;
      const goal = r === rows - 1 && c === cols - 1;
      const prefix = start ? "S " : goal ? "G " : "";
      return actionButton(`${prefix}${value ?? "·"}`, () => fillCell(r, c), `matrix-cell${value !== null ? " is-open" : ""}${goal ? " is-current" : ""}`);
    })));
    answer.textContent = t(`${rows} × ${cols} ช่อง · เติมค่าตามกฎ แล้วตอบจำนวนเส้นทางที่ G`, `${rows} × ${cols} grid · fill the table, then enter the path count at G`);
  }
  function fillCell(r, c) {
    const index = r * cols + c;
    if (work[r][c] !== null) {
      for (let i = index; i < rows * cols; i += 1) work[Math.floor(i / cols)][i % cols] = null;
      field.value = "";
      clearFeedback(shell);
      render();
      return;
    }
    if (r === 0 && c === 0) work[r][c] = 1;
    else if (r === 0) {
      if (work[r][c - 1] === null) return setStatus(shell, t("เติมช่องทางซ้ายก่อน", "Fill the cell to the left first."), "error");
      work[r][c] = work[r][c - 1];
    } else if (c === 0) {
      if (work[r - 1][c] === null) return setStatus(shell, t("เติมช่องด้านบนก่อน", "Fill the cell above first."), "error");
      work[r][c] = work[r - 1][c];
    } else {
      if (work[r - 1][c] === null || work[r][c - 1] === null) return setStatus(shell, t("เติมช่องด้านบนและด้านซ้ายก่อน", "Fill the cells above and to the left first."), "error");
      work[r][c] = work[r - 1][c] + work[r][c - 1];
    }
    clearFeedback(shell);
    setStatus(shell, t(`คำนวณช่อง [${r + 1}, ${c + 1}] ได้ ${work[r][c]}`, `Cell [${r + 1}, ${c + 1}] = ${work[r][c]}`));
    render();
  }
  function check() {
    if (work[rows - 1][cols - 1] === null) return setStatus(shell, t("เติมค่าจนถึงช่อง G ก่อน", "Fill the table through G first."), "error");
    const raw = field.value.trim();
    if (raw === "") return setStatus(shell, t("กรอกจำนวนเส้นทางก่อนตรวจ", "Enter the number of paths first."), "error");
    const expected = paths()[rows - 1][cols - 1];
    if (Number(raw) === expected) {
      setStatus(shell, t("ถูกต้อง!", "Correct!"), "success");
      showFeedback(shell, "success", t(`มี ${raw} เส้นทาง`, `${raw} possible paths`));
    } else {
      setStatus(shell, t("ยังไม่ใช่ ลองบวกจำนวนทางจากด้านบนและซ้าย", "Not quite. Add the ways from above and the left."), "error");
      showFeedback(shell, "error", t("ตรวจการบวกในตารางอีกครั้ง", "Check the additions in your table."));
    }
  }
  function newRound() {
    rows = randomInteger(3, 6);
    cols = randomInteger(3, 6);
    field.value = "";
    resetWork();
    clearFeedback(shell);
    setStatus(shell, t("เติมตารางเพื่อไล่จำนวนเส้นทาง", "Fill the table to work out the path count."));
    render();
  }
  resetWork();
  render();
}
