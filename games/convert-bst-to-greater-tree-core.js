export const MIN_NODES = 4;
export const MAX_NODES = 12;
export const MIN_MAX_VALUE = 30;
export const MAX_MAX_VALUE = 99;

function randomInteger(rng, minimum, maximum) {
  const safe = Math.min(0.999999999999, Math.max(0, rng()));
  return minimum + Math.floor(safe * (maximum - minimum + 1));
}

function shuffle(items, rng) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapWith = randomInteger(rng, 0, index);
    [items[index], items[swapWith]] = [items[swapWith], items[index]];
  }
  return items;
}

function validateParameters(count, maxValue) {
  if (!Number.isInteger(count) || count < MIN_NODES || count > MAX_NODES) {
    throw new RangeError(`count must be an integer between ${MIN_NODES} and ${MAX_NODES}`);
  }
  if (!Number.isInteger(maxValue) || maxValue < MIN_MAX_VALUE || maxValue > MAX_MAX_VALUE) {
    throw new RangeError(`maxValue must be an integer between ${MIN_MAX_VALUE} and ${MAX_MAX_VALUE}`);
  }
  if (maxValue < count) {
    throw new RangeError("maxValue must be at least the number of nodes so values can be unique");
  }
}

function buildLevelSizes(count, rng) {
  const sizes = [1];
  let total = 1;
  while (total < count) {
    const remaining = count - total;
    const maxNext = sizes[sizes.length - 1] * 2;
    const upper = Math.min(maxNext, remaining);
    const lower = Math.min(2, upper);
    const nextSize = randomInteger(rng, Math.ceil((lower + upper) / 2), upper);
    sizes.push(nextSize);
    total += nextSize;
  }
  return sizes;
}

function buildShape(count, rng) {
  const sizes = buildLevelSizes(count, rng);
  const nodes = [];
  let id = 0;
  for (let depth = 0; depth < sizes.length; depth += 1) {
    for (let index = 0; index < sizes[depth]; index += 1) {
      nodes.push({
        id,
        value: 0,
        converted: null,
        left: null,
        right: null,
        parent: null,
        depth,
        side: null,
      });
      id += 1;
    }
  }

  for (let depth = 1; depth < sizes.length; depth += 1) {
    const parents = nodes.filter((node) => node.depth === depth - 1);
    const children = nodes.filter((node) => node.depth === depth);
    shuffle(children, rng);

    const slots = [];
    parents.forEach((parent) => {
      slots.push(parent.id);
      slots.push(parent.id);
    });
    shuffle(slots, rng);

    children.forEach((child, index) => {
      const parent = nodes[slots[index]];
      const side = parent.left === null ? "left" : "right";
      child.parent = parent.id;
      child.side = side;
      parent[side] = child.id;
    });
  }

  return nodes;
}

function assignInorder(nodes, values, rootId) {
  let index = 0;
  const walk = (nodeId) => {
    if (nodeId === null) return;
    const node = nodes[nodeId];
    walk(node.left);
    node.value = values[index];
    index += 1;
    walk(node.right);
  };
  walk(rootId);
}

function analyzeTree(nodes, rootId = 0) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new TypeError("nodes must be a non-empty array");
  }
  if (!nodes.some((node) => node.id === rootId)) {
    throw new RangeError(`root ${rootId} not found`);
  }

  const levels = [];
  const bfsOrder = [];
  const seen = new Set([rootId]);
  const queue = [rootId];

  while (queue.length > 0) {
    const levelSize = queue.length;
    const level = [];
    for (let index = 0; index < levelSize; index += 1) {
      const id = queue.shift();
      level.push(id);
      bfsOrder.push(id);
      const node = nodes[id];
      for (const childId of [node.left, node.right]) {
        if (childId === null) continue;
        if (seen.has(childId)) throw new Error("tree contains a cycle or duplicate parent");
        seen.add(childId);
        queue.push(childId);
      }
    }
    levels.push(level);
  }

  if (seen.size !== nodes.length) {
    throw new Error("tree nodes must form one connected tree");
  }

  const inorderNodes = [];
  const walkInorder = (nodeId) => {
    if (nodeId === null) return;
    const node = nodes[nodeId];
    walkInorder(node.left);
    inorderNodes.push(nodeId);
    walkInorder(node.right);
  };
  walkInorder(rootId);

  const inorder = inorderNodes.map((id) => nodes[id].value);
  const reverseOrder = [...inorderNodes].reverse();

  let running = 0;
  const pairs = [];
  for (const nodeId of reverseOrder) {
    const original = nodes[nodeId].value;
    const converted = running + original;
    const runningBefore = running;
    running = converted;
    nodes[nodeId].converted = converted;
    pairs.push({
      nodeId,
      original,
      converted,
      runningBefore,
      runningAfter: running,
    });
  }

  return {
    nodes,
    rootId,
    levels,
    bfsOrder,
    inorderNodes,
    inorder,
    reverseOrder,
    pairs,
    totalSum: running,
    rootConverted: nodes[rootId].converted,
    nodeCount: nodes.length,
    maxDepth: levels.length - 1,
  };
}

export function createTree(count, maxValue, rng = Math.random) {
  validateParameters(count, maxValue);

  const values = shuffle(
    Array.from({ length: maxValue }, (_, index) => index + 1),
    rng,
  )
    .slice(0, count)
    .sort((a, b) => a - b);
  const nodes = buildShape(count, rng);
  assignInorder(nodes, values, 0);
  return analyzeTree(nodes, 0);
}

export function randomTree(count, maxValue, rng = Math.random) {
  return createTree(count, maxValue, rng);
}

export function buildSteps(tree) {
  const { reverseOrder, pairs, totalSum, rootConverted, nodeCount, rootId, nodes } = tree;
  const steps = [
    {
      kind: "intro",
      nodeId: null,
      original: null,
      converted: null,
      runningBefore: 0,
      runningAfter: 0,
      convertedIds: [],
      pairs: [],
      visited: [],
      isLast: false,
    },
  ];

  for (let index = 0; index < nodeCount; index += 1) {
    const pair = pairs[index];
    steps.push({
      kind: "node",
      nodeId: pair.nodeId,
      original: pair.original,
      converted: pair.converted,
      runningBefore: pair.runningBefore,
      runningAfter: pair.runningAfter,
      convertedIds: reverseOrder.slice(0, index + 1),
      pairs: pairs.slice(0, index + 1),
      visited: reverseOrder.slice(0, index + 1),
      isLast: index === nodeCount - 1,
    });
  }

  steps.push({
    kind: "done",
    nodeId: rootId,
    original: nodes[rootId].value,
    converted: rootConverted,
    runningBefore: null,
    runningAfter: totalSum,
    convertedIds: reverseOrder.slice(),
    pairs: pairs.slice(),
    visited: reverseOrder.slice(),
    isLast: true,
    totalSum,
    rootConverted,
  });

  return steps;
}