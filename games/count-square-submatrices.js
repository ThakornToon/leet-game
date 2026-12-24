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
  buildSteps,
  createRandomGrid,
  randomInt,
} from "./count-square-submatrices-core.js";

const MIN_DIMENSION = 2;
const MAX_DIMENSION = 8;
const DEFAULT_ROWS = 5;
const DEFAULT_COLS = 5;
const AUTO_DELAY_MS = 800;

function stat(label, value) {
  const wrap = element("div", "csm-stat");
  wrap.append(element("span", "", label), element("strong", "", value));
  return wrap;
}

function legendItem(symbol, label, className) {
  const item = element("div", "csm-legend-item");
  item.append(element("span", `csm-swatch ${className}`, symbol));
  item.append(element("span", "", label));
  return item;
}

function sizeLabel(size) {
  return `${size}×${size}`;
}

function breakdownText(breakdown) {
  if (breakdown.maxDp === 0) {
    return t("ไม่มีช่อง 1 จึงไม่มีสี่เหลี่ยม", "no ones, so no squares");
  }
  const parts = [];
  for (let size = 1; size <= breakdown.maxDp; size += 1) {
    if (breakdown.bySize[size] > 0) {
      parts.push(`${sizeLabel(size)}: ${breakdown.bySize[size]}`);
    }
  }
  return parts.join(" · ");
}

