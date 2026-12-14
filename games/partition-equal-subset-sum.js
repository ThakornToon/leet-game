import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import {
  MAX_VALUE,
  MAX_VALUES,
  MIN_VALUE,
  MIN_VALUES,
  buildFocusView,
  buildPartitionSteps,
  computeTable,
  generateRandomValues,
  parseValues,
} from "./partition-equal-subset-sum-core.js?v=2";

const DEFAULT_VALUES = [3, 5, 6, 7, 9];
const AUTO_DELAY_MS = 750;

function invalidMessage(error) {
  switch (error) {
    case "tooMany":
      return t(`ใส่ไม่เกิน ${MAX_VALUES} ตัว`, `Enter at most ${MAX_VALUES} values.`);
    case "notInteger":
      return t("ใช้เฉพาะจำนวนเต็มบวกเท่านั้น", "Use positive whole numbers only.");
    case "outOfRange":
      return t(`แต่ละตัวต้องอยู่ระหว่าง ${MIN_VALUE} และ ${MAX_VALUE}`, `Each value must be between ${MIN_VALUE} and ${MAX_VALUE}.`);
    case "tooFew":
    case "empty":
    default:
      return t(`ใส่อย่างน้อย 2 ตัว (ไม่เกิน ${MAX_VALUES} ตัว)`, `Enter at least 2 values (at most ${MAX_VALUES}).`);
  }
}

function joinValues(values, indices) {
  return indices.map((index) => values[index]).join(" + ");
}

