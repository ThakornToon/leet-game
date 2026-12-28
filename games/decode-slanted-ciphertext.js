import {
  DEFAULT_PROBLEM,
  LIMITS,
  buildSteps,
  generateRandomProblem,
} from "./decode-slanted-ciphertext-core.js?v=2";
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
} from "./shared.js?v=230";

const AUTO_DELAY_MS = 900;

function matrixLegendItem(stateClass, label) {
  const item = element("span", `ds-legend-item ${stateClass}`);
  item.append(element("span", "ds-legend-swatch"), element("span", "", label));
  return item;
}

function stateLabel(state) {
  if (state === "current") return t("กำลังอ่าน", "reading");
  if (state === "done") return t("อ่านแล้ว", "read");
  return t("รออ่าน", "pending");
}

function diagonalTitle(diagonal, index) {
  return t(`ทแยง col = ${diagonal.key} (${index + 1}/${diagonal.cells.length})`, `Diagonal col = ${diagonal.key} (${index + 1}/${diagonal.cells.length})`);
}

function stepKindLabel(step) {
  if (step.kind === "intro") return t("แนะนำ", "Intro");
  if (step.kind === "diagonal") return t("ทแยง", "Diagonal");
  return t("สรุป", "Done");
}

function stepTitle(step) {
  if (step.kind === "intro") return t("สร้าง matrix ก่อน", "Build the matrix first");
  if (step.kind === "diagonal") return t(`อ่านทแยงเริ่ม col = ${step.key}`, `Read diagonal starting at col = ${step.key}`);
  return t("อ่านครบทุกแทยง", "Read every diagonal");
}

function stepBodyText(step) {
  if (step.kind === "intro") {
    return t(
      `encodedText ยาว ${step.encodedText.length} และมี ${step.rows} แถว\ncols = ${step.encodedText.length} / ${step.rows} = ${step.cols}\nใส่ encodedText ทีละแถวลง matrix ${step.rows} × ${step.cols}\nแล้วอ่านทแยงทั้งหมดจาก col = 0 ถึง ${step.cols - 1}\nแต่ละแนวเริ่มจากแถว 0 แล้วลง-ขวา\nตัดช่องว่างท้ายเมื่อจบ`,
      `encodedText is ${step.encodedText.length} characters across ${step.rows} rows\ncols = ${step.encodedText.length} / ${step.rows} = ${step.cols}\nFill encodedText row-wise into a ${step.rows} × ${step.cols} matrix\nThen read every diagonal starting at column 0 through ${step.cols - 1}\nEach diagonal starts on row 0 and moves down-right\nTrim trailing spaces when finished`,
    );
  }

  if (step.kind === "diagonal") {
    const first = step.cells[0];
    const last = step.cells.at(-1);
    const chars = step.cells.map((cell) => (cell.char === " " ? "·" : cell.char)).join("");
    return t(
      `ทแยงเริ่ม col = ${step.key} มี ${step.cells.length} ช่อง\nเริ่ม (${first.row}, ${first.col}) → สิ้นสุด (${last.row}, ${last.col})\nอ่าน: ${chars}\nผลสะสม: ${step.outputBefore} + ${step.added} = ${step.outputAfter}\nยังตัดช่องว่างท้ายเมื่อจบ`,
      `Diagonal starting at col = ${step.key} has ${step.cells.length} cells\nStart (${first.row}, ${first.col}) → end (${last.row}, ${last.col})\nRead: ${chars}\nRunning total: ${step.outputBefore} + ${step.added} = ${step.outputAfter}\nTrim trailing spaces only when finished`,
    );
  }

  return t(
    `อ่านครบทุกแทยง (${step.totalDiagonals} แนว)\nraw = ${step.raw}\nตัดช่องว่างท้าย ${step.trailingSpaces} ตัว\noriginalText = ${step.answer}`,
    `Read all ${step.totalDiagonals} diagonals\nraw = ${step.raw}\nRemoved ${step.trailingSpaces} trailing spaces\noriginalText = ${step.answer}`,
  );
}

function stepMath(step) {
  if (step.kind === "intro") {
    return t(
      `cols = ${step.encodedText.length} / ${step.rows} = ${step.cols}\nmatrix cells = ${step.rows} × ${step.cols} = ${step.rows * step.cols}`,
      `cols = ${step.encodedText.length} / ${step.rows} = ${step.cols}\nmatrix cells = ${step.rows} × ${step.cols} = ${step.rows * step.cols}`,
    );
  }
  if (step.kind === "diagonal") {
    return `${step.outputBefore} + ${step.added} = ${step.outputAfter}`;
  }
  return `rstrip(${step.raw}) = ${step.answer}`;
}

