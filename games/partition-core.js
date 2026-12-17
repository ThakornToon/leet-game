export const MIN_K = 2;
export const MAX_K = 6;
export const MIN_ITEMS = 4;
export const MAX_ITEMS = 12;
export const MIN_TARGET = 5;
export const MAX_TARGET = 40;

export function sumOf(values) {
  return values.reduce((sum, value) => sum + value, 0);
}

function randomInteger(min, max, random) {
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random must return a number from 0 inclusive to 1 exclusive");
  }
  return Math.floor(sample * (max - min + 1)) + min;
}

function shuffle(items, random) {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = randomInteger(0, index, random);
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function splitPositive(total, parts, random) {
  if (parts === 1) return [total];
  const cuts = new Set();
  while (cuts.size < parts - 1) cuts.add(randomInteger(1, total - 1, random));
  const points = [0, ...Array.from(cuts).sort((a, b) => a - b), total];
  return points.slice(1).map((value, index) => value - points[index]);
}

function baseAnalysis(nums, k) {
  const total = sumOf(nums);
  if (nums.length === 0) return { total, target: null, k, solvable: false, reason: "empty" };
  if (!Number.isInteger(k) || k <= 0) return { total, target: null, k, solvable: false, reason: "invalid" };
  if (total % k !== 0) return { total, target: null, k, solvable: false, reason: "sum" };
  const target = total / k;
  if (nums.some((value) => value > target)) return { total, target, k, solvable: false, reason: "tooLong" };
  return { total, target, k, solvable: null, reason: null };
}

function groupSizes(k, items, target, random) {
  const sizes = Array(k).fill(1);
  let remaining = items - k;
  for (let index = 0; index < k && remaining > 0; index += 1) {
    const maxAdd = Math.min(target - 1, remaining - (k - index - 1));
    const add = randomInteger(0, Math.max(0, maxAdd), random);
    sizes[index] += add;
    remaining -= add;
  }
  for (let index = 0; index < k && remaining > 0; index += 1) {
    const add = Math.min(target - sizes[index], remaining);
    sizes[index] += add;
    remaining -= add;
  }
  return sizes;
}

function randomUnsolvableCandidate({ k, items, target, random }) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const nums = Array.from({ length: items - 1 }, () => randomInteger(1, target, random));
    const remaining = k * target - sumOf(nums);
    if (remaining < 1 || remaining > target) continue;
    const candidate = shuffle([...nums, remaining], random);
    const trace = buildTrace(candidate, k, 2500);
    if (!trace.solvable && !trace.truncated) return candidate;
  }
  return null;
}

function tooLongCandidate({ k, items, target, random }) {
  const maxExtra = Math.min(target, 20, Math.max(0, (k - 1) * target - (items - 1)));
  if (maxExtra < 1) return null;
  const longest = target + randomInteger(1, maxExtra, random);
  const restSum = k * target - longest;
  if (restSum < items - 1) return null;
  const rest = splitPositive(restSum, items - 1, random);
  return shuffle([longest, ...rest], random);
}

function gcdObstructionInstance({ k, items, target, random }) {
  for (let divisor = 2; divisor <= target; divisor += 1) {
    if (target % divisor === 0) continue;
    if ((k * target) % divisor !== 0) continue;
    const maxValue = target - (target % divisor);
    if (items * divisor > k * target) continue;
    if (items * maxValue < k * target) continue;

    const values = Array(items).fill(divisor);
    let remaining = k * target - items * divisor;
    let index = 0;
    while (remaining > 0) {
      const capacity = maxValue - values[index];
      const add = Math.min(capacity, remaining);
      values[index] += add;
      remaining -= add;
      index = (index + 1) % items;
    }
    return shuffle(values, random);
  }
  return null;
}

