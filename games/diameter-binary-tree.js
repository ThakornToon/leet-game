import {
  actionButton,
  answerPanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import {
  MAX_MAX_VALUE,
  MAX_NODES,
  MIN_MAX_VALUE,
  MIN_NODES,
  analyzeTree,
  buildSteps,
  createTree,
  randomTree,
} from "./diameter-binary-tree-core.js";

function stat(label, value, modifier = "") {
  const wrap = element("div", `dt-stat ${modifier}`.trim());
  wrap.append(element("span", "dt-stat-label", label), element("strong", "", String(value)));
  return wrap;
}

function legendRow(symbol, label, className) {
  const row = element("div", "dt-legend-row");
  row.append(element("span", `dt-swatch ${className}`, symbol), element("span", "", label));
  return row;
}

function formatHeight(value) {
  return value === null || value === -1 ? "—" : String(value);
}

function snapshotTree(current) {
  return current.nodes.map((node) => ({
    id: node.id,
    value: node.value,
    left: node.left,
    right: node.right,
    parent: node.parent,
    depth: node.depth,
  }));
}

function buildPathBlock(label, ids, tree, modifier) {
  const row = element("div", "dt-path-row");
  row.append(element("span", "dt-path-label", label));
  const chips = element("div", "dt-path-chips");
  if (ids.length === 0) {
    chips.append(element("span", "dt-path-empty", "—"));
  } else {
    ids.forEach((id) => {
      chips.append(element("span", `dt-path-chip ${modifier}`.trim(), String(tree.nodes[id].value)));
    });
  }
  row.append(chips);
  return row;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Diameter of Binary Tree", "Diameter of Binary Tree"),
    description: t(
      "หาเส้นทางที่ยาวที่สุดระหว่างโหนดสองโหนด โดยนับจำนวนขอบ ใช้ DFS post-order: คำนวณความสูงของลูกก่อน แล้วเช็กเส้นทางที่ผ่านแต่ละโหนด; สุ่มจำนวนโหนดและค่าสูงสุดใหม่ได้",
      "Find the longest path between any two nodes, counting edges. Use post-order DFS: compute child heights first, then check the path through each node; randomize node count and max value.",
    ),
  });

  let tree = randomTree();
  let initialSnapshot = snapshotTree(tree);
  let steps = buildSteps(tree);
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;
  let resizeTimer = 0;

  const problemCard = element("section", "dt-problem-card");
  const problemLabel = element("p", "dt-problem-label", t("ปัญหา", "Problem"));
  const problemLine = element("div", "dt-problem-line");
  const nodesKey = element("span", "dt-problem-key", t("โหนด", "Nodes"));
  const nodesChip = element("span", "dt-problem-chip", "");
  const rangeKey = element("span", "dt-problem-key", t("ค่า", "Values"));
  const rangeChip = element("span", "dt-problem-chip", "");
  const typeKey = element("span", "dt-problem-key", t("ชนิด", "Type"));
  const typeChip = element("span", "dt-problem-chip", t("Binary Tree", "Binary Tree"));
  problemLine.append(nodesKey, nodesChip, rangeKey, rangeChip, typeKey, typeChip);
  const problemNote = element(
    "p",
    "dt-problem-note",
    t(
      "Diameter นับจำนวนขอบ ไม่นับโหนด; ใช้ post-order DFS และเก็บ max ของเส้นทางที่ผ่านแต่ละโหนด",
      "Diameter counts edges, not nodes. Use post-order DFS and track the maximum path through each node.",
    ),
  );
  problemCard.append(problemLabel, problemLine, problemNote);

  const treePanel = element("section", "dt-tree-panel");
  const treeHead = element("div", "dt-tree-head");
  const treeTitle = element("span", "dt-tree-title", t("ต้นไม้", "Tree"));
  const treeHint = element("span", "dt-tree-hint", t("ค่าโหนด / node values"));
  const treeBadge = element("span", "dt-tree-badge", "");
  treeHead.append(treeTitle, treeHint, treeBadge);
  const treeView = element("div", "tree-view dt-tree");
  treeView.setAttribute("role", "img");
  treeView.setAttribute("aria-label", t("ต้นไม้ Binary Tree", "Binary tree"));
  treePanel.append(treeHead, treeView);

  const stepCard = element("section", "dt-step-card");
  const kicker = element("p", "dt-kicker", "");
  const title = element("h3", "dt-step-title", "");
  const body = element("p", "dt-step-body", "");
  const math = element("div", "dt-math", "");
  const stats = element("div", "dt-stats", "");
  const pathBox = element("div", "dt-path-box", "");
  stepCard.append(kicker, title, body, math, stats, pathBox);

  const orderPanel = element("section", "dt-order-panel");
  const orderHead = element("div", "dt-order-head");
  const orderTitle = element("span", "dt-order-title", t("Post-order", "Post-order"));
  const orderHint = element("span", "dt-order-hint", t("ใบ → กิ่ง → ราก", "leaves → subtree → root"));
  const orderChips = element("div", "dt-order-chips");
  orderHead.append(orderTitle, orderHint);
  orderPanel.append(orderHead, orderChips);

  const legend = element("div", "dt-legend");
  legend.append(
    legendRow("●", t("โหนดปัจจุบัน", "current node"), "is-current"),
    legendRow("▤", t("ประมวลผลแล้ว (h = height)", "evaluated (height)"), "is-evaluated"),
    legendRow("↗", t("เส้นทางผ่านโหนด", "path through node"), "is-candidate"),
    legendRow("★", t("best path สะสม", "best path so far"), "is-best"),
    legendRow("·", t("ยังไม่ประมวลผล", "pending"), "is-pending"),
  );

  shell.board.append(problemCard, treePanel, stepCard, orderPanel, legend);
  shell.main.insertBefore(shell.actions, shell.board);
  shell.actions.classList.add("dt-actions");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  nextButton.title = t("ไปสู่ขั้นถัดไป", "Go to the next step");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  autoButton.title = t("เล่นทีละขั้นอัตโนมัติ", "Play step by step automatically");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-outline");
  randomButton.title = t(
    "สุ่มจำนวนโหนด/ค่าสูงสุดแล้วสร้างต้นไม้ใหม่",
    "Create a new tree with random node count and max value",
  );
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  resultButton.title = t("กระโดดไปยังสถานะสรุป", "Jump to the finished tree");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  restartButton.title = t("เริ่มใหม่บนต้นไม้เดิม", "Restart the same tree");
  shell.actions.append(nextButton, autoButton, resultButton, restartButton, randomButton);

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("Diameter (จำนวนขอบ)", "Diameter (edges)"),
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่ค่า diameter", "Enter the diameter") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0) {
        return { ok: false, message: t("ใส่จำนวนเต็มไม่ติดลบ", "Enter a non-negative whole number") };
      }
      if (parsed !== tree.diameter) {
        return {
          ok: false,
          message: t(
            `ยังไม่ถูก — diameter คือ ${tree.diameter} ขอบ`,
            `Not yet — the diameter is ${tree.diameter} edges.`,
          ),
        };
      }
      return {
        ok: true,
        message: t(
          `ถูกต้อง! diameter = ${tree.diameter} ขอบ`,
          `Correct! The diameter is ${tree.diameter} edges.`,
        ),
      };
    },
  });
  answer.input.disabled = true;
  answer.check.disabled = true;
  shell.sidebar.prepend(answer.panel);

  const guide = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("Post-order DFS", "Post-order DFS"),
    t(
      "เริ่มจากใบไม้: height 0; โหนดที่ไม่มีลูกถือเป็น -1 สำหรับฝั่งนั้น ความสูงของโหนด = 1 + max(ความสูงลูก); เส้นทางที่ผ่านโหนด = ความสูงซ้าย + ความสูงขวา + 2; diameter = max candidate",
      "Start at leaves: height 0; a missing child is -1. Node height = 1 + max(child heights); a path through a node = leftHeight + rightHeight + 2; the diameter is the maximum candidate.",
    ),
  );
  sidePanel(
    shell.sidebar,
    t("ทำไมได้", "Why it works"),
    t("เส้นทางยาวที่สุดผ่านจุดกึ่งกลาง", "The longest path passes through some node"),
    t(
      "เส้นทางใดๆ มีโหนดกึ่งกลางเสมอ ที่แต่ละโหนดเราเช็กการรวมกิ่งซ้าย/ขวาที่ลึกที่สุด แล้วเก็บ max ระหว่างทาง post-order ทำให้ลูกคำนวณเสร็จก่อนพ่อ",
      "Every path has a highest node. At each node combine the deepest left and right branches, keep the maximum, and post-order guarantees children are finished before their parent.",
    ),
  );
  sidePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("O(n) / O(h)", "O(n) / O(h)"),
    t(
      "แต่ละโหนดถูกคำนวณหนึ่งครั้ง: O(n) เวลา, O(h) สำหรับ recursion stack (h คือความสูงต้นไม้)",
      "Each node is processed once: O(n) time and O(h) recursion stack, where h is the tree height.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้", "Tree settings"),
    t("พารามิเตอร์", "Parameters"),
  );
  const nodesField = labelledInput(t("จำนวนโหนด (4–12)", "Number of nodes (4–12)"), {
    type: "number",
    value: String(tree.nodeCount),
    min: MIN_NODES,
    max: MAX_NODES,
    step: 1,
  });
  const maxValueField = labelledInput(t("ค่าสูงสุด (30–99)", "Maximum value (30–99)"), {
    type: "number",
    value: String(tree.maxValue),
    min: MIN_MAX_VALUE,
    max: MAX_MAX_VALUE,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าในต้นไม้เป็นจำนวนเต็มไม่ซ้ำ 1–maxValue; จำนวนโหนด 4–12; สุ่มจะเลือกค่าใหม่ในช่วง",
      "Values are unique integers in 1–maxValue; node count is 4–12; Random picks new values in range.",
    ),
  );
  const applyButton = actionButton(t("ใช้ค่า", "Apply"), applySettings, "button-primary");
  settings.append(nodesField.label, maxValueField.label, settingsHint, applyButton);
  nodesField.input.addEventListener("input", () => nodesField.input.setCustomValidity(""));
  maxValueField.input.addEventListener("input", () => maxValueField.input.setCustomValidity(""));

  function syncSettings() {
    nodesField.input.value = String(tree.nodeCount);
    maxValueField.input.value = String(tree.maxValue);
    nodesField.input.setCustomValidity("");
    maxValueField.input.setCustomValidity("");
  }

  function adoptTree(next) {
    tree = next;
    initialSnapshot = snapshotTree(tree);
    steps = buildSteps(tree);
    stepIndex = 0;
    stopAuto();
    answer.reset();
    syncSettings();
    render();
  }

  function restart() {
    const nodes = initialSnapshot.map((node) => ({ ...node }));
    const analysis = analyzeTree(nodes, tree.rootId);
    tree = { ...analysis, maxValue: tree.maxValue, count: tree.nodeCount };
    steps = buildSteps(tree);
    stepIndex = 0;
    stopAuto();
    answer.reset();
    syncSettings();
    render();
  }

  function applySettings() {
    const count = nodesField.input.valueAsNumber;
    const maxValue = maxValueField.input.valueAsNumber;
    nodesField.input.setCustomValidity(
      Number.isInteger(count) && count >= MIN_NODES && count <= MAX_NODES
        ? ""
        : t(`ใส่จำนวนโหนด ${MIN_NODES}–${MAX_NODES}`, `Enter node count ${MIN_NODES}–${MAX_NODES}`),
    );
    maxValueField.input.setCustomValidity(
      Number.isInteger(maxValue) && maxValue >= MIN_MAX_VALUE && maxValue <= MAX_MAX_VALUE
        ? ""
        : t(`ใส่ค่าสูงสุด ${MIN_MAX_VALUE}–${MAX_MAX_VALUE}`, `Enter max value ${MIN_MAX_VALUE}–${MAX_MAX_VALUE}`),
    );
    if (!nodesField.input.reportValidity() || !maxValueField.input.reportValidity()) {
      setStatus(shell, t("ตรวจสอบค่าพารามิเตอร์อีกครั้ง", "Check the parameter values."), "error");
      return;
    }
    adoptTree(createTree(count, maxValue));
  }

  function randomizeParameters() {
    adoptTree(randomTree());
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) {
      render();
      return;
    }
    stepIndex += 1;
    render();
  }

  function showResult() {
    stopAuto();
    if (stepIndex !== steps.length - 1) {
      stepIndex = steps.length - 1;
      render();
    }
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    auto = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
    }, 900);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    auto = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function buildTreeGeometry(view) {
    const leaves = [];
    const assignRange = (id) => {
      const node = tree.nodes[id];
      if (node.left === null && node.right === null) {
        node.firstLeaf = leaves.length;
        node.lastLeaf = leaves.length;
        leaves.push(id);
        return;
      }
      if (node.left !== null) assignRange(node.left);
      if (node.right !== null) assignRange(node.right);
      node.firstLeaf =
        node.left !== null ? tree.nodes[node.left].firstLeaf : tree.nodes[node.right].firstLeaf;
      node.lastLeaf =
        node.right !== null ? tree.nodes[node.right].lastLeaf : tree.nodes[node.left].lastLeaf;
    };
    assignRange(tree.rootId);

    const padX = 24;
    const padY = 36;
    const available = Math.min(760, (view.clientWidth || window.innerWidth - 40) - padX * 2);
    let nodeSize = 52;
    let gapX = 24;
    const treeWidth = (size, gap) => leaves.length * size + (leaves.length - 1) * gap;
    while (nodeSize > 34 && treeWidth(nodeSize, gapX) > available) nodeSize -= 2;
    while (gapX > 10 && treeWidth(nodeSize, gapX) > available) gapX -= 2;
    if (treeWidth(nodeSize, gapX) > available) {
      nodeSize = Math.max(28, Math.floor((available - (leaves.length - 1) * 10) / leaves.length));
      gapX = 10;
    }

    const gapY = 38;
    const contentWidth = leaves.length * nodeSize + (leaves.length - 1) * gapX;
    const offsetX = Math.max(0, (available - contentWidth) / 2);
    const positions = new Map();
    const place = (id) => {
      const node = tree.nodes[id];
      positions.set(id, {
        x: padX + offsetX + nodeSize / 2 + ((node.firstLeaf + node.lastLeaf) / 2) * (nodeSize + gapX),
        y: padY + node.depth * (nodeSize + gapY) + nodeSize / 2,
      });
      if (node.left !== null) place(node.left);
      if (node.right !== null) place(node.right);
    };
    place(tree.rootId);

    const maxDepth = Math.max(0, ...tree.nodes.map((node) => node.depth));
    const height = padY * 2 + maxDepth * (nodeSize + gapY) + nodeSize;
    return { positions, nodeSize, height };
  }

  function drawConnections(view, step) {
    view.querySelector(".dt-connections")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("dt-connections");
    svg.setAttribute("aria-hidden", "true");
    view.prepend(svg);

    const bounds = view.getBoundingClientRect();
    const width = view.clientWidth;
    const height = view.clientHeight;
    svg.style.width = `${width}px`;
    svg.style.height = `${height}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "none");

    const candidateEdges = new Set();
    const bestEdges = new Set();
    const addEdges = (ids) => {
      for (let index = 1; index < ids.length; index += 1) {
        const a = ids[index - 1];
        const b = ids[index];
        candidateEdges.add(`${Math.min(a, b)},${Math.max(a, b)}`);
      }
    };
    addEdges(step.candidatePath);
    addEdges(step.bestPath);

    view.querySelectorAll(".dt-node").forEach((child) => {
      if (!child.dataset.parent) return;
      const parentId = Number(child.dataset.parent);
      const childId = Number(child.dataset.treeNode);
      const parent = view.querySelector(`[data-tree-node="${parentId}"]`);
      if (!parent) return;
      const a = parent.getBoundingClientRect();
      const b = child.getBoundingClientRect();
      const originX = bounds.left + view.clientLeft;
      const originY = bounds.top + view.clientTop;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - originX + view.scrollLeft));
      line.setAttribute("y1", String(a.top + a.height / 2 - originY + view.scrollTop));
      line.setAttribute("x2", String(b.left + b.width / 2 - originX + view.scrollLeft));
      line.setAttribute("y2", String(b.top + b.height / 2 - originY + view.scrollTop));
      const key = `${Math.min(parentId, childId)},${Math.max(parentId, childId)}`;
      if (candidateEdges.has(key)) line.classList.add("is-candidate");
      if (bestEdges.has(key)) line.classList.add("is-best");
      svg.append(line);
    });
  }

  function renderTree(step) {
    treeView.style.width = "100%";
    const geometry = buildTreeGeometry(treeView);
    treeView.style.height = `${geometry.height}px`;
    treeView.style.position = "relative";
    treeView.style.display = "block";
    treeView.style.setProperty("--dt-node-size", `${geometry.nodeSize}px`);
    treeView.scrollLeft = 0;
    treeView.scrollTop = 0;

    const evaluated = new Set(Object.keys(step.heights).map(Number));
    const currentId = step.kind === "node" ? step.nodeId : null;
    const candidateIds = new Set(step.candidatePath);
    const bestIds = new Set(step.bestPath);

    const nodes = tree.nodes.map((node) => {
      const hasHeight = Object.prototype.hasOwnProperty.call(step.heights, node.id);
      const height = step.heights[node.id];
      let className = "dt-node";
      className += hasHeight ? " is-evaluated" : " is-pending";
      if (node.id === currentId) className += " is-current";
      if (candidateIds.has(node.id)) className += " is-candidate";
      if (bestIds.has(node.id)) className += " is-best";

      const el = element("div", className, "");
      el.dataset.treeNode = String(node.id);
      if (node.parent !== null) el.dataset.parent = String(node.parent);
      const position = geometry.positions.get(node.id);
      el.style.position = "absolute";
      el.style.left = `${position.x}px`;
      el.style.top = `${position.y}px`;
      el.style.transform = "translate(-50%, -50%)";
      el.style.width = `${geometry.nodeSize}px`;
      el.style.height = `${geometry.nodeSize}px`;
      el.append(element("span", "dt-node-value", String(node.value)));
      if (hasHeight) el.append(element("span", "dt-node-height", `h ${height}`));

      const parent = node.parent === null ? null : tree.nodes[node.parent];
      const positionText =
        parent === null
          ? t("root", "root")
          : `${parent.left === node.id ? t("ลูกซ้าย", "left child") : t("ลูกขวามือ", "right child")} ของ ${parent.value}`;
      const status = hasHeight ? t(`height ${height}`, `height ${height}`) : t("pending", "pending");
      const extra =
        node.id === currentId
          ? t("current", "current")
          : candidateIds.has(node.id)
            ? t("candidate path", "candidate path")
            : bestIds.has(node.id)
              ? t("best path", "best path")
              : "";
      el.setAttribute(
        "aria-label",
        `Node ${node.value}, ${positionText}, ${status}${extra ? `, ${extra}` : ""}`,
      );
      return el;
    });

    treeView.replaceChildren(...nodes);
    drawConnections(treeView, step);
  }

  function renderOrder(step) {
    const processed = new Set(step.order);
    const currentId = step.kind === "node" ? step.nodeId : null;
    orderChips.replaceChildren(
      ...tree.postOrder.map((id) => {
        let modifier = step.kind === "done" || processed.has(id) ? "is-evaluated" : "is-pending";
        if (id === currentId) modifier = "is-current";
        const el = element("span", `dt-order-chip ${modifier}`.trim(), String(tree.nodes[id].value));
        el.title = t(
          `Post-order position ${tree.postOrder.indexOf(id) + 1}`,
          `Post-order position ${tree.postOrder.indexOf(id) + 1}`,
        );
        return el;
      }),
    );
  }

  function renderPaths(step) {
    pathBox.replaceChildren();
    if (step.kind === "intro") {
      pathBox.append(buildPathBlock(t("รอการประมวลผล", "Waiting"), [], tree, ""));
      return;
    }
    if (step.kind === "done") {
      pathBox.append(
        buildPathBlock(t("เส้นทาง diameter", "Diameter path"), step.diameterPath, tree, "is-best"),
      );
      return;
    }
    pathBox.append(
      buildPathBlock(t("เส้นทางผ่านโหนด", "Path through node"), step.candidatePath, tree, "is-candidate"),
    );
    const samePath =
      step.bestPath.length === step.candidatePath.length &&
      step.bestPath.every((id, index) => id === step.candidatePath[index]);
    if (!samePath) {
      pathBox.append(
        buildPathBlock(t("best path สะสม", "Best path so far"), step.bestPath, tree, "is-best"),
      );
    }
  }

  function renderStep(step) {
    const done = step.kind === "done";
    const intro = step.kind === "intro";
    kicker.textContent = `${stepIndex + 1} / ${steps.length}`;

    if (intro) {
      title.textContent = t("อ่านต้นไม้: diameter คือขอบสูงสุด", "Read the tree: diameter is the longest path");
      body.textContent = t(
        "Diameter คือจำนวนขอบในเส้นทางที่ยาวที่สุดระหว่างโหนดสองโหนด ไม่นับจำนวนโหนด เริ่มจากใบไม้ (height 0) และ child ที่ไม่มี (height -1) แล้วขึ้นไป: height ของโหนด = 1 + max(ลูก), candidate = leftHeight + rightHeight + 2; คำตอบคือ max candidate",
        "Diameter is the number of edges on the longest path between any two nodes, not the node count. Start at leaves (height 0) and missing children (-1), then work upward: node height = 1 + max(child heights), candidate = leftHeight + rightHeight + 2; the answer is the maximum candidate.",
      );
      math.textContent = t("diameter = max(L + R + 2)", "diameter = max(L + R + 2)");
    } else if (done) {
      title.textContent = t(`diameter = ${step.max} ขอบ`, `Diameter = ${step.max} edges`);
      body.textContent = t(
        `ครบทุกโหนด: diameter = ${step.max} ขอบ; เส้นทาง best มี ${step.bestPath.length - 1} ขอบ และผ่าน ${step.bestPath.length} โหนด`,
        `All nodes processed: the diameter is ${step.max} edges; the best path has ${step.bestPath.length - 1} edges and ${step.bestPath.length} nodes.`,
      );
      math.textContent = t(
        `diameter = ${step.max} edges · ${tree.nodeCount} nodes`,
        `diameter = ${step.max} edges · ${tree.nodeCount} nodes`,
      );
    } else {
      title.textContent = t(
        `โหนด ${step.value}: candidate ${step.candidate}`,
        `Node ${step.value}: candidate ${step.candidate}`,
      );
      body.textContent = t(
        `left ${step.leftValue === null ? "—" : step.leftValue} (h ${step.leftHeight}), right ${step.rightValue === null ? "—" : step.rightValue} (h ${step.rightHeight}) ได้ candidate ${step.candidate}` +
          (step.improved ? ` ทำให้ max เป็น ${step.max}` : ` ยังไม่เกิน max ${step.max}`),
        `left ${step.leftValue === null ? "—" : step.leftValue} (h ${step.leftHeight}), right ${step.rightValue === null ? "—" : step.rightValue} (h ${step.rightHeight}) gives candidate ${step.candidate}` +
          (step.improved ? `, making the max ${step.max}` : `, not above the max ${step.max}`),
      );
      math.textContent = `${step.leftHeight} + ${step.rightHeight} + 2 = ${step.candidate}` +
        (step.improved ? ` · max = ${step.max}` : ` · max stays ${step.max}`);
    }

    stats.replaceChildren(
      stat(t("โหนดปัจจุบัน", "Current node"), intro ? "—" : String(step.value)),
      stat(
        t("ความสูงซ้าย / ขวา", "Left / right height"),
        intro ? "— / —" : `${formatHeight(step.leftHeight)} / ${formatHeight(step.rightHeight)}`,
      ),
      stat(t("ผ่านโหนด (edges)", "Through node (edges)"), intro ? "—" : String(step.candidate)),
      stat(t("max สะสม", "Running max"), String(step.max)),
      stat(
        t("best path", "Best path"),
        intro ? "—" : `${step.bestPath.length - 1} edges`,
      ),
      stat(t("ประมวลผล", "Processed"), `${step.order.length} / ${tree.nodeCount}`),
    );

    renderPaths(step);
    treeBadge.textContent = intro
      ? t(`กดถัดไป · ${tree.nodeCount} steps`, `Press Next · ${tree.nodeCount} steps`)
      : done
        ? t(
            `diameter ${step.max} edges · ${step.bestPath.length} nodes`,
            `Diameter ${step.max} edges · ${step.bestPath.length} nodes`,
          )
        : t(
            `กำลังประมวลผล · ${step.order.length}/${tree.nodeCount}`,
            `Processing · ${step.order.length}/${tree.nodeCount}`,
          );
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";
    const intro = step.kind === "intro";

    nodesChip.textContent = String(tree.nodeCount);
    rangeChip.textContent = `1–${tree.maxValue}`;
    renderStep(step);
    renderTree(step);
    renderOrder(step);

    answer.input.disabled = !done;
    answer.check.disabled = !done;
    if (!done) {
      answer.message.hidden = true;
      answer.message.textContent = "";
      delete answer.message.dataset.kind;
    }

    if (done) {
      setStatus(
        shell,
        t("ครบทุกโหนด — ตรวจ diameter ได้", "All nodes processed — check the diameter."),
        "success",
      );
    } else if (intro) {
      setStatus(
        shell,
        t("กดถัดไปหรืออัตโนมัติเพื่อเริ่ม", "Press Next or Auto to start."),
        "",
      );
    } else {
      setStatus(
        shell,
        t(
          `ขั้น ${stepIndex + 1}/${steps.length} · กำลังประมวลผลโหนด ${step.value}`,
          `Step ${stepIndex + 1}/${steps.length} · processing node ${step.value}`,
        ),
        "",
      );
    }

    nextButton.disabled = done;
    autoButton.disabled = done;
    resultButton.disabled = done;
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function scheduleRender() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(render, 120);
  }
  window.addEventListener("resize", scheduleRender);

  syncSettings();
  render();
}