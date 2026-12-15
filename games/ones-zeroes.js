import {
  MAX_BUDGET,
  MAX_LENGTH,
  MAX_STRINGS,
  buildSteps,
  randomizeInstance,
} from "./ones-zeroes-core.js?v=480";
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
} from "./shared.js";

const AUTO_DELAY_MS = 1400;
const DEFAULT_LIMITS = Object.freeze({ maxM: 6, maxN: 5, maxStrings: 6, maxLength: 6 });

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Ones and Zeroes", "Ones and Zeroes"),
    description: t(
      "เลือกสตริง 0/1 ให้ได้มากที่สุดโดยงบศูนย์/หนึ่งไม่เกินที่กำหนด แล้วดู DP ตาราง 2 มิติทีละสตริง",
      "Pick the maximum number of binary strings within zero/one budgets, then follow a 2D DP table string by string.",
    ),
  });

  let limits = { ...DEFAULT_LIMITS };
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const instanceLabel = element("p", "oz-instance");

  const stringSection = element("section", "oz-panel");
  const stringLabel = element("p", "oz-panel-label", t("สตริงที่มี", "Strings"));
  const stringHint = element(
    "p",
    "oz-panel-note",
    t("แต่ละการ์ดแสดงค่าสตริงและจำนวนศูนย์/หนึ่ง; สีเขียวคือสตริงที่ถูกเลือกในคำตอบ", "Each card shows the string and its zero/one counts; green marks the selected strings in the answer."),
  );
  const stringTiles = element("div", "oz-strings");
  stringTiles.setAttribute("role", "list");
  stringSection.append(stringLabel, stringHint, stringTiles);

  const stepCard = element("section", "oz-step-card");
  const kicker = element("p", "oz-kicker");
  const title = element("h3", "oz-title");
  const body = element("p", "oz-body");
  const math = element("pre", "oz-math");
  stepCard.append(kicker, title, body, math);

  const tableSection = element("section", "oz-panel");
  const tableLabel = element("p", "oz-panel-label", t("ตาราง DP", "DP table"));
  const tableHint = element(
    "p",
    "oz-panel-note",
    t("แถวคืองบศูนย์ 0..m คอลัมน์คืองบหนึ่ง 0..n และค่าในเซลคือจำนวนสตริงสูงสุด เซลส้มคือพื้นที่ที่สตริงปัจจุบันกระทบ และเซลเหลืองคือเซลที่ดีขึ้น", "Rows are the zero budget 0..m, columns are the one budget 0..n, and each cell holds the maximum number of strings. Orange is the region the current string affects and yellow marks cells that improve."),
  );
  const tableLegend = element("div", "oz-table-legend");
  const tableScroll = element("div", "oz-table-scroll");
  const table = element("div", "oz-table");
  table.setAttribute("role", "grid");
  table.setAttribute("aria-label", t("ตาราง DP จำนวนสตริง", "Ones and Zeroes DP table"));
  tableScroll.append(table);
  tableSection.append(tableLabel, tableHint, tableLegend, tableScroll);

  const metrics = element("div", "oz-metrics");

  const answerPanel = element("section", "oz-answer-panel");
  const answerBody = element("div", "oz-answer-body");
  answerPanel.append(answerBody);
  answerPanel.hidden = true;

  shell.board.append(instanceLabel, stringSection, stepCard, tableSection, metrics, answerPanel);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-secondary");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("DP บนงบศูนย์และหนึ่ง", "2D DP over zero/one budgets"),
    t(
      "dp[i][j] คือจำนวนสตริงสูงสุดที่เลือกได้โดยใช้ศูนย์ไม่เกิน i และหนึ่งไม่เกิน j เริ่มจาก 0 สำหรับแต่ละสตริง (z,o) อัปเดตจาก i=m ลงมา j=n ลงมา: dp[i][j] = max(dp[i][j], dp[i-z][j-o]+1) การวนลงมาจำเป็นเพื่อไม่ให้ใช้สตริงตัวเดิมซ้ำ สุดท้าย reconstruct ย้อนกลับจากเซล (m,n) เพื่อเลือกสตริงที่ได้",
      "dp[i][j] is the maximum number of strings using at most i zeros and j ones. Start at zero; for each string (z,o) update i from m down and j from n down with dp[i][j] = max(dp[i][j], dp[i-z][j-o]+1). The downward loop prevents reusing the string. Reconstruct backwards from (m,n) to recover the selection.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไม DP ช่วย", "Why DP helps"),
    "",
    [
      [t("DP 2 มิติ", "2D DP"), "O(k·m·n)", t("k สตริง × งบศูนย์ × งบหนึ่ง", "k strings × zero budget × one budget")],
      [t("สำรวจทุกชุดย่อย", "All subsets"), "O(2^k · k)", t("จำนวนชุดย่อยเพิ่มเร็วมาก", "the subset count grows exponentially")],
      [t("Greedy ตามความหนาแน่น", "Density greedy"), t("ไม่รับประกัน", "not optimal"), t("2D knapsack ไม่แก้ด้วยลำดับเดียว", "2D knapsack is not solved by one ordering")],
      [t("พื้นที่", "Space"), "O(m·n)", t("ตารางล่าสุด; เกมเก็บ snapshot ทุกขั้นเพื่อแสดง trace", "latest table; the game keeps snapshots for the trace")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("เพดานตัวอย่าง", "Instance ceilings"),
  );
  const maxMField = labelledInput(
    t(`งบศูนย์สูงสุด (1–${MAX_BUDGET})`, `Max zero budget (1–${MAX_BUDGET})`),
    { type: "number", value: String(limits.maxM), min: 1, max: MAX_BUDGET, step: 1 },
  );
  const maxNField = labelledInput(
    t(`งบหนึ่งสูงสุด (1–${MAX_BUDGET})`, `Max one budget (1–${MAX_BUDGET})`),
    { type: "number", value: String(limits.maxN), min: 1, max: MAX_BUDGET, step: 1 },
  );
  const maxStringsField = labelledInput(
    t(`จำนวนสตริงสูงสุด (1–${MAX_STRINGS})`, `Max strings (1–${MAX_STRINGS})`),
    { type: "number", value: String(limits.maxStrings), min: 1, max: MAX_STRINGS, step: 1 },
  );
  const maxLengthField = labelledInput(
    t(`ความยาวสตริงสูงสุด (1–${MAX_LENGTH})`, `Max string length (1–${MAX_LENGTH})`),
    { type: "number", value: String(limits.maxLength), min: 1, max: MAX_LENGTH, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้คือเพดาน การสุ่มจะเลือกค่าไม่เกินเพดานและลองใหม่จนได้ตัวอย่างที่ตัดสินใจได้จริง (ถ้าเป็นไปได้)",
      "These are ceilings; random picks within them and retries for a nontrivial choice when possible.",
    ),
  );
  const applyLimitsButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply ceilings and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(
    maxMField.label,
    maxNField.label,
    maxStringsField.label,
    maxLengthField.label,
    settingsHint,
    applyLimitsButton,
  );
  for (const field of [maxMField, maxNField, maxStringsField, maxLengthField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }

  loadInstance(randomizeInstance(limits), t("เริ่มต้นด้วยตัวอย่างใหม่", "Starting from a new random instance."));

  function nextStep() {
    if (!steps.length || steps[stepIndex].kind === "done") return;
    stopAuto();
    stepIndex += 1;
    render();
    const step = steps[stepIndex];
    if (step.kind === "done") finishDone();
    else setStatus(shell, statusFor(step));
  }

  function previousStep() {
    if (stepIndex === 0) return;
    stopAuto();
    stepIndex -= 1;
    clearFeedback(shell);
    render();
    setStatus(shell, steps[stepIndex].kind === "intro" ? defaultStatus() : statusFor(steps[stepIndex]));
  }

  function jumpToResult() {
    if (!steps.length || stepIndex === steps.length - 1) return;
    stopAuto();
    stepIndex = steps.length - 1;
    clearFeedback(shell);
    render();
    finishDone();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, defaultStatus());
  }

  function toggleAuto() {
    if (!steps.length || steps[stepIndex].kind === "done") return;
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    autoRunning = true;
    autoButton.textContent = t("หยุดการเล่น", "Stop auto play");
    autoTimer = window.setInterval(() => {
      if (steps[stepIndex].kind === "done") {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (steps[stepIndex].kind === "done") {
        stopAuto();
        finishDone();
      }
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) window.clearInterval(autoTimer);
    autoTimer = null;
    autoRunning = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function finishDone() {
    const step = steps[stepIndex];
    setStatus(shell, t("หาผลลัพธ์แล้ว", "Result ready"), "success");
    showFeedback(
      shell,
      "success",
      t(
        `คำตอบคือ ${step.answer} สตริง · ใช้ศูนย์ ${step.usedZeros}/${step.m} และหนึ่ง ${step.usedOnes}/${step.n}`,
        `The answer is ${step.answer} strings · ${step.usedZeros}/${step.m} zeros and ${step.usedOnes}/${step.n} ones.`,
      ),
    );
  }

  function defaultStatus() {
    const step = steps[0];
    return t(
      `m=${step.m} · n=${step.n} · ${step.items.length} สตริง กดขั้นถัดไปเพื่อดู DP`,
      `m=${step.m} · n=${step.n} · ${step.items.length} strings; press next to walk the DP.`,
    );
  }

  function statusFor(step) {
    if (step.kind === "intro") return defaultStatus();
    if (step.kind === "item") {
      return t(
        `อ่านสตริง ${step.index + 1} (${step.item.value}) · ค่าสูงสุด (m,n) = ${step.answerAfter}`,
        `Considering string ${step.index + 1} (${step.item.value}) · best at (m,n) = ${step.answerAfter}`,
      );
    }
    return t("ขั้น ${stepIndex + 1} จาก ${steps.length}", `Step ${stepIndex + 1} of ${steps.length}`);
  }

  function applyLimits() {
    const next = {
      maxM: maxMField.input.valueAsNumber,
      maxN: maxNField.input.valueAsNumber,
      maxStrings: maxStringsField.input.valueAsNumber,
      maxLength: maxLengthField.input.valueAsNumber,
    };
    const valid = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
    maxMField.input.setCustomValidity(
      valid(next.maxM, 1, MAX_BUDGET) ? "" : t(`ใส่เพดานศูนย์ 1–${MAX_BUDGET}`, `Enter a zero-budget ceiling from 1 to ${MAX_BUDGET}.`),
    );
    maxNField.input.setCustomValidity(
      valid(next.maxN, 1, MAX_BUDGET) ? "" : t(`ใส่เพดานหนึ่ง 1–${MAX_BUDGET}`, `Enter a one-budget ceiling from 1 to ${MAX_BUDGET}.`),
    );
    maxStringsField.input.setCustomValidity(
      valid(next.maxStrings, 1, MAX_STRINGS) ? "" : t(`ใส่จำนวนสตริง 1–${MAX_STRINGS}`, `Enter a string-count ceiling from 1 to ${MAX_STRINGS}.`),
    );
    maxLengthField.input.setCustomValidity(
      valid(next.maxLength, 1, MAX_LENGTH) ? "" : t(`ใส่ความยาว 1–${MAX_LENGTH}`, `Enter a string-length ceiling from 1 to ${MAX_LENGTH}.`),
    );
    const fields = [maxMField.input, maxNField.input, maxStringsField.input, maxLengthField.input];
    if (!fields.every((field) => field.reportValidity())) return;
    limits = next;
    randomize(t("ใช้เพดานใหม่และสร้างตัวอย่าง", "New ceilings applied and a new instance generated."));
  }

  function randomize(notice) {
    const next = randomizeInstance(limits);
    loadInstance(next, notice ?? t("สุ่มพารามิเตอร์ใหม่", "New random parameters."));
  }

  function loadInstance(nextInstance, notice) {
    steps = buildSteps(nextInstance);
    stepIndex = 0;
    stopAuto();
    clearFeedback(shell);
    render();
    setStatus(shell, notice || defaultStatus());
  }

  function render() {
    if (!steps.length) return;
    const step = steps[stepIndex];
    instanceLabel.textContent = t(
      `ตัวอย่าง: m=${step.m} · n=${step.n} · สตริง ${step.items.length} · เพดาน ${limits.maxM}/${limits.maxN}/${limits.maxStrings}/${limits.maxLength}`,
      `Instance: m=${step.m} · n=${step.n} · strings=${step.items.length} · ceilings ${limits.maxM}/${limits.maxN}/${limits.maxStrings}/${limits.maxLength}`,
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = step.kind === "done";
    nextButton.textContent = step.kind === "done"
      ? t("เสร็จสิ้น", "Done")
      : stepIndex === 0
        ? t("เริ่ม", "Start")
        : t("ขั้นถัดไป", "Next step");
    autoButton.disabled = step.kind === "done";
    resultButton.disabled = stepIndex === steps.length - 1;
    autoButton.textContent = autoRunning ? t("หยุดการเล่น", "Stop auto play") : t("เล่นอัตโนมัติ", "Auto play");

    const copy = stepCopy(step);
    kicker.textContent = t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    title.textContent = copy.title;
    body.textContent = copy.text;
    math.textContent = copy.math ?? "";
    math.hidden = !copy.math;

    renderStrings(step);
    renderTable(step);
    renderMetrics(step);
    renderAnswer(step);
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        title: t("เริ่มจากตาราง DP ที่เป็นศูนย์ทุกเซลล์", "Start with an empty DP table"),
        text: t(
          `มีงบศูนย์ ${step.m} หนึ่ง ${step.n} และสตริง ${step.items.length} ตัว dp[i][j] คือจำนวนสตริงสูงสุดที่เลือกได้โดยใช้ศูนย์ไม่เกิน i และหนึ่งไม่เกิน j ตารางเริ่มเป็น 0 ทุกเซลล์`,
          `You have a zero budget of ${step.m}, a one budget of ${step.n}, and ${step.items.length} strings. dp[i][j] is the maximum number of strings using at most i zeros and j ones. The table starts at zero.`,
        ),
        math: `m=${step.m} · n=${step.n} · k=${step.items.length} · table ${step.m + 1}×${step.n + 1}`,
      };
    }
    if (step.kind === "item") {
      const { item } = step;
      return {
        title: t(`อ่านสตริง ${step.index + 1}: ${item.value}`, `Consider string ${step.index + 1}: ${item.value}`),
        text: t(
          `${item.value} มี ${item.zeros} ศูนย์และ ${item.ones} หนึ่ง วน i จาก ${step.m} ลงมา j จาก ${step.n} ลงมา dp[i][j] = max(dp[i][j], dp[i-${item.zeros}][j-${item.ones}] + 1) — วนต่ำก่อนเพื่อไม้ให้ใช้สตริงตัวนี้ซ้ำ มีเซลล์ที่ดีขึ้น ${step.updatedCount} จุด ค่าสูงสุด (m,n) เป็น ${step.answerBefore} → ${step.answerAfter}`,
          `${item.value} has ${item.zeros} zeros and ${item.ones} ones. Loop i from ${step.m} down to ${item.zeros} and j from ${step.n} down to ${item.ones}: dp[i][j] = max(dp[i][j], dp[i-${item.zeros}][j-${item.ones}] + 1). Looping downwards prevents reusing this string. ${step.updatedCount} cells improved; the best at (m,n) goes from ${step.answerBefore} to ${step.answerAfter}.`,
        ),
        math: `dp[${step.m}][${step.n}] ${step.answerBefore} → ${step.answerAfter} · +${step.updatedCount} cells`,
      };
    }
    const chosenText = step.chosenItems.map((item) => `#${item.index + 1} ${item.value}`).join(", ") || "—";
    return {
      title: t(`คำตอบ: ${step.answer} สตริง`, `Answer: ${step.answer} strings`),
      text: t(
        `เลือกสตริง ${step.chosen.length} ตัว: ${chosenText} ใช้ศูนย์ ${step.usedZeros}/${step.m} และหนึ่ง ${step.usedOnes}/${step.n} เหลือ ${step.remainingZeros}/${step.remainingOnes} เซล (m,n) ในตารางคือ ${step.answer}`,
        `Choose ${step.chosen.length} strings: ${chosenText}. They use ${step.usedZeros}/${step.m} zeros and ${step.usedOnes}/${step.n} ones, leaving ${step.remainingZeros}/${step.remainingOnes}. The (m,n) cell is ${step.answer}.`,
      ),
      math: `answer ${step.answer} · used ${step.usedZeros}/${step.m} zeros, ${step.usedOnes}/${step.n} ones`,
    };
  }

  function renderStrings(step) {
    const chosen = new Set(step.kind === "done" ? step.chosen : []);
    stringTiles.replaceChildren(
      ...step.items.map((item, index) => {
        const classes = ["oz-string"];
        if (step.kind === "item" && step.index === index) classes.push("is-current");
        if (step.kind === "done" && chosen.has(index)) classes.push("is-chosen");
        if (step.kind === "done" && !chosen.has(index)) classes.push("is-unchosen");
        const tile = element("div", classes.join(" "));
        tile.setAttribute("role", "listitem");
        tile.setAttribute(
          "aria-label",
          t(
            `สตริง ${index + 1} ${item.value} ใช้ศูนย์ ${item.zeros} หนึ่ง ${item.ones}`,
            `String ${index + 1} ${item.value} uses ${item.zeros} zeros and ${item.ones} ones`,
          ),
        );
        tile.append(
          element("strong", "", `#${index + 1}`),
          element("code", "", item.value),
          element("span", "oz-string-costs", `${item.zeros}×0 · ${item.ones}×1`),
        );
        return tile;
      }),
    );
  }

  function renderTable(step) {
    const { m, n } = step;
    const dataTable = step.table;
    const updated = new Set((step.updated ?? []).map((cell) => `${cell.row}:${cell.column}`));
    const affected = step.affected;
    table.style.setProperty("--oz-cols", String(n + 1));
    table.replaceChildren();

    const header = element("div", "oz-table-row oz-table-head");
    header.append(makecell("oz-cell oz-corner", "0\\1", t("zeros rows / ones columns", "zero rows / one columns"), "columnheader"));
    for (let column = 0; column <= n; column += 1) {
      header.append(makecell("oz-cell oz-head", column, t(`one budget ${column}`, `one budget ${column}`), "columnheader"));
    }
    table.append(header);

    for (let row = 0; row <= m; row += 1) {
      const rowElement = element("div", "oz-table-row");
      rowElement.append(makecell("oz-cell oz-row-label", row, t(`zero budget ${row}`, `zero budget ${row}`), "rowheader"));
      for (let column = 0; column <= n; column += 1) {
        const classes = ["oz-cell"];
        if (row === m && column === n) classes.push("is-answer");
        if (affected && row >= affected.rowStart && column >= affected.colStart) classes.push("is-affected");
        if (updated.has(`${row}:${column}`)) classes.push("is-updated");
        rowElement.append(makecell(classes.join(" "), dataTable[row][column], t(`zeros ${row} ones ${column} ${dataTable[row][column]}`, `zeros ${row}, ones ${column}: ${dataTable[row][column]}`), "gridcell"));
      }
      table.append(rowElement);
    }
  }

  function makecell(className, value, label, role) {
    const cell = element("div", className, String(value));
    cell.setAttribute("role", role);
    cell.setAttribute("aria-label", label);
    return cell;
  }

  function renderMetrics(step) {
    metrics.replaceChildren(
      metric(t("งบศูนย์", "Zero budget"), String(step.m)),
      metric(t("งบหนึ่ง", "One budget"), String(step.n)),
      metric(t("จำนวนสตริง", "Strings"), String(step.items.length)),
      metric(t("ค่าสูงสุดตอนนี้", "Best so far"), step.kind === "intro" ? "—" : String(step.answerSoFar)),
    );
  }

  function metric(label, value) {
    const item = element("div", "oz-metric");
    item.append(element("span", "", label), element("strong", "", value));
    return item;
  }

  function renderAnswer(step) {
    if (step.kind !== "done") {
      answerPanel.hidden = true;
      answerBody.replaceChildren();
      return;
    }
    answerPanel.hidden = false;
    const chosenText = step.chosenItems.map((item) => `#${item.index + 1} ${item.value}`).join(", ") || "—";
    const pieces = [
      element("h3", "oz-answer-title", t(`คำตอบ: ${step.answer} สตริง`, `Answer: ${step.answer} strings`)),
      element(
        "p",
        "oz-answer-text",
        t(
          `เลือกสตริง ${step.chosen.length} ตัว: ${chosenText} ใช้ศูนย์ ${step.usedZeros}/${step.m} และหนึ่ง ${step.usedOnes}/${step.n} เหลือ ${step.remainingZeros}/${step.remainingOnes}`,
          `Selected ${step.chosen.length} strings: ${chosenText}. They use ${step.usedZeros}/${step.m} zeros and ${step.usedOnes}/${step.n} ones, leaving ${step.remainingZeros}/${step.remainingOnes}.`,
        ),
      ),
    ];
    if (step.chosenItems.length > 0) {
      const list = element("div", "oz-answer-list");
      list.setAttribute("aria-label", t("สตริงที่เลือก", "Selected strings"));
      list.append(
        ...step.chosenItems.map((item) => {
          const chip = element("span", "oz-chosen-chip");
          chip.append(
            element("strong", "", `#${item.index + 1}`),
            element("code", "", item.value),
            element("span", "", `${item.zeros}/${item.ones}`),
          );
          return chip;
        }),
      );
      pieces.push(list);
    }
    pieces.push(
      element("p", "oz-budget", t(`ศูนย์: ${step.usedZeros} / ${step.m} · หนึ่ง: ${step.usedOnes} / ${step.n}`, `Zeros: ${step.usedZeros} / ${step.m} · Ones: ${step.usedOnes} / ${step.n}`)),
      element("p", "oz-answer-note", t("นี่คือหนึ่งคำตอบที่ดีที่สุดจาก DP (ถ้ามีหลายชุดเท่ากัน ตัวนี้คือหนึ่งในนั้น)", "One optimal DP selection; if several selections tie, this is one of them.")),
    );
    answerBody.replaceChildren(...pieces);
  }

  function legendItem(swatchClass, labelTh, labelEn) {
    const item = element("span", "oz-legend-item");
    item.append(element("span", `oz-legend-swatch ${swatchClass}`));
    item.append(document.createTextNode(t(labelTh, labelEn)));
    return item;
  }

  tableLegend.replaceChildren(
    legendItem("is-answer", "เซลคำตอบ (m,n)", "answer cell (m,n)"),
    legendItem("is-affected", "พื้นที่ที่สตริงปัจจุบันกระทบ", "region affected by the current string"),
    legendItem("is-updated", "เซลล์ที่ดีขึ้น", "improved cells"),
    legendItem("", "เซลอื่น", "other cells"),
  );
}