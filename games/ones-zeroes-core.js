export const MIN_BUDGET = 0;
export const MAX_BUDGET = 10;
export const MIN_STRINGS = 1;
export const MAX_STRINGS = 10;
export const MIN_LENGTH = 1;
export const MAX_LENGTH = 10;

export function normalizeInstance({ m, n, strings } = {}) {
  if (!Number.isInteger(m) || m < MIN_BUDGET || m > MAX_BUDGET) {
    return { ok: false, error: "m" };
  }
  if (!Number.isInteger(n) || n < MIN_BUDGET || n > MAX_BUDGET) {
    return { ok: false, error: "n" };
  }
  if (!Array.isArray(strings) || strings.length < MIN_STRINGS || strings.length > MAX_STRINGS) {
    return { ok: false, error: "strings" };
  }

  const items = [];
  for (let index = 0; index < strings.length; index += 1) {
    const value = String(strings[index]);
    if (value.length === 0 || value.length > MAX_LENGTH) {
      return { ok: false, error: "length", index };
    }
    if (!/^[01]+$/.test(value)) {
      return { ok: false, error: "binary", index };
    }
    let zeros = 0;
    let ones = 0;
    for (const character of value) {
      if (character === "0") zeros += 1;
      else ones += 1;
    }
    items.push({ index, value, zeros, ones });
  }

  return { ok: true, m, n, items };
}

export function solveOnesZeroes(input) {
  const normalized = normalizeInstance(input);
  if (!normalized.ok) throw new TypeError(`invalid instance: ${normalized.error}`);

  const { m, n, items } = normalized;
  const rows = m + 1;
  const columns = n + 1;
  const emptyTable = () => Array.from({ length: rows }, () => Array(columns).fill(0));
  const tables = [emptyTable()];

  for (const item of items) {
    const previous = tables[tables.length - 1];
    const current = previous.map((row) => row.slice());
    for (let i = m; i >= item.zeros; i -= 1) {
      for (let j = n; j >= item.ones; j -= 1) {
        const candidate = previous[i - item.zeros][j - item.ones] + 1;
        if (candidate > current[i][j]) current[i][j] = candidate;
      }
    }
    tables.push(current);
  }

  const answer = tables[items.length][m][n];
  const chosen = [];
  let remainingM = m;
  let remainingN = n;
  for (let time = items.length; time >= 1; time -= 1) {
    const item = items[time - 1];
    if (tables[time][remainingM][remainingN] !== tables[time - 1][remainingM][remainingN]) {
      chosen.push(time - 1);
      remainingM -= item.zeros;
      remainingN -= item.ones;
    }
  }
  chosen.reverse();

  const chosenItems = chosen.map((index) => items[index]);
  const usedZeros = chosenItems.reduce((sum, item) => sum + item.zeros, 0);
  const usedOnes = chosenItems.reduce((sum, item) => sum + item.ones, 0);

  return {
    m,
    n,
    items,
    tables,
    answer,
    chosen,
    chosenItems,
    usedZeros,
    usedOnes,
    remainingZeros: m - usedZeros,
    remainingOnes: n - usedOnes,
  };
}

export function buildSteps(instance) {
  const solution = solveOnesZeroes(instance);
  const { m, n, items, tables, answer, chosen, chosenItems, usedZeros, usedOnes, remainingZeros, remainingOnes } = solution;
  const initial = tables[0];
  const final = tables[items.length];

  const steps = [{
    kind: "intro",
    m,
    n,
    items,
    table: initial,
    before: initial,
    after: initial,
    updated: [],
    affected: null,
    answerSoFar: 0,
    answer: null,
    chosen: [],
    chosenItems: [],
    usedZeros: 0,
    usedOnes: 0,
    remainingZeros: m,
    remainingOnes: n,
  }];

  for (let index = 0; index < items.length; index += 1) {
    const before = tables[index];
    const after = tables[index + 1];
    const updated = [];
    for (let row = 0; row <= m; row += 1) {
      for (let column = 0; column <= n; column += 1) {
        if (after[row][column] > before[row][column]) {
          updated.push({ row, column, before: before[row][column], after: after[row][column] });
        }
      }
    }
    steps.push({
      kind: "item",
      index,
      item: items[index],
      m,
      n,
      items,
      before,
      after,
      table: after,
      updated,
      affected: {
        rowStart: items[index].zeros,
        rowEnd: m,
        colStart: items[index].ones,
        colEnd: n,
      },
      answerSoFar: after[m][n],
      answerBefore: before[m][n],
      answerAfter: after[m][n],
      updatedCount: updated.length,
      answer: null,
      chosen: [],
      chosenItems: [],
      usedZeros: 0,
      usedOnes: 0,
      remainingZeros: m,
      remainingOnes: n,
    });
  }

  steps.push({
    kind: "done",
    m,
    n,
    items,
    table: final,
    before: tables[Math.max(0, items.length - 1)],
    after: final,
    updated: [],
    affected: null,
    answerSoFar: answer,
    answer,
    chosen,
    chosenItems,
    usedZeros,
    usedOnes,
    remainingZeros,
    remainingOnes,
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

function randomBinaryString(maxLength, random) {
  const length = randomInteger(MIN_LENGTH, maxLength, random);
  let value = "";
  for (let index = 0; index < length; index += 1) value += random() < 0.5 ? "0" : "1";
  return value;
}

function validateLimit(value, name, minimum, maximum) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${name} must be an integer from ${minimum} to ${maximum}`);
  }
}

function fallbackInstance({ maxM, maxN, maxStrings, maxLength }) {
  if (maxStrings < 2) {
    return {
      m: Math.min(1, maxM),
      n: Math.min(1, maxN),
      strings: [maxLength >= 2 ? "00" : "0"],
    };
  }
  if (maxLength >= 2) return { m: 1, n: 1, strings: ["00", "1"] };
  return { m: 1, n: 1, strings: ["0", "0"] };
}

export function randomizeInstance({
  maxM = 6,
  maxN = 5,
  maxStrings = 6,
  maxLength = 6,
  random = Math.random,
} = {}) {
  if (typeof random !== "function") throw new TypeError("random must be a function");
  validateLimit(maxM, "maxM", 1, MAX_BUDGET);
  validateLimit(maxN, "maxN", 1, MAX_BUDGET);
  validateLimit(maxStrings, "maxStrings", MIN_STRINGS, MAX_STRINGS);
  validateLimit(maxLength, "maxLength", MIN_LENGTH, MAX_LENGTH);

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const m = randomInteger(1, maxM, random);
    const n = randomInteger(1, maxN, random);
    const count = randomInteger(MIN_STRINGS, maxStrings, random);
    const strings = Array.from({ length: count }, () => randomBinaryString(maxLength, random));
    const normalized = normalizeInstance({ m, n, strings });
    if (!normalized.ok) continue;
    const solution = solveOnesZeroes({ m, n, strings });
    if (count === 1) {
      if (maxStrings === 1) return { m, n, strings };
      continue;
    }
    if (solution.answer > 0 && solution.answer < count) return { m, n, strings };
  }

  return fallbackInstance({ maxM, maxN, maxStrings, maxLength });
}