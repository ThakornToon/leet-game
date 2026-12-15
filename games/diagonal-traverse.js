import {
  MAX_COLS,
  MAX_ROWS,
  MAX_VALUE,
  MIN_VALUE,
  buildSteps,
  randomizeDiagonalTraverse,
} from "./diagonal-traverse-core.js?v=531";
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

const AUTO_DELAY_MS = 1400;
const DEFAULT_LIMITS = Object.freeze({ maxRows: 5, maxCols: 4, maxValue: 9999 });

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Diagonal Traverse", "Diagonal Traverse"),
    description: t(
      "เดินผ่านเมทริกซ์ตามแนวทแยงที่สลับทิศ ขึ้นบนและลงล่าง แล้วคืนค่าเป็นลำดับช่องทั้งหมด พร้อมการสุ่มขนาดเมทริกซ์และค่า",
      "Traverse a matrix in alternating diagonal order, up and down, and return the full cell sequence, with randomized matrix size and values.",
    ),
  });

  let limits = { ...DEFAULT_LIMITS };
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const instanceLabel = element("p", "dt-instance");

  const gridSection = element("section", "dt-panel");
  const gridLabel = element("p", "dt-panel-label", t("เมทริกซ์", "Matrix"));
  const gridHint = element(
    "p",
    "dt-panel-note",
    t("ช่องที่เคยเดินผ่านจะเป็นสีเขียวอ่อน ช่องของแนวทแยงขั้นนี้จะเป็นสีส้ม และช่องที่ยังไม่เดินจะยังอยู่ค่าเริ่มต้น", "Visited cells are pale green, the current diagonal is orange, and unvisited cells keep the default style."),
  );
  const grid = element("div", "dt-grid");
  gridSection.append(gridLabel, gridHint, grid);

  const logSection = element("section", "dt-panel");
  const logLabel = element("p", "dt-panel-label", t("ลำดับการเดิน", "Traversal order"));
  const logHint = element(
    "p",
    "dt-panel-note",
    t("แต่ละแถวคือช่องที่ถูกเอาไปตามลำดับ; แถวของแนวทแยงขั้นนี้ถูกไฮไลต์", "Each row is a cell in traversal order; the rows of the current diagonal are highlighted."),
  );
  const logScroll = element("div", "dt-log-scroll");
  const log = element("div", "dt-log");
  logScroll.append(log);
  logSection.append(logLabel, logHint, logScroll);

  const stepCard = element("section", "dt-step-card");
  const kicker = element("p", "dt-kicker");
  const title = element("h3", "dt-title");
  const body = element("p", "dt-body");
  const math = element("pre", "dt-math");
  stepCard.append(kicker, title, body, math);

  const metrics = element("div", "dt-metrics");

  const answerPanel = element("section", "dt-answer-panel");
  const answerBody = element("div", "dt-answer-body");
  answerPanel.append(answerBody);
  answerPanel.hidden = true;

  shell.board.append(instanceLabel, gridSection, logSection, stepCard, metrics, answerPanel);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-secondary");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("เดินแนวทแยงทีละเส้น", "Walk diagonal by diagonal"),
    t(
      "ให้ k = row + col เริ่มจาก 0 ถึง rows+cols-2 ถ้า k เป็นคู่ ให้เดินขึ้น (row ลด, col เพิ่ม) ถ้า k เป็นคี่ ให้เดินลง (row เพิ่ม, col ลด) เก็บช่องในแนวทแยงแต่เส้นแล้วต่อกันทุก k จบลงที่มุมล่างขวา",
      "Let k = row + col run from 0 to rows+cols-2. For even k, traverse upward (row decreases, col increases); for odd k, traverse downward (row increases, col decreases). Collect each diagonal and concatenate them in k order, ending at the bottom-right cell.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมวิธีนี้ใช้", "Why this works"),
    "",
    [
      [t("เดินแนวทแยง", "Diagonal traversal"), "O(rows×cols)", t("แต่ละช่องถูกอ่านหนึ่งครั้ง", "each cell is visited once")],
      [t("เดินทีละช่องแบบซับซ้อน", "Per-cell movement logic"), t("O(rows×cols)", "O(rows×cols)"), t("ต้องคำนวณทิศ/ขอบให้ถูก", "direction and bounds must be handled")],
      [t("เก็บลำดับคำตอบ", "Store the output"), "O(rows×cols)", t("ผลลัพธ์ต้องเก็บช่องทั้งหมด", "the output must hold every cell")],
      [t("สุ่มค่า/ขนาด", "Random size/values"), "O(rows×cols)", t("การสร้างเมทริกซ์และ trace ใช้เวลาเชิงเส้น", "matrix build and trace are linear in cells")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("เพดานตัวอย่าง", "Instance ceilings"),
  );
  const maxRowsField = labelledInput(
    t(`แถวสูงสุด (1–${MAX_ROWS})`, `Max rows (1–${MAX_ROWS})`),
    { type: "number", value: String(limits.maxRows), min: 1, max: MAX_ROWS, step: 1 },
  );
  const maxColsField = labelledInput(
    t(`คอลัมน์สูงสุด (1–${MAX_COLS})`, `Max cols (1–${MAX_COLS})`),
    { type: "number", value: String(limits.maxCols), min: 1, max: MAX_COLS, step: 1 },
  );
  const maxValueField = labelledInput(
    t(`ค่าสูงสุด (${MIN_VALUE}–${MAX_VALUE})`, `Max value (${MIN_VALUE}–${MAX_VALUE})`),
    { type: "number", value: String(limits.maxValue), min: 0, max: MAX_VALUE, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้คือเพดาน การสุ่มจะเลือกจำนวนแถว/คอลัมน์/ค่าไม่เกินเพดานและลองใหม่ให้ขนาดอย่างน้อย 2×2 เมื่อเป็นไปได้",
      "These are ceilings; random picks within them and retries for at least a 2×2 matrix when possible.",
    ),
  );
  const applyLimitsButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply ceilings and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(maxRowsField.label, maxColsField.label, maxValueField.label, settingsHint, applyLimitsButton);
  for (const field of [maxRowsField, maxColsField, maxValueField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }

  loadInstance(randomizeDiagonalTraverse(limits), t("เริ่มต้นด้วยตัวอย่างใหม่", "Starting from a new random instance."));

  function nextStep() {
    if (!steps.length || steps[stepIndex].kind === "done") return;
    stopAuto();
    stepIndex += 1;
    render();
    const step = steps[stepIndex];
    if (step.kind === "done") finishDone();
    else setStatus(shell, statusFor(step));
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto();
    stepIndex -= 1;
    clearFeedback(shell);
    render();
    setStatus(shell, steps[stepIndex].kind === "intro" ? defaultStatus() : statusFor(steps[stepIndex]));
  }

  function jumpToResult() {
    if (!steps.length || stepIndex === steps.length - 1) return;
    stopAuto();
    stepIndex = steps.length - 1;
    clearFeedback(shell);
    render();
    finishDone();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, defaultStatus());
  }

  function toggleAuto() {
    if (!steps.length || steps[stepIndex].kind === "done") return;
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    autoRunning = true;
    autoButton.textContent = t("หยุดการเล่น", "Stop auto play");
    autoTimer = window.setInterval(() => {
      if (steps[stepIndex].kind === "done") {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (steps[stepIndex].kind === "done") {
        stopAuto();
        finishDone();
      }
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) window.clearInterval(autoTimer);
    autoTimer = null;
    autoRunning = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function finishDone() {
    const step = steps[stepIndex];
    setStatus(shell, t("หาผลลัพธ์แล้ว", "Result ready"), "success");
    showFeedback(
      shell,
      "success",
      t(`เดินครบทั้ง ${step.total} ช่อง · ${step.diagonals.length} แนวทแยง`, `Traversed all ${step.total} cells · ${step.diagonals.length} diagonals`),
    );
  }

  function defaultStatus() {
    const step = steps[0];
    return t(
      `${step.rows}×${step.cols} · ${step.size} ช่อง · ${step.diagonals.length} แนวทแยง · กดขั้นถัดไปเพื่อเดิน`,
      `${step.rows}×${step.cols} · ${step.size} cells · ${step.diagonals.length} diagonals · press next to traverse.`,
    );
  }

  function statusFor(step) {
    if (step.kind === "intro") return defaultStatus();
    if (step.kind === "diagonal") {
      return t(
        `แนวทแยง ${step.diagonal + 1} (${step.direction}) · เพิ่ม ${step.cells.length} ช่อง · ลำดับ ${step.startIndex + 1}–${step.endIndex + 1}`,
        `Diagonal ${step.diagonal + 1} (${step.direction}) · added ${step.cells.length} cells · order ${step.startIndex + 1}–${step.endIndex + 1}`,
      );
    }
    return t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
  }

  function applyLimits() {
    const next = {
      maxRows: maxRowsField.input.valueAsNumber,
      maxCols: maxColsField.input.valueAsNumber,
      maxValue: maxValueField.input.valueAsNumber,
    };
    const valid = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
    maxRowsField.input.setCustomValidity(
      valid(next.maxRows, 1, MAX_ROWS) ? "" : t(`ใส่แถว 1–${MAX_ROWS}`, `Enter a row ceiling from 1 to ${MAX_ROWS}.`),
    );
    maxColsField.input.setCustomValidity(
      valid(next.maxCols, 1, MAX_COLS) ? "" : t(`ใส่คอลัมน์ 1–${MAX_COLS}`, `Enter a column ceiling from 1 to ${MAX_COLS}.`),
    );
    maxValueField.input.setCustomValidity(
      valid(next.maxValue, 0, MAX_VALUE) ? "" : t(`ใส่ค่า 0–${MAX_VALUE}`, `Enter a value ceiling from 0 to ${MAX_VALUE}.`),
    );
    const fields = [maxRowsField.input, maxColsField.input, maxValueField.input];
    if (!fields.every((field) => field.reportValidity())) return;
    limits = next;
    randomize(t("ใช้เพดานใหม่และสร้างตัวอย่าง", "New ceilings applied and a new instance generated."));
  }

  function randomize(notice) {
    const next = randomizeDiagonalTraverse(limits);
    loadInstance(next, notice ?? t("สุ่มพารามิเตอร์ใหม่", "New random parameters."));
  }

  function loadInstance(nextInstance, notice) {
    steps = buildSteps(nextInstance.matrix);
    stepIndex = 0;
    stopAuto();
    clearFeedback(shell);
    render();
    setStatus(shell, notice || defaultStatus());
  }

  function render() {
    if (!steps.length) return;
    const step = steps[stepIndex];
    instanceLabel.textContent = t(
      `ตัวอย่าง: ${step.rows}×${step.cols} · ${step.size} ช่อง · เพดาน ${limits.maxRows}/${limits.maxCols}/${limits.maxValue} · ค่าสูงสุด ${limits.maxValue}`,
      `Instance: ${step.rows}×${step.cols} · ${step.size} cells · ceilings ${limits.maxRows}/${limits.maxCols}/${limits.maxValue} · max value ${limits.maxValue}`,
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = step.kind === "done";
    nextButton.textContent = step.kind === "done"
      ? t("เสร็จสิ้น", "Done")
      : stepIndex === 0
        ? t("เริ่ม", "Start")
        : t("ขั้นถัดไป", "Next step");
    autoButton.disabled = step.kind === "done";
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = autoRunning ? t("หยุดการเล่น", "Stop auto play") : t("เล่นอัตโนมัติ", "Auto play");

    const copy = stepCopy(step);
    kicker.textContent = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    title.textContent = copy.title;
    body.textContent = copy.text;
    math.textContent = copy.math ?? "";
    math.hidden = !copy.math;

    renderGrid(step);
    renderLog(step);
    renderMetrics(step);
    renderAnswer(step);
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        title: t("เริ่มจากเมทริกซ์และแนวทแยง", "Start with the matrix and diagonals"),
        text: t(
          `${step.rows}×${step.cols} · ${step.size} ช่อง · k=row+col จาก 0 ถึง ${step.rows + step.cols - 2} ถ้า k คู่จะเดินขึ้น (row ลด, col เพิ่ม) ถ้า k คี่จะเดินลง (row เพิ่ม, col ลด) เก็บแนวทแยงทีละเส้นแล้วต่อกัน เริ่มที่ (0,0) จบที่มุมล่างขวา`,
          `${step.rows}×${step.cols} · ${step.size} cells · k=row+col from 0 to ${step.rows + step.cols - 2}. Even k goes up (row decreases, col increases); odd k goes down (row increases, col decreases). Collect each diagonal and concatenate, starting at (0,0) and ending at the bottom-right.`,
        ),
        math: `diagonals=${step.rows + step.cols - 1} · cells=${step.size}`,
      };
    }
    if (step.kind === "diagonal") {
      const cellsText = step.cells.map((cell) => `${cell.value}@(${cell.row},${cell.col})`).join(", ");
      return {
        title: t(`แนวทแยง ${step.diagonal + 1}: ${step.direction === "up" ? "ขึ้น" : "ลง"}`, `Diagonal ${step.diagonal + 1}: ${step.direction === "up" ? "up" : "down"}`),
        text: t(
          `ช่วง k=${step.diagonal} มี ${step.cells.length} ช่อง: ${cellsText} · เพิ่มในลำดับ ${step.startIndex + 1}–${step.endIndex + 1}`,
          `Diagonal k=${step.diagonal} has ${step.cells.length} cells: ${cellsText} · order positions ${step.startIndex + 1}–${step.endIndex + 1}`,
        ),
        math: `k=${step.diagonal} · ${step.direction} · cells=${step.cells.length}`,
      };
    }
    return {
      title: t("ลำดับทั้งหมด", "Full sequence"),
      text: t(
        `${step.rows}×${step.cols} · ${step.size} ช่อง · ${step.diagonals.length} แนวทแยง · ลำดับครบทุกช่องอยู่ในชิปด้านล่าง`,
        `${step.rows}×${step.cols} · ${step.size} cells · ${step.diagonals.length} diagonals · the full sequence is in the chips below.`,
      ),
      math: `cells=${step.size} · diagonals=${step.diagonals.length}`,
    };
  }

  function renderGrid(step) {
    grid.style.setProperty("--dt-cols", String(step.cols));
    grid.style.maxWidth = `min(100%, ${38 + step.cols * 68}px)`;
    grid.replaceChildren();

    const corner = element("div", "dt-corner");
    corner.textContent = "i\\j";
    corner.setAttribute("aria-label", t("แถวและคอลัมน์", "rows and columns"));
    grid.append(corner);
    for (let col = 0; col < step.cols; col += 1) {
      const head = element("div", "dt-head", String(col));
      head.setAttribute("aria-label", t(`คอลัมน์ ${col}`, `column ${col}`));
      grid.append(head);
    }

    const positions = new Map();
    for (const entry of step.order) positions.set(`${entry.row}:${entry.col}`, entry);

    for (let row = 0; row < step.rows; row += 1) {
      const label = element("div", "dt-row-label", String(row));
      label.setAttribute("aria-label", t(`แถว ${row}`, `row ${row}`));
      grid.append(label);
      for (let col = 0; col < step.cols; col += 1) {
        const entry = positions.get(`${row}:${col}`);
        const classes = ["dt-cell"];
        if (entry) classes.push("is-visited");
        if (step.kind === "diagonal" && step.cells.some((cell) => cell.row === row && cell.col === col)) classes.push("is-current");
        if (step.kind === "done") {
          const last = step.order.at(-1);
          if (last && last.row === row && last.col === col) classes.push("is-last");
        }
        const cell = element("div", classes.join(" "), String(step.matrix[row][col]));
        cell.setAttribute("role", "gridcell");
        cell.setAttribute(
          "aria-label",
          t(`แถว ${row} คอลัมน์ ${col} ค่า ${step.matrix[row][col]}`, `row ${row}, column ${col}, value ${step.matrix[row][col]}`),
        );
        grid.append(cell);
      }
    }
  }

  function renderLog(step) {
    const head = element("div", "dt-log-head");
    for (const [labelTh, labelEn] of [
      ["#", "#"],
      ["ค่า", "value"],
      ["แถว", "row"],
      ["คอลัมน์", "col"],
      ["แนวทแยง", "diag"],
      ["ทิศ", "dir"],
    ]) {
      head.append(element("span", "dt-log-cell", t(labelTh, labelEn)));
    }
    log.replaceChildren(head);

    if (step.order.length === 0) {
      const empty = element("div", "dt-log-empty");
      empty.textContent = t("ยังไม่มีช่องที่เดิน", "No cells traversed yet");
      log.append(empty);
      return;
    }

    for (const entry of step.order) {
      const row = element("div", "dt-log-row");
      if (step.kind === "diagonal" && entry.diagonal === step.diagonal) row.classList.add("is-current");
      const values = [
        String(entry.index + 1),
        String(entry.value),
        String(entry.row),
        String(entry.col),
        String(entry.diagonal),
        entry.direction === "up" ? t("ขึ้น", "up") : t("ลง", "down"),
      ];
      values.forEach((value, index) => row.append(element("span", "dt-log-cell", value)));
      log.append(row);
    }
  }

  function renderMetrics(step) {
    metrics.replaceChildren(
      metric(t("แถว", "Rows"), String(step.rows)),
      metric(t("คอลัมน์", "Cols"), String(step.cols)),
      metric(t("จำนวนช่อง", "Cells"), String(step.size)),
      metric(t("ลำดับที่ผ่าน", "Traversed"), String(step.order.length)),
    );
  }

  function metric(label, value) {
    const item = element("div", "dt-metric");
    item.append(element("span", "", label), element("strong", "", value));
    return item;
  }

  function renderAnswer(step) {
    if (step.kind !== "done") {
      answerPanel.hidden = true;
      answerBody.replaceChildren();
      return;
    }
    answerPanel.hidden = false;
    const pieces = [
      element("h3", "dt-answer-title", t("ลำดับ Diagonal Traverse", "Diagonal Traverse sequence")),
      element(
        "p",
        "dt-answer-text",
        t(
          `${step.rows}×${step.cols} · ${step.size} ช่อง · ${step.diagonals.length} แนวทแยง · เริ่ม (0,0) จบมุมล่างขวา`,
          `${step.rows}×${step.cols} · ${step.size} cells · ${step.diagonals.length} diagonals · starts at (0,0) and ends bottom-right.`,
        ),
      ),
    ];
    const sequence = element("div", "dt-answer-sequence");
    sequence.setAttribute("aria-label", t("ลำดับค่าทั้งหมด", "Full value sequence"));
    sequence.append(
      ...step.order.map((entry) => {
        const chip = element("span", "dt-answer-chip");
        chip.append(
          element("strong", "", String(entry.index + 1)),
          element("code", "", String(entry.value)),
        );
        return chip;
      }),
    );
    pieces.push(sequence);
    pieces.push(
      element("p", "dt-answer-note", t("แนวทแยงที่ k เป็นคู่เดินขึ้น (row ลด, col เพิ่ม) และ k เป็นคี่เดินลง (row เพิ่ม, col ลด)", "Even diagonals go up (row decreases, col increases); odd diagonals go down (row increases, col decreases).")),
    );
    answerBody.replaceChildren(...pieces);
  }
}