function formatSumList(sums, limit = 8) {
  if (sums.length <= limit) return sums.join(", ");
  return `${sums.slice(0, limit).join(", ")} … (+${sums.length - limit})`;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("แบ่งเทียบผลรวมสองเท่า", "Partition Equal Subset Sum"),
    description: t(
      "ดู DP แบบ 1 มิติ: แต่ละตัวเลขจะเพิ่มผลรวมที่ทำได้ และสุดท้ายเช็กว่าเป้าหมาย (ผลรวม/2) ถึงหรือไม่",
      "Watch a 1D reachable-sum DP grow one number at a time, then check whether half the total is reachable.",
    ),
  });

  let values = [...DEFAULT_VALUES];
  let steps = buildPartitionSteps(values);
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;
  let countLimit = 5;
  let maxValueLimit = 9;
  let focusView = true;

  const valuesField = labelledInput(
    t("รายการตัวเลข (2–8 ตัว, 1–12)", "Numbers (2–8 values, 1–12)"),
    { value: values.join(", "), placeholder: "3, 5, 6, 7, 9" },
  );
  const inputHint = element(
    "p",
    "module-side-description pes-hint",
    t(
      "ใส่จำนวนเต็มบวก 1–12 ตามด้วย comma หรือช่องว่าง และกดใช้รายการนี้เพื่อเริ่มใหม่",
      "Enter whole numbers from 1 to 12 separated by commas or spaces, then apply this list.",
    ),
  );
  const applyArrayButton = actionButton(t("ใช้รายการนี้", "Use this list"), applyCustom, "button-outline");

  const setupSummary = element("div", "pes-setup");
  const arrayTiles = element("div", "pes-array");
  arrayTiles.setAttribute("role", "list");
  const setupMeta = element("p", "pes-meta", "");
  setupSummary.append(arrayTiles, setupMeta);

  const stepCard = element("section", "pes-step-card");
  const kicker = element("p", "pes-kicker");
  const title = element("h3", "pes-title");
  const body = element("p", "pes-body");
  const math = element("pre", "pes-math");
  stepCard.append(kicker, title, body, math);

  const sumsSection = element("section", "pes-panel");
  const sumsLabel = element("p", "pes-panel-label", t("ผลรวมที่ทำได้", "Reachable sums"));
  const sumsHint = element(
    "p",
    "pes-panel-note",
    t("สีเขียว = ทำได้ · สีหลวม = ยังไม่ทำได้ · เส้นขอบฟ้า = เป้าหมาย", "Green = reachable · faded = not reachable yet · blue outline = target"),
  );
  const sumsChips = element("div", "pes-sums");
  sumsChips.setAttribute("role", "list");
  const newSumsLine = element("p", "pes-new-sums", "");
  sumsSection.append(sumsLabel, sumsHint, sumsChips, newSumsLine);

  const derivationSection = element("section", "pes-panel");
  const derivationLabel = element("p", "pes-panel-label", t("ขั้นนี้อธิบาย", "How this step works"));
  const derivationHint = element(
    "p",
    "pes-panel-note",
    t("ดูว่าผลรวมใหม่เกิดจากผลรวมเดิม + ค่าใหม่", "See how each new sum is an earlier sum plus the new value"),
  );
  const derivationBody = element("div", "pes-derivation-body");
  derivationSection.append(derivationLabel, derivationHint, derivationBody);

  const tableSection = element("section", "pes-panel");
  const tableLabel = element("p", "pes-panel-label", t("ตาราง DP", "DP table"));
  const tableHint = element(
    "p",
    "pes-panel-note",
    t("แถว s = ผลรวม · คอลัมน์ = ตัวเลขที่เพิ่มทีละตัว (1..n) · คอลัมน์เหลือง = กำลังเพิ่ม · แถวส้ม = เป้าหมาย", "Rows = s (sum) · columns = each value added (1..n) · orange column = current value · amber row = target"),
  );
  const tableLegend = element("div", "pes-table-legend");
  const legendItem = (swatchClass, labelTh, labelEn) => {
    const item = element("span", "pes-legend-item");
    item.append(element("span", `pes-legend-swatch ${swatchClass}`));
    item.append(document.createTextNode(t(labelTh, labelEn)));
    return item;
  };
  tableLegend.append(
    legendItem("is-on", "ทำได้", "reachable"),
    legendItem("", "ยังไม่ทำได้", "not reachable"),
    legendItem("is-new", "คอลัมน์กำลังเพิ่ม", "current column"),
    legendItem("is-key", "เซล/แถวเป้าหมาย", "target cell/row"),
    legendItem("is-path", "เส้นทางคำตอบ", "answer path"),
  );
  const tableToggle = actionButton(t("ดูทั้งตาราง", "Show full table"), () => {
    focusView = !focusView;
    render();
  }, "button-outline");
  const tableToolbar = element("div", "pes-table-toolbar");
  tableToolbar.append(tableLabel, tableToggle);
  const tableScroll = element("div", "pes-table-scroll");
  const table = element("div", "pes-table");
  table.setAttribute("role", "grid");
  table.setAttribute("aria-label", t("ตาราง DP ผลรวมที่ทำได้", "Reachable-sum DP table"));
  tableScroll.append(table);
  tableSection.append(tableToolbar, tableHint, tableLegend, tableScroll);

  const answerPanel = element("section", "pes-answer-panel");
  const answerBody = element("div", "pes-answer-body");
  answerPanel.append(answerBody);
  answerPanel.hidden = true;

  shell.board.append(
    valuesField.label,
    applyArrayButton,
    inputHint,
    setupSummary,
    stepCard,
    sumsSection,
    derivationSection,
    tableSection,
    answerPanel,
  );

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  shell.actions.append(nextButton, autoButton, randomButton, restartButton);
  shell.main.insertBefore(shell.actions, shell.board);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("DP ของผลรวมที่ทำได้", "Reachable-sum DP"),
    t(
      "dp[s] บอกว่าใช้ตัวเลขที่ผ่านมาหลายตัวรวมได้เป็น s หรือไม่ การเพิ่มตัวเลข x ทำให้ s ทำได้หาก s−x ทำได้ก่อนหน้านี้",
      "dp[s] says whether the numbers so far can make sum s. Adding x makes s reachable when s−x was reachable before.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมเร็วขึ้น", "Why it is faster"),
    "",
    [
      [t("DP พร้อมเป้าหมาย", "Bounded DP"), "O(n × target)", t("n ตัว × ผลรวมสูงสุด target", "n values × the target sum")],
      [t("สำรวจทุกชุดย่อย", "All subsets"), t("O(2ⁿ)", "O(2ⁿ)"), t("ลองทุกชุดย่อยอาจเสียเวลามาก", "Trying every subset can be much slower")],
      [t("พื้นที่", "Space"), t("O(target)", "O(target)"), t("เก็บเฉพาะแถวผลรวมล่าสุด", "Only the reachable-sum row is needed")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("จำนวนค่าและค่าสูงสุด", "Value count and maximum"),
  );
  const countField = labelledInput(t(`จำนวนค่า (${MIN_VALUES}–${MAX_VALUES})`, `Number of values (${MIN_VALUES}–${MAX_VALUES})`), {
    type: "number",
    value: String(countLimit),
    min: MIN_VALUES,
    max: MAX_VALUES,
    step: 1,
  });
  const maxValueField = labelledInput(t(`ค่าสูงสุด (2–${MAX_VALUE})`, `Maximum value (2–${MAX_VALUE})`), {
    type: "number",
    value: String(maxValueLimit),
    min: 2,
    max: MAX_VALUE,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "การสุ่มจะสร้างตามช่องนี้และปรับให้ผลรวมเป็นคู่ เพื่อการแบ่งเท่ากันมีความหมาย",
      "Random uses these settings and adjusts the total to be even so an equal split is meaningful.",
    ),
  );
  const applyRandomButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    applyRandomized,
    "button-outline",
  );
  settings.append(countField.label, maxValueField.label, settingsHint, applyRandomButton);

  render();

  function nextStep() {
    if (steps[stepIndex].kind === "done") return;
    stopAuto();
    stepIndex += 1;
    render();
  }

  function toggleAuto() {
    if (steps[stepIndex].kind === "done") return;
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    autoRunning = true;
    autoButton.textContent = t("หยุดการเล่นอัตโนมัติ", "Stop auto play");
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (steps[stepIndex].kind === "done") stopAuto();
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoRunning = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function resetProgress(notice = "") {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, notice || defaultStatus());
  }

  function loadValues(nextValues, notice) {
    values = [...nextValues];
    steps = buildPartitionSteps(values);
    resetProgress(notice);
  }

  function applyCustom() {
    const parsed = parseValues(valuesField.input.value);
    if (!parsed.ok) {
      valuesField.input.setCustomValidity(invalidMessage(parsed.error));
      valuesField.input.reportValidity();
      setStatus(shell, invalidMessage(parsed.error), "error");
      return;
    }
    valuesField.input.setCustomValidity("");
    loadValues(parsed.values, t("สร้างใหม่จากรายการที่กำหนด", "Built from the given numbers."));
  }

  function applyRandomized() {
    const nextCount = countField.input.valueAsNumber;
    const nextMax = maxValueField.input.valueAsNumber;
    const countValid = Number.isInteger(nextCount) && nextCount >= MIN_VALUES && nextCount <= MAX_VALUES;
    const maxValid = Number.isInteger(nextMax) && nextMax >= 2 && nextMax <= MAX_VALUE;
    countField.input.setCustomValidity(
      countValid ? "" : t(`ใส่จำนวนค่า ${MIN_VALUES}–${MAX_VALUES}`, `Enter a count from ${MIN_VALUES} to ${MAX_VALUES}.`),
    );
    maxValueField.input.setCustomValidity(
      maxValid ? "" : t(`ใส่ค่าสูงสุด 2–${MAX_VALUE}`, `Enter a maximum value from 2 to ${MAX_VALUE}.`),
    );
    if (!countField.input.reportValidity() || !maxValueField.input.reportValidity()) return;

    countLimit = nextCount;
    maxValueLimit = nextMax;
    const nextValues = generateRandomValues(nextCount, nextMax);
    valuesField.input.value = nextValues.join(", ");
    loadValues(nextValues, t("สุ่มพารามิเตอร์ใหม่", "New random parameters."));
  }

  function randomize() {
    applyRandomized();
  }

  function restart() {
    resetProgress(t("เริ่มใหม่บนรายการเดิม", "Restarted the same numbers."));
  }

  function defaultStatus() {
    const step = steps[0];
    return step.total % 2 === 1
      ? t("ผลรวมรวมเป็นคี่ จึงไม่แบ่งเท่ากันได้", "The total is odd, so an equal split is impossible.")
      : t(`เริ่มจากผลรวม 0 เป้าหมาย ${steps[0].target}`, `Start at sum 0 with target ${steps[0].target}.`);
  }

  function updateTableChrome(step) {
    const focusItem = focusView && step.kind === "item";
    tableLabel.textContent = focusItem
      ? t("ตาราง DP · โฟกัส", "DP table · focus")
      : t("ตาราง DP · ทั้งตาราง", "DP table · full");
    tableHint.textContent = focusItem
      ? (step.index > 0
          ? t(
              `โฟกัส: ก่อน (จาง) → หลัง (เหลือง) สำหรับค่า ${step.value} · แถวส้ม = เป้าหมาย`,
              `Focus: before (faded) → after (yellow) for value ${step.value} · amber row = target`,
            )
          : t(
              `เริ่มจากผลรวม 0 → หลัง (เหลือง) สำหรับค่า ${step.value} · แถวส้ม = เป้าหมาย`,
              `Start from sum 0 → after (yellow) for value ${step.value} · amber row = target`,
            ))
      : t(
          "แถว s = ผลรวม · คอลัมน์ = ตัวเลขที่เพิ่มทีละตัว (1..n) · คอลัมน์เหลือง = กำลังเพิ่ม · แถวส้ม = เป้าหมาย",
          "Rows = s (sum) · columns = each value added (1..n) · orange column = current value · amber row = target",
        );
    tableToggle.disabled = step.kind !== "item";
    tableToggle.textContent = step.kind === "item"
      ? (focusView ? t("ดูทั้งตาราง", "Show full table") : t("โฟกัส", "Focus"))
      : t("ทั้งตาราง", "Full table");
    if (focusItem) {
      const legendItems = [
        legendItem("is-on", "ทำได้", "reachable"),
        legendItem("", "ยังไม่ทำได้", "not reachable"),
      ];
      if (step.index > 0) legendItems.push(legendItem("is-dim", "ก่อน (จาง)", "before (faded)"));
      legendItems.push(
        legendItem("is-new", "หลัง / กำลังเพิ่ม", "after / current"),
        legendItem("is-key", "เป้าหมาย", "target"),
      );
      tableLegend.replaceChildren(...legendItems);
    } else {
      tableLegend.replaceChildren(
        legendItem("is-on", "ทำได้", "reachable"),
        legendItem("", "ยังไม่ทำได้", "not reachable"),
        legendItem("is-new", "คอลัมน์กำลังเพิ่ม", "current column"),
        legendItem("is-key", "เซล/แถวเป้าหมาย", "target cell/row"),
        legendItem("is-path", "เส้นทางคำตอบ", "answer path"),
      );
    }
  }

  function render() {
    if (steps.length === 0) return;
    const step = steps[stepIndex];
    const table = computeTable(values);

    nextButton.disabled = step.kind === "done";
    nextButton.textContent = step.kind === "done" ? t("จบ", "Done") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoRunning ? t("หยุดการเล่นอัตโนมัติ", "Stop auto play") : t("เล่นอัตโนมัติ", "Auto play");

    kicker.textContent = `${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length}`;
    title.textContent = stepTitle(step, table);
    body.textContent = stepBody(step, table);
    math.textContent = stepMath(step, table);

    arrayTiles.replaceChildren(
      ...values.map((value, index) => {
        const tile = element("div", "pes-value", String(value));
        tile.dataset.index = String(index);
        tile.setAttribute("role", "listitem");
        tile.setAttribute("aria-label", `${t("ตัวเลข", "number")} ${index + 1}: ${value}`);
        if (step.kind === "item" && step.index === index) tile.classList.add("is-current");
        if (step.kind === "done" && step.subsetIndices?.includes(index)) tile.classList.add("is-in-subset");
        if (step.kind === "done" && step.complementIndices?.includes(index)) tile.classList.add("is-complement");
        return tile;
      }),
    );

    const total = values.reduce((sum, value) => sum + value, 0);
    const target = Math.floor(total / 2);
    const badge = step.kind === "done"
      ? (step.answer ? t("แบ่งได้", "Split possible") : t("ไม่แบ่งเท่า", "No equal split"))
      : total % 2 === 1
        ? t("ผลรวมคี่", "Odd total")
        : t("กำลังคำนวณ", "In progress");
    setupMeta.replaceChildren(
      element("span", "pes-meta-text", t(`รวม ${total} · เป้าหมาย ${target}`, `Total ${total} · target ${target}`)),
      element("span", `pes-badge${step.answer === false ? " is-no" : ""}`, badge),
    );

    sumsChips.replaceChildren(...renderSums(step));
    newSumsLine.textContent = newSumsText(step);
    renderDerivation(step);

    updateTableChrome(step);
    renderTable(table, step);
    answerPanel.hidden = step.kind !== "done";
    if (step.kind === "done") {
      renderAnswer(step);
    } else {
      answerBody.replaceChildren();
    }

    if (step.kind === "done") {
      const message = step.answer
        ? t(`แบ่งเท่ากันได้: ${joinValues(values, step.subsetIndices)} = ${step.target}`, `Equal split possible: ${joinValues(values, step.subsetIndices)} = ${step.target}`)
        : step.reason === "oddTotal"
          ? t(`ผลรวม ${step.total} เป็นคี่ ไม่แบ่งเท่ากัน`, `The total ${step.total} is odd, so no equal split exists.`)
          : t(`ไม่พบชุดที่รวม ${step.target}`, `No subset sums to ${step.target}.`);
      setStatus(shell, message, step.answer ? "success" : "error");
      showFeedback(shell, step.answer ? "success" : "error", message);
    } else {
      clearFeedback(shell);
      setStatus(shell, stepStatus(step));
    }

    scrollTableTo(step);
    requestAnimationFrame(() => scrollTableTo(step));
  }

  function stepStatus(step) {
    if (step.kind === "intro") return defaultStatus();
    if (step.kind === "done") return "";
    return step.newSums.length === 0
      ? t(`เพิ่ม ${step.value}: ไม่มีผลรวมใหม่`, `Added ${step.value}: no new sums.`)
      : t(`เพิ่ม ${step.value}: ใหม่ ${step.newSums.length} ผลรวม`, `Added ${step.value}: ${step.newSums.length} new sums.`);
  }

  function stepTitle(step, table) {
    if (step.kind === "intro") {
      return step.total % 2 === 1
        ? t("ผลรวมรวมเป็นคี่", "The total is odd")
        : t(`เริ่มที่ผลรวม 0 · เป้าหมาย ${step.target}`, `Start at sum 0 · target ${step.target}`);
    }
    if (step.kind === "done") {
      return step.answer
        ? t(`แบ่งเท่ากันได้ · ${joinValues(values, step.subsetIndices)} = ${step.target}`, `Equal split possible · ${joinValues(values, step.subsetIndices)} = ${step.target}`)
        : step.reason === "oddTotal"
          ? t(`ไม่แบ่งเท่ากัน · ผลรวม ${step.total} เป็นคี่`, `No equal split · the total ${step.total} is odd`)
          : t(`ไม่แบ่งเท่ากัน · ไม่พบผลรวม ${step.target}`, `No equal split · no subset sums to ${step.target}`);
    }
    return t(`ตัวที่ ${step.index + 1}: ${step.value}`, `Value ${step.index + 1}: ${step.value}`);
  }

  function stepBody(step, table) {
    if (step.kind === "intro") {
      if (step.total % 2 === 1) {
        return t(
          `${values.join(" + ")} = ${step.total} ซึ่งเป็นคี่ แบ่งเป็นสองทีมเท่ากันไม่ได้ทันที`,
          `${values.join(" + ")} = ${step.total}, which is odd, so an equal split is impossible right away.`,
        );
      }
      return t(
        `ใช้ ${values.length} ตัวที่รวม ${step.total} เป้าหมายคือ ${step.total}/2 = ${step.target} เริ่มจากผลรวม 0 ที่ทำได้เสมอ`,
        `Using ${values.length} values that total ${step.total}, the target is ${step.total}/2 = ${step.target}. Start from sum 0, which is always reachable.`,
      );
    }
    if (step.kind === "done") {
      if (step.answer) {
        return t(
          `พบชุด ${joinValues(values, step.subsetIndices)} = ${step.target} อีกฝั่งเป็น ${joinValues(values, step.complementIndices)} = ${step.target}`,
          `Found ${joinValues(values, step.subsetIndices)} = ${step.target}; the other side is ${joinValues(values, step.complementIndices)} = ${step.target}.`,
        );
      }
      return step.reason === "oddTotal"
        ? t(`ผลรวม ${step.total} เป็นคี่ จึงไม่มีการแบ่งเท่ากัน`, `The total ${step.total} is odd, so no equal split exists.`)
        : t(`แม้ใช้ตัวเลขทั้งหมดแล้ว ยังไม่มีชุดไหนรวม ${step.target}`, `Even using every value, no subset sums to ${step.target}.`);
    }
    const newText = step.newSums.length
      ? t(`ใหม่: ${formatSumList(step.newSums)}`, `new: ${formatSumList(step.newSums)}`)
      : t("ไม่มีใหม่", "no new sums");
    return t(
      `ก่อนขั้นนี้มี ${step.before.length} ผลรวม เพิ่ม ${step.value} แล้วมี ${step.after.length} ผลรวม (${newText}) · เป้าหมาย ${step.target} ${step.targetReachable ? "ถึงแล้ว" : "ยังไม่ถึง"}`,
      `This step had ${step.before.length} reachable sums; adding ${step.value} gives ${step.after.length} (${newText}). Target ${step.target} ${step.targetReachable ? "is reachable" : "is not reachable yet"}.`,
    );
  }

  function stepMath(step, table) {
    if (step.kind === "intro") {
      return step.total % 2 === 1
        ? `total = ${step.total}\ntarget = floor(${step.total} / 2) = ${step.target}\nodd total → no equal split`
        : `total = ${step.total}\ntarget = ${step.total} / 2 = ${step.target}\ndp[0] = true`;
    }
    if (step.kind === "done") {
      return step.answer
        ? `${step.target} + ${step.target} = ${step.total}\nsubset: ${joinValues(values, step.subsetIndices)}`
        : `total = ${step.total}\ntarget = ${step.target}\n${step.reason === "oddTotal" ? "odd → impossible" : "target never reached"}`;
    }
    return `dp[s] = dp[s] OR dp[s - ${step.value}]\nnew sums: ${formatSumList(step.newSums)}\ntarget ${step.target}: ${step.targetReachable ? "yes" : "no"}`;
  }

  function renderSums(step) {
    const table = computeTable(values);
    const chips = [];
    for (let sum = 0; sum <= table.target; sum += 1) {
      const reachable = step.after.includes(sum);
      const isNew = step.kind === "item" && step.newSums.includes(sum);
      const chip = element("span", `pes-sum${reachable ? " is-reachable" : ""}${isNew ? " is-new" : ""}${sum === table.target ? " is-target" : ""}`, String(sum));
      chip.dataset.sum = String(sum);
      chip.setAttribute("role", "listitem");
      chips.push(chip);
    }
    return chips;
  }

  function newSumsText(step) {
    if (step.kind === "done") {
      return step.answer
        ? t(`ทีม 1: ${joinValues(values, step.subsetIndices)} · ทีม 2: ${joinValues(values, step.complementIndices)}`, `Team 1: ${joinValues(values, step.subsetIndices)} · Team 2: ${joinValues(values, step.complementIndices)}`)
        : step.reason === "oddTotal"
          ? t("ผลรวมรวมเป็นคี่", "The total is odd")
          : t(`ไม่พบชุดที่รวม ${step.target}`, `No subset sums to ${step.target}`);
    }
    if (step.kind === "item") {
      return step.newSums.length
        ? t(`ใหม่ในขั้นนี้: ${formatSumList(step.newSums)}`, `New in this step: ${formatSumList(step.newSums)}`)
        : t("ไม่มีผลรวมใหม่ในขั้นนี้", "No new sums in this step");
    }
    return t("เริ่มจากผลรวม 0", "Start from sum 0");
  }

  function renderDerivation(step) {
  if (step.kind === "intro") {
    derivationBody.replaceChildren(
      element("p", "pes-derivation-empty", t("เริ่มจาก dp[0] = true เท่านั้น — ผลรวม 0 ทำได้เสมอ", "Start with dp[0] = true: sum 0 is always reachable.")),
    );
    return;
  }
  if (step.kind === "done") {
    const message = step.answer
      ? t(`ขั้นสรุป: ${joinValues(values, step.subsetIndices)} = ${step.target} · อีกฝั่ง ${joinValues(values, step.complementIndices)} = ${step.target}`, `Conclusion: ${joinValues(values, step.subsetIndices)} = ${step.target}; the other side is ${joinValues(values, step.complementIndices)} = ${step.target}.`)
      : step.reason === "oddTotal"
        ? t(`ขั้นสรุป: ผลรวม ${step.total} เป็นคี่ จึงไม่มีการแบ่งเท่า`, `Conclusion: the total ${step.total} is odd, so no equal split exists.`)
        : t(`ขั้นสรุป: ไม่มีชุดไหนรวม ${step.target}`, `Conclusion: no subset sums to ${step.target}.`);
    derivationBody.replaceChildren(element("p", "pes-derivation-empty", message));
    return;
  }
  if (step.newSums.length === 0) {
    derivationBody.replaceChildren(
      element("p", "pes-derivation-empty", t(`ไม่มีผลรวมใหม่เมื่อเพิ่ม ${step.value} · เซตผลรวมไม่เปลี่ยน`, `Adding ${step.value} creates no new sums; the reachable set is unchanged.`)),
    );
    return;
  }
  const shown = step.newSums.slice(0, 6);
  const rows = shown.map((sum) => {
    const row = element("div", `pes-derivation-row${sum === step.target ? " is-target-row" : ""}`);
    const note = sum === step.target
      ? t(
          `${sum - step.value} ทำได้ก่อน → ${sum} ทำได้ · เป้าหมาย!`,
          `${sum - step.value} reachable before → ${sum} reachable · target!`,
        )
      : t(
          `${sum - step.value} ทำได้ก่อน → ${sum} ทำได้`,
          `${sum - step.value} reachable before → ${sum} reachable`,
        );
    row.append(
      element("span", "pes-derivation-eq", `${sum} = ${sum - step.value} + ${step.value}`),
      element("span", "pes-derivation-note", note),
    );
    return row;
  });
  if (step.newSums.length > shown.length) {
    const remaining = step.newSums.length - shown.length;
    rows.push(element("p", "pes-derivation-more", t(
      remaining === 1 ? "และอีก 1 ผลรวม" : `และอีก ${remaining} ผลรวม`,
      remaining === 1 ? "and 1 more sum" : `and ${remaining} more sums`,
    )));
  }
  rows.push(element("p", "pes-derivation-formula", t(`สูตร: dp[s] = dp[s] OR dp[s - ${step.value}]`, `Formula: dp[s] = dp[s] OR dp[s - ${step.value}]`)));
  derivationBody.replaceChildren(...rows);
}

