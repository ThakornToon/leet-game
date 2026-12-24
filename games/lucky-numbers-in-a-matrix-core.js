export const LIMITS = {
  minRows: 3,
  maxRows: 6,
  minCols: 3,
  maxCols: 6,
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
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function shuffle(items, rng) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function range(start, end) {
  const values = [];
  for (let value = start; value <= end; value += 1) values.push(value);
  return values;
}

export function findLucky(matrix) {
  const rows = matrix.length;
  const cols = rows ? matrix[0].length : 0;
  const rowMin = matrix.map((row) => {
    let index = 0;
    for (let col = 1; col < row.length; col += 1) {
      if (row[col] < row[index]) index = col;
    }
    return index;
  });
  const colMax = Array.from({ length: cols }, (_, col) => {
    let index = 0;
    for (let row = 1; row < matrix.length; row += 1) {
      if (matrix[row][col] > matrix[index][col]) index = row;
    }
    return index;
  });
  const lucky = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (rowMin[row] === col && colMax[col] === row) lucky.push([row, col]);
    }
  }
  return lucky;
}

function buildWithOneLucky(rows, cols, rng) {
  const luckyRow = Math.floor(rows / 2);
  const luckyCol = Math.floor(cols / 2);
  const luckyValue = 50;
  const matrix = Array.from({ length: rows }, () => Array(cols).fill(0));
  matrix[luckyRow][luckyCol] = luckyValue;

  const columnValues = shuffle(range(1, 49), rng).slice(0, rows - 1);
  const rowValues = shuffle(range(51, 99), rng).slice(0, cols - 1);
  let offset = 0;
  for (let row = 0; row < rows; row += 1) {
    if (row === luckyRow) continue;
    matrix[row][luckyCol] = columnValues[offset];
    offset += 1;
  }
  offset = 0;
  for (let col = 0; col < cols; col += 1) {
    if (col === luckyCol) continue;
    matrix[luckyRow][col] = rowValues[offset];
    offset += 1;
  }

  const used = new Set([luckyValue, ...columnValues, ...rowValues]);
  const remaining = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (matrix[row][col] === 0) remaining.push([row, col]);
    }
  }
  for (let attempt = 0; attempt < 800; attempt += 1) {
    const pool = shuffle(range(1, 99).filter((value) => !used.has(value)), rng);
    remaining.forEach(([row, col], index) => {
      matrix[row][col] = pool[index];
    });
    const lucky = findLucky(matrix);
    if (lucky.length === 1) return { matrix, rows, cols, lucky };
  }
  remaining.forEach(([row, col], index) => {
    matrix[row][col] = pool[index];
  });
  return { matrix, rows, cols, lucky: findLucky(matrix) };
}

export function generateBoard({ maxRows = LIMITS.maxRows, maxCols = LIMITS.maxCols, rng = Math.random } = {}) {
  const topRows = Math.max(LIMITS.minRows, Math.min(LIMITS.maxRows, maxRows));
  const topCols = Math.max(LIMITS.minCols, Math.min(LIMITS.maxCols, maxCols));
  const rows = randomInt(LIMITS.minRows, topRows, rng);
  const cols = randomInt(LIMITS.minCols, topCols, rng);
  const cells = rows * cols;

  const wantZero = rng() < 0.2;
  let fallbackOne = null;
  let fallbackZero = null;

  for (let attempt = 0; attempt < 400; attempt += 1) {
    const values = shuffle(range(LIMITS.minValue, LIMITS.maxValue), rng).slice(0, cells);
    const matrix = [];
    for (let row = 0; row < rows; row += 1) {
      matrix.push(values.slice(row * cols, row * cols + cols));
    }
    const lucky = findLucky(matrix);
    if (lucky.length > 1) continue;
    const candidate = { matrix, rows, cols, lucky };
    if (lucky.length === 1) {
      fallbackOne = candidate;
      if (!wantZero) return candidate;
    } else {
      fallbackZero = candidate;
      if (wantZero) return candidate;
    }
  }

  return (wantZero ? fallbackZero : fallbackOne) ?? fallbackOne ?? fallbackZero ?? buildWithOneLucky(rows, cols, rng);
}

export function buildSteps(matrix) {
  const rows = matrix.length;
  const cols = rows ? matrix[0].length : 0;
  const lucky = findLucky(matrix);
  const luckyValues = lucky.map(([row, col]) => matrix[row][col]);

  const steps = [{
    type: "intro",
    rows,
    cols,
    matrix,
    rowMarks: [],
    colMarks: [],
    lucky: [],
    luckyValues: [],
  }];

  for (let row = 0; row < rows; row += 1) {
    let minCol = 0;
    for (let col = 1; col < cols; col += 1) {
      if (matrix[row][col] < matrix[row][minCol]) minCol = col;
    }
    steps.push({
      type: "row",
      rows,
      cols,
      matrix,
      row,
      minValue: matrix[row][minCol],
      minCol,
      rowMarks: Array.from({ length: row + 1 }, (_, index) => index),
      colMarks: [],
      lucky: [],
      luckyValues: [],
    });
  }

  for (let col = 0; col < cols; col += 1) {
    let maxRow = 0;
    for (let row = 1; row < rows; row += 1) {
      if (matrix[row][col] > matrix[maxRow][col]) maxRow = row;
    }
    const luckySoFar = lucky.filter(([row, colIndex]) => colIndex <= col);
    steps.push({
      type: "col",
      rows,
      cols,
      matrix,
      col,
      maxValue: matrix[maxRow][col],
      maxRow,
      rowMarks: Array.from({ length: rows }, (_, index) => index),
      colMarks: Array.from({ length: col + 1 }, (_, index) => index),
      lucky: luckySoFar,
      luckyValues: luckySoFar.map(([row, colIndex]) => matrix[row][colIndex]),
    });
  }

  steps.push({
    type: "done",
    rows,
    cols,
    matrix,
    rowMarks: Array.from({ length: rows }, (_, index) => index),
    colMarks: Array.from({ length: cols }, (_, index) => index),
    lucky,
    luckyValues,
  });

  return steps;
}

export function parseAnswer(raw, expectedValues) {
  const items = String(raw ?? "").split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
  if (items.length === 0) return { ok: false, code: "empty" };
  const numbers = items.map(Number);
  if (numbers.some((value) => !Number.isInteger(value))) return { ok: false, code: "notInteger" };
  if (new Set(numbers).size !== numbers.length) return { ok: false, code: "duplicate" };

  const expected = [...expectedValues].sort((a, b) => a - b);
  const got = [...numbers].sort((a, b) => a - b);
  if (got.length !== expected.length) {
    return { ok: false, code: "count", expected: expected.length, received: got.length };
  }

  const missing = expected.filter((value) => !got.includes(value));
  const extra = got.filter((value) => !expected.includes(value));
  if (got.length !== expected.length || missing.length > 0 || extra.length > 0) {
    return {
      ok: false,
      code: got.length === expected.length ? "mismatch" : "count",
      missing,
      extra,
    };
  }
  return { ok: true, code: "ok" };
}