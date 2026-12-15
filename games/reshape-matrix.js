import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import { reshapeMatrix } from "./reshape-matrix-core.js";

const MIN_SOURCE_ROWS = 2;
const MAX_SOURCE_ROWS = 4;
const MIN_SOURCE_COLS = 2;
const MAX_SOURCE_COLS = 6;
const MIN_TARGET = 1;
const MAX_TARGET = 6;
const VALID_CHANCE = 0.72;

let sourceRows = 3;
let sourceCols = 4;
let targetRows = 2;
let targetCols = 6;
let source = [];
let order = [];
let target = [];
let step = 0;
let phase = "building";
let lastMove = null;
let total = 0;

let sourceRowField;
let sourceColField;
let targetRowField;
let targetColField;
let nextButton;
let resetButton;
let checkButton;
let board;
let shell;
let content;

export function mount(root) {
  shell = createGameShell(root, {
    title: t("Reshape the Matrix", "Reshape the Matrix"),
    description: t(
      "อ่านเมทริกซ์ต้นฉบับจากซ้ายไปขวา แล้วลงแถวทีละแถว ใส่ลงในเมทริกซ์ใหม่ตามขนาดที่กำหนด ถ้าจำนวนช่องไม่เท่ากับจำนวนช่องเป้าหมาย ระบบจะคืนเมทริกซ์เดิม",
      "Read the source matrix left to right, then top to bottom, and place the values into a new matrix of the chosen shape. If the cell counts differ, return the original matrix.",
    ),
  });

  board = element("div", "reshape-board");
  shell.board.append(board);
  content = element("div", "reshape-content");
  board.append(content);

  sidePanel(
    shell.sidebar,
    t("กฎ", "Rule"),
    t("อ่าน row-major แล้วจัดใหม่", "Read row-major, then reshape"),
    t(
      "อ่านเมทริกซ์ต้นฉบับจากแถวแรกซ้ายไปขวา แล้วลงแถวถัดไป ค่าแต่ละตัวถูกวางลงช่องถัดไปของเมทริกซ์ใหม่ในลำดับเดิม ถ้าจำนวนช่องไม่เท่ากันจะคืนเมทริกซ์เดิม",
      "Read the source matrix from the first row left to right, then the next row. Each value goes into the next cell of the new matrix in the same order. If the cell counts differ, return the original matrix.",
    ),
  );

  const guide = element("section", "guide-card module-side-panel");
  guide.append(
    element("p", "section-label", t("วิธีเล่น", "How to play")),
    element("h2", "", t("ทำตามขั้นตอน", "Follow the steps")),
  );
  const guideList = element("ol", "reshape-guide");
  guideList.append(
    element("li", "", t("ดูเมทริกซ์ต้นฉบับและขนาดเป้าหมาย", "Look at the source matrix and target size")),
    element("li", "", t('กด "ถัดไป" เพื่ออ่านค่าถัดไป', 'Press "Next step" to read the next value')),
    element("li", "", t("ดูค่าถูกวางที่ช่องเป้าหมายและลำดับในแถบ", "Watch the value land in the target cell and the read-order strip")),
    element("li", "", t('เมื่อครบทุกช่อง กด "ตรวจคำตอบ"', 'When every cell is filled, press "Check answer"')),
  );
  guide.append(guideList);
  shell.sidebar.append(guide);

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดขนาดต้นฉบับและเป้าหมาย", "Set source and target sizes"),
  );
  sourceRowField = labelledInput(t("แถวต้นฉบับ (2–4)", "Source rows (2–4)"), {
    type: "number",
    value: sourceRows,
    min: MIN_SOURCE_ROWS,
    max: MAX_SOURCE_ROWS,
    step: 1,
  });
  sourceColField = labelledInput(t("คอลัมน์ต้นฉบับ (2–6)", "Source columns (2–6)"), {
    type: "number",
    value: sourceCols,
    min: MIN_SOURCE_COLS,
    max: MAX_SOURCE_COLS,
    step: 1,
  });
  targetRowField = labelledInput(t("แถวเป้าหมาย (1–6)", "Target rows (1–6)"), {
    type: "number",
    value: targetRows,
    min: MIN_TARGET,
    max: MAX_TARGET,
    step: 1,
  });
  targetColField = labelledInput(t("คอลัมน์เป้าหมาย (1–6)", "Target columns (1–6)"), {
    type: "number",
    value: targetCols,
    min: MIN_TARGET,
    max: MAX_TARGET,
    step: 1,
  });
  const settingsGrid = element("div", "reshape-settings-grid");
  settingsGrid.append(sourceRowField.label, sourceColField.label, targetRowField.label, targetColField.label);
  settings.append(settingsGrid);
  settings.append(
    element(
      "p",
      "module-side-description",
      t(
        "ถ้าคอลัมน์×แถวของเป้าหมายเท่าจำนวนช่องต้นฉบับ ระบบจะ reshape ได้ ไม่เช่นนั้นจะแสดงผลลัพธ์เป็นเมทริกซ์เดิม",
        "If the target rows times columns equals the source cell count, the game reshapes. Otherwise it shows the original matrix as the result.",
      ),
    ),
  );
  settings.append(actionButton(t("ใช้ค่าและสร้างใหม่", "Apply and create new"), applySettings, "button-outline"));

  nextButton = actionButton(t("ถัดไป", "Next step"), nextStep, "button-primary");
  resetButton = actionButton(t("เริ่มใหม่", "Reset"), resetProgress, "button-secondary");
  checkButton = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-outline");
  const randomizeButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomizeParameters,
    "button-secondary",
  );
  shell.actions.classList.add("reshape-actions");
  shell.actions.append(nextButton, checkButton, resetButton, randomizeButton);
  board.prepend(shell.actions);

  newPuzzle(3, 4, 2, 6);
}

