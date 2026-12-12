import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const VALUE_MIN = 1;
const VALUE_MAX_CAP = 99;
const MIN_NODES = 3;
const MAX_NODES_CAP = 15;
const MAX_LEVELS = 5;
const SLEEP_MS = 600;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("กลับด้านต้นไม้", "Invert Binary Tree"),
    description: t(
      "สุ่มโครงสร้างต้นไม้และค่าโหนด แล้วสลับลูกซ้าย-ขวาทีละโหนด ย้ายต้นย่อยทั้งกิ่งไปพร้อมกัน",
      "Randomize the tree shape and node values, then swap left and right children one node at a time, moving each subtree with its node.",
    ),
  });

  let maxNodes = 7;
  let maxValue = 99;
  let nodes = [];
  let inverted = false;
  let animating = false;
  let regeneratePending = false;
  let highlightIdx = null;

  const tree = element("div", "tree-view");
  const readout = element("div", "min-stack-readout");
  shell.board.append(tree, readout);

  const invertBtn = actionButton(t("กลับด้านต้นไม้", "Invert tree"), invertTree, "button-primary");
  const newParamsBtn = actionButton(t("พารามิเตอร์ใหม่", "New parameters"), restartWithParameters, "button-secondary");
  const valuesBtn = actionButton(t("สุ่มค่าโหนด", "Randomize values"), randomizeValues, "button-outline");
  shell.actions.append(invertBtn, newParamsBtn, valuesBtn);

  sidePanel(
    shell.sidebar,
    t("การสลับลูก", "Swap children"),
    t("ทำซ้ำทุกระดับ", "Repeat at every level"),
    t(
      "สุ่มโครงสร้างต้นไม้และค่าตัวเลขแยกจากกัน แล้วสลับลูกซ้ายกับลูกขวาของโหนดทีละตัว ต้นย่อยทั้งกิ่งใต้โหนดนั้นจะย้ายไปพร้อมกัน ค่าตัวเลขไม่เปลี่ยน เปลี่ยนแค่ตัวชี้ลูกซ้าย-ขวาเท่านั้น",
      "Randomize the tree shape and node values independently, then swap each node's left and right children one by one. The whole subtree under each node moves with it. Values stay the same; only child pointers change.",
    ),
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนโหนดสูงสุด", "Maximum nodes"),
    min: MIN_NODES,
    max: MAX_NODES_CAP,
    initial: maxNodes,
    onApply: (next) => {
      maxNodes = next;
      restartWithParameters();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่าโหนดสูงสุด", "Maximum node value"),
    min: VALUE_MIN,
    max: VALUE_MAX_CAP,
    initial: maxValue,
    onApply: (next) => {
      maxValue = next;
      restartWithParameters();
    },
  });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function restartWithParameters() {
    if (animating) {
      regeneratePending = true;
      return;
    }
    regeneratePending = false;
    newParameters();
  }

  function newParameters() {
    if (animating) return;
    const count = randomInteger(MIN_NODES, maxNodes);
    nodes = randomShape(count);
    for (const node of nodes) node.val = randomInteger(VALUE_MIN, maxValue);
    inverted = false;
    highlightIdx = null;
    updateInvertButton();
    render();
    updateReadout();
    clearFeedback(shell);
    setStatus(
      shell,
      t(
        `ต้นไม้ใหม่ ${nodes.length} โหนด · ระดับ ${treeDepth(nodes, 0)}`,
        `New tree with ${nodes.length} nodes · ${treeDepth(nodes, 0)} levels.`,
      ),
    );
  }

  function randomizeValues() {
    if (animating) return;
    for (const node of nodes) node.val = randomInteger(VALUE_MIN, maxValue);
    inverted = false;
    highlightIdx = null;
    updateInvertButton();
    render();
    updateReadout();
    clearFeedback(shell);
    setStatus(
      shell,
      t("สุ่มค่าโหนดใหม่ · โครงสร้างต้นไม้คงเดิม", "New node values · tree structure unchanged."),
    );
  }

  function updateInvertButton() {
    invertBtn.textContent = inverted
      ? t("กลับสู่ต้นไม้เดิม", "Restore original tree")
      : t("กลับด้านต้นไม้", "Invert tree");
  }

  function stat(label, value) {
    const wrap = element("div", "min-stack-stat");
    wrap.append(element("span", "min-stack-stat-label", label), element("strong", "min-stack-stat-value", value));
    return wrap;
  }

  function updateReadout() {
    const values = nodes.map((node) => node.val);
    readout.replaceChildren(
      stat(t("จำนวนโหนด", "Nodes"), String(nodes.length)),
      stat(t("ระดับ", "Levels"), String(treeDepth(nodes, 0))),
      stat(t("ช่วงค่า", "Value range"), `${Math.min(...values)}–${Math.max(...values)}`),
    );
  }

  function setBusy(busy) {
    invertBtn.disabled = busy;
    newParamsBtn.disabled = busy;
    valuesBtn.disabled = busy;
  }

  async function invertTree() {
    if (animating || nodes.length === 0) return;
    animating = true;
    setBusy(true);

    const order = bfsOrder();
    for (const idx of order) {
      const node = nodes[idx];
      [node.left, node.right] = [node.right, node.left];
      highlightIdx = idx;
      render();
      setStatus(shell, t(`กำลังสลับลูกของโหนด ${node.val}`, `Swapping children of node ${node.val}.`));
      await sleep(SLEEP_MS);
    }

    highlightIdx = null;
    inverted = !inverted;
    updateInvertButton();
    render();
    setStatus(
      shell,
      inverted ? t("กลับด้านแล้ว", "Tree inverted.") : t("กลับสู่ต้นไม้เดิม", "Restored original tree."),
      "success",
    );
    showFeedback(shell, "success", t("ย้ายต้นย่อยของทุกโหนดแล้ว", "Every node's subtree has been swapped."));
    setBusy(false);
    animating = false;

    if (regeneratePending) {
      regeneratePending = false;
      newParameters();
    }
  }

  function bfsOrder() {
    const order = [];
    if (nodes.length === 0) return order;
    const queue = [0];
    while (queue.length) {
      const idx = queue.shift();
      order.push(idx);
      const node = nodes[idx];
      if (node.left !== null) queue.push(node.left);
      if (node.right !== null) queue.push(node.right);
    }
    return order;
  }

  // Attach each new node to a free child slot, retrying if the shape gets too deep.
  function randomShape(count) {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const shape = Array.from({ length: count }, () => ({ val: 0, left: null, right: null }));
      for (let i = 1; i < count; i += 1) {
        const candidates = [];
        for (let parent = 0; parent < i; parent += 1) {
          if (shape[parent].left === null) candidates.push([parent, "left"]);
          if (shape[parent].right === null) candidates.push([parent, "right"]);
        }
        const [parent, side] = candidates[randomInteger(0, candidates.length - 1)];
        shape[parent][side] = i;
      }
      if (treeDepth(shape, 0) <= MAX_LEVELS) return shape;
    }
    return completeTree(count);
  }

  function completeTree(count) {
    return Array.from({ length: count }, (_, i) => ({
      val: 0,
      left: 2 * i + 1 < count ? 2 * i + 1 : null,
      right: 2 * i + 2 < count ? 2 * i + 2 : null,
    }));
  }

  function treeDepth(nodesRef, idx) {
    if (!nodesRef || idx === null || idx === undefined) return 0;
    return 1 + Math.max(treeDepth(nodesRef, nodesRef[idx].left), treeDepth(nodesRef, nodesRef[idx].right));
  }

  function render() {
    if (nodes.length === 0) {
      tree.replaceChildren(element("div", "min-stack-empty", t("ต้นไม้ว่าง", "Empty tree")));
      return;
    }

    // Place each node at its heap position in its level so the tree stays centred;
    // missing children become placeholders.
    const levels = [];
    const parents = new Array(nodes.length).fill(null);
    const queue = [{ idx: 0, level: 0, pos: 0 }];
    while (queue.length) {
      const { idx, level, pos } = queue.shift();
      if (!levels[level]) levels[level] = new Array(2 ** level).fill(null);
      levels[level][pos] = idx;
      const node = nodes[idx];
      if (node.left !== null) {
        parents[node.left] = idx;
        queue.push({ idx: node.left, level: level + 1, pos: pos * 2 });
      }
      if (node.right !== null) {
        parents[node.right] = idx;
        queue.push({ idx: node.right, level: level + 1, pos: pos * 2 + 1 });
      }
    }

    tree.replaceChildren(
      ...levels.map((levelNodes, levelIndex) => {
        const row = element("div", "tree-level tree-grid-row");
        row.style.setProperty("--tree-columns", String(2 ** levelIndex));
        levelNodes.forEach((idx) => {
          if (idx === null) {
            row.append(element("span", "tree-node tree-placeholder", "·"));
            return;
          }
          const node = nodes[idx];
          const nodeEl = element("span", "tree-node", String(node.val));
          nodeEl.setAttribute("data-tree-node", String(idx));
          if (levelIndex > 0) nodeEl.setAttribute("data-parent", String(parents[idx]));
          if (highlightIdx !== null && idx === highlightIdx) nodeEl.classList.add("is-selected");
          row.append(nodeEl);
        });
        return row;
      }),
    );
  }

  newParameters();
}