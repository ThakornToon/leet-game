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
import {
  MAX_MAX_VALUE,
  MAX_NODES,
  MIN_MAX_VALUE,
  MIN_NODES,
  generateInsertInstance,
  randomInteger,
} from "./insert-bst-core.js?v=2";

const DEFAULT_COUNT = 7;
const DEFAULT_MAX_VALUE = 99;
const AUTO_DELAY_MS = 1000;

let instance = null;
let stepIndex = 0;
let autoTimer = null;
let resizeTimer = 0;
let lastTreeWidth = "";
let wasDone = false;
let boardCount = DEFAULT_COUNT;
let boardMaxValue = DEFAULT_MAX_VALUE;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("แทรกค่าใน Binary Search Tree", "Insert into a Binary Search Tree"),
    description: t(
      "เริ่มที่รากแล้วเทียบค่าใหม่กับแต่ละโหนด: น้อยกว่าไปทางซ้าย มากกว่าไปทางขวา จนพบช่องว่างปลายทางแล้วแทรกค่าใหม่",
      "Start at the root and compare the new value with each node: go left when smaller, right when larger, until you reach the empty spot where the new value belongs.",
    ),
  });

  const problemCard = element("section", "btp-panel bst-panel");
  const problemLabel = element("p", "btp-panel-label", t("ปัญหา", "Problem"));
  const problemLine = element("div", "mnd-problem-line");
  const targetKey = element("span", "mnd-problem-key", t("ค่าใหม่", "Insert value"));
  const targetChip = element("span", "bst-target-chip", "");
  const nodesKey = element("span", "mnd-problem-key", t("โหนด", "Nodes"));
  const nodesChip = element("span", "mnd-value-chip", "");
  const typeKey = element("span", "mnd-problem-key", t("ชนิด", "Type"));
  const typeChip = element("span", "mnd-bst-chip", t("BST", "BST"));
  problemLine.append(targetKey, targetChip, nodesKey, nodesChip, typeKey, typeChip);
  const problemNote = element(
    "p",
    "module-side-description",
    t(
      "BST: ค่าใน subtree ซ้ายน้อยกว่าโหนด และค่าใน subtree ขวากว่าโหนด · แทรกที่ช่องว่างแรกตามเส้นทาง",
      "BST: every value in the left subtree is smaller than the node, and every value in the right subtree is larger. Insert at the first empty child along the search path.",
    ),
  );
  problemCard.append(problemLabel, problemLine, problemNote);

  const treeView = element("div", "tree-view btp-tree insert-tree");
  treeView.setAttribute("role", "img");
  treeView.setAttribute(
    "aria-label",
    t("ต้นไม้ BST ก่อนแทรก", "The BST before insertion"),
  );

  const stepCard = element("section", "btp-step-card bst-step-card");
  const kicker = element("p", "btp-kicker");
  const title = element("h3", "");
  const body = element("p", "btp-body");
  const math = element("p", "btp-math");
  stepCard.append(kicker, title, body, math);

  const pathPanel = element("section", "btp-panel bst-path-panel");
  const pathLabel = element("p", "btp-panel-label", t("เส้นทางแทรก", "Insertion path"));
  const pathHint = element(
    "p",
    "module-side-description",
    t("จากรากไปยังโหนดใหม่ที่จะแทรก", "From the root to the new node that will be inserted"),
  );
  const pathSequence = element("div", "traversal-sequence");
  pathPanel.append(pathLabel, pathHint, pathSequence);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  legend.append(
    legendItem("btp-dot-current", t("โหนดปัจจุบัน", "Current node")),
    legendItem("btp-dot-path", t("เส้นทางแทรก", "Insertion path")),
    legendItem("btp-dot-answer", t("โหนดใหม่", "New node")),
    legendItem("btp-dot-explored", t("ยังไม่มา", "Not visited")),
    element(
      "p",
      "btp-legend-note",
      t(
        "ป้าย L/R บนโหนดใบ = โหนดนั้นเป็นลูกซ้าย/ขวาของพาเรนต์; ป้าย L-only/R-only บนโหนดที่มีลูกอันเดียว = ด้านของลูกเดียว; ด้านที่ว่างคือ null",
        "A leaf marked L/R is a left/right child of its parent; an internal node marked L-only/R-only has only a left/right child; the empty side is null.",
      ),
    ),
  );

  const log = element("div", "btp-log insert-log");
  log.setAttribute("aria-label", t("บันทึกขั้น", "Step log"));

  shell.board.append(problemCard, treeView, stepCard, pathPanel, stats, legend, log);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "Approach"),
    t("แทรกใน BST ทีละขั้น", "Insert into a BST step by step"),
    t(
      "เริ่มที่รากแล้วเทียบค่าใหม่กับค่าโหนด: น้อยกว่าไปทางซ้าย มากกว่าไปทางขวา และหยุดที่ช่องว่างลำดับแรกก่อนแทรก",
      "Start at the root and compare the new value with each node: go left when smaller, right when larger, and stop at the first empty slot before inserting.",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("BST ทำให้จุดแทรกเป็นเอกлัง", "The BST property makes the insertion position unique"),
    t(
      "เมื่อเทียบค่าแล้วจะไม่ต้องสำรวจอีกกิ่งหนึ่ง ดังนั้นจุดแทรกคือช่องว่างแรกตามเส้นทางเดียว และการแทรกที่ปลายทางยังคงคุณสมบัติ BST",
      "Once you compare, the other branch cannot contain the value, so the insertion point is the first empty child on one path; attaching the new node there preserves the BST property.",
    ),
  );

  const structurePanel = sidePanel(
    shell.sidebar,
    t("โครงสร้างต้นไม้", "Tree structure"),
    t("แต่ละโหนดกับลูกซ้าย/ขวา", "Every node and its left/right children"),
    t(
      "ดูว่าโหนดไหนมีลูกอันเดียวและอยู่ซ้ายหรือขวา รวมถึงช่องว่างที่เป็น null",
      "See which nodes have one child and whether it is left or right, including the null slots.",
    ),
  );
  const childMapSummary = element("p", "btp-child-map-summary", "");
  const childMap = element("div", "child-map");
  structurePanel.append(childMapSummary, childMap);

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("การแทรกใน BST", "BST insertion"),
    t("เวลาและพื้นที่ขึ้นกับความสูงของต้นไม้", "Time and space depend on the tree height"),
    [
      [t("เวลา", "Time"), "O(h)", t("h คือความสูงของต้นไม้; ในต้นไม้สมดุล h ≈ log n", "h is the tree height; balanced trees have h ≈ log n")],
      [t("พื้นที่", "Space"), "O(h)", t("เรียกซ้ำตามความลึก; แบบวนลูปใช้ O(1) เพิ่ม", "Recursive call stack follows the depth; an iterative loop uses O(1) extra")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้", "Tree settings"),
    t("พารามิเตอร์ต้นไม้", "Tree parameters"),
  );
  const countField = labelledInput(t(`จำนวนโหนด (${MIN_NODES}–${MAX_NODES})`, `Number of nodes (${MIN_NODES}–${MAX_NODES})`), {
    type: "number",
    value: String(boardCount),
    min: MIN_NODES,
    max: MAX_NODES,
    step: 1,
  });
  const maxField = labelledInput(t(`ค่าสูงสุด (${MIN_MAX_VALUE}–${MAX_MAX_VALUE})`, `Maximum value (${MIN_MAX_VALUE}–${MAX_MAX_VALUE})`), {
    type: "number",
    value: String(boardMaxValue),
    min: MIN_MAX_VALUE,
    max: MAX_MAX_VALUE,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าใหม่จะถูกสุ่มและไม่ซ้ำกับค่าในต้นไม้",
      "The new value is randomized and is not already in the tree.",
    ),
  );
  const settingsSummary = element("p", "bst-settings-summary", "");
  const applyButton = actionButton(t("ใช้ค่าและสร้างใหม่", "Apply and build a new tree"), applySettings, "button-outline");
  settings.append(countField.label, maxField.label, settingsHint, settingsSummary, applyButton);
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  maxField.input.addEventListener("input", () => maxField.input.setCustomValidity(""));

  newInstance(DEFAULT_COUNT, DEFAULT_MAX_VALUE, t("เริ่มแทรก", "Start the insertion"));

  let resizeObserver = null;
  const scheduleRender = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  };
  window.addEventListener("resize", scheduleRender);
  resizeObserver = new ResizeObserver(() => {
    const key = String(treeView.clientWidth);
    if (key !== lastTreeWidth) {
      lastTreeWidth = key;
      scheduleRender();
    }
  });
  resizeObserver.observe(treeView);

  function legendItem(className, label) {
    const item = element("span", "btp-legend-item");
    item.append(element("i", `btp-dot ${className}`), element("span", "", label));
    return item;
  }

  function statChip(label, value, modifier = "") {
    const chip = element("div", `stat-chip ${modifier}`.trim());
    chip.append(document.createTextNode(`${label} `), element("strong", "", String(value)));
    return chip;
  }

  function sideText(side) {
    return side === "left" ? t("ซ้าย", "left") : t("ขวา", "right");
  }

  function sideEn(side) {
    return side === "left" ? "left" : "right";
  }

  function relationSymbol(relation) {
    if (relation === "less") return "<";
    if (relation === "greater") return ">";
    return "===";
  }

  function childrenInfo(node) {
    const hasLeft = node.left !== null;
    const hasRight = node.right !== null;
    return {
      kind: hasLeft && hasRight ? "both" : hasLeft ? "left" : hasRight ? "right" : "none",
      left: hasLeft ? node.left : null,
      right: hasRight ? node.right : null,
    };
  }

  function parentChildrenInfo(step, tree = instance.tree) {
    return childrenInfo(tree.nodes[step.parentId]);
  }

  function childValue(id, tree = instance.tree) {
    return id === null ? null : tree.nodes[id].value;
  }

  function childKindLabel(kind) {
    if (kind === "left") return t("ลูกซ้ายอยู่เดียว", "has only a left child");
    if (kind === "right") return t("ลูกขวาอยู่เดียว", "has only a right child");
    if (kind === "both") return t("มีลูกทั้งสองด้าน", "has both children");
    return t("ไม่มีลูก", "has no children");
  }

  function parentChildrenLabel(step, tree = instance.tree) {
    return childKindLabel(childrenInfo(tree.nodes[step.parentId]).kind);
  }

  function parentChildrenDetail(step, tree = instance.tree) {
    const info = childrenInfo(tree.nodes[step.parentId]);
    const left = childValue(info.left, tree);
    const right = childValue(info.right, tree);
    const leftLabel = t("ซ้าย", "left");
    const rightLabel = t("ขวา", "right");
    return `${leftLabel} = ${left === null ? t("null", "null") : left}, ${rightLabel} = ${right === null ? t("null", "null") : right}`;
  }

  function finalParentTransition(step) {
    return `${parentChildrenLabel(step, instance.tree)} → ${parentChildrenLabel(step, instance.finalTree)}`;
  }

  function updateProblemCard() {
    targetChip.textContent = String(instance.newValue);
    nodesChip.textContent = String(instance.tree.nodeCount);
    treeView.setAttribute(
      "aria-label",
      t(
        `BST ก่อนแทรก ค่าใหม่ ${instance.newValue} จำนวน ${instance.tree.nodeCount} โหนด`,
        `BST before insertion, new value ${instance.newValue}, with ${instance.tree.nodeCount} nodes`,
      ),
    );
  }

  function updateSettingsSummary() {
    settingsSummary.textContent = t(
      `โหนด ${boardCount} · ค่าใหม่ ${instance.newValue}`,
      `${boardCount} nodes · new value ${instance.newValue}`,
    );
  }

  function newInstance(count, maxValue, notice = "") {
    const generated = generateInsertInstance({ count, maxValue });
    instance = generated;
    boardCount = generated.tree.nodeCount;
    boardMaxValue = maxValue;
    stepIndex = 0;
    wasDone = false;
    clearFeedback(shell);
    updateProblemCard();
    updateSettingsSummary();
    render();
    setStatus(shell, notice || t("เริ่มแทรกใหม่", "Started a new insertion."));
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        kicker: t("เริ่มต้น", "Start"),
        title: t(`แทรก ${instance.newValue} ใน BST`, `Insert ${instance.newValue} into a BST`),
        body: t(
          `เริ่มที่ราก ${step.rootValue} และค่าใหม่ ${instance.newValue} ใน BST ที่มี ${step.nodeCount} โหนด`,
          `Start at the root ${step.rootValue} with new value ${instance.newValue} in a BST with ${step.nodeCount} nodes.`,
        ),
        math: `root ${step.rootValue}\ninsert ${instance.newValue}\n${t("BST: ซ้าย < โหนด < ขวา", "BST: left < node < right")}`,
      };
    }

    if (step.kind === "visit") {
      return {
        kicker: t("กำลังเปรียบเทียบ", "Comparing"),
        title: t(`เทียบ ${instance.newValue} กับ ${step.value} → ${sideText(step.side)}`, `Compare ${instance.newValue} with ${step.value} → ${sideText(step.side)}`),
        body: t(
          `${instance.newValue} ${relationSymbol(step.relation)} ${step.value} ดังนั้นไปที่ลูก${sideText(step.side)}`,
          `${instance.newValue} ${relationSymbol(step.relation)} ${step.value}, so go to the ${sideEn(step.side)} child.`,
        ),
        math: `${instance.newValue} ${relationSymbol(step.relation)} ${step.value} → ${sideText(step.side)}`,
      };
    }

    const before = parentChildrenInfo(step, instance.tree);
    const after = parentChildrenInfo(step, instance.finalTree);
    const beforeDetail = parentChildrenDetail(step, instance.tree);
    const afterDetail = parentChildrenDetail(step, instance.finalTree);
    const beforeLabel = childKindLabel(before.kind);
    const afterLabel = childKindLabel(after.kind);
    return {
      kicker: t("ผลลัพธ์", "Result"),
      title: t(`แทรก ${instance.newValue} เป็นลูก${sideText(step.side)}ของ ${step.parentValue}`, `Insert ${instance.newValue} as the ${sideEn(step.side)} child of ${step.parentValue}`),
      body: t(
        `${instance.newValue} ${relationSymbol(step.relation)} ${step.parentValue} และ P ก่อนแทรก: ${beforeLabel} (${beforeDetail}); แทรก ${instance.newValue} เป็นลูก${sideText(step.side)}ของ ${step.parentValue} หลังแทรก: ${afterLabel} (${afterDetail}) และ ${instance.newValue} เป็นใบ`,
        `${instance.newValue} ${relationSymbol(step.relation)} ${step.parentValue} and P before insertion: ${beforeLabel} (${beforeDetail}); insert ${instance.newValue} as the ${sideEn(step.side)} child of ${step.parentValue}; after insertion P: ${afterLabel} (${afterDetail}) and ${instance.newValue} is a leaf`,
      ),
      math: `${instance.newValue} ${relationSymbol(step.relation)} ${step.parentValue}; P before: left = ${childValue(before.left, instance.tree) ?? "null"}, right = ${childValue(before.right, instance.tree) ?? "null"} → insert ${instance.newValue} as the ${sideEn(step.side)} child of ${step.parentValue} → P after: left = ${childValue(after.left, instance.finalTree) ?? "null"}, right = ${childValue(after.right, instance.finalTree) ?? "null"} (${afterLabel}); new node: ${instance.newValue} (leaf)`,
    };
  }

  function renderTree(step) {
    const tree = step.kind === "insert" ? instance.finalTree : instance.tree;
    const nodes = tree.nodes;
    const leafRange = new Map();
    const leaves = [];
    const assignRange = (id) => {
      const node = nodes[id];
      if (node.left === null && node.right === null) {
        leafRange.set(id, { first: leaves.length, last: leaves.length });
        leaves.push(id);
        return;
      }
      if (node.left !== null) assignRange(node.left);
      if (node.right !== null) assignRange(node.right);
      const leftRange = node.left !== null ? leafRange.get(node.left) : null;
      const rightRange = node.right !== null ? leafRange.get(node.right) : null;
      const first = leftRange ? leftRange.first : rightRange.first;
      const last = rightRange ? rightRange.last : leftRange.last;
      leafRange.set(id, { first, last });
    };
    assignRange(tree.rootId);

    const padX = 24;
    const padY = 40;
    const gapY = 46;
    const available = Math.min(760, (treeView.clientWidth || window.innerWidth - 40) - padX * 2);
    let nodeSize = 54;
    let gapX = 26;
    const leafCount = leaves.length;
    const treeWidth = (size, gap) => leafCount * size + (leafCount - 1) * gap;
    while (nodeSize > 32 && treeWidth(nodeSize, gapX) > available) nodeSize -= 2;
    while (gapX > 8 && treeWidth(nodeSize, gapX) > available) gapX -= 2;
    if (treeWidth(nodeSize, gapX) > available) {
      nodeSize = Math.max(26, Math.floor((available - (leafCount - 1) * 8) / leafCount));
      gapX = 8;
    }
    const contentWidth = leafCount * nodeSize + (leafCount - 1) * gapX;
    const offsetX = Math.max(0, (available - contentWidth) / 2);
    const positions = new Map();
    const place = (id) => {
      const node = nodes[id];
      const range = leafRange.get(id);
      positions.set(id, {
        x: padX + offsetX + nodeSize / 2 + ((range.first + range.last) / 2) * (nodeSize + gapX),
        y: padY + node.depth * (nodeSize + gapY) + nodeSize / 2,
      });
      if (node.left !== null) place(node.left);
      if (node.right !== null) place(node.right);
    };
    place(tree.rootId);

    const height = padY * 2 + tree.maxDepth * (nodeSize + gapY) + nodeSize;

    const pathSet = new Set(step.path);
    if (step.kind === "intro") pathSet.add(tree.rootId);
    const currentId =
      step.kind === "visit"
        ? step.nodeId
        : step.kind === "insert"
          ? step.parentId
          : tree.rootId;
    const answerIds = step.kind === "insert" ? new Set([step.newId]) : new Set();

    treeView.replaceChildren();
    treeView.style.width = "100%";
    treeView.style.height = `${height}px`;
    treeView.style.position = "relative";
    treeView.style.display = "block";
    treeView.style.setProperty("--btp-node-size", `${nodeSize}px`);

    const nodeElements = nodes.map((node) => {
      const info = childrenInfo(node);
      const classes = ["tree-node"];
      if (pathSet.has(node.id)) classes.push("is-path");
      if (node.id === currentId) classes.push("is-current");
      if (answerIds.has(node.id)) classes.push("is-answer");
      if (!pathSet.has(node.id)) classes.push("is-explored");
      if (node.left === null && node.right === null) classes.push("is-leaf");
      const nodeEl = element("div", classes.join(" "), String(node.value));
      nodeEl.style.position = "absolute";
      nodeEl.style.left = `${positions.get(node.id).x}px`;
      nodeEl.style.top = `${positions.get(node.id).y}px`;
      nodeEl.style.transform = "translate(-50%, -50%)";
      nodeEl.style.width = `${nodeSize}px`;
      nodeEl.style.height = `${nodeSize}px`;
      nodeEl.dataset.treeNode = String(node.id);
      if (node.parent !== null) nodeEl.dataset.parent = String(node.parent);
      const nodeLabels = [];
      if (node.id === currentId) nodeLabels.push(t("current", "current"));
      if (answerIds.has(node.id)) nodeLabels.push(t("new node", "new node"));
      if (!pathSet.has(node.id)) nodeLabels.push(t("not visited", "not visited"));
      if (info.kind === "left") nodeLabels.push(t("ลูกซ้ายอยู่เดียว", "has only a left child"));
      if (info.kind === "right") nodeLabels.push(t("ลูกขวาอยู่เดียว", "has only a right child"));
      if (node.left === null && node.right === null && node.side !== null) {
        nodeLabels.push(
          t(`ใบ · ลูก${sideText(node.side)}ของพาเรนต์`, `leaf · ${sideEn(node.side)} child of parent`),
        );
      }
      if (step.kind === "insert" && node.id === step.parentId) nodeLabels.push(parentChildrenLabel(step, instance.finalTree));
      nodeEl.setAttribute(
        "aria-label",
        t(`value ${node.value}, depth ${node.depth + 1}${nodeLabels.length ? ` — ${nodeLabels.join(", ")}` : ""}`, `value ${node.value}, depth ${node.depth + 1}${nodeLabels.length ? ` — ${nodeLabels.join(", ")}` : ""}`),
      );
      if (node.id === currentId && (step.kind === "visit" || step.kind === "insert")) {
        const badge = element(
          "span",
          `btp-node-side ${step.side === "left" ? "is-left" : "is-right"}`,
        );
        badge.dataset.label = step.side === "left" ? "L" : "R";
        nodeEl.append(badge);
      }
      if (info.kind === "left" || info.kind === "right") {
        const childKindBadge = element("span", `btp-child-kind ${info.kind}`);
        childKindBadge.textContent = info.kind === "left" ? "L-only" : "R-only";
        childKindBadge.title = t(
          `โหนดนี้มีลูก${sideText(info.kind)}อยู่เดียว`,
          `This node has only a ${sideEn(info.kind)} child`,
        );
        nodeEl.append(childKindBadge);
      }
      if (node.left === null && node.right === null && node.side !== null) {
        const positionBadge = element("span", `btp-position-badge ${node.side}`);
        positionBadge.textContent = node.side === "left" ? "L" : "R";
        positionBadge.title = t(
          `โหนดนี้เป็นลูก${sideText(node.side)}ของพาเรนต์`,
          `This leaf is a ${sideEn(node.side)} child of its parent`,
        );
        nodeEl.append(positionBadge);
      }
      return nodeEl;
    });
    treeView.append(...nodeElements);

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("tree-connections");
    svg.setAttribute("aria-hidden", "true");
    treeView.prepend(svg);
    const bounds = treeView.getBoundingClientRect();
    const originX = bounds.left + treeView.clientLeft;
    const originY = bounds.top + treeView.clientTop;
    svg.style.width = `${treeView.clientWidth}px`;
    svg.style.height = `${treeView.clientHeight}px`;
    svg.setAttribute("viewBox", `0 0 ${treeView.clientWidth} ${treeView.clientHeight}`);
    svg.setAttribute("preserveAspectRatio", "none");

    const addLine = (parentEl, childEl, path) => {
      if (!parentEl || !childEl) return;
      const a = parentEl.getBoundingClientRect();
      const b = childEl.getBoundingClientRect();
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - originX + treeView.scrollLeft));
      line.setAttribute("y1", String(a.top + a.height / 2 - originY + treeView.scrollTop));
      line.setAttribute("x2", String(b.left + b.width / 2 - originX + treeView.scrollLeft));
      line.setAttribute("y2", String(b.top + b.height / 2 - originY + treeView.scrollTop));
      if (path) line.classList.add("is-path");
      svg.append(line);
    };

    nodes.forEach((node) => {
      if (node.parent === null) return;
      addLine(
        treeView.querySelector(`[data-tree-node="${node.parent}"]`),
        treeView.querySelector(`[data-tree-node="${node.id}"]`),
        pathSet.has(node.parent) && pathSet.has(node.id),
      );
    });
  }

  function renderPath(step) {
    const tree = step.kind === "insert" ? instance.finalTree : instance.tree;
    const values = step.kind === "intro" ? [] : step.path.map((id) => tree.nodes[id].value);
    if (values.length === 0) {
      pathSequence.replaceChildren(element("span", "traversal-sequence-chip", "—"));
      return;
    }
    const chips = values.map((value, index) => {
      const chip = element("span", "traversal-sequence-chip", String(value));
      if (step.kind === "insert") {
        if (index === values.length - 2) chip.classList.add("is-current");
        if (index === values.length - 1) chip.classList.add("is-answer");
      } else if (index === values.length - 1) {
        chip.classList.add("is-current");
      }
      return chip;
    });
    pathSequence.replaceChildren(...chips);
  }

  function renderStats(step) {
    let currentValue = instance.tree.nodes[instance.tree.rootId].value;
    let direction = t("เริ่ม", "start");
    let depth = 0;
    let pathLength = 0;
    let result = t("—", "—");
    let currentModifier = "";
    let resultModifier = "";

    if (step.kind === "visit") {
      currentValue = step.value;
      direction = sideText(step.side);
      depth = step.depth;
      pathLength = step.path.length;
      result = t("กำลังแทรก", "inserting");
      currentModifier = "is-current";
    } else if (step.kind === "insert") {
      currentValue = step.parentValue;
      direction = sideText(step.side);
      depth = step.depth;
      pathLength = step.path.length;
      result = t("แทรกแล้ว", "inserted");
      currentModifier = "is-current";
      resultModifier = "is-answer";
    }

    const chips = [
      statChip(t("ค่าปัจจุบัน", "Current value"), currentValue, currentModifier),
      statChip(t("ค่าใหม่", "Insert value"), instance.newValue),
      statChip(t("ทิศทาง", "Direction"), direction),
      statChip(t("ระดับ", "Depth"), depth),
      statChip(t("เส้นทาง", "Path"), pathLength),
      statChip(t("ผล", "Result"), result, resultModifier),
    ];
    if (step.kind === "insert") {
      chips.push(
        statChip(
          t("ลูกของพาเรนต์ (หลังแทรก)", "Parent children after insertion"),
          parentChildrenLabel(step, instance.finalTree),
        ),
      );
    }
    stats.replaceChildren(...chips);
  }

  function renderChildMap(step) {
    const tree = step.kind === "insert" ? instance.finalTree : instance.tree;
    let singleLeft = 0;
    let singleRight = 0;
    let both = 0;
    let leaves = 0;
    let leafLeft = 0;
    let leafRight = 0;
    const rows = [];
    const head = element("div", "child-map-head");
    head.append(
      element("span", "", t("โหนด", "Node")),
      element("span", "", t("ซ้าย", "Left")),
      element("span", "", t("ขวา", "Right")),
      element("span", "", t("รูปร่าง", "Shape")),
      element("span", "", t("ตำแหน่ง", "Position")),
    );
    rows.push(head);
    for (const node of tree.nodes) {
      const info = childrenInfo(node);
      if (info.kind === "left") singleLeft += 1;
      else if (info.kind === "right") singleRight += 1;
      else if (info.kind === "both") both += 1;
      else {
        leaves += 1;
        if (node.side === "left") leafLeft += 1;
        else if (node.side === "right") leafRight += 1;
      }
      const position = node.side === "left" ? "L" : node.side === "right" ? "R" : t("root", "root");
      const shape = childKindLabel(info.kind);
      const row = element(
        "div",
        `child-map-row${info.kind === "left" || info.kind === "right" ? " is-single" : ""}${info.kind === "none" ? " is-leaf-row" : ""}`,
      );
      row.append(
        element("span", "child-map-node", String(node.value)),
        element(
          "span",
          "child-map-side",
          info.left === null ? "null" : String(tree.nodes[info.left].value),
        ),
        element(
          "span",
          "child-map-side",
          info.right === null ? "null" : String(tree.nodes[info.right].value)),
        element("span", "child-map-kind", shape),
        element("span", "child-map-position", position),
      );
      rows.push(row);
    }
    childMap.replaceChildren(...rows);
    childMapSummary.textContent = t(
      `ลูกเดียว ${singleLeft + singleRight} โหนด (ซ้าย ${singleLeft} / ขวา ${singleRight}) · ทั้งสองลูก ${both} · ใบ ${leaves} (ซ้าย ${leafLeft} / ขวา ${leafRight})`,
      `One child: ${singleLeft + singleRight} nodes (left ${singleLeft} / right ${singleRight}) · both children: ${both} · leaves: ${leaves} (left ${leafLeft} / right ${leafRight})`,
    );
  }

  function renderLog() {
    const visibleSteps = instance.steps.slice(0, stepIndex + 1);
    const rows = visibleSteps.map((step, index) => {
      let text;
      if (step.kind === "intro") {
        text = t(`เริ่ม: ราก ${step.rootValue} · ค่าใหม่ ${instance.newValue}`, `Start: root ${step.rootValue} · new value ${instance.newValue}`);
      } else if (step.kind === "visit") {
        text = t(`เทียบ ${step.value} → ${sideText(step.side)}`, `Compare ${step.value} → ${sideText(step.side)}`);
      } else {
        text = t(
          `แทรก ${step.newValue} เป็นลูก${sideText(step.side)}ของ ${step.parentValue} (${finalParentTransition(step)})`,
          `Insert ${step.newValue} as the ${sideEn(step.side)} child of ${step.parentValue} (${finalParentTransition(step)})`,
        );
      }
      const row = element("div", `btp-log-item${index === stepIndex ? " is-current" : ""}`);
      row.append(element("span", "btp-log-index", String(index + 1)), document.createTextNode(text));
      return row;
    });
    log.replaceChildren(...rows);
  }

  function statusMessage(step) {
    if (step.kind === "intro") {
      return t(`เริ่มที่ราก ${step.rootValue} · ค่าใหม่ ${instance.newValue}`, `Started at root ${step.rootValue} · new value ${instance.newValue}`);
    }
    if (step.kind === "visit") {
      return t(`กำลังเทียบ ${instance.newValue} กับ ${step.value} → ${sideText(step.side)}`, `Comparing ${instance.newValue} with ${step.value} → ${sideText(step.side)}`);
    }
    return t(
      `แทรก ${instance.newValue} เป็นลูก${sideText(step.side)}ของ ${step.parentValue} (${finalParentTransition(step)})`,
      `Inserted ${instance.newValue} as the ${sideEn(step.side)} child of ${step.parentValue} (${finalParentTransition(step)})`,
    );
  }

  function render() {
    if (!instance) return;
    const step = instance.steps[stepIndex];
    const done = stepIndex === instance.steps.length - 1;
    const copy = stepCopy(step);

    kicker.textContent = `${copy.kicker} · ${t("ขั้น", "Step")} ${stepIndex + 1} / ${instance.steps.length}`;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;

    renderTree(step);
    renderChildMap(step);
    renderPath(step);
    renderStats(step);
    renderLog();

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    nextButton.textContent = done ? t("เสร็จสิ้น", "Done") : t("ขั้นถัดไป", "Next step");
    autoButton.disabled = done;
    resultButton.disabled = done;
    autoButton.classList.toggle("is-active", autoTimer !== null);

    const justFinished = done && !wasDone;
    wasDone = done;
    if (justFinished) {
      showFeedback(
        shell,
        "success",
        t(
          `แทรก ${instance.newValue} เป็นลูก${sideText(step.side)}ของ ${step.parentValue} (${finalParentTransition(step)}) แล้ว คุณสมบัติ BST ยังคงเดิม`,
          `Inserted ${instance.newValue} as the ${sideEn(step.side)} child of ${step.parentValue} (${finalParentTransition(step)}); the BST property is preserved.`,
        ),
      );
    } else if (!done) {
      clearFeedback(shell);
    }

    setStatus(shell, statusMessage(step), done ? "success" : "");
  }

  function previousStep() {
    stopAuto();
    if (stepIndex === 0) return;
    stepIndex -= 1;
    wasDone = false;
    clearFeedback(shell);
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= instance.steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = instance.steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    wasDone = false;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มใหม่บนต้นไม้เดิม", "Restarted the same tree."));
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    if (stepIndex >= instance.steps.length - 1) return;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= instance.steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= instance.steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function randomize() {
    stopAuto();
    const nextCount = randomInteger(Math.random, MIN_NODES, MAX_NODES);
    const nextMax = randomInteger(Math.random, MIN_MAX_VALUE, MAX_MAX_VALUE);
    countField.input.value = String(nextCount);
    maxField.input.value = String(nextMax);
    newInstance(
      nextCount,
      nextMax,
      t(`สร้างต้นไม้ใหม่: ${nextCount} โหนด, ค่าสูงสุด ${nextMax}`, `New tree: ${nextCount} nodes, max value ${nextMax}.`),
    );
  }

  function applySettings() {
    const nextCount = countField.input.valueAsNumber;
    const nextMax = maxField.input.valueAsNumber;
    countField.input.setCustomValidity(
      Number.isInteger(nextCount) && nextCount >= MIN_NODES && nextCount <= MAX_NODES
        ? ""
        : t(`ใส่จำนวนโหนด ${MIN_NODES}–${MAX_NODES}`, `Enter a node count from ${MIN_NODES} to ${MAX_NODES}.`),
    );
    maxField.input.setCustomValidity(
      Number.isInteger(nextMax) && nextMax >= MIN_MAX_VALUE && nextMax <= MAX_MAX_VALUE
        ? ""
        : t(`ใส่ค่าสูงสุด ${MIN_MAX_VALUE}–${MAX_MAX_VALUE}`, `Enter a maximum value from ${MIN_MAX_VALUE} to ${MAX_MAX_VALUE}.`),
    );
    if (!countField.input.reportValidity() || !maxField.input.reportValidity()) return;
    stopAuto();
    try {
      newInstance(
        nextCount,
        nextMax,
        t("สร้างต้นไม้ใหม่จากค่าที่ตั้ง", "Built a new tree from the settings."),
      );
    } catch (error) {
      maxField.input.setCustomValidity(t("พารามิเตอร์นี้ไม่สร้างโจทย์ได้", "These parameters cannot generate a puzzle."));
      maxField.input.reportValidity();
    }
  }
}