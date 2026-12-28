export const LIMITS = {
  minN: 2,
  maxN: 8,
  minAbs: 1,
  maxAbs: 20,
  defaultMaxN: 8,
  defaultMaxAbs: 9,
};

export const DEFAULT_VALUES = [-1, 2, -3, 4, -5];

export function createRng(seed) {
  let state = seed >>> 0;
  return function rng() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(minimum, maximum, random = Math.random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

export function isValidValues(values) {
  return (
    Array.isArray(values) &&
    values.length >= 2 &&
    values.every((value) => Number.isInteger(value) && Number.isFinite(value))
  );
}

export function solve(values) {
  if (!isValidValues(values)) {
    throw new Error("Stone Game VIII needs an array of at least two integers.");
  }
  const n = values.length;
  const prefix = new Array(n);
  let sum = 0;
  for (let index = 0; index < n; index += 1) {
    sum += values[index];
    prefix[index] = sum;
  }

  const dp = new Array(n).fill(null);
  dp[n - 1] = prefix[n - 1];
  for (let index = n - 2; index >= 1; index -= 1) {
    dp[index] = Math.max(prefix[index] - dp[index + 1], dp[index + 1]);
  }

  return { n, prefix, dp, answer: dp[1] };
}

export function buildSteps({ n, values }) {
  if (!Array.isArray(values) || values.length !== n) {
    throw new Error("n must match the number of values.");
  }
  const result = solve(values);
  const { prefix, dp } = result;
  const steps = [];

  steps.push({
    kind: "intro",
    n,
    values: [...values],
    prefix,
    dp: new Array(n).fill(null),
    i: null,
    dpNext: null,
    take: null,
    skip: null,
    dpValue: null,
    choice: null,
    tie: false,
    answer: null,
  });

  for (let index = n - 1; index >= 1; index -= 1) {
    const isBase = index === n - 1;
    const dpNext = isBase ? 0 : dp[index + 1];
    const take = prefix[index] - dpNext;
    const skip = isBase ? null : dpNext;
    const dpValue = isBase ? prefix[index] : Math.max(take, skip);
    const choice = isBase ? "base" : take >= skip ? "take" : "skip";
    const tie = !isBase && take === skip;
    const row = new Array(n).fill(null);
    for (let column = index; column < n; column += 1) row[column] = dp[column];

    steps.push({
      kind: "dp",
      n,
      values: [...values],
      prefix,
      dp: row,
      i: index,
      dpNext,
      take,
      skip,
      dpValue,
      choice,
      tie,
      answer: null,
    });
  }

  steps.push({
    kind: "done",
    n,
    values: [...values],
    prefix,
    dp: dp.slice(),
    i: null,
    dpNext: null,
    take: null,
    skip: null,
    dpValue: null,
    choice: null,
    tie: false,
    answer: result.answer,
  });

  return { steps, answer: result.answer, n, prefix, dp };
}

export function generateRandomProblem(maxN = LIMITS.defaultMaxN, maxAbs = LIMITS.defaultMaxAbs, random = Math.random) {
  if (!Number.isInteger(maxN) || maxN < LIMITS.minN || maxN > LIMITS.maxN) {
    throw new Error(`maxN must be an integer from ${LIMITS.minN} to ${LIMITS.maxN}.`);
  }
  if (!Number.isInteger(maxAbs) || maxAbs < LIMITS.minAbs || maxAbs > LIMITS.maxAbs) {
    throw new Error(`maxAbs must be an integer from ${LIMITS.minAbs} to ${LIMITS.maxAbs}.`);
  }
  const n = randomInt(LIMITS.minN, maxN, random);
  const values = Array.from({ length: n }, () => randomInt(-maxAbs, maxAbs, random));
  return { n, values };
}

export function parseIntegerAnswer(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: false, code: "empty" };
  if (!/^[+-]?\d+$/.test(text)) return { ok: false, code: "integer" };
  const value = Number(text);
  if (!Number.isSafeInteger(value)) return { ok: false, code: "integer" };
  return { ok: true, value: value === 0 ? 0 : value };
}