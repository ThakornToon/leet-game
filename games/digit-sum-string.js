import {
  DEFAULT_LEN,
  MAX_LEN,
  MIN_LEN,
  buildDigitSumSteps,
  randomizeDigitSumInput,
} from "./digit-sum-string-core.js";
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

const AUTO_DELAY_MS = 950;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Calculate Digit Sum of a String", "Calculate Digit Sum of a String"),
    description: t(
      "แบ่งสตริงตัวเลขออกเป็นกลุ่มละ k หลัก บวกผลรวมเลขโดดของแต่ละกลุ่มแล้วนำมาต่อกัน ทำซ้ำจนความยาวไม่เกิน k",
      "Split the digit string into groups of size k, sum each group's digits, and concatenate until length ≤ k.",
    ),
  });

  let maxLen = DEFAULT_LEN;
  let data = { s: "11111222223", k: 3 };
  let steps = buildDigitSumSteps(data.s, data.k);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const groupsCard = element("section", "cta-card");
  const resultCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับรอบ (คลิกเพื่อข้ามไปขั้นนั้น)", "Round history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, groupsCard, resultCard, logSection);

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
    t("แบ่งกลุ่มขนาด k แล้วรวมเลขโดด", "Chunk into size k and sum digits"),
    t(
      "ตราบใดที่ความยาวสตริง > k ให้แบ่งเป็นท่อนละ k ตัว บวกเลขโดดในแต่ละท่อน แล้วนำผลลัพธ์มาต่อเป็นสตริงใหม่",
      "While s.length > k, split into chunks of length k, sum digits per chunk, and concatenate the sums.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ลดความยาวสตริงลงทุกรอบ", "Shrinking string rounds"),
    t("ความยาวลดลงอย่างรวดเร็วตามตัวหาร k", "Length shrinks rapidly each round."),
    [
      [t("เวลา", "Time"), "O(N)", t("N = ความยาวเริ่มต้นของสตริง", "N = initial string length")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("สตริงผลลัพธ์ในแต่ละรอบ", "Round string buffer")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวสตริงเริ่มต้น", "Initial string length"),
    min: MIN_LEN,
    max: MAX_LEN,
    initial: maxLen,
    onApply(nextLen) {
      stopAuto();
      maxLen = nextLen;
      data = randomizeDigitSumInput(maxLen);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildDigitSumSteps(data.s, data.k);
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
    data = randomizeDigitSumInput(maxLen);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("รอบที่", "Round"), String(step.round)),
      statBox(t("ขนาดกลุ่ม (k)", "Group size (k)"), String(data.k)),
      statBox(t("ความยาวปัจจุบัน", "Current length"), String(step.after.length)),
      statBox(t("เงื่อนไขหยุด", "Done (≤ k)"), step.after.length <= data.k ? t("ครบ", "Yes") : t("ทำต่อ", "No"), done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`สตริงเริ่มต้น "${data.s}" (ยาว ${data.s.length}, k = ${data.k})`, `Initial "${data.s}" (len ${data.s.length}, k = ${data.k})`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อแบ่งกลุ่มละ ${data.k} หลักและรวมผลลัพธ์`,
        `Press "Next step" to group by ${data.k} digits and sum each group.`,
      );
      stepMath.textContent = `s = "${data.s}"`;
    } else if (step.kind === "round") {
      stepKicker.textContent = t(`รอบที่ ${step.round}`, `Round ${step.round}`);
      stepTitle.textContent = t(
        `แบ่งเป็น ${step.groups.length} กลุ่ม → รวมได้ "${step.after}"`,
        `Split into ${step.groups.length} group(s) → "${step.after}"`,
      );
      stepBody.textContent = step.after.length <= data.k
        ? t(`ความยาวใหม่คือ ${step.after.length} (≤ ${data.k}) จึงหยุดได้`, `New length is ${step.after.length} (≤ ${data.k}), so we stop.`)
        : t(`ความยาวใหม่คือ ${step.after.length} (> ${data.k}) ต้องทำรอบถัดไป`, `New length is ${step.after.length} (> ${data.k}), continue to next round.`);
      stepMath.textContent = step.groups.map((g) => `"${g.chunk}"→${g.sum}`).join("  |  ");
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`คำตอบสุดท้ายคือ "${step.after}"`, `Final string: "${step.after}"`);
      stepBody.textContent = t(
        `ความยาวเหลือ ${step.after.length} หลัก (≤ ${data.k})`,
        `Length is ${step.after.length} (≤ ${data.k}).`,
      );
      stepMath.textContent = `result = "${step.after}"`;
      showFeedback(shell, "success", `"${step.after}"`);
    }

    const groupsGrid = element("div", "cp-trips-grid");
    if (step.groups.length === 0) {
      groupsGrid.append(element("span", "bsc-empty", t("ยังไม่มีการแบ่งกลุ่มในขั้นนี้", "No grouping in this step")));
    } else {
      step.groups.forEach((g) => {
        const card = element("div", "cp-trip-chip is-active");
        card.append(
          element("strong", "", `"${g.chunk}"`),
          element("span", "", `${[...g.chunk].join("+")} = ${g.sum}`),
        );
        groupsGrid.append(card);
      });
    }
    groupsCard.replaceChildren(
      element("h3", "cp-section-title", t("กลุ่มที่แบ่งและผลรวม", "Groups & digit sums")),
      groupsGrid,
    );

    const strStrip = element("div", "number-tiles");
    [...step.after].forEach((ch) => {
      strStrip.append(element("span", `choice-tile${done ? " is-matched" : ""}`, ch));
    });
    resultCard.replaceChildren(
      element("h3", "cp-section-title", t(`สตริงปัจจุบัน ("${step.after}")`, `Current string ("${step.after}")`)),
      strStrip,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "round") btn.textContent = `R${s.round}: "${s.after}"`;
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
        ? t(`ผลลัพธ์: "${step.after}"`, `Result: "${step.after}"`)
        : t(`รอบที่ ${step.round} · "${step.after}"`, `Round ${step.round} · "${step.after}"`),
      done ? "success" : "",
    );
  }

  render();
}
