import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  gridDimensionsControl,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เมทริกซ์ Toeplitz", "Toeplitz Matrix"),
    description: t(
      "ตรวจทีละช่องว่าแนวทแยงจากซ้ายบนลงขวาล่างคงค่าเดิมตลอดหรือไม่",
      "Check one cell at a time to see whether every top-left to bottom-right diagonal keeps the same value.",
    ),
  });

  let rows = 5;
  let columns = 6;
  let matrix = [];
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const progress = element("p", "ip-progress");
  const explanation = element("section", "ip-step-panel");
  explanation.setAttribute("aria-live", "polite");
  const matrixView = element("div", "path-count-grid");
  const matrixScroll = element("div", "matrix-scroll");
  matrixScroll.append(matrixView);
  const comparison = element("div", "tm-comparison");
  const result = element("div", "tm-result");
  shell.board.append(progress, explanation, matrixScroll, comparison, result);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("กฎ Toeplitz", "Toeplitz rule"),
    t("เทียบกับช่องทแยงซ้ายบน", "Compare with the top-left diagonal neighbor"),
    t(
      "สำหรับทุกช่องที่ไม่อยู่แถวแรกหรือคอลัมน์แรก ต้องมีค่าเท่ากับช่องที่อยู่เฉียงขึ้นซ้ายหนึ่งช่อง: matrix[r][c] === matrix[r−1][c−1]",
      "Every cell outside the first row and column must equal its upper-left neighbor: matrix[r][c] === matrix[r−1][c−1].",
    ),
  );
  gridDimensionsControl(shell.sidebar, {
    rows,
    cols: columns,
    minRows: 2,
    minCols: 2,
    maxRows: 12,
    maxCols: 12,
    onApply: (nextRows, nextColumns) => { rows = nextRows; columns = nextColumns; randomize(); },
  });

  function buildSteps() {
    const comparisons = [];
    let mismatch = null;
    for (let r = 1; r < rows; r += 1) {
      for (let c = 1; c < columns; c += 1) {
        const equal = matrix[r][c] === matrix[r - 1][c - 1];
        comparisons.push({ row: r, column: c, equal });
        if (!equal && mismatch === null) mismatch = [r, c];
      }
    }
    const states = [{ kind: "intro", index: -1, comparisons: [] }];
    comparisons.forEach((item, index) => states.push({ kind: "compare", index, item, comparisons: comparisons.slice(0, index + 1) }));
    states.push({ kind: "done", index: comparisons.length, comparisons, valid: mismatch === null, mismatch });
    return states;
  }

  function render() {
    const step = steps[stepIndex];
    const active = step.kind === "compare" ? step.item : null;
    const checked = new Set(step.comparisons.map(({ row, column }) => `${row},${column}`));
    progress.textContent = step.kind === "intro"
      ? t(`เริ่มต้น · ${rows} × ${columns}`, `Ready · ${rows} × ${columns}`)
      : t(`ตรวจแล้ว ${step.comparisons.length} จาก ${(rows - 1) * (columns - 1)} คู่`, `${step.comparisons.length} of ${(rows - 1) * (columns - 1)} pairs checked`);
    matrixView.style.setProperty("--path-cols", columns);
    matrixView.replaceChildren(...matrix.flatMap((line, r) => line.map((value, c) => {
      const key = `${r},${c}`;
      let className = "matrix-cell tm-cell";
      const isTarget = active && r === active.row && c === active.column;
      const isReference = active && r === active.row - 1 && c === active.column - 1;
      if (isTarget) className += " tm-compare-target";
      else if (isReference) className += " tm-compare-reference";
      else if (checked.has(key)) className += step.comparisons.find((item) => item.row === r && item.column === c)?.equal ? " is-valid" : " is-invalid";
      const cell = element("div", className, String(value));
      cell.setAttribute("aria-label", t(`แถว ${r + 1} คอลัมน์ ${c + 1}: ${value}`, `Row ${r + 1}, column ${c + 1}: ${value}`));
      if (isTarget || isReference) cell.append(element("span", "tm-cell-tag", isTarget ? "A" : "B"));
      return cell;
    })));

    if (step.kind === "intro") {
      explanation.replaceChildren(
        element("h3", "", t("เริ่มตรวจแนวทแยง", "Start checking the diagonals")),
        element("p", "", t("เริ่มจากช่องแถว 2 คอลัมน์ 2 แล้วไล่จากซ้ายไปขวา บนลงล่าง เทียบแต่ละช่องกับช่องเฉียงขึ้นซ้าย", "Start at row 2, column 2. Scan left to right and top to bottom, comparing each cell with its upper-left neighbor.")),
      );
      comparison.replaceChildren();
    } else if (step.kind === "done") {
      explanation.replaceChildren(
        element("h3", "", step.valid ? t("เมทริกซ์เป็น Toeplitz", "The matrix is Toeplitz") : t("พบค่าที่ไม่ตรงกัน", "A mismatch was found")),
        element("p", "", step.valid ? t("ทุกช่องเท่ากับช่องเฉียงขึ้นซ้าย จึงคงค่าเดียวกันบนทุกแนวทแยง", "Every cell matches its upper-left neighbor, so each diagonal keeps a constant value.") : t(`ช่องแถว ${step.mismatch[0] + 1} คอลัมน์ ${step.mismatch[1] + 1} ทำให้แนวทแยงนี้ไม่คงค่า`, `Cell at row ${step.mismatch[0] + 1}, column ${step.mismatch[1] + 1} breaks the diagonal.`)),
      );
      comparison.replaceChildren();
    } else {
      const { row, column, equal } = step.item;
      explanation.replaceChildren(
        element("h3", "", t(`ตรวจช่องแถว ${row + 1} คอลัมน์ ${column + 1}`, `Check row ${row + 1}, column ${column + 1}`)),
        element("p", "", t("เปรียบเทียบกับช่องเฉียงขึ้นซ้ายหนึ่งตำแหน่ง", "Compare with the cell one position up and left.")),
      );
      comparison.replaceChildren(
        element("span", "tm-pair-label tm-pair-a", t(`A · ช่อง [${row}, ${column}]`, `A · cell [${row}, ${column}]`)),
        element("span", "tm-equation", `matrix[${row}][${column}] = ${matrix[row][column]}`),
        element("span", "tm-operator", "↔"),
        element("span", "tm-pair-label tm-pair-b", t(`B · ช่อง [${row - 1}, ${column - 1}]`, `B · cell [${row - 1}, ${column - 1}]`)),
        element("span", "tm-equation", `matrix[${row - 1}][${column - 1}] = ${matrix[row - 1][column - 1]}`),
        element("strong", equal ? "tm-match" : "tm-mismatch", equal ? t("เท่ากัน ✓", "Match ✓") : t("ไม่เท่ากัน ✕", "Mismatch ✕")),
      );
    }

    result.replaceChildren(
      element("span", "tm-result-label", t("ผลตรวจ", "Result")),
      element("strong", "", step.kind === "done" ? String(step.valid) : "—"),
    );
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.disabled = stepIndex === steps.length - 1 && autoTimer === null;
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดอัตโนมัติ", "Stop auto");
  }

  function stopAuto() { if (autoTimer !== null) clearInterval(autoTimer); autoTimer = null; }
  function finish() {
    const valid = steps.at(-1).valid;
    setStatus(shell, valid ? t("ตรวจครบแล้ว: เป็น Toeplitz matrix", "Checked: this is a Toeplitz matrix.") : t("ตรวจครบแล้ว: ไม่ใช่ Toeplitz matrix", "Checked: this is not a Toeplitz matrix."), valid ? "success" : "error");
    showFeedback(shell, valid ? "success" : "error", valid ? t("ทุกแนวทแยงคงค่าเดิม", "All diagonals keep the same value.") : t("มีช่องที่ไม่เท่ากับช่องทแยงก่อนหน้า", "At least one cell differs from its diagonal predecessor."));
  }
  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) { stopAuto(); render(); finish(); }
  }
  function previousStep() { if (stepIndex > 0) { stopAuto(); stepIndex -= 1; clearFeedback(shell); render(); } }
  function showResult() { stopAuto(); stepIndex = steps.length - 1; render(); finish(); }
  function toggleAuto() {
    if (autoTimer !== null) { stopAuto(); render(); return; }
    autoTimer = setInterval(nextStep, 700);
    render();
  }
  function restart() { stopAuto(); stepIndex = 0; clearFeedback(shell); render(); setStatus(shell, t("เริ่มตรวจเมทริกซ์เดิมใหม่", "Restarted the same matrix.")); }
  function randomize() {
    stopAuto();
    const valid = Math.random() < 0.5;
    matrix = Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => r === 0 || c === 0 ? randomInteger(0, 9) : 0));
    for (let r = 1; r < rows; r += 1) for (let c = 1; c < columns; c += 1) matrix[r][c] = matrix[r - 1][c - 1];
    if (!valid) {
      const r = randomInteger(1, rows - 1);
      const c = randomInteger(1, columns - 1);
      matrix[r][c] = (matrix[r][c] + randomInteger(1, 9)) % 10;
    }
    steps = buildSteps();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("สุ่มเมทริกซ์ใหม่แล้ว", "Randomized a new matrix."));
  }

  randomize();
}
