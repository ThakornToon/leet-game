export const LIMITS = {
  minRows: 2,
  maxRows: 4,
  minCols: 3,
  maxCols: 5,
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

export function unionSorted(first, second) {
  const merged = new Set([...first, ...second]);
  return [...merged].sort((a, b) => a - b);
}

export function advanceBalances(incoming, char) {
  const delta = char === "(" ? 1 : -1;
  return incoming
    .map((balance) => balance + delta)
    .filter((balance) => balance >= 0)
    .sort((a, b) => a - b);
}

function validSizes(maxRows, maxCols) {
  const rowsMax = clamp(Math.round(maxRows), LIMITS.minRows, LIMITS.maxRows);
  const colsMax = clamp(Math.round(maxCols), LIMITS.minCols, LIMITS.maxCols);
  const sizes = [];
  for (let rows = LIMITS.minRows; rows <= rowsMax; rows += 1) {
    for (let cols = LIMITS.minCols; cols <= colsMax; cols += 1) {
      // A path has rows + cols - 1 cells; a valid parentheses string must have
      // an even length, so keep rows + cols odd.
      if ((rows + cols) % 2 === 1) sizes.push([rows, cols]);
    }
  }
  return sizes.length > 0 ? sizes : [[LIMITS.minRows, LIMITS.minCols]];
}

export function evaluateGrid(grid) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const balances = Array.from({ length: rows }, () => Array(cols).fill(null).map(() => []));
  let emptyCells = 0;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const up = row > 0 ? balances[row - 1][col] : row === 0 && col === 0 ? [0] : [];
      const left = col > 0 ? balances[row][col - 1] : [];
      const incoming = unionSorted(up, left);
      const after = advanceBalances(incoming, grid[row][col]);
      balances[row][col] = after;
      if (after.length === 0) emptyCells += 1;
    }
  }

  const finalBalances = rows > 0 && cols > 0 ? balances[rows - 1][cols - 1] : [];
  return {
    rows,
    cols,
    pathLength: rows + cols - 1,
    totalCells: rows * cols,
    balances,
    finalBalances,
    answer: finalBalances.includes(0),
    emptyCells,
  };
}

function balancedSequences(length) {
  const result = [];
  function build(prefix, open, close) {
    if (prefix.length === length) {
      if (open === close) result.push(prefix);
      return;
    }
    if (open < length / 2) build(`${prefix}(`, open + 1, close);
    if (close < open) build(`${prefix})`, open, close + 1);
  }
  build("", 0, 0);
  return result;
}

function enumeratePaths(rows, cols) {
  const paths = [];
  function walk(row, col, moves) {
    if (row === rows - 1 && col === cols - 1) {
      paths.push(moves.slice());
      return;
    }
    if (row < rows - 1) {
      moves.push("D");
      walk(row + 1, col, moves);
      moves.pop();
    }
    if (col < cols - 1) {
      moves.push("R");
      walk(row, col + 1, moves);
      moves.pop();
    }
  }
  walk(0, 0, []);
  return paths;
}

function paintPath(grid, moves, sequence) {
  let row = 0;
  let col = 0;
  let index = 0;
  grid[row][col] = sequence[index];
  index += 1;
  for (const move of moves) {
    if (move === "D") row += 1;
    else col += 1;
    grid[row][col] = sequence[index];
    index += 1;
  }
}

function randomGrid(rows, cols, rng) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (rng() < 0.5 ? "(" : ")")),
  );
}

