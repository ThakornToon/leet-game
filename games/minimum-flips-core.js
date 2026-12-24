export const MIN_ROWS = 2;
// The greedy tries every top-row mask (2^cols), so columns stay small; rows are linear.
export const MAX_ROWS = 10;
export const MIN_COLS = 2;
export const MAX_COLS = 6;

export function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

export function flipAt(grid, row, col) {
  const next = cloneGrid(grid);
  const targets = [
    [row, col],
    [row - 1, col],
    [row + 1, col],
    [row, col - 1],
    [row, col + 1],
  ];
  for (const [r, c] of targets) {
    if (r >= 0 && r < next.length && c >= 0 && c < next[0].length) next[r][c] ^= 1;
  }
  return next;
}

export function applyFlips(grid, flips) {
  let current = cloneGrid(grid);
  for (const { row, col } of flips) current = flipAt(current, row, col);
  return current;
}

// Build a solvable puzzle by flipping random crosses of an all-zero board.
export function createPuzzle(rows, cols, random = Math.random, maxFlips = 6) {
  const total = rows * cols;
  const upper = Math.max(1, Math.min(maxFlips, total));
  for (let attempt = 0; attempt < 60; attempt += 1) {
    let grid = Array.from({ length: rows }, () => Array(cols).fill(0));
    const order = Array.from({ length: total }, (_, index) => index);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const flips = 1 + Math.floor(random() * upper);
    for (let i = 0; i < flips; i += 1) {
      const index = order[i];
      grid = flipAt(grid, Math.floor(index / cols), index % cols);
    }
    if (grid.flat().some((value) => value === 1)) return grid;
  }
  const fallback = Array.from({ length: rows }, () => Array(cols).fill(0));
  return flipAt(fallback, 0, 0);
}

// Record the board before and after processing each row of one top-row choice.
export function traceCandidate(grid, candidate) {
  let current = cloneGrid(grid);
  const trace = [];
  for (let row = 0; row < grid.length; row += 1) {
    const before = cloneGrid(current);
    const flips = candidate.flips.filter((flip) => flip.row === row);
    for (const flip of flips) current = flipAt(current, flip.row, flip.col);
    trace.push({ row, before, flips, after: cloneGrid(current) });
  }
  return trace;
}

// Greedy over the first row: choose every possible first-row flip mask, then the
// rows below are forced. Returns every candidate plus the best valid one.
export function analyzeGrid(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const candidates = [];

  for (let mask = 0; mask < 1 << cols; mask += 1) {
    const current = cloneGrid(grid);
    const flips = [];
    const apply = (row, col) => {
      for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const r = row + dr;
        const c = col + dc;
        if (r >= 0 && r < rows && c >= 0 && c < cols) current[r][c] ^= 1;
      }
      flips.push({ row, col });
    };

    for (let col = 0; col < cols; col += 1) {
      if ((mask >> col) & 1) apply(0, col);
    }
    for (let row = 0; row < rows - 1; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        if (current[row][col] === 1) apply(row + 1, col);
      }
    }

    const valid = current.every((row) => row.every((value) => value === 0));
    candidates.push({
      mask,
      maskBits: Array.from({ length: cols }, (_, col) => (mask >> col) & 1),
      flips,
      final: current,
      valid,
      count: flips.length,
    });
  }

  const validCandidates = candidates.filter((candidate) => candidate.valid);
  const best = validCandidates.reduce(
    (winner, candidate) => (candidate.count < winner.count ? candidate : winner),
    validCandidates[0] ?? null,
  );

  return { rows, cols, candidates, best, impossible: best === null };
}
