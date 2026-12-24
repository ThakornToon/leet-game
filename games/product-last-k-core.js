export const MIN_OPERATIONS = 4;
export const MAX_OPERATIONS = 10;
export const MIN_VALUE = 0;
export const MAX_VALUE = 10;
export const MIN_K = 1;
export const MAX_K = 10;

export function exampleOperations() {
  return [
    { type: "add", value: 3 },
    { type: "add", value: 0 },
    { type: "add", value: 2 },
    { type: "add", value: 5 },
    { type: "add", value: 4 },
    { type: "query", k: 2 },
    { type: "query", k: 3 },
    { type: "query", k: 4 },
    { type: "add", value: 8 },
    { type: "query", k: 2 },
  ];
}

function snapshot(numbers, prefix, lastZero, segmentCount) {
  return {
    numbers: [...numbers],
    prefix: [...prefix],
    lastZero,
    segmentCount,
    total: numbers.length,
  };
}

export function buildSteps(operations) {
  if (!Array.isArray(operations) || operations.length === 0) {
    throw new Error("operations must be a non-empty array");
  }
  if (operations[operations.length - 1].type !== "query") {
    throw new Error("the last operation must be a query");
  }

  const steps = [
    {
      kind: "intro",
      operations: [...operations],
      numbers: [],
      prefix: [1],
      lastZero: -1,
      segmentCount: 0,
      total: 0,
    },
  ];

  const numbers = [];
  const prefix = [1];
  let lastZero = -1;
  let segmentCount = 0;

  const snap = () => snapshot(numbers, prefix, lastZero, segmentCount);

  const add = (value) => {
    const before = snap();
    numbers.push(value);
    if (value === 0) {
      lastZero = numbers.length - 1;
      prefix.length = 1;
      prefix[0] = 1;
      segmentCount = 0;
    } else {
      prefix.push(prefix[prefix.length - 1] * value);
      segmentCount += 1;
    }
    return before;
  };

  const query = (k) => {
    const before = snap();
    const window = numbers.slice(-k);
    let result;
    let zeroInWindow = false;
    let numerator = null;
    let denominator = null;
    let reason = "division";

    if (k > numbers.length) {
      result = -1;
      reason = "too-few";
    } else if (prefix.length <= k) {
      result = 0;
      zeroInWindow = true;
      reason = "zero-in-window";
    } else {
      numerator = prefix[prefix.length - 1];
      denominator = prefix[prefix.length - k - 1];
      result = numerator / denominator;
    }

    return { before, result, zeroInWindow, numerator, denominator, reason, window };
  };

  const operationSteps = [];

  operations.forEach((operation, index) => {
    if (operation.type === "add") {
      const before = add(operation.value);
      const step = {
        kind: "add",
        index,
        operation,
        value: operation.value,
        reset: operation.value === 0,
        before,
        ...snap(),
      };
      steps.push(step);
      operationSteps.push(step);
    } else if (operation.type === "query") {
      const { before, result, zeroInWindow, numerator, denominator, reason, window } = query(operation.k);
      const step = {
        kind: "query",
        index,
        operation,
        k: operation.k,
        result,
        zeroInWindow,
        numerator,
        denominator,
        reason,
        window,
        before,
        ...snap(),
      };
      steps.push(step);
      operationSteps.push(step);
    }
  });

  const lastQuery = operationSteps.filter((step) => step.kind === "query").at(-1);
  const answer = lastQuery ? lastQuery.result : -1;

  steps.push({
    kind: "done",
    operations: [...operations],
    ...snap(),
    answer,
    lastQuery,
    operationSteps,
  });

  return steps;
}

export function randomOperations(
  maxOps = MAX_OPERATIONS,
  maxValue = MAX_VALUE,
  maxK = MAX_K,
  rng = Math.random,
) {
  const max = Math.max(MIN_OPERATIONS, Math.floor(maxOps));
  const safeMaxValue = Math.max(1, Math.floor(maxValue));
  const safeMaxK = Math.max(MIN_K, Math.floor(maxK));
  const count = MIN_OPERATIONS + Math.floor(rng() * (max - MIN_OPERATIONS + 1));

  const ops = [];
  let length = 0;
  let segmentCount = 0;
  let hasZero = false;

  const applyAdd = (value) => {
    ops.push({ type: "add", value });
    if (value === 0) {
      hasZero = true;
      segmentCount = 0;
    } else {
      segmentCount += 1;
    }
    length += 1;
  };

  const randomValue = () => (rng() < 0.18 ? 0 : 1 + Math.floor(rng() * safeMaxValue));

  const chooseK = () => {
    const maxAllowed = Math.min(safeMaxK, length);
    if (maxAllowed < 1) return null;
    if (hasZero && segmentCount + 1 <= maxAllowed && rng() < 0.3) {
      const minK = segmentCount + 1;
      return minK + Math.floor(rng() * (maxAllowed - minK + 1));
    }
    return 1 + Math.floor(rng() * maxAllowed);
  };

  // Start with an add so the sequence always has at least one addition.
  applyAdd(randomValue());

  for (let index = 1; index < count - 1; index += 1) {
    if (rng() < 0.35) {
      const k = chooseK();
      if (k === null) applyAdd(randomValue());
      else ops.push({ type: "query", k });
    } else {
      applyAdd(randomValue());
    }
  }

  // Sometimes force a zero so the reset path is exercised.
  if (rng() < 0.65) {
    const addIndexes = ops.map((operation, index) => (operation.type === "add" ? index : -1)).filter((index) => index >= 0);
    if (addIndexes.length) {
      ops[addIndexes[Math.floor(rng() * addIndexes.length)]] = { type: "add", value: 0 };
    }
  }

  // Final query: valid (k <= stream length), often reaching back across the zero.
  let finalSegment = 0;
  let finalZero = false;
  for (const operation of ops) {
    if (operation.type === "add") {
      if (operation.value === 0) {
        finalZero = true;
        finalSegment = 0;
      } else {
        finalSegment += 1;
      }
    }
  }
  const finalLength = ops.filter((operation) => operation.type === "add").length;
  let finalK;
  if (finalZero && finalSegment + 1 <= finalLength && rng() < 0.3) {
    finalK = finalSegment + 1 + Math.floor(rng() * (finalLength - finalSegment));
  } else {
    finalK = 1 + Math.floor(rng() * finalLength);
  }
  ops.push({ type: "query", k: finalK });

  return ops;
}