export function generateProblem(options = {}) {
  const {
    rng = createRng((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0),
    maxRows = LIMITS.maxRows,
    maxCols = LIMITS.maxCols,
    impossibleChance = 0.25,
  } = options;

  const sizes = validSizes(maxRows, maxCols);
  const safeImpossible = clamp(impossibleChance, 0, 1);
  const [rows, cols] = sizes[randomInt(rng, 0, sizes.length - 1)];

  if (rng() < safeImpossible) {
    // Explicit impossible branch: every path starts with ')', so the very
    // first balance is -1 and no valid path can exist.
    const grid = randomGrid(rows, cols, rng);
    grid[0][0] = ")";
    return { grid, rows, cols, ...evaluateGrid(grid) };
  }

  // Guaranteed solvable: paint a random monotonic path with a valid
  // parentheses string, then randomize the cells off that path.
  const grid = randomGrid(rows, cols, rng);
  const paths = enumeratePaths(rows, cols);
  const moves = paths[randomInt(rng, 0, paths.length - 1)];
  const sequences = balancedSequences(moves.length + 1);
  const sequence = sequences[randomInt(rng, 0, sequences.length - 1)];
  paintPath(grid, moves, sequence);
  return { grid, rows, cols, ...evaluateGrid(grid) };
}

export function buildDfsSteps(grid) {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const pathLength = rows + cols - 1;
  const totalCells = rows * cols;
  const maxBal = Math.max(1, Math.floor((rows + cols) / 2) + 1);
  const prechecks = {
    parity: pathLength % 2 === 0,
    start: grid[0]?.[0] === "(",
    end: grid[rows - 1]?.[cols - 1] === ")",
  };
  const earlyFailure = !prechecks.parity || !prechecks.start || !prechecks.end;
  const clone = () => grid.map((row) => [...row]);
  const counts = { visitedCount: 0, prunedNegative: 0, prunedHigh: 0, visitedHits: 0 };
  const steps = [
    {
      type: "intro",
      rows,
      cols,
      pathLength,
      totalCells,
      maxBal,
      prechecks,
      earlyFailure,
      grid: clone(),
    },
  ];
  let index = 0;
  const push = (step) => {
    step.index = ++index;
    steps.push(step);
  };
  let answer = false;
  let successfulPath = [];
  let lastFailed = null;

  const finish = () => ({
    steps,
    answer,
    grid,
    rows,
    cols,
    pathLength,
    totalCells,
    maxBal,
    prechecks,
    successfulPath,
    lastFailed,
    ...counts,
  });

  if (earlyFailure) {
    const reason = !prechecks.parity ? "parity" : !prechecks.start ? "start" : "end";
    push({
      type: "precheck",
      rows,
      cols,
      pathLength,
      totalCells,
      maxBal,
      prechecks,
      reason,
      grid: clone(),
      answer: false,
      ...counts,
    });
    push({
        type: "done",
        rows,
        cols,
        pathLength,
        totalCells,
        maxBal,
        prechecks,
        answer: false,
        successfulPath: [],
        lastFailed: null,
        visitedCells: [],
        grid: clone(),
        ...counts,
      });
    return finish();
  }

  const visited = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => Array(maxBal).fill(false)),
  );
  const visitedCells = new Set();

  const dfs = (row, col, balBefore, parentStack) => {
    const char = grid[row][col];
    const bal = balBefore + (char === "(" ? 1 : -1);
    const remaining = rows - 1 - row + cols - 1 - col;
    const frame = { row, col, char, balBefore, bal, remaining, depth: parentStack.length };
    const stack = [...parentStack, frame];
    const snap = (extra = {}) => ({
      ...frame,
      stack,
      visitedCells: [...visitedCells],
      ...counts,
      ...extra,
    });

    if (bal < 0 || bal > remaining) {
      const reason = bal < 0 ? "negative" : "tooHigh";
      if (reason === "negative") counts.prunedNegative += 1;
      else counts.prunedHigh += 1;
      lastFailed = { ...frame, reason, stack };
      push({ type: "enter", ...snap({ phase: "prune", reason }) });
      return false;
    }

    if (row === rows - 1 && col === cols - 1) {
      const ok = bal === 0;
      if (ok) {
        answer = true;
        successfulPath = stack;
      } else {
        lastFailed = { ...frame, reason: "end", stack };
      }
      push({ type: "enter", ...snap({ phase: "end", ok }) });
      return ok;
    }

    if (visited[row][col][bal]) {
      counts.visitedHits += 1;
      lastFailed = { ...frame, reason: "visited", stack };
      push({ type: "enter", ...snap({ phase: "visited" }) });
      return false;
    }

    // The Rust max_bal array is sized this way; the prune above keeps every
    // index inside it, but guard the lookup anyway for malformed inputs.
    if (bal >= maxBal) {
      counts.prunedHigh += 1;
      lastFailed = { ...frame, reason: "tooHigh", stack };
      push({ type: "enter", ...snap({ phase: "prune", reason: "tooHigh" }) });
      return false;
    }

    visited[row][col][bal] = true;
    counts.visitedCount += 1;
    visitedCells.add(`${row},${col}`);
    push({ type: "enter", ...snap({ phase: "mark" }) });

    if (row + 1 < rows) {
      push({ type: "move", ...snap({ direction: "down", target: { row: row + 1, col } }) });
      if (dfs(row + 1, col, bal, stack)) {
        push({ type: "return-true", ...snap({ successfulPath }) });
        return true;
      }
      push({ type: "backtrack", ...snap({ direction: "down", result: "false" }) });
    } else {
      push({ type: "backtrack", ...snap({ direction: "none", result: "false" }) });
    }

    if (col + 1 < cols) {
      push({ type: "move", ...snap({ direction: "right", target: { row, col: col + 1 } }) });
      if (dfs(row, col + 1, bal, stack)) {
        push({ type: "return-true", ...snap({ successfulPath }) });
        return true;
      }
      push({ type: "backtrack", ...snap({ direction: "right", result: "false" }) });
    } else {
      push({ type: "backtrack", ...snap({ direction: "none", result: "false" }) });
    }

    push({ type: "return-false", ...snap() });
    return false;
  };

  dfs(0, 0, 0, []);
  push({
    type: "done",
    rows,
    cols,
    pathLength,
    totalCells,
    maxBal,
    prechecks,
    answer,
    successfulPath,
    lastFailed,
    visitedCells: [...visitedCells],
    grid: clone(),
    ...counts,
  });
  return finish();
}

export function buildSteps(grid) {
  return buildDfsSteps(grid);
}

export function parseAnswer(raw) {
  const text = String(raw ?? "").trim().toLowerCase();
  if (["valid", "true", "yes", "ใช่", "ใช", "ถูกต้อง", "correct"].includes(text)) {
    return { ok: true, value: true };
  }
  if (["invalid", "false", "no", "ไม่ใช่", "ไม่ถูกต้อง", "incorrect"].includes(text)) {
    return { ok: true, value: false };
  }
  return { ok: false };
}