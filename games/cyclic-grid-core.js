export const LIMITS = {
  minRows: 2,
  maxRows: 6,
  minCols: 2,
  maxCols: 6,
  minK: 0,
  maxK: 8,
  minValue: 0,
  maxValue: 99,
};

export const DEFAULT_PROBLEM = {
  rows: 4,
  cols: 4,
  k: 2,
  grid: [
    [11, 22, 33, 44],
    [55, 66, 77, 88],
    [99, 12, 13, 14],
    [15, 16, 17, 18],
  ],
};

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let value = Math.imul(a ^ (a >>> 15), 1 | a);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function mod(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

export function ringBounds(rows, cols, ringIndex) {
  return {
    top: ringIndex,
    bottom: rows - 1 - ringIndex,
    left: ringIndex,
    right: cols - 1 - ringIndex,
  };
}

export function ringSize(rows, cols, ringIndex) {
  const { top, bottom, left, right } = ringBounds(rows, cols, ringIndex);
  const width = right - left + 1;
  const height = bottom - top + 1;
  return { width, height, length: 2 * width + 2 * height - 4 };
}

export function ringCells(rows, cols, ringIndex) {
  const { top, bottom, left, right } = ringBounds(rows, cols, ringIndex);
  if (top > bottom || left > right) return [];
  const cells = [];
  for (let col = left; col <= right; col += 1) cells.push({ r: top, c: col });
  for (let row = top + 1; row <= bottom; row += 1) cells.push({ r: row, c: right });
  for (let col = right - 1; col >= left; col -= 1) cells.push({ r: bottom, c: col });
  for (let row = bottom - 1; row > top; row -= 1) cells.push({ r: row, c: left });
  return cells;
}

export function ringIndexOf(rows, cols, row, col) {
  return Math.min(row, col, rows - 1 - row, cols - 1 - col);
}

export function rotateRing(values, k) {
  const n = values.length;
  if (n === 0) return { shift: 0, rotated: [], mapping: [] };
  const shift = mod(k, n);
  const rotated = values.map((_, index) => values[(index + shift) % n]);
  // mapping[oldIndex] is the new index where that old value lands.
  const mapping = values.map((_, oldIndex) => mod(oldIndex - shift, n));
  return { shift, rotated, mapping };
}

export function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function applyRing(grid, ring) {
  const next = cloneGrid(grid);
  ring.cells.forEach((cell, index) => {
    next[cell.r][cell.c] = ring.rotated[index];
  });
  return next;
}

function buildRing(problem, ringIndex) {
  const { grid, rows, cols, k } = problem;
  const cells = ringCells(rows, cols, ringIndex);
  const values = cells.map(({ r, c }) => grid[r][c]);
  const { shift, rotated, mapping } = rotateRing(values, k);
  const { width, height, length } = ringSize(rows, cols, ringIndex);
  const { top, bottom, left, right } = ringBounds(rows, cols, ringIndex);
  return {
    index: ringIndex,
    number: ringIndex + 1,
    top,
    bottom,
    left,
    right,
    width,
    height,
    length,
    shift,
    k,
    cells: cells.map((cell, index) => ({ ...cell, value: values[index] })),
    values,
    rotated,
    mapping,
  };
}

export function buildSteps(problem) {
  const grid = problem.grid;
  if (!Array.isArray(grid) || grid.length === 0 || grid.some((row) => !Array.isArray(row))) {
    throw new Error("grid must be a nonempty rectangular array");
  }
  const rows = problem.rows ?? grid.length;
  const cols = problem.cols ?? grid[0].length;
  const k = problem.k;

  if (grid.some((row) => row.length !== cols)) {
    throw new Error("grid must be rectangular");
  }
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 2 || cols < 2) {
    throw new Error("rows and cols must be integers >= 2");
  }
  if (rows % 2 !== 0 || cols % 2 !== 0) {
    throw new Error("rows and cols must be even");
  }
  if (!Number.isFinite(k) || !Number.isInteger(k) || k < 0) {
    throw new Error("k must be a non-negative integer");
  }

  const ringCount = Math.min(rows, cols) / 2;
  const rings = Array.from({ length: ringCount }, (_, index) => buildRing({ grid, rows, cols, k }, index));

  let working = cloneGrid(grid);
  const steps = [
    {
      type: "intro",
      rows,
      cols,
      k,
      ringCount,
      grid: cloneGrid(grid),
      rings: rings.map(({ index, number, width, height, length, shift }) => ({
        index,
        number,
        width,
        height,
        length,
        shift,
      })),
    },
  ];

  rings.forEach((ring) => {
    const before = cloneGrid(working);
    steps.push({ type: "extract", rows, cols, k, ringCount, ring, grid: before });
    steps.push({ type: "rotate", rows, cols, k, ringCount, ring, grid: before });
    working = applyRing(working, ring);
    steps.push({
      type: "apply",
      rows,
      cols,
      k,
      ringCount,
      ring,
      grid: cloneGrid(working),
      updated: ring.shift === 0 ? 0 : ring.length,
    });
  });

  const answer = working[rows / 2][cols / 2];
  const answerRingIndex = rings.findIndex(
    (ring) => ring.cells.some((cell) => cell.r === rows / 2 && cell.c === cols / 2),
  );
  const answerRing = rings[answerRingIndex];
  const answerPosition = answerRing.cells.findIndex(
    (cell) => cell.r === rows / 2 && cell.c === cols / 2,
  );

  steps.push({
    type: "done",
    rows,
    cols,
    k,
    ringCount,
    grid: cloneGrid(working),
    rings: rings.map(({ index, number, width, height, length, shift }) => ({
      index,
      number,
      width,
      height,
      length,
      shift,
      applied: true,
    })),
    answer,
    answerCell: {
      r: rows / 2,
      c: cols / 2,
      ringIndex: answerRingIndex,
      position: answerPosition,
      value: answer,
    },
  });

  return {
    steps,
    answer,
    rings,
    rows,
    cols,
    k,
    ringCount,
    totalSteps: steps.length,
  };
}

