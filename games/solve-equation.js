import {
  MAX_TERMS,
  MIN_TERMS,
  buildEquationSteps,
  formatLinear,
  randomizeEquation,
} from "./solve-equation-core.js";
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

const AUTO_DELAY_MS = 1050;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Solve the Equation", "Solve the Equation"),
    description: t(
      "แก้สมการเชิงเส้นตัวแปรเดียวทีละขั้น: รวมพจน์ฝั่งซ้าย รวมพจน์ฝั่งขวา ย้ายข้าง แล้วหาค่า x",
      "Solve a linear equation step by step: simplify the left side, simplify the right side, isolate x, and compute the answer.",
    ),
  });

  let termsPerSide = 3;
  let equation = "x+5-3+x=6+x-2";
  let plan = buildEquationSteps(equation);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const tokensSection = element("section", "obp-log-section");
  const tokensTitle = element("p", "obp-log-title", t("พจน์ของสมการ", "Equation terms"));
  const tokensStrip = element("div", "number-tiles");
  tokensSection.append(tokensTitle, tokensStrip);

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ขั้นตอนการแก้ (คลิกเพื่อข้ามไปขั้นนั้น)", "Steps (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, tokensSection, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("แยกสัมประสิทธิ์ x และค่าคงที่แต่ละฝั่ง", "Separate x-coefficients and constants"),
    t(
      "รวมพจน์ที่คล้ายกันในแต่ละฝั่งก่อน จากนั้นย้าย x ทั้งหมดไปฝั่งซ้าย และค่าคงที่ทั้งหมดไปฝั่งขวา แล้วตรวจสอบกรณี 0x",
      "Combine like terms on each side, move x terms left and constants right, then handle 0x cases (infinite or no solution).",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกนสตริงสมการ 1 รอบ", "Single-pass linear parser"),
    t("ไม่ต้องสร้างโครงสร้างต้นไม้สมการ", "No expression tree needed."),
    [
      [t("เวลา", "Time"), "O(L)", t("L คือความยาวสตริงสมการ", "L = equation string length")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("เก็บเพียงตัวแปรผลรวม 4 ค่า", "4 running totals")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("คำตอบ (เช่น x=2, Infinite solutions, No solution)", "Answer (e.g. x=2, Infinite solutions, No solution)"),
    placeholder: "x=2",
    validate(value) {
      const cleaned = value.trim().replace(/\s+/g, "").toLowerCase();
      const expected = plan.answer.replace(/\s+/g, "").toLowerCase();
      if (!cleaned) {
        return { ok: false, message: t("ใส่คำตอบ เช่น x=2", "Enter an answer such as x=2.") };
      }
      if (cleaned !== expected) {
        return { ok: false, message: t("ยังไม่ตรง ลองเดินดูขั้นย้ายข้างอีกครั้ง", "Not quite. Check the isolation step.") };
      }
      return { ok: true, message: t(`ถูกต้อง! คำตอบคือ ${plan.answer}`, `Correct! Answer: ${plan.answer}`) };
    },
  });

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดจำนวนพจน์ต่อฝั่ง", "Set terms per side"),
  );
  const termsField = labelledInput(t(`พจน์ต่อฝั่ง (${MIN_TERMS}–${MAX_TERMS})`, `Terms per side (${MIN_TERMS}–${MAX_TERMS})`), {
    type: "number",
    value: termsPerSide,
    min: MIN_TERMS,
    max: MAX_TERMS,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มสมการใหม่", "Apply size & randomize"), applySettings, "button-outline");
  termsField.input.addEventListener("input", () => termsField.input.setCustomValidity(""));
  settings.append(termsField.label, applyButton);

  function applySettings() {
    const n = termsField.input.valueAsNumber;
    termsField.input.setCustomValidity(Number.isInteger(n) && n >= MIN_TERMS && n <= MAX_TERMS ? "" : t(`ใส่ ${MIN_TERMS}–${MAX_TERMS}`, `Enter ${MIN_TERMS}–${MAX_TERMS}`));
    if (!termsField.input.reportValidity()) return;
    stopAuto();
    termsPerSide = n;
    equation = randomizeEquation(termsPerSide);
    rebuild();
  }

  function rebuild() {
    plan = buildEquationSteps(equation);
    stepIndex = 0;
    termsField.input.value = String(termsPerSide);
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
    if (stepIndex >= plan.steps.length - 1) stepIndex = 0;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= plan.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= plan.steps.length - 1) stopAuto();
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
    if (stepIndex >= plan.steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = plan.steps.length - 1;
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
    equation = randomizeEquation(termsPerSide);
    rebuild();
  }

  function render() {
    const step = plan.steps[stepIndex];
    const done = stepIndex === plan.steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("x ฝั่งซ้าย", "Left x"), step.leftX === null ? "?" : String(step.leftX)),
      statBox(t("ค่าคงที่ซ้าย", "Left const"), step.leftConst === null ? "?" : String(step.leftConst)),
      statBox(t("x ฝั่งขวา", "Right x"), step.rightX === null ? "?" : String(step.rightX)),
      statBox(t("ค่าคงที่ขวา", "Right const"), step.rightConst === null ? "?" : String(step.rightConst)),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial equation");
      stepTitle.textContent = plan.equation;
      stepBody.textContent = t(`กด "ขั้นถัดไป" เพื่อแยกและรวมพจน์ฝั่งซ้ายและขวา`, `Press "Next step" to group terms on the left and right sides.`);
    } else if (step.kind === "lhs") {
      stepKicker.textContent = t("ขั้นที่ 1 / 4", "Step 1 / 4");
      stepTitle.textContent = t(`รวมพจน์ฝั่งซ้าย → ${formatLinear(plan.left.coeffX, plan.left.constant)}`, `Simplify LHS → ${formatLinear(plan.left.coeffX, plan.left.constant)}`);
      stepBody.textContent = t(`แยกพจน์ x (${plan.left.tokens.filter((x) => x.endsWith("x")).join(" ") || "0"}) และค่าคงที่ฝั่งซ้าย`, `Group x terms and constants on the left side.`);
    } else if (step.kind === "rhs") {
      stepKicker.textContent = t("ขั้นที่ 2 / 4", "Step 2 / 4");
      stepTitle.textContent = t(`รวมพจน์ฝั่งขวา → ${formatLinear(plan.right.coeffX, plan.right.constant)}`, `Simplify RHS → ${formatLinear(plan.right.coeffX, plan.right.constant)}`);
      stepBody.textContent = t(`แยกพจน์ x (${plan.right.tokens.filter((x) => x.endsWith("x")).join(" ") || "0"}) และค่าคงที่ฝั่งขวา`, `Group x terms and constants on the right side.`);
    } else if (step.kind === "move") {
      stepKicker.textContent = t("ขั้นที่ 3 / 4", "Step 3 / 4");
      stepTitle.textContent = t(`ย้าย x ไปซ้าย ย้ายค่าคงที่ไปขวา`, `Isolate x on the left, constants on the right`);
      stepBody.textContent = t(
        `(${plan.left.coeffX} - (${plan.right.coeffX}))x = ${plan.right.constant} - (${plan.left.constant})`,
        `(${plan.left.coeffX} - (${plan.right.coeffX}))x = ${plan.right.constant} - (${plan.left.constant})`,
      );
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์ · ขั้นที่ 4 / 4", "Result · Step 4 / 4");
      stepTitle.textContent = plan.answer;
      stepBody.textContent =
        plan.netX === 0
          ? plan.netConst === 0
            ? t("0x = 0 เป็นจริงทุกค่า x จึงมีคำตอบอนันต์", "0x = 0 holds for all x (Infinite solutions).")
            : t(`0x = ${plan.netConst} เป็นไปไม่ได้ จึงไม่มีคำตอบ`, `0x = ${plan.netConst} is impossible (No solution).`)
          : t(`หารทั้งสองฝั่งด้วย ${plan.netX} ได้ ${plan.answer}`, `Divide both sides by ${plan.netX} to get ${plan.answer}.`);
    }

    stepMath.textContent = step.display;

    tokensStrip.replaceChildren(
      ...plan.left.tokens.map((tok) => element("span", `stat-chip${step.kind === "lhs" ? " is-active" : ""}`, tok)),
      element("span", "stat-chip", "="),
      ...plan.right.tokens.map((tok) => element("span", `stat-chip${step.kind === "rhs" ? " is-active" : ""}`, tok)),
    );

    const stepLabels = [
      t("โจทย์", "Start"),
      t("รวมซ้าย", "LHS"),
      t("รวมขวา", "RHS"),
      t("ย้ายข้าง", "Isolate"),
      t("คำตอบ", "Answer"),
    ];
    logList.replaceChildren(
      ...plan.steps.map((_, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent = stepLabels[idx];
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
        ? t(`แก้สมการเสร็จแล้ว: ${plan.answer}`, `Solved: ${plan.answer}`)
        : t(`ขั้นที่ ${stepIndex} / ${plan.steps.length - 1}`, `Step ${stepIndex} / ${plan.steps.length - 1}`),
      done ? "success" : "",
    );
  }

  render();
}
