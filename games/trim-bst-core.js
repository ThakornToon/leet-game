export const MIN_NODES = 5;
export const MAX_NODES = 12;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function buildBst(values) {
  let root = null;
  function insert(node, val) {
    if (!node) return { val, left: null, right: null };
    if (val < node.val) node.left = insert(node.left, val);
    else if (val > node.val) node.right = insert(node.right, val);
    return node;
  }
  for (const v of values) root = insert(root, v);
  return root;
}

export function cloneTree(node) {
  if (!node) return null;
  return { val: node.val, left: cloneTree(node.left), right: cloneTree(node.right) };
}

export function treeToLevels(root) {
  const levels = [];
  let queue = root ? [root] : [];
  while (queue.some(Boolean)) {
    levels.push(queue.map((n) => (n ? n.val : null)));
    const next = [];
    for (const n of queue) {
      if (n) next.push(n.left, n.right);
      else next.push(null, null);
    }
    queue = next;
  }
  return levels;
}

export function buildTrimSteps(values, low, high) {
  const initialRoot = buildBst(values);
  const kept = new Set();
  const trimmed = new Set();
  const events = [];

  function markSubtreeTrimmed(node) {
    if (!node) return;
    trimmed.add(node.val);
    markSubtreeTrimmed(node.left);
    markSubtreeTrimmed(node.right);
  }

  function trim(node) {
    if (!node) return null;
    if (node.val < low) {
      trimmed.add(node.val);
      markSubtreeTrimmed(node.left);
      events.push({
        node: node.val,
        decision: "tooLow",
        kept: new Set(kept),
        trimmed: new Set(trimmed),
      });
      return trim(node.right);
    }
    if (node.val > high) {
      trimmed.add(node.val);
      markSubtreeTrimmed(node.right);
      events.push({
        node: node.val,
        decision: "tooHigh",
        kept: new Set(kept),
        trimmed: new Set(trimmed),
      });
      return trim(node.left);
    }
    kept.add(node.val);
    events.push({
      node: node.val,
      decision: "keep",
      kept: new Set(kept),
      trimmed: new Set(trimmed),
    });
    node.left = trim(node.left);
    node.right = trim(node.right);
    return node;
  }

  const finalRoot = trim(cloneTree(initialRoot));
  const initialLevels = treeToLevels(initialRoot);
  const finalLevels = treeToLevels(finalRoot);

  const steps = [
    {
      kind: "intro",
      node: null,
      decision: null,
      kept: new Set(),
      trimmed: new Set(),
    },
    ...events.map((ev, i) => ({
      ...ev,
      kind: i === events.length - 1 ? "done" : "visit",
    })),
  ];

  return { low, high, initialLevels, finalLevels, steps };
}

export function randomizeTrimBst(nodeCount = 7) {
  const safeCount = Math.max(MIN_NODES, Math.min(MAX_NODES, nodeCount));
  const pool = new Set();
  while (pool.size < safeCount) pool.add(randomInt(1, 25));
  const values = [...pool];
  for (let i = values.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i);
    [values[i], values[j]] = [values[j], values[i]];
  }
  const sorted = [...values].sort((a, b) => a - b);
  const loIdx = randomInt(1, Math.max(1, Math.floor(sorted.length / 2) - 1));
  const hiIdx = randomInt(loIdx + 1, Math.max(loIdx + 1, sorted.length - 2));
  return { values, low: sorted[loIdx], high: sorted[hiIdx] };
}
