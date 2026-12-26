// Pure logic for "Where Will the Ball Fall" (#1706).
// A ball drops from the top one row at a time. In the current row it moves
// one column in the panel's direction only when that adjacent cell exists and
// has the same slope; otherwise it jams and the answer is -1.

export const LIMITS = Object.freeze({
  minRows: 5,
  maxRows: 10,
  minCols: 5,
  maxCols: 10,
  defaultRows: 6,
  defaultCols: 7,
});

export const DEFAULT_GRID = Object.freeze([
  [1, 1, 1, 1, 1, 1, 1],
  [-1, -1, 1, 1, 1, 1, 1],
  [1, 1, -1, 1, 1, 1, -1],
  [1, 1, 1, 1, 1, 1, -1],
  [-1, -1, -1, 1, -1, -1, 1],
  [-1, -1, 1, -1, -1, -1, 1],
]);

export function normalizeGrid(rows, cols, grid) {
  if (!Number.isInteger(rows) || rows < LIMITS.minRows || rows > LIMITS.maxRows) {
    throw new RangeError(`rows must be an integer between ${LIMITS.minRows} and ${LIMITS.maxRows}`);
  }
  if (!Number.isInteger(cols) || cols < LIMITS.minCols || cols > LIMITS.maxCols) {
    throw new RangeError(`cols must be an integer between ${LIMITS.minCols} and ${LIMITS.maxCols}`);
  }
  if (!Array.isArray(grid) || grid.length !== rows) {
    throw new RangeError(`grid must contain exactly ${rows} rows`);
  }
  const normalized = grid.map((row, rowIndex) => {
    if (!Array.isArray(row) || row.length !== cols) {
      throw new RangeError(`row ${rowIndex} must contain exactly ${cols} values`);
    }
    return row.map((value, columnIndex) => {
      if (value !== 1 && value !== -1) {
        throw new RangeError(`grid[${rowIndex}][${columnIndex}] must be 1 or -1`);
      }
      return value;
    });
  });
  return { rows, cols, grid: normalized };
}

export function randomGrid(rng = Math.random, rows, cols) {
  if (!Number.isInteger(rows) || rows < LIMITS.minRows || rows > LIMITS.maxRows) {
    throw new RangeError(`rows must be an integer between ${LIMITS.minRows} and ${LIMITS.maxRows}`);
  }
  if (!Number.isInteger(cols) || cols < LIMITS.minCols || cols > LIMITS.maxCols) {
    throw new RangeError(`cols must be an integer between ${LIMITS.minCols} and ${LIMITS.maxCols}`);
  }
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (rng() < 0.5 ? -1 : 1)),
  );
}

export function randomInstance(rng = Math.random, maxRows = LIMITS.maxRows, maxCols = LIMITS.maxCols) {
  const highRows = Math.min(Math.max(LIMITS.minRows, Math.floor(maxRows)), LIMITS.maxRows);
  const highCols = Math.min(Math.max(LIMITS.minCols, Math.floor(maxCols)), LIMITS.maxCols);
  const rows = LIMITS.minRows + Math.floor(rng() * (highRows - LIMITS.minRows + 1));
  const cols = LIMITS.minCols + Math.floor(rng() * (highCols - LIMITS.minCols + 1));
  return { rows, cols, grid: randomGrid(rng, rows, cols) };
}

// Simulate one ball and return its path (0-based cells, including the start),
// the exit column (0-based, or -1 when stuck), and the jam location.
export function simulate(grid, startColumn) {
  const rows = grid.length;
  const cols = grid[0].length;
  if (!Number.isInteger(startColumn) || startColumn < 0 || startColumn >= cols) {
    throw new RangeError(`startColumn must be an integer between 0 and ${cols - 1}`);
  }
  let column = startColumn;
  const path = [[0, column]];
  for (let row = 0; row < rows; row += 1) {
    const slope = grid[row][column];
    const next = column + slope;
    if (next < 0 || next >= cols || grid[row][next] !== slope) {
      return { exit: -1, path, stuckRow: row, stuckColumn: column };
    }
    if (row === rows - 1) {
      return { exit: next, path, stuckRow: -1, stuckColumn: -1 };
    }
    column = next;
    path.push([row + 1, column]);
  }
  return { exit: -1, path, stuckRow: -1, stuckColumn: -1 };
}

