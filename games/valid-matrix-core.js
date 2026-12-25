export const LIMITS = {
  minRows: 2,
  maxRows: 5,
  minCols: 2,
  maxCols: 5,
  minValue: 0,
  maxValue: 20,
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

export function solveGreedy(rowSum, colSum) {
  const rows = rowSum.length;
  const cols = colSum.length;
  const matrix = Array.from({ length: rows }, () => Array(cols).fill(0));
  const rowLeft = [...rowSum];
  const colLeft = [...colSum];
  const placements = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const rowBefore = rowLeft[row];
      const colBefore = colLeft[col];
      const value = Math.min(rowBefore, colBefore);
      matrix[row][col] = value;
      rowLeft[row] = rowBefore - value;
      colLeft[col] = colBefore - value;
      placements.push({
        row,
        col,
        value,
        rowBefore,
        rowAfter: rowLeft[row],
        colBefore,
        colAfter: colLeft[col],
      });
    }
  }

  return {
    matrix,
    placements,
    lastCell: matrix[rows - 1][cols - 1],
  };
}

export function buildSteps(problem) {
  const { matrix, placements, lastCell } = solveGreedy(problem.rowSum, problem.colSum);
  const rows = problem.rowSum.length;
  const cols = problem.colSum.length;
  const steps = [
    {
      type: "intro",
      rows,
      cols,
      rowSum: [...problem.rowSum],
      colSum: [...problem.colSum],
      totalCells: placements.length,
    },
  ];

  placements.forEach((placement, index) => {
    steps.push({
      type: "cell",
      index: index + 1,
      totalCells: placements.length,
      row: placement.row,
      col: placement.col,
      value: placement.value,
      rowBefore: placement.rowBefore,
      rowAfter: placement.rowAfter,
      colBefore: placement.colBefore,
      colAfter: placement.colAfter,
      isLastCell: placement.row === rows - 1 && placement.col === cols - 1,
      rowComplete: placement.rowAfter === 0,
      colComplete: placement.colAfter === 0,
    });
  });

  steps.push({
    type: "done",
    rows,
    cols,
    rowSum: [...problem.rowSum],
    colSum: [...problem.colSum],
    matrix,
    placements,
    lastCell,
    answer: lastCell,
  });

  return {
    steps,
    answer: lastCell,
    lastCell,
    matrix,
    placements,
    rows,
    cols,
    totalCells: placements.length,
  };
}

export function parseAnswer(raw, expected) {
  const text = String(raw ?? "").trim();
  if (text === "") return { ok: false, code: "empty" };
  const value = Number(text);
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    return { ok: false, code: "integer", received: text };
  }
  if (value !== expected) return { ok: false, code: "count", expected, received: value };
  return { ok: true, code: "ok" };
}

function partitionTotal(total, parts, cap, rng) {
  const values = new Array(parts).fill(0);
  let remaining = total;
  for (let index = 0; index < parts; index += 1) {
    const rest = parts - index - 1;
    const minHere = Math.max(0, remaining - cap * rest);
    const maxHere = Math.min(cap, remaining);
    const value = randomInt(rng, minHere, maxHere);
    values[index] = value;
    remaining -= value;
  }
  return values;
}

export function generateProblem(options = {}) {
  const {
    rng = createRng((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0),
    maxRows = LIMITS.maxRows,
    maxCols = LIMITS.maxCols,
    maxValue = LIMITS.maxValue,
    nonZeroLast = true,
  } = options;

  const safeMaxRows = clamp(Math.round(maxRows), LIMITS.minRows, 8);
  const safeMaxCols = clamp(Math.round(maxCols), LIMITS.minCols, 8);
  const safeMaxValue = clamp(Math.round(maxValue), LIMITS.minValue, 100);

  let fallback = null;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const rows = randomInt(rng, LIMITS.minRows, safeMaxRows);
    const cols = randomInt(rng, LIMITS.minCols, safeMaxCols);
    // Cap each row/column total so the greedy matrix itself cannot exceed maxValue.
    const maxTotal = Math.min(rows, cols) * safeMaxValue;
    const total = randomInt(rng, 0, maxTotal);
    const rowSum = partitionTotal(total, rows, safeMaxValue, rng);
    const colSum = partitionTotal(total, cols, safeMaxValue, rng);
    const greedy = solveGreedy(rowSum, colSum);
    fallback = {
      rows,
      cols,
      rowSum,
      colSum,
      matrix: greedy.matrix,
      placements: greedy.placements,
      lastCell: greedy.lastCell,
    };
    if (!nonZeroLast || greedy.lastCell > 0) return fallback;
  }
  return fallback;
}