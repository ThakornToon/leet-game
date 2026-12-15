export const MIN_NODES = 4;
export const MAX_NODES = 12;
export const MIN_MAX_VALUE = 30;
export const MAX_MAX_VALUE = 99;

function randomInteger(rng, minimum, maximum) {
  const safe = Math.min(0.999999999999, Math.max(0, rng()));
  return minimum + Math.floor(safe * (maximum - minimum + 1));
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

function shuffle(items, rng) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapWith = randomInteger(rng, 0, index);
    [items[index], items[swapWith]] = [items[swapWith], items[index]];
  }
  return items;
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
        left: null,
        right: null,
        parent: null,
        depth,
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
      child.depth = depth;
      parent[side] = child.id;
    });
  }

  return nodes;
}

function buildThroughPath(nodeId, leftDeepPath, rightDeepPath) {
  const leftLeafToNode = leftDeepPath.length > 0 ? [...leftDeepPath].reverse() : [];
  const nodeToRightLeaf = rightDeepPath.length > 0 ? rightDeepPath : [];
  return [...leftLeafToNode, nodeId, ...nodeToRightLeaf];
}

export function analyzeTree(nodes, rootId = 0) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new TypeError("nodes must be a non-empty array");
  }
  if (!Number.isInteger(rootId) || rootId < 0 || rootId >= nodes.length) {
    throw new RangeError(`root ${rootId} not found`);
  }

  const seen = new Set();
  const postOrder = [];

  function compute(id) {
    if (id === null) return null;
    if (!Number.isInteger(id) || id < 0 || id >= nodes.length) {
      throw new RangeError(`child ${id} not found`);
    }
    if (seen.has(id)) {
      throw new Error("tree contains a cycle or duplicate parent");
    }
    seen.add(id);

    const node = nodes[id];
    if (!node || typeof node !== "object") {
      throw new TypeError(`node ${id} must be an object`);
    }

    const left = compute(node.left);
    const right = compute(node.right);
    const leftHeight = left ? left.height : -1;
    const rightHeight = right ? right.height : -1;
    const leftDeepPath = left ? left.deepPath : [];
    const rightDeepPath = right ? right.deepPath : [];
    const throughPath = buildThroughPath(id, leftDeepPath, rightDeepPath);
    const candidate = throughPath.length - 1;

    let bestPath = throughPath;
    if (left && left.bestPath.length > bestPath.length) bestPath = left.bestPath;
    if (right && right.bestPath.length > bestPath.length) bestPath = right.bestPath;

    const height = 1 + Math.max(leftHeight, rightHeight);
    const deepPath =
      leftHeight >= rightHeight
        ? [id, ...leftDeepPath]
        : [id, ...rightDeepPath];

    node.height = height;
    node.leftHeight = leftHeight;
    node.rightHeight = rightHeight;
    node.candidate = candidate;
    node.throughPath = throughPath;
    node.bestPath = bestPath;
    node.deepPath = deepPath;
    postOrder.push(id);

    return { height, leftHeight, rightHeight, candidate, throughPath, bestPath, deepPath };
  }

  const root = compute(rootId);
  if (seen.size !== nodes.length) {
    throw new Error("tree nodes must form one connected tree");
  }

  return {
    nodes,
    rootId,
    nodeCount: nodes.length,
    postOrder,
    diameter: root.bestPath.length - 1,
    diameterPath: root.bestPath,
  };
}

export function buildSteps(tree) {
  const { nodes, rootId, postOrder, diameter, diameterPath } = tree;
  const heightsFor = (endExclusive) => {
    const heights = {};
    for (const id of postOrder.slice(0, endExclusive)) heights[id] = nodes[id].height;
    return heights;
  };

  const steps = [
    {
      kind: "intro",
      nodeId: null,
      value: null,
      leftHeight: null,
      rightHeight: null,
      leftValue: null,
      rightValue: null,
      candidate: 0,
      previousMax: 0,
      max: 0,
      improved: false,
      candidatePath: [],
      bestPath: [],
      order: [],
      heights: {},
      diameter: 0,
      diameterPath: [],
    },
  ];

  let maxSoFar = 0;
  let bestPath = [];

  postOrder.forEach((id, index) => {
    const node = nodes[id];
    const previousMax = maxSoFar;
    const improved = node.candidate > previousMax;
    if (improved) {
      maxSoFar = node.candidate;
      bestPath = node.throughPath;
    } else if (bestPath.length === 0) {
      bestPath = node.throughPath;
    }
    steps.push({
      kind: "node",
      nodeId: id,
      value: node.value,
      leftHeight: node.leftHeight,
      rightHeight: node.rightHeight,
      leftValue: node.left === null ? null : nodes[node.left].value,
      rightValue: node.right === null ? null : nodes[node.right].value,
      candidate: node.candidate,
      previousMax,
      max: maxSoFar,
      improved,
      candidatePath: node.throughPath,
      bestPath,
      order: postOrder.slice(0, index + 1),
      heights: heightsFor(index + 1),
      diameter: maxSoFar,
      diameterPath: bestPath,
    });
  });

  steps.push({
    kind: "done",
    nodeId: rootId,
    value: nodes[rootId].value,
    leftHeight: nodes[rootId].leftHeight,
    rightHeight: nodes[rootId].rightHeight,
    leftValue: nodes[rootId].left === null ? null : nodes[nodes[rootId].left].value,
    rightValue: nodes[rootId].right === null ? null : nodes[nodes[rootId].right].value,
    candidate: diameter,
    previousMax: diameter,
    max: diameter,
    improved: false,
    candidatePath: diameterPath,
    bestPath: diameterPath,
    order: postOrder.slice(),
    heights: heightsFor(postOrder.length),
    diameter,
    diameterPath,
  });

  return steps;
}

export function createTree(count, maxValue, rng = Math.random) {
  validateParameters(count, maxValue);
  const values = shuffle(
    Array.from({ length: maxValue }, (_, index) => index + 1),
    rng,
  ).slice(0, count);
  const nodes = buildShape(count, rng);
  values.forEach((value, index) => {
    nodes[index].value = value;
  });
  const analysis = analyzeTree(nodes, 0);
  return { ...analysis, maxValue, count };
}

export function randomTree(rng = Math.random) {
  const count = randomInteger(rng, MIN_NODES, MAX_NODES);
  const maxValue = randomInteger(rng, MIN_MAX_VALUE, MAX_MAX_VALUE);
  return createTree(count, maxValue, rng);
}