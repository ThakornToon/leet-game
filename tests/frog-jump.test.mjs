import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../games/frog-jump-core.js", import.meta.url), "utf8");
const core = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

test("walkthrough exposes every candidate in the first two states", () => {
  const steps = core.buildFrogJumpSteps([0, 1, 3]);

  assert.deepEqual(steps.map((step) => step.kind), ["intro", "jump", "jump", "jump", "jump", "done"]);
  assert.deepEqual(steps.map((step) => step.outcome), [
    "intro",
    "landed",
    "nonpositive",
    "water",
    "finish",
    "done-success",
  ]);
  assert.deepEqual(steps.filter((step) => step.kind === "jump").map((step) => step.nextK), [1, 0, 1, 2]);
  assert.deepEqual(steps.at(-1).successPath, [0, 1, 2]);
  assert.equal(steps.at(-1).answer, true);
  assert.equal(steps.at(-1).attempts, 4);
});

test("parameter parser accepts sorted positions and rejects invalid boards", () => {
  assert.deepEqual(core.parseStonePositions("0, 1, 3, 5"), [0, 1, 3, 5]);

  for (const raw of [
    "",
    "0",
    "1,2",
    "0,0",
    "0,2,1",
    "0,1.5",
    "0,1,,3",
    "0,1,2001",
    "0,1,2,3,4,5,6,7,8,9,10,11,12",
  ]) {
    assert.throws(() => core.parseStonePositions(raw), raw);
  }
});

test("randomizer respects stone count and maximum gap", () => {
  assert.deepEqual(core.generateRandomStones(5, 4, () => 0), [0, 1, 2, 3, 4]);
  assert.deepEqual(core.generateRandomStones(5, 4, () => 0.999999), [0, 1, 5, 9, 13]);

  for (const [count, maxGap] of [[1, 4], [13, 4], [4, 0], [4, 9], [4.5, 4], [4, 2.5]]) {
    assert.throws(() => core.generateRandomStones(count, maxGap, () => 0.5));
  }
});

test("100 randomized boards agree with an independent DFS and preserve step invariants", () => {
  let seed = 403;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };

  for (let round = 0; round < 100; round += 1) {
    const count = 2 + Math.floor(rng() * 11);
    const maxGap = 1 + Math.floor(rng() * 8);
    const stones = core.generateRandomStones(count, maxGap, rng);
    const steps = core.buildFrogJumpSteps(stones);
    const finalStep = steps.at(-1);

    assert.equal(finalStep.answer, canCrossReference(stones), `board: ${stones}`);
    assert.equal(stones.length, count);
    assert.equal(stones[0], 0);
    assert.equal(stones[1], 1);
    assert.ok(stones.every((position, index) => index === 0 || position - stones[index - 1] <= maxGap));
    assert.equal(steps[0].kind, "intro");
    assert.equal(steps.filter((step) => step.kind === "done").length, 1);

    const previousStates = new Set(["0,0"]);
    for (const step of steps.filter((item) => item.kind === "jump")) {
      assert.equal(step.targetPosition, stones[step.fromIndex] + step.nextK);
      assert.equal(new Set(step.knownStates.map((state) => `${state.index},${state.k}`)).size, step.knownStates.length);
      const key = `${step.targetIndex},${step.nextK}`;
      if (step.outcome === "landed" || step.outcome === "finish") {
        assert.equal(previousStates.has(key), false);
        previousStates.add(key);
      } else if (step.outcome === "duplicate") {
        assert.equal(previousStates.has(key), true);
      } else if (step.outcome === "nonpositive") {
        assert.ok(step.nextK <= 0);
      } else {
        assert.equal(step.outcome, "water");
        assert.equal(stones.includes(step.targetPosition), false);
      }
    }

    if (finalStep.answer) assertValidPath(stones, finalStep.successPath);
  }
});

function canCrossReference(stones) {
  const positions = new Set(stones);
  const last = stones.at(-1);
  const memo = new Map();
  function visit(position, k) {
    if (position === last) return true;
    const key = `${position},${k}`;
    if (memo.has(key)) return memo.get(key);
    memo.set(key, false);
    for (let nextK = k - 1; nextK <= k + 1; nextK += 1) {
      if (nextK > 0 && positions.has(position + nextK) && visit(position + nextK, nextK)) {
        memo.set(key, true);
        return true;
      }
    }
    return false;
  }
  return visit(0, 0);
}

function assertValidPath(stones, path) {
  assert.equal(stones[path[0]], 0);
  assert.equal(stones[path.at(-1)], stones.at(-1));
  let previousJump = 0;
  for (let index = 1; index < path.length; index += 1) {
    const jump = stones[path[index]] - stones[path[index - 1]];
    assert.ok(jump > 0 && jump >= previousJump - 1 && jump <= previousJump + 1);
    previousJump = jump;
  }
}
