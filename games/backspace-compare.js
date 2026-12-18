import {
  DEFAULT_LEN,
  MAX_LEN,
  MIN_LEN,
  buildBackspaceSteps,
  randomizeBackspacePair,
} from "./backspace-compare-core.js";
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

const AUTO_DELAY_MS = 750;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

function renderLane(label, str, processedIdx, isActiveLane, activeIdx, stack) {
  const lane = element("section", `bsc-lane${isActiveLane ? " is-active-lane" : ""}`);
  const header = element("div", "bsc-lane-header");
  header.append(
    element("h3", "bsc-lane-title", label),
    element("span", "bsc-stack-badge", `${t("ผลลัพธ์", "Stack")}: "${stack.join("")}"`),
  );

  const tape = element("div", "number-tiles");
  [...str].forEach((ch, idx) => {
    const isCurrent = isActiveLane && idx === activeIdx;
    const isDone = idx <= processedIdx && !isCurrent;
    const tile = element(
      "span",
      `choice-tile${isCurrent ? " is-selected" : ""}${isDone ? " is-matched" : ""}${ch === "#" ? " bsc-backspace" : ""}`,
      ch === "#" ? "⌫ #" : ch,
    );
    tape.append(tile);
  });

  const stackBox = element("div", "bsc-stack-box");
  stackBox.append(element("span", "bsc-stack-label", t("สแตกปัจจุบัน:", "Current stack:")));
  if (stack.length === 0) {
    stackBox.append(element("span", "bsc-empty", t("(ว่าง)", "(empty)")));
  } else {
    stack.forEach((ch, idx) => {
      const chip = element("span", `bsc-stack-char${idx === stack.length - 1 ? " is-top" : ""}`, ch);
      stackBox.append(chip);
    });
  }

  lane.append(header, tape, stackBox);
  return lane;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Backspace String Compare", "Backspace String Compare"),
    description: t(
      "จำลองการพิมพ์และกดลบ (#) ทีละตัวอักษรด้วยสแตก แล้วเปรียบเทียบว่าข้อความสุดท้ายของ S และ T เหมือนกันหรือไม่",
      "Simulate typing and backspace (#) character by character with stacks, then compare whether the final strings S and T match.",
    ),
  });

  let maxLen = DEFAULT_LEN;
  let pair = { s: "ab#c", t: "ad#c" };
  let steps = buildBackspaceSteps(pair.s, pair.t);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const lanesWrap = element("div", "bsc-lanes");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับขั้นตอน (คลิกเพื่อข้ามไปขั้นนั้น)", "Step history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, lanesWrap, logSection);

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
    t("ใช้สแตกจำลองการพิมพ์และลบ", "Simulate typing with a stack"),
    t(
      "อ่านทีละตัวอักษร: ถ้าเป็นตัวอักษรปกติให้ push ลงสแตก ถ้าเป็น '#' ให้ pop ตัวบนสุดออก (ถ้ามี) แล้วเทียบผลลัพธ์ทั้งสองสตริง",
      "Scan each character: push normal letters onto the stack, and pop on '#'. Finally, compare the two resulting strings.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกนทีละตัวอักษร", "Linear scan"),
    t("อ่านทุกตัวอักษรใน S และ T อย่างละ 1 รอบ", "Processes each character in S and T once."),
    [
      [t("เวลา", "Time"), "O(M + N)", t("M, N คือความยาวของ S และ T", "M, N = lengths of S and T")],
      [t("หน่วยความจำ", "Space"), "O(M + N)", t("เก็บสแตกของทั้งสองข้อความ (หรือ O(1) เมื่อเดินย้อนกลับ)", "Stacks for both strings (or O(1) reverse scan)")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวข้อความสูงสุด", "Max string length"),
    min: MIN_LEN,
    max: MAX_LEN,
    initial: maxLen,
    onApply(nextMax) {
      stopAuto();
      maxLen = nextMax;
      pair = randomizeBackspacePair(maxLen);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildBackspaceSteps(pair.s, pair.t);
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
    pair = randomizeBackspacePair(maxLen);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const strS = step.stackS.join("");
    const strT = step.stackT.join("");

    statsRow.replaceChildren(
      statBox(t("ความยาว S / T", "Length S / T"), `${pair.s.length} / ${pair.t.length}`),
      statBox(t("ขั้นที่", "Step"), `${stepIndex} / ${steps.length - 1}`),
      statBox(t("สแตก S", "Stack S"), strS ? `"${strS}"` : '""'),
      statBox(t("สแตก T", "Stack T"), strT ? `"${strT}"` : '""', done && step.equal),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t("เตรียมประมวลผลข้อความ S และ T", "Ready to process strings S and T");
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่ออ่านทีละตัวอักษรจาก S (${pair.s}) แล้วต่อด้วย T (${pair.t})`,
        `Press "Next step" to process S (${pair.s}) and then T (${pair.t}) character by character.`,
      );
      stepMath.textContent = `S = "${pair.s}"   |   T = "${pair.t}"`;
    } else if (step.kind === "step") {
      const label = step.target === "s" ? "S" : "T";
      stepKicker.textContent = t(`กำลังอ่าน ${label}[${step.index}]`, `Reading ${label}[${step.index}]`);
      if (step.action === "push") {
        stepTitle.textContent = t(`พิมพ์ "${step.char}" → Push ลงสแตก ${label}`, `Type "${step.char}" → Push to Stack ${label}`);
        stepBody.textContent = t(`เพิ่มตัวอักษร '${step.char}' เข้าไปด้านบนสุดของสแตก ${label}`, `Appends '${step.char}' onto Stack ${label}.`);
      } else if (step.action === "pop") {
        stepTitle.textContent = t(`เจอ "#" → ลบ '${step.popped}' ออกจากสแตก ${label}`, `Hit "#" → Pop '${step.popped}' from Stack ${label}`);
        stepBody.textContent = t(`เครื่องหมาย # ทำหน้าที่ Backspace ลบตัวอักษรล่าสุดออก`, `'#' acts as backspace and removes the top character.`);
      } else {
        stepTitle.textContent = t(`เจอ "#" แต่สแตก ${label} ว่างอยู่`, `Hit "#" on empty Stack ${label}`);
        stepBody.textContent = t("ไม่มีตัวอักษรให้ลบ สแตกจึงยังว่างเหมือนเดิม", "Nothing to pop; the stack remains empty.");
      }
      stepMath.textContent = `Stack S = "${strS}"   |   Stack T = "${strT}"`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final comparison");
      stepTitle.textContent = step.equal
        ? t(`เหมือนกัน! "${strS}" === "${strT}" (true)`, `Match! "${strS}" === "${strT}" (true)`)
        : t(`ต่างกัน! "${strS}" ≠ "${strT}" (false)`, `Mismatch! "${strS}" ≠ "${strT}" (false)`);
      stepBody.textContent = step.equal
        ? t("หลังประมวลผลเครื่องหมายลบ # ทั้งสองข้อความให้ผลลัพธ์เหมือนกันทุกประการ", "After applying all backspaces, both strings are identical.")
        : t("หลังประมวลผลเครื่องหมายลบ # ทั้งสองข้อความไม่ตรงกัน", "After applying all backspaces, the resulting strings differ.");
      stepMath.textContent = `"${strS}" ${step.equal ? "===" : "!=="} "${strT}"  →  ${step.equal}`;
      showFeedback(
        shell,
        step.equal ? "success" : "error",
        `${step.equal ? "true" : "false"} — "${strS}" ${step.equal ? "===" : "≠"} "${strT}"`,
      );
    }

    lanesWrap.replaceChildren(
      renderLane(
        t("ข้อความ S", "String S"),
        pair.s,
        step.sIndex,
        step.kind === "step" && step.target === "s",
        step.index,
        step.stackS,
      ),
      renderLane(
        t("ข้อความ T", "String T"),
        pair.t,
        step.tIndex,
        step.kind === "step" && step.target === "t",
        step.index,
        step.stackT,
      ),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const chip = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        chip.type = "button";
        if (s.kind === "intro") chip.textContent = t("เริ่ม", "Start");
        else if (s.kind === "step") chip.textContent = `${s.target.toUpperCase()}[${s.index}]:${s.char}`;
        else chip.textContent = t("เทียบ", "Compare");
        chip.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          clearFeedback(shell);
          render();
        });
        return chip;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? step.equal
          ? t(`เหมือนกัน: "${strS}" (true)`, `Matched: "${strS}" (true)`)
          : t(`ต่างกัน: "${strS}" ≠ "${strT}" (false)`, `Different: "${strS}" ≠ "${strT}" (false)`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · S="${strS}" T="${strT}"`, `Step ${stepIndex} / ${steps.length - 1} · S="${strS}" T="${strT}"`),
      done ? (step.equal ? "success" : "error") : "",
    );
  }

  render();
}
