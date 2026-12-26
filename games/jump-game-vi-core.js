export const LIMITS = Object.freeze({ minN: 1, maxN: 12, minValue: -99, maxValue: 99 });
export const DEFAULT_N = 6;
export const DEFAULT_VALUES = Object.freeze([1, -1, -2, 4, -7, 3]);
export const DEFAULT_K = 2;

export function normalizeBoard(n, values, k) {
  if (!Number.isInteger(n) || n < LIMITS.minN || n > LIMITS.maxN) {
    throw new RangeError(`n must be an integer between ${LIMITS.minN} and ${LIMITS.maxN}`);
  }
  if (!Array.isArray(values) || values.length !== n) {
    throw new RangeError(`values must contain exactly ${n} entries`);
  }
  for (const value of values) {
    if (!Number.isInteger(value) || value < LIMITS.minValue || value > LIMITS.maxValue) {
      throw new RangeError(`every value must be an integer between ${LIMITS.minValue} and ${LIMITS.maxValue}`);
    }
  }
  if (!Number.isInteger(k) || k < 1 || k > n) {
    throw new RangeError(`k must be an integer between 1 and ${n}`);
  }
  return { n, values: [...values], k };
}

export function randomBoard(rng = Math.random, maxN = LIMITS.maxN, maxAbsValue = 99) {
  const hiN = Math.max(LIMITS.minN, Math.min(maxN, LIMITS.maxN));
  const hiAbs = Math.max(1, Math.min(maxAbsValue, Math.abs(LIMITS.maxValue)));
  const n = LIMITS.minN + Math.floor(rng() * (hiN - LIMITS.minN + 1));
  const values = Array.from({ length: n }, () => {
    const span = 2 * hiAbs + 1;
    return -hiAbs + Math.floor(rng() * span);
  });
  const k = 1 + Math.floor(rng() * n);
  return { n, values, k };
}

function computeBoard(values, k) {
  const n = values.length;
  const score = new Array(n).fill(0);
  const prev = new Array(n).fill(-1);
  score[0] = values[0];
  for (let i = 1; i < n; i += 1) {
    const start = Math.max(0, i - k);
    let bestIndex = start;
    let bestScore = score[start];
    for (let j = start + 1; j < i; j += 1) {
      if (score[j] > bestScore) {
        bestIndex = j;
        bestScore = score[j];
      }
    }
    score[i] = values[i] + bestScore;
    prev[i] = bestIndex;
  }
  const path = [];
  let cursor = n - 1;
  while (cursor !== -1) {
    path.unshift(cursor);
    cursor = prev[cursor];
  }
  return { n, values, k, score, prev, path, answer: score[n - 1] };
}

export function buildSteps(board) {
  const { n, values, k } = normalizeBoard(board.n, board.values, board.k);
  const { score, prev, path, answer } = computeBoard(values, k);
  const steps = [
    {
      kind: "intro",
      n,
      values,
      k,
      scores: [...score],
      path,
      answer,
      cellCount: n - 1,
    },
  ];
  for (let i = 1; i < n; i += 1) {
    const start = Math.max(0, i - k);
    const window = [];
    for (let j = start; j < i; j += 1) {
      window.push({ index: j, value: values[j], score: score[j] });
    }
    steps.push({
      kind: "dp",
      n,
      values,
      k,
      index: i,
      start,
      end: i - 1,
      window,
      bestIndex: prev[i],
      bestScore: score[prev[i]],
      score: score[i],
      scores: [...score],
      prev: prev[i],
      cellCount: n - 1,
    });
  }
  steps.push({
    kind: "done",
    n,
    values,
    k,
    scores: [...score],
          prev: [...prev],
    path,
    answer,
    cellCount: n - 1,
  });
  return { n, values, k, score, prev, path, steps, answer, cellCount: n - 1 };
}

export function parseInteger(raw) {
  const text = String(raw ?? "").trim().replace(/\u2212/g, "-");
  if (text === "") return { ok: false, code: "empty" };
  if (!/^[+-]?\d+$/.test(text)) return { ok: false, code: "integer" };
  const value = Number(text);
  if (!Number.isFinite(value) || value < -1000000 || value > 1000000) return { ok: false, code: "range" };
  return { ok: true, value };
}