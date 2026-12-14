import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFizzBuzzSequence,
  buildFizzBuzzSteps,
  classifyNumber,
} from "../games/fizz-buzz-core.js";

function seededRng(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 2 ** 32;
  };
}

test("classifyNumber applies Fizz, Buzz and FizzBuzz in the right order", () => {
  assert.deepEqual(classifyNumber(1), {
    number: 1,
    modA: 1,
    modB: 1,
    isFizz: false,
    isBuzz: false,
    isFizzBuzz: false,
    output: "1",
  });
  assert.equal(classifyNumber(3).output, "Fizz");
  assert.equal(classifyNumber(5).output, "Buzz");
  assert.equal(classifyNumber(15).output, "FizzBuzz");
  assert.equal(classifyNumber(30).output, "FizzBuzz");
  assert.equal(classifyNumber(15, 3, 5).output, "FizzBuzz");
  assert.equal(classifyNumber(10, 3, 5).output, "Buzz");
  assert.equal(classifyNumber(9, 3, 5).output, "Fizz");

  assert.throws(() => classifyNumber(0));
  assert.throws(() => classifyNumber(3.5));
  assert.throws(() => classifyNumber(3, 0));
  assert.throws(() => classifyNumber(3, 3, -5));
});

test("buildFizzBuzzSequence produces the expected outputs and counts", () => {
  const sequence = buildFizzBuzzSequence({ start: 1, end: 15 });
  assert.equal(sequence.length, 15);
  assert.deepEqual(
    sequence.map((item) => item.output),
    [
      "1", "2", "Fizz", "4", "Buzz", "Fizz", "7", "8", "Fizz", "Buzz",
      "11", "Fizz", "13", "14", "FizzBuzz",
    ],
  );
  assert.deepEqual(
    sequence.map((item) => item.number),
    Array.from({ length: 15 }, (_, index) => index + 1),
  );
  assert.equal(sequence[14].modA, 0);
  assert.equal(sequence[14].modB, 0);
  assert.equal(sequence[14].isFizzBuzz, true);
  assert.equal(sequence[0].isFizz, false);
  assert.equal(sequence[0].isBuzz, false);
  assert.throws(() => buildFizzBuzzSequence({ start: 10, end: 9 }));
  assert.throws(() => buildFizzBuzzSequence({ start: 1.5, end: 10 }));
  assert.throws(() => buildFizzBuzzSequence({ start: 1, end: 10, divisorA: 0 }));
  assert.throws(() => buildFizzBuzzSequence({ start: 1, end: 10, divisorB: -5 }));
});

test("buildFizzBuzzSteps has intro, one step per number and a done step", () => {
  const steps = buildFizzBuzzSteps({ start: 1, end: 5 });
  assert.equal(steps.length, 7);
  assert.deepEqual(
    steps.map((step) => step.kind),
    ["intro", "step", "step", "step", "step", "step", "done"],
  );
  assert.equal(steps[0].current, null);
  assert.deepEqual(steps[0].completed, []);
  assert.deepEqual(steps[0].counts, { fizz: 0, buzz: 0, fizzbuzz: 0, number: 0 });
  assert.equal(steps[0].next, 1);
  assert.equal(steps[0].nextKind, "number");
  assert.equal(steps.at(-1).current, null);
  assert.equal(steps.at(-1).next, null);
  assert.equal(steps.at(-1).nextKind, "done");
  assert.equal(steps.at(-1).answer, "1 2 Fizz 4 Buzz");
  assert.deepEqual(steps.at(-1).completed.map((item) => item.output), [
    "1", "2", "Fizz", "4", "Buzz",
  ]);
  assert.deepEqual(steps.at(-1).counts, { fizz: 1, buzz: 1, fizzbuzz: 0, number: 3 });

  for (let index = 0; index < 5; index += 1) {
    const step = steps[index + 1];
    const item = buildFizzBuzzSequence({ start: 1, end: 5 })[index];
    assert.equal(step.current, item.number);
    assert.equal(step.number, item.number);
    assert.equal(step.modA, item.modA);
    assert.equal(step.modB, item.modB);
    assert.equal(step.isFizz, item.isFizz);
    assert.equal(step.isBuzz, item.isBuzz);
    assert.equal(step.isFizzBuzz, item.isFizzBuzz);
    assert.equal(step.output, item.output);
    assert.equal(step.completed.length, index + 1);
    assert.equal(step.completed.at(-1).output, item.output);
    assert.equal(step.counts.fizz + step.counts.buzz + step.counts.fizzbuzz + step.counts.number, index + 1);
    assert.equal(step.next, index + 1 < 5 ? index + 2 : null);
    assert.equal(step.nextKind, index + 1 < 5 ? "number" : "done");
  }

  assert.equal(steps[3].output, "Fizz");
  assert.equal(steps[5].output, "Buzz");
  assert.deepEqual(steps[5].completed.map((item) => item.output), [
    "1", "2", "Fizz", "4", "Buzz",
  ]);
});

test("buildFizzBuzzSteps supports a range that starts above one", () => {
  const steps = buildFizzBuzzSteps({ start: 10, end: 14 });
  assert.equal(steps.length, 7);
  assert.equal(steps[1].current, 10);
  assert.equal(steps[5].current, 14);
  assert.equal(steps.at(-1).answer, "Buzz 11 Fizz 13 14");
  assert.deepEqual(steps.at(-1).counts, { fizz: 1, buzz: 1, fizzbuzz: 0, number: 3 });
  assert.equal(steps[1].completed[0].number, 10);
});

test("100 randomized ranges have consistent sequence, counts and steps", () => {
  const rng = seededRng(412);
  for (let round = 0; round < 100; round += 1) {
    const start = 1 + Math.floor(rng() * 20);
    const end = start + Math.floor(rng() * 25);
    const sequence = buildFizzBuzzSequence({ start, end });
    const steps = buildFizzBuzzSteps({ start, end });

    assert.equal(sequence.length, end - start + 1);
    assert.equal(steps.length, sequence.length + 2);
    assert.equal(steps[0].kind, "intro");
    assert.equal(steps[0].next, start);
    assert.equal(steps.at(-1).kind, "done");
    assert.equal(steps.at(-1).answer, sequence.map((item) => item.output).join(" "));
    assert.deepEqual(steps.at(-1).completed, sequence);
    assert.equal(steps.at(-1).counts.fizz + steps.at(-1).counts.buzz + steps.at(-1).counts.fizzbuzz + steps.at(-1).counts.number, sequence.length);

    for (let index = 0; index < sequence.length; index += 1) {
      const step = steps[index + 1];
      const item = sequence[index];
      assert.equal(step.current, item.number);
      assert.equal(step.modA, item.modA);
      assert.equal(step.modB, item.modB);
      assert.equal(step.output, item.output);
      assert.equal(step.completed.length, index + 1);
      assert.deepEqual(step.completed.map((entry) => entry.output), sequence.slice(0, index + 1).map((entry) => entry.output));
      assert.equal(step.counts.fizz + step.counts.buzz + step.counts.fizzbuzz + step.counts.number, index + 1);
      assert.equal(step.next, index + 1 < sequence.length ? sequence[index + 1].number : null);
    }
  }
});