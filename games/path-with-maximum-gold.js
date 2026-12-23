import {
  actionButton,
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
} from "./shared.js";
import {
  DEFAULT_GRID,
  DEFAULT_MAX_COLS,
  DEFAULT_MAX_GOLD,
  DEFAULT_MAX_ROWS,
  MAX_DIM,
  MAX_GOLD_CAP,
  MIN_DIM,
  MIN_MAX_GOLD,
  buildWalkthrough,
  cellKey,
  cloneGrid,
  createRandomGoldGridInBounds,
  findMaximumPath,
} from "./path-with-maximum-gold-core.js";

export { findMaximumPath };

const AUTO_DELAY_MS = 850;
const SVG_NS = "http://www.w3.org/2000/svg";

function formatCoord(row, col) {
  return `(${row}, ${col})`;
}

function formatPathValues(grid, path) {
  if (!path.length) return "—";
  return path.map(([r, c]) => String(grid[r][c])).join(" → ");
}

function formatPathEquation(grid, path, total) {
  if (!path.length) return "0";
  return `${path.map(([r, c]) => grid[r][c]).join(" + ")} = ${total}`;
}

function neighborStateMeta(neighbor) {
  switch (neighbor.state) {
    case "trying":
      return {
        cls: "is-trying",
        badge: t("จะลอง", "Next"),
        detail: t(`ทอง ${neighbor.gold}`, `${neighbor.gold} gold`),
      };
    case "queued":
      return {
        cls: "is-queued",
        badge: t("รอคิว", "Queued"),
        detail: t(`ทอง ${neighbor.gold}`, `${neighbor.gold} gold`),
      };
    case "done":
      return {
        cls: "is-done",
        badge: t("ลองแล้ว ✓", "Done ✓"),
        detail: t(`ทอง ${neighbor.gold}`, `${neighbor.gold} gold`),
      };
    case "visited":
      return {
        cls: "is-visited",
        badge: t("เดินแล้ว", "Visited"),
        detail: t("ห้ามเดินซ้ำ", "skip"),
      };
    case "empty":
      return {
        cls: "is-empty",
        badge: t("ช่องว่าง 0", "Empty 0"),
        detail: t("เดินไม่ได้", "blocked"),
      };
    default:
      return {
        cls: "is-out",
        badge: t("นอกขอบ", "Out"),
        detail: t("ข้าม", "skip"),
      };
  }
}

