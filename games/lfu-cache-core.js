export const MIN_CACHE_CAPACITY = 2;
export const MAX_CACHE_CAPACITY = 5;
export const MIN_OPERATION_LIMIT = 8;
export const MAX_OPERATION_LIMIT = 20;

function randomInteger(minimum, maximum, random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

function validateCapacity(capacity) {
  if (
    !Number.isInteger(capacity) ||
    capacity < MIN_CACHE_CAPACITY ||
    capacity > MAX_CACHE_CAPACITY
  ) {
    throw new TypeError(
      `capacity must be an integer from ${MIN_CACHE_CAPACITY} to ${MAX_CACHE_CAPACITY}`,
    );
  }
}

function snapshotBuckets(cache) {
  const grouped = new Map();
  for (const [key, entry] of cache) {
    if (!grouped.has(entry.frequency)) grouped.set(entry.frequency, []);
    grouped.get(entry.frequency).push({
      key,
      value: entry.value,
      frequency: entry.frequency,
      lastUsed: entry.lastUsed,
    });
  }
  return [...grouped]
    .sort(([first], [second]) => first - second)
    .map(([frequency, entries]) => ({
      frequency,
      entries: entries.sort((first, second) => first.lastUsed - second.lastUsed),
    }));
}

export function buildLfuSteps(capacity, operations) {
  validateCapacity(capacity);
  if (!Array.isArray(operations)) throw new TypeError("operations must be an array");

  operations.forEach((operation) => {
    if (
      !operation ||
      !["get", "put"].includes(operation.type) ||
      typeof operation.key !== "string" ||
      !operation.key.trim() ||
      (operation.type === "put" && operation.value === undefined)
    ) {
      throw new TypeError("each operation must be a valid get or put with a key");
    }
  });

  const cache = new Map();
  let clock = 0;
  let evictionCount = 0;
  const getBuckets = () => snapshotBuckets(cache);
  const getMinimumFrequency = () => getBuckets()[0]?.frequency ?? null;
  const steps = [{
    kind: "intro",
    capacity,
    operation: null,
    operationIndex: 0,
    result: null,
    evictedKey: null,
    buckets: [],
    size: 0,
    minimumFrequency: null,
  }];

  operations.forEach((operation, index) => {
    const stored = cache.get(operation.key);
    let result;
    let evictedKey = null;

    if (operation.type === "get") {
      if (!stored) {
        result = { kind: "miss", key: operation.key };
      } else {
        const previousFrequency = stored.frequency;
        stored.frequency += 1;
        stored.lastUsed = clock++;
        result = {
          kind: "hit",
          key: operation.key,
          value: stored.value,
          previousFrequency,
          frequency: stored.frequency,
        };
      }
    } else if (stored) {
      const previousFrequency = stored.frequency;
      stored.value = operation.value;
      stored.frequency += 1;
      stored.lastUsed = clock++;
      result = {
        kind: "update",
        key: operation.key,
        value: stored.value,
        previousFrequency,
        frequency: stored.frequency,
      };
    } else {
      if (cache.size === capacity) {
        const victim = [...cache].reduce((leastUsed, entry) => {
          if (!leastUsed) return entry;
          const current = entry[1];
          const least = leastUsed[1];
          return current.frequency < least.frequency ||
            (current.frequency === least.frequency && current.lastUsed < least.lastUsed)
            ? entry
            : leastUsed;
        }, null);
        evictedKey = victim[0];
        cache.delete(evictedKey);
        evictionCount += 1;
      }
      cache.set(operation.key, {
        value: operation.value,
        frequency: 1,
        lastUsed: clock++,
      });
      result = {
        kind: "insert",
        key: operation.key,
        value: operation.value,
      };
    }

    steps.push({
      kind: "operation",
      capacity,
      operation: { ...operation },
      operationIndex: index + 1,
      result,
      evictedKey,
      buckets: getBuckets(),
      size: cache.size,
      minimumFrequency: getMinimumFrequency(),
    });
  });

  steps.push({
    kind: "done",
    capacity,
    operation: null,
    operationIndex: operations.length,
    result: null,
    evictedKey: null,
    buckets: getBuckets(),
    size: cache.size,
    minimumFrequency: getMinimumFrequency(),
    evictionCount,
  });
  return steps;
}

export function generateLfuOperations({ capacity, operationLimit, random = Math.random }) {
  validateCapacity(capacity);
  if (typeof random !== "function") throw new TypeError("random must be a function");
  const minimumOperations = capacity + 6;
  if (
    !Number.isInteger(operationLimit) ||
    operationLimit < minimumOperations ||
    operationLimit > MAX_OPERATION_LIMIT
  ) {
    throw new TypeError(
      `operationLimit must be an integer from ${minimumOperations} to ${MAX_OPERATION_LIMIT}`,
    );
  }

  const operations = Array.from({ length: capacity }, (_, index) => ({
    type: "put",
    key: `K${index + 1}`,
    value: randomInteger(10, 99, random),
  }));
  const firstNewKey = `K${capacity + 1}`;
  const secondNewKey = `K${capacity + 2}`;
  operations.push(
    { type: "put", key: firstNewKey, value: randomInteger(10, 99, random) },
    { type: "get", key: "K2" },
    { type: "get", key: firstNewKey },
    { type: "put", key: secondNewKey, value: randomInteger(10, 99, random) },
    { type: "put", key: firstNewKey, value: randomInteger(10, 99, random) },
    { type: "get", key: "MISSING" },
  );

  const targetLength = randomInteger(minimumOperations, operationLimit, random);
  const knownKeys = Array.from({ length: capacity + 2 }, (_, index) => `K${index + 1}`);
  let nextKey = capacity + 3;
  while (operations.length < targetLength) {
    const choice = randomInteger(0, 2, random);
    if (choice === 0) {
      operations.push({
        type: "get",
        key: knownKeys[randomInteger(0, knownKeys.length - 1, random)],
      });
    } else if (choice === 1) {
      const key = knownKeys[randomInteger(0, knownKeys.length - 1, random)];
      operations.push({ type: "put", key, value: randomInteger(10, 99, random) });
    } else {
      const key = `K${nextKey++}`;
      knownKeys.push(key);
      operations.push({ type: "put", key, value: randomInteger(10, 99, random) });
    }
  }
  return operations;
}
