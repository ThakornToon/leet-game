export const MAX_SHIELDS = 2;
export const MIN_ROWS = 1;
export const MAX_ROWS = 4;
export const MIN_COLS = 1;
export const MAX_COLS = 4;
export const MIN_VALUE = -99;
export const MAX_VALUE = 99;
export const PROBLEM_MIN_VALUE = -1000;
export const PROBLEM_MAX_VALUE = 1000;

export function randomInteger(min, max, rng = Math.random) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffle(items, rng) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = randomInteger(0, i, rng);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function generateRandomProblem(rows, cols, rng = Math.random) {
  if (!Number.isInteger(rows) || rows < MIN_ROWS || rows > MAX_ROWS) {
    throw new Error(`rows must be an integer between ${MIN_ROWS} and ${MAX_ROWS}`);
  }
  if (!Number.isInteger(cols) || cols < MIN_COLS || cols > MAX_COLS) {
    throw new Error(`cols must be an integer between ${MIN_COLS} and ${MAX_COLS}`);
  }

  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => randomInteger(MIN_VALUE, MAX_VALUE, rng)),
  );

  if (rows * cols >= 2) {
    const missing = [];
    if (!grid.flat().some((value) => value < 0)) missing.push("negative");
    if (!grid.flat().some((value) => value > 0)) missing.push("positive");

    if (missing.length > 0) {
      const order = shuffle(
        Array.from({ length: rows * cols }, (_, index) => index),
        rng,
      );
      let cursor = 0;
      let lastIndex = -1;
      for (const kind of missing) {
        while (cursor < order.length && order[cursor] === lastIndex) cursor += 1;
        const index = order[cursor];
        cursor += 1;
        lastIndex = index;
        const r = Math.floor(index / cols);
        const c = index % cols;
        grid[r][c] = kind === "negative" ? MIN_VALUE : MAX_VALUE;
      }
    }
  }

  return { grid };
}

export function validateGrid(grid) {
  if (!Array.isArray(grid) || grid.length === 0) {
    throw new Error("grid must be a non-empty array of rows");
  }
  const cols = grid[0].length;
  if (!Number.isInteger(cols) || cols === 0) {
    throw new Error("grid must have at least one column");
  }
  for (const row of grid) {
    if (!Array.isArray(row) || row.length !== cols) {
      throw new Error("grid must be rectangular");
    }
    for (const value of row) {
      if (!Number.isInteger(value)) {
        throw new Error("grid values must be integers");
      }
      if (value < PROBLEM_MIN_VALUE || value > PROBLEM_MAX_VALUE) {
        throw new Error(`grid values must be between ${PROBLEM_MIN_VALUE} and ${PROBLEM_MAX_VALUE}`);
      }
    }
  }
  return { rows: grid.length, cols };
}

function getPhase(row, col) {
  if (row === 0 && col === 0) return "init";
  if (row === 0) return "first-row";
  if (col === 0) return "first-col";
  return "interior";
}

function reconstructPath(grid, choice, answerK) {
  const rows = grid.length;
  const cols = grid[0].length;
  let row = rows - 1;
  let col = cols - 1;
  let k = answerK;
  const path = [];
  const shields = [];

  while (true) {
    path.unshift([row, col]);
    const current = choice[row][col][k];
    if (current.shield) shields.unshift([row, col]);
    if (row === 0 && col === 0) break;
    if (current.dir === "up") row -= 1;
    else col -= 1;
    if (current.shield) k -= 1;
  }

  return { path, shields };
}

/**
 * Push-style exact-k DP matching:
 *   dp[i][j][k] = max money reaching (i, j) using EXACTLY k neutralizes (0..2).
 *   Order: (0,0) -> first row -> first column -> remaining interior cells.
 *   Negative running totals are allowed; answer = max(dp[m-1][n-1][0..2]).
 */
