import {
  actionButton,
  answerPanel,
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
  createIsWater,
  maxWater,
} from "./map-highest-peak-core.js?v=2";

function randomInteger(minimum, maximum) {
  return Math.floor(Math.random() * (maximum - minimum + 1)) + minimum;
}

function cellKey([row, column]) {
  return `${row},${column}`;
}

function stat(label, value) {
  const wrap = element("div", "mh-stat");
  wrap.append(element("span", "mh-stat-label", label), element("strong", "", value));
  return wrap;
}

function chip(value) {
  return element("span", "mh-chip", value);
}

function legendRow(symbol, label, className) {
  const row = element("div", "mh-legend-row");
  row.append(element("span", `mh-swatch ${className}`, symbol), element("span", "", label));
  return row;
}

function makeRandomProblem(maxRows, maxCols, waterCeiling, sparse = false) {
  const rows = randomInteger(LIMITS.minRows, maxRows);
  const cols = randomInteger(LIMITS.minCols, maxCols);
  const upper = sparse
    ? Math.min(waterCeiling, Math.max(LIMITS.minWater, Math.floor((rows * cols) / 4)))
    : Math.min(waterCeiling, maxWater(rows, cols));
  const water = randomInteger(LIMITS.minWater, upper);
  return createIsWater(rows, cols, water);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("แผนที่ยอดเขาสูงสุด", "Map of Highest Peak"),
    description: t(
      "กำหนด isWater แล้วใช้ BFS แบบหลายจุดเริ่มจากช่องน้ำทุกจุดพร้อมกัน เพื่อกำหนดความสูงของแต่ละช่องเท่าระยะถึงน้ำที่ใกล้ที่สุด",
      "Given an isWater grid, run a multi-source BFS from every water cell at once so each land cell gets its shortest distance to water.",
    ),
  });

  let maxRows = 6;
  let maxCols = 6;
  let maxWaterLimit = maxWater(maxRows, maxCols);
  let problem = makeRandomProblem(maxRows, maxCols, maxWaterLimit, true);
  let steps = buildSteps(problem.grid);
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;

  const board = element("div", "mh-board");
  const stepCard = element("section", "mh-step-card");
  const kicker = element("p", "mh-step-kicker", "");
  const title = element("h3", "mh-step-title", "");
  const body = element("p", "mh-step-body", "");
  const math = element("div", "mh-math", "");
  const stats = element("div", "mh-step-stats", "");
  stepCard.append(kicker, title, body, math, stats);

  const grid = element("div", "mh-grid");
  grid.setAttribute("role", "img");
  const queue = element("div", "mh-queue");
  const frontierLabel = element("p", "mh-queue-label", "");
  const frontierChips = element("div", "mh-chips");
  const nextLabel = element("p", "mh-queue-label", "");
  const nextChips = element("div", "mh-chips");
  const frontierRow = element("div", "mh-queue-row");
  frontierRow.append(frontierLabel, frontierChips);
  const nextRow = element("div", "mh-queue-row");
  nextRow.append(nextLabel, nextChips);
  queue.append(frontierRow, nextRow);
  board.append(stepCard, grid, queue);
  shell.board.append(board);

  const guide = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("ขยายจากน้ำ", "Expand from water"),
    t(
      "น้ำทุกจุดมีความสูง 0 และเป็นจุดเริ่ม BFS ทั้งพร้อมกัน โลก (0) จะได้ความสูงเท่าระยะถึงน้ำที่ใกล้ที่สุด",
      "Every water cell has height 0 and starts BFS at the same time. Land (0) gets the distance to its nearest water cell.",
    ),
  );
  guide.append(
    legendRow("1", t("น้ำ / แหล่ง ความสูง 0", "water / source height 0"), "is-water"),
    legendRow("0", t("โลกก่อนคำนวณ", "land before calculation"), "is-land-input"),
    legendRow("1–10+", t("ระยะถึงน้ำที่ใกล้ที่สุด", "distance to nearest water"), "is-d3"),
    legendRow("▶", t("ชั้นที่กำลังประมวลผล", "layer being processed"), "is-frontier"),
    legendRow("✦", t("ช่องที่ถูกกำหนดในขั้นนี้", "cells set in this step"), "is-new"),
    legendRow("★", t("ช่องที่สูงสุด", "cells with the maximum height"), "is-max"),
  );
  guide.append(
    element(
      "p",
      "module-side-description",
      t(
        "ชั้น 0 คือน้ำทั้งหมด ชั้นถัดไปคือโลกข้างเคียงที่ยังไม่รู้ เมื่อครบทุกช่อง ตารางความสูงคือคำตอบ",
        "Layer 0 is all water; the next layer is the unknown land around it. When every cell is filled, the height grid is the answer.",
      ),
    ),
  );

  const answer = answerPanel(shell, {
    title: t("ความสูงสูงสุด", "Maximum height"),
    label: t("ความสูงของยอดเขาสูงสุด", "Maximum peak height"),
    type: "number",
    min: 0,
    max: 64,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่ความสูงของยอดเขา", "Enter the peak height") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        return { ok: false, message: t("ใส่จำนวนเต็ม", "Enter a whole number") };
      }
      if (parsed !== steps[steps.length - 1].maxDistance) {
        return {
          ok: false,
          message: t(`ยังไม่ถูก — ความสูงสูงสุดคือ ${steps[steps.length - 1].maxDistance}`, `Not yet — the maximum is ${steps[steps.length - 1].maxDistance}`),
        };
      }
      return {
        ok: true,
        message: t(`ถูกต้อง! ความสูงสูงสุดคือ ${steps[steps.length - 1].maxDistance}`, `Correct! The maximum height is ${steps[steps.length - 1].maxDistance}`),
      };
    },
  });
  answer.input.disabled = true;
  answer.check.disabled = true;

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("ขอบเขตบนของขนาด", "Size ceilings"),
  );
  const rowsField = labelledInput(t("แถวสูงสุด", "Max rows"), {
    type: "number",
    value: maxRows,
    min: LIMITS.minRows,
    max: LIMITS.maxRows,
    step: 1,
  });
  const colsField = labelledInput(t("คอลัมน์สูงสุด", "Max columns"), {
    type: "number",
    value: maxCols,
    min: LIMITS.minCols,
    max: LIMITS.maxCols,
    step: 1,
  });
  const waterField = labelledInput(t("น้ำสูงสุด", "Max water cells"), {
    type: "number",
    value: maxWaterLimit,
    min: LIMITS.minWater,
    max: maxWater(maxRows, maxCols),
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าที่เลือกใช้เป็นขอบเขตบนของการสุ่ม ไม่ใช่ขนาดคงที่ · กด Apply หรือ สุ่ม",
      "These values are upper bounds for randomization, not fixed sizes · press Apply or Random",
    ),
  );
  const applyButton = actionButton(t("ใช้ค่า", "Apply"), applySettings, "button-outline");
  settings.append(rowsField.label, colsField.label, waterField.label, settingsHint, applyButton);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  function syncSettings() {
    rowsField.input.value = String(maxRows);
    colsField.input.value = String(maxCols);
    waterField.input.value = String(maxWaterLimit);
    waterField.input.max = String(maxWater(maxRows, maxCols));
    settingsHint.textContent = t(
      `ค่าที่เลือกใช้เป็นขอบเขตบนของการสุ่ม ไม่ใช่ขนาดคงที่ · กด Apply หรือ สุ่ม (น้ำ 1–${maxWater(maxRows, maxCols)} ต่อกระดานสูงสุด)`,
      `These values are upper bounds for randomization, not fixed sizes · press Apply or Random (water 1–${maxWater(maxRows, maxCols)} on the largest board)`,
    );
  }

  function syncAnswer(done) {
    answer.input.disabled = !done;
    answer.check.disabled = !done;
    if (!done) {
      answer.message.hidden = true;
      answer.message.textContent = "";
      delete answer.message.dataset.kind;
    }
  }

  function setProblem(next) {
    problem = next;
    steps = buildSteps(problem.grid);
    stepIndex = 0;
    stopAuto();
    answer.reset();
    syncSettings();
    render();
  }

  function newRound() {
    setProblem(makeRandomProblem(maxRows, maxCols, maxWaterLimit));
  }

  function restart() {
    setProblem(problem);
  }

  function applySettings() {
    const rows = rowsField.input.valueAsNumber;
    const cols = colsField.input.valueAsNumber;
    const water = waterField.input.valueAsNumber;
    const valid =
      Number.isInteger(rows) &&
      Number.isInteger(cols) &&
      Number.isInteger(water) &&
      rows >= LIMITS.minRows &&
      rows <= LIMITS.maxRows &&
      cols >= LIMITS.minCols &&
      cols <= LIMITS.maxCols &&
      water >= LIMITS.minWater &&
      water <= maxWater(rows, cols);
    if (!valid) {
      setStatus(
        shell,
        t(`ตรวจสอบค่า: แถว/คอลัมน์ ${LIMITS.minRows}–${LIMITS.maxRows} · น้ำ 1–${maxWater(rows, cols)}`, `Check values: rows/cols ${LIMITS.minRows}–${LIMITS.maxRows} · water 1–${maxWater(rows, cols)}`),
        "error",
      );
      return;
    }
    maxRows = rows;
    maxCols = cols;
    maxWaterLimit = water;
    setProblem(makeRandomProblem(maxRows, maxCols, maxWaterLimit));
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) {
      render();
      return;
    }
    stepIndex += 1;
    render();
  }

  function previousStep() {
    stopAuto();
    if (stepIndex === 0) return;
    stepIndex -= 1;
    render();
  }

  function showResult() {
    stopAuto();
    if (stepIndex !== steps.length - 1) {
      stepIndex = steps.length - 1;
      render();
    }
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
        render();
        return;
      }
      stepIndex += 1;
      render();
    }, 900);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    auto = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function renderGrid(step) {
    grid.style.setProperty("--mh-cols", String(problem.cols));
    grid.replaceChildren();
    const frontier = new Set((step.frontier || []).map(cellKey));
    const discovered = new Set((step.discovered || []).map(cellKey));
    const isIntro = step.kind === "intro";
    const isDone = step.kind === "done";

    for (let row = 0; row < problem.rows; row += 1) {
      for (let column = 0; column < problem.cols; column += 1) {
        const key = cellKey([row, column]);
        const position = t(`แถว ${row + 1} คอลัมน์ ${column + 1}`, `Row ${row + 1}, column ${column + 1}`);
        let value;
        let classes = "matrix-cell mh-cell";
        let detail;

        if (isIntro) {
          const isWater = problem.grid[row][column] === 1;
          value = String(isWater ? 1 : 0);
          classes += isWater ? " is-water is-frontier" : " is-land-input";
          detail = isWater ? t("น้ำ / แหล่ง", "water / source") : t("โลก", "land");
        } else {
          const distance = step.distances[row][column];
          if (distance === null) {
            value = "·";
            classes += " is-unknown";
            detail = t("ยังไม่รู้", "unknown");
          } else {
            value = String(distance);
            classes += ` is-d${Math.min(distance, 10)}`;
            if (distance === 0) classes += " is-water";
            if (!isDone && frontier.has(key)) classes += " is-frontier";
            if (!isDone && discovered.has(key)) classes += " is-new";
            if (isDone && distance === step.maxDistance && step.maxDistance > 0) classes += " is-max";
            detail = t(`ความสูง ${distance}`, `height ${distance}`);
          }
        }

        const cell = element("div", classes, value);
        cell.setAttribute("aria-label", `${position}: ${detail}`);
        grid.append(cell);
      }
    }
  }

  function renderQueue(step) {
    const frontier = (step.frontier || []).map(([row, column]) => `${row + 1},${column + 1}`);
    const next = step.kind === "done" ? [] : (step.discovered || []).map(([row, column]) => `${row + 1},${column + 1}`);
    frontierChips.replaceChildren(...frontier.map(chip));
    nextChips.replaceChildren(
      ...(next.length > 0 ? next.map(chip) : [element("span", "mh-chip mh-chip-empty", "—")]),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";

    kicker.textContent = t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`);

    if (step.kind === "intro") {
      title.textContent = t("อ่าน isWater: 1 = น้ำ, 0 = โลก", "Read isWater: 1 = water, 0 = land");
      body.textContent = t(
        "BFS เริ่มจากช่องน้ำทุกตัวพร้อมกัน น้ำมีความสูง 0 แล้วขยายออกไปทีละชั้น ชั้น 0 คือน้ำทั้งหมด และชั้นถัดไปคือช่องข้างเคียงที่ยังไม่รู้",
        "BFS starts from every water cell at once. Water has height 0 and expands outward layer by layer; layer 0 is the water, and the next layer is its unknown neighbors.",
      );
      math.textContent = t("1 = water · 0 = land", "1 = water · 0 = land");
      stats.replaceChildren(
        stat(t("น้ำ", "Water"), String(problem.waterCount)),
        stat(t("โลก", "Land"), String(problem.rows * problem.cols - problem.waterCount)),
        stat(t("ขนาด", "Size"), `${problem.rows}×${problem.cols}`),
        stat(t("ขั้น", "Step"), `1 / ${steps.length}`),
      );
    } else if (step.kind === "layer") {
      title.textContent = t(
        `ขยายชั้น ${step.layer - 1} เพื่อสร้างชั้น ${step.layer}`,
        `Expand layer ${step.layer - 1} to build layer ${step.layer}`,
      );
      body.textContent = t(
        `ประมวลผลชั้น ${step.layer - 1} (${step.frontier.length} ช่อง) แล้วกำหนดความสูง ${step.layer} ให้โลกข้างเคียงที่ยังไม่รู้ (${step.discovered.length} ช่อง)`,
        `Process layer ${step.layer - 1} (${step.frontier.length} cells), then set height ${step.layer} for its unknown neighbors (${step.discovered.length} cells).`,
      );
      math.textContent = t(
        `${step.layer - 1} + 1 = ${step.layer} · +${step.discovered.length}`,
        `${step.layer - 1} + 1 = ${step.layer} · +${step.discovered.length}`,
      );
      stats.replaceChildren(
        stat(t("ชั้น", "Layer"), `${step.layer} / ${step.maxDistance}`),
        stat(t("frontier", "Frontier"), String(step.frontier.length)),
        stat(t("ใหม่", "New"), String(step.discovered.length)),
        stat(t("max สะสม", "Running max"), String(step.maxDistance)),
      );
    } else {
      title.textContent = t("ครบทุกช่อง — ได้ความสูงตามระยะ", "All cells filled — heights are complete");
      body.textContent = t(
        `ทุกช่องมีความสูงเท่าระยะถึงน้ำที่ใกล้ที่สุดแล้ว ค่าสูงสุดคือ ${step.maxDistance}; ตารางนี้คือคำตอบ`,
        `Every cell now has its height equal to its distance to the nearest water; the maximum is ${step.maxDistance}. This grid is the answer.`,
      );
      math.textContent = t(`max = ${step.maxDistance} · ${problem.rows * problem.cols} ช่อง`, `max = ${step.maxDistance} · ${problem.rows * problem.cols} cells`);
      stats.replaceChildren(
        stat(t("ช่องที่ครบ", "Cells done"), `${problem.rows * problem.cols} / ${problem.rows * problem.cols}`),
        stat(t("max height", "Max height"), String(step.maxDistance)),
        stat(t("น้ำ", "Water"), String(problem.waterCount)),
        stat(t("ขั้น", "Step"), `${steps.length} / ${steps.length}`),
      );
    }

    renderGrid(step);
    renderQueue(step);

    if (step.kind === "intro") {
      frontierLabel.textContent = t("ชั้น 0 · น้ำ (source)", "Layer 0 · water (source)");
      nextLabel.textContent = t("ชั้นถัดไป (next layer)", "Next layer");
    } else if (step.kind === "layer") {
      frontierLabel.textContent = t(`ชั้น ${step.layer - 1} (frontier)`, `Layer ${step.layer - 1} (frontier)`);
      nextLabel.textContent = t(`ชั้น ${step.layer} (next layer)`, `Layer ${step.layer} (next layer)`);
    } else {
      frontierLabel.textContent = t("ชั้นสุดท้าย", "Last layer");
      nextLabel.textContent = t("ชั้นถัดไป", "Next layer");
    }

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    autoButton.disabled = done;
    resultButton.disabled = done;
    syncAnswer(done);
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    setStatus(
      shell,
      done
        ? t("ครบทุกช่อง — ตารางนี้คือคำตอบ; ตรวจความสูงสูงสุดได้ในด้านข้าง", "All cells filled — this grid is the answer; check the maximum height in the side panel.")
        : step.kind === "intro"
          ? t("กดถัดไปหรืออัตโนมัติเพื่อเริ่มขยายระดับจากช่องน้ำ", "Press Next or Auto to start expanding heights from the water.")
          : t(`ขั้น ${stepIndex + 1} / ${steps.length} · กำลังขยายชั้น ${step.layer}`, `Step ${stepIndex + 1} / ${steps.length} · expanding layer ${step.layer}`),
      done ? "success" : "",
    );
  }

  syncSettings();
  render();
}