// Build an explicit intro -> one row step per transition -> done sequence.
// Every row step carries the current cell, the attempted next column, the slope,
// the resulting cell (or the unchanged cell when stuck), and the path so far.
export function buildSteps(grid, startColumn) {
  const rowCount = Array.isArray(grid) ? grid.length : 0;
  const colCount = rowCount > 0 && Array.isArray(grid[0]) ? grid[0].length : 0;
  const { rows, cols, grid: safeGrid } = normalizeGrid(rowCount, colCount, grid);
  const simulation = simulate(safeGrid, startColumn);
  const gridCopy = safeGrid.map((row) => [...row]);
  const steps = [];

  steps.push({
    kind: "intro",
    index: 0,
    rows,
    cols,
    grid: gridCopy,
    startColumn,
    row: null,
    column: null,
    from: null,
    to: null,
    slope: null,
    nextColumn: null,
    moved: false,
    reason: null,
    trail: [[0, startColumn]],
    exit: null,
    answer: null,
  });

  let trail = [[0, startColumn]];
  for (let row = 0; row < rows; row += 1) {
    const column = trail[trail.length - 1][1];
    const slope = safeGrid[row][column];
    const next = column + slope;
    const wall = next < 0 || next >= cols;
    const mismatch = !wall && safeGrid[row][next] !== slope;

    if (wall || mismatch) {
      steps.push({
        kind: "stuck",
        index: steps.length,
        rows,
        cols,
        grid: gridCopy,
        startColumn,
        row,
        column,
        from: { row, column },
        to: { row, column },
        slope,
        nextColumn: next,
        moved: false,
        reason: wall ? "wall" : "mismatch",
        trail: [...trail],
        exit: null,
        answer: null,
      });
      break;
    }

    const isLast = row === rows - 1;
    if (!isLast) trail = [...trail, [row + 1, next]];
    steps.push({
      kind: "move",
      index: steps.length,
      rows,
      cols,
      grid: gridCopy,
      startColumn,
      row,
      column,
      from: { row, column },
      to: isLast ? { row: rows, column: next } : { row: row + 1, column: next },
      slope,
      nextColumn: next,
      moved: true,
      reason: "continue",
      trail: [...trail],
      exit: null,
      answer: null,
    });
    if (isLast) break;
  }

  steps.push({
    kind: "done",
    index: steps.length,
    rows,
    cols,
    grid: gridCopy,
    startColumn,
    row: trail[trail.length - 1][0],
    column: trail[trail.length - 1][1],
    from: null,
    to: null,
    slope: null,
    nextColumn: null,
    moved: false,
    reason: null,
    trail: [...trail],
    exit: simulation.exit,
    answer: simulation.exit === -1 ? -1 : simulation.exit + 1,
  });

  return {
    rows,
    cols,
    grid: gridCopy,
    startColumn,
    steps,
    exit: simulation.exit,
    answer: simulation.exit === -1 ? -1 : simulation.exit + 1,
    path: simulation.path,
  };
}

// Build a walkthrough for every column in order, ending with the answer array.
// Each column keeps its own intro -> row steps -> done steps, tagged with its
// startColumn so the UI can show "ball x/n" while replaying the full sequence.
export function buildSolution(grid) {
  const rowCount = Array.isArray(grid) ? grid.length : 0;
  const colCount = rowCount > 0 && Array.isArray(grid[0]) ? grid[0].length : 0;
  const { rows, cols, grid: safeGrid } = normalizeGrid(rowCount, colCount, grid);
  const columns = Array.from({ length: cols }, (_, startColumn) => buildSteps(safeGrid, startColumn));
  const summary = columns.map((column) => ({
    startColumn: column.startColumn,
    exit: column.exit,
    answer: column.answer,
  }));
  const gridCopy = safeGrid.map((row) => [...row]);
  const steps = [{
    kind: "all-intro",
    index: 0,
    rows,
    cols,
    grid: gridCopy,
    startColumn: null,
    row: null,
    column: null,
    from: null,
    to: null,
    slope: null,
    nextColumn: null,
    moved: false,
    reason: null,
    trail: [],
    exit: null,
    answer: null,
    columns: summary,
  }];

  let index = 1;
  for (const column of columns) {
    for (const step of column.steps) {
      steps.push({ ...step, index: index++, sequenceColumn: column.startColumn, sequence: true });
    }
  }

  steps.push({
    kind: "all-done",
    index,
    rows,
    cols,
    grid: gridCopy,
    startColumn: null,
    row: null,
    column: null,
    from: null,
    to: null,
    slope: null,
    nextColumn: null,
    moved: false,
    reason: null,
    trail: [],
    exit: null,
    answer: summary.map((entry) => entry.answer),
    columns: summary,
  });

  return { rows, cols, grid: safeGrid, columns, steps, answer: summary.map((entry) => entry.answer) };
}

export function parseAnswer(raw, columns) {
  const text = String(raw ?? "").trim().replace(/\u2212/g, "-");
  if (text === "") return { ok: false, code: "empty" };
  if (!/^[+-]?\d+$/.test(text)) return { ok: false, code: "integer" };
  const value = Number(text);
  if (!Number.isInteger(value) || value < -1 || value > columns || value === 0) {
    return { ok: false, code: "range" };
  }
  return { ok: true, value };
}