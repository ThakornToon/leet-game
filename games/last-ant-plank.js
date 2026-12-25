import {
  DEFAULT_PLANK,
  MAX_PLANK,
  MIN_PLANK,
  buildLastAntSteps,
  randomizeAntsOnPlank,
} from "./last-ant-plank-core.js";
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

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Last Moment Before All Ants Fall Out of a Plank", "Last Moment Before All Ants Fall Out of a Plank"),
    description: t(
      "มดเดินด้วยความเร็ว 1 หน่วย/วินาที เมื่อชนกันจะหันกลับ (ซึ่งเทียบเท่ากับเดินทะลุผ่านกัน!) ติดตามวินาทีสุดท้ายที่มดยังอยู่บนไม้",
      "Ants walk at 1 unit/sec and bounce on collision (equivalent to passing right through!). Track the last second any ant is still on the plank.",
    ),
  });

  let n = DEFAULT_PLANK;
  let data = { left: [4, 3], right: [0, 1] };
  let steps = buildLastAntSteps(n, data.left, data.right);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const plankCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("เวลาทีละวินาที (คลิกเพื่อข้ามไปขั้นนั้น)", "Timeline (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, plankCard, logSection);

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
    t("การชนกันเทียบเท่ากับเดินผ่านกัน", "Collisions equal passing through"),
    t(
      "เมื่อมดสองตัวชนกันแล้วกลับทิศ หากไม่สนใจชื่อตัวตน ภาพรวมจะเหมือนมดเดินทะลุผ่านกันตรงๆ วินาทีสุดท้ายที่ยังมีมดอยู่บนไม้จึงเป็น max(left) และ max(n - right)",
      "When two ants collide and reverse, ignoring identities makes it identical to passing through each other: the last second with ants on the plank is max(max(left), max(n - right)).",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("หาวินาทีสุดท้ายที่มดอยู่บนไม้ใน 1 รอบ", "Find the last second an ant is on the plank in one pass"),
    t("ตรวจตำแหน่งเริ่มต้นของมดทุกตัวเพียงครั้งเดียว", "Checks each ant's starting coordinate once."),
    [
      [t("เวลา", "Time"), "O(L + R)", t("จำนวนมดทั้งหมด", "Total number of ants")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("ตัวแปรเก็บค่าสูงสุด", "Constant max tracker")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวไม้ (n)", "Plank length (n)"),
    min: MIN_PLANK,
    max: MAX_PLANK,
    initial: n,
    onApply(nextN) {
      stopAuto();
      const next = randomizeAntsOnPlank(nextN);
      n = next.n;
      data = { left: next.left, right: next.right };
      rebuild();
    },
  });

  function rebuild() {
    steps = buildLastAntSteps(n, data.left, data.right);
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
    const next = randomizeAntsOnPlank(n);
    data = { left: next.left, right: next.right };
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const fallTime = step.maxTime + 1;

    statsRow.replaceChildren(
      statBox(t("ความยาวไม้ (n)", "Plank (n)"), String(n)),
      statBox(t("เวลา (t)", "Time (t)"), `${step.time}s`),
      statBox(t("มดบนไม้", "Ants on plank"), String(step.remaining)),
      statBox(t("เวลาสุดท้าย", "Last moment"), `${step.maxTime}s`, done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น (t = 0)", "Initial (t = 0)");
      stepTitle.textContent = t(`ไม้ยาว ${n} · มดเดินซ้าย [${data.left.join(",")}] · เดินขวา [${data.right.join(",")}]`, `Plank ${n} · Left [${data.left.join(",")}] · Right [${data.right.join(",")}]`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อดูตำแหน่งของมดในแต่ละวินาที`,
        `Press "Next step" to advance time by 1 second.`,
      );
      stepMath.textContent = `max(left) = ${Math.max(0, ...data.left)},  max(n - right) = ${Math.max(0, ...data.right.map((p) => n - p))}`;
    } else if (!done) {
      stepKicker.textContent = t(`วินาทีที่ ${step.time}`, `Second ${step.time}`);
      stepTitle.textContent = t(`t = ${step.time}s · ยังมีมดอยู่บนไม้ ${step.remaining} ตัว`, `t = ${step.time}s · ${step.remaining} ant(s) on plank`);
      stepBody.textContent = t(
        "มดทุกตัวขยับไปตามทิศทางของตัวเองอีก 1 หน่วย",
        "Every ant moves 1 unit in its direction.",
      );
      stepMath.textContent = `left@${step.time}s = [${step.activeLeft.join(", ")}]  |  right@${step.time}s = [${step.activeRight.join(", ")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(
        `มดตัวสุดท้ายตกจากไม้ที่วินาทีที่ ${fallTime} (วินาทีสุดท้ายบนไม้: ${step.maxTime})`,
        `Last ant falls at second ${fallTime} (last second on plank: ${step.maxTime})`,
      );
      stepBody.textContent = t(
        `สูตรลัด: max(ตำแหน่งเดินซ้าย, n - ตำแหน่งเดินขวา) = ${step.maxTime} (วินาทีสุดท้ายที่ยังมีมดอยู่บนไม้); มดตกที่วินาที ${fallTime}`,
        `Short formula: max(...) = ${step.maxTime} (last second any ant is still on the plank); the ants fall at second ${fallTime}.`,
      );
      stepMath.textContent = `lastMoment = ${step.maxTime}`;
      showFeedback(shell, "success", t(
        `วินาทีสุดท้ายบนไม้: ${step.maxTime} · ตกที่ ${fallTime}`,
        `Last second on plank: ${step.maxTime} · falls at ${fallTime}`,
      ));
    }

    const plankRow = element("div", "cta-target-row");
    for (let pos = 0; pos <= n; pos += 1) {
      const hasL = step.activeLeft.includes(pos);
      const hasR = step.activeRight.includes(pos);
      const tokens = [];
      if (hasL) tokens.push("←");
      if (hasR) tokens.push("→");
      const slot = element("div", `cta-slot${tokens.length > 0 ? " is-inserted" : ""}`);
      slot.append(
        element("strong", "cta-slot-val", tokens.length > 0 ? tokens.join(" ") : "·"),
        element("span", "cta-slot-idx", String(pos)),
      );
      plankRow.append(slot);
    }
    plankCard.replaceChildren(
      element("h3", "cp-section-title", t(`กระดานไม้ (0 ถึง ${n})`, `Plank (0 to ${n})`)),
      plankRow,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent = `t=${s.time}s`;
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
        ? t(
          `มดตัวสุดท้ายตกที่ t = ${fallTime}s (วินาทีสุดท้ายบนไม้: ${step.maxTime}s)`,
          `Last moment: ${step.maxTime}s; falls at t = ${fallTime}s`,
        )
        : t(`เวลา t = ${step.time}s / ${step.maxTime}s`, `Time t = ${step.time}s / ${step.maxTime}s`),
      done ? "success" : "",
    );
  }

  render();
}
