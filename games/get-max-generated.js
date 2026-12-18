import {
  DEFAULT_N,
  MAX_N,
  MIN_N,
  buildGeneratedArraySteps,
  randomizeGeneratedN,
} from "./get-max-generated-core.js";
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
    title: t("Get Maximum in Generated Array", "Get Maximum in Generated Array"),
    description: t(
      "สร้างอาเรย์ nums[0..n] ตามกติกา: nums[2k] = nums[k] และ nums[2k+1] = nums[k] + nums[k+1] แล้วติดตามค่าสูงสุด",
      "Generate nums[0..n] using nums[2k] = nums[k] and nums[2k+1] = nums[k] + nums[k+1], and track the maximum value.",
    ),
  });

  let n = DEFAULT_N;
  let steps = buildGeneratedArraySteps(n);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const arrayCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับดัชนี (คลิกเพื่อข้ามไปขั้นนั้น)", "Index history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, arrayCard, logSection);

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
    t("สร้างค่าตามดัชนีคู่และคี่", "Parity-based recurrence"),
    t(
      "เริ่มจาก nums[0]=0, nums[1]=1 จากนั้นเติมตำแหน่ง i=2..n โดยอ้างอิงจากตำแหน่ง i/2 (และ i/2 + 1 เมื่อ i เป็นคี่) พร้อมเก็บค่าสูงสุด",
      "Initialize nums[0]=0, nums[1]=1, then fill i=2..n from i/2 (and i/2 + 1 when i is odd) while tracking the running maximum.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("คำนวณทีละช่อง 1 รอบ", "Linear DP pass"),
    t("แต่ละดัชนีคำนวณได้ใน O(1) จากช่องก่อนหน้า", "Each index takes O(1) from earlier entries."),
    [
      [t("เวลา", "Time"), "O(n)", t("วนลูป i = 2..n", "Loop i = 2..n")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("อาเรย์ nums ขนาด n+1", "Array of size n+1")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("ขอบเขตค่า n", "Upper bound for n"),
    min: MIN_N,
    max: MAX_N,
    initial: n,
    onApply(nextN) {
      stopAuto();
      n = randomizeGeneratedN(nextN);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildGeneratedArraySteps(n);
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
    n = randomizeGeneratedN(MAX_N);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ค่า n", "n"), String(n)),
      statBox(t("ดัชนี (i)", "Index (i)"), step.i >= 0 ? String(step.i) : "-"),
      statBox(t("ค่า nums[i]", "nums[i]"), step.kind === "gen" ? String(step.val) : "-"),
      statBox(t("ค่าสูงสุด (Max)", "Max value"), String(step.maxVal), done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`ตั้งค่าเริ่มต้น nums[0] = 0, nums[1] = 1 (n = ${n})`, `Initialized nums[0] = 0, nums[1] = 1 (n = ${n})`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อคำนวณ nums[2] ถึง nums[${n}]`,
        `Press "Next step" to compute nums[2] through nums[${n}].`,
      );
      stepMath.textContent = `nums[0] = 0,  nums[1] = 1`;
    } else if (step.kind === "gen") {
      const half = Math.floor(step.i / 2);
      const isEven = step.i % 2 === 0;
      stepKicker.textContent = t(`ดัชนี i = ${step.i} (${isEven ? "เลขคู่" : "เลขคี่"})`, `Index i = ${step.i} (${isEven ? "even" : "odd"})`);
      stepTitle.textContent = `nums[${step.i}] = ${step.val}`;
      stepBody.textContent = isEven
        ? t(`i เป็นเลขคู่ จึงคัดลอกค่าจาก nums[${half}]`, `i is even, so copy from nums[${half}].`)
        : t(`i เป็นเลขคี่ จึงนำ nums[${half}] + nums[${half + 1}]`, `i is odd, so sum nums[${half}] + nums[${half + 1}].`);
      stepMath.textContent = isEven
        ? `nums[${step.i}] = nums[${half}] = ${step.val}   |   max = ${step.maxVal}`
        : `nums[${step.i}] = nums[${half}] + nums[${half + 1}] = ${step.nums[half]} + ${step.nums[half + 1]} = ${step.val}   |   max = ${step.maxVal}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`ค่าสูงสุดในอาเรย์คือ ${step.maxVal}`, `Maximum value in array is ${step.maxVal}`);
      stepBody.textContent = t(
        `สร้างครบทั้ง ${n + 1} ช่องเรียบร้อยแล้ว`,
        `All ${n + 1} entries generated.`,
      );
      stepMath.textContent = `max(nums) = ${step.maxVal}`;
      showFeedback(shell, "success", `Max = ${step.maxVal}`);
    }

    const row = element("div", "cta-target-row");
    step.nums.forEach((v, idx) => {
      const isCurrent = step.kind === "gen" && idx === step.i;
      const isParent = step.kind === "gen" && step.parents.includes(idx);
      const isMax = done && v === step.maxVal;
      const slot = element("div", `cta-slot${isCurrent || isMax ? " is-inserted" : ""}${isParent ? " is-shifted" : ""}`);
      slot.append(
        element("strong", "cta-slot-val", v === null ? "·" : String(v)),
        element("span", "cta-slot-idx", `[${idx}]`),
      );
      row.append(slot);
    });
    arrayCard.replaceChildren(
      element("h3", "cp-section-title", t("อาเรย์ nums[0..n]", "Array nums[0..n]")),
      row,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "gen") btn.textContent = `[${s.i}]=${s.val}`;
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
        ? t(`ค่าสูงสุด: ${step.maxVal}`, `Maximum: ${step.maxVal}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · Max ปัจจุบัน: ${step.maxVal}`, `Step ${stepIndex} / ${steps.length - 1} · Current max: ${step.maxVal}`),
      done ? "success" : "",
    );
  }

  render();
}