export function buildTrace(nums, k, budget = 2000) {
  const base = baseAnalysis(nums, k);
  const ordered = nums.slice().sort((a, b) => b - a);
  const steps = [{
    kind: "intro",
    total: base.total,
    target: base.target,
    k,
    count: nums.length,
    ordered,
  }];

  if (base.reason) {
    steps.push({
      kind: "impossible",
      reason: base.reason,
      total: base.total,
      target: base.target,
      k,
      longest: ordered[0] ?? null,
      stack: [],
    });
    return { steps, ...base, ordered, solvable: false, truncated: false };
  }

  steps.push({ kind: "sorted", ordered, target: base.target, k });

  const target = base.target;
  const buckets = Array(k).fill(0);
  const groups = Array.from({ length: k }, () => []);
  const assignments = new Array(ordered.length).fill(-1);
  const stack = [];
  let stepCount = 0;
  let truncated = false;

  const snap = () => ({
    buckets: buckets.slice(),
    groups: groups.map((group) => group.slice()),
    assignments: assignments.slice(),
    stack: stack.map((frame) => ({ ...frame })),
  });

  const pushStep = (step) => {
    if (stepCount >= budget) {
      truncated = true;
      return false;
    }
    stepCount += 1;
    steps.push(step);
    return true;
  };

  const place = (index) => {
    if (truncated) return false;
    if (index === ordered.length) {
      if (!pushStep({ kind: "done", target, k, ...snap() })) return false;
      return true;
    }

    const value = ordered[index];
    for (let bucket = 0; bucket < k; bucket += 1) {
      if (truncated) return false;
      if (buckets[bucket] + value > target) continue;
      if (bucket > 0 && buckets[bucket] === buckets[bucket - 1]) continue;

      const before = buckets[bucket];
      buckets[bucket] += value;
      groups[bucket].push(value);
      assignments[index] = bucket;
      stack.push({ index, value, bucket });

      if (!pushStep({
        kind: "place",
        index,
        value,
        bucketIndex: bucket,
        before,
        remaining: target - buckets[bucket],
        ...snap(),
      })) {
        groups[bucket].pop();
        buckets[bucket] -= value;
        assignments[index] = -1;
        stack.pop();
        return false;
      }

      if (place(index + 1)) return true;

      groups[bucket].pop();
      buckets[bucket] -= value;
      assignments[index] = -1;
      stack.pop();

      if (!pushStep({ kind: "backtrack", index, value, bucketIndex: bucket, ...snap() })) return false;
      if (buckets[bucket] === 0) break;
    }

    if (!pushStep({ kind: "deadEnd", index, value, ...snap() })) return false;
    return false;
  };

  const solved = place(0);
  if (truncated) {
    steps.push({ kind: "truncated", target, k, ...snap() });
  } else if (!solved) {
    steps.push({ kind: "impossible", reason: "search", total: base.total, target, k, stack: [] });
  }

  return {
    steps,
    total: base.total,
    target,
    k,
    ordered,
    solvable: solved,
    truncated,
    reason: solved ? null : "search",
  };
}

export function analyze(nums, k) {
  const base = baseAnalysis(nums, k);
  if (base.reason) return { ...base, solvable: false, truncated: false };
  const trace = buildTrace(nums, k, 5000);
  return {
    total: base.total,
    target: base.target,
    k,
    solvable: trace.solvable,
    truncated: trace.truncated,
    reason: trace.truncated ? "search" : null,
  };
}

export function generateInstance({ k, items, target, mode = "mixed", random = Math.random } = {}) {
  const safeK = Math.min(MAX_K, Math.max(MIN_K, Math.trunc(k)));
  const safeItems = Math.min(MAX_ITEMS, Math.max(MIN_ITEMS, Math.trunc(items)));
  const safeTarget = Math.min(MAX_TARGET, Math.max(MIN_TARGET, Math.trunc(target)));
  const nextMode = ["solvable", "unsolvable", "mixed"].includes(mode) ? mode : "mixed";

  const buildSolvable = () => {
    const sizes = groupSizes(safeK, safeItems, safeTarget, random);
    const nums = shuffle(
      sizes.flatMap((size) => splitPositive(safeTarget, size, random)),
      random,
    );
    return {
      nums,
      k: safeK,
      items: safeItems,
      target: safeTarget,
      total: safeK * safeTarget,
      solvable: true,
      reason: null,
      mode: nextMode,
    };
  };

  const buildUnsolvable = () => {
    const gcd = gcdObstructionInstance({ k: safeK, items: safeItems, target: safeTarget, random });
    if (gcd) {
      return {
        nums: gcd,
        k: safeK,
        items: safeItems,
        target: safeTarget,
        total: safeK * safeTarget,
        solvable: false,
        reason: "search",
        mode: nextMode,
      };
    }
    const deep = randomUnsolvableCandidate({ k: safeK, items: safeItems, target: safeTarget, random });
    if (deep) {
      return {
        nums: deep,
        k: safeK,
        items: safeItems,
        target: safeTarget,
        total: safeK * safeTarget,
        solvable: false,
        reason: "search",
        mode: nextMode,
      };
    }
    const long = tooLongCandidate({ k: safeK, items: safeItems, target: safeTarget, random });
    if (long) {
      return {
        nums: long,
        k: safeK,
        items: safeItems,
        target: safeTarget,
        total: safeK * safeTarget,
        solvable: false,
        reason: "tooLong",
        mode: nextMode,
      };
    }
    return null;
  };

  if (nextMode === "solvable") return buildSolvable();
  if (nextMode === "unsolvable") {
    const unsolvable = buildUnsolvable();
    if (unsolvable) return unsolvable;
    return { ...buildSolvable(), fallback: true };
  }
  return random() < 0.75 ? buildSolvable() : (buildUnsolvable() ?? buildSolvable());
}

export function randomizePartition({ k, items, target, mode, random = Math.random } = {}) {
  const safeK = k ?? randomInteger(MIN_K, MAX_K, random);
  const safeItems = items ?? randomInteger(MIN_ITEMS, MAX_ITEMS, random);
  const safeTarget = target ?? randomInteger(MIN_TARGET, MAX_TARGET, random);
  const nextMode = mode ?? (random() < 0.75 ? "solvable" : "unsolvable");
  const instance = generateInstance({ k: safeK, items: safeItems, target: safeTarget, mode: nextMode, random });
  return { ...instance, k: safeK, items: safeItems, target: safeTarget, mode: nextMode };
}