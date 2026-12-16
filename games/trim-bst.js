import {
  MAX_NODES,
  MIN_NODES,
  buildTrimSteps,
  randomizeTrimBst,
} from "./trim-bst-core.js";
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

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Trim a Binary Search Tree", "Trim a Binary Search Tree"),
    description: t(
      "ตัดโหนดที่มีค่านอกช่วง [low, high] ออกจาก BST ทีละขั้นโดยยังคงคุณสมบัติของ Binary Search Tree ไว้",
      "Trim nodes outside [low, high] from a BST step by step while preserving the BST ordering property.",
    ),
  });

  let nodeCount = 7;
  let values = [4, 2, 6, 1, 3, 5, 7];
  let low = 2;
  let high = 6;
  let plan = buildTrimSteps(values, low, high);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  stepCard.append(stepKicker, stepTitle, stepBody);

  const treeView = element("div", "tree-view");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ขั้นตอนการตัด (คลิกเพื่อข้ามไปขั้นนั้น)", "Trim steps (click to jump)"));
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
    t("ใช้คุณสมบัติ BST ตัดกิ่งทั้งชุดได้ทันที", "Use BST order to prune whole subtrees"),
    t(
      "ถ้าโหนด < low โหนดนั้นและกิ่งซ้ายทั้งหมดจะน้อยกว่า low แน่นอน จึงตัดทิ้งแล้วไปต่อทางขวา ถ้า > high ให้ตัดกิ่งขวาแล้วไปทางซ้าย",
      "If node.val < low, discard the node and its entire left subtree and return trim(node.right). If > high, discard right and return trim(node.left).",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("DFS แบบ Recursive", "Recursive DFS"),
    t("เยี่ยมแต่ละโหนดอย่างมาก 1 ครั้ง", "Each node is visited at most once."),
    [
      [t("เวลา", "Time"), "O(N)", t("เดินผ่านโหนดในต้นไม้", "At most N visits")],
      [t("หน่วยความจำ", "Space"), "O(H)", t("ความลึกของต้นไม้", "Recursion stack depth")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดจำนวนโหนดใน BST", "Set BST node count"),
  );
  const countField = labelledInput(t(`จำนวนโหนด (${MIN_NODES}–${MAX_NODES})`, `Nodes (${MIN_NODES}–${MAX_NODES})`), {
    type: "number",
    value: nodeCount,
    min: MIN_NODES,
    max: MAX_NODES,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มต้นไม้ใหม่", "Apply size & randomize"), applySettings, "button-outline");
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  settings.append(countField.label, applyButton);

  function applySettings() {
    const n = countField.input.valueAsNumber;
    countField.input.setCustomValidity(Number.isInteger(n) && n >= MIN_NODES && n <= MAX_NODES ? "" : t(`ใส่ ${MIN_NODES}–${MAX_NODES}`, `Enter ${MIN_NODES}–${MAX_NODES}`));
    if (!countField.input.reportValidity()) return;
    stopAuto();
    nodeCount = n;
    const next = randomizeTrimBst(nodeCount);
    values = next.values;
    low = next.low;
    high = next.high;
    rebuild();
  }

  function rebuild() {
    plan = buildTrimSteps(values, low, high);
    stepIndex = 0;
    countField.input.value = String(nodeCount);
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
    const next = randomizeTrimBst(nodeCount);
    values = next.values;
    low = next.low;
    high = next.high;
    rebuild();
  }

  function render() {
    const step = plan.steps[stepIndex];
    const done = stepIndex === plan.steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ช่วงที่เก็บ", "Range"), `[${plan.low}, ${plan.high}]`, true),
      statBox(t("โหนดทั้งหมด", "Total nodes"), String(values.length)),
      statBox(t("เก็บไว้", "Kept"), String(step.kept.size)),
      statBox(t("ตัดออก", "Trimmed"), String(step.trimmed.size)),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`เตรียมตัดโหนดนอกช่วง [${plan.low}, ${plan.high}]`, `Ready to trim nodes outside [${plan.low}, ${plan.high}]`);
      stepBody.textContent = t(`กด "ขั้นถัดไป" เพื่อเริ่มตรวจสอบตั้งแต่รากของ BST`, `Press "Next step" to start checking from the BST root.`);
    } else if (step.decision === "tooLow") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} / ${plan.steps.length - 1}`, `Step ${stepIndex} / ${plan.steps.length - 1}`);
      stepTitle.textContent = t(`โหนด ${step.node} < ${plan.low} → ตัดออก`, `Node ${step.node} < ${plan.low} → Trim`);
      stepBody.textContent = t(`ค่าน้อยกว่าขอบล่าง ${plan.low} จึงตัด ${step.node} และกิ่งซ้ายทั้งหมด แล้วไปต่อที่กิ่งขวา`, `Below ${plan.low}: discard ${step.node} and its left subtree, then continue with its right child.`);
    } else if (step.decision === "tooHigh") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} / ${plan.steps.length - 1}`, `Step ${stepIndex} / ${plan.steps.length - 1}`);
      stepTitle.textContent = t(`โหนด ${step.node} > ${plan.high} → ตัดออก`, `Node ${step.node} > ${plan.high} → Trim`);
      stepBody.textContent = t(`ค่ามากกว่าขอบบน ${plan.high} จึงตัด ${step.node} และกิ่งขวาทั้งหมด แล้วไปต่อที่กิ่งซ้าย`, `Above ${plan.high}: discard ${step.node} and its right subtree, then continue with its left child.`);
    } else {
      stepKicker.textContent = done ? t(`สรุปผลลัพธ์ · ขั้นที่ ${stepIndex}`, `Complete · Step ${stepIndex}`) : t(`ขั้นที่ ${stepIndex} / ${plan.steps.length - 1}`, `Step ${stepIndex} / ${plan.steps.length - 1}`);
      stepTitle.textContent = t(`โหนด ${step.node} อยู่ในช่วง [${plan.low}, ${plan.high}] → เก็บไว้`, `Node ${step.node} is in [${plan.low}, ${plan.high}] → Keep`);
      stepBody.textContent = t(`เก็บโหนด ${step.node} แล้วตรวจสอบลูกซ้ายและลูกขวาต่อ`, `Keep ${step.node} and recursively trim its left and right subtrees.`);
    }

    if (done) {
      showFeedback(
        shell,
        "success",
        t(`ตัดต้นไม้สำเร็จ เหลือ ${step.kept.size} โหนดในช่วง [${plan.low}, ${plan.high}]`, `Trimmed BST keeps ${step.kept.size} nodes in [${plan.low}, ${plan.high}].`),
      );
    }

    const levelsToShow = done && plan.finalLevels.length > 0 ? plan.finalLevels : plan.initialLevels;
    treeView.replaceChildren(
      ...levelsToShow.map((row) => {
        const line = element("div", "tree-level");
        row.forEach((val) => {
          const isNull = val === null;
          const isKept = !isNull && step.kept.has(val);
          const isTrimmed = !isNull && step.trimmed.has(val);
          const isCurrent = !isNull && step.node === val;
          line.append(
            element(
              "span",
              `tree-node${isNull ? " tree-placeholder" : ""}${isKept ? " is-selected" : ""}${isTrimmed ? " is-trimmed" : ""}${isCurrent ? " is-next" : ""}`,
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
        btn.textContent = idx === 0 ? t("เริ่ม", "Start") : `${s.node}:${s.decision === "keep" ? "✓" : "✕"}`;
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
        ? t(`ตัดต้นไม้ครบแล้ว เหลือ ${step.kept.size} โหนด`, `Done — ${step.kept.size} nodes kept.`)
        : t(`ขั้นที่ ${stepIndex} / ${plan.steps.length - 1}`, `Step ${stepIndex} / ${plan.steps.length - 1}`),
      done ? "success" : "",
    );
  }

  render();
}
