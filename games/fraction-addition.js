import {
  MAX_TERMS,
  MIN_TERMS,
  buildFractionSteps,
  formatFraction,
  formatTerm,
  randomizeTerms,
} from "./fraction-addition-core.js";
import {
  actionButton,
  answerPanel,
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

const AUTO_DELAY_MS = 1100;
const INITIAL_TERMS = [
  { num: -1, den: 2 },
  { num: 1, den: 2 },
  { num: 1, den: 3 },
];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Fraction Addition and Subtraction", "Fraction Addition and Subtraction"),
    description: t(
      "บวกและลบเศษส่วนทีละตัวจากซ้ายไปขวา ทำส่วนให้เท่ากันแล้วทอนด้วย หรม. (GCD) ทุกขั้น",
      "Add and subtract fractions left-to-right, finding a common denominator and reducing by GCD at each step.",
    ),
  });

  let termCount = INITIAL_TERMS.length;
  let terms = INITIAL_TERMS.map((x) => ({ ...x }));
  let steps = buildFractionSteps(terms);
  let stepIndex = 0;
  let autoTimer = null;

  const exprStrip = element("div", "number-tiles");
  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const runningBox = element("div", "obp-stats");
  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับขั้น (คลิกเพื่อข้ามไปขั้นนั้น)", "Step history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(exprStrip, stepCard, runningBox, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("สะสมผลลัพธ์พร้อมทอนเศษส่วนทันที", "Accumulate and reduce at every step"),
    t(
      "เริ่มจากผลรวม 0/1 เมื่ออ่านเศษส่วน c/d ให้คำนวณ (a·d + c·b) / (b·d) แล้วหารทั้งเศษและส่วนด้วย GCD เพื่อไม่ให้ตัวเลขโตเกินไป",
      "Start from 0/1. For each term c/d, compute (a·d + c·b) / (b·d) and divide numerator and denominator by their GCD.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("คำนวณทีละพจน์", "Single-pass reduction"),
    t("ใช้หน่วยความจำคงที่ เก็บเพียงเศษและส่วนปัจจุบัน", "Constant space storing only the running numerator and denominator."),
    [
      [t("เวลา", "Time"), "O(N · log D)", t("N พจน์ และ log D สำหรับ GCD", "N terms with GCD reduction")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("เก็บเพียงตัวแปรสะสม", "Only running fraction")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("ผลลัพธ์เศษส่วนอย่างต่ำ (เช่น 1/3 หรือ 0/1)", "Irreducible fraction (e.g. 1/3 or 0/1)"),
    placeholder: "1/3",
    validate(value) {
      const cleaned = value.trim().replace(/\s+/g, "");
      if (!/^-?\d+\/\d+$/.test(cleaned)) {
        return { ok: false, message: t("ใส่ในรูปแบบ เศษ/ส่วน เช่น 1/3 หรือ -2/5", "Use numerator/denominator format, e.g. 1/3 or -2/5.") };
      }
      const expected = formatFraction(steps[steps.length - 1].after.num, steps[steps.length - 1].after.den);
      if (cleaned !== expected) {
        return { ok: false, message: t("ยังไม่ตรง ลองไล่ดูทีละขั้นหรือทอนด้วย GCD", "Not quite. Check each step and GCD reduction.") };
      }
      return { ok: true, message: t(`ถูกต้อง! คำตอบคือ ${expected}`, `Correct! The answer is ${expected}.`) };
    },
  });

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดจำนวนพจน์เศษส่วน", "Set number of fraction terms"),
  );
  const countField = labelledInput(t(`จำนวนพจน์ (${MIN_TERMS}–${MAX_TERMS})`, `Terms (${MIN_TERMS}–${MAX_TERMS})`), {
    type: "number",
    value: termCount,
    min: MIN_TERMS,
    max: MAX_TERMS,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มโจทย์ใหม่", "Apply size & randomize"), applySettings, "button-outline");
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  settings.append(countField.label, applyButton);

  function statBox(label, value, accent = false) {
    const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
    item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
    return item;
  }

  function applySettings() {
    const n = countField.input.valueAsNumber;
    countField.input.setCustomValidity(Number.isInteger(n) && n >= MIN_TERMS && n <= MAX_TERMS ? "" : t(`ใส่ ${MIN_TERMS}–${MAX_TERMS}`, `Enter ${MIN_TERMS}–${MAX_TERMS}`));
    if (!countField.input.reportValidity()) return;
    stopAuto();
    termCount = n;
    terms = randomizeTerms(termCount);
    rebuild();
  }

  function rebuild() {
    steps = buildFractionSteps(terms);
    stepIndex = 0;
    countField.input.value = String(terms.length);
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
    render();
  }

  function previousStep() {
    stopAuto();
    if (stepIndex <= 0) return;
    stepIndex -= 1;
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    terms = randomizeTerms();
    termCount = terms.length;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    exprStrip.replaceChildren(
      ...terms.map((term, idx) => {
        const cls = [
          "choice-tile",
          idx === step.termIndex ? "is-selected" : "",
          idx < step.termIndex ? "is-matched" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return element("span", cls, formatTerm(term, idx === 0));
      }),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t("ตั้งค่าผลรวมเริ่มต้น = 0/1", "Initialize running sum = 0/1");
      stepBody.textContent = t(
        `มีเศษส่วนทั้งหมด ${terms.length} พจน์ กด "ขั้นถัดไป" เพื่อรวมทีละตัว`,
        `${terms.length} fraction terms ready. Press "Next step" to process one by one.`,
      );
      stepMath.textContent = "sum = 0/1";
    } else {
      const beforeStr = formatFraction(step.before.num, step.before.den);
      const termStr = formatTerm(step.term, false);
      const rawStr = formatFraction(step.raw.num, step.raw.den);
      const afterStr = formatFraction(step.after.num, step.after.den);

      stepKicker.textContent = done
        ? t(`สรุปผลลัพธ์ · ขั้นที่ ${stepIndex} / ${terms.length}`, `Complete · Step ${stepIndex} / ${terms.length}`)
        : t(`ขั้นที่ ${stepIndex} / ${terms.length}`, `Step ${stepIndex} / ${terms.length}`);
      stepTitle.textContent = t(
        `รวม ${beforeStr} ${termStr} = ${afterStr}`,
        `Combine ${beforeStr} ${termStr} = ${afterStr}`,
      );
      stepBody.textContent =
        step.divisor > 1
          ? t(
              `ทำส่วนร่วมได้ ${rawStr} แล้วทอนด้วย GCD = ${step.divisor} เหลือ ${afterStr}`,
              `Common denominator gives ${rawStr}, then reduce by GCD = ${step.divisor} to ${afterStr}.`,
            )
          : t(
              `ทำส่วนร่วมได้ ${rawStr} (เป็นเศษส่วนอย่างต่ำแล้ว)`,
              `Common denominator gives ${rawStr} (already irreducible).`,
            );
      stepMath.textContent =
        step.divisor > 1
          ? `(${step.before.num}·${step.term.den} + ${step.term.num}·${step.before.den}) / (${step.before.den}·${step.term.den}) = ${rawStr} ÷ ${step.divisor} → ${afterStr}`
          : `(${step.before.num}·${step.term.den} + ${step.term.num}·${step.before.den}) / (${step.before.den}·${step.term.den}) = ${afterStr}`;
    }

    const curStr = formatFraction(step.after.num, step.after.den);
    runningBox.replaceChildren(
      statBox(t("จำนวนพจน์", "Terms"), `${Math.max(0, stepIndex)} / ${terms.length}`),
      statBox(t("GCD ขั้นนี้", "Step GCD"), String(step.divisor)),
      statBox(t("ผลรวมปัจจุบัน", "Running sum"), curStr, true),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent =
          idx === 0
            ? t("เริ่ม 0/1", "Start 0/1")
            : `${formatTerm(s.term, idx === 1)} → ${formatFraction(s.after.num, s.after.den)}`;
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          render();
        });
        return btn;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`คำนวณครบทุกพจน์ — คำตอบคือ ${curStr}`, `All terms combined — answer is ${curStr}.`)
        : t(`ขั้นที่ ${stepIndex} / ${terms.length} · ผลรวมปัจจุบัน ${curStr}`, `Step ${stepIndex} / ${terms.length} · running sum ${curStr}`),
      done ? "success" : "",
    );
  }

  render();
}