function factorPairs(total, minimum, maximum) {
  const pairs = [];
  for (let rows = minimum; rows <= maximum; rows += 1) {
    if (total % rows !== 0) continue;
    const cols = total / rows;
    if (cols >= minimum && cols <= maximum) pairs.push([rows, cols]);
  }
  return pairs;
}

function readDimension(input, minimum, maximum) {
  const value = input.valueAsNumber;
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    input.setCustomValidity("");
    input.reportValidity();
    return null;
  }
  input.setCustomValidity("");
  return value;
}

function syncSettingsFields() {
  sourceRowField.input.value = String(sourceRows);
  sourceColField.input.value = String(sourceCols);
  targetRowField.input.value = String(targetRows);
  targetColField.input.value = String(targetCols);
}

function newPuzzle(nextSourceRows, nextSourceCols, nextTargetRows, nextTargetCols) {
  sourceRows = nextSourceRows;
  sourceCols = nextSourceCols;
  targetRows = nextTargetRows;
  targetCols = nextTargetCols;

  source = Array.from({ length: sourceRows }, (_, row) =>
    Array.from({ length: sourceCols }, (_, col) => row * sourceCols + col + 1),
  );
  order = source.flat();
  total = order.length;
  target = Array.from({ length: targetRows }, () => Array(targetCols).fill(null));
  step = 0;
  lastMove = null;
  phase = targetRows * targetCols === total ? "building" : "invalid";

  clearFeedback(shell);
  syncSettingsFields();
  render();

  if (phase === "invalid") {
    setStatus(
      shell,
      t(
        `กรณีนี้ไม่สามารถ reshape ได้: ${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total} คืนเมทริกซ์เดิม`,
        `This case cannot be reshaped: ${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total}; return the original matrix.`,
      ),
      "error",
    );
  } else {
    setStatus(shell, t('กด "ถัดไป" เพื่อเริ่มย้ายค่าแรก', 'Press "Next step" to start with the first value.'), "");
  }
}

