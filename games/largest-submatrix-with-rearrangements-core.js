// Pure logic for "Largest Submatrix With Rearrangements" (#1727).
// For each row, heights[j] is the run of consecutive 1s ending at that row in
// column j. Sorting the heights descending and taking (rank + 1) * height gives
// the best rectangle that can be formed by moving the tallest columns together.

export const LIMITS = Object.freeze({
  minRows: 3,
  maxRows: 8,
  minCols: 3,
  maxCols: 8,
  defaultRows: 5,
  defaultCols: 6,
});

export const DEFAULT_MATRIX = Object.freeze([
  [1, 1, 0, 1, 1, 1],
  [1, 1, 0, 1, 1, 1],
  [0, 1, 0, 1, 1, 1],
  [1, 1, 1, 1, 1, 1],
  [0, 0, 1, 1, 1, 1],
]);

export function normalizeMatrix(rows, cols, matrix) {
  if (!Number.isInteger(rows) || rows < LIMITS.minRows || rows > LIMITS.maxRows) {
    throw new RangeError(`rows must be an integer between ${LIMITS.minRows} and ${LIMITS.maxRows}`);
  }
  if (!Number.isInteger(cols) || cols < LIMITS.minCols || cols > LIMITS.maxCols) {
    throw new RangeError(`cols must be an integer between ${LIMITS.minCols} and ${LIMITS.maxCols}`);
  }
  if (!Array.isArray(matrix) || matrix.length !== rows) {
    throw new RangeError(`matrix must contain exactly ${rows} rows`);
  }
  const normalized = matrix.map((row, rowIndex) => {
    if (!Array.isArray(row) || row.length !== cols) {
      throw new RangeError(`row ${rowIndex} must contain exactly ${cols} values`);
    }
    return row.map((value, columnIndex) => {
      if (value !== 0 && value !== 1) {
        throw new RangeError(`matrix[${rowIndex}][${columnIndex}] must be 0 or 1`);
      }
      return value;
    });
  });
  return { rows, cols, matrix: normalized };
}

export function emptyBest() {
  return {
    rowIndex: null,
    top: null,
    bottom: null,
    width: 0,
    height: 0,
    area: 0,
    columns: [],
  };
}

export function bruteForceArea(matrix) {
  const rows = matrix.length;
  const cols = matrix[0].length;
  let best = 0;
  for (let top = 0; top < rows; top += 1) {
    const counts = Array(cols).fill(0);
    for (let bottom = top; bottom < rows; bottom += 1) {
      const height = bottom - top + 1;
      let fullColumns = 0;
      for (let column = 0; column < cols; column += 1) {
        counts[column] = matrix[bottom][column] === 1 ? counts[column] + 1 : 0;
        if (counts[column] === height) fullColumns += 1;
      }
      best = Math.max(best, fullColumns * height);
    }
  }
  return best;
}

export function largestSubmatrixArea(matrix) {
  if (!Array.isArray(matrix) || matrix.length === 0 || !Array.isArray(matrix[0]) || matrix[0].length === 0) {
    throw new RangeError("matrix must be a non-empty rectangular grid");
  }
  const rows = matrix.length;
  const cols = matrix[0].length;
  let best = 0;
  const heights = Array(cols).fill(0);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < cols; column += 1) {
      heights[column] = matrix[row][column] === 1 ? heights[column] + 1 : 0;
    }
    const sorted = [...heights].sort((a, b) => b - a);
    for (let rank = 0; rank < cols; rank += 1) {
      if (sorted[rank] === 0) break;
      best = Math.max(best, sorted[rank] * (rank + 1));
    }
  }
  return best;
}