function renderTable(tableData, step) {
  const focus = focusView && step.kind === "item" ? buildFocusView(tableData, step, values) : null;
  if (focus) {
    renderFocusTable(focus, step);
  } else {
    renderFullTable(tableData, step);
  }
}

function renderFocusTable(focus, step) {
  const { target, columns, newSums } = focus;
  table.style.setProperty("--pes-cols", `40px repeat(${columns.length}, 40px)`);
  table.setAttribute(
    "aria-label",
    t(`ตาราง DP โฟกัส: ก่อน/หลังสำหรับค่า ${step.value}`, `Focused DP table: before/after for value ${step.value}`),
  );

  const frag = document.createDocumentFragment();
  const head = document.createElement("div");
  head.className = "pes-table-row pes-table-head";
  head.setAttribute("role", "row");
  head.append(element("div", "pes-cell pes-corner", "s / v"));
  columns.forEach((column) => {
    const headCell = element("div", "pes-cell pes-head");
    headCell.setAttribute("role", "columnheader");
    headCell.setAttribute("aria-label", `${column.label}: ${column.index + 1}: ${column.value}`);
    headCell.append(
      element("span", "pes-head-index", column.label === "before" ? t("ก่อน", "before") : t("หลัง", "after")),
      element("span", "pes-head-value", String(column.value)),
    );
    if (column.label === "after") headCell.classList.add("is-current-col");
    else headCell.classList.add("is-dim");
    head.append(headCell);
  });
  frag.append(head);

  for (let sum = 0; sum <= target; sum += 1) {
    const row = document.createElement("div");
    row.className = "pes-table-row";
    row.dataset.sum = String(sum);
    row.setAttribute("role", "row");
    if (sum === target) row.classList.add("is-target-row");

    const label = element("div", "pes-cell pes-row-label", String(sum));
    label.setAttribute("role", "rowheader");
    label.setAttribute("aria-label", `s ${sum}`);
    row.append(label);

    columns.forEach((column) => {
      const on = column.reachable[sum] === true;
      const cell = element("div", `pes-cell${on ? " is-on" : ""}`, on ? "✓" : "—");
      cell.dataset.index = String(column.index);
      cell.dataset.sum = String(sum);
      cell.setAttribute("role", "gridcell");
      if (column.label === "after") {
        cell.classList.add("is-current-col");
        if (on && newSums.includes(sum)) cell.classList.add("is-new");
        if (sum === target) cell.classList.add("is-key");
      } else {
        cell.classList.add("is-dim");
      }
      row.append(cell);
    });
    frag.append(row);
  }

  table.replaceChildren(frag);
}

