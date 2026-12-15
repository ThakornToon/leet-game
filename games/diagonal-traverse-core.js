export const MIN_ROWS = 1;
export const MAX_ROWS = 8;
export const MIN_COLS = 1;
export const MAX_COLS = 8;
export const MIN_VALUE = 0;
export const MAX_VALUE = 9999;

export function normalizeMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length < MIN_ROWS || matrix.length > MAX_ROWS) {
    return { ok: false, error: "rows" };
  }
  if (!Array.isArray(matrix[0])) return { ok: false, error: "cols" };
  const cols = matrix[0].length;
  if (cols < MIN_COLS || cols > MAX_COLS) return { ok: false, error: "cols" };

  const normalized = [];
  for (let row = 0; row < matrix.length; row += 1) {
    const current = matrix[row];
    if (!Array.isArray(current)) return { ok: false, error: "ragged", row };
    if (current.length !== cols) return { ok: false, error: "ragged", row };
    const values = [];
    for (let col = 0; col < cols; col += 1) {
      const value = current[col];
      if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
        return { ok: false, error: "value", row, col };
      }
      values.push(value);
    }
    normalized.push(values);
  }

  return {
    ok: true,
    matrix: normalized,
    rows: normalized.length,
    cols,
    size: normalized.length * cols,
  };
}

export function diagonalOrder(matrix) {
  const normalized = normalizeMatrix(matrix);
  if (!normalized.ok) throw new TypeError(`invalid matrix: ${normalized.error}`);

  const { matrix: grid, rows, cols } = normalized;
  const order = [];
  const diagonals = [];

  for (let diagonal = 0; diagonal < rows + cols - 1; diagonal += 1) {
    const direction = diagonal % 2 === 0 ? "up" : "down";
    const cells = [];
    if (direction === "up") {
      const startRow = Math.min(diagonal, rows - 1);
      const endRow = Math.max(0, diagonal - (cols - 1));
      for (let row = startRow; row >= endRow; row -= 1) {
        const col = diagonal - row;
        cells.push({ row, col, value: grid[row][col], diagonal, direction, positionInDiagonal: cells.length });
      }
    } else {
      const startRow = Math.max(0, diagonal - (cols - 1));
      const endRow = Math.min(diagonal, rows - 1);
      for (let row = startRow; row <= endRow; row += 1) {
        const col = diagonal - row;
        cells.push({ row, col, value: grid[row][col], diagonal, direction, positionInDiagonal: cells.length });
      }
    }

    const startIndex = order.length;
    for (const cell of cells) {
      order.push({ ...cell, index: order.length });
    }
    diagonals.push({
      diagonal,
      direction,
      cells,
      startIndex,
      endIndex: order.length - 1,
    });
  }

  return {
    matrix: grid,
    rows,
    cols,
    size: rows * cols,
    order,
    diagonals,
    total: order.length,
  };
}

export function buildSteps(matrix) {
  const solution = diagonalOrder(matrix);
  const { matrix: grid, rows, cols, size, order, diagonals } = solution;
  const steps = [{
    kind: "intro",
    index: 0,
    matrix: grid,
    rows,
    cols,
    size,
    total: 0,
    order: [],
    diagonals,
  }];

  diagonals.forEach((diagonal, index) => {
    steps.push({
      kind: "diagonal",
      index: index + 1,
      diagonal: diagonal.diagonal,
      direction: diagonal.direction,
      cells: diagonal.cells,
      order: order.slice(0, diagonal.endIndex + 1),
      startIndex: diagonal.startIndex,
      endIndex: diagonal.endIndex,
      matrix: grid,
      rows,
      cols,
      size,
      total: diagonal.endIndex + 1,
    });
  });

  steps.push({
    kind: "done",
    index: diagonals.length + 1,
    matrix: grid,
    rows,
    cols,
    size,
    total: size,
    order,
    diagonals,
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

function fallbackMatrix({ maxRows, maxCols, maxValue }) {
  const zero = () => 0;
  if (maxRows > 1 && maxCols > 1) {
    return maxValue > 0
      ? [[0, 1], [1, 0]]
      : [[0, 0], [0, 0]];
  }
  if (maxRows > 1) return [[0], [0]];
  if (maxCols > 1) return [[0, 0]];
  return [[0]];
}

export function randomizeDiagonalTraverse({
  maxRows = 5,
  maxCols = 4,
  maxValue = 9999,
  random = Math.random,
} = {}) {
  if (typeof random !== "function") throw new TypeError("random must be a function");
  validateLimit(maxRows, "maxRows", MIN_ROWS, MAX_ROWS);
  validateLimit(maxCols, "maxCols", MIN_COLS, MAX_COLS);
  validateLimit(maxValue, "maxValue", MIN_VALUE, MAX_VALUE);

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const rows = randomInteger(MIN_ROWS, maxRows, random);
    const cols = randomInteger(MIN_COLS, maxCols, random);
    if (maxRows > 1 && maxCols > 1 && (rows < 2 || cols < 2)) continue;
    const matrix = Array.from({ length: rows }, () => Array.from({ length: cols }, () => randomInteger(MIN_VALUE, maxValue, random)));
    return { matrix };
  }

  return { matrix: fallbackMatrix({ maxRows, maxCols, maxValue }) };
}