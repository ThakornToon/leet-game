import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSteps,
  createRandomPuzzle,
  isValidParentheses,
} from '../games/minimum-remove-parentheses-core.js';

function bruteForceMinRemovals(value) {
  const chars = Array.from(value);
  let best = chars.length;

  for (let mask = 0; mask < 2 ** chars.length; mask += 1) {
    let kept = "";
    let removed = 0;
    for (let index = 0; index < chars.length; index += 1) {
      if ((mask >> index) & 1) {
        removed += 1;
      } else {
        kept += chars[index];
      }
    }
    if (removed >= best) continue;
    if (isValidParentheses(kept)) best = removed;
  }

  return best;
}

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

test('canonical examples produce the expected minimal result', () => {
  assert.equal(buildSteps('lee(t(c)o)de)').answer, 'lee(t(c)o)de');
  assert.equal(buildSteps('a)b(c)d').answer, 'ab(c)d');
  assert.equal(buildSteps('))((').answer, '');
  assert.equal(buildSteps('()())').answer, '()()');
});

test('removal count matches brute force and the answer is valid', () => {
  const random = seededRandom(12345);
  const alphabet = ['(', ')', 'a', 'b'];

  // Exhaustive over every string up to length 7.
  for (let length = 1; length <= 7; length += 1) {
    const total = 4 ** length;
    for (let mask = 0; mask < total; mask += 1) {
      let value = '';
      let bits = mask;
      for (let index = 0; index < length; index += 1) {
        value += alphabet[bits % 4];
        bits = Math.floor(bits / 4);
      }
      const built = buildSteps(value);
      assert.equal(built.removedCount, bruteForceMinRemovals(value), value);
      assert.equal(isValidParentheses(built.answer), true, value);
      assert.equal(
        built.answer,
        Array.from(value).filter((_, index) => !built.removedPositions.includes(index)).join(''),
        value,
      );
    }
  }

  // Randomized longer strings up to length 12.
  for (let caseIndex = 0; caseIndex < 300; caseIndex += 1) {
    const length = 8 + Math.floor(random() * 5);
    let value = '';
    for (let index = 0; index < length; index += 1) {
      value += alphabet[Math.floor(random() * alphabet.length)];
    }
    const built = buildSteps(value);
    assert.equal(built.removedCount, bruteForceMinRemovals(value), value);
    assert.equal(isValidParentheses(built.answer), true, value);
  }
});

test('every step is a consistent one-action transition', () => {
  const built = buildSteps('a)b(c)d(e)f))g((h)');
  const { steps, input } = built;

  assert.equal(steps[0].type, 'keep');
  assert.equal(steps.at(-1).type, 'done');
  assert.equal(steps.at(-1).resultAfter, built.answer);

  steps.forEach((step, index) => {
    if (index > 0) {
      assert.deepEqual(step.removedBefore, steps[index - 1].removedAfter);
    }

    const addedRemovals = step.removedAfter
      .map((removed, position) => removed && !step.removedBefore[position])
      .filter(Boolean).length;

    if (step.type === 'remove-close' || step.type === 'remove-open') {
      assert.equal(addedRemovals, 1);
    } else {
      assert.equal(addedRemovals, 0);
    }

    if (step.type === 'push') {
      assert.equal(step.stackBefore.length + 1, step.stackAfter.length);
      assert.equal(step.stackAfter.at(-1), step.position);
    } else if (step.type === 'match') {
      assert.equal(step.stackBefore.length - 1, step.stackAfter.length);
      assert.equal(step.stackBefore.at(-1), step.matchedPosition);
      assert.deepEqual(step.stackAfter, step.stackBefore.slice(0, -1));
    } else if (step.type === 'remove-open') {
      assert.equal(step.stackBefore.length - 1, step.stackAfter.length);
      assert.equal(step.stackBefore.at(-1), step.position);
      assert.deepEqual(step.stackAfter, step.stackBefore.slice(0, -1));
    } else {
      assert.deepEqual(step.stackBefore, step.stackAfter);
    }

    const prefix = step.type === 'done' ? input : input.slice(0, step.processed);
    let expected = '';
    for (let position = 0; position < prefix.length; position += 1) {
      if (!step.removedAfter[position]) expected += prefix[position];
    }
    assert.equal(step.resultAfter, expected);
  });

  const last = steps.at(-1);
  assert.deepEqual(last.stackBefore, []);
  assert.deepEqual(last.stackAfter, []);
  assert.equal(built.removedPositions.length, built.removedCount);
});

test('createRandomPuzzle respects the limit and always yields a valid answer', () => {
  const random = seededRandom(777);

  for (let index = 0; index < 300; index += 1) {
    const value = createRandomPuzzle(30, random);
    assert.ok(value.length >= 2 && value.length <= 30, value);
    assert.ok(value.includes('(') || value.includes(')'), value);

    const built = buildSteps(value);
    assert.equal(isValidParentheses(built.answer), true, value);
    assert.equal(built.removedCount, built.removedPositions.length);
    assert.equal(
      built.answer,
      Array.from(value).filter((_, index) => !built.removedPositions.includes(index)).join(''),
      value,
    );
  }
  assert.equal(createRandomPuzzle(2, random).length, 2);
  assert.equal(createRandomPuzzle(1, random).length, 2);
});