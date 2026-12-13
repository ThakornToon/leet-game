import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  gridDimensionsControl,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t
} from "./shared.js";

const MIN_SIZE = 2;
const MAX_SIZE = 8;
const MAX_VALUE = 50;
const DEFAULT_MATRIX = [
  [9, 9, 4],
  [6, 6, 8],
  [2, 1, 1]
];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เส้นทางเพิ่มค่าที่ยาวที่สุด", "Longest Increasing Path in a Matrix"),
    description: t(
      "คำนวณ dp ทีละช่องจากค่ามากไปน้อย แล้วไล่เส้นทางเพิ่มค่าที่ยาวที่สุดกลับมา",
      "Compute dp one cell at a time from larger values to smaller ones, then trace the longest increasing path."
    )
  });

  let rows = DEFAULT_MATRIX.length;
  let cols = DEFAULT_MATRIX[0].length;
  let valueLimit = 30;
  let matrix = DEFAULT_MATRIX.map((row) => [...row]);
  let order = [];
  let dp = [];
  let nextCell = [];
  let computed = 0;
  let lastStep = null;
  let longestPath = [];
  let complete = false;

  const matrixHeading = element("h3", "lip-heading", t("เมทริกซ์ค่า", "Value matrix"));
  const matrixNote = element("p", "lip-note", t(
    "เดินได้เฉพาะขึ้น ลง ซ้าย ขวา และค่าต้องเพิ่มขึ้นอย่างเคร่งครัด",
    "Move only up, down, left, or right, and values must increase strictly."
  ));
  const matrixView = element("div", "lip-grid");

  const dpHeading = element("h3", "lip-heading", t("ตาราง dp", "DP table"));
  const dpNote = element("p", "lip-note", t(
    "dp[r][c] คือความยาวเส้นทางเพิ่มค่าที่ยาวที่สุดที่เริ่มจากช่องนี้ · — ยังไม่คำนวณ",
    "dp[r][c] is the longest increasing path starting at this cell · — not computed yet."
  ));
  const dpView = element("div", "lip-grid lip-dp-grid");
  dpView.setAttribute("role", "list");
  dpView.setAttribute("aria-label", t("ตารางความยาวเส้นทางเพิ่มค่า","Increasing-path lengths"));

  const stepPanel = element("section", "lip-step-panel");
  const progress = element("p", "lip-progress");
  const stepTitle = element("h3", "lip-step-title");
  const stepExplanation = element("p", "lip-step-explanation");
  const candidateList = element("div", "lip-candidates");
  stepPanel.append(progress, stepTitle, stepExplanation, candidateList);

  const answerPanel = element("section", "lip-answer-panel");
  const answerHeading = element("h3", "", t("เส้นทางยาวที่สุด", "Longest path"));
  const answerLength = element("p", "lip-answer-length");
  const answerPath = element("div", "lip-answer-path");
  answerPanel.append(answerHeading, answerLength, answerPath);
  answerPanel.hidden = true;

  shell.board.append(
    matrixHeading,
    matrixNote,
    matrixView,
    dpHeading,
    dpNote,
    dpView,
    stepPanel,
    answerPanel
  );

  const nextButton = actionButton(t("คำนวณ dp ช่องถัดไป", "Compute next dp cell"), nextStep, "button-primary");
  const restartButton = actionButton(t("เริ่มตารางใหม่", "Restart table"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มเมทริกซ์ใหม่", "Randomize matrix"), randomizeMatrix, "button-secondary");
  shell.actions.append(nextButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก", "Key idea"),
    t("คิดจากค่ามากย้อนมาค่าน้อย", "Work from high values to low"),
    t(
      "ทุกก้าวจากช่องหนึ่งไปอีกช่องต้องเพิ่มค่า จึงไม่มีวงจร เรียงช่องจากค่ามากไปน้อย แล้ว dp[r][c] = 1 + ค่ามากที่สุดของ dp จากเพื่อนบ้านที่มีค่าสูงกว่า",
      "Every move strictly increases the value, so there are no cycles. Process cells from high to low: dp[r][c] is 1 plus the largest dp among higher-valued neighbors."
    )
  );

  gridDimensionsControl(shell.sidebar, {
    rows,
    cols,
    minRows: MIN_SIZE,
    maxRows: MAX_SIZE,
    minCols: MIN_SIZE,
    maxCols: MAX_SIZE,
    onApply: (nextRows, nextCols) => {
      rows = nextRows;
      cols = nextCols;
      randomizeMatrix();
    }
  });
  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่าสูงสุดในเมทริกซ์", "Maximum matrix value"),
    min: 1,
    max: MAX_VALUE,
    initial: valueLimit,
    onApply: (limit) => {
      valueLimit = limit;
      randomizeMatrix();
    }
  });

  function neighbors(row, col) {
    return [
      [row - 1, col],
      [row + 1, col],
      [row, col - 1],
      [row, col + 1]
    ].filter(([nextRow, nextCol]) =>
      nextRow >= 0 && nextRow < rows && nextCol >= 0 && nextCol < cols
    );
  }

  function resetWalkthrough() {
    order = matrix
      .flatMap((row, r) => row.map((_, c) => [r, c]))
      .sort((a, b) => matrix[b[0]][b[1]] - matrix[a[0]][a[1]] || a[0] - b[0] || a[1] - b[1]);
    dp = Array.from({ length: rows }, () => Array(cols).fill(null));
    nextCell = Array.from({ length: rows }, () => Array(cols).fill(null));
    computed = 0;
    lastStep = null;
    longestPath = [];
    complete = false;
    answerPanel.hidden = true;
    clearFeedback(shell);
    setStatus(shell, t(
      "เรียงช่องจากค่ามากไปน้อยแล้ว กดขั้นถัดไปเพื่อเริ่มเติม dp",
      "Cells are ordered from high to low. Press Next step to start filling dp."
    ));
    render();
  }

  function nextStep() {
    if (complete) return;
    const [row, col] = order[computed];
    const value = matrix[row][col];
    const candidates = neighbors(row, col)
      .filter(([nextRow, nextCol]) => matrix[nextRow][nextCol] > value)
      .map(([nextRow, nextCol]) => ({
        row: nextRow,
        col: nextCol,
        value: matrix[nextRow][nextCol],
        length: dp[nextRow][nextCol]
      }));
    const best = candidates.reduce(
      (chosen, candidate) => candidate.length > (chosen?.length ?? 0) ? candidate : chosen,
      null
    );
    dp[row][col] = 1 + (best?.length ?? 0);
    if (best) nextCell[row][col] = [best.row, best.col];
    computed += 1;
    lastStep = { row, col, value, candidates, best, length: dp[row][col] };

    if (computed === rows * cols) finish();
    else setStatus(shell, t(
      `คำนวณ dp[${row}][${col}] = ${dp[row][col]} แล้ว`,
      `Calculated dp[${row}][${col}] = ${dp[row][col]}.`
    ));
    render();
  }

  function finish() {
    let start = [0, 0];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        if (dp[row][col] > dp[start[0]][start[1]]) start = [row, col];
      }
    }

    longestPath = [];
    for (let cell = start; cell; cell = nextCell[cell[0]][cell[1]]) {
      longestPath.push(cell);
    }
    complete = true;
    const message = t(
      `เสร็จแล้ว: เส้นทางยาวที่สุด ${longestPath.length} ช่อง`,
      `Complete: the longest path has ${longestPath.length} cells.`
    );
    setStatus(shell, message, "success");
    showFeedback(shell, "success", message);
  }

  function randomizeMatrix() {
    matrix = Array.from(
      { length: rows },
      () => Array.from({ length: cols }, () => randomInteger(1, valueLimit))
    );
    resetWalkthrough();
  }

  function restart() {
    resetWalkthrough();
  }

  function renderMatrix() {
    matrixView.style.setProperty("--lip-cols", String(cols));
    const pathSet = new Set(longestPath.map(([row, col]) => `${row},${col}`));
    const current = lastStep ? `${lastStep.row},${lastStep.col}` : "";
    const candidates = new Set(lastStep?.candidates.map(({ row, col }) => `${row},${col}`) ?? []);
    matrixView.replaceChildren(...matrix.flatMap((values, row) => values.map((value, col) => {
      const key = `${row},${col}`;
      const classes = ["lip-cell"];
      if (dp[row][col] !== null) classes.push("is-computed");
      if (current === key) classes.push("is-current");
      if (candidates.has(key)) classes.push("is-candidate");
      if (pathSet.has(key)) classes.push("is-path");
      const cell = actionButton("", () => {}, classes.join(" "));
      cell.disabled = true;
      cell.setAttribute("aria-label", t(
        `แถว ${row} คอลัมน์ ${col} ค่า ${value}${dp[row][col] === null ? "" : ` dp ${dp[row][col]}`}`,
        `Row ${row}, column ${col}, value ${value}${dp[row][col] === null ? "" : `, dp ${dp[row][col]}`}`
      ));
      cell.append(element("strong", "lip-value", String(value)), element("span", "lip-coordinate", `[${row},${col}]`));
      return cell;
    })));
  }

  function renderDp() {
    dpView.style.setProperty("--lip-cols", String(cols));
    dpView.replaceChildren(...dp.flatMap((values, row) => values.map((value, col) => {
      const classes = ["lip-cell", "lip-dp-cell"];
      if (value !== null) classes.push("is-computed");
      if (lastStep?.row === row && lastStep?.col === col) classes.push("is-current");
      const cell = element("div", classes.join(" "));
      cell.setAttribute("role", "listitem");
      cell.setAttribute("aria-label", t(
        `dp[${row}][${col}]: ${value === null ? "ยังไม่คำนวณ" : value}`,
        `dp[${row}][${col}]: ${value === null ? "not computed" : value}`
      ));
      cell.append(
        element("span", "lip-coordinate", `dp[${row}][${col}]`),
        element("strong", "lip-dp-value", value === null ? "—" : String(value))
      );
      return cell;
    })));
  }

  function renderStep() {
    progress.textContent = t(
      `คำนวณแล้ว ${computed} จาก ${rows * cols} ช่อง`,
      `Computed ${computed} of ${rows * cols} cells`
    );
    if (complete) {
      stepTitle.textContent = t("คำนวณครบแล้ว", "All cells computed");
      stepExplanation.textContent = t(
        "เลือกจุดเริ่มที่มี dp สูงสุด แล้วเดินตามเพื่อนบ้านที่เลือกไว้เพื่อสร้างคำตอบ",
        "Start at the cell with the largest dp, then follow its chosen neighbors to build the answer."
      );
      candidateList.replaceChildren();
      return;
    }
    if (!lastStep) {
      stepTitle.textContent = t("เริ่มต้น: ช่องค่ามากกว่าจะพร้อมก่อน", "Start: larger cells are ready first");
      stepExplanation.textContent = t(
        "กำลังเรียงจากค่าสูงไปต่ำ ดังนั้นเมื่อคำนวณช่องหนึ่ง ค่า dp ของเพื่อนบ้านที่สูงกว่าจะทราบแล้ว",
        "Process values from high to low, so the dp values of every higher-valued neighbor are already known."
      );
      candidateList.replaceChildren();
      return;
    }

    const { row, col, value, candidates, best, length } = lastStep;
    stepTitle.textContent = t(
      `ช่อง [${row}, ${col}] มีค่า ${value}`,
      `Cell [${row}, ${col}] has value ${value}`
    );
    stepExplanation.textContent = candidates.length
      ? t(
        `ดูเฉพาะเพื่อนบ้านที่มีค่ามากกว่า แล้วเลือก dp ที่ยาวที่สุด: 1 + ${best.length} = ${length}`,
        `Compare only higher-valued neighbors and choose the longest: 1 + ${best.length} = ${length}.`
      )
      : t(
        "ไม่มีเพื่อนบ้านที่ค่ามากกว่า จึงเริ่มเส้นทางใหม่ที่ช่องนี้: dp = 1",
        "No neighbor has a higher value, so a path starts here: dp = 1."
      );
    if (!candidates.length) {
      candidateList.replaceChildren(element("span", "lip-candidate is-best", t(
        "ไม่มีเพื่อนบ้านที่เพิ่มค่า",
        "No increasing neighbor"
      )));
      return;
    }
    candidateList.replaceChildren(...candidates.map((candidate) => {
      const isBest = candidate === best;
      const label = t(
        `[${candidate.row},${candidate.col}] ค่า ${candidate.value} · dp ${candidate.length}`,
        `[${candidate.row},${candidate.col}] value ${candidate.value} · dp ${candidate.length}`
      );
      return element("span", `lip-candidate${isBest ? " is-best" : ""}`, label);
    }));
  }

  function renderAnswer() {
    answerPanel.hidden = !complete;
    if (!complete) return;
    answerLength.textContent = t(
      `ความยาวสูงสุด ${longestPath.length} ช่อง`,
      `Maximum length: ${longestPath.length} cells`
    );
    answerPath.replaceChildren(...longestPath.map(([row, col]) => {
      const item = element("span", "lip-path-cell");
      item.append(
        element("strong", "", String(matrix[row][col])),
        element("small", "", `[${row},${col}]`)
      );
      return item;
    }));
  }

  function render() {
    renderMatrix();
    renderDp();
    renderStep();
    renderAnswer();
    nextButton.disabled = complete;
    nextButton.textContent = complete
      ? t("คำนวณครบแล้ว", "All cells computed")
      : t(`คำนวณช่องที่ ${computed + 1}`, `Compute cell ${computed + 1}`);
  }

  resetWalkthrough();
}
