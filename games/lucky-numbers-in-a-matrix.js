import {
  actionButton,
  answerPanel,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js?v=229";
import {
  LIMITS,
  buildSteps,
  createRng,
  generateBoard,
  parseAnswer,
} from "./lucky-numbers-in-a-matrix-core.js?v=6";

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
  const swatch = element("i", `lnm-swatch ${className}`);
  item.append(swatch, document.createTextNode(label));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Lucky Numbers ในเมทริกซ์", "Lucky Numbers in a Matrix"),
    description: t(
      "หาค่าที่เป็นต่ำสุดในแถวและเป็นค่าสูงสุดในคอลัมน์พร้อมกัน เดินทีละขั้นและตรวจคำตอบได้ทุกเมื่อ",
      "Find the values that are the minimum in their row and the maximum in their column. Walk the steps and check your answer at any time.",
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
  const matrix = element("div", "lnm-matrix");
  matrix.setAttribute("role", "grid");
  matrix.setAttribute("aria-label", t("เมทริกซ์ของเกม", "Game matrix"));
  matrixScroll.append(matrix);

  const matrixCard = element("section", "lnm-card");
  const matrixHead = element("div", "lnm-card-head");
  const matrixTitle = element("p", "lnm-card-title", t("กระดาน", "Matrix"));
  const matrixMeta = element("span", "lnm-card-meta", "");
  matrixHead.append(matrixTitle, matrixMeta);
  const legend = element("div", "lnm-legend");
  legend.append(
    legendItem("is-row", t("ต่ำสุดในแถว", "Row minimum")),
    legendItem("is-col", t("สูงสุดในคอลัมน์", "Column maximum")),
    legendItem("is-lucky", t("Lucky Number", "Lucky number")),
  );
  matrixCard.append(matrixHead, matrixScroll, legend);

  const stepCard = element("section", "lnm-step-card");
  const stepKicker = element("p", "lnm-kicker");
  const stepTitle = element("h3", "");
  const stepBody = element("p", "lnm-body");
  const stepMath = element("p", "lnm-math");
  const resultChips = element("div", "lnm-result-chips");
  resultChips.hidden = true;
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, resultChips);

  const statsRow = element("div", "stat-row lnm-stats");
  const log = element("ol", "lnm-log");
  log.setAttribute("aria-label", t("ลำดับขั้นที่ผ่านมา", "Steps so far"));

  const matrixLogCard = element("section", "lnm-card lnm-log-card");
  const logHead = element("div", "lnm-card-head");
  logHead.append(
    element("p", "lnm-card-title", t("ลำดับขั้น", "Step log")),
    element("span", "lnm-card-meta", t("เฉพาะขั้นที่ผ่านมา", "Only steps so far")),
  );
  matrixLogCard.append(logHead, log);

  const stage = element("div", "lnm-stage");
  stage.append(matrixCard, stepCard);
  const details = element("div", "lnm-details");
  details.append(statsRow, matrixLogCard);
  shell.board.append(stage, details);

  const answer = answerPanel(shell, {
    title: t("Lucky Number ทั้งหมด", "All lucky numbers"),
    label: t(
      "ใส่ค่า Lucky Number ทั้งหมด หรือ none หากไม่มี คั่นด้วย comma",
      "Enter all lucky numbers, or none if there are none, separated by commas",
    ),
    placeholder: t("เช่น 15 หรือ none", "e.g. 15 or none"),
    validate(raw) {
      const expected = steps.at(-1).luckyValues;
      if (expected.length === 0 && /^(none|no lucky numbers?|ไม่มี|ไม่มี lucky number)$/i.test(raw.trim())) {
        return { ok: true, message: t("ถูกต้อง! ไม่มี Lucky Number", "Correct! There are no lucky numbers.") };
      }
      const result = parseAnswer(raw, expected);
      if (result.code === "count") {
        return {
          ok: false,
          message: t(
            `คำตอบต้องมี ${expected.length} ค่า แต่ใส่ ${result.received} ค่า`,
            `The answer should have ${expected.length} ${expected.length === 1 ? "value" : "values"}; you entered ${result.received}.`,
          ),
        };
      }
      if (result.ok) {
        const values = expected.join(", ");
        return {
          ok: true,
          message: t(
            `ถูกต้อง! พบ ${expected.length} Lucky Number: ${values}`,
            `Correct! Found ${expected.length} lucky number${expected.length === 1 ? "" : "s"}: ${values}`,
          ),
        };
      }
      if (stepIndex === steps.length - 1) {
        if (result.code === "duplicate") {
          return { ok: false, message: t("อย่ารับค่าซ้ำ ใส่ค่าแต่ละค่าบนเดียว", "Do not repeat values; enter each number once.") };
        }
        if (result.code === "notInteger") {
          return { ok: false, message: t("ใช้เฉพาะจำนวนเต็มเท่านั้น", "Use whole numbers only.") };
        }
        if (result.missing?.length || result.extra?.length) {
          const missing = result.missing.join(", ");
          const extra = result.extra.join(", ");
          return {
            ok: false,
            message: t(
              `ยังขาด: ${missing || "ไม่"} · มีค่าเกิน: ${extra || "ไม่"}`,
              `Missing: ${missing || "none"} · Unexpected: ${extra || "none"}`,
            ),
          };
        }
        return { ok: false, message: t("ยังไม่ตรงกับคำตอบ", "Not the right set yet.") };
      }
      return { ok: false, message: t("ยังไม่ตรงกับคำตอบ ลองเดินขั้นต่อเพื่อสังเกต", "Not matching yet. Keep stepping to observe.") };
    },
  });

  answer.panel.append(
    element("p", "module-side-description", t(
      "ถ้าไม่มี Lucky Number ให้ใส่ none",
      "If there are no lucky numbers, type none.",
    )),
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

  const ideaList = element("ol", "lnm-idea-list");
  ideaList.append(
    element("li", "", t("หาค่าต่ำสุดในแต่ละแถว", "Find the minimum of every row")),
    element("li", "", t("หาค่าสูงสุดในแต่ละคอลัมน์", "Find the maximum of every column")),
    element("li", "", t("ช่องที่ผ่านทั้งสองข้อคือ Lucky Number", "A cell that passes both is a lucky number")),
  );

  sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("สองเงื่อนไขของ Lucky Number", "Two conditions for a lucky number"),
    t(
      "Lucky Number คือค่าที่เป็นต่ำสุดในแถวและเป็นค่าสูงสุดในคอลัมน์พร้อมกัน เราจะตรวจแถวทุกแถว ก่อนตรวจคอลัมน์ทุกคอลัมน์ แล้วหาช่องที่ผ่านทั้งสองเงื่อนไข",
      "A lucky number is both the minimum of its row and the maximum of its column. We check every row, then every column, and look for cells that satisfy both.",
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
    if (!answer.isSolved()) answer.reset();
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
      setStatus(shell, t("กรุณาใส่จำนวนเต็มตั้งแต่ 3 ถึง 6 สำหรับทั้งสองช่อง", "Enter whole numbers from 3 to 6 for both fields."), "error");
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

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    matrix.style.setProperty("--lnm-cols", step.cols);
    matrixMeta.textContent = `${step.rows} × ${step.cols} · ${t("ค่าไม่ซ้ำ", "distinct values")}`;

    const rowMarks = new Set(step.rowMarks);
    const colMarks = new Set(step.colMarks);
    const luckyCells = new Set(step.lucky.map(([row, col]) => row * step.cols + col));
    const current = step.type === "row"
      ? { row: step.row, col: step.minCol }
      : step.type === "col"
        ? { row: step.maxRow, col: step.col }
        : null;

    const fragment = document.createDocumentFragment();
    fragment.append(element("div", "lnm-corner"));
    for (let col = 0; col < step.cols; col += 1) {
      fragment.append(element("div", "lnm-header", String(col + 1)));
    }
    for (let row = 0; row < step.rows; row += 1) {
      fragment.append(element("div", "lnm-header lnm-row-header", String(row + 1)));
      for (let col = 0; col < step.cols; col += 1) {
        const key = row * step.cols + col;
        const cell = element("div", "lnm-cell");
        cell.textContent = String(step.matrix[row][col]);
        const isLucky = luckyCells.has(key);
        const isRow = rowMarks.has(row);
        const isCol = colMarks.has(col);
        cell.classList.toggle("is-lucky", isLucky);
        cell.classList.toggle("is-row-min", !isLucky && isRow);
        cell.classList.toggle("is-col-max", !isLucky && isCol);
        if (current && current.row === row && current.col === col) cell.classList.add("is-current");
        if (step.type === "row" && rowMarks.has(row)) cell.classList.add("is-active-row");
        if (step.type === "col" && colMarks.has(col)) cell.classList.add("is-active-col");
        cell.setAttribute("role", "gridcell");
        cell.setAttribute(
          "aria-label",
          t(
            `แถว ${row + 1} คอลัมน์ ${col + 1} ค่า ${step.matrix[row][col]}${isLucky ? " เป็น Lucky Number" : ""}`,
            `row ${row + 1}, column ${col + 1}, value ${step.matrix[row][col]}${isLucky ? ", lucky number" : ""}`,
          ),
        );
        fragment.append(cell);
      }
    }
    matrix.replaceChildren(fragment);

    stepKicker.textContent = step.type === "intro"
      ? t("เริ่มต้น", "Start")
      : t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`);

    if (step.type === "intro") {
      stepTitle.textContent = t("Lucky Number คืออะไร", "What is a lucky number?");
      stepBody.textContent = t(
        "Lucky Number คือค่าที่เป็นต่ำสุดในแถวและเป็นค่าสูงสุดในคอลัมน์พร้อมกัน เช่น ถ้า 15 เป็นต่ำสุดในแถวที่ 3 และมากที่สุดในคอลัมน์ที่ 1 ก็ถือเป็น Lucky Number",
        "A lucky number is both the minimum of its row and the maximum of its column. For example, if 15 is the smallest value in row 3 and the largest in column 1, it is a lucky number.",
      );
      stepMath.textContent = t(
        "เงื่อนไข 1: min(แถว) = ค่านั้น\nเงื่อนไข 2: max(คอลัมน์) = ค่านั้น",
        "Condition 1: min(row) = that value\nCondition 2: max(column) = that value",
      );
    } else if (step.type === "row") {
      stepTitle.textContent = t(`แถวที่ ${step.row + 1}: ค่าต่ำสุดคือ ${step.minValue}`, `Row ${step.row + 1}: minimum is ${step.minValue}`);
      stepBody.textContent = t(
        `ดูแถว ${step.row + 1} ซึ่งมี ${step.cols} ค่า ค่าที่น้อยที่สุดคือ ${step.minValue} อยู่ที่คอลัมน์ ${step.minCol + 1} ทำเครื่องหมายช่องนี้ว่าเป็นต่ำสุดของแถว`,
        `Look at row ${step.row + 1}, which has ${step.cols} values. Its minimum is ${step.minValue} in column ${step.minCol + 1}; mark this cell as the row minimum.`,
      );
      stepMath.textContent = t(
        `min(row ${step.row + 1}) = ${step.minValue} · คอลัมน์ ${step.minCol + 1}`,
        `min(row ${step.row + 1}) = ${step.minValue} · column ${step.minCol + 1}`,
      );
    } else if (step.type === "col") {
      const newlyLucky = step.lucky.filter(([, col]) => col === step.col);
      stepTitle.textContent = t(`คอลัมน์ที่ ${step.col + 1}: ค่าสูงสุดคือ ${step.maxValue}`, `Column ${step.col + 1}: maximum is ${step.maxValue}`);
      let text = t(
        `ดูคอลัมน์ ${step.col + 1} ซึ่งมี ${step.rows} ค่า ค่าที่มากที่สุดคือ ${step.maxValue} อยู่ที่แถว ${step.maxRow + 1} ถ้าช่องนี้ถูกทำเครื่องหมายเป็นต่ำสุดของแถวแล้ว จะกลายเป็น Lucky Number`,
        `Look at column ${step.col + 1}, which has ${step.rows} values. Its maximum is ${step.maxValue} in row ${step.maxRow + 1}; if this cell is marked as a row minimum, it becomes a lucky number.`,
      );
      if (newlyLucky.length > 0) {
        text += t(
          ` ช่องนี้ผ่านทั้งสองเงื่อนไข: Lucky Number ${step.maxValue}`,
          ` This cell passes both conditions: lucky number ${step.maxValue}`,
        );
      }
      stepBody.textContent = text;
      stepMath.textContent = t(
        `max(column ${step.col + 1}) = ${step.maxValue} · แถว ${step.maxRow + 1}`,
        `max(column ${step.col + 1}) = ${step.maxValue} · row ${step.maxRow + 1}`,
      );
    } else {
      const names = step.lucky.map(([row, col]) => t(
        `ค่า ${step.matrix[row][col]} ที่ (แถว ${row + 1}, คอลัมน์ ${col + 1})`,
        `value ${step.matrix[row][col]} at (row ${row + 1}, column ${col + 1})`,
      ));
      const count = step.lucky.length;
      stepTitle.textContent = t(`สรุป: พบ ${count} Lucky Number`, `Summary: ${count} lucky number${count === 1 ? "" : "s"}`);
      stepBody.textContent = count === 0
        ? t("ไม่มีช่องที่ผ่านทั้งสองเงื่อนไข", "No cell passes both conditions.")
        : t(
            `หลังตรวจทุกแถวและทุกคอลัมน์ ช่วงที่ผ่านทั้งสองเงื่อนไขคือ ${names.join(", ")}`,
            `After checking every row and column, the cells that pass both conditions are ${names.join(", ")}.`,
          );
      stepMath.textContent = count === 0
        ? t("Lucky: none", "Lucky: none")
        : t(
            `Lucky: ${step.luckyValues.join(", ")}`,
            `Lucky: ${step.luckyValues.join(", ")}`,
          );
      if (count === 0) {
        resultChips.hidden = true;
        resultChips.replaceChildren();
      } else {
        resultChips.hidden = false;
        resultChips.replaceChildren(...step.lucky.map(([row, col]) => {
          const chipItem = element("span", "lnm-result-chip");
          chipItem.append(element("strong", "", String(step.matrix[row][col])));
          chipItem.append(element("small", "", t(`แถว ${row + 1}, คอลัมน์ ${col + 1}`, `row ${row + 1}, column ${col + 1}`)));
          return chipItem;
        }));
      }
    }

    statsRow.replaceChildren(
      chip(
        t("แถวที่ตรวจสอบ", "Rows checked"),
        step.type === "intro"
          ? `0/${step.rows}`
          : step.type === "row"
            ? `${step.row + 1}/${step.rows}`
            : `${step.rows}/${step.rows}`,
      ),
      chip(
        t("คอลัมน์ที่ตรวจสอบ", "Columns checked"),
        step.type === "intro" || step.type === "row"
          ? `0/${step.cols}`
          : step.type === "col"
            ? `${step.col + 1}/${step.cols}`
            : `${step.cols}/${step.cols}`,
      ),
      chip(t("Lucky Number ที่พบ", "Lucky numbers found"), String(step.lucky.length)),
    );

    const visible = steps.slice(0, stepIndex + 1).filter((item) => item.type !== "intro");
    if (visible.length === 0) {
      const empty = element("li", "lnm-log-empty", t("ยังไม่มีขั้น — กดขั้นถัดไป", "No steps yet — press Next step"));
      log.replaceChildren(empty);
    } else {
      const rows = visible.map((item, index) => {
        if (item.type === "row") {
          const li = element("li", "");
          li.append(
            element("span", "lnm-log-index", String(index + 1)),
            document.createTextNode(t(
              `แถว ${item.row + 1} · ต่ำสุด ${item.minValue} · คอลัมน์ ${item.minCol + 1}`,
              `row ${item.row + 1} · min ${item.minValue} · column ${item.minCol + 1}`,
            )),
          );
          return li;
        }
        if (item.type === "col") {
          const luckyHere = item.lucky.filter(([, col]) => col === item.col);
          const suffix = luckyHere.length > 0
            ? ` · ${t("Lucky Number", "Lucky number")} ${item.maxValue}`
            : "";
          const li = element("li", "");
          li.append(
            element("span", "lnm-log-index", String(index + 1)),
            document.createTextNode(t(
              `คอลัมน์ ${item.col + 1} · มากที่สุด ${item.maxValue} · แถว ${item.maxRow + 1}${suffix}`,
              `column ${item.col + 1} · max ${item.maxValue} · row ${item.maxRow + 1}${suffix}`,
            )),
          );
          return li;
        }
        const doneLi = element("li", "is-done");
        doneLi.append(
          element("span", "lnm-log-index", String(index + 1)),
          document.createTextNode(t(
            `สรุป · Lucky Number: ${item.luckyValues.join(", ") || "—"}`,
            `summary · lucky numbers: ${item.luckyValues.join(", ") || "—"}`,
          )),
        );
        return doneLi;
      });
      log.replaceChildren(...rows);
    }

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
}