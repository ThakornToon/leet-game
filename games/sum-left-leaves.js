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
} from "./shared.js?v=229";
import { buildSteps, createTree, MAX_NODES, MAX_MAX_VALUE, MIN_MAX_VALUE, MIN_NODES } from "./sum-left-leaves-core.js";

const DEFAULT_NODES = 8;
const DEFAULT_MAX_VALUE = 40;
const AUTO_DELAY_MS = 700;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("รวมใบไม้ฝั่งซ้าย", "Sum of Left Leaves"),
    description: t(
      "DFS นำซ้ายก่อน: ตรวจว่าโหนดเป็นใบไม้ซ้ายหรือไม่ ถ้าใช้ให้บวกค่าเข้าผลรวม แล้วค่อยเดินทางสาขาถัดไป",
      "DFS left-first: check whether a node is a left leaf, add its value when it is, then continue with the next branch.",
    ),
  });

  let tree = null;
  let steps = [];
  let stepIndex = 0;
  let boardCount = DEFAULT_NODES;
  let boardMaxValue = DEFAULT_MAX_VALUE;
  let autoTimer = null;
  let autoRunning = false;
  let resizeTimer = 0;
  let lastTreeKey = "";

  const treeView = element("div", "tree-view btp-tree");
  const stepCard = element("section", "btp-step-card");
  const kicker = element("p", "btp-kicker");
  const title = element("h3", "");
  const body = element("p", "btp-body");
  const math = element("p", "btp-math");
  stepCard.append(kicker, title, body, math);

  const pathCard = element("div", "btp-panel");
  const pathLabel = element("p", "btp-panel-label", t("เส้นทางปัจจุบัน", "Current path"));
  const pathSequence = element("div", "traversal-sequence");
  pathCard.append(pathLabel, pathSequence);

  const leafCard = element("div", "btp-panel");
  const leafLabel = element("p", "btp-panel-label", t("ใบไม้ที่นับ / ไม่นับ", "Counted / not counted leaves"));
  const leafRows = element("div", "sll-leaf-rows");
  const countedRow = element("div", "sll-leaf-row");
  const countedTag = element("span", "sll-leaf-tag", t("นับ", "count"));
  const countedSequence = element("div", "traversal-sequence");
  countedRow.append(countedTag, countedSequence);
  const skippedRow = element("div", "sll-leaf-row");
  const skippedTag = element("span", "sll-leaf-tag", t("ไม่นับ", "skip"));
  const skippedSequence = element("div", "traversal-sequence");
  skippedRow.append(skippedTag, skippedSequence);
  leafRows.append(countedRow, skippedRow);
  leafCard.append(leafLabel, leafRows);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  legend.append(
    legendItem("btp-dot-current", t("โหนดปัจจุบัน", "Current node")),
    legendItem("btp-dot-path", t("เส้นทางปัจจุบัน", "Current path")),
    legendItem("btp-dot-completed", t("ใบไม้ซ้ายที่นับแล้ว", "Left leaf counted")),
    legendItem("btp-dot-explored", t("สำรวจแล้ว", "Explored")),
  );
  const sideLegend = element("span", "btp-legend-item");
  sideLegend.append(
    element("span", "btp-side-key", "L/R"),
    element("span", "", t("ลูกซ้าย/ขวา", "left/right child")),
  );
  legend.append(sideLegend);
  const rootLegend = element("span", "btp-legend-item");
  rootLegend.append(
    element("span", "btp-side-key is-root-key", "•"),
    element("span", "", t("ราก", "root")),
  );
  legend.append(rootLegend);

  const log = element("div", "btp-log");
  log.setAttribute("aria-label", t("บันทึกขั้น", "Step log"));

  shell.board.append(treeView, stepCard, pathCard, leafCard, stats, legend, log);
  shell.main.insertBefore(shell.actions, shell.board);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const randomizeButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomizeParameters, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  randomizeButton.title = t("สร้างต้นไม้ใหม่ด้วยพารามิเตอร์สุ่ม", "Build a new tree with random parameters");
  restartButton.title = t("เริ่มใหม่บนต้นไม้เดิม", "Restart the same tree");
  shell.actions.append(nextButton, autoButton, randomizeButton, restartButton);

  const answer = answerPanel(shell, {
    title: t("ตรวจผลรวม", "Check sum"),
    label: t("ผลรวมใบไม้ซ้าย", "Sum of left leaves"),
    placeholder: "0",
    type: "number",
    min: 0,
    step: 1,
    validate(value) {
      const parsed = Number(value);
      if (value.trim() === "" || !Number.isInteger(parsed) || parsed < 0) {
        return { ok: false, message: t("กรอกผลรวมเป็นจำนวนเต็มไม่ติดลบ", "Enter a non-negative whole number.") };
      }
      if (parsed !== tree.totalSum) {
        return {
          ok: false,
          message: t(`ยังไม่ถูก — ผลรวมคือ ${tree.totalSum}`, `Not yet — the sum is ${tree.totalSum}.`),
        };
      }
      return { ok: true, message: t(`ถูกต้อง! ผลรวม ${tree.totalSum}`, `Correct! The sum is ${tree.totalSum}.`) };
    },
  });

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("DFS นำซ้ายก่อน", "DFS left-first"),
    t(
      "เข้าที่ราก, เติมค่าลง path, เมื่อถึงใบไม้ซ้ายให้บวกค่า; ใบไม้ขวาและโหนดภายในไม่นับ แล้วเดินทางต่อ",
      "Start at the root, walk the path, add a left leaf when found, and skip right leaves or internal nodes.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมเร็วขึ้น", "Why it is faster"),
    "",
    [
      [
        t("DFS ครบหนึ่งครั้ง", "One DFS pass"),
        "O(n)",
        t("ทุกโหนดถูกเข้าและย้อนกลับหนึ่งครั้ง", "Every node is entered and backtracked once."),
      ],
      [
        t("การจำแนกใบไม้", "Leaf classification"),
        "O(1)",
        t("เชียงเฉพาะลูก/ขวาของแต่ละโหนด", "Check each node's children and side once."),
      ],
      [
        t("พื้นที่", "Space"),
        "O(h)",
        t("สแตกเรียกใช้และสถานะปัจจุบัน", "Recursion stack and current state."),
      ],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้", "Tree settings"),
    t("พารามิเตอร์ต้นไม้", "Tree parameters"),
  );
  const nodesField = labelledInput(t("จำนวนโหนด (3–12)", "Number of nodes (3–12)"), {
    type: "number",
    value: String(boardCount),
    min: MIN_NODES,
    max: MAX_NODES,
    step: 1,
  });
  const valueField = labelledInput(t("ค่าสูงสุด (12–99)", "Maximum value (12–99)"), {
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
      "ค่าเหล่านี้ใช้สร้างต้นไม้ใหม่ และต้นไม้ใหม่จะมีใบไม้ซ้ายอย่างน้อย 1 ตัว",
      "These settings build a new tree, which always includes at least one left leaf.",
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

  shell.sidebar.prepend(answer.panel);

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
    startNewTree(nextCount, nextMaxValue, t("สร้างต้นไม้ใหม่จากค่าที่ตั้ง", "Built a new tree from the settings."));
  }

  function randomizeParameters() {
    const nextCount = randomInteger(MIN_NODES, MAX_NODES);
    const nextMaxValue = randomInteger(MIN_MAX_VALUE, MAX_MAX_VALUE);
    nodesField.input.value = String(nextCount);
    valueField.input.value = String(nextMaxValue);
    startNewTree(
      nextCount,
      nextMaxValue,
      t(`สุ่มพารามิเตอร์ใหม่: ${nextCount} โหนด, ค่าสูงสุด ${nextMaxValue}`, `New parameters: ${nextCount} nodes, max value ${nextMaxValue}.`),
    );
  }

  function resetProgress(notice = "") {
    stopAuto();
    stepIndex = 0;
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
    autoRunning = true;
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
    autoRunning = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function pathTo(id) {
    const path = [];
    let cursor = id;
    while (cursor !== null) {
      path.unshift(cursor);
      cursor = tree.nodes[cursor].parent;
    }
    return path;
  }

  function formatPath(ids) {
    return ids.length ? ids.map((id) => tree.nodes[id].value).join(" → ") : "—";
  }

  function nextText(step) {
    if (step.next === null) return t("สิ้นสุดการค้นหา", "search finished");
    const value = tree.nodes[step.next].value;
    if (step.nextKind === "left") return t(`ไปทางซ้าย: ${value}`, `Go left: ${value}`);
    if (step.nextKind === "right") return t(`ไปทางขวา: ${value}`, `Go right: ${value}`);
    return t(`ย้อนกลับแล้วไปที่ ${value}`, `Backtrack and continue at ${value}`);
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
        title: t("เริ่มที่ราก", "Start at the root"),
        body: t(`เริ่มที่ root · path = ${formatPath(step.path)}`, `Start at the root · path = ${formatPath(step.path)}`),
      };
    }

    if (step.kind === "done") {
      return {
        kicker: t("สรุป", "Done"),
        title: t(`ผลรวมใบไม้ซ้าย = ${tree.totalSum}`, `Sum of left leaves = ${tree.totalSum}`),
        body: t(
          `สำรวจครบทุกโหนดแล้ว นับใบไม้ซ้าย ${tree.leftLeaves.length} ตัว ผลรวม ${tree.totalSum}`,
          `Visited every node. Counted ${tree.leftLeaves.length} left leaves; the sum is ${tree.totalSum}.`,
        ),
      };
    }

    const node = tree.nodes[step.current];
    const position = nodePositionText(node);
    const label = step.isLeftLeaf
      ? t(`${node.value} เป็นใบไม้ซ้าย (${position})`, `${node.value} is a left leaf (${position})`)
      : node.left === null && node.right === null
        ? t(`${node.value} เป็นใบไม้ขวา (${position})`, `${node.value} is a right leaf (${position})`)
        : t(`${node.value} เป็นโหนดภายใน (${position})`, `${node.value} is an internal node (${position})`);

    let action;
    if (step.isLeftLeaf) {
      action = t(`บวก ${node.value} เข้าผลรวม: ${step.beforeSum} + ${node.value} = ${step.sum}`, `Add ${node.value} to the sum: ${step.beforeSum} + ${node.value} = ${step.sum}`);
    } else {
      action = t(`ไม่นับ ${node.value} ผลรวมยัง ${step.sum}`, `Do not add ${node.value}; the sum stays ${step.sum}`);
    }

    return {
      kicker: t("ตรวจโหนด", "Check node"),
      title: label,
      body: `${action} · ${nextText(step)}`,
    };
  }

  function statusFor(step) {
    if (step.kind === "done") {
      return t(`สำรวจครบทุกโหนด · ผลรวม ${tree.totalSum}`, `Visited every node · sum ${tree.totalSum}`);
    }
    const node = tree.nodes[step.current];
    const position = nodePositionText(node);
    const detail = step.isLeftLeaf
      ? ["นับเป็นใบไม้ซ้าย", "counted as a left leaf"]
      : node.left === null && node.right === null
        ? ["ไม่นับ (ใบไม้ขวา)", "not counted (right leaf)"]
        : ["ไม่นับ (โหนดภายใน)", "not counted (internal node)"];
    return t(`${node.value} (${position}) — ${detail[0]}`, `${node.value} (${position}) — ${detail[1]}`);
  }

  function logText(step) {
    if (step.kind === "intro") return t("เริ่มที่ราก", "Start at the root");
    if (step.kind === "done") return t(`สรุป · ผลรวม ${tree.totalSum}`, `Done · sum ${tree.totalSum}`);
    const node = tree.nodes[step.current];
    const position = nodePositionText(node);
    return t(
      `${node.value} · ${position} · ${step.isLeftLeaf ? "นับ" : "ไม่นับ"} → sum ${step.sum}`,
      `${node.value} · ${position} · ${step.isLeftLeaf ? "counted" : "skipped"} → sum ${step.sum}`,
    );
  }

  function render() {
    if (!tree) return;
    const step = steps[stepIndex];
    const copy = stepCopy(step);

    kicker.textContent = `${copy.kicker} · ${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length}`;
    title.textContent = copy.title;
    body.textContent = copy.body;

    const current = step.current;
    const pathSet = new Set(step.path);
    const countedSet = new Set(step.counted);
    const visitedSet = new Set(step.visited);
    const entries = [];
    const queue = [tree.nodes[tree.rootId]];
    while (queue.length) {
      const node = queue.shift();
      entries.push(node);
      if (node.left !== null) queue.push(tree.nodes[node.left]);
      if (node.right !== null) queue.push(tree.nodes[node.right]);
    }

    const totalLeaves = tree.leftLeaves.length + tree.rightLeaves.length;
    const padX = 20;
    const padY = 24;
    const available = Math.min(760, (treeView.clientWidth || window.innerWidth - 40) - padX * 2);
    let nodeSize = 56;
    let gapX = 24;
    const treeWidth = (size, gap) => totalLeaves * size + (totalLeaves - 1) * gap;
    while (nodeSize > 30 && treeWidth(nodeSize, gapX) > available) nodeSize -= 2;
    while (gapX > 6 && treeWidth(nodeSize, gapX) > available) gapX -= 2;
    if (treeWidth(nodeSize, gapX) > available) {
      nodeSize = Math.max(26, Math.floor((available - (totalLeaves - 1) * 4) / totalLeaves));
      gapX = 4;
    }
    const gapY = Math.max(0, ...entries.map((node) => node.depth)) > 4 ? 32 : 44;
    const layout = buildTreeLayout(entries, tree.nodes[tree.rootId], nodeSize, gapX, gapY, available, padX, padY);
    treeView.style.setProperty("--btp-node-size", `${nodeSize}px`);
    treeView.style.width = "100%";
    treeView.style.height = `${layout.height + 2}px`;
    treeView.style.position = "relative";
    treeView.style.display = "block";
    treeView.scrollLeft = 0;
    treeView.scrollTop = 0;

    const classes = (id) => {
      let className = "tree-node";
      if (id === current) className += " is-current";
      else if (pathSet.has(id)) className += " is-path";
      else if (countedSet.has(id)) className += " is-completed";
      else if (visitedSet.has(id)) className += " is-explored";
      const node = tree.nodes[id];
      if (node.left === null && node.right === null) className += " is-leaf";
      return className;
    };

    treeView.replaceChildren(
      ...entries.map((node) => {
        const isLeaf = node.left === null && node.right === null;
        const nodeEl = element("span", classes(node.id), String(node.value));
        nodeEl.dataset.treeNode = `sll-${node.id}`;
        nodeEl.dataset.side = node.side || "root";
        if (node.parent !== null) nodeEl.dataset.parent = `sll-${node.parent}`;
        const sideLabel = node.side === "left"
          ? t("ลูกซ้าย", "left child")
          : node.side === "right"
            ? t("ลูกขวา", "right child")
            : t("ราก", "root");
        nodeEl.title = t(`โหนด ${node.value} (${sideLabel})`, `Node ${node.value} (${sideLabel})`);
        if (node.side) {
          const sideBadge = element("span", `btp-node-side is-${node.side}`, "");
          sideBadge.dataset.label = node.side === "left" ? "L" : "R";
          sideBadge.dataset.side = node.side;
          sideBadge.setAttribute("aria-hidden", "true");
          nodeEl.append(sideBadge);
        } else if (node.parent === null) {
          const rootBadge = element("span", "btp-node-side is-root", "");
          rootBadge.dataset.label = "•";
          rootBadge.dataset.side = "root";
          rootBadge.setAttribute("aria-hidden", "true");
          nodeEl.append(rootBadge);
        }
        if (isLeaf && countedSet.has(node.id)) {
          const check = element("span", "btp-node-check", "✓");
          check.setAttribute("aria-hidden", "true");
          nodeEl.append(check);
        }
        const x = layout.positions.get(node.id);
        const y = padY + node.depth * (nodeSize + gapY) + nodeSize / 2;
        nodeEl.style.position = "absolute";
        nodeEl.style.left = `${x}px`;
        nodeEl.style.top = `${y}px`;
        nodeEl.style.transform = "translate(-50%, -50%)";
        nodeEl.style.width = `${nodeSize}px`;
        nodeEl.style.height = `${nodeSize}px`;
        return nodeEl;
      }),
    );

    pathSequence.replaceChildren(
      ...(step.path.length
        ? step.path.map((id) => element("span", "traversal-sequence-chip", String(tree.nodes[id].value)))
        : [element("span", "traversal-sequence-chip", "—")]),
    );

    countedSequence.replaceChildren(
      ...(step.counted.length
        ? step.counted.map((id) => element("span", "traversal-sequence-chip", String(tree.nodes[id].value)))
        : [element("span", "traversal-sequence-chip", "—")]),
    );
    skippedSequence.replaceChildren(
      ...(tree.rightLeaves.length
        ? tree.rightLeaves.map((id) => element("span", "traversal-sequence-chip", String(tree.nodes[id].value)))
        : [element("span", "traversal-sequence-chip", "—")]),
    );

    stats.replaceChildren(
      statChip(t("ผลรวม", "Sum"), step.sum),
      statChip(t("ใบไม้ซ้าย", "Left leaves"), `${step.counted.length}/${tree.leftLeaves.length}`),
      statChip(t("สำรวจ", "Visited"), `${step.visited.length}/${tree.nodes.length}`),
      statChip(t("ระดับปัจจุบัน", "Current depth"), current === null ? "—" : tree.nodes[current].depth),
    );

    log.replaceChildren(
      ...steps.map((item, index) => {
        const row = element("div", `btp-log-item${index === stepIndex ? " is-current" : ""}`);
        row.append(element("span", "btp-log-index", String(index + 1)), element("span", "", logText(item)));
        return row;
      }),
    );

    stepCard.dataset.total = String(steps.length);
    stepCard.dataset.index = String(stepIndex);
    stepCard.dataset.kind = step.kind;
    stepCard.dataset.current = current === null ? "" : String(current);
    stepCard.dataset.sum = String(step.sum);
    stepCard.dataset.counted = JSON.stringify(step.counted);
    stepCard.dataset.path = JSON.stringify(step.path);

    nextButton.disabled = step.kind === "done";
    autoButton.disabled = step.kind === "done";
    if (step.kind === "done") {
      showFeedback(
        shell,
        "success",
        t(`ผลรวมใบไม้ซ้ายคือ ${tree.totalSum} — ตรวจคำตอบได้`, `The sum of left leaves is ${tree.totalSum} — you can check your answer.`),
      );
      setStatus(shell, statusFor(step), "success");
      answer.check.disabled = false;
      answer.input.disabled = false;
    } else {
      clearFeedback(shell);
      setStatus(shell, statusFor(step));
      answer.check.disabled = true;
      answer.input.disabled = true;
    }

    drawConnections();
  }

  function buildTreeLayout(entries, root, nodeSize, gapX, gapY, available, padX, padY) {
    const leaves = [];
    const visit = (node) => {
      if (node.left === null && node.right === null) {
        node.leafIndex = leaves.length;
        leaves.push(node);
        return;
      }
      if (node.left !== null) visit(tree.nodes[node.left]);
      if (node.right !== null) visit(tree.nodes[node.right]);
    };
    visit(root);

    const assignRange = (node) => {
      if (node.left === null && node.right === null) {
        node.firstLeaf = node.leafIndex;
        node.lastLeaf = node.leafIndex;
        return;
      }
      if (node.left !== null) assignRange(tree.nodes[node.left]);
      if (node.right !== null) assignRange(tree.nodes[node.right]);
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
    assignRange(root);

    const contentWidth = nodeSize + (leaves.length - 1) * (nodeSize + gapX);
    const offsetX = Math.max(0, (available - contentWidth) / 2);
    const positions = new Map();
    const place = (node) => {
      positions.set(
        node.id,
        padX + offsetX + nodeSize / 2 + ((node.firstLeaf + node.lastLeaf) / 2) * (nodeSize + gapX),
      );
      if (node.left !== null) place(tree.nodes[node.left]);
      if (node.right !== null) place(tree.nodes[node.right]);
    };
    place(root);

    const maxDepth = Math.max(0, ...entries.map((node) => node.depth));
    const contentHeight = maxDepth * (nodeSize + gapY) + nodeSize;
    return { positions, height: padY * 2 + contentHeight };
  }

  function drawConnections() {
    treeView.querySelector(".tree-connections")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tree-connections");
    svg.setAttribute("aria-hidden", "true");
    treeView.prepend(svg);

    const step = steps[stepIndex];
    const pathEdges = new Set();
    for (let index = 0; index < step.path.length - 1; index += 1) {
      pathEdges.add(`${step.path[index]}-${step.path[index + 1]}`);
    }
    const countedEdges = new Set();
    for (const id of step.counted) {
      const path = pathTo(id);
      for (let index = 0; index < path.length - 1; index += 1) {
        countedEdges.add(`${path[index]}-${path[index + 1]}`);
      }
    }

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
      const parentId = Number(child.dataset.parent.replace("sll-", ""));
      const childId = Number(child.dataset.treeNode.replace("sll-", ""));
      const parent = treeView.querySelector(`[data-tree-node="sll-${parentId}"]`);
      if (!parent) return;
      const a = parent.getBoundingClientRect();
      const b = child.getBoundingClientRect();
      const line = document.createElementNS(svg.namespaceURI, "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - originX + treeView.scrollLeft));
      line.setAttribute("y1", String(a.top + a.height / 2 - originY + treeView.scrollTop));
      line.setAttribute("x2", String(b.left + b.width / 2 - originX + treeView.scrollLeft));
      line.setAttribute("y2", String(b.top + b.height / 2 - originY + treeView.scrollTop));
      if (pathEdges.has(`${parentId}-${childId}`)) line.classList.add("is-path");
      else if (countedEdges.has(`${parentId}-${childId}`)) line.classList.add("is-completed");
      svg.append(line);
    });
  }
}