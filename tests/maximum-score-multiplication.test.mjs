import test from "node:test";
import assert from "node:assert/strict";
import {
  LIMITS,
  buildSteps,
  createInstance,
  createRng,
  randomizeInstance,
  replayPicks,
  solve,
} from "../games/maximum-score-multiplication-core.js?v=1";

function bruteForce(nums, multipliers) {
  const n = nums.length;
  const m = multipliers.length;
  let best = -Infinity;
  const visit = (round, leftPicks, score) => {
    if (round === m) {
      best = Math.max(best, score);
      return;
    }
    const multiplier = multipliers[round];
    visit(round + 1, leftPicks + 1, score + multiplier * nums[leftPicks]);
    const rightIndex = n - (round - leftPicks) - 1;
    visit(round + 1, leftPicks, score + multiplier * nums[rightIndex]);
  };
  visit(0, 0, 0);
  return best;
}

function expectedCell(instance, k, i) {
  const { nums, multipliers, n, dp } = solve(instance);
  const multiplier = multipliers[k - 1];
  const leftCandidate = i > 0 ? dp[k - 1][i - 1] + multiplier * nums[i - 1] : null;
  const rightCandidate = i < k ? dp[k - 1][i] + multiplier * nums[n - (k - i)] : null;
  const choice = i > 0 && i < k ? (leftCandidate >= rightCandidate ? "left" : "right") : i > 0 ? "left" : "right";
  return { dp, leftCandidate, rightCandidate, choice };
}

test("solve matches brute force on small instances and reconstructs a valid path", () => {
  for (let seed = 1; seed <= 80; seed += 1) {
    const random = createRng(seed);
    const n = 1 + Math.floor(random() * 6);
    const m = 1 + Math.floor(random() * Math.min(4, n));
    const instance = createInstance({ n, m, random });
    const solution = solve(instance);
    assert.equal(solution.answer, bruteForce(instance.nums, instance.multipliers), `seed ${seed}`);
    assert.equal(solution.bestI, solution.dp[m].indexOf(solution.answer));
    const { picks } = buildSteps(instance).steps.at(-1);
    const replay = replayPicks(instance, picks);
    assert.equal(replay.valid, true, `seed ${seed}: ${replay.errors.join("; ")}`);
    assert.equal(replay.score, solution.answer, `seed ${seed}`);
    assert.equal(replay.leftPicks, solution.bestI, `seed ${seed}`);
    assert.deepEqual(picks.map((pick) => pick.operation), Array.from({ length: m }, (_, index) => index + 1));
  }
});

test("buildSteps has the intro/cell/done order and consistent DP prefixes", () => {
  const instance = createInstance({ n: 5, m: 3, random: createRng(7) });
  const result = buildSteps(instance);
  const { steps, dp, answer, bestI } = result;
  const m = dp.length - 1;
  const expectedCount = 2 + (3 * (3 + 3)) / 2;
  assert.equal(steps.length, expectedCount);
  assert.equal(steps[0].kind, "intro");
  assert.equal(steps.at(-1).kind, "done");
  assert.equal(steps.at(-1).answer, answer);
  assert.equal(answer, bruteForce(instance.nums, instance.multipliers));

  let cellIndex = 0;
  for (let k = 1; k <= 3; k += 1) {
    for (let i = 0; i <= k; i += 1) {
      cellIndex += 1;
      const step = steps[cellIndex];
      assert.equal(step.kind, "cell");
      assert.equal(step.k, k);
      assert.equal(step.i, i);
      const expected = expectedCell(instance, k, i);
      assert.equal(step.value, dp[k][i]);
      assert.equal(step.leftCandidate, expected.leftCandidate);
      assert.equal(step.rightCandidate, expected.rightCandidate);
      assert.equal(step.choice, expected.choice);
      assert.equal(step.tie, k > 1 && i > 0 && i < k && step.leftCandidate === step.rightCandidate);
      assert.equal(step.table[k][i], dp[k][i]);
      for (let row = 0; row < k; row += 1) {
        for (let column = 0; column <= row; column += 1) {
          assert.equal(step.table[row][column], dp[row][column]);
        }
      }
      if (i + 1 <= k) assert.equal(step.table[k][i + 1], null, "cells after the current one stay pending");
      assert.equal(step.remaining.length, 5 - k);
      assert.deepEqual(step.remaining, instance.nums.slice(i, 5 - (k - i)));
      assert.ok(step.used.some((cell) => cell.k === k - 1 && cell.i === Math.max(0, i - 1)));
    }
  }

  const done = steps.at(-1);
  assert.equal(done.bestI, bestI);
  assert.equal(done.answer, dp[m][bestI]);
  assert.equal(done.table[m][m], dp[m][m]);
  assert.equal(done.picks.length, 3);
  const replay = replayPicks(instance, done.picks);
  assert.equal(replay.valid, true);
  assert.equal(replay.score, done.answer);
  assert.equal(replay.leftPicks, bestI);
  assert.deepEqual(done.tieIndices, dp[3].map((value, index) => (value === done.answer ? index : -1)).filter((index) => index >= 0));
});