function stepDetail(step) {
  if (step.kind === "intro") {
    return t(
      `matrix ${step.rows} × ${step.cols} = ${step.rows * step.cols} ช่อง\ndiagonal order: ${step.diagonals.length} แนว\ncol ตั้งแต่ 0 ถึง ${step.cols - 1}`,
      `matrix ${step.rows} × ${step.cols} = ${step.rows * step.cols} cells\ndiagonal order: ${step.diagonals.length} diagonals\ncol from 0 to ${step.cols - 1}`,
    );
  }
  if (step.kind === "diagonal") {
    const cells = step.cells.map((cell) => `(${cell.row}, ${cell.col}) ${cell.char === " " ? "space" : cell.char}`).join(" → ");
    return t(
      `ช่อง: ${cells}\noutput: ${step.outputBefore} → ${step.outputAfter}`,
      `Cells: ${cells}\noutput: ${step.outputBefore} → ${step.outputAfter}`,
    );
  }
  return t(
    `raw length ${step.raw.length} · trailing ${step.trailingSpaces} · answer length ${step.answer.length}`,
    `raw length ${step.raw.length} · trailing ${step.trailingSpaces} · answer length ${step.answer.length}`,
  );
}

function renderMatrix(step, matrixScroll, matrixTable, matrixSummary, matrixLegend) {
  const diagonalIndex = new Map();
  step.diagonals.forEach((diagonal, index) => {
    diagonal.cells.forEach(({ row, col }) => diagonalIndex.set(`${row}:${col}`, index));
  });
  const current = step.kind === "diagonal" ? step.diagonal - 1 : step.kind === "done" ? step.diagonals.length - 1 : -1;

  matrixTable.replaceChildren();
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  headRow.append(element("th", "ds-corner", ""));
  for (let col = 0; col < step.cols; col += 1) {
    headRow.append(element("th", "ds-head", String(col)));
  }
  thead.append(headRow);
  matrixTable.append(thead);

  const tbody = document.createElement("tbody");
  for (let row = 0; row < step.rows; row += 1) {
    const tr = document.createElement("tr");
    tr.append(element("th", "ds-head ds-row-head", String(row)));
    for (let col = 0; col < step.cols; col += 1) {
      const char = step.matrix[row][col];
      const index = diagonalIndex.get(`${row}:${col}`);
      const padding = index === undefined;
      const state = step.kind === "done" ? "done" : padding ? "pending" : index === current ? "current" : index < current ? "done" : "pending";
      const cell = element(
        "td",
        `ds-cell${char === " " ? " is-space" : ""} is-${state}`,
        char === " " ? "·" : char,
      );
      const label = t(
        `row ${row}, col ${col}, value ${char === " " ? "space" : char}, ${padding ? "padding (not in diagonal order)" : `diagonal ${index + 1}`}`,
        `row ${row}, col ${col}, value ${char === " " ? "space" : char}, ${padding ? "padding (not in diagonal order)" : `diagonal ${index + 1}`}`,
      );
      cell.title = label;
      cell.setAttribute("aria-label", label);
      if (state === "current") cell.setAttribute("aria-current", "true");
      tr.append(cell);
    }
    tbody.append(tr);
  }
  matrixTable.append(tbody);
  matrixScroll.append(matrixTable);

  matrixSummary.textContent = t(
    `encodedText ${step.encodedText.length} ตัว · ${step.rows} แถว × ${step.cols} คอลัมน์ · ${step.diagonals.length} แนว`,
    `encodedText ${step.encodedText.length} chars · ${step.rows} rows × ${step.cols} cols · ${step.diagonals.length} diagonals`,
  );
  matrixLegend.replaceChildren(
    matrixLegendItem("is-done", t("อ่านแล้ว", "read")),
    matrixLegendItem("is-current", t("กำลังอ่าน", "reading")),
    matrixLegendItem("is-pending", t("รออ่าน", "pending")),
    matrixLegendItem("is-space", t("ช่องว่าง", "space")),
  );
}

