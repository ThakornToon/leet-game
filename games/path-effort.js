import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js?v=230";
import {
  LIMITS,
  buildSteps,
  createExample,
  generateProblem,
  parseAnswer,
} from "./path-effort-core.js?v=2";

const AUTO_DELAY_MS = 1050;
const SVG_NS = "http://www.w3.org/2000/svg";

const DIRS = [
  { key: "up", dr: -1, dc: 0, arrow: "↑", th: "ขึ้น", en: "Up" },
  { key: "right", dr: 0, dc: 1, arrow: "→", th: "ขวา", en: "Right" },
  { key: "down", dr: 1, dc: 0, arrow: "↓", th: "ลง", en: "Down" },
  { key: "left", dr: 0, dc: -1, arrow: "←", th: "ซ้าย", en: "Left" },
];

function coord(row, column) {
  return `(${row}, ${column})`;
}

function cellKey(row, column) {
  return `${row},${column}`;
}

function fmtEffort(value) {
  return Number.isFinite(value) ? String(value) : "∞";
}

function pathCoords(path) {
  if (!path || path.length === 0) return "—";
  return path.map(([row, column]) => coord(row, column)).join(" → ");
}

function pathHeights(path, heights) {
  if (!path || path.length === 0) return "—";
  return path.map(([row, column]) => String(heights[row][column])).join(" → ");
}

