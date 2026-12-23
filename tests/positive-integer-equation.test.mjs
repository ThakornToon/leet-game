import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_TARGET,
  MAX_TARGET_CAP,
  MIN_TARGET,
  buildEquationSteps,
  evaluateAnswer,
  formatPairs,
  parseAnswerPairs,
  randomizeTarget,
  solveProduct,
} from "../games/positive-integer-equation-core.js";

function bruteForce(target) {
  const pairs = [];
  for (let x = 1; x <= target; x += 1) {
    for (let y = 1; y <= target; y += 1) {
      if (x * y === target) pairs.push([x, y]);
    }
  }
  return pairs;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

test("solveProduct and buildEquationSteps agree with brute force for every small target", () => {
  for (let target = 1; target <= 200; target += 1) {
    const expected = bruteForce(target);
    assert.deepEqual(solveProduct(target), expected, `solveProduct(${target})`);
    const plan = buildEquationSteps(target);
    assert.deepEqual(plan.answer, expected, `answer(${target})`);
    assert.equal(plan.count, expected.length, `count(${target})`);
    assert.equal(plan.steps.at(-1).kind, "done", `done(${target})`);
    assert.deepEqual(plan.steps.at(-1).solutions, expected, `done solutions(${target})`);
  }
});

test("step model has intro, one step per iteration, and a done step", () => {
  for (let target = 1; target <= 120; target += 1) {
    const plan = buildEquationSteps(target);
    assert.equal(plan.steps[0].kind, "intro", `intro(${target})`);
    assert.equal(plan.steps.at(-1).kind, "done", `done(${target})`);
    assert.equal(plan.steps.length - 2, plan.iterations, `iteration count(${target})`);
    assert.equal(plan.steps.filter((step) => step.kind === "iterate").length, plan.iterations);
  }
});

test("iterate steps replay the two-pointer movement and discovered pairs", () => {
  for (let target = 1; target <= 150; target += 1) {
    const plan = buildEquationSteps(target);
    let x = 1;
    let y = target;
    let discovered = [];

    for (const step of plan.steps) {
      if (step.kind === "intro") {
        assert.equal(step.x, 1);
        assert.equal(step.y, target);
        assert.deepEqual(step.solutions, []);
        continue;
      }
      if (step.kind === "iterate") {
        assert.equal(step.x, x, `x(${target}, ${step.iterations})`);
        assert.equal(step.y, y, `y(${target}, ${step.iterations})`);
        assert.equal(step.value, x * y, `value(${target}, ${step.iterations})`);
        assert.equal(
          step.verdict,
          step.value === target ? "equal" : step.value < target ? "less" : "greater",
        );
        const expectedSolutions = step.value === target ? [...discovered, [x, y]] : discovered;
        assert.deepEqual(step.solutions, expectedSolutions, `prefix(${target}, ${step.iterations})`);
        assert.equal(step.count, expectedSolutions.length);

        if (step.value === target) {
          assert.equal(step.action, "both");
          discovered.push([x, y]);
          x += 1;
          y -= 1;
        } else if (step.value < target) {
          assert.equal(step.action, "x");
          x += 1;
        } else {
          assert.equal(step.action, "y");
          y -= 1;
        }
        assert.equal(step.nextX, x, `nextX(${target}, ${step.iterations})`);
        assert.equal(step.nextY, y, `nextY(${target}, ${step.iterations})`);
        assert.ok(
          step.iterations === plan.iterations || (x <= target && y >= 1),
          `still in range after ${target}/${step.iterations}: x=${x} y=${y}`,
        );
        continue;
      }

      assert.equal(step.kind, "done");
      assert.deepEqual(step.solutions, plan.answer);
      assert.equal(step.count, plan.count);
      assert.ok(x > target || y < 1, `terminated(${target}): x=${x} y=${y}`);
    }
  }
});

test("the default board has the known six ordered pairs and 20 iterations", () => {
  const plan = buildEquationSteps(DEFAULT_TARGET);
  assert.deepEqual(plan.answer, [[1, 12], [2, 6], [3, 4], [4, 3], [6, 2], [12, 1]]);
  assert.equal(plan.count, 6);
  assert.equal(plan.iterations, 18);
  assert.equal(plan.steps.length, 20);
  assert.equal(formatPairs(plan.answer), "(1, 12) · (2, 6) · (3, 4) · (4, 3) · (6, 2) · (12, 1)");
});

test("randomizeTarget stays inside inclusive bounds and retries for richer boards", () => {
  for (const max of [MIN_TARGET, 6, 7, 12, 18, 30, MAX_TARGET_CAP]) {
    const random = mulberry32(max * 7919 + 13);
    for (let index = 0; index < 300; index += 1) {
      const target = randomizeTarget(max, random);
      assert.ok(Number.isInteger(target));
      assert.ok(target >= MIN_TARGET, `below min: ${target}`);
      assert.ok(target <= max, `above max ${max}: ${target}`);
      assert.ok(solveProduct(target).length >= 2, `too few pairs: ${target}`);
    }
  }
});

test("randomizeTarget never forces the ceiling when a smaller board works", () => {
  const target = randomizeTarget(30, () => 0.001);
  assert.equal(target, MIN_TARGET);
  assert.notEqual(target, 30);
});

test("randomizeTarget is deterministic for a seeded RNG", () => {
  const first = randomizeTarget(24, mulberry32(42));
  const second = randomizeTarget(24, mulberry32(42));
  assert.equal(first, second);
});

test("evaluateAnswer accepts reordered pairs and common separators", () => {
  const expected = [[1, 12], [2, 6], [3, 4]];
  assert.equal(evaluateAnswer("3,4 · 1,12 2 6", expected).ok, true);
  assert.equal(evaluateAnswer("1 12;2,6|3 4", expected).ok, true);
  assert.equal(evaluateAnswer("1,12\n2,6\n3,4", expected).ok, true);
});

test("evaluateAnswer reports missing and extra pairs", () => {
  const expected = [[1, 12], [2, 6], [3, 4]];
  const wrong = evaluateAnswer("1,12 · 2,6", expected);
  assert.equal(wrong.ok, false);
  assert.deepEqual(wrong.missing, ["3,4"]);
  assert.deepEqual(wrong.extra, []);

  const extra = evaluateAnswer("1,12 · 2,6 · 3,4 · 5,5", expected);
  assert.equal(extra.ok, false);
  assert.deepEqual(extra.missing, []);
  assert.deepEqual(extra.extra, ["5,5"]);
});

test("evaluateAnswer rejects empty, odd, and duplicated inputs", () => {
  const expected = [[1, 12], [2, 6]];
  assert.equal(evaluateAnswer("", expected).reason, "empty");
  assert.equal(evaluateAnswer("1,12,2", expected).reason, "odd");
  const duplicated = evaluateAnswer("1,12 · 1,12 · 2,6", expected);
  assert.equal(duplicated.ok, false);
  assert.deepEqual(duplicated.extra, ["1,12"]);
  assert.deepEqual(duplicated.missing, []);
});