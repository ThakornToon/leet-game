export const MIN_LENGTH = 1;
export const MAX_LENGTH = 10;
export const MIN_VALUE = 1;
export const MAX_VALUE = 20;
export const MIN_TARGET_ABS = 0;
export const MAX_TARGET_ABS = 30;

export function normalizeInstance(input = {}) {
  const nums = Array.isArray(input) ? input : input?.nums;
  const target = Array.isArray(input) ? undefined : input?.target;
  if (!Array.isArray(nums) || nums.length < MIN_LENGTH || nums.length > MAX_LENGTH) {
    return { ok: false, error: "length" };
  }
  for (let index = 0; index < nums.length; index += 1) {
    const value = nums[index];
    if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
      return { ok: false, error: "value", index };
    }
  }
  if (!Number.isInteger(target) || target < -MAX_TARGET_ABS || target > MAX_TARGET_ABS) {
    return { ok: false, error: "target" };
  }
  return {
    ok: true,
    nums: nums.slice(),
    n: nums.length,
    target,
    total: nums.reduce((sum, value) => sum + value, 0),
  };
}

export function solveTargetSum(input = {}) {
  const normalized = normalizeInstance(input);
  if (!normalized.ok) throw new TypeError(`invalid instance: ${normalized.error}`);

  const { nums, n, target, total } = normalized;
  const parity = ((total + target) % 2 + 2) % 2;
  const targetSum = parity === 0 ? (total + target) / 2 : null;
  const feasible = targetSum !== null && targetSum >= 0 && targetSum <= total;
  let dp = null;
  let ways = 0;
  let sample = null;
  let reason = null;

  if (!feasible) {
    reason = targetSum === null
      ? "total + target เป็นคี่ จึงไม่มีการแบ่งเครื่องหมายที่เป็นจำนวนเต็ม"
      : targetSum < 0
        ? "target ต่ำเกินจนผลรวมย่อยที่ต้องการเป็นลบ"
        : "target สูงเกินจนผลรวมย่อยที่ต้องการเกินผลรวมทั้งหมด";
  } else {
    dp = Array.from({ length: n + 1 }, () => Array(targetSum + 1).fill(0));
    dp[0][0] = 1;
    for (let index = 1; index <= n; index += 1) {
      const value = nums[index - 1];
      for (let sum = 0; sum <= targetSum; sum += 1) {
        dp[index][sum] = dp[index - 1][sum]
          + (sum >= value ? dp[index - 1][sum - value] : 0);
      }
    }
    ways = dp[n][targetSum];
    if (ways > 0) sample = buildSample(nums, targetSum, dp);
  }

  return { nums, n, target, total, targetSum, feasible, ways, dp, sample, reason };
}

function buildSample(nums, targetSum, dp) {
  const chosen = [];
  let sum = targetSum;
  for (let index = nums.length; index >= 1; index -= 1) {
    const value = nums[index - 1];
    if (sum >= value && dp[index - 1][sum - value] > 0) {
      chosen.push(index - 1);
      sum -= value;
    }
  }
  if (sum !== 0) return null;
  const signs = nums.map((_, index) => (chosen.includes(index) ? "+" : "-"));
  return {
    indices: chosen,
    signs,
    sum: nums.reduce((total, value, index) => total + (signs[index] === "+" ? value : -value), 0),
  };
}

export function buildSteps(input = {}) {
  const solution = solveTargetSum(input);
  const { nums, n, target, total, targetSum, feasible, ways, dp, sample, reason } = solution;
  const emptyTable = (rows, columns) => Array.from({ length: rows }, () => Array(columns).fill(0));
  const clone = (table) => table.map((row) => row.slice());
  const columns = feasible ? targetSum + 1 : 1;
  const initial = emptyTable(n + 1, columns);
  const steps = [{
    kind: "intro",
    index: 0,
    nums,
    n,
    target,
    total,
    targetSum,
    feasible,
    ways: null,
    reason,
    table: initial,
    before: initial,
    after: initial,
    updated: [],
    changed: [],
    current: null,
    waysAtS: null,
    sample: null,
  }];

  if (!feasible) {
    steps.push({
      kind: "done",
      index: 1,
      nums,
      n,
      target,
      total,
      targetSum,
      feasible,
      ways: 0,
      reason,
      table: initial,
      before: initial,
      after: initial,
      updated: [],
      changed: [],
      current: { row: 0, column: 0 },
      waysAtS: 0,
      sample: null,
    });
    return steps;
  }

  const prefix = (rowCount) => Array.from({ length: n + 1 }, (_, row) => (
    row < rowCount ? dp[row].slice() : Array(targetSum + 1).fill(0)
  ));

  for (let index = 1; index <= n; index += 1) {
    const before = prefix(index);
    const after = prefix(index + 1);
    const changed = [];
    for (let sum = 0; sum <= targetSum; sum += 1) {
      if (after[index][sum] !== before[index][sum]) {
        changed.push({ row: index, column: sum, before: before[index][sum], after: after[index][sum] });
      }
    }
    steps.push({
      kind: "number",
      index,
      i: index,
      number: nums[index - 1],
      nums,
      n,
      target,
      total,
      targetSum,
      feasible,
      ways: null,
      reason: null,
      before,
      after,
      table: after,
      updated: changed,
      changed,
      current: { row: index },
      waysAtS: after[index][targetSum],
      sample: null,
    });
  }

  steps.push({
    kind: "done",
    index: n + 1,
    nums,
    n,
    target,
    total,
    targetSum,
    feasible,
    ways,
    reason: null,
    table: clone(dp),
    before: clone(dp),
    after: clone(dp),
    updated: [],
    changed: [],
    current: { row: n, column: targetSum },
    waysAtS: ways,
    sample,
  });

  return steps;
}

function randomInteger(minimum, maximum, random) {
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random must return a number from 0 inclusive to 1 exclusive");
  }
  return Math.floor(sample * (maximum - minimum + 1)) + minimum;
}

function validateLimit(value, name, minimum, maximum) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${name} must be an integer from ${minimum} to ${maximum}`);
  }
}

function fallbackInstance({ maxLength, maxTargetAbs }) {
  if (maxLength >= 2) return { nums: [1, 1], target: 0 };
  if (maxTargetAbs >= 1) return { nums: [1], target: 1 };
  return { nums: [1], target: 0 };
}

export function randomizeTargetSum({
  maxLength = 7,
  maxValue = 10,
  maxTargetAbs = 20,
  random = Math.random,
} = {}) {
  if (typeof random !== "function") throw new TypeError("random must be a function");
  validateLimit(maxLength, "maxLength", MIN_LENGTH, MAX_LENGTH);
  validateLimit(maxValue, "maxValue", MIN_VALUE, MAX_VALUE);
  validateLimit(maxTargetAbs, "maxTargetAbs", MIN_TARGET_ABS, MAX_TARGET_ABS);

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const length = randomInteger(MIN_LENGTH, maxLength, random);
    const nums = Array.from({ length }, () => randomInteger(MIN_VALUE, maxValue, random));
    const target = randomInteger(-maxTargetAbs, maxTargetAbs, random);
    const normalized = normalizeInstance({ nums, target });
    if (!normalized.ok) continue;
    const solution = solveTargetSum({ nums, target });
    if (!solution.feasible || solution.ways === 0) continue;
    if (maxLength > 1 && length < 2) continue;
    return { nums, target };
  }

  return fallbackInstance({ maxLength, maxTargetAbs });
}