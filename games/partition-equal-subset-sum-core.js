export const MIN_VALUES = 2;
export const MAX_VALUES = 8;
export const MIN_VALUE = 1;
export const MAX_VALUE = 12;

export function parseValues(raw) {
  const text = String(raw ?? "").trim();
  const parts = text ? text.split(/[\s,]+/).filter(Boolean) : [];
  if (parts.length === 0) return { ok: false, error: "empty" };
  if (parts.length < MIN_VALUES) return { ok: false, error: "tooFew" };
  if (parts.length > MAX_VALUES) return { ok: false, error: "tooMany" };

  const values = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return { ok: false, error: "notInteger" };
    const value = Number(part);
    if (value < MIN_VALUE || value > MAX_VALUE) return { ok: false, error: "outOfRange" };
    values.push(value);
  }
  return { ok: true, values };
}

export function computeTable(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError("values must be a non-empty array");
  }
  if (!values.every((value) => Number.isInteger(value) && value > 0)) {
    throw new TypeError("values must be positive integers");
  }

  const total = values.reduce((sum, value) => sum + value, 0);
  const target = Math.floor(total / 2);
  const rows = [Array(target + 1).fill(false)];
  rows[0][0] = true;

  for (const value of values) {
    const previous = rows[rows.length - 1];
    const current = Array(target + 1).fill(false);
    for (let sum = 0; sum <= target; sum += 1) {
      let reachable = previous[sum] === true;
      if (!reachable && sum >= value && previous[sum - value] === true) reachable = true;
      current[sum] = reachable;
    }
    rows.push(current);
  }

  return { total, target, rows };
}

export function answerSubset(rows, values, target) {
  const finalRow = rows[rows.length - 1];
  if (!finalRow[target]) return null;

  const chosen = [];
  let remaining = target;
  for (let index = rows.length - 1; index > 0; index -= 1) {
    const value = values[index - 1];
    const without = rows[index - 1];
    if (remaining >= value && rows[index][remaining] === true && !without[remaining]) {
      chosen.push(index - 1);
      remaining -= value;
    }
  }
  return chosen.reverse();
}

export function complementIndices(values, indices) {
  const chosen = new Set(indices);
  const complement = [];
  for (let index = 0; index < values.length; index += 1) {
    if (!chosen.has(index)) complement.push(index);
  }
  return complement;
}

export function buildPartitionSteps(values) {
  const { total, target, rows } = computeTable(values);
  const sums = (row) => {
    const result = [];
    for (let sum = 0; sum <= target; sum += 1) {
      if (row[sum] === true) result.push(sum);
    }
    return result;
  };
  const finalRow = rows[rows.length - 1];

  const steps = [{
    kind: "intro",
    index: -1,
    value: null,
    total,
    target,
    before: [0],
    after: [0],
    newSums: [],
    targetReachable: false,
    answer: null,
    subsetIndices: null,
    complementIndices: null,
    reason: null,
  }];

  if (total % 2 === 1) {
    steps.push({
      kind: "done",
      index: -1,
      value: null,
      total,
      target,
      before: sums(rows[0]),
      after: sums(finalRow),
      newSums: [],
      targetReachable: finalRow[target] === true,
      answer: false,
      subsetIndices: null,
      complementIndices: null,
      reason: "oddTotal",
    });
    return steps;
  }

  for (let index = 0; index < values.length; index += 1) {
    const before = sums(rows[index]);
    const after = sums(rows[index + 1]);
    steps.push({
      kind: "item",
      index,
      value: values[index],
      total,
      target,
      before,
      after,
      newSums: after.filter((sum) => !before.includes(sum)),
      targetReachable: rows[index + 1][target] === true,
      answer: null,
      subsetIndices: null,
      complementIndices: null,
      reason: null,
    });
  }

  const reachable = finalRow[target] === true;
  const subsetIndices = reachable ? answerSubset(rows, values, target) : null;
  steps.push({
    kind: "done",
    index: -1,
    value: null,
    total,
    target,
    before: sums(rows[rows.length - 2]),
    after: sums(finalRow),
    newSums: [],
    targetReachable: reachable,
    answer: reachable,
    subsetIndices,
    complementIndices: reachable ? complementIndices(values, subsetIndices) : null,
    reason: reachable ? null : "neverReachable",
  });

  return steps;
}

export function buildFocusView(tableData, step, values) {
  if (step.kind !== "item") return null;
  if (!Number.isInteger(step.index) || step.index < 0 || step.index >= values.length) return null;
  const { target, rows } = tableData;
  if (!rows[step.index + 1]) return null;

  const columns = [];
  if (step.index > 0) {
    columns.push({
      index: step.index - 1,
      value: values[step.index - 1],
      label: "before",
      reachable: Array.from({ length: target + 1 }, (_, sum) => rows[step.index][sum] === true),
    });
  }
  columns.push({
    index: step.index,
    value: values[step.index],
    label: "after",
    reachable: Array.from({ length: target + 1 }, (_, sum) => rows[step.index + 1][sum] === true),
  });
  return { target, columns, newSums: step.newSums };
}

export function generateRandomValues(count, maxValue, rng = Math.random) {
  if (!Number.isInteger(count) || count < MIN_VALUES || count > MAX_VALUES) {
    throw new RangeError(`count must be an integer between ${MIN_VALUES} and ${MAX_VALUES}`);
  }
  // A total of 1 cannot be split into an even sum, so generation needs at least
  // two distinct parity options to guarantee an even total.
  if (!Number.isInteger(maxValue) || maxValue < 2 || maxValue > MAX_VALUE) {
    throw new RangeError(`maxValue must be an integer between 2 and ${MAX_VALUE}`);
  }

  const randomInteger = (min, max) => {
    const safe = Math.min(0.999999999999, Math.max(0, rng()));
    return min + Math.floor(safe * (max - min + 1));
  };

  const values = Array.from({ length: count - 1 }, () => randomInteger(MIN_VALUE, maxValue));
  const parity = values.reduce((sum, value) => sum + value, 0) % 2;
  const candidates = [];
  for (let value = MIN_VALUE; value <= maxValue; value += 1) {
    if (value % 2 === parity) candidates.push(value);
  }
  values.push(candidates[randomInteger(0, candidates.length - 1)]);
  return values;
}