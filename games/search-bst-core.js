export const MIN_NODES = 5;
export const MAX_NODES = 12;
export const MIN_MAX_VALUE = 20;
export const MAX_MAX_VALUE = 999;
export const PRESENT_CHANCE = 0.7;

export function randomInteger(rng, minimum, maximum) {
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

// Build a wide, shallow shape: every level is filled between 2 and twice the
// previous level (bounded by the remaining nodes). Values are assigned later
// in inorder, so any shape becomes a valid BST once the sorted values fit it.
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
        side: null,
      });
      id += 1;
    }
  }

  for (let depth = 1; depth < sizes.length; depth += 1) {
    const parents = nodes.filter((node) => node.depth === depth - 1);
    const children = nodes.filter((node) => node.depth === depth);
    shuffle(children, rng);

    // Each parent owns two child slots; shuffling spreads children across
    // different parents while still allowing one parent to take both.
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

  return {
    nodes,
    rootId,
    levels,
    bfsOrder,
    inorderNodes,
    inorder: inorderNodes.map((id) => nodes[id].value),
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

function subtreeValues(nodes, rootId) {
  const values = [];
  const walk = (nodeId) => {
    if (nodeId === null) return;
    const node = nodes[nodeId];
    walk(node.left);
    values.push(node.value);
    walk(node.right);
  };
  walk(rootId);
  return values;
}

export function buildSearchSteps(tree, target) {
  const steps = [
    {
      kind: "intro",
      target,
      rootId: tree.rootId,
      rootValue: tree.nodes[tree.rootId].value,
      nodeCount: tree.nodeCount,
      maxDepth: tree.maxDepth,
      path: [],
      visited: [],
    },
  ];

  let currentId = tree.rootId;
  const path = [];

  while (currentId !== null) {
    const node = tree.nodes[currentId];
    path.push(currentId);
    const relation = target === node.value ? "equal" : target < node.value ? "less" : "greater";
    const direction = relation === "equal" ? "found" : relation === "less" ? "left" : "right";
    const nextId = direction === "left" ? node.left : direction === "right" ? node.right : null;
    const missingSide = direction !== "found" && nextId === null ? direction : null;

    steps.push({
      kind: "visit",
      nodeId: currentId,
      value: node.value,
      target,
      relation,
      direction,
      nextId,
      missingSide,
      depth: node.depth,
      path: path.slice(),
      visited: path.slice(),
    });

    if (relation === "equal") {
      steps.push({
        kind: "found",
        nodeId: currentId,
        value: node.value,
        target,
        direction: "found",
        path: path.slice(),
        visited: path.slice(),
        subtreeValues: subtreeValues(tree.nodes, currentId),
      });
      return steps;
    }

    if (nextId === null) {
      steps.push({
        kind: "missing",
        parentId: currentId,
        parentValue: node.value,
        missingSide: direction,
        target,
        path: path.slice(),
        visited: path.slice(),
      });
      return steps;
    }

    currentId = nextId;
  }

  return steps;
}

function randomMissingValue(tree, maxValue, rng) {
  const values = new Set(tree.inorder);
  const missing = [];
  for (let value = 1; value <= maxValue; value += 1) {
    if (!values.has(value)) missing.push(value);
  }
  if (missing.length === 0) {
    throw new RangeError("maxValue must be greater than the node count for an absent target");
  }
  return missing[randomInteger(rng, 0, missing.length - 1)];
}

export function generateInstance({ count, maxValue, mode = "mixed", rng = Math.random } = {}) {
  if (mode !== "present" && mode !== "absent" && mode !== "mixed") {
    throw new TypeError("mode must be 'present', 'absent', or 'mixed'");
  }
  const tree = createTree(count, maxValue, rng);
  let target;
  if (mode === "present") {
    target = tree.inorder[randomInteger(rng, 0, tree.inorder.length - 1)];
  } else if (mode === "absent") {
    target = randomMissingValue(tree, maxValue, rng);
  } else if (rng() < PRESENT_CHANCE) {
    target = tree.inorder[randomInteger(rng, 0, tree.inorder.length - 1)];
  } else {
    target = randomMissingValue(tree, maxValue, rng);
  }

  const steps = buildSearchSteps(tree, target);
  return {
    tree,
    target,
    mode,
    steps,
    found: steps.at(-1).kind === "found",
    comparisons: steps.filter((step) => step.kind === "visit"),
  };
}