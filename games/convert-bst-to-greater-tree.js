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
} from "./convert-bst-to-greater-tree-core.js?v=3";

const DEFAULT_NODES = 7;
const DEFAULT_MAX_VALUE = 40;
const AUTO_DELAY_MS = 900;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Convert BST to Greater Tree", "Convert BST to Greater Tree"),
    description: t(
      "เดิน Inorder ย้อน (right → root → left) เก็บผลรวมของค่าที่ผ่านแล้ว แล้วเขียนค่าใหม่ = running sum + ค่าเดิม — ค่ารากหลังแปลงคือราก + ค่าที่มากกว่า",
      "Traverse reverse inorder (right → root → left), keep a running sum of processed values, and write new = running + original. The new root value is the root plus all greater values.",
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
  const problemLine = element("div", "conv-problem-line");
  const nodesKey = element("span", "conv-problem-key", t("โหนด", "Nodes"));
  const nodesChip = element("span", "conv-value-chip", "");
  const rangeKey = element("span", "conv-problem-key", t("ค่า", "Values"));
  const rangeChip = element("span", "conv-range-chip", "");
  const typeKey = element("span", "conv-problem-key", t("ชนิด", "Type"));
  const typeChip = element("span", "conv-bst-chip", t("BST", "BST"));
  problemLine.append(nodesKey, nodesChip, rangeKey, rangeChip, typeKey, typeChip);
  const problemNote = element(
    "p",
    "module-side-description",
    t(
      "ต้นไม้ซ้ายคือ BST เดิม ขวาคือ Greater Tree ที่สร้างทีละขั้น — Inorder ย้อนประมวลผลค่าที่มากกว่าก่อน ค่าใหม่ = running sum + ค่าเดิม ค่ารากใหม่คือราก + ค่าทั้งหมดที่มากกว่า และผลรวมสุดท้ายคือผลรวมของค่าเดิมทั้งหมด",
      "Left is the original BST; right is the Greater Tree built step by step. Reverse inorder processes greater values first; new = running + original. The new root is the root plus all greater values, while the final running sum is the total of all originals.",
    ),
  );
  problemCard.append(problemLabel, problemLine, problemNote);

  const treeCaption = element("div", "conv-tree-caption");
  const captionText = element("span", "conv-caption-text", "");
  const captionBadge = element("span", "conv-caption-badge", "");
  treeCaption.append(captionText, captionBadge);

  const compare = element("div", "conv-compare");
  const originalPanel = element("section", "conv-tree-panel");
  const originalHead = element("div", "conv-tree-head");
  const originalTitle = element("span", "conv-tree-title", t("BST เดิม", "Original BST"));
  const originalHint = element("span", "conv-tree-hint", t("ค่าเดิม / original values", "original values"));
  originalHead.append(originalTitle, originalHint);
  const originalView = element("div", "tree-view btp-tree conv-original-tree");
  originalView.setAttribute("role", "img");
  originalView.setAttribute("aria-label", t("BST เดิม", "Original BST"));
  originalPanel.append(originalHead, originalView);

  const builtPanel = element("section", "conv-tree-panel conv-built-panel");
  const builtHead = element("div", "conv-tree-head");
  const builtTitle = element("span", "conv-tree-title", t("Greater Tree ที่สร้าง", "Greater Tree being built"));
  const builtHint = element("span", "conv-tree-hint", t("สร้างทีละขั้น / built step by step", "built step by step"));
  const builtCount = element("span", "conv-built-count", "0 / 0");
  builtHead.append(builtTitle, builtHint, builtCount);
  const builtView = element("div", "tree-view btp-tree conv-tree conv-built-tree");
  builtView.setAttribute("role", "img");
  builtView.setAttribute("aria-label", t("Greater Tree ที่กำลังสร้าง", "Greater Tree being built"));
  builtPanel.append(builtHead, builtView);

  compare.append(originalPanel, builtPanel);

  const stepCard = element("section", "btp-step-card");
  const kicker = element("p", "btp-kicker");
  const title = element("h3", "");
  const body = element("p", "btp-body");
  const math = element("p", "btp-math");
  stepCard.append(kicker, title, body, math);

  const pairCard = element("section", "btp-panel");
  const pairLabel = element(
    "p",
    "btp-panel-label",
    t("การแปลง (original → new)", "Conversions (original → new)"),
  );
  const pairList = element("div", "conv-pair-list");
  pairCard.append(pairLabel, pairList);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  legend.append(
    legendItem("btp-dot-current", t("โหนดปัจจุบัน", "Current node")),
    legendItem("conv-dot-converted", t("โหนดที่แปลงแล้ว", "Converted nodes")),
    legendItem("fbl-dot-pending", t("ยังสร้างไม่เสร็จ (—)", "Still building (—)")),
    legendItem("conv-dot-root", t("ราก / root", "Root")),
  );

  const log = element("div", "btp-log");
  log.setAttribute("aria-label", t("บันทึกขั้น", "Step log"));

  shell.board.append(treeCaption, compare, stepCard, problemCard, pairCard, stats, legend, log);
  shell.main.insertBefore(shell.actions, shell.board);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  nextButton.title = t("ไปสู่ขั้นถัดไป", "Go to the next step");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  autoButton.title = t("เล่นทีละขั้นอัตโนมัติ", "Play step by step automatically");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-outline");
  randomizeButton.title = t(
    "สุ่มจำนวนโหนด/ค่าสูงสุดแล้วสร้างต้นไม้ใหม่",
    "Build a new tree with random node count and max value",
  );
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  resultButton.title = t(
    "กระโดดไปยังสถานะสรุปพร้อมต้นไม้ Greater Tree ฉบับเต็ม",
    "Jump to the finished Greater Tree",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  restartButton.title = t("เริ่มใหม่บนต้นไม้เดิม", "Restart the same tree");
  shell.actions.classList.add("conv-actions");
  shell.actions.append(nextButton, autoButton, resultButton, restartButton, randomizeButton);

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("ค่ารากหลังแปลง (new root value)", "New root value"),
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
      if (parsed !== tree.rootConverted) {
        return {
          ok: false,
          message: t(
            `ยังไม่ถูก — ค่ารากใหม่คือ ${tree.rootConverted}`,
            `Not yet — the new root value is ${tree.rootConverted}.`,
          ),
        };
      }
      answerSolved = true;
      return {
        ok: true,
        message: t(
          `ถูกต้อง! ค่ารากใหม่คือ ${tree.rootConverted}`,
          `Correct! The new root value is ${tree.rootConverted}.`,
        ),
      };
    },
  });
  shell.sidebar.prepend(answer.panel);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("Inorder ย้อนพร้อม running sum", "Reverse inorder with a running sum"),
    t(
      "เดิน right → root → left เก็บ running sum ของค่าที่ผ่านแล้ว (ค่าที่มากกว่า) ค่าใหม่ = running sum + ค่าเดิม แล้วเพิ่มค่าเดิมเข้า running sum",
      "Traverse right → root → left. Keep a running sum of processed (greater) values; new = running + original, then add the original to the running sum.",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("มาก่อนน้อยจึงรู้ว่าใครมากกว่า", "Greater values first makes the sum exact"),
    t(
      "เพราะ Inorder ย้อนได้ค่ามากไปน้อย ค่าที่ผ่านมาจึงเป็นค่าที่มากกว่าโหนดปัจจุบันทั้งหมด running sum จึงเป็นผลรวมของค่าที่มากกว่าพร้อมเติมค่าตัวเอง ค่าในกิ่งซ้ายเล็กกว่าจึงถูกประมวลผลทีหลังและไม่รวมอยู่ในค่าราก",
      "Reverse inorder visits values from largest to smallest, so the processed values are exactly the greater values. The running sum is their sum plus the current value. The left subtree has smaller values and is processed later, so it does not affect the root.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมเร็วขึ้น", "Why it is efficient"),
    "",
    [
      [t("เดิน Inorder ย้อนครั้งเดียว", "One reverse inorder traversal"), "O(n)", t("แต่ละโหนดถูกเยี่ยมหนึ่งครั้ง", "Each node is visited once.")],
      [t("อัปเดตค่า/เก็บคู่การแปลง", "Update values and record pairs"), "O(n)", t("หนึ่งบทบาทต่อโหนด", "One entry per node.")],
      [t("พื้นที่", "Space"), "O(n)", t("หรือ O(h) สำหรับ recursion ถ้าไม่เก็บ log", "O(n) for the log, or O(h) recursion stack if not stored.")],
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
    const key = `${compare.clientWidth}x${compare.clientHeight}`;
    if (key !== lastTreeKey) {
      lastTreeKey = key;
      scheduleRender();
    }
  });
  resizeObserver.observe(compare);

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
    setStatus(shell, notice || t("เริ่มแปลงต้นไม้ใหม่", "Started a new tree conversion."));
  }

  function startNewTree(count, maxValue, notice = "") {
    tree = createTree(count, maxValue);
    steps = buildSteps(tree);
    boardCount = tree.nodeCount;
    boardMaxValue = maxValue;
    resetProgress(notice);
    scrollTreeIntoView();
  }

  function restart() {
    resetProgress(t("เริ่มใหม่บนต้นไม้เดิม", "Restarted the same tree."));
  }

  function scrollTreeIntoView() {
    const run = () => {
      const rect = compare.getBoundingClientRect();
      if (rect.top < 8 || rect.bottom > window.innerHeight - 8) {
        compare.scrollIntoView({ block: "center" });
      }
    };
    requestAnimationFrame(() => requestAnimationFrame(run));
    setTimeout(run, 180);
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    render();
    scrollTreeIntoView();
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
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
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
        title: t("เริ่มแปลงด้วย Inorder ย้อน", "Start the reverse-inorder conversion"),
        body: t(
          "Inorder ย้อนคือ right → root → left ประมวลผลค่ามาก่อน ค่าใหม่ = running sum + ค่าเดิม แล้วเพิ่มค่าเดิมเข้า running sum",
          "Reverse inorder is right → root → left. Process greater values first: new = running + original, then add the original to the running sum.",
        ),
        math: `running = 0\norder = right → root → left`,
      };
    }

    if (step.kind === "node") {
      const isRoot = step.nodeId === tree.rootId;
      const isFirst = step.convertedIds.length === 1;
      const isLast = step.convertedIds.length === tree.nodeCount;
      let detail;
      if (isRoot) {
        detail = t(
          "นี่คือราก: ค่าใหม่คือราก + ค่าทั้งหมดที่มากกว่า (กิ่งขวา/right) ส่วนกิ่งซ้ายเล็กกว่าถูกประมวลผลทีหลัง",
          "This is the root: its new value is the root plus all greater values (the right subtree). The left subtree is smaller and is processed later.",
        );
      } else if (isLast) {
        detail = t(
          "นี่คือค่าเดิมที่เล็กที่สุด: ค่าใหม่คือผลรวมของค่าเดิมทั้งหมด",
          "This is the smallest original: its new value is the total sum of all originals.",
        );
      } else if (isFirst) {
        detail = t(
          "ค่าแรกที่ผ่านคือค่ามากที่สุด: running เริ่มที่ 0 ค่าใหม่ = ค่าเดิม และ running หลัง = ค่าเดิม",
          "The first processed value is the largest: running starts at 0, new = original, and running after = original.",
        );
      } else {
        detail = t(
          `running ก่อน = ${step.runningBefore} · ค่าใหม่ = ${step.runningBefore} + ${step.original} = ${step.converted} · running หลัง = ${step.runningAfter}`,
          `running before = ${step.runningBefore} · new = ${step.runningBefore} + ${step.original} = ${step.converted} · running after = ${step.runningAfter}`,
        );
      }
      return {
        kicker: t("กำลังแปลง / Converting", "Converting"),
        title: t(`Convert ${step.original} → ${step.converted}`, `Convert ${step.original} → ${step.converted}`),
        body: t(`${detail}`, `${detail}`),
        math: `original = ${step.original}\nrunning before = ${step.runningBefore}\nnew = ${step.converted}\nrunning after = ${step.runningAfter}`,
      };
    }

    return {
      kicker: t("สรุป", "Done"),
      title: t(`New root = ${tree.rootConverted}`, `New root = ${tree.rootConverted}`),
      body: t(
        `ค่ารากใหม่คือ ${tree.rootConverted} (ราก + ค่าที่มากกว่า) และผลรวมสุดท้ายของค่าเดิมทั้งหมดคือ ${tree.totalSum}`,
        `The new root value is ${tree.rootConverted} (root plus all greater values). The final running sum, the total of all originals, is ${tree.totalSum}.`,
      ),
      math: `new root = ${tree.rootConverted}\ntotal sum = ${tree.totalSum}\nnodes converted = ${tree.nodeCount}`,
    };
  }

  function statusMessage(step) {
    if (step.kind === "done") return t(`New root = ${tree.rootConverted}`, `New root = ${tree.rootConverted}`);
    if (step.kind === "intro") return t(`running = 0`, `running = 0`);
    return t(
      `แปลง ${step.original} → ${step.converted} · running ${step.runningBefore} → ${step.runningAfter}`,
      `Convert ${step.original} → ${step.converted} · running ${step.runningBefore} → ${step.runningAfter}`,
    );
  }

  function logText(step) {
    if (step.kind === "done") return t(`New root = ${tree.rootConverted} · total = ${tree.totalSum}`, `New root = ${tree.rootConverted} · total = ${tree.totalSum}`);
    if (step.kind === "intro") return t(`เริ่ม running = 0`, `Start running = 0`);
    return t(
      `แปลง ${step.original} → ${step.converted} · running ${step.runningBefore} → ${step.runningAfter}`,
      `Convert ${step.original} → ${step.converted} · running ${step.runningBefore} → ${step.runningAfter}`,
    );
  }

  function buildTreeGeometry() {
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
    const available = Math.min(760, (originalView.clientWidth || window.innerWidth - 40) - padX * 2);
    let nodeSize = 44;
    let gapX = 26;
    const treeWidth = (size, gap) => leaves.length * size + (leaves.length - 1) * gap;
    while (nodeSize > 32 && treeWidth(nodeSize, gapX) > available) nodeSize -= 2;
    while (gapX > 8 && treeWidth(nodeSize, gapX) > available) gapX -= 2;
    if (treeWidth(nodeSize, gapX) > available) {
      nodeSize = Math.max(26, Math.floor((available - (leaves.length - 1) * 8) / leaves.length));
      gapX = 8;
    }
    const gapY = 34;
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

  function makeNodeElements(step, mode, geometry) {
    const convertedIds = new Set(step.convertedIds);
    const currentId = step.kind === "node" ? step.nodeId : null;
    return tree.nodes.map((node) => {
      const id = node.id;
      const isConverted = convertedIds.has(id);
      let value;
      let className = "tree-node";
      if (mode === "original") {
        value = node.value;
        if (id === tree.rootId) className += step.kind === "intro" ? " is-root is-root-target" : " is-root";
        if (id === currentId) className += " is-current";
      } else {
        value = isConverted ? node.converted : "—";
        if (step.kind === "done") {
          className += " is-converted";
          if (id === tree.rootId) className += " is-root";
        } else if (id === currentId) {
          className += " is-current";
          if (id === tree.rootId) className += " is-root";
        } else if (isConverted) {
          className += " is-converted";
          if (id === tree.rootId) className += " is-root";
        } else if (step.kind === "intro" && id === tree.rootId) {
          className += " is-root-target";
        } else {
          className += " is-pending";
        }
      }
      const el = element("div", className, String(value));
      el.dataset.treeNode = String(id);
      if (node.parent !== null) el.dataset.parent = String(node.parent);
      el.style.position = "absolute";
      el.style.left = `${geometry.positions.get(id).x}px`;
      el.style.top = `${geometry.positions.get(id).y}px`;
      el.style.transform = "translate(-50%, -50%)";
      el.style.width = `${geometry.nodeSize}px`;
      el.style.height = `${geometry.nodeSize}px`;
      const positionText = nodePositionText(node);
      const labels = [];
      if (id === currentId) labels.push(t("current", "current"));
      if (id === tree.rootId) labels.push(t("root", "root"));
      if (mode === "original") labels.push(t("original", "original"));
      else if (isConverted) labels.push(t("converted", "converted"));
      else labels.push(t("not built yet", "not built yet"));
      el.setAttribute(
        "aria-label",
        `Level ${node.depth + 1}, value ${String(value)} (${positionText})${labels.length ? ` — ${labels.join(", ")}` : ""}`,
      );
      if (id === tree.rootId) {
        el.append(element("span", "conv-root-tag", t("root", "root")));
      }
      return el;
    });
  }

  function drawConnectionsInto(view, step, highlighted) {
    view.querySelector(".tree-connections")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("tree-connections");
    svg.setAttribute("aria-hidden", "true");
    view.prepend(svg);

    const bounds = view.getBoundingClientRect();
    const originX = bounds.left + view.clientLeft;
    const originY = bounds.top + view.clientTop;
    const width = view.clientWidth;
    const height = view.clientHeight;
    svg.style.width = `${width}px`;
    svg.style.height = `${height}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "none");

    view.querySelectorAll(".tree-node").forEach((child) => {
      if (!child.dataset.parent) return;
      const parentId = Number(child.dataset.parent);
      const childId = Number(child.dataset.treeNode);
      const parent = view.querySelector(`[data-tree-node="${parentId}"]`);
      if (!parent) return;
      const a = parent.getBoundingClientRect();
      const b = child.getBoundingClientRect();
      const line = document.createElementNS(svg.namespaceURI, "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - originX + view.scrollLeft));
      line.setAttribute("y1", String(a.top + a.height / 2 - originY + view.scrollTop));
      line.setAttribute("x2", String(b.left + b.width / 2 - originX + view.scrollLeft));
      line.setAttribute("y2", String(b.top + b.height / 2 - originY + view.scrollTop));
      if (highlighted.has(childId)) line.classList.add("is-path");
      svg.append(line);
    });
  }

  function renderTrees(step) {
    const geometry = buildTreeGeometry();
    const currentId = step.kind === "node" ? step.nodeId : null;
    const highlighted = new Set(currentId ? [currentId] : []);
    for (const [view, mode] of [[originalView, "original"], [builtView, "built"]]) {
      view.style.width = "100%";
      view.style.height = `${geometry.height}px`;
      view.style.position = "relative";
      view.style.display = "block";
      view.style.setProperty("--btp-node-size", `${geometry.nodeSize}px`);
      view.scrollLeft = 0;
      view.scrollTop = 0;
      view.replaceChildren(...makeNodeElements(step, mode, geometry));
      drawConnectionsInto(view, step, highlighted);
    }
    builtCount.textContent = `${step.convertedIds.length} / ${tree.nodeCount}`;
    builtPanel.classList.toggle("is-complete", step.kind === "done");
  }

  function updatePairs(step) {
    if (step.kind === "intro") {
      pairList.replaceChildren(element("div", "conv-pair-empty", t("—", "—")));
      return;
    }
    pairList.replaceChildren(
      ...step.pairs.map((pair, index) => {
        const row = element("div", "conv-pair-row");
        if (index === step.pairs.length - 1 && step.kind === "node") row.classList.add("is-current");
        if (pair.nodeId === tree.rootId) row.classList.add("is-root");
        if (index === step.pairs.length - 1 && step.kind === "done") row.classList.add("is-total");
        const indexChip = element("span", "conv-pair-index", String(index + 1));
        const values = element("span", "conv-pair-values");
        values.append(
          element("strong", "", String(pair.original)),
          element("span", "conv-arrow", "→"),
          element("strong", "conv-new", String(pair.converted)),
        );
        const meta = element("span", "conv-pair-meta", `running ${pair.runningAfter}`);
        row.append(indexChip, values, meta);
        if (pair.nodeId === tree.rootId) row.append(element("span", "conv-root-badge", t("root", "root")));
        if (index === step.pairs.length - 1 && step.kind === "done") row.append(element("span", "conv-total-badge", t("total", "total")));
        return row;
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

    treeCaption.classList.toggle("is-active", step.kind === "node");
    treeCaption.classList.toggle("is-done", step.kind === "done");
    if (step.kind === "intro") {
      captionText.textContent = t(
        "เริ่มต้น — BST เดิม vs Greater Tree",
        "Start — Original BST vs Greater Tree",
      );
      captionBadge.textContent = t(`กดขั้นถัดไป · ${tree.nodeCount} steps`, `Press Next · ${tree.nodeCount} steps`);
    } else if (step.kind === "done") {
      captionText.textContent = t("Greater Tree ครบ — แปลงแล้วทุกโหนด", "Greater Tree complete — all nodes converted");
      captionBadge.textContent = t(
        `รากใหม่ ${tree.rootConverted} · รวม ${tree.totalSum} · สร้างครบ ${tree.nodeCount}/${tree.nodeCount}`,
        `New root ${tree.rootConverted} · total ${tree.totalSum} · built ${tree.nodeCount}/${tree.nodeCount}`,
      );
    } else {
      captionText.textContent = t(
        `กำลังสร้าง Greater Tree — ${step.convertedIds.length}/${tree.nodeCount}`,
        `Building Greater Tree — ${step.convertedIds.length}/${tree.nodeCount}`,
      );
      captionBadge.textContent = t(`${step.original} → ${step.converted}`, `${step.original} → ${step.converted}`);
    }
    resultButton.disabled = step.kind === "done";

    nodesChip.textContent = String(tree.nodeCount);
    rangeChip.textContent = `1–${boardMaxValue}`;

    renderTrees(step);
    updatePairs(step);

    stats.replaceChildren(
      statChip(
        t("ค่าเดิม", "Original"),
        step.kind === "done"
          ? tree.nodes[tree.rootId].value
          : step.kind === "intro"
            ? tree.nodes[tree.reverseOrder[0]].value
            : step.original,
      ),
      statChip(
        t("running ก่อน", "Running before"),
        step.kind === "done" ? "—" : step.runningBefore,
      ),
      statChip(
        t("ค่าใหม่", "New value"),
        step.kind === "done" ? tree.rootConverted : step.kind === "intro" ? "—" : step.converted,
        step.kind === "done" ? "is-answer" : "",
      ),
      statChip(
        t("running หลัง", "Running after"),
        step.kind === "done" ? tree.totalSum : step.runningAfter,
      ),
      statChip(t("แปลงแล้ว", "Converted"), String(step.convertedIds.length)),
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
          t("แปลงครบทุกโหนดแล้ว — ตรวจค่ารากใหม่ได้", "All nodes converted — you can check the new root value."),
        );
        setStatus(
          shell,
          t(`New root = ${tree.rootConverted}`, `New root = ${tree.rootConverted}`),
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