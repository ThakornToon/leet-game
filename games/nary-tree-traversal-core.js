export const MIN_NODES = 5;
export const MAX_NODES = 15;
export const MIN_BRANCH = 2;
export const MAX_BRANCH = 4;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateNaryTree({ nodeCount = 8, maxChildren = 3 } = {}) {
  const safeCount = Math.max(MIN_NODES, Math.min(MAX_NODES, nodeCount));
  const safeBranch = Math.max(MIN_BRANCH, Math.min(MAX_BRANCH, maxChildren));

  const values = Array.from({ length: safeCount }, (_, i) => i + 1);
  // Keep root = 1, shuffle remaining values for variety
  for (let i = values.length - 1; i > 1; i -= 1) {
    const j = randomInt(1, i);
    [values[i], values[j]] = [values[j], values[i]];
  }

  const nodes = new Map();
  const rootVal = values[0];
  nodes.set(rootVal, { value: rootVal, parent: null, depth: 0, children: [] });

  const queue = [rootVal];
  let idx = 1;
  while (idx < values.length && queue.length > 0) {
    const parentVal = queue.shift();
    const parentNode = nodes.get(parentVal);
    const remaining = values.length - idx;
    const maxHere = Math.min(safeBranch, remaining);
    const childCount = queue.length === 0 ? Math.min(maxHere, Math.max(1, randomInt(2, safeBranch))) : randomInt(1, maxHere);

    for (let k = 0; k < childCount && idx < values.length; k += 1) {
      const childVal = values[idx++];
      parentNode.children.push(childVal);
      nodes.set(childVal, {
        value: childVal,
        parent: parentVal,
        depth: parentNode.depth + 1,
        children: [],
      });
      queue.push(childVal);
    }
  }

  // Group into levels
  const levels = [];
  for (const node of nodes.values()) {
    if (!levels[node.depth]) levels[node.depth] = [];
    levels[node.depth].push(node.value);
  }

  return { root: rootVal, nodes, levels };
}

// Give every node an inclusive span over the leaf slots so it is centred
// in the grid under its descendants (works for any branching factor).
export function layoutNaryTree(tree) {
  const positions = new Map();
  let leafIndex = 0;

  function assign(val) {
    const node = tree.nodes.get(val);
    if (!node) return [-1, -1];
    if (node.children.length === 0) {
      positions.set(val, [leafIndex, leafIndex]);
      leafIndex += 1;
      return [leafIndex - 1, leafIndex - 1];
    }
    let first = null;
    let last = null;
    for (const childVal of node.children) {
      const [start, end] = assign(childVal);
      if (first === null) first = start;
      last = end;
    }
    positions.set(val, [first, last]);
    return [first, last];
  }

  assign(tree.root);
  return { positions, columns: Math.max(1, leafIndex) };
}

export function buildTraversalSteps(tree, mode = "preorder") {
  const order = [];
  const events = [];

  function walk(val) {
    const node = tree.nodes.get(val);
    if (mode === "preorder") {
      order.push(val);
      events.push({
        kind: "visit",
        node: val,
        parent: node.parent,
        children: [...node.children],
        order: [...order],
      });
      for (const child of node.children) {
        walk(child);
      }
    } else {
      for (const child of node.children) {
        walk(child);
      }
      order.push(val);
      events.push({
        kind: "visit",
        node: val,
        parent: node.parent,
        children: [...node.children],
        order: [...order],
      });
    }
  }

  walk(tree.root);

  const steps = [
    {
      kind: "intro",
      node: null,
      parent: null,
      children: [],
      order: [],
    },
    ...events.map((ev, i) => ({
      ...ev,
      kind: i === events.length - 1 ? "done" : "visit",
    })),
  ];

  return { steps, expected: order };
}
