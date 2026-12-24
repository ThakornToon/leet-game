import {
  actionButton,
  answerPanel,
  createGameShell,
  element,
  gridDimensionsControl,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import { buildSteps, randomGrid, randomK } from "./shortest-path-obstacles-core.js?v=4";

const MIN_DIMENSION = 3;
const MAX_DIMENSION = 8;
const DEFAULT_ROWS = 6;
const DEFAULT_COLS = 6;
const AUTO_DELAY_MS = 800;

const cellKey = (row, column) => `${row},${column}`;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t(
      "เส้นทางสั้นสุดพร้อมกำจัดสิ่งกีดขวาง",
      "Shortest Path in a Grid with Obstacles Elimination",
    ),
    description: t(
      "เดินจากมุมบนซ้ายไปมุมล่างขวาโดยกำจัดกำแพงได้ไม่เกิน k แล้วหาเส้นทางที่สั้นที่สุดด้วย BFS",
      "Walk from the top-left to the bottom-right, removing at most k obstacles, and find the shortest path with BFS.",
    ),
  });

  let rows = DEFAULT_ROWS;
  let cols = DEFAULT_COLS;
  let k = 1;
  let grid = [];
  let steps = [];
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;

  function stat(label, value) {
    const wrap = element("div", "spo-stat");
    wrap.append(element("span", "spo-stat-label", label), element("strong", "", value));
    return wrap;
  }

  function legendItem(symbol, label, className) {
    const item = element("div", "spo-legend-item");
    item.append(element("span", `spo-swatch ${className}`, symbol));
    item.append(element("span", "", label));
    return item;
  }

  function countWalls() {
    return grid.flat().filter((value) => value === 1).length;
  }

  // Board: step explanation, live grid, legend, and the BFS queue.
  const board = element("div", "spo-board");
  const stepCard = element("section", "spo-step-card");
  const kicker = element("p", "spo-kicker", "");
  const stepTitle = element("h3", "spo-step-title", "");
  const stepBody = element("p", "spo-step-body", "");
  const stepMath = element("p", "spo-step-math", "");
  const stats = element("div", "spo-stats", "");
  const decisions = element("div", "spo-decisions");
  stepCard.append(kicker, stepTitle, stepBody, stepMath, stats, decisions);

  const gridEl = element("div", "spo-grid");
  gridEl.setAttribute("role", "group");
  gridEl.setAttribute("aria-label", t("กระดานปัจจุบัน", "Current board"));

  const legend = element("div", "spo-legend");
  legend.append(
    legendItem("■", t("กำแพง", "wall"), "is-wall"),
    legendItem("·", t("ช่องว่างที่ยังไม่ถึง", "unvisited empty"), "is-open"),
    legendItem("◍", t("อยู่ในคิว", "in queue"), "is-queue"),
    legendItem("●", t("กำลังตรวจ", "current"), "is-current"),
    legendItem("✓", t("บนเส้นทาง / กำแพงที่กำจัด", "on path or cleared wall"), "is-path"),
    legendItem("★", t("เป้าหมาย", "goal"), "is-goal"),
  );

  const queueCard = element("section", "spo-queue-card");
  const queueHead = element("div", "spo-queue-head");
  const queueLabel = element("p", "spo-queue-label", t("คิว BFS (frontier)", "BFS queue (frontier)"));
  const queueCount = element("span", "spo-queue-count", "");
  queueHead.append(queueLabel, queueCount);
  const queueChips = element("div", "spo-chips");
  const queueNote = element("p", "spo-queue-note", "");
  queueCard.append(queueHead, queueChips, queueNote);

  board.append(stepCard, gridEl, legend, queueCard);
  shell.board.append(board);

  // Sidebar: reasoning, k parameter, board dimensions, and the answer check.
  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("BFS พร้อมตัวนับสิทธิ์", "BFS with a budget counter"),
    t(
      "แต่ละสถานะเก็บแถว คอลัมน์ และจำนวนกำแพงที่กำจัดแล้ว BFS ตรวจเส้นทางตามจำนวนก้าวจาก S โดยเริ่มจากก้าวน้อยไปมาก ช่องเดียวกันอาจมีสิทธิ์เหลือต่างกันได้",
      "A state records the row, column, and walls removed. BFS explores in order of distance from S. The same cell can be reached with different budgets left.",
    ),
  );
  const guide = element("div", "spo-guide");
  guide.append(
    element("p", "spo-guide-title", t("สิ่งที่เปลี่ยนในแต่ละขั้น", "What changes each step")),
  );
  const guideList = element("ul", "spo-guide-list");
  guideList.append(
    element("li", "", t("ช่องส้มคือช่องที่ถูกนำออกจากคิวเพื่อตรวจเพื่อนบ้าน", "The orange cell is the queue front being expanded.")),
    element("li", "", t("ช่องน้ำเงินคือช่องที่มีสถานะรออยู่ในคิว", "Blue cells have a state waiting in the queue.")),
    element("li", "", t("ตัวเลขบนกระดานคือระยะน้อยสุดที่พบจาก S ถึงช่องนั้น ระยะของสถานะที่กำลังตรวจแสดงในคำอธิบาย", "Grid numbers show the shortest distance found to each cell. The step card shows the distance for the current state.")),
    element("li", "", t("รายการในคิวบอกแถว คอลัมน์ และสิทธิ์ที่เหลือบนเส้นทางนั้น", "Each queue entry shows the row, column and removals left on that path.")),
    element("li", "", t("ถ้าเคยพบช่องเดียวกันด้วยสิทธิ์ที่เหลือเท่ากันแล้ว จะไม่เพิ่มสถานะซ้ำ", "A cell already found with the same remaining budget is not queued again.")),
  );
  guide.append(guideList);
  shell.sidebar.append(guide);

  const kPanel = settingsPanel(
    shell.sidebar,
    t("พารามิเตอร์", "Parameters"),
    t("สิทธิ์กำจัดสิ่งกีดขวาง k", "Obstacle eliminations k"),
  );
  const kField = labelledInput(t(`k — สิทธิ์กำจัด (0–${rows * cols})`, `k — eliminations (0–${rows * cols})`), {
    type: "number",
    value: String(k),
    min: 0,
    max: rows * cols,
    step: 1,
  });
  const kHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "k คือจำนวนกำแพงสูงสุดที่เส้นทางหนึ่งสามารถกำจัดได้ ถ้าต้องกำจัดมากกว่านี้เส้นทางนั้นไม่ถึง G",
      "k is the maximum walls a single path may remove; a path needing more cannot reach G.",
    ),
  );
  const kApply = actionButton(t("ใช้ค่า k และสุ่มกระดาน", "Apply k and randomize"), applyK, "button-outline");
  kPanel.append(kField.label, kHint, kApply);
  kField.input.addEventListener("input", () => kField.input.setCustomValidity(""));

  function syncKField() {
    const max = rows * cols;
    kField.input.max = String(max);
    const label = kField.label;
    const input = kField.input;
    label.textContent = t(`k — สิทธิ์กำจัด (0–${max})`, `k — eliminations (0–${max})`);
    label.append(input);
    if (k > max) k = max;
    kField.input.value = String(k);
  }

  gridDimensionsControl(shell.sidebar, {
    rows,
    cols,
    minRows: MIN_DIMENSION,
    maxRows: MAX_DIMENSION,
    minCols: MIN_DIMENSION,
    maxCols: MAX_DIMENSION,
    onApply: (nextRows, nextCols) => {
      rows = nextRows;
      cols = nextCols;
      syncKField();
      startNewProblem();
    },
  });

  const answer = answerPanel(shell, {
    title: t("ระยะทางสั้นที่สุด", "Shortest distance"),
    label: t("จำนวนก้าวจาก S ถึง G", "Steps from S to G"),
    type: "number",
    min: -1,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่จำนวนก้าว", "Enter the number of steps") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        return { ok: false, message: t("ใส่จำนวนเต็ม", "Enter a whole number") };
      }
      const expected = steps[steps.length - 1].answer;
      if (parsed !== expected) {
        return { ok: false, message: t(`ยังไม่ถูก — คำตอบคือ ${expected}`, `Not yet — the answer is ${expected}`) };
      }
      return { ok: true, message: t(`ถูกต้อง! คำตอบคือ ${expected}`, `Correct! The answer is ${expected}`) };
    },
  });
  answer.input.disabled = true;
  answer.check.disabled = true;

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  function go(index) {
    stopAuto();
    stepIndex = Math.max(0, Math.min(steps.length - 1, index));
    render();
  }

  function previousStep() {
    if (stepIndex > 0) go(stepIndex - 1);
  }

  function nextStep() {
    if (stepIndex < steps.length - 1) go(stepIndex + 1);
  }

  function showResult() {
    go(steps.length - 1);
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    render();
  }

  function newRound() {
    k = randomK(rows, cols);
    syncKField();
    startNewProblem();
  }

  function applyK() {
    const nextK = kField.input.valueAsNumber;
    kField.input.setCustomValidity(
      Number.isInteger(nextK) && nextK >= 0 && nextK <= rows * cols
        ? ""
        : t(`ใส่ k ตั้งแต่ 0 ถึง ${rows * cols}`, `Enter k from 0 to ${rows * cols}.`),
    );
    if (!kField.input.reportValidity()) return;
    k = nextK;
    startNewProblem();
  }

  function startNewProblem() {
    grid = randomGrid(rows, cols, k);
    steps = buildSteps(grid, k);
    stepIndex = 0;
    stopAuto();
    answer.reset();
    answer.input.disabled = true;
    answer.check.disabled = true;
    render();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    auto = false;
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    auto = true;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function renderGrid(step) {
    gridEl.style.setProperty("--spo-cols", String(cols));
    gridEl.replaceChildren();

    const pathKeys = new Set((step.path || []).map(([row, column]) => cellKey(row, column)));
    const queueKeys = new Set((step.queue || []).map(([row, column]) => cellKey(row, column)));

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < cols; column += 1) {
        const isStart = row === 0 && column === 0;
        const isGoal = row === rows - 1 && column === cols - 1;
        const wall = grid[row][column] === 1;
        const inPath = pathKeys.has(cellKey(row, column));
        const inQueue = queueKeys.has(cellKey(row, column));
        const isCurrent = Boolean(step.current) && step.current[0] === row && step.current[1] === column;
        const distance = step.distances[row][column];
        const classes = ["spo-cell"];
        let text;
        let detail;

        if (step.kind === "intro") {
          classes.push(wall ? "is-wall" : isStart ? "is-start" : isGoal ? "is-goal" : "is-open");
          text = wall ? "■" : isStart ? "S" : isGoal ? "G" : "·";
          detail = wall
            ? t("กำแพง", "wall")
            : isStart
              ? t("จุดเริ่ม", "start")
              : isGoal
                ? t("เป้าหมาย", "goal")
                : t("ช่องว่าง", "empty");
        } else {
          if (isCurrent) classes.push("is-current");
          else if (inPath) classes.push("is-path");
          else if (inQueue) classes.push("is-queue");
          else if (distance !== null) classes.push("is-visited");
          else classes.push("is-open");

          if (isStart) classes.push("is-start");
          if (isGoal) classes.push("is-goal");

          const wallOnPath = wall && inPath;
          const wallActive = wall && (isCurrent || inQueue);
          if (isStart) {
            text = "S";
          } else if (isGoal) {
            text = "G";
          } else if (wallOnPath) {
            text = "✓";
            classes.push("is-path-wall");
          } else if (wallActive) {
            text = "✓";
            classes.push(isCurrent ? "is-current-wall" : "is-queue-wall");
          } else if (wall) {
            text = "■";
            classes.push("is-wall");
          } else {
            text = distance === null ? "·" : String(distance);
          }

          detail = distance === null ? t("ยังไม่ถึง", "not reached") : t(`ระยะ ${distance}`, `distance ${distance}`);
          if (isStart) detail = t("จุดเริ่ม", "start");
          else if (isGoal) detail = t("เป้าหมาย", "goal");
          else if (wallOnPath) detail = t("กำแพงที่กำจัดแล้ว", "cleared wall");
        }

        const cell = element("div", classes.join(" "), text);
        cell.setAttribute(
          "aria-label",
          t(
            `แถว ${row + 1} คอลัมน์ ${column + 1}: ${detail}`,
            `Row ${row + 1}, column ${column + 1}: ${detail}`,
          ),
        );
        gridEl.append(cell);
      }
    }
  }

  function renderQueue(step) {
    const states = step.queue || [];
    queueCount.textContent = String(states.length);
    queueChips.replaceChildren(
      ...states.map(([row, column, used]) => {
        const chip = element("span", "spo-chip", `${row + 1},${column + 1} · ${t("เหลือ", "left")} ${k - used}`);
        chip.title = t(
          `แถว ${row + 1} คอลัมน์ ${column + 1} ใช้สิทธิ์ ${used}`,
          `Row ${row + 1}, column ${column + 1}, ${used} eliminations used`,
        );
        return chip;
      }),
    );
    if (states.length === 0) {
      queueChips.append(element("span", "spo-chip spo-chip-empty", "—"));
    }
    queueNote.textContent =
      step.kind === "intro"
        ? t("กดขั้นถัดไปเพื่อเริ่มคิว", "Press Next step to start the queue.")
        : states.length === 0
          ? t("คิวว่างแล้ว", "The queue is empty.")
          : t(
              "อ่านคิวจากซ้ายไปขวา · รายการแรกจะถูกตรวจถัดไป · เหลือ = สิทธิ์บนเส้นทางนั้น",
              "Read left to right. The first entry is next; “left” is the budget on that path.",
            );
  }

  function render() {
    const step = steps[stepIndex];
    const final = stepIndex === steps.length - 1;

    kicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${steps.length}`,
      `Step ${stepIndex + 1} / ${steps.length}`,
    );

    decisions.replaceChildren();
    if (step.kind === "intro") {
      stepTitle.textContent = t("อ่านกระดานและกฎของเกม", "Read the board and the rules");
      stepBody.textContent = t(
        `S คือจุดเริ่มที่มุมบนซ้ายและ G คือเป้าหมายมุมล่างขวา 0 = ช่องว่าง 1 = กำแพง กำจัดกำแพงได้ไม่เกิน k = ${k} ช่อง เดิน 4 ทิศโดยไม่ทแยง และนับแต่ละการเคลื่อนที่เป็น 1 ก้าว`,
        `S is the top-left start and G is the bottom-right goal. 0 = empty, 1 = wall; remove at most k = ${k} walls. Move in four directions without diagonals, and count each move as one step.`,
      );
      stepMath.textContent = t(`k = ${k} · 4 ทิศทาง`, `k = ${k} · 4 directions`);
      stats.replaceChildren(
        stat(t("ขนาดกระดาน", "Board"), `${rows}×${cols}`),
        stat(t("กำแพงในกระดาน", "Walls"), String(countWalls())),
        stat(t("สิทธิ์ k", "Budget k"), String(k)),
        stat(t("ขั้น", "Step"), `1 / ${steps.length}`),
      );
    } else if (step.kind === "start") {
      stepTitle.textContent = t(
        `เริ่มที่ S · เหลือสิทธิ์ ${k - step.startUsed}`,
        `Start at S · ${k - step.startUsed} removals left`,
      );
      stepBody.textContent = t(
        "ใส่ S ลงคิวเป็นจุดแรก ระยะทางยังเป็น 0 เพราะยังไม่ได้เดิน สิทธิ์เริ่มต้นคือ k",
        "Put S in the queue first. Distance is 0 because no move has been made; the starting budget is k.",
      );
      stepMath.textContent = t(`S = (แถว 1, คอลัมน์ 1) · เหลือ ${k - step.startUsed}`, `S = (row 1, column 1) · ${k - step.startUsed} left`);
      stats.replaceChildren(
        stat(t("คิว", "Queue"), "1"),
        stat(t("ใช้สิทธิ์", "Removals used"), String(step.startUsed)),
        stat(t("ระยะ S", "Start distance"), "0"),
        stat(t("ขั้น", "Step"), `2 / ${steps.length}`),
      );
    } else if (step.kind === "expand") {
      const [row, column] = step.current;
      const left = k - step.eliminationsUsed;
      stepTitle.textContent = t(
        `ตรวจแถว ${row + 1} คอลัมน์ ${column + 1} · เหลือสิทธิ์ ${left}`,
        `Inspect row ${row + 1}, column ${column + 1} · ${left} removals left`,
      );
      stepBody.textContent = t(
        `หยิบสถานะหน้าคิวที่เดินมา ${step.currentDistance} ก้าว แล้วลองเดินขึ้น ขวา ลง ซ้าย แต่ละทางเพิ่มระยะ 1 ก้าว ถ้าเข้ากำแพงต้องใช้สิทธิ์ 1 ครั้ง ดูเหตุผลของแต่ละทิศด้านล่าง`,
        `Take the front state, reached in ${step.currentDistance} steps. Try up, right, down and left. Each move costs one step; entering a wall also costs one removal. See each decision below.`,
      );
      stepMath.textContent = t(
        `ระยะตอนนี้ ${step.currentDistance} → ช่องข้างเคียง ${step.currentDistance + 1} ก้าว · ใช้ไป ${step.eliminationsUsed} จาก ${k} สิทธิ์`,
        `Distance ${step.currentDistance} → ${step.currentDistance + 1} steps to a neighbor · ${step.eliminationsUsed} of ${k} removals used`,
      );
      stats.replaceChildren(
        stat(t("เพิ่มลงคิว", "Added to queue"), String(step.discovered.length)),
        stat(t("เหลือในคิว", "Queue size"), String(step.queue.length)),
        stat(t("สิทธิ์เหลือในสถานะนี้", "Budget left here"), String(left)),
      );
      const directionNames = [t("ขึ้น", "Up"), t("ขวา", "Right"), t("ลง", "Down"), t("ซ้าย", "Left")];
      for (const [index, decision] of step.decisions.entries()) {
        const { row: r, column: c, reason, wall } = decision;
        const position = reason === "outside" ? "" : t(` · แถว ${r + 1} คอลัมน์ ${c + 1}`, ` · row ${r + 1}, column ${c + 1}`);
        const item = element("div", `spo-decision is-${reason}`);
        item.append(element("strong", "", directionNames[index] + position));
        let explanation;
        if (reason === "outside") {
          explanation = t("อยู่นอกกระดาน จึงข้าม", "Outside the grid. Skip.");
        } else if (reason === "budget") {
          explanation = t("เป็นกำแพง แต่สิทธิ์หมดแล้ว จึงไปทางนี้ไม่ได้", "A wall needs one removal, but none remain. Skip.");
        } else if (reason === "visited") {
          explanation = t(`เคยพบช่องนี้โดยใช้สิทธิ์ ${decision.used} เท่ากันแล้ว จึงไม่เพิ่มซ้ำ`,
            `This cell with ${decision.used} removals used was already found. Do not enqueue it again.`);
        } else {
          explanation = wall
            ? t(`กำแพง ใช้ 1 สิทธิ์ เหลือ ${k - decision.used} · เพิ่มลงคิว`, `Wall: spend 1 removal, ${k - decision.used} left. Enqueue.`)
            : t(`ช่องว่าง ไม่เสียสิทธิ์ เหลือ ${k - decision.used} · เพิ่มลงคิว`, `Empty: no removal needed, ${k - decision.used} left. Enqueue.`);
        }
        item.append(element("span", "", explanation));
        decisions.append(item);
      }
    } else if (step.kind === "goal") {
      stepTitle.textContent = t(
        `ถึง G! ระยะทาง ${step.answer} ก้าว`,
        `Reached G! Shortest distance ${step.answer}`,
      );
      stepBody.textContent = t(
        `BFS ถึงเป้าหมายใน ${step.answer} ก้าว โดยใช้สิทธิ์กำจัด ${step.eliminationsUsed} ช่อง เส้นทางสีเขียวคือคำตอบ`,
        `BFS reached the goal in ${step.answer} step(s) using ${step.eliminationsUsed} elimination(s). The green path is the answer.`,
      );
      stepMath.textContent = t(
        `${step.answer} ก้าว · ${step.eliminationsUsed}/${k} สิทธิ์`,
        `${step.answer} steps · ${step.eliminationsUsed}/${k} budget`,
      );
      stats.replaceChildren(
        stat(t("คำตอบ", "Answer"), String(step.answer)),
        stat(t("จุดบนเส้นทาง", "Path cells"), String(step.path.length)),
        stat(t("กำแพงที่กำจัด", "Walls removed"), String(step.eliminationsUsed)),
        stat(t("ขั้น", "Step"), `${steps.length} / ${steps.length}`),
      );
    } else {
      stepTitle.textContent = t("คิวว่าง — ไม่มีเส้นทางถึง G", "Queue empty — G is unreachable");
      stepBody.textContent = t(
        `แม้ใช้สิทธิ์ k = ${k} ทั้งหมดแล้ว ก็ไม่มีเส้นทางจาก S ถึง G คำตอบคือ -1`,
        `Even with the full k = ${k} budget, no path reaches G. The answer is -1.`,
      );
      stepMath.textContent = t("-1", "-1");
      const explored = step.distances.flat().filter((value) => value !== null).length;
      stats.replaceChildren(
        stat(t("คำตอบ", "Answer"), "-1"),
        stat(t("ช่องที่สำรวจ", "Cells explored"), String(explored)),
        stat(t("ใช้สิทธิ์สูงสุด", "Max removals used"), String(step.maxUsed)),
        stat(t("ขั้น", "Step"), `${steps.length} / ${steps.length}`),
      );
    }

    renderGrid(step);
    renderQueue(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = final;
    resultButton.disabled = final;
    autoButton.disabled = final;
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    if (final) {
      answer.input.disabled = false;
      answer.check.disabled = false;
    } else {
      answer.reset();
      answer.input.disabled = true;
      answer.check.disabled = true;
    }

    setStatus(
      shell,
      final
        ? step.kind === "goal"
          ? t(`ถึงเป้าหมาย: ${step.answer} ก้าว`, `Goal reached: ${step.answer} steps`)
          : t("ไม่มีเส้นทางถึงเป้าหมาย — คำตอบคือ -1", "No path to the goal — the answer is -1.")
        : step.kind === "intro"
          ? t("กดขั้นถัดไปหรือเล่นอัตโนมัติเพื่อเริ่ม", "Press Next step or Auto play to begin.")
          : t(
              step.kind === "expand" ? `กำลังตรวจแถว ${step.current[0] + 1} คอลัมน์ ${step.current[1] + 1}` : "เตรียมคิวเริ่มต้น",
              step.kind === "expand" ? `Inspecting row ${step.current[0] + 1}, column ${step.current[1] + 1}` : "Initialize queue",
            ),
      final && step.kind === "goal" ? "success" : final ? "error" : "",
    );
  }

  syncKField();
  startNewProblem();
}