function scrollListRowIntoView(listScroll, row) {
  if (!listScroll || !row) return;
  const listRect = listScroll.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  if (rowRect.height === 0) return;
  const contentTop = listScroll.scrollTop + rowRect.top - listRect.top;
  const contentBottom = contentTop + rowRect.height;
  const viewTop = listScroll.clientTop;
  const viewBottom = listScroll.clientHeight - listScroll.clientBottom;
  if (contentTop < viewTop || contentBottom > viewBottom) {
    const target = contentTop - (listScroll.clientHeight - rowRect.height) / 2;
    listScroll.scrollTo({ top: Math.max(0, target), behavior: "auto" });
  }
}

function renderList(step, listScroll, listSummary) {
  listScroll.replaceChildren();
  const current = step.kind === "diagonal" ? step.diagonal - 1 : step.kind === "done" ? step.diagonals.length - 1 : -1;
  step.diagonals.forEach((diagonal, index) => {
    const state = step.kind === "done" ? "done" : index === current ? "current" : index < current ? "done" : "pending";
    const row = element("button", `ds-diagonal-row is-${state}`);
    row.type = "button";
    const chars = diagonal.cells.map((cell) => (cell.char === " " ? "·" : cell.char)).join("");
    row.append(
      element("span", "ds-diagonal-key", `col = ${diagonal.key}`),
      element("span", "ds-diagonal-length", `${diagonal.cells.length} ${t("ช่อง", "cells")}`),
      element("span", "ds-diagonal-chars", chars),
    );
    const label = t(
      `${diagonalTitle(diagonal, index)} · ${stateLabel(state)} · ${chars}`,
      `${diagonalTitle(diagonal, index)} · ${stateLabel(state)} · ${chars}`,
    );
    row.title = label;
    row.setAttribute("aria-label", label);
    if (state === "current") row.setAttribute("aria-current", "true");
    row.addEventListener("click", () => {
      stopAuto();
      clearUnlockedFeedback();
      stepIndex = index + 1;
      render();
    });
    listScroll.append(row);
  });
  listSummary.textContent = t(
    step.kind === "intro"
      ? `ยังไม่เริ่มอ่าน · ${step.diagonals.length} แนว`
      : step.kind === "done"
        ? `อ่านครบทุกแทยง · ${step.diagonals.length} แนว`
        : `กำลังอ่าน col = ${step.key} · ${stateLabel("current")}`,
    step.kind === "intro"
      ? `Not started · ${step.diagonals.length} diagonals`
      : step.kind === "done"
        ? `Read all diagonals · ${step.diagonals.length} diagonals`
        : `Reading col = ${step.key} · ${stateLabel("current")}`,
  );
  scrollListRowIntoView(listScroll, listScroll.querySelector(`[aria-current="true"]`));
}

function renderLog(step, logScroll, logSummary, currentIndex, allSteps) {
  logScroll.replaceChildren();
  allSteps.forEach((item, index) => {
    const state = index < currentIndex ? "done" : index === currentIndex ? "current" : "pending";
    const row = element("button", `ds-log-row is-${state}`);
    row.type = "button";
    const title =
      item.kind === "intro"
        ? t(`แนะนำ · ${item.rows}×${item.cols}`, `Intro · ${item.rows}×${item.cols}`)
        : item.kind === "diagonal"
          ? t(`ทแยง col = ${item.key} (${item.cells.length} ช่อง)`, `Diagonal col = ${item.key} (${item.cells.length} cells)`)
          : t(`สรุป · originalText`, `Done · originalText`);
    row.append(
      element("span", "ds-log-index", `${index + 1}/${allSteps.length}`),
      element("span", "ds-log-kind", stepKindLabel(item)),
      element("span", "ds-log-title", title),
      element("span", "ds-log-state", stateLabel(state)),
    );
    const label = t(
      `ขั้น ${index + 1} ของ ${allSteps.length} · ${stepKindLabel(item)} · ${title} · ${stateLabel(state)}`,
      `Step ${index + 1} of ${allSteps.length} · ${stepKindLabel(item)} · ${title} · ${stateLabel(state)}`,
    );
    row.title = label;
    row.setAttribute("aria-label", label);
    if (state === "current") row.setAttribute("aria-current", "true");
    row.addEventListener("click", () => {
      stopAuto();
      clearUnlockedFeedback();
      stepIndex = index;
      render();
    });
    logScroll.append(row);
  });
  logSummary.textContent = t(
    step.kind === "intro"
      ? `เริ่มจากขั้น 1 · ${allSteps.length} ขั้น`
      : step.kind === "done"
        ? `อยู่ที่ขั้นสรุป · ${allSteps.length} ขั้น`
        : `อยู่ที่ขั้น ${currentIndex + 1} · ${allSteps.length} ขั้น`,
    step.kind === "intro"
      ? `Starting at step 1 · ${allSteps.length} steps`
      : step.kind === "done"
        ? `At the result · ${allSteps.length} steps`
        : `At step ${currentIndex + 1} · ${allSteps.length} steps`,
  );
  scrollListRowIntoView(logScroll, logScroll.querySelector(`[aria-current="true"]`));
}

