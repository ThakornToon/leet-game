import {
  DEFAULT_LEN,
  MAX_LEN,
  MIN_LEN,
  buildStackSequenceSteps,
  randomizeStackSequences,
} from "./validate-stack-core.js";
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

const AUTO_DELAY_MS = 800;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Validate Stack Sequences", "Validate Stack Sequences"),
    description: t(
      "จำลองการ Push จากลำดับ pushed ลงสแตก และ Pop ออกเมื่อค่าบนสุดของสแตกตรงกับ popped[j] เพื่อตรวจว่าเป็นลำดับที่เป็นไปได้หรือไม่",
      "Simulate pushing from pushed onto a stack and popping whenever the top matches popped[j] to validate the sequence.",
    ),
  });

  let seqLen = DEFAULT_LEN;
  let seq = { pushed: [1, 2, 3, 4, 5], popped: [4, 5, 3, 2, 1] };
  let steps = buildStackSequenceSteps(seq.pushed, seq.popped);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const stage = element("div", "vss-stage");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับคำสั่ง (คลิกเพื่อข้ามไปขั้นนั้น)", "Operation history (click to jump)"));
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
    t("จำลองสแตกแบบ Greedy", "Greedy stack simulation"),
    t(
      "Push ค่าถัดไปจาก pushed ลงสแตก จากนั้นวน Pop ออกตราบใดที่ค่าบนสุดของสแตกตรงกับ popped[j] ถ้าสุดท้ายสแตกว่าง แปลว่าลำดับถูกต้อง",
      "Push the next value from pushed, then greedily pop while the stack top equals popped[j]. The sequence is valid iff the stack ends empty.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("Push และ Pop อย่างละไม่เกิน N ครั้ง", "At most N pushes and N pops"),
    t("สมาชิกแต่ละตัวเข้าและออกจากสแตกอย่างละ 1 ครั้ง", "Each element is pushed and popped at most once."),
    [
      [t("เวลา", "Time"), "O(N)", t("N = ความยาวของลำดับ", "N = length of sequence")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("สแตกชั่วคราว", "Auxiliary stack")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนสมาชิกในลำดับ", "Sequence length"),
    min: MIN_LEN,
    max: MAX_LEN,
    initial: seqLen,
    onApply(nextLen) {
      stopAuto();
      seqLen = nextLen;
      seq = randomizeStackSequences(seqLen);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildStackSequenceSteps(seq.pushed, seq.popped);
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
    seq = randomizeStackSequences(seqLen);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const stackTop = step.stack.length > 0 ? step.stack[step.stack.length - 1] : null;
    const targetPop = step.popIndex < seq.popped.length ? seq.popped[step.popIndex] : null;

    statsRow.replaceChildren(
      statBox(t("Push แล้ว", "Pushed"), `${step.pushIndex} / ${seq.pushed.length}`),
      statBox(t("Pop แล้ว", "Popped"), `${step.popIndex} / ${seq.popped.length}`),
      statBox(t("บนสุดสแตก", "Stack top"), stackTop !== null ? String(stackTop) : "-"),
      statBox(
        t("เป้าหมาย Pop", "Next pop"),
        targetPop !== null ? String(targetPop) : t("ครบ", "Done"),
        done && step.valid,
      ),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t("เตรียมจำลองลำดับ Push / Pop", "Ready to simulate Push / Pop sequence");
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อ Push ค่าจาก pushed ลงสแตก และ Pop เมื่อค่าบนสุดตรงกับ popped[${step.popIndex}] = ${targetPop}`,
        `Press "Next step" to push from pushed and pop whenever stack top equals popped[${step.popIndex}] = ${targetPop}.`,
      );
      stepMath.textContent = `pushed = [${seq.pushed.join(", ")}]  |  popped = [${seq.popped.join(", ")}]`;
    } else if (step.kind === "push") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} · Push`, `Step ${stepIndex} · Push`);
      stepTitle.textContent = t(`Push(${step.value}) ลงบนสุดของสแตก`, `Push(${step.value}) onto the stack`);
      stepBody.textContent = stackTop === targetPop
        ? t(`ตอนนี้บนสุดของสแตก (${stackTop}) ตรงกับ popped[${step.popIndex}] แล้ว — ขั้นถัดไปจะ Pop ออก!`, `Stack top (${stackTop}) now matches popped[${step.popIndex}] — next step will pop!`)
        : t(`บนสุดของสแตก (${stackTop}) ยังไม่ตรงกับ popped[${step.popIndex}] = ${targetPop}`, `Stack top (${stackTop}) does not match popped[${step.popIndex}] = ${targetPop} yet.`);
      stepMath.textContent = `stack = [${step.stack.join(", ")}]   |   target popped[${step.popIndex}] = ${targetPop}`;
    } else if (step.kind === "pop") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} · Pop`, `Step ${stepIndex} · Pop`);
      stepTitle.textContent = t(`Pop(${step.value}) ออกจากสแตก ✓`, `Pop(${step.value}) from the stack ✓`);
      stepBody.textContent = t(
        `ค่าบนสุดตรงกับเป้าหมาย ${step.value} จึงนำออกจากสแตกและเลื่อนตัวชี้ popped ไปตำแหน่งถัดไป`,
        `Top matched target ${step.value}, so it is popped and the popped pointer advances.`,
      );
      stepMath.textContent = `stack = [${step.stack.join(", ")}]   |   ${targetPop !== null ? `next popped[${step.popIndex}] = ${targetPop}` : t("pop ครบทุกตัวแล้ว", "all targets popped")}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = step.valid
        ? t("ลำดับถูกต้อง! สแตกว่างพอดี (true)", "Valid sequence! Stack is empty (true)")
        : t(`ลำดับเป็นไปไม่ได้! ค้างอยู่ในสแตก (false)`, `Invalid sequence! Stack stuck (false)`);
      stepBody.textContent = step.valid
        ? t("สามารถ Push และ Pop ตามลำดับ popped ได้ครบทุกตัว", "All elements were pushed and popped in the exact target order.")
        : t(
          `ไม่มีตัวให้ Push เพิ่มแล้ว แต่บนสุดสแตกคือ ${stackTop} ซึ่งไม่ตรงกับ popped[${step.popIndex}] = ${targetPop}`,
          `No more elements to push, and stack top ${stackTop} does not match popped[${step.popIndex}] = ${targetPop}.`,
        );
      stepMath.textContent = `stack = [${step.stack.join(", ")}]   →   ${step.valid}`;
      showFeedback(
        shell,
        step.valid ? "success" : "error",
        step.valid
          ? t("true — เป็นลำดับ Push/Pop ที่ถูกต้อง", "true — valid stack sequence")
          : t("false — ไม่สามารถเรียงลำดับ Pop นี้ได้", "false — invalid stack sequence"),
      );
    }

    // Build visual stage: Pushed Strip | Stack Tower | Popped Strip
    const pushedBox = element("section", "vss-box");
    pushedBox.append(element("h3", "vss-box-title", t("ลำดับเข้า (pushed)", "Input (pushed)")));
    const pushedStrip = element("div", "number-tiles");
    seq.pushed.forEach((v, idx) => {
      const cls = idx < step.pushIndex ? "is-matched" : idx === step.pushIndex ? "is-selected" : "";
      pushedStrip.append(element("span", `choice-tile ${cls}`, String(v)));
    });
    pushedBox.append(pushedStrip);

    const stackBox = element("section", "vss-box vss-stack-box");
    stackBox.append(element("h3", "vss-box-title", t("สแตก (Stack)", "Stack")));
    const tower = element("div", "vss-stack-tower");
    if (step.stack.length === 0) {
      tower.append(element("div", "vss-stack-empty", t("ว่าง", "Empty")));
    } else {
      [...step.stack].reverse().forEach((v, revIdx) => {
        const isTop = revIdx === 0;
        const matchesTarget = isTop && targetPop !== null && v === targetPop;
        const item = element(
          "div",
          `vss-stack-item${isTop ? " is-top" : ""}${matchesTarget ? " is-match" : ""}`,
          `${v}${isTop ? "  ← top" : ""}`,
        );
        tower.append(item);
      });
    }
    stackBox.append(tower);

    const poppedBox = element("section", "vss-box");
    poppedBox.append(element("h3", "vss-box-title", t("ลำดับออกเป้าหมาย (popped)", "Target (popped)")));
    const poppedStrip = element("div", "number-tiles");
    seq.popped.forEach((v, idx) => {
      const cls = idx < step.popIndex ? "is-matched" : idx === step.popIndex ? "is-selected" : "";
      poppedStrip.append(element("span", `choice-tile ${cls}`, String(v)));
    });
    poppedBox.append(poppedStrip);

    stage.replaceChildren(pushedBox, stackBox, poppedBox);

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const chip = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        chip.type = "button";
        if (s.kind === "intro") chip.textContent = t("เริ่ม", "Start");
        else if (s.kind === "push") chip.textContent = `Push(${s.value})`;
        else if (s.kind === "pop") chip.textContent = `Pop(${s.value})`;
        else chip.textContent = t("สรุป", "Result");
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
        ? step.valid
          ? t("ลำดับถูกต้อง (true)", "Valid sequence (true)")
          : t("ลำดับไม่ถูกต้อง (false)", "Invalid sequence (false)")
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · Stack: [${step.stack.join(", ")}]`, `Step ${stepIndex} / ${steps.length - 1} · Stack: [${step.stack.join(", ")}]`),
      done ? (step.valid ? "success" : "error") : "",
    );
  }

  render();
}
