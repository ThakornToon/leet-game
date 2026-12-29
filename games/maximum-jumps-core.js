// Maximum Number of Jumps to Reach the Last Index (#2770)
// Forward dp: dp[j] = maximum jumps to reach index j, computed j = 1..n-1.
// dp[0] = 0; dp[j] = max(dp[i] + 1) for i < j with |nums[i] - nums[j]| <= target.

export const LIMITS = {
  minN: 2,
  maxN: 9,
  minAbs: 1,
  maxAbs: 20,
  minTarget: 0,
  maxTarget: 10,
  defaultMaxN: 8,
  defaultMaxAbs: 9,
  defaultMaxTarget: 10,
};

export const DEFAULT_VALUES = [1, 3, 6, 4, 1, 2];
export const DEFAULT_TARGET = 2;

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

export function isValidInput(values, target) {
  return (
    Array.isArray(values) &&
    values.length >= LIMITS.minN &&
    values.every((value) => Number.isInteger(value) && Number.isFinite(value)) &&
    Number.isInteger(target) &&
    target >= LIMITS.minTarget
  );
}

export function reconstructPath(dp, prev) {
  const n = dp.length;
  if (dp[n - 1] === -1) return null;
  const reversed = [n - 1];
  let index = n - 1;
  while (index !== 0) {
    index = prev[index];
    if (index === -1) return null;
    reversed.push(index);
  }
  return reversed.reverse();
}

export function solve(values, target) {
  if (!isValidInput(values, target)) {
    throw new Error("Maximum Jumps needs at least two integers and a non-negative integer target.");
  }
  const n = values.length;
  const dp = new Array(n).fill(-1);
  const prev = new Array(n).fill(-1);
  dp[0] = 0;

  for (let j = 1; j < n; j += 1) {
    for (let i = 0; i < j; i += 1) {
      if (dp[i] === -1) continue;
      if (Math.abs(values[i] - values[j]) > target) continue;
      if (dp[i] + 1 > dp[j]) {
        dp[j] = dp[i] + 1;
        prev[j] = i;
      }
    }
  }

  const path = reconstructPath(dp, prev);
  return {
    n,
    values: [...values],
    target,
    dp,
    prev,
    answer: dp[n - 1],
    path,
    pathLength: path ? path.length - 1 : 0,
  };
}

function snapshotThrough(n, dp, j, value) {
  const snapshot = new Array(n).fill(null);
  for (let k = 0; k < j; k += 1) snapshot[k] = dp[k];
  snapshot[j] = value;
  return snapshot;
}

function makeForwardCandidates(values, target, dp, j) {
  const candidates = [];
  const skipped = [];
  for (let i = 0; i < j; i += 1) {
    const diff = values[j] - values[i];
    if (Math.abs(diff) > target) {
      skipped.push(i);
      continue;
    }
    const dpBefore = dp[i];
    candidates.push({
      i,
      value: values[i],
      diff,
      dpBefore,
      candidateValue: dpBefore === -1 ? -1 : dpBefore + 1,
      reachable: dpBefore !== -1,
      best: false,
      chosen: false,
    });
  }
  const reachable = candidates.filter((candidate) => candidate.reachable);
  const bestValue = reachable.length > 0 ? Math.max(...reachable.map((candidate) => candidate.candidateValue)) : -1;
  const bestI = bestValue === -1 ? -1 : reachable.find((candidate) => candidate.candidateValue === bestValue).i;
  const tie = reachable.filter((candidate) => candidate.candidateValue === bestValue).length > 1;
  for (const candidate of candidates) {
    candidate.best = candidate.reachable && candidate.candidateValue === bestValue;
    candidate.chosen = candidate.i === bestI;
  }
  return { candidates, skipped, bestValue, bestI, tie };
}

export function buildSteps({ n, values, target }) {
  if (!Array.isArray(values) || values.length !== n) {
    throw new Error("n must match the number of values.");
  }
  if (!isValidInput(values, target)) {
    throw new Error("Maximum Jumps needs at least two integers and a non-negative integer target.");
  }
  const result = solve(values, target);
  const { dp, prev, answer, path } = result;
  const steps = [];

  steps.push({
    kind: "intro",
    n,
    values: [...values],
    target,
    dp: new Array(n).fill(-1),
    j: null,
    candidates: [],
    skipped: [],
    bestI: -1,
    bestValue: null,
    tie: false,
    base: false,
    answer: null,
  });

  steps.push({
    kind: "dp",
    n,
    values: [...values],
    target,
    j: 0,
    dp: snapshotThrough(n, dp, 0, 0),
    dpBefore: null,
    dpAfter: 0,
    candidates: [],
    skipped: [],
    bestI: -1,
    bestValue: 0,
    tie: false,
    base: true,
    answer: null,
  });

  for (let j = 1; j < n; j += 1) {
    const { candidates, skipped, bestValue, bestI, tie } = makeForwardCandidates(values, target, dp, j);
    steps.push({
      kind: "dp",
      n,
      values: [...values],
      target,
      j,
      dp: snapshotThrough(n, dp, j, dp[j]),
      dpBefore: -1,
      dpAfter: dp[j],
      candidates,
      skipped,
      bestI,
      bestValue,
      tie,
      base: false,
      answer: null,
    });
  }

  steps.push({
    kind: "done",
    n,
    values: [...values],
    target,
    dp: dp.slice(),
    j: null,
    candidates: [],
    skipped: [],
    bestI: -1,
    bestValue: null,
    tie: false,
    base: false,
    answer,
    path,
    pathLength: path ? path.length - 1 : 0,
    reason: answer === -1 ? "noPath" : null,
  });

  return { steps, answer, n, values: [...values], target, dp, prev, path, pathLength: path ? path.length - 1 : 0 };
}

export function generateRandomProblem(
  maxN = LIMITS.defaultMaxN,
  maxAbs = LIMITS.defaultMaxAbs,
  maxTarget = LIMITS.defaultMaxTarget,
  random = Math.random,
) {
  if (!Number.isInteger(maxN) || maxN < LIMITS.minN || maxN > LIMITS.maxN) {
    throw new Error(`maxN must be an integer from ${LIMITS.minN} to ${LIMITS.maxN}.`);
  }
  if (!Number.isInteger(maxAbs) || maxAbs < LIMITS.minAbs || maxAbs > LIMITS.maxAbs) {
    throw new Error(`maxAbs must be an integer from ${LIMITS.minAbs} to ${LIMITS.maxAbs}.`);
  }
  if (!Number.isInteger(maxTarget) || maxTarget < LIMITS.minTarget || maxTarget > LIMITS.maxTarget) {
    throw new Error(`maxTarget must be an integer from ${LIMITS.minTarget} to ${LIMITS.maxTarget}.`);
  }
  const n = randomInt(LIMITS.minN, maxN, random);
  const values = Array.from({ length: n }, () => randomInt(-maxAbs, maxAbs, random));
  const target = randomInt(LIMITS.minTarget, maxTarget, random);
  return { n, values, target };
}

export function parseIntegerAnswer(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: false, code: "empty" };
  if (!/^[+-]?\d+$/.test(text)) return { ok: false, code: "integer" };
  const value = Number(text);
  if (!Number.isSafeInteger(value)) return { ok: false, code: "integer" };
  return { ok: true, value: value === 0 ? 0 : value };
}