function applySettings() {
  const nextSourceRows = readDimension(sourceRowField.input, MIN_SOURCE_ROWS, MAX_SOURCE_ROWS);
  const nextSourceCols = readDimension(sourceColField.input, MIN_SOURCE_COLS, MAX_SOURCE_COLS);
  const nextTargetRows = readDimension(targetRowField.input, MIN_TARGET, MAX_TARGET);
  const nextTargetCols = readDimension(targetColField.input, MIN_TARGET, MAX_TARGET);

  if (
    nextSourceRows === null ||
    nextSourceCols === null ||
    nextTargetRows === null ||
    nextTargetCols === null
  ) {
    setStatus(shell, t("ตรวจสอบค่าที่ตั้งค่าให้อยู่ในช่วงที่กำหนด", "Check that the settings are within the allowed ranges."), "error");
    return;
  }

  newPuzzle(nextSourceRows, nextSourceCols, nextTargetRows, nextTargetCols);
  const valid = nextTargetRows * nextTargetCols === nextSourceRows * nextSourceCols;
  setStatus(
    shell,
    valid
      ? t(
          `ใช้ค่าใหม่: ${nextSourceRows}×${nextSourceCols} → ${nextTargetRows}×${nextTargetCols} (reshape ได้)`,
          `Applied: ${nextSourceRows}×${nextSourceCols} → ${nextTargetRows}×${nextTargetCols} (reshapable)`,
        )
      : t(
          `ใช้ค่าใหม่: ${nextSourceRows}×${nextSourceCols} → ${nextTargetRows}×${nextTargetCols} (ไม่สามารถ reshape ได้ คืนเมทริกซ์เดิม)`,
          `Applied: ${nextSourceRows}×${nextSourceCols} → ${nextTargetRows}×${nextTargetCols} (impossible; return original)`,
        ),
    valid ? "success" : "error",
  );
}

function randomizeParameters() {
  sourceRows = randomInteger(MIN_SOURCE_ROWS, MAX_SOURCE_ROWS);
  sourceCols = randomInteger(MIN_SOURCE_COLS, MAX_SOURCE_COLS);
  const total = sourceRows * sourceCols;
  const pairs = factorPairs(total, MIN_TARGET, MAX_TARGET);

  let nextTargetRows;
  let nextTargetCols;

  if (Math.random() < VALID_CHANCE && pairs.length > 0) {
    const pair = pairs[randomInteger(0, pairs.length - 1)];
    nextTargetRows = pair[0];
    nextTargetCols = pair[1];
  } else {
    do {
      nextTargetRows = randomInteger(MIN_TARGET, MAX_TARGET);
      nextTargetCols = randomInteger(MIN_TARGET, MAX_TARGET);
    } while (nextTargetRows * nextTargetCols === total);
  }

  newPuzzle(sourceRows, sourceCols, nextTargetRows, nextTargetCols);
  const valid = nextTargetRows * nextTargetCols === total;
  setStatus(
    shell,
    valid
      ? t(
          `สุ่มใหม่: ${sourceRows}×${sourceCols} → ${nextTargetRows}×${nextTargetCols} (reshape ได้)`,
          `Randomized: ${sourceRows}×${sourceCols} → ${nextTargetRows}×${nextTargetCols} (reshapable)`,
        )
      : t(
          `สุ่มใหม่: ${sourceRows}×${sourceCols} → ${nextTargetRows}×${nextTargetCols} (ไม่สามารถ reshape ได้ คืนเมทริกซ์เดิม)`,
          `Randomized: ${sourceRows}×${sourceCols} → ${nextTargetRows}×${nextTargetCols} (impossible; return original)`,
        ),
    valid ? "success" : "error",
  );
}

function resetProgress() {
  target = Array.from({ length: targetRows }, () => Array(targetCols).fill(null));
  step = 0;
  lastMove = null;
  phase = targetRows * targetCols === total ? "building" : "invalid";
  clearFeedback(shell);
  render();

  if (phase === "invalid") {
    setStatus(
      shell,
      t(
        `เริ่มใหม่: case นี้ไม่สามารถ reshape ได้ คืนเมทริกซ์เดิม`,
        `Reset: this case cannot be reshaped; the original matrix is the result.`,
      ),
      "error",
    );
  } else {
    setStatus(shell, t('เริ่มใหม่: กด "ถัดไป" เพื่ออ่านค่าแรก', 'Reset: press "Next step" to read the first value.'), "");
  }
}

function nextStep() {
  if (phase !== "building") return;

  const value = order[step];
  const sourceRow = Math.floor(step / sourceCols);
  const sourceCol = step % sourceCols;
  const targetRow = Math.floor(step / targetCols);
  const targetCol = step % targetCols;

  target[targetRow][targetCol] = value;
  lastMove = {
    value,
    sourceRow,
    sourceCol,
    targetRow,
    targetCol,
    sourceIndex: step,
    targetIndex: step,
    step: step + 1,
  };
  step += 1;

  if (step === total) phase = "complete";
  render();

  if (phase === "complete") {
    setStatus(
      shell,
      t(
        `reshape ครบ ${total}/${total} ช่อง กด "ตรวจคำตอบ"`,
        `Reshape complete ${total}/${total}. Press "Check answer".`,
      ),
      "success",
    );
  } else {
    setStatus(shell, moveText(), "");
  }
}

