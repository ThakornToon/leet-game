export const MIN_NODE_COUNT = 5;
export const MAX_NODE_COUNT = 16;
export const MIN_CHILDREN = 2;
export const MAX_CHILDREN = 4;

function randomInteger(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
}

export function generateNaryTree({ nodeCount, maxChildren, random = Math.random }) {
  if (!Number.isInteger(nodeCount) || nodeCount < MIN_NODE_COUNT || nodeCount > MAX_NODE_COUNT) {
    throw new TypeError(`nodeCount must be an integer from ${MIN_NODE_COUNT} to ${MAX_NODE_COUNT}`);
  }
  if (!Number.isInteger(maxChildren) || maxChildren < MIN_CHILDREN || maxChildren > MAX_CHILDREN) {
    throw new TypeError(`maxChildren must be an integer from ${MIN_CHILDREN} to ${MAX_CHILDREN}`);
  }
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const nodes = [{ id: 1, value: 0, parentId: null, children: [], level: 0 }];
  let nextId = 2;
  for (let parentIndex = 0; nextId <= nodeCount; parentIndex += 1) {
    const parent = nodes[parentIndex];
    const remaining = nodeCount - nextId + 1;
    const childCount = randomInteger(1, Math.min(maxChildren, remaining), random);
    for (let childIndex = 0; childIndex < childCount; childIndex += 1) {
      const child = {
        id: nextId,
        value: 0,
        parentId: parent.id,
        children: [],
        level: parent.level + 1,
      };
      nodes.push(child);
      parent.children.push(child.id);
      nextId += 1;
    }
  }

  const values = Array.from({ length: nodeCount }, (_, index) => index + 1);
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
  }
  nodes.forEach((node, index) => {
    node.value = values[index];
  });
  return nodes;
}

export function buildNaryLevelOrderSteps(nodes) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new TypeError("nodes must be a non-empty array");
  }

  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (byId.size !== nodes.length) throw new TypeError("node ids must be unique");
  const roots = nodes.filter((node) => node.parentId === null);
  if (roots.length !== 1) throw new TypeError("tree must have exactly one root");

  const root = roots[0];
  const queue = [root.id];
  const visited = new Set();
  const levels = [];
  const steps = [{
    kind: "intro",
    queue: [...queue],
    node: null,
    enqueued: [],
    level: 0,
    completedLevel: null,
    levels: [],
    currentLevel: [],
    processedCount: 0,
  }];
  let levelRemaining = 1;
  let currentLevel = [];
  let processedCount = 0;

  while (queue.length > 0) {
    const nodeId = queue.shift();
    const node = byId.get(nodeId);
    if (!node || visited.has(nodeId)) throw new TypeError("tree contains an invalid child link");
    visited.add(nodeId);
    currentLevel.push(node.value);
    processedCount += 1;

    const children = node.children.map((childId) => {
      const child = byId.get(childId);
      if (!child || child.parentId !== node.id || child.level !== node.level + 1) {
        throw new TypeError("tree contains an invalid child link");
      }
      return child;
    });
    queue.push(...children.map((child) => child.id));
    levelRemaining -= 1;

    let completedLevel = null;
    if (levelRemaining === 0) {
      completedLevel = [...currentLevel];
      levels.push(completedLevel);
      currentLevel = [];
      levelRemaining = queue.length;
    }

    steps.push({
      kind: "visit",
      queue: [...queue],
      node: { id: node.id, value: node.value, level: node.level },
      enqueued: children.map(({ id, value }) => ({ id, value })),
      level: node.level,
      completedLevel,
      levels: levels.map((values) => [...values]),
      currentLevel: [...currentLevel],
      processedCount,
    });
  }

  if (visited.size !== nodes.length) throw new TypeError("tree contains unreachable nodes");
  steps.push({
    kind: "done",
    queue: [],
    node: null,
    enqueued: [],
    level: levels.length,
    completedLevel: null,
    levels: levels.map((values) => [...values]),
    currentLevel: [],
    processedCount,
  });
  return steps;
}
