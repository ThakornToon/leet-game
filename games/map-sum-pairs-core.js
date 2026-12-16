export const MIN_OPERATIONS = 4;
export const MAX_OPERATIONS = 10;
export const MIN_VALUE = 1;
export const MAX_VALUE = 20;

const WORD_FAMILIES = [
  ["apple", "app", "apply", "apex", "apricot"],
  ["code", "coder", "coding", "cold", "coin"],
  ["tree", "trie", "try", "train", "trap"],
  ["cat", "car", "card", "care", "cattle"],
  ["plan", "plant", "play", "plate", "plain"],
  ["stone", "store", "storm", "stock", "stop"],
];

function randomInt(random, minimum, maximum) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

function commonPrefix(first, second) {
  let length = 0;
  while (length < first.length && first[length] === second[length]) length += 1;
  return first.slice(0, length);
}

function missingExtension(words) {
  for (const word of words) {
    for (let length = 1; length <= word.length; length += 1) {
      const prefix = word.slice(0, length);
      const nextChars = new Set();
      for (const candidate of words) {
        if (candidate.startsWith(prefix) && candidate.length > length) {
          nextChars.add(candidate[length]);
        }
      }
      for (let code = 97; code <= 122; code += 1) {
        const char = String.fromCharCode(code);
        if (!nextChars.has(char)) return prefix + char;
      }
    }
  }
  return "zzz";
}

export function randomizeMapSum(
  { operationLimit = 7, valueLimit = 9 } = {},
  random = Math.random,
) {
  if (!Number.isInteger(operationLimit) || operationLimit < MIN_OPERATIONS || operationLimit > MAX_OPERATIONS) {
    throw new RangeError(`operationLimit must be ${MIN_OPERATIONS}–${MAX_OPERATIONS}`);
  }
  if (!Number.isInteger(valueLimit) || valueLimit < MIN_VALUE || valueLimit > MAX_VALUE) {
    throw new RangeError(`valueLimit must be ${MIN_VALUE}–${MAX_VALUE}`);
  }
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const operationCount = randomInt(random, MIN_OPERATIONS, operationLimit);
  const family = WORD_FAMILIES[randomInt(random, 0, WORD_FAMILIES.length - 1)];
  const words = [...family];
  for (let index = words.length - 1; index > 0; index -= 1) {
    const other = randomInt(random, 0, index);
    [words[index], words[other]] = [words[other], words[index]];
  }
  const [firstWord, secondWord] = words;
  const prefix = commonPrefix(firstWord, secondWord);
  const nextValue = () => randomInt(random, MIN_VALUE, valueLimit);
  // Occasionally end with a prefix that does not exist, so the walkthrough shows the early return 0.
  const finalPrefix = random() < 0.3 ? missingExtension(words) : prefix;
  const operations = [
    { type: "insert", key: firstWord, value: nextValue() },
    { type: "insert", key: secondWord, value: nextValue() },
  ];

  if (operationCount === MIN_OPERATIONS) {
    operations.push(
      { type: "insert", key: firstWord, value: nextValue() },
      { type: "sum", prefix: finalPrefix },
    );
    return operations;
  }

  operations.push(
    { type: "sum", prefix },
    { type: "insert", key: firstWord, value: nextValue() },
  );
  let wordIndex = 2;
  while (operations.length < operationCount - 1) {
    if (random() < 0.5) {
      const key = words[wordIndex % words.length];
      wordIndex += 1;
      operations.push({ type: "insert", key, value: nextValue() });
    } else {
      const key = words[randomInt(random, 0, words.length - 1)];
      const queryPrefix = random() < 0.7 ? prefix : key;
      operations.push({ type: "sum", prefix: queryPrefix });
    }
  }
  operations.push({ type: "sum", prefix: finalPrefix });
  return operations;
}

function createNode() {
  return {
    children: Object.create(null),
    prefixSum: 0,
    terminal: false,
    word: null,
  };
}

function snapshotValues(values) {
  return [...values].map(([key, value]) => [key, value]);
}

function copyResults(results) {
  return results.map((result) => ({
    ...result,
    matches: result.matches.map(([key, value]) => [key, value]),
  }));
}

function serializeTrie(node, prefix = "") {
  return {
    prefix,
    prefixSum: node.prefixSum,
    terminal: node.terminal,
    word: node.word,
    children: Object.keys(node.children)
      .sort()
      .map((char) => serializeTrie(node.children[char], prefix + char)),
  };
}

function countTrieNodes(node) {
  let count = 1;
  for (const child of Object.values(node.children)) {
    count += countTrieNodes(child);
  }
  return count;
}