function positionText(row, col) {
  return t(`แถว ${row + 1} คอลัมน์ ${col + 1}`, `row ${row + 1}, column ${col + 1}`);
}

function moveText() {
  if (!lastMove) {
    return t('กด "ถัดไป" เพื่อเริ่มย้ายค่าแรก', 'Press "Next step" to start with the first value.');
  }
  return `${t("ขั้น", "Step")} ${lastMove.step}/${total}: ${t("ค่า", "value")} ${lastMove.value} ${t("จาก", "from")} ${positionText(
    lastMove.sourceRow,
    lastMove.sourceCol,
  )} ${t("ไปที่", "to")} ${positionText(lastMove.targetRow, lastMove.targetCol)}.`;
}

function stepText() {
  if (phase === "invalid") {
    return t(
      `ไม่สามารถ reshape ได้: ${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total} คืนเมทริกซ์เดิม`,
      `Cannot reshape: ${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total}; return the original matrix.`,
    );
  }
  if (step === 0) {
    return `${t('กด "ถัดไป" เพื่ออ่าน', 'Press "Next step" to read')} ${order[0]} ${t("จาก", "from")} ${positionText(0, 0)} ${t(
      "ไปที่",
      "to",
    )} ${positionText(0, 0)}.`;
  }
  if (phase === "complete") {
    return t(
      `reshape ครบ ${step}/${step} ช่อง กด "ตรวจคำตอบ"`,
      `Reshape complete ${step}/${step}. Press "Check answer".`,
    );
  }
  return moveText();
}

function progressText() {
  if (phase === "invalid") {
    return t(
      `ไม่มีการ reshape: ${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total}`,
      `No reshape: ${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total}`,
    );
  }
  return t(`ขั้น ${step}/${total} · วาง ${step}/${total} ช่อง`, `Step ${step}/${total} · ${step}/${total} cells placed`);
}

function render() {
  const stages = element("div", "reshape-stages");

  const sourcePanel = element("section", "reshape-stage");
  sourcePanel.append(
    element("h4", "", t(`ต้นฉบับ ${sourceRows}×${sourceCols}`, `Source ${sourceRows}×${sourceCols}`)),
    matrixGrid(source, sourceCols, sourceCellClass),
  );
  stages.append(sourcePanel);

  const arrow = element("div", "reshape-arrow");
  arrow.append(element("span", "reshape-arrow-symbol", "→"));
  arrow.append(element("span", "", t("อ่าน → ใส่", "read → fill")));
  stages.append(arrow);

  const targetPanel = element("section", "reshape-stage");
  if (phase === "invalid") {
    targetPanel.append(
      element("h4", "", t(`เมทริกซ์ใหม่ ${targetRows}×${targetCols} (ไม่สามารถ)`, `Target ${targetRows}×${targetCols} (impossible)`)),
      element(
        "p",
        "reshape-warning",
        t(
          `${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total} จึงไม่มีการ reshape คืนเมทริกซ์เดิม`,
          `${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total}, so no reshape; return the original matrix.`,
        ),
      ),
      element("p", "reshape-result-label", t("ผลลัพธ์: เมทริกซ์เดิม", "Result: original matrix")),
      matrixGrid(source, sourceCols, () => "is-invalid-result"),
    );
  } else {
    targetPanel.append(
      element("h4", "", t(`เมทริกซ์ใหม่ ${targetRows}×${targetCols}`, `Target ${targetRows}×${targetCols}`)),
      matrixGrid(target, targetCols, targetCellClass),
    );
  }
  stages.append(targetPanel);

  const sequence = element("div", "reshape-sequence");
  if (phase === "invalid") sequence.classList.add("is-invalid");
  sequence.append(element("p", "reshape-sequence-label", t("ลำดับที่อ่าน (row-major)", "Read order (row-major)")));
  order.forEach((value, index) => {
    const classes = ["sequence-chip"];
    if (phase !== "invalid") {
      if (index < step) classes.push("is-done");
      else if (index === step) classes.push("is-current");
    }
    sequence.append(element("span", classes.join(" "), String(value)));
  });

  const stepPanel = element("section", "reshape-step-panel");
  const move = element("div", "reshape-move");
  if (phase === "invalid") {
    move.append(element("span", "move-chip is-source", t("ผลลัพธ์: เมทริกซ์เดิม", "Result: original matrix")));
  } else if (step === 0) {
    move.append(element("span", "move-chip", t("รอการเริ่ม", "Waiting to start")));
  } else {
    const moveData = lastMove;
    move.append(
      element("span", "move-chip", t(`ค่า ${moveData.value}`, `value ${moveData.value}`)),
      element("span", "move-chip is-source", `${t("จาก", "from")} ${positionText(moveData.sourceRow, moveData.sourceCol)}`),
      element("span", "move-chip is-target", `${t("ไปที่", "to")} ${positionText(moveData.targetRow, moveData.targetCol)}`),
    );
  }
  stepPanel.append(
    element("p", "reshape-progress", progressText()),
    element("p", "reshape-step-text", stepText()),
    move,
  );

  content.replaceChildren(stages, sequence, stepPanel);
  nextButton.disabled = phase !== "building";
}

