export function flattenMatrix(matrix) {
  return matrix.flat();
}

export function canReshape(matrix, rows, cols) {
  if (!Array.isArray(matrix) || matrix.length === 0) return false;
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) return false;
  const sourceRows = matrix.length;
  const sourceCols = matrix[0].length;
  return rows * cols === sourceRows * sourceCols;
}

export function reshapeMatrix(matrix, rows, cols) {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return { possible: false, result: matrix };
  }
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) {
    throw new RangeError("rows and cols must be positive integers");
  }

  const sourceRows = matrix.length;
  const sourceCols = matrix[0].length;
  const total = sourceRows * sourceCols;

  if (rows * cols !== total) {
    return { possible: false, result: matrix };
  }

  const flat = flattenMatrix(matrix);
  const result = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => flat[row * cols + col]),
  );

  return { possible: true, result };
}