import {
  DEFAULT_N,
  MAX_N,
  MIN_N,
  buildArrayStackSteps,
  randomizeBuildArray,
} from "./build-array-stack-core.js";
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

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Build an Array With Stack Operations", "Build an Array With Stack Operations"),
    description: t(
      "อ่านตัวเลข 1..n ทีละตัว: สั่ง Push ลงสแตกเสมอ และถ้าตัวเลขนั้นไม่อยู่ในเป้าหมาย target ให้สั่ง Pop ออกทันที",
      "Read numbers 1..n sequentially: always Push onto the stack, and immediately Pop if the number is not the next target.",
    ),
  });

  let n = DEFAULT_N;
  let target = [1, 3, 5];
  let steps = buildArrayStackSteps(target, n);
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
  const opsCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับคำสั่ง (คลิกเพื่อข้ามไปขั้นนั้น)", "Step history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, stage, opsCard, logSection);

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
    t("Push ทุกตัวแล้ว Pop ตัวที่ไม่ต้องการ", "Push each stream value, pop unwanted ones"),
    t(
      "ไล่ตัวเลขจาก 1 ไปเรื่อยๆ จนกว่าจะครบเป้าหมาย: ถ้าตรงกับ target[i] ให้เก็บไว้ในสแตก ถ้าไม่ตรงให้ Pop ทิ้งทันที",
      "Iterate v from 1 until all targets are matched: Push v; if v matches target[i], keep it and advance i, else Pop it.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกนสตรีม 1..target.at(-1)", "Single scan up to last target"),
    t("หยุดทันทีเมื่อสร้างครบตามเป้าหมาย", "Stops as soon as the target array is complete."),
    [
      [t("เวลา", "Time"), "O(N)", t("N = ค่าสูงสุดใน target", "N = max target value")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("ไม่ต้องใช้หน่วยความจำเสริมนอกจากผลลัพธ์", "Constant extra space beyond output")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("ขอบเขตตัวเลขสูงสุด (n)", "Max stream value (n)"),
    min: MIN_N,
    max: MAX_N,
    initial: n,
    onApply(nextN) {
      stopAuto();
      const next = randomizeBuildArray(nextN);
      n = next.n;
      target = next.target;
      rebuild();
    },
  });

  function rebuild() {
    steps = buildArrayStackSteps(target, n);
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
    const next = randomizeBuildArray(n);
    target = next.target;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const nextTarget = step.tIdx < target.length ? target[step.tIdx] : null;

    statsRow.replaceChildren(
      statBox(t("สตรีม (v)", "Stream (v)"), step.streamVal > 0 ? String(step.streamVal) : "-"),
      statBox(t("เป้าหมายถัดไป", "Next target"), nextTarget !== null ? String(nextTarget) : t("ครบ", "Done")),
      statBox(t("จำนวนคำสั่ง", "Operations"), String(step.ops.length)),
      statBox(t("ขนาดสแตก", "Stack size"), `${step.stack.length} / ${target.length}`, done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เป้าหมาย target = [${target.join(", ")}]`, `Target = [${target.join(", ")}]`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อเริ่มรับตัวเลขจากสตรีม 1..${n}`,
        `Press "Next step" to stream integers 1..${n}.`,
      );
      stepMath.textContent = `target = [${target.join(", ")}],  n = ${n}`;
    } else if (step.kind === "push") {
      const keep = step.streamVal === target[step.tIdx];
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} · Push`, `Step ${stepIndex} · Push`);
      stepTitle.textContent = keep
        ? t(`Push(${step.streamVal}) → ตรงกับเป้าหมาย เก็บไว้!`, `Push(${step.streamVal}) → matches target, keep it!`)
        : t(`Push(${step.streamVal}) → ไม่ตรงกับ ${target[step.tIdx]}`, `Push(${step.streamVal}) → does not match ${target[step.tIdx]}`);
      stepBody.textContent = keep
        ? t(`ค่า ${step.streamVal} ตรงกับ target[${step.tIdx}] จึงเก็บไว้ในสแตก`, `${step.streamVal} matches target[${step.tIdx}], so it stays on the stack.`)
        : t(`ค่า ${step.streamVal} ไม่ใช่เป้าหมายถัดไป — ขั้นถัดไปจะ Pop ออก`, `${step.streamVal} is not the next target — next step will Pop it.`);
      stepMath.textContent = `stack = [${step.stack.join(", ")}]`;
    } else if (step.kind === "pop") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} · Pop`, `Step ${stepIndex} · Pop`);
      stepTitle.textContent = t(`Pop() นำ ${step.streamVal} ออกจากสแตก`, `Pop() removes ${step.streamVal} from stack`);
      stepBody.textContent = t(
        `เพราะ ${step.streamVal} ไม่อยู่ในลำดับเป้าหมาย จึงลบออกจากสแตก`,
        `Since ${step.streamVal} is not needed, remove it immediately.`,
      );
      stepMath.textContent = `stack = [${step.stack.join(", ")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`สร้างอาเรย์ [${target.join(", ")}] สำเร็จ!`, `Built [${target.join(", ")}] successfully!`);
      stepBody.textContent = t(
        `ใช้ทั้งหมด ${step.ops.length} คำสั่ง`,
        `Completed in ${step.ops.length} stack operations.`,
      );
      stepMath.textContent = `ops = [${step.ops.join(", ")}]`;
      showFeedback(shell, "success", `${step.ops.length} ops: [${step.ops.join(", ")}]`);
    }

    const streamBox = element("section", "vss-box");
    streamBox.append(element("h3", "vss-box-title", t("สตรีมตัวเลข 1..n", "Stream 1..n")));
    const streamStrip = element("div", "number-tiles");
    for (let v = 1; v <= n; v += 1) {
      const cls = v === step.streamVal && !done ? "is-selected" : v < step.streamVal || done ? "is-matched" : "";
      streamStrip.append(element("span", `choice-tile ${cls}`, String(v)));
    }
    streamBox.append(streamStrip);

    const stackBox = element("section", "vss-box vss-stack-box");
    stackBox.append(element("h3", "vss-box-title", t("สแตก (Stack)", "Stack")));
    const tower = element("div", "vss-stack-tower");
    if (step.stack.length === 0) {
      tower.append(element("div", "vss-stack-empty", t("ว่าง", "Empty")));
    } else {
      [...step.stack].reverse().forEach((v, revIdx) => {
        tower.append(element("div", `vss-stack-item${revIdx === 0 ? " is-top" : ""}`, String(v)));
      });
    }
    stackBox.append(tower);

    const targetBox = element("section", "vss-box");
    targetBox.append(element("h3", "vss-box-title", t("เป้าหมาย (target)", "Target")));
    const targetStrip = element("div", "number-tiles");
    target.forEach((v, idx) => {
      const matched = idx < step.tIdx || (step.kind === "push" && v === step.streamVal) || done;
      targetStrip.append(element("span", `choice-tile${matched ? " is-matched" : ""}`, String(v)));
    });
    targetBox.append(targetStrip);

    stage.replaceChildren(streamBox, stackBox, targetBox);

    const opsStrip = element("div", "number-tiles");
    if (step.ops.length === 0) {
      opsStrip.append(element("span", "bsc-empty", t("ยังไม่มีคำสั่ง []", "No operations yet []")));
    } else {
      step.ops.forEach((op, idx) => {
        opsStrip.append(
          element(
            "span",
            `choice-tile${idx === step.ops.length - 1 && !done ? " is-selected" : ""}${op === "Pop" ? " bsc-backspace" : " is-matched"}`,
            op,
          ),
        );
      });
    }
    opsCard.replaceChildren(
      element("h3", "cp-section-title", t("คำสั่งที่ใช้ (Operations)", "Operations")),
      opsStrip,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "push") btn.textContent = `Push(${s.streamVal})`;
        else if (s.kind === "pop") btn.textContent = `Pop(${s.streamVal})`;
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
        ? t(`เสร็จสมบูรณ์ · ใช้ ${step.ops.length} คำสั่ง`, `Complete · ${step.ops.length} operations`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · Stack: [${step.stack.join(", ")}]`, `Step ${stepIndex} / ${steps.length - 1} · Stack: [${step.stack.join(", ")}]`),
      done ? "success" : "",
    );
  }

  render();
}
