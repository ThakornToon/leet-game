import {
  actionButton,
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

const MIN_NODES = 1;
const MAX_NODES = 16;
const MIN_DEPTH = 1;
const MAX_DEPTH = 6;
const MIN_VALUE = 0;
const MAX_VALUE = 999;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เส้นทางรากถึงใบ", "Binary Tree Paths"),
    description: t(
      "เริ่มที่รากแล้วเก็บเส้นทางไว้ เมื่อถึงใบไม้ให้บันทึกเส้นทาง จากนั้นย้อนกลับไปสำรวจกิ่งอื่น",
      "DFS from the root: append values to the path, record it at a leaf, then backtrack to explore other branches.",
    ),
  });
  shell.sidebar.classList.add("btp-sidebar");

  let maxNodes = 9;
  let maxDepth = 4;
  let maxValue = 99;
  let nodes = [];
  let treeRoot = null;
  let leafCount = 0;
  let steps = [];
  let stepIndex = 0;
  let pathStrings = [];
  let expectedNormalized = [];
  let autoTimer = null;

  const tree = element("div", "tree-view btp-tree");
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

  const completedDetails = element("details", "subset-answer-history btp-completed");
  const completedSummary = element("summary");
  const completedEmpty = element("p", "btp-empty", t("ยังไม่มีเส้นทาง", "No paths yet"));
  const completedList = element("ol", "subset-answer-list");
  completedDetails.append(completedSummary, completedEmpty, completedList);
  const completedCard = element("div", "btp-panel");
  const completedLabel = element("p", "btp-panel-label", t("เส้นทางที่บันทึกแล้ว", "Recorded paths"));
  completedCard.append(completedLabel, completedDetails);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  legend.append(
    legendItem("btp-dot-current", t("โหนดปัจจุบัน", "Current node")),
    legendItem("btp-dot-path", t("เส้นทางปัจจุบัน", "Current path")),
    legendItem("btp-dot-completed", t("เส้นทางที่บันทึก", "Recorded path")),
    legendItem("btp-dot-explored", t("สำรวจเสร็จ", "Explored")),
  );

  const log = element("div", "btp-log");
  log.setAttribute("aria-label", t("บันทึกขั้น", "Step log"));

  shell.board.append(tree, stepCard, pathCard, completedCard, stats, legend, log);
  shell.main.insertBefore(shell.actions, shell.board);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const newButton = actionButton(t("ต้นไม้ใหม่", "New tree"), newTree, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  shell.actions.append(nextButton, autoButton, newButton, restartButton);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("DFS ด้วย backtracking", "DFS with backtracking"),
    t(
      "เริ่มที่รากแล้วใส่ค่าลงใน path; เมื่อถึงใบไม้ให้บันทึกเส้นทางแล้วย้อนกลับไปสำรวจสาขาอื่น",
      "Start at the root, append values to the path, record the path at a leaf, then backtrack to explore other branches.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("Complexity", "Complexity"),
    t("ความซับซ้อน", "Complexity"),
    t("DFS แต่ละโหนดถูกเยี่ยมหนึ่งครั้ง", "DFS visits each node once."),
    [
      [
        t("DFS traversal", "DFS traversal"),
        "O(n)",
        t("ทุกโหนดถูกเข้าและย้อนกลับหนึ่งครั้ง; สแตกเรียกใช้ O(h)", "Every node is entered and backtracked once; the recursion stack is O(h)."),
      ],
      [
        t("การสร้าง string เส้นทาง", "Building path strings"),
        "O(n·h)",
        t("แต่ละเส้นทางใบไม้สามารถได้สูงสุด h โหนด; output ขนาดนั้นส่งผล", "Each leaf path can have up to h nodes; output size dominates."),
      ],
      [
        t("พื้นที่", "Space"),
        "O(h)",
        t("สแตกเรียกใช้และ path ปัจจุบัน; คำตอบที่คืนเพิ่ม O(n·h)", "Recursion stack and current path; returned paths add O(n·h)."),
      ],
    ],
  );

  const answer = createAnswerCheck();

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าต้นไม้", "Tree settings"),
    t("พารามิเตอร์ต้นไม้", "Tree parameters"),
  );
  const nodesField = labelledInput(t("จำนวนโหนดสูงสุด (1–16)", "Maximum nodes (1–16)"), {
    type: "number",
    value: String(maxNodes),
    min: MIN_NODES,
    max: MAX_NODES,
    step: 1,
  });
  const depthField = labelledInput(t("ความลูงสูงสุด (1–6)", "Maximum depth (1–6)"), {
    type: "number",
    value: String(maxDepth),
    min: MIN_DEPTH,
    max: MAX_DEPTH,
    step: 1,
  });
  const valueField = labelledInput(t("ค่าสูงสุด (0–999)", "Maximum value (0–999)"), {
    type: "number",
    value: String(maxValue),
    min: MIN_VALUE,
    max: MAX_VALUE,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้เป็นขอบเขตของการสุ่ม และต้นไม้จะถูกสร้างใหม่",
      "These are bounds for randomization; a new tree is generated.",
    ),
  );
  const settingsApply = actionButton(
    t("ใช้ค่าและสุ่มต้นไม้ใหม่", "Apply and generate a new tree"),
    applySettings,
    "button-primary",
  );
  settings.append(nodesField.label, depthField.label, valueField.label, settingsHint, settingsApply);
  shell.sidebar.prepend(answer.panel);
  nodesField.input.addEventListener("input", () => nodesField.input.setCustomValidity(""));
  depthField.input.addEventListener("input", () => depthField.input.setCustomValidity(""));
  valueField.input.addEventListener("input", () => valueField.input.setCustomValidity(""));

  newTree();

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  });
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  }).observe(tree);

  let lastTreeKey = "";
  setInterval(() => {
    const key = `${tree.clientWidth}x${tree.clientHeight}`;
    if (key !== lastTreeKey) {
      lastTreeKey = key;
      render();
    }
  }, 250);

  function legendItem(className, label) {
    const item = element("span", "btp-legend-item");
    item.append(element("i", className), element("span", "", label));
    return item;
  }

  function createAnswerCheck() {
    const panel = sidePanel(
      shell.sidebar,
      t("ตรวจคำตอบ", "Check answer"),
      t("เส้นทางทั้งหมด", "All root-to-leaf paths"),
      t("ตรวจสอบหลังถึงขั้นสรุป", "Check after the final step."),
    );
    const field = element("label", "module-field", t("กรอกเส้นทางทั้งหมด (หนึ่งเส้นทางต่อบรรทัด)", "Enter all paths, one per line"));
    const textarea = document.createElement("textarea");
    textarea.className = "module-input btp-answer-input";
    textarea.rows = 6;
    textarea.placeholder = "1 → 2 → 5\n1 → 3";
    textarea.setAttribute("aria-label", t("เส้นทางทั้งหมด", "All root-to-leaf paths"));
    field.append(textarea);
    const check = actionButton(t("ตรวจคำตอบ", "Check answer"), submit, "button-primary");
    const message = element("div", "result-message", "");
    message.hidden = true;
    message.setAttribute("role", "status");
    panel.append(field, check, message);

    let solved = false;
    let ready = false;

    function setReady(value) {
      ready = value;
      if (!ready) {
        check.disabled = true;
        textarea.disabled = true;
      } else if (!solved) {
        check.disabled = false;
        textarea.disabled = false;
      }
    }

    function reset() {
      solved = false;
      ready = false;
      check.disabled = true;
      textarea.disabled = true;
      textarea.value = "";
      textarea.removeAttribute("aria-invalid");
      textarea.setCustomValidity("");
      message.hidden = true;
      message.textContent = "";
      delete message.dataset.kind;
      clearFeedback(shell);
    }

    function submit() {
      if (!ready || solved) return;
      const user = normalizeAnswer(textarea.value);
      if (user.length === 0) {
        message.hidden = false;
        message.dataset.kind = "error";
        message.textContent = t("กรอกเส้นทางอย่างน้อยหนึ่งเส้นทางก่อนตรวจ", "Enter at least one path before checking.");
        textarea.setAttribute("aria-invalid", "true");
        setStatus(shell, t("กรอกเส้นทางก่อนตรวจ", "Enter the paths before checking."), "error");
        return;
      }
      const expectedSorted = [...expectedNormalized].sort();
      const userSorted = [...user].sort();
      if (user.length === expectedSorted.length && userSorted.every((value, index) => value === expectedSorted[index])) {
        solved = true;
        check.disabled = true;
        textarea.disabled = true;
        textarea.removeAttribute("aria-invalid");
        textarea.setCustomValidity("");
        message.hidden = false;
        message.dataset.kind = "success";
        message.textContent = t(`ถูกต้อง! พบเส้นทางทั้งหมด ${leafCount} เส้นทาง`, `Correct! All ${leafCount} paths found.`);
        showFeedback(shell, "success", message.textContent);
        setStatus(shell, message.textContent, "success");
        return;
      }
      const diff = multisetDiff(expectedNormalized, user);
      const parts = [];
      if (diff.missing.length) {
        parts.push(t(`ขาด ${diff.missing.length}: ${diff.missing.slice(0, 3).join(" | ")}`, `Missing ${diff.missing.length}: ${diff.missing.slice(0, 3).join(" | ")}`));
      }
      if (diff.extra.length) {
        parts.push(t(`เกิน ${diff.extra.length}: ${diff.extra.slice(0, 3).join(" | ")}`, `Extra ${diff.extra.length}: ${diff.extra.slice(0, 3).join(" | ")}`));
      }
      message.hidden = false;
      message.dataset.kind = "error";
      message.textContent = `${t("ยังไม่ถูก", "Not yet")} — ${parts.join(" · ")}`;
      textarea.setAttribute("aria-invalid", "true");
      setStatus(shell, message.textContent, "error");
    }

    textarea.addEventListener("input", () => {
      if (solved) return;
      textarea.setCustomValidity("");
      textarea.removeAttribute("aria-invalid");
      message.hidden = true;
      message.textContent = "";
      delete message.dataset.kind;
    });

    return { panel, input: textarea, check, message, reset, setReady };
  }

  function applySettings() {
    const nextMaxNodes = nodesField.input.valueAsNumber;
    const nextMaxDepth = depthField.input.valueAsNumber;
    const nextMaxValue = valueField.input.valueAsNumber;
    const valid =
      Number.isInteger(nextMaxNodes) &&
      nextMaxNodes >= MIN_NODES &&
      nextMaxNodes <= MAX_NODES &&
      Number.isInteger(nextMaxDepth) &&
      nextMaxDepth >= MIN_DEPTH &&
      nextMaxDepth <= MAX_DEPTH &&
      Number.isInteger(nextMaxValue) &&
      nextMaxValue >= MIN_VALUE &&
      nextMaxValue <= MAX_VALUE;

    nodesField.input.setCustomValidity(
      valid ? "" : t(`จำนวนโหนดต้องเป็นจำนวนเต็ม ${MIN_NODES}–${MAX_NODES}`, `Nodes must be an integer from ${MIN_NODES} to ${MAX_NODES}.`),
    );
    depthField.input.setCustomValidity(
      valid ? "" : t(`ความลึกต้องเป็นจำนวนเต็ม ${MIN_DEPTH}–${MAX_DEPTH}`, `Depth must be an integer from ${MIN_DEPTH} to ${MAX_DEPTH}.`),
    );
    valueField.input.setCustomValidity(
      valid ? "" : t(`ค่าต้องเป็นจำนวนเต็ม ${MIN_VALUE}–${MAX_VALUE}`, `Values must be integers from ${MIN_VALUE} to ${MAX_VALUE}.`),
    );
    if (!nodesField.input.reportValidity() || !depthField.input.reportValidity() || !valueField.input.reportValidity()) return;

    maxNodes = nextMaxNodes;
    maxDepth = nextMaxDepth;
    maxValue = nextMaxValue;
    newTree();
  }

  function newTree() {
    stopAuto();
    const count = randomInteger(Math.min(3, maxNodes), maxNodes);
    nodes = buildRandomTree(count, maxDepth, maxValue);
    treeRoot = nodes[0];
    leafCount = countLeaves(treeRoot);
    pathStrings = collectLeafPaths(treeRoot).map(formatPath);
    expectedNormalized = pathStrings.map(normalizeArrow).sort();
    steps = buildSteps();
    stepIndex = 0;
    clearFeedback(shell);
    answer.reset();
    answer.setReady(false);
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    answer.reset();
    answer.setReady(false);
    render();
  }

  function nextStep() {
    stopAuto();
    advance();
  }

  function advance() {
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function toggleAuto() {
    if (stepIndex >= steps.length - 1) return;
    if (autoTimer) {
      stopAuto();
      setStatus(
        shell,
        t(`หยุดชั่วคราวที่ขั้น ${stepIndex + 1} / ${steps.length}`, `Paused at step ${stepIndex + 1} / ${steps.length}`),
      );
      return;
    }
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        return;
      }
      advance();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, 1400);
    setAutoLabel();
    setStatus(shell, t("กำลังเล่นอัตโนมัติ...", "Auto-playing..."));
  }

  function stopAuto() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    setAutoLabel();
  }

  function setAutoLabel() {
    autoButton.textContent = autoTimer ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const step = steps[stepIndex];
    const copy = stepCopy(step);
    kicker.textContent = `${copy.kicker} · ${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length}`;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = [
      `path = [${step.path.map((id) => nodes[id].value).join(", ") || "—"}]`,
      `recorded = ${step.completed.length}/${leafCount}`,
      `explored = ${step.explored.length}/${nodes.length}`,
      ...(step.current == null ? [] : [`current = ${nodes[step.current].value} (depth ${nodes[step.current].depth})`]),
    ].join("\n");

    const current = step.current;
    const pathSet = new Set(step.path);
    const completedSet = new Set(step.completed.flat());
    const exploredSet = new Set(step.explored);
    const entries = [];
    const queue = [{ node: treeRoot, depth: 0 }];
    while (queue.length) {
      const item = queue.shift();
      entries.push(item);
      if (item.node.left) queue.push({ node: item.node.left, depth: item.depth + 1 });
      if (item.node.right) queue.push({ node: item.node.right, depth: item.depth + 1 });
    }
    const maxTreeDepth = Math.max(0, ...entries.map((entry) => entry.depth));
    const padX = 24;
    const padY = 24;
    const available = Math.min(760, (tree.clientWidth || window.innerWidth - 40) - padX * 2);
    const leafSlots = Math.max(1, countLeaves(treeRoot));
    let nodeSize = 56;
    let gapX = 24;
    const treeWidth = (size, gap) => leafSlots * size + (leafSlots - 1) * gap;
    while (nodeSize > 30 && treeWidth(nodeSize, gapX) > available) nodeSize -= 2;
    while (gapX > 8 && treeWidth(nodeSize, gapX) > available) gapX -= 2;
    if (treeWidth(nodeSize, gapX) > available) {
      nodeSize = Math.max(24, Math.floor((available - (leafSlots - 1) * 4) / leafSlots));
      gapX = 4;
    }
    const gapY = maxTreeDepth > 4 ? 32 : 44;
    const layout = buildTreeLayout(entries, treeRoot, nodeSize, gapX, gapY, available, padX, padY);
    tree.style.setProperty("--btp-node-size", `${nodeSize}px`);
    tree.style.width = "100%";
    tree.style.height = `${layout.height + 2}px`;
    tree.style.position = "relative";
    tree.style.display = "block";
    tree.scrollLeft = 0;
    tree.scrollTop = 0;

    tree.replaceChildren(
      ...entries.map((entry) => {
        const isLeaf = !entry.node.left && !entry.node.right;
        const classes = nodeClasses(entry.node.id, current, pathSet, completedSet, exploredSet, step.recorded);
        const nodeEl = element("span", isLeaf ? `${classes} is-leaf` : classes, String(entry.node.value));
        nodeEl.dataset.treeNode = `btp-${entry.node.id}`;
        if (entry.node.parentId !== null) nodeEl.dataset.parent = `btp-${entry.node.parentId}`;
        if (isLeaf && completedSet.has(entry.node.id)) {
          const check = element("span", "btp-node-check", "✓");
          check.setAttribute("aria-hidden", "true");
          nodeEl.append(check);
        }
        const x = layout.positions.get(entry.node.id);
        const y = padY + entry.depth * (nodeSize + gapY) + nodeSize / 2;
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
        ? step.path.map((id) => element("span", "traversal-sequence-chip", String(nodes[id].value)))
        : [element("span", "traversal-sequence-chip", "—")]),
    );

    completedSummary.textContent = t(
      `ดูเส้นทางที่บันทึกแล้ว (${step.completed.length}/${leafCount})`,
      `Recorded paths (${step.completed.length}/${leafCount})`,
    );
    completedEmpty.hidden = step.completed.length > 0;
    completedList.hidden = step.completed.length === 0;
    completedList.replaceChildren(
      ...step.completed.map((ids) => element("li", "subset-answer-item", formatPath(ids))),
    );
    completedDetails.open = step.completed.length > 0;

    stats.replaceChildren(
      statChip(t("ระดับปัจจุบัน", "Current depth"), step.current == null ? "—" : nodes[step.current].depth, step.kind === "done" ? "" : "is-current"),
      statChip(t("ความยาว path", "Path length"), step.path.length),
      statChip(t("เส้นทางที่บันทึก", "Recorded paths"), `${step.completed.length}/${leafCount}`),
      statChip(t("สำรวจแล้ว", "Explored"), `${step.explored.length}/${nodes.length}`),
      statChip(t("ใบไม้ทั้งหมด", "Leaves"), leafCount),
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
    stepCard.dataset.current = step.current == null ? "" : String(step.current);
    stepCard.dataset.from = step.from == null ? "" : String(step.from);
    stepCard.dataset.recorded = step.recorded == null ? "" : String(step.recorded);
    stepCard.dataset.path = JSON.stringify(step.path);
    stepCard.dataset.completed = JSON.stringify(step.completed);
    stepCard.dataset.explored = JSON.stringify(step.explored);

    nextButton.disabled = step.kind === "done";
    autoButton.disabled = step.kind === "done";
    answer.setReady(step.kind === "done");
    if (step.kind === "done") {
      showFeedback(
        shell,
        "success",
        t(`พบทั้งหมด ${leafCount} เส้นทาง — ตรวจคำตอบได้เลย`, `Found all ${leafCount} paths — you can check your answer.`),
      );
      setStatus(shell, t(`สำรวจครบทุกใบ · ${leafCount} เส้นทาง`, `All leaves explored · ${leafCount} paths`), "success");
    } else {
      clearFeedback(shell);
      setStatus(shell, statusFor(step));
    }
    drawConnections();
  }

  function drawConnections() {
    tree.querySelector(".tree-connections")?.remove();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tree-connections");
    svg.setAttribute("aria-hidden", "true");
    tree.prepend(svg);
    const bounds = tree.getBoundingClientRect();
    const originX = bounds.left + tree.clientLeft;
    const originY = bounds.top + tree.clientTop;
    const width = tree.clientWidth;
    const height = tree.clientHeight;
    svg.style.width = `${width}px`;
    svg.style.height = `${height}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "none");

    const step = steps[stepIndex];
    const pathEdges = new Set();
    for (let index = 0; index < step.path.length - 1; index += 1) {
      pathEdges.add(`btp-${step.path[index]}-btp-${step.path[index + 1]}`);
    }
    const completedEdges = new Set();
    step.completed.forEach((ids) => {
      for (let index = 0; index < ids.length - 1; index += 1) {
        completedEdges.add(`btp-${ids[index]}-btp-${ids[index + 1]}`);
      }
    });

    const nodes = [...tree.querySelectorAll(".tree-node")];
    nodes.forEach((child) => {
      if (!child.dataset.parent) return;
      const parent = tree.querySelector(`[data-tree-node="${child.dataset.parent}"]`);
      if (!parent) return;
      const a = parent.getBoundingClientRect();
      const b = child.getBoundingClientRect();
      const line = document.createElementNS(svg.namespaceURI, "line");
      line.setAttribute("x1", String(a.left + a.width / 2 - originX + tree.scrollLeft));
      line.setAttribute("y1", String(a.top + a.height / 2 - originY + tree.scrollTop));
      line.setAttribute("x2", String(b.left + b.width / 2 - originX + tree.scrollLeft));
      line.setAttribute("y2", String(b.top + b.height / 2 - originY + tree.scrollTop));
      const edgeKey = `${child.dataset.parent}-${child.dataset.treeNode}`;
      if (pathEdges.has(edgeKey)) line.classList.add("is-path");
      else if (completedEdges.has(edgeKey)) line.classList.add("is-completed");
      svg.append(line);
    });
  }

  function nodeClasses(id, current, pathSet, completedSet, exploredSet, recorded) {
    let className = "tree-node";
    if (id === recorded) className += " is-completed";
    else if (id === current) className += " is-current";
    else if (pathSet.has(id)) className += " is-path";
    else if (completedSet.has(id)) className += " is-completed";
    else if (exploredSet.has(id)) className += " is-explored";
    return className;
  }

  function buildTreeLayout(entries, root, nodeSize, gapX, gapY, available, padX, padY) {
    // Annotate each node with its inclusive leaf range; parents are then centered
    // over the span of their descendant leaves, so unbalanced trees stay aligned.
    const leaves = [];
    const visit = (node) => {
      if (!node.left && !node.right) {
        node.leafIndex = leaves.length;
        leaves.push(node);
        return;
      }
      if (node.left) visit(node.left);
      if (node.right) visit(node.right);
    };
    visit(root);

    const assignRange = (node) => {
      if (!node.left && !node.right) {
        node.firstLeaf = node.leafIndex;
        node.lastLeaf = node.leafIndex;
        return;
      }
      if (node.left) assignRange(node.left);
      if (node.right) assignRange(node.right);
      if (node.left && node.right) {
        node.firstLeaf = Math.min(node.left.firstLeaf, node.right.firstLeaf);
        node.lastLeaf = Math.max(node.left.lastLeaf, node.right.lastLeaf);
      } else if (node.left) {
        node.firstLeaf = node.left.firstLeaf;
        node.lastLeaf = node.left.lastLeaf;
      } else if (node.right) {
        node.firstLeaf = node.right.firstLeaf;
        node.lastLeaf = node.right.lastLeaf;
      }
    };
    assignRange(root);

    const contentWidth = nodeSize + (leaves.length - 1) * (nodeSize + gapX);
    const offsetX = Math.max(0, (available - contentWidth) / 2);
    const positions = new Map();
    const place = (node) => {
      const x = padX + offsetX + nodeSize / 2 + ((node.firstLeaf + node.lastLeaf) / 2) * (nodeSize + gapX);
      positions.set(node.id, x);
      if (node.left) place(node.left);
      if (node.right) place(node.right);
    };
    place(root);

    const maxDepth = Math.max(0, ...entries.map((entry) => entry.depth));
    const contentHeight = maxDepth * (nodeSize + gapY) + nodeSize;
    return { positions, height: padY * 2 + contentHeight };
  }

  function statChip(label, value, modifier = "") {
    const chip = element("div", `stat-chip ${modifier}`.trim());
    chip.append(document.createTextNode(`${label} `), element("strong", "", String(value)));
    return chip;
  }

  function stepCopy(step) {
    const value = step.current == null ? null : nodes[step.current].value;
    const fromValue = step.from == null ? null : nodes[step.from].value;
    const pathText = formatPath(step.path);
    switch (step.kind) {
      case "intro":
        return {
          kicker: t("เริ่มต้น", "Start"),
          title: t("เริ่มที่ราก", "Start at the root"),
          body: t(`เริ่มที่ root · path = ${pathText}`, `Start at the root · path = ${pathText}`),
        };
      case "enter":
        return {
          kicker: t("เข้าโหนด", "Enter node"),
          title: t(`เข้าโหนด ${value}`, `Enter node ${value}`),
          body: t("ใส่ค่าลงใน path แล้วเดินต่อไป", "Append the value to the path and continue."),
        };
      case "record":
        return {
          kicker: t("บันทึก", "Record"),
          title: t(`บันทึกเส้นทาง ${pathText}`, `Record path ${pathText}`),
          body: t(`${value} เป็นใบไม้ บันทึก path แล้วจะย้อนกลับ`, `${value} is a leaf; record the path, then backtrack.`),
        };
      case "backtrack":
        return {
          kicker: t("ย้อนกลับ", "Backtrack"),
          title: t(`ย้อนกลับจาก ${fromValue}`, `Backtrack from ${fromValue}`),
          body: t(`ตัด ${fromValue} ออกจาก path และไปสาขาอื่น`, `Remove ${fromValue} from the path and continue with another branch.`),
        };
      case "done":
        return {
          kicker: t("สรุป", "Done"),
          title: t("สำรวจครบทุกใบ", "All leaves explored"),
          body: t(`พบทั้งหมด ${step.completed.length}/${leafCount} เส้นทาง ไม่เหลือสาขา`, `Found all ${step.completed.length}/${leafCount} paths; no branches left.`),
        };
      default:
        return { kicker: t("ขั้น", "Step"), title: "", body: "" };
    }
  }

  function statusFor(step) {
    const pathText = formatPath(step.path);
    switch (step.kind) {
      case "intro":
        return t(`เริ่มที่ root · path = ${pathText}`, `Start at root · path = ${pathText}`);
      case "enter":
        return t(`เข้าโหนด ${nodes[step.current].value} · path = ${pathText}`, `Enter ${nodes[step.current].value} · path = ${pathText}`);
      case "record":
        return t(`บันทึก ${pathText} (${step.completed.length}/${leafCount})`, `Recorded ${pathText} (${step.completed.length}/${leafCount})`);
      case "backtrack":
        return t(`ย้อนกลับจาก ${nodes[step.from].value} · path = ${pathText}`, `Backtrack from ${nodes[step.from].value} · path = ${pathText}`);
      case "done":
        return t(`สำรวจครบทุกใบ · ${step.completed.length}/${leafCount} เส้นทาง`, `All leaves explored · ${step.completed.length}/${leafCount} paths`);
      default:
        return "";
    }
  }

  function logText(step) {
    switch (step.kind) {
      case "intro":
        return t("เริ่มที่ราก", "Start at root");
      case "enter":
        return t("เข้าโหนด", "Enter") + ` ${nodes[step.current].value}`;
      case "record":
        return t("บันทึกเส้นทาง", "Record path") + ` ${formatPath(step.path)}`;
      case "backtrack":
        return t("ย้อนกลับจาก", "Backtrack from") + ` ${nodes[step.from].value}`;
      case "done":
        return t("สรุป", "Done") + ` (${step.completed.length}/${leafCount})`;
      default:
        return "";
    }
  }

  function buildSteps() {
    const result = [];
    const path = [treeRoot.id];
    const completed = [];
    const explored = [];
    const snapshot = (kind, current, from, recorded, action, note) =>
      result.push({
        kind,
        current,
        from,
        recorded,
        path: [...path],
        completed: completed.map((ids) => [...ids]),
        explored: [...explored],
        action,
        note,
      });

    snapshot("intro", treeRoot.id, null, null, "start", t("เริ่มที่ราก", "Start at the root"));

    if (!treeRoot.left && !treeRoot.right) {
      completed.push([...path]);
      snapshot("record", treeRoot.id, null, treeRoot.id, "record", t("บันทึกเส้นทาง", "Record path"));
      explored.push(treeRoot.id);
      result.push({
        kind: "done",
        current: null,
        from: null,
        recorded: null,
        path: [],
        completed: completed.map((ids) => [...ids]),
        explored: [...explored],
        action: "done",
        note: t("สำรวจครบทุกใบ", "All leaves explored"),
      });
      return result;
    }

    const finishNode = (node) => {
      stack.pop();
      path.pop();
      explored.push(node.id);
      if (stack.length === 0) {
        result.push({
          kind: "done",
          current: null,
          from: null,
          recorded: null,
          path: [],
          completed: completed.map((ids) => [...ids]),
          explored: [...explored],
          action: "done",
          note: t("สำรวจครบทุกใบ", "All leaves explored"),
        });
      } else {
        snapshot("backtrack", stack[stack.length - 1].id, node.id, null, "backtrack", t("ย้อนกลับ", "Backtrack"));
      }
    };

    const enterChild = (childId) => {
      path.push(childId);
      snapshot("enter", childId, null, null, "enter", t("เข้าโหนด", "Enter node"));
      const child = nodes[childId];
      if (!child.left && !child.right) {
        completed.push([...path]);
        snapshot("record", child.id, null, child.id, "record", t("บันทึกเส้นทาง", "Record path"));
      }
    };

    const stack = [{ id: treeRoot.id, phase: "left" }];
    while (stack.length) {
      const task = stack[stack.length - 1];
      const node = nodes[task.id];
      if (task.phase === "left") {
        if (node.left) {
          enterChild(node.left.id);
          task.phase = "right";
          stack.push({ id: node.left.id, phase: "left" });
        } else {
          task.phase = "right";
        }
      } else if (task.phase === "right") {
        if (node.right) {
          enterChild(node.right.id);
          task.phase = "done";
          stack.push({ id: node.right.id, phase: "left" });
        } else {
          finishNode(node);
        }
      } else {
        finishNode(node);
      }
    }
    return result;
  }

  function buildRandomTree(count, depthLimit, valueLimit) {
    const built = [];
    let nextId = 1;
    const rootNode = {
      id: 0,
      value: randomInteger(MIN_VALUE, valueLimit),
      left: null,
      right: null,
      parentId: null,
      depth: 0,
    };
    built.push(rootNode);
    const open = [rootNode];

    while (built.length < count) {
      const available = open.filter((node) => node.depth < depthLimit && (!node.left || !node.right));
      if (available.length === 0) break;
      const parent = available[randomInteger(0, available.length - 1)];
      const sides = [];
      if (!parent.left) sides.push("left");
      if (!parent.right) sides.push("right");
      const side = sides[randomInteger(0, sides.length - 1)];
      const child = {
        id: nextId,
        value: randomInteger(MIN_VALUE, valueLimit),
        left: null,
        right: null,
        parentId: parent.id,
        depth: parent.depth + 1,
      };
      nextId += 1;
      parent[side] = child;
      built.push(child);
      open.push(child);
    }
    return built;
  }

  function countLeaves(node) {
    if (!node) return 0;
    if (!node.left && !node.right) return 1;
    return countLeaves(node.left) + countLeaves(node.right);
  }

  function collectLeafPaths(node, prefix = []) {
    if (!node) return [];
    const path = [...prefix, node.id];
    if (!node.left && !node.right) return [path];
    return [...collectLeafPaths(node.left, path), ...collectLeafPaths(node.right, path)];
  }

  function formatPath(ids) {
    return ids.map((id) => nodes[id].value).join(" → ");
  }

  function normalizeArrow(value) {
    return value.replace(/\s*→\s*/g, "->").replace(/\s*⇒\s*/g, "->").replace(/\s*->\s*/g, "->");
  }

  function normalizeAnswer(text) {
    return text
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/\s*→\s*/g, "->").replace(/\s*⇒\s*/g, "->").replace(/\s*->\s*/g, "->"))
      .filter(Boolean)
      .sort();
  }

  function multisetDiff(expected, actual) {
    const counts = new Map();
    for (const value of expected) counts.set(value, (counts.get(value) || 0) + 1);
    const missing = [];
    const extra = [];
    for (const value of actual) {
      const remaining = counts.get(value) || 0;
      if (remaining > 0) counts.set(value, remaining - 1);
      else extra.push(value);
    }
    for (const [value, count] of counts) {
      for (let index = 0; index < count; index += 1) missing.push(value);
    }
    return { missing, extra };
  }
}
