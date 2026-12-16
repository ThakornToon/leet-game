import {
  MAX_COOLDOWN,
  MAX_TASKS,
  MIN_COOLDOWN,
  MIN_TASKS,
  buildTaskSchedulerSteps,
  randomizeTaskParams,
} from "./task-scheduler-core.js";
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

const AUTO_DELAY_MS = 900;

function statChip(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Task Scheduler", "Task Scheduler"),
    description: t(
      "จัดตารางงาน CPU ทีละรอบเวลา งานชนิดเดียวกันต้องพักอย่างน้อย n รอบก่อนทำซ้ำ ดูการเลือกงานที่เหลือมากที่สุดแบบ Greedy ทีละขั้น",
      "Schedule CPU tasks one tick at a time with cooldown n between identical tasks. Watch the greedy scheduler pick the most frequent ready task step by step.",
    ),
  });

  let tasks = ["A", "A", "A", "B", "B", "B"];
  let cooldown = 2;
  let steps = buildTaskSchedulerSteps(tasks, cooldown);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  stepCard.append(stepKicker, stepTitle, stepBody);

  const tasksSection = element("section", "obp-log-section");
  const tasksTitle = element("p", "obp-log-title", t("สถานะงานคงเหลือและระยะพัก (Cooldown)", "Remaining tasks & cooldown status"));
  const tasksStrip = element("div", "number-tiles");
  tasksSection.append(tasksTitle, tasksStrip);

  const timelineSection = element("section", "obp-log-section");
  const timelineTitle = element("p", "obp-log-title", t("ไทม์ไลน์การทำงานของ CPU", "CPU execution timeline"));
  const timelineStrip = element("div", "number-tiles");
  timelineSection.append(timelineTitle, timelineStrip);

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ประวัติแต่ละรอบ (คลิกเพื่อข้ามไปขั้นนั้น)", "Tick history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, tasksSection, timelineSection, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด Greedy", "Greedy strategy"),
    t("เลือกงานที่เหลือมากที่สุดที่พร้อมทำเสมอ", "Always pick the most frequent ready task"),
    t(
      "งานที่มีจำนวนคงเหลือมากที่สุดเป็นตัวกำหนดความยาวทั้งหมด จึงควรทำทันทีที่พ้นระยะพัก n รอบ ถ้ายังติดพักทุกงานจึงปล่อย CPU ว่าง (idle)",
      "The task with the highest remaining count drives the total schedule length, so execute it as soon as its cooldown expires. Only insert idle when no task is ready.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("Heap / สูตรความถี่สูงสุด", "Max-heap vs frequency formula"),
    t("จำลองทีละรอบด้วย heap หรือคำนวณความยาวตรง ๆ ด้วยสูตร", "Simulate tick-by-tick or compute directly from max frequency."),
    [
      [t("จำลองทีละรอบ", "Greedy + Queue"), "O(T · log K)", t("T ช่วงเวลา, K ชนิดงาน", "T intervals, K task types")],
      [t("สูตรคณิตศาสตร์", "Math formula"), "O(N)", t("max(N, (maxFreq-1)(n+1) + ties)", "max(N, (maxFreq-1)(n+1) + ties)")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("จำนวนช่วงเวลาน้อยที่สุดทั้งหมด", "Minimum total intervals"),
    placeholder: "8",
    type: "number",
    min: 1,
    step: 1,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่จำนวนช่วงเวลา", "Enter the total intervals.") };
      }
      const parsed = Number(value);
      const expected = steps.length - 1;
      if (!Number.isInteger(parsed) || parsed < 1) {
        return { ok: false, message: t("ใส่จำนวนเต็มบวก", "Enter a positive integer.") };
      }
      if (parsed !== expected) {
        return { ok: false, message: t(`ยังไม่ตรง ลองเดินไทม์ไลน์ให้ครบเพื่อดูคำตอบ`, `Not quite. Walk through the timeline to check.`) };
      }
      return { ok: true, message: t(`ถูกต้อง! ใช้เวลาน้อยที่สุด ${expected} ช่วงเวลา`, `Correct! Minimum intervals = ${expected}.`) };
    },
  });

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดจำนวนงานและระยะพัก n", "Set task count and cooldown n"),
  );
  const countField = labelledInput(t(`จำนวนงาน (${MIN_TASKS}–${MAX_TASKS})`, `Tasks (${MIN_TASKS}–${MAX_TASKS})`), {
    type: "number",
    value: tasks.length,
    min: MIN_TASKS,
    max: MAX_TASKS,
    step: 1,
  });
  const coolField = labelledInput(t(`ระยะพัก n (${MIN_COOLDOWN}–${MAX_COOLDOWN})`, `Cooldown n (${MIN_COOLDOWN}–${MAX_COOLDOWN})`), {
    type: "number",
    value: cooldown,
    min: MIN_COOLDOWN,
    max: MAX_COOLDOWN,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มงานใหม่", "Apply size & randomize"), applySettings, "button-outline");
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  coolField.input.addEventListener("input", () => coolField.input.setCustomValidity(""));
  settings.append(countField.label, coolField.label, applyButton);

  function applySettings() {
    const tc = countField.input.valueAsNumber;
    const cd = coolField.input.valueAsNumber;
    countField.input.setCustomValidity(Number.isInteger(tc) && tc >= MIN_TASKS && tc <= MAX_TASKS ? "" : t(`ใส่ ${MIN_TASKS}–${MAX_TASKS}`, `Enter ${MIN_TASKS}–${MAX_TASKS}`));
    coolField.input.setCustomValidity(Number.isInteger(cd) && cd >= MIN_COOLDOWN && cd <= MAX_COOLDOWN ? "" : t(`ใส่ ${MIN_COOLDOWN}–${MAX_COOLDOWN}`, `Enter ${MIN_COOLDOWN}–${MAX_COOLDOWN}`));
    if (!countField.input.reportValidity() || !coolField.input.reportValidity()) return;
    stopAuto();
    const next = randomizeTaskParams({ taskCount: tc, cooldown: cd });
    tasks = next.tasks;
    cooldown = next.cooldown;
    rebuild();
  }

  function rebuild() {
    steps = buildTaskSchedulerSteps(tasks, cooldown);
    stepIndex = 0;
    countField.input.value = String(tasks.length);
    coolField.input.value = String(cooldown);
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
    const next = randomizeTaskParams();
    tasks = next.tasks;
    cooldown = next.cooldown;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statChip(t("จำนวนงาน", "Tasks"), String(tasks.length)),
      statChip(t("ระยะพัก n", "Cooldown n"), String(cooldown)),
      statChip(t("รอบเวลา", "Tick"), `${step.tick} / ${steps.length - 1}`),
      statChip(t("Idle สะสม", "Idle slots"), String(step.idleCount), true),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เตรียมจัดตารางงาน ${tasks.length} ชิ้น (n = ${cooldown})`, `Ready to schedule ${tasks.length} tasks (n = ${cooldown})`);
      stepBody.textContent = t(`กด "ขั้นถัดไป" เพื่อเลือกงานที่เหลือมากที่สุดและพร้อมทำในแต่ละรอบ`, `Press "Next step" to pick the most frequent ready task at each tick.`);
    } else if (step.chosen === "idle") {
      stepKicker.textContent = t(`รอบที่ ${step.tick}`, `Tick ${step.tick}`);
      stepTitle.textContent = t(`รอบที่ ${step.tick}: CPU ว่าง (idle)`, `Tick ${step.tick}: CPU idle`);
      stepBody.textContent = t(
        `งานที่เหลือทั้งหมดยังติดระยะพัก (cooldown) จึงต้องปล่อยว่าง 1 รอบ`,
        `All remaining tasks are still in cooldown, so the CPU must stay idle for 1 tick.`,
      );
    } else {
      stepKicker.textContent = done ? t(`สรุปผลลัพธ์ · รอบที่ ${step.tick}`, `Complete · Tick ${step.tick}`) : t(`รอบที่ ${step.tick}`, `Tick ${step.tick}`);
      stepTitle.textContent = t(`รอบที่ ${step.tick}: รันงาน ${step.chosen}`, `Tick ${step.tick}: run task ${step.chosen}`);
      stepBody.textContent =
        step.remaining[step.chosen] > 0
          ? t(
              `เลือก ${step.chosen} (เหลือมากสุดและพร้อมทำ) เหลืออีก ${step.remaining[step.chosen]} ชิ้น และพักจนถึงรอบ ${step.readyAt[step.chosen] + 1}`,
              `Picked ${step.chosen} (highest ready count). ${step.remaining[step.chosen]} left; cooling down until tick ${step.readyAt[step.chosen] + 1}.`,
            )
          : t(`เลือก ${step.chosen} เป็นชิ้นสุดท้ายของงานชนิดนี้แล้ว`, `Picked the last remaining ${step.chosen} task.`);
    }

    const keys = Object.keys(step.remaining).sort();
    tasksStrip.replaceChildren(
      ...keys.map((k) => {
        const rem = step.remaining[k];
        const wait = Math.max(0, step.readyAt[k] - step.tick);
        const cls = [
          "stat-chip",
          step.chosen === k ? "is-active" : "",
          rem === 0 ? "is-matched" : "",
        ]
          .filter(Boolean)
          .join(" ");
        const suffix = rem === 0 ? t(" (ครบ)", " (done)") : wait > 0 ? t(` (พัก ${wait})`, ` (wait ${wait})`) : "";
        return element("span", cls, `${k}: ${rem}${suffix}`);
      }),
    );

    timelineStrip.replaceChildren(
      ...(step.timeline.length === 0
        ? [element("span", "module-side-description", t("ยังไม่มีงานถูกรัน", "No intervals scheduled yet."))]
        : step.timeline.map((item, idx) =>
            element(
              "span",
              `choice-tile${item === "idle" ? "" : " is-selected"}${idx === step.timeline.length - 1 ? " is-current" : ""}`,
              item === "idle" ? "idle" : item,
            ),
          )),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent = idx === 0 ? t("เริ่ม", "Start") : `${s.tick}:${s.chosen}`;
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
        ? t(`จัดตารางครบทุกงาน ใช้ทั้งหมด ${steps.length - 1} ช่วงเวลา`, `All tasks scheduled in ${steps.length - 1} intervals.`)
        : t(`รอบที่ ${step.tick} / ${steps.length - 1}`, `Tick ${step.tick} / ${steps.length - 1}`),
      done ? "success" : "",
    );
  }

  render();
}
