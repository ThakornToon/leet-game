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
} from "./find-bottom-left-tree-value-core.js?v=1";

const DEFAULT_NODES = 8;
const DEFAULT_MAX_VALUE = 40;
const AUTO_DELAY_MS = 900;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ค่าโหนดซ้ายล่างสุด", "Find Bottom Left Tree Value"),
    description: t(
      "BFS เดินระดับด้วยระดับจากรากลงมา โหนดแรกของระดับที่ลึกที่สุดคือคำตอบ — ดูคิวและผู้สมัครเปลี่ยนไปทีละขั้น",
      "BFS walks level by level from the root; the first node on the deepest level is the answer. Watch the queue and the candidate change at every step.",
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

  const treeView = element("div", "tree-view btp-tree fbl-tree");
  treeView.setAttribute("role", "img");
  treeView.setAttribute(
    "aria-label",
    t("ต้นไม้ที่กำลังสำรวจ", "The tree being explored"),
  );

  const stepCard = element("section", "btp-step-card");
  const kicker = element("p", "btp-kicker");
  const title = element("h3", "");
  const body = element("p", "btp-body");
  const math = element("p", "btp-math");
  stepCard.append(kicker, title, body, math);

  const queueCard = element("section", "btp-panel");
  const queueLabel = element("p", "btp-panel-label", t("คิวและผู้สมัคร", "Queue and candidate"));
  const queueBeforeLabel = element(
    "p",
    "module-side-description",
    t("ก่อนประมวลผลระดับนี้", "Before this level"),
  );
  const queueBefore = element("div", "traversal-sequence");
  const queueAfterLabel = element(
    "p",
    "module-side-description",
    t("หลังเพิ่มลูกของระดับนี้", "After adding this level's children"),
  );
  const queueAfter = element("div", "traversal-sequence");
  queueCard.append(queueLabel, queueBeforeLabel, queueBefore, queueAfterLabel, queueAfter);

  const orderCard = element("section", "btp-panel");
  const orderLabel = element(
    "p",
    "btp-panel-label",
    t("ลำดับการประชุม (BFS order)", "Visit order (BFS order)"),
  );
  const orderSequence = element("div", "traversal-sequence");
  orderCard.append(orderLabel, orderSequence);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  legend.append(
    legendItem("btp-dot-current", t("ผู้สมัครปัจจุบัน", "Current candidate")),
    legendItem("btp-dot-completed", t("ระดับที่ผ่านไป", "Completed levels")),
    legendItem("btp-dot-explored", t("โหนดในระดับปัจจุบัน", "Nodes on the current level")),
    legendItem("fbl-dot-pending", t("ยังไม่ถึงระดับ", "Not yet reached")),
    legendItem("btp-dot-answer", t("คำตอบ", "Answer")),
  );

  const log = element("div", "btp-log");
  log.setAttribute("aria-label", t("บันทึกขั้น", "Step log"));

  shell.board.append(treeView, stepCard, queueCard, orderCard, stats, legend, log);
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
    label: t("ค่าโหนดซ้ายล่างสุด", "Bottom-left value"),
    placeholder: "0",
    type: "number",
    min: 1,
    step: 1,
    validate(value) {
      const parsed = Number(value);
      if (value.trim() === "" || !Number.isInteger(parsed) || parsed < 1) {
        return {
          ok: false,
          message: t("กรอกค่าเป็นจำนวนเต็มบวก", "Enter a positive whole number."),
        };
      }
      if (parsed !== tree.answerValue) {
        return {
          ok: false,
          message: t(
            `ยังไม่ถูก — คำตอบคือ ${tree.answerValue}`,
            `Not yet — the answer is ${tree.answerValue}.`,
          ),
        };
      }
      answerSolved = true;
      return {
        ok: true,
        message: t(
          `ถูกต้อง! คำตอบคือ ${tree.answerValue}`,
          `Correct! The answer is ${tree.answerValue}.`,
        ),
      };
    },
  });
  shell.sidebar.prepend(answer.panel);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("BFS ทีละระดับ", "BFS level by level"),
    t(
      "เข้าที่ราก, นำโหนดออกจากคิวทีละตัว และเพิ่มลูกซ้ายก่อนขวา ตัวแรกของระดับสุดท้ายคือโหนดซ้ายล่างสุด",
      "Start at the root, pop one node at a time, and enqueue the left child before the right child. The first node of the last level is the bottom-left value.",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("คิวคือการรักษาลำดับ", "A queue keeps the order"),
    t(
      "FIFO ทำให้โหนดที่อยู่ระดับบนถูกประชุมก่อน และภายในระดับเดียวกัน โหนดซ้ายออกก่อนโหนดขวา เมื่อระดับใหม่เริ่ม ผู้สมัครเก่าค่อยถูกทดแทน",
      "FIFO processes shallower levels first, and within a level left nodes come out before right nodes. Each deeper level can replace the previous candidate.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมเร็วขึ้น", "Why it is efficient"),
    "",
    [
      [
        t("BFS ครบหนึ่งครั้ง", "One full BFS"),
        "O(n)",
        t("ทุกโหนดถูกนำออกจากคิวหนึ่งครั้ง", "Every node is dequeued once."),
      ],
      [
        t("การเก็บระดับ", "Collecting levels"),
        "O(n)",
        t("แต่ละโหนดถูกใส่ในระดับของต้นหนึ่งครั้ง", "Each node is appended to its level once."),
      ],
      [
        t("พื้นที่คิว", "Queue space"),
        "O(w)",
        t("w คือความกว้างสูงสุดของต้นไม้", "w is the maximum tree width."),
      ],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้", "Tree settings"),
    t("พารามิเตอร์ต้นไม้", "Tree parameters"),
  );
  const nodesField = labelledInput(t("จำนวนโหนด (3–14)", "Number of nodes (3–14)"), {
    type: "number",
    value: String(boardCount),
    min: MIN_NODES,
    max: MAX_NODES,
    step: 1,
  });
  const valueField = labelledInput(t("ค่าสูงสุด (14–99)", "Maximum value (14–99)"), {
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
      "ค่าเหล่านี้สร้างต้นไม้ใหม่ ค่าในต้นไม้จะไม่ซ้ำ และต้นไม้จะมีอย่างน้อย 2 ระดับ",
      "These settings build a new tree. Values are unique, and every tree has at least two levels.",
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

  startNewTree(boardCount, boardMaxValue);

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
      Number.isInteger(nextMaxValue) && nextMaxValue >= MIN_MAX_VALUE && nextMaxValue <= MAX_MAX_VALUE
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
        `สุ่มพารามิเตอร์ใหม่: ${nextCount} โหนด, ค่าสูงสุด ${nextMaxValue}`,
        `New parameters: ${nextCount} nodes, max value ${nextMaxValue}.`,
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
    boardCount = count;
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
    if (step.kind === "intro") {
      return {
        kicker: t("เริ่มต้น", "Start"),
        title: t("เริ่มที่รากและเปิดตัวคิว", "Start at the root with a queue"),
        body: t(
          "BFS ใช้คิวแบบ FIFO: นำโหนดหัวคิวออก แล้วเพิ่มลูกซ้ายก่อนขวาไปท้ายคิว โหนดจึงถูกประชุมทีละระดับ และซ้ายก่อนขวา",
          "BFS uses a FIFO queue: pop the front node, then enqueue its left child before its right child. Nodes are visited level by level, left before right.",
        ),
        math: `queue = [${tree.nodes[tree.rootId].value}]`,
      };
    }

    if (step.kind === "done") {
      return {
        kicker: t("สรุป", "Done"),
        title: t(`คำตอบคือ ${tree.answerValue}`, `The answer is ${tree.answerValue}`),
        body: t(
          `ประมวลผลครบทุกระดับแล้ว ระดับที่ลึกที่สุดคือระดับ ${tree.deepestLevel + 1} และโหนดซ้ายสุดของระดับนี้คือ ${tree.answerValue}`,
          `All levels are processed. The deepest level is ${tree.deepestLevel + 1}, and its leftmost node is ${tree.answerValue}.`,
        ),
        math: `deepest level = ${tree.deepestLevel + 1}\nleftmost = ${tree.answerValue}\nnodes = ${tree.nodeCount}`,
      };
    }

    const levelNumber = step.levelIndex + 1;
    const candidate = step.candidateValue;
    const suffix = step.isLast
      ? t(
          " นี่คือระดับลึกที่สุด ดังนั้นนี่คือคำตอบ",
          " This is the deepest level, so this is the answer.",
        )
      : t(
          " ถ้ามีระดับที่ลึกกว่า ผู้สมัครจะถูกทดแทน",
          " A deeper level may replace it.",
        );
    return {
      kicker: t("ตรวจระดับ", "Check level"),
      title: t(
        `ระดับ ${levelNumber}: ${step.levelValues.join(", ")}`,
        `Level ${levelNumber}: ${step.levelValues.join(", ")}`,
      ),
      body: t(
        `คิวมีโหนดระดับนี้อยู่หัวคิวทั้งหมด นำออกซ้ายไปขวา โหนดแรก ${candidate} เป็นผู้สมัครซ้ายสุดของระดับ`,
        `The queue holds this whole level at its front. Pop them left to right; the first node, ${candidate}, is the leftmost candidate for this level.`,
      ) + suffix,
      math: `level ${levelNumber} = [${step.levelValues.join(", ")}]\ncandidate = ${candidate}\nqueue after = [${step.queueAfter
        .map((id) => tree.nodes[id].value)
        .join(", ") || "—"}]`,
    };
  }

  function statusMessage(step) {
    if (step.kind === "done") {
      return t(
        `พบคำตอบ ${tree.answerValue} ในระดับ ${tree.deepestLevel + 1}`,
        `Found ${tree.answerValue} at level ${tree.deepestLevel + 1}`,
      );
    }
    if (step.kind === "intro") {
      return t("เริ่มที่ราก · คิวเริ่มต้น", "Started at the root · initial queue");
    }
    return t(
      `ระดับ ${step.levelIndex + 1}: ผู้สมัคร ${step.candidateValue}`,
      `Level ${step.levelIndex + 1}: candidate ${step.candidateValue}`,
    );
  }

  function logText(step) {
    if (step.kind === "intro") {
      return t(
        `เริ่มที่ราก · queue [${tree.nodes[tree.rootId].value}]`,
        `Start at root · queue [${tree.nodes[tree.rootId].value}]`,
      );
    }
    if (step.kind === "done") {
      return t(`สรุป · คำตอบ ${tree.answerValue}`, `Done · answer ${tree.answerValue}`);
    }
    return t(
      `ระดับ ${step.levelIndex + 1} [${step.levelValues.join(", ")}] → ผู้สมัคร ${step.candidateValue}`,
      `Level ${step.levelIndex + 1} [${step.levelValues.join(", ")}] → candidate ${step.candidateValue}`,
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
    treeView.style.setProperty("--fbl-node-size", `${nodeSize}px`);
    treeView.scrollLeft = 0;
    treeView.scrollTop = 0;

    const currentLevel = step.kind === "level" ? step.levelIndex : -1;
    const answerId = step.kind === "done" ? step.answerId : null;
    const candidateId = step.kind === "level" ? step.candidateId : answerId;

    const classesFor = (id) => {
      const node = tree.nodes[id];
      let className = "tree-node";
      if (answerId !== null && id === answerId) {
        className += " is-answer";
      } else if (step.kind === "intro") {
        className += id === tree.rootId ? " is-current" : " is-pending";
      } else if (currentLevel !== -1) {
        if (id === candidateId) className += " is-current";
        else if (node.depth === currentLevel) className += " is-explored";
        else if (node.depth < currentLevel) className += " is-completed";
        else className += " is-pending";
      } else {
        className += node.depth === tree.deepestLevel ? " is-explored" : " is-completed";
      }
      return className;
    };

    const nodeElements = tree.nodes.map((node) => {
      const id = node.id;
      const isCandidate = step.kind === "level" && id === step.candidateId;
      const isAnswer = answerId !== null && id === answerId;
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
      const label = t(
        `ระดับ ${node.depth + 1} ค่า ${node.value} (${positionText})`,
        `Level ${node.depth + 1}, value ${node.value} (${positionText})`,
      );
      nodeEl.setAttribute(
        "aria-label",
        isCandidate
          ? `${label} — ${t("ผู้สมัคร", "candidate")}`
          : isAnswer
            ? `${label} — ${t("คำตอบ", "answer")}`
            : label,
      );
      if (isCandidate || isAnswer) {
        const badge = element(
          "span",
          `fbl-node-tag${isAnswer ? " is-answer" : ""}`,
          isAnswer ? t("คำตอบ", "answer") : t("ผู้สมัคร", "candidate"),
        );
        badge.setAttribute("aria-hidden", "true");
        nodeEl.append(badge);
      }
      return nodeEl;
    });

    treeView.replaceChildren(...nodeElements);

    const beforeValues =
      step.kind === "level"
        ? step.queueBefore.map((id) => tree.nodes[id].value)
        : step.kind === "intro"
          ? [tree.nodes[tree.rootId].value]
          : [];
    const afterValues = step.kind === "level" ? step.queueAfter.map((id) => tree.nodes[id].value) : [];
    queueBefore.replaceChildren(
      ...(beforeValues.length > 0
        ? beforeValues.map((value) => element("span", "traversal-sequence-chip", String(value)))
        : [element("span", "traversal-sequence-chip", "—")]),
    );
    queueAfter.replaceChildren(
      ...(afterValues.length > 0
        ? afterValues.map((value) => element("span", "traversal-sequence-chip", String(value)))
        : [element("span", "traversal-sequence-chip", "—")]),
    );

    let visitedCount = 0;
    if (step.kind === "intro") visitedCount = 1;
    else if (step.kind === "level") {
      visitedCount = tree.levels
        .slice(0, step.levelIndex + 1)
        .reduce((sum, level) => sum + level.length, 0);
    } else {
      visitedCount = tree.bfsOrder.length;
    }
    orderSequence.replaceChildren(
      ...(visitedCount > 0
        ? tree.bfsOrder.slice(0, visitedCount).map((id) =>
            element("span", "traversal-sequence-chip", String(tree.nodes[id].value)),
          )
        : [element("span", "traversal-sequence-chip", "—")]),
    );

    stats.replaceChildren(
      statChip(
        t("ระดับปัจจุบัน", "Current level"),
        step.kind === "level"
          ? String(step.levelIndex + 1)
          : step.kind === "done"
            ? String(tree.deepestLevel + 1)
            : "—",
      ),
      statChip(
        t("โหนดในระดับ", "Nodes in level"),
        step.kind === "level"
          ? String(step.levelIds.length)
          : step.kind === "done"
            ? String(tree.levels[tree.deepestLevel].length)
            : "—",
      ),
      statChip(
        t("ผู้สมัคร", "Candidate"),
        step.kind === "done"
          ? tree.answerValue
          : step.kind === "level"
            ? step.candidateValue
            : tree.nodes[tree.rootId].value,
        step.kind === "done" ? "is-answer" : "is-current",
      ),
      statChip(
        t("ระดับสุดท้าย?", "Deepest?"),
        step.kind === "level"
          ? step.isLast
            ? t("ใช่", "yes")
            : t("ยังไม่", "not yet")
          : step.kind === "done"
            ? t("ใช่", "yes")
            : "—",
      ),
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
          t("สำรวจครบทุกระดับแล้ว — ตรวจคำตอบได้", "All levels explored — you can check your answer."),
        );
        setStatus(
          shell,
          t(
            `พบคำตอบ ${tree.answerValue} ในระดับ ${tree.deepestLevel + 1}`,
            `Found ${tree.answerValue} at level ${tree.deepestLevel + 1}`,
          ),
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

    drawConnections();
  }

  function drawConnections() {
    treeView.querySelector(".tree-connections")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("tree-connections");
    svg.setAttribute("aria-hidden", "true");
    treeView.prepend(svg);

    const step = steps[stepIndex];
    const highlighted = new Set();
    if (step.kind === "level") highlighted.add(step.candidateId);
    if (step.kind === "done") highlighted.add(step.answerId);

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
      if (highlighted.has(childId)) {
        line.classList.add(childId === step.answerId ? "is-answer-edge" : "is-candidate-edge");
      }
      svg.append(line);
    });
  }
}