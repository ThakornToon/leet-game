import {
  actionButton,
  answerPanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import {
  MAX_COLS,
  MAX_ROWS,
  MIN_COLS,
  MIN_ROWS,
  buildSteps,
  createGrid,
  randomGrid,
} from "./far-from-land-core.js";

function cellKey([row, column]) {
  return `${row},${column}`;
}

function maxLand(rows, cols) {
  return Math.max(1, rows * cols - 1);
}

function stat(label, value) {
  const wrap = element("div", "om-stat");
  wrap.append(element("span", "om-stat-label", label), element("strong", "", value));
  return wrap;
}

function chip(value) {
  return element("span", "om-chip", value);
}

function legendRow(symbol, label, className) {
  const row = element("div", "om-legend-row");
  row.append(element("span", `om-swatch ${className}`, symbol), element("span", "", label));
  return row;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("As Far from Land as Possible", "As Far from Land as Possible"),
    description: t(
      "BFS จากช่องแผ่นดินทุกจุดพร้อมกัน แล้วหาระยะสั้นสุดของช่องน้ำที่สุด",
      "Run BFS from every land cell at once, then read the longest water distance.",
    ),
  });

  let problem = randomGrid();
  let steps = buildSteps(problem.grid);
  let stepIndex = 0;
  let finalMax = steps[steps.length - 1].maxDistance;
  let auto = false;
  let autoTimer = null;

  const board = element("div", "om-board");
  const stepCard = element("section", "om-step-card");
  const kicker = element("p", "om-step-kicker", "");
  const title = element("h3", "om-step-title", "");
  const body = element("p", "om-step-body", "");
  const math = element("div", "om-math", "");
  const stats = element("div", "om-step-stats", "");
  stepCard.append(kicker, title, body, math, stats);

  const grid = element("div", "om-grid");
  grid.setAttribute("role", "img");
  const queue = element("div", "om-queue");
  const frontierLabel = element("p", "om-queue-label", t("กำลังประมวลผล (frontier)", "Processing (frontier)"));
  const frontierChips = element("div", "om-chips");
  const nextLabel = element("p", "om-queue-label", t("ชั้นถัดไป (next layer)", "Next layer"));
  const nextChips = element("div", "om-chips");
  const frontierRow = element("div", "om-queue-row");
  frontierRow.append(frontierLabel, frontierChips);
  const nextRow = element("div", "om-queue-row");
  nextRow.append(nextLabel, nextChips);
  queue.append(frontierRow, nextRow);
  board.append(stepCard, grid, queue);
  shell.board.append(board);

  shell.actions.classList.add("matrix-actions");
  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  previousButton.title = t("กลับไปขั้นก่อนหน้า", "Go to the previous step");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  nextButton.title = t("ไปสู่ขั้นถัดไป", "Go to the next step");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  autoButton.title = t("เล่นทีละขั้นอัตโนมัติ", "Play step by step automatically");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  resultButton.title = t("กระโดดไปยังสถานะสรุป", "Jump to the finished grid");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  restartButton.title = t("เริ่มใหม่บนแผนที่เดิม", "Restart the same map");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  randomButton.title = t(
    "สุ่มขนาดและจำนวนแผ่นดิน แล้วสร้างแผนที่ใหม่",
    "Create a new map with random rows, columns, and land count",
  );
  shell.actions.append(
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomButton,
  );

  const guide = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("BFS จากแผ่นทั้งหมด", "BFS from every land cell"),
    t(
      "1 คือแผ่นดินและเป็นจุดเริ่ม (ระยะ 0) ส่วน 0 คือน้ำที่ต้องหาระยะถึงแผ่นดินที่ใกล้ที่สุด BFS ขยายออกจากแผ่นดินทุกตัวพร้อมกัน และช่องน้ำที่เจอครั้งแรกได้ระยะน้อยที่สุด",
      "1 is land and the source with distance 0; 0 is water whose distance to the nearest land is what we need. BFS expands from every land cell at once, and the first visit gets the shortest distance.",
    ),
  );
  guide.append(
    legendRow("1", t("แผ่นดิน / จุดเริ่ม ระยะ 0", "land / source distance 0"), "is-land"),
    legendRow("0", t("น้ำ / ต้องหาระยะ", "water / to calculate"), "is-water"),
    legendRow("1–", t("ระยะถึงแผ่นดินใกล้ที่สุด", "distance to the nearest land"), "is-d3"),
    legendRow("▶", t("ชั้นที่กำลังประมวลผล", "layer being processed"), "is-frontier"),
    legendRow("✦", t("ช่องน้ำที่ถูกสร้างในขั้นนี้", "water cells added in this step"), "is-new"),
    legendRow("★", t("ช่องน้ำที่ไกลสุด", "farthest water cell"), "is-max"),
  );
  guide.append(
    element(
      "p",
      "module-side-description",
      t(
        "ชั้น 0 คือแผ่นดินทั้งหมด ชั้นถัดไปคือน้ำข้างเคียงที่ยังไม่รู้จัก เมื่อครบทุกช่องน้ำ ตารางเลขคือคำตอบ และช่องที่มีเลขสูงสุดคือจุดที่ farthest from land",
        "Layer 0 is all land; the next layer is the unknown water neighbors. When every water cell is filled, the numbers are the answer and the highest number marks the farthest cell.",
      ),
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("พารามิเตอร์", "Parameters"),
    t("ขนาดและจำนวนแผ่นดิน", "Size and land count"),
  );
  const rowsField = labelledInput(t("แถว", "Rows"), {
    type: "number",
    value: problem.rows,
    min: MIN_ROWS,
    max: MAX_ROWS,
    step: 1,
  });
  const colsField = labelledInput(t("คอลัมน์", "Columns"), {
    type: "number",
    value: problem.cols,
    min: MIN_COLS,
    max: MAX_COLS,
    step: 1,
  });
  const landField = labelledInput(t("จำนวนแผ่นดิน", "Lands"), {
    type: "number",
    value: problem.landCount,
    min: 1,
    max: maxLand(problem.rows, problem.cols),
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `แถว/คอลัมน์ ${MIN_ROWS}–${MAX_ROWS} · จำนวนแผ่นดิน 1–${maxLand(problem.rows, problem.cols)} · กด Apply หรือ สุ่ม`,
      `Rows/columns ${MIN_ROWS}–${MAX_ROWS} · lands: 1–${maxLand(problem.rows, problem.cols)} · press Apply or Random`,
    ),
  );
  const applyButton = actionButton(t("ใช้ค่า", "Apply"), applySettings, "button-primary");
  settings.append(rowsField.label, colsField.label, landField.label, settingsHint, applyButton);
  rowsField.input.addEventListener("input", updateLandLimit);
  colsField.input.addEventListener("input", updateLandLimit);

  const answer = answerPanel(shell, {
    title: t("ระยะสูงสุด", "Maximum distance"),
    label: t("ระยะสูงสุด (max distance)", "Maximum distance"),
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่ระยะสูงสุด", "Enter the maximum distance") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        return { ok: false, message: t("ใส่จำนวนเต็ม", "Enter a whole number") };
      }
      if (parsed !== finalMax) {
        const reveal = stepIndex === steps.length - 1;
        return {
          ok: false,
          message: reveal
            ? t(
                `ยังไม่ถูก — ระยะสูงสุดคือ ${finalMax}`,
                `Not yet — the maximum distance is ${finalMax}`,
              )
            : t("ยังไม่ถูก — ลองตรวจสอบค่าใหม่", "Not yet — try another value"),
        };
      }
      return {
        ok: true,
        message: t(
          `ถูกต้อง! ระยะสูงสุดคือ ${finalMax}`,
          `Correct! The maximum distance is ${finalMax}`,
        ),
      };
    },
  });

  function syncSettings() {
    rowsField.input.value = String(problem.rows);
    colsField.input.value = String(problem.cols);
    landField.input.value = String(problem.landCount);
    updateLandLimit();
  }

  function updateLandLimit() {
    const rows = Number(rowsField.input.value);
    const cols = Number(colsField.input.value);
    const validSize =
      Number.isInteger(rows) &&
      Number.isInteger(cols) &&
      rows >= MIN_ROWS &&
      rows <= MAX_ROWS &&
      cols >= MIN_COLS &&
      cols <= MAX_COLS;
    const max = validSize ? maxLand(rows, cols) : maxLand(MIN_ROWS, MIN_COLS);
    landField.input.max = String(max);
    if (Number(landField.input.value) > max) landField.input.value = String(max);
    settingsHint.textContent = t(
      `แถว/คอลัมน์ ${MIN_ROWS}–${MAX_ROWS} · จำนวนแผ่นดิน 1–${max} · กด Apply หรือ สุ่ม`,
      `Rows/columns ${MIN_ROWS}–${MAX_ROWS} · lands: 1–${max} · press Apply or Random`,
    );
  }

  function setProblem(next) {
    problem = next;
    steps = buildSteps(problem.grid);
    stepIndex = 0;
    finalMax = steps[steps.length - 1].maxDistance;
    stopAuto();
    answer.reset();
    syncSettings();
    render();
  }

  function newRound() {
    setProblem(randomGrid());
  }

  function restart() {
    setProblem(problem);
  }

  function applySettings() {
    const rows = rowsField.input.valueAsNumber;
    const cols = colsField.input.valueAsNumber;
    const lands = landField.input.valueAsNumber;
    const sizeValid =
      Number.isInteger(rows) &&
      Number.isInteger(cols) &&
      rows >= MIN_ROWS &&
      rows <= MAX_ROWS &&
      cols >= MIN_COLS &&
      cols <= MAX_COLS;
    const max = sizeValid ? maxLand(rows, cols) : maxLand(MIN_ROWS, MIN_COLS);
    rowsField.input.setCustomValidity(
      sizeValid ? "" : t(`ใส่แถว ${MIN_ROWS}–${MAX_ROWS}`, `Enter rows ${MIN_ROWS}–${MAX_ROWS}`),
    );
    colsField.input.setCustomValidity(
      sizeValid ? "" : t(`ใส่คอลัมน์ ${MIN_COLS}–${MAX_COLS}`, `Enter columns ${MIN_COLS}–${MAX_COLS}`),
    );
    landField.input.setCustomValidity(
      Number.isInteger(lands) && lands >= 1 && lands <= max
        ? ""
        : t(`ใส่จำนวนแผ่นดิน 1–${max}`, `Enter lands 1–${max}`),
    );
    if (
      !rowsField.input.reportValidity() ||
      !colsField.input.reportValidity() ||
      !landField.input.reportValidity()
    ) {
      setStatus(shell, t("ตรวจสอบค่าพารามิเตอร์อีกครั้ง", "Check the parameter values."), "error");
      return;
    }
    setProblem(createGrid(rows, cols, lands, Math.random));
  }

  function previousStep() {
    stopAuto();
    if (stepIndex === 0) {
      render();
      return;
    }
    stepIndex -= 1;
    render();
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
    grid.style.setProperty("--om-cols", String(problem.cols));
    grid.replaceChildren();
    const frontier = new Set(step.frontier.map(cellKey));
    const discovered = new Set(step.discovered.map(cellKey));
    const isIntro = step.kind === "intro";
    const isDone = step.kind === "done";

    for (let row = 0; row < problem.rows; row += 1) {
      for (let column = 0; column < problem.cols; column += 1) {
        const key = cellKey([row, column]);
        const isLand = problem.grid[row][column] === 1;
        const distance = step.distances[row][column];
        let value;
        let classes = "matrix-cell om-cell";

        if (isIntro) {
          value = isLand ? "1" : "0";
          classes += isLand ? " is-land" : " is-water";
          if (frontier.has(key)) classes += " is-frontier";
        } else if (isLand) {
          value = "1";
          classes += " is-land";
          if (!isDone && frontier.has(key)) classes += " is-frontier";
        } else if (distance === null) {
          value = "·";
          classes += " is-unknown";
        } else {
          value = String(distance);
          classes += ` is-d${Math.min(distance, 5)}`;
          if (!isDone && frontier.has(key)) classes += " is-frontier";
          if (!isDone && discovered.has(key)) classes += " is-new";
          if (isDone && distance === step.maxDistance && step.maxDistance > 0) classes += " is-max";
        }

        const cell = element("div", classes, value);
        const position = t(
          `แถว ${row + 1} คอลัมน์ ${column + 1}`,
          `Row ${row + 1}, column ${column + 1}`,
        );
        const detail = isLand
          ? t("แผ่นดิน จุดเริ่ม", "land, source")
          : distance === null
            ? t("น้ำ ที่ยังไม่ถึง", "water, not reached yet")
            : t(`น้ำ ระยะ ${distance}`, `water, distance ${distance}`);
        cell.setAttribute("aria-label", `${position}: ${detail}`);
        grid.append(cell);
      }
    }
  }

  function renderQueue(step) {
    const frontier = step.frontier.map(([row, column]) => `${row + 1},${column + 1}`);
    const next = step.kind === "done" ? [] : step.discovered.map(([row, column]) => `${row + 1},${column + 1}`);
    frontierChips.replaceChildren(...frontier.map(chip));
    nextChips.replaceChildren(
      ...(next.length > 0 ? next.map(chip) : [element("span", "om-chip om-chip-empty", "—")]),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";
    const waterCount = problem.waterCells.length;
    const farthestCount = done
      ? problem.waterCells.filter(([row, column]) => step.distances[row][column] === step.maxDistance).length
      : 0;

    kicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${steps.length}`,
      `Step ${stepIndex + 1} / ${steps.length}`,
    );

    if (step.kind === "intro") {
      title.textContent = t(
        "อ่านแผนที่: 1 = แผ่นดิน (จุดเริ่ม), 0 = น้ำ (ต้องหาระยะ)",
        "Read the map: 1 = land (source), 0 = water (to calculate)",
      );
      body.textContent = t(
        "BFS เริ่มจากช่องแผ่นดินทุกตัวพร้อมกัน แผ่นดินเป็นจุดเริ่มระยะ 0 แล้วขยายออกไปทีละชั้น ชั้น 0 คือแผ่นดินทั้งหมด และชั้นถัดไปคือน้ำข้างเคียงที่ยังไม่รู้จัก",
        "BFS starts from every land cell at once. Land is the source with distance 0, then expands outward layer by layer; layer 0 is all land, and the next layer is the unknown water neighbors.",
      );
      math.textContent = t("1 = land (source) · 0 = water", "1 = land (source) · 0 = water");
      stats.replaceChildren(
        stat(t("แผ่นดิน", "Lands"), String(problem.landCount)),
        stat(t("น้ำ", "Water"), String(waterCount)),
        stat(t("ขนาด", "Size"), `${problem.rows}×${problem.cols}`),
        stat(t("ขั้น", "Step"), `1 / ${steps.length}`),
      );
    } else if (step.kind === "layer") {
      title.textContent = t(
        `ขยายชั้น ${step.layer - 1} เพื่อสร้างชั้น ${step.layer}`,
        `Expand layer ${step.layer - 1} to build layer ${step.layer}`,
      );
      body.textContent = t(
        `ประมวลผลชั้น ${step.layer - 1} (${step.frontier.length} ช่อง) แล้วเติมระยะ ${step.layer} ให้ช่องน้ำข้างเคียงที่ยังไม่รู้จัก (${step.discovered.length} ช่อง)`,
        `Process layer ${step.layer - 1} (${step.frontier.length} cells), then set distance ${step.layer} for its unknown water neighbors (${step.discovered.length} cells).`,
      );
      math.textContent = t(
        `${step.layer - 1} + 1 = ${step.layer} · +${step.discovered.length}`,
        `${step.layer - 1} + 1 = ${step.layer} · +${step.discovered.length}`,
      );
      stats.replaceChildren(
        stat(t("ชั้น", "Layer"), `${step.layer} / ${finalMax}`),
        stat(t("frontier", "Frontier"), String(step.frontier.length)),
        stat(t("ใหม่", "New"), String(step.discovered.length)),
        stat(t("max สะสม", "Running max"), String(step.maxDistance)),
      );
    } else {
      title.textContent = t(
        "ครบทุกช่องน้ำ — ระยะสั้นสุดครบ",
        "All water cells filled — shortest distances complete",
      );
      body.textContent = t(
        finalMax > 0
          ? `ทุกช่องน้ำมีระยะถึงแผ่นดินที่ใกล้ที่สุดแล้ว ระยะสูงสุดคือ ${finalMax} และช่องที่ถูกไฮไลต์คือจุดที่ farthest from land ตารางนี้คือคำตอบ`
          : "ไม่มีช่องน้ำบนแผนที่ จึงไม่มีระยะที่ต้องคำนวณ และคำตอบคือ 0 ตารางนี้คือคำตอบ",
        finalMax > 0
          ? `Every water cell now has its shortest distance to land; the maximum is ${finalMax}, and the highlighted cells are the farthest ones. This grid is the answer.`
          : "There is no water on the map, so there is nothing to calculate and the answer is 0. This grid is the answer.",
      );
      math.textContent = t(
        `max = ${finalMax} · ${waterCount} water`,
        `max = ${finalMax} · ${waterCount} water`,
      );
      stats.replaceChildren(
        stat(t("น้ำที่ครบ", "Water done"), `${waterCount} / ${waterCount}`),
        stat(t("max distance", "Max distance"), String(finalMax)),
        stat(t("จุด farthest", "Farthest cells"), String(farthestCount)),
        stat(t("ขั้น", "Step"), `${steps.length} / ${steps.length}`),
      );
    }

    renderGrid(step);
    renderQueue(step);
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    const answerSolved = answer.input.disabled || answer.check.disabled;
    if (!done && !answerSolved) {
      answer.message.hidden = true;
      answer.message.textContent = "";
      delete answer.message.dataset.kind;
    }
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    setStatus(
      shell,
      done
        ? t(
            "ครบทุกช่องน้ำ — ตารางนี้คือคำตอบ; ตรวจค่าสูงสุดในด้านข้าง",
            "All water cells filled — this grid is the answer; check the maximum in the side panel.",
          )
        : step.kind === "intro"
          ? t("กดถัดไปหรืออัตโนมัติเพื่อเริ่มสร้างชั้น", "Press Next or Auto to start building layers.")
          : t(
              `ขั้น ${stepIndex + 1} / ${steps.length} · กำลังขยายชั้น ${step.layer}`,
              `Step ${stepIndex + 1} / ${steps.length} · building layer ${step.layer}`,
            ),
      done ? "success" : "",
    );
  }

  updateLandLimit();
  render();
}