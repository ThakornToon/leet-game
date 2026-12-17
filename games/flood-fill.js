import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  sidePanel,
  showFeedback,
  t,
} from "./shared.js";

const colors = [
  { name: ["แดง", "Red"], value: "#d97868" },
  { name: ["เหลือง", "Yellow"], value: "#e5bd58" },
  { name: ["เขียว", "Green"], value: "#73a779" },
  { name: ["น้ำเงิน", "Blue"], value: "#6d95c4" },
];
const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ระบายสีพื้นที่เชื่อมต่อ", "Flood Fill"),
    description: t(
      "ดูอัลกอริทึม BFS ไล่จากจุดเริ่มผ่านช่องสีเดียวกันทีละขั้น แล้วเปลี่ยนทั้งพื้นที่เป็นสีใหม่",
      "Follow BFS from a starting cell through its connected region, one step at a time, as it recolors the region.",
    ),
  });

  let maxDimension = 14;
  let original = [];
  let start = [0, 0];
  let oldColor = 0;
  let newColor = 1;
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const progress = element("p", "ip-progress");
  const explanation = element("section", "ip-step-panel");
  explanation.setAttribute("aria-live", "polite");
  const board = element("div", "cell-grid");
  board.style.maxWidth = "440px";
  board.setAttribute("role", "img");
  board.setAttribute("aria-label", t("กระดานสีแสดงขั้นตอน Flood Fill", "Color grid showing Flood Fill steps"));
  const queueLabel = element("p", "target-label");
  shell.board.append(progress, explanation, board, queueLabel);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("Flood Fill ด้วย BFS", "Flood fill with BFS"),
    t("คิวแบบ FIFO", "A FIFO queue"),
    t(
      "เริ่มจากช่องตั้งต้น แล้วนำช่องออกจากคิวทีละช่อง ตรวจเพื่อนบ้าน 4 ทิศ และเพิ่มเฉพาะช่องที่ยังเป็นสีเดิม เพื่อไม่ให้ช่องเดิมเข้าคิวซ้ำ",
      "Start at the source, remove cells from a queue one at a time, and check four neighbors. Enqueue only cells with the original color so no cell is added twice.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"),
    min: 6,
    max: 20,
    initial: maxDimension,
    onApply: (value) => { maxDimension = value; newRound(); },
  });

  function buildSteps() {
    const grid = original.map((row) => [...row]);
    const queue = [start];
    const queued = new Set([key(...start)]);
    const visited = new Set();
    const result = [{ grid: grid.map((row) => [...row]), current: null, queue: [...queue], kind: "intro" }];
    while (queue.length) {
      const [row, column] = queue.shift();
      if (grid[row][column] !== oldColor) continue;
      visited.add(key(row, column));
      grid[row][column] = newColor;
      for (const [dr, dc] of directions) {
        const nr = row + dr;
        const nc = column + dc;
        const cellKey = key(nr, nc);
        if (grid[nr]?.[nc] === oldColor && !queued.has(cellKey)) {
          queued.add(cellKey);
          queue.push([nr, nc]);
        }
      }
      result.push({ grid: grid.map((line) => [...line]), current: [row, column], queue: [...queue], visited: new Set(visited), kind: "visit" });
    }
    result.push({ grid: grid.map((row) => [...row]), current: null, queue: [], visited: new Set(visited), kind: "done" });
    return result;
  }

  function key(row, column) { return `${row},${column}`; }

  function render() {
    const step = steps[stepIndex];
    const columns = step.grid[0].length;
    const activeCell = step.current ?? (step.kind === "intro" ? start : null);
    board.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    board.replaceChildren();
    step.grid.forEach((row, rowIndex) => row.forEach((colorIndex, columnIndex) => {
      const isActive = activeCell?.[0] === rowIndex && activeCell?.[1] === columnIndex;
      const cell = element("span", "cell-button", isActive ? "●" : "");
      cell.style.backgroundColor = colors[colorIndex].value;
      cell.style.borderColor = isActive ? "#172554" : colors[colorIndex].value;
      cell.style.color = "#fff";
      cell.setAttribute("aria-hidden", "true");
      board.append(cell);
    }));
    progress.textContent = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    if (step.kind === "intro") {
      explanation.replaceChildren(
        element("h3", "", t("เริ่มจากจุดตั้งต้น", "Start at the source")),
        element("p", "", t(`เริ่มที่แถว ${start[0] + 1} คอลัมน์ ${start[1] + 1} สี${colors[oldColor].name[0]} พื้นที่นี้จะเปลี่ยนเป็นสี${colors[newColor].name[0]}`, `Start at row ${start[0] + 1}, column ${start[1] + 1}. The ${colors[oldColor].name[1]} region will become ${colors[newColor].name[1]}.`)),
      );
    } else if (step.kind === "done") {
      explanation.replaceChildren(
        element("h3", "", t("ระบายเสร็จแล้ว", "Fill complete")),
        element("p", "", t(`เปลี่ยนสีครบ ${step.visited.size} ช่องที่เชื่อมต่อกัน`, `Recolored all ${step.visited.size} connected cells.`)),
      );
    } else {
      explanation.replaceChildren(
        element("h3", "", t(`ตรวจช่องแถว ${step.current[0] + 1} คอลัมน์ ${step.current[1] + 1}`, `Process row ${step.current[0] + 1}, column ${step.current[1] + 1}`)),
        element("p", "", t(`เปลี่ยนสีช่องนี้ แล้วตรวจเพื่อนบ้าน 4 ทิศ · ระบายแล้ว ${step.visited.size} ช่อง`, `Recolor this cell and check its four neighbors · ${step.visited.size} cells recolored`)),
      );
    }
    queueLabel.replaceChildren(
      element("strong", "", t("คิวถัดไป: ", "Queue next: ")),
      element("span", "", step.queue.length ? step.queue.map(([r, c]) => `(${r + 1}, ${c + 1})`).join(" → ") : t("ว่าง", "empty")),
    );
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.disabled = stepIndex === steps.length - 1 && autoTimer === null;
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดอัตโนมัติ", "Stop auto");
  }

  function stopAuto() {
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }
  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) {
      stopAuto();
      render();
      setStatus(shell, t("ระบายพื้นที่เชื่อมต่อเสร็จแล้ว", "The connected region is filled."), "success");
      showFeedback(shell, "success", t(`${steps[stepIndex].visited.size} ช่องถูกระบายด้วย BFS`, `${steps[stepIndex].visited.size} cells were filled with BFS.`));
    }
  }
  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto();
    stepIndex -= 1;
    clearFeedback(shell);
    render();
  }
  function showResult() {
    stepIndex = steps.length - 1;
    stopAuto();
    clearFeedback(shell);
    render();
    setStatus(shell, t("ระบายพื้นที่เชื่อมต่อเสร็จแล้ว", "The connected region is filled."), "success");
    showFeedback(shell, "success", t(`${steps[stepIndex].visited.size} ช่องถูกระบายด้วย BFS`, `${steps[stepIndex].visited.size} cells were filled with BFS.`));
  }
  function toggleAuto() {
    if (autoTimer !== null) { stopAuto(); render(); return; }
    autoTimer = setInterval(nextStep, 650);
    render();
  }
  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มโจทย์เดิมใหม่", "Restarted the same example."));
  }
  function newRound() {
    stopAuto();
    const height = randomSize(6, maxDimension);
    const width = randomSize(6, maxDimension);
    original = Array.from({ length: height }, () => Array.from({ length: width }, () => randomInteger(0, colors.length - 1)));
    start = [randomInteger(0, height - 1), randomInteger(0, width - 1)];
    oldColor = original[start[0]][start[1]];
    newColor = (oldColor + randomInteger(1, colors.length - 1)) % colors.length;
    steps = buildSteps();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("สุ่มกระดานและจุดเริ่มใหม่แล้ว", "Randomized the board and starting cell."));
  }
  newRound();
}
