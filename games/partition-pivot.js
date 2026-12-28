import {
  DEFAULT_LEN,
  MAX_LEN,
  MIN_LEN,
  buildPartitionPivotSteps,
  randomizePartitionInput,
} from "./partition-pivot-core.js?v=2";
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

function formatResult(result) {
  return `[${result.map((value) => (value === null ? "·" : value)).join(", ")}]`;
}

export function mount(root) {
  root.classList.add("partition-pivot-game");

  const shell = createGameShell(root, {
    title: t("Partition Array According to Given Pivot", "Partition Array According to Given Pivot"),
    description: t(
      "นับจำนวนตัวที่ <, = และ > pivot ก่อน แล้วตั้งตำแหน่ง lessPos/equalPos/greaterPos และเติม result ตามลำดับ nums เดิม",
      "Count values below, equal to, and above pivot first, set the three write positions, then fill result in the original nums order.",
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
  const resultCard = element("section", "pp-result-card");
  const resultTitle = element("h3", "pp-result-title", "");
  const resultRow = element("div", "pp-result");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการแบ่ง (คลิกเพื่อข้ามไปขั้นนั้น)", "Partition log (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, inputCard, bucketsRow, resultCard, logSection);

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
    t("นับก่อนแล้วค่อยเติม", "Count first, then fill"),
    t(
      "ลูปแรกนับจำนวน < pivot, = pivot, > pivot ใน nums จากนั้นตั้ง lessPos = 0, equalPos = lessCount, greaterPos = lessCount + equalCount ลูปที่สองวน nums เดิมและเขียนแต่ละคุณค่าลงใน result ที่ตำแหน่งของกลุ่มมัน ช่องที่ยังไม่เขียนจะเป็น · จนกว่าลูปที่สองจะถึง",
      "The first loop counts <, =, and > pivot. Then set lessPos = 0, equalPos = lessCount, and greaterPos = lessCount + equalCount. The second loop walks nums again and writes each value to its group's position; slots not written yet stay · until later steps fill them.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("สองลูปเชิงเส้น", "Two linear passes"),
    t("วน nums สองครั้งและเขียน result หนึ่งครั้ง", "Walks nums twice and writes result once."),
    [
      [t("เวลา", "Time"), "O(N)", t("N = ความยาวอาเรย์", "N = array length")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("เก็บ result และกลุ่มย่อย", "Result array plus buckets")],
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
    const box = element("section", `vss-box${isActive ? " is-active" : ""}`);
    box.append(element("h3", "vss-box-title", title));
    const row = element("div", "number-tiles");
    if (items.length === 0) {
      row.append(element("span", "bsc-empty", t("(ว่าง)", "(empty)")));
    } else {
      items.forEach((value) => {
        row.append(element("span", "choice-tile is-matched", String(value)));
      });
    }
    box.append(row);
    return box;
  }

  function renderResult(step) {
    resultRow.replaceChildren();
    step.result.forEach((value, index) => {
      const isCurrent = step.kind === "place" && step.pos === index;
      const cls = `pp-result-slot${isCurrent ? " is-current" : value === null ? " is-pending" : " is-filled"}`;
      resultRow.append(element("span", cls, value === null ? "·" : String(value)));
    });
  }

  function render() {
    const scrollY = window.scrollY;
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const counts = step.counts;
    const positions = step.positions;

    statsRow.replaceChildren(
      statBox(t("ค่า Pivot", "Pivot"), String(data.pivot)),
      statBox(t("นับ < / = / >", "Count < / = / >"), `${counts.less} / ${counts.equal} / ${counts.greater}`),
      statBox(t("ตำแหน่ง less / = / >", "Positions < / = / >"), `${positions.less} / ${positions.equal} / ${positions.greater}`),
      statBox(t("ขั้น", "Step"), `${stepIndex + 1} / ${steps.length}`, done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เตรียมแบ่งรอบ Pivot = ${data.pivot}`, `Ready to partition around pivot = ${data.pivot}`);
      stepBody.textContent = t(
        "ลูปแรกนับจำนวนที่ <, = และ > pivot จากนั้นตั้งตำแหน่งเริ่มของ result\nลูปที่สองวน nums เดิมแล้วเติม result ตามลำดับ",
        "The first loop counts values below, equal to, and above pivot. Then set the initial result positions.\nThe second loop walks nums again and fills result in that order.",
      );
      stepMath.textContent = `nums = [${data.nums.join(", ")}],  pivot = ${data.pivot},  n = ${data.nums.length}\nresult = ${formatResult(step.result)}`;
    } else if (step.kind === "count") {
      const cmp = step.bucket === "less" ? "<" : step.bucket === "equal" ? "=" : ">";
      stepKicker.textContent = t(`นับ ${step.idx + 1} / ${data.nums.length}`, `Count ${step.idx + 1} / ${data.nums.length}`);
      stepTitle.textContent = t(`${step.val} ${cmp} ${data.pivot} → นับกลุ่ม ${cmp}`, `${step.val} ${cmp} ${data.pivot} → count in ${cmp}`);
      stepBody.textContent = t(
        `เพิ่ม counter ของกลุ่ม ${step.bucket} จาก ${step.countsBefore.less}/${step.countsBefore.equal}/${step.countsBefore.greater} เป็น ${step.counts.less}/${step.counts.equal}/${step.counts.greater}\nยังไม่เติมผลลัพธ์ใดในขั้นนี้`,
        `Increment the ${step.bucket} counter from ${step.countsBefore.less}/${step.countsBefore.equal}/${step.countsBefore.greater} to ${step.counts.less}/${step.counts.equal}/${step.counts.greater}.\nNo result slot is written in this step.`,
      );
      stepMath.textContent = `lessCount = ${step.counts.less},  equalCount = ${step.counts.equal},  greaterCount = ${step.counts.greater}\nresult = ${formatResult(step.result)}`;
    } else if (step.kind === "positions") {
      stepKicker.textContent = t("ตำแหน่งเริ่ม", "Initial positions");
      stepTitle.textContent = t("คำนวณตำแหน่งเริ่มของ result", "Compute initial result positions");
      stepBody.textContent = t(
        `lessPos = 0\nequalPos = lessCount = ${step.counts.less}\ngreaterPos = lessCount + equalCount = ${step.counts.less + step.counts.equal}`,
        `lessPos = 0\nequalPos = lessCount = ${step.counts.less}\ngreaterPos = lessCount + equalCount = ${step.counts.less + step.counts.equal}`,
      );
      stepMath.textContent = `lessPos = 0,  equalPos = ${step.counts.less},  greaterPos = ${step.counts.less + step.counts.equal}\nresult = ${formatResult(step.result)}`;
    } else if (step.kind === "place") {
      const cmp = step.bucket === "less" ? "<" : step.bucket === "equal" ? "=" : ">";
      stepKicker.textContent = t(`เติม ${step.idx + 1} / ${data.nums.length}`, `Place ${step.idx + 1} / ${data.nums.length}`);
      stepTitle.textContent = t(
        `${step.val} ${cmp} ${data.pivot} → result[${step.pos}] = ${step.val}`,
        `${step.val} ${cmp} ${data.pivot} → result[${step.pos}] = ${step.val}`,
      );
      stepBody.textContent = t(
        `เขียนค่าของ nums[${step.idx}] ลง result[${step.pos}] แล้วเคลื่อนตำแหน่ง ${step.bucket} จาก ${step.posBefore} เป็น ${step.posAfter}\nช่องที่ยังไม่เขียนยังเป็น · และอาจถูกเติมในขั้นถัดไป`,
        `Write nums[${step.idx}] into result[${step.pos}] and advance the ${step.bucket} position from ${step.posBefore} to ${step.posAfter}.\nSlots not written yet stay · and may be filled by a later step.`,
      );
      stepMath.textContent = `resultBefore = ${formatResult(step.resultBefore)}\nresultAfter  = ${formatResult(step.resultAfter)}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`แบ่งกลุ่มครบทั้ง ${data.nums.length} ตัว`, `Partition complete (${data.nums.length} items)`);
      stepBody.textContent = t(
        `result = [${step.result.join(", ")}]\nless = [${step.groups.less.join(", ")}],  equal = [${step.groups.equal.join(", ")}],  greater = [${step.groups.greater.join(", ")}]`,
        `result = [${step.result.join(", ")}]\nless = [${step.groups.less.join(", ")}],  equal = [${step.groups.equal.join(", ")}],  greater = [${step.groups.greater.join(", ")}]`,
      );
      stepMath.textContent = `result = [${step.result.join(", ")}]`;
      showFeedback(shell, "success", `[${step.result.join(", ")}]`);
    }

    const inStrip = element("div", "number-tiles");
    data.nums.forEach((value, index) => {
      const cls = step.kind === "count" || step.kind === "place"
        ? index === step.idx
          ? "is-selected"
          : index < step.idx
            ? "is-matched"
            : ""
        : "";
      inStrip.append(element("span", `choice-tile ${cls}`, String(value)));
    });
    inputCard.replaceChildren(
      element("h3", "cp-section-title", t("อาเรย์ต้นฉบับ (nums)", "Input array (nums)")),
      inStrip,
    );

    bucketsRow.replaceChildren(
      renderBucket(`< ${data.pivot} (${step.counts.less})`, step.groups.less, step.bucket === "less"),
      renderBucket(`= ${data.pivot} (${step.counts.equal})`, step.groups.equal, step.bucket === "equal"),
      renderBucket(`> ${data.pivot} (${step.counts.greater})`, step.groups.greater, step.bucket === "greater"),
    );

    resultCard.replaceChildren(resultTitle, resultRow);
    resultTitle.textContent = t(`result (${data.nums.length} ช่อง)`, `result (${data.nums.length} slots)`);
    renderResult(step);

    logList.replaceChildren(
      ...steps.map((item, index) => {
        const btn = element("button", `obp-log-chip${index === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (item.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (item.kind === "count") {
          const cmp = item.bucket === "less" ? "<" : item.bucket === "equal" ? "=" : ">";
          btn.textContent = `${item.val}${cmp}${data.pivot}`;
        } else if (item.kind === "positions") btn.textContent = t("ตำแหน่ง", "Positions");
        else if (item.kind === "place") btn.textContent = `${item.val}→[${item.pos}]`;
        else btn.textContent = t("สรุป", "Result");
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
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
        ? t(`ผลลัพธ์: [${step.result.join(", ")}]`, `Result: [${step.result.join(", ")}]`)
        : t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`),
      done ? "success" : "",
    );

    if (window.scrollY !== scrollY) window.scrollTo({ top: scrollY, behavior: "auto" });
  }

  render();
}