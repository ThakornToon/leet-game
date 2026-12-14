import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";
import {
  MAX_LENGTH,
  buildAddStringsSteps,
  randomizeAddStringsParams,
  validateNumberString,
} from "./add-strings-core.js";

const DEFAULT_NUM1 = "987";
const DEFAULT_NUM2 = "65";
const AUTO_DELAY_MS = 650;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("บวกเลขสตริง", "Add Strings"),
    description: t(
      "บวกตัวเลขสองจำนวนไม่ติดลบที่เก็บเป็นสตริง โดยเริ่มจากหลักหน่วยและคิดตัวทดทีละหลัก",
      "Add two nonnegative integer strings by starting at the ones place and carrying left one column at a time",
    ),
  });

  let params = { num1: DEFAULT_NUM1, num2: DEFAULT_NUM2 };
  let steps = buildAddStringsSteps(params.num1, params.num2);
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const settings = element("section", "custom-deal module-settings as-settings");
  settings.append(
    element("p", "section-label", t("ตั้งค่า", "Settings")),
    element("h2", "", t("ตัวเลขที่จะบวก", "Numbers to add")),
  );
  const aField = labelledInput(t("A", "A"), {
    type: "text",
    value: params.num1,
    inputMode: "numeric",
    maxLength: MAX_LENGTH,
  });
  const bField = labelledInput(t("B", "B"), {
    type: "text",
    value: params.num2,
    inputMode: "numeric",
    maxLength: MAX_LENGTH,
  });
  aField.input.maxLength = MAX_LENGTH;
  bField.input.maxLength = MAX_LENGTH;
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ใช้จำนวนเต็มไม่ติดลบ 1–18 หลัก ระบบจะจัดให้อยู่ฝั่งขวาและคิดตัวทดเอง",
      "Use nonnegative integers up to 18 digits; the grid right-aligns them and handles carries",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and build a new sequence"),
    applySettings,
    "button-outline",
  );
  applyButton.dataset.action = "apply";
  settings.append(aField.label, bField.label, settingsHint, applyButton);
  aField.input.addEventListener("input", () => aField.input.setCustomValidity(""));
  bField.input.addEventListener("input", () => bField.input.setCustomValidity(""));
  shell.sidebar.append(settings);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "Method"),
    t("บวกจากขวาไปซ้าย", "Add right to left"),
    t(
      "เริ่มที่หลักหน่วย บวกเลขสองตัวกับตัวทด ถ้าเกิน 9 ให้เขียนหลักสุดท้ายและตอบค่าไปหลักถัดไป",
      "Start at the ones place, add the two digits and the carry, write the last digit, and pass the carry to the next column",
    ),
  );

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto-play"), toggleAuto, "button-outline");
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomize,
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  randomButton.dataset.action = "randomize";
  restartButton.dataset.action = "restart";
  shell.actions.classList.add("as-actions");
  shell.actions.append(nextButton, autoButton, randomButton, restartButton);
  shell.main.insertBefore(shell.actions, shell.board);

  const stepCard = element("section", "as-step-card fbv-step-card");
  const gridCard = element("section", "as-grid-card fbv-strip-card");
  const gridHead = element("div", "fbv-strip-head");
  const gridTitle = element("h3", "fbv-strip-title", t("การจัดหลักและตัวทด", "Column alignment and carry"));
  const gridMeta = element("span", "fbv-strip-meta", "");
  gridHead.append(gridTitle, gridMeta);

  const gridScroll = element("div", "as-grid-scroll");
  const grid = element("div", "as-grid");
  gridScroll.append(grid);
  const gridLegend = element("div", "as-legend");
  gridLegend.append(
    legendItem("is-operand", t("A / B", "A / B")),
    legendItem("is-carry", t("ตัวทด", "carry")),
    legendItem("is-result", t("ผลลัพธ์", "result")),
  );
  gridCard.append(gridHead, gridScroll, gridLegend);

  const stats = element("div", "as-stats");
  const log = element("ol", "as-log fbv-log");

  shell.board.append(stepCard, gridCard, stats, log);

  render();
  setStatus(
    shell,
    t("กดขั้นถัดไปเพื่อเริ่มจากหลักหน่วย", "Press Next step to start at the ones place"),
  );

  function render() {
    const step = steps[stepIndex];
    const isDone = stepIndex === steps.length - 1;

    nextButton.disabled = isDone;
    nextButton.textContent = isDone ? t("จบ", "Done") : t("ขั้นถัดไป", "Next step");
    autoButton.disabled = isDone;
    autoButton.textContent = autoRunning
      ? t("หยุดการเล่นอัตโนมัติ", "Stop auto-play")
      : t("เล่นอัตโนมัติ", "Auto-play");
    autoButton.title = t("เล่นทีละขั้นโดยอัตโนมัติ", "Advance through every step automatically");
    randomButton.title = t("สร้างตัวเลขสองค่าแบบสุ่ม", "Generate two random numbers");
    restartButton.title = t("กลับไปขั้นแรกโดยไม่เปลี่ยนตัวเลข", "Return to the first step without changing the numbers");

    stepCard.replaceChildren();
    stepCard.dataset.stepIndex = String(stepIndex);
    stepCard.dataset.total = String(steps.length);
    stepCard.dataset.kind = step.kind;
    stepCard.dataset.currentPlace = step.kind === "step" ? String(step.place) : "";
    stepCard.dataset.answer = step.kind === "done" ? step.answer : "";
    stepCard.dataset.carryCount = String(step.carryCount);
    stepCard.dataset.partialResult = step.partialResult || "";

    const kicker = element("p", "fbv-kicker fb-kicker", t("ขั้น", "Step"));
    kicker.textContent = `${kicker.textContent} ${stepIndex + 1} / ${steps.length}`;
    const title = element("h3", "as-step-title", stepTitle(step));
    const body = element("p", "fbv-body as-step-body", stepBody(step));
    const math = element("pre", "fbv-math as-step-math", stepMath(step));
    stepCard.append(kicker, title, body, math);

    if (step.kind === "intro") {
      stepCard.append(renderIntroNote(step));
    } else if (step.kind === "step") {
      stepCard.append(renderBreakdown(step));
      stepCard.append(renderPartial(step));
    } else {
      stepCard.append(renderDoneSummary(step));
    }

    gridMeta.textContent = `${params.num1} + ${params.num2} · ${steps[0].totalColumns} ${t("หลัก", "columns")}`;
    renderGrid(step);
    renderStats(step);
    renderLog(step);
    scrollGrid(step);
  }

  function renderIntroNote(step) {
    const note = element("div", "as-note");
    note.append(
      element(
        "p",
        "as-note-text",
        t(
          `เริ่มจาก ${params.num1} + ${params.num2} ใน ${steps[0].totalColumns} หลัก ผลลัพธ์ชั่วคราวยังว่างอยู่`,
          `Start with ${params.num1} + ${params.num2} across ${steps[0].totalColumns} columns; the running result is still empty`,
        ),
      ),
    );
    return note;
  }

  function renderBreakdown(step) {
    const wrap = element("div", "as-breakdown");
    const item = (label, value, variant) => {
      const chip = element("span", `as-break ${variant ?? ""}`);
      chip.append(element("span", "as-break-label", label), element("strong", "", String(value)));
      return chip;
    };
    wrap.append(
      item(t("เลข A", "digit A"), step.d1, "is-a"),
      item(t("เลข B", "digit B"), step.d2, "is-b"),
      item(t("ตัวทดเข้า", "carry in"), step.carryIn, "is-carry"),
      item(t("ผลรวม", "sum"), step.sum, "is-sum"),
      item(t("เขียน", "write"), step.digitOut, "is-write"),
      item(t("ตัวทดออก", "carry out"), step.carryOut, "is-carry-out"),
    );
    return wrap;
  }

  function renderPartial(step) {
    const partial = element("div", "as-partial");
    partial.append(
      element("span", "as-partial-label", t("ผลลัพธ์ชั่วคราว", "Partial result")),
      element("strong", "", step.partialResult || "—"),
    );
    return partial;
  }

  function renderDoneSummary(step) {
    const summary = element("div", "as-done-summary");
    summary.append(
      element(
        "p",
        "as-done-text",
        t(
          `คำตอบ: ${step.answer} · ตัวทด ${step.carryCount} ครั้งใน ${step.totalColumns} หลัก`,
          `Answer: ${step.answer} · ${step.carryCount} carries across ${step.totalColumns} columns`,
        ),
      ),
      element("p", "as-answer-line", step.answer),
    );
    return summary;
  }

  function renderGrid(step) {
    const totalColumns = steps[0].totalColumns;
    const currentPlace = step.kind === "step" ? step.place : null;
    const isDone = step.kind === "done";
    grid.replaceChildren();
    grid.style.setProperty("--cols", String(totalColumns));
    grid.style.gridTemplateColumns = `58px repeat(${totalColumns}, minmax(38px, 1fr))`

    const head = element("div", "as-row as-row-head");
    head.append(rowLabel(""));
    for (let column = 0; column < totalColumns; column += 1) {
      const place = totalColumns - 1 - column;
      head.append(gridCell(placeLabel(place), "head", place, null));
    }

    const aRow = element("div", "as-row");
    aRow.append(rowLabel(t("A", "A")));
    for (let column = 0; column < totalColumns; column += 1) {
      const place = totalColumns - 1 - column;
      const digit = place < params.num1.length ? Number(params.num1[params.num1.length - 1 - place]) : 0;
      const classes = ["as-cell", "as-operand"];
      if (place >= params.num1.length) classes.push("is-padded");
      if (place === currentPlace) classes.push("is-current");
      aRow.append(gridCell(String(digit), "operand", place, digit, classes.join(" ")));
    }

    const bRow = element("div", "as-row");
    bRow.append(rowLabel(t("B", "B")));
    for (let column = 0; column < totalColumns; column += 1) {
      const place = totalColumns - 1 - column;
      const digit = place < params.num2.length ? Number(params.num2[params.num2.length - 1 - place]) : 0;
      const classes = ["as-cell", "as-operand"];
      if (place >= params.num2.length) classes.push("is-padded");
      if (place === currentPlace) classes.push("is-current");
      bRow.append(gridCell(String(digit), "operand", place, digit, classes.join(" ")));
    }

    const carryRow = element("div", "as-row");
    carryRow.append(rowLabel(t("ตัวทด", "carry")));
    for (let column = 0; column < totalColumns; column += 1) {
      const place = totalColumns - 1 - column;
      const value = carryValue(step, place);
      const classes = ["as-cell", "as-carry"];
      if (value === null) classes.push("is-future");
      if (place === currentPlace) classes.push("is-current");
      if (place === (currentPlace ?? -1) + 1 && step.kind === "step") classes.push("is-carry-out");
      carryRow.append(gridCell(value === null ? "—" : String(value), "carry", place, value, classes.join(" ")));
    }

    const resultRow = element("div", "as-row");
    resultRow.append(rowLabel(t("ผลลัพธ์", "result")));
    for (let column = 0; column < totalColumns; column += 1) {
      const place = totalColumns - 1 - column;
      const digit = resultDigit(step, place);
      const classes = ["as-cell", "as-result"];
      if (digit === null) classes.push("is-future");
      if (place === currentPlace) classes.push("is-current");
      if (isDone) classes.push("is-done-result");
      resultRow.append(gridCell(digit === null ? "—" : String(digit), "result", place, digit, classes.join(" ")));
    }

    grid.append(head, aRow, bRow, carryRow, resultRow);
  }

  function gridCell(text, role, place, value, className) {
    const cell = element("span", className || `as-cell as-${role}`);
    cell.dataset.role = role;
    cell.dataset.place = String(place);
    cell.textContent = text;
    cell.setAttribute(
      "aria-label",
      `${t("หลัก", "place")} ${place + 1}: ${text}${value === null ? "" : ` (${value})`}`,
    );
    return cell;
  }

  function rowLabel(text) {
    return element("span", "as-cell as-row-label", text);
  }

  function carryValue(step, place) {
    if (step.kind === "intro") return 0;
    if (step.kind === "done") return steps[place + 1].carryIn;
    if (place <= step.place) return steps[place + 1].carryIn;
    if (place === step.place + 1) return step.carryOut;
    return null;
  }

  function resultDigit(step, place) {
    if (step.kind === "intro") return null;
    if (step.kind === "done") return step.partialResult[steps[0].totalColumns - 1 - place] ?? null;
    if (place <= step.place) return step.partialResult[step.place - place] ?? null;
    return null;
  }

  function renderStats(step) {
    stats.replaceChildren();
    const entries = [
      [t("หลักทั้งหมด", "Total columns"), String(steps[0].totalColumns), "is-columns"],
      [
        t("ตำแหน่งปัจจุบัน", "Current place"),
        step.kind === "step"
          ? `${step.place + 1}/${steps[0].totalColumns}`
          : step.kind === "done"
            ? t("เสร็จสิ้น", "Done")
            : "—",
        "is-place",
      ],
      [t("ตัวทดสะสม", "Carry count"), String(step.carryCount), "is-carry"],
      [
        t("ผลลัพธ์ชั่วคราว", "Partial result"),
        step.kind === "intro" ? "—" : step.partialResult,
        "is-result",
      ],
    ];
    for (const [label, value, variant] of entries) {
      const chip = element("span", `stat-chip as-stat ${variant}`);
      chip.append(document.createTextNode(`${label} `), element("strong", "", value));
      stats.append(chip);
    }
  }

  function renderLog(step) {
    log.replaceChildren();
    for (let index = 0; index <= stepIndex; index += 1) {
      const item = steps[index];
      const row = element("li", `fbv-log-item${index === stepIndex ? " is-current" : ""}`);
      row.append(
        element("span", "fbv-log-index", String(index + 1)),
        element("span", "fbv-log-text", logText(item)),
        element("span", "fbv-log-detail", logDetail(item)),
      );
      log.append(row);
    }
    log.scrollTop = log.scrollHeight;
  }

  function logText(step) {
    if (step.kind === "intro") return t(`เริ่ม: ${step.num1} + ${step.num2}`, `Start: ${step.num1} + ${step.num2}`);
    if (step.kind === "done") return t(`เสร็จสิ้น: ${step.answer}`, `Finished: ${step.answer}`);
    return `${placeLabel(step.place)}: ${step.d1} + ${step.d2} + ${step.carryIn} = ${step.sum} → ${step.digitOut}${step.carryOut ? ` (ตอบ ${step.carryOut})` : " (ไม่ตอบ)"}`;
  }

  function logDetail(step) {
    if (step.kind === "intro") return `${steps[0].totalColumns} ${t("หลัก", "columns")}`;
    if (step.kind === "done") return `${t("ตัวทด", "carry")} ${step.carryCount}`;
    return `${t("ผลลัพธ์ชั่วคราว", "partial")} ${step.partialResult}`;
  }

  function scrollGrid(step) {
    if (step.kind === "step") {
      const current = grid.querySelector(`.as-cell[data-role="operand"][data-place="${step.place}"].is-current`);
      if (!current) return;
      const maxScroll = gridScroll.scrollWidth - gridScroll.clientWidth;
      if (maxScroll <= 0) return;
      const target = current.offsetLeft - (gridScroll.clientWidth - current.offsetWidth) / 2;
      gridScroll.scrollLeft = Math.max(0, Math.min(maxScroll, target));
      return;
    }
    gridScroll.scrollLeft = 0;
  }

  function stepTitle(step) {
    if (step.kind === "intro") return t(`เริ่ม: ${step.num1} + ${step.num2}`, `Start: ${step.num1} + ${step.num2}`);
    if (step.kind === "step") return `${placeLabel(step.place)} (10^${step.place})`;
    return t("เสร็จสิ้น", "Finished");
  }

  function stepBody(step) {
    if (step.kind === "intro") {
      return t(
        `เริ่มจากหลักหน่วย แล้วเคลื่อนไปทางซ้ายทีละหลัก; ตัวทดจากหลักก่อนหน้าจะถูกเพิ่มลงในหลักถัดไป`,
        `Start at the ones place and move left one column at a time; the carry from the previous column is added to the next`,
      );
    }
    if (step.kind === "step") {
      return t(
        `${step.d1} + ${step.d2} + ${step.carryIn} = ${step.sum} → เขียน ${step.digitOut}${step.carryOut ? `, ตอบ ${step.carryOut} ไปหลักถัดไป` : ", ไม่มีตัวทด"}`,
        `${step.d1} + ${step.d2} + ${step.carryIn} = ${step.sum} → write ${step.digitOut}${step.carryOut ? `, carry ${step.carryOut} left` : ", no carry"}`,
      );
    }
    return t(
      `คำตอบ: ${step.answer} · ตัวทด ${step.carryCount} ครั้งใน ${step.totalColumns} หลัก`,
      `Answer: ${step.answer} · ${step.carryCount} carries across ${step.totalColumns} columns`,
    );
  }

  function stepMath(step) {
    if (step.kind === "intro") {
      return `num1 = ${step.num1}\nnum2 = ${step.num2}\ntotalColumns = ${steps[0].totalColumns}\ncarry = 0\nresult =`;
    }
    if (step.kind === "step") {
      return `place ${step.place}\n${step.d1} + ${step.d2} + ${step.carryIn} = ${step.sum}\nwrite ${step.digitOut}\ncarry ${step.carryOut}\npartial ${step.partialResult}`;
    }
    return `answer = ${step.answer}\ncarryCount = ${step.carryCount}\ntotalColumns = ${step.totalColumns}`;
  }

  function placeLabel(place) {
    if (place === 0) return t("หลักหน่วย", "ones");
    if (place === 1) return t("หลักสิบ", "tens");
    if (place === 2) return t("หลักร้อย", "hundreds");
    return `${place + 1} ${t("หลัก", "places")}`;
  }

  function legendItem(className, label) {
    const item = element("span", "as-legend-item");
    item.append(element("span", `as-legend-swatch ${className}`), document.createTextNode(label));
    return item;
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) return;
    clearFeedback(shell);
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) finishRun();
    else setStatus(shell, t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`));
  }

  function toggleAuto() {
    if (autoRunning) {
      stopAuto();
      render();
      setStatus(
        shell,
        t(
          `หยุดการเล่นอัตโนมัติ — ขั้น ${stepIndex + 1} / ${steps.length}`,
          `Auto-play paused — step ${stepIndex + 1} / ${steps.length}`,
        ),
      );
      return;
    }
    if (stepIndex === steps.length - 1) return;
    clearFeedback(shell);
    setStatus(shell, t("กำลังเล่นอัตโนมัติ…", "Auto-playing…"));
    autoRunning = true;
    autoTimer = window.setInterval(autoTick, AUTO_DELAY_MS);
    render();
    autoTick();
  }

  function autoTick() {
    if (!autoRunning) return;
    if (stepIndex >= steps.length - 1) {
      stopAuto();
      finishRun();
      return;
    }
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) {
      stopAuto();
      finishRun();
      return;
    }
    setStatus(
      shell,
      t(
        `กำลังเล่นอัตโนมัติ — ขั้น ${stepIndex + 1} / ${steps.length}`,
        `Auto-playing — step ${stepIndex + 1} / ${steps.length}`,
      ),
    );
  }

  function finishRun() {
    stopAuto();
    render();
    const step = steps[stepIndex];
    const message = t(
      `คำตอบ: ${step.answer} · ตัวทด ${step.carryCount} ครั้ง`,
      `Answer: ${step.answer} · ${step.carryCount} carries`,
    );
    showFeedback(shell, "success", message);
    setStatus(shell, message, "success");
  }

  function restart() {
    stopAuto();
    clearFeedback(shell);
    stepIndex = 0;
    render();
    setStatus(shell, t("เริ่มใหม่ที่ขั้นแรก", "Restarted at the first step"));
  }

  function applySettings() {
    stopAuto();
    const first = validateNumberString(aField.input.value);
    const second = validateNumberString(bField.input.value);
    if (!first.ok || !second.ok) {
      const message = t(
        `ใส่จำนวนเต็มไม่ติดลบ 1–${MAX_LENGTH} หลักให้ทั้งสองค่า`,
        `Enter nonnegative integers with 1–${MAX_LENGTH} digits for both values`,
      );
      aField.input.setCustomValidity(message);
      bField.input.setCustomValidity(message);
      aField.input.reportValidity();
      bField.input.reportValidity();
      aField.input.value = params.num1;
      bField.input.value = params.num2;
      aField.input.setCustomValidity("");
      bField.input.setCustomValidity("");
      setStatus(
        shell,
        t(
          `ค่าไม่ถูกต้อง — คงเลขเดิม ${params.num1} + ${params.num2} เดิม`,
          `Invalid input — keeping ${params.num1} + ${params.num2}`,
        ),
        "error",
      );
      return;
    }

    params = { num1: first.value, num2: second.value };
    aField.input.value = params.num1;
    bField.input.value = params.num2;
    steps = buildAddStringsSteps(params.num1, params.num2);
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t(`ใช้ ${params.num1} + ${params.num2}`, `Using ${params.num1} + ${params.num2}`),
    );
  }

  function randomize() {
    stopAuto();
    const next = randomizeAddStringsParams();
    params = { num1: next.num1, num2: next.num2 };
    aField.input.value = params.num1;
    bField.input.value = params.num2;
    steps = buildAddStringsSteps(params.num1, params.num2);
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t(`สุ่มพารามิเตอร์: ${params.num1} + ${params.num2}`, `Randomized: ${params.num1} + ${params.num2}`),
    );
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoRunning = false;
  }
}