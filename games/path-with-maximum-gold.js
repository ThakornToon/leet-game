import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เก็บทองให้ได้มากที่สุด", "Collect the most gold"),
    description: t(
      "เลือกจุดเริ่มและเดินเก็บทองที่เชื่อมติดกัน ห้ามเดินซ้ำช่องเดิม แล้วส่งผลรวมที่เก็บได้",
      "Choose a starting cell and collect gold from adjacent cells. Never visit a cell twice, then submit your total.",
    ),
  });
  let grid = [];
  let path = [];
  let collected = 0;
  let size = 4;
  let best = 0;
  const board = element("div", "cell-grid");
  const score = element("span", "stat-chip");
  shell.board.append(board);
  shell.actions.append(
    actionButton(t("ย้อนหนึ่งช่อง", "Undo one cell"), undo, "button-outline"),
    actionButton(t("ส่งคะแนนทอง", "Submit gold total"), checkAnswer, "button-primary"),
    actionButton(t("สุ่มแผนที่ใหม่", "Randomize map"), newRound, "button-secondary"),
  );
  const panel = sidePanel(
    shell.sidebar,
    t("เส้นทางเก็บทอง", "Gold trail"),
    t("เก็บให้ได้มากที่สุด", "Collect as much as possible"),
    t("แตะช่องทองเพื่อเริ่ม แล้วเดินขึ้น ลง ซ้าย หรือขวาไปยังช่องที่ยังไม่เคยเยี่ยมชม", "Select a gold cell to start, then move up, down, left, or right to an unvisited gold cell."),
  );
  panel.append(score);
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("กติกา", "Rule")),
    element("h3", "", t("หนึ่งช่อง เดินได้ครั้งเดียว", "Visit each cell once")),
    element("p", "", t("ช่องว่างใช้เป็นทางเดินไม่ได้ และการย้อนกลับจะลบช่องท้ายสุดของเส้นทาง", "Empty cells cannot be crossed. Undo removes the last cell from your trail.")),
  );
  shell.sidebar.append(guide);

  function render() {
    board.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
    board.replaceChildren();
    const visited = new Map(path.map(([row, column], index) => [`${row},${column}`, index]));
    grid.forEach((row, rowIndex) => row.forEach((gold, columnIndex) => {
      const key = `${rowIndex},${columnIndex}`;
      const index = visited.get(key);
      const canChoose = gold > 0 && (path.length === 0
        ? true
        : index === undefined && neighbors.some(([dr, dc]) =>
          `${rowIndex + dr},${columnIndex + dc}` === `${path[path.length - 1][0]},${path[path.length - 1][1]}`,
        ));
      const cell = actionButton(
        gold ? `${gold}${index === undefined ? " ✦" : " ✓"}` : "·",
        () => chooseCell(rowIndex, columnIndex),
        `cell-button${gold ? " cell-land" : " cell-water"}${index !== undefined ? " is-selected" : ""}`,
      );
      cell.disabled = !canChoose;
      cell.setAttribute("aria-label", t(
        `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: ทอง ${gold}${index !== undefined ? ` ลำดับ ${index + 1}` : ""}`,
        `Row ${rowIndex + 1}, column ${columnIndex + 1}: ${gold} gold${index !== undefined ? `, step ${index + 1}` : ""}`,
      ));
      board.append(cell);
    }));
    score.replaceChildren(
      document.createTextNode(t("ทองที่เก็บ", "Gold collected")),
      element("strong", "", String(collected)),
      document.createTextNode(t(" · ช่องในเส้นทาง ", " · trail cells ")),
      element("strong", "", String(path.length)),
    );
    shell.actions.children[0].disabled = path.length === 0;
    shell.actions.children[1].disabled = path.length === 0;
  }

  function chooseCell(row, column) {
    if (!grid[row]?.[column] || path.some(([r, c]) => r === row && c === column)) return;
    if (path.length) {
      const [lastRow, lastColumn] = path[path.length - 1];
      if (!neighbors.some(([dr, dc]) => row === lastRow + dr && column === lastColumn + dc)) return;
    }
    path.push([row, column]);
    collected += grid[row][column];
    clearFeedback(shell);
    setStatus(shell, t(`เก็บทองได้ ${grid[row][column]} รวมเป็น ${collected}`, `Collected ${grid[row][column]} gold; total is ${collected}.`));
    render();
  }

  function undo() {
    const [row, column] = path.pop() ?? [];
    if (row === undefined) return;
    collected -= grid[row][column];
    clearFeedback(shell);
    setStatus(shell, t("ย้อนเส้นทางหนึ่งช่องแล้ว", "Undid one cell on the trail."));
    render();
  }

  function checkAnswer() {
    if (!path.length) {
      setStatus(shell, t("เลือกช่องทองเพื่อเริ่มเส้นทางก่อน", "Choose a gold cell to start your trail."), "error");
      return;
    }
    if (collected === best) {
      setStatus(shell, t(`ยอดเยี่ยม เก็บได้มากที่สุด ${best} ทอง`, `Excellent! You collected the maximum of ${best} gold.`), "success");
      showFeedback(shell, "success", t("วางแผนเส้นทางเก็บทองได้ดีที่สุด", "You found a maximum-gold path."));
    } else {
      setStatus(shell, t(`เส้นทางนี้เก็บได้ ${collected} แต่เก็บได้สูงสุด ${best}`, `Your trail collects ${collected}; the maximum is ${best}.`), "error");
      showFeedback(shell, "error", t("ลองย้อนกลับแล้วเลือกเส้นทางอื่น", "Undo a step and try a different path."));
    }
  }

  function maximumGold() {
    let maximum = 0;
    const visited = new Set();
    function search(row, column, total) {
      maximum = Math.max(maximum, total);
      visited.add(`${row},${column}`);
      for (const [dr, dc] of neighbors) {
        const nr = row + dr;
        const nc = column + dc;
        const key = `${nr},${nc}`;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr][nc] > 0 && !visited.has(key)) {
          search(nr, nc, total + grid[nr][nc]);
        }
      }
      visited.delete(`${row},${column}`);
    }
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        if (grid[row][column] > 0) search(row, column, grid[row][column]);
      }
    }
    return maximum;
  }

  function newRound() {
    size = 4;
    grid = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => Math.random() < 0.53 ? randomInteger(1, 5) : 0),
    );
    if (!grid.some((row) => row.some((value) => value > 0))) grid[0][0] = 1;
    path = [];
    collected = 0;
    best = maximumGold();
    clearFeedback(shell);
    setStatus(shell, t("เลือกจุดเริ่ม แล้ววางแผนเก็บทอง", "Choose a starting point and plan your gold trail."));
    render();
  }

  newRound();
}
