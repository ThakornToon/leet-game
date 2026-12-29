import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  gridDimensionsControl,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";
import {
  DEFAULT_MATRIX,
  MAX_COLS,
  MAX_HEIGHT,
  MAX_ROWS,
  MIN_COLS,
  MIN_HEIGHT,
  MIN_ROWS,
  buildPacificAtlanticSteps,
  generateRandomMatrix,
} from "./pacific-atlantic-water-flow-core.js";

const AUTO_DELAY_MS = 850;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("น้ำไหลสู่มหาสมุทรแปซิฟิกและแอตแลนติก", "Pacific Atlantic Water Flow"),
    description: t(
      "ดูการค้นหาแบบ BFS ทีละคลื่น: เริ่มจากขอบมหาสมุทร แล้วย้อนขึ้นไปยังช่องที่น้ำไหลลงมาถึงได้",
      "Watch BFS spread one wave at a time from each ocean’s edges, moving uphill in reverse to find where water can flow downhill.",
    ),
  });

  let rows = DEFAULT_MATRIX.length;
  let cols = DEFAULT_MATRIX[0].length;
  let matrix = DEFAULT_MATRIX.map((row) => [...row]);
  let steps = buildPacificAtlanticSteps(matrix);
  let stepIndex = 0;
  let autoTimer = null;
  let maxHeight = MAX_HEIGHT;

  const map = element("section", "pa-map");
  const oceanTop = element("p", "pa-ocean-label pa-ocean-top", t("มหาสมุทรแปซิฟิก · Pacific", "Pacific Ocean · Pacific"));
  const oceanLeft = element("p", "pa-ocean-label pa-ocean-left", t("แปซิฟิก", "Pacific"));
  const oceanRight = element("p", "pa-ocean-label pa-ocean-right", t("แอตแลนติก", "Atlantic"));
  const oceanBottom = element("p", "pa-ocean-label pa-ocean-bottom", t("มหาสมุทรแอตแลนติก · Atlantic", "Atlantic Ocean · Atlantic"));
  const board = element("div", "path-count-grid pa-grid");
  board.setAttribute("role", "grid");
  board.setAttribute("aria-label", t("แผนที่ความสูงและสถานะการไหล", "Height map and water-flow reachability"));
  const boardScroll = element("div", "matrix-scroll pa-board-scroll");
  boardScroll.style.gridArea = "board";
  boardScroll.append(board);
  map.append(oceanTop, oceanLeft, boardScroll, oceanRight, oceanBottom);

  const legend = element("div", "pa-legend");
  legend.append(
    legendItem("is-pacific", t("P · ถึงแปซิฟิก", "P · Pacific reached")),
    legendItem("is-atlantic", t("A · ถึงแอตแลนติก", "A · Atlantic reached")),
    legendItem("is-both", t("P + A · ถึงทั้งสองฝั่ง", "P + A · Both oceans")),
    legendItem("is-frontier", t("คลื่นปัจจุบัน", "Current wave")),
  );

  const stepCard = element("section", "pa-step-card");
  const progress = element("p", "pa-progress");
  const stepTitle = element("h3", "pa-step-title");
  const stepDescription = element("p", "pa-step-description");
  const stepStats = element("div", "pa-step-stats");
  const transitions = element("div", "pa-transitions");
  stepCard.append(progress, stepTitle, stepDescription, stepStats, transitions);

  const result = element("section", "pa-result");
  const resultTitle = element("h3", "", t("ผลลัพธ์", "Result"));
  const resultCells = element("p", "pa-result-cells");
  result.append(resultTitle, resultCells);
  result.hidden = true;

  shell.board.append(map, legend, stepCard, result);

  const previousButton = actionButton(t("ย้อนหนึ่งขั้น", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const restartButton = actionButton(t("เริ่มอธิบายใหม่", "Restart steps"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มแผนที่ใหม่", "Randomize map"), randomize, "button-secondary");
  shell.actions.append(previousButton, nextButton, autoButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Key idea"),
    t("ค้นหาย้อนจากมหาสมุทร", "Search backward from the oceans"),
    t(
      "น้ำไหลจากที่สูงลงต่ำ เราจึงเริ่มจากขอบมหาสมุทรแล้วย้อนขึ้นไปได้เฉพาะช่องที่สูงเท่ากันหรือสูงกว่า ช่องที่ถูกค้นพบจากทั้งสองฝั่งคือคำตอบ",
      "Water flows downhill, so search backward from each ocean and move only to equal-or-higher cells. Cells reached from both sides are the answer.",
    ),
  );

  gridDimensionsControl(shell.sidebar, {
    rows,
    cols,
    minRows: MIN_ROWS,
    maxRows: MAX_ROWS,
    minCols: MIN_COLS,
    maxCols: MAX_COLS,
    onApply: (nextRows, nextCols) => {
      rows = nextRows;
      cols = nextCols;
      randomize();
    },
  });

  const randomSettings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ช่วงความสูงของภูเขา", "Mountain height range"),
  );
  const maxHeightField = labelledInput(
    t(`ความสูงสูงสุด (${MIN_HEIGHT}–${MAX_HEIGHT})`, `Maximum height (${MIN_HEIGHT}–${MAX_HEIGHT})`),
    { type: "number", value: maxHeight, min: MIN_HEIGHT, max: MAX_HEIGHT, step: 1 },
  );
  const applyRandomSettings = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), () => {
    const value = maxHeightField.input.valueAsNumber;
    const valid = Number.isInteger(value) && value >= MIN_HEIGHT && value <= MAX_HEIGHT;
    maxHeightField.input.setCustomValidity(
      valid ? "" : t(`ใส่จำนวนเต็ม ${MIN_HEIGHT}–${MAX_HEIGHT}`, `Enter a whole number from ${MIN_HEIGHT} to ${MAX_HEIGHT}.`),
    );
    if (!maxHeightField.input.reportValidity()) return;
    maxHeight = value;
    randomize();
  }, "button-outline");
  randomSettings.append(
    maxHeightField.label,
    element(
      "p",
      "module-side-description setting-range",
      t("ปรับจำนวนแถว/คอลัมน์และความสูงสูงสุด แล้วสุ่มแผนที่ใหม่ได้", "Choose the row/column counts and maximum height, then generate a fresh map."),
    ),
    applyRandomSettings,
  );
  maxHeightField.input.addEventListener("input", () => maxHeightField.input.setCustomValidity(""));

  render();

  function legendItem(className, label) {
    const item = element("span", "pa-legend-item");
    item.append(element("span", `pa-legend-swatch ${className}`), document.createTextNode(label));
    return item;
  }

  function coordinate([row, col]) {
    return `[${row + 1}, ${col + 1}]`;
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return [
        t("เริ่มจากแผนที่ความสูง", "Start with the height map"),
        t("เราจะสำรวจจากขอบมหาสมุทรทั้งสองฝั่ง ไม่ได้เทน้ำจากทุกช่อง", "We will search inward from each ocean’s coast instead of starting from every cell."),
      ];
    }
    if (step.kind.endsWith("-init")) {
      const ocean = step.ocean === "pacific" ? "Pacific" : "Atlantic";
      return [
        t(`เริ่ม BFS จากขอบ ${ocean}`, `Start BFS at the ${ocean} coast`),
        t(
          `ช่องริมขอบ ${ocean} แตะมหาสมุทรอยู่แล้ว จึงเป็นจุดเริ่มต้นของคลื่น`,
          `Every border cell along the ${ocean} is already connected to that ocean, so these cells seed the search.`,
        ),
      ];
    }
    if (step.kind.endsWith("-wave")) {
      const ocean = step.ocean === "pacific" ? "Pacific" : "Atlantic";
      if (step.newlyReached.length === 0) {
        return [
          t(`คลื่น ${step.wave + 1}: ไม่มีช่องใหม่`, `Wave ${step.wave + 1}: no new cells`),
          t(
            `สำรวจเพื่อนบ้านครบแล้ว แต่ไม่มีช่องที่สูงเท่ากันหรือสูงกว่าให้ไปต่อ จบการค้นหาฝั่ง ${ocean}`,
            `No unvisited neighbor is high enough to continue, so the ${ocean} search has reached its limit.`,
          ),
        ];
      }
      return [
        t(`คลื่น ${step.wave + 1}: ขยายไป ${step.newlyReached.length} ช่อง`, `Wave ${step.wave + 1}: reach ${step.newlyReached.length} new cells`),
        t(
          `จากแนวคลื่นปัจจุบัน ลองขยับขึ้นเนินหรือระดับเดิมเท่านั้น; ช่องต่ำกว่าจะถูกกันไว้`,
          `From the current frontier, expand only to equal-or-higher neighbors; lower cells block the reverse search.`,
        ),
      ];
    }
    if (step.kind.endsWith("-complete")) {
      const ocean = step.ocean === "pacific" ? "Pacific" : "Atlantic";
      return [
        t(`ค้นหาฝั่ง ${ocean} เสร็จแล้ว`, `${ocean} search complete`),
        t(`${step.reached.length} ช่องเชื่อมถึงมหาสมุทรฝั่งนี้`, `${step.reached.length} cells can reach this ocean.`),
      ];
    }
    return [
      t("หาจุดที่ถึงได้จากทั้งสองฝั่ง", "Find cells reached from both sides"),
      t(
        `คำตอบมี ${step.both.length} ช่อง: แต่ละช่องเชื่อมถึงทั้ง Pacific และ Atlantic`,
        `${step.both.length} cells are reachable from both the Pacific and Atlantic.`,
      ),
    ];
  }

  function render() {
    const step = steps[stepIndex];
    const pacific = new Set(step.pacific.map(([row, col]) => `${row},${col}`));
    const atlantic = new Set(step.atlantic.map(([row, col]) => `${row},${col}`));
    const frontier = new Set(step.newlyReached.map(([row, col]) => `${row},${col}`));
    board.style.setProperty("--path-cols", cols);
    board.replaceChildren(...matrix.flatMap((row, rowIndex) => row.map((height, colIndex) => {
      const key = `${rowIndex},${colIndex}`;
      const isPacific = pacific.has(key);
      const isAtlantic = atlantic.has(key);
      const classes = ["pa-cell"];
      if (isPacific && isAtlantic) classes.push("is-both");
      else if (isPacific) classes.push("is-pacific");
      else if (isAtlantic) classes.push("is-atlantic");
      if (frontier.has(key)) classes.push("is-frontier");
      const cell = element("div", classes.join(" "));
      cell.setAttribute("role", "gridcell");
      cell.setAttribute(
        "aria-label",
        t(`แถว ${rowIndex + 1} คอลัมน์ ${colIndex + 1} ความสูง ${height}`, `Row ${rowIndex + 1}, column ${colIndex + 1}, height ${height}`),
      );
      cell.append(element("span", "pa-height", String(height)));
      const badges = element("span", "pa-cell-badges");
      if (isPacific) badges.append(element("span", "pa-cell-badge", "P"));
      if (isAtlantic) badges.append(element("span", "pa-cell-badge", "A"));
      if (!isPacific && !isAtlantic) badges.append(element("span", "pa-cell-badge pa-unreached", "·"));
      cell.append(badges);
      return cell;
    })));

    const [title, description] = stepCopy(step);
    progress.textContent = t(
      `ขั้นที่ ${stepIndex + 1} จาก ${steps.length}`,
      `Step ${stepIndex + 1} of ${steps.length}`,
    );
    stepTitle.textContent = title;
    stepDescription.textContent = description;
    stepStats.replaceChildren(
      stat(
        step.kind === "done" ? t("ถึงทั้งสองฝั่ง", "Both oceans") : t("ถึงฝั่งนี้แล้ว", "Reached this ocean"),
        step.kind === "done" ? step.both.length : step.reached.length,
      ),
      stat(t("ช่องใหม่", "New cells"), step.newlyReached.length),
      stat(t("ทางขึ้นถูกกัน", "Lower paths blocked"), step.blocked),
    );
    transitions.replaceChildren(element("p", "pa-transition-title", transitionTitle(step)));
    if (step.transitions.length) {
      const transitionList = element("ul", "pa-transition-list");
      for (const transition of step.transitions.slice(0, 8)) {
        transitionList.append(element(
          "li",
          "",
          `${coordinate(transition.from)} (${transition.fromHeight}) → ${coordinate(transition.to)} (${transition.toHeight})`,
        ));
      }
      if (step.transitions.length > 8) {
        transitionList.append(element("li", "pa-transition-more", t(
          `และอีก ${step.transitions.length - 8} ทาง`,
          `and ${step.transitions.length - 8} more transitions`,
        )));
      }
      transitions.append(transitionList);
    } else {
      transitions.append(element("p", "pa-no-transitions", t("ไม่มีการขยายไปช่องใหม่ในขั้นนี้", "No new transitions in this step.")));
    }

    result.hidden = step.kind !== "done";
    if (step.kind === "done") {
      resultCells.textContent = step.both.length
        ? step.both.map(coordinate).join(" · ")
        : t("ไม่มีช่องที่ถึงได้จากทั้งสองฝั่ง", "No cells are reachable from both oceans.");
      showFeedback(shell, "success", t(`พบ ${step.both.length} ช่องที่น้ำไหลถึงทั้งสองมหาสมุทร`, `${step.both.length} cells can flow to both oceans.`));
    } else {
      clearFeedback(shell);
    }

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    autoButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = autoTimer === null
      ? t("เล่นอัตโนมัติ", "Auto play")
      : t("หยุดอัตโนมัติ", "Stop auto");
    if (step.kind === "intro") {
      setStatus(shell, t("พร้อมเริ่มสำรวจจากขอบมหาสมุทร", "Ready to explore from the ocean coasts"));
    } else if (step.kind === "done") {
      setStatus(shell, t(`ค้นหาเสร็จแล้ว · พบ ${step.both.length} ช่อง`, `Search complete · ${step.both.length} cells found`), "success");
    } else if (step.kind.endsWith("-complete")) {
      setStatus(shell, t(
        `ค้นหาฝั่ง ${step.ocean === "pacific" ? "Pacific" : "Atlantic"} เสร็จแล้ว`,
        `${step.ocean === "pacific" ? "Pacific" : "Atlantic"} search complete`,
      ));
    } else {
      setStatus(shell, t(
        `กำลังสำรวจ ${step.ocean === "pacific" ? "Pacific" : "Atlantic"} · คลื่น ${step.wave + 1}`,
        `Exploring ${step.ocean === "pacific" ? "Pacific" : "Atlantic"} · wave ${step.wave + 1}`,
      ));
    }
  }

  function transitionTitle(step) {
    if (step.kind.endsWith("-wave") && step.transitions.length) {
      return t("การขยายคลื่น (ต้นทาง → ช่องใหม่)", "Wave expansion (source → new cell)");
    }
    return t("เส้นทางที่ตรวจ", "Transitions checked");
  }

  function stat(label, value) {
    const item = element("div", "pa-stat");
    item.append(element("span", "pa-stat-label", label), element("strong", "", String(value)));
    return item;
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function previousStep() {
    stopAuto();
    stepIndex = Math.max(0, stepIndex - 1);
    render();
  }

  function nextStep() {
    stopAuto();
    stepIndex = Math.min(steps.length - 1, stepIndex + 1);
    render();
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex === steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomize() {
    matrix = generateRandomMatrix({ rows, cols, maxHeight });
    steps = buildPacificAtlanticSteps(matrix);
    restart();
  }
}
