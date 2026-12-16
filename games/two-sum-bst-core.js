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

export function bstLevels(root) {
  const levels = [];
  let queue = root ? [root] : [];
  while (queue.some(Boolean)) {
    levels.push(queue.map((n) => (n ? n.val : null)));
    const next = [];
    for (const n of queue) {
      if (n) {
        next.push(n.left, n.right);
      } else {
        next.push(null, null);
      }
    }
    queue = next;
  }
  return levels;
}

export function inorderValues(root) {
  const res = [];
  function walk(node) {
    if (!node) return;
    walk(node.left);
    res.push(node.val);
    walk(node.right);
  }
  walk(root);
  return res;
}

export function buildTwoSumBstSteps(values, target) {
  const root = buildBst(values);
  const levels = bstLevels(root);
  const sorted = inorderValues(root);

  const steps = [
    {
      kind: "intro",
      left: 0,
      right: sorted.length - 1,
      sum: null,
      found: false,
      action: null,
    },
  ];

  let left = 0;
  let right = sorted.length - 1;
  while (left < right) {
    const sum = sorted[left] + sorted[right];
    if (sum === target) {
      steps.push({
        kind: "done",
        left,
        right,
        sum,
        found: true,
        action: "match",
      });
      return { root, levels, sorted, target, steps };
    }
    const action = sum < target ? "moveLeft" : "moveRight";
    steps.push({
      kind: "compare",
      left,
      right,
      sum,
      found: false,
      action,
    });
    if (sum < target) left += 1;
    else right -= 1;
  }

  steps.push({
    kind: "done",
    left,
    right,
    sum: null,
    found: false,
    action: "notFound",
  });

  return { root, levels, sorted, target, steps };
}

export function randomizeTwoSumBst(nodeCount = 7) {
  const safeCount = Math.max(MIN_NODES, Math.min(MAX_NODES, nodeCount));
  const pool = new Set();
  while (pool.size < safeCount) {
    pool.add(randomInt(1, 30));
  }
  const values = [...pool];
  // Shuffle insertion order for varied tree shapes (keep root near middle if possible)
  for (let i = values.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i);
    [values[i], values[j]] = [values[j], values[i]];
  }
  const i = randomInt(0, values.length - 1);
  let j = randomInt(0, values.length - 1);
  while (j === i) j = randomInt(0, values.length - 1);

  const shouldExist = Math.random() < 0.78;
  const target = shouldExist
    ? values[i] + values[j]
    : Math.max(...values) * 2 + randomInt(1, 5);

  return { values, target };
}