function insertTrie(root, values, key, value) {
  const isUpdate = values.has(key);
  const previousValue = isUpdate ? values.get(key) : null;
  const delta = value - (isUpdate ? previousValue : 0);
  values.set(key, value);

  const updates = [];
  let node = root;
  let prefix = "";
  for (const char of key) {
    if (!node.children[char]) node.children[char] = createNode();
    const child = node.children[char];
    const before = child.prefixSum;
    child.prefixSum += delta;
    node = child;
    prefix += char;
    updates.push({ prefix, char, before, after: child.prefixSum, delta });
  }
  node.terminal = true;
  node.word = key;

  return { isUpdate, previousValue, delta, updates };
}

function traverseTrie(root, prefix) {
  const path = [];
  let node = root;
  let missingAt = -1;
  for (let index = 0; index < prefix.length; index += 1) {
    const char = prefix[index];
    const child = node.children[char];
    if (!child) {
      missingAt = index;
      break;
    }
    node = child;
    path.push({
      index,
      char,
      prefix: prefix.slice(0, index + 1),
      prefixSum: node.prefixSum,
    });
  }
  return {
    path,
    missingAt,
    total: missingAt === -1 ? node.prefixSum : 0,
  };
}

function matchingWords(values, prefix, missingAt) {
  if (missingAt !== -1) return [];
  return [...values]
    .filter(([word]) => word.startsWith(prefix))
    .map(([key, value]) => [key, value]);
}

export function buildMapSumSteps(operations) {
  const root = createNode();
  const values = new Map();
  const results = [];
  const steps = [
    {
      kind: "intro",
      entries: [],
      previousEntries: [],
      results: [],
      operation: null,
      operationIndex: -1,
      processed: 0,
      trie: serializeTrie(root),
      nodeCount: countTrieNodes(root),
    },
  ];

  operations.forEach((operation, operationIndex) => {
    if (operation.type === "insert") {
      const previousEntries = snapshotValues(values);
      const inserted = insertTrie(root, values, operation.key, operation.value);
      steps.push({
        kind: "insert",
        entries: snapshotValues(values),
        previousEntries,
        results: copyResults(results),
        operation: { ...operation },
        operationIndex,
        processed: operationIndex + 1,
        key: operation.key,
        value: operation.value,
        previousValue: inserted.previousValue,
        isUpdate: inserted.isUpdate,
        delta: inserted.delta,
        updates: inserted.updates,
        trie: serializeTrie(root),
        nodeCount: countTrieNodes(root),
      });
      return;
    }

    const traversal = traverseTrie(root, operation.prefix);

    traversal.path.forEach((node, index) => {
      steps.push({
        kind: "traverse",
        entries: snapshotValues(values),
        results: copyResults(results),
        operation: { ...operation },
        operationIndex,
        processed: operationIndex,
        prefix: operation.prefix,
        index,
        char: node.char,
        prefixSoFar: node.prefix,
        path: traversal.path,
        missingAt: -1,
        nodePrefixSum: node.prefixSum,
        trie: serializeTrie(root),
        nodeCount: countTrieNodes(root),
      });
    });

    if (traversal.missingAt !== -1) {
      steps.push({
        kind: "traverse",
        entries: snapshotValues(values),
        results: copyResults(results),
        operation: { ...operation },
        operationIndex,
        processed: operationIndex,
        prefix: operation.prefix,
        index: traversal.missingAt,
        char: operation.prefix[traversal.missingAt],
        prefixSoFar: operation.prefix.slice(0, traversal.missingAt),
        path: traversal.path,
        missingAt: traversal.missingAt,
        nodePrefixSum: null,
        trie: serializeTrie(root),
        nodeCount: countTrieNodes(root),
      });
    }

    const matches = matchingWords(values, operation.prefix, traversal.missingAt);
    const result = { prefix: operation.prefix, total: traversal.total, matches, missingAt: traversal.missingAt };
    results.push(result);
    steps.push({
      kind: "sum",
      entries: snapshotValues(values),
      results: copyResults(results),
      operation: { ...operation },
      operationIndex,
      processed: operationIndex + 1,
      prefix: operation.prefix,
      path: traversal.path,
      missingAt: traversal.missingAt,
      total: traversal.total,
      matches,
      trie: serializeTrie(root),
      nodeCount: countTrieNodes(root),
    });
  });

  steps.push({
    kind: "done",
    entries: snapshotValues(values),
    results: copyResults(results),
    operation: null,
    operationIndex: operations.length - 1,
    processed: operations.length,
    trie: serializeTrie(root),
    nodeCount: countTrieNodes(root),
  });

  return steps;
}

