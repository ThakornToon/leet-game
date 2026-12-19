import {
  DEFAULT_N,
  MAX_N,
  MIN_N,
  buildClumsySteps,
  randomizeClumsyN,
} from "./clumsy-factorial-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 850;
const OPS = ["*", "/", "+", "-"];

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Clumsy Factorial", "Clumsy Factorial"),
    description: t(
      "คำนวณค่าแฟกทอเรียลแบบสลับเครื่องหมาย (*, /, +, -) วนซ้ำจาก n ลงมาถึง 1 โดยใช้สแตกช่วยจัดลำดับความสำคัญของ * และ /",
      "Compute clumsy(n) by cycling operators (*, /, +, -) from n down to 1, using a stack for * and / precedence.",
    ),
  });

  let n = DEFAULT_N;
  let steps = buildClumsySteps(n);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const stage = element("div", "bsc-lanes clumsy-lanes");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการคำนวณ (คลิกเพื่อข้ามไปขั้นนั้น)", "Evaluation history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, stage, logSection);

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
    t("ใช้สแตกจัดการลำดับ * และ /", "Stack for operator precedence"),
    t(
      "นำ n ใส่สแตกก่อน จากนั้นวน * และ / ให้คำนวณกับตัวบนสุดของสแตกทันที ส่วน + ให้ push ค่าบวก และ - ให้ push ค่าลบ แล้วค่อยนำสแตกมาบวกรวมกัน",
      "Push n first. Apply * and / immediately to the stack top, push +i or -i for + and -, then sum the stack.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("คำนวณทีละพจน์ 1 รอบ", "Single-pass stack evaluation"),
    t("วนจาก n ลงมาถึง 1 เพียงรอบเดียว", "Iterates from n down to 1 once."),
    [
      [t("เวลา", "Time"), "O(n)", t("วนลูป n - 1 ครั้ง (หรือ O(1) ด้วยสูตร)", "n - 1 iterations (or O(1) formula)")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("เก็บพจน์ในสแตก", "Stack of signed terms")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("ขอบเขตค่า n", "Upper bound for n"),
    min: MIN_N,
    max: MAX_N,
    initial: n,
    onApply(nextN) {
      stopAuto();
      n = randomizeClumsyN(nextN);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildClumsySteps(n);
    stepIndex = 0;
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
    clearFeedback(shell);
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
    clearFeedback(shell);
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
    n = randomizeClumsyN(MAX_N);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ค่า n", "n"), String(n)),
      statBox(t("ตัวเลข (i)", "Current (i)"), step.kind === "op" ? String(step.i) : "-"),
      statBox(t("เครื่องหมาย", "Operator"), step.kind === "op" ? step.op : "-"),
      statBox(t("ผลรวมสแตก", "Stack sum"), String(step.sum), done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เริ่มด้วย stack = [${n}]`, `Start with stack = [${n}]`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อคำนวณตามลำดับเครื่องหมาย * / + -`,
        `Press "Next step" to apply operators *, /, +, - in cycle.`,
      );
      stepMath.textContent = `stack = [${n}]`;
    } else if (step.kind === "op") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} / ${n - 1}`, `Step ${stepIndex} / ${n - 1}`);
      if (step.op === "*" || step.op === "/") {
        stepTitle.textContent = t(`คำนวณบนสุดสแตก ${step.op} ${step.i} → ${step.stack[step.stack.length - 1]}`, `Update stack top ${step.op} ${step.i} → ${step.stack[step.stack.length - 1]}`);
        stepBody.textContent = t("คูณและหารมีความสำคัญสูง จึงคำนวณกับตัวบนสุดของสแตกทันที (ปัดเศษเข้าหา 0)", "* and / have higher precedence, so update stack top immediately (truncating toward 0).");
      } else {
        const signed = step.op === "+" ? step.i : -step.i;
        stepTitle.textContent = t(`เครื่องหมาย ${step.op} → Push(${signed}) ลงสแตก`, `Operator ${step.op} → Push(${signed})`);
        stepBody.textContent = t("บวกและลบแยกเป็นพจน์ใหม่ในสแตกเพื่อรอรวมตอนท้าย", "+ and - push a new signed term onto the stack.");
      }
      stepMath.textContent = `stack = [${step.stack.join(", ")}]   |   sum = ${step.sum}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`ผลรวมทั้งหมด = ${step.sum}`, `clumsy(${n}) = ${step.sum}`);
      stepBody.textContent = t(
        `บวกรวมทุกพจน์ในสแตก: ${step.stack.join(" + ")} = ${step.sum}`,
        `Sum all terms in stack: ${step.stack.join(" + ")} = ${step.sum}`,
      );
      stepMath.textContent = `clumsy(${n}) = ${step.sum}`;
      showFeedback(shell, "success", `clumsy(${n}) = ${step.sum}`);
    }

    const exprBox = element("section", "bsc-lane");
    exprBox.append(element("h3", "bsc-lane-title", t("นิพจน์ทั้งหมด", "Full expression")));
    const exprStrip = element("div", "number-tiles");
    for (let v = n, idx = 0; v >= 1; v -= 1, idx += 1) {
      const isCurrentNum = step.kind === "op" && v === step.i;
      exprStrip.append(element("span", `choice-tile${isCurrentNum ? " is-selected" : ""}`, String(v)));
      if (v > 1) {
        const op = OPS[idx % 4];
        const isCurrentOp = step.kind === "op" && idx === step.opIdx;
        exprStrip.append(element("span", `choice-tile${isCurrentOp ? " is-selected" : ""}`, op));
      }
    }
    exprBox.append(exprStrip);

    const stackBox = element("section", "bsc-lane");
    stackBox.append(element("h3", "bsc-lane-title", t("สแตกพจน์ (Stack)", "Term stack")));
    const stackRow = element("div", "bsc-stack-box");
    step.stack.forEach((v, idx) => {
      stackRow.append(element("span", `bsc-stack-char${idx === step.stack.length - 1 ? " is-top" : ""}`, String(v)));
    });
    stackBox.append(stackRow);

    stage.replaceChildren(exprBox, stackBox);

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "op") btn.textContent = `${s.op}${s.i}`;
        else btn.textContent = t("สรุป", "Result");
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          clearFeedback(shell);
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
        ? `clumsy(${n}) = ${step.sum}`
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · sum = ${step.sum}`, `Step ${stepIndex} / ${steps.length - 1} · sum = ${step.sum}`),
      done ? "success" : "",
    );
  }

  render();
}