function describeStep(grid, step, walkthrough) {
  if (step.kind === "intro") {
    return {
      kicker: t("เริ่มต้น", "Ready"),
      kickerClass: "is-intro",
      title: t(
        `สำรวจ ${walkthrough.goldCells.length} จุดเริ่มที่มีทองด้วย DFS + Backtracking`,
        `Explore all ${walkthrough.goldCells.length} gold starts with DFS + Backtracking`,
      ),
      body: t(
        "เราจะเริ่มเดินจากช่องทองทุกช่องทีละจุด เก็บทองและทำเครื่องหมายว่าเดินแล้ว (temp = 0) เพื่อไม่เดินซ้ำ พอไปต่อไม่ได้จะย้อนกลับ (backtrack) เพื่อลองทางอื่น",
        "We try starting from every gold cell, collect its gold, and temporarily mark it as 0 so it cannot be revisited. When a branch ends, we backtrack and restore it to explore other paths.",
      ),
      math: t(
        `จุดเริ่มทั้งหมด = ${walkthrough.goldCells.length} ช่อง · best = 0 · กด "ขั้นถัดไป" หรือคลิกช่องทองเพื่อกระโดด`,
        `Starts to try = ${walkthrough.goldCells.length} cells · best = 0 · press Next step or click any gold cell`,
      ),
    };
  }

  if (step.kind === "start") {
    const [r, c] = step.current;
    const gold = grid[r][c];
    const extraBest = step.isNewBest
      ? t(" · ทำลายสถิติใหม่!", " · New best!")
      : "";
    return {
      kicker: step.isNewBest
        ? t("เลือกจุดเริ่ม · สถิติใหม่ ★", "Start · New best ★")
        : t(`จุดเริ่มที่ ${step.startIndex + 1}/${step.totalStarts}`, `Start ${step.startIndex + 1}/${step.totalStarts}`),
      kickerClass: step.isNewBest ? "is-best" : "is-start",
      title: t(
        `เริ่มเดินที่ช่อง ${formatCoord(r, c)} (ทอง ${gold})${extraBest}`,
        `Start DFS at ${formatCoord(r, c)} (${gold} gold)${extraBest}`,
      ),
      body: t(
        `เก็บทอง ${gold} และตั้งค่าช่องนี้ชั่วคราวเป็น 0 เพื่อกันเดินวนกลับ จากนั้นตรวจเพื่อนบ้านทั้ง 4 ทิศ`,
        `Collect ${gold} gold and mark this cell temporarily as 0 to avoid revisiting it, then inspect its 4 neighbors.`,
      ),
      math: step.isNewBest
        ? `sum = ${gold} > best (${step.prevSum}) → best = ${step.bestTotal}`
        : `sum = ${gold} · best = ${step.bestTotal}`,
    };
  }

  if (step.kind === "visit") {
    const [r, c] = step.current;
    const [fr, fc] = step.from;
    const dirLabel = t(step.direction.th, step.direction.en);
    const gold = grid[r][c];
    return {
      kicker: step.isNewBest
        ? t(`เดิน${dirLabel} ${step.direction.arrow} · สถิติใหม่ ★`, `Move ${dirLabel} ${step.direction.arrow} · New best ★`)
        : t(`เดิน${dirLabel} ${step.direction.arrow}`, `Move ${dirLabel} ${step.direction.arrow}`),
      kickerClass: step.isNewBest ? "is-best" : "is-visit",
      title: t(
        `เดินจาก ${formatCoord(fr, fc)} ไป ${formatCoord(r, c)} (+${gold} ทอง)`,
        `Move from ${formatCoord(fr, fc)} to ${formatCoord(r, c)} (+${gold} gold)`,
      ),
      body: step.isNewBest
        ? t(
            `รวมทองได้ ${step.currentSum} ซึ่งมากกว่าสถิติเดิม! อัปเดตเส้นทางที่ดีที่สุดทันที แล้วลองเดินต่อจากช่องนี้`,
            `Total gold reaches ${step.currentSum}, beating the previous record! Update the best path and keep exploring.`,
          )
        : t(
            `บวกทอง ${gold} เข้ากับผลรวมเดิม และทำเครื่องหมายช่องนี้ว่าเดินแล้ว จากนั้นตรวจทิศทางรอบตัวต่อ`,
            `Add ${gold} gold to the running total, mark this cell visited, and inspect its neighbors next.`,
          ),
      math: step.isNewBest
        ? `${step.prevSum} + ${gold} = ${step.currentSum} > best → best = ${step.bestTotal}`
        : `${step.prevSum} + ${gold} = ${step.currentSum} · best = ${step.bestTotal}`,
    };
  }

  if (step.kind === "backtrack") {
    const [br, bc] = step.backtrackCell;
    const restored = step.restoredGold;
    const parentText = step.current
      ? t(
          `ย้อนกลับไปที่ ${formatCoord(step.current[0], step.current[1])}`,
          `return to ${formatCoord(step.current[0], step.current[1])}`,
        )
      : t("จบการค้นหาจากจุดเริ่มนี้", "finish this starting cell");
    return {
      kicker: t("ย้อนกลับ ↩ (Backtrack)", "Backtrack ↩"),
      kickerClass: "is-backtrack",
      title: t(
        `ออกจากช่อง ${formatCoord(br, bc)} และคืนค่าทอง ${restored}`,
        `Pop ${formatCoord(br, bc)} and restore ${restored} gold`,
      ),
      body: step.current
        ? t(
            `สำรวจครบทุกทางจาก ${formatCoord(br, bc)} แล้ว จึงถอดออกจากเส้นทาง คืนค่าทอง ${restored} เพื่อให้เส้นทางอื่นใช้ได้ แล้ว${parentText}`,
            `All branches from ${formatCoord(br, bc)} are done. Pop it, restore ${restored} gold for future paths, and ${parentText}.`,
          )
        : t(
            `สำรวจครบทุกเส้นทางที่เริ่มจาก ${formatCoord(br, bc)} แล้ว คืนค่าทอง ${restored} และเตรียมเริ่มจุดถัดไป`,
            `All paths starting at ${formatCoord(br, bc)} are complete. Restore ${restored} gold and prepare the next start.`,
          ),
      math: `${step.prevSum} − ${restored} = ${step.currentSum} · restore grid[${br}][${bc}] = ${restored}`,
    };
  }

  // done
  const truncatedNote = walkthrough.truncated
    ? t(" (ย่อขั้นตอนบางส่วน แต่คำตอบสุดท้ายคำนวณครบ 100%)", " (some intermediate steps were capped; final answer is exact)")
    : "";
  return {
    kicker: t("สรุปผลลัพธ์ ★", "Finished ★"),
    kickerClass: "is-done",
    title: t(
      `ทองสูงสุดที่เก็บได้คือ ${walkthrough.bestTotal} ทอง`,
      `Maximum gold collected is ${walkthrough.bestTotal}`,
    ),
    body: t(
      `ลองครบทั้ง ${walkthrough.goldCells.length} จุดเริ่มแล้ว เส้นทางที่ดีที่สุดคือ ${formatPathValues(grid, walkthrough.bestPath)}${truncatedNote}`,
      `Checked all ${walkthrough.goldCells.length} starting cells. The optimal path is ${formatPathValues(grid, walkthrough.bestPath)}${truncatedNote}.`,
    ),
    math: `${formatPathEquation(grid, walkthrough.bestPath, walkthrough.bestTotal)}`,
  };
}

function makeStatCard(label, initialValue = "0", modClass = "") {
  const card = element("div", `pgm-stat${modClass ? ` ${modClass}` : ""}`);
  const labelEl = element("span", "pgm-stat-label", label);
  const valueEl = element("strong", "pgm-stat-value", initialValue);
  card.append(labelEl, valueEl);
  return { card, labelEl, valueEl };
}