function buildIntroStep() {
  const root = createNode();
  return {
    kind: "intro",
    entries: [],
    results: [],
    operation: null,
    operationIndex: -1,
    processed: 0,
    trie: serializeTrie(root),
    nodeCount: countTrieNodes(root),
  };
}

function pathSnapshot(path) {
  return path.map((node) => ({ prefix: node.prefix, prefixSum: node.prefixSum }));
}

export function buildMapWalkSteps(operations) {
  const root = createNode();
  const values = new Map();
  const results = [];
  const steps = [buildIntroStep()];

  operations.forEach((operation, operationIndex) => {
    const entries = () => snapshotValues(values);
    const resultCopies = () => copyResults(results);

    if (operation.type === "insert") {
      const isUpdate = values.has(operation.key);
      const previousValue = isUpdate ? values.get(operation.key) : null;
      const delta = operation.value - (isUpdate ? previousValue : 0);
      values.set(operation.key, operation.value);

      let node = root;
      let prefix = "";
      const path = [];
      for (let index = 0; index < operation.key.length; index += 1) {
        const char = operation.key[index];
        const existed = Object.prototype.hasOwnProperty.call(node.children, char);
        const child = existed ? node.children[char] : createNode();
        if (!existed) node.children[char] = child;
        const before = child.prefixSum;
        child.prefixSum += delta;
        node = child;
        prefix += char;
        path.push({
          index,
          char,
          prefix,
          prefixSum: child.prefixSum,
          before,
          after: child.prefixSum,
          created: !existed,
        });

        steps.push({
          kind: "insert-char",
          entries: entries(),
          results: resultCopies(),
          operation: { ...operation },
          operationIndex,
          processed: operationIndex,
          key: operation.key,
          value: operation.value,
          previousValue,
          isUpdate,
          delta,
          index,
          char,
          prefixSoFar: prefix,
          path: pathSnapshot(path),
          created: !existed,
          before,
          after: child.prefixSum,
          trie: serializeTrie(root),
          nodeCount: countTrieNodes(root),
        });
      }

      node.terminal = true;
      node.word = operation.key;
      steps.push({
        kind: "insert-done",
        entries: entries(),
        results: resultCopies(),
        operation: { ...operation },
        operationIndex,
        processed: operationIndex + 1,
        key: operation.key,
        value: operation.value,
        previousValue,
        isUpdate,
        delta,
        index: operation.key.length - 1,
        char: operation.key[operation.key.length - 1],
        prefixSoFar: operation.key,
        path: pathSnapshot(path),
        trie: serializeTrie(root),
        nodeCount: countTrieNodes(root),
      });
      return;
    }

    let node = root;
    let prefix = "";
    const path = [];
    let missingAt = -1;
    for (let index = 0; index < operation.prefix.length; index += 1) {
      const char = operation.prefix[index];
      const child = node.children[char];
      if (!child) {
        missingAt = index;
        break;
      }
      node = child;
      prefix += char;
      path.push({ index, char, prefix, prefixSum: node.prefixSum });

      steps.push({
        kind: "sum-char",
        entries: entries(),
        results: resultCopies(),
        operation: { ...operation },
        operationIndex,
        processed: operationIndex,
        prefix: operation.prefix,
        index,
        char,
        prefixSoFar: prefix,
        path: pathSnapshot(path),
        nodePrefixSum: node.prefixSum,
        missingAt: -1,
        trie: serializeTrie(root),
        nodeCount: countTrieNodes(root),
      });
    }

    const total = missingAt === -1 ? node.prefixSum : 0;
    const matches = missingAt === -1
      ? [...values]
          .filter(([word]) => word.startsWith(operation.prefix))
          .map(([word, value]) => [word, value])
      : [];
    const result = { prefix: operation.prefix, total, matches, missingAt };
    results.push(result);
    steps.push({
      kind: "sum-done",
      entries: entries(),
      results: copyResults(results),
      operation: { ...operation },
      operationIndex,
      processed: operationIndex + 1,
      prefix: operation.prefix,
      prefixSoFar: missingAt === -1 ? operation.prefix : path[path.length - 1].prefix,
      path: pathSnapshot(path),
      missingAt,
      total,
      matches,
      trie: serializeTrie(root),
      nodeCount: countTrieNodes(root),
    });
  });

  steps.push({
    kind: "done",
    entries: snapshotValues(values),
    results: copyResults(results),
    operation: null,
    operationIndex: operations.length,
    processed: operations.length,
    trie: serializeTrie(root),
    nodeCount: countTrieNodes(root),
  });

  return steps;
}