export function buildSteps(rows, cols, matrix) {
  const safe = normalizeMatrix(rows, cols, matrix);
  const { rows: rowCount, cols: colCount, matrix: grid } = safe;
  const copy = () => grid.map((rowValues) => [...rowValues]);
  const steps = [{
    kind: "intro",
    index: 0,
    rows: rowCount,
    cols: colCount,
    matrix: copy(),
    heights: Array(colCount).fill(0),
    best: emptyBest(),
    answer: null,
  }];

  let heights = Array(colCount).fill(0);
  let best = emptyBest();

  for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
    const heightsBefore = [...heights];
    const updates = [];
    for (let column = 0; column < colCount; column += 1) {
      heights[column] = grid[rowIndex][column] === 1 ? heights[column] + 1 : 0;
      updates.push({
        column,
        before: heightsBefore[column],
        after: heights[column],
        gained: heights[column] - heightsBefore[column],
      });
    }

    const indexed = heights
      .map((height, column) => ({ height, column }))
      .sort((a, b) => b.height - a.height || a.column - b.column);
    const sorted = indexed.map((entry) => entry.height);
    const candidates = sorted.map((height, rank) => ({
      rank,
      width: rank + 1,
      height,
      area: height * (rank + 1),
      column: indexed[rank].column,
    }));

    const bestBefore = best;
    let rowBest = 0;
    let rowBestRank = -1;
    for (let rank = 0; rank < colCount; rank += 1) {
      if (candidates[rank].area > rowBest) {
        rowBest = candidates[rank].area;
        rowBestRank = rank;
      }
    }

    if (rowBest > best.area) {
      best = {
        rowIndex,
        top: rowIndex - sorted[rowBestRank] + 1,
        bottom: rowIndex,
        width: rowBestRank + 1,
        height: sorted[rowBestRank],
        area: rowBest,
        columns: indexed.slice(0, rowBestRank + 1).map((entry) => entry.column),
      };
    }

    steps.push({
      kind: "row",
      index: steps.length,
      rows: rowCount,
      cols: colCount,
      matrix: copy(),
      rowIndex,
      row: grid[rowIndex].map((value) => value),
      heightsBefore,
      heightsAfter: [...heights],
      updates,
      sorted,
      indexed,
      candidates,
      rowBest,
      rowBestRank,
      rowBestWidth: rowBestRank + 1,
      rowBestHeight: rowBestRank >= 0 ? sorted[rowBestRank] : 0,
      bestBefore,
      bestAfter: best,
      isNewBest: rowBest > bestBefore.area,
    });
  }

  const finalIndexed = heights
    .map((height, column) => ({ height, column }))
    .sort((a, b) => b.height - a.height || a.column - b.column);
  const finalSorted = finalIndexed.map((entry) => entry.height);
  const finalCandidates = finalSorted.map((height, rank) => ({
    rank,
    width: rank + 1,
    height,
    area: height * (rank + 1),
    column: finalIndexed[rank].column,
  }));

  const finalBestRank = finalCandidates.reduce(
    (best, candidate, index) => (candidate.area > finalCandidates[best].area ? index : best),
    0,
  );
  const finalBestArea = finalCandidates[finalBestRank].area;
  const lastRowStep = steps.at(-1);

  steps.push({
    kind: "done",
    index: steps.length,
    rows: rowCount,
    cols: colCount,
    matrix: copy(),
    heights: [...heights],
    sorted: finalSorted,
    indexed: finalIndexed,
    candidates: finalCandidates,
    finalBestRank,
    finalBestArea,
    bestBefore: lastRowStep?.bestBefore ?? emptyBest(),
    bestAfter: best,
    best,
    answer: best.area,
  });

  return { rows: rowCount, cols: colCount, matrix: grid, steps, answer: best.area, best };
}

export function randomMatrix(rows, cols, rng = Math.random) {
  if (!Number.isInteger(rows) || rows < LIMITS.minRows || rows > LIMITS.maxRows) {
    throw new RangeError(`rows must be an integer between ${LIMITS.minRows} and ${LIMITS.maxRows}`);
  }
  if (!Number.isInteger(cols) || cols < LIMITS.minCols || cols > LIMITS.maxCols) {
    throw new RangeError(`cols must be an integer between ${LIMITS.minCols} and ${LIMITS.maxCols}`);
  }
  const matrix = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (rng() < 0.55 ? 1 : 0)),
  );
  if (matrix.flat().every((value) => value === 0)) {
    matrix[Math.floor(rng() * rows)][Math.floor(rng() * cols)] = 1;
  }
  return matrix;
}

export function randomInstance(rows, cols, rng = Math.random) {
  return { rows, cols, matrix: randomMatrix(rows, cols, rng) };
}