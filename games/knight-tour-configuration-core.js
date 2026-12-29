export const LIMITS = { minN: 3, maxN: 7 };

// LeetCode Example 1: a valid 5x5 configuration, 0-indexed and starting at 0.
export const DEFAULT_GRID = [
  [0, 11, 16, 5, 20],
  [17, 4, 19, 10, 15],
  [12, 1, 8, 21, 6],
  [3, 18, 23, 14, 9],
  [24, 13, 2, 7, 22],
];

const MOVES = Object.freeze([
  [2, 1], [2, -1], [-2, 1], [-2, -1],
  [1, 2], [1, -2], [-1, 2], [-1, -2],
]);

export function isKnightMove(dr, dc) {
  return (
    (Math.abs(dr) === 2 && Math.abs(dc) === 1) ||
    (Math.abs(dr) === 1 && Math.abs(dc) === 2)
  );
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

function invalidResult(reason, totalPairs = 0, positions = null) {
  return {
    valid: false,
    reason,
    firstFailure: null,
    checkedPairs: 0,
    totalPairs,
    positions,
  };
}

export function evaluateGrid(grid) {
  if (!Array.isArray(grid) || grid.length === 0) {
    return invalidResult("not-square", 0, null);
  }

  const n = grid.length;
  if (grid.some((row) => !Array.isArray(row) || row.length !== n)) {
    return invalidResult("not-square", 0, null);
  }

  const total = n * n;
  const positions = new Array(total);
  const seen = new Array(total).fill(false);

  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      const value = grid[row][col];
      if (
        !Number.isInteger(value) ||
        value < 0 ||
        value >= total ||
        seen[value]
      ) {
        return invalidResult("permutation", total - 1, null);
      }
      seen[value] = true;
      positions[value] = [row, col];
    }
  }

  if (grid[0][0] !== 0) {
    return invalidResult("start", total - 1, positions);
  }

  let checkedPairs = 0;
  for (let k = 0; k < total - 1; k += 1) {
    const [r1, c1] = positions[k];
    const [r2, c2] = positions[k + 1];
    const dr = r2 - r1;
    const dc = c2 - c1;
    const ok = isKnightMove(dr, dc);
    checkedPairs += 1;
    if (!ok) {
      return {
        valid: false,
        reason: "move",
        firstFailure: { k, from: [r1, c1], to: [r2, c2], dr, dc, isKnight: false },
        checkedPairs,
        totalPairs: total - 1,
        positions,
      };
    }
  }

  return {
    valid: true,
    reason: null,
    firstFailure: null,
    checkedPairs,
    totalPairs: total - 1,
    positions,
  };
}

export function buildSteps(grid) {
  const n = Array.isArray(grid) ? grid.length : 0;
  const totalCells = n * n;
  const totalPairs = totalCells - 1;
  const evaluation = evaluateGrid(grid);
  const shared = { grid, n, totalCells, totalPairs };

  const intro = { type: "intro", ...shared };

  if (evaluation.reason && !evaluation.firstFailure) {
    const precheck = {
      type: "precheck",
      ...shared,
      reason: evaluation.reason,
      checkedPairs: 0,
      precheck: evaluation.reason,
    };
    const done = {
      type: "done",
      ...shared,
      answer: false,
      firstFailure: null,
      checkedPairs: 0,
      precheck: evaluation.reason,
    };
    return [intro, precheck, done];
  }

  const steps = [intro];
  let validBefore = true;

  for (let k = 0; k < totalPairs; k += 1) {
    const [r1, c1] = evaluation.positions[k];
    const [r2, c2] = evaluation.positions[k + 1];
    const dr = r2 - r1;
    const dc = c2 - c1;
    const isKnight = isKnightMove(dr, dc);
    const step = {
      type: "pair",
      ...shared,
      k,
      from: [r1, c1],
      to: [r2, c2],
      dr,
      dc,
      isKnight,
      validBefore,
      validAfter: isKnight,
      firstFailure: isKnight
        ? null
        : { k, from: [r1, c1], to: [r2, c2], dr, dc, isKnight: false },
      checkedPairs: k + 1,
      stopAfter: !isKnight,
    };
    steps.push(step);
    if (!isKnight) break;
    validBefore = true;
  }

  steps.push({
    type: "done",
    ...shared,
    answer: evaluation.valid,
    firstFailure: evaluation.firstFailure,
    checkedPairs: evaluation.checkedPairs,
    precheck: null,
  });

  return steps;
}

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rowMajorGrid(n) {
  return Array.from({ length: n }, (_, row) =>
    Array.from({ length: n }, (_, col) => row * n + col),
  );
}