export function parseAnswer(raw, expected) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, code: "empty" };
  const value = Number(text);
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    return { ok: false, code: "integer", received: text };
  }
  if (value < LIMITS.minValue || value > LIMITS.maxValue) {
    return { ok: false, code: "range", min: LIMITS.minValue, max: LIMITS.maxValue, received: value };
  }
  if (value !== expected) return { ok: false, code: "count", expected, received: value };
  return { ok: true, code: "ok" };
}

function randomEven(rng, min, max) {
  const start = min % 2 === 0 ? min : min + 1;
  const values = [];
  for (let value = start; value <= max; value += 2) values.push(value);
  return values[randomInt(rng, 0, values.length - 1)];
}

export function generateProblem(options = {}) {
  const {
    rng = createRng((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0),
    maxRows = LIMITS.maxRows,
    maxCols = LIMITS.maxCols,
    maxK = LIMITS.maxK,
    maxValue = LIMITS.maxValue,
  } = options;

  const safeMaxRows = clamp(Math.round(maxRows), LIMITS.minRows, 12);
  const safeMaxCols = clamp(Math.round(maxCols), LIMITS.minCols, 12);
  const safeMaxK = clamp(Math.round(maxK), LIMITS.minK, 10000);
  const safeMaxValue = clamp(Math.round(maxValue), LIMITS.minValue, 1000000);

  const rows = randomEven(rng, LIMITS.minRows, safeMaxRows);
  const cols = randomEven(rng, LIMITS.minCols, safeMaxCols);
  const k = randomInt(rng, LIMITS.minK, safeMaxK);
  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => randomInt(rng, LIMITS.minValue, safeMaxValue)),
  );

  return { grid, rows, cols, k };
}