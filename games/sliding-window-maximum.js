import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  settingsPanel,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js?v=227";

const DEFAULT_ARRAY = "1, 3, -1, -3, 5, 3, 6, 7";
const DEFAULT_K = 3;
const MANUAL_MAX = 30;
const LIMITS = {
  size: { min: 3, max: 20, initial: 12 },
  value: { min: 0, max: 999, initial: 99 },
  k: { min: 2, max: 10, initial: 5 },
};

function parseIntegerList(raw) {
  const parts = raw.trim().split(/[\s,]+/).filter(Boolean);
  if (!parts.length || !parts.every((part) => /^-?\d+$/.test(part))) return null;
  return parts.map(Number);
}

function indices(list) {
  return list.length ? list.map((index) => index + 1).join(", ") : "—";
}

function indexed(values, list) {
  return list.length ? list.map((index) => `${index + 1}(${values[index]})`).join(", ") : "—";
}

function buildSteps(values, windowSize) {
  const steps = [{ kind: "intro" }];
  const deque = [];
  let head = 0;
  const result = [];

  for (let index = 0; index < values.length; index += 1) {
    const before = { deque: deque.slice(head), result: [...result] };
    const removed = [];
    while (deque.length > head && values[deque[deque.length - 1]] <= values[index]) {
      removed.push(deque.pop());
    }
    deque.push(index);

    const expired = [];
    let window = null;
    let max = null;
    if (index >= windowSize - 1) {
      window = [index - windowSize + 1, index];
      while (deque.length > head && deque[head] < window[0]) expired.push(deque[head++]);
      max = values[deque[head]];
      result.push(max);
    }

    steps.push({
      kind: "process",
      index,
      value: values[index],
      removed,
      expired,
      window,
      max,
      before,
      after: { deque: deque.slice(head), result: [...result] },
    });
  }

  steps.push({ kind: "done", deque: deque.slice(head), result: [...result] });
  return steps;
}

function stepCopy(step, values, windowSize) {
  if (step.kind === "intro") {
    return {
      title: t(
        `เตรียม array [${values.join(", ")}] และ k = ${windowSize}`,
        `Prepare array [${values.join(", ")}] with k = ${windowSize}`,
      ),
      body: t(
        "deque เริ่มว่าง แต่ละ index ถูกเพิ่มเมื่อพบ และค่าที่มีน้อยกว่าหรือเท่ากับ value ใหม่จะถูกลบออกจากท้าย เพราะ value ใหม่มาอยู่หลังและไม่แย่กว่า",
        "The deque starts empty. Each index is added when it is reached, and values less than or equal to the new value leave the back because the new value comes later and is no smaller.",
      ),
      math: t(
        `array = [${values.join(", ")}]\nk = ${windowSize}\ndeque = []`,
        `array = [${values.join(", ")}]\nk = ${windowSize}\ndeque = []`,
      ),
    };
  }

  if (step.kind === "done") {
    return {
      title: t(`คำตอบ: [${step.result.join(", ")}]`, `Answer: [${step.result.join(", ")}]`),
      body: t(
        `ผ่านทุกตัวแล้ว deque เหลือ index ${indices(step.deque)} ซึ่งเป็นผู้สมัครของช่วงล่าสุด และผลลัพธ์มี ${step.result.length} ค่า`,
        `Every index has been processed. The deque keeps indices ${indices(step.deque)}, candidates for the latest window, and the result holds ${step.result.length} maxima.`,
      ),
      math: t(
        `deque = [${indices(step.deque)}]\nanswer = [${step.result.join(", ")}]`,
        `deque = [${indices(step.deque)}]\nanswer = [${step.result.join(", ")}]`,
      ),
    };
  }

  const ops = [];
  if (step.removed.length) {
    ops.push(
      t(
        `ลบจากท้าย index ${indexed(values, step.removed)} (ค่า <= ${step.value})`,
        `pop back index ${indexed(values, step.removed)} (value <= ${step.value})`,
      ),
    );
  }
  if (step.expired.length) {
    ops.push(
      t(
        `ลบจากหน้า index ${indexed(values, step.expired)} (ออกจากช่วง)`,
        `pop front index ${indexed(values, step.expired)} (outside the window)`,
      ),
    );
  }
  if (!ops.length) ops.push(t("ไม่มีการลบ", "nothing is removed"));
  ops.push(t(`เพิ่ม index ${step.index + 1}`, `push index ${step.index + 1}`));
  if (step.window) {
    ops.push(
      t(
        `window [${step.window[0] + 1}..${step.window[1] + 1}] → max ${step.max}`,
        `window [${step.window[0] + 1}..${step.window[1] + 1}] → max ${step.max}`,
      ),
    );
  }

  return {
    title: t(`i = ${step.index + 1}: ${step.value}`, `i = ${step.index + 1}: ${step.value}`),
    body: t(`นำ ${step.value} มาประเมิน: ${ops.join(" · ")}`, `Evaluate ${step.value}: ${ops.join(" · ")}`),
    math: t(
      `deque [${indices(step.before.deque)}] → [${indices(step.after.deque)}]` +
        (step.window
          ? `\nwindow [${step.window[0] + 1}..${step.window[1] + 1}] → ${step.max}`
          : `\nยังไม่ครบ k = ${windowSize}`),
      `deque [${indices(step.before.deque)}] → [${indices(step.after.deque)}]` +
        (step.window
          ? `\nwindow [${step.window[0] + 1}..${step.window[1] + 1}] → ${step.max}`
          : `\nnot full yet, k = ${windowSize}`),
    ),
  };
}

