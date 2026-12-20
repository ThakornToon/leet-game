import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_NODES = 3;
const MAX_NODES_CAP = 10;
const MAX_VALUE_CAP = 99;
const MAX_K_CAP = 10;
const MAX_LEVELS = 4;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ค่าอันดับ k ใน BST", "Kth Smallest Element in a BST"),
    description: t(
      "สุ่ม BST แล้วเดินแบบ inorder ทีละขั้น นับโหนดที่เข้าเมื่อถึง k เพื่อหาค่าที่น้อยอันดับ k",
      "Randomize a BST and walk the inorder traversal one step at a time, counting nodes until the kth smallest is found.",
    ),
  });

  let maxNodes = 7;
  let maxValue = 99;
  let maxK = 5;
  let nodes = [];
  let rootIndex = 0;
  let parents = [];
  let k = 1;
  let inorder = [];
  let answerIdx = 0;
  let answerVal = 0;
  let steps = [];
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const stepCard = element("section", "kth-step-card");
  const kicker = element("p", "kth-kicker");
  const title = element("h3", "");
  const body = element("p", "kth-body");
  const math = element("p", "kth-math");
  stepCard.append(kicker, title, body, math);

  const treeCard = element("section", "kth-card");
  const treeHead = element("div", "kth-card-head");
  const treeTitle = element("p", "kth-card-title", t("ต้นไม้ BST", "Binary Search Tree"));
  const treeMeta = element("span", "kth-card-meta", "");
  treeHead.append(treeTitle, treeMeta);
  const tree = element("div", "tree-view");
  const readout = element("div", "min-stack-readout");
  treeCard.append(treeHead, tree, readout);

  const grid = element("div", "kth-grid");

  const trailCard = element("section", "kth-card");
  const trailHead = element("div", "kth-card-head");
  trailHead.append(
    element("p", "kth-card-title", t("ลำดับ inorder", "Inorder trail")),
    element("span", "kth-card-meta", t("จากน้อยไปมาก", "Smallest to largest")),
  );
  const trailChips = element("div", "kth-bars");
  const trailCaption = element(
    "p",
    "kth-heap-caption",
    t("ค่าที่เดินผ่านจะถูกบันทึกที่นี้ตามลำดับ", "Visited values are recorded here in order."),
  );
  trailCard.append(trailHead, trailChips, trailCaption);

  const statusCard = element("section", "kth-card");
  const statusHead = element("div", "kth-card-head");
  statusHead.append(
    element("p", "kth-card-title", t("สถานะ", "Status")),
    element("span", "kth-card-meta", t("ปัจจุบัน", "Current")),
  );
  const pathLabel = element(
    "p",
    "kth-heap-label",
    t("เส้นทางจากรากถึงโหนดปัจจุบัน", "Path from root to current node"),
  );
  const pathChips = element("div", "kth-bars");
  const answerLabel = element("p", "kth-heap-label", t("คำตอบ", "Answer"));
  const answerChip = element("div", "stat-chip answer-chip", t("—", "—"));
  statusCard.append(statusHead, pathLabel, pathChips, answerLabel, answerChip);

  grid.append(trailCard, statusCard);

  const log = element("div", "kth-log");
  log.setAttribute("aria-label", t("ลำดับขั้นล่าสุด", "Recent steps"));

  shell.board.append(stepCard, treeCard, grid, log);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const newParamsButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  shell.actions.append(nextButton, autoButton, restartButton, newParamsButton);

  const idea = sidePanel(
    shell.sidebar,
    t("หลักการ", "The idea"),
    t("Inorder ของ BST", "Inorder of a BST"),
    t(
      "เดินซ้าย → ราก → ขวา จะได้ค่าจากน้อยไปมาก นับทุกโหนดที่เข้าเมื่อถึง k ก็คือคำตอบ",
      "Traversing left → root → right yields values in ascending order. Count every visited node; the kth one is the answer.",
    ),
  );
  idea.append(
    element(
      "ol",
      "module-side-description",
      t(
        "1. ไปทางซ้ายต่อจนไม่มีลูกซ้าย · 2. บันทึกค่ารากและนับ · 3. ไปที่กิ่งขวา แล้วทำซ้ำ",
        "1. Go left until there is no left child · 2. Record the root and count it · 3. Go to the right subtree and repeat.",
      ),
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ต้นทุนของการเดิน inorder", "Cost of inorder traversal"),
    t("เดินครบทุกโหนดเพื่อหาค่าที่ k หรือไม่", "Whether you need to visit every node to find the kth value."),
    [
      [
        t("Inorder ครบ n โหนด", "Inorder of n nodes"),
        t("O(n)", "O(n)"),
        t("ต้องเดินผ่านทุกโหนด", "Visits every node"),
      ],
      [
        t("สแต็ก / การเรียกซ้ำ", "Stack / recursion"),
        t("O(h)", "O(h)"),
        t("h คือความสูงของต้นไม้", "h is the tree height"),
      ],
      [
        t("เรียงค่าทั้งหมดแล้วเลือก", "Sort all, then pick"),
        t("O(n log n)", "O(n log n)"),
        t("ใช้เมื่อต้องการลำดับทั้งหมด", "Useful when the full order is needed"),
      ],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนโหนดสูงสุด", "Maximum nodes"),
    min: MIN_NODES,
    max: MAX_NODES_CAP,
    initial: maxNodes,
    onApply: (next) => {
      maxNodes = next;
      newRound();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่าโหนดสูงสุด", "Maximum node value"),
    min: MIN_NODES,
    max: MAX_VALUE_CAP,
    initial: maxValue,
    onApply: (next) => {
      maxValue = next;
      newRound();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่า k สูงสุด", "Maximum k"),
    min: 1,
    max: MAX_K_CAP,
    initial: maxK,
    onApply: (next) => {
      maxK = next;
      newRound();
    },
  });

  function newRound() {
    stopAuto();
    const count = Math.min(randomInteger(MIN_NODES, maxNodes), maxValue);
    const sorted = sampleSorted(count, maxValue);
    let built = buildBst(sorted, true);
    let attempts = 0;
    while (treeDepth(built.nodes, built.root) > MAX_LEVELS && attempts < 100) {
      built = buildBst(sorted, true);
      attempts += 1;
    }
    if (treeDepth(built.nodes, built.root) > MAX_LEVELS) {
      built = buildBst(sorted, false);
    }
    nodes = built.nodes;
    rootIndex = built.root;
    k = randomInteger(1, Math.min(maxK, nodes.length));
    inorder = [];
    (function walk(index) {
      if (index === null) return;
      walk(nodes[index].left);
      inorder.push(index);
      walk(nodes[index].right);
    })(rootIndex);
    answerIdx = inorder[k - 1];
    answerVal = nodes[answerIdx].val;

    parents = new Array(nodes.length).fill(null);
    (function markParents(index) {
      if (index === null) return;
      if (nodes[index].left !== null) {
        parents[nodes[index].left] = index;
        markParents(nodes[index].left);
      }
      if (nodes[index].right !== null) {
        parents[nodes[index].right] = index;
        markParents(nodes[index].right);
      }
    })(rootIndex);

    steps = buildSteps();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t(
        `ต้นไม้ใหม่ ${nodes.length} โหนด · k = ${k}`,
        `New tree with ${nodes.length} nodes · k = ${k}`,
      ),
    );
  }

  function sampleSorted(count, maxValue) {
    const pool = Array.from({ length: maxValue }, (_, index) => index + 1);
    for (let index = 0; index < count; index += 1) {
      const swapIndex = index + randomInteger(0, pool.length - 1 - index);
      [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
    }
    return pool.slice(0, count).sort((first, second) => first - second);
  }

  function buildBst(sorted, jitter) {
    const built = [];
    let nextId = 0;
    function build(lo, hi) {
      if (lo > hi) return null;
      const mid = lo + Math.floor((hi - lo) / 2);
      const index = jitter
        ? Math.min(hi, Math.max(lo, mid + randomInteger(-1, 1)))
        : mid;
      const id = nextId;
      nextId += 1;
      built[id] = { val: sorted[index], left: null, right: null };
      built[id].left = build(lo, index - 1);
      built[id].right = build(index + 1, hi);
      return id;
    }
    const treeRoot = build(0, sorted.length - 1);
    return { nodes: built, root: treeRoot };
  }

  function buildSteps() {
    const result = [{ kind: "intro", current: rootIndex, visited: [], path: pathTo(rootIndex) }];
    inorder.forEach((index, position) => {
      result.push({
        kind: "visit",
        current: index,
        visited: inorder.slice(0, position + 1),
        path: pathTo(index),
      });
    });
    result.push({ kind: "done", current: null, visited: inorder, path: [] });
    return result;
  }

  function pathTo(target) {
    const path = [];
    let cursor = target;
    while (cursor !== null) {
      path.unshift(cursor);
      cursor = parents[cursor];
    }
    return path;
  }

  function treeDepth(nodesRef, index) {
    if (index === null || index === undefined) return 0;
    return 1 + Math.max(treeDepth(nodesRef, nodesRef[index].left), treeDepth(nodesRef, nodesRef[index].right));
  }

  function stat(label, value) {
    const wrap = element("div", "min-stack-stat");
    wrap.append(element("span", "min-stack-stat-label", label), element("strong", "min-stack-stat-value", value));
    return wrap;
  }

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    const copy = stepCopy(step);
    kicker.textContent = t(`ขั้น ${stepIndex + 1} / ${total}`, `Step ${stepIndex + 1} / ${total}`);
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;

    renderTree(step);
    renderTrail(step);
    renderStatus(step);
    renderLog();

    readout.replaceChildren(
      stat(t("จำนวนโหนด", "Nodes"), String(nodes.length)),
      stat(t("ค่า k", "k"), String(k)),
      stat(t("เดินผ่าน", "Visited"), `${step.visited.length} / ${nodes.length}`),
    );

    treeMeta.textContent = t(`k = ${k} · ${nodes.length} โหนด`, `k = ${k} · ${nodes.length} nodes`);
    nextButton.disabled = stepIndex === total - 1;
    nextButton.textContent = stepIndex === total - 1
      ? t("อยู่ที่ขั้นสุดท้าย", "At the last step")
      : t("ถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function renderTree(step) {
    const levels = [];
    const queue = [{ index: rootIndex, level: 0, pos: 0 }];
    while (queue.length) {
      const { index, level, pos } = queue.shift();
      if (!levels[level]) levels[level] = new Array(2 ** level).fill(null);
      levels[level][pos] = index;
      const node = nodes[index];
      if (node.left !== null) queue.push({ index: node.left, level: level + 1, pos: pos * 2 });
      if (node.right !== null) queue.push({ index: node.right, level: level + 1, pos: pos * 2 + 1 });
    }

    tree.replaceChildren(
      ...levels.map((levelNodes, levelIndex) => {
        const row = element("div", "tree-level tree-grid-row");
        row.style.setProperty("--tree-columns", String(2 ** levelIndex));
        levelNodes.forEach((index) => {
          if (index === null) {
            row.append(element("span", "tree-node tree-placeholder", "·"));
            return;
          }
          const nodeEl = element("span", "tree-node", String(nodes[index].val));
          nodeEl.setAttribute("data-tree-node", String(index));
          if (parents[index] !== null) nodeEl.setAttribute("data-parent", String(parents[index]));
          if (step.current === index) nodeEl.classList.add("is-selected");
          if (index === answerIdx && step.visited.includes(index)) {
            nodeEl.classList.add("is-next");
          }
          row.append(nodeEl);
        });
        return row;
      }),
    );
  }

  function renderTrail(step) {
    if (step.visited.length === 0) {
      trailChips.replaceChildren(element("span", "kth-heap-empty", t("ยังไม่มีค่า", "No values yet")));
      return;
    }
    trailChips.replaceChildren(
      ...step.visited.map((index) => {
        const classes = ["stat-chip"];
        if (index === step.current) classes.push("is-current");
        if (index === answerIdx && step.visited.includes(index)) {
          classes.push("is-answer");
        }
        return element("span", classes.join(" "), String(nodes[index].val));
      }),
    );
  }

  function renderStatus(step) {
    if (step.path.length === 0) {
      pathChips.replaceChildren(element("span", "kth-heap-empty", "—"));
    } else {
      pathChips.replaceChildren(
        ...step.path.map((index) => {
          const classes = ["stat-chip"];
          if (index === step.current && step.current !== null) classes.push("is-current");
          if (index === answerIdx && step.visited.includes(index)) {
            classes.push("is-answer");
          }
          return element("span", classes.join(" "), String(nodes[index].val));
        }),
      );
    }
    const found = step.kind === "done" || step.visited.includes(answerIdx);
    answerChip.className = found ? "stat-chip answer-chip is-answer" : "stat-chip answer-chip";
    answerChip.textContent = found
      ? t(`คำตอบ: ${answerVal}`, `Answer: ${answerVal}`)
      : t("คำตอบ: —", "Answer: —");
  }

  function renderLog() {
    log.replaceChildren(
      ...steps.slice(0, stepIndex + 1).map((step, index) => {
        const item = element("div", `kth-log-item${index === stepIndex ? " is-current" : ""}`);
        item.append(
          element("span", "kth-log-index", String(index + 1)),
          element("span", "", logMessage(step)),
        );
        return item;
      }),
    );
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        title: t("เริ่มเดิน inorder", "Start the inorder traversal"),
        body: t(
          `BST มี ${nodes.length} โหนด และ k = ${k} ให้หาค่าที่น้อยอันดับ ${k} โดยเดินซ้าย → ราก → ขวา`,
          `The BST has ${nodes.length} nodes and k = ${k}. Find the kth smallest by traversing left → root → right.`,
        ),
        math: t(
          `inorder: ซ้าย → ราก → ขวา\nโหนด ${nodes.length} · k = ${k}`,
          `inorder: left → root → right\nnodes ${nodes.length} · k = ${k}`,
        ),
      };
    }

    if (step.kind === "visit") {
      const value = nodes[step.current].val;
      const rank = step.visited.length;
      if (rank < k) {
        return {
          title: t(`เข้าโหนด ${value} · ลำดับที่ ${rank}`, `Visit node ${value} · position ${rank}`),
          body: t(
            `บันทึก ${value} เป็นค่าที่ ${rank} ยังเหลืออีก ${k - rank} ค่า`,
            `Record ${value} as position ${rank}; ${k - rank} more to go.`,
          ),
          math: t(
            `inorder = [${step.visited.map((index) => nodes[index].val).join(", ")}]\nพบถึง ${rank}/${k}`,
            `inorder = [${step.visited.map((index) => nodes[index].val).join(", ")}]\nposition ${rank}/${k}`,
          ),
        };
      }
      return {
        title: t(`เข้าโหนด ${value} · ถึงลำดับที่ ${k}`, `Visit node ${value} · position ${k}`),
        body: t(
          `นี่คือค่าที่น้อยอันดับ ${k} คือ ${value}`,
          `This is the kth smallest value: ${value}.`,
        ),
        math: t(
          `inorder = [${step.visited.map((index) => nodes[index].val).join(", ")}]\nคำตอบ = ${value}`,
          `inorder = [${step.visited.map((index) => nodes[index].val).join(", ")}]\nanswer = ${value}`,
        ),
      };
    }

    return {
      title: t("เดินครบทุกโหนด", "Traversal complete"),
      body: t(
        `บันทึกทุก ${nodes.length} ค่าแล้ว ค่าที่ ${k} คือ ${answerVal}`,
        `Visited all ${nodes.length} nodes; the kth smallest is ${answerVal}.`,
      ),
      math: t(
        `inorder = [${inorder.map((index) => nodes[index].val).join(", ")}]\nkth smallest = ${answerVal}`,
        `inorder = [${inorder.map((index) => nodes[index].val).join(", ")}]\nkth smallest = ${answerVal}`,
      ),
    };
  }

  function logMessage(step) {
    if (step.kind === "intro") return t(`เริ่มที่ราก ${nodes[rootIndex].val}`, `Start at the root ${nodes[rootIndex].val}`);
    if (step.kind === "visit") {
      const base = t(
        `เข้าโหนด ${nodes[step.current].val} → ลำดับที่ ${step.visited.length}`,
        `Visit node ${nodes[step.current].val} → position ${step.visited.length}`,
      );
      return step.current === answerIdx ? `${base} · คำตอบ` : base;
    }
    return t(
      `เดินครบ ${nodes.length} โหนด · ค่าที่ ${k} = ${answerVal}`,
      `Walked all ${nodes.length} nodes · kth value = ${answerVal}`,
    );
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    stepIndex += 1;
    render();
    if (stepIndex === steps.length - 1) {
      setStatus(
        shell,
        t(`เดินครบทุกขั้น · ค่าที่ ${k} = ${answerVal}`, `All steps done · kth value = ${answerVal}`),
        "success",
      );
      showFeedback(shell, "success", logMessage(steps[stepIndex]));
    } else {
      setStatus(
        shell,
        t(`ไปที่ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}`),
      );
    }
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(
      shell,
      t("เริ่มที่ขั้นแรก กดถัดไปเพื่อดูการเดิน inorder", "Back at the first step. Press Next step to walk the inorder traversal."),
    );
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      render();
      setStatus(
        shell,
        t(`หยุดการเดินอัตโนมัติ ที่ขั้น ${stepIndex + 1} / ${steps.length}`, `Auto-play paused at step ${stepIndex + 1} of ${steps.length}.`),
      );
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    startAuto();
  }

  function finishAuto() {
    stopAuto();
    render();
    setStatus(
      shell,
      t(`เดินครบทุกขั้น · ค่าที่ ${k} = ${answerVal}`, `All steps done · kth value = ${answerVal}`),
      "success",
    );
    showFeedback(shell, "success", logMessage(steps[stepIndex]));
  }

  function startAuto() {
    stopAuto();
    autoPlaying = true;
    render();
    setStatus(shell, t("กำลังเดินอัตโนมัติ... กดพักเพื่อหยุดชั่วคราว", "Auto-playing... Press Pause to stop."));
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        finishAuto();
        return;
      }
      stepIndex += 1;
      render();
      setStatus(
        shell,
        t(`กำลังเดินอัตโนมัติ: ขั้น ${stepIndex + 1} / ${steps.length}`, `Auto-play: step ${stepIndex + 1} of ${steps.length}`),
      );
      if (stepIndex === steps.length - 1) finishAuto();
    }, 1400);
  }

  function stopAuto() {
    autoPlaying = false;
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }

  newRound();
}