function sourceCellClass(row, col) {
  const index = row * sourceCols + col;
  if (phase === "invalid") return "";
  if (lastMove && lastMove.sourceIndex === index) return "is-active";
  if (index < step) return "is-used";
  if (index === step) return "is-next";
  return "";
}

function targetCellClass(row, col) {
  const index = row * targetCols + col;
  if (phase === "invalid") return "";
  if (index < step) return index === lastMove?.targetIndex ? "is-active" : "is-filled";
  if (index === step) return "is-next";
  return "is-empty";
}

function matrixGrid(matrix, cols, cellClass) {
  const scroll = element("div", "matrix-scroll reshape-matrix-scroll");
  const grid = element("div", "path-count-grid reshape-matrix");
  grid.style.setProperty("--path-cols", String(cols));
  matrix.forEach((row, rowIndex) => {
    row.forEach((value, colIndex) => {
      const classes = ["matrix-cell"];
      const extra = cellClass ? cellClass(rowIndex, colIndex, value) : "";
      if (extra) classes.push(extra);
      const text = value === null || value === undefined ? "·" : String(value);
      grid.append(element("span", classes.join(" "), text));
    });
  });
  scroll.append(grid);
  return scroll;
}

function checkAnswer() {
  if (phase === "invalid") {
    setStatus(
      shell,
      t("ถูกต้อง: case นี้ไม่สามารถ reshape ได้ คำตอบคือเมทริกซ์เดิม", "Correct: this case cannot be reshaped; the answer is the original matrix."),
      "success",
    );
    showFeedback(
      shell,
      "success",
      t(
        `${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total} จึงคืนเมทริกซ์เดิม`,
        `${targetRows}×${targetCols} = ${targetRows * targetCols} ≠ ${total}, so return the original matrix.`,
      ),
    );
    return;
  }

  if (phase !== "complete") {
    setStatus(shell, t("เติมทุกช่องของเมทริกซ์ใหม่ก่อนตรวจ", "Fill every cell of the new matrix before checking."), "error");
    showFeedback(shell, "error", t("กด \"ถัดไป\" ให้ครบทุกช่องก่อนตรวจคำตอบ", 'Press "Next step" until every cell is filled, then check again.'));
    return;
  }

  const expected = reshapeMatrix(source, targetRows, targetCols).result;
  if (isSameMatrix(target, expected)) {
    setStatus(
      shell,
      t(
        `reshape สำเร็จ: ${sourceRows}×${sourceCols} → ${targetRows}×${targetCols}`,
        `Reshape successful: ${sourceRows}×${sourceCols} → ${targetRows}×${targetCols}`,
      ),
      "success",
    );
    showFeedback(shell, "success", t(`คงลำดับ ${order.join(", ")}`, `Preserved order ${order.join(", ")}.`));
  } else {
    setStatus(shell, t("เมทริกซ์ใหม่ยังไม่ตรงกับลำดับเดิม", "The new matrix does not match the original order."), "error");
    showFeedback(
      shell,
      "error",
      t("ลองเริ่มใหม่แล้ววางตามลำดับจากซ้ายไปขวา แล้วลงแถว", "Reset and place the values left to right, then top to bottom."),
    );
  }
}

function isSameMatrix(first, second) {
  if (first.length !== second.length) return false;
  return first.every((row, rowIndex) => row.length === second[rowIndex].length && row.every((value, colIndex) => value === second[rowIndex][colIndex]));
}