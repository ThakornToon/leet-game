import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeGrid,
  buildSteps,
  createGrid,
  farthestDistance,
  randomGrid,
} from '../games/far-from-land-core.js';

function seededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function distanceToNearestLand(grid, row, column) {
  let best = Infinity;
  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid[r].length; c += 1) {
      if (grid[r][c] === 1) {
        best = Math.min(best, Math.abs(row - r) + Math.abs(column - c));
      }
    }
  }
  return best;
}

function bruteForce(grid) {
  let best = 0;
  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid[r].length; c += 1) {
      if (grid[r][c] === 0) best = Math.max(best, distanceToNearestLand(grid, r, c));
    }
  }
  return best;
}

test('known LeetCode examples and edge cases', () => {
  const cases = [
    [[[1, 0, 1], [0, 0, 0], [1, 0, 1]], 2],
    [[[1, 0, 0], [0, 0, 0], [0, 0, 0]], 4],
    [[[0, 1], [0, 0]], 2],
    [[[1, 1, 1], [1, 0, 1], [1, 1, 1]], 1],
    [[[1]], 0],
  ];
  for (const [grid, expected] of cases) {
    assert.equal(farthestDistance(grid), expected, JSON.stringify(grid));
    assert.equal(analyzeGrid(grid).maxDistance, expected, JSON.stringify(grid));
  }
});

test('BFS distances equal brute-force Manhattan distance on small grids', () => {
  const grids = [
    [
      [1, 0, 1],
      [0, 0, 0],
      [1, 0, 1],
    ],
    [
      [1, 0, 0, 1],
      [0, 0, 0, 0],
      [0, 0, 1, 0],
      [1, 0, 0, 0],
    ],
  ];

  for (const grid of grids) {
    const { distances, maxDistance } = analyzeGrid(grid);
    assert.equal(maxDistance, bruteForce(grid));
    for (let r = 0; r < grid.length; r += 1) {
      for (let c = 0; c < grid[r].length; c += 1) {
        if (grid[r][c] === 0) {
          assert.equal(distances[r][c], distanceToNearestLand(grid, r, c));
        } else {
          assert.equal(distances[r][c], 0);
        }
      }
    }
  }
});

test('createGrid builds valid grids and validates land counts', () => {
  const rng = seededRng(7);
  const grid = createGrid(4, 5, 7, rng);
  assert.equal(grid.rows, 4);
  assert.equal(grid.cols, 5);
  assert.equal(grid.landCount, 7);
  assert.equal(grid.landCells.length, 7);
  assert.equal(grid.waterCells.length, 13);
  assert.equal(grid.grid.flat().filter((value) => value === 1).length, 7);
  assert.ok(grid.grid.flat().every((value) => value === 0 || value === 1));

  assert.throws(() => createGrid(3, 3, 0), RangeError);
  assert.throws(() => createGrid(3, 3, 9), RangeError);
  assert.throws(() => createGrid(3, 3, 2.5), RangeError);
  assert.throws(() => createGrid(0, 3, 1), RangeError);
});

test('randomGrid keeps land sparse and both materials present', () => {
  const rng = seededRng(123);
  for (let index = 0; index < 200; index += 1) {
    const grid = randomGrid(rng);
    const total = grid.rows * grid.cols;
    assert.ok(grid.landCount >= 1);
    assert.ok(grid.landCount <= Math.floor(total / 4));
    assert.ok(grid.waterCells.length >= 1);
    assert.equal(grid.landCells.length, grid.landCount);
    assert.equal(grid.grid.flat().filter((value) => value === 1).length, grid.landCount);
  }
});

test('buildSteps covers every water cell exactly once and ends with the full distances', () => {
  const rng = seededRng(99);
  for (let index = 0; index < 100; index += 1) {
    const created = randomGrid(rng);
    const grid = created.grid;
    const analysis = analyzeGrid(grid);
    const steps = buildSteps(grid);
    const expectedMax = bruteForce(grid);
    const last = steps.at(-1);

    assert.equal(last.kind, 'done');
    assert.equal(last.maxDistance, expectedMax);
    assert.deepEqual(last.distances, analysis.distances);
    assert.equal(steps.length, expectedMax + 2);

    const intro = steps[0];
    assert.equal(intro.kind, 'intro');
    assert.equal(intro.frontier.length, created.landCount);
    for (const [row, column] of created.waterCells) {
      assert.equal(intro.distances[row][column], null);
    }

    const seen = new Set();
    for (const step of steps.slice(1, -1)) {
      assert.equal(step.kind, 'layer');
      assert.ok(step.discovered.length > 0);
      for (const [row, column] of step.discovered) {
        assert.equal(step.distances[row][column], step.layer);
        assert.equal(seen.has(`${row},${column}`), false);
        seen.add(`${row},${column}`);
      }
      for (const [row, column] of step.frontier) {
        assert.equal(step.distances[row][column], step.layer - 1);
      }
      for (const [row, column] of created.waterCells) {
        const value = step.distances[row][column];
        assert.ok(value === null || value <= step.layer);
      }
    }

    assert.equal(seen.size, created.waterCells.length);
    for (const [row, column] of created.waterCells) {
      assert.ok(seen.has(`${row},${column}`));
    }
  }
});

test('all-land and no-water grids produce a zero answer in two steps', () => {
  const grid = [
    [1, 1],
    [1, 1],
  ];
  const steps = buildSteps(grid);
  assert.equal(steps.length, 2);
  assert.equal(steps.at(-1).kind, 'done');
  assert.equal(steps.at(-1).maxDistance, 0);
  assert.deepEqual(steps.at(-1).distances, analyzeGrid(grid).distances);
  assert.equal(farthestDistance(grid), 0);
});