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
  createMatrix,
  randomMatrix,
} from "./zero-one-matrix-core.js";

function maxZeros(rows, cols) {
  const total = rows * cols;
  return Math.max(1, Math.min(total - 1, Math.floor(total / 2)));
}

function cellKey([row, column]) {
  return `${row},${column}`;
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
    title: t("01 Matrix", "01 Matrix"),
    description: t(
      "0 คือจุดเริ่ม (ระยะ 0) และ 1 คือช่องที่ต้องหาระยะถึง 0 ที่ใกล้ที่สุด ใช้ BFS จาก 0 ทุกตัวพร้อมกัน แล้วดูชั้นการท่องทีละขั้น สุ่มขนาด/จำนวน 0 ได้",
      "0 is a source with distance 0; 1 cells need their shortest distance to a 0. Run BFS from every 0 at once and watch each layer; randomize the size and zero count.",
    ),
  });

  let problem = randomMatrix();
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
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  nextButton.title = t("ไปสู่ขั้นถัดไป", "Go to the next step");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  autoButton.title = t("เล่นทีละขั้นอัตโนมัติ", "Play step by step automatically");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  randomButton.title = t(
    "สุ่มแถว/คอลัมน์/จำนวน 0 แล้วสร้าง Matrix ใหม่",
    "Create a new matrix with random rows, columns, and zero count",
  );
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  resultButton.title = t("กระโดดไปยังสถานะสรุป", "Jump to the finished matrix");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  restartButton.title = t("เริ่มใหม่บน Matrix เดิม", "Restart the same matrix");
  shell.actions.append(nextButton, autoButton, resultButton, restartButton, randomButton);

  const guide = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("BFS จาก 0 ทุกจุด", "BFS from every zero"),
    t(
      "0 คือจุดเริ่ม 1 คือช่องที่ต้องคำนวณ BFS ขยายออกจาก 0 ทุกตัวพร้อมกัน และช่องที่เจอครั้งแรกได้ระยะน้อยที่สุด",
      "0 is the source and 1 is the cell to calculate. BFS expands from every 0 at once, and the first visit gets the shortest distance.",
    ),
  );
  guide.append(
    legendRow("0", t("zero / source ระยะ 0", "zero / source distance 0"), "is-zero"),
    legendRow("1", t("input ก่อนคำนวณ", "input before calculation"), "is-one"),
    legendRow("1–7", t("ระยะถึง 0 ที่ใกล้ที่สุด", "distance to the nearest 0"), "is-d3"),
    legendRow("▶", t("ชั้นที่กำลังประมวลผล", "layer being processed"), "is-frontier"),
    legendRow("✦", t("ช่องที่ถูกสร้างในขั้นนี้", "cells added in this step"), "is-new"),
    legendRow("★", t("ช่องที่มีระยะสูงสุด", "cells with the maximum distance"), "is-max"),
  );
  guide.append(
    element(
      "p",
      "module-side-description",
      t(
        "ชั้น 0 คือช่อง 0 ทั้งหมด ชั้นถัดไปคือช่องข้างเคียงที่ยังไม่รู้จัก เมื่อครบทุกช่อง ตารางเลขคือคำตอบ",
        "Layer 0 is all zeros; the next layer is the unknown neighbors. When every cell is filled, the numbers are the answer.",
      ),
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("พารามิเตอร์", "Parameters"),
    t("ขนาดและจำนวน 0", "Size and zero count"),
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
  const zerosField = labelledInput(t("จำนวน 0", "Zeros"), {
    type: "number",
    value: problem.zeroCount,
    min: 1,
    max: maxZeros(problem.rows, problem.cols),
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t("แถว/คอลัมน์ 3–8 · จำนวน 0: 1–4 · กด Apply หรือ สุ่ม", "Rows/columns 3–8 · zeros: 1–4 · press Apply or Random"),
  );
  const applyButton = actionButton(t("ใช้ค่า", "Apply"), applySettings, "button-primary");
  settings.append(rowsField.label, colsField.label, zerosField.label, settingsHint, applyButton);
  rowsField.input.addEventListener("input", updateZeroLimit);
  colsField.input.addEventListener("input", updateZeroLimit);

  const answer = answerPanel(shell, {
    title: t("ค่าสูงสุดของระยะ", "Maximum distance"),
    label: t("ค่าสูงสุดของระยะ (max distance)", "Maximum distance"),
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่ค่าสูงสุดของระยะ", "Enter the maximum distance") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        return { ok: false, message: t("ใส่จำนวนเต็ม", "Enter a whole number") };
      }
      if (parsed !== finalMax) {
        return {
          ok: false,
          message: t(`ยังไม่ถูก — ค่าสูงสุดคือ ${finalMax}`, `Not yet — the maximum is ${finalMax}`),
        };
      }
      return {
        ok: true,
        message: t(`ถูกต้อง! ค่าสูงสุดคือ ${finalMax}`, `Correct! The maximum distance is ${finalMax}`),
      };
    },
  });
  answer.input.disabled = true;
  answer.check.disabled = true;

  function syncSettings() {
    rowsField.input.value = String(problem.rows);
    colsField.input.value = String(problem.cols);
    zerosField.input.value = String(problem.zeroCount);
    updateZeroLimit();
  }

  function updateZeroLimit() {
    const rows = Number(rowsField.input.value);
    const cols = Number(colsField.input.value);
    const validSize =
      Number.isInteger(rows) &&
      Number.isInteger(cols) &&
      rows >= MIN_ROWS &&
      rows <= MAX_ROWS &&
      cols >= MIN_COLS &&
      cols <= MAX_COLS;
    const max = validSize ? maxZeros(rows, cols) : maxZeros(MIN_ROWS, MIN_COLS);
    zerosField.input.max = String(max);
    if (Number(zerosField.input.value) > max) zerosField.input.value = String(max);
    settingsHint.textContent = t(
      `แถว/คอลัมน์ 3–8 · จำนวน 0: 1–${max} · กด Apply หรือ สุ่ม`,
      `Rows/columns 3–8 · zeros: 1–${max} · press Apply or Random`,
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
    setProblem(randomMatrix());
  }

  function restart() {
    setProblem(problem);
  }

  function applySettings() {
    const rows = rowsField.input.valueAsNumber;
    const cols = colsField.input.valueAsNumber;
    const zeros = zerosField.input.valueAsNumber;
    const sizeValid =
      Number.isInteger(rows) &&
      Number.isInteger(cols) &&
      rows >= MIN_ROWS &&
      rows <= MAX_ROWS &&
      cols >= MIN_COLS &&
      cols <= MAX_COLS;
    const max = sizeValid ? maxZeros(rows, cols) : maxZeros(MIN_ROWS, MIN_COLS);
    rowsField.input.setCustomValidity(
      sizeValid ? "" : t(`ใส่แถว ${MIN_ROWS}–${MAX_ROWS}`, `Enter rows ${MIN_ROWS}–${MAX_ROWS}`),
    );
    colsField.input.setCustomValidity(
      sizeValid ? "" : t(`ใส่คอลัมน์ ${MIN_COLS}–${MAX_COLS}`, `Enter columns ${MIN_COLS}–${MAX_COLS}`),
    );
    zerosField.input.setCustomValidity(
      Number.isInteger(zeros) && zeros >= 1 && zeros <= max
        ? ""
        : t(`ใส่จำนวน 0 1–${max}`, `Enter zeros 1–${max}`),
    );
    if (
      !rowsField.input.reportValidity() ||
      !colsField.input.reportValidity() ||
      !zerosField.input.reportValidity()
    ) {
      setStatus(shell, t("ตรวจสอบค่าพารามิเตอร์อีกครั้ง", "Check the parameter values."), "error");
      return;
    }
    setProblem(createMatrix(rows, cols, zeros, Math.random));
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
        const distance = step.distances[row][column];
        let value;
        let classes = "matrix-cell om-cell";

        if (isIntro) {
          value = String(problem.grid[row][column]);
          classes += problem.grid[row][column] === 0 ? " is-zero is-source" : " is-one";
          if (frontier.has(key)) classes += " is-frontier";
        } else if (distance === null) {
          value = "·";
          classes += " is-unknown";
        } else {
          value = String(distance);
          classes += ` is-d${Math.min(distance, 5)}`;
          if (distance === 0) classes += " is-zero";
          if (!isDone && frontier.has(key)) classes += " is-frontier";
          if (!isDone && discovered.has(key)) classes += " is-new";
          if (isDone && distance === step.maxDistance && step.maxDistance > 0) classes += " is-max";
        }

        const cell = element("div", classes, value);
        const position = t(
          `แถว ${row + 1} คอลัมน์ ${column + 1}`,
          `Row ${row + 1}, column ${column + 1}`,
        );
        const detail = isIntro
          ? problem.grid[row][column] === 0
            ? t("zero/source", "zero/source")
            : t("input one", "input one")
          : distance === null
            ? t("not reached yet", "not reached yet")
            : t(`distance ${distance}`, `distance ${distance}`);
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
    const cells = problem.rows * problem.cols;

    kicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${steps.length}`,
      `Step ${stepIndex + 1} / ${steps.length}`,
    );

    if (step.kind === "intro") {
      title.textContent = t(
        "อ่าน Matrix: 0 = จุดเริ่ม, 1 = ช่องที่ต้องหาระยะ",
        "Read the matrix: 0 = source, 1 = cells to distance",
      );
      body.textContent = t(
        "BFS เริ่มจากช่อง 0 ทุกตัวพร้อมกัน ช่อง 0 มีระยะ 0 แล้วขยายออกไปทีละชั้น ชั้น 0 คือ 0 ทั้งหมด และชั้นถัดไปคือช่องข้างเคียงที่ยังไม่รู้จัก",
        "BFS starts from every 0 at once. Zeros have distance 0 and expand outward layer by layer; layer 0 is the zeros, and the next layer is their unknown neighbors.",
      );
      math.textContent = t("0 = source · 1 = input", "0 = source · 1 = input");
      stats.replaceChildren(
        stat(t("ช่อง 0", "Zeros"), String(problem.zeroCount)),
        stat(t("ช่อง 1", "Ones"), String(cells - problem.zeroCount)),
        stat(t("ขนาด", "Size"), `${problem.rows}×${problem.cols}`),
        stat(t("ขั้น", "Step"), `1 / ${steps.length}`),
      );
    } else if (step.kind === "layer") {
      title.textContent = t(
        `ขยายชั้น ${step.layer - 1} เพื่อสร้างชั้น ${step.layer}`,
        `Expand layer ${step.layer - 1} to build layer ${step.layer}`,
      );
      body.textContent = t(
        `ประมวลผลชั้น ${step.layer - 1} (${step.frontier.length} ช่อง) แล้วเติมระยะ ${step.layer} ให้ช่องข้างเคียงที่ยังไม่รู้จัก (${step.discovered.length} ช่อง)`,
        `Process layer ${step.layer - 1} (${step.frontier.length} cells), then set distance ${step.layer} for its unknown neighbors (${step.discovered.length} cells).`,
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
      title.textContent = t("ครบทุกช่อง — ได้ระยะสั้นสุด", "All cells filled — shortest distances complete");
      body.textContent = t(
        `ทุกช่องมีระยะถึง 0 ที่ใกล้ที่สุดแล้ว ค่าสูงสุดคือ ${finalMax}; ตารางนี้คือคำตอบ`,
        `Every cell now has its shortest distance to a 0; the maximum is ${finalMax}. This grid is the answer.`,
      );
      math.textContent = t(
        `max = ${finalMax} · ${cells} cells`,
        `max = ${finalMax} · ${cells} cells`,
      );
      stats.replaceChildren(
        stat(t("ช่องที่ครบ", "Cells done"), `${cells} / ${cells}`),
        stat(t("max distance", "Max distance"), String(finalMax)),
        stat(t("ช่อง 0", "Zeros"), String(problem.zeroCount)),
        stat(t("ขั้น", "Step"), `${steps.length} / ${steps.length}`),
      );
    }

    renderGrid(step);
    renderQueue(step);
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    answer.input.disabled = !done;
    answer.check.disabled = !done;
    if (!done) {
      answer.message.hidden = true;
      answer.message.textContent = "";
      delete answer.message.dataset.kind;
    }
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    setStatus(
      shell,
      done
        ? t("ครบทุกช่อง — ตารางนี้คือคำตอบ; ตรวจค่าสูงสุดได้ในด้านข้าง", "All cells filled — this grid is the answer; check the maximum in the side panel.")
        : step.kind === "intro"
          ? t("กดถัดไปหรืออัตโนมัติเพื่อเริ่มสร้างชั้น", "Press Next or Auto to start building layers.")
          : t(`ขั้น ${stepIndex + 1} / ${steps.length} · กำลังสร้างชั้น ${step.layer}`, `Step ${stepIndex + 1} / ${steps.length} · building layer ${step.layer}`),
      done ? "success" : "",
    );
  }

  updateZeroLimit();
  render();
}