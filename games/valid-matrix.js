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
} from "./shared.js?v=230";
import { applyStickyActionBar } from "./sticky-actions.js?v=16";
import { LIMITS, buildSteps, generateProblem, parseAnswer } from "./valid-matrix-core.js?v=2";

const INITIAL_PROBLEM = {
  rowSum: [5, 7, 10],
  colSum: [8, 6, 8],
};

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Find Valid Matrix Given Row and Column Sums", "Find Valid Matrix Given Row and Column Sums"),
    description: t(
      "กำหนดผลรวมแต่ละแถวและคอลัมน์ แล้วเติมค่าไม่ติดลบในเมทริกซ์ด้วย greedy: ทีละช่องใส่ min(ยอดคงเหลือแถว, ยอดคงเหลือคอลัมน์) แล้วหักออกทั้งสองฝั่ง ตอบค่าในเซลล์แถวสุดท้าย คอลัมน์สุดท้าย",
      "Given row and column sums, fill a nonnegative matrix greedily: for each cell place min(remaining row, remaining column) and subtract from both. Answer the bottom-right cell value.",
    ),
  });

  let problem = INITIAL_PROBLEM;
  let built = buildSteps(problem);
  let stepIndex = 0;
  let autoTimer = null;
  let autoPlaying = false;
  let maxRows = LIMITS.maxRows;
  let maxCols = LIMITS.maxCols;
  let maxValue = LIMITS.maxValue;

  const board = element("div", "vm-board");
  const stage = element("div", "vm-stage");
  const matrixPanel = element("section", "vm-matrix-panel");
  const stepCard = element("section", "vm-step-card");
  stage.append(matrixPanel, stepCard);
  board.append(stage);
  shell.board.append(board);

  const matrixHead = element("div", "vm-matrix-head");
  const matrixTitle = element("h3", "vm-matrix-title", t("เมทริกซ์ที่เติม", "The matrix"));
  const matrixHint = element(
    "p",
    "vm-matrix-hint",
    t("ช่องว่าง = ยังไม่เติม · ตัวเลข = เติมแล้ว · เส้นประทอง = เซลล์คำตอบ (ล่างขวา)", "Empty = not filled · number = filled · dashed gold = answer cell (bottom-right)"),
  );
  matrixHead.append(matrixTitle, matrixHint);

  const matrixScroll = element("div", "vm-matrix-scroll");
  const matrix = element("div", "vm-matrix");
  matrixScroll.append(matrix);

  const targetsPanel = element("section", "vm-targets");
  const targetsRow = element("div", "vm-target");
  const targetsRowName = element("span", "vm-target-name", "rowSum");
  const targetsRowValues = element("span", "vm-target-values", "");
  const targetsCol = element("div", "vm-target");
  const targetsColName = element("span", "vm-target-name", "colSum");
  const targetsColValues = element("span", "vm-target-values", "");
  targetsRow.append(targetsRowName, targetsRowValues);
  targetsCol.append(targetsColName, targetsColValues);
  targetsPanel.append(targetsRow, targetsCol);
  matrixPanel.append(matrixHead, targetsPanel, matrixScroll);

  const stepKicker = element("p", "vm-kicker", "");
  const stepTitle = element("h3", "vm-step-title", "");
  const stepBody = element("p", "vm-step-body", "");
  const stepMath = element("p", "vm-step-math", "");
  const stepIdeas = element("ol", "vm-ideas");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, stepIdeas);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("เติมทีละช่องด้วย greedy", "Fill cell by cell with greedy"),
    t(
      "เริ่มจากช่อง (1,1) ไปจนถึง (m,n) ค่าในแต่ละช่องคือ min(ยอดคงเหลือแถว, ยอดคงเหลือคอลัมน์) แล้วหักออกจากทั้งแถวและคอลัมน์ เมื่อครบทุกช่อง ผลรวมจะตรงโดยอัตโนมัติ",
      "Starting at (1,1) and ending at (m,n), each cell is min(remaining row, remaining column), then subtract from both. After the last cell the sums match automatically.",
    ),
  );
  const algorithm = element("ol", "vm-algorithm");
  algorithm.append(
    element("li", "", t("เริ่มจากช่องบนซ้าย แล้วเดินขวาแล้วลง","Start at the top-left and move right, then down.")),
    element("li", "", t("ค่า = min(แถวที่เหลือ, คอลัมน์ที่เหลือ)","Value = min(remaining row, remaining column).")),
    element("li", "", t("หักค่านั้นออกจากยอดคงเหลือของทั้งแถวและคอลัมน์","Subtract it from both remaining totals.")),
    element("li", "", t("ครบทุกช่องแล้วตรวจสอบค่าล่างขวาเป็นคำตอบ","After every cell, the bottom-right value is the answer.")),
  );
  shell.sidebar.append(algorithm);

  const answer = answerPanel(shell, {
    title: t("ค่าล่างขวา", "Bottom-right value"),
    label: t("ค่าในเซลล์แถวสุดท้าย คอลัมน์สุดท้ายของเมทริกซ์ที่เติม", "Value in the last row, last column of the filled matrix"),
    placeholder: "0",
    type: "number",
    min: 0,
    max: 1000,
    step: 1,
    validate: (raw) => {
      const result = parseAnswer(raw, built.answer);
      if (result.ok) {
        return {
          ok: true,
          message: built.answer === 0
            ? t("ถูกต้อง! ค่าล่างขวาเป็น 0", "Correct! The bottom-right value is 0.")
            : t(`ถูกต้อง! ค่าล่างขวา = ${built.answer}`, `Correct! The bottom-right value is ${built.answer}.`),
        };
      }
      if (result.code === "empty") {
        return { ok: false, message: t("ใส่ค่าล่างขวาก่อนตรวจ", "Enter the bottom-right value before checking.") };
      }
      if (result.code === "integer") {
        return { ok: false, message: t("ใช้จำนวนเต็มไม่ติดลบ", "Use a non-negative whole number.") };
      }
      return { ok: false, message: t(`ยังไม่ตรง — ค่าล่างขวาคือ ${built.answer}`, `Not yet — the bottom-right value is ${built.answer}.`) };
    },
  });

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าการสุ่ม", "Randomization"), t("ขอบเขตกระดาน", "Board bounds"));
  const rowsField = labelledInput(t("จำนวนแถวสูงสุด (2–5)", "Maximum rows (2–5)"), { type: "number", value: maxRows, min: 2, max: 5, step: 1 });
  const colsField = labelledInput(t("จำนวนคอลัมน์สูงสุด (2–5)", "Maximum columns (2–5)"), { type: "number", value: maxCols, min: 2, max: 5, step: 1 });
  const valueField = labelledInput(t("ค่าสูงสุดต่อช่อง (0–20)", "Maximum cell value (0–20)"), { type: "number", value: maxValue, min: 0, max: 20, step: 1 });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("ค่าเหลือเป็นขอบเขตบนของการสุ่ม; กดปุ่มเพื่อสร้างโจทย์ใหม่", "These are upper bounds for the randomized values; press the button to create a new problem."),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const fields = [rowsField.input, colsField.input, valueField.input];
      const ranges = [[2, 5], [2, 5], [0, 20]];
      let valid = true;
      fields.forEach((input, index) => {
        const [min, max] = ranges[index];
        const value = input.valueAsNumber;
        const ok = Number.isInteger(value) && value >= min && value <= max;
        input.setCustomValidity(ok ? "" : t(`ใส่จำนวนเต็มตั้งแต่ ${min} ถึง ${max}`, `Enter a whole number from ${min} to ${max}.`));
        if (!ok) valid = false;
      });
      if (!valid) {
        setStatus(
          shell,
          t("ค่าตั้งค่าไม่ถูกต้อง: ใช้แถว/คอลัมน์ 2–5 และค่า 0–20", "Invalid settings: rows/columns 2–5 and values 0–20."),
          "error",
        );
        return;
      }
      if (!fields.every((input) => input.reportValidity())) return;
      maxRows = rowsField.input.valueAsNumber;
      maxCols = colsField.input.valueAsNumber;
      maxValue = valueField.input.valueAsNumber;
      randomize();
      setStatus(shell, t("ตั้งค่าใหม่และสร้างโจทย์", "Settings applied and a new problem created."), "success");
    },
    "button-outline",
  );
  settings.append(rowsField.label, colsField.label, valueField.label, settingsHint, applyButton);

  const prevButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => {
    stopAuto();
    goTo(stepIndex - 1);
  }, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => {
    stopAuto();
    goTo(stepIndex + 1);
  }, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), () => toggleAuto(), "button-secondary");
  const jumpButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => {
    stopAuto();
    goTo(built.steps.length - 1);
  }, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), () => {
    stopAuto();
    restart();
  }, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), () => randomize(), "button-outline");
  shell.actions.append(prevButton, nextButton, autoButton, jumpButton, restartButton, randomButton);
  applyStickyActionBar(root, 1605);

  function goTo(index) {
    stepIndex = Math.max(0, Math.min(built.steps.length - 1, index));
    render();
  }

  function restart() {
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    problem = generateProblem({
      maxRows,
      maxCols,
      maxValue,
    });
    built = buildSteps(problem);
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
    setStatus(shell, t("สร้างโจทย์ใหม่", "New problem generated."), "info");
  }

  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    autoPlaying = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    delete autoButton.dataset.active;
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex === built.steps.length - 1) {
      stepIndex = 0;
      render();
    }
    autoPlaying = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.dataset.active = "true";
    autoTimer = setInterval(() => {
      if (stepIndex >= built.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex === built.steps.length - 1) stopAuto();
    }, 900);
  }

  function render() {
    const step = built.steps[stepIndex];
    renderMatrix(step);
    renderStepCard(step);

    prevButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === built.steps.length - 1;
    jumpButton.disabled = stepIndex === built.steps.length - 1;
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    if (autoTimer) autoButton.dataset.active = "true";
    else delete autoButton.dataset.active;

    if (step.type === "intro") {
      setStatus(
        shell,
        t(`เป้าหมายแถว: [${problem.rowSum.join(", ")}] · คอลัมน์: [${problem.colSum.join(", ")}] · กดขั้นถัดไป`, `Target rows: [${problem.rowSum.join(", ")}] · columns: [${problem.colSum.join(", ")}] · press next step`),
        "info",
      );
    } else if (step.type === "done") {
      setStatus(
        shell,
        t(`สรุป: เมทริกซ์ถูกต้อง · ค่าล่างขวา = ${built.answer} · คำตอบ = ${built.answer}`, `Summary: matrix valid · bottom-right = ${built.answer} · answer = ${built.answer}`),
        "success",
      );
    } else {
      setStatus(
        shell,
        t(`ขั้น ${step.index}/${built.totalCells} · ช่อง (${step.row + 1}, ${step.col + 1}) = ${step.value} · แถวเหลือ ${step.rowAfter} · คอลัมน์เหลือ ${step.colAfter}`, `Step ${step.index}/${built.totalCells} · cell (${step.row + 1}, ${step.col + 1}) = ${step.value} · row left ${step.rowAfter} · column left ${step.colAfter}`),
        "info",
      );
    }
  }

  function renderMatrix(step) {
    const rows = built.rows;
    const cols = built.cols;
    const placed = Array.from({ length: rows }, () => Array(cols).fill(0));
    const rowLeft = [...problem.rowSum];
    const colLeft = [...problem.colSum];
    const upto = step.type === "intro" ? 0 : step.type === "done" ? built.placements.length : step.index;

    for (let index = 0; index < upto; index += 1) {
      const placement = built.placements[index];
      placed[placement.row][placement.col] = placement.value;
      rowLeft[placement.row] -= placement.value;
      colLeft[placement.col] -= placement.value;
    }

    const current = step.type === "cell" ? step : null;
    const fragment = document.createDocumentFragment();
    const corner = element("div", "vm-corner", "×");
    fragment.append(corner);

    for (let col = 0; col < cols; col += 1) {
      const head = element("div", `vm-col-head${current && current.col === col ? " is-active" : ""}${colLeft[col] === 0 && (upto > 0 || problem.colSum[col] === 0) ? " is-complete" : ""}`);
      const label = element("span", "vm-head-label", t(`คอลัมน์ ${col + 1}`, `Column ${col + 1}`));
      const values = element("span", "vm-head-values", `${problem.colSum[col]} → ${colLeft[col]}`);
      head.append(label, values);
      fragment.append(head);
    }

    for (let row = 0; row < rows; row += 1) {
      const rowHead = element("div", `vm-row-head${current && current.row === row ? " is-active" : ""}${rowLeft[row] === 0 && (upto > 0 || problem.rowSum[row] === 0) ? " is-complete" : ""}`);
      const label = element("span", "vm-head-label", t(`แถว ${row + 1}`, `Row ${row + 1}`));
      const values = element("span", "vm-head-values", `${problem.rowSum[row]} → ${rowLeft[row]}`);
      rowHead.append(label, values);
      fragment.append(rowHead);

      for (let col = 0; col < cols; col += 1) {
        const processed = row * cols + col < upto;
        const isCurrent = Boolean(current && current.row === row && current.col === col);
        const isRowActive = Boolean(current && current.row === row);
        const isColActive = Boolean(current && current.col === col);
        const isAnswer = row === rows - 1 && col === cols - 1;
        const cell = element("div", `vm-cell${processed ? " is-filled" : ""}${isCurrent ? " is-current" : ""}${isRowActive ? " is-row-active" : ""}${isColActive ? " is-col-active" : ""}${isAnswer ? " is-answer" : ""}${step.type === "done" && isAnswer ? " is-solved" : ""}`);
        cell.textContent = processed ? String(placed[row][col]) : "·";
        cell.setAttribute("role", "img");
        cell.setAttribute("aria-label", processed
          ? t(`ช่องแถว ${row + 1} คอลัมน์ ${col + 1} ค่า ${placed[row][col]}`, `Cell row ${row + 1}, column ${col + 1}, value ${placed[row][col]}`)
          : t(`ช่องแถว ${row + 1} คอลัมน์ ${col + 1} ว่าง`, `Cell row ${row + 1}, column ${col + 1}, empty`));
        fragment.append(cell);
      }
    }

    matrix.style.setProperty("--vm-cols", String(cols));
    matrix.style.setProperty("--vm-rows", String(rows));
    matrix.replaceChildren(fragment);

    targetsRowValues.textContent = `[${problem.rowSum.join(", ")}]`;
    targetsColValues.textContent = `[${problem.colSum.join(", ")}]`;
  }

  function renderStepCard(step) {
    stepCard.dataset.kind = step.type;
    if (step.type === "intro") {
      stepKicker.textContent = t("ขั้น 1 / ทำความรู้จัก", "Step 1 / Introduction");
      stepTitle.textContent = t("ทำความรู้จักโจทย์", "Understand the problem");
      stepBody.textContent = t(
        `กำหนด rowSum = [${problem.rowSum.join(", ")}] และ colSum = [${problem.colSum.join(", ")}] สำหรับเมทริกซ์ ${built.rows}×${built.cols} ต้องเติมค่าไม่ติดลบในทุกช่องให้ผลรวมแต่ละแถว/คอลัมน์ตรง กระบวนการคือ greedy: ทีละช่องจากซ้ายไปขวา ลงล่าง ใส่ min(ยอดคงเหลือแถว, ยอดคงเหลือคอลัมน์) แล้วหักออกทั้งสองฝั่ง เซลล์ล่างขวาเป็นคำตอบ`,
        `Given rowSum = [${problem.rowSum.join(", ")}] and colSum = [${problem.colSum.join(", ")}] for a ${built.rows}×${built.cols} matrix, fill nonnegative values so every row and column matches. Use greedy: left to right, top to bottom, place min(remaining row, remaining column), then subtract from both. The bottom-right cell is the answer.`,
      );
      stepMath.textContent = t(
        "min(แถวที่เหลือ, คอลัมน์ที่เหลือ) = ค่าในช่อง",
        "min(remaining row, remaining column) = value in the cell",
      );
      stepIdeas.replaceChildren(
        element("li", "", t("เริ่มจากช่อง (1,1) ไปช่อง (rows, cols)","Start at (1,1) and go to (rows, cols).")),
        element("li", "", t("ค่าในแต่ละช่องเป็นจำนวนเต็มไม่ติดลบ","Every cell value is a non-negative integer.")),
        element("li", "", t("ตอบค่าในเซลล์ล่างขวา","Answer the bottom-right cell.")),
      );
      return;
    }

    if (step.type === "done") {
      stepKicker.textContent = t("สรุป", "Summary");
      stepTitle.textContent = t("สรุป: เมทริกซ์ถูกต้อง", "Summary: matrix valid");
      stepBody.textContent = t(
        `เติมครบ ${built.rows}×${built.cols} เซลล์ ผลรวมทุกแถวและคอลัมน์ตรงกับเป้าหมาย ค่าล่างขวา = ${built.answer} ซึ่งเป็นคำตอบ${built.answer === 0 ? " (กรณีศูนย์ถูกต้อง)" : ""}`,
        `Filled all ${built.rows}×${built.cols} cells; every row and column matches its target. The bottom-right value is ${built.answer}, which is the answer${built.answer === 0 ? " (zero is valid)." : "."}`,
      );
      stepMath.textContent = t(
        `ผลรวมแถว: ${problem.rowSum.join(", ")}\nผลรวมคอลัมน์: ${problem.colSum.join(", ")}\nคำตอบ = ${built.answer}`,
        `Row sums: ${problem.rowSum.join(", ")}\nColumn sums: ${problem.colSum.join(", ")}\nAnswer = ${built.answer}`,
      );
      stepIdeas.replaceChildren(
        element("li", "", t("ตอบค่าในเซลล์ล่างขวา","Enter the bottom-right value.")),
        element("li", "", t("ตรวจสอบทุกแถวและคอลัมน์","Check every row and column.")),
        element("li", "", t("ค่าในเมทริกซ์เป็นจำนวนเต็มไม่ติดลบ","Matrix values are non-negative integers.")),
      );
      return;
    }

    stepKicker.textContent = t(`ขั้น ${step.index} / ${built.totalCells}`, `Step ${step.index} / ${built.totalCells}`);
    stepTitle.textContent = t(`ช่อง (${step.row + 1}, ${step.col + 1}): ใส่ min(...)`, `Cell (${step.row + 1}, ${step.col + 1}): place min(...)`);
    const notes = [];
    if (step.rowComplete) notes.push(t(`แถว ${step.row + 1} เต็มแล้ว`, `Row ${step.row + 1} is complete.`));
    if (step.colComplete) notes.push(t(`คอลัมน์ ${step.col + 1} เต็มแล้ว`, `Column ${step.col + 1} is complete.`));
    if (step.isLastCell) notes.push(t("นี่คือเซลล์ล่างขวา (คำตอบ)", "This is the bottom-right cell (the answer)."));
    stepBody.textContent = t(
      `ช่อง (${step.row + 1}, ${step.col + 1}): แถว ${step.row + 1} เหลือ ${step.rowBefore}, คอลัมน์ ${step.col + 1} เหลือ ${step.colBefore} → ใส่ min(${step.rowBefore}, ${step.colBefore}) = ${step.value} แถวเหลือ ${step.rowAfter}, คอลัมน์เหลือ ${step.colAfter}${notes.length ? ` ${notes.join(" ")}` : ""}`,
      `Cell (${step.row + 1}, ${step.col + 1}): row ${step.row + 1} has ${step.rowBefore} left, column ${step.col + 1} has ${step.colBefore} left → place min(${step.rowBefore}, ${step.colBefore}) = ${step.value}. Row left ${step.rowAfter}, column left ${step.colAfter}.${notes.length ? ` ${notes.join(" ")}` : ""}`,
    );
    stepMath.textContent = t(
      `min(${step.rowBefore}, ${step.colBefore}) = ${step.value}\nแถว ${step.row + 1}: ${step.rowBefore} − ${step.value} = ${step.rowAfter}\nคอลัมน์ ${step.col + 1}: ${step.colBefore} − ${step.value} = ${step.colAfter}`,
      `min(${step.rowBefore}, ${step.colBefore}) = ${step.value}\nRow ${step.row + 1}: ${step.rowBefore} − ${step.value} = ${step.rowAfter}\nColumn ${step.col + 1}: ${step.colBefore} − ${step.value} = ${step.colAfter}`,
    );
    stepIdeas.replaceChildren(
      element("li", "", t("ใช้ยอดคงเหลือของแถวและคอลัมน์","Use the remaining totals of the row and column.")),
      element("li", "", t("ใส่ค่าที่น้อยกว่า","Place the smaller value.")),
      element("li", "", t("หักออกจากทั้งแถวและคอลัมน์","Subtract it from both the row and the column.")),
    );
  }

  render();
}