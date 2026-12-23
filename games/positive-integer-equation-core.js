// Pure step model for LeetCode #1237: find positive integer pairs (x, y)
// with f(x, y) = x * y = z using a two-pointer walk from (1, z).

export const MIN_TARGET = 6;
export const MAX_TARGET_CAP = 30;
export const DEFAULT_TARGET = 12;

export function solveProduct(target) {
  const pairs = [];
  for (let x = 1; x <= target; x += 1) {
    if (target % x === 0) pairs.push([x, target / x]);
  }
  return pairs;
}

export function buildEquationSteps(target) {
  const value = Number(target);
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError("target must be a positive integer");
  }

  const steps = [
    {
      kind: "intro",
      target: value,
      x: 1,
      y: value,
      nextX: 1,
      nextY: value,
      value: null,
      verdict: "idle",
      action: "start",
      solutions: [],
      count: 0,
      iterations: 0,
    },
  ];

  const solutions = [];
  let x = 1;
  let y = value;
  let iterations = 0;

  while (x <= value && y >= 1) {
    iterations += 1;
    const product = x * y;
    let action;
    let nextX = x;
    let nextY = y;

    if (product === value) {
      action = "both";
      solutions.push([x, y]);
      nextX = x + 1;
      nextY = y - 1;
    } else if (product < value) {
      action = "x";
      nextX = x + 1;
    } else {
      action = "y";
      nextY = y - 1;
    }

    steps.push({
      kind: "iterate",
      target: value,
      x,
      y,
      value: product,
      verdict: product === value ? "equal" : product < value ? "less" : "greater",
      action,
      nextX,
      nextY,
      solutions: solutions.map((pair) => pair.slice()),
      count: solutions.length,
      iterations,
    });

    x = nextX;
    y = nextY;
  }

  steps.push({
    kind: "done",
    target: value,
    x,
    y,
    value: null,
    verdict: "done",
    action: "done",
    solutions: solutions.map((pair) => pair.slice()),
    count: solutions.length,
    iterations,
  });

  return {
    target: value,
    f: "x*y",
    steps,
    answer: solutions.map((pair) => pair.slice()),
    count: solutions.length,
    iterations,
  };
}

export function randomizeTarget(maxTarget = 18, random = Math.random) {
  const max = Math.min(MAX_TARGET_CAP, Math.max(MIN_TARGET, Math.floor(maxTarget)));
  let fallback = MIN_TARGET;

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const target = MIN_TARGET + Math.floor(random() * (max - MIN_TARGET + 1));
    fallback = target;
    if (solveProduct(target).length >= 3) return target;
  }

  return fallback;
}

export function parseAnswerPairs(text) {
  const raw = String(text ?? "").trim();
  if (!raw) return { ok: false, reason: "empty" };

  const numbers = raw.match(/-?\d+/g);
  if (!numbers) return { ok: false, reason: "empty" };

  const values = numbers.map(Number);
  if (values.length % 2 !== 0) return { ok: false, reason: "odd" };

  const pairs = [];
  for (let index = 0; index < values.length; index += 2) {
    pairs.push([values[index], values[index + 1]]);
  }
  return { ok: true, pairs };
}

function pairKey(pair) {
  return `${pair[0]},${pair[1]}`;
}

export function evaluateAnswer(text, expectedPairs) {
  const parsed = parseAnswerPairs(text);
  if (!parsed.ok) return { ok: false, reason: parsed.reason, missing: [], extra: [] };

  const expectedCounts = new Map();
  for (const pair of expectedPairs) {
    const key = pairKey(pair);
    expectedCounts.set(key, (expectedCounts.get(key) || 0) + 1);
  }
  const gotCounts = new Map();
  for (const pair of parsed.pairs) {
    const key = pairKey(pair);
    gotCounts.set(key, (gotCounts.get(key) || 0) + 1);
  }

  const missing = [];
  const extra = [];
  for (const [key, count] of expectedCounts) {
    const got = gotCounts.get(key) || 0;
    for (let index = got; index < count; index += 1) missing.push(key);
  }
  for (const [key, count] of gotCounts) {
    const expected = expectedCounts.get(key) || 0;
    for (let index = expected; index < count; index += 1) extra.push(key);
  }

  if (missing.length === 0 && extra.length === 0) {
    return { ok: true, reason: "ok", missing: [], extra: [] };
  }
  return { ok: false, reason: "mismatch", missing, extra };
}

export function formatPairs(pairs) {
  return pairs.map((pair) => `(${pair[0]}, ${pair[1]})`).join(" · ");
}