test("the curated 6x4 example has a mixed left/right path and a unique best cell", () => {
  const instance = {
    n: 6,
    m: 4,
    nums: [-10, -18, 8, -17, -10, -14],
    multipliers: [-5, -6, -3, -3],
  };
  const result = buildSteps(instance);
  const done = result.steps.at(-1);
  assert.equal(done.answer, 230);
  assert.equal(done.bestI, 2);
  assert.deepEqual(done.picks.map((pick) => pick.side), ["L", "L", "R", "R"]);
  assert.equal(done.picks.map((pick) => pick.value).join(","), "-10,-18,-14,-10");
  assert.equal(done.picks.map((pick) => pick.operation).join(","), "1,2,3,4");
  const replay = replayPicks(instance, done.picks);
  assert.equal(replay.valid, true);
  assert.equal(replay.score, 230);
  assert.equal(replay.leftPicks, 2);
  assert.deepEqual(done.tieIndices, [2]);
});

test("generator respects limits and is deterministic for a seed", () => {
  const first = randomizeInstance({ maxN: 6, maxM: 4, random: createRng(99) });
  const second = randomizeInstance({ maxN: 6, maxM: 4, random: createRng(99) });
  assert.deepEqual(first, second);
  assert.ok(first.n >= LIMITS.minN && first.n <= LIMITS.maxN);
  assert.ok(first.m >= LIMITS.minM && first.m <= Math.min(LIMITS.maxM, first.n));
  assert.equal(first.nums.length, first.n);
  assert.equal(first.multipliers.length, first.m);
  for (const value of first.nums) assert.ok(value >= LIMITS.minNumber && value <= LIMITS.maxNumber);
  for (const value of first.multipliers) assert.ok(value >= LIMITS.minMultiplier && value <= LIMITS.maxMultiplier);

  assert.throws(() => createInstance({ n: 0, m: 1 }), RangeError);
  assert.throws(() => createInstance({ n: 2, m: 3 }), RangeError);
  assert.throws(() => createInstance({ n: 2.5, m: 1 }), RangeError);
  assert.throws(() => randomizeInstance({ maxM: 0 }), RangeError);
});

test("replayPicks rejects a corrupted path", () => {
  const instance = createInstance({ n: 4, m: 3, random: createRng(4) });
  const { picks } = buildSteps(instance).steps.at(-1);
  const corrupted = picks.map((pick, index) => (index === 0 ? { ...pick, value: pick.value + 1 } : pick));
  const replay = replayPicks(instance, corrupted);
  assert.equal(replay.valid, false);
  assert.ok(replay.errors.length > 0);
});

test("generator fuzz stays inside inclusive ceilings and every replay matches", () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const random = createRng(seed * 1103515245 + 12345);
    const n = 1 + Math.floor(random() * LIMITS.maxN);
    const m = 1 + Math.floor(random() * Math.min(LIMITS.maxM, n));
    const instance = createInstance({ n, m, random });
    assert.ok(n >= LIMITS.minN && n <= LIMITS.maxN, `seed ${seed} n`);
    assert.ok(m >= LIMITS.minM && m <= Math.min(LIMITS.maxM, n), `seed ${seed} m`);
    assert.equal(instance.nums.length, n, `seed ${seed} nums length`);
    assert.equal(instance.multipliers.length, m, `seed ${seed} multipliers length`);
    for (const value of instance.nums) {
      assert.ok(value >= LIMITS.minNumber && value <= LIMITS.maxNumber, `seed ${seed} nums value`);
    }
    for (const value of instance.multipliers) {
      assert.ok(value >= LIMITS.minMultiplier && value <= LIMITS.maxMultiplier, `seed ${seed} multiplier value`);
    }
    const solution = solve(instance);
    assert.equal(solution.answer, bruteForce(instance.nums, instance.multipliers), `seed ${seed} answer`);
    const replay = replayPicks(instance, buildSteps(instance).steps.at(-1).picks);
    assert.equal(replay.valid, true, `seed ${seed}: ${replay.errors.join("; ")}`);
    assert.equal(replay.score, solution.answer, `seed ${seed} replay score`);
    assert.equal(replay.leftPicks, solution.bestI, `seed ${seed} replay leftPicks`);
  }

  for (const seed of [1, 2, 3, 4, 5]) {
    const board = randomizeInstance({ maxN: LIMITS.maxN, maxM: LIMITS.maxM, random: createRng(seed) });
    assert.ok(board.n <= LIMITS.maxN);
    assert.ok(board.m <= Math.min(LIMITS.maxM, board.n));
    assert.equal(replayPicks(board, buildSteps(board).steps.at(-1).picks).valid, true);
  }

  const minBoard = createInstance({ n: 1, m: 1, random: createRng(1) });
  assert.equal(minBoard.n, 1);
  assert.equal(minBoard.m, 1);
  assert.equal(solve(minBoard).answer, minBoard.nums[0] * minBoard.multipliers[0]);

  const maxBoard = createInstance({ n: LIMITS.maxN, m: LIMITS.maxM, random: createRng(2) });
  assert.equal(maxBoard.n, LIMITS.maxN);
  assert.equal(maxBoard.m, LIMITS.maxM);
  assert.equal(replayPicks(maxBoard, buildSteps(maxBoard).steps.at(-1).picks).score, solve(maxBoard).answer);

  const zeroBoard = { n: 1, m: 1, nums: [0], multipliers: [0] };
  assert.equal(solve(zeroBoard).answer, 0);
  assert.equal(replayPicks(zeroBoard, buildSteps(zeroBoard).steps.at(-1).picks).score, 0);

  const extremeBoard = { n: 4, m: 3, nums: [-20, 20, -20, 20], multipliers: [-9, 9, -9] };
  assert.equal(solve(extremeBoard).answer, bruteForce(extremeBoard.nums, extremeBoard.multipliers));
  assert.equal(replayPicks(extremeBoard, buildSteps(extremeBoard).steps.at(-1).picks).score, solve(extremeBoard).answer);
});