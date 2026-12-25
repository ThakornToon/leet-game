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
} from "./shared.js?v=229";
import {
  LIMITS,
  buildSteps,
  createRng,
  generateBoard,
  parseAnswer,
} from "./special-positions-core.js?v=1";

function newSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

function chip(label, value, extraClass = "") {
  const item = element("span", `stat-chip ${extraClass}`.trim());
  item.append(document.createTextNode(`${label} `));
  item.append(element("strong", "", String(value)));
  return item;
}

function legendItem(className, label) {
  const item = element("span");
  const swatch = element("i", `sp-swatch ${className}`);
  item.append(swatch, document.createTextNode(label));
  return item;
}

function positionText([row, col]) {
  return `(แถว ${row + 1}, คอลัมน์ ${col + 1})`;
}

function positionTextEn([row, col]) {
  return `(row ${row + 1}, column ${col + 1})`;
}

function coordinateText([row, col]) {
  return `(${row + 1}, ${col + 1})`;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ตำแหน่งพิเศษในเมทริกซ์", "Special Positions in a Binary Matrix"),
    description: t(
      "นับช่อง 1 ที่ในแถวและคอลัมน์มี 1 เพียงตัวเดียว เดินทีละขั้นและตรวจคำตอบได้ทุกเมื่อ",
      "Count the ones that are the only 1 in both their row and their column. Walk the steps and check your answer at any time.",
    ),
  });

  let maxRows = LIMITS.maxRows;
  let maxCols = LIMITS.maxCols;
  let board = generateBoard({ maxRows, maxCols, rng: createRng(newSeed()) });
  let steps = buildSteps(board.matrix);
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const matrixScroll = element("div", "matrix-scroll");
  const matrix = element("div", "sp-matrix");
  matrix.setAttribute("role", "grid");
  matrix.setAttribute("aria-label", t("เมทริกซ์ของเกม", "Game matrix"));
  matrixScroll.append(matrix);

  const matrixCard = element("section", "sp-card");
  const matrixHead = element("div", "sp-card-head");
  const matrixTitle = element("p", "sp-card-title", t("กระดาน", "Matrix"));
  const matrixMeta = element("span", "sp-card-meta", "");
  matrixHead.append(matrixTitle, matrixMeta);

  const legend = element("div", "sp-legend");
  legend.append(
    legendItem("is-zero", t("ช่องว่าง (0)", "Empty (0)")),
    legendItem("is-one", t("มี 1", "Contains a 1")),
    legendItem("is-candidate", t("ผู้สมัคร: 1 เดียวในแถว/คอลัมน์ (ยังไม่ยืนยัน)", "Candidate: a single 1 in its row/column (not yet confirmed)")),
    legendItem("is-many", t("1 หลายตัว → ไม่ใช่ผู้สมัคร", "Multiple 1s → not a candidate")),
    legendItem("is-special", t("ตำแหน่งพิเศษ", "Special position")),
  );

  const sumsCard = element("section", "sp-sums");
  const rowSumsBlock = element("div", "sp-sum-block");
  const rowSumsTitle = element("p", "sp-sum-title", t("ผลรวมแต่ละแถว", "Row sums"));
  const rowSumsChips = element("div", "sp-sum-chips");
  rowSumsBlock.append(rowSumsTitle, rowSumsChips);
  const colSumsBlock = element("div", "sp-sum-block");
  const colSumsTitle = element("p", "sp-sum-title", t("ผลรวมแต่ละคอลัมน์", "Column sums"));
  const colSumsChips = element("div", "sp-sum-chips");
  colSumsBlock.append(colSumsTitle, colSumsChips);
  sumsCard.append(rowSumsBlock, colSumsBlock);

  matrixCard.append(matrixHead, matrixScroll, legend, sumsCard);

  const stepCard = element("section", "sp-step-card");
  const stepKicker = element("p", "sp-kicker");
  const stepTitle = element("h3", "");
  const stepBody = element("p", "sp-body");
  const stepMath = element("p", "sp-math");
  const resultChips = element("div", "sp-result-chips");
  resultChips.hidden = true;
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, resultChips);

  const statsRow = element("div", "stat-row sp-stats");
  const log = element("ol", "sp-log");
  log.setAttribute("aria-label", t("ลำดับขั้นที่ผ่านมา", "Steps so far"));

  const matrixLogCard = element("section", "sp-card sp-log-card");
  const logHead = element("div", "sp-card-head");
  logHead.append(
    element("p", "sp-card-title", t("ลำดับขั้น", "Step log")),
    element("span", "sp-card-meta", t("เฉพาะขั้นที่ผ่านมา", "Only steps so far")),
  );
  matrixLogCard.append(logHead, log);

  const stage = element("div", "sp-stage");
  stage.append(matrixCard, stepCard);
  const details = element("div", "sp-details");
  details.append(statsRow, matrixLogCard);
  shell.board.append(stage, details);

  const answer = answerPanel(shell, {
    title: t("จำนวนตำแหน่งพิเศษ", "Number of special positions"),
    label: t(
      "ใส่จำนวนตำแหน่งพิเศษ (0 ถ้าไม่มี)",
      "Enter the number of special positions (0 if none)",
    ),
    placeholder: t("เช่น 2", "e.g. 2"),
    validate(raw) {
      const expected = steps.at(-1).specialCount;
      const result = parseAnswer(raw, expected);
      if (result.ok) {
        const positions = steps.at(-1).specialSoFar;
        const list = positions.length
          ? positions.map(coordinateText).join(", ")
          : t("ไม่มี", "none");
        const countPhrase = expected === 1 ? "is 1 special position" : `are ${expected} special positions`;
        return {
          ok: true,
          message: t(
            `ถูกต้อง! มี ${expected} ตำแหน่งพิเศษ: ${list}`,
            `Correct! There ${countPhrase}: ${list}`,
          ),
        };
      }
      if (result.code === "empty") {
        return {
          ok: false,
          message: t(
            "ใส่จำนวนตำแหน่งพิเศษก่อน เช่น 0 ถ้าไม่มี",
            "Enter the number of special positions first, such as 0 if there are none.",
          ),
        };
      }
      if (result.code === "notInteger") {
        return { ok: false, message: t("ใช้จำนวนเต็มเท่านั้น", "Use whole numbers only.") };
      }
      if (result.code === "negative") {
        return { ok: false, message: t("จำนวนตำแหน่งไม่สามารถเป็นค่าลบได้", "The count cannot be negative.") };
      }
      const countPhrase = expected === 1 ? "there is 1 special position" : `there are ${expected} special positions`;
      return {
        ok: false,
        message: t(
          `ยังไม่ตรง — มี ${expected} ตำแหน่งพิเศษ เดินขั้นถัดไปเพื่อดูเหตุผล`,
          `Not yet — ${countPhrase}. Keep stepping to see why.`,
        ),
      };
    },
  });

  answer.panel.append(
    element(
      "p",
      "module-side-description",
      t(
        "ถ้าไม่มีช่องที่ผ่านทั้งสองเงื่อนไข ให้ใส่ 0",
        "If no cell passes both conditions, enter 0.",
      ),
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ขอบเขตขนาดกระดาน", "Board size limits"),
  );
  const rowsField = labelledInput(t(`แถวสูงสุด (${LIMITS.minRows}–${LIMITS.maxRows})`, `Maximum rows (${LIMITS.minRows}–${LIMITS.maxRows})`), {
    type: "number",
    value: maxRows,
    min: LIMITS.minRows,
    max: LIMITS.maxRows,
    step: 1,
  });
  const colsField = labelledInput(t(`คอลัมน์สูงสุด (${LIMITS.minCols}–${LIMITS.maxCols})`, `Maximum columns (${LIMITS.minCols}–${LIMITS.maxCols})`), {
    type: "number",
    value: maxCols,
    min: LIMITS.minCols,
    max: LIMITS.maxCols,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่านี้เป็นขอบเขตบนของขนาดกระดาน ขนาดใหม่จะสุ่มระหว่าง 3 กับค่าที่เลือก",
      "These are upper bounds. Each new board picks a size between 3 and the chosen maximum.",
    ),
  );
  const settingsApply = actionButton(
    t("ใช้ค่าและสร้างกระดานใหม่", "Apply and create a new board"),
    applySettings,
    "button-outline",
  );
  settings.append(rowsField.label, colsField.label, settingsHint, settingsApply);

  const ideaList = element("ol", "sp-idea-list");
  ideaList.append(
    element("li", "", t("นับ 1 ในแต่ละแถว", "Count the 1s in every row")),
    element("li", "", t("นับ 1 ในแต่ละคอลัมน์", "Count the 1s in every column")),
    element("li", "", t("ช่อง 1 ที่แถวและคอลัมน์มี 1 เพียงตัวคือตำแหน่งพิเศษ", "A 1 whose row and column each have one 1 is a special position")),
  );

  sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("สองเงื่อนไขของตำแหน่งพิเศษ", "Two conditions for a special position"),
    t(
      "ตำแหน่งพิเศษคือช่องที่มี 1 และในแถวเดิมมี 1 เพียงตัว ในคอลัมน์ก็มี 1 เพียงตัว เดี๋ยวนี้เราจึงนับ 1 แถวต่อแถว แล้วคอลัมน์ต่อคอลัมน์ และนำผลทั้งสองมาสรุป",
      "A special position is a 1 whose row contains exactly one 1 and whose column contains exactly one 1. We count the 1s row by row, then column by column, and combine the two results.",
    ),
  ).append(ideaList);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  render();

  function loadBoard() {
    board = generateBoard({ maxRows, maxCols, rng: createRng(newSeed()) });
    steps = buildSteps(board.matrix);
    stepIndex = 0;
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
  }

  function startAuto() {
    if (stepIndex >= steps.length - 1) return;
    autoPlaying = true;
    autoTimer = setInterval(() => {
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
    }, 1500);
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      render();
      return;
    }
    startAuto();
  }

  function showStep(index) {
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
    if (stepIndex === steps.length - 1) return;
    showStep(steps.length - 1);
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
    clearFeedback(shell);
    render();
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
    if (!validRows || !validCols) {
      setStatus(shell, t("กรุณาใส่จำนวนเต็มตั้งแต่ 3 ถึง 8 สำหรับทั้งสองช่อง", "Enter whole numbers from 3 to 8 for both fields."), "error");
      return;
    }
    maxRows = nextRows;
    maxCols = nextCols;
    stopAuto();
    loadBoard();
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(shell, t("ใช้ขอบเขตใหม่และสร้างกระดานแล้ว", "Applied the new limits and created a new matrix."), "success");
  }

  function renderSums(step) {
    const rowRevealed = step.type === "intro" ? 0 : step.type === "row" ? step.row + 1 : step.rows;
    const colRevealed = step.type === "done"
      ? step.cols
      : step.type === "col"
        ? step.col + 1
        : 0;
    const currentRow = step.type === "row"
      ? step.row
      : step.type === "col" && step.colSum === 1 && step.candidate
        ? step.candidate[0]
        : -1;
    const currentCol = step.type === "col" ? step.col : -1;

    rowSumsChips.replaceChildren(
      ...step.rowSums.map((value, index) => {
        const item = element("span", "sp-sum-chip");
        if (index < rowRevealed) {
          item.classList.add("is-revealed");
          item.textContent = String(value);
          if (index === currentRow) item.classList.add("is-current");
        } else {
          item.classList.add("is-hidden");
          item.textContent = "–";
        }
        return item;
      }),
    );

    colSumsChips.replaceChildren(
      ...step.colSums.map((value, index) => {
        const item = element("span", "sp-sum-chip");
        if (index < colRevealed) {
          item.classList.add("is-revealed");
          item.textContent = String(value);
          if (index === currentCol) item.classList.add("is-current");
        } else {
          item.classList.add("is-hidden");
          item.textContent = "–";
        }
        return item;
      }),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    matrix.style.setProperty("--sp-cols", step.cols);
    matrixMeta.textContent = `${step.rows} × ${step.cols} · ${t("ค่า 0/1", "binary values")}`;

    const specialCells = new Set(step.specialSoFar.map(([row, col]) => row * step.cols + col));
    const current = step.candidate;
    const currentKey = current ? current[0] * step.cols + current[1] : -1;
    const manyRow = step.type === "row" && step.rowSum > 1;
    const manyCol = step.type === "col" && step.colSum > 1;
    const activeRow = step.type === "row"
      ? step.row
      : step.type === "col" && step.candidate
        ? step.candidate[0]
        : -1;
    const activeCol = step.type === "col" ? step.col : -1;

    const fragment = document.createDocumentFragment();
    fragment.append(element("div", "sp-corner"));
    for (let col = 0; col < step.cols; col += 1) {
      fragment.append(element("div", "sp-header", String(col + 1)));
    }
    for (let row = 0; row < step.rows; row += 1) {
      fragment.append(element("div", "sp-header sp-row-header", String(row + 1)));
      for (let col = 0; col < step.cols; col += 1) {
        const key = row * step.cols + col;
        const value = step.matrix[row][col];
        const cell = element("div", "sp-cell");
        cell.textContent = String(value);
        cell.classList.add(value === 1 ? "is-one" : "is-zero");

        if (row === activeRow) cell.classList.add("is-row-active");
        if (col === activeCol) cell.classList.add("is-col-active");

        if (specialCells.has(key)) {
          cell.classList.add("is-special");
        } else if (key === currentKey) {
          cell.classList.add(step.type === "col" && !step.candidatePassesRow ? "is-failed" : "is-candidate");
        } else if ((manyRow && row === step.row && value === 1) || (manyCol && col === step.col && value === 1)) {
          cell.classList.add("is-many");
        }

        cell.setAttribute("role", "gridcell");
        const state = specialCells.has(key)
          ? t("เป็นตำแหน่งพิเศษ", "is a special position")
          : key === currentKey
            ? step.type === "col" && !step.candidatePassesRow
              ? t("ผ่านคอลัมน์แต่ไม่ผ่านแถว", "passes the column but not the row")
              : t("เป็นผู้สมัคร", "is a candidate")
            : "";
        cell.setAttribute(
          "aria-label",
          t(
            `แถว ${row + 1} คอลัมน์ ${col + 1} ค่า ${value}${state ? ` · ${state}` : ""}`,
            `row ${row + 1}, column ${col + 1}, value ${value}${state ? `, ${state}` : ""}`,
          ),
        );
        fragment.append(cell);
      }
    }
    matrix.replaceChildren(fragment);

    renderSums(step);

    stepKicker.textContent = step.type === "intro"
      ? t("เริ่มต้น", "Start")
      : t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`);

    if (step.type === "intro") {
      stepTitle.textContent = t("ตำแหน่งพิเศษคืออะไร", "What is a special position?");
      stepBody.textContent = t(
        "ตำแหน่งพิเศษคือช่องที่มี 1 และในแถวเดิมมี 1 เพียงตัว ในคอลัมน์ก็มี 1 เพียงตัว เช่น ถ้าช่อง (1, 2) เป็น 1 และแถว 1 กับคอลัมน์ 2 มี 1 เพียงตัว ช่องนี้เป็นตำแหน่งพิเศษ ช่อง 1 ที่เป็นเพียงตัวเดียวในแถวหรือคอลัมน์ (ยังไม่ยืนยันเงื่อนไขอีกด้าน) เรียกว่าผู้สมัคร",
        "A special position is a cell containing 1 whose row has exactly one 1 and whose column has exactly one 1. For example, if cell (1, 2) is 1 and both row 1 and column 2 contain a single 1, that cell is special. A 1 that is the only 1 in its row or column, not yet checked on the other side, is called a candidate.",
      );
      stepMath.textContent = t(
        "เงื่อนไข 1: จำนวน 1 ในแถว = 1\nเงื่อนไข 2: จำนวน 1 ในคอลัมน์ = 1\nตำแหน่งพิเศษ = ช่อง 1 ที่ผ่านทั้งสองเงื่อนไข",
        "Condition 1: the row contains exactly one 1\nCondition 2: the column contains exactly one 1\nSpecial position = a 1 that passes both conditions",
      );
    } else if (step.type === "row") {
      const [row, col] = step.candidate ?? [-1, -1];
      stepTitle.textContent = t(
        `แถวที่ ${step.row + 1}: มีช่อง 1 จำนวน ${step.rowSum} ตัว`,
        `Row ${step.row + 1}: contains ${step.rowSum} 1${step.rowSum === 1 ? "" : "s"}`,
      );
      if (step.rowSum === 1) {
        stepBody.textContent = t(
          `ดูแถว ${step.row + 1} ซึ่งมี 1 เพียงตัวที่คอลัมน์ ${col + 1} ช่องนี้เป็นผู้สมัคร แต่ยังต้องตรวจคอลัมน์ ${col + 1} ว่ามี 1 เพียงตัว`,
          `Look at row ${step.row + 1}, which has a single 1 in column ${col + 1}. That cell is a candidate; column ${col + 1} still needs to be checked.`,
        );
      } else {
        stepBody.textContent = t(
          `ดูแถว ${step.row + 1} ซึ่งมี 1 จำนวน ${step.rowSum} ตัว แถวนี้ไม่มีผู้สมัครเพราะมี 1 หลายตัว ช่องใดในแถวนี้จึงไม่สามารถเป็นตำแหน่งพิเศษได้`,
          `Look at row ${step.row + 1}, which contains ${step.rowSum} 1s. This row has no candidate because it has multiple 1s, so no cell in this row can be special.`,
        );
      }
      stepMath.textContent = t(
        `rowSum[${step.row + 1}] = ${step.rowSum} · เงื่อนไขแถว: ${step.rowSum === 1 ? "ผ่าน (ผู้สมัคร)" : "ไม่ผ่าน"}`,
        `rowSum[${step.row + 1}] = ${step.rowSum} · row condition: ${step.rowSum === 1 ? "passes (candidate)" : "fails"}`,
      );
    } else if (step.type === "col") {
      const [row, col] = step.candidate ?? [-1, -1];
      stepTitle.textContent = t(
        `คอลัมน์ที่ ${step.col + 1}: มีช่อง 1 จำนวน ${step.colSum} ตัว`,
        `Column ${step.col + 1}: contains ${step.colSum} 1${step.colSum === 1 ? "" : "s"}`,
      );
      if (step.colSum === 1) {
        stepBody.textContent = t(
          `ดูคอลัมน์ ${step.col + 1} ซึ่งมี 1 เพียงตัวที่แถว ${row + 1} ช่องนี้เป็นผู้สมัครจากคอลัมน์ แล้วตรวจแถว ${row + 1} ว่ามี 1 เพียงตัวด้วย ${step.candidatePassesRow ? "ผู้สมัครนี้ผ่านทั้งสองเงื่อนไข จึงเป็นตำแหน่งพิเศษ" : "ผู้สมัครนี้ไม่ผ่านเงื่อนไขแถว จึงถูกปฏิเสธ"}`,
          `Look at column ${step.col + 1}, which has a single 1 in row ${row + 1}. That cell is a candidate from the column; then check whether row ${row + 1} also contains a single 1. ${step.candidatePassesRow ? "This candidate passes both conditions, so it is a special position." : "This candidate fails the row condition, so it is rejected."}`,
        );
      } else {
        stepBody.textContent = t(
          `ดูคอลัมน์ ${step.col + 1} ซึ่งมี 1 จำนวน ${step.colSum} ตัว คอลัมน์นี้ไม่มีผู้สมัครเพราะมี 1 หลายตัว ช่อง 1 ทุกช่องในคอลัมน์นี้จึงไม่ใช่ผู้สมัคร`,
          `Look at column ${step.col + 1}, which contains ${step.colSum} 1s. This column has no candidate because it has multiple 1s, so none of its 1s is a candidate.`,
        );
      }
      stepMath.textContent = step.colSum === 1
        ? t(
            `colSum[${step.col + 1}] = ${step.colSum} · เงื่อนไขคอลัมน์: ผ่าน · rowSum[${row + 1}] = ${step.rowSums[row]} · ${step.candidatePassesRow ? "ผลลัพธ์: ตำแหน่งพิเศษ" : "ผลลัพธ์: ไม่เป็นตำแหน่งพิเศษ"}`,
            `colSum[${step.col + 1}] = ${step.colSum} · column condition: passes · rowSum[${row + 1}] = ${step.rowSums[row]} · result: ${step.candidatePassesRow ? "special" : "not special"}`,
          )
        : t(
            `colSum[${step.col + 1}] = ${step.colSum} · เงื่อนไขคอลัมน์: ไม่ผ่าน`,
            `colSum[${step.col + 1}] = ${step.colSum} · column condition: fails`,
          );
    } else {
      const positions = step.specialSoFar;
      const count = positions.length;
      stepTitle.textContent = t(
        count === 0 ? "สรุป: ไม่มีตำแหน่งพิเศษ" : `สรุป: พบ ${count} ตำแหน่งพิเศษ`,
        count === 0 ? "Summary: no special positions" : `Summary: ${count} special position${count === 1 ? "" : "s"}`,
      );
      stepBody.textContent = count === 0
        ? t(
            `ตรวจครบทุกแถวและคอลัมน์ ไม่มีช่อง 1 ที่ผ่านทั้งสองเงื่อนไข (จาก ${step.candidateCount} ผู้สมัคร ทั้งหมดถูกปฏิเสธ)`,
            `Every row and column has been checked, and no cell passes both conditions (from ${step.candidateCount} candidates, all rejected).`,
          )
        : t(
            `หลังตรวจทุกแถวและคอลัมน์ พบ ${count} ตำแหน่งพิเศษ จาก ${step.candidateCount} ผู้สมัคร (${step.rejectedCount} ผู้สมัครถูกปฏิเสธ): ${positions.map(positionText).join(", ")}`,
            `After checking every row and column, ${count} special position${count === 1 ? " was" : "s were"} found from ${step.candidateCount} candidates (${step.rejectedCount} rejected): ${positions.map(positionTextEn).join(", ")}.`,
          );
      stepMath.textContent = t(
        `ตำแหน่งพิเศษ: ${count} · ผู้สมัคร: ${step.candidateCount} · ถูกปฏิเสธ: ${step.rejectedCount}`,
        `special positions: ${count} · candidates: ${step.candidateCount} · rejected: ${step.rejectedCount}`,
      );
      if (count === 0) {
        resultChips.hidden = true;
        resultChips.replaceChildren();
      } else {
        resultChips.hidden = false;
        resultChips.replaceChildren(...positions.map((position) => {
          const chipItem = element("span", "sp-result-chip");
          chipItem.append(element("strong", "", `(${position[0] + 1}, ${position[1] + 1})`));
          chipItem.append(element("small", "", t("ค่า 1 · ผ่านทั้งสองเงื่อนไข", "value 1 · passes both conditions")));
          return chipItem;
        }));
      }
    }

    renderStats(step);
    renderLog(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === total - 1;
    resultButton.disabled = stepIndex === total - 1;
    autoButton.textContent = autoPlaying
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");

    if (step.type === "intro") {
      setStatus(shell, t("เริ่มจากกระดานนี้ กดขั้นถัดไปเพื่อเริ่ม", "Start from this matrix; press Next step to begin."));
    } else if (step.type === "done") {
      setStatus(shell, t("เดินครบทุกขั้นแล้ว ตรวจคำตอบได้", "All steps are done; check your answer."));
    } else {
      setStatus(shell, t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`));
    }
  }

  function renderStats(step) {
    const rowsChecked = step.type === "intro"
      ? `0/${step.rows}`
      : step.type === "row"
        ? `${step.row + 1}/${step.rows}`
        : `${step.rows}/${step.rows}`;
    const colsChecked = step.type === "intro" || step.type === "row"
      ? `0/${step.cols}`
      : step.type === "col"
        ? `${step.col + 1}/${step.cols}`
        : `${step.cols}/${step.cols}`;
    statsRow.replaceChildren(
      chip(t("แถวที่ตรวจสอบ", "Rows checked"), rowsChecked),
      chip(t("คอลัมน์ที่ตรวจสอบ", "Columns checked"), colsChecked),
      chip(t("ตำแหน่งพิเศษที่พบ", "Special positions found"), String(step.specialCount)),
    );
  }

  function renderLog(step) {
    const visible = steps.slice(0, stepIndex + 1).filter((item) => item.type !== "intro");
    if (visible.length === 0) {
      log.replaceChildren(element("li", "sp-log-empty", t("ยังไม่มีขั้น — กดขั้นถัดไป", "No steps yet — press Next step")));
      return;
    }

    const rows = visible.map((item, index) => {
      if (item.type === "row") {
        const li = element("li", "");
        const note = item.rowSum === 1
          ? t(
              `ผู้สมัคร (แถว ${item.row + 1}, คอลัมน์ ${item.candidate[1] + 1})`,
              `candidate (row ${item.row + 1}, column ${item.candidate[1] + 1})`,
            )
          : t("ไม่มีผู้สมัคร", "no candidate");
        li.append(
          element("span", "sp-log-index", String(index + 1)),
          document.createTextNode(t(
            `แถว ${item.row + 1} · มีช่อง 1 จำนวน ${item.rowSum} ตัว · ${note}`,
            `row ${item.row + 1} · ${item.rowSum} 1${item.rowSum === 1 ? "" : "s"} · ${note}`,
          )),
        );
        return li;
      }
      if (item.type === "col") {
        const li = element("li", "");
        let note;
        if (item.colSum === 1) {
          note = item.candidatePassesRow
            ? t(
                `ผู้สมัครกลายเป็นตำแหน่งพิเศษ (แถว ${item.candidate[0] + 1}, คอลัมน์ ${item.col + 1})`,
                `candidate becomes a special position (row ${item.candidate[0] + 1}, column ${item.col + 1})`,
              )
            : t(
                `ผู้สมัครถูกปฏิเสธ: ไม่ผ่านแถว (แถว ${item.candidate[0] + 1}, คอลัมน์ ${item.col + 1})`,
                `candidate rejected: fails the row (row ${item.candidate[0] + 1}, column ${item.col + 1})`,
              );
        } else {
          note = t("ไม่มีผู้สมัคร", "no candidate");
        }
        li.append(
          element("span", "sp-log-index", String(index + 1)),
          document.createTextNode(t(
            `คอลัมน์ ${item.col + 1} · มีช่อง 1 จำนวน ${item.colSum} ตัว · ${note}`,
            `column ${item.col + 1} · ${item.colSum} 1${item.colSum === 1 ? "" : "s"} · ${note}`,
          )),
        );
        return li;
      }
      const doneLi = element("li", "is-done");
      const positions = item.specialSoFar.map(positionText).join(", ") || t("ไม่มี", "none");
      doneLi.append(
        element("span", "sp-log-index", String(index + 1)),
        document.createTextNode(t(
          `สรุป · ตำแหน่งพิเศษ: ${positions} — ${item.specialCount} จุด จาก ${item.candidateCount} ผู้สมัคร (${item.rejectedCount} ถูกปฏิเสธ)`,
          `summary · special positions: ${positions} — ${item.specialCount} from ${item.candidateCount} candidates (${item.rejectedCount} rejected)`,
        )),
      );
      return doneLi;
    });

    log.replaceChildren(...rows);
  }
}