export function solve(grid) {
  const { rows, cols } = validateGrid(grid);
  const dp = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => Array(MAX_SHIELDS + 1).fill(-Infinity)),
  );
  const choice = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => Array(MAX_SHIELDS + 1).fill(null)),
  );

  // 1. Initialize (0, 0)
  const startVal = grid[0][0];
  dp[0][0][0] = startVal;
  choice[0][0][0] = { dir: null, shield: false };
  if (startVal < 0) {
    dp[0][0][1] = 0;
    choice[0][0][1] = { dir: null, shield: true };
  }

  const pushUpdate = (row, col, fromK, prevVal, dir, currVal) => {
    // Option A: do not neutralize (stay at fromK)
    const keepVal = prevVal + currVal;
    if (keepVal > dp[row][col][fromK]) {
      dp[row][col][fromK] = keepVal;
      choice[row][col][fromK] = { dir, shield: false };
    }
    // Option B: neutralize negative cell (move fromK -> fromK + 1)
    if (currVal < 0 && fromK + 1 <= MAX_SHIELDS && prevVal > dp[row][col][fromK + 1]) {
      dp[row][col][fromK + 1] = prevVal;
      choice[row][col][fromK + 1] = { dir, shield: true };
    }
  };

  // 2. First row (from left only)
  for (let col = 1; col < cols; col += 1) {
    const currVal = grid[0][col];
    for (let k = 0; k <= MAX_SHIELDS; k += 1) {
      const fromLeft = dp[0][col - 1][k];
      if (!Number.isFinite(fromLeft)) continue;
      pushUpdate(0, col, k, fromLeft, "left", currVal);
    }
  }

  // 3. First column (from top only)
  for (let row = 1; row < rows; row += 1) {
    const currVal = grid[row][0];
    for (let k = 0; k <= MAX_SHIELDS; k += 1) {
      const fromTop = dp[row - 1][0][k];
      if (!Number.isFinite(fromTop)) continue;
      pushUpdate(row, 0, k, fromTop, "up", currVal);
    }
  }

  // 4. Remaining interior cells (pick bestPrev = max(fromTop, fromLeft) first)
  for (let row = 1; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) {
      const currVal = grid[row][col];
      for (let k = 0; k <= MAX_SHIELDS; k += 1) {
        const fromTop = dp[row - 1][col][k];
        const fromLeft = dp[row][col - 1][k];
        const bestPrev = Math.max(fromTop, fromLeft);
        if (!Number.isFinite(bestPrev)) continue;
        const dir = fromTop >= fromLeft ? "up" : "left";
        pushUpdate(row, col, k, bestPrev, dir, currVal);
      }
    }
  }

  // Pick max across k = 0, 1, 2 at (rows - 1, cols - 1)
  let answer = -Infinity;
  let answerK = 0;
  for (let k = 0; k <= MAX_SHIELDS; k += 1) {
    if (dp[rows - 1][cols - 1][k] > answer) {
      answer = dp[rows - 1][cols - 1][k];
      answerK = k;
    }
  }

  const { path, shields } = reconstructPath(grid, choice, answerK);
  return {
    rows,
    cols,
    dp,
    choice,
    answer,
    answerK,
    path,
    shields,
  };
}

export function computeDp(grid) {
  return solve(grid);
}

function emptyDpTable(rows, cols) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => [null, null, null]),
  );
}

export function buildSteps(grid) {
  const result = solve(grid);
  const { rows, cols, dp, choice, answer, answerK, path, shields } = result;
  const copy = grid.map((row) => row.slice());

  // Order matches the 4 phases:
  // (0,0) -> first row -> first column -> remaining interior cells
  const order = [[0, 0]];
  for (let col = 1; col < cols; col += 1) order.push([0, col]);
  for (let row = 1; row < rows; row += 1) order.push([row, 0]);
  for (let row = 1; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) order.push([row, col]);
  }

  const steps = [
    {
      kind: "intro",
      rows,
      cols,
      grid: copy,
      dpTable: emptyDpTable(rows, cols),
      answer: null,
      answerK: null,
      path: [],
      shields: [],
      shieldsTotal: MAX_SHIELDS,
    },
  ];

  const revealed = Array.from({ length: rows }, () => Array(cols).fill(false));

  order.forEach(([row, col], index) => {
    revealed[row][col] = true;
    const dpTable = emptyDpTable(rows, cols);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (revealed[r][c]) dpTable[r][c] = dp[r][c].slice();
      }
    }
    steps.push({
      kind: "cell",
      phase: getPhase(row, col),
      row,
      col,
      value: grid[row][col],
      rows,
      cols,
      grid: copy,
      dp: dp[row][col].slice(),
      choices: choice[row][col].map((current) => (current ? { ...current } : null)),
      dpTable,
      answer: null,
      answerK: null,
      path: [],
      shields: [],
      computed: index + 1,
    });
  });

  steps.push({
    kind: "done",
    rows,
    cols,
    grid: copy,
    dpTable: dp.map((row) => row.map((layer) => layer.slice())),
    answer,
    answerK,
    valid: true,
    path: path.map((cell) => cell.slice()),
    shields: shields.map((cell) => cell.slice()),
    shieldsTotal: MAX_SHIELDS,
  });

  return { steps, dp, choice, answer, answerK, path, shields, valid: true };
}