function maxInDp(dp) {
  let max = 0;
  for (const row of dp) {
    for (const value of row) max = Math.max(max, value);
  }
  return max;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t(
      "Count Square Submatrices with All Ones",
      "Count Square Submatrices with All Ones",
    ),
    description: t(
      "คำนวณ dp ของแต่ละช่องจากช่องบน ซ้าย และทแยงซ้ายบน แล้วรวมค่า dp ทุกช่องเพื่อนับสี่เหลี่ยม 1 ทั้งหมด",
      "Compute each cell's dp from the cell above, left, and top-left, then sum all dp values to count every all-one square.",
    ),
  });

  let maxRows = DEFAULT_ROWS;
  let maxCols = DEFAULT_COLS;
  let grid = createRandomGrid(DEFAULT_ROWS, DEFAULT_COLS);
  let steps = buildSteps(grid);
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;

  const layout = element("div", "csm-layout");
  const visual = element("div", "csm-visual");

  const matrixCard = element("section", "csm-card csm-matrix-card");
  const matrixHead = element("div", "csm-card-head");
  matrixHead.append(
    element("p", "section-label", t("ข้อมูลปัจจุบัน", "Current data")),
    element("h3", "", t("Matrix (input)", "Matrix (input)")),
  );
  const meta = element("div", "csm-meta");
  const metaSize = element("span", "csm-chip", "");
  const metaOnes = element("span", "csm-chip", "");
  const metaMax = element("span", "csm-chip", "");
  meta.append(metaSize, metaOnes, metaMax);
  const inputGrid = element("div", "csm-grid csm-input-grid");
  inputGrid.setAttribute("role", "group");
  inputGrid.setAttribute("aria-label", t("Matrix input", "Matrix input"));
  const matrixCaption = element(
    "p",
    "csm-caption",
    t("0 = ช่องว่าง · 1 = ช่องเต็ม", "0 = empty · 1 = filled"),
  );
  const matrixLegend = element("div", "csm-legend");
  matrixLegend.append(
    legendItem("0", t("ช่องว่าง", "empty"), "is-zero"),
    legendItem("1", t("ช่องเต็ม", "filled"), "is-one"),
    legendItem("●", t("ช่องปัจจุบัน", "current cell"), "is-current"),
    legendItem("□", t("อยู่ในสี่เหลี่ยมปัจจุบัน", "in the current square"), "is-square"),
    legendItem("★", t("dp สูงสุด", "max dp"), "is-max"),
  );
  matrixCard.append(matrixHead, meta, inputGrid, matrixCaption, matrixLegend);

  const stepCard = element("section", "csm-card csm-step-card");
  const progress = element("div", "csm-progress");
  const progressFill = element("span");
  progress.append(progressFill);
  const kicker = element("p", "csm-kicker", "");
  const stepTitle = element("h3", "", "");
  const stepBody = element("p", "csm-body", "");
  const stepMath = element("p", "csm-math", "");
  const stats = element("div", "csm-stats");
  stepCard.append(progress, kicker, stepTitle, stepBody, stepMath, stats);

  visual.append(matrixCard, stepCard);

  const dpCard = element("section", "csm-card csm-dp-card");
  const dpHead = element("div", "csm-card-head");
  dpHead.append(
    element("p", "section-label", t("ผลลัพธ์", "Result")),
    element("h3", "", t("DP table", "DP table")),
  );
  const dpGrid = element("div", "csm-grid csm-dp-grid");
  dpGrid.setAttribute("role", "group");
  dpGrid.setAttribute("aria-label", t("DP table", "DP table"));
  const dpCaption = element(
    "p",
    "csm-caption",
    t(
      "dp[i][j] คือขนาดสี่เหลี่ยมใหญ่สุดที่จบลงที่ช่อง (i,j) · · คือยังไม่คำนวณ",
      "dp[i][j] is the largest all-one square ending at cell (i,j) · · means not calculated yet",
    ),
  );
  dpCard.append(dpHead, dpGrid, dpCaption);

  const summaryCard = element("section", "csm-card csm-summary-card");
  summaryCard.hidden = true;
  const summaryHead = element("div", "csm-card-head");
  summaryHead.append(
    element("p", "section-label", t("สรุป", "Summary")),
    element("h3", "", t("จำนวนสี่เหลี่ยมตามขนาด", "Squares by size")),
  );
  const summaryList = element("div", "csm-summary-list");
  const summaryTotal = element("p", "csm-summary-total", "");
  summaryCard.append(summaryHead, summaryList, summaryTotal);

  layout.append(visual, stepCard);
  shell.board.append(layout, dpCard, summaryCard);

  const how = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("dp ของแต่ละช่อง", "dp for each cell"),
    t(
      "dp[i][j] คือขนาดของสี่เหลี่ยมจัตุรัส 1 ทั้งหมดที่ใหญ่สุดและจบลงที่ช่อง (i,j) ถ้าช่องเป็น 0 จะได้ 0 ถ้าเป็น 1 และอยู่ขอบก็ได้ 1 ส่วนช่องภายในใช้ 1 + min(dp บน, dp ซ้าย, dp ทแยงซ้ายบน)",
      "dp[i][j] is the size of the largest all-one square ending at cell (i,j). A zero gives 0; a boundary one gives 1; otherwise use 1 + min(top, left, top-left).",
    ),
  );
  how.append(
    element(
      "div",
      "csm-formula",
      [
        "dp[i][j] = 0                          if grid[i][j] = 0",
        "dp[i][j] = 1                          if boundary and grid[i][j] = 1",
        "dp[i][j] = 1 + min(dp[i-1][j],         if grid[i][j] = 1 and not boundary",
        "              dp[i][j-1],",
        "              dp[i-1][j-1])",
        "answer = Σ dp[i][j]",
      ].join("\n"),
    ),
  );
  how.append(
    element(
      "p",
      "csm-side-note",
      t(
        "ช่องที่คำนวณแล้วจะแสดงค่า dp · ค่าที่ยังไม่คำนวณแสดงเป็น ·",
        "Computed cells show their dp value · uncomputed cells show ·",
      ),
    ),
  );
  const howLegend = element("div", "csm-legend");
  howLegend.append(
    legendItem("0", t("ช่องว่าง", "empty"), "is-zero"),
    legendItem("1", t("ช่องเต็ม", "filled"), "is-one"),
    legendItem("dp", t("ค่า dp", "dp value"), "is-dp"),
    legendItem("●", t("ช่องปัจจุบัน", "current cell"), "is-current"),
    legendItem("□", t("สี่เหลี่ยมปัจจุบัน", "current square"), "is-square"),
  );
  how.append(howLegend);

  const why = sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("ทุกสี่เหลี่ยมถูกนับหนึ่งครั้ง", "Every square is counted once"),
    t(
      "สี่เหลี่ยมแต่ละรูปมีมุมล่างขวาที่ไม่ซ้ำกัน dp[ช่อง] จึงนับเฉพาะสี่เหลี่ยมที่จบลงที่ช่องนั้น ผลรวม dp ทุกช่องจึงนับครบทุกรูปโดยไม่ซ้ำ",
      "Every square has a unique bottom-right corner, so dp[cell] counts only the squares ending there. Summing all dp counts every square exactly once.",
    ),
  );
  const example = element("div", "csm-example");
  const exampleGrid = element("div", "csm-example-grid");
  exampleGrid.append(
    element("div", "csm-example-cell is-dp-1", "1"),
    element("div", "csm-example-cell is-dp-1", "1"),
    element("div", "csm-example-cell is-dp-1", "1"),
    element("div", "csm-example-cell is-dp-2", "2"),
  );
  example.append(
    element("p", "csm-sublabel", t("dp ของ 2×2 ทั้งหมดเป็น 1", "dp for an all-one 2×2")),
    exampleGrid,
    element(
      "p",
      "csm-caption",
      t("dp = [[1,1],[1,2]] ผลรวม 5 สี่เหลี่ยม (4 รูป 1×1 + 1 รูป 2×2)", "dp = [[1,1],[1,2]], sum 5 (4 1×1 + 1 2×2)"),
    ),
  );
  why.append(example);
  why.append(element("p", "csm-math", t("คำตอบ = Σ dp[i][j]", "answer = Σ dp[i][j]")));

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่า", "Settings"),
    t("เพดานขนาดกระดาน", "Board size limits"),
  );
  const rowsField = labelledInput(t("เพดานจำนวนแถว (2–8)", "Maximum rows (2–8)"), {
    type: "number",
    value: String(maxRows),
    min: String(MIN_DIMENSION),
    max: String(MAX_DIMENSION),
    step: "1",
  });
  const colsField = labelledInput(t("เพดานจำนวนคอลัมน์ (2–8)", "Maximum columns (2–8)"), {
    type: "number",
    value: String(maxCols),
    min: String(MIN_DIMENSION),
    max: String(MAX_DIMENSION),
    step: "1",
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "สุ่มจำนวนแถว/คอลัมน์ระหว่าง 2 ถึงเพดานที่กำหนด แล้วสุ่มค่าในกระดาน ค่าที่กำหนดคือขอบเขตบน ไม่ใช่ขนาดตายตัว",
      "Randomize rows and columns between 2 and each limit, then randomize the cell values. The limit is a maximum, not a fixed size.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(rowsField.label, colsField.label, settingsHint, applyButton);

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ทำไม DP เร็ว", "Why DP is fast"),
    t(
      "DP คำนวณค่าแต่ละช่องเพียงครั้งเดียวและนำค่าจากช่องก่อนมาใช้ ลองเทียบกับการตรวจทุกสี่เหลี่ยมด้วยตัวเอง",
      "DP computes each cell once and reuses earlier values, instead of checking every square from scratch.",
    ),
    [
      [
        t("brute force", "brute force"),
        t("O(m·n·min(m,n)³)", "O(m·n·min(m,n)³)"),
        t("ลองทุกจุดเริ่มและขนาด แล้วนับ 1 ในสี่เหลี่ยม", "Try every start and size, then count ones in each square"),
      ],
      [
        t("DP นี้", "this DP"),
        t("O(m·n)", "O(m·n)"),
        t("คำนวณ dp แต่ละช่องครั้งเดียว", "Compute each cell's dp once"),
      ],
      [
        t("พื้นที่", "space"),
        t("O(m·n)", "O(m·n)"),
        t("ตาราง dp เท่ากับขนาดกระดาน (ลดเป็น 1 แถวได้)", "The dp table matches the board; it can be reduced to one row"),
      ],
    ],
  );

  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    previousStep,
    "button-outline",
  );
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(
    t("ไปที่ผลลัพธ์", "Jump to result"),
    showResult,
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    newRound,
    "button-outline",
  );
  shell.actions.append(
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomButton,
  );

  function previousStep() {
    stopAuto();
    if (stepIndex > 0) {
      stepIndex -= 1;
      render();
    }
  }

  function nextStep() {
    stopAuto();
    if (stepIndex < steps.length - 1) {
      stepIndex += 1;
      render();
    }
  }

  function showResult() {
    stopAuto();
    if (stepIndex !== steps.length - 1) {
      stepIndex = steps.length - 1;
      render();
    }
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    render();
  }

  function newRound() {
    stopAuto();
    const rows = randomInt(MIN_DIMENSION, maxRows);
    const cols = randomInt(MIN_DIMENSION, maxCols);
    grid = createRandomGrid(rows, cols);
    steps = buildSteps(grid);
    stepIndex = 0;
    render();
  }

  function applyLimits() {
    const rows = rowsField.input.valueAsNumber;
    const cols = colsField.input.valueAsNumber;
    const valid =
      Number.isInteger(rows) &&
      rows >= MIN_DIMENSION &&
      rows <= MAX_DIMENSION &&
      Number.isInteger(cols) &&
      cols >= MIN_DIMENSION &&
      cols <= MAX_DIMENSION;

    rowsField.input.setCustomValidity(
      valid ? "" : t("ใส่จำนวนเต็มตั้งแต่ 2 ถึง 8", "Enter a whole number from 2 to 8."),
    );
    if (!rowsField.input.reportValidity() || !colsField.input.reportValidity()) {
      setStatus(shell, t("ตรวจสอบค่าเพดานอีกครั้ง", "Check the size limits."), "error");
      return;
    }

    maxRows = rows;
    maxCols = cols;
    newRound();
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;

    auto = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    auto = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";
    const totalCells = grid.length * grid[0].length;
    const cols = grid[0].length;
    const ones = grid.flat().filter((value) => value === 1).length;
    const maxDp = done ? step.breakdown.maxDp : maxInDp(step.dp);
    const progress = steps.length > 1 ? stepIndex / (steps.length - 1) : 0;

    progressFill.style.width = `${progress * 100}%`;
    kicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${steps.length}`,
      `Step ${stepIndex + 1} / ${steps.length}`,
    );

    if (step.kind === "intro") {
      stepTitle.textContent = t("เริ่มจาก dp ของแต่ละช่อง", "Start with each cell's dp");
      stepBody.textContent = t(
        "dp[i][j] คือขนาดของสี่เหลี่ยมจัตุรัส 1 ทั้งหมดที่ใหญ่สุดและจบลงที่ช่อง (i,j) ถ้าช่องเป็น 0 จะได้ 0 ถ้าเป็น 1 และอยู่ขอบก็ได้ 1 ส่วนช่องภายในใช้ 1 + min(dp บน, dp ซ้าย, dp ทแยงซ้ายบน) คำตอบคือผลรวม dp ทุกช่อง",
        "dp[i][j] is the size of the largest all-one square ending at cell (i,j). A zero gives 0; a boundary one gives 1; otherwise use 1 + min(top, left, top-left). The answer is the sum of all dp values.",
      );
      stepMath.textContent = t(
        "dp[i][j] = 0 ถ้า grid[i][j] = 0\ndp[i][j] = 1 ถ้าเป็นขอบและ grid[i][j] = 1\nนอกจากนั้น dp = 1 + min(dp บน, dp ซ้าย, dp ทแยง)\nคำตอบ = Σ dp[i][j]",
        "dp[i][j] = 0 if grid[i][j] = 0\ndp[i][j] = 1 if boundary and grid[i][j] = 1\notherwise dp = 1 + min(top, left, top-left)\nanswer = Σ dp[i][j]",
      );
      stats.replaceChildren(
        stat(t("ขนาดกระดาน", "Board size"), `${grid.length} × ${grid[0].length}`),
        stat(t("จำนวน 1", "Ones"), String(ones)),
        stat(t("ช่องที่คำนวณแล้ว", "Cells filled"), `0 / ${totalCells}`),
        stat(t("ยอดรวม dp", "dp total"), "0"),
      );
    } else if (step.kind === "cell") {
      const { row, col, value, dpValue, top, left, topLeft, boundary, totalBefore, totalAfter } = step;
      const minNeighbor = Math.min(top, left, topLeft);

      stepTitle.textContent = t(
        `ช่อง [${row + 1}, ${col + 1}] = ${value} → dp = ${dpValue}`,
        `Cell [${row + 1}, ${col + 1}] = ${value} → dp = ${dpValue}`,
      );

      if (value === 0) {
        stepBody.textContent = t(
          "ช่องนี้เป็น 0 จึงไม่มีสี่เหลี่ยม 1 ที่จบลงที่ช่องนี้ dp = 0 และยอดรวมไม่เปลี่ยน",
          "This cell is 0, so no all-one square ends here: dp = 0 and the running total does not change.",
        );
        stepMath.textContent = `dp[${row + 1}][${col + 1}] = 0 · ${totalBefore} → ${totalAfter}`;
      } else if (boundary) {
        stepBody.textContent = t(
          "ช่องนี้อยู่บนขอบบนหรือขอบซ้าย จึงไม่มีช่องบน/ซ้าย/ทแยงมาช่วย dp = 1 (เฉพาะช่องตัวเอง)",
          "This cell is on the top or left edge, so there is no top/left/top-left neighbor: dp = 1 for the cell itself.",
        );
        stepMath.textContent = `dp[${row + 1}][${col + 1}] = 1 (edge) · ${totalBefore} → ${totalAfter}`;
      } else {
        stepBody.textContent = t(
          `ช่องนี้มี 1 ดังนั้นสี่เหลี่ยมเล็กสุดคือ 1×1 ดู dp ของช่องบน (${top}) ซ้าย (${left}) และทแยงซ้ายบน (${topLeft}) ค่าที่น้อยที่สุดคือ ${minNeighbor} ดังนั้น dp = 1 + ${minNeighbor} = ${dpValue} สี่เหลี่ยม ${dpValue} รูปจบลงที่ช่องนี้ (ขนาด 1×1 ถึง ${dpValue}×${dpValue})`,
          `This cell is 1, so the smallest square is 1×1. Look at dp above (${top}), left (${left}), and top-left (${topLeft}); the minimum is ${minNeighbor}, so dp = 1 + ${minNeighbor} = ${dpValue}. That gives ${dpValue} squares ending here, from 1×1 up to ${dpValue}×${dpValue}.`,
        );
        stepMath.textContent = `dp[${row + 1}][${col + 1}] = 1 + min(${top}, ${left}, ${topLeft}) = 1 + ${minNeighbor} = ${dpValue} · ${totalBefore} → ${totalAfter}`;
      }

      stats.replaceChildren(
        stat(t("ช่องที่คำนวณแล้ว", "Cells filled"), `${row * cols + col + 1} / ${totalCells}`),
        stat(t("dp ช่องปัจจุบัน", "Current dp"), String(dpValue)),
        stat(t("ยอดรวม dp", "dp total"), String(totalAfter)),
        stat(t("dp สูงสุด", "Max dp"), String(maxDp)),
      );
    } else {
      stepTitle.textContent = t(
        `ได้ผลลัพธ์: ${step.total} สี่เหลี่ยม`,
        `Result: ${step.total} squares`,
      );
      stepBody.textContent = t(
        `คำนวณครบทุกช่องแล้ว ผลรวม dp คือ ${step.total} ดังนั้นมีสี่เหลี่ยม 1 ทั้งหมด ${step.total} รูป แยกตามขนาด: ${breakdownText(step.breakdown)}`,
        `Every cell is computed. The dp sum is ${step.total}, so there are ${step.total} all-one squares in total, by size: ${breakdownText(step.breakdown)}.`,
      );
      stepMath.textContent = `Σ dp = ${step.total} · ${grid.length}×${grid[0].length} = ${totalCells} ช่อง · dp สูงสุด ${step.breakdown.maxDp}`;
      stats.replaceChildren(
        stat(t("ช่องที่คำนวณแล้ว", "Cells filled"), `${totalCells} / ${totalCells}`),
        stat(t("dp สูงสุด", "Max dp"), String(step.breakdown.maxDp)),
        stat(t("จำนวนสี่เหลี่ยม", "Squares"), String(step.total)),
        stat(
          t("ขนาดใหญ่สุด", "Largest square"),
          step.breakdown.maxDp > 0 ? sizeLabel(step.breakdown.maxDp) : "—",
        ),
      );
    }

    renderInputGrid(step);
    renderDpGrid(step);
    renderSummary(step);

    metaSize.textContent = `${grid.length} × ${grid[0].length}`;
    metaOnes.textContent = t(
      `จำนวน 1: ${ones}`,
      `Ones: ${ones}`,
    );
    metaMax.textContent =
      step.kind === "intro"
        ? t("dp สูงสุด: —", "Max dp: —")
        : t(`dp สูงสุด: ${maxDp}`, `Max dp: ${maxDp}`);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    if (done) {
      setStatus(
        shell,
        t(`เสร็จสิ้น: นับได้ ${step.total} สี่เหลี่ยมทั้งหมด`, `Finished: ${step.total} squares in total.`),
        "success",
      );
      showFeedback(
        shell,
        "success",
        t(`นับได้ ${step.total} สี่เหลี่ยมทั้งหมด`, `Found ${step.total} squares in total.`),
      );
    } else {
      setStatus(
        shell,
        stepIndex === 0
          ? t("กดขั้นถัดไปหรือเล่นอัตโนมัติเพื่อเริ่มคำนวณจากช่องบนซ้าย", "Press Next step or Auto play to start at the top-left cell.")
          : t(
              `ขั้น ${stepIndex + 1} / ${steps.length} · กำลังคำนวณช่อง [${step.row + 1}, ${step.col + 1}]`,
              `Step ${stepIndex + 1} / ${steps.length} · computing cell [${step.row + 1}, ${step.col + 1}]`,
            ),
        "",
      );
      clearFeedback(shell);
    }
  }

  function renderInputGrid(step) {
    const cols = grid[0].length;
    inputGrid.style.setProperty("--cols", String(cols));
    const maxDp = step.kind === "done" ? step.breakdown.maxDp : 0;
    const cells = [];

    for (let row = 0; row < grid.length; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const value = grid[row][col];
        const classes = ["csm-cell", value === 1 ? "is-one" : "is-zero"];
        let label = t(
          `แถว ${row + 1} คอลัมน์ ${col + 1} ค่า ${value}`,
          `Row ${row + 1}, column ${col + 1}, value ${value}`,
        );

        if (step.kind === "cell" && step.row === row && step.col === col) {
          classes.push("is-current");
          label += " · " + t("ช่องปัจจุบัน", "current cell");
        }

        if (step.kind === "cell" && step.dpValue > 0) {
          const size = step.dpValue;
          const inSquare =
            row >= step.row - size + 1 &&
            row <= step.row &&
            col >= step.col - size + 1 &&
            col <= step.col;
          if (inSquare) {
            classes.push("is-square");
            label += " · " + t("อยู่ในสี่เหลี่ยมที่จบลงที่ช่องปัจจุบัน", "part of the square ending at the current cell");
          }
        }

        if (step.kind === "done" && maxDp > 0 && step.dp[row][col] === maxDp) {
          classes.push("is-max");
          label += ` · dp ${step.dp[row][col]}`;
        }

        const cell = element("div", classes.join(" "), String(value));
        cell.setAttribute("aria-label", label);
        cells.push(cell);
      }
    }

    inputGrid.replaceChildren(...cells);
  }

  function renderDpGrid(step) {
    const cols = grid[0].length;
    dpGrid.style.setProperty("--cols", String(cols));
    const totalCells = grid.length * cols;
    const computedCount =
      step.kind === "intro" ? 0 : step.kind === "done" ? totalCells : step.row * cols + step.col + 1;
    const cells = [];

    for (let row = 0; row < grid.length; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const classes = ["csm-cell", "csm-dp-cell"];
        const computed = row * cols + col < computedCount;
        if (!computed) classes.push("is-pending");
        let text = "·";
        let label = t(
          `ช่อง DP แถว ${row + 1} คอลัมน์ ${col + 1} ยังไม่คำนวณ`,
          `DP cell row ${row + 1}, column ${col + 1}, not calculated yet`,
        );

        if (computed) {
          const value = step.dp[row][col];
          text = String(value);
          classes.push(`is-dp-${Math.min(value, 3)}`);
          if (step.kind === "cell" && step.row === row && step.col === col) classes.push("is-current");
          label = t(
            `ช่อง DP แถว ${row + 1} คอลัมน์ ${col + 1} ค่า ${value}`,
            `DP cell row ${row + 1}, column ${col + 1}, value ${value}`,
          );
        }

        const cell = element("div", classes.join(" "), text);
        cell.setAttribute("aria-label", label);
        cells.push(cell);
      }
    }

    dpGrid.replaceChildren(...cells);
  }

  function renderSummary(step) {
    if (step.kind !== "done") {
      summaryCard.hidden = true;
      summaryList.replaceChildren();
      summaryTotal.textContent = "";
      return;
    }

    summaryCard.hidden = false;
    const { bySize, maxDp, total } = step.breakdown;
    summaryList.replaceChildren();

    if (maxDp === 0) {
      summaryList.append(
        element("span", "csm-chip", t("ไม่มีช่อง 1 จึงไม่มีสี่เหลี่ยม", "No ones, so no squares")),
      );
    } else {
      for (let size = 1; size <= maxDp; size += 1) {
        summaryList.append(
          element(
            "span",
            `csm-chip csm-chip-size-${Math.min(size, 4)}`,
            `${sizeLabel(size)}: ${bySize[size]}`,
          ),
        );
      }
    }

    summaryTotal.textContent = t(`รวมทั้งหมด ${total} สี่เหลี่ยม`, `Total ${total} squares`);
  }

  render();
}
