import {
  MAX_BST_NODES,
  MAX_BST_VALUE_RANGE,
  MIN_BST_NODES,
  MIN_BST_VALUE_RANGE,
  generateBst,
  serializeBst,
} from "./serialize-bst-core.js";

function randomInteger(minimum, maximum, random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

function cloneTree(node) {
  if (!node) return null;
  return {
    id: node.id,
    value: node.value,
    left: cloneTree(node.left),
    right: cloneTree(node.right),
  };
}

function mapToTree(nodes, index = 1) {
  if (!nodes.has(index)) return null;
  return {
    id: index,
    value: nodes.get(index),
    left: mapToTree(nodes, index * 2),
    right: mapToTree(nodes, index * 2 + 1),
  };
}

export function treeToNodeMap(root) {
  const nodes = new Map();
  function visit(node, index) {
    if (!node) return;
    nodes.set(index, node.value);
    visit(node.left, index * 2);
    visit(node.right, index * 2 + 1);
  }
  visit(root, 1);
  return nodes;
}

export function generateDeleteExample({ nodeCount, valueRange, random = Math.random }) {
  if (!Number.isInteger(nodeCount) || nodeCount < MIN_BST_NODES || nodeCount > MAX_BST_NODES) {
    throw new TypeError(`nodeCount must be an integer from ${MIN_BST_NODES} to ${MAX_BST_NODES}`);
  }
  if (!Number.isInteger(valueRange) || valueRange < MIN_BST_VALUE_RANGE || valueRange > MAX_BST_VALUE_RANGE) {
    throw new TypeError(`valueRange must be an integer from ${MIN_BST_VALUE_RANGE} to ${MAX_BST_VALUE_RANGE}`);
  }
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const nodes = generateBst({ nodeCount, valueRange, random });
  const candidates = [...nodes].filter(([index]) => nodes.has(index * 2) && nodes.has(index * 2 + 1));
  const [targetIndex, targetValue] = candidates[randomInteger(0, candidates.length - 1, random)];
  return { nodes, targetIndex, targetValue };
}

export function buildDeleteBstSteps(nodes, targetValue) {
  serializeBst(nodes);
  if (!Number.isInteger(targetValue) || ![...nodes.values()].includes(targetValue)) {
    throw new TypeError("targetValue must exist in the BST");
  }

  let root = mapToTree(nodes);
  const pathIds = new Set();
  const steps = [{
    kind: "intro",
    tree: cloneTree(root),
    pathIds: new Set(),
    focusId: null,
    targetValue,
  }];
  let parent = null;
  let side = null;
  let current = root;

  while (current && current.value !== targetValue) {
    const direction = targetValue < current.value ? "left" : "right";
    pathIds.add(current.id);
    steps.push({
      kind: "search",
      tree: cloneTree(root),
      pathIds: new Set(pathIds),
      focusId: current.id,
      targetValue,
      currentValue: current.value,
      direction,
    });
    parent = current;
    side = direction;
    current = current[direction];
  }

  if (!current) throw new TypeError("targetValue must exist in the BST");
  pathIds.add(current.id);
  steps.push({
    kind: "found",
    tree: cloneTree(root),
    pathIds: new Set(pathIds),
    focusId: current.id,
    targetValue,
    currentValue: current.value,
  });

  if (current.left && current.right) {
    let successorParent = current;
    let successor = current.right;
    steps.push({
      kind: "successor-start",
      tree: cloneTree(root),
      pathIds: new Set(pathIds),
      focusId: successor.id,
      targetValue,
      currentValue: current.value,
      successorValue: successor.value,
    });

    while (successor.left) {
      steps.push({
        kind: "successor-left",
        tree: cloneTree(root),
        pathIds: new Set(pathIds),
        focusId: successor.id,
        targetValue,
        successorValue: successor.value,
        nextSuccessorValue: successor.left.value,
      });
      successorParent = successor;
      successor = successor.left;
    }

    pathIds.add(successor.id);
    steps.push({
      kind: "successor-found",
      tree: cloneTree(root),
      pathIds: new Set(pathIds),
      focusId: successor.id,
      targetValue,
      successorValue: successor.value,
    });

    const removedValue = successor.value;
    current.value = successor.value;
    steps.push({
      kind: "copy-successor",
      tree: cloneTree(root),
      pathIds: new Set(pathIds),
      focusId: current.id,
      successorId: successor.id,
      targetValue,
      successorValue: successor.value,
      removedValue,
    });

    if (successorParent === current) current.right = successor.right;
    else successorParent.left = successor.right;
    steps.push({
      kind: "unlink-successor",
      tree: cloneTree(root),
      pathIds: new Set(pathIds),
      focusId: successorParent.id,
      successorId: successor.id,
      targetValue,
      successorValue: successor.value,
      removedValue,
      replacementValue: successor.right?.value ?? null,
    });
  } else {
    const replacement = current.left ?? current.right;
    const removedValue = current.value;
    if (parent === null) root = replacement;
    else parent[side] = replacement;
    steps.push({
      kind: "replace-with-child",
      tree: cloneTree(root),
      pathIds: new Set(pathIds),
      focusId: parent?.id ?? replacement?.id ?? null,
      targetValue,
      removedValue,
      replacementValue: replacement?.value ?? null,
      side: side ?? "root",
    });
  }

  steps.push({
    kind: "done",
    tree: cloneTree(root),
    pathIds: new Set(),
    focusId: null,
    targetValue,
    removedValue: targetValue,
    resultNodes: treeToNodeMap(root),
  });
  return steps;
}