function renderFullTable(tableData, step) {
    const { target, rows } = tableData;
    const count = values.length;
    const path = step.kind === "done" ? pathCells(step) : null;
    table.style.setProperty("--pes-cols", `40px repeat(${count}, 40px)`);
    const frag = document.createDocumentFragment();

    const head = document.createElement("div");
    head.className = "pes-table-row pes-table-head";
    head.setAttribute("role", "row");
    const corner = element("div", "pes-cell pes-corner", "s / value");
    head.append(corner);
    values.forEach((value, index) => {
      const headCell = element("div", "pes-cell pes-head");
      headCell.setAttribute("role", "columnheader");
      headCell.setAttribute("aria-label", `${index + 1}: ${value}`);
      headCell.append(
        element("span", "pes-head-index", String(index + 1)),
        element("span", "pes-head-value", String(value)),
      );
      if (step.kind === "item" && step.index === index) headCell.classList.add("is-current-col");
      else if (step.kind === "item") headCell.classList.add("is-dim");
      if (step.kind === "done") headCell.classList.add("is-final-col");
      head.append(headCell);
    });
    frag.append(head);

    for (let sum = 0; sum <= target; sum += 1) {
      const row = document.createElement("div");
      row.className = "pes-table-row";
      row.dataset.sum = String(sum);
      row.setAttribute("role", "row");
      if (sum === target) row.classList.add("is-target-row");

      const label = element("div", "pes-cell pes-row-label", String(sum));
      label.setAttribute("role", "rowheader");
      label.setAttribute("aria-label", `s ${sum}`);
      row.append(label);

      for (let index = 0; index < count; index += 1) {
        const on = rows[index + 1][sum] === true;
        const cell = element("div", `pes-cell${on ? " is-on" : ""}`, on ? "✓" : "—");
        cell.dataset.index = String(index);
        cell.dataset.sum = String(sum);
        cell.setAttribute("role", "gridcell");
        if (step.kind === "item") {
          if (index === step.index) cell.classList.add("is-current-col");
          else if (sum !== target) cell.classList.add("is-dim");
        }
        if (step.kind === "item" && on && !rows[index][sum] && step.newSums.includes(sum)) cell.classList.add("is-new");
        if (step.kind === "item" && index === step.index && sum === target) cell.classList.add("is-key");
        if (step.kind === "done") {
          if (sum === target && index === count - 1) cell.classList.add("is-answer");
          if (path?.has(`${index}:${sum}`)) cell.classList.add("is-path");
        }
        row.append(cell);
      }
      frag.append(row);
    }

    table.replaceChildren(frag);
  }

  function pathCells(step) {
    const cells = new Set();
    if (!step.subsetIndices) return cells;
    let running = 0;
    for (const index of step.subsetIndices) {
      running += values[index];
      cells.add(`${index}:${running}`);
    }
    return cells;
  }

  function renderAnswer(step) {
    const fragment = document.createDocumentFragment();
    const heading = element("h3", "pes-answer-title", step.answer ? t("คำตอบ: แบ่งเท่ากันได้", "Answer: equal split possible") : t("คำตอบ: ไม่แบ่งเท่า", "Answer: no equal split"));
    fragment.append(heading);

    if (step.answer) {
      const team1 = element("div", "pes-team");
      team1.append(element("span", "pes-team-label", t("ทีม 1", "Team 1")));
      team1.append(element("strong", "", joinValues(values, step.subsetIndices)));
      team1.append(element("span", "pes-team-sum", `= ${step.target}`));
      const team2 = element("div", "pes-team");
      team2.append(element("span", "pes-team-label", t("ทีม 2", "Team 2")));
      team2.append(element("strong", "", joinValues(values, step.complementIndices)));
      team2.append(element("span", "pes-team-sum", `= ${step.target}`));
      fragment.append(team1, team2);
    } else if (step.reason === "oddTotal") {
      const message = t(
        "ผลรวมรวม " + step.total + " เป็นคี่ จึงแบ่งเป็นสองทีมเท่ากันไม่ได้",
        "The total " + step.total + " is odd, so the values cannot be split into two equal teams.",
      );
      fragment.append(element("p", "pes-answer-text", message));
    } else {
      const message = t(
        "แม้ใช้ตัวเลขทุกตัวแล้ว ยังไม่มีชุดไหนรวม " + step.target,
        "Even using every value, no subset sums to " + step.target + ".",
      );
      fragment.append(element("p", "pes-answer-text", message));
    }

    answerBody.replaceChildren(fragment);
  }

  function scrollTableTo(step) {
    if (step.kind !== "item") return;
    const row = table.querySelector(`.pes-table-row[data-sum="${step.target}"]`);
    const column = table.querySelector(`.pes-cell[data-index="${step.index}"]`);
    if (!row && !column) return;
    const box = tableScroll.getBoundingClientRect();
    if (row) {
      const rowRect = row.getBoundingClientRect();
      if (rowRect.top < box.top + 4 || rowRect.bottom > box.bottom - 4) {
        tableScroll.scrollTop += rowRect.top - box.top - 6;
      }
    }
    if (column) {
      const columnRect = column.getBoundingClientRect();
      if (columnRect.left < box.left + 4 || columnRect.right > box.right - 4) {
        tableScroll.scrollLeft += columnRect.left - box.left - (box.width - columnRect.width) / 2;
      }
    }
  }
}