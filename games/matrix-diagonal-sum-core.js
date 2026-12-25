export const MIN_N = 1;
export const MAX_N = 8;
export const MIN_VALUE = 1;
export const MAX_VALUE = 20;
export const DEFAULT_N = 3;
export const DEFAULT_MATRIX = Object.freeze([
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
]);

function randomInt(minimum, maximum, rng) {
  return Math.floor(rng() * (maximum - minimum + 1)) + minimum;
}

function clamp(value, fallback, minimum, maximum) {
  const parsed = Math.trunc(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

export function normalizeMatrix(n, matrix) {
  const size = Number(n);
  if (!Number.isInteger(size) || size < MIN_N || size > MAX_N) {
    throw new RangeError(`n must be an integer between ${MIN_N} and ${MAX_N}`);
  }
  if (!Array.isArray(matrix) || matrix.length !== size) {
    throw new RangeError(`matrix must contain exactly ${size} rows`);
  }
  const normalized = matrix.map((row) => {
    if (!Array.isArray(row) || row.length !== size) {
      throw new RangeError(`every row must contain exactly ${size} values`);
    }
    return row.map((raw) => {
      const value = Number(raw);
      if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
        throw new RangeError(`every value must be an integer between ${MIN_VALUE} and ${MAX_VALUE}`);
      }
      return value;
    });
  });
  return { n: size, matrix: normalized };
}

export function randomMatrix(rng = Math.random, maxN = MAX_N, maxValue = MAX_VALUE) {
  const safeMaxN = clamp(maxN, MAX_N, MIN_N, MAX_N);
  const safeMaxValue = clamp(maxValue, MAX_VALUE, MIN_VALUE, MAX_VALUE);
  const n = randomInt(MIN_N, safeMaxN, rng);
  const grid = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => randomInt(MIN_VALUE, safeMaxValue, rng)),
  );
  return { n, matrix: grid };
}

export function randomMatrixSize(n, maxValue = MAX_VALUE, rng = Math.random) {
  const size = Number(n);
  if (!Number.isInteger(size) || size < MIN_N || size > MAX_N) {
    throw new RangeError(`n must be an integer between ${MIN_N} and ${MAX_N}`);
  }
  const safeMaxValue = clamp(maxValue, MAX_VALUE, MIN_VALUE, MAX_VALUE);
  const grid = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => randomInt(MIN_VALUE, safeMaxValue, rng)),
  );
  return { n: size, matrix: grid };
}

export function matrixDiagonalSum(matrix) {
  const n = matrix.length;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    sum += matrix[i][i];
    if (i !== n - 1 - i) sum += matrix[i][n - 1 - i];
  }
  return sum;
}

/**
 * Build the row-by-row walkthrough for Matrix Diagonal Sum.
 *
 * The primary diagonal is [i][i]; the secondary diagonal is [i][n-1-i].
 * When n is odd the centre cell belongs to both diagonals, so it is added
 * once instead of twice. Each row step records both diagonal cells and the
 * running total after that row; the done step carries the final breakdown.
 */
export function buildDiagonalLog(matrix) {
  const board = normalizeMatrix(matrix.length, matrix);
  const { n, matrix: values } = board;
  const entries = [];
  let total = 0;

  for (let i = 0; i < n; i += 1) {
    const primary = values[i][i];
    const secondary = values[i][n - 1 - i];
    const isCenter = i === n - 1 - i;
    const role = isCenter ? "center" : "primary";
    entries.push({
      index: entries.length,
      row: i,
      col: i,
      role,
      value: primary,
      isCenter,
      cumulative: total + primary,
    });
    total += primary;

    if (!isCenter) {
      entries.push({
        index: entries.length,
        row: i,
        col: n - 1 - i,
        role: "secondary",
        value: secondary,
        isCenter: false,
        cumulative: total + secondary,
      });
      total += secondary;
    }
  }

  return entries;
}

export function buildMatrixDiagonalSumSteps(matrix) {
  const board = normalizeMatrix(matrix.length, matrix);
  const { n, matrix: values } = board;
  const steps = [
    {
      kind: "intro",
      n,
      matrix: values.map((row) => row.slice()),
      primarySum: 0,
      secondarySum: 0,
      total: 0,
      centerIndex: n % 2 === 1 ? Math.floor(n / 2) : -1,
    },
  ];

  let primarySum = 0;
  let secondarySum = 0;
  let total = 0;

  for (let i = 0; i < n; i += 1) {
    const primary = values[i][i];
    const secondary = values[i][n - 1 - i];
    const isCenter = i === n - 1 - i;
    const primarySumBefore = primarySum;
    const secondarySumBefore = secondarySum;
    const totalBefore = total;

    primarySum += primary;
    secondarySum += secondary;
    total += primary + (isCenter ? 0 : secondary);

    steps.push({
      kind: "row",
      i,
      n,
      matrix: values.map((row) => row.slice()),
      primary,
      secondary,
      isCenter,
      primarySumBefore,
      secondarySumBefore,
      totalBefore,
      primarySum,
      secondarySum,
      total,
      centerValue: isCenter ? primary : null,
    });
  }

  const centerIndex = n % 2 === 1 ? Math.floor(n / 2) : -1;
  const centerValue = centerIndex >= 0 ? values[centerIndex][centerIndex] : 0;
  steps.push({
    kind: "done",
    n,
    matrix: values.map((row) => row.slice()),
    primarySum,
    secondarySum,
    centerIndex,
    centerValue,
    total,
    answer: total,
  });

  return steps;
}

export function parseScore(raw, maximum = Infinity) {
  const text = String(raw).trim();
  if (text === "") return { ok: false, code: "empty" };
  const value = Number(text);
  if (!Number.isInteger(value)) return { ok: false, code: "integer" };
  if (value < 0 || value > maximum) return { ok: false, code: "range" };
  return { ok: true, value };
}