function countTrue(matrix) {
  let count = 0;
  for (const row of matrix) {
    for (const value of row) {
      if (value) count += 1;
    }
  }
  return count;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

function legendItem(swatchClass, label, text = "") {
  const item = element("span", "pe-legend-item");
  const swatch = element("i", `pe-swatch ${swatchClass}`, text);
  swatch.setAttribute("aria-hidden", "true");
  item.append(swatch, document.createTextNode(label));
  return item;
}

function makeStat(label, value, accent = "") {
  const card = element("div", `pe-stat${accent ? ` ${accent}` : ""}`);
  const labelEl = element("span", "pe-stat-label", label);
  const valueEl = element("strong", "pe-stat-value", value);
  card.append(labelEl, valueEl);
  return { card, labelEl, valueEl };
}

function elevationLevel(height, minH, maxH) {
  if (maxH <= minH) return 0;
  return Math.max(0, Math.min(1, (height - minH) / (maxH - minH)));
}

function gridBounds(heights) {
  let minH = Infinity;
  let maxH = -Infinity;
  for (const row of heights) {
    for (const value of row) {
      if (value < minH) minH = value;
      if (value > maxH) maxH = value;
    }
  }
  return { minH: Number.isFinite(minH) ? minH : 0, maxH: Number.isFinite(maxH) ? maxH : 0 };
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เส้นทางที่ใช้แรงน้อยที่สุด", "Path With Minimum Effort"),
    description: t(
      "หาเส้นทางจากมุมซ้ายบนไปขวาล่าง โดยทำให้ความต่างระดับที่มากที่สุดระหว่างก้าวติดกันต่ำที่สุด แสดงทีละขั้นด้วย Dijkstra/minimax",
      "Find a route from the top-left to the bottom-right that minimizes the largest height difference between adjacent cells, shown step by step with Dijkstra/minimax.",
    ),
  });

  let maxRows = LIMITS.maxRows;
  let maxCols = LIMITS.maxCols;
  let maxHeight = LIMITS.maxHeight;
  let problem = createExample();
  let built = buildSteps(problem);
  let stepIndex = 0;
  let autoTimer = null;
  let solved = false;
  let resizeObserver = null;
  let overlayRaf = 0;

  // --- Main board ---
  const board = element("div", "pe-board");

  const progressTrack = element("div", "pe-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "pe-progress-fill");
  progressTrack.append(progressFill);

  const stepHead = element("div", "pe-step-head");
  const stepKicker = element("span", "pe-step-kicker", "");
  const stepCounter = element("span", "pe-step-counter", "");
  stepHead.append(stepKicker, stepCounter);

  const stepTitle = element("h3", "pe-step-title", "");
  const stepBody = element("p", "pe-step-body", "");
  const stepMath = element("div", "pe-math", "");
  const stepCard = element("section", "pe-step-card");
  stepCard.append(progressTrack, stepHead, stepTitle, stepBody, stepMath);

  const statCurrent = makeStat(t("ช่องที่เลือก", "Current cell"), "—");
  const statEffort = makeStat(t("แรงต่ำสุดถึงช่องนี้", "Current effort"), "—", "is-accent");
  const statSettled = makeStat(t("ยืนยันแล้ว", "Settled"), "0 / 0");
  const statFrontier = makeStat(t("รอใน Frontier", "In Frontier"), "0");
  const statStep = makeStat(t("ขั้นที่", "Step"), "1 / 1");
  const statsRow = element("div", "pe-stats");
  statsRow.append(
    statCurrent.card,
    statEffort.card,
    statSettled.card,
    statFrontier.card,
    statStep.card,
  );

  const stageLayout = element("div", "pe-stage-layout");
  const stageCard = element("section", "pe-stage-card");
  const stageHead = element("div", "pe-stage-head");
  const stageTitle = element("h4", "pe-card-title", t("กระดานความสูงและค่าแรง", "Height & effort grid"));
  const stageMeta = element("span", "pe-stage-meta", "");
  stageHead.append(stageTitle, stageMeta);

  const legend = element("div", "pe-legend");
  legend.append(
    legendItem("is-start", t("เริ่ม (S)", "Start (S)"), "S"),
    legendItem("is-goal", t("เป้าหมาย (G)", "Goal (G)"), "G"),
    legendItem("is-current", t("กำลังตรวจ", "Active")),
    legendItem("is-updated", t("อัปเดตใหม่", "Updated")),
    legendItem("is-frontier", t("Frontier", "Frontier")),
    legendItem("is-settled", t("ยืนยันแล้ว", "Settled")),
    legendItem("is-path", t("เส้นทาง", "Path")),
    legendItem("is-bottleneck", t("คอขวด |Δh|", "Bottleneck")),
  );

  const gridWrap = element("div", "pe-grid-wrap");
  const gridView = element("div", "pe-grid");
  gridView.setAttribute("role", "group");
  gridView.setAttribute("aria-label", t("กระดานความสูงและค่าแรง", "Height and effort grid"));
  const gridOverlay = svgEl("svg", {
    class: "pe-grid-overlay",
    "aria-hidden": "true",
    focusable: "false",
  });
  gridWrap.append(gridView, gridOverlay);

  const gridHint = element(
    "p",
    "pe-grid-hint",
    t(
      "ตัวเลขใหญ่ = ความสูง (h) · แถบล่าง = แรงต่ำสุดที่พบ · คลิกช่องที่ยืนยันแล้วเพื่อกระโดดไปดูขั้นนั้น",
      "Big number = height (h) · bottom pill = best effort so far · click any settled cell to jump to its step.",
    ),
  );
  stageCard.append(stageHead, legend, gridWrap, gridHint);

  const inspectorCard = element("section", "pe-inspector-card");
  const inspectorTitle = element("h4", "pe-card-title", "");
  const inspectorSub = element("p", "pe-inspector-sub", "");
  const neighborList = element("div", "pe-neighbor-list");
  const inspectorNote = element("p", "pe-inspector-note", "");
  inspectorCard.append(inspectorTitle, inspectorSub, neighborList, inspectorNote);
  stageLayout.append(stageCard, inspectorCard);

  const queueCard = element("section", "pe-queue-card");
  const queueHead = element("div", "pe-queue-head");
  const queueTitle = element(
    "h4",
    "pe-card-title",
    t("คิว Frontier (เรียงจากแรงน้อย → มาก)", "Frontier queue (smallest → largest effort)"),
  );
  const queueCount = element("span", "pe-queue-count", "");
  queueHead.append(queueTitle, queueCount);
  const frontierList = element("div", "pe-frontier-list");
  const queueNote = element("p", "pe-queue-note", "");
  queueCard.append(queueHead, frontierList, queueNote);

  const pathBar = element("div", "pe-path-bar");
  const pathBarLabel = element("span", "pe-path-bar-label", "");
  const pathBarValue = element("strong", "pe-path-bar-value", "—");
  const pathBarSub = element("span", "pe-path-bar-sub", "");
  pathBar.append(pathBarLabel, pathBarValue, pathBarSub);

  board.append(stepCard, statsRow, stageLayout, queueCard, pathBar);
  shell.board.append(board);

  // --- Sidebar (stationary, never sticky) ---
  const howPanel = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("Dijkstra / minimax", "Dijkstra / minimax"),
    t(
      "ค่าแรงของเส้นทางคือความต่างระดับที่มากที่สุดระหว่างก้าวติดกันบนเส้นทางนั้น",
      "The effort of a route is the largest height difference between adjacent cells on that route.",
    ),
  );
  const howList = element("ol", "pe-how-list");
  howList.append(
    element(
      "li",
      "",
      t(
        "เริ่มที่จุดเริ่ม (0, 0) ด้วยแรง 0 และกำหนดช่องอื่นทุกช่องเป็น ∞",
        "Start at (0, 0) with effort 0 and set every other cell to ∞.",
      ),
    ),
    element(
      "li",
      "",
      t(
        "เลือกช่องที่ยังไม่ยืนยันซึ่งมีแรงน้อยที่สุดใน Frontier แล้วยืนยันค่านั้น",
        "Pick the unsettled cell with the smallest effort in the Frontier and settle it.",
      ),
    ),
    element(
      "li",
      "",
      t(
        "ตรวจเพื่อนบ้าน 4 ทิศ (Relax): ค่าใหม่ = max(แรงปัจจุบัน, |hปัจจุบัน − hเพื่อนบ้าน|)",
        "Relax its four neighbors: candidate = max(current effort, |h(cur) − h(nb)|).",
      ),
    ),
    element(
      "li",
      "",
      t(
        "เมื่อยืนยันถึงเป้าหมาย (G) ให้หยุดทันที แรงของเป้าหมายคือคำตอบต่ำสุด",
        "As soon as the goal (G) is settled, stop — its effort is the minimum answer.",
      ),
    ),
  );
  howPanel.append(howList);

  const settlePanel = sidePanel(
    shell.sidebar,
    t("ลำดับที่ยืนยัน", "Settle order"),
    t("คลิกเพื่อกระโดดไปแต่ละขั้น", "Click to jump to a step"),
    t(
      "แสดงลำดับการเลือกช่องจาก Frontier จริง ตั้งแต่เริ่มต้นจนถึงสรุปผล",
      "Shows the exact order cells were popped from the Frontier, from start to result.",
    ),
  );
  const settleList = element("div", "pe-settle-list");
  settlePanel.append(settleList);

  const answer = answerPanel(shell, {
    title: t("ค่าแรงต่ำสุด", "Minimum effort"),
    label: t("ค่าแรงต่ำสุดของเส้นทาง", "Minimum route effort"),
    placeholder: t("เช่น 2", "e.g. 2"),
    type: "number",
    min: 0,
    max: LIMITS.maxHeight,
    step: 1,
    validate(raw) {
      const parsed = parseAnswer(raw);
      if (!parsed.ok) {
        return {
          ok: false,
          message: t(
            "กรอกเป็นจำนวนเต็มไม่ติดลบให้ถูกต้อง",
            "Enter a non-negative whole number.",
          ),
        };
      }
      if (parsed.value !== built.answer) {
        return {
          ok: false,
          message: t(
            "ยังไม่ใช่ค่าแรงต่ำสุด ลองเดินดูทีละขั้นหรือเทียบเส้นทางที่เลี่ยงหน้าผาสูง",
            "Not the minimum effort yet. Try stepping through or look for a detour around steep cliffs.",
          ),
        };
      }
      solved = true;
      render();
      return {
        ok: true,
        message: t(
          `ถูกต้อง! ค่าแรงต่ำสุดคือ ${built.answer} (แสดงเส้นทางบนกระดานแล้ว)`,
          `Correct! The minimum effort is ${built.answer} (optimal path revealed on the grid).`,
        ),
      };
    },
  });
  answer.input.max = String(maxHeight);

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานขนาด", "Set size ceilings"),
  );
  const maxRowsField = labelledInput(
    t(`เพดานแถว (${LIMITS.minRows}–${LIMITS.maxRows})`, `Max rows (${LIMITS.minRows}–${LIMITS.maxRows})`),
    { type: "number", value: maxRows, min: LIMITS.minRows, max: LIMITS.maxRows, step: 1 },
  );
  const maxColsField = labelledInput(
    t(`เพดานคอลัมน์ (${LIMITS.minCols}–${LIMITS.maxCols})`, `Max columns (${LIMITS.minCols}–${LIMITS.maxCols})`),
    { type: "number", value: maxCols, min: LIMITS.minCols, max: LIMITS.maxCols, step: 1 },
  );
  const maxHeightField = labelledInput(
    t(`เพดานความสูง (${LIMITS.minHeight}–${LIMITS.maxHeight})`, `Max height (${LIMITS.minHeight}–${LIMITS.maxHeight})`),
    { type: "number", value: maxHeight, min: LIMITS.minHeight, max: LIMITS.maxHeight, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ค่าที่กรอกคือเพดานสูงสุด: แถว/คอลัมน์สุ่มตั้งแต่ ${LIMITS.minRows} ถึงเพดาน และความสูงตั้งแต่ ${LIMITS.minHeight} ถึงเพดาน ปุ่ม “สุ่มพารามิเตอร์” จะใช้เพดานเดิมจนกว่าคุณจะเปลี่ยนค่า`,
      `Values are upper bounds: rows and columns randomize from ${LIMITS.minRows} to the ceiling, and heights from ${LIMITS.minHeight} to the ceiling. “Randomize parameters” keeps these ceilings until you change them.`,
    ),
  );
  const applySettingsButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    applySettings,
    "button-outline",
  );
  settings.append(
    maxRowsField.label,
    maxColsField.label,
    maxHeightField.label,
    settingsHint,
    applySettingsButton,
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("Dijkstra / minimax", "Dijkstra / minimax"),
    t(
      "แต่ละช่องถูกยืนยันอย่างมากหนึ่งครั้ง และตรวจเพื่อนบ้านไม่เกิน 4 ทิศ",
      "Each cell is settled at most once, and relaxation checks at most four neighbors.",
    ),
    [
      [t("เวลา", "Time"), "O(RC log(RC))", t("ใช้ priority queue เลือกช่องที่มีแรงน้อยที่สุด", "Use a priority queue to pick the smallest tentative effort.")],
      [t("พื้นที่", "Space"), "O(RC)", t("เก็บตาราง effort, settled และ parent", "Effort, settled, and parent tables.")],
    ],
  );

  // --- Standard walkthrough actions (UX_UI_STANDARD.md §3.1) ---
  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    previousStep,
    "button-outline",
  );
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(
    t("ไปที่ผลลัพธ์", "Jump to result"),
    jumpToResult,
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomize,
    "button-outline",
  );

  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";

  shell.actions.append(
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomButton,
  );

  // --- Helpers ---
  function settleStepMap() {
    const map = new Map();
    built.steps.forEach((item, index) => {
      if (item.kind === "settle") {
        map.set(cellKey(item.current[0], item.current[1]), index);
      }
    });
    return map;
  }

  function frontierForStep(step) {
    if (step.kind === "done") return built.settlements.at(-1)?.frontier ?? [];
    return step.frontier ?? [];
  }

  function describeStep(step) {
    if (step.kind === "intro") {
      return {
        kicker: t("เริ่มต้น", "Start"),
        kickerClass: "is-intro",
        title: t(
          "เตรียมค้นหาเส้นทางจาก (0, 0) ไปเป้าหมาย",
          "Prepare to find a path from (0, 0) to the goal",
        ),
        body: t(
          "ค่าแรงของเส้นทางคิดจากก้าวที่ชันที่สุด (ความต่างระดับมากที่สุด) เริ่มต้นใส่ (0, 0) ด้วยแรง 0 ลงใน Frontier ส่วนช่องอื่นเริ่มที่ ∞ จากนั้นหยิบช่องที่มีแรงน้อยที่สุดออกมายืนยันทีละช่อง",
          "A route's effort equals its steepest step (largest height difference). Put (0, 0) into the Frontier with effort 0; all other cells start at ∞. Repeatedly pop and settle the smallest effort cell.",
        ),
        math: t(
          "e(0, 0) = 0 · ช่องอื่น = ∞ · สูตร: e(nb) = min(e(nb), max(e(cur), |h(cur) − h(nb)|))",
          "e(0, 0) = 0 · others = ∞ · rule: e(nb) = min(e(nb), max(e(cur), |h(cur) − h(nb)|))",
        ),
      };
    }

    if (step.kind === "done") {
      const bottles = built.bottleneckEdges ?? [];
      const bottleSummary = bottles.length
        ? bottles
          .map((edge) => `${coord(edge.from[0], edge.from[1])}→${coord(edge.to[0], edge.to[1])}`)
          .join(", ")
        : "—";
      return {
        kicker: t("สรุปผล", "Result"),
        kickerClass: "is-done",
        title: t(
          `ค่าแรงต่ำสุดคือ ${built.answer}`,
          `Minimum effort is ${built.answer}`,
        ),
        body: t(
          `เส้นทางที่ดีที่สุดคือ ${pathCoords(built.path)} (ความสูง: ${pathHeights(built.path, problem.heights)}) โดยก้าวที่ชันที่สุดมีความต่างระดับเท่ากับ ${built.answer} ที่ ${bottleSummary}`,
          `The optimal route is ${pathCoords(built.path)} (heights: ${pathHeights(built.path, problem.heights)}). The steepest step has difference ${built.answer} at ${bottleSummary}.`,
        ),
        math: t(
          `max |Δh| ตามเส้นทาง = ${built.answer} · จำนวนก้าว = ${Math.max(0, (built.path?.length ?? 1) - 1)} ก้าว`,
          `max |Δh| along the route = ${built.answer} · steps = ${Math.max(0, (built.path?.length ?? 1) - 1)}`,
        ),
      };
    }

    const [row, column] = step.current;
    const isGoal = row === problem.rows - 1 && column === problem.cols - 1;
    const updatedCount = (step.neighbors ?? []).filter((item) => item.status === "updated").length;
    const next = step.frontier[0];

    if (isGoal) {
      return {
        kicker: t("ถึงเป้าหมาย", "Goal reached"),
        kickerClass: "is-goal-step",
        title: t(
          `ยืนยันเป้าหมาย (${row}, ${column}) — ค่าแรงต่ำสุดคือ ${step.currentEffort}`,
          `Settle goal (${row}, ${column}) — minimum effort is ${step.currentEffort}`,
        ),
        body: t(
          "ช่องเป้าหมายมีแรงน้อยที่สุดใน Frontier แล้ว จึงไม่มีเส้นทางอื่นที่ให้แรงต่ำกว่านี้ได้อีก อัลกอริทึมหยุดทันทีและย้อน parent เพื่อสร้างเส้นทางที่ดีที่สุด",
          "The goal now holds the smallest effort in the Frontier, so no other route can beat it. Dijkstra stops immediately and traces parent links back to reconstruct the optimal route.",
        ),
        math: t(
          `คำตอบ = e(${row}, ${column}) = ${step.currentEffort} · เส้นทาง: ${pathCoords(step.activePath)}`,
          `answer = e(${row}, ${column}) = ${step.currentEffort} · route: ${pathCoords(step.activePath)}`,
        ),
      };
    }

    const updateText = updatedCount > 0
      ? t(`อัปเดตเพื่อนบ้าน ${updatedCount} ช่อง`, `updated ${updatedCount} neighbor${updatedCount === 1 ? "" : "s"}`)
      : t("ไม่มีเพื่อนบ้านที่ค่าแรงลดลง", "no neighbor improved");

    return {
      kicker: t(`ยืนยันขั้นที่ ${step.stepNumber}`, `Settle #${step.stepNumber}`),
      kickerClass: "is-settle",
      title: t(
        `เลือกยืนยัน (${row}, ${column}) — แรง ${step.currentEffort}`,
        `Settle (${row}, ${column}) — effort ${step.currentEffort}`,
      ),
      body: t(
        `หยิบ (${row}, ${column}) จากหัวคิว Frontier เพราะมีแรงน้อยที่สุด (${step.currentEffort}) แล้วยืนยันค่า จากนั้นตรวจเพื่อนบ้าน 4 ทิศ (${updateText})`,
        `Pop (${row}, ${column}) from the front of the Frontier because it has the smallest effort (${step.currentEffort}), settle it, and relax its 4 neighbors (${updateText}).`,
      ),
      math: next
        ? t(
          `e(${row}, ${column}) = ${step.currentEffort} · ช่องถัดไปในคิว: (${next.row}, ${next.column}) แรง ${next.effort}`,
          `e(${row}, ${column}) = ${step.currentEffort} · next in Frontier: (${next.row}, ${next.column}) effort ${next.effort}`,
        )
        : t(`e(${row}, ${column}) = ${step.currentEffort}`, `e(${row}, ${column}) = ${step.currentEffort}`),
    };
  }

  function renderGrid(step) {
    gridView.style.setProperty("--pe-cols", String(problem.cols));
    const settleMap = settleStepMap();
    const { minH, maxH } = gridBounds(problem.heights);
    const showOptimal = step.kind === "done" || solved;
    const activePath = showOptimal ? (built.path ?? []) : (step.activePath ?? []);
    const activePathKeys = new Map();
    activePath.forEach(([r, c], idx) => activePathKeys.set(cellKey(r, c), idx + 1));

    const updatedMap = new Map();
    if (step.kind === "settle") {
      for (const nb of step.neighbors ?? []) {
        if (nb.status === "updated") updatedMap.set(cellKey(nb.row, nb.column), nb);
      }
    }

    const frontier = frontierForStep(step);
    const frontierSet = new Set(frontier.map((item) => cellKey(item.row, item.column)));
    const nextFrontierKey = step.kind !== "done" && frontier[0]
      ? cellKey(frontier[0].row, frontier[0].column)
      : null;

    const bottleneckKeys = new Set();
    if (showOptimal) {
      for (const edge of built.bottleneckEdges ?? []) {
        bottleneckKeys.add(cellKey(edge.from[0], edge.from[1]));
        bottleneckKeys.add(cellKey(edge.to[0], edge.to[1]));
      }
    }

    const fragment = document.createDocumentFragment();

    for (let row = 0; row < problem.rows; row += 1) {
      for (let column = 0; column < problem.cols; column += 1) {
        const key = cellKey(row, column);
        const height = problem.heights[row][column];
        const effortValue = step.effort[row][column];
        const isStart = row === 0 && column === 0;
        const isGoal = row === problem.rows - 1 && column === problem.cols - 1;
        const isSettled = step.settled[row][column];
        const isFrontier = frontierSet.has(key);
        const isNextPick = key === nextFrontierKey;
        const isCurrent = step.kind === "settle" && step.current[0] === row && step.current[1] === column;
        const isUpdated = updatedMap.has(key);
        const pathOrder = activePathKeys.get(key) ?? 0;
        const isOnPath = pathOrder > 0;
        const isAnswer = showOptimal && isGoal;

        const classes = ["pe-cell"];
        if (isStart) classes.push("is-start");
        if (isGoal) classes.push("is-goal");
        if (isSettled) classes.push("is-settled");
        if (isFrontier) classes.push("is-frontier");
        if (isNextPick && step.kind !== "intro") classes.push("is-next-pick");
        if (isUpdated) classes.push("is-updated");
        if (isOnPath) classes.push(showOptimal ? "is-path" : "is-active-path");
        if (isCurrent) classes.push("is-current");
        if (isAnswer) classes.push("is-answer");
        if (showOptimal && bottleneckKeys.has(key) && isOnPath) classes.push("is-bottleneck-node");

        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = classes.join(" ");
        cell.dataset.cellKey = key;

        const elev = elevationLevel(height, minH, maxH);
        cell.style.setProperty("--pe-elev", elev.toFixed(2));

        const targetStep = settleMap.get(key);
        cell.disabled = targetStep === undefined;
        if (targetStep !== undefined) {
          cell.addEventListener("click", () => {
            stopAuto();
            goTo(targetStep);
          });
        }

        const coordNode = element("span", "pe-cell-coord", `${row},${column}`);
        const heightWrap = element("span", "pe-cell-height-wrap");
        heightWrap.append(
          element("span", "pe-cell-h-label", "h"),
          element("span", "pe-cell-height", String(height)),
        );
        const effortText = isUpdated
          ? `${fmtEffort(updatedMap.get(key).effortBefore)}→${fmtEffort(effortValue)}`
          : Number.isFinite(effortValue)
            ? `${t("แรง", "e")} ${effortValue}`
            : "∞";
        const effortNode = element(
          "span",
          `pe-cell-effort${isUpdated ? " is-updated" : ""}${!Number.isFinite(effortValue) ? " is-inf" : ""}`,
          effortText,
        );
        cell.append(coordNode, heightWrap, effortNode);

        if (isOnPath && (showOptimal || activePath.length > 1)) {
          cell.append(element("span", `pe-cell-badge${showOptimal ? " is-path" : " is-active"}`, String(pathOrder)));
        } else if (isStart) {
          cell.append(element("span", "pe-cell-badge is-start", "S"));
        } else if (isGoal) {
          cell.append(element("span", "pe-cell-badge is-goal", "G"));
        }

        const bits = [
          t(`แถว ${row} คอลัมน์ ${column}`, `Row ${row} column ${column}`),
          t(`ความสูง ${height}`, `height ${height}`),
          t(`แรง ${fmtEffort(effortValue)}`, `effort ${fmtEffort(effortValue)}`),
        ];
        if (isStart) bits.push(t("จุดเริ่ม", "start"));
        if (isGoal) bits.push(t("เป้าหมาย", "goal"));
        if (isCurrent) bits.push(t("กำลังยืนยัน", "being settled"));
        if (isUpdated) bits.push(t("อัปเดตในขั้นนี้", "updated this step"));
        if (isFrontier) bits.push(t("อยู่ใน Frontier", "in Frontier"));
        if (isSettled) bits.push(t("ยืนยันแล้ว", "settled"));
        if (isOnPath) bits.push(showOptimal ? t("อยู่บนเส้นทางที่ดีที่สุด", "on optimal path") : t("อยู่บนเส้นทางชั่วคราว", "on active path"));
        if (targetStep !== undefined) bits.push(t("คลิกเพื่อกระโดดไปขั้นนี้", "click to jump to this step"));
        const label = bits.join(" · ");
        cell.setAttribute("aria-label", label);
        cell.title = label;
        fragment.append(cell);
      }
    }

    gridView.replaceChildren(fragment);
  }

  function cellCenter(key, wrapRect) {
    const node = gridView.querySelector(`[data-cell-key="${key}"]`);
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2 - wrapRect.left,
      y: rect.top + rect.height / 2 - wrapRect.top,
      w: rect.width,
      h: rect.height,
    };
  }

  function drawEdgePill(group, x, y, text, variant) {
    const fontSize = 11;
    const padX = 6;
    const width = Math.max(20, text.length * 7 + padX * 2);
    const height = 18;
    const pill = svgEl("rect", {
      x: x - width / 2,
      y: y - height / 2,
      width,
      height,
      rx: height / 2,
      class: `pe-edge-pill is-${variant}`,
    });
    const label = svgEl("text", {
      x,
      y: y + 0.5,
      "font-size": fontSize,
      "text-anchor": "middle",
      "dominant-baseline": "central",
      class: `pe-edge-label is-${variant}`,
    });
    label.textContent = text;
    group.append(pill, label);
  }

  function drawGridOverlay(step) {
    if (!gridWrap.isConnected) return;
    const wrapRect = gridWrap.getBoundingClientRect();
    if (wrapRect.width === 0 || wrapRect.height === 0) return;

    gridOverlay.setAttribute("viewBox", `0 0 ${wrapRect.width} ${wrapRect.height}`);
    gridOverlay.setAttribute("width", String(wrapRect.width));
    gridOverlay.setAttribute("height", String(wrapRect.height));
    gridOverlay.replaceChildren();

    const defs = svgEl("defs");
    const addMarker = (id, cls) => {
      const marker = svgEl("marker", {
        id,
        viewBox: "0 0 10 10",
        refX: "8",
        refY: "5",
        markerWidth: "5.5",
        markerHeight: "5.5",
        orient: "auto-start-reverse",
      });
      marker.append(svgEl("path", { d: "M 0 1.5 L 8.5 5 L 0 8.5 z", class: cls }));
      defs.append(marker);
    };
    addMarker("pe-arrow-updated", "pe-marker-updated");
    addMarker("pe-arrow-active", "pe-marker-active");
    addMarker("pe-arrow-path", "pe-marker-path");
    addMarker("pe-arrow-bottle", "pe-marker-bottle");
    gridOverlay.append(defs);

    const lineLayer = svgEl("g");
    const pillLayer = svgEl("g");
    gridOverlay.append(lineLayer, pillLayer);

    const showOptimal = step.kind === "done" || solved;

    if (showOptimal && built.path && built.path.length > 1) {
      for (let i = 1; i < built.path.length; i += 1) {
        const [r1, c1] = built.path[i - 1];
        const [r2, c2] = built.path[i];
        const a = cellCenter(cellKey(r1, c1), wrapRect);
        const b = cellCenter(cellKey(r2, c2), wrapRect);
        if (!a || !b) continue;
        const diff = Math.abs(problem.heights[r1][c1] - problem.heights[r2][c2]);
        const isBottle = diff === built.answer;

        const line = svgEl("line", {
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          class: isBottle ? "pe-edge-line is-bottleneck" : "pe-edge-line is-path",
        });
        lineLayer.append(line);
        drawEdgePill(
          pillLayer,
          (a.x + b.x) / 2,
          (a.y + b.y) / 2,
          `Δ${diff}`,
          isBottle ? "bottleneck" : "path",
        );
      }
      return;
    }

    if (step.kind === "settle") {
      // Draw tentative path from (0,0) to current cell
      if (step.activePath && step.activePath.length > 1) {
        for (let i = 1; i < step.activePath.length; i += 1) {
          const [r1, c1] = step.activePath[i - 1];
          const [r2, c2] = step.activePath[i];
          const a = cellCenter(cellKey(r1, c1), wrapRect);
          const b = cellCenter(cellKey(r2, c2), wrapRect);
          if (!a || !b) continue;
          const diff = Math.abs(problem.heights[r1][c1] - problem.heights[r2][c2]);
          lineLayer.append(
            svgEl("line", {
              x1: a.x,
              y1: a.y,
              x2: b.x,
              y2: b.y,
              class: "pe-edge-line is-active",
            }),
          );
          drawEdgePill(pillLayer, (a.x + b.x) / 2, (a.y + b.y) / 2, `Δ${diff}`, "active");
        }
      }

      // Draw neighbor relaxation arrows from current cell
      const [cr, cc] = step.current;
      const from = cellCenter(cellKey(cr, cc), wrapRect);
      if (!from) return;

      for (const nb of step.neighbors ?? []) {
        if (nb.status !== "updated" && nb.status !== "unchanged") continue;
        const to = cellCenter(cellKey(nb.row, nb.column), wrapRect);
        if (!to) continue;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const pad = Math.min(from.w, from.h) * 0.24;
        const isUpdated = nb.status === "updated";
        lineLayer.append(
          svgEl("line", {
            x1: from.x + ux * pad,
            y1: from.y + uy * pad,
            x2: to.x - ux * pad,
            y2: to.y - uy * pad,
            class: isUpdated ? "pe-edge-line is-updated" : "pe-edge-line is-unchanged",
            "marker-end": isUpdated ? "url(#pe-arrow-updated)" : "",
          }),
        );
        drawEdgePill(
          pillLayer,
          (from.x + to.x) / 2,
          (from.y + to.y) / 2,
          `Δ${nb.diff}`,
          isUpdated ? "updated" : "unchanged",
        );
      }
    }
  }

  function scheduleOverlay(step) {
    if (overlayRaf) cancelAnimationFrame(overlayRaf);
    overlayRaf = requestAnimationFrame(() => {
      overlayRaf = 0;
      drawGridOverlay(step);
    });
  }

  function renderInspector(step) {
    neighborList.replaceChildren();

    if (step.kind === "done") {
      inspectorTitle.textContent = t("สรุปก้าวบนเส้นทางที่ดีที่สุด", "Optimal route breakdown");
      inspectorSub.textContent = t(
        `ค่าแรงของเส้นทาง = max(|Δh|) = ${built.answer}`,
        `Route effort = max(|Δh|) = ${built.answer}`,
      );

      const edges = built.pathEdges ?? [];
      if (edges.length === 0) {
        neighborList.append(
          element(
            "div",
            "pe-nb-card is-updated",
            t("จุดเริ่มและเป้าหมายอยู่ที่เดียวกัน — ไม่ต้องเดิน จึงใช้แรง 0", "Start and goal are the same cell — zero steps, effort 0."),
          ),
        );
      } else {
        edges.forEach((edge) => {
          const card = element(
            "div",
            `pe-nb-card${edge.isBottleneck ? " is-bottleneck" : " is-path-step"}`,
          );
          const head = element("div", "pe-nb-head");
          head.append(
            element(
              "span",
              "pe-nb-dir",
              t(`ก้าวที่ ${edge.step}: ${coord(edge.from[0], edge.from[1])} → ${coord(edge.to[0], edge.to[1])}`, `Step ${edge.step}: ${coord(edge.from[0], edge.from[1])} → ${coord(edge.to[0], edge.to[1])}`),
            ),
            element(
              "span",
              `pe-nb-badge${edge.isBottleneck ? " is-bottleneck" : " is-path"}`,
              edge.isBottleneck ? t("คอขวด!", "Bottleneck") : t("ผ่าน", "Step"),
            ),
          );
          const math = element(
            "p",
            "pe-nb-math",
            `|h ${edge.fromHeight} − h ${edge.toHeight}| = ${edge.diff}`,
          );
          card.append(head, math);
          neighborList.append(card);
        });
      }

      inspectorNote.textContent = t(
        "ไม่มีเส้นทางใดเชื่อม (0, 0) ไปเป้าหมายโดยมีก้าวชันสุดน้อยกว่าค่านี้ได้",
        "No route from (0, 0) to the goal can have a smaller maximum height step.",
      );
      return;
    }

    if (step.kind === "intro") {
      inspectorTitle.textContent = t("ตัวอย่างการตรวจรอบแรกจาก (0, 0)", "Preview: first check from (0, 0)");
      inspectorSub.textContent = t(
        `จุดเริ่ม (0, 0) มีความสูง h=${problem.heights[0][0]} และแรงเริ่มต้น 0`,
        `Start cell (0, 0) has height h=${problem.heights[0][0]} and initial effort 0.`,
      );
      const startHeight = problem.heights[0][0];
      for (const dir of DIRS) {
        const nr = dir.dr;
        const nc = dir.dc;
        if (nr < 0 || nr >= problem.rows || nc < 0 || nc >= problem.cols) continue;
        const nh = problem.heights[nr][nc];
        const diff = Math.abs(startHeight - nh);
        const card = element("div", "pe-nb-card is-pending");
        const head = element("div", "pe-nb-head");
        head.append(
          element("span", "pe-nb-dir", `${dir.arrow} ${t(dir.th, dir.en)} ${coord(nr, nc)} · h=${nh}`),
          element("span", "pe-nb-badge is-pending", t("รอตรวจ", "Pending")),
        );
        const math = element(
          "p",
          "pe-nb-math",
          `max(0, |${startHeight} − ${nh}|) = ${diff}`,
        );
        const outcome = element(
          "p",
          "pe-nb-outcome",
          t("จะคำนวณและอัปเดตเมื่อกด “ขั้นถัดไป”", "Will be computed and relaxed on “Next step”."),
        );
        card.append(head, math, outcome);
        neighborList.append(card);
      }
      inspectorNote.textContent = t(
        "จำไว้ว่าแรงคือค่าสูงสุด (max) ไม่ใช่ผลบวก (+) ของความต่างระดับ",
        "Remember: effort uses max(…), not sum(+).",
      );
      return;
    }

    // settle step
    const [cr, cc] = step.current;
    const ch = problem.heights[cr][cc];
    const isGoal = cr === problem.rows - 1 && cc === problem.cols - 1;

    inspectorTitle.textContent = isGoal
      ? t(`ถึงเป้าหมาย (${cr}, ${cc}) — หยุดค้นหา`, `Goal (${cr}, ${cc}) reached — stop`)
      : t(`ตรวจเพื่อนบ้าน 4 ทิศของ (${cr}, ${cc})`, `Check 4 neighbors of (${cr}, ${cc})`);
    inspectorSub.textContent = t(
      `ช่องปัจจุบัน h=${ch} · แรงที่ยืนยัน=${step.currentEffort}`,
      `Current height h=${ch} · settled effort=${step.currentEffort}`,
    );

    const neighborByKey = new Map(
      (step.neighbors ?? []).map((item) => [cellKey(item.row, item.column), item]),
    );

    for (const dir of DIRS) {
      const nr = cr + dir.dr;
      const nc = cc + dir.dc;
      const dirName = `${dir.arrow} ${t(dir.th, dir.en)}`;

      if (nr < 0 || nr >= problem.rows || nc < 0 || nc >= problem.cols) {
        const card = element("div", "pe-nb-card is-out");
        const head = element("div", "pe-nb-head");
        head.append(
          element("span", "pe-nb-dir", `${dirName} · ${t("นอกขอบกระดาน", "Out of bounds")}`),
          element("span", "pe-nb-badge is-out", t("ข้าม", "Skip")),
        );
        card.append(head);
        neighborList.append(card);
        continue;
      }

      const nb = neighborByKey.get(cellKey(nr, nc));
      if (!nb) continue;

      const card = element("div", `pe-nb-card is-${nb.status}`);
      const head = element("div", "pe-nb-head");
      head.append(
        element("span", "pe-nb-dir", `${dirName} ${coord(nr, nc)} · h=${nb.height}`),
      );

      let badgeText = "";
      let mathText = "";
      let outcomeText = "";

      if (nb.status === "updated") {
        badgeText = t("อัปเดต!", "Updated");
        mathText = `max(${step.currentEffort}, |${ch} − ${nb.height}|) = max(${step.currentEffort}, ${nb.diff}) = ${nb.candidate}`;
        outcomeText = t(
          `เดิม ${fmtEffort(nb.effortBefore)} → ใหม่ ${nb.effortAfter} (น้อยกว่า จึงอัปเดตแรงและจำว่ามาจาก (${cr}, ${cc}))`,
          `${fmtEffort(nb.effortBefore)} → ${nb.effortAfter} (smaller, update effort and set parent to (${cr}, ${cc}))`,
        );
      } else if (nb.status === "unchanged") {
        badgeText = t("ไม่เปลี่ยน", "Unchanged");
        mathText = `max(${step.currentEffort}, |${ch} − ${nb.height}|) = max(${step.currentEffort}, ${nb.diff}) = ${nb.candidate}`;
        outcomeText = t(
          `ค่าเดิม ${fmtEffort(nb.effortBefore)} ≤ ค่าที่ลองได้ ${nb.candidate} จึงเก็บค่าเดิม`,
          `Existing ${fmtEffort(nb.effortBefore)} ≤ candidate ${nb.candidate}, keep existing effort.`,
        );
      } else if (nb.status === "settled") {
        badgeText = t("ยืนยันแล้ว", "Settled");
        mathText = t(`|${ch} − ${nb.height}| = ${nb.diff}`, `|${ch} − ${nb.height}| = ${nb.diff}`);
        outcomeText = t(
          `ช่องนี้ยืนยันแรงต่ำสุดแล้วที่ ${fmtEffort(nb.effortBefore)} ไม่ต้องตรวจซ้ำ`,
          `Already settled at effort ${fmtEffort(nb.effortBefore)}, skip.`,
        );
      } else {
        // goal-stop
        badgeText = t("หยุดแล้ว", "Stopped");
        mathText = t(`|${ch} − ${nb.height}| = ${nb.diff}`, `|${ch} − ${nb.height}| = ${nb.diff}`);
        outcomeText = t(
          "ยืนยันเป้าหมายเสร็จแล้ว จึงหยุดอัปเดตเพื่อนบ้านทันที",
          "Goal is settled, so neighbor relaxation stops immediately.",
        );
      }

      head.append(element("span", `pe-nb-badge is-${nb.status}`, badgeText));
      card.append(head, element("p", "pe-nb-math", mathText), element("p", "pe-nb-outcome", outcomeText));
      neighborList.append(card);
    }

    inspectorNote.textContent = isGoal
      ? t(
        "เมื่อกด “ขั้นถัดไป” จะแสดงเส้นทางที่ดีที่สุดพร้อมไฮไลต์ก้าวคอขวด",
        "Press “Next step” to view the full optimal route with bottleneck edge(s).",
      )
      : t(
        "เลือกอัปเดตเฉพาะเมื่อค่าใหม่ < ค่าเดิม เพื่อให้ทุกช่องเก็บแรงต่ำสุดเท่าที่พบ",
        "Update only when candidate < existing effort so every cell stores the best route found.",
      );
  }

  function renderFrontier(step) {
    frontierList.replaceChildren();
    const items = frontierForStep(step);
    const settleMap = settleStepMap();

    queueCount.textContent = step.kind === "done"
      ? t(`เหลือยังไม่ยืนยัน ${items.length} ช่อง`, `${items.length} unsettled left`)
      : t(`${items.length} ช่อง`, `${items.length} cell${items.length === 1 ? "" : "s"}`);

    if (items.length === 0) {
      frontierList.append(
        element(
          "span",
          "pe-empty-chip",
          step.kind === "done"
            ? t("ยืนยันครบทุกช่องที่จำเป็นก่อนถึงเป้าหมายแล้ว", "Every needed cell was settled before reaching the goal.")
            : t("ไม่มีช่องใน Frontier", "No cells in Frontier."),
        ),
      );
      queueNote.textContent = "";
      return;
    }

    items.forEach((item, index) => {
      const key = cellKey(item.row, item.column);
      const target = settleMap.get(key);
      const isNext = step.kind !== "done" && index === 0;
      const chip = element(
        target !== undefined ? "button" : "span",
        `pe-frontier-chip${isNext ? " is-next" : ""}`,
      );
      if (target !== undefined) {
        chip.type = "button";
        chip.addEventListener("click", () => {
          stopAuto();
          goTo(target);
        });
      }
      if (isNext) {
        chip.append(element("span", "pe-frontier-next-tag", t("ถัดไป", "Next")));
      }
      chip.append(
        element("strong", "", coord(item.row, item.column)),
        element("span", "", `${t("แรง", "e")} ${fmtEffort(item.effort)}`),
      );
      chip.title = target !== undefined
        ? t(
          `ช่อง (${item.row}, ${item.column}) แรงชั่วคราว ${fmtEffort(item.effort)} · คลิกเพื่อกระโดดไปขั้นที่ยืนยันช่องนี้`,
          `Cell (${item.row}, ${item.column}), tentative effort ${fmtEffort(item.effort)} · click to jump to when it settles`,
        )
        : t(
          `ช่อง (${item.row}, ${item.column}) แรงชั่วคราว ${fmtEffort(item.effort)} (ยังไม่ได้ยืนยันก่อนถึงเป้าหมาย)`,
          `Cell (${item.row}, ${item.column}), tentative effort ${fmtEffort(item.effort)} (not settled before goal was reached)`,
        );
      frontierList.append(chip);
    });

    queueNote.textContent = step.kind === "done"
      ? t(
        "ช่องเหล่านี้ยังไม่ถูกหยิบออกจากคิว เพราะแรงชั่วคราวมากกว่าหรือเท่ากับเป้าหมายที่ยืนยันไปแล้ว จึงไม่ต้องค้นต่อ",
        "These cells remained in the queue when the goal was settled, so Dijkstra safely stopped without exploring them.",
      )
      : step.kind === "intro"
        ? t(
          "ช่องแรกในคิวคือ (0, 0) แรง 0 กด “ขั้นถัดไป” เพื่อหยิบออกมายืนยัน",
          "The first cell in the queue is (0, 0) with effort 0. Press “Next step” to settle it.",
        )
        : t(
          `ช่องซ้ายสุด (${items[0].row}, ${items[0].column}) มีแรงน้อยที่สุด จึงจะถูกหยิบไปยืนยันในขั้นถัดไป`,
          `The leftmost cell (${items[0].row}, ${items[0].column}) has the smallest effort and will be settled next.`,
        );
  }

  function renderSettlements() {
    settleList.replaceChildren();

    const introBtn = element(
      "button",
      `pe-settle-item${stepIndex === 0 ? " is-active" : ""}`,
    );
    introBtn.type = "button";
    introBtn.append(
      element("span", "pe-settle-coord", t("เริ่มต้น", "Start")),
      element("small", "", t("ขั้น 1", "Step 1")),
    );
    introBtn.addEventListener("click", () => {
      stopAuto();
      goTo(0);
    });
    settleList.append(introBtn);

    built.steps.forEach((item, index) => {
      if (item.kind !== "settle") return;
      const button = element(
        "button",
        `pe-settle-item${index === stepIndex ? " is-active" : ""}${item.isGoal ? " is-goal" : ""}`,
      );
      button.type = "button";
      button.append(
        element("span", "pe-settle-coord", item.isGoal ? `G ${coord(item.current[0], item.current[1])}` : coord(item.current[0], item.current[1])),
        element("strong", "", `=${fmtEffort(item.currentEffort)}`),
        element("small", "", t(`ขั้น ${index + 1}`, `Step ${index + 1}`)),
      );
      button.addEventListener("click", () => {
        stopAuto();
        goTo(index);
      });
      settleList.append(button);
    });

    const doneIndex = built.steps.length - 1;
    const doneButton = element(
      "button",
      `pe-settle-item is-result${stepIndex === doneIndex ? " is-active" : ""}`,
    );
    doneButton.type = "button";
    doneButton.append(
      element("span", "pe-settle-coord", t("สรุปผล", "Result")),
      element("strong", "", `=${fmtEffort(built.answer)}`),
      element("small", "", t("จบ", "End")),
    );
    doneButton.addEventListener("click", () => {
      stopAuto();
      goTo(doneIndex);
    });
    settleList.append(doneButton);
  }

  function renderPathBar(step) {
    const showOptimal = step.kind === "done" || solved;
    if (showOptimal && built.path?.length) {
      pathBar.className = "pe-path-bar is-optimal";
      pathBarLabel.textContent = t("เส้นทางที่ดีที่สุด", "Optimal route");
      pathBarValue.textContent = pathCoords(built.path);
      pathBarSub.textContent = t(
        `แรงต่ำสุด ${built.answer} · ความสูง: ${pathHeights(built.path, problem.heights)}`,
        `Min effort ${built.answer} · heights: ${pathHeights(built.path, problem.heights)}`,
      );
    } else if (step.kind === "settle" && step.activePath?.length) {
      pathBar.className = "pe-path-bar is-active";
      pathBarLabel.textContent = t(
        `เส้นทางชั่วคราวถึง (${step.current[0]}, ${step.current[1]})`,
        `Active route to (${step.current[0]}, ${step.current[1]})`,
      );
      pathBarValue.textContent = pathCoords(step.activePath);
      pathBarSub.textContent = t(
        `แรง ${step.currentEffort} · ความสูง: ${pathHeights(step.activePath, problem.heights)}`,
        `effort ${step.currentEffort} · heights: ${pathHeights(step.activePath, problem.heights)}`,
      );
    } else {
      pathBar.className = "pe-path-bar";
      pathBarLabel.textContent = t("เส้นทางที่ดีที่สุด", "Optimal route");
      pathBarValue.textContent = "—";
      pathBarSub.textContent = t(
        "จะค่อย ๆ วาดเส้นทางชั่วคราวระหว่างเดินทีละขั้น และสรุปเส้นทางที่ดีที่สุดที่ขั้นสุดท้าย",
        "Shows the active path as you step through and reveals the optimal route at the final step.",
      );
    }
  }

  function render() {
    const step = built.steps[stepIndex];
    const total = built.steps.length;
    const totalCells = problem.rows * problem.cols;
    const isFirst = stepIndex === 0;
    const isLast = stepIndex === total - 1;
    const info = describeStep(step);

    const percentage = total > 1 ? ((stepIndex + 1) / total) * 100 : 100;
    progressFill.style.width = `${percentage}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));
    progressTrack.setAttribute(
      "aria-valuetext",
      t(`ขั้นที่ ${stepIndex + 1} จาก ${total}: ${info.title}`, `Step ${stepIndex + 1} of ${total}: ${info.title}`),
    );

    stepKicker.className = `pe-step-kicker ${info.kickerClass}`;
    stepKicker.textContent = info.kicker;
    stepCounter.textContent = t(
      `ขั้นที่ ${stepIndex + 1} / ${total}`,
      `Step ${stepIndex + 1} / ${total}`,
    );
    stepTitle.textContent = info.title;
    stepBody.textContent = info.body;
    stepMath.textContent = info.math;

    const current = step.kind === "settle"
      ? step.current
      : step.kind === "done"
        ? [problem.rows - 1, problem.cols - 1]
        : [0, 0];
    const frontier = frontierForStep(step);

    statCurrent.valueEl.textContent = coord(current[0], current[1]);
    statEffort.valueEl.textContent = step.kind === "done"
      ? String(built.answer)
      : step.kind === "settle"
        ? String(step.currentEffort)
        : "0";
    statSettled.valueEl.textContent = `${countTrue(step.settled)} / ${totalCells}`;
    statFrontier.valueEl.textContent = String(frontier.length);
    statStep.valueEl.textContent = `${stepIndex + 1} / ${total}`;

    stageMeta.textContent = t(
      `กระดาน ${problem.rows}×${problem.cols} · เพดาน ≤ ${maxRows}×${maxCols} · ความสูง ≤ ${maxHeight}`,
      `Grid ${problem.rows}×${problem.cols} · ceiling ≤ ${maxRows}×${maxCols} · height ≤ ${maxHeight}`,
    );

    renderGrid(step);
    renderInspector(step);
    renderFrontier(step);
    renderSettlements();
    renderPathBar(step);
    scheduleOverlay(step);

    previousButton.disabled = isFirst;
    nextButton.disabled = isLast;
    resultButton.disabled = isLast;
    autoButton.disabled = isLast && !autoTimer;
    autoButton.textContent = autoTimer
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");

    setStatus(
      shell,
      `${info.title}`,
      step.kind === "done" || solved ? "success" : "",
    );

    if (step.kind === "done") {
      showFeedback(
        shell,
        "success",
        t(
          `สรุป: เส้นทางที่ดีที่สุดคือ ${pathCoords(built.path)} ด้วยค่าแรงต่ำสุด ${built.answer}`,
          `Summary: the optimal route is ${pathCoords(built.path)} with minimum effort ${built.answer}.`,
        ),
      );
    } else if (solved) {
      showFeedback(
        shell,
        "success",
        t(
          `ตอบถูกแล้ว! ค่าแรงต่ำสุดคือ ${built.answer} (แสดงเส้นทางที่ดีที่สุดบนกระดานแล้ว)`,
          `Already solved! Minimum effort is ${built.answer} (optimal path shown on the grid).`,
        ),
      );
    } else {
      clearFeedback(shell);
    }
  }

  function stopAuto() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function goTo(index) {
    stepIndex = Math.max(0, Math.min(built.steps.length - 1, index));
    render();
  }

  function previousStep() {
    stopAuto();
    goTo(stepIndex - 1);
  }

  function nextStep() {
    stopAuto();
    goTo(stepIndex + 1);
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= built.steps.length - 1) return;

    autoTimer = setInterval(() => {
      if (stepIndex < built.steps.length - 1) {
        stepIndex += 1;
        if (stepIndex >= built.steps.length - 1) stopAuto();
        render();
      } else {
        stopAuto();
        render();
      }
    }, AUTO_DELAY_MS);
    render();
  }

  function jumpToResult() {
    stopAuto();
    goTo(built.steps.length - 1);
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    solved = false;
    answer.reset();
    render();
  }

  function loadProblem(nextProblem) {
    stopAuto();
    problem = nextProblem;
    built = buildSteps(problem);
    stepIndex = 0;
    solved = false;
    answer.input.max = String(maxHeight);
    answer.reset();
    render();
  }

  function randomize() {
    loadProblem(generateProblem(Math.random, { maxRows, maxCols, maxHeight }));
  }

  function applySettings() {
    const nextMaxRows = maxRowsField.input.valueAsNumber;
    const nextMaxCols = maxColsField.input.valueAsNumber;
    const nextMaxHeight = maxHeightField.input.valueAsNumber;

    const validRows =
      Number.isInteger(nextMaxRows) && nextMaxRows >= LIMITS.minRows && nextMaxRows <= LIMITS.maxRows;
    const validCols =
      Number.isInteger(nextMaxCols) && nextMaxCols >= LIMITS.minCols && nextMaxCols <= LIMITS.maxCols;
    const validHeight =
      Number.isInteger(nextMaxHeight) &&
      nextMaxHeight >= LIMITS.minHeight &&
      nextMaxHeight <= LIMITS.maxHeight;

    maxRowsField.input.setCustomValidity(
      validRows
        ? ""
        : t(`ใส่จำนวนแถว ${LIMITS.minRows}–${LIMITS.maxRows}`, `Enter ${LIMITS.minRows}–${LIMITS.maxRows} rows.`),
    );
    maxColsField.input.setCustomValidity(
      validCols
        ? ""
        : t(`ใส่จำนวนคอลัมน์ ${LIMITS.minCols}–${LIMITS.maxCols}`, `Enter ${LIMITS.minCols}–${LIMITS.maxCols} columns.`),
    );
    maxHeightField.input.setCustomValidity(
      validHeight
        ? ""
        : t(`ใส่ค่าความสูง ${LIMITS.minHeight}–${LIMITS.maxHeight}`, `Enter a height from ${LIMITS.minHeight} to ${LIMITS.maxHeight}.`),
    );

    if (
      !maxRowsField.input.reportValidity() ||
      !maxColsField.input.reportValidity() ||
      !maxHeightField.input.reportValidity()
    ) {
      return;
    }

    maxRows = nextMaxRows;
    maxCols = nextMaxCols;
    maxHeight = nextMaxHeight;
    loadProblem(generateProblem(Math.random, { maxRows, maxCols, maxHeight }));
  }

  [maxRowsField.input, maxColsField.input, maxHeightField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
  });

  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(() => {
      if (!shell.main.isConnected) {
        resizeObserver.disconnect();
        return;
      }
      scheduleOverlay(built.steps[stepIndex]);
    });
    resizeObserver.observe(gridWrap);
  } else {
    window.addEventListener("resize", () => scheduleOverlay(built.steps[stepIndex]), { passive: true });
  }

  const onKeyDown = (event) => {
    if (!shell.main.isConnected) {
      window.removeEventListener("keydown", onKeyDown);
      resizeObserver?.disconnect();
      stopAuto();
      return;
    }
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      if (stepIndex < built.steps.length - 1) {
        stopAuto();
        goTo(stepIndex + 1);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (stepIndex > 0) {
        stopAuto();
        goTo(stepIndex - 1);
      }
    }
  };
  window.addEventListener("keydown", onKeyDown);

  render();
}
