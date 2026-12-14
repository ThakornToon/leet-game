import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";
import { MAX_END, MIN_END, buildFizzBuzzSteps } from "./fizz-buzz-core.js";

const DEFAULT_END = 20;
const AUTO_DELAY_MS = 650;

export function mount(root) {
  const shell = createGameShell(root, {
    title: "Fizz Buzz",
    description: t(
      "ดูการตรวจตัวเลขทีละตัว: หาร 3 ลงตัวใช้ Fizz, หาร 5 ลงตัวใช้ Buzz, ลงตัวทั้งคู่ใช้ FizzBuzz",
      "Watch each number be checked: multiples of 3 become Fizz, multiples of 5 become Buzz, and multiples of both become FizzBuzz",
    ),
  });

  let end = DEFAULT_END;
  let steps = buildFizzBuzzSteps({ start: 1, end });
  let stepIndex = 0;
  let autoTimer = null;
  let autoRunning = false;

  const settings = element("section", "custom-deal module-settings fb-settings");
  settings.append(
    element("p", "section-label", t("ตั้งค่า", "Settings")),
    element("h2", "", t("ช่วงตัวเลข", "Number range")),
  );
  const endField = labelledInput(t("ถึงตัวเลข (5–40)", "End number (5–40)"), {
    type: "number",
    value: end,
    min: MIN_END,
    max: MAX_END,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "เกมเริ่มที่ 1 เสมอ และเปลี่ยนค่านี้จะสร้างลำดับใหม่จาก 1 ถึงค่าที่เลือก",
      "The game always starts at 1; changing this value builds a new sequence from 1 to the selected number",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and build a new sequence"),
    applySettings,
    "button-outline",
  );
  applyButton.dataset.action = "apply";
  settings.append(endField.label, settingsHint, applyButton);
  endField.input.addEventListener("input", () => endField.input.setCustomValidity(""));
  shell.sidebar.append(settings);

  sidePanel(
    shell.sidebar,
    t("กติกา", "Rules"),
    t("Fizz · Buzz · FizzBuzz", "Fizz · Buzz · FizzBuzz"),
    t(
      "หาร 3 ลงตัว → Fizz · หาร 5 ลงตัว → Buzz · หารทั้ง 3 และ 5 ลงตัว → FizzBuzz · ไม่ใช่เลย → แสดงตัวเลข",
      "Divisible by 3 → Fizz · divisible by 5 → Buzz · divisible by both → FizzBuzz · otherwise → show the number",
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
  shell.actions.classList.add("fb-actions");
  shell.actions.append(nextButton, autoButton, randomButton, restartButton);
  shell.main.insertBefore(shell.actions, shell.board);

  const stepCard = element("section", "fb-step-card fbv-step-card");
  const sequenceCard = element("section", "fb-sequence-card fbv-strip-card");
  const sequenceHead = element("div", "fbv-strip-head");
  const sequenceTitle = element("h3", "fbv-strip-title", t("ลำดับคำตอบ", "Answer sequence"));
  const sequenceMeta = element(
    "span",
    "fbv-strip-meta",
    `${startText()} · ${end} ${t("ตัว", "numbers")}`,
  );
  sequenceHead.append(sequenceTitle, sequenceMeta);

  const sequenceScroll = element("div", "fb-sequence-scroll");
  const sequence = element("div", "fb-sequence");
  sequence.setAttribute("role", "list");
  sequence.setAttribute(
    "aria-label",
    t("ลำดับ Fizz Buzz", "Fizz Buzz sequence"),
  );
  sequenceScroll.append(sequence);

  const sequenceLegend = element("div", "fb-legend");
  sequenceLegend.append(
    legendItem("is-current", t("กำลังตรวจ", "checking")),
    legendItem("is-completed", t("ตรวจแล้ว", "checked")),
    legendItem("is-future", t("ยังไม่ตรวจ", "not checked")),
  );
  sequenceCard.append(sequenceHead, sequenceScroll, sequenceLegend);

  const stats = element("div", "fb-stats");
  const log = element("ol", "fb-log fbv-log");

  shell.board.append(stepCard, sequenceCard, stats, log);

  render();
  setStatus(
    shell,
    t("กดขั้นถัดไปเพื่อเริ่มตรวจตัวเลข", "Press Next step to start checking numbers"),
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
    randomButton.title = t("สร้างช่วงใหม่ด้วยค่าสุ่ม", "Create a new range with a random end value");
    restartButton.title = t("กลับไปขั้นแรกโดยไม่เปลี่ยนช่วง", "Return to the first step without changing the range");

    stepCard.replaceChildren();
    stepCard.dataset.stepIndex = String(stepIndex);
    stepCard.dataset.total = String(steps.length);
    stepCard.dataset.kind = step.kind;
    stepCard.dataset.current = step.current === null ? "" : String(step.current);
    stepCard.dataset.output = step.output === null ? "" : step.output;

    const kicker = element("p", "fbv-kicker fb-kicker", t("ขั้น", "Step"));
    kicker.textContent = `${kicker.textContent} ${stepIndex + 1} / ${steps.length}`;
    const title = element("h3", "fb-step-title", stepTitle(step));
    const body = element("p", "fbv-body fb-step-body", stepBody(step));
    const math = element("pre", "fbv-math fb-step-math", stepMath(step));
    stepCard.append(kicker, title, body, math);

    if (step.kind === "intro") {
      stepCard.append(renderRules());
    } else if (step.kind === "step") {
      stepCard.append(renderChecks(step));
      stepCard.append(renderVerdict(step));
    } else {
      stepCard.append(renderDoneSummary(step));
    }

    renderSequence(step);
    renderStats(step);
    renderLog(step);
    scrollSequence(step);
  }

  function renderRules() {
    const rules = element("div", "fb-rules");
    const rule = (divisor, word, note, variant) => {
      const item = element("div", `fb-rule ${variant}`);
      item.append(
        element("strong", "fb-rule-divisor", String(divisor)),
        element("span", "fb-rule-word", word),
        element("small", "fb-rule-note", note),
      );
      return item;
    };
    rules.append(
      rule(3, "Fizz", t("หาร 3 ลงตัว", "divisible by 3"), "is-fizz"),
      rule(5, "Buzz", t("หาร 5 ลงตัว", "divisible by 5"), "is-buzz"),
      rule(15, "FizzBuzz", t("หารทั้ง 3 และ 5 ลงตัว", "divisible by both 3 and 5"), "is-fizzbuzz"),
    );
    return rules;
  }

  function renderChecks(step) {
    const checks = element("div", "fb-checks");
    checks.append(
      checkRow(step.number, 3, step.modA, Math.floor(step.number / 3), step.isFizz),
      checkRow(step.number, 5, step.modB, Math.floor(step.number / 5), step.isBuzz),
    );
    return checks;
  }

  function checkRow(number, divisor, remainder, quotient, isDivisible) {
    const row = element("div", `fb-check ${isDivisible ? "is-hit" : "is-miss"}`);
    row.append(
      element("span", "fb-check-expression", `${number} ÷ ${divisor}`),
      element("strong", "fb-check-math", `${quotient} ${t("เหลือ", "remainder")} ${remainder}`),
      element(
        "span",
        "fb-check-state",
        isDivisible ? t("ลงตัว", "divisible") : t("ไม่ลงตัว", "not divisible"),
      ),
    );
    return row;
  }

  function renderVerdict(step) {
    const verdict = element("div", `fb-verdict ${verdictClass(step)}`);
    verdict.append(
      element("span", "fb-verdict-label", t("คำตอบ", "Answer")),
      element("strong", "", step.output),
    );
    return verdict;
  }

  function verdictClass(step) {
    if (step.isFizzBuzz) return "is-fizzbuzz";
    if (step.isFizz) return "is-fizz";
    if (step.isBuzz) return "is-buzz";
    return "is-number";
  }

  function renderDoneSummary(step) {
    const summary = element("div", "fb-done-summary");
    summary.append(
      element(
        "p",
        "fb-done-text",
        t(
          `ตรวจครบทั้ง ${step.end} ตัว · Fizz ${step.counts.fizz}, Buzz ${step.counts.buzz}, FizzBuzz ${step.counts.fizzbuzz}, จำนวน ${step.counts.number}`,
          `Checked all ${step.end} numbers · Fizz ${step.counts.fizz}, Buzz ${step.counts.buzz}, FizzBuzz ${step.counts.fizzbuzz}, number ${step.counts.number}`,
        ),
      ),
      element("p", "fb-answer-line", step.answer),
    );
    return summary;
  }

  function renderSequence(step) {
    const full = steps.at(-1).completed;
    sequence.replaceChildren();
    full.forEach((item, index) => {
      const revealed = stepIndex > index;
      const isCurrent = step.kind === "step" && stepIndex === index + 1;
      const classes = ["fb-number"];
      if (revealed) classes.push(isCurrent ? "is-current" : "is-completed");
      else classes.push("is-future");
      if (index === 0) classes.push("is-range-start");
      if (index === full.length - 1) classes.push("is-range-end");
      if (step.kind === "done" && index === full.length - 1) classes.push("is-finish");

      const tile = element("div", classes.join(" "));
      tile.dataset.number = String(item.number);
      tile.setAttribute("role", "listitem");
      tile.setAttribute(
        "aria-label",
        revealed
          ? t(`${item.number}: ${item.output}`, `${item.number}: ${item.output}`)
          : t(`${item.number}: ยังไม่ตรวจ`, `${item.number}: not revealed`),
      );

      const value = element("span", "fb-number-value", String(item.number));
      const output = element(
        "span",
        `fb-number-output ${revealed ? outputClass(item) : "is-pending"}`,
        revealed ? item.output : "?",
      );
      tile.append(value, output);
      sequence.append(tile);
    });
  }

  function outputClass(item) {
    if (item.isFizzBuzz) return "is-fizzbuzz";
    if (item.isFizz) return "is-fizz";
    if (item.isBuzz) return "is-buzz";
    return "is-number";
  }

  function renderStats(step) {
    stats.replaceChildren();
    const entries = [
      [t("Fizz", "Fizz"), step.counts.fizz, "is-fizz"],
      [t("Buzz", "Buzz"), step.counts.buzz, "is-buzz"],
      [t("FizzBuzz", "FizzBuzz"), step.counts.fizzbuzz, "is-fizzbuzz"],
      [t("จำนวน", "Number"), step.counts.number, "is-number"],
    ];
    for (const [label, value, variant] of entries) {
      const chip = element("span", `stat-chip fb-stat ${variant}`);
      chip.append(document.createTextNode(`${label} `), element("strong", "", String(value)));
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
    if (step.kind === "intro") return t(`เริ่ม: 1–${step.end}`, `Start: 1–${step.end}`);
    if (step.kind === "done") return t("เสร็จสิ้น", "Finished");
    return `${step.number} → ${step.output}`;
  }

  function logDetail(step) {
    if (step.kind === "intro") return `${step.end} ${t("ตัว", "numbers")}`;
    if (step.kind === "done") {
      return `Fizz ${step.counts.fizz} · Buzz ${step.counts.buzz} · FizzBuzz ${step.counts.fizzbuzz} · ${t("จำนวน", "number")} ${step.counts.number}`;
    }
    return `mod 3 = ${step.modA} · mod 5 = ${step.modB}`;
  }

  function scrollSequence(step) {
    const active =
      step.kind === "done"
        ? sequence.lastElementChild
        : step.kind === "step"
          ? sequence.querySelector(".fb-number.is-current")
          : sequence.firstElementChild;
    if (!active) return;
    const maxScroll = sequenceScroll.scrollWidth - sequenceScroll.clientWidth;
    if (maxScroll <= 0) return;
    const target = active.offsetLeft - (sequenceScroll.clientWidth - active.offsetWidth) / 2;
    sequenceScroll.scrollLeft = Math.max(0, Math.min(maxScroll, target));
  }

  function stepTitle(step) {
    if (step.kind === "intro") return t(`เริ่มที่ 1 ถึง ${step.end}`, `Start at 1 through ${step.end}`);
    if (step.kind === "step") return t(`ตรวจ ${step.number}`, `Check ${step.number}`);
    return t(`เสร็จสิ้น 1–${step.end}`, `Finished 1–${step.end}`);
  }

  function stepBody(step) {
    if (step.kind === "intro") {
      return t(
        `เริ่มจาก 1 และตรวจทีละตัว: หาร 3 ลงตัวใช้ Fizz, หาร 5 ลงตัวใช้ Buzz, ลงตัวทั้งคู่ใช้ FizzBuzz`,
        `Start at 1 and check each number: multiples of 3 become Fizz, multiples of 5 become Buzz, and multiples of both become FizzBuzz`,
      );
    }
    if (step.kind === "step") {
      return t(
        `ตรวจ ${step.number} · หาร 3 เหลือ ${step.modA}, หาร 5 เหลือ ${step.modB} → ${step.output}`,
        `Check ${step.number} · 3 mod ${step.modA}, 5 mod ${step.modB} → ${step.output}`,
      );
    }
    return t(
      `ตรวจครบทั้ง ${step.end} ตัว · Fizz ${step.counts.fizz}, Buzz ${step.counts.buzz}, FizzBuzz ${step.counts.fizzbuzz}, จำนวน ${step.counts.number}`,
      `Checked all ${step.end} numbers · Fizz ${step.counts.fizz}, Buzz ${step.counts.buzz}, FizzBuzz ${step.counts.fizzbuzz}, number ${step.counts.number}`,
    );
  }

  function stepMath(step) {
    if (step.kind === "intro") {
      return `start = 1\nend = ${step.end}\nrules: n % 3 === 0 → Fizz, n % 5 === 0 → Buzz, both → FizzBuzz`;
    }
    if (step.kind === "step") {
      return `${step.number} % 3 = ${step.modA}\n${step.number} % 5 = ${step.modB}\n=> ${step.output}`;
    }
    return `Fizz: ${step.counts.fizz}\nBuzz: ${step.counts.buzz}\nFizzBuzz: ${step.counts.fizzbuzz}\nNumber: ${step.counts.number}\nTotal: ${step.end}`;
  }

  function legendItem(className, label) {
    const item = element("span", "fb-legend-item");
    item.append(element("span", `fb-legend-swatch ${className}`), document.createTextNode(label));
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
      `ตรวจครบทั้ง ${step.end} ตัว · Fizz ${step.counts.fizz}, Buzz ${step.counts.buzz}, FizzBuzz ${step.counts.fizzbuzz}, จำนวน ${step.counts.number}`,
      `Checked all ${step.end} numbers · Fizz ${step.counts.fizz}, Buzz ${step.counts.buzz}, FizzBuzz ${step.counts.fizzbuzz}, number ${step.counts.number}`,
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
    const nextEnd = endField.input.valueAsNumber;
    const valid =
      Number.isInteger(nextEnd) && nextEnd >= MIN_END && nextEnd <= MAX_END;
    if (!valid) {
      const message = t(
        `ใส่จำนวนเต็มตั้งแต่ ${MIN_END} ถึง ${MAX_END}`,
        `Enter a whole number from ${MIN_END} to ${MAX_END}`,
      );
      endField.input.setCustomValidity(message);
      endField.input.reportValidity();
      endField.input.value = String(end);
      endField.input.setCustomValidity("");
      setStatus(
        shell,
        t(
          `ค่าไม่ถูกต้อง — คงช่วง 1–${end} เดิม`,
          `Invalid value — keeping the 1–${end} range`,
        ),
        "error",
      );
      return;
    }

    stopAuto();
    end = nextEnd;
    steps = buildFizzBuzzSteps({ start: 1, end });
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t(`ใช้ช่วง 1–${end}`, `Using 1–${end}`));
  }

  function randomize() {
    const nextEnd = randomInteger(MIN_END, MAX_END);
    endField.input.value = String(nextEnd);
    stopAuto();
    end = nextEnd;
    steps = buildFizzBuzzSteps({ start: 1, end });
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t(`สุ่มพารามิเตอร์: 1–${end}`, `Randomized parameters: 1–${end}`));
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoRunning = false;
  }

  function startText() {
    return `1–${end}`;
  }
}