function renderStep(step, currentIndex, allSteps, progressFill, stepKicker, stepCounter, stepTitleNode, stepBody, mathNode, stepDetailNode, resultBox, resultValue) {
  progressFill.style.width = `${(currentIndex / (allSteps.length - 1)) * 100}%`;
  stepKicker.textContent = t(
    `ขั้น ${currentIndex + 1}/${allSteps.length} · ${stepKindLabel(step)}`,
    `Step ${currentIndex + 1}/${allSteps.length} · ${stepKindLabel(step)}`,
  );
  stepCounter.textContent = t(
    `แนว ${step.diagonal}/${step.totalDiagonals}`,
    `Diagonal ${step.diagonal}/${step.totalDiagonals}`,
  );
  stepTitleNode.textContent = stepTitle(step);
  stepBody.textContent = stepBodyText(step);
  mathNode.textContent = stepMath(step);
  stepDetailNode.textContent = stepDetail(step);
  const isDone = step.kind === "done";
  resultBox.hidden = !isDone;
  if (isDone) {
    resultValue.textContent = step.answer;
  }
}

function stepStatus(step) {
  if (step.kind === "intro") {
    return t(
      `encodedText ${step.encodedText.length} ตัว · ${step.rows} แถว × ${step.cols} คอลัมน์ · ${step.diagonals.length} แนว`,
      `encodedText ${step.encodedText.length} chars · ${step.rows} rows × ${step.cols} cols · ${step.diagonals.length} diagonals`,
    );
  }
  if (step.kind === "diagonal") {
    return t(
      `อ่านทแยง ${step.diagonal}/${step.totalDiagonals} (col = ${step.key}) · ผลสะสม: ${step.outputAfter}`,
      `Diagonal ${step.diagonal}/${step.totalDiagonals} (col = ${step.key}) · output: ${step.outputAfter}`,
    );
  }
  return t(
    `อ่านครบทุกแทยง (${step.totalDiagonals} แนว) · raw ${step.raw.length} ตัว · ตัดช่องว่างท้าย`,
    `Read all ${step.totalDiagonals} diagonals · raw ${step.raw.length} chars · trim trailing spaces`,
  );
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Decode the Slanted Ciphertext", "Decode the Slanted Ciphertext"),
    description: t(
      "encodedText คือข้อความที่เขียนตามแนวทแยงลง-ขวา แล้วอ่านทีละแถว (row-wise) แล้ว pad ด้วยช่องว่างให้ matrix rows × cols (cols = len / rows) จงอ่าน matrix ทีละแทยงเริ่มจากคอลัมน์ 0 ถึง cols-1 แต่ละแนวเริ่มจากแถว 0 แล้วลง-ขวา และตัดช่องว่างท้ายเพื่อได้ originalText",
      "encodedText is the message written along down-right diagonals, then read row-wise and padded with spaces into a rows × cols matrix (cols = len / rows). Read the matrix diagonals starting at columns 0 through cols-1; each starts on row 0 and moves down-right, then trim trailing spaces to get originalText.",
    ),
  });

  let maxRows = LIMITS.defaultMaxRows;
  let maxLength = LIMITS.defaultMaxLength;
  let built = buildSteps(DEFAULT_PROBLEM.encodedText, DEFAULT_PROBLEM.rows);
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;

  const matrixPanel = element("section", "ds-panel");
  const matrixTitle = element("p", "ds-panel-title", t("Matrix / เมทริกซ์", "Matrix"));
  const matrixSummary = element("p", "ds-matrix-summary", "");
  const matrixScroll = element("div", "ds-matrix-scroll");
  const matrixTable = element("table", "ds-matrix");
  const matrixLegend = element("div", "ds-legend");
  matrixPanel.append(matrixTitle, matrixSummary, matrixScroll, matrixLegend);

  const listPanel = element("section", "ds-panel");
  const listTitle = element("p", "ds-panel-title", t("แนวทแยง / Diagonals", "Diagonals"));
  const listSummary = element("p", "ds-list-summary", "");
  const listScroll = element("div", "ds-diagonal-list");
  listPanel.append(listTitle, listSummary, listScroll);

  const stepCard = element("section", "ds-step-card");
  const progressTrack = element("div", "ds-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "ds-progress-fill");
  progressTrack.append(progressFill);

  const stepHead = element("div", "ds-step-head");
  const stepKicker = element("span", "ds-kicker");
  const stepCounter = element("span", "ds-step-counter");
  stepHead.append(stepKicker, stepCounter);

  const stepTitleNode = element("h3", "ds-step-title");
  const stepBody = element("p", "ds-step-body");
  const stepMath = element("div", "ds-step-math");
  const stepDetailNode = element("div", "ds-step-detail");
  const resultBox = element("div", "ds-result");
  const resultLabel = element("p", "ds-result-label", t("originalText", "originalText"));
  const resultValue = element("div", "ds-result-value");
  resultBox.append(resultLabel, resultValue);
  resultBox.hidden = true;
  stepCard.append(progressTrack, stepHead, stepTitleNode, stepBody, stepMath, stepDetailNode, resultBox);

  const logPanel = element("section", "ds-panel");
  const logTitle = element("p", "ds-panel-title", t("ลำดับขั้น / Steps", "Steps"));
  const logSummary = element("p", "ds-log-summary", "");
  const logScroll = element("div", "ds-log-list");
  logPanel.append(logTitle, logSummary, logScroll);

  const stage = element("div", "ds-stage");
  stage.append(matrixPanel, listPanel);
  const lower = element("div", "ds-lower");
  lower.append(stepCard, logPanel);
  shell.board.append(stage, lower);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มใหม่", "Randomize"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  previousButton.title = t("ย้อนกลับไปขั้นก่อนหน้า", "Go back one step");
  nextButton.title = t("เดินหน้าไปขั้นถัดไป", "Go forward one step");
  autoButton.title = t("เล่นทีละขั้นโดยอัตโนมัติ", "Advance through the steps automatically");
  resultButton.title = t("ข้ามไปขั้นสรุปผล", "Jump to the result step");
  restartButton.title = t("เริ่มใหม่บนกระดานเดิม", "Restart on the current board");
  randomButton.title = t("สร้างกระดานใหม่ด้วยเพดานเดิม", "Generate a new board with the same ceilings");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  const approachPanel = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "Approach"),
    t("อ่านทแยง col 0→cols-1", "Read diagonals col 0 to cols-1"),
    t(
      "cols = len / rows\nใส่ encodedText ทีละแถวลง matrix\nอ่านทแยง col = 0 ถึง cols-1\nแต่ละแนวเริ่มจากแถว 0 แล้วลง-ขวา\nตัดช่องว่างท้าย\nตัวอย่าง: \"iveo    eed   l te   olc\" / 4 → \"i love leetcode\"",
      "cols = len / rows\nFill encodedText row-wise into the matrix\nRead diagonals col = 0 through cols-1\nEach starts on row 0 and moves down-right\nTrim trailing spaces\nExample: \"iveo    eed   l te   olc\" / 4 → \"i love leetcode\"",
    ),
  );
  approachPanel.querySelector(".module-side-description")?.style.setProperty("white-space", "pre-line");

  const answerCheck = (() => {
    const panel = element("section", "answer-card module-side-panel ds-answer-panel");
    panel.append(
      element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
      element("h2", "", t("originalText", "originalText")),
    );

    const field = element("label", "module-field", t("พิมพ์ originalText", "Type originalText"));
    const input = document.createElement("input");
    input.className = "module-input";
    input.type = "text";
    input.spellcheck = false;
    input.autocomplete = "off";
    input.placeholder = t("เช่น i love leetcode", "e.g. i love leetcode");
    field.append(input);

    const check = actionButton(t("ตรวจคำตอบ", "Check answer"), submit, "button-primary");
    const message = element("div", "result-message answer-check-message", "");
    message.hidden = true;
    message.setAttribute("role", "status");
    panel.append(field, check, message);
    shell.sidebar.append(panel);

    let correct = false;

    function submit() {
      if (correct) return;
      const value = input.value.trim();
      if (!value) {
        message.hidden = false;
        message.dataset.kind = "error";
        message.textContent = t("พิมพ์ originalText ก่อนตรวจคำตอบ", "Type originalText before checking.");
        input.setAttribute("aria-invalid", "true");
        showFeedback(shell, "error", message.textContent);
        setStatus(shell, message.textContent, "error");
        return;
      }
      const answer = steps.at(-1).answer;
      if (value !== answer) {
        message.hidden = false;
        message.dataset.kind = "error";
        message.textContent = t("ยังไม่ถูก ลองอ่านทุกแทยงและตัดช่องว่างอีกครั้ง", "Not yet — read every diagonal and trim the spaces again.");
        input.setAttribute("aria-invalid", "true");
        showFeedback(shell, "error", message.textContent);
        setStatus(shell, message.textContent, "error");
        return;
      }
      correct = true;
      check.disabled = true;
      input.disabled = true;
      message.hidden = false;
      message.dataset.kind = "success";
      message.textContent = t(`ถูกต้อง! originalText = ${answer}`, `Correct! originalText = ${answer}`);
      showFeedback(shell, "success", message.textContent);
      setStatus(shell, message.textContent, "success");
      render();
    }

    input.addEventListener("input", () => {
      if (correct) return;
      message.hidden = true;
      message.textContent = "";
      delete message.dataset.kind;
      input.removeAttribute("aria-invalid");
    });

    return {
      panel,
      input,
      check,
      message,
      isSolved() {
        return correct;
      },
      setLocked(locked) {
        input.disabled = locked || correct;
        check.disabled = locked || correct;
      },
      reset() {
        correct = false;
        check.disabled = false;
        input.disabled = false;
        input.value = "";
        input.removeAttribute("aria-invalid");
        message.hidden = true;
        message.textContent = "";
        delete message.dataset.kind;
        clearFeedback(shell);
      },
    };
  })();

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("O(n) time · O(n) space", "O(n) time · O(n) space"),
    t(
      "สร้าง matrix และอ่านทแยงครบทุกช่องหนึ่งรอบ; พื้นที่เก็บ matrix/order ด้วย O(n); เกมจำกัด rows 1–8 และความยาว 1–24 เพื่ออ่านง่าย; ข้อสอบจริงรับ len ถึง 1e6 และ rows ถึง 1000",
      "Build the matrix and read every cell once in one pass; matrix/order storage is O(n); the game caps rows at 1–8 and length at 1–24 for readability; the original allows len up to 1e6 and rows up to 1000.",
    ),
    [
      [t("เวลา", "Time"), "O(n)", t("อ่านทุกช่อง", "read every cell")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("matrix/order", "matrix/order")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดาน rows และความยาว", "Set row and length ceilings"),
  );
  const maxRowsField = labelledInput(t(`เพดาน rows (${LIMITS.minRows}–${LIMITS.maxRows})`, `Max rows (${LIMITS.minRows}–${LIMITS.maxRows})`), {
    type: "number",
    value: maxRows,
    min: LIMITS.minRows,
    max: LIMITS.maxRows,
    step: 1,
  });
  const maxLengthField = labelledInput(t(`เพดานความยาว (${LIMITS.minLength}–${LIMITS.maxLength})`, `Max length (${LIMITS.minLength}–${LIMITS.maxLength})`), {
    type: "number",
    value: maxLength,
    min: LIMITS.minLength,
    max: LIMITS.maxLength,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-hint",
    t(
      `ค่าที่กรอกคือเพดาน (rows: ${LIMITS.minRows}–${LIMITS.maxRows}, ความยาว: ${LIMITS.minLength}–${LIMITS.maxLength}) โจทย์ที่สุ่มอาจเล็กกว่าเพดาน ปุ่ม “สุ่มใหม่” ใช้เพดานเดิมจนกว่าจะเปลี่ยน`,
      `The values you enter are ceilings (rows: ${LIMITS.minRows}–${LIMITS.maxRows}, length: ${LIMITS.minLength}–${LIMITS.maxLength}). The generated problem may be smaller than the ceilings. “Randomize” keeps these ceilings until you change them.`,
    ),
  );
  const settingsStatus = element("p", "module-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  [maxRowsField.input, maxLengthField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySettings();
      }
    });
  });
  settings.append(maxRowsField.label, maxLengthField.label, settingsHint, applyButton, settingsStatus);
  updateSettingsStatus();

  function updateSettingsStatus(customNote = "") {
    settingsStatus.textContent = customNote || t(
      `เพดานปัจจุบัน: rows ≤ ${maxRows} · ความยาว ≤ ${maxLength}`,
      `Current ceilings: rows ≤ ${maxRows} · length ≤ ${maxLength}`,
    );
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) stopAuto();
      clearUnlockedFeedback();
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function showResult() {
    stopAuto();
    clearUnlockedFeedback();
    stepIndex = steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answerCheck.reset();
    render();
  }

  function randomize(customNote = "") {
    stopAuto();
    const note = typeof customNote === "string" ? customNote : "";
    const next = generateRandomProblem(maxRows, maxLength, Math.random);
    built = buildSteps(next.encodedText, next.rows);
    steps = built.steps;
    stepIndex = 0;
    answerCheck.reset();
    const summary = t(
      `สุ่มใหม่: rows = ${next.rows} · cols = ${next.cols} · ความยาว ${next.encodedText.length}`,
      `Randomized: rows = ${next.rows} · cols = ${next.cols} · length ${next.encodedText.length}`,
    );
    updateSettingsStatus(note ? `${note} ${summary}` : summary);
    render();
  }

  function applySettings() {
    stopAuto();
    const rawRows = maxRowsField.input.value.trim();
    const rawLength = maxLengthField.input.value.trim();
    const nextMaxRows = Number(rawRows);
    const nextMaxLength = Number(rawLength);
    const validRows = rawRows !== "" && Number.isInteger(nextMaxRows) && nextMaxRows >= LIMITS.minRows && nextMaxRows <= LIMITS.maxRows;
    const validLength =
      rawLength !== "" && Number.isInteger(nextMaxLength) && nextMaxLength >= LIMITS.minLength && nextMaxLength <= LIMITS.maxLength;

    maxRowsField.input.setCustomValidity(
      validRows ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minRows}–${LIMITS.maxRows}`, `Enter a whole number ${LIMITS.minRows}–${LIMITS.maxRows}.`),
    );
    maxLengthField.input.setCustomValidity(
      validLength
        ? ""
        : t(`ใส่จำนวนเต็ม ${LIMITS.minLength}–${LIMITS.maxLength}`, `Enter a whole number ${LIMITS.minLength}–${LIMITS.maxLength}.`),
    );

    if (!maxRowsField.input.reportValidity() || !maxLengthField.input.reportValidity()) {
      settingsStatus.textContent = t(
        "ยังใช้กระดานเดิมเพราะค่าตั้งไม่ถูกช่วง (ต้องเป็นจำนวนเต็มในช่วงที่กำหนด)",
        "Keeping the current board because the settings are outside the allowed range.",
      );
      return;
    }

    maxRows = nextMaxRows;
    maxLength = nextMaxLength;
    randomize(
      t(
        `ใช้เพดานใหม่แล้ว: rows ≤ ${maxRows} · ความยาว ≤ ${maxLength} ·`,
        `Applied ceilings: rows ≤ ${maxRows} · length ≤ ${maxLength} ·`,
      ),
    );
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    clearUnlockedFeedback();
    render();
  }

  function clearUnlockedFeedback() {
    if (answerCheck.isSolved()) return;
    answerCheck.message.hidden = true;
    answerCheck.message.textContent = "";
    delete answerCheck.message.dataset.kind;
    answerCheck.input.removeAttribute("aria-invalid");
    clearFeedback(shell);
  }

  function render() {
    const step = steps[stepIndex];
    progressFill.style.width = `${(stepIndex / (steps.length - 1)) * 100}%`;
    renderMatrix(step, matrixScroll, matrixTable, matrixSummary, matrixLegend);
    renderList(step, listScroll, listSummary);
    renderLog(step, logScroll, logSummary, stepIndex, steps);
    renderStep(step, stepIndex, steps, progressFill, stepKicker, stepCounter, stepTitleNode, stepBody, stepMath, stepDetailNode, resultBox, resultValue);
    updateActions();
    answerCheck.setLocked(stepIndex === steps.length - 1 || answerCheck.isSolved());
    if (answerCheck.isSolved()) {
      setStatus(shell, answerCheck.message.textContent, "success");
    } else {
      setStatus(shell, stepStatus(step), step.kind === "done" ? "success" : "info");
    }
  }

  function updateActions() {
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.toggle("is-active", autoTimer !== null);
  }

  render();
}