function logMessage(step, values, windowSize) {
  if (step.kind === "intro") {
    return t(`array [${values.join(", ")}] · k = ${windowSize}`, `array [${values.join(", ")}] · k = ${windowSize}`);
  }
  if (step.kind === "done") {
    return t(`done · answer [${step.result.join(", ")}]`, `done · answer [${step.result.join(", ")}]`);
  }
  const ops = [];
  if (step.removed.length) ops.push(`pop back ${indexed(values, step.removed)}`);
  if (step.expired.length) ops.push(`pop front ${indexed(values, step.expired)}`);
  ops.push(`push ${step.index + 1}`);
  if (step.window) ops.push(`window [${step.window[0] + 1}..${step.window[1] + 1}] → ${step.max}`);
  return `${step.index + 1}: ${ops.join(" · ")}`;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ค่าสูงสุดในช่วงขนาด k", "Sliding Window Maximum"),
    description: t(
      "เลื่อนหน้าต่างขนาด k ไปตามอาร์เรย์ ใช้ deque เก็บตำแหน่งที่ยังมีโอกาสเป็นค่าสูงสุดของหน้าต่าง",
      "Slide a fixed-size window across the array and use a monotonic deque to find the maximum of each window, one step at a time.",
    ),
  });
  shell.main.insertBefore(shell.actions, shell.board);

  let values = parseIntegerList(DEFAULT_ARRAY);
  if (!values) values = [1, 3, -1, -3, 5, 3, 6, 7];
  let windowSize = DEFAULT_K;
  let steps = buildSteps(values, windowSize);
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  let answerSolved = false;
  let maxSize = LIMITS.size.initial;
  let maxValue = LIMITS.value.initial;
  let maxK = LIMITS.k.initial;

  const arrayField = labelledInput(
    t(`อาร์เรย์ 1–${MANUAL_MAX} ตัว (คั่นด้วยจุลภาค)`, `Array (1–${MANUAL_MAX} integers, comma-separated)`),
    {
      type: "text",
      value: DEFAULT_ARRAY,
      placeholder: "1, 3, -1, -3, 5, 3, 6, 7",
      className: "module-input swm-array-input",
    },
  );
  const kField = labelledInput(t("k (1–n)", "k (1–n)"), {
    type: "number",
    value: String(DEFAULT_K),
    min: "1",
    max: String(MANUAL_MAX),
    step: "1",
    className: "module-input swm-k-input",
  });
  const applyButton = actionButton(t("ใช้พารามิเตอร์", "Apply parameters"), applyParameters, "button-outline");
  const controls = element("div", "swm-controls");
  controls.append(arrayField.label, kField.label, applyButton);

  const stepCard = element("section", "swm-step-card");
  const kicker = element("p", "swm-kicker");
  const title = element("h3");
  const body = element("p", "swm-body");
  const math = element("p", "swm-math");
  stepCard.append(kicker, title, body, math);

  const stage = element("div", "swm-stage");
  const grid = element("div", "swm-grid");

  const arrayCard = element("section", "swm-card");
  const arrayHead = element("div", "swm-card-head");
  arrayHead.append(
    element("p", "swm-card-title", t("อาร์เรย์ข้อมูล", "Input array")),
    element("span", "swm-card-meta", t("index 1–n", "index 1–n")),
  );
  const bars = element("div", "swm-bars");
  const windowWrap = element("div", "swm-window-wrap");
  windowWrap.append(element("p", "swm-sub-label", t("ช่วงปัจจุบัน", "Current window")));
  const windowEl = element("div", "swm-window");
  const legend = element("div", "swm-legend");
  legend.append(
    legendItem("is-in-deque", t("อยู่ใน deque", "in deque")),
    legendItem("is-current", t("กำลังพิจารณา", "current")),
    legendItem("is-popped", t("ถูกลบ", "popped")),
    legendItem("is-in-window", t("ในช่วง", "in window")),
  );
  arrayCard.append(arrayHead, bars, windowWrap, legend);
  grid.append(arrayCard);

  const dequeCard = element("section", "swm-card");
  const dequeHead = element("div", "swm-card-head");
  dequeHead.append(
    element("p", "swm-card-title", t("monotonic deque", "monotonic deque")),
    element("span", "swm-card-meta", t("front = max", "front = max")),
  );
  const dequeEl = element("div", "swm-deque");
  const dequeCaption = element(
    "p",
    "swm-caption",
    t("ค่าใน deque ลดลงจากหน้าไปท้าย; front เป็นค่าสูงสุดของช่วงล่าสุด", "Values in the deque decrease from front to back; the front is the latest window's maximum."),
  );
  dequeCard.append(dequeHead, dequeEl, dequeCaption);
  grid.append(dequeCard);

  const resultsCard = element("section", "swm-card swm-results-card");
  const resultsHead = element("div", "swm-card-head");
  resultsHead.append(
    element("p", "swm-card-title", t("คำตอบที่ได้", "Answer so far")),
    element("span", "swm-card-meta", t("หนึ่งค่าต่อช่วง", "one value per window")),
  );
  const resultsEl = element("div", "swm-results");
  resultsCard.append(resultsHead, resultsEl);

  const statsEl = element("div", "swm-stats");
  stage.append(grid, resultsCard, statsEl);

  const logEl = element("div", "swm-log");
  logEl.setAttribute("aria-label", t("ประวัติการทำงาน", "Step log"));

  shell.board.append(controls, stepCard, stage, logEl);

  const approach = sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("monotonic deque หาค่าสูงสุด", "Monotonic deque for the maximum"),
    t(
      "เก็บ index ของค่าที่ยังเข้าร่วมเป็นผู้สมัคร เรียงจากมากไปน้อย front คือค่าสูงสุดของช่วงล่าสุด ค่าใหม่จะลบค่าที่น้อยกว่าหรือเท่ากันออกจากท้าย แล้วลบ index ที่ออกจากช่วงออกจากหน้า",
      "Store indices of candidates in decreasing value. The front is the latest window's maximum; a new value pops smaller-or-equal values from the back, and indices before the window leave from the front.",
    ),
  );
  approach.append(element("div", "swm-complexity", t("เวลา O(n) · พื้นที่ O(k)", "Time O(n) · space O(k)")));

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามจำนวนช่วงและขนาด k", "Choose based on the number of windows and k"),
    [
      [
        t("Monotonic deque", "Monotonic deque"),
        t("O(n) / O(k)", "O(n) / O(k)"),
        t("วิธีในเกม: แต่ละ index ถูกเพิ่มและลบหนึ่งครั้งรวมทั้งหมด", "Game approach: each index is pushed and popped at most once"),
      ],
      [
        t("Brute force: สแกนทุกช่วง", "Brute force: scan each window"),
        t("O(n·k) / O(1)", "O(n·k) / O(1)"),
        t("ง่ายแต่ช้าเมื่อ k ใหญ่ เพราะสแกนซ้ำ", "Simple, but slower when k is large because of repeated scans"),
      ],
      [
        t("Segment tree / sparse table", "Segment tree / sparse table"),
        t("O(n log n) build · O(log n) query", "O(n log n) build · O(log n) query"),
        t("ดีเมื่อต้องถามหลายช่วง แต่สร้างโครงสร้างหนักกว่า", "Good for many queries, but heavier to build than one pass"),
      ],
    ],
  );

  const answerCard = element("section", "answer-card module-side-panel answer-check-panel");
  answerCard.append(
    element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
    element("h2", "", t("ลำดับค่าสูงสุด", "Sequence of maxima")),
    element(
      "p",
      "module-side-description",
      t("พิมพ์ผลลัพธ์ทั้งลำดับ คั่นด้วยจุลภาค เช่น 3, 3, 5", "Type the full sequence, comma-separated, e.g. 3, 3, 5"),
    ),
  );
  const answerField = labelledInput(t("คำตอบ", "Answer"), {
    type: "text",
    placeholder: "3, 3, 5",
    className: "module-input swm-answer-input",
  });
  const answerCheck = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const answerMessage = element("div", "result-message answer-check-message", "");
  answerMessage.hidden = true;
  answerMessage.setAttribute("role", "status");
  answerCard.append(answerField.label, answerCheck, answerMessage);
  shell.sidebar.append(answerCard);

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าการสุ่ม", "Randomization"), t("พารามิเตอร์ที่สุ่ม", "Random parameters"));
  const sizeField = labelledInput(t("ขนาดอาร์เรย์สูงสุด (3–20)", "Maximum array size (3–20)"), {
    type: "number",
    value: String(LIMITS.size.initial),
    min: LIMITS.size.min,
    max: LIMITS.size.max,
    step: 1,
  });
  const valueField = labelledInput(t("ค่าสูงสุดแบบ absolute (0–999)", "Maximum absolute value (0–999)"), {
    type: "number",
    value: String(LIMITS.value.initial),
    min: LIMITS.value.min,
    max: LIMITS.value.max,
    step: 1,
  });
  const kMaxField = labelledInput(t("ค่า k สูงสุด (2–10)", "Maximum k (2–10)"), {
    type: "number",
    value: String(LIMITS.k.initial),
    min: LIMITS.k.min,
    max: LIMITS.k.max,
    step: 1,
  });
  const settingHint = element(
    "p",
    "module-side-description setting-range",
    t("ค่าเหลือใช้เป็นช่วงของรอบสุ่มถัดไปเท่านั้น", "These values bound the next random round only."),
  );
  const settingsButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(sizeField.label, valueField.label, kMaxField.label, settingHint, settingsButton);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const randomButton = actionButton(t("สุ่มชุดใหม่", "New array"), newRound, "button-secondary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  shell.actions.append(nextButton, autoButton, randomButton, restartButton);

  arrayField.input.addEventListener("input", () => arrayField.input.setCustomValidity(""));
  kField.input.addEventListener("input", () => kField.input.setCustomValidity(""));
  answerField.input.addEventListener("input", () => {
    answerField.input.setCustomValidity("");
    answerField.input.removeAttribute("aria-invalid");
    if (!answerSolved) {
      answerMessage.hidden = true;
      answerMessage.textContent = "";
      delete answerMessage.dataset.kind;
    }
  });
  [sizeField, valueField, kMaxField].forEach((field) => {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  });

  function render() {
    const step = steps[stepIndex];
    const copy = stepCopy(step, values, windowSize);
    kicker.textContent = t(`ขั้น ${stepIndex + 1} / ${steps.length} · ${step.kind}`, `Step ${stepIndex + 1} / ${steps.length} · ${step.kind}`);
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;
    renderArray(step);
    renderWindow(step);
    renderDeque(step);
    renderResults(step);
    renderStats(step);
    renderLog();
    nextButton.disabled = stepIndex === steps.length - 1;
    nextButton.textContent = stepIndex === steps.length - 1 ? t("อยู่ที่ขั้นสุดท้าย", "At the last step") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function currentState(step) {
    if (step.kind === "intro") return { deque: [], result: [] };
    if (step.kind === "done") return { deque: step.deque, result: step.result };
    return step.after;
  }

  function renderArray(step) {
    const deque = currentState(step).deque;
    const dequeSet = new Set(deque);
    const removedSet = new Set(step.removed || []);
    const expiredSet = new Set(step.expired || []);
    bars.replaceChildren(
      ...values.map((value, index) => {
        const classes = ["swm-bar"];
        let state;
        if (step.kind === "intro") {
          classes.push("is-pending");
          state = t("รอ", "pending");
        } else if (step.kind === "done") {
          classes.push(dequeSet.has(index) ? "is-in-deque" : "is-processed");
          state = dequeSet.has(index) ? t("ใน deque", "in deque") : t("ผ่านแล้ว", "processed");
        } else if (index === step.index) {
          classes.push("is-current");
          state = t("กำลังพิจารณา", "current");
        } else if (removedSet.has(index)) {
          classes.push("is-popped");
          state = t("pop back", "popped back");
        } else if (expiredSet.has(index)) {
          classes.push("is-popped is-expired");
          state = t("pop front", "expired");
        } else if (dequeSet.has(index)) {
          classes.push("is-in-deque");
          state = t("ใน deque", "in deque");
        } else if (step.window && index >= step.window[0] && index <= step.window[1]) {
          classes.push("is-in-window");
          state = t("ในช่วง", "in window");
        } else if (index < step.index) {
          classes.push("is-processed");
          state = t("ผ่านแล้ว", "processed");
        } else {
          classes.push("is-pending");
          state = t("รอ", "pending");
        }
        const bar = element("div", classes.join(" "));
        bar.append(
          element("span", "swm-bar-index", String(index + 1)),
          element("strong", "", String(value)),
          element("span", "swm-bar-state", state),
        );
        bar.setAttribute("aria-label", t(`index ${index + 1} คือ ${value}`, `index ${index + 1} is ${value}`));
        return bar;
      }),
    );
  }

  function windowCell(value, extra = "", role = "") {
    const cell = element("div", `swm-window-cell ${extra}`.trim());
    cell.append(element("span", "", String(value)));
    if (role) cell.append(element("span", "swm-window-role", role));
    return cell;
  }

  function renderWindow(step) {
    if (step.kind === "intro") {
      windowEl.replaceChildren(...Array.from({ length: windowSize }, () => windowCell("—", "is-placeholder")));
      return;
    }
    if (step.kind === "done") {
      const start = values.length - windowSize;
      windowEl.replaceChildren(
        ...Array.from({ length: windowSize }, (_, offset) => {
          const index = start + offset;
          const isMax = step.deque[0] === index;
          return windowCell(String(values[index]), isMax ? "is-max" : "", isMax ? t("max", "max") : "");
        }),
      );
      return;
    }
    if (step.window) {
      windowEl.replaceChildren(
        ...Array.from({ length: windowSize }, (_, offset) => {
          const index = step.window[0] + offset;
          const isMax = step.after.deque[0] === index;
          return windowCell(String(values[index]), isMax ? "is-max" : "", isMax ? t("max", "max") : "");
        }),
      );
      return;
    }
    windowEl.replaceChildren(
      ...Array.from({ length: windowSize }, (_, offset) => {
        const index = offset;
        return index <= step.index ? windowCell(String(values[index])) : windowCell("—", "is-placeholder");
      }),
    );
  }

  function renderDeque(step) {
    const deque = currentState(step).deque;
    if (!deque.length) {
      dequeEl.replaceChildren(element("span", "swm-deque-empty", "—"));
      return;
    }
    dequeEl.replaceChildren(
      ...deque.map((index, position) => {
        const entry = element("div", `swm-deque-entry${position === 0 ? " is-front" : ""}`);
        entry.append(
          element("span", "swm-deque-index", `#${index + 1}`),
          element("strong", "", String(values[index])),
          element("span", "swm-deque-role", position === 0 ? t("max", "max") : ""),
        );
        entry.setAttribute(
          "aria-label",
          t(`index ${index + 1} value ${values[index]}${position === 0 ? ", current max" : ""}`, `index ${index + 1} value ${values[index]}${position === 0 ? ", current max" : ""}`),
        );
        return entry;
      }),
    );
  }

  function renderResults(step) {
    const result = currentState(step).result;
    const current = step.kind === "process" ? result.length - 1 : -1;
    if (!result.length) {
      resultsEl.replaceChildren(element("span", "swm-results-empty", "—"));
      return;
    }
    resultsEl.replaceChildren(
      ...result.map((value, index) => {
        const chip = element("span", `swm-result-chip${index === current ? " is-current" : ""}`, `${index + 1}. ${value}`);
        chip.setAttribute("aria-label", t(`window ${index + 1} max ${value}`, `window ${index + 1} max ${value}`));
        return chip;
      }),
    );
  }

  function renderStats(step) {
    const processed = step.kind === "intro" ? 0 : step.kind === "done" ? values.length : step.index + 1;
    const windowLabel = step.window
      ? `[${step.window[0] + 1}..${step.window[1] + 1}]`
      : step.kind === "done"
        ? `[${values.length - windowSize + 1}..${values.length}]`
        : t("ยังไม่ครบ k", "not full yet");
    const { deque, result: answerResult } = currentState(step);
    const answerCount = answerResult.length;
    statsEl.replaceChildren(
      statChip(t("ประมวลผล", "processed"), `${processed} / ${values.length}`),
      statChip(t("ช่วงปัจจุบัน", "current window"), windowLabel),
      statChip(t("ขนาด deque", "deque size"), String(deque.length)),
      statChip(t("คำตอบ", "answers"), String(answerCount)),
    );
  }

  function statChip(label, value) {
    const chip = element("span", "stat-chip");
    chip.append(element("span", "", label + " "), element("strong", "", value));
    return chip;
  }

  function renderLog() {
    const fragment = document.createDocumentFragment();
    steps.slice(0, stepIndex + 1).forEach((step, index) => {
      const item = element("div", `swm-log-item${index === stepIndex ? " is-current" : ""}`);
      item.append(element("span", "swm-log-index", String(index + 1)), element("span", "", logMessage(step, values, windowSize)));
      fragment.append(item);
    });
    logEl.replaceChildren(fragment);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function legendItem(className, text) {
    const item = element("span", "swm-legend-item");
    item.append(element("span", `swm-legend-dot ${className}`), element("span", "", text));
    return item;
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) {
      setStatus(
        shell,
        t(`ครบทุกขั้น · คำตอบ [${steps[stepIndex].result.join(", ")}]`, `All steps done · answer [${steps[stepIndex].result.join(", ")}]`),
        "success",
      );
    } else {
      setStatus(shell, t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`));
    }
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    resetAnswer();
    render();
    setStatus(shell, t("กด “ขั้นถัดไป” เพื่อเริ่มดูวิธีทำ", "Back to the first step. Press Next step to continue."));
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      render();
      setStatus(shell, t("หยุดการเดินอัตโนมัติ", "Auto-play paused."));
      return;
    }
    if (stepIndex === steps.length - 1) stepIndex = 0;
    startAuto();
    setStatus(shell, t("กำลังเดินอัตโนมัติ...", "Playing auto..."));
  }

  function startAuto() {
    stopAuto();
    autoPlaying = true;
    render();
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        setStatus(shell, t("ดูครบทุกขั้นแล้ว", "Walked every step."), "success");
        return;
      }
      stepIndex += 1;
      render();
    }, 1400);
  }

  function stopAuto() {
    autoPlaying = false;
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }

  function newRound() {
    stopAuto();
    resetAnswer();
    const size = randomInteger(Math.min(6, maxSize), maxSize);
    values = Array.from({ length: size }, () => randomInteger(-maxValue, maxValue));
    windowSize = randomInteger(2, Math.min(maxK, size));
    steps = buildSteps(values, windowSize);
    stepIndex = 0;
    arrayField.input.value = values.join(", ");
    kField.input.value = String(windowSize);
    render();
    setStatus(shell, t(`พารามิเตอร์ใหม่: [${values.join(", ")}] · k = ${windowSize}`, `New parameters: [${values.join(", ")}] · k = ${windowSize}`));
  }

  function applyParameters() {
    const parsed = parseIntegerList(arrayField.input.value);
    if (!parsed || parsed.length < 1 || parsed.length > MANUAL_MAX) {
      arrayField.input.setCustomValidity(
        t(`ใส่อาร์เรย์ 1–${MANUAL_MAX} ตัวเลขเต็มคั่นด้วยจุลภาค`, `Enter 1–${MANUAL_MAX} whole numbers separated by commas`),
      );
      arrayField.input.reportValidity();
      setStatus(shell, t("รูปแบบอาร์เรย์ไม่ถูกต้อง", "Invalid array format."), "error");
      return;
    }
    const nextK = Number(kField.input.value);
    if (!Number.isInteger(nextK) || nextK < 1 || nextK > parsed.length) {
      kField.input.setCustomValidity(t(`k ต้องอยู่ระหว่าง 1 และ ${parsed.length}`, `k must be between 1 and ${parsed.length}`));
      kField.input.reportValidity();
      setStatus(shell, t("ค่า k ไม่ถูกต้อง", "Invalid k."), "error");
      return;
    }
    stopAuto();
    values = parsed;
    windowSize = nextK;
    steps = buildSteps(values, windowSize);
    stepIndex = 0;
    arrayField.input.value = values.join(", ");
    kField.input.value = String(windowSize);
    resetAnswer();
    render();
    setStatus(shell, t(`ใช้พารามิเตอร์: [${values.join(", ")}] · k = ${windowSize}`, `Parameters applied: [${values.join(", ")}] · k = ${windowSize}`));
  }

  function applySettings() {
    const size = Number(sizeField.input.value);
    const value = Number(valueField.input.value);
    const kLimit = Number(kMaxField.input.value);
    const validSize = Number.isInteger(size) && size >= LIMITS.size.min && size <= LIMITS.size.max;
    const validValue = Number.isInteger(value) && value >= LIMITS.value.min && value <= LIMITS.value.max;
    const validK = Number.isInteger(kLimit) && kLimit >= LIMITS.k.min && kLimit <= LIMITS.k.max;
    sizeField.input.setCustomValidity(
      validSize ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.size.min}–${LIMITS.size.max}`, `Enter a whole number from ${LIMITS.size.min} to ${LIMITS.size.max}`),
    );
    valueField.input.setCustomValidity(
      validValue ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.value.min}–${LIMITS.value.max}`, `Enter a whole number from ${LIMITS.value.min} to ${LIMITS.value.max}`),
    );
    kMaxField.input.setCustomValidity(
      validK ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.k.min}–${LIMITS.k.max}`, `Enter a whole number from ${LIMITS.k.min} to ${LIMITS.k.max}`),
    );
    if (!validSize || !validValue || !validK) {
      if (!validSize) sizeField.input.reportValidity();
      else if (!validValue) valueField.input.reportValidity();
      else kMaxField.input.reportValidity();
      return;
    }
    maxSize = size;
    maxValue = value;
    maxK = kLimit;
    newRound();
  }

  function resetAnswer() {
    answerSolved = false;
    answerCheck.disabled = false;
    answerField.input.disabled = false;
    answerField.input.value = "";
    answerField.input.removeAttribute("aria-invalid");
    answerField.input.setCustomValidity("");
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    clearFeedback(shell);
  }

  function checkAnswer() {
    if (answerSolved) return;
    const expected = steps[steps.length - 1].result;
    const parts = answerField.input.value.trim().split(/[\s,]+/).filter(Boolean);
    const values = parts.map(Number);
    const valid =
      parts.length > 0 &&
      parts.every((part) => /^-?\d+$/.test(part)) &&
      values.length === expected.length &&
      values.every((value, index) => value === expected[index]);
    if (!valid) {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("ยังไม่ตรงกับลำดับคำตอบ ลองดูขั้นสุดท้าย", "Not the answer sequence yet — check the final step.");
      answerField.input.setAttribute("aria-invalid", "true");
      setStatus(shell, answerMessage.textContent, "error");
      return;
    }
    answerSolved = true;
    answerCheck.disabled = true;
    answerField.input.disabled = true;
    answerMessage.hidden = false;
    answerMessage.dataset.kind = "success";
    answerMessage.textContent = t(`ถูกต้อง! คำตอบคือ [${expected.join(", ")}]`, `Correct! The answer is [${expected.join(", ")}].`);
    showFeedback(shell, "success", answerMessage.textContent);
    setStatus(shell, answerMessage.textContent, "success");
  }

  render();
  setStatus(shell, t("กดขั้นถัดไปเพื่อดูวิธีทำทีละขั้น หรือกดสุ่มชุดใหม่", "Press Next step to walk through the algorithm, or generate a new array."));
}