import {
  MAX_NODES,
  MIN_NODES,
  buildTwoSumBstSteps,
  randomizeTwoSumBst,
} from "./two-sum-bst-core.js";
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
    title: t("Two Sum IV - Input is a BST", "Two Sum IV - Input is a BST"),
    description: t(
      "หาว่ามีโหนดสองตัวใน BST ที่ผลรวมเท่ากับเป้าหมาย k หรือไม่ โดยแปลงเป็นลำดับเรียง Inorder แล้วใช้ Two Pointers ทีละขั้น",
      "Check whether two distinct nodes in a BST sum to target k by reading the sorted Inorder sequence and running Two Pointers step by step.",
    ),
  });

  let nodeCount = 7;
  let values = [5, 3, 6, 2, 4, 7];
  let target = 9;
  let plan = buildTwoSumBstSteps(values, target);
  let stepIndex = 0;
  let autoTimer = null;

  const targetBanner = element("p", "target-label");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const treeView = element("div", "tree-view");
  const sortedStrip = element("div", "traversal-sequence");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ขั้นตอน Two Pointers (คลิกเพื่อข้าม)", "Two-pointer steps (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(targetBanner, stepCard, treeView, sortedStrip, logSection);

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
    t("Inorder ได้อาร์เรย์เรียง + Two Pointers", "Inorder sorted array + Two Pointers"),
    t(
      "BST เมื่อเดินแบบ Inorder จะได้ค่าเรียงจากน้อยไปมาก จากนั้นวางตัวชี้ซ้าย (L) ที่ค่าน้อยสุด และขวา (R) ที่ค่ามากสุด แล้วบีบเข้าหากัน",
      "An Inorder traversal of a BST yields values in ascending order. Place Left at the smallest and Right at the largest, then move inward.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("Inorder + Two Pointers vs HashSet", "Inorder + Two Pointers vs HashSet"),
    t("ทั้งสองวิธีใช้เวลาเชิงเส้น", "Both approaches run in linear time."),
    [
      [t("Inorder + 2 Pointers", "Inorder + 2 Pointers"), "O(N) / O(N)", t("อ่านง่าย เห็นภาพชัด", "Clean sorted visualization")],
      [t("DFS + HashSet", "DFS + HashSet"), "O(N) / O(N)", t("หยุดได้ทันทีเมื่อเจอคู่", "Can stop early on match")],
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
    const next = randomizeTwoSumBst(nodeCount);
    values = next.values;
    target = next.target;
    rebuild();
  }

  function rebuild() {
    plan = buildTwoSumBstSteps(values, target);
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
    const next = randomizeTwoSumBst(nodeCount);
    values = next.values;
    target = next.target;
    rebuild();
  }

  function render() {
    const step = plan.steps[stepIndex];
    const done = stepIndex === plan.steps.length - 1;
    const leftVal = plan.sorted[step.left];
    const rightVal = plan.sorted[step.right];

    targetBanner.replaceChildren(
      element("span", "", t("เป้าหมาย k", "Target k")),
      element("strong", "", String(plan.target)),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`ตั้งตัวชี้ L = ${leftVal}, R = ${rightVal}`, `Set pointers L = ${leftVal}, R = ${rightVal}`);
      stepBody.textContent = t(
        `อ่านค่า Inorder ได้ [${plan.sorted.join(", ")}] กด "ขั้นถัดไป" เพื่อตรวจผลรวมคู่ L + R`,
        `Inorder yields [${plan.sorted.join(", ")}]. Press "Next step" to check L + R.`,
      );
      stepMath.textContent = `L = sorted[0] (${leftVal}), R = sorted[${plan.sorted.length - 1}] (${rightVal})`;
    } else if (step.kind === "compare") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} / ${plan.steps.length - 1}`, `Step ${stepIndex} / ${plan.steps.length - 1}`);
      stepTitle.textContent = `${leftVal} + ${rightVal} = ${step.sum} ${step.sum < plan.target ? "<" : ">"} ${plan.target}`;
      stepBody.textContent =
        step.action === "moveLeft"
          ? t(`ผลรวมน้อยกว่าเป้าหมาย ${plan.target} จึงเลื่อน L ไปทางขวาเพื่อให้ค่ามากขึ้น`, `Sum is less than ${plan.target}, so move L right to increase the sum.`)
          : t(`ผลรวมมากกว่าเป้าหมาย ${plan.target} จึงเลื่อน R ไปทางซ้ายเพื่อให้ค่าน้อยลง`, `Sum is greater than ${plan.target}, so move R left to decrease the sum.`);
      stepMath.textContent = step.action === "moveLeft" ? `L: ${step.left} → ${step.left + 1}` : `R: ${step.right} → ${step.right - 1}`;
    } else if (step.found) {
      stepKicker.textContent = t("สรุปผลลัพธ์ · พบคำตอบ", "Result · Found");
      stepTitle.textContent = t(`พบคู่คำตอบ: ${leftVal} + ${rightVal} = ${plan.target} (true)`, `Found pair: ${leftVal} + ${rightVal} = ${plan.target} (true)`);
      stepBody.textContent = t("มีโหนดสองตัวใน BST ที่รวมกันได้เท่ากับเป้าหมายพอดี", "Two distinct BST nodes add up to the target.");
      stepMath.textContent = `${leftVal} + ${rightVal} == ${plan.target} → true`;
      showFeedback(shell, "success", `${leftVal} + ${rightVal} = ${plan.target}`);
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์ · ไม่พบคำตอบ", "Result · Not found");
      stepTitle.textContent = t(`L และ R ชนกันแล้ว ไม่พบคู่ที่รวมได้ ${plan.target} (false)`, `Pointers met; no pair sums to ${plan.target} (false)`);
      stepBody.textContent = t("ไม่มีโหนดคู่ใดใน BST นี้ที่ผลรวมเท่ากับเป้าหมาย", "No two distinct nodes in this BST sum to the target.");
      stepMath.textContent = `L >= R → false`;
      showFeedback(shell, "error", t(`ไม่พบคู่ที่รวมได้ ${plan.target}`, `No pair sums to ${plan.target}.`));
    }

    treeView.replaceChildren(
      ...plan.levels.map((row) => {
        const line = element("div", "tree-level");
        row.forEach((val) => {
          const isNull = val === null;
          const isPointer = !isNull && (val === leftVal || val === rightVal) && step.left < step.right;
          line.append(
            element(
              "span",
              `tree-node${isNull ? " tree-placeholder" : ""}${isPointer ? " is-selected" : ""}`,
              isNull ? "·" : String(val),
            ),
          );
        });
        return line;
      }),
    );

    sortedStrip.replaceChildren(
      element("span", "traversal-sequence-label", "Inorder"),
      ...plan.sorted.map((val, idx) => {
        const tag = idx === step.left && idx === step.right ? " (L/R)" : idx === step.left ? " (L)" : idx === step.right ? " (R)" : "";
        return element(
          "span",
          `traversal-sequence-chip${idx === step.left || idx === step.right ? " is-active" : ""}`,
          `${val}${tag}`,
        );
      }),
    );

    logList.replaceChildren(
      ...plan.steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        btn.textContent =
          idx === 0
            ? t("เริ่ม", "Start")
            : s.sum !== null
              ? `${plan.sorted[s.left]}+${plan.sorted[s.right]}=${s.sum}`
              : "false";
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
        ? step.found
          ? t(`พบคู่ ${leftVal} + ${rightVal} = ${plan.target}`, `Found ${leftVal} + ${rightVal} = ${plan.target}`)
          : t(`ไม่พบคู่ที่รวมได้ ${plan.target}`, `No pair sums to ${plan.target}`)
        : t(`ขั้นที่ ${stepIndex} / ${plan.steps.length - 1}`, `Step ${stepIndex} / ${plan.steps.length - 1}`),
      done ? (step.found ? "success" : "error") : "",
    );
  }

  render();
}
