export const MIN_MAIN_NODES = 4;
export const MAX_MAIN_NODES = 12;
export const MIN_MAX_VALUE = 20;
export const MAX_MAX_VALUE = 99;
export const MIN_CANDIDATE_NODES = 1;
export const MAX_CANDIDATE_NODES = 7;

const EXACT_CHANCE = 0.45;
const NEAR_CHANCE = 0.3;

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

function validateTreeParameters(count, maxValue) {
  if (!Number.isInteger(count) || count < 1 || count > MAX_MAIN_NODES) {
    throw new RangeError(`count must be an integer between 1 and ${MAX_MAIN_NODES}`);
  }
  if (!Number.isInteger(maxValue) || maxValue < MIN_MAX_VALUE || maxValue > MAX_MAX_VALUE) {
    throw new RangeError(`maxValue must be an integer between ${MIN_MAX_VALUE} and ${MAX_MAX_VALUE}`);
  }
  if (maxValue < count) {
    throw new RangeError("maxValue must be at least the number of nodes so values can be unique");
  }
}

function validateParameters(mainNodes, maxValue, candidateNodes) {
  if (!Number.isInteger(mainNodes) || mainNodes < MIN_MAIN_NODES || mainNodes > MAX_MAIN_NODES) {
    throw new RangeError(`mainNodes must be an integer between ${MIN_MAIN_NODES} and ${MAX_MAIN_NODES}`);
  }
  validateTreeParameters(mainNodes, maxValue);
  if (!Number.isInteger(candidateNodes) || candidateNodes < MIN_CANDIDATE_NODES || candidateNodes > MAX_CANDIDATE_NODES) {
    throw new RangeError(`candidateNodes must be an integer between ${MIN_CANDIDATE_NODES} and ${MAX_CANDIDATE_NODES}`);
  }
}

// Build a level-sized shape: each level is filled between 2 and twice the
// previous level, so the tree stays wide and shallow instead of collapsing
// into a deep chain.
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
      nodes.push({ id, value: 0, left: null, right: null, parent: null, depth, side: null });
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

export function analyzeTree(nodes, rootId = 0) {
  if (!Array.isArray(nodes) || nodes.length === 0) throw new TypeError("nodes must be a non-empty array");
  if (!nodes.some((node) => node.id === rootId)) throw new RangeError(`root ${rootId} not found`);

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

  if (seen.size !== nodes.length) throw new Error("tree nodes must form one connected tree");

  return {
    nodes,
    rootId,
    levels,
    bfsOrder,
    deepestLevel: levels.length - 1,
    nodeCount: nodes.length,
  };
}

export function createTree(count, maxValue, rng = Math.random) {
  validateTreeParameters(count, maxValue);

  let tree = null;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const values = shuffle(Array.from({ length: maxValue }, (_, index) => index + 1), rng).slice(0, count);
    const nodes = buildShape(count, rng);
    nodes.forEach((node, index) => {
      node.value = values[index];
    });
    tree = analyzeTree(nodes, 0);
    // Prefer a bottom level with more than one node for count 4+ so the
    // "leftmost vs rightmost" style comparisons are visible; for a subtree
    // game any valid shape is fine, so accept the first complete tree.
    if (count < 4 || tree.levels[tree.levels.length - 1].length >= 1) break;
  }

  return tree;
}

export function preorder(nodes, rootId = 0) {
  const order = [];
  const visit = (id) => {
    if (id === null) return;
    order.push(id);
    visit(nodes[id].left);
    visit(nodes[id].right);
  };
  visit(rootId);
  return order;
}

