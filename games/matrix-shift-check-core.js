// Matrix Similarity After Cyclic Shifts (#2946)
// Even-indexed rows shift left by k; odd-indexed rows shift right by k.
// The answer is true when every row equals its original row after those shifts.

export const LIMITS = {
  minRows: 2,
  maxRows: 6,
  minCols: 2,
  maxCols: 8,
  minK: 1,
  maxK: 50,
  minValue: 1,
  maxValue: 9,
  defaultMaxRows: 6,
  defaultMaxCols: 8,
  defaultMaxK: 50,
  defaultMaxValue: 9,
};

export const DEFAULT_ROWS = 3;
export const DEFAULT_COLS = 3;
export const DEFAULT_K = 4;
export const DEFAULT_MATRIX = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];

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

export function isValidInput(matrix, k) {
  return (
    Array.isArray(matrix) &&
    matrix.length > 0 &&
    matrix.every(
      (row) =>
        Array.isArray(row) &&
        row.length > 0 &&
        row.length === matrix[0].length &&
        row.every((value) => Number.isInteger(value) && value >= 0),
    ) &&
    Number.isInteger(k) &&
    k >= 0
  );
}

export function shiftRow(row, shift, direction) {
  const n = row.length;
  const amount = ((shift % n) + n) % n;
  if (amount === 0) return row.slice();
  if (direction === "left") return [...row.slice(amount), ...row.slice(0, amount)];
  return [...row.slice(n - amount), ...row.slice(0, n - amount)];
}

export function simulateKOperations(matrix, k) {
  let current = matrix.map((row) => row.slice());
  for (let operation = 0; operation < k; operation += 1) {
    current = current.map((row, index) => shiftRow(row, 1, index % 2 === 0 ? "left" : "right"));
  }
  return {
    matrix: current,
    answer: current.every((row, index) => row.every((value, column) => value === matrix[index][column])),
  };
}

export function solve(matrix, k) {
  if (!isValidInput(matrix, k)) {
    throw new Error("Matrix Similarity needs a non-empty rectangular matrix of non-negative integers and a non-negative integer k.");
  }
  const rows = matrix.length;
  const cols = matrix[0].length;
  const kEff = k % cols;
  const rowResults = matrix.map((before, rowIndex) => {
    const direction = rowIndex % 2 === 0 ? "left" : "right";
    const after = shiftRow(before, kEff, direction);
    const comparisons = after.map((value, column) => ({
      column,
      before: before[column],
      after: value,
      equal: before[column] === value,
    }));
    const firstMismatch = comparisons.find((comparison) => !comparison.equal) || null;
    return {
      rowIndex,
      direction,
      shift: kEff,
      before,
      after,
      comparisons,
      rowMatches: firstMismatch === null,
      mismatchCount: comparisons.filter((comparison) => !comparison.equal).length,
      firstMismatch,
    };
  });
  const mismatchingRow = rowResults.find((row) => !row.rowMatches);
  const firstMismatch = mismatchingRow
    ? { row: mismatchingRow.rowIndex, ...mismatchingRow.firstMismatch }
    : null;
  return {
    rows,
    cols,
    matrix: matrix.map((row) => row.slice()),
    k,
    kEff,
    final: rowResults.map((row) => row.after),
    rowResults,
    answer: firstMismatch === null,
    firstMismatch,
  };
}

export function buildSteps({ matrix, k }) {
  const result = solve(matrix, k);
  const { rows, cols, kEff, final, rowResults, answer, firstMismatch } = result;
  const steps = [
    {
      kind: "intro",
      rows,
      cols,
      k,
      kEff,
      matrix,
      final: null,
      answer: null,
      firstMismatch: null,
    },
    {
      kind: "reduce",
      rows,
      cols,
      k,
      kEff,
      matrix,
      final: null,
      answer: null,
      firstMismatch: null,
    },
    ...rowResults.map((row) => ({
      kind: "row",
      rowIndex: row.rowIndex,
      direction: row.direction,
      shift: row.shift,
      before: row.before,
      after: row.after,
      comparisons: row.comparisons,
      rowMatches: row.rowMatches,
      mismatchCount: row.mismatchCount,
      firstMismatch: row.firstMismatch,
      rows,
      cols,
      k,
      kEff,
    })),
    {
      kind: "done",
      rows,
      cols,
      k,
      kEff,
      matrix,
      final,
      answer,
      firstMismatch,
      rowResults,
    },
  ];

  return {
    steps,
    answer,
    final,
    firstMismatch,
    kEff,
    rowResults,
    rows,
    cols,
    matrix: matrix.map((row) => row.slice()),
    k,
  };
}

export function generateRandomProblem(
  maxRows = LIMITS.defaultMaxRows,
  maxCols = LIMITS.defaultMaxCols,
  maxK = LIMITS.defaultMaxK,
  maxValue = LIMITS.defaultMaxValue,
  random = Math.random,
) {
  if (!Number.isInteger(maxRows) || maxRows < LIMITS.minRows || maxRows > LIMITS.maxRows) {
    throw new Error(`maxRows must be an integer from ${LIMITS.minRows} to ${LIMITS.maxRows}.`);
  }
  if (!Number.isInteger(maxCols) || maxCols < LIMITS.minCols || maxCols > LIMITS.maxCols) {
    throw new Error(`maxCols must be an integer from ${LIMITS.minCols} to ${LIMITS.maxCols}.`);
  }
  if (!Number.isInteger(maxK) || maxK < LIMITS.minK || maxK > LIMITS.maxK) {
    throw new Error(`maxK must be an integer from ${LIMITS.minK} to ${LIMITS.maxK}.`);
  }
  if (!Number.isInteger(maxValue) || maxValue < LIMITS.minValue || maxValue > LIMITS.maxValue) {
    throw new Error(`maxValue must be an integer from ${LIMITS.minValue} to ${LIMITS.maxValue}.`);
  }
  const rows = randomInt(LIMITS.minRows, maxRows, random);
  const cols = randomInt(LIMITS.minCols, maxCols, random);
  const k = randomInt(LIMITS.minK, maxK, random);
  const matrix = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => randomInt(LIMITS.minValue, maxValue, random)),
  );
  return { rows, cols, k, matrix };
}

export function parseBooleanAnswer(raw) {
  const text = String(raw ?? "").trim().toLowerCase();
  if (/^(true|yes|1|ใช่|จริง)$/.test(text)) return { ok: true, value: true };
  if (/^(false|no|0|ไม่|ไม่ใช่|เท็จ)$/.test(text)) return { ok: true, value: false };
  return { ok: false, code: "boolean" };
}