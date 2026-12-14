export const MIN_ROWS = 2;
export const MAX_ROWS = 7;
export const MIN_COLS = 2;
export const MAX_COLS = 7;
export const MIN_HEIGHT = 0;
export const MAX_HEIGHT = 10;

export const DEFAULT_MATRIX = [
  [1, 2, 2, 3, 5],
  [3, 2, 3, 4, 4],
  [2, 4, 5, 3, 1],
  [6, 7, 1, 4, 5],
  [5, 1, 1, 2, 4],
];

export const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function cellKey(row, col) {
  return `${row},${col}`;
}

function sortCells(cells) {
  return [...cells].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function keysToCells(keys) {
  return sortCells([...keys].map((key) => key.split(",").map(Number)));
}

function assertMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length < MIN_ROWS || matrix.length > MAX_ROWS) {
    throw new TypeError(`matrix must have ${MIN_ROWS}–${MAX_ROWS} rows`);
  }
  if (!Array.isArray(matrix[0]) || matrix[0].length < MIN_COLS || matrix[0].length > MAX_COLS) {
    throw new TypeError(`matrix must have ${MIN_COLS}–${MAX_COLS} columns`);
  }
  const cols = matrix[0].length;
  for (const row of matrix) {
    if (!Array.isArray(row) || row.length !== cols) throw new TypeError("matrix must be rectangular");
    for (const value of row) {
      if (!Number.isInteger(value) || value < MIN_HEIGHT || value > MAX_HEIGHT) {
        throw new TypeError(`heights must be integers from ${MIN_HEIGHT} to ${MAX_HEIGHT}`);
      }
    }
  }
}

export function parseMatrix(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: false, error: "empty" };
  const rows = text.split(/[;\n]+/).map((row) => row.trim()).filter(Boolean);
  if (rows.length < MIN_ROWS) return { ok: false, error: "tooFewRows" };
  if (rows.length > MAX_ROWS) return { ok: false, error: "tooManyRows" };

  const matrix = [];
  let cols = null;
  for (const row of rows) {
    const parts = row.split(/[\s,]+/).filter(Boolean);
    if (cols === null) {
      cols = parts.length;
      if (cols < MIN_COLS) return { ok: false, error: "tooFewCols" };
      if (cols > MAX_COLS) return { ok: false, error: "tooManyCols" };
    } else if (parts.length !== cols) {
      return { ok: false, error: "ragged" };
    }
    const values = [];
    for (const part of parts) {
      if (!/^\d+$/.test(part)) return { ok: false, error: "notInteger" };
      const value = Number(part);
      if (!Number.isSafeInteger(value)) return { ok: false, error: "notInteger" };
      if (value > MAX_HEIGHT) return { ok: false, error: "outOfRange" };
      values.push(value);
    }
    matrix.push(values);
  }
  return { ok: true, matrix };
}

export function generateRandomMatrix({ rows, cols, maxHeight, random = Math.random }) {
  if (!Number.isInteger(rows) || rows < MIN_ROWS || rows > MAX_ROWS) {
    throw new TypeError(`rows must be an integer from ${MIN_ROWS} to ${MAX_ROWS}`);
  }
  if (!Number.isInteger(cols) || cols < MIN_COLS || cols > MAX_COLS) {
    throw new TypeError(`cols must be an integer from ${MIN_COLS} to ${MAX_COLS}`);
  }
  if (!Number.isInteger(maxHeight) || maxHeight < MIN_HEIGHT || maxHeight > MAX_HEIGHT) {
    throw new TypeError(`maxHeight must be an integer from ${MIN_HEIGHT} to ${MAX_HEIGHT}`);
  }
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => MIN_HEIGHT + Math.floor(random() * (maxHeight - MIN_HEIGHT + 1))),
  );
}

function oceanStartCells(rows, cols, ocean) {
  const starts = [];
  if (ocean === "pacific") {
    for (let col = 0; col < cols; col += 1) starts.push([0, col]);
    for (let row = 1; row < rows; row += 1) starts.push([row, 0]);
  } else {
    for (let row = 0; row < rows - 1; row += 1) starts.push([row, cols - 1]);
    for (let col = 0; col < cols; col += 1) starts.push([rows - 1, col]);
  }
  return sortCells(starts);
}

