import {
  actionButton,
  answerPanel,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import {
  LIMITS,
  buildSteps,
  createRng,
  generateBox,
  parseGridAnswer,
} from "./rotating-box-core.js?v=2";

function newSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

function stat(label, value) {
  const wrap = element("div", "rtb-stat");
  wrap.append(element("span", "", label), element("strong", "", String(value)));
  return wrap;
}

function legendRow(symbol, label, className) {
  const row = element("div", "rtb-legend-row");
  row.append(
    element("span", `rtb-swatch ${className}`, symbol),
    element("span", "", label),
  );
  return row;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("หมุนกล่องให้หินตก", "Rotating the Box"),
    description: t(
      "หมุนกระดาน 90 องศาตามเข็มนาฬิกา ก่อนแล้วค่อยให้หินตกลงในแต่ละคอลัมน์ของกระดานหลังหมุน ดูผลทีละขั้นและตรวจคำตอบได้",
      "Rotate the box 90 degrees clockwise first, then let the stones fall in each column of the rotated board. Follow each step and check your answer.",
    ),
  });

  let rows = 5;
  let cols = 5;
  let board = generateBox({ rows, cols, rng: createRng(newSeed()) }).box;
  let steps = buildSteps(board);
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;
  let answer = null;

  const boardEl = element("div", "rtb-board");
  const stages = element("div", "rtb-stages");

  const sourcePane = element("section", "rtb-pane");
  const sourceHead = element("div", "rtb-pane-head");
  const sourceTitle = element("h3", "rtb-pane-title", t("ก่อนหมุน", "Before rotation"));
  const sourceMeta = element("span", "rtb-pane-meta", "");
  sourceHead.append(sourceTitle, sourceMeta);
  const sourceScroll = element("div", "rtb-scroll");
  const sourceGrid = element("div", "rtb-grid");
  sourceGrid.setAttribute("role", "grid");
  sourceGrid.setAttribute("aria-label", t("กระดานก่อนหมุน", "Before-rotation board"));
  sourceScroll.append(sourceGrid);
  sourcePane.append(sourceHead, sourceScroll);

  const targetPane = element("section", "rtb-pane");
  const targetHead = element("div", "rtb-pane-head");
  const targetTitle = element("h3", "rtb-pane-title", t("หลังหมุน", "After rotation"));
  const targetMeta = element("span", "rtb-pane-meta", "");
  targetHead.append(targetTitle, targetMeta);
  const targetScroll = element("div", "rtb-scroll");
  const targetGrid = element("div", "rtb-grid");
  targetGrid.setAttribute("role", "grid");
  targetGrid.setAttribute("aria-label", t("กระดานหลังหมุน", "After-rotation board"));
  targetScroll.append(targetGrid);
  targetPane.append(targetHead, targetScroll);

  const inspector = element("section", "rtb-inspector");
  const inspectorHead = element("div", "rtb-inspector-head");
  const inspectorTitle = element("h3", "rtb-inspector-title", "");
  const inspectorNote = element("p", "rtb-inspector-note", "");
  inspectorHead.append(inspectorTitle, inspectorNote);
  const inspectorCols = element("div", "rtb-inspector-cols");
  const beforeStrip = element("div", "rtb-strip");
  const afterStrip = element("div", "rtb-strip");
  inspectorCols.append(beforeStrip, afterStrip);
  inspector.append(inspectorHead, inspectorCols);

  stages.append(sourcePane, targetPane, inspector);
  boardEl.append(stages);

  const stepCard = element("section", "rtb-step-card");
  const kicker = element("p", "rtb-kicker");
  const stepTitle = element("h3", "rtb-step-title");
  const stepBody = element("p", "rtb-step-body");
  const stepMath = element("p", "rtb-step-math");
  stepCard.append(kicker, stepTitle, stepBody, stepMath);
  boardEl.append(stepCard);

  const stats = element("div", "rtb-stats");
  boardEl.append(stats);

  const logCard = element("section", "rtb-log-card");
  const logHead = element("div", "rtb-log-head");
  logHead.append(
    element("p", "rtb-card-title", t("ลำดับขั้น", "Step log")),
    element("span", "rtb-card-meta", t("เฉพาะขั้นที่ผ่านมา", "Only steps so far")),
  );
  const log = element("ol", "rtb-log");
  log.setAttribute("aria-label", t("ลำดับขั้นที่ผ่านมา", "Steps so far"));
  logCard.append(logHead, log);
  boardEl.append(logCard);

  shell.board.append(boardEl);

  const ideaList = element("ol", "rtb-idea-list");
  ideaList.append(
    element("li", "", t(
      "เริ่มจากการหมุน 90 องศาตามเข็มนาฬิกา ก่อน แล้วค่อยประมวลผลคอลัมน์ของกระดานใหม่",
      "Start by rotating the box 90 degrees clockwise, then process the columns of the new board.",
    )),
    element("li", "", t(
      "ในกระดานหลังหมุน คอลัมน์ที่มีสิ่งกีดขวางจะหยุดหินไว้ด้านบน",
      "In the rotated board, a column with an obstacle stops the stones above it.",
    )),
    element("li", "", t(
      "การหมุนย้ายแต่ละแถวเป็นคอลัมน์ เริ่มจากแถวล่างขึ้นบนในส่วนตัวช่วย และลำดับบน–ล่างคงเดิม",
      "Rotation turns each row into a column; the step view starts from the bottom row upward, and the top-to-bottom order is preserved.",
    )),
  );
  sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("หมุนก่อน แล้วค่อยให้หินตกลง", "Rotate first, then let stones fall"),
    t(
      "หมุนกระดาน 90 องศาตามเข็มนาฬิกา แล้วค่อยให้หิน '#' ลงในแต่ละคอลัมน์ของกระดานหลังหมุนจนถึงพื้นหรือหยุดตรง '*' กระดานเดิมถูกทำให้ตั้งต้นอยู่แล้ว แต่หลังหมุนหินบางก้อนอาจตกลงได้",
      "Rotate the box 90 degrees clockwise, then let the stones '#' fall in each column of the rotated box until they reach the floor or stop at '*'. The input box is already settled, but after rotation some stones may still fall.",
    ),
  ).append(ideaList);

  const legend = element("div", "rtb-legend");
  legend.append(
    legendRow("#", t("หิน — ตกลงลงได้", "Stone — can fall"), "is-stone"),
    legendRow("*", t("สิ่งกีดขวาง — หยุดหิน", "Obstacle — stops stones"), "is-obstacle"),
    legendRow("·", t("ช่องว่าง", "Empty cell"), "is-empty"),
    legendRow("↘", t("หินที่เคลื่อนในขั้นนี้", "Stone that moved in this step"), "is-moved"),
    legendRow("▌", t("คอลัมน์ที่กำลังประมวลผล", "Column being processed"), "is-active"),
    legendRow("▤", t("คอลัมน์ที่เติมในขั้นหมุน", "Column filled during rotation"), "is-new"),
  );
  sidePanel(
    shell.sidebar,
    t("สัญลักษณ์", "Legend"),
    t("สิ่งที่เห็นบนกระดาน", "What the marks mean"),
    t(
      "จุดประเมินแต่ละขั้นจะชี้ไปที่คอลัมน์หรือแถวที่ทำงานอยู่ และไฮไลต์เซลล์ที่เปลี่ยน",
      "Each step highlights the column or row being worked on and the cells that changed.",
    ),
  ).append(legend);

  sidePanel(
    shell.sidebar,
    t("วิธีกรอก", "How to enter"),
    t("รูปแบบคำตอบ", "Answer format"),
    t(
      "แต่ละแถวคือหนึ่งบรรทัด แยกด้วย ; หรือบรรทัดใหม่ ใช้ . ช่องว่าง # หิน * สิ่งกีดขวาง",
      "Each row is one line, separated by ; or a new line. Use . for empty, # for stone, and * for obstacle.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาดกระดาน", "Board dimensions"),
    t("เลือกจำนวนแถวและคอลัมน์", "Choose rows and columns"),
  );
  const rowsField = labelledInput(t(`แถว (${LIMITS.minRows}–${LIMITS.maxRows})`, `Rows (${LIMITS.minRows}–${LIMITS.maxRows})`), {
    type: "number",
    value: rows,
    min: LIMITS.minRows,
    max: LIMITS.maxRows,
    step: 1,
  });
  const colsField = labelledInput(t(`คอลัมน์ (${LIMITS.minCols}–${LIMITS.maxCols})`, `Columns (${LIMITS.minCols}–${LIMITS.maxCols})`), {
    type: "number",
    value: cols,
    min: LIMITS.minCols,
    max: LIMITS.maxCols,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("ค่าที่เลือกจะใช้สร้างกระดานใหม่ทันที (ไม่ใช่เพดานการสุ่ม)", "The chosen values create a new board immediately (not a randomization ceiling)."),
  );
  const applySettingsButton = actionButton(
    t("ใช้ขนาดและสุ่มกระดานใหม่", "Apply size and create a new board"),
    applySettings,
    "button-outline",
  );
  applySettingsButton.dataset.action = "apply";
  settings.append(rowsField.label, colsField.label, settingsHint, applySettingsButton);

  answer = answerPanel(shell, {
    title: t("กระดานสุดท้าย", "Final box"),
    label: t("ใส่กระดานสุดท้าย", "Enter the final box"),
    placeholder: "##;*.;..",
    validate(raw) {
      const expected = steps[steps.length - 1].target;
      const result = parseGridAnswer(raw, expected);
      if (result.ok) {
        return { ok: true, message: t("ถูกต้อง! นี่คือกระดานสุดท้าย", "Correct! This is the final box.") };
      }
      if (result.code === "empty") {
        return { ok: false, message: t("ใส่กระดานสุดท้ายก่อนตรวจ", "Enter the final box before checking.") };
      }
      if (result.code === "shape") {
        return {
          ok: false,
          message: t(
            `ต้องเป็น ${result.expectedRows} แถว แถวละ ${result.expectedCols} ตัว`,
            `Expected ${result.expectedRows} rows of ${result.expectedCols} characters.`,
          ),
        };
      }
      if (result.code === "character") {
        return {
          ok: false,
          message: t(
            `ใช้ได้เฉพาะ . # * (พบ "${result.character}")`,
            `Use only . # * (found "${result.character}").`,
          ),
        };
      }
      return {
        ok: false,
        message: t(
          `ยังไม่ตรง — มี ${result.mismatches.length} ช่องที่ต่าง`,
          `Not yet — ${result.mismatches.length} cells differ.`,
        ),
      };
    },
  });

  const answerHint = element("p", "module-side-description", "");
  shell.sidebar.insertBefore(answer.panel, shell.sidebar.firstChild);
  shell.sidebar.insertBefore(answerHint, answer.panel);
  function updateAnswerHint() {
    const finalStep = steps[steps.length - 1];
    answerHint.textContent = t(
      `กระดานสุดท้าย: ${finalStep.targetRows} แถว × ${finalStep.targetCols} คอลัมน์ · แต่ละแถว ${finalStep.targetCols} ตัว`,
      `Final box: ${finalStep.targetRows} rows × ${finalStep.targetCols} columns · each row ${finalStep.targetCols} characters`,
    );
  }

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  loadBoard();
  updateAnswerHint();
  render();

  function loadBoard() {
    const generated = generateBox({ rows, cols, rng: createRng(newSeed()) });
    board = generated.box;
    steps = buildSteps(board);
    stepIndex = 0;
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    auto = false;
  }

  function showStep(index) {
    stopAuto();
    stepIndex = index;
    if (!answer.isSolved()) answer.reset();
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex < steps.length - 1) showStep(stepIndex + 1);
  }

  function previousStep() {
    stopAuto();
    if (stepIndex > 0) showStep(stepIndex - 1);
  }

  function jumpToResult() {
    stopAuto();
    if (stepIndex < steps.length - 1) showStep(steps.length - 1);
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    loadBoard();
    answer.reset();
    updateAnswerHint();
    clearFeedback(shell);
    render();
    setStatus(shell, t("สร้างกระดานใหม่แล้ว", "Created a new box."), "success");
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    auto = true;
    render();
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (!answer.isSolved()) answer.reset();
      render();
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
      }
    }, 1100);
  }

  function applySettings() {
    const nextRows = rowsField.input.valueAsNumber;
    const nextCols = colsField.input.valueAsNumber;
    const validRows = Number.isInteger(nextRows) && nextRows >= LIMITS.minRows && nextRows <= LIMITS.maxRows;
    const validCols = Number.isInteger(nextCols) && nextCols >= LIMITS.minCols && nextCols <= LIMITS.maxCols;
    rowsField.input.setCustomValidity(
      validRows ? "" : t(`ใส่จำนวนแถว ${LIMITS.minRows}–${LIMITS.maxRows}`, `Enter rows ${LIMITS.minRows}–${LIMITS.maxRows}.`),
    );
    colsField.input.setCustomValidity(
      validCols ? "" : t(`ใส่จำนวนคอลัมน์ ${LIMITS.minCols}–${LIMITS.maxCols}`, `Enter columns ${LIMITS.minCols}–${LIMITS.maxCols}.`),
    );
    if (!rowsField.input.reportValidity() || !colsField.input.reportValidity()) {
      setStatus(shell, t("ค่าตั้งค่าไม่ถูกต้อง ใช้แถว/คอลัมน์ 2–8", "Invalid settings: rows/columns must be 2–8."), "error");
      return;
    }
    rows = nextRows;
    cols = nextCols;
    stopAuto();
    loadBoard();
    answer.reset();
    updateAnswerHint();
    clearFeedback(shell);
    render();
    setStatus(shell, t("ใช้ขนาดใหม่และสร้างกระดานแล้ว", "Applied the new size and created a new box."), "success");
  }

  function movedSetFor(step) {
    const set = new Set();
    const before = [];
    const after = [];
    for (let row = 0; row < step.columnBefore.length; row += 1) {
      if (step.columnBefore[row] === "#") before.push(row);
      if (step.columnAfter[row] === "#") after.push(row);
    }
    for (let index = 0; index < before.length; index += 1) {
      if (before[index] < after[index]) set.add(after[index] * step.sourceCols + step.column);
    }
    return set;
  }

  function renderGrid(gridEl, grid, options) {
    const {
      rows: gridRows,
      cols: gridCols,
      filledColumns = 0,
      activeRow = -1,
      activeCol = -1,
      movedCells = null,
      newColumn = -1,
      final = false,
      pending = false,
    } = options;
    gridEl.style.setProperty("--rtb-rows", String(gridRows));
    gridEl.style.setProperty("--rtb-cols", String(gridCols));
    const fragment = document.createDocumentFragment();
    fragment.append(element("div", "rtb-corner"));
    for (let col = 0; col < gridCols; col += 1) {
      fragment.append(element("div", "rtb-header", String(col + 1)));
    }
    for (let row = 0; row < gridRows; row += 1) {
      fragment.append(element("div", "rtb-header rtb-row-header", String(row + 1)));
      for (let col = 0; col < gridCols; col += 1) {
        const isPending = pending && col >= filledColumns;
        const value = isPending ? "·" : grid[row][col];
        const classes = ["rtb-cell"];
        if (isPending) classes.push("is-pending");
        else if (value === "#") classes.push("is-stone");
        else if (value === "*") classes.push("is-obstacle");
        else classes.push("is-empty");

        if (!isPending && movedCells?.has(row * gridCols + col)) classes.push("is-moved");
        if (!isPending && newColumn === col) classes.push("is-new");
        if (!isPending && activeRow === row) classes.push("is-active-row");
        if (!isPending && activeCol === col) classes.push("is-active-col");
        if (final) classes.push("is-final");
        if (isPending) classes.push("is-flash");

        const cell = element("div", classes.join(" "), value);
        cell.setAttribute("role", "gridcell");
        const state = isPending
          ? t("ยังไม่แสดง", "not shown yet")
          : value === "#"
            ? t("หิน", "stone")
            : value === "*"
              ? t("สิ่งกีดขวาง", "obstacle")
              : t("ช่องว่าง", "empty");
        cell.setAttribute(
          "aria-label",
          t(`แถว ${row + 1} คอลัมน์ ${col + 1} ${state}`, `row ${row + 1}, column ${col + 1}, ${state}`),
        );
        fragment.append(cell);
      }
    }
    gridEl.replaceChildren(fragment);
  }

  function stripCell(value, row, movedRows) {
    const classes = ["rtb-strip-cell"];
    if (value === "#") classes.push("is-stone");
    else if (value === "*") classes.push("is-obstacle");
    else classes.push("is-empty");
    if (movedRows.has(row)) classes.push("is-moved");
    return element("div", classes.join(" "), value === "." ? "·" : value);
  }

  function renderInspector(step) {
    if (step.type !== "gravity") {
      inspector.hidden = true;
      return;
    }
    inspector.hidden = false;
    const before = [];
    const after = [];
    const movedRows = new Set();
    for (let row = 0; row < step.columnBefore.length; row += 1) {
      if (step.columnBefore[row] === "#") before.push(row);
      if (step.columnAfter[row] === "#") after.push(row);
    }
    for (let index = 0; index < before.length; index += 1) {
      if (before[index] < after[index]) movedRows.add(after[index]);
    }
    inspectorTitle.textContent = t(
      `คอลัมน์ ${step.column + 1} · หินเคลื่อน ${step.moved} ก้อน`,
      `Column ${step.column + 1} · ${step.moved} stone(s) moved`,
    );
    inspectorNote.textContent = step.blocked
      ? t("มี * กั้นหินไว้", "An obstacle blocks the stones.")
      : t("หินลงถึงพื้นหรือช่องต่อจากหิน", "Stones fall to the floor or stop at the next stone.");
    beforeStrip.replaceChildren(
      element("p", "rtb-strip-title", t("ก่อน / before", "Before")),
      ...step.columnBefore.map((value, row) => stripCell(value, row, new Set())),
    );
    afterStrip.replaceChildren(
      element("p", "rtb-strip-title", t("หลัง / after", "After")),
      ...step.columnAfter.map((value, row) => stripCell(value, row, movedRows)),
    );
  }

  function renderStep(step) {
    if (step.type === "intro") {
      kicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t("หมุนก่อน แล้วค่อยให้หินตกลง", "Rotate first, then let stones fall");
      stepBody.textContent = t(
        "กระดานมี '#' หิน, '*' สิ่งกีดขวาง, และ '.' ช่องว่าง ให้หมุนกระดาน 90 องศาตามเข็มนาฬิกาแล้วค่อยให้หินตกลงในแต่ละคอลัมน์ของกระดานหลังหมุนจนถึงพื้นหรือหยุดตรง '*' กระดานเดิมตั้งต้นอยู่แล้ว แต่หลังหมุนหินบางก้อนอาจตกลงได้",
        "The board has '#' stones, '*' obstacles, and '.' empty cells. Rotate the box 90 degrees clockwise first, then let the stones fall in each column of the rotated board until they reach the floor or stop at '*'. The input is already settled, but some stones may fall after rotation.",
      );
      stepMath.textContent = t(
        `หิน ${step.stones} · สิ่งกีดขวาง ${step.obstacles} · ขนาดเริ่ม ${step.rows}×${step.cols} → ขนาดใหม่ ${step.targetRows}×${step.targetCols}\nกฎ: หมุนก่อน แล้วค่อย gravity รายคอลัมน์ของกระดานหลังหมุน`,
        `Stones ${step.stones} · obstacles ${step.obstacles} · start size ${step.rows}×${step.cols} → new size ${step.targetRows}×${step.targetCols}\nRule: rotate first, then gravity per column of the rotated board`,
      );
      return;
    }

    if (step.type === "gravity") {
      const column = step.column + 1;
      kicker.textContent = t(`แรงโน้มถ่วง · คอลัมน์ ${column}`, `Gravity · column ${column}`);
      stepTitle.textContent = step.moved > 0
        ? t(`คอลัมน์ ${column}: หิน ${step.moved} ก้อนตกลงมา`, `Column ${column}: ${step.moved} stone(s) fell`)
        : t(`คอลัมน์ ${column}: หินอยู่ในที่เดิม`, `Column ${column}: stones did not move`);
      stepBody.textContent = step.moved === 0
        ? t(
            `คอลัมน์ ${column} ไม่มีช่องว่างให้หินลง หรือไม่มีหินเลย ดูภาพก่อน/หลังด้านล่าง`,
            `Column ${column} has no space for stones to fall, or no stones. Compare before and after below.`,
          )
        : t(
            `อ่านคอลัมน์ ${column} จากล่างขึ้นบน: หินเติมช่องว่างลงล่างและหยุดเมื่อถึง * หรือพื้น แล้วคอลัมน์ถัดไปจะถูกประมวลผล`,
            `Read column ${column} from the bottom up: stones fill empty spaces downward and stop at * or the floor. Then the next column is processed.`,
          );
      if (step.blocked) stepBody.textContent += t(" มี * กั้นหินไว้", " An obstacle blocks the stones.");
      stepMath.textContent = t(
        `คอลัมน์ ${column}: ${step.columnBefore.join("")} → ${step.columnAfter.join("")} · หินเคลื่อน ${step.moved}`,
        `Column ${column}: ${step.columnBefore.join("")} → ${step.columnAfter.join("")} · moved ${step.moved}`,
      );
      return;
    }

    if (step.type === "rotate") {
      const sourceRow = step.row + 1;
      const targetColumn = step.targetColumn + 1;
      kicker.textContent = t(
        `หมุน · แถว ${sourceRow} (จากล่างขึ้นบน) → คอลัมน์ ${targetColumn}`,
        `Rotate · row ${sourceRow} (bottom-up) → column ${targetColumn}`,
      );
      stepTitle.textContent = t(
        `แถว ${sourceRow} กลายเป็นคอลัมน์ ${targetColumn} (บน–ล่างคงเดิม)`,
        `Row ${sourceRow} becomes column ${targetColumn} (top-to-bottom preserved)`,
      );
      stepBody.textContent = t(
        `เริ่มจากแถวล่างขึ้นบน: แถว ${sourceRow} ของกระดานเดิมถูกวางเป็นคอลัมน์ ${targetColumn} ของกระดานหลังหมุน ช่องบนสุดอยู่บนและช่องล่างอยู่ล่าง คอลัมน์ที่เติมใหม่จะถูกไฮไลต์`,
        `Start from the bottom row: row ${sourceRow} of the original box becomes column ${targetColumn} of the rotated box, with its top cell on top and its bottom cell on the bottom. The newly filled column is highlighted.`,
      );
      stepMath.textContent = t(
        `new[${step.targetColumn}][col] = old[${step.row}][col]\nตัวอย่าง: old(${sourceRow},1) → new(${targetColumn},1) · คอลัมน์ ${targetColumn}/${step.targetCols}`,
        `new[${step.targetColumn}][col] = old[${step.row}][col]\nExample: old(${sourceRow},1) → new(${targetColumn},1) · column ${targetColumn}/${step.targetCols}`,
      );
      return;
    }

    kicker.textContent = t("สรุป", "Result");
    stepTitle.textContent = t("หมุนและตกครบ", "Rotated and settled");
    stepBody.textContent = t(
      `หมุนกระดานเดิม ${step.sourceRows}×${step.sourceCols} ก่อน แล้วค่อย gravity ${step.targetCols} คอลัมน์ของกระดานหลังหมุน กระดานสุดท้ายมี ${step.targetRows} แถว × ${step.targetCols} คอลัมน์; หินที่เคลื่อนทั้งหมด ${step.movedTotal} ก้อน กรอกตารางนี้ในช่องตรวจคำตอบด้านข้าง`,
      `Rotate the original ${step.sourceRows}×${step.sourceCols} board first, then apply gravity to its ${step.targetCols} columns. The final box has ${step.targetRows} rows × ${step.targetCols} columns; ${step.movedTotal} stone(s) moved in total. Enter this grid in the answer panel on the side.`,
    );
    stepMath.textContent = t(
      `size = ${step.targetRows}×${step.targetCols} · stones moved = ${step.movedTotal}`,
      `size = ${step.targetRows}×${step.targetCols} · stones moved = ${step.movedTotal}`,
    );
  }

  function renderStats(step) {
    stats.replaceChildren(
      stat(t("ขั้น", "Step"), `${stepIndex + 1} / ${steps.length}`),
      stat(t("คอลัมน์ที่ประมวลผล", "Columns processed"), `${step.processedColumns} / ${step.targetCols}`),
      stat(t("คอลัมน์หลังหมุนที่เติม", "Target columns filled"), `${step.filledColumns} / ${step.targetCols}`),
      stat(t("หินที่เคลื่อน", "Stones moved"), String(step.movedTotal)),
      stat(t("หิน", "Stones"), String(step.stones)),
      stat(t("สิ่งกีดขวาง", "Obstacles"), String(step.obstacles)),
    );
  }

  function renderLog(step) {
    const entries = steps.slice(0, stepIndex + 1).map((item, index) => {
      const li = element("li", index === stepIndex ? "is-current" : "");
      li.append(element("span", "rtb-log-index", String(index + 1)));
      let text;
      if (item.type === "intro") {
        text = t(`เริ่มต้น — กระดาน ${item.rows}×${item.cols}`, `Start — ${item.rows}×${item.cols} board`);
      } else if (item.type === "gravity") {
        text = t(
          `คอลัมน์ ${item.column + 1} / ${item.targetCols} — หินเคลื่อน ${item.moved} ก้อน${item.blocked ? " (ติด *)" : ""}`,
          `Column ${item.column + 1} / ${item.targetCols} — ${item.moved} stone(s) moved${item.blocked ? " (blocked by *)" : ""}`,
        );
      } else if (item.type === "rotate") {
        text = t(
          `แถว ${item.row + 1} → คอลัมน์ ${item.targetColumn + 1} — เติมคอลัมน์ ${item.filledColumns}/${item.targetCols}`,
          `Row ${item.row + 1} → column ${item.targetColumn + 1} — filled column ${item.filledColumns}/${item.targetCols}`,
        );
      } else {
        text = t(`สรุป — กระดานสุดท้าย ${item.targetRows}×${item.targetCols}`, `Summary — ${item.targetRows}×${item.targetCols} final box`);
      }
      li.append(document.createTextNode(text));
      return li;
    });
    log.replaceChildren(...entries);
  }

  function renderStatus(step) {
    if (step.type === "intro") {
      setStatus(shell, t("กดขั้นถัดไปเพื่อเริ่มหมุน", "Press Next step to start with the first rotation."));
    } else if (step.type === "gravity") {
      setStatus(
        shell,
        t(
          `คอลัมน์ ${step.column + 1} / ${step.targetCols} · หินเคลื่อน ${step.moved} ก้อน`,
          `Column ${step.column + 1} / ${step.targetCols} · ${step.moved} stone(s) moved`,
        ),
      );
    } else if (step.type === "rotate") {
      setStatus(
        shell,
        t(
          `แถว ${step.row + 1} / ${step.rows} → คอลัมน์ ${step.targetColumn + 1} / ${step.targetCols}`,
          `Row ${step.row + 1} / ${step.rows} → column ${step.targetColumn + 1} / ${step.targetCols}`,
        ),
      );
    } else {
      setStatus(shell, t("ครบทุกขั้น — กระดานล่างขวาคือคำตอบ; ตรวจคำตอบได้", "All steps done — the right-hand grid is the answer; check it."), "success");
    }
  }

  function render() {
    const step = steps[stepIndex];
    const sourceOptions = { rows: step.sourceRows, cols: step.sourceCols, pending: false };
    if (step.type === "gravity") {
      sourceOptions.activeCol = step.column;
      sourceOptions.movedCells = movedSetFor(step);
    } else if (step.type === "rotate") {
      sourceOptions.activeRow = step.row;
    }
    renderGrid(sourceGrid, step.box, sourceOptions);

    const targetOptions = {
      rows: step.targetRows,
      cols: step.targetCols,
      filledColumns: step.filledColumns,
      pending: step.type !== "done",
      final: step.type === "done",
    };
    if (step.type === "rotate") {
      targetOptions.activeCol = step.targetColumn;
      targetOptions.newColumn = step.targetColumn;
    } else if (step.type === "gravity") {
      targetOptions.activeCol = step.column;
      targetOptions.newColumn = step.column;
    }
    renderGrid(targetGrid, step.target, targetOptions);

    const sourceLabel = step.type === "gravity"
      ? t("หลังหมุน ก่อนตก", "After rotation, before falling")
      : step.type === "done"
        ? t("หลังตก", "After falling")
        : t("ก่อนหมุน", "Before rotation");
    const targetLabel = step.type === "done"
      ? t("ผลลัพธ์", "Result")
      : step.type === "gravity"
        ? t("หลังตก", "After falling")
        : t("หลังหมุน", "After rotation");
    sourceTitle.textContent = sourceLabel;
    targetTitle.textContent = targetLabel;

    const sourceNote = step.type === "gravity"
      ? t("หลังหมุน ก่อนตก", "after rotation, before falling")
      : step.type === "done"
        ? t("หลังตก", "after falling")
        : t("ก่อนหมุน", "before rotation");
    sourceMeta.textContent = `${step.sourceRows}×${step.sourceCols} · ${sourceNote}`;
    targetMeta.textContent = step.type === "done"
      ? t(`ครบ ${step.targetCols}/${step.targetCols} คอลัมน์`, `All ${step.targetCols}/${step.targetCols} columns filled`)
      : t(`${step.filledColumns}/${step.targetCols} คอลัมน์`, `${step.filledColumns}/${step.targetCols} columns`);

    renderInspector(step);
    renderStep(step);
    renderStats(step);
    renderLog(step);
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    renderStatus(step);
  }
}