export function isSame(mainTree, mainId, candidateTree, candidateId, trace = []) {
  if (mainId === null && candidateId === null) return true;
  if (mainId === null || candidateId === null) {
    trace.push({
      mainId,
      subId: candidateId,
      mainValue: mainId === null ? null : mainTree.nodes[mainId].value,
      subValue: candidateId === null ? null : candidateTree.nodes[candidateId].value,
      relation: "one-null",
    });
    return false;
  }
  const mainNode = mainTree.nodes[mainId];
  const candidateNode = candidateTree.nodes[candidateId];
  if (mainNode.value !== candidateNode.value) {
    trace.push({
      mainId,
      subId: candidateId,
      mainValue: mainNode.value,
      subValue: candidateNode.value,
      relation: "value-differs",
    });
    return false;
  }
  trace.push({
    mainId,
    subId: candidateId,
    mainValue: mainNode.value,
    subValue: candidateNode.value,
    relation: "equal",
  });
  if (!isSame(mainTree, mainNode.left, candidateTree, candidateNode.left, trace)) return false;
  return isSame(mainTree, mainNode.right, candidateTree, candidateNode.right, trace);
}

export function findSubtreeRoot(main, candidate) {
  for (const id of preorder(main.nodes, main.rootId)) {
    if (isSame(main, id, candidate, candidate.rootId)) return id;
  }
  return null;
}

function subtreeSizes(main) {
  const sizes = new Array(main.nodes.length).fill(0);
  const order = [];
  const visit = (id) => {
    let size = 1;
    if (main.nodes[id].left !== null) size += visit(main.nodes[id].left);
    if (main.nodes[id].right !== null) size += visit(main.nodes[id].right);
    sizes[id] = size;
    order.push(id);
    return size;
  };
  visit(main.rootId);
  return { sizes, order };
}

// Pick a non-root subtree whose size fits the candidate ceiling. Prefer an
// exact size, then the largest available, then fall back to the root only
// when no non-root subtree exists.
function pickSubtreeRoot(main, ceiling, rng) {
  const { sizes, order } = subtreeSizes(main);
  const nonRoot = order.filter((id) => id !== main.rootId && sizes[id] <= ceiling);
  const poolSource = nonRoot.length > 0 ? nonRoot : order;
  const largest = Math.max(...poolSource.map((id) => sizes[id]));
  const pool = poolSource.filter((id) => sizes[id] === largest);
  if (pool.length === 0) return null;
  if (nonRoot.length > 0) {
    const exact = nonRoot.filter((id) => sizes[id] === ceiling);
    const exactPool = exact.length > 0 ? exact : pool;
    return exactPool[Math.floor(rng() * exactPool.length)];
  }
  return pool[Math.floor(rng() * pool.length)];
}

function cloneSubtree(main, rootId) {
  const nodes = [];
  let nextId = 0;
  const build = (id, parentId, side, depth) => {
    const source = main.nodes[id];
    const node = { id: nextId, value: source.value, left: null, right: null, parent: parentId, depth, side };
    nodes.push(node);
    nextId += 1;
    if (source.left !== null) node.left = build(source.left, node.id, "left", depth + 1);
    if (source.right !== null) node.right = build(source.right, node.id, "right", depth + 1);
    return node.id;
  };
  build(rootId, null, null, 0);
  return { nodes, rootId: 0, sourceRootId: rootId };
}

function isSubtree(main, candidate) {
  return findSubtreeRoot(main, candidate) !== null;
}

// Clone a subtree and change one value until the result is provably not a
// subtree of the main tree (a clone can accidentally equal a different branch).
function makeNearCandidate(main, rootId, rng, maxValue) {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const candidate = cloneSubtree(main, rootId);
    const leaves = candidate.nodes.filter((node) => node.left === null && node.right === null);
    const pool = leaves.length > 0 ? leaves : candidate.nodes;
    const target = pool[Math.floor(rng() * pool.length)];
    const used = new Set(candidate.nodes.map((node) => node.value));
    let value = randomInteger(rng, 1, maxValue);
    let guard = 0;
    while (used.has(value) && guard < 1000) {
      value = randomInteger(rng, 1, maxValue);
      guard += 1;
    }
    target.value = value;
    if (!isSubtree(main, candidate)) return { candidate, mode: "near" };
  }
  // Last resort: change the root value of a fresh clone.
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const candidate = cloneSubtree(main, rootId);
    const root = candidate.nodes[candidate.rootId];
    let value = randomInteger(rng, 1, maxValue);
    let guard = 0;
    while (value === root.value && guard < 1000) {
      value = randomInteger(rng, 1, maxValue);
      guard += 1;
    }
    root.value = value;
    if (!isSubtree(main, candidate)) return { candidate, mode: "near" };
  }
  throw new Error("could not build a non-matching near candidate");
}

