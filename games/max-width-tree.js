import {
  MAX_DEPTH,
  MIN_DEPTH,
  buildMaxWidthSteps,
  generateTreeForWidth,
} from "./max-width-tree-core.js";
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

const AUTO_DELAY_MS = 1000;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Maximum Width of Binary Tree", "Maximum Width of Binary Tree"),
    description: t(
      "หาความกว้างสูงสุดในแต่ละชั้นของ Binary Tree โดยนับรวมช่องว่าง (null) ที่อยู่ระหว่างโหนดซ้ายสุดและขวาสุดด้วย",
      "Find the maximum width across all levels of a binary tree, including any null gaps between the leftmost and rightmost non-null nodes.",
    ),
  });

  let depth = 3;
  let treeArr = [1, 3, 2, 5, 3, null, 9];
  let plan = buildMaxWidthSteps(treeArr, depth);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const treeView = element("div", "tree-view");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ระดับชั้น (คลิกเพื่อข้ามไปขั้นนั้น)", "Levels (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, treeView, logSection);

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
    t("กำหนดดัชนีตำแหน่งให้โหนดแต่ละชั้น", "Assign position indices per level"),
    t(
      "ถ้าโหนดแม่มีตำแหน่ง i ลูกซ้ายจะมีตำแหน่ง 2i และลูกขวาคือ 2i+1 ความกว้างของชั้นนั้นคือตำแหน่งขวาสุด − ซ้ายสุด + 1",
      "If a parent has index i, its left child is 2i and right child is 2i+1. Level width = rightmost − leftmost + 1.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("BFS เก็บ (node, index)", "BFS with (node, index)"),
    t("ลบค่าดัชนีตัวแรกของชั้นเพื่อกันเลขล้น", "Normalize by subtracting the level's first index."),
    [
      [t("เวลา", "Time"), "O(N)", t("เดินผ่านทุกโหนด 1 ครั้ง", "One visit per node")],
      [t("หน่วยความจำ", "Space"), "O(W)", t("จำนวนโหนดสูงสุดใน 1 ชั้น", "Max nodes in one level")],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("ความกว้างสูงสุดของต้นไม้", "Maximum tree width"),
    placeholder: "4",
    type: "number",
    min: 1,
    step: 1,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่ค่าความกว้างสูงสุด", "Enter the maximum width.") };
      }
      const parsed = Number(value);
      const expected = plan.steps[plan.steps.length - 1].maxWidth;
      if (!Number.isInteger(parsed) || parsed < 1) {
        return { ok: false, message: t("ใส่จำนวนเต็มบวก", "Enter a positive integer.") };
      }
      if (parsed !== expected) {
        return { ok: false, message: t("ยังไม่ตรง ลองตรวจตำแหน่งซ้ายสุด-ขวาสุดแต่ละชั้น", "Not quite. Check each level's leftmost and rightmost indices.") };
      }
      return { ok: true, message: t(`ถูกต้อง! ความกว้างสูงสุดคือ ${expected}`, `Correct! Maximum width is ${expected}.`) };
    },
  });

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
    treeArr = generateTreeForWidth(depth);
    rebuild();
  }

  function rebuild() {
    plan = buildMaxWidthSteps(treeArr, depth);
    stepIndex = 0;
    depthField.input.value = String(depth);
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
    treeArr = generateTreeForWidth(depth);
    rebuild();
  }

  function render() {
    const step = plan.steps[stepIndex];
    const done = stepIndex === plan.steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ระดับ", "Level"), step.levelIndex < 0 ? "-" : String(step.levelIndex)),
      statBox(t("ความกว้างชั้นนี้", "Level width"), String(step.width)),
      statBox(t("ความกว้างสูงสุด", "Max width"), String(step.maxWidth), true),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เตรียมวัดความกว้าง ${plan.levels.length} ระดับ`, `Ready to measure ${plan.levels.length} levels`);
      stepBody.textContent = t(`กด "ขั้นถัดไป" เพื่อดูช่วงตำแหน่งซ้ายสุดถึงขวาสุดในแต่ละชั้น`, `Press "Next step" to inspect leftmost-to-rightmost span on each level.`);
      stepMath.textContent = "maxWidth = 0";
    } else {
      stepKicker.textContent = done
        ? t(`สรุปผลลัพธ์ · ครบ ${plan.levels.length} ระดับ`, `Complete · ${plan.levels.length} levels`)
        : t(`ระดับที่ ${step.levelIndex} / ${plan.levels.length - 1}`, `Level ${step.levelIndex} / ${plan.levels.length - 1}`);
      stepTitle.textContent = t(
        `ระดับ ${step.levelIndex}: กว้าง ${step.width} (สูงสุด = ${step.maxWidth})`,
        `Level ${step.levelIndex}: width ${step.width} (max = ${step.maxWidth})`,
      );
      stepBody.textContent = t(
        `โหนดซ้ายสุดอยู่ที่ดัชนี ${step.firstPos} และขวาสุดอยู่ที่ดัชนี ${step.lastPos} (รวมช่องว่างระหว่างกลาง)`,
        `Leftmost node at index ${step.firstPos}, rightmost at index ${step.lastPos} (including gaps).`,
      );
      stepMath.textContent = `${step.lastPos} - ${step.firstPos} + 1 = ${step.width} → maxWidth = ${step.maxWidth}`;
    }

    treeView.replaceChildren(
      ...plan.levels.map((row, lvlIdx) => {
        const line = element("div", "tree-level");
        row.forEach((val, pos) => {
          const isNull = val === null;
          const isCurrentLevel = lvlIdx === step.levelIndex;
          const inSpan = isCurrentLevel && step.firstPos !== null && pos >= step.firstPos && pos <= step.lastPos;
          const isEndpoint = isCurrentLevel && (pos === step.firstPos || pos === step.lastPos);
          line.append(
            element(
              "span",
              `tree-node${isNull ? " tree-placeholder" : ""}${inSpan ? " is-selected" : ""}${isEndpoint ? " is-next" : ""}`,
              isNull ? "·" : String(val),
            ),
          );
        });
        return line;
      }),
    );

    logList.replaceChildren(
      ...plan.steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent = idx === 0 ? t("เริ่ม", "Start") : `L${s.levelIndex}: w=${s.width}`;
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
        ? t(`ความกว้างสูงสุดคือ ${step.maxWidth}`, `Maximum width is ${step.maxWidth}.`)
        : t(`ระดับที่ ${Math.max(0, stepIndex)} / ${plan.levels.length}`, `Level ${Math.max(0, stepIndex)} / ${plan.levels.length}`),
      done ? "success" : "",
    );
  }

  render();
}
