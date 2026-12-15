import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import {
  MAX_MAX_VALUE,
  MAX_NODES,
  MIN_MAX_VALUE,
  MIN_NODES,
  buildSteps,
  createTree,
} from "./minimum-absolute-difference-bst-core.js?v=2";

const DEFAULT_NODES = 7;
const DEFAULT_MAX_VALUE = 40;
const AUTO_DELAY_MS = 900;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Minimum Absolute Difference in BST", "Minimum Absolute Difference in BST"),
    description: t(
      "เดิน Inorder (left → root → right) แล้วเทียบค่าที่ติดกันที่ได้ — ใน BST ลำดับนี้เรือน้อยไปมาก และผลต่างต่ำสุดอยู่ระหว่างค่าที่อยู่ติดกัน",
      "Walk inorder (left → root → right) and compare adjacent values. In a BST the values come out sorted, so the smallest gap is between neighbors.",
    ),
  });

  let tree = null;
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;
  let resizeTimer = 0;
  let lastTreeKey = "";
  let boardCount = DEFAULT_NODES;
  let boardMaxValue = DEFAULT_MAX_VALUE;
  let wasDone = false;
  let answerSolved = false;

  const problemCard = element("section", "btp-panel");
  const problemLabel = element("p", "btp-panel-label", t("ปัญหา", "Problem"));
  const problemLine = element("div", "mnd-problem-line");
  const nodesKey = element("span", "mnd-problem-key", t("โหนด", "Nodes"));
  const nodesChip = element("span", "mnd-value-chip", "");
  const rangeKey = element("span", "mnd-problem-key", t("ค่า", "Values"));
  const rangeChip = element("span", "mnd-range-chip", "");
  const typeKey = element("span", "mnd-problem-key", t("ชนิด", "Type"));
  const typeChip = element("span", "mnd-bst-chip", t("BST", "BST"));
  problemLine.append(nodesKey, nodesChip, rangeKey, rangeChip, typeKey, typeChip);
  const problemNote = element(
    "p",
    "module-side-description",
    t(
      "ค่าในต้นไม้ไม่ซ้ำ และ Inorder จะเรียงจากน้อยไปมาก — ผลต่างต่ำสุดอยู่ระหว่างค่าที่อยู่ติดกัน",
      "Values are unique, and inorder is sorted ascending — the minimum gap is between adjacent values.",
    ),
  );
  problemCard.append(problemLabel, problemLine, problemNote);

  const treeView = element("div", "tree-view btp-tree mnd-tree");
  treeView.setAttribute("role", "img");
  treeView.setAttribute(
    "aria-label",
    t("ต้นไม้ BST ที่กำลังเดิน Inorder", "The BST being traversed inorder"),
  );

  const stepCard = element("section", "btp-step-card");
  const kicker = element("p", "btp-kicker");
  const title = element("h3", "");
  const body = element("p", "btp-body");
  const math = element("p", "btp-math");
  stepCard.append(kicker, title, body, math);

  const orderCard = element("section", "btp-panel");
  const orderLabel = element(
    "p",
    "btp-panel-label",
    t("ลำดับ Inorder (ที่มาแล้ว)", "Inorder sequence (visited)"),
  );
  const orderSequence = element("div", "traversal-sequence");
  orderCard.append(orderLabel, orderSequence);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  legend.append(
    legendItem("btp-dot-current", t("โหนดปัจจุบัน", "Current node")),
    legendItem("mnd-dot-previous", t("โหนดก่อนหน้าใน Inorder", "Inorder predecessor")),
    legendItem("btp-dot-completed", t("โหนดที่มาแล้ว", "Visited nodes")),
    legendItem("fbl-dot-pending", t("ยังไม่มา", "Not visited")),
    legendItem("mnd-dot-min", t("คู่ที่ให้ผลต่างต่ำสุด", "Minimum pair")),
  );

  const log = element("div", "btp-log");
  log.setAttribute("aria-label", t("บันทึกขั้น", "Step log"));

  shell.board.append(problemCard, treeView, stepCard, orderCard, stats, legend, log);
  shell.main.insertBefore(shell.actions, shell.board);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const randomizeButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomizeParameters,
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  randomizeButton.title = t(
    "สร้างต้นไม้ใหม่ด้วยพารามิเตอร์สุ่ม",
    "Build a new tree with random parameters",
  );
  restartButton.title = t("เริ่มใหม่บนต้นไม้เดิม", "Restart the same tree");
  shell.actions.append(nextButton, autoButton, randomizeButton, restartButton);

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("ผลต่างต่ำสุด", "Minimum difference"),
    placeholder: "1",
    type: "number",
    min: 1,
    step: 1,
    validate(value) {
      const parsed = Number(value);
      if (value.trim() === "" || !Number.isInteger(parsed) || parsed < 1) {
        return {
          ok: false,
          message: t("กรอกจำนวนเต็มบวก", "Enter a positive whole number."),
        };
      }
      if (parsed !== tree.minDifference) {
        return {
          ok: false,
          message: t(
            `ยังไม่ถูก — คำตอบคือ ${tree.minDifference}`,
            `Not yet — the answer is ${tree.minDifference}.`,
          ),
        };
      }
      answerSolved = true;
      return {
        ok: true,
        message: t(
          `ถูกต้อง! คำตอบคือ ${tree.minDifference}`,
          `Correct! The answer is ${tree.minDifference}.`,
        ),
      };
    },
  });
  shell.sidebar.prepend(answer.panel);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("Inorder ทีละขั้น", "Inorder step by step"),
    t(
      "เดิน left → root → right ตาราง Inorder จะได้ค่าเรียงจากน้อยไปมาก จากนั้นเทียบผลต่างของแต่ละค่าที่ติดกัน และเก็บค่าที่น้อยที่สุด",
      "Traverse left → root → right. The inorder sequence is sorted ascending; compare each adjacent pair and keep the smallest difference.",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("ในลำดับที่เรียงแล้ว เฉื่อยที่ติดกันพอ", "Neighbors are enough once sorted"),
    t(
      "ถ้าลำดับเรียงจากน้อยไปมาก ค่าที่ห่างไกลกันจะมีผลต่างไม่น้อยกว่าช่วงที่อยู่ติดกัน ดังนั้นจึงไม่ต้องเทียบคู่ทุกคู่ เพียงเทียบค่าที่ติดกันใน Inorder",
      "In an ascending sequence, a gap between distant values is at least as large as a neighboring gap. Compare only adjacent inorder values, not every pair.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมเร็วขึ้น", "Why it is efficient"),
    "",
    [
      [t("เดิน Inorder ครั้งเดียว", "One inorder traversal"), "O(n)", t("แต่ละโหนดถูกเยี่ยมหนึ่งครั้ง", "Each node is visited once.")],
      [t("เทียบค่าที่ติดกัน", "Compare neighbors"), "O(n)", t("มี n-1 คู่ติดกัน", "There are n-1 adjacent pairs.")],
      [t("พื้นที่", "Space"), "O(n)", t("เก็บลำดับ/ผลต่างชั่วคราว", "Store the sequence/differences temporarily.")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้", "Tree settings"),
    t("พารามิเตอร์ต้นไม้", "Tree parameters"),
  );
  const nodesField = labelledInput(t("จำนวนโหนด (4–12)", "Number of nodes (4–12)"), {
    type: "number",
    value: String(boardCount),
    min: MIN_NODES,
    max: MAX_NODES,
    step: 1,
  });
  const valueField = labelledInput(t("ค่าสูงสุด (30–99)", "Maximum value (30–99)"), {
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
      "ค่าในต้นไม้จะสุ่มไม่ซ้ำในช่วง 1–maxValue และต้นไม้จะเป็น BST ที่ Inorder เรียงจากน้อยไปมาก",
      "Values are unique random integers in 1–maxValue, and the tree is a BST whose inorder is sorted ascending.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and build a new tree"),
    applySettings,
    "button-primary",
  );
  settings.append(nodesField.label, valueField.label, settingsHint, applyButton);
  nodesField.input.addEventListener("input", () => nodesField.input.setCustomValidity(""));
  valueField.input.addEventListener("input", () => valueField.input.setCustomValidity(""));

  startNewTree(boardCount, boardMaxValue, "");

  let resizeObserver = null;
  const scheduleRender = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  };
  window.addEventListener("resize", scheduleRender);
  resizeObserver = new ResizeObserver(() => {
    const key = `${treeView.clientWidth}x${treeView.clientHeight}`;
    if (key !== lastTreeKey) {
      lastTreeKey = key;
      scheduleRender();
    }
  });
  resizeObserver.observe(treeView);

  function legendItem(className, label) {
    const item = element("span", "btp-legend-item");
    item.append(element("i", className), element("span", "", label));
    return item;
  }

  function statChip(label, value, modifier = "") {
    const chip = element("div", `stat-chip ${modifier}`.trim());
    chip.append(document.createTextNode(`${label} `), element("strong", "", String(value)));
    return chip;
  }

  function applySettings() {
    const nextCount = nodesField.input.valueAsNumber;
    const nextMaxValue = valueField.input.valueAsNumber;
    nodesField.input.setCustomValidity(
      Number.isInteger(nextCount) && nextCount >= MIN_NODES && nextCount <= MAX_NODES
        ? ""
        : t(`ใส่จำนวนโหนด ${MIN_NODES}–${MAX_NODES}`, `Enter a node count from ${MIN_NODES} to ${MAX_NODES}.`),
    );
    valueField.input.setCustomValidity(
      Number.isInteger(nextMaxValue) &&
        nextMaxValue >= MIN_MAX_VALUE &&
        nextMaxValue <= MAX_MAX_VALUE
        ? ""
        : t(`ใส่ค่าสูงสุด ${MIN_MAX_VALUE}–${MAX_MAX_VALUE}`, `Enter a maximum value from ${MIN_MAX_VALUE} to ${MAX_MAX_VALUE}.`),
    );
    if (!nodesField.input.reportValidity() || !valueField.input.reportValidity()) return;
    startNewTree(
      nextCount,
      nextMaxValue,
      t("สร้างต้นไม้ใหม่จากค่าที่ตั้ง", "Built a new tree from the settings."),
    );
  }

  function randomizeParameters() {
    const nextCount = randomInteger(MIN_NODES, MAX_NODES);
    const nextMaxValue = randomInteger(MIN_MAX_VALUE, MAX_MAX_VALUE);
    nodesField.input.value = String(nextCount);
    valueField.input.value = String(nextMaxValue);
    startNewTree(
      nextCount,
      nextMaxValue,
      t(
        `สุ่มต้นไม้ใหม่: ${nextCount} โหนด, ค่าสูงสุด ${nextMaxValue}`,
        `New tree: ${nextCount} nodes, max value ${nextMaxValue}.`,
      ),
    );
  }

  function resetProgress(notice = "") {
    stopAuto();
    stepIndex = 0;
    wasDone = false;
    answerSolved = false;
    answer.reset();
    answer.check.disabled = true;
    answer.input.disabled = true;
    render();
    setStatus(shell, notice || t("เริ่มสำรวจต้นไม้ใหม่", "Started a new tree."));
  }

  function startNewTree(count, maxValue, notice = "") {
    tree = createTree(count, maxValue);
    steps = buildSteps(tree);
    boardCount = tree.nodeCount;
    boardMaxValue = maxValue;
    resetProgress(notice);
  }

  function restart() {
    resetProgress(t("เริ่มใหม่บนต้นไม้เดิม", "Restarted the same tree."));
  }

  function nextStep() {
    if (steps[stepIndex].kind === "done") return;
    stopAuto();
    stepIndex += 1;
    render();
  }

  function toggleAuto() {
    if (steps[stepIndex].kind === "done") return;
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    autoButton.textContent = t("หยุดการเล่นอัตโนมัติ", "Stop auto play");
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (steps[stepIndex].kind === "done") stopAuto();
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function nodePositionText(node) {
    if (node.parent === null) return t("ราก", "root");
    const parent = tree.nodes[node.parent];
    return t(
      `ลูก${node.side === "left" ? "ซ้าย" : "ขวา"}ของ ${parent.value}`,
      `${node.side} child of ${parent.value}`,
    );
  }

  function stepCopy(step) {
    const first = step.kind === "intro";
    if (first) {
      return {
        kicker: t("เริ่มต้น", "Start"),
        title: t("เริ่มเดิน Inorder", "Start the inorder walk"),
        body: t(
          "Inorder คือ left → root → right ใน BST ค่าที่ได้จะเรียงจากน้อยไปมาก เริ่มที่โหนดซ้ายสุด และเทียบค่าที่ติดกันทีละคู่",
          "Inorder is left → root → right. In a BST the values come out sorted, so start at the leftmost node and compare adjacent pairs.",
        ),
        math: `start = ${tree.inorder[0]}\ninorder = ascending\nmin = —`,
      };
    }

    if (step.kind === "node") {
      const isFirst = step.inorderIndex === 0;
      const isLast = step.inorderIndex === tree.nodeCount - 1;
      let detail;
      if (isFirst) {
        detail = t(
          "ค่าแรกใน Inorder ไม่มีค่าก่อนหน้า จึงยังไม่มีผลต่าง",
          "This is the first inorder value, so there is no previous value or difference yet.",
        );
      } else {
        const relation = step.isNewMin
          ? t("เป็นค่าต่ำสุดใหม่!", "This is a new minimum!")
          : t(`ยังไม่น้อยกว่าค่าต่ำสุดปัจจุบัน ${step.minBefore}`, `Not smaller than the current minimum ${step.minBefore}.`);
        detail = t(
          `ค่าก่อนหน้า ${step.previousValue} · ผลต่าง ${step.difference} · ${relation}`,
          `Previous value ${step.previousValue} · difference ${step.difference} · ${relation}`,
        );
      }
      const suffix = isLast
        ? t(" นี่คือโหนดสุดท้ายใน Inorder", " This is the last inorder node.")
        : t(" แล้วการเดิน Inorder จะต่อ (right subtree หรือกลับขึ้นไป)", " Then the inorder walk continues (right subtree, or back up).");
      return {
        kicker: t("กำลังมา / Visiting", "Visiting"),
        title: t(`Visit ${step.value} (${step.inorderIndex + 1}/${tree.nodeCount})`, `Visit ${step.value} (${step.inorderIndex + 1}/${tree.nodeCount})`),
        body: t(
          `left subtree เสร็จ — visit root นี้ · ${detail}${suffix}`,
          `Left subtree done — visit this root. ${detail}${suffix}`,
        ),
        math: `value = ${step.value}\nprevious = ${step.previousValue ?? "—"}\ndifference = ${step.difference ?? "—"}\nmin = ${step.minAfter ?? "—"}`,
      };
    }

    return {
      kicker: t("สรุป", "Done"),
      title: t(`Minimum difference = ${tree.minDifference}`, `Minimum difference = ${tree.minDifference}`),
      body: t(
        `ช่วงที่เล็กที่สุดคือระหว่าง ${tree.minPair.prevValue} และ ${tree.minPair.currentValue} ผลต่าง ${tree.minDifference}`,
        `The smallest gap is between ${tree.minPair.prevValue} and ${tree.minPair.currentValue}, with difference ${tree.minDifference}.`,
      ),
      math: `inorder = [${tree.inorder.join(", ")}]\npair = (${tree.minPair.prevValue}, ${tree.minPair.currentValue})\nmin = ${tree.minDifference}`,
    };
  }

  function statusMessage(step) {
    if (step.kind === "done") return t(`ผลต่างต่ำสุด = ${tree.minDifference}`, `Minimum difference = ${tree.minDifference}`);
    if (step.kind === "intro") return t(`เริ่มที่ ${tree.inorder[0]}`, `Started at ${tree.inorder[0]}`);
    return t(
      `กำลัง visit ${step.value} · diff ${step.difference ?? "—"} · min ${step.minAfter ?? "—"}`,
      `Visiting ${step.value} · diff ${step.difference ?? "—"} · min ${step.minAfter ?? "—"}`,
    );
  }

  function logText(step) {
    if (step.kind === "done") return t(`ผลต่างต่ำสุด = ${tree.minDifference}`, `Minimum difference = ${tree.minDifference}`);
    if (step.kind === "intro") return t(`เริ่มที่ ${tree.inorder[0]}`, `Start at ${tree.inorder[0]}`);
    if (step.inorderIndex === 0) return t(`visit ${step.value} (ค่าแรก)`, `visit ${step.value} (first)`);
    return t(
      `visit ${step.value} · prev ${step.previousValue} · diff ${step.difference} · min ${step.minAfter}`,
      `visit ${step.value} · prev ${step.previousValue} · diff ${step.difference} · min ${step.minAfter}`,
    );
  }

  function renderTree(step) {
    const leaves = [];
    const visit = (id) => {
      const node = tree.nodes[id];
      if (node.left === null && node.right === null) {
        node.leafIndex = leaves.length;
        leaves.push(id);
        return;
      }
      if (node.left !== null) visit(node.left);
      if (node.right !== null) visit(node.right);
    };
    visit(tree.rootId);

    const assignRange = (id) => {
      const node = tree.nodes[id];
      if (node.left === null && node.right === null) {
        node.firstLeaf = node.leafIndex;
        node.lastLeaf = node.leafIndex;
        return;
      }
      if (node.left !== null) assignRange(node.left);
      if (node.right !== null) assignRange(node.right);
      if (node.left !== null && node.right !== null) {
        node.firstLeaf = Math.min(tree.nodes[node.left].firstLeaf, tree.nodes[node.right].firstLeaf);
        node.lastLeaf = Math.max(tree.nodes[node.left].lastLeaf, tree.nodes[node.right].lastLeaf);
      } else if (node.left !== null) {
        node.firstLeaf = tree.nodes[node.left].firstLeaf;
        node.lastLeaf = tree.nodes[node.left].lastLeaf;
      } else if (node.right !== null) {
        node.firstLeaf = tree.nodes[node.right].firstLeaf;
        node.lastLeaf = tree.nodes[node.right].lastLeaf;
      }
    };
    assignRange(tree.rootId);

    const padX = 24;
    const padY = 40;
    const available = Math.min(760, (treeView.clientWidth || window.innerWidth - 40) - padX * 2);
    let nodeSize = 54;
    let gapX = 26;
    const treeWidth = (size, gap) => leaves.length * size + (leaves.length - 1) * gap;
    while (nodeSize > 32 && treeWidth(nodeSize, gapX) > available) nodeSize -= 2;
    while (gapX > 8 && treeWidth(nodeSize, gapX) > available) gapX -= 2;
    if (treeWidth(nodeSize, gapX) > available) {
      nodeSize = Math.max(26, Math.floor((available - (leaves.length - 1) * 8) / leaves.length));
      gapX = 8;
    }
    const gapY = 46;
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

    treeView.style.width = "100%";
    treeView.style.height = `${height}px`;
    treeView.style.position = "relative";
    treeView.style.display = "block";
    treeView.style.setProperty("--btp-node-size", `${nodeSize}px`);
    treeView.scrollLeft = 0;
    treeView.scrollTop = 0;

    const currentId = step.kind === "node" ? step.nodeId : step.kind === "intro" ? step.startId : null;
    const previousId = step.kind === "node" ? step.previousId : null;
    const minIds = new Set(
      step.kind === "done" ? [tree.minPair.prevNodeId, tree.minPair.currentNodeId] : [],
    );
    const visitedIds = new Set(
      step.kind === "done" ? tree.inorderNodes : step.visited,
    );

    const classesFor = (id) => {
      let className = "tree-node";
      if (step.kind === "done") {
        if (minIds.has(id)) className += " is-min";
        else className += " is-completed";
      } else if (id === currentId) {
        className += " is-current";
      } else if (id === previousId) {
        className += " is-previous";
      } else if (visitedIds.has(id)) {
        className += " is-completed";
      } else {
        className += " is-pending";
      }
      return className;
    };

    const nodeElements = tree.nodes.map((node) => {
      const id = node.id;
      const nodeEl = element("div", classesFor(id), String(node.value));
      nodeEl.dataset.treeNode = String(id);
      if (node.parent !== null) nodeEl.dataset.parent = String(node.parent);
      nodeEl.style.position = "absolute";
      nodeEl.style.left = `${positions.get(id).x}px`;
      nodeEl.style.top = `${positions.get(id).y}px`;
      nodeEl.style.transform = "translate(-50%, -50%)";
      nodeEl.style.width = `${nodeSize}px`;
      nodeEl.style.height = `${nodeSize}px`;
      const positionText = nodePositionText(node);
      const labels = [];
      if (id === currentId) labels.push(t("current", "current"));
      if (id === previousId) labels.push(t("previous", "previous"));
      if (minIds.has(id)) labels.push(t("min pair", "min pair"));
      nodeEl.setAttribute(
        "aria-label",
        `Level ${node.depth + 1}, value ${node.value} (${positionText})${labels.length ? ` — ${labels.join(", ")}` : ""}`,
      );
      if (minIds.has(id)) {
        nodeEl.append(element("span", "mnd-node-tag", t("min", "min")));
      }
      return nodeEl;
    });

    treeView.replaceChildren(...nodeElements);
  }

  function drawConnections() {
    treeView.querySelector(".tree-connections")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("tree-connections");
    svg.setAttribute("aria-hidden", "true");
    treeView.prepend(svg);

    const step = steps[stepIndex];
    const highlighted = new Set();
    if (step.kind === "intro" || step.kind === "node") highlighted.add(step.nodeId ?? step.startId);

    const bounds = treeView.getBoundingClientRect();
    const originX = bounds.left + treeView.clientLeft;
    const originY = bounds.top + treeView.clientTop;
    const width = treeView.clientWidth;
    const height = treeView.clientHeight;
    svg.style.width = `${width}px`;
    svg.style.height = `${height}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "none");

    treeView.querySelectorAll(".tree-node").forEach((child) => {
      if (!child.dataset.parent) return;
      const parentId = Number(child.dataset.parent);
      const childId = Number(child.dataset.treeNode);
      const parent = treeView.querySelector(`[data-tree-node="${parentId}"]`);
      if (!parent) return;
      const a = parent.getBoundingClientRect();
      const b = child.getBoundingClientRect();
      const line = document.createElementNS(svg.namespaceURI, "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - originX + treeView.scrollLeft));
      line.setAttribute("y1", String(a.top + a.height / 2 - originY + treeView.scrollTop));
      line.setAttribute("x2", String(b.left + b.width / 2 - originX + treeView.scrollLeft));
      line.setAttribute("y2", String(b.top + b.height / 2 - originY + treeView.scrollTop));
      if (highlighted.has(childId)) line.classList.add("is-path");
      svg.append(line);
    });
  }

  function updateOrderSequence(step) {
    if (step.kind === "intro") {
      orderSequence.replaceChildren(element("span", "traversal-sequence-chip", "—"));
      return;
    }
    const currentId = step.kind === "node" ? step.nodeId : null;
    const previousId = step.kind === "node" ? step.previousId : null;
    const minIds = new Set(
      step.kind === "done" ? [tree.minPair.prevNodeId, tree.minPair.currentNodeId] : [],
    );
    orderSequence.replaceChildren(
      ...step.visited.map((id) => {
        const chip = element("span", "traversal-sequence-chip", String(tree.nodes[id].value));
        if (id === currentId) chip.classList.add("is-current");
        if (id === previousId) chip.classList.add("is-previous");
        if (minIds.has(id)) chip.classList.add("is-min");
        return chip;
      }),
    );
  }

  function render() {
    if (!tree) return;
    const step = steps[stepIndex];
    const copy = stepCopy(step);

    kicker.textContent = `${copy.kicker} · ${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length}`;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;

    nodesChip.textContent = String(tree.nodeCount);
    rangeChip.textContent = `1–${boardMaxValue}`;

    renderTree(step);
    drawConnections();
    updateOrderSequence(step);

    stats.replaceChildren(
      statChip(
        t("ค่าปัจจุบัน", "Current value"),
        step.kind === "done"
          ? tree.minPair.currentValue
          : step.kind === "intro"
            ? tree.nodes[step.startId].value
            : step.value,
      ),
      statChip(
        t("ค่าก่อนหน้า", "Previous value"),
        step.kind === "done"
          ? tree.minPair.prevValue
          : step.previousValue ?? "—",
      ),
      statChip(
        t("ผลต่าง", "Difference"),
        step.kind === "done" ? tree.minDifference : step.difference ?? "—",
      ),
      statChip(
        t("ต่ำสุดตอนนี้", "Min so far"),
        step.kind === "done" ? tree.minDifference : step.minAfter ?? "—",
        step.kind === "done" ? "is-answer" : "",
      ),
      statChip(t("มาแล้ว", "Visited"), String(step.visited.length)),
    );

    log.replaceChildren(
      ...steps.map((item, index) => {
        const row = element("div", `btp-log-item${index === stepIndex ? " is-current" : ""}`);
        row.append(element("span", "btp-log-index", String(index + 1)), element("span", "", logText(item)));
        return row;
      }),
    );

    const isDone = step.kind === "done";
    const justFinished = isDone && !wasDone;
    wasDone = isDone;
    if (isDone && !answerSolved) {
      answer.check.disabled = false;
      answer.input.disabled = false;
      if (justFinished) {
        showFeedback(
          shell,
          "success",
          t("เดิน Inorder ครบทุกโหนดแล้ว — ตรวจคำตอบได้", "All nodes visited — you can check your answer."),
        );
        setStatus(
          shell,
          t(`ผลต่างต่ำสุด = ${tree.minDifference}`, `Minimum difference = ${tree.minDifference}`),
          "success",
        );
      }
    } else if (!answerSolved) {
      answer.check.disabled = true;
      answer.input.disabled = true;
      clearFeedback(shell);
      setStatus(shell, statusMessage(step));
    }

    nextButton.disabled = step.kind === "done";
    autoButton.disabled = step.kind === "done";
  }
}