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
  generateInstance,
  randomInteger,
} from "./search-bst-core.js?v=2";

const DEFAULT_COUNT = 7;
const DEFAULT_MAX_VALUE = 99;
const DEFAULT_MODE = "mixed";
const AUTO_DELAY_MS = 1000;

let instance = null;
let stepIndex = 0;
let autoTimer = null;
let resizeTimer = 0;
let lastTreeWidth = "";
let wasDone = false;
let boardCount = DEFAULT_COUNT;
let boardMaxValue = DEFAULT_MAX_VALUE;
let boardMode = DEFAULT_MODE;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ค้นหาใน Binary Search Tree", "Search in a Binary Search Tree"),
    description: t(
      "เดินจากรากลงไปใน BST โดยเทียบเป้าหมายกับค่าโหนด: น้อยกว่าไปทางซ้าย มากกว่าไปทางขวา พบเมื่อเท่าเทียม หรือถึง null เมื่อไม่พบ",
      "Walk from the root through a BST by comparing the target with each node: go left when smaller, right when larger, found when equal, or not found when a child is null.",
    ),
  });

  const problemCard = element("section", "btp-panel bst-panel");
  const problemLabel = element("p", "btp-panel-label", t("ปัญหา", "Problem"));
  const problemLine = element("div", "mnd-problem-line");
  const targetKey = element("span", "mnd-problem-key", t("เป้าหมาย", "Target"));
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
      "BST: ค่าใน subtree ซ้ายน้อยกว่าโหนด และค่าใน subtree ขวากว่าโหนด · เริ่มค้นหาที่ราก",
      "BST: every value in the left subtree is smaller than the node, and every value in the right subtree is larger. Start at the root.",
    ),
  );
  problemCard.append(problemLabel, problemLine, problemNote);

  const treeView = element("div", "tree-view btp-tree bst-tree");
  treeView.setAttribute("role", "img");
  treeView.setAttribute(
    "aria-label",
    t("ต้นไม้ BST ที่กำลังค้นหา", "The BST being searched"),
  );

  const stepCard = element("section", "btp-step-card bst-step-card");
  const kicker = element("p", "btp-kicker");
  const title = element("h3", "");
  const body = element("p", "btp-body");
  const math = element("p", "btp-math");
  stepCard.append(kicker, title, body, math);

  const pathPanel = element("section", "btp-panel bst-path-panel");
  const pathLabel = element("p", "btp-panel-label", t("เส้นทางค้นหา", "Search path"));
  const pathHint = element(
    "p",
    "module-side-description",
    t("เรียงจากรากไปยังจุดสิ้นสุดของการค้นหา", "In tree order from the root to the end of the search"),
  );
  const pathSequence = element("div", "traversal-sequence");
  pathPanel.append(pathLabel, pathHint, pathSequence);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  legend.append(
    legendItem("btp-dot-current", t("โหนดปัจจุบัน", "Current node")),
    legendItem("btp-dot-path", t("เส้นทางค้นหา", "Search path")),
    legendItem("btp-dot-answer", t("พบเป้า", "Target found")),
    legendItem("btp-dot-explored", t("ยังไม่มา", "Not visited")),
    legendItem("btp-dot-null", t("null", "Null child")),
  );

  const log = element("div", "btp-log bst-log");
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
    t("ค้นหาใน BST ทีละขั้น", "Search a BST step by step"),
    t(
      "เริ่มที่รากแล้วเทียบเป้าหมายกับค่าโหนด: น้อยกว่าไปทางซ้าย มากกว่าไปทางขวา พบเมื่อเท่าเทียม และไม่พบเมื่อถึง null",
      "Start at the root and compare the target with each node: go left when smaller, right when larger, found when equal, and not found when a child is null.",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("BST ทำให้เส้นทางค้นหาเป็นเอกлัง", "The BST property makes the search path unique"),
    t(
      "เมื่อเทียบค่าแล้ว จะไม่ต้องสำรวจอีกกิ่งหนึ่ง ดังนั้นเส้นทางค้นหาเป็นเส้นทางเดียวจากรากไปโหนดเป้าหมายหรือ null",
      "Once you compare, the other branch cannot contain the target, so the search follows a single root-to-target-or-null path.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("การค้นหา BST", "BST search"),
    t("เวลาและพื้นที่ขึ้นกับความสูงของต้นไม้", "Time and space depend on the tree height"),
    [
      [t("เวลา", "Time"), "O(h)", t("h คือความสูงของต้นไม้; ในต้นไม้สมดุล h ≈ log n", "h is the tree height; balanced trees have h ≈ log n")],
      [t("พื้นที่", "Space"), "O(h)", t("เรียกซ้ำตามความลึก; แบบวนลูปใช้ O(1) เพิ่ม", "Recursive call stack follows the depth; an iterative loop uses O(1) extra")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้", "Tree settings"),
    t("พารามิเตอร์ต้นไม้และเป้า", "Tree and target parameters"),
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
  const modeFieldLabel = element("label", "module-field", t("เป้าในต้นไม้", "Target in tree"));
  const modeSelect = element("select", "module-input");
  for (const mode of ["present", "mixed", "absent"]) {
    const option = element("option", "", modeLabel(mode));
    option.value = mode;
    modeSelect.append(option);
  }
  modeSelect.value = boardMode;
  modeFieldLabel.append(modeSelect);
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าในต้นไม้เป็นจำนวนเต็มไม่ซ้ำ; mixed จะสร้างเป้าที่มีอยู่ ~70% และไม่มี ~30%",
      "Values are unique integers; mixed creates a present target ~70% of the time and an absent target ~30%.",
    ),
  );
  const settingsSummary = element("p", "bst-settings-summary", "");
  const applyButton = actionButton(t("ใช้ค่าและสร้างใหม่", "Apply and build a new tree"), applySettings, "button-outline");
  settings.append(countField.label, maxField.label, modeFieldLabel, settingsHint, settingsSummary, applyButton);
  countField.input.addEventListener("input", () => countField.input.setCustomValidity(""));
  maxField.input.addEventListener("input", () => maxField.input.setCustomValidity(""));
  modeSelect.addEventListener("change", () => modeSelect.setCustomValidity(""));

  newInstance(DEFAULT_COUNT, DEFAULT_MAX_VALUE, DEFAULT_MODE, t("เริ่มค้นหา", "Start the search"));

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

  function modeLabel(mode) {
    if (mode === "present") return t("มีอยู่ในต้นไม้", "Present in tree");
    if (mode === "absent") return t("ไม่มีในต้นไม้", "Absent from tree");
    return t("อาจไม่มี", "Mixed");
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

  function directionText(direction) {
    if (direction === "found") return t("found", "found");
    if (direction === "left") return t("ซ้าย", "left");
    return t("ขวา", "right");
  }

  function directionSymbol(direction) {
    if (direction === "found") return t("found", "found");
    if (direction === "left") return t("ซ้าย", "left");
    return t("ขวา", "right");
  }

  function updateProblemCard() {
    targetChip.textContent = String(instance.target);
    nodesChip.textContent = String(instance.tree.nodeCount);
    treeView.setAttribute(
      "aria-label",
      t(
        `BST เป้าหมาย ${instance.target} จำนวน ${instance.tree.nodeCount} โหนด`,
        `BST target ${instance.target} with ${instance.tree.nodeCount} nodes`,
      ),
    );
  }

  function updateSettingsSummary() {
    settingsSummary.textContent = t(
      `โหนด ${boardCount} · โหมด ${modeLabel(boardMode)} · เป้า ${instance.target}`,
      `${boardCount} nodes · ${modeLabel(boardMode)} · target ${instance.target}`,
    );
  }

  function newInstance(count, maxValue, mode, notice = "") {
    const generated = generateInstance({ count, maxValue, mode });
    instance = generated;
    boardCount = generated.tree.nodeCount;
    boardMaxValue = maxValue;
    boardMode = mode;
    stepIndex = 0;
    wasDone = false;
    clearFeedback(shell);
    updateProblemCard();
    updateSettingsSummary();
    render();
    setStatus(shell, notice || t("เริ่มค้นหาใหม่", "Started a new search."));
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        kicker: t("เริ่มต้น", "Start"),
        title: t(`เริ่มค้นหา ${instance.target} ใน BST`, `Search for ${instance.target} in a BST`),
        body: t(
          `เริ่มที่ราก ${step.rootValue} และเป้า ${instance.target} ใน BST ที่มี ${step.nodeCount} โหนด`,
          `Start at the root ${step.rootValue} with target ${instance.target} in a BST with ${step.nodeCount} nodes.`,
        ),
        math: `root ${step.rootValue}\ntarget ${instance.target}\n${t("BST: ซ้าย < โหนด < ขวา", "BST: left < node < right")}`,
      };
    }

    if (step.kind === "visit") {
      const direction = directionSymbol(step.direction);
      const body = t(
        step.relation === "equal"
          ? `ค่าเท่ากัน ดังนั้นพบเป้าที่โหนด ${step.value} และขั้นถัดไปคือผลลัพธ์`
          : step.nextId === null
            ? `${instance.target} ${relationSymbol(step.relation)} ${step.value} แต่ลูก${sideText(step.missingSide)} เป็น null จึงต้องหยุดที่นี่`
            : step.relation === "less"
              ? `${instance.target} น้อยกว่า ${step.value} ดังนั้นถ้าเป้าหมายอยู่ใน BST จะอยู่ใน subtree ซ้าย`
              : `${instance.target} มากกว่า ${step.value} ดังนั้นถ้าเป้าหมายอยู่ใน BST จะอยู่ใน subtree ขวา`,
        step.relation === "equal"
          ? `The values are equal, so the target is at node ${step.value}; the next step is the result.`
          : step.nextId === null
            ? `${instance.target} ${relationSymbol(step.relation)} ${step.value}, but the ${sideEn(step.missingSide)} child is null, so the search stops here.`
            : step.relation === "less"
              ? `${instance.target} is less than ${step.value}, so if it is in the BST it must be in the left subtree.`
              : `${instance.target} is greater than ${step.value}, so if it is in the BST it must be in the right subtree.`,
      );
      return {
        kicker: t("กำลังเปรียบเทียบ", "Comparing"),
        title: t(`เทียบ ${instance.target} กับ ${step.value} → ${direction}`, `Compare ${instance.target} with ${step.value} → ${direction}`),
        body,
        math: `${instance.target} ${relationSymbol(step.relation)} ${step.value} → ${direction}`,
      };
    }

    if (step.kind === "found") {
      return {
        kicker: t("ผลลัพธ์", "Result"),
        title: t(`พบ ${instance.target} ที่ค่า ${step.value}`, `Found ${instance.target} at value ${step.value}`),
        body: t(
          `เท่าเทียมกับโหนด ${step.value}; คำตอบคือ subtree ที่รากจากโหนดนี้`,
          `Equal to node ${step.value}; the answer is the subtree rooted at this node.`,
        ),
        math: `${instance.target} === ${step.value} → found\nsubtree: [${step.subtreeValues.join(", ")}]`,
      };
    }

    const relation = instance.target < step.parentValue ? "less" : "greater";
    return {
      kicker: t("ผลลัพธ์", "Result"),
      title: t(`ไม่พบ ${instance.target}`, `Target ${instance.target} not found`),
      body: t(
        `${instance.target} ${relationSymbol(relation)} ${step.parentValue} แต่ลูก${sideText(step.missingSide)} เป็น null; BST ไม่มีค่านี้`,
        `${instance.target} ${relationSymbol(relation)} ${step.parentValue}, but the ${sideEn(step.missingSide)} child is null; the BST does not contain this value.`,
      ),
      math: `${instance.target} ${relationSymbol(relation)} ${step.parentValue}, ${sideEn(step.missingSide)} = null → not found`,
    };
  }

  function renderTree(step) {
    const nodes = instance.tree.nodes;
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
    assignRange(instance.tree.rootId);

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
    place(instance.tree.rootId);

    let height = padY * 2 + instance.tree.maxDepth * (nodeSize + gapY) + nodeSize;
    let nullSlot = null;
    if (step.kind === "missing") {
      const parent = nodes[step.parentId];
      const parentPosition = positions.get(step.parentId);
      const offset = step.missingSide === "left" ? -(nodeSize + gapX) / 2 : (nodeSize + gapX) / 2;
      nullSlot = {
        x: parentPosition.x + offset,
        y: parentPosition.y + nodeSize + gapY,
        side: step.missingSide,
      };
      height = Math.max(height, nullSlot.y + nodeSize / 2 + padY);
    }

    const pathSet = new Set(step.path);
    if (step.kind === "intro") pathSet.add(instance.tree.rootId);
    const currentId =
      step.kind === "visit" || step.kind === "found"
        ? step.nodeId
        : step.kind === "missing"
          ? step.parentId
          : instance.tree.rootId;
    const foundId = step.kind === "found" ? step.nodeId : null;
    const answerIds = new Set();
    if (step.kind === "found") {
      const collectAnswer = (id) => {
        if (id === null) return;
        answerIds.add(id);
        collectAnswer(nodes[id].left);
        collectAnswer(nodes[id].right);
      };
      collectAnswer(step.nodeId);
    }

    treeView.replaceChildren();
    treeView.style.width = "100%";
    treeView.style.height = `${height}px`;
    treeView.style.position = "relative";
    treeView.style.display = "block";
    treeView.style.setProperty("--btp-node-size", `${nodeSize}px`);

    const nodeElements = nodes.map((node) => {
      const classes = ["tree-node"];
      if (pathSet.has(node.id)) classes.push("is-path");
      if (node.id === currentId) classes.push("is-current");
      if (answerIds.has(node.id)) classes.push("is-answer");
      if (!pathSet.has(node.id)) classes.push("is-explored");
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
      if (node.id === foundId) nodeLabels.push(t("found", "found"));
      else if (answerIds.has(node.id)) nodeLabels.push(t("answer subtree", "answer subtree"));
      if (!pathSet.has(node.id)) nodeLabels.push(t("not visited", "not visited"));
      nodeEl.setAttribute(
        "aria-label",
        t(`value ${node.value}, depth ${node.depth + 1}${nodeLabels.length ? ` — ${nodeLabels.join(", ")}` : ""}`, `value ${node.value}, depth ${node.depth + 1}${nodeLabels.length ? ` — ${nodeLabels.join(", ")}` : ""}`),
      );
      if (node.id === currentId && (step.kind === "visit" || step.kind === "found")) {
        const badge = element(
          "span",
          `btp-node-side ${step.direction === "left" ? "is-left" : step.direction === "right" ? "is-right" : "is-root"}`,
        );
        badge.dataset.label = step.direction === "found" ? "✓" : step.direction === "left" ? "L" : "R";
        nodeEl.append(badge);
      }
      return nodeEl;
    });
    treeView.append(...nodeElements);

    if (nullSlot) {
      const nullEl = element("div", "tree-node bst-null");
      nullEl.style.position = "absolute";
      nullEl.style.left = `${nullSlot.x}px`;
      nullEl.style.top = `${nullSlot.y}px`;
      nullEl.style.transform = "translate(-50%, -50%)";
      nullEl.textContent = "null";
      nullEl.setAttribute(
        "aria-label",
        t(
          `ลูก${sideText(nullSlot.side)} ของ ${nodes[step.parentId].value} เป็น null`,
          `the ${sideEn(nullSlot.side)} child of ${nodes[step.parentId].value} is null`,
        ),
      );
      treeView.append(nullEl);
    }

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

    if (nullSlot) {
      addLine(
        treeView.querySelector(`[data-tree-node="${step.parentId}"]`),
        treeView.querySelector(".bst-null"),
        true,
      );
    }
  }

  function renderPath(step) {
    const values = step.kind === "intro" ? [] : step.path.map((id) => instance.tree.nodes[id].value);
    if (values.length === 0) {
      pathSequence.replaceChildren(element("span", "traversal-sequence-chip", "—"));
      return;
    }
    const chips = values.map((value, index) => {
      const chip = element("span", "traversal-sequence-chip", String(value));
      if (index === values.length - 1) chip.classList.add("is-current");
      return chip;
    });
    if (step.kind === "missing") {
      chips.push(element("span", "traversal-sequence-chip bst-null-chip", "null"));
    }
    pathSequence.replaceChildren(...chips);
  }

  function renderStats(step) {
    let currentValue = instance.tree.nodes[instance.tree.rootId].value;
    let direction = t("เริ่ม", "start");
    let depth = 0;
    let pathLength = 0;
    let result = t("—", "—");
    let currentModifier = "";

    if (step.kind === "visit") {
      currentValue = step.value;
      direction = directionText(step.direction);
      depth = step.depth;
      pathLength = step.path.length;
      result = t("กำลังหา", "searching");
      currentModifier = "is-current";
    } else if (step.kind === "found") {
      currentValue = step.value;
      direction = t("found", "found");
      depth = instance.tree.nodes[step.nodeId].depth;
      pathLength = step.path.length;
      result = t("found", "found");
      currentModifier = "is-current";
    } else if (step.kind === "missing") {
      currentValue = step.parentValue;
      direction = t("null", "null");
      depth = instance.tree.nodes[step.parentId].depth;
      pathLength = step.path.length;
      result = t("not found", "not found");
      currentModifier = "is-current";
    }

    stats.replaceChildren(
      statChip(t("ค่าปัจจุบัน", "Current value"), currentValue, currentModifier),
      statChip(t("เป้าหมาย", "Target"), instance.target),
      statChip(t("ทิศทาง", "Direction"), direction),
      statChip(t("ระดับ", "Depth"), depth),
      statChip(t("เส้นทาง", "Path"), pathLength),
      statChip(t("ผล", "Result"), result, step.kind === "found" ? "is-answer" : ""),
    );
  }

  function renderLog() {
    const visibleSteps = instance.steps.slice(0, stepIndex + 1);
    const rows = visibleSteps.map((step, index) => {
      let text;
      if (step.kind === "intro") {
        text = t(`เริ่ม: ราก ${step.rootValue} · เป้า ${instance.target}`, `Start: root ${step.rootValue} · target ${instance.target}`);
      } else if (step.kind === "visit") {
        const direction = directionText(step.direction);
        text = t(`เทียบ ${step.value} → ${direction}`, `Compare ${step.value} → ${direction}`);
        if (step.nextId === null) text += ` (${sideEn(step.missingSide)} null)`;
      } else if (step.kind === "found") {
        text = t(`พบ ${step.value}`, `Found ${step.value}`);
      } else {
        text = t(`ไม่พบ: ${sideEn(step.missingSide)} ของ ${step.parentValue} เป็น null`, `Not found: ${sideEn(step.missingSide)} of ${step.parentValue} is null`);
      }
      const row = element("div", `btp-log-item${index === stepIndex ? " is-current" : ""}`);
      row.append(element("span", "btp-log-index", String(index + 1)), document.createTextNode(text));
      return row;
    });
    log.replaceChildren(...rows);
  }

  function statusMessage(step) {
    if (step.kind === "intro") {
      return t(`เริ่มที่ราก ${step.rootValue} · เป้า ${instance.target}`, `Started at root ${step.rootValue} · target ${instance.target}`);
    }
    if (step.kind === "visit") {
      return t(`กำลังเทียบ ${step.value} · ${directionText(step.direction)}`, `Comparing ${step.value} · ${directionText(step.direction)}`);
    }
    if (step.kind === "found") {
      return t(`พบ ${instance.target} ที่ค่า ${step.value}`, `Found ${instance.target} at value ${step.value}`);
    }
    return t(`ไม่พบ ${instance.target}: ${sideEn(step.missingSide)} ของ ${step.parentValue} เป็น null`, `Target ${instance.target} not found: ${sideEn(step.missingSide)} of ${step.parentValue} is null`);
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
      if (step.kind === "found") {
        showFeedback(
          shell,
          "success",
          t(`พบเป้า ${instance.target} ที่ค่า ${step.value}`, `Found target ${instance.target} at value ${step.value}.`),
        );
      } else {
        showFeedback(
          shell,
          "success",
          t(
            `ไม่พบเป้า ${instance.target}: ลูก${sideText(step.missingSide)}ของค่า ${step.parentValue} เป็น null`,
            `Target ${instance.target} not found: the ${sideEn(step.missingSide)} child of ${step.parentValue} is null.`,
          ),
        );
      }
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
    const nextMode = modeSelect.value;
    countField.input.value = String(nextCount);
    maxField.input.value = String(nextMax);
    newInstance(
      nextCount,
      nextMax,
      nextMode,
      t(`สร้างต้นไม้ใหม่: ${nextCount} โหนด, ค่าสูงสุด ${nextMax}`, `New tree: ${nextCount} nodes, max value ${nextMax}.`),
    );
  }

  function applySettings() {
    const nextCount = countField.input.valueAsNumber;
    const nextMax = maxField.input.valueAsNumber;
    const nextMode = modeSelect.value;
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
        nextMode,
        t("สร้างต้นไม้ใหม่จากค่าที่ตั้ง", "Built a new tree from the settings."),
      );
    } catch (error) {
      maxField.input.setCustomValidity(t("พารามิเตอร์นี้ไม่สร้างโจทย์ได้", "These parameters cannot generate a puzzle."));
      maxField.input.reportValidity();
    }
  }
}