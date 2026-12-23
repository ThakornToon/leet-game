import test from "node:test";
import assert from "node:assert/strict";
import { findMaximumPath } from "../games/path-with-maximum-gold.js";
import {
  DEFAULT_GRID,
  EXAMPLE_GRIDS,
  MAX_DIM,
  MAX_GOLD_CAP,
  MAX_RANDOM_GOLD_CELLS,
  MIN_DIM,
  buildWalkthrough,
  createRandomGoldGrid,
  createRandomGoldGridInBounds,
  listGoldCells,
} from "../games/path-with-maximum-gold-core.js";

const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function bruteForceMaximum(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
  let best = 0;

  function walk(row, col, total) {
    best = Math.max(best, total);
    seen[row][col] = true;
    for (const [dr, dc] of DIRECTIONS) {
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (
        nextRow >= 0 &&
        nextRow < rows &&
        nextCol >= 0 &&
        nextCol < cols &&
        grid[nextRow][nextCol] > 0 &&
        !seen[nextRow][nextCol]
      ) {
        walk(nextRow, nextCol, total + grid[nextRow][nextCol]);
      }
    }
    seen[row][col] = false;
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (grid[row][col] > 0) walk(row, col, grid[row][col]);
    }
  }
  return best;
}

function assertValidPath(grid, result) {
  const seen = new Set();
  assert.equal(result.total, result.path.reduce((sum, [row, col]) => sum + grid[row][col], 0));
  result.path.forEach(([row, col], index) => {
    assert.ok(grid[row]?.[col] > 0, "path may only use gold cells");
    assert.ok(!seen.has(`${row},${col}`), "path may not revisit a cell");
    if (index > 0) {
      const [previousRow, previousCol] = result.path[index - 1];
      assert.equal(
        Math.abs(previousRow - row) + Math.abs(previousCol - col),
        1,
        "path moves must be orthogonally adjacent",
      );
    }
    seen.add(`${row},${col}`);
  });
}

test("findMaximumPath matches brute force on small grids", () => {
  const grids = [
    [[1, 0, 3], [2, 5, 0], [0, 4, 1]],
    [[7]],
    [[0, 0], [0, 0]],
    [[1, 2, 3], [4, 0, 6], [7, 8, 9]],
    [
      [0, 2, 0, 9],
      [1, 0, 3, 0],
      [0, 4, 0, 8],
      [5, 0, 6, 0],
    ],
  ];

  for (const grid of grids) {
    const result = findMaximumPath(grid);
    assert.equal(result.total, bruteForceMaximum(grid));
    assertValidPath(grid, result);
  }
});

test("findMaximumPath returns a specific maximum route with coordinates", () => {
  const grid = [
    [1, 0, 3],
    [2, 5, 0],
    [0, 4, 1],
  ];
  const result = findMaximumPath(grid);

  assert.equal(result.total, 13);
  assert.deepEqual(result.path, [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
    [2, 2],
  ]);
});

test("buildWalkthrough tracks valid DFS states, backtracking, and optimal answer", () => {
  for (const example of EXAMPLE_GRIDS) {
    const walkthrough = buildWalkthrough(example.grid);
    const exact = findMaximumPath(example.grid);

    assert.equal(walkthrough.bestTotal, exact.total);
    assert.equal(walkthrough.truncated, false);
    assertValidPath(example.grid, {
      total: walkthrough.bestTotal,
      path: walkthrough.bestPath,
    });
    assert.equal(walkthrough.steps[0].kind, "intro");
    assert.equal(walkthrough.steps.at(-1).kind, "done");

    for (const [row, col] of walkthrough.goldCells) {
      const startIdx = walkthrough.startStepIndices.get(`${row},${col}`);
      assert.equal(typeof startIdx, "number", `missing start step for (${row},${col})`);
      assert.equal(walkthrough.steps[startIdx].kind, "start");
      assert.deepEqual(walkthrough.steps[startIdx].current, [row, col]);
    }

    for (const step of walkthrough.steps) {
      if (step.kind === "done") continue;
      const sum = step.path.reduce((acc, [r, c]) => acc + example.grid[r][c], 0);
      assert.equal(step.currentSum, sum, `step ${step.index} sum mismatch`);
      assertValidPath(example.grid, { total: step.currentSum, path: step.path });
      if (step.kind === "backtrack") {
        assert.ok(Array.isArray(step.backtrackCell));
        const [br, bc] = step.backtrackCell;
        assert.equal(step.restoredGold, example.grid[br][bc]);
        assert.equal(step.prevSum - step.restoredGold, step.currentSum);
      }
    }
  }
});

test("createRandomGoldGrid respects dimensions, gold cap, and gold-cell bound", () => {
  const grid = createRandomGoldGrid(4, 4, 7);
  assert.equal(grid.length, 4);
  assert.equal(grid[0].length, 4);
  const goldCells = listGoldCells(grid);
  assert.ok(goldCells.length >= 1 && goldCells.length <= MAX_RANDOM_GOLD_CELLS);
  for (const [r, c] of goldCells) {
    assert.ok(grid[r][c] >= 1 && grid[r][c] <= 7);
  }
  const wt = buildWalkthrough(DEFAULT_GRID);
  assert.equal(wt.bestTotal, 24);
});

test("createRandomGoldGridInBounds treats dimensions as ceilings up to 15x15 and gold up to 100", () => {
  assert.equal(MAX_DIM, 15);
  assert.equal(MAX_GOLD_CAP, 100);
  const seenSizes = new Set();
  for (let i = 0; i < 20; i += 1) {
    const grid = createRandomGoldGridInBounds(15, 15, 100);
    assert.ok(grid.length >= MIN_DIM && grid.length <= 15);
    assert.ok(grid[0].length >= MIN_DIM && grid[0].length <= 15);
    seenSizes.add(`${grid.length}x${grid[0].length}`);
    const goldCells = listGoldCells(grid);
    assert.ok(goldCells.length >= 1 && goldCells.length <= MAX_RANDOM_GOLD_CELLS);
    for (const [r, c] of goldCells) {
      assert.ok(grid[r][c] >= 1 && grid[r][c] <= 100);
    }
    const wt = buildWalkthrough(grid);
    assert.equal(wt.truncated, false);
  }
  assert.ok(seenSizes.size > 1, "expected randomized sizes within ceilings");
});