function makeDifferentCandidate(main, candidateCeiling, maxValue, rng) {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const count = randomInteger(rng, 1, candidateCeiling);
    const candidate = createTree(count, maxValue, rng);
    if (!isSubtree(main, candidate)) return { candidate, mode: "different" };
  }
  const rootId = pickSubtreeRoot(main, candidateCeiling, rng) ?? main.rootId;
  return makeNearCandidate(main, rootId, rng, maxValue);
}

export function buildSteps(main, candidate) {
  const tries = [];
  let foundId = null;

  for (const id of preorder(main.nodes, main.rootId)) {
    const trace = [];
    const ok = isSame(main, id, candidate, candidate.rootId, trace);
    const step = {
      kind: "try",
      index: tries.length,
      mainNodeId: id,
      mainValue: main.nodes[id].value,
      candidateRootId: candidate.rootId,
      candidateRootValue: candidate.nodes[candidate.rootId].value,
      comparisons: trace,
      result: ok ? "match" : "mismatch",
      mismatch: ok ? null : trace[trace.length - 1],
      comparisonCount: trace.length,
    };
    tries.push(step);
    if (ok) {
      foundId = id;
      break;
    }
  }

  const steps = [
    {
      kind: "intro",
      mainNodeId: main.rootId,
      mainValue: main.nodes[main.rootId].value,
      candidateRootId: candidate.rootId,
      candidateRootValue: candidate.nodes[candidate.rootId].value,
      comparisons: [],
      result: null,
      mismatch: null,
      comparisonCount: 0,
    },
    ...tries,
    {
      kind: "done",
      answer: foundId !== null,
      answerNodeId: foundId,
      answerValue: foundId === null ? null : main.nodes[foundId].value,
      lastTry: tries[tries.length - 1] ?? null,
      triedCount: tries.length,
      comparisonCount: tries.reduce((sum, tryStep) => sum + tryStep.comparisonCount, 0),
    },
  ];

  return { steps, foundId, tries };
}

export function generateGame({ mainNodes, maxValue, candidateNodes, rng = Math.random } = {}) {
  validateParameters(mainNodes, maxValue, candidateNodes);

  const main = createTree(mainNodes, maxValue, rng);
  let candidate;
  let mode;

  const roll = rng();
  if (roll < EXACT_CHANCE) {
    const rootId = pickSubtreeRoot(main, candidateNodes, rng);
    if (rootId === null) throw new Error("no candidate subtree available");
    candidate = cloneSubtree(main, rootId);
    mode = "exact";
  } else if (roll < EXACT_CHANCE + NEAR_CHANCE) {
    const rootId = pickSubtreeRoot(main, candidateNodes, rng) ?? main.rootId;
    const built = makeNearCandidate(main, rootId, rng, maxValue);
    candidate = built.candidate;
    mode = "near";
  } else {
    const built = makeDifferentCandidate(main, candidateNodes, maxValue, rng);
    candidate = built.candidate;
    mode = "different";
  }

  const { steps, foundId } = buildSteps(main, candidate);
  return {
    main,
    candidate,
    mode,
    steps,
    answer: foundId !== null,
    answerNodeId: foundId,
    answerValue: foundId === null ? null : main.nodes[foundId].value,
    parameters: { mainNodes, maxValue, candidateNodes },
  };
}