export const MIN_NODES = 3;
export const MAX_NODES = 14;
export const MIN_MAX_VALUE = 14;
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

// Build a level-sized shape: each level is filled between 2 and twice the
// previous level, so the tree stays wide and shallow. The last level is
// allowed to have a single node when the node count makes that unavoidable
// (for example, 4 nodes).
function buildLevelSizes(count, rng) {
  const sizes = [1];
  let total = 1;
  while (total < count) {
    const remaining = count - total;
    const maxNext = sizes[sizes.length - 1] * 2;
    const upper = Math.min(maxNext, remaining);
    const lower = Math.min(2, upper);
    // Bias toward larger levels so the tree stays wide and shallow instead of
    // collapsing into a deep chain.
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
        side: null,
      });
      id += 1;
    }
  }

  for (let depth = 1; depth < sizes.length; depth += 1) {
    const parents = nodes.filter((node) => node.depth === depth - 1);
    const children = nodes.filter((node) => node.depth === depth);
    shuffle(children, rng);

    // Each parent owns two slots; shuffling the slots spreads the children
    // across different parents while still allowing a parent to take both.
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

export function analyzeTree(nodes, rootId = 0) {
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

  const rowMaxima = [];
  const levelMaxNodeIds = [];
  for (const level of levels) {
    let maxValue = -Infinity;
    let maxNodeId = level[0];
    for (const id of level) {
      const value = nodes[id].value;
      if (value > maxValue) {
        maxValue = value;
        maxNodeId = id;
      }
    }
    rowMaxima.push(maxValue);
    levelMaxNodeIds.push(maxNodeId);
  }

  return {
    nodes,
    rootId,
    levels,
    bfsOrder,
    deepestLevel: levels.length - 1,
    nodeCount: nodes.length,
    rowMaxima,
    levelMaxNodeIds,
  };
}

export function createTree(count, maxValue, rng = Math.random) {
  validateParameters(count, maxValue);

  let tree = null;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const values = shuffle(
      Array.from({ length: maxValue }, (_, index) => index + 1),
      rng,
    ).slice(0, count);
    const nodes = buildShape(count, rng);
    nodes.forEach((node, index) => {
      node.value = values[index];
    });
    tree = analyzeTree(nodes, 0);
    // For 5+ nodes, prefer a bottom level with at least two nodes so the
    // per-row scan has more than one value to compare. Four nodes can
    // mathematically end in a single-node level.
    if (count < 5 || tree.levels[tree.levels.length - 1].length >= 2) break;
  }

  return tree;
}

export function buildSteps(tree) {
  const { nodes, levels, rowMaxima, deepestLevel } = tree;
  const steps = [];

  steps.push({
    kind: "intro",
    levelIndex: -1,
    levelIds: [],
    levelValues: [],
    queueBefore: [tree.rootId],
    queueAfter: [tree.rootId],
    rowMaxima: [],
    levelMax: null,
    levelMaxNodeId: null,
    scan: [],
    isLast: false,
  });

  let queue = [tree.rootId];
  levels.forEach((levelIds, levelIndex) => {
    const queueBefore = [...queue];
    const queueAfter = [];
    levelIds.forEach((id) => {
      const node = nodes[id];
      if (node.left !== null) queueAfter.push(node.left);
      if (node.right !== null) queueAfter.push(node.right);
    });

    let running = null;
    let maxNodeId = levelIds[0];
    const scan = levelIds.map((id) => {
      const value = nodes[id].value;
      const previousMax = running;
      if (running === null || value > running) {
        running = value;
        maxNodeId = id;
      }
      return {
        nodeId: id,
        value,
        previousMax,
        maxAfter: running,
        isNewMax: running === value && (previousMax === null || value > previousMax),
      };
    });

    steps.push({
      kind: "level",
      levelIndex,
      levelIds,
      levelValues: levelIds.map((id) => nodes[id].value),
      queueBefore,
      queueAfter,
      rowMaxima: rowMaxima.slice(0, levelIndex + 1),
      levelMax: rowMaxima[levelIndex],
      levelMaxNodeId: tree.levelMaxNodeIds[levelIndex],
      scan,
      isLast: levelIndex === deepestLevel,
    });

    queue = queueAfter;
  });

  steps.push({
    kind: "done",
    levelIndex: -1,
    levelIds: [],
    levelValues: [],
    queueBefore: [],
    queueAfter: [],
    rowMaxima: [...rowMaxima],
    levelMax: null,
    levelMaxNodeId: null,
    scan: [],
    isLast: true,
  });

  return steps;
}