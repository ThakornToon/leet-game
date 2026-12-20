import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js?v=228";

const MAX_DIM = 8;
const DEFAULT_MATRIX = "1, 4, 7, 11; 2, 5, 8, 12; 3, 6, 9, 16; 10, 13, 14, 17";
const DEFAULT_TARGET = 5;
const LIMITS = {
  rows: { min: 3, max: 8, initial: 5 },
  cols: { min: 3, max: 8, initial: 5 },
  value: { min: 0, max: 999, initial: 99 },
};

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ค้นหาในเมทริกซ์สองทิศ", "Search a 2D Matrix II"),
    description: t(
      "เดินจากมุมขวาบนแบบ staircase ทีละขั้น: ถ้าค่าสูงกว่าเป้าหมายเลื่อนซ้าย ถ้าน้อยกว่าเลื่อนลง และตัดแถว/คอลัมน์ที่ไม่จำเป็นทิ้ง",
      "Walk the staircase from the top-right one step at a time: move left when the value is too high, down when it is too low, and discard rows or columns that cannot contain the target.",
    ),
  });

  shell.main.parentElement.classList.add("s2d-layout");

  let maxRows = LIMITS.rows.initial;
  let maxCols = LIMITS.cols.initial;
  let maxValue = LIMITS.value.initial;
  let matrix = [];
  let target = 0;
  let steps = [];
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  let lastOutcome = null;
  let answerSolved = false;

  const stepCard = element("section", "kth-step-card");
  const kicker = element("p", "kth-kicker");
  const title = element("h3", "");
  const body = element("p", "kth-body");
  const math = element("p", "kth-math");
  stepCard.append(kicker, title, body, math);

  const matrixCard = element("section", "kth-card");
  const matrixHead = element("div", "kth-card-head");
  const matrixTitle = element("p", "kth-card-title", t("เมทริกซ์", "Matrix"));
  const matrixMeta = element("span", "kth-card-meta", "");
  matrixHead.append(matrixTitle, matrixMeta);
  const matrixScroll = element("div", "matrix-scroll");
  const matrixGrid = element("div", "path-count-grid");
  matrixScroll.append(matrixGrid);
  const legend = element("div", "kth-legend");
  legend.append(
    legendItem("is-candidate", t("พื้นที่ที่ยังเป็นไปได้", "Possible area")),
    legendItem("is-eliminated", t("ถูกตัดออกแล้ว", "Eliminated")),
    legendItem("is-current", t("ช่องปัจจุบัน", "Current cell")),
    legendItem("is-found", t("พบเป้าหมาย", "Found target")),
  );
  const matrixReadout = element("p", "kth-heap-caption", "");
  matrixCard.append(matrixHead, matrixScroll, legend, matrixReadout);

  const pathCard = element("section", "kth-card");
  const pathHead = element("div", "kth-card-head");
  pathHead.append(
    element("p", "kth-card-title", t("เส้นทางที่เดินผ่าน", "Visited path")),
    element("span", "kth-card-meta", t("จากน้อยไปมากตามลำดับการค้นหา", "In search order")),
  );
  const pathBars = element("div", "kth-bars");
  const pathCaption = element(
    "p",
    "kth-heap-caption",
    t("ช่องที่ถูกเปรียบเทียบจะถูกบันทึกที่นี้ตามลำดับ", "Each compared cell is recorded here in order."),
  );
  pathCard.append(pathHead, pathBars, pathCaption);

  const statsCard = element("section", "kth-card");
  const statsHead = element("div", "kth-card-head");
  statsHead.append(
    element("p", "kth-card-title", t("สถิติ", "Stats")),
    element("span", "kth-card-meta", t("ปัจจุบัน", "Current")),
  );
  const statsRow = element("div", "stat-row");
  const statsNote = element("p", "kth-heap-caption", "");
  statsCard.append(statsHead, statsRow, statsNote);

  const log = element("div", "kth-log");
  log.setAttribute("aria-label", t("ลำดับขั้นล่าสุด", "Recent steps"));

  shell.board.append(
    element("p", "module-side-description", t(
      "แก้เมทริกซ์แบบ manual หรือกดสุ่ม แล้วเดินทีละขั้น",
      "Enter a matrix manually or randomize it, then walk the search one step at a time.",
    )),
    matrixCard,
    stepCard,
    log,
  );

  const detailsGrid = element("div", "kth-grid");
  detailsGrid.append(pathCard, statsCard);
  shell.board.insertBefore(detailsGrid, log);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const newButton = actionButton(t("เมทริกซ์ใหม่", "New matrix"), newRound, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  shell.actions.append(nextButton, autoButton, newButton, restartButton);
  shell.main.insertBefore(shell.actions, shell.board);

  const matrixInput = element("textarea", "module-input s2d-matrix-input", "");
  matrixInput.rows = 3;
  matrixInput.spellcheck = false;
  matrixInput.placeholder = t(
    "1, 4, 7, 11\n2, 5, 8, 12\n3, 6, 9, 16\n10, 13, 14, 17",
    "1, 4, 7, 11\n2, 5, 8, 12\n3, 6, 9, 16\n10, 13, 14, 17",
  );
  const matrixLabel = element("label", "module-field", t(
    `เมทริกซ์ (1–${MAX_DIM} แถว × 1–${MAX_DIM} คอลัมน์; คั่นแถวดี; ค่าคั่นด้วยจุลภาค)`,
    `Matrix (1–${MAX_DIM} rows × 1–${MAX_DIM} cols; rows separated by semicolons, values by commas)`,
  ));
  matrixLabel.append(matrixInput);
  const targetInput = element("input", "module-input s2d-target-input", "");
  targetInput.type = "number";
  targetInput.step = "1";
  targetInput.placeholder = t("เป้าหมาย", "Target");
  const targetLabel = element("label", "module-field", t("target (integer)", "target (integer)"));
  targetLabel.append(targetInput);
  const applyButton = actionButton(t("ใช้พารามิเตอร์", "Apply parameters"), applyParameters, "button-primary");

  const controlsRow = element("div", "s2d-control-row");
  controlsRow.append(targetLabel, applyButton);
  const controls = element("div", "s2d-controls");
  controls.append(matrixLabel, controlsRow);
  shell.board.insertBefore(controls, matrixCard);

  const approachPanel = sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("Staircase search", "Staircase search"),
    t(
      "เริ่มที่มุมขวาบน ถ้าค่าสูงกว่าเป้าหมายทุกช่องใต้ในคอลัมน์จะสูงกว่าเป้าหมายด้วย จึงตัดคอลัมน์ทิ้ง ถ้าค่าต่ำกว่าเป้าหมายทุกช่องทางด้านซ้ายในแถวจะน้อยกว่าเป้าหมายด้วย จึงตัดแถวทิ้ง",
      "Start at the top-right. If the value is too high, every cell below in that column is also too high, so discard the column. If it is too low, every cell to the left in that row is also too low, so discard the row.",
    ),
  );
  approachPanel.append(
    element("ol", "module-side-description",
      t(
        "1. เริ่มจากช่อง (1, n) 2. เทียบค่าปัจจุบันกับ target 3. เท่ากับพบ สูงกว่าเลื่อนซ้าย น้อยกว่าเลื่อนลง 4. เมื่อเลื่อนออกนอกเมทริกซ์แล้วสรุปว่าไม่พบ",
        "1. Start at (1, n). 2. Compare the current value with the target. 3. Equal means found; greater means move left; smaller means move down. 4. If the next move leaves the matrix, the target is absent.",
      ),
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ต้นทุนของการค้นหา", "Search cost"),
    t("แต่ละวิธีใช้การเรียงของแถว/คอลัมน์แตกต่างกัน", "Each approach uses the sorted rows/columns differently."),
    [
      [t("Staircase มุมขวาบน (เกมนี้)", "Top-right staircase (this game)"), t("O(rows + cols)", "O(rows + cols)"), t("ตัดแถวหรือคอลัมน์หนึ่งแถวต่อขั้น", "Discards one row or column per step")],
      [t("Brute force สแกนทุกช่อง", "Brute force scan all cells"), t("O(rows · cols)", "O(rows · cols)"), t("ง่ายแต่ช้าเมื่อเมทริกซ์ใหญ่", "Simple but slower on large matrices")],
      [t("Binary search แถวละแถว", "Binary search each row"), t("O(rows log cols)", "O(rows log cols)"), t("ใช้แถวที่เรียง แต่ไม่ได้ใช้ลำดับข้ามคอลัมน์", "Uses sorted rows but not the cross-column ordering")],
    ],
  );

  const answerCard = sidePanel(
    shell.sidebar,
    t("ตรวจคำตอบ", "Check answer"),
    t("ผลลัพธ์", "Result"),
    t("เลือกพบหรือไม่พบเป้าหมาย แล้วกดตรวจคำตอบ", "Choose whether the target is present, then check your answer."),
  );
  const answerLabel = element("label", "module-field", t("ผลลัพธ์", "Result"));
  const answerSelect = element("select", "module-select");
  const placeholderOption = element("option", "", t("เลือก...", "Choose..."));
  placeholderOption.value = "";
  const foundOption = element("option", "", t("พบ", "found"));
  foundOption.value = "found";
  const notFoundOption = element("option", "", t("ไม่พบ", "not found"));
  notFoundOption.value = "not_found";
  answerSelect.append(placeholderOption, foundOption, notFoundOption);
  answerLabel.append(answerSelect);
  const answerCheck = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const answerMessage = element("div", "result-message answer-check-message", "");
  answerMessage.hidden = true;
  answerMessage.setAttribute("role", "status");
  answerCard.append(answerLabel, answerCheck, answerMessage);

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("พารามิเตอร์ที่สุ่ม", "Random parameters"),
  );
  const rowsField = labelledInput(t(`แถวสูงสุด (${LIMITS.rows.min}–${LIMITS.rows.max})`, `Maximum rows (${LIMITS.rows.min}–${LIMITS.rows.max})`), {
    type: "number",
    value: maxRows,
    min: LIMITS.rows.min,
    max: LIMITS.rows.max,
    step: 1,
  });
  const colsField = labelledInput(t(`คอลัมน์สูงสุด (${LIMITS.cols.min}–${LIMITS.cols.max})`, `Maximum columns (${LIMITS.cols.min}–${LIMITS.cols.max})`), {
    type: "number",
    value: maxCols,
    min: LIMITS.cols.min,
    max: LIMITS.cols.max,
    step: 1,
  });
  const valueField = labelledInput(t(`ค่าสูงสุด (${LIMITS.value.min}–${LIMITS.value.max})`, `Maximum value (${LIMITS.value.min}–${LIMITS.value.max})`), {
    type: "number",
    value: maxValue,
    min: LIMITS.value.min,
    max: LIMITS.value.max,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้เป็นขอบเขตบนของขนาด/ค่าที่สุ่ม; ขนาดของกระดานใหม่จะสุ่มระหว่าง 3 ถึงค่าที่กำหนด",
      "These are upper bounds for randomized sizes/values; the new board size is random between 3 and the chosen maximum.",
    ),
  );
  const settingsButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(rowsField.label, colsField.label, valueField.label, settingsHint, settingsButton);

  matrixInput.addEventListener("input", () => matrixInput.setCustomValidity(""));
  targetInput.addEventListener("input", () => targetInput.setCustomValidity(""));
  targetInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") applyParameters();
  });
  [rowsField, colsField, valueField].forEach((field) => {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  });

  matrixInput.value = DEFAULT_MATRIX;
  targetInput.value = String(DEFAULT_TARGET);
  matrix = parseMatrix(DEFAULT_MATRIX).matrix;
  target = DEFAULT_TARGET;
  steps = buildSteps(matrix, target);
  stepIndex = 0;
  render();

  function newRound() {
    stopAuto();
    clearFeedback(shell);
    resetAnswer();
    const rows = randomInteger(LIMITS.rows.min, maxRows);
    const cols = randomInteger(LIMITS.cols.min, maxCols);
    matrix = randomMatrix(rows, cols, maxValue);
    const wantsFound = lastOutcome === null ? true : !lastOutcome;
    target = randomTarget(matrix, wantsFound);
    lastOutcome = matrix.flat().includes(target);
    steps = buildSteps(matrix, target);
    stepIndex = 0;
    matrixInput.value = matrix.map((row) => row.join(", ")).join("; ");
    targetInput.value = String(target);
    matrixInput.setCustomValidity("");
    targetInput.setCustomValidity("");
    render();
    setStatus(
      shell,
      t(`เมทริกซ์ใหม่ ${rows}×${cols} · เป้าหมาย ${target} · ${lastOutcome ? "มีในเมทริกซ์" : "ไม่มีในเมทริกซ์"}`, `New ${rows}×${cols} matrix · target ${target} · ${lastOutcome ? "present" : "absent"}`),
    );
  }

  function applyParameters() {
    stopAuto();
    const parsedMatrix = parseMatrix(matrixInput.value);
    if (parsedMatrix.error) {
      matrixInput.setCustomValidity(parsedMatrix.error);
      matrixInput.reportValidity();
      setStatus(shell, parsedMatrix.error, "error");
      return;
    }
    matrixInput.setCustomValidity("");
    const parsedTarget = parseTarget(targetInput.value);
    if (parsedTarget.error) {
      targetInput.setCustomValidity(parsedTarget.error);
      targetInput.reportValidity();
      setStatus(shell, parsedTarget.error, "error");
      return;
    }
    targetInput.setCustomValidity("");
    matrix = parsedMatrix.matrix;
    target = parsedTarget.target;
    lastOutcome = matrix.flat().includes(target);
    steps = buildSteps(matrix, target);
    stepIndex = 0;
    matrixInput.value = matrix.map((row) => row.join(", ")).join("; ");
    targetInput.value = String(target);
    clearFeedback(shell);
    resetAnswer();
    render();
    setStatus(
      shell,
      t(`ใช้เมทริกซ์ ${matrix.length}×${matrix[0].length} · เป้าหมาย ${target} · ${lastOutcome ? "มีในเมทริกซ์" : "ไม่มีในเมทริกซ์"}`, `Applied ${matrix.length}×${matrix[0].length} matrix · target ${target} · ${lastOutcome ? "present" : "absent"}`),
    );
  }

  function applySettings() {
    const rows = rowsField.input.valueAsNumber;
    const cols = colsField.input.valueAsNumber;
    const value = valueField.input.valueAsNumber;
    const valid =
      Number.isInteger(rows) && rows >= LIMITS.rows.min && rows <= LIMITS.rows.max &&
      Number.isInteger(cols) && cols >= LIMITS.cols.min && cols <= LIMITS.cols.max &&
      Number.isInteger(value) && value >= LIMITS.value.min && value <= LIMITS.value.max;
    rowsField.input.setCustomValidity(
      Number.isInteger(rows) && rows >= LIMITS.rows.min && rows <= LIMITS.rows.max ? "" : t(`ใส่จำนวนเต็มตั้งแต่ ${LIMITS.rows.min} ถึง ${LIMITS.rows.max}`, `Enter a whole number from ${LIMITS.rows.min} to ${LIMITS.rows.max}.`),
    );
    colsField.input.setCustomValidity(
      Number.isInteger(cols) && cols >= LIMITS.cols.min && cols <= LIMITS.cols.max ? "" : t(`ใส่จำนวนเต็มตั้งแต่ ${LIMITS.cols.min} ถึง ${LIMITS.cols.max}`, `Enter a whole number from ${LIMITS.cols.min} to ${LIMITS.cols.max}.`),
    );
    valueField.input.setCustomValidity(
      Number.isInteger(value) && value >= LIMITS.value.min && value <= LIMITS.value.max ? "" : t(`ใส่จำนวนเต็มตั้งแต่ ${LIMITS.value.min} ถึง ${LIMITS.value.max}`, `Enter a whole number from ${LIMITS.value.min} to ${LIMITS.value.max}.`),
    );
    if (!valid) {
      if (!rowsField.input.reportValidity()) return;
      if (!colsField.input.reportValidity()) return;
      if (!valueField.input.reportValidity()) return;
      return;
    }
    maxRows = rows;
    maxCols = cols;
    maxValue = value;
    newRound();
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    stepIndex += 1;
    render();
  }

  function restart() {
    stopAuto();
    clearFeedback(shell);
    resetAnswer();
    stepIndex = 0;
    render();
    setStatus(
      shell,
      t("เริ่มที่มุมขวาบนอีกครั้ง", "Back to the first step at the top-right."),
    );
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    autoPlaying = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        finishRun();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex === steps.length - 1) {
        stopAuto();
        finishRun();
      }
    }, 1200);
  }

  function stopAuto() {
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
    autoPlaying = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function finishRun() {
    const done = steps[steps.length - 1];
    if (done.found) {
      setStatus(shell, t(`พบ ${target} ที่ ${position(done.position[0], done.position[1])}`, `Found ${target} at ${position(done.position[0], done.position[1])}`), "success");
      showFeedback(shell, "success", t(`เจอ ${target} หลัง ${done.comparisons} การเปรียบเทียบ`, `Found ${target} after ${done.comparisons} comparisons.`));
    } else {
      setStatus(shell, t(`ไม่พบ ${target} หลัง ${done.comparisons} การเปรียบเทียบ`, `Did not find ${target} after ${done.comparisons} comparisons.`));
    }
  }

  function checkAnswer() {
    if (answerSolved) return;
    const selected = answerSelect.value;
    if (!selected) {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("เลือกพบหรือไม่พบก่อนตรวจ", "Choose found or not found before checking.");
      answerSelect.setAttribute("aria-invalid", "true");
      setStatus(shell, answerMessage.textContent, "error");
      return;
    }
    const expected = steps[steps.length - 1].found ? "found" : "not_found";
    if (selected === expected) {
      answerSolved = true;
      answerCheck.disabled = true;
      answerSelect.disabled = true;
      answerSelect.removeAttribute("aria-invalid");
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "success";
      answerMessage.textContent = expected === "found"
        ? t("ถูกต้อง! เป้าหมายอยู่ในเมทริกซ์", "Correct! The target is in the matrix.")
        : t("ถูกต้อง! เป้าหมายไม่อยู่ในเมทริกซ์", "Correct! The target is not in the matrix.");
      showFeedback(shell, "success", answerMessage.textContent);
      setStatus(shell, answerMessage.textContent, "success");
    } else {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("ยังไม่ถูก ลองดูเส้นทางและพื้นที่ค้นหาให้อีกครั้ง", "Not quite. Review the path and the remaining search area.");
      answerSelect.setAttribute("aria-invalid", "true");
      setStatus(shell, answerMessage.textContent, "error");
    }
  }

  function resetAnswer() {
    answerSolved = false;
    answerCheck.disabled = false;
    answerSelect.disabled = false;
    answerSelect.value = "";
    answerSelect.removeAttribute("aria-invalid");
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    clearFeedback(shell);
  }

  function render() {
    const step = steps[stepIndex];
    const copy = stepCopy(step);
    kicker.textContent = `${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length} · ${kindLabel(step.kind)}`;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;
    renderMatrix(step);
    matrixMeta.textContent = t(
      `${step.matrix.length}×${step.matrix[0].length} · เรียงตามแถว/คอลัมน์ · target ${step.target}`,
      `${step.matrix.length}×${step.matrix[0].length} · sorted rows/columns · target ${step.target}`,
    );
    matrixReadout.textContent = t(
      `พื้นที่ค้นหา: ${remainingText(step.remaining)} · ช่องปัจจุบัน ${position(step.current.row, step.current.col)} = ${step.value} · เปรียบเทียบ ${step.comparisons} · path ${step.path.length}`,
      `Search area: ${remainingText(step.remaining)} · current ${position(step.current.row, step.current.col)} = ${step.value} · comparisons ${step.comparisons} · path ${step.path.length}`,
    );
    renderPath(step);
    renderStats(step);
    renderLog();
    nextButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    stepCard.dataset.answer = step.kind === "done" ? (step.found ? "found" : "not_found") : "";
    stepCard.dataset.total = String(steps.length);
    setStatus(shell, statusFor(step), step.kind === "found" ? "success" : "");
  }

  function statusFor(step) {
    if (step.kind === "intro") return t("เริ่มที่มุมขวาบน แล้วเทียบค่ากับ target", "Start at the top-right and compare with the target.");
    if (step.kind === "approach") return t("ขั้นตอนวิธี: เท่ากับพบ สูงกว่าเลื่อนซ้าย น้อยกว่าเลื่อนลง", "Method: equal means found, greater means left, smaller means down.");
    if (step.kind === "move") return step.value > step.target
      ? t("ค่าสูงกว่าเป้าหมาย เลื่อนซ้าย", "Value is greater than the target; move left.")
      : t("ค่าต่ำกว่าเป้าหมาย เลื่อนลง", "Value is less than the target; move down.");
    if (step.kind === "found") return t(`พบ ${step.target} ที่ ${position(step.current.row, step.current.col)}`, `Found ${step.target} at ${position(step.current.row, step.current.col)}.`);
    if (step.kind === "exhausted") return t(`ตรวจครบแล้ว: ไม่พบ ${step.target}`, `Search complete: ${step.target} is not in the matrix.`);
    const done = steps[steps.length - 1];
    if (done.found) return t(`พบ ${target} ที่ ${position(done.position[0], done.position[1])}`, `Found ${target} at ${position(done.position[0], done.position[1])}.`);
    return t(`ไม่พบ ${target}`, `Did not find ${target}.`);
  }

  function renderMatrix(step) {
    const current = step.current;
    const foundCell = step.found && step.position ? step.position : null;
    const cells = [];
    for (let r = 0; r < step.matrix.length; r += 1) {
      for (let c = 0; c < step.matrix[r].length; c += 1) {
        const classes = ["matrix-cell", "staircase-cell"];
        const isCurrent = r === current.row && c === current.col;
        const isFound = foundCell && r === foundCell[0] && c === foundCell[1];
        if (isFound) {
          classes.push("is-found");
        } else if (isCurrent) {
          classes.push("is-current");
        } else if (step.kind === "intro" || step.kind === "approach") {
          classes.push("is-candidate");
        } else if (step.remaining && r >= step.remaining.rowStart && r <= step.remaining.rowEnd && c >= step.remaining.colStart && c <= step.remaining.colEnd) {
          classes.push("is-candidate");
        } else {
          classes.push("is-eliminated");
        }
        const cell = element("div", classes.join(" "), String(step.matrix[r][c]));
        cell.setAttribute("aria-label", t(`แถว ${r + 1} คอลัมน์ ${c + 1} ค่า ${step.matrix[r][c]}`, `row ${r + 1}, column ${c + 1}, value ${step.matrix[r][c]}`));
        cells.push(cell);
      }
    }
    matrixGrid.style.setProperty("--matrix-size", String(step.matrix[0].length));
    matrixGrid.replaceChildren(...cells);
  }

  function renderPath(step) {
    if (step.path.length === 0) {
      pathBars.replaceChildren(element("div", "kth-bar is-pending", t("—", "—")));
      return;
    }
    const bars = step.path.map(([r, c], index) => {
      const isCurrent = r === step.current.row && c === step.current.col;
      const isFound = step.found && step.position && r === step.position[0] && c === step.position[1];
      const bar = element("div", `kth-bar${isCurrent ? " is-current" : ""}${isFound ? " is-answer" : ""}${index < step.path.length - 1 ? " is-past" : ""}`);
      bar.append(
        element("span", "kth-bar-index", String(index + 1)),
        element("strong", "", position(r, c)),
        element("span", "kth-bar-state", String(step.matrix[r][c])),
      );
      return bar;
    });
    pathBars.replaceChildren(...bars);
  }

  function renderStats(step) {
    statsRow.replaceChildren(
      element("span", "stat-chip", `${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length}`),
      element("span", "stat-chip", `${t("การเปรียบเทียบ", "Comparisons")} ${step.comparisons}`),
      element("span", "stat-chip", `${t("พื้นที่เหลือ", "Remaining")} ${remainingCells(step.remaining)}`),
      element("span", "stat-chip", `${t("path", "Path")} ${step.path.length}`),
    );
    statsNote.textContent = t(
      `พื้นที่ค้นหา: ${remainingText(step.remaining)}${step.remaining ? ` (เหลือ ${remainingCells(step.remaining)} ช่อง)` : ""}`,
      `Search area: ${remainingText(step.remaining)}${step.remaining ? ` (${remainingCells(step.remaining)} cells left)` : ""}`,
    );
  }

  function renderLog() {
    const items = steps.map((step, index) => {
      const item = element("div", `kth-log-item${index === stepIndex ? " is-current" : ""}`);
      item.append(element("span", "kth-log-index", String(index + 1)), element("span", "", logMessage(step)));
      return item;
    });
    log.replaceChildren(...items);
  }

  function stepCopy(step) {
    const { matrix, target: targetValue } = step;
    const rows = matrix.length;
    const cols = matrix[0].length;
    if (step.kind === "intro") {
      return {
        title: t(`ค้นหา ${targetValue} ในเมทริกซ์ ${rows}×${cols}`, `Search ${targetValue} in a ${rows}×${cols} matrix`),
        body: t(
          `เริ่มที่มุมขวาบน ${position(0, cols - 1)} ซึ่งมีค่า ${matrix[0][cols - 1]} แต่ละแถวเรียงจากน้อยไปมากจากซ้ายไปขวา และแต่ละคอลัมน์เรียงจากบนลงล่าง จึงเลือกมุมนี้เพื่อตัดแถวหรือคอลัมน์ออกได้ทุกก้าว`,
          `Start at the top-right corner ${position(0, cols - 1)} with value ${matrix[0][cols - 1]}. Rows increase left to right and columns increase top to bottom, so this corner lets us discard a row or column at each step.`,
        ),
        math: t(
          `matrix = ${matrix.map((row) => row.join(", ")).join("; ")}\ntarget = ${targetValue}\nstart = ${position(0, cols - 1)}\nremaining = ${rows}×${cols}`,
          `matrix = ${matrix.map((row) => row.join(", ")).join("; ")}\ntarget = ${targetValue}\nstart = ${position(0, cols - 1)}\nremaining = ${rows}×${cols}`,
        ),
      };
    }
    if (step.kind === "approach") {
      return {
        title: t("Staircase search: เทียบแล้วเลื่อนซ้ายหรือลง", "Staircase search: compare, then move left or down"),
        body: t(
          "ถ้าค่าเท่ากับ target จะพบเจอ · ถ้ามากกว่า target ทุกช่องใต้ในคอลัมน์เดิมมีค่ามากกว่าหรือเท่ากับค่านั้น จึงตัดคอลัมน์ทิ้งและเลื่อนซ้าย · ถ้าน้อยกว่า target ทุกช่องทางด้านซ้ายในแถวเดิมมีค่าน้อยกว่าหรือเท่ากับค่านั้น จึงตัดแถวทิ้งและเลื่อนลง",
          "If the value equals the target, it is found. If it is greater, every cell below in the same column is at least this value and therefore greater than the target, so discard the column and move left. If it is smaller, every cell to the left in the same row is at most this value and therefore smaller than the target, so discard the row and move down.",
        ),
        math: t(
          "value > target → left\nvalue < target → down\nvalue = target → found\nเวลา O(rows + cols) · พื้นที่ O(1)",
          "value > target → left\nvalue < target → down\nvalue = target → found\ntime O(rows + cols) · space O(1)",
        ),
      };
    }
    if (step.kind === "move") {
      const direction = step.move === "left" ? t("ซ้าย", "left") : t("ลง", "down");
      const discarded = step.move === "left"
        ? t(`คอลัมน์ ${step.before.col + 1}`, `column ${step.before.col + 1}`)
        : t(`แถว ${step.before.row + 1}`, `row ${step.before.row + 1}`);
      return {
        title: t(`${position(step.before.row, step.before.col)} = ${step.value} → ${direction} ไปที่ ${position(step.after.row, step.after.col)}`, `${position(step.before.row, step.before.col)} = ${step.value} → ${direction} to ${position(step.after.row, step.after.col)}`),
        body: t(
          `${step.value} ${step.value > targetValue ? "มากกว่า" : "น้อยกว่า"} ${targetValue} จึง${step.move === "left" ? "เลื่อนซ้าย" : "เลื่อนลง"} ไปที่ ${position(step.after.row, step.after.col)} และตัด${discarded}ออก`,
          `${step.value} ${step.value > targetValue ? "is greater than" : "is less than"} ${targetValue}, so move ${direction} to ${position(step.after.row, step.after.col)} and discard the ${discarded}.`,
        ),
        math: t(
          `(${step.before.row + 1}, ${step.before.col + 1}) → (${step.after.row + 1}, ${step.after.col + 1})\nremaining: ${remainingText(step.remaining)}\npath length = ${step.path.length}\ncomparisons = ${step.comparisons}`,
          `(${step.before.row + 1}, ${step.before.col + 1}) → (${step.after.row + 1}, ${step.after.col + 1})\nremaining: ${remainingText(step.remaining)}\npath length = ${step.path.length}\ncomparisons = ${step.comparisons}`,
        ),
      };
    }
    if (step.kind === "found") {
      return {
        title: t(`พบ ${targetValue} ที่ ${position(step.current.row, step.current.col)}`, `Found ${targetValue} at ${position(step.current.row, step.current.col)}`),
        body: t(
          `ค่าเท่ากับ target เป้าหมายอยู่ที่แถว ${step.current.row + 1} คอลัมน์ ${step.current.col + 1} การค้นหาจบลงที่นี่`,
          `The value equals the target, so it is at row ${step.current.row + 1}, column ${step.current.col + 1}. The search stops here.`,
        ),
        math: t(
          `position = ${position(step.current.row, step.current.col)}\ncomparisons = ${step.comparisons}\npath length = ${step.path.length}`,
          `position = ${position(step.current.row, step.current.col)}\ncomparisons = ${step.comparisons}\npath length = ${step.path.length}`,
        ),
      };
    }
    if (step.kind === "exhausted") {
      return {
        title: t(`ตรวจครบแล้ว: ${targetValue} ไม่มีในเมทริกซ์`, `Search complete: ${targetValue} is not in the matrix`),
        body: t(
          `${step.value} ${step.value > targetValue ? "มากกว่า" : "น้อยกว่า"} ${targetValue} ทำให้${step.move === "left" ? "เลื่อนซ้าย" : "เลื่อนลง"}ต่อไปจะออกจากเมทริกซ์ จึงไม่มีช่องที่เป็นไปได้เหลือ`,
          `${step.value} is ${step.value > targetValue ? "greater than" : "less than"} ${targetValue}, so the next ${step.move === "left" ? "left" : "down"} move would leave the matrix; no cells remain possible.`,
        ),
        math: t(
          `last = ${position(step.current.row, step.current.col)}\nremaining = none\ncomparisons = ${step.comparisons}`,
          `last = ${position(step.current.row, step.current.col)}\nremaining = none\ncomparisons = ${step.comparisons}`,
        ),
      };
    }
    const done = steps[steps.length - 1];
    return {
      title: t(`ผลลัพธ์: ${done.found ? "พบ" : "ไม่พบ"} ${targetValue}`, `Result: ${done.found ? "found" : "not found"} ${targetValue}`),
      body: t(
        done.found
          ? `เจอ ${targetValue} ที่ ${position(done.position[0], done.position[1])} หลัง ${done.comparisons} การเปรียบเทียบ`
          : `ไม่พบ ${targetValue} หลัง ${done.comparisons} การเปรียบเทียบและไม่มีพื้นที่ค้นหาเหลือ`,
        done.found
          ? `Found ${targetValue} at ${position(done.position[0], done.position[1])} after ${done.comparisons} comparisons.`
          : `Did not find ${targetValue} after ${done.comparisons} comparisons with no search area remaining.`,
      ),
      math: t(
        `answer = ${done.found ? "found" : "not_found"}\nposition = ${done.found ? position(done.position[0], done.position[1]) : "—"}\npath length = ${done.path.length}\ncomparisons = ${done.comparisons}`,
        `answer = ${done.found ? "found" : "not_found"}\nposition = ${done.found ? position(done.position[0], done.position[1]) : "—"}\npath length = ${done.path.length}\ncomparisons = ${done.comparisons}`,
      ),
    };
  }

  function logMessage(step) {
    if (step.kind === "intro") return t(
      `matrix ${step.matrix.length}×${step.matrix[0].length} · target ${step.target} · start ${position(0, step.matrix[0].length - 1)}`,
      `matrix ${step.matrix.length}×${step.matrix[0].length} · target ${step.target} · start ${position(0, step.matrix[0].length - 1)}`,
    );
    if (step.kind === "approach") return t(
      "staircase: equal → found · greater → left · less → down",
      "staircase: equal → found · greater → left · less → down",
    );
    if (step.kind === "move") return `${position(step.before.row, step.before.col)} (${step.value}) ${step.value > step.target ? ">" : "<"} ${step.target} → ${step.move} → ${position(step.after.row, step.after.col)}`;
    if (step.kind === "found") return `found ${step.target} at ${position(step.current.row, step.current.col)} after ${step.comparisons} comparisons`;
    if (step.kind === "exhausted") return `${position(step.current.row, step.current.col)} (${step.value}) ${step.value > step.target ? ">" : "<"} ${step.target} → ${step.move} would leave the matrix; no search area`;
    return `result: ${step.found ? "found" : "not_found"} · path ${step.path.length} · comparisons ${step.comparisons}`;
  }

  function legendItem(className, text) {
    const item = element("span", "kth-legend-item");
    item.append(element("span", `kth-legend-dot ${className}`), element("span", "", text));
    return item;
  }

  function buildSteps(matrixData, targetValue) {
    const rows = matrixData.length;
    const cols = matrixData[0].length;
    const start = { row: 0, col: cols - 1 };
    const steps = [
      {
        kind: "intro",
        matrix: matrixData,
        target: targetValue,
        current: start,
        before: null,
        after: null,
        move: null,
        value: matrixData[start.row][start.col],
        path: [[start.row, start.col]],
        remaining: fullRemaining(rows, cols),
        found: false,
        position: null,
        comparisons: 0,
      },
      {
        kind: "approach",
        matrix: matrixData,
        target: targetValue,
        current: start,
        before: null,
        after: null,
        move: null,
        value: matrixData[start.row][start.col],
        path: [[start.row, start.col]],
        remaining: fullRemaining(rows, cols),
        found: false,
        position: null,
        comparisons: 0,
      },
    ];
    let row = start.row;
    let col = start.col;
    let path = [[start.row, start.col]];
    let last = steps[steps.length - 1];
    while (row < rows && col >= 0) {
      const value = matrixData[row][col];
      if (value === targetValue) {
        steps.push({
          kind: "found",
          matrix: matrixData,
          target: targetValue,
          current: { row, col },
          before: { row, col },
          after: { row, col },
          move: null,
          value,
          path: [...path],
          remaining: cellRemaining(rows, cols, row, col),
          found: true,
          position: [row, col],
          comparisons: path.length,
        });
        last = steps[steps.length - 1];
        break;
      }
      const move = value > targetValue ? "left" : "down";
      const next = move === "left" ? { row, col: col - 1 } : { row: row + 1, col };
      if (next.row >= rows || next.col < 0) {
        steps.push({
          kind: "exhausted",
          matrix: matrixData,
          target: targetValue,
          current: { row, col },
          before: { row, col },
          after: null,
          move,
          value,
          path: [...path],
          remaining: null,
          found: false,
          position: null,
          comparisons: path.length,
        });
        last = steps[steps.length - 1];
        break;
      }
      path.push([next.row, next.col]);
      steps.push({
        kind: "move",
        matrix: matrixData,
        target: targetValue,
        current: next,
        before: { row, col },
        after: next,
        move,
        value,
        path: [...path],
        remaining: remainingFor(rows, cols, next.row, next.col),
        found: false,
        position: null,
        comparisons: path.length,
      });
      last = steps[steps.length - 1];
      row = next.row;
      col = next.col;
    }
    steps.push({
      kind: "done",
      matrix: matrixData,
      target: targetValue,
      current: last.current,
      before: null,
      after: null,
      move: null,
      value: last.value,
      path: [...path],
      remaining: last.remaining,
      found: last.found,
      position: last.position,
      comparisons: path.length,
    });
    return steps;
  }

  function parseMatrix(raw) {
    const lines = raw.split(/[;\n]+/).map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) return { error: t("กรุณาใส่เมทริกซ์", "Enter a matrix") };
    if (lines.length > MAX_DIM) return { error: t(`เมทริกซ์มีได้สูงสุด ${MAX_DIM} แถว`, `A matrix can have at most ${MAX_DIM} rows`) };
    const rows = lines.map((line, index) => {
      const parts = line.split(/[,\s]+/).filter(Boolean);
      if (parts.length === 0 || !parts.every((part) => /^-?\d+$/.test(part))) {
        return { error: t(`แถว ${index + 1} มีค่าที่ไม่ใช่จำนวนเต็ม`, `Row ${index + 1} contains a non-integer`) };
      }
      return parts.map(Number);
    });
    const cols = rows[0].length;
    if (cols > MAX_DIM) return { error: t(`แต่ละแถวมีได้สูงสุด ${MAX_DIM} คอลัมน์`, `Each row can have at most ${MAX_DIM} columns`) };
    if (rows.some((row) => row.length !== cols)) {
      return { error: t("ทุกแถวต้องมีจำนวนคอลัมน์เท่ากัน", "Every row must have the same number of columns") };
    }
    for (let r = 0; r < rows.length; r += 1) {
      for (let c = 1; c < cols; c += 1) {
        if (rows[r][c] < rows[r][c - 1]) return { error: t(`แถว ${r + 1} ไม่เรียงจากน้อยไปมาก`, `Row ${r + 1} is not sorted left to right`) };
      }
    }
    for (let c = 0; c < cols; c += 1) {
      for (let r = 1; r < rows.length; r += 1) {
        if (rows[r][c] < rows[r - 1][c]) return { error: t(`คอลัมน์ ${c + 1} ไม่เรียงจากบนลงล่าง`, `Column ${c + 1} is not sorted top to bottom`) };
      }
    }
    return { matrix: rows };
  }

  function parseTarget(raw) {
    const value = raw.trim();
    if (!/^-?\d+$/.test(value)) return { error: t("target ต้องเป็นจำนวนเต็ม", "target must be an integer") };
    return { target: Number(value) };
  }

  function randomMatrix(rows, cols, valueLimit) {
    const total = rows * cols;
    const values = Array.from({ length: total }, () => randomInteger(0, valueLimit));
    values.sort((a, b) => a - b);
    let index = 0;
    return Array.from({ length: rows }, () => Array.from({ length: cols }, () => values[index++]));
  }

  function randomTarget(matrixData, wantsFound) {
    const present = new Set(matrixData.flat());
    if (wantsFound) {
      const r = randomInteger(0, matrixData.length - 1);
      const c = randomInteger(0, matrixData[0].length - 1);
      return matrixData[r][c];
    }
    const values = [...present];
    const min = Math.min(...values);
    const max = Math.max(...values);
    let candidate = randomInteger(min - 1, max + 1);
    let guard = 0;
    while (present.has(candidate) && guard < 1000) {
      candidate = randomInteger(min - 1000, max + 1000);
      guard += 1;
    }
    if (present.has(candidate)) {
      candidate = min - 1;
      while (present.has(candidate)) candidate -= 1;
    }
    return candidate;
  }

  function fullRemaining(rows, cols) {
    return { rowStart: 0, rowEnd: rows - 1, colStart: 0, colEnd: cols - 1 };
  }

  function remainingFor(rows, cols, row, col) {
    return { rowStart: row, rowEnd: rows - 1, colStart: 0, colEnd: col };
  }

  function cellRemaining(rows, cols, row, col) {
    return { rowStart: row, rowEnd: row, colStart: col, colEnd: col };
  }

  function remainingCells(remaining) {
    if (!remaining) return 0;
    return (remaining.rowEnd - remaining.rowStart + 1) * (remaining.colEnd - remaining.colStart + 1);
  }

  function remainingText(remaining) {
    if (!remaining) return t("ไม่มี", "none");
    if (remaining.rowStart === remaining.rowEnd && remaining.colStart === remaining.colEnd) {
      return t(`ช่อง (${remaining.rowStart + 1}, ${remaining.colStart + 1})`, `cell (${remaining.rowStart + 1}, ${remaining.colStart + 1})`);
    }
    return t(
      `แถว ${remaining.rowStart + 1}–${remaining.rowEnd + 1} · คอลัมน์ 1–${remaining.colEnd + 1}`,
      `rows ${remaining.rowStart + 1}–${remaining.rowEnd + 1} · columns 1–${remaining.colEnd + 1}`,
    );
  }

  function position(row, col) {
    return `(${row + 1}, ${col + 1})`;
  }

  function kindLabel(kind) {
    switch (kind) {
      case "intro": return t("เริ่มต้น", "intro");
      case "approach": return t("วิธี", "approach");
      case "move": return t("เคลื่อนที่", "move");
      case "found": return t("พบ", "found");
      case "exhausted": return t("ตรวจครบ", "exhausted");
      default: return t("สรุป", "done");
    }
  }
}
