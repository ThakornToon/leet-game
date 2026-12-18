import {
  DEFAULT_LEN,
  MAX_LEN,
  MIN_LEN,
  buildPartitionPivotSteps,
  randomizePartitionInput,
} from "./partition-pivot-core.js";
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
    title: t("Partition Array According to Given Pivot", "Partition Array According to Given Pivot"),
    description: t(
      "แบ่งตัวเลขออกเป็น 3 กลุ่มตามค่า Pivot (< pivot, = pivot, > pivot) โดยรักษาลำดับเดิมภายในแต่ละกลุ่ม แล้วนำมาต่อกัน",
      "Partition numbers into 3 buckets (< pivot, = pivot, > pivot) preserving relative order, then concatenate them.",
    ),
  });

  let len = DEFAULT_LEN;
  let data = { nums: [9, 12, 5, 10, 14, 3, 10], pivot: 10 };
  let steps = buildPartitionPivotSteps(data.nums, data.pivot);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const inputCard = element("section", "cta-card");
  const bucketsRow = element("div", "vss-stage");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการแบ่ง (คลิกเพื่อข้ามไปขั้นนั้น)", "Partition log (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, inputCard, bucketsRow, logSection);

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
    t("แยก 3 กลุ่มแบบรักษาลำดับ", "3-bucket stable partition"),
    t(
      "สแกนทีละตัวแล้วแยกใส่กลุ่มน้อยกว่า เท่ากับ และมากกว่า pivot จากนั้นนำทั้ง 3 กลุ่มมาต่อกันตามลำดับ",
      "Scan once into less, equal, and greater buckets, then concatenate [...less, ...equal, ...greater].",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สแกน 1 รอบและต่ออาเรย์", "Linear partition"),
    t("อ่านสมาชิกทุกตัว 1 ครั้ง", "Processes every element once."),
    [
      [t("เวลา", "Time"), "O(N)", t("N = ความยาวอาเรย์", "N = array length")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("เก็บ 3 กลุ่มย่อย", "Three partition buckets")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนตัวเลข", "Array length"),
    min: MIN_LEN,
    max: MAX_LEN,
    initial: len,
    onApply(nextLen) {
      stopAuto();
      len = nextLen;
      data = randomizePartitionInput(len);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildPartitionPivotSteps(data.nums, data.pivot);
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
    data = randomizePartitionInput(len);
    rebuild();
  }

  function renderBucket(title, items, isActive) {
    const box = element("section", `vss-box${isActive ? " bsc-lane is-active-lane" : ""}`);
    box.append(element("h3", "vss-box-title", title));
    const row = element("div", "number-tiles");
    if (items.length === 0) {
      row.append(element("span", "bsc-empty", t("(ว่าง)", "(empty)")));
    } else {
      items.forEach((v, idx) => {
        row.append(element("span", `choice-tile${isActive && idx === items.length - 1 ? " is-selected" : " is-matched"}`, String(v)));
      });
    }
    box.append(row);
    return box;
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ค่า Pivot", "Pivot"), String(data.pivot)),
      statBox(t("ขั้นที่", "Step"), `${Math.max(0, step.idx + 1)} / ${data.nums.length}`),
      statBox(t("ค่าปัจจุบัน", "Current"), step.kind === "scan" ? String(step.val) : "-"),
      statBox(t("จัดกลุ่มแล้ว", "Grouped"), `${step.combined.length} / ${data.nums.length}`, done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เตรียมแบ่งกลุ่มรอบ Pivot = ${data.pivot}`, `Ready to partition around pivot = ${data.pivot}`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อจัดกลุ่มตัวเลขทีละตัว`,
        `Press "Next step" to classify each number.`,
      );
      stepMath.textContent = `nums = [${data.nums.join(", ")}],  pivot = ${data.pivot}`;
    } else if (step.kind === "scan") {
      stepKicker.textContent = t(`ตัวที่ ${step.idx + 1} / ${data.nums.length}`, `Item ${step.idx + 1} / ${data.nums.length}`);
      const cmp = step.bucket === "less" ? "<" : step.bucket === "equal" ? "=" : ">";
      stepTitle.textContent = t(`${step.val} ${cmp} ${data.pivot} → ใส่กลุ่ม "${cmp} ${data.pivot}"`, `${step.val} ${cmp} ${data.pivot} → goes to "${cmp} ${data.pivot}"`);
      stepBody.textContent = t(
        `ต่อท้ายในกลุ่มที่เลือกเพื่อรักษาลำดับเดิม`,
        `Appended to its bucket to preserve relative order.`,
      );
      stepMath.textContent = `[${step.less.join(",")}] + [${step.equal.join(",")}] + [${step.greater.join(",")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`แบ่งกลุ่มครบทั้ง ${data.nums.length} ตัวแล้ว`, `Partition complete (${data.nums.length} items)`);
      stepBody.textContent = t(
        `ผลลัพธ์จากการต่อทั้ง 3 กลุ่ม: [${step.combined.join(", ")}]`,
        `Concatenated result: [${step.combined.join(", ")}]`,
      );
      stepMath.textContent = `result = [${step.combined.join(", ")}]`;
      showFeedback(shell, "success", `[${step.combined.join(", ")}]`);
    }

    const inStrip = element("div", "number-tiles");
    data.nums.forEach((v, idx) => {
      const cls = step.kind === "scan" && idx === step.idx ? "is-selected" : idx <= step.idx ? "is-matched" : "";
      inStrip.append(element("span", `choice-tile ${cls}`, String(v)));
    });
    inputCard.replaceChildren(
      element("h3", "cp-section-title", t("อาเรย์ต้นฉบับ (nums)", "Input array (nums)")),
      inStrip,
    );

    bucketsRow.replaceChildren(
      renderBucket(`< ${data.pivot}`, step.less, step.bucket === "less"),
      renderBucket(`= ${data.pivot}`, step.equal, step.bucket === "equal"),
      renderBucket(`> ${data.pivot}`, step.greater, step.bucket === "greater"),
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "scan") btn.textContent = `${s.val}${s.bucket === "less" ? "<" : s.bucket === "equal" ? "=" : ">"}${data.pivot}`;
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
        ? t(`ผลลัพธ์: [${step.combined.join(", ")}]`, `Result: [${step.combined.join(", ")}]`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1}`, `Step ${stepIndex} / ${steps.length - 1}`),
      done ? "success" : "",
    );
  }

  render();
}
