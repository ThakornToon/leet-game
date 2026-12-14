export const MIN_NODES = 3;
export const MAX_NODES = 12;
export const MIN_MAX_VALUE = 12;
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

function buildShape(count, values, rng) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const nodes = Array.from({ length: count }, (_, index) => ({
      id: index,
      value: values[index],
      left: null,
      right: null,
      parent: null,
      depth: 0,
      side: null,
    }));

    for (let index = 1; index < count; index += 1) {
      const candidates = nodes
        .slice(0, index)
        .filter((node) => node.left === null || node.right === null);
      const parent = candidates[randomInteger(rng, 0, candidates.length - 1)];
      const sides = [];
      if (parent.left === null) sides.push("left");
      if (parent.right === null) sides.push("right");
      const side = sides[randomInteger(rng, 0, sides.length - 1)];
      const child = nodes[index];
      child.parent = parent.id;
      child.depth = parent.depth + 1;
      child.side = side;
      parent[side] = index;
    }

    if (nodes.some((node) => node.left === null && node.right === null && node.side === "left")) {
      return nodes;
    }
  }

  // Last-resort shape: guarantee the second node is a left leaf, then attach
  // the rest to other free slots. This keeps the demo useful for tiny trees.
  const nodes = Array.from({ length: count }, (_, index) => ({
    id: index,
    value: values[index],
    left: null,
    right: null,
    parent: null,
    depth: 0,
    side: null,
  }));
  nodes[1].parent = 0;
  nodes[1].depth = 1;
  nodes[1].side = "left";
  nodes[0].left = 1;
  for (let index = 2; index < count; index += 1) {
    const candidates = nodes
      .slice(0, index)
      .filter(
        (node) => (node.left === null || node.right === null) && node.id !== 1,
      );
    const parent = candidates[randomInteger(rng, 0, candidates.length - 1)];
    const sides = [];
    if (parent.left === null) sides.push("left");
    if (parent.right === null) sides.push("right");
    const side = sides[randomInteger(rng, 0, sides.length - 1)];
    const child = nodes[index];
    child.parent = parent.id;
    child.depth = parent.depth + 1;
    child.side = side;
    parent[side] = index;
  }
  return nodes;
}

export function analyzeTree(nodes, rootId = 0) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new TypeError("nodes must be a non-empty array");
  }
  if (!nodes.some((node) => node.id === rootId)) {
    throw new RangeError(`root ${rootId} not found`);
  }

  const preorder = [];
  const seen = new Set();
  const walk = (id) => {
    if (seen.has(id)) return;
    seen.add(id);
    preorder.push(id);
    const node = nodes[id];
    if (node.left !== null) walk(node.left);
    if (node.right !== null) walk(node.right);
  };
  walk(rootId);
  if (seen.size !== nodes.length) {
    throw new Error("tree nodes must form one connected tree");
  }

  const leftLeaves = [];
  const rightLeaves = [];
  let totalSum = 0;
  for (const id of preorder) {
    const node = nodes[id];
    if (node.left === null && node.right === null) {
      if (node.side === "left") {
        leftLeaves.push(id);
        totalSum += node.value;
      } else {
        rightLeaves.push(id);
      }
    }
  }

  return { nodes, rootId, preorder, leftLeaves, rightLeaves, totalSum };
}

export function createTree(count, maxValue, rng = Math.random) {
  validateParameters(count, maxValue);
  const values = shuffle(
    Array.from({ length: maxValue }, (_, index) => index + 1),
    rng,
  ).slice(0, count);
  const nodes = buildShape(count, values, rng);
  return analyzeTree(nodes, 0);
}

function pathTo(nodes, id) {
  const path = [];
  let cursor = id;
  while (cursor !== null) {
    path.unshift(cursor);
    cursor = nodes[cursor].parent;
  }
  return path;
}

export function buildSteps(tree) {
  const steps = [];
  const { nodes, preorder, leftLeaves, totalSum } = tree;

  steps.push({
    kind: "intro",
    current: tree.rootId,
    visited: [],
    path: pathTo(nodes, tree.rootId),
    sum: 0,
    counted: [],
    next: null,
    nextKind: "start",
    added: 0,
    beforeSum: 0,
    isLeftLeaf: false,
  });

  let running = 0;
  const counted = [];

  preorder.forEach((id, index) => {
    const node = nodes[id];
    const isLeftLeaf = node.side === "left" && node.left === null && node.right === null;
    const beforeSum = running;
    if (isLeftLeaf) {
      running += node.value;
      counted.push(id);
    }

    const next = preorder[index + 1] ?? null;
    let nextKind = "backtrack";
    if (next === null) {
      nextKind = "done";
    } else if (nodes[next].parent === id && nodes[next].side === "left") {
      nextKind = "left";
    } else if (nodes[next].parent === id && nodes[next].side === "right") {
      nextKind = "right";
    }

    steps.push({
      kind: "visit",
      current: id,
      visited: preorder.slice(0, index + 1),
      path: pathTo(nodes, id),
      sum: running,
      counted: [...counted],
      next,
      nextKind,
      added: isLeftLeaf ? node.value : 0,
      beforeSum,
      isLeftLeaf,
    });
  });

  steps.push({
    kind: "done",
    current: null,
    visited: preorder.slice(),
    path: [],
    sum: totalSum,
    counted: [...leftLeaves],
    next: null,
    nextKind: "done",
    added: 0,
    beforeSum: totalSum,
    isLeftLeaf: false,
  });

  return steps;
}