function randomPermutationWithZeroStart(n, rng) {
  const values = Array.from({ length: n * n }, (_, index) => index);
  for (let i = values.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  if (values[0] !== 0) {
    [values[0], values[1]] = [values[1], values[0]];
  }
  return Array.from({ length: n }, (_, row) =>
    values.slice(row * n, row * n + n),
  );
}

function findKnightTour(n, rng) {
  const board = Array.from({ length: n }, () => Array(n).fill(-1));
  const path = [[0, 0]];
  board[0][0] = 0;
  const seen = new Set(["0,0"]);

  const onward = (row, col) => {
    let count = 0;
    for (const [dr, dc] of MOVES) {
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (
        nextRow >= 0 &&
        nextRow < n &&
        nextCol >= 0 &&
        nextCol < n &&
        !seen.has(`${nextRow},${nextCol}`)
      ) {
        count += 1;
      }
    }
    return count;
  };

  function search() {
    if (path.length === n * n) return true;
    const [row, col] = path[path.length - 1];
    const options = MOVES.map(([dr, dc]) => [row + dr, col + dc]).filter(
      ([nextRow, nextCol]) =>
        nextRow >= 0 &&
        nextRow < n &&
        nextCol >= 0 &&
        nextCol < n &&
        !seen.has(`${nextRow},${nextCol}`),
    );

    options.sort((a, b) => {
      const difference = onward(...a) - onward(...b);
      return difference !== 0 ? difference : rng() - 0.5;
    });

    for (const [nextRow, nextCol] of options) {
      board[nextRow][nextCol] = path.length;
      seen.add(`${nextRow},${nextCol}`);
      path.push([nextRow, nextCol]);
      if (search()) return true;
      path.pop();
      seen.delete(`${nextRow},${nextCol}`);
      board[nextRow][nextCol] = -1;
    }
    return false;
  }

  return search() ? cloneGrid(board) : null;
}

function breakTour(tour, rng) {
  const n = tour.length;
  const positions = new Map();
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      positions.set(tour[row][col], [row, col]);
    }
  }

  for (let attempt = 0; attempt < 200; attempt += 1) {
    const candidate = cloneGrid(tour);
    const first = 1 + Math.floor(rng() * (n * n - 1));
    let second = 1 + Math.floor(rng() * (n * n - 1));
    if (first === second) continue;
    const [r1, c1] = positions.get(first);
    const [r2, c2] = positions.get(second);
    [candidate[r1][c1], candidate[r2][c2]] = [
      candidate[r2][c2],
      candidate[r1][c1],
    ];
    if (!evaluateGrid(candidate).valid) return candidate;
  }

  return randomPermutationWithZeroStart(n, rng);
}

export function generateProblem({ rng = Math.random, n, kind = "random" } = {}) {
  const size = Number(n);
  if (!Number.isInteger(size) || size < LIMITS.minN || size > LIMITS.maxN) {
    throw new RangeError(`n must be an integer from ${LIMITS.minN} to ${LIMITS.maxN}`);
  }

  const requestedKind = kind;
  let actualKind = kind;
  if (actualKind === "valid" && size < 5) actualKind = "invalid";

  let grid;
  if (actualKind === "valid") {
    const tour = findKnightTour(size, rng);
    if (!tour) throw new Error("No knight tour found");
    grid = tour;
  } else if (size >= 5) {
    const tour = findKnightTour(size, rng);
    if (!tour) throw new Error("No knight tour found");
    grid = breakTour(tour, rng);
  } else {
    grid = rowMajorGrid(size);
    if (evaluateGrid(grid).valid) grid = randomPermutationWithZeroStart(size, rng);
  }

  let evaluation = evaluateGrid(grid);
  if (actualKind === "invalid" && evaluation.valid) {
    grid = randomPermutationWithZeroStart(size, rng);
    evaluation = evaluateGrid(grid);
    if (evaluation.valid) throw new Error("Could not generate an invalid board");
  }
  if (actualKind === "valid" && !evaluation.valid) {
    throw new Error("Generated a valid board that is not valid");
  }

  return {
    grid,
    n: size,
    kind: actualKind,
    requestedKind,
    ...evaluation,
  };
}

export function generateRandomProblem(rng = Math.random) {
  const n = LIMITS.minN + Math.floor(rng() * (LIMITS.maxN - LIMITS.minN + 1));
  const kind = n >= 5 && rng() < 0.6 ? "valid" : "invalid";
  return generateProblem({ rng, n, kind });
}

export function parseAnswer(raw) {
  const value = String(raw ?? "").trim().toLowerCase();
  if (["valid", "true", "yes", "ถูกต้อง", "ใช่", "ใช"].includes(value)) {
    return { ok: true, value: true };
  }
  if (
    ["invalid", "false", "no", "ไม่ถูกต้อง", "ไม่ใช่", "ไม่"].includes(value)
  ) {
    return { ok: true, value: false };
  }
  return { ok: false };
}