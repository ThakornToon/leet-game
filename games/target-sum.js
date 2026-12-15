import {
  MAX_LENGTH,
  MAX_TARGET_ABS,
  MAX_VALUE,
  buildSteps,
  randomizeTargetSum,
} from "./target-sum-core.js?v=500";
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
const DEFAULT_LIMITS = Object.freeze({ maxLength: 7, maxValue: 10, maxTargetAbs: 20 });

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Target Sum", "Target Sum"),
    description: t(
      "กำหนดเครื่องหมาย + หรือ − ให้ตัวเลขทุกตัวแล้วนับวิธีที่ได้ผลรวมเป้า แสดง DP การนับ subset-sum ทีละตัวเลข พร้อมการสุ่มเพดาน",
      "Assign + or − to every number and count the ways to reach the target, with a step-by-step subset-sum counting DP and randomized ceilings.",
    ),
  });

  let limits = { ...DEFAULT_LIMITS };
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const instanceLabel = element("p", "ts-instance");

  const numberSection = element("section", "ts-panel");
  const numberLabel = element("p", "ts-panel-label", t("ตัวเลขที่มี", "Numbers"));
  const numberHint = element(
    "p",
    "ts-panel-note",
    t("อ่านจากซ้ายไปขวา; ตัวเลขที่กำลังเพิ่มในขั้นนี้จะถูกไฮไลต์", "Read left to right; the number added in the current step is highlighted."),
  );
  const numberTiles = element("div", "ts-numbers");
  numberTiles.setAttribute("role", "list");
  numberSection.append(numberLabel, numberHint, numberTiles);

  const stepCard = element("section", "ts-step-card");
  const kicker = element("p", "ts-kicker");
  const title = element("h3", "ts-title");
  const body = element("p", "ts-body");
  const math = element("pre", "ts-math");
  stepCard.append(kicker, title, body, math);

  const tableSection = element("section", "ts-panel");
  const tableLabel = element("p", "ts-panel-label", t("ตาราง DP", "DP table"));
  const tableHint = element(
    "p",
    "ts-panel-note",
    t("แถว i คือจำนวนตัวเลขที่ใช้แล้ว คอลัมน์ s คือผลรวมย่อย และค่าในเซลคือจำนวนวิธี แถวส้มคือแถวที่กำลังอัปเดต เซลเหลืองคือเซลที่เปลี่ยน และเขียวคือเซลคำตอบ", "Row i is the number of values processed, column s is a subset sum, and each cell holds the number of ways. Orange is the row being updated, yellow the changed cells, and green the answer cell."),
  );
  const tableLegend = element("div", "ts-table-legend");
  const tableScroll = element("div", "ts-table-scroll");
  const table = element("div", "ts-table");
  table.setAttribute("role", "grid");
  table.setAttribute("aria-label", t("ตาราง DP จำนวนวิธี", "Target Sum DP table"));
  tableScroll.append(table);
  tableSection.append(tableLabel, tableHint, tableLegend, tableScroll);

  const metrics = element("div", "ts-metrics");

  const answerPanel = element("section", "ts-answer-panel");
  const answerBody = element("div", "ts-answer-body");
  answerPanel.append(answerBody);
  answerPanel.hidden = true;

  shell.board.append(instanceLabel, numberSection, stepCard, tableSection, metrics, answerPanel);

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
    t("แปลงเป็น subset-sum แล้วนับวิธี", "Subset-sum counting DP"),
    t(
      "ถ้าใส่ + หรือ − ให้ทุกตัวแล้วผลรวมเป็น target จะได้ว่าผลรวมของตัวเลขที่เลือกเป็นบวกต้องเท่ากับ (total + target)/2 ให้ S คือค่านั้น ถ้า total+target เป็นคี่ หรือ S < 0 หรือ S > total แล้วจะไม่มีวิธี นับว่า subset ของ nums ที่ผลรวมเท่า S มีกี่ชุด (ตัวเลขแต่ละตัวใช้ครั้งเดียว) dp[i][s] = dp[i-1][s] + (s >= nums[i] ? dp[i-1][s-nums[i]] : 0) เริ่ม dp[0][0]=1 คำตอบสุดท้ายคือ dp[n][S] และ reconstruct หนึ่ง subset เพื่อแสดงเครื่องหมายตัวอย่าง",
      "If every number gets + or − and the total is target, the positive numbers must sum to S = (total + target)/2. If total + target is odd, or S < 0, or S > total, there is no way. Count the subsets of nums that sum to S, using each number once. dp[i][s] = dp[i-1][s] + (s >= nums[i] ? dp[i-1][s-nums[i]] : 0), starting at dp[0][0] = 1; the answer is dp[n][S]. Reconstruct one subset to show a sample assignment of signs.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไม DP ช่วย", "Why DP helps"),
    "",
    [
      [t("Subset-sum DP", "Subset-sum DP"), "O(n·S)", t("n ตัว × ช่วงผลรวม 0..S", "n values × sums 0..S")],
      [t("สำรวจทุกเครื่องหมาย", "All sign assignments"), "O(2ⁿ)", t("ทุกชุดตัวเลือก +/− เพิ่มเร็วมาก", "every +/− choice grows exponentially")],
      [t("Greedy เลือกตัวเลขใหญ่สุด", "Largest-first greedy"), t("ไม่รับประกัน", "not optimal"), t("การนับวิธีต้องการพิจารณาทุกผลรวมย่อย", "counting needs the subset sums")],
      [t("พื้นที่", "Space"), "O(n·S)", t("ตารางล่าสุด; เกมเก็บ snapshot ทุกขั้นเพื่อแสดง trace", "latest table; the game keeps snapshots for the trace")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("เพดานตัวอย่าง", "Instance ceilings"),
  );
  const maxLengthField = labelledInput(
    t(`ความยาวสูงสุด (1–${MAX_LENGTH})`, `Max length (1–${MAX_LENGTH})`),
    { type: "number", value: String(limits.maxLength), min: 1, max: MAX_LENGTH, step: 1 },
  );
  const maxValueField = labelledInput(
    t(`ค่าตัวเลขสูงสุด (1–${MAX_VALUE})`, `Max value (1–${MAX_VALUE})`),
    { type: "number", value: String(limits.maxValue), min: 1, max: MAX_VALUE, step: 1 },
  );
  const maxTargetField = labelledInput(
    t(`|target| สูงสุด (0–${MAX_TARGET_ABS})`, `Max |target| (0–${MAX_TARGET_ABS})`),
    { type: "number", value: String(limits.maxTargetAbs), min: 0, max: MAX_TARGET_ABS, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้คือเพดาน การสุ่มจะเลือกความยาว/ค่า/target ไม่เกินเพดานและลองใหม่จนได้ตัวอย่างที่มีวิธีอยู่เมื่อเป็นไปได้",
      "These are ceilings; random picks within them and retries for an instance with at least one way when possible.",
    ),
  );
  const applyLimitsButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply ceilings and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(maxLengthField.label, maxValueField.label, maxTargetField.label, settingsHint, applyLimitsButton);
  for (const field of [maxLengthField, maxValueField, maxTargetField]) {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  }

  loadInstance(randomizeTargetSum(limits), t("เริ่มต้นด้วยตัวอย่างใหม่", "Starting from a new random instance."));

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
      step.ways === 0
        ? t(`ไม่มีวิธี · ${step.reason}`, `No ways · ${step.reason}`)
        : t(`${step.ways} วิธี · target ${step.target} · S ${step.targetSum}`, `${step.ways} ways · target ${step.target} · S ${step.targetSum}`),
    );
  }

  function defaultStatus() {
    const step = steps[0];
    const targetSum = step.feasible ? String(step.targetSum) : "—";
    return t(
      `n=${step.n} · target=${step.target} · total=${step.total} · S=${targetSum} · ${steps.length} ขั้น กดขั้นถัดไปเพื่อดู DP`,
      `n=${step.n} · target=${step.target} · total=${step.total} · S=${targetSum} · ${steps.length} steps; press next to walk the DP.`,
    );
  }

  function statusFor(step) {
    if (step.kind === "intro") return defaultStatus();
    if (step.kind === "number") {
      return t(
        `เพิ่ม nums[${step.i - 1}] = ${step.number} · dp[${step.i}][${step.targetSum}] = ${step.waysAtS} · เปลี่ยน ${step.changed.length} จุด`,
        `Add nums[${step.i - 1}] = ${step.number} · dp[${step.i}][${step.targetSum}] = ${step.waysAtS} · ${step.changed.length} cells changed`,
      );
    }
    return t(`ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
  }

  function applyLimits() {
    const next = {
      maxLength: maxLengthField.input.valueAsNumber,
      maxValue: maxValueField.input.valueAsNumber,
      maxTargetAbs: maxTargetField.input.valueAsNumber,
    };
    const valid = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
    maxLengthField.input.setCustomValidity(
      valid(next.maxLength, 1, MAX_LENGTH) ? "" : t(`ใส่ความยาว 1–${MAX_LENGTH}`, `Enter a length ceiling from 1 to ${MAX_LENGTH}.`),
    );
    maxValueField.input.setCustomValidity(
      valid(next.maxValue, 1, MAX_VALUE) ? "" : t(`ใส่ค่า 1–${MAX_VALUE}`, `Enter a value ceiling from 1 to ${MAX_VALUE}.`),
    );
    maxTargetField.input.setCustomValidity(
      valid(next.maxTargetAbs, 0, MAX_TARGET_ABS) ? "" : t(`ใส่ |target| 0–${MAX_TARGET_ABS}`, `Enter a max |target| from 0 to ${MAX_TARGET_ABS}.`),
    );
    const fields = [maxLengthField.input, maxValueField.input, maxTargetField.input];
    if (!fields.every((field) => field.reportValidity())) return;
    limits = next;
    randomize(t("ใช้เพดานใหม่และสร้างตัวอย่าง", "New ceilings applied and a new instance generated."));
  }

  function randomize(notice) {
    const next = randomizeTargetSum(limits);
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
    const targetSum = step.feasible ? String(step.targetSum) : "—";
    instanceLabel.textContent = t(
      `ตัวอย่าง: n=${step.n} · target=${step.target} · total=${step.total} · S=${targetSum} · เพดาน ${limits.maxLength}/${limits.maxValue}/${limits.maxTargetAbs} · [${step.nums.join(", ")}]`,
      `Instance: n=${step.n} · target=${step.target} · total=${step.total} · S=${targetSum} · ceilings ${limits.maxLength}/${limits.maxValue}/${limits.maxTargetAbs} · [${step.nums.join(", ")}]`,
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

    renderNumbers(step);
    renderTable(step);
    renderMetrics(step);
    renderAnswer(step);
  }

  function stepCopy(step) {
    const targetSum = step.feasible ? String(step.targetSum) : "—";
    if (step.kind === "intro") {
      return {
        title: t("เริ่มจากมุมมอง subset-sum", "Start with the subset-sum view"),
        text: t(
          `target=${step.target} · total=${step.total} · S=(total+target)/2=${targetSum} ถ้า S เป็นจำนวนเต็มอยู่ในช่วง 0..total จะนับ subset ที่ผลรวมเท่า S; ถ้าไม่ใช่จะเห็นว่ามี 0 วิธี dp[i][s] คือจำนวน subset จาก i ตัวแรกที่ผลรวม s เริ่ม dp[0][0]=1 แล้วเพิ่มทีละตัว`,
          `target=${step.target} · total=${step.total} · S=(total+target)/2=${targetSum}. If S is an integer in 0..total, count subsets summing to S; otherwise there are no ways. dp[i][s] is the number of subsets of the first i values with sum s, starting at dp[0][0]=1 and growing one value at a time.`,
        ),
        math: `n=${step.n} · target=${step.target} · total=${step.total} · S=${targetSum} · table ${step.n + 1}×${step.feasible ? step.targetSum + 1 : 1}`,
      };
    }
    if (step.kind === "number") {
      return {
        title: t(`เพิ่ม nums[${step.i - 1}] = ${step.number} · แถว ${step.i}`, `Add nums[${step.i - 1}] = ${step.number} · row ${step.i}`),
        text: t(
          `dp[${step.i}][s] = dp[${step.i - 1}][s] + (s >= ${step.number} ? dp[${step.i - 1}][s-${step.number}] : 0) หลังเพิ่มตัวเลขนี้ dp[${step.i}][${step.targetSum}] = ${step.waysAtS} และมีเซลที่เปลี่ยน ${step.changed.length} จุดในแถว ${step.i}`,
          `dp[${step.i}][s] = dp[${step.i - 1}][s] + (s >= ${step.number} ? dp[${step.i - 1}][s-${step.number}] : 0). After this value dp[${step.i}][${step.targetSum}] = ${step.waysAtS}, and ${step.changed.length} cells in row ${step.i} changed.`,
        ),
        math: `dp[${step.i}][${step.targetSum}] = ${step.waysAtS} · changed ${step.changed.length} cells`,
      };
    }
    const titleText = step.ways === 0
      ? t("ไม่มีวิธี", "No ways")
      : t(`${step.ways} วิธี`, `${step.ways} ways`);
    return {
      title: titleText,
      text: t(
        `target=${step.target} · total=${step.total} · S=${targetSum} · dp[${step.n}][${step.targetSum}] = ${step.ways}${step.ways === 0 ? ` · ${step.reason}` : ""}`,
        `target=${step.target} · total=${step.total} · S=${targetSum} · dp[${step.n}][${step.targetSum}] = ${step.ways}${step.ways === 0 ? ` · ${step.reason}` : ""}`,
      ),
      math: `ways ${step.ways} · S ${targetSum} · total ${step.total}`,
    };
  }

  function renderNumbers(step) {
    const current = step.kind === "number" ? step.i - 1 : null;
    numberTiles.replaceChildren(
      ...step.nums.map((value, index) => {
        const classes = ["ts-number"];
        if (current === index) classes.push("is-current");
        const tile = element("div", classes.join(" "));
        tile.setAttribute("role", "listitem");
        tile.setAttribute(
          "aria-label",
          t(`ตำแหน่ง ${index} ค่า ${value}`, `position ${index} value ${value}`),
        );
        tile.append(
          element("strong", "", `#${index}`),
          element("code", "", String(value)),
        );
        return tile;
      }),
    );
  }

  function renderTable(step) {
    const feasible = step.feasible && Number.isInteger(step.targetSum) && step.targetSum >= 0;
    const columns = feasible ? step.targetSum + 1 : 1;
    const dataTable = step.table;
    const changed = new Set((step.changed ?? []).map((cell) => `${cell.row}:${cell.column}`));
    const currentRow = step.kind === "number" ? step.current.row : null;
    table.style.setProperty("--ts-cols", String(columns));
    table.replaceChildren();

    const header = element("div", "ts-table-row ts-table-head");
    header.append(makecell("ts-cell ts-corner", "0\\1", t("i rows / s columns", "i rows / s columns"), "columnheader"));
    for (let sum = 0; sum < columns; sum += 1) {
      header.append(makecell("ts-cell ts-head", sum, t(`s ${sum}`, `s ${sum}`), "columnheader"));
    }
    table.append(header);

    for (let row = 0; row <= step.n; row += 1) {
      const rowElement = element("div", "ts-table-row");
      const rowClasses = ["ts-cell", "ts-row-label"];
      if (row === currentRow) rowClasses.push("is-current-row");
      rowElement.append(makecell(rowClasses.join(" "), row, t(`i ${row}`, `i ${row}`), "rowheader"));
      for (let sum = 0; sum < columns; sum += 1) {
        const classes = ["ts-cell"];
        if (row === currentRow) classes.push("is-current-row");
        if (changed.has(`${row}:${sum}`)) classes.push("is-changed");
        if (step.kind === "done" && feasible && row === step.n && sum === step.targetSum) classes.push("is-answer");
        rowElement.append(makecell(classes.join(" "), dataTable[row][sum], t(`i ${row} s ${sum} ${dataTable[row][sum]}`, `i ${row}, s ${sum}: ${dataTable[row][sum]}`), "gridcell"));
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
    const currentWays = step.kind === "done"
      ? String(step.ways)
      : step.kind === "number"
        ? String(step.waysAtS)
        : "—";
    metrics.replaceChildren(
      metric(t("จำนวนตัวเลข", "Numbers"), String(step.n)),
      metric(t("target", "Target"), String(step.target)),
      metric(t("ผลรวมทั้งหมด", "Total"), String(step.total)),
      metric(t("วิธีที่ S", "Ways at S"), currentWays),
    );
  }

  function metric(label, value) {
    const item = element("div", "ts-metric");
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
    const title = step.ways === 0
      ? t("ไม่มีวิธี", "No ways")
      : t(`${step.ways} วิธี`, `${step.ways} ways`);
    const pieces = [
      element("h3", "ts-answer-title", title),
      element(
        "p",
        "ts-answer-text",
        t(
          `target=${step.target} · total=${step.total} · S=${step.feasible ? step.targetSum : "—"} · dp[${step.n}][${step.feasible ? step.targetSum : "—"}] = ${step.ways}${step.ways === 0 ? ` · ${step.reason}` : ""}`,
          `target=${step.target} · total=${step.total} · S=${step.feasible ? step.targetSum : "—"} · dp[${step.n}][${step.feasible ? step.targetSum : "—"}] = ${step.ways}${step.ways === 0 ? ` · ${step.reason}` : ""}`,
        ),
      ),
    ];
    if (step.sample && step.ways > 0) {
      const list = element("div", "ts-answer-list");
      list.setAttribute("aria-label", t("ตัวอย่างการจัดเครื่องหมาย", "Sample sign assignment"));
      list.append(
        ...step.nums.map((value, index) => {
          const sign = step.sample.signs[index];
          const chip = element("span", `ts-sample-chip ${sign === "+" ? "is-positive" : "is-negative"}`);
          chip.append(
            element("strong", "", `#${index}`),
            element("code", "", `${sign}${value}`),
          );
          return chip;
        }),
      );
      pieces.push(list);
    }
    pieces.push(
      element("p", "ts-budget", t(`ways ${step.ways} · S ${step.feasible ? step.targetSum : "—"} · total ${step.total}`, `ways ${step.ways} · S ${step.feasible ? step.targetSum : "—"} · total ${step.total}`)),
      element("p", "ts-answer-note", t("แต่ละ subset ที่รวม S สอดคล้องกับเครื่องหมายหนึ่งแบบ; โจทย์จริงใช้ mod 1e9+7 (เกมนี้นับตรงในตัวอย่างเล็ก)", "Each subset summing S corresponds to one sign assignment; the real problem uses mod 1e9+7 (this game counts exactly on small examples).")),
    );
    answerBody.replaceChildren(...pieces);
  }

  function legendItem(swatchClass, labelTh, labelEn) {
    const item = element("span", "ts-legend-item");
    item.append(element("span", `ts-legend-swatch ${swatchClass}`));
    item.append(document.createTextNode(t(labelTh, labelEn)));
    return item;
  }

  tableLegend.replaceChildren(
    legendItem("is-current-row", "แถวที่กำลังอัปเดต", "row being updated"),
    legendItem("is-changed", "เซลที่เปลี่ยน", "changed cells"),
    legendItem("is-answer", "เซลคำตอบ (n,S)", "answer cell (n,S)"),
    legendItem("", "เซลอื่น", "other cells"),
  );
}