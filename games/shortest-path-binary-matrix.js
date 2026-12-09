import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const directions = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1],
  [0, 1], [1, -1], [1, 0], [1, 1],
];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("หาเส้นทางสั้นที่สุด", "Find the shortest path"),
    description: t(
      "พาตัวละครจากมุมซ้ายบนไปมุมขวาล่างผ่านช่องว่าง เดินได้ทั้ง 8 ทิศทางและห้ามผ่านกำแพง",
      "Guide the player from the top-left to the bottom-right through open cells. Move in all eight directions; walls block the way.",
    ),
  });
  let grid = [];
  let path = [];
  let size = 5;
  let shortest = 0;
  let maxDimension = 20;
  const board = element("div", "cell-grid");
  const pathCount = element("span", "stat-chip");
  shell.board.append(board);
  shell.actions.append(
    actionButton(t("ย้อนหนึ่งก้าว", "Undo one step"), undo, "button-outline"),
    actionButton(t("ตรวจเส้นทาง", "Check path"), checkAnswer, "button-primary"),
    actionButton(t("สุ่มเขาวงกตใหม่", "Randomize maze"), newRound, "button-secondary"),
  );
  const panel = sidePanel(
    shell.sidebar,
    t("หาเส้นทาง", "Path challenge"),
    t("ไปถึงมุมตรงข้าม", "Reach the opposite corner"),
    t("เริ่มที่มุมซ้ายบน แตะช่องว่างที่ติดกันเพื่อเดินต่อ เส้นทางต้องจบที่มุมขวาล่างและสั้นที่สุด", "Start at the top-left. Select an adjacent open cell to move. Reach the bottom-right using the shortest path."),
  );
  panel.append(pathCount);
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("การเคลื่อนที่", "Movement")),
    element("h3", "", t("เดินทแยงได้", "Diagonal moves count")),
    element("p", "", t("ช่องที่แตะกันตรงมุมก็ถือว่าอยู่ติดกัน แต่ห้ามเดินผ่านช่องทึบ", "Cells touching at a corner are adjacent, but blocked cells cannot be crossed.")),
  );
  shell.sidebar.append(guide);
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"),
    min: 6,
    max: 20,
    onApply: (value) => {
      maxDimension = value;
      newRound();
    },
  });

  function render() {
    board.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
    board.replaceChildren();
    const visited = new Map(path.map(([row, column], index) => [`${row},${column}`, index]));
    grid.forEach((row, rowIndex) => row.forEach((open, columnIndex) => {
      const key = `${rowIndex},${columnIndex}`;
      const index = visited.get(key);
      const isStart = rowIndex === 0 && columnIndex === 0;
      const isEnd = rowIndex === size - 1 && columnIndex === size - 1;
      const atGoal = path.length > 0 &&
        path[path.length - 1][0] === size - 1 &&
        path[path.length - 1][1] === size - 1;
      const canMove = open && index === undefined && !atGoal && (path.length === 0
        ? isStart
        : directions.some(([dr, dc]) => `${rowIndex + dr},${columnIndex + dc}` === `${path[path.length - 1]?.[0]},${path[path.length - 1]?.[1]}`));
      const cell = actionButton(
        !open ? "■" : index !== undefined ? (index === 0 ? "S" : index === path.length - 1 && isEnd ? "★" : "•") : isEnd ? "G" : "·",
        () => visit(rowIndex, columnIndex),
        `cell-button${open ? " cell-land" : " cell-water"}${index !== undefined ? " is-selected" : ""}`,
      );
      cell.disabled = !canMove;
      cell.setAttribute("aria-label", t(
        `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: ${!open ? "กำแพง" : isStart ? "จุดเริ่ม" : isEnd ? "เป้าหมาย" : index !== undefined ? `ลำดับ ${index + 1}` : "ช่องว่าง"}`,
        `Row ${rowIndex + 1}, column ${columnIndex + 1}: ${!open ? "wall" : isStart ? "start" : isEnd ? "goal" : index !== undefined ? `path step ${index + 1}` : "open"}`,
      ));
      board.append(cell);
    }));
    pathCount.replaceChildren(
      document.createTextNode(t("ระยะทางของคุณ", "Your path")),
      element("strong", "", path.length ? String(path.length) : "—"),
      document.createTextNode(t(" ช่อง", " cells")),
    );
    shell.actions.children[0].disabled = path.length <= 1;
    shell.actions.children[1].disabled = !path.length;
  }

  function visit(row, column) {
    if (!grid[row]?.[column]) return;
    if (!path.length) {
      if (row !== 0 || column !== 0) return;
      path = [[row, column]];
    } else {
      const [lastRow, lastColumn] = path[path.length - 1];
      if (!directions.some(([dr, dc]) => row === lastRow + dr && column === lastColumn + dc)) return;
      if (path.some(([r, c]) => r === row && c === column)) return;
      path.push([row, column]);
    }
    clearFeedback(shell);
    setStatus(shell, row === size - 1 && column === size - 1
      ? t("ถึงเป้าหมายแล้ว ตรวจว่าเส้นทางสั้นที่สุดหรือไม่", "Goal reached. Check whether your path is shortest.")
      : t(`เดินถึงช่อง ${row + 1}, ${column + 1}`, `Moved to cell ${row + 1}, ${column + 1}.`));
    render();
  }

  function undo() {
    if (path.length <= 1) return;
    path.pop();
    clearFeedback(shell);
    setStatus(shell, t("ย้อนกลับหนึ่งช่องแล้ว", "Moved back one cell."));
    render();
  }

  function checkAnswer() {
    if (!path.length || path[path.length - 1][0] !== size - 1 || path[path.length - 1][1] !== size - 1) {
      setStatus(shell, t("เดินไปถึงมุมขวาล่างก่อนตรวจคำตอบ", "Reach the bottom-right corner before checking."), "error");
      showFeedback(shell, "error", t("เส้นทางยังไปไม่ถึงเป้าหมาย", "Your path has not reached the goal."));
      return;
    }
    if (path.length === shortest) {
      setStatus(shell, t(`ถูกต้อง เส้นทางสั้นที่สุดยาว ${shortest} ช่อง`, `Correct! The shortest path is ${shortest} cells long.`), "success");
      showFeedback(shell, "success", t("พาตัวละครไปถึงเป้าหมายด้วยเส้นทางสั้นที่สุด", "You reached the goal using a shortest path."));
    } else {
      setStatus(shell, t(`เส้นทางนี้ยาว ${path.length} ช่อง แต่สั้นที่สุดคือ ${shortest}`, `Your path is ${path.length} cells; the shortest is ${shortest}.`), "error");
      showFeedback(shell, "error", t("ลองย้อนกลับแล้วหาทางที่สั้นกว่า", "Undo a step and look for a shorter route."));
    }
  }

  function shortestPath() {
    const queue = [[0, 0, 1]];
    const seen = new Set(["0,0"]);
    for (let index = 0; index < queue.length; index += 1) {
      const [row, column, distance] = queue[index];
      if (row === size - 1 && column === size - 1) return distance;
      for (const [dr, dc] of directions) {
        const nr = row + dr;
        const nc = column + dc;
        const key = `${nr},${nc}`;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size || !grid[nr][nc] || seen.has(key)) continue;
        seen.add(key);
        queue.push([nr, nc, distance + 1]);
      }
    }
    return -1;
  }

  function newRound() {
    size = randomInteger(6, maxDimension);
    grid = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => Math.random() > 0.28),
    );
    grid[0][0] = true;
    grid[size - 1][size - 1] = true;
    let row = 0;
    let column = 0;
    while (row < size - 1 || column < size - 1) {
      grid[row][column] = true;
      if (row === size - 1) column += 1;
      else if (column === size - 1) row += 1;
      else if (Math.random() < 0.5) row += 1;
      else column += 1;
    }
    grid[size - 1][size - 1] = true;
    path = [];
    shortest = shortestPath();
    clearFeedback(shell);
    setStatus(shell, t("แตะจุดเริ่ม แล้วเลือกช่องว่างที่ติดกันเพื่อเดิน", "Select the start, then move through adjacent open cells."));
    render();
  }

  newRound();
}
