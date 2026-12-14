export const MIN_BST_NODES = 5;
export const MAX_BST_NODES = 11;
export const MIN_BST_VALUE_RANGE = 20;
export const MAX_BST_VALUE_RANGE = 99;

function randomInteger(minimum, maximum, random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

function validateBst(nodes) {
  if (!(nodes instanceof Map)) throw new TypeError("nodes must be a Map");
  if (nodes.size === 0) return;

  for (const [index, value] of nodes) {
    if (!Number.isSafeInteger(index) || index < 1 || !Number.isInteger(value)) {
      throw new TypeError("BST nodes need positive integer indexes and integer values");
    }
    if (index !== 1 && !nodes.has(Math.floor(index / 2))) {
      throw new TypeError("every non-root node must have a parent");
    }
  }

  const seenValues = new Set();
  function verify(index, lower, upper) {
    if (!nodes.has(index)) return;
    const value = nodes.get(index);
    if (value <= lower || value >= upper || seenValues.has(value)) {
      throw new TypeError("nodes must form a BST with unique values");
    }
    seenValues.add(value);
    verify(index * 2, lower, value);
    verify(index * 2 + 1, value, upper);
  }
  verify(1, -Infinity, Infinity);
  if (seenValues.size !== nodes.size) throw new TypeError("all nodes must be reachable from the root");
}

export function generateBst({ nodeCount, valueRange, random = Math.random }) {
  if (!Number.isInteger(nodeCount) || nodeCount < MIN_BST_NODES || nodeCount > MAX_BST_NODES) {
    throw new TypeError(`nodeCount must be an integer from ${MIN_BST_NODES} to ${MAX_BST_NODES}`);
  }
  if (!Number.isInteger(valueRange) || valueRange < MIN_BST_VALUE_RANGE || valueRange > MAX_BST_VALUE_RANGE) {
    throw new TypeError(`valueRange must be an integer from ${MIN_BST_VALUE_RANGE} to ${MAX_BST_VALUE_RANGE}`);
  }
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const candidates = Array.from({ length: valueRange * 2 + 1 }, (_, index) => index - valueRange);
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInteger(0, index, random);
    [candidates[index], candidates[swapIndex]] = [candidates[swapIndex], candidates[index]];
  }
  const values = candidates.slice(0, nodeCount).sort((a, b) => a - b);
  const nodes = new Map();

  function buildBalanced(low, high, index) {
    if (low >= high) return;
    const middle = Math.floor((low + high) / 2);
    nodes.set(index, values[middle]);
    buildBalanced(low, middle, index * 2);
    buildBalanced(middle + 1, high, index * 2 + 1);
  }

  buildBalanced(0, values.length, 1);
  return nodes;
}

export function serializeBst(nodes) {
  validateBst(nodes);
  const values = [];
  function visit(index) {
    if (!nodes.has(index)) return;
    values.push(nodes.get(index));
    visit(index * 2);
    visit(index * 2 + 1);
  }
  visit(1);
  return values;
}

export function deserializeBst(values) {
  if (!Array.isArray(values) || values.some((value) => !Number.isInteger(value))) {
    throw new TypeError("preorder must be an array of integers");
  }
  if (new Set(values).size !== values.length) throw new TypeError("preorder values must be unique");

  const nodes = new Map();
  let cursor = 0;
  function build(lower, upper, index) {
    if (cursor >= values.length) return;
    const value = values[cursor];
    if (value <= lower || value >= upper) return;
    cursor += 1;
    nodes.set(index, value);
    build(lower, value, index * 2);
    build(value, upper, index * 2 + 1);
  }

  build(-Infinity, Infinity, 1);
  if (cursor !== values.length) throw new TypeError("preorder is not a valid BST traversal");
  return nodes;
}

export function buildBstWalkthrough(nodes) {
  const values = serializeBst(nodes);
  const steps = [{
    phase: "serialize",
    kind: "intro",
    encodedValues: [],
    encodedNodes: new Set(),
    sourceFocus: null,
  }];
  const encodedValues = [];
  const encodedNodes = new Set();

  function encode(index) {
    if (!nodes.has(index)) return;
    encodedValues.push(nodes.get(index));
    encodedNodes.add(index);
    steps.push({
      phase: "serialize",
      kind: "visit",
      value: nodes.get(index),
      nodeIndex: index,
      tokenIndex: encodedValues.length - 1,
      encodedValues: [...encodedValues],
      encodedNodes: new Set(encodedNodes),
      sourceFocus: index,
    });
    encode(index * 2);
    encode(index * 2 + 1);
  }
  encode(1);
  steps.push({
    phase: "serialize",
    kind: "done",
    encodedValues: [...encodedValues],
    encodedNodes: new Set(encodedNodes),
    sourceFocus: null,
  });
  steps.push({
    phase: "deserialize",
    kind: "intro",
    encodedValues: [...values],
    restoredNodes: new Map(),
    tokenIndex: null,
    focusIndex: null,
  });

  const restoredNodes = new Map();
  let cursor = 0;
  function decode(lower, upper, index, parentIndex, side) {
    const hasToken = cursor < values.length;
    const value = hasToken ? values[cursor] : null;
    if (!hasToken || value <= lower || value >= upper) {
      steps.push({
        phase: "deserialize",
        kind: "skip",
        encodedValues: [...values],
        value,
        hasToken,
        tokenIndex: hasToken ? cursor : null,
        lower,
        upper,
        parentIndex,
        side,
        focusIndex: parentIndex ?? index,
        restoredNodes: new Map(restoredNodes),
      });
      return;
    }

    const tokenIndex = cursor;
    cursor += 1;
    restoredNodes.set(index, value);
    steps.push({
      phase: "deserialize",
      kind: "create",
      encodedValues: [...values],
      value,
      tokenIndex,
      lower,
      upper,
      parentIndex,
      side,
      focusIndex: index,
      restoredNodes: new Map(restoredNodes),
    });
    decode(lower, value, index * 2, index, "left");
    decode(value, upper, index * 2 + 1, index, "right");
  }
  decode(-Infinity, Infinity, 1, null, "root");
  if (cursor !== values.length) throw new TypeError("preorder is not a valid BST traversal");

  steps.push({
    phase: "done",
    kind: "done",
    encodedValues: [...values],
    encodedNodes: new Set(nodes.keys()),
    restoredNodes: new Map(restoredNodes),
    sourceFocus: null,
    focusIndex: null,
  });
  return steps;
}
