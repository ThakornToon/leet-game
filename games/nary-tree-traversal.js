import {
  MAX_BRANCH,
  MAX_NODES,
  MIN_BRANCH,
  MIN_NODES,
  buildTraversalSteps,
  generateNaryTree,
  layoutNaryTree,
} from "./nary-tree-traversal-core.js";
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

const AUTO_DELAY_MS = 950;

export function mount(root) {
  const problem = Number(new URLSearchParams(location.search).get("problem"));
  const mode = problem === 590 ? "postorder" : "preorder";
  const isPost = mode === "postorder";

  const shell = createGameShell(root, {
    title: isPost
      ? t("N-ary Tree Postorder Traversal", "N-ary Tree Postorder Traversal")
      : t("N-ary Tree Preorder Traversal", "N-ary Tree Preorder Traversal"),
    description: isPost
      ? t(
          "เดินเยี่ยมลูกทุกตัวจากซ้ายไปขวาก่อน แล้วจึงบันทึกโหนดแม่ทีละขั้น (กดขั้นถัดไปหรือคลิกโหนดบนต้นไม้ได้)",
          "Visit all children left-to-right before recording the parent node. Use Next step or click the next node directly.",
        )
      : t(
          "บันทึกรากก่อน แล้วเดินเยี่ยมลูกแต่ละกิ่งจากซ้ายไปขวาทีละขั้น (กดขั้นถัดไปหรือคลิกโหนดบนต้นไม้ได้)",
          "Record the root first, then traverse each child branch left-to-right. Use Next step or click the next node directly.",
        ),
  });

  let nodeCount = 8;
  let maxChildren = 3;
  let tree = generateNaryTree({ nodeCount, maxChildren });
  let plan = buildTraversalSteps(tree, mode);
  let stepIndex = 0;
  let autoTimer = null;

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  stepCard.append(stepKicker, stepTitle, stepBody);

  const treeView = element("div", "tree-view nary-traversal-tree");
  const sequenceStrip = element("div", "traversal-sequence");

  shell.board.append(stepCard, treeView, sequenceStrip);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("ลำดับเดิน", "Traversal rule"),
    isPost ? t("ลูกทุกตัว → ราก", "All children → Root") : t("ราก → ลูกจากซ้ายไปขวา", "Root → Children left-to-right"),
    isPost
      ? t(
          "ก่อนจะบันทึกโหนดใด ต้องเดินลูกทุกตัวของโหนดนั้นจากซ้ายไปขวาให้ครบก่อน จึงจบที่รากเสมอ",
          "Before recording a node, finish all of its children from left to right. The root is always recorded last.",
        )
      : t(
          "เมื่อเข้าถึงโหนด ให้บันทึกค่านั้นทันที แล้วค่อยไล่เข้ากิ่งลูกจากซ้ายไปขวาตามลำดับ",
          "Record each node as soon as you reach it, then recurse into its children from left to right.",
        ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("DFS บน N-ary Tree", "N-ary Tree DFS"),
    t("เยี่ยมทุกโหนดเพียงครั้งเดียว", "Visit each node once."),
    [
      [t("เวลา", "Time"), "O(N)", t("เดินผ่านทุกโหนด 1 ครั้ง", "One visit per node")],
      [t("หน่วยความจำ", "Space"), "O(H)", t("ความลึกของต้นไม้ (stack)", "Recursion stack height")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("กำหนดจำนวนโหนดและกิ่งสูงสุด", "Set node count and max children"),
  );
  const countField = labelledInput(t(`จำนวนโหนด (${MIN_NODES}–${MAX_NODES})`, `Nodes (${MIN_NODES}–${MAX_NODES})`), {
    type: "number",
    value: nodeCount,
    min: MIN_NODES,
    max: MAX_NODES,
    step: 1,
  });
  const branchField = labelledInput(t(`ลูกสูงสุดต่อโหนด (${MIN_BRANCH}–${MAX_BRANCH})`, `Max children (${MIN_BRANCH}–${MAX_BRANCH})`), {
    type: "number",
    value: maxChildren,
    min: MIN_BRANCH,
    max: MAX_BRANCH,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มต้นไม้ใหม่", "Apply size & randomize tree"), applySettings, "button-outline");
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  branchField.input.addEventListener("input", () => branchField.input.setCustomValidity(""));
  settings.append(countField.label, branchField.label, applyButton);

  function applySettings() {
    const n = countField.input.valueAsNumber;
    const b = branchField.input.valueAsNumber;
    countField.input.setCustomValidity(Number.isInteger(n) && n >= MIN_NODES && n <= MAX_NODES ? "" : t(`ใส่ ${MIN_NODES}–${MAX_NODES}`, `Enter ${MIN_NODES}–${MAX_NODES}`));
    branchField.input.setCustomValidity(Number.isInteger(b) && b >= MIN_BRANCH && b <= MAX_BRANCH ? "" : t(`ใส่ ${MIN_BRANCH}–${MAX_BRANCH}`, `Enter ${MIN_BRANCH}–${MAX_BRANCH}`));
    if (!countField.input.reportValidity() || !branchField.input.reportValidity()) return;
    stopAuto();
    nodeCount = n;
    maxChildren = b;
    rebuild();
  }

  function rebuild() {
    tree = generateNaryTree({ nodeCount, maxChildren });
    plan = buildTraversalSteps(tree, mode);
    stepIndex = 0;
    countField.input.value = String(nodeCount);
    branchField.input.value = String(maxChildren);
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
    rebuild();
  }

  function visitInteractive(val) {
    stopAuto();
    const expectedNext = plan.expected[stepIndex];
    if (expectedNext === undefined) return;
    if (val !== expectedNext) {
      setStatus(
        shell,
        t(`โหนดถัดไปตามลำดับ ${mode} คือ ${expectedNext}`, `The next ${mode} node is ${expectedNext}.`),
        "error",
      );
      return;
    }
    stepIndex += 1;
    render();
  }

  function updateTreeMetrics() {
    const layout = layoutNaryTree(tree);
    const columns = Math.max(1, layout.columns);
    const availableWidth = treeView.clientWidth || 560;
    const nodeSize = Math.max(26, Math.min(52, (availableWidth - 16) / columns));
    treeView.style.setProperty("--tree-columns", String(columns));
    treeView.style.setProperty("--node-size", `${nodeSize}px`);
    return layout;
  }

  function render() {
    const step = plan.steps[stepIndex];
    const done = stepIndex === plan.steps.length - 1;
    const visited = new Set(step.order);
    const nextExpected = plan.expected[stepIndex];

    const layout = updateTreeMetrics();

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(
        `เตรียมเดิน N-ary Tree (${tree.nodes.size} โหนด)`,
        `Ready to traverse N-ary Tree (${tree.nodes.size} nodes)`,
      );
      stepBody.textContent = isPost
        ? t(`กด "ขั้นถัดไป" หรือคลิกโหนดใบแรก (${nextExpected}) เพื่อเริ่ม Postorder`, `Press "Next step" or click the first leaf (${nextExpected}) to start Postorder.`)
        : t(`กด "ขั้นถัดไป" หรือคลิกราก (${tree.root}) เพื่อเริ่ม Preorder`, `Press "Next step" or click the root (${tree.root}) to start Preorder.`);
    } else if (step.kind === "visit") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} / ${plan.expected.length}`, `Step ${stepIndex} / ${plan.expected.length}`);
      stepTitle.textContent = t(`บันทึกโหนด ${step.node}`, `Visit node ${step.node}`);
      stepBody.textContent = step.children.length
        ? isPost
          ? t(`เยี่ยมลูกของ ${step.node} (${step.children.join(", ")}) ครบแล้ว จึงบันทึก ${step.node}`, `Finished all children of ${step.node} (${step.children.join(", ")}), so record ${step.node}.`)
          : t(`บันทึก ${step.node} แล้วเดินต่อไปยังลูก (${step.children.join(", ")}) จากซ้ายไปขวา`, `Recorded ${step.node}; next traverse children (${step.children.join(", ")}) left-to-right.`)
        : t(`${step.node} เป็นโหนดใบ ไม่มีลูกให้เดินต่อ`, `${step.node} is a leaf node with no children.`);
    } else {
      stepKicker.textContent = t(`สรุปผลลัพธ์ · ครบ ${plan.expected.length} โหนด`, `Complete · ${plan.expected.length} nodes`);
      stepTitle.textContent = t(`ลำดับ ${isPost ? "Postorder" : "Preorder"}: [${step.order.join(", ")}]`, `${isPost ? "Postorder" : "Preorder"}: [${step.order.join(", ")}]`);
      stepBody.textContent = t("เดินครบทุกโหนดในต้นไม้เรียบร้อยแล้ว", "All nodes in the tree have been traversed.");
      showFeedback(shell, "success", step.order.join(" → "));
    }

    treeView.replaceChildren(
      ...tree.levels.map((levelNodes) => {
        const row = element("div", "tree-level tree-nary-row");
        levelNodes.forEach((val) => {
          const info = tree.nodes.get(val);
          const isVisited = visited.has(val);
          const isCurrent = step.node === val;
          const isNext = !done && val === nextExpected;
          const btn = actionButton(
            String(val),
            () => visitInteractive(val),
            `tree-node${isVisited ? " is-selected" : ""}${isCurrent ? " is-current" : ""}${isNext ? " is-next" : ""}`,
          );
          btn.dataset.treeNode = String(val);
          if (info.parent !== null) btn.dataset.parent = String(info.parent);
          const [spanStart, spanEnd] = layout.positions.get(val) ?? [0, 0];
          btn.style.gridColumn = `${spanStart + 1} / span ${spanEnd - spanStart + 1}`;
          row.append(btn);
        });
        return row;
      }),
    );

    sequenceStrip.replaceChildren(
      element("span", "traversal-sequence-label", t("ลำดับที่เดินแล้ว", "Visited order")),
      ...step.order.map((val) => element("span", "traversal-sequence-chip", String(val))),
      ...(nextExpected === undefined
        ? []
        : [element("span", "traversal-next-hint", t(`โหนดถัดไป: ${nextExpected}`, `Next: ${nextExpected}`))]),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t("เดินครบทุกโหนดแล้ว!", "All nodes traversed!")
        : t(`ขั้นที่ ${stepIndex} / ${plan.expected.length} · โหนดถัดไป ${nextExpected}`, `Step ${stepIndex} / ${plan.expected.length} · next ${nextExpected}`),
      done ? "success" : "",
    );
  }

  window.addEventListener("resize", updateTreeMetrics);

  render();
}
