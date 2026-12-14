import {
  actionButton,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js";
import {
  MAX_BST_NODES,
  MAX_BST_VALUE_RANGE,
  MIN_BST_NODES,
  MIN_BST_VALUE_RANGE,
} from "./serialize-bst-core.js";
import { buildDeleteBstSteps, generateDeleteExample } from "./delete-node-bst-core.js";

const AUTO_DELAY_MS = 850;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ลบโหนดใน BST", "Delete Node in a BST"),
    description: t(
      "ติดตามเส้นทางค้นหา หา inorder successor แล้วเชื่อมลูกกลับทีละขั้น",
      "Trace the search path, find the inorder successor, and reconnect the child step by step.",
    ),
  });
  let nodeCount = 8;
  let valueRange = 40;
  let example = generateDeleteExample({ nodeCount, valueRange });
  let steps = buildDeleteBstSteps(example.nodes, example.targetValue);
  let stepIndex = 0;
  let autoTimer = null;

  const treePanels = element("div", "dbst-tree-panels");
  const beforePanel = element("section", "dbst-tree-panel");
  const beforeHeading = element("h3", "", t("BST ก่อนลบ", "BST before deletion"));
  const beforeTree = element("div", "tree-view dbst-tree");
  beforePanel.append(beforeHeading, beforeTree);

  const afterPanel = element("section", "dbst-tree-panel");
  const afterHeading = element("h3", "", t("BST ระหว่างปรับโครงสร้าง", "BST as it is updated"));
  const afterTree = element("div", "tree-view dbst-tree");
  afterPanel.append(afterHeading, afterTree);
  treePanels.append(beforePanel, afterPanel);

  const legend = element("div", "dbst-legend");
  legend.append(
    legendItem("dbst-legend-path", t("เส้นทางค้นหา", "Search path")),
    legendItem("dbst-legend-current", t("โหนดที่กำลังพิจารณา", "Current node")),
    legendItem("dbst-legend-successor", t("successor", "Successor")),
  );

  const stepPanel = element("section", "dbst-step-panel");
  const progress = element("p", "dbst-progress");
  const phaseLabel = element("span", "dbst-phase");
  const stepTitle = element("h3", "dbst-step-title");
  const stepMessage = element("p", "dbst-step-message");
  const stepDetails = element("div", "dbst-step-details");
  stepPanel.append(progress, phaseLabel, stepTitle, stepMessage, stepDetails);

  const resultPanel = element("section", "dbst-result-panel");
  const resultTitle = element("h3", "", t("ลบสำเร็จ", "Deletion complete"));
  const resultMessage = element("p", "dbst-result-message");
  resultPanel.append(resultTitle, resultMessage);
  resultPanel.hidden = true;
  shell.board.append(treePanels, legend, stepPanel, resultPanel);

  const previousButton = actionButton(t("ย้อนหนึ่งขั้น", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const restartButton = actionButton(t("เริ่ม walkthrough ใหม่", "Restart walkthrough"), restart, "button-outline");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-secondary");
  shell.actions.classList.add("dbst-actions");
  shell.actions.append(previousButton, nextButton, autoButton, restartButton, randomizeButton);

  sidePanel(
    shell.sidebar,
    t("กลยุทธ์ BST", "BST strategy"),
    t("กรณีลูกสองข้าง", "When the node has two children"),
    t(
      "ค้นค่าตามลำดับ BST จากนั้นเลือก inorder successor ซึ่งเป็นค่าต่ำสุดใน subtree ขวา ย้ายค่านั้นมาแทน แล้วเชื่อมลูกขวาของ successor กลับเข้าต้นไม้",
      "Search using BST ordering. For a node with two children, take the inorder successor (the smallest value in its right subtree), copy it into the target, then reconnect the successor's right child.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้สุ่ม", "Random tree settings"),
    t("จำนวนโหนดและช่วงค่า", "Node count and value range"),
  );
  settings.classList.add("dbst-settings");
  const countField = labelledInput(
    t(`จำนวนโหนด (${MIN_BST_NODES}–${MAX_BST_NODES})`, `Node count (${MIN_BST_NODES}–${MAX_BST_NODES})`),
    { type: "number", value: nodeCount, min: MIN_BST_NODES, max: MAX_BST_NODES, step: 1 },
  );
  const rangeField = labelledInput(
    t(`ค่าสัมบูรณ์สูงสุด (${MIN_BST_VALUE_RANGE}–${MAX_BST_VALUE_RANGE})`, `Maximum absolute value (${MIN_BST_VALUE_RANGE}–${MAX_BST_VALUE_RANGE})`),
    { type: "number", value: valueRange, min: MIN_BST_VALUE_RANGE, max: MAX_BST_VALUE_RANGE, step: 1 },
  );
  const settingHint = element(
    "p",
    "module-side-description setting-range",
    t("สุ่มเลือกโหนดที่มีลูกสองข้างเพื่อแสดงการใช้ successor", "The target is chosen with two children to demonstrate the successor case."),
  );
  const applyButton = actionButton(t("ใช้ค่าและสร้าง BST", "Apply and generate BST"), applySettings, "button-outline");
  settings.append(countField.label, rangeField.label, settingHint, applyButton);
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  rangeField.input.addEventListener("input", () => rangeField.input.setCustomValidity(""));

  render();

  function legendItem(className, label) {
    const item = element("span", "dbst-legend-item");
    item.append(element("i", className), element("span", "", label));
    return item;
  }

  function applySettings() {
    const nextCount = countField.input.valueAsNumber;
    const nextRange = rangeField.input.valueAsNumber;
    const countValid = Number.isInteger(nextCount) && nextCount >= MIN_BST_NODES && nextCount <= MAX_BST_NODES;
    const rangeValid = Number.isInteger(nextRange) && nextRange >= MIN_BST_VALUE_RANGE && nextRange <= MAX_BST_VALUE_RANGE;
    countField.input.setCustomValidity(
      countValid ? "" : t(`เลือกจำนวนเต็ม ${MIN_BST_NODES}–${MAX_BST_NODES}`, `Choose a whole number from ${MIN_BST_NODES} to ${MAX_BST_NODES}.`),
    );
    rangeField.input.setCustomValidity(
      rangeValid ? "" : t(`เลือกจำนวนเต็ม ${MIN_BST_VALUE_RANGE}–${MAX_BST_VALUE_RANGE}`, `Choose a whole number from ${MIN_BST_VALUE_RANGE} to ${MAX_BST_VALUE_RANGE}.`),
    );
    if (!countValid || !rangeValid) {
      if (!countValid) countField.input.reportValidity();
      else rangeField.input.reportValidity();
      return;
    }
    nodeCount = nextCount;
    valueRange = nextRange;
    newExample();
  }

  function randomizeParameters() {
    nodeCount = randomInteger(MIN_BST_NODES, MAX_BST_NODES);
    valueRange = randomInteger(MIN_BST_VALUE_RANGE, MAX_BST_VALUE_RANGE);
    countField.input.value = String(nodeCount);
    rangeField.input.value = String(valueRange);
    countField.input.setCustomValidity("");
    rangeField.input.setCustomValidity("");
    newExample();
  }

  function newExample() {
    stopAuto();
    example = generateDeleteExample({ nodeCount, valueRange });
    steps = buildDeleteBstSteps(example.nodes, example.targetValue);
    stepIndex = 0;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    render();
  }

  function renderTree(container, tree, { pathIds = new Set(), focusId = null, successorId = null } = {}) {
    container.replaceChildren();
    container.className = "tree-view dbst-tree";
    if (!tree) {
      container.append(element("p", "dbst-empty-tree", t("ต้นไม้ว่าง", "Empty tree")));
      return;
    }

    const nodesByPosition = new Map();
    function collect(node, position) {
      if (!node) return;
      nodesByPosition.set(position, node);
      collect(node.left, position * 2);
      collect(node.right, position * 2 + 1);
    }
    function depthOf(node) {
      return node ? 1 + Math.max(depthOf(node.left), depthOf(node.right)) : 0;
    }
    collect(tree, 1);
    const depth = depthOf(tree) - 1;
    container.style.setProperty("--tree-columns", String(2 ** depth));

    for (let levelIndex = 0; levelIndex <= depth; levelIndex += 1) {
      const row = element("div", "tree-level tree-grid-row dbst-tree-level");
      const firstIndex = 2 ** levelIndex;
      const lastIndex = 2 ** (levelIndex + 1) - 1;
      const span = 2 ** (depth - levelIndex);
      for (let index = firstIndex; index <= lastIndex; index += 1) {
        const nodeData = nodesByPosition.get(index);
        if (!nodeData) continue;
        const classes = ["tree-node", "dbst-node"];
        if (pathIds.has(nodeData.id)) classes.push("is-path");
        if (nodeData.id === focusId) classes.push("is-next");
        if (nodeData.id === successorId) classes.push("is-successor");
        const node = element("span", classes.join(" "), String(nodeData.value));
        node.dataset.treeNode = String(index);
        if (index !== 1) node.dataset.parent = String(Math.floor(index / 2));
        node.style.gridColumn = `${(index - firstIndex) * span + 1} / span ${span}`;
        row.append(node);
      }
      container.append(row);
    }
  }

  function boundDetail(step) {
    if (step.kind === "search") {
      return t(
        `${step.targetValue} ${step.direction === "left" ? "<" : ">"} ${step.currentValue}`,
        `${step.targetValue} ${step.direction === "left" ? "<" : ">"} ${step.currentValue}`,
      );
    }
    if (step.kind.startsWith("successor")) return t("เดินซ้ายใน subtree ขวา", "Move left inside the right subtree");
    if (step.kind === "copy-successor") return t("คัดลอกค่า successor", "Copy successor value");
    if (step.kind === "unlink-successor") return t("เชื่อมลูกขวากลับ", "Reconnect right child");
    if (step.kind === "replace-with-child") return t("แทนด้วยลูกที่เหลือ", "Replace with remaining child");
    return "";
  }

  function copyForStep(step) {
    if (step.kind === "intro") {
      return [
        t(`ค้นหาโหนด ${step.targetValue}`, `Find node ${step.targetValue}`),
        t(
          "เริ่มที่ราก เปรียบเทียบค่าเป้าหมายกับโหนดปัจจุบัน แล้วเลือกซ้ายหรือขวาตามลำดับ BST",
          "Start at the root. Compare the target with the current value and follow the BST ordering left or right.",
        ),
      ];
    }
    if (step.kind === "search") {
      return [
        t(`อยู่ที่โหนด ${step.currentValue}`, `At node ${step.currentValue}`),
        t(
          `เป้าหมาย ${step.targetValue} ${step.direction === "left" ? "น้อยกว่า" : "มากกว่า"} ${step.currentValue} จึงไปทาง${step.direction === "left" ? "ซ้าย" : "ขวา"}`,
          `Target ${step.targetValue} is ${step.direction === "left" ? "less" : "greater"} than ${step.currentValue}, so move ${step.direction}.`,
        ),
      ];
    }
    if (step.kind === "found") {
      return [
        t(`พบโหนด ${step.targetValue}`, `Found node ${step.targetValue}`),
        t("มีลูกสองข้าง จึงหา inorder successor จาก subtree ขวาก่อน", "It has two children, so find its inorder successor in the right subtree."),
      ];
    }
    if (step.kind === "successor-start") {
      return [
        t(`เริ่มหา successor ที่ ${step.successorValue}`, `Start successor search at ${step.successorValue}`),
        t("successor คือค่าต่ำสุดใน subtree ขวา ถ้ามีลูกซ้ายให้เดินต่อไปทางซ้าย", "The successor is the smallest value in the right subtree; keep moving left if a left child exists."),
      ];
    }
    if (step.kind === "successor-left") {
      return [
        t(`จาก ${step.successorValue} เดินซ้ายไป ${step.nextSuccessorValue}`, `Move left from ${step.successorValue} to ${step.nextSuccessorValue}`),
        t("ยังมีลูกซ้าย จึงยังไม่ใช่ค่าต่ำสุดใน subtree นี้", "A left child exists, so this is not yet the smallest value in the subtree."),
      ];
    }
    if (step.kind === "successor-found") {
      return [
        t(`พบ successor ${step.successorValue}`, `Found successor ${step.successorValue}`),
        t("โหนดนี้ไม่มีลูกซ้าย จึงเป็นค่าต่ำสุดใน subtree ขวา", "It has no left child, so it is the smallest value in the right subtree."),
      ];
    }
    if (step.kind === "copy-successor") {
      return [
        t(`แทน ${step.targetValue} ด้วย ${step.successorValue}`, `Replace ${step.targetValue} with ${step.successorValue}`),
        t("คัดลอกค่า successor มาที่โหนดเป้าหมาย ขั้นถัดไปจะเอาโหนด successor เดิมออก", "Copy the successor value into the target; the next step removes the original successor node."),
      ];
    }
    if (step.kind === "unlink-successor") {
      return [
        t(`เอาโหนด ${step.removedValue} เดิมออก`, `Remove the original ${step.removedValue} node`),
        step.replacementValue === null
          ? t("ไม่มีลูกขวา จึงปิดช่องเดิมของ successor ได้เลย", "It has no right child, so its old slot becomes empty.")
          : t(`ย้ายลูกขวา ${step.replacementValue} มาแทนตำแหน่งเดิมของ successor`, `Reconnect its right child ${step.replacementValue} in the successor's former position.`),
      ];
    }
    if (step.kind === "replace-with-child") {
      return [
        t(`แทน ${step.removedValue} ด้วยลูกที่เหลือ`, `Replace ${step.removedValue} with its remaining child`),
        step.replacementValue === null
          ? t("โหนดนี้เป็นใบไม้ จึงตัดออกจากต้นไม้ได้เลย", "This node is a leaf, so remove it directly.")
          : t(`เชื่อมลูก ${step.replacementValue} เข้ากับตำแหน่งเดิม`, `Connect child ${step.replacementValue} into the deleted node's position.`),
      ];
    }
    return [
      t("ลบโหนดเสร็จแล้ว", "Deletion complete"),
      t("ลำดับ inorder ยังเรียงจากน้อยไปมาก จึงยังเป็น BST", "Inorder values remain sorted, so the tree is still a BST."),
    ];
  }

  function render() {
    const step = steps[stepIndex];
    renderTree(beforeTree, steps[0].tree, {
      pathIds: step.pathIds,
      focusId: step.focusId,
      successorId: step.successorId,
    });
    renderTree(afterTree, step.tree, {
      pathIds: step.pathIds,
      focusId: step.focusId,
      successorId: step.successorId,
    });

    progress.textContent = t(`ขั้นที่ ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`);
    phaseLabel.textContent = step.kind.startsWith("successor") || step.kind === "copy-successor" || step.kind === "unlink-successor"
      ? t("จัดการ inorder successor", "Handle the inorder successor")
      : step.kind === "done"
      ? t("เสร็จสมบูรณ์", "Complete")
      : t("ค้นหาและลบโหนด", "Search and delete");
    const [title, message] = copyForStep(step);
    stepTitle.textContent = title;
    stepMessage.textContent = message;
    const detail = boundDetail(step);
    stepDetails.replaceChildren(detail ? element("span", "dbst-detail-chip", detail) : element("span", "dbst-target-chip", t(`เป้าหมาย: ${example.targetValue}`, `Target: ${example.targetValue}`)));

    resultPanel.hidden = step.kind !== "done";
    if (step.kind === "done") {
      resultMessage.textContent = t(
        `ลบ ${step.targetValue} แล้ว · เหลือ ${step.resultNodes.size} โหนด`,
        `Deleted ${step.targetValue} · ${step.resultNodes.size} nodes remain`,
      );
      setStatus(shell, t("ลบโหนดแล้วและ BST ยังเรียงถูกต้อง", "Node deleted; BST ordering is preserved"), "success");
    } else {
      setStatus(shell, t(
        `กำลังลบ ${example.targetValue} · สแกนเส้นทางใน BST`,
        `Deleting ${example.targetValue} · tracing the BST`,
      ));
    }
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = step.kind === "done";
    autoButton.disabled = step.kind === "done";
    autoButton.textContent = autoTimer === null ? t("เล่นอัตโนมัติ", "Auto play") : t("หยุดเล่นอัตโนมัติ", "Stop autoplay");
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function previousStep() {
    stopAuto();
    stepIndex = Math.max(0, stepIndex - 1);
    render();
  }

  function nextStep() {
    stopAuto();
    stepIndex = Math.min(steps.length - 1, stepIndex + 1);
    render();
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex === steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    render();
  }
}
