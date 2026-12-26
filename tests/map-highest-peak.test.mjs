import test from "node:test";
import assert from "node:assert/strict";
import {
  LIMITS,
  analyzeIsWater,
  buildSteps,
  createIsWater,
  createRng,
  maxWater,
  randomIsWater,
} from "../games/map-highest-peak-core.js";

function bruteForceDistances(isWater) {
  const rows = isWater.length;
  const cols = rows ? isWater[0].length : 0;
  const best = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let startRow = 0; startRow < rows; startRow += 1) {
    for (let startColumn = 0; startColumn < cols; startColumn += 1) {
      if (isWater[startRow][startColumn] !== 1) continue;
      const distances = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
      const queue = [[startRow, startColumn]];
      distances[startRow][startColumn] = 0;
      for (let index = 0; index < queue.length; index += 1) {
        const [row, column] = queue[index];
        for (const [dr, dc] of directions) {
          const nextRow = row + dr;
          const nextColumn = column + dc;
          if (nextRow < 0 || nextRow >= rows || nextColumn < 0 || nextColumn >= cols) continue;
          if (distances[nextRow][nextColumn] !== Infinity) continue;
          distances[nextRow][nextColumn] = distances[row][column] + 1;
          queue.push([nextRow, nextColumn]);
        }
      }
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < cols; column += 1) {
          best[row][column] = Math.min(best[row][column], distances[row][column]);
        }
      }
    }
  }
  return best;
}

function key([row, column]) {
  return `${row},${column}`;
}

test("createIsWater respects bounds, water count, and seeded determinism", () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const rng = createRng(seed);
    const rows = 3 + (seed % 6);
    const cols = 3 + ((seed * 3) % 6);
    const water = 1 + (seed % maxWater(rows, cols));
    const board = createIsWater(rows, cols, water, rng);
    assert.equal(board.rows, rows);
    assert.equal(board.cols, cols);
    assert.equal(board.waterCount, water);
    assert.equal(board.grid.length, rows);
    assert.equal(board.grid[0].length, cols);
    assert.equal(board.grid.flat().filter((value) => value === 1).length, water);
    assert.ok(board.grid.flat().every((value) => value === 0 || value === 1));
    assert.equal(board.waterCells.length, water);
    assert.ok(board.waterCells.every(([row, column]) => board.grid[row][column] === 1));

    const again = createIsWater(rows, cols, water, createRng(seed));
    assert.deepEqual(board, again);
  }

  assert.throws(() => createIsWater(3, 3, 0), RangeError);
  assert.throws(() => createIsWater(3, 3, 10), RangeError);
  assert.throws(() => createIsWater(0, 3, 1), RangeError);
  assert.throws(() => createIsWater(3.5, 3, 1), RangeError);
});

test("maxWater is at least one and never more than half the board", () => {
  for (let rows = 1; rows <= 12; rows += 1) {
    for (let cols = 1; cols <= 12; cols += 1) {
      assert.equal(maxWater(rows, cols), Math.max(1, Math.floor((rows * cols) / 2)));
    }
  }
});

test("randomIsWater stays inside the documented limits over many seeds", () => {
  const sizes = new Set();
  for (let seed = 1; seed <= 300; seed += 1) {
    const board = randomIsWater(createRng(seed));
    assert.ok(board.rows >= LIMITS.minRows && board.rows <= LIMITS.maxRows);
    assert.ok(board.cols >= LIMITS.minCols && board.cols <= LIMITS.maxCols);
    assert.ok(board.waterCount >= LIMITS.minWater);
    assert.ok(board.waterCount <= maxWater(board.rows, board.cols));
    assert.equal(board.grid.flat().filter((value) => value === 1).length, board.waterCount);
    sizes.add(`${board.rows}x${board.cols}`);
  }
  assert.ok(sizes.size > 1, "the generator should vary the board size");
});

test("buildSteps reproduces the example isWater [[0,1],[0,0]] with heights [[1,0],[2,1]]", () => {
  const isWater = [
    [0, 1],
    [0, 0],
  ];
  const steps = buildSteps(isWater);
  assert.equal(steps.length, 4); // intro + 2 layers + done
  assert.equal(steps[0].kind, "intro");
  assert.equal(steps[1].kind, "layer");
  assert.equal(steps[1].layer, 1);
  assert.deepEqual(steps[1].frontier, [[0, 1]]);
  assert.deepEqual(
    steps[1].discovered.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    [
      [0, 0],
      [1, 1],
    ],
  );
  assert.equal(steps[2].layer, 2);
  assert.deepEqual(steps[2].discovered, [[1, 0]]);
  assert.equal(steps[3].kind, "done");
  assert.deepEqual(steps[3].distances, [
    [1, 0],
    [2, 1],
  ]);
  assert.equal(steps[3].maxDistance, 2);
});

test("analyzeIsWater matches a brute-force per-source BFS on many grids", () => {
  for (let seed = 1; seed <= 150; seed += 1) {
    const board = randomIsWater(createRng(seed));
    const analysis = analyzeIsWater(board.grid);
    const expected = bruteForceDistances(board.grid);
    assert.equal(analysis.maxDistance, Math.max(...expected.flat()));
    for (let row = 0; row < board.rows; row += 1) {
      for (let column = 0; column < board.cols; column += 1) {
        assert.equal(analysis.distances[row][column], expected[row][column], `seed ${seed} ${row},${column}`);
      }
    }
  }
});

test("buildSteps has intro, one step per layer, and done with consistent distances", () => {
  for (let seed = 1; seed <= 150; seed += 1) {
    const board = randomIsWater(createRng(seed));
    const steps = buildSteps(board.grid);
    const expectedMax = Math.max(...bruteForceDistances(board.grid).flat());
    assert.equal(steps.length, 2 + expectedMax);
    assert.equal(steps[0].kind, "intro");
    assert.equal(steps[steps.length - 1].kind, "done");

    assert.deepEqual(steps[0].distances, Array.from({ length: board.rows }, () => Array(board.cols).fill(null)));
    assert.deepEqual(
      steps[0].frontier.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
      board.waterCells.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    );

    const discoveredCells = new Set();
    for (let index = 1; index < steps.length - 1; index += 1) {
      const step = steps[index];
      assert.equal(step.kind, "layer");
      assert.equal(step.layer, index);
      assert.equal(step.maxDistance, index);
      assert.deepEqual(step.frontier, steps[index - 1].discovered.length ? steps[index - 1].discovered : steps[index - 1].frontier);
      for (const cell of step.discovered) {
        assert.ok(!discoveredCells.has(key(cell)), `seed ${seed} cell assigned twice`);
        discoveredCells.add(key(cell));
        assert.equal(step.distances[cell[0]][cell[1]], index);
        const neighbours = [
          [cell[0] - 1, cell[1]],
          [cell[0] + 1, cell[1]],
          [cell[0], cell[1] - 1],
          [cell[0], cell[1] + 1],
        ];
        assert.ok(
          neighbours.some(
            ([row, column]) =>
              row >= 0 &&
              row < board.rows &&
              column >= 0 &&
              column < board.cols &&
              step.distances[row][column] === index - 1,
          ),
          `seed ${seed} new cell lacks a layer-${index - 1} neighbour`,
        );
      }
    }

    const done = steps[steps.length - 1];
    assert.deepEqual(done.distances, bruteForceDistances(board.grid));
    assert.equal(done.maxDistance, expectedMax);
    assert.equal(discoveredCells.size, board.rows * board.cols - board.waterCount);
  }
});