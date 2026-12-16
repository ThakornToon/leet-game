import {
  MAX_DEPTH,
  MIN_DEPTH,
  buildLevelAverageSteps,
  generateBinaryTree,
} from "./average-levels-tree-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 1000;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Average of Levels in Binary Tree", "Average of Levels in Binary Tree"),
    description: t(
      "คำนวณค่าเฉลี่ยของโหนดในแต่ละชั้นของต้นไม้ด้วย BFS ทีละระดับ",
      "Compute the average value of nodes on each level of a binary tree using level-by-level BFS.",
    ),
  });

  let depth = 3;
  let treeArr = [3, 9, 20, null, null, 15, 7];
  let plan = buildLevelAverageSteps(treeArr, depth);
  let stepIndex = 0;
  let autoTimer = null;

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const treeView = element("div", "tree-view");
  const avgStrip = element("div", "traversal-sequence");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ระดับชั้น (คลิกเพื่อข้ามไปขั้นนั้น)", "Levels (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(stepCard, treeView, avgStrip, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด BFS", "BFS approach"),
    t("รวมค่าทั้งชั้นแล้วหารด้วยจำนวนโหนด", "Sum each level and divide by its size"),
    t(
      "ใช้คิวเก็บโหนดทีละระดับ เมื่อเริ่มระดับใหม่ให้นับขนาดคิว k จากนั้นดึงออก k โหนดเพื่อหาผลรวมและค่าเฉลี่ย",
      "Process the queue one level at a time: record the level size k, sum the k node values, and push sum / k.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("BFS ทีละระดับ", "Level-order BFS"),
    t("เยี่ยมทุกโหนดเพียงครั้งเดียว", "Visit each node once."),
    [
      [t("เวลา", "Time"), "O(N)", t("เดินครบทุกโหนด", "One pass over all nodes")],
      [t("หน่วยความจำ", "Space"), "O(W)", t("ความกว้างสูงสุดของต้นไม้", "Maximum level width")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดความลึกของต้นไม้", "Set tree depth"),
  );
  const depthField = labelledInput(t(`ความลึก (${MIN_DEPTH}–${MAX_DEPTH})`, `Depth (${MIN_DEPTH}–${MAX_DEPTH})`), {
    type: "number",
    value: depth,
    min: MIN_DEPTH,
    max: MAX_DEPTH,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มต้นไม้ใหม่", "Apply size & randomize"), applySettings, "button-outline");
  depthField.input.addEventListener("input", () => depthField.input.setCustomValidity(""));
  settings.append(depthField.label, applyButton);

  function applySettings() {
    const d = depthField.input.valueAsNumber;
    depthField.input.setCustomValidity(Number.isInteger(d) && d >= MIN_DEPTH && d <= MAX_DEPTH ? "" : t(`ใส่ ${MIN_DEPTH}–${MAX_DEPTH}`, `Enter ${MIN_DEPTH}–${MAX_DEPTH}`));
    if (!depthField.input.reportValidity()) return;
    stopAuto();
    depth = d;
    treeArr = generateBinaryTree(depth);
    rebuild();
  }

  function rebuild() {
    plan = buildLevelAverageSteps(treeArr, depth);
    stepIndex = 0;
    depthField.input.value = String(depth);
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
    if (stepIndex >= plan.steps.length - 1) stepIndex = 0;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= plan.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= plan.steps.length - 1) stopAuto();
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
    if (stepIndex >= plan.steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = plan.steps.length - 1;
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
    treeArr = generateBinaryTree(depth);
    rebuild();
  }

  function render() {
    const step = plan.steps[stepIndex];
    const done = stepIndex === plan.steps.length - 1;

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เตรียมหาค่าเฉลี่ย ${plan.levels.length} ระดับ`, `Ready to average ${plan.levels.length} levels`);
      stepBody.textContent = t(`กด "ขั้นถัดไป" เพื่อคำนวณทีละชั้นจากรากลงมา`, `Press "Next step" to process each level from top to bottom.`);
      stepMath.textContent = "averages = []";
    } else {
      stepKicker.textContent = done
        ? t(`สรุปผลลัพธ์ · ครบ ${plan.levels.length} ระดับ`, `Complete · ${plan.levels.length} levels`)
        : t(`ระดับที่ ${step.levelIndex} / ${plan.levels.length - 1}`, `Level ${step.levelIndex} / ${plan.levels.length - 1}`);
      stepTitle.textContent = t(`ระดับที่ ${step.levelIndex}: ค่าเฉลี่ย = ${step.average}`, `Level ${step.levelIndex}: average = ${step.average}`);
      stepBody.textContent = t(
        `มีโหนดทั้งหมด ${step.count} ตัว (${step.values.join(", ")}) รวมได้ ${step.sum}`,
        `${step.count} node(s) (${step.values.join(", ")}) with sum ${step.sum}.`,
      );
      stepMath.textContent = `(${step.values.join(" + ")}) / ${step.count} = ${step.sum} / ${step.count} = ${step.average}`;

      if (done) {
        showFeedback(shell, "success", `[${step.averages.join(", ")}]`);
      }
    }

    treeView.replaceChildren(
      ...plan.levels.map((row, lvlIdx) => {
        const line = element("div", "tree-level");
        row.forEach((val) => {
          const isNull = val === null;
          const isCurrent = lvlIdx === step.levelIndex;
          const isDone = lvlIdx < step.levelIndex;
          line.append(
            element(
              "span",
              `tree-node${isNull ? " tree-placeholder" : ""}${isDone && !isNull ? " is-selected" : ""}${isCurrent && !isNull ? " is-next" : ""}`,
              isNull ? "·" : String(val),
            ),
          );
        });
        return line;
      }),
    );

    avgStrip.replaceChildren(
      element("span", "traversal-sequence-label", t("ค่าเฉลี่ยแต่ละชั้น", "Level averages")),
      ...(step.averages.length === 0
        ? [element("span", "traversal-next-hint", t("ยังไม่ได้คำนวณ", "None yet"))]
        : step.averages.map((avg, idx) => element("span", "traversal-sequence-chip", `L${idx}: ${avg}`))),
    );

    logList.replaceChildren(
      ...plan.steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent = idx === 0 ? t("เริ่ม", "Start") : `L${s.levelIndex}: ${s.average}`;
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
        ? t(`คำนวณครบทุกระดับ: [${step.averages.join(", ")}]`, `All levels averaged: [${step.averages.join(", ")}]`)
        : t(`ระดับที่ ${Math.max(0, stepIndex)} / ${plan.levels.length}`, `Level ${Math.max(0, stepIndex)} / ${plan.levels.length}`),
      done ? "success" : "",
    );
  }

  render();
}
