import {
  DEFAULT_LEN,
  MAX_LEN,
  MIN_LEN,
  buildCreateTargetSteps,
  randomizeTargetArrayInput,
} from "./create-target-array-core.js";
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
    title: t("Create Target Array in the Given Order", "Create Target Array in the Given Order"),
    description: t(
      "อ่านคู่ค่า (nums[i], index[i]) ทีละคู่ แล้วแทรก nums[i] ลงในอาเรย์ target ที่ตำแหน่ง index[i] (สมาชิกที่อยู่ด้านขวาจะขยับไป 1 ช่อง)",
      "Read each pair (nums[i], index[i]) and insert nums[i] into target at position index[i], shifting elements to the right.",
    ),
  });

  let len = DEFAULT_LEN;
  let data = { nums: [0, 1, 2, 3, 4], index: [0, 1, 2, 2, 1] };
  let steps = buildCreateTargetSteps(data.nums, data.index);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const pairsCard = element("section", "cta-card");
  const targetCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับการแทรก (คลิกเพื่อข้ามไปขั้นนั้น)", "Insertion history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, pairsCard, targetCard, logSection);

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
    t("แทรกค่าตามดัชนีทีละคู่", "Insert at index step by step"),
    t(
      "เริ่มจากอาเรย์ว่าง แล้วใช้ splice(index[i], 0, nums[i]) เพื่อแทรกค่าใหม่และเลื่อนสมาชิกทางขวาออกไป",
      "Start with an empty array and insert nums[i] at index[i], shifting existing elements from index[i] rightward.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("แทรกในอาเรย์แบบไดนามิก", "Dynamic array insertion"),
    t("การแทรกแต่ละครั้งอาจต้องเลื่อนสมาชิกทางขวา", "Each insertion may shift up to O(N) elements."),
    [
      [t("เวลา", "Time"), "O(N²)", t("N = จำนวนสมาชิก", "N = array length")],
      [t("หน่วยความจำ", "Space"), "O(N)", t("อาเรย์ผลลัพธ์ target", "Output target array")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนสมาชิก", "Array length"),
    min: MIN_LEN,
    max: MAX_LEN,
    initial: len,
    onApply(nextLen) {
      stopAuto();
      len = nextLen;
      data = randomizeTargetArrayInput(len);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildCreateTargetSteps(data.nums, data.index);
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
    data = randomizeTargetArrayInput(len);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ความยาวทั้งหมด", "Total items"), String(data.nums.length)),
      statBox(t("ขั้นที่", "Step"), `${Math.max(0, step.stepIdx + 1)} / ${data.nums.length}`),
      statBox(t("ค่าที่แทรก", "Insert value"), step.kind === "insert" ? String(step.val) : "-"),
      statBox(t("ที่ตำแหน่ง", "At index"), step.kind === "insert" ? String(step.pos) : "-", step.kind === "insert"),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t("target เริ่มต้นเป็นอาเรย์ว่าง []", "target starts as an empty array []");
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อแทรกค่า nums[i] ลงที่ตำแหน่ง index[i] ทีละตัว`,
        `Press "Next step" to insert nums[i] at index[i] one by one.`,
      );
      stepMath.textContent = `nums = [${data.nums.join(", ")}]  |  index = [${data.index.join(", ")}]`;
    } else if (step.kind === "insert") {
      stepKicker.textContent = t(`ขั้นที่ ${step.stepIdx + 1} / ${data.nums.length}`, `Step ${step.stepIdx + 1} / ${data.nums.length}`);
      stepTitle.textContent = t(
        `แทรกค่า ${step.val} ลงที่ตำแหน่ง [${step.pos}]`,
        `Insert ${step.val} at index [${step.pos}]`,
      );
      stepBody.textContent = step.shiftedCount > 0
        ? t(`เลื่อนสมาชิกเดิม ${step.shiftedCount} ตัวไปทางขวา 1 ช่อง แล้ววาง ${step.val} ที่ [${step.pos}]`, `Shifted ${step.shiftedCount} element(s) right by 1, then placed ${step.val} at [${step.pos}].`)
        : t(`ต่อท้ายอาเรย์ที่ตำแหน่ง [${step.pos}]`, `Appended at the end at index [${step.pos}].`);
      stepMath.textContent = `target.splice(${step.pos}, 0, ${step.val})  →  [${step.target.join(", ")}]`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`สร้าง target array ครบ ${data.nums.length} ตัวแล้ว`, `Target array complete (${data.nums.length} items)`);
      stepBody.textContent = t(
        `ผลลัพธ์สุดท้าย: [${step.target.join(", ")}]`,
        `Final target array: [${step.target.join(", ")}]`,
      );
      stepMath.textContent = `target = [${step.target.join(", ")}]`;
      showFeedback(shell, "success", `[${step.target.join(", ")}]`);
    }

    const pairsRow = element("div", "cta-pairs");
    data.nums.forEach((v, idx) => {
      const isCurrent = step.kind === "insert" && idx === step.stepIdx;
      const isDone = idx < step.stepIdx || (done && idx <= step.stepIdx) || (step.kind === "insert" && idx < step.stepIdx);
      const chip = element("div", `cta-pair${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}`);
      chip.append(
        element("span", "cta-pair-val", String(v)),
        element("span", "cta-pair-idx", `@${data.index[idx]}`),
      );
      pairsRow.append(chip);
    });
    pairsCard.replaceChildren(
      element("h3", "cp-section-title", t("คำสั่งแทรก (ค่า @ตำแหน่ง)", "Insert pairs (value @index)")),
      pairsRow,
    );

    const targetRow = element("div", "cta-target-row");
    if (step.target.length === 0) {
      targetRow.append(element("span", "bsc-empty", t("อาเรย์ยังว่าง []", "Empty array []")));
    } else {
      step.target.forEach((v, idx) => {
        const isInserted = step.kind === "insert" && idx === step.pos;
        const isShifted = step.kind === "insert" && idx > step.pos;
        const slot = element("div", `cta-slot${isInserted ? " is-inserted" : ""}${isShifted ? " is-shifted" : ""}`);
        slot.append(
          element("strong", "cta-slot-val", String(v)),
          element("span", "cta-slot-idx", `[${idx}]`),
        );
        targetRow.append(slot);
      });
    }
    targetCard.replaceChildren(
      element("h3", "cp-section-title", t("อาเรย์ผลลัพธ์ (target)", "Target array")),
      targetRow,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "insert") btn.textContent = `${s.val}@${s.pos}`;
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
        ? t(`ผลลัพธ์: [${step.target.join(", ")}]`, `Result: [${step.target.join(", ")}]`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · [${step.target.join(", ")}]`, `Step ${stepIndex} / ${steps.length - 1} · [${step.target.join(", ")}]`),
      done ? "success" : "",
    );
  }

  render();
}
