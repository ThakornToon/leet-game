export const LIMITS = {
  minN: 1,
  maxN: 5,
  minValue: 1,
  maxValue: 99,
};

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(min, max, rng = Math.random) {
  if (max < min) throw new RangeError("max must be greater than or equal to min");
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function createExample() {
  return { n: 2, slices: [1, 2, 3, 4, 5, 6] };
}

export function generateBoard({ maxN = LIMITS.maxN, rng = Math.random } = {}) {
  const top = Math.min(LIMITS.maxN, Math.max(LIMITS.minN, Math.floor(maxN)));
  const n = randomInt(LIMITS.minN, top, rng);
  const slices = Array.from({ length: 3 * n }, () => randomInt(LIMITS.minValue, LIMITS.maxValue, rng));
  return { n, slices };
}

export function linearDp(a, n) {
  const m = a.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(-Infinity));
  for (let i = 0; i <= m; i += 1) dp[i][0] = 0;

  for (let i = 1; i <= m; i += 1) {
    for (let k = 1; k <= Math.min(i, n); k += 1) {
      const skip = dp[i - 1][k];
      const takeBase = i >= 2 ? dp[i - 2][k - 1] : (k === 1 ? 0 : -Infinity);
      const take = a[i - 1] + takeBase;
      dp[i][k] = Math.max(skip, take);
    }
  }

  const max = dp[m][n];
  const chosen = [];
  const backtrack = [];
  let i = m;
  let k = n;

  while (k > 0 && i > 0) {
    const takeBase = i >= 2 ? dp[i - 2][k - 1] : (k === 1 ? 0 : -Infinity);
    const takeValue = a[i - 1] + takeBase;
    if (Number.isFinite(takeValue) && takeValue >= dp[i][k]) {
      chosen.push(i - 1);
      backtrack.push({ index: i - 1, action: "take", from: { i, k }, to: { i: Math.max(0, i - 2), k: k - 1 } });
      i -= 2;
      k -= 1;
    } else {
      backtrack.push({ index: i - 1, action: "skip", from: { i, k }, to: { i: i - 1, k } });
      i -= 1;
    }
  }

  chosen.reverse();
  return { dp, max, chosen, backtrack };
}

export function choicesAt(linear, dp, i, k) {
  const skip = dp[i - 1][k];
  const base = i >= 2 ? dp[i - 2][k - 1] : (k === 1 ? 0 : -Infinity);
  const take = linear[i - 1] + base;
  return { skip, take, base, value: dp[i][k] };
}

export function solvePizza(slices) {
  if (!Array.isArray(slices) || slices.length === 0 || slices.length % 3 !== 0) {
    throw new Error("slices length must be a positive multiple of 3");
  }
  const n = slices.length / 3;
  if (!Number.isInteger(n) || n < 1) throw new Error("slices length must be 3n for n >= 1");

  const makeCase = (id, excludedIndex, linear) => {
    const result = linearDp(linear, n);
    const chosen = result.chosen.map((index) => {
      const original = id === "excludeFirst" ? index + 1 : index;
      return { index: original, value: slices[original] };
    });
    return {
      id,
      excludedIndex,
      excludedValue: slices[excludedIndex],
      linear,
      max: result.max,
      chosen,
      dp: result.dp,
      backtrack: result.backtrack,
    };
  };

  const cases = [
    makeCase("excludeFirst", 0, slices.slice(1)),
    makeCase("excludeLast", slices.length - 1, slices.slice(0, -1)),
  ];
  const best = cases[0].max >= cases[1].max ? cases[0] : cases[1];

  return { n, slices, cases, best };
}

export function buildSteps(slices) {
  const solution = solvePizza(slices);
  const { n, slices: values, cases, best } = solution;
  const m = best.linear.length;
  const base = { slices: values, n, cases, best };
  const steps = [
    { ...base, type: "intro", rowIndex: 0, dp: best.dp, linear: best.linear },
    { ...base, type: "constraint", rowIndex: 0, dp: best.dp, linear: best.linear },
    { ...base, type: "cases", rowIndex: 0, dp: best.dp, linear: best.linear },
    { ...base, type: "recurrence", rowIndex: 0, dp: best.dp, linear: best.linear },
  ];

  for (const activeCase of cases) {
    for (let i = 1; i <= m; i += 1) {
      steps.push({
        ...base, type: "row", activeCase, rowIndex: i,
        dp: activeCase.dp, linear: activeCase.linear,
      });
    }
  }
  steps.push({ ...base, type: "compare", rowIndex: m, dp: best.dp, linear: best.linear });
  for (const [index, decision] of best.backtrack.entries()) {
    steps.push({
      ...base, type: "backtrack", decision, backtrackIndex: index,
      rowIndex: m, dp: best.dp, linear: best.linear,
    });
  }

  steps.push({
    ...base,
    type: "reconstruction",
    rowIndex: m,
    dp: best.dp,
    linear: best.linear,
    chosen: best.chosen,
    backtrack: best.backtrack,
    max: best.max,
  });
  steps.push({
    ...base,
    type: "done",
    rowIndex: m,
    dp: best.dp,
    linear: best.linear,
    chosen: best.chosen,
    backtrack: best.backtrack,
    max: best.max,
  });

  return steps;
}

export function parseSingleAnswer(raw, expected) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, code: "empty" };
  const value = Number(text);
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    return { ok: false, code: "notInteger" };
  }
  if (value === expected) return { ok: true, code: "ok", value };
  return { ok: false, code: "mismatch", expected, value };
}