function makeLegendItem(swatchClass, label) {
  const item = element("span", "pgm-legend-item");
  item.append(element("i", `pgm-legend-swatch ${swatchClass}`), document.createTextNode(label));
  return item;
}

function createArrowSvg() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.classList.add("pgm-path-svg");
  svg.setAttribute("aria-hidden", "true");

  const defs = document.createElementNS(SVG_NS, "defs");

  const addMarker = (id, fill) => {
    const marker = document.createElementNS(SVG_NS, "marker");
    marker.setAttribute("id", id);
    marker.setAttribute("viewBox", "0 0 10 10");
    marker.setAttribute("refX", "7.5");
    marker.setAttribute("refY", "5");
    marker.setAttribute("markerWidth", "6");
    marker.setAttribute("markerHeight", "6");
    marker.setAttribute("orient", "auto-start-reverse");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M 0 1 L 9 5 L 0 9 z");
    path.setAttribute("fill", fill);
    marker.append(path);
    defs.append(marker);
  };

  addMarker("pgm-arrow-active", "#355d3d");
  addMarker("pgm-arrow-best", "#c47c18");
  svg.append(defs);
  return svg;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Path with Maximum Gold", "Path with Maximum Gold"),
    description: t(
      "ตามรอย DFS + Backtracking ทีละขั้น: ลองเริ่มจากทุกช่องทอง เดิน 4 ทิศโดยไม่เดินซ้ำช่อง และย้อนกลับเพื่อหาเส้นทางที่เก็บทองได้มากที่สุด",
      "Trace DFS + Backtracking step by step: try every gold start, move in 4 directions without revisiting, and backtrack to find the maximum-gold path.",
    ),
  });

  let rows = DEFAULT_GRID.length;
  let cols = DEFAULT_GRID[0].length;
  let maxRows = DEFAULT_MAX_ROWS;
  let maxCols = DEFAULT_MAX_COLS;
  let maxGold = DEFAULT_MAX_GOLD;
  let grid = cloneGrid(DEFAULT_GRID);
  let walkthrough = buildWalkthrough(grid);
  let stepIndex = 0;
  let autoTimer = null;

  // --- Board DOM ---
  const board = element("div", "pgm-board");

  // Progress & Step Card
  const stepCard = element("section", "pgm-step-card");
  const progressTrack = element("div", "pgm-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "pgm-progress-fill");
  progressTrack.append(progressFill);

  const stepHead = element("div", "pgm-step-head");
  const stepKicker = element("span", "pgm-step-kicker", "");
  const stepCounter = element("span", "pgm-step-counter", "");
  stepHead.append(stepKicker, stepCounter);

  const stepTitle = element("h3", "pgm-step-title", "");
  const stepBody = element("p", "pgm-step-body", "");
  const stepMath = element("div", "pgm-math", "");
  stepCard.append(progressTrack, stepHead, stepTitle, stepBody, stepMath);

  // Metrics strip
  const statsRow = element("div", "pgm-stats");
  const statCurrent = makeStatCard(t("ทองปัจจุบัน", "Current gold"), "0");
  const statBest = makeStatCard(t("ค่าสูงสุด (Best)", "Best gold"), "0", "is-best");
  const statStart = makeStatCard(t("จุดเริ่มที่ลอง", "Start tried"), "0 / 0");
  const statStep = makeStatCard(t("ขั้นที่", "Step"), "1 / 1");
  statsRow.append(statCurrent.card, statBest.card, statStart.card, statStep.card);

  // Legend + Grid Stage
  const stageCard = element("section", "pgm-stage-card");
  const stageMeta = element("p", "pgm-stage-meta", "");
  const legend = element("div", "pgm-legend");
  const gridScroll = element("div", "pgm-grid-scroll");
  const gridFrame = element("div", "pgm-grid-frame");
  const gridView = element("div", "pgm-grid");
  const arrowSvg = createArrowSvg();
  gridFrame.append(gridView, arrowSvg);
  gridScroll.append(gridFrame);
  const gridHint = element("p", "pgm-grid-hint", t(
    "เคล็ดลับ: คลิกที่ช่องทองใดก็ได้บนกระดานเพื่อกระโดดไปดูรอบที่เริ่มจากช่องนั้น",
    "Tip: click any gold cell on the board to jump straight to the DFS starting there.",
  ));
  stageCard.append(stageMeta, legend, gridScroll, gridHint);

  // Live Inspector (2 columns: Path stack + 4-direction compass)
  const inspector = element("div", "pgm-inspector");
  const stackCard = element("section", "pgm-subcard");
  const stackHeading = element("h4", "pgm-subcard-title", t("เส้นทางปัจจุบัน (DFS Stack)", "Current path (DFS Stack)"));
  const stackChain = element("div", "pgm-stack-chain");
  const stackNote = element("p", "pgm-subcard-note", "");
  stackCard.append(stackHeading, stackChain, stackNote);

  const compassCard = element("section", "pgm-subcard");
  const compassHeading = element("h4", "pgm-subcard-title", t("ตรวจ 4 ทิศทางรอบช่องปัจจุบัน", "4-direction neighbor check"));
  const compassGrid = element("div", "pgm-compass");
  compassCard.append(compassHeading, compassGrid);
  inspector.append(stackCard, compassCard);

  // Best Path Bar
  const bestBar = element("div", "pgm-best-bar");
  const bestBarLabel = element("span", "pgm-best-bar-label", t("เส้นทางดีที่สุดตอนนี้", "Best path so far"));
  const bestBarValue = element("strong", "pgm-best-bar-value", "—");
  bestBar.append(bestBarLabel, bestBarValue);

  board.append(stepCard, statsRow, stageCard, inspector, bestBar);
  shell.board.append(board);

  // --- Standard Step-by-Step Controls in shell.actions (UX_UI_STANDARD.md §3.1) ---
  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");

  shell.actions.append(
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomButton,
  );

  // --- Sidebar Panels (UX_UI_STANDARD.md §1 & §4) ---
  const howPanel = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("ลองทุกจุดเริ่ม แล้วถอยกลับเมื่อสุดทาง", "Try every start, backtrack at dead ends"),
    t(
      "โจทย์นี้เลือกจุดเริ่มตรงไหนก็ได้และห้ามเดินซ้ำช่อง จึงต้องลองเริ่มจากช่องทองทุกช่องด้วย DFS + Backtracking",
      "You may start on any gold cell and visit each cell at most once, so DFS + Backtracking explores from every gold cell.",
    ),
  );
  const howList = element("ol", "pgm-how-list");
  howList.append(
    element("li", "", t("เลือกช่องทองหนึ่งช่องเป็นจุดเริ่ม แล้วเก็บทองเข้าผลรวม", "Pick a gold cell as the start and add its value")),
    element("li", "", t("ตั้งค่าช่องนั้นชั่วคราวเป็น 0 แล้วลองเดินขวา ลง ซ้าย ขึ้น", "Temporarily mark it 0, then explore right, down, left, up")),
    element("li", "", t("เมื่อหมดทางเดิน ถอยกลับ (backtrack) และคืนค่าทองให้ช่องเดิม", "When done, backtrack and restore its gold value")),
  );
  howPanel.append(howList);

  const startsPanel = sidePanel(
    shell.sidebar,
    t("แต่ละจุดเริ่ม", "Starting cells"),
    t("ผลรวมสูงสุดจากแต่ละช่อง", "Best gold per start"),
    t(
      "คลิกจุดเริ่มเพื่อกระโดดไปยังขั้นที่เริ่มสำรวจช่องนั้น",
      "Click any starting cell to jump directly to its first step.",
    ),
  );
  const startsList = element("div", "pgm-starts-list");
  startsPanel.append(startsList);

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานขนาดกระดาน", "Set board ceilings"),
  );
  const rowsField = labelledInput(t(`เพดานแถว (${MIN_DIM}–${MAX_DIM})`, `Max rows (${MIN_DIM}–${MAX_DIM})`), {
    type: "number",
    value: maxRows,
    min: MIN_DIM,
    max: MAX_DIM,
    step: 1,
  });
  const colsField = labelledInput(t(`เพดานคอลัมน์ (${MIN_DIM}–${MAX_DIM})`, `Max columns (${MIN_DIM}–${MAX_DIM})`), {
    type: "number",
    value: maxCols,
    min: MIN_DIM,
    max: MAX_DIM,
    step: 1,
  });
  const goldField = labelledInput(t(`เพดานค่าทอง (${MIN_MAX_GOLD}–${MAX_GOLD_CAP})`, `Max gold value (${MIN_MAX_GOLD}–${MAX_GOLD_CAP})`), {
    type: "number",
    value: maxGold,
    min: MIN_MAX_GOLD,
    max: MAX_GOLD_CAP,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ค่าที่กรอกคือเพดานสูงสุด: ระบบจะสุ่มแถวและคอลัมน์ตั้งแต่ ${MIN_DIM} ถึงเพดาน และสุ่มทองตั้งแต่ ${MIN_MAX_GOLD} ถึงเพดาน (จำกัดช่องทองไม่เกิน 7 ช่องเพื่อให้ไล่ดูทีละขั้นได้ง่าย)`,
      `Values are upper bounds: rows and columns randomize from ${MIN_DIM} to the ceiling, and gold values from ${MIN_MAX_GOLD} to the ceiling (gold cells capped at 7 for clear step-by-step tracing).`,
    ),
  );
  const applySettingsBtn = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    applySettings,
    "button-outline",
  );
  settings.append(
    rowsField.label,
    colsField.label,
    goldField.label,
    settingsHint,
    applySettingsBtn,
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("DFS + Backtracking", "DFS + Backtracking"),
    t(
      "ให้ k คือจำนวนช่องที่มีทอง และทุกช่องที่เดินต่อได้มีทางแยกไม่เกิน 3 ทาง (ห้ามย้อนกลับช่องที่เพิ่งมา)",
      "Let k be the number of gold cells; after the first step, each move branches at most 3 ways.",
    ),
    [
      [t("เวลา", "Time"), "O(k · 3ᵏ)", t("ลองเริ่ม k จุด และแตกทางไม่เกิน 3 ทางต่อขั้น", "Start from k cells with ≤3 branches each step")],
      [t("พื้นที่", "Space"), "O(k)", t("ความลึกสูงสุดของ recursion stack", "Maximum recursion stack depth")],
    ],
  );

  // --- Rendering helpers ---
  function renderLegend() {
    legend.replaceChildren(
      makeLegendItem("pgm-legend-swatch--gold", t("ช่องทอง", "Gold")),
      makeLegendItem("pgm-legend-swatch--empty", t("ว่าง (0)", "Empty (0)")),
      makeLegendItem("pgm-legend-swatch--path", t("อยู่ในเส้นทาง (temp=0)", "On path (temp=0)")),
      makeLegendItem("pgm-legend-swatch--current", t("กำลังทำงาน", "Active")),
      makeLegendItem("pgm-legend-swatch--backtrack", t("ย้อนกลับ ↩", "Backtrack ↩")),
      makeLegendItem("pgm-legend-swatch--best", t("ดีที่สุด ★", "Best ★")),
    );
  }

  function buildCellNode(r, c, gold, state) {
    const {
      pathIndex,
      bestSet,
      currentKey,
      backtrackKey,
      nextKey,
      isDone,
      isIntro,
      isNewBest,
    } = state;

    const key = cellKey(r, c);
    const pIdx = pathIndex.get(key);
    const onActivePath = pIdx !== undefined && !isDone;
    const onBestPath = bestSet.has(key);
    const isCurrent = key === currentKey && !isDone;
    const isBacktrack = key === backtrackKey;
    const isNext = key === nextKey;
    const showBestOrder = isDone && onBestPath;
    const bestOrderIdx = showBestOrder
      ? walkthrough.bestPath.findIndex(([br, bc]) => br === r && bc === c)
      : -1;

    const classes = ["pgm-cell", gold > 0 ? "pgm-cell--gold" : "pgm-cell--empty"];
    if (onActivePath) classes.push("is-path");
    if (isCurrent) classes.push("is-current");
    if (isBacktrack) classes.push("is-backtrack");
    if (isNext && !onActivePath && !isBacktrack) classes.push("is-next");
    if ((isDone && onBestPath) || (isNewBest && onActivePath)) classes.push("is-best");
    if (isIntro && gold > 0) classes.push("is-startable");

    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = classes.join(" ");
    cell.dataset.cellKey = key;

    const startTargetStep = walkthrough.startStepIndices.get(key);
    const clickable = gold > 0 && startTargetStep !== undefined;
    cell.disabled = !clickable;
    if (clickable) {
      cell.addEventListener("click", () => {
        stopAuto();
        goTo(startTargetStep);
      });
    }

    const coord = element("span", "pgm-cell-coord", `${r},${c}`);
    const val = element("span", "pgm-cell-val", gold > 0 ? String(gold) : "0");
    cell.title = t(`(${r}, ${c}) · ทอง ${gold}`, `(${r}, ${c}) · ${gold} gold`);
    cell.append(coord, val);

    if (onActivePath) {
      const badge = element("span", "pgm-cell-badge", String(pIdx + 1));
      const tempTag = element("span", "pgm-cell-temp", "temp 0");
      cell.append(badge, tempTag);
    } else if (showBestOrder) {
      const badge = element("span", "pgm-cell-badge is-best", `${bestOrderIdx + 1}★`);
      cell.append(badge);
    } else if (isBacktrack) {
      const badge = element("span", "pgm-cell-badge is-backtrack", "↩");
      const tempTag = element("span", "pgm-cell-temp is-restored", t(`คืน ${gold}`, `+${gold}`));
      cell.append(badge, tempTag);
    } else if (isNext) {
      cell.append(element("span", "pgm-cell-temp is-next", t("ถัดไป", "next")));
    }

    cell.setAttribute(
      "aria-label",
      gold > 0
        ? t(
            `แถว ${r} คอลัมน์ ${c} ทอง ${gold}` +
              (onActivePath ? ` อยู่ในเส้นทางลำดับ ${pIdx + 1}` : "") +
              (showBestOrder ? ` อยู่ในเส้นทางที่ดีที่สุดลำดับ ${bestOrderIdx + 1}` : "") +
              (isBacktrack ? " กำลังย้อนกลับและคืนค่าทอง" : "") +
              " คลิกเพื่อกระโดดไปยังจุดเริ่มนี้",
            `Row ${r}, column ${c}, ${gold} gold` +
              (onActivePath ? `, on path at step ${pIdx + 1}` : "") +
              (showBestOrder ? `, on optimal path at step ${bestOrderIdx + 1}` : "") +
              (isBacktrack ? ", backtracking and restoring gold" : "") +
              ". Click to jump to this start.",
          )
        : t(`แถว ${r} คอลัมน์ ${c} ช่องว่าง 0`, `Row ${r}, column ${c}, empty cell 0`),
    );

    return cell;
  }

  function drawPathArrows(path, isBest) {
    // Remove previous lines, keep <defs>.
    arrowSvg.querySelectorAll("line").forEach((node) => node.remove());
    if (!path || path.length < 2) return;

    const frameRect = gridFrame.getBoundingClientRect();
    if (frameRect.width === 0 || frameRect.height === 0) return;

    arrowSvg.setAttribute("viewBox", `0 0 ${frameRect.width} ${frameRect.height}`);
    arrowSvg.setAttribute("width", String(frameRect.width));
    arrowSvg.setAttribute("height", String(frameRect.height));

    const centers = path.map(([r, c]) => {
      const node = gridView.querySelector(`[data-cell-key="${cellKey(r, c)}"]`);
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2 - frameRect.left,
        y: rect.top + rect.height / 2 - frameRect.top,
        r: Math.min(rect.width, rect.height) * 0.28,
      };
    });

    for (let i = 0; i < centers.length - 1; i += 1) {
      const a = centers[i];
      const b = centers[i + 1];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) continue;
      const ux = dx / dist;
      const uy = dy / dist;

      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", String(a.x + ux * a.r));
      line.setAttribute("y1", String(a.y + uy * a.r));
      line.setAttribute("x2", String(b.x - ux * (b.r + 3)));
      line.setAttribute("y2", String(b.y - uy * (b.r + 3)));
      line.setAttribute("class", isBest ? "pgm-arrow-line is-best" : "pgm-arrow-line");
      line.setAttribute("marker-end", isBest ? "url(#pgm-arrow-best)" : "url(#pgm-arrow-active)");
      arrowSvg.append(line);
    }
  }

  function renderStack(step) {
    const activePath = step.kind === "done" ? walkthrough.bestPath : step.path;
    const activeSum = step.kind === "done" ? walkthrough.bestTotal : step.currentSum;

    stackChain.replaceChildren();
    if (activePath.length === 0 && !step.backtrackCell) {
      stackChain.append(
        element("span", "pgm-empty-chip", t("ยังว่าง — รอเลือกจุดเริ่ม", "Empty — waiting for a start")),
      );
      stackNote.textContent = t(
        "เมื่อเข้าช่องทอง ช่องนั้นจะถูก push ลงบนเส้นทางและตั้งเป็น temp = 0",
        "When visiting a gold cell, it is pushed onto the path and marked temp = 0.",
      );
      return;
    }

    activePath.forEach(([r, c], idx) => {
      if (idx > 0) {
        stackChain.append(element("span", "pgm-stack-arrow", "→"));
      }
      const isHead = idx === activePath.length - 1;
      const pill = element(
        "span",
        `pgm-stack-pill${step.kind === "done" || step.isNewBest ? " is-best" : isHead ? " is-head" : ""}`,
      );
      pill.append(
        element("strong", "", String(grid[r][c])),
        element("small", "", `(${r},${c})`),
      );
      stackChain.append(pill);
    });

    if (step.kind === "backtrack" && step.backtrackCell) {
      const [br, bc] = step.backtrackCell;
      if (activePath.length > 0) {
        stackChain.append(element("span", "pgm-stack-arrow is-backtrack", "↩"));
      }
      const popped = element("span", "pgm-stack-pill is-popped");
      popped.append(
        element("strong", "", String(step.restoredGold)),
        element("small", "", `(${br},${bc})`),
      );
      stackChain.append(popped);
    }

    stackChain.append(element("span", "pgm-stack-eq", `= ${activeSum}`));
    stackNote.textContent = step.kind === "backtrack"
      ? t(
          `ถอด (${step.backtrackCell[0]},${step.backtrackCell[1]}) ออกแล้วคืนค่า ${step.restoredGold} กลับเข้ากระดาน`,
          `Popped (${step.backtrackCell[0]},${step.backtrackCell[1]}) and restored ${step.restoredGold} to the grid.`,
        )
      : step.kind === "done"
        ? t("เส้นทางที่ดีที่สุดจากการค้นหาทั้งหมด", "Optimal path across all starting cells.")
        : t(
            `ความลึกปัจจุบัน (recursion depth) = ${activePath.length}`,
            `Current recursion depth = ${activePath.length}`,
          );
  }

  function renderCompass(step) {
    compassGrid.replaceChildren();
    if (step.kind === "intro") {
      compassGrid.append(
        element("p", "pgm-empty-chip", t("กดขั้นถัดไปเพื่อตรวจทิศทางทั้ง 4 ของจุดเริ่มแรก", "Press Next step to check the 4 directions from the first start.")),
      );
      return;
    }
    if (step.kind === "done") {
      compassGrid.append(
        element("p", "pgm-empty-chip", t("สำรวจครบทุกทิศทางของทุกจุดเริ่มแล้ว", "Finished checking all directions from every start.")),
      );
      return;
    }
    if (!step.current || step.neighbors.length === 0) {
      compassGrid.append(
        element("p", "pgm-empty-chip", t("จบสาขานี้แล้ว เตรียมไปยังจุดเริ่มถัดไป", "Finished this start; moving to the next one.")),
      );
      return;
    }

    for (const neighbor of step.neighbors) {
      const meta = neighborStateMeta(neighbor);
      const item = element("div", `pgm-dir-chip ${meta.cls}`);
      item.append(
        element("span", "pgm-dir-arrow", neighbor.arrow),
        element("span", "pgm-dir-name", t(neighbor.th, neighbor.en)),
        element("strong", "pgm-dir-badge", meta.badge),
        element("small", "pgm-dir-detail", meta.detail),
      );
      compassGrid.append(item);
    }
  }

  function renderStartsSidebar(step) {
    startsList.replaceChildren();
    step.startResults.forEach((entry, idx) => {
      const key = cellKey(entry.row, entry.col);
      const jumpIdx = walkthrough.startStepIndices.get(key);
      const isActive = step.startIndex === idx && step.kind !== "done" && step.kind !== "intro";
      const isWinner = walkthrough.bestTotal > 0 && entry.best === step.bestTotal && entry.status !== "pending";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pgm-start-item${isActive ? " is-active" : ""}${isWinner && step.kind === "done" ? " is-winner" : ""}`;
      btn.disabled = jumpIdx === undefined;
      if (jumpIdx !== undefined) {
        btn.addEventListener("click", () => {
          stopAuto();
          goTo(jumpIdx);
        });
      }

      const left = element("span", "pgm-start-label", `(${entry.row},${entry.col}) · ${t("ทอง", "gold")} ${entry.gold}`);
      const statusText = entry.status === "pending"
        ? t("รอ", "wait")
        : entry.best > 0
          ? `${t("ดีสุด", "best")} ${entry.best}${isWinner && step.kind === "done" ? " ★" : ""}`
          : "0";
      const right = element("strong", "pgm-start-score", statusText);
      btn.append(left, right);
      startsList.append(btn);
    });
  }

  function render() {
    const step = walkthrough.steps[stepIndex];
    const totalSteps = walkthrough.steps.length;
    const isFirst = stepIndex === 0;
    const isLast = stepIndex === totalSteps - 1;
    const info = describeStep(grid, step, walkthrough);

    renderLegend();

    // Progress bar & header
    const pct = totalSteps > 1 ? ((stepIndex + 1) / totalSteps) * 100 : 100;
    progressFill.style.width = `${pct}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(totalSteps));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));

    stepKicker.className = `pgm-step-kicker ${info.kickerClass}`;
    stepKicker.textContent = info.kicker;
    stepCounter.textContent = t(`ขั้นที่ ${stepIndex + 1} / ${totalSteps}`, `Step ${stepIndex + 1} / ${totalSteps}`);
    stepTitle.textContent = info.title;
    stepBody.textContent = info.body;
    stepMath.textContent = info.math;

    // Metrics
    statCurrent.valueEl.textContent = String(step.kind === "done" ? walkthrough.bestTotal : step.currentSum);
    statBest.valueEl.textContent = String(step.bestTotal);
    statStart.valueEl.textContent = step.startIndex >= 0
      ? `${step.startIndex + 1} / ${step.totalStarts}`
      : `0 / ${step.totalStarts}`;
    statStep.valueEl.textContent = `${stepIndex + 1} / ${totalSteps}`;

    // Grid
    const maxDim = Math.max(rows, cols);
    const isCompact = maxDim >= 9;
    const isMedium = !isCompact && maxDim >= 6;
    stageMeta.textContent = t(
      `กระดานปัจจุบัน ${rows}×${cols} · เพดานการสุ่ม ≤ ${maxRows}×${maxCols} · ทอง ≤ ${maxGold}`,
      `Current board ${rows}×${cols} · random ceiling ≤ ${maxRows}×${maxCols} · gold ≤ ${maxGold}`,
    );
    gridFrame.classList.toggle("is-medium", isMedium);
    gridFrame.classList.toggle("is-compact", isCompact);
    gridView.classList.toggle("is-medium", isMedium);
    gridView.classList.toggle("is-compact", isCompact);
    gridView.style.setProperty("--pgm-cols", String(cols));
    const pathIndex = new Map(step.path.map(([r, c], i) => [cellKey(r, c), i]));
    const bestSet = new Set(step.bestPath.map(([r, c]) => cellKey(r, c)));
    const nextNeighbor = step.neighbors.find((n) => n.state === "trying");

    const cellState = {
      pathIndex,
      bestSet,
      currentKey: step.current ? cellKey(step.current[0], step.current[1]) : "",
      backtrackKey: step.backtrackCell ? cellKey(step.backtrackCell[0], step.backtrackCell[1]) : "",
      nextKey: nextNeighbor ? cellKey(nextNeighbor.nr, nextNeighbor.nc) : "",
      isDone: step.kind === "done",
      isIntro: step.kind === "intro",
      isNewBest: step.isNewBest,
    };

    const fragment = document.createDocumentFragment();
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        fragment.append(buildCellNode(r, c, grid[r][c], cellState));
      }
    }
    gridView.replaceChildren(fragment);

    // Draw SVG arrows after layout settles
    const arrowPath = step.kind === "done" ? walkthrough.bestPath : step.path;
    const useBestStyle = step.kind === "done" || step.isNewBest;
    requestAnimationFrame(() => drawPathArrows(arrowPath, useBestStyle));

    renderStack(step);
    renderCompass(step);
    renderStartsSidebar(step);

    // Best path bar
    bestBarValue.textContent = step.bestPath.length > 0
      ? formatPathEquation(grid, step.bestPath, step.bestTotal)
      : "—";

    // Status & feedback
    setStatus(shell, `${info.title} · ${info.math}`, step.kind === "done" ? "success" : "");
    if (step.kind === "done") {
      showFeedback(
        shell,
        "success",
        t(
          `สรุป: เส้นทางที่เก็บทองได้มากที่สุดคือ ${formatPathValues(grid, walkthrough.bestPath)} รวม ${walkthrough.bestTotal} ทอง`,
          `Summary: the best path is ${formatPathValues(grid, walkthrough.bestPath)} with ${walkthrough.bestTotal} gold total.`,
        ),
      );
    } else {
      clearFeedback(shell);
    }

    // Buttons (UX_UI_STANDARD.md §3.1)
    previousButton.disabled = isFirst;
    nextButton.disabled = isLast;
    resultButton.disabled = isLast;
    autoButton.disabled = isLast && !autoTimer;
    autoButton.textContent = autoTimer
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");
  }

  // --- Controls ---
  function stopAuto() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function goTo(index) {
    stepIndex = Math.max(0, Math.min(walkthrough.steps.length - 1, index));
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
    if (stepIndex >= walkthrough.steps.length - 1) return;
    autoTimer = setInterval(() => {
      if (stepIndex < walkthrough.steps.length - 1) {
        stepIndex += 1;
        if (stepIndex >= walkthrough.steps.length - 1) stopAuto();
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
    goTo(walkthrough.steps.length - 1);
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    render();
  }

  function loadGrid(nextGrid) {
    stopAuto();
    grid = cloneGrid(nextGrid);
    rows = grid.length;
    cols = grid[0].length;
    walkthrough = buildWalkthrough(grid);
    stepIndex = 0;
    render();
  }

  function randomize() {
    loadGrid(createRandomGoldGridInBounds(maxRows, maxCols, maxGold));
  }

  function applySettings() {
    const nextMaxRows = rowsField.input.valueAsNumber;
    const nextMaxCols = colsField.input.valueAsNumber;
    const nextMaxGold = goldField.input.valueAsNumber;

    const validRows = Number.isInteger(nextMaxRows) && nextMaxRows >= MIN_DIM && nextMaxRows <= MAX_DIM;
    const validCols = Number.isInteger(nextMaxCols) && nextMaxCols >= MIN_DIM && nextMaxCols <= MAX_DIM;
    const validGold = Number.isInteger(nextMaxGold) && nextMaxGold >= MIN_MAX_GOLD && nextMaxGold <= MAX_GOLD_CAP;

    rowsField.input.setCustomValidity(
      validRows ? "" : t(`ใส่เพดานแถว ${MIN_DIM}–${MAX_DIM}`, `Enter max rows ${MIN_DIM}–${MAX_DIM}.`),
    );
    colsField.input.setCustomValidity(
      validCols ? "" : t(`ใส่เพดานคอลัมน์ ${MIN_DIM}–${MAX_DIM}`, `Enter max columns ${MIN_DIM}–${MAX_DIM}.`),
    );
    goldField.input.setCustomValidity(
      validGold ? "" : t(`ใส่เพดานค่าทอง ${MIN_MAX_GOLD}–${MAX_GOLD_CAP}`, `Enter max gold ${MIN_MAX_GOLD}–${MAX_GOLD_CAP}.`),
    );

    if (!rowsField.input.reportValidity() || !colsField.input.reportValidity() || !goldField.input.reportValidity()) {
      return;
    }

    maxRows = nextMaxRows;
    maxCols = nextMaxCols;
    maxGold = nextMaxGold;
    randomize();
  }

  [rowsField.input, colsField.input, goldField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
  });

  // Keep SVG arrows aligned on resize
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => {
      if (!gridFrame.isConnected) {
        ro.disconnect();
        return;
      }
      const step = walkthrough.steps[stepIndex];
      drawPathArrows(step.kind === "done" ? walkthrough.bestPath : step.path, step.kind === "done" || step.isNewBest);
    });
    ro.observe(gridFrame);
  }

  // Keyboard stepping (ArrowLeft / ArrowRight)
  const onKeyDown = (event) => {
    if (!shell.main.isConnected) {
      window.removeEventListener("keydown", onKeyDown);
      stopAuto();
      return;
    }
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      if (stepIndex < walkthrough.steps.length - 1) nextStep();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (stepIndex > 0) previousStep();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  render();
}