function intersection(pacific, atlantic) {
  return keysToCells([...pacific].filter((key) => atlantic.has(key)));
}

function buildOceanSteps(matrix, ocean) {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const starts = oceanStartCells(rows, cols, ocean);
  const reached = new Set(starts.map(([row, col]) => cellKey(row, col)));
  const operations = [{
    kind: `${ocean}-init`,
    ocean,
    wave: 0,
    frontier: starts,
    newlyReached: starts,
    transitions: [],
    blocked: 0,
    alreadyReached: 0,
    reached: keysToCells(reached),
  }];

  let frontier = starts;
  let wave = 0;
  while (frontier.length > 0) {
    const nextKeys = new Set();
    const transitions = [];
    let blocked = 0;
    let alreadyReached = 0;
    for (const [row, col] of frontier) {
      for (const [dr, dc] of DIRECTIONS) {
        const nextRow = row + dr;
        const nextCol = col + dc;
        if (nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols) continue;
        const key = cellKey(nextRow, nextCol);
        if (reached.has(key) || nextKeys.has(key)) {
          alreadyReached += 1;
          continue;
        }
        if (matrix[nextRow][nextCol] < matrix[row][col]) {
          blocked += 1;
          continue;
        }
        nextKeys.add(key);
        transitions.push({
          from: [row, col],
          to: [nextRow, nextCol],
          fromHeight: matrix[row][col],
          toHeight: matrix[nextRow][nextCol],
          dir: `${dr},${dc}`,
        });
      }
    }
    for (const key of nextKeys) reached.add(key);
    operations.push({
      kind: `${ocean}-wave`,
      ocean,
      wave,
      frontier,
      newlyReached: keysToCells(nextKeys),
      transitions,
      blocked,
      alreadyReached,
      reached: keysToCells(reached),
    });
    frontier = [...nextKeys].map((key) => key.split(",").map(Number));
    wave += 1;
  }

  operations.push({
    kind: `${ocean}-complete`,
    ocean,
    wave,
    frontier: [],
    newlyReached: [],
    transitions: [],
    blocked: 0,
    alreadyReached: 0,
    reached: keysToCells(reached),
  });
  return operations;
}

export function buildPacificAtlanticSteps(matrix) {
  assertMatrix(matrix);
  const operations = [
    {
      kind: "intro",
      ocean: null,
      wave: 0,
      frontier: [],
      newlyReached: [],
      transitions: [],
      blocked: 0,
      alreadyReached: 0,
      reached: [],
    },
    ...buildOceanSteps(matrix, "pacific"),
    ...buildOceanSteps(matrix, "atlantic"),
    {
      kind: "done",
      ocean: null,
      wave: 0,
      frontier: [],
      newlyReached: [],
      transitions: [],
      blocked: 0,
      alreadyReached: 0,
      reached: [],
    },
  ];

  let pacific = new Set();
  let atlantic = new Set();
  return operations.map((operation) => {
    if (operation.ocean === "pacific") {
      pacific = new Set(pacific);
      for (const key of operation.reached.map(([r, c]) => cellKey(r, c))) pacific.add(key);
    }
    if (operation.ocean === "atlantic") {
      atlantic = new Set(atlantic);
      for (const key of operation.reached.map(([r, c]) => cellKey(r, c))) atlantic.add(key);
    }
    const pacificCells = keysToCells(pacific);
    const atlanticCells = keysToCells(atlantic);
    return {
      ...operation,
      pacific: pacificCells,
      atlantic: atlanticCells,
      both: intersection(pacific, atlantic),
    };
  });
}

export function computePacificAtlantic(matrix) {
  const steps = buildPacificAtlanticSteps(matrix);
  const done = steps[steps.length - 1];
  return {
    pacific: done.pacific,
    atlantic: done.atlantic,
    both: done.both,
  };
}


