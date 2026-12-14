export const FIZZ_DIVISOR = 3;
export const BUZZ_DIVISOR = 5;
export const MIN_END = 5;
export const MAX_END = 40;

function requirePositiveInteger(value, label) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive integer`);
  }
}

function requireRange(start, end) {
  if (!Number.isInteger(start) || start < 1) {
    throw new RangeError("start must be a positive integer");
  }
  if (!Number.isInteger(end) || end < 1) {
    throw new RangeError("end must be a positive integer");
  }
  if (end < start) {
    throw new RangeError("end must be greater than or equal to start");
  }
}

export function classifyNumber(number, divisorA = FIZZ_DIVISOR, divisorB = BUZZ_DIVISOR) {
  requirePositiveInteger(number, "number");
  requirePositiveInteger(divisorA, "divisorA");
  requirePositiveInteger(divisorB, "divisorB");

  const modA = number % divisorA;
  const modB = number % divisorB;
  const isFizz = modA === 0;
  const isBuzz = modB === 0;
  const isFizzBuzz = isFizz && isBuzz;

  return {
    number,
    modA,
    modB,
    isFizz,
    isBuzz,
    isFizzBuzz,
    output: isFizzBuzz ? "FizzBuzz" : isFizz ? "Fizz" : isBuzz ? "Buzz" : String(number),
  };
}

export function buildFizzBuzzSequence({
  start = 1,
  end = 20,
  divisorA = FIZZ_DIVISOR,
  divisorB = BUZZ_DIVISOR,
} = {}) {
  requireRange(start, end);
  requirePositiveInteger(divisorA, "divisorA");
  requirePositiveInteger(divisorB, "divisorB");

  const sequence = [];
  for (let number = start; number <= end; number += 1) {
    sequence.push(classifyNumber(number, divisorA, divisorB));
  }
  return sequence;
}

function emptyCounts() {
  return { fizz: 0, buzz: 0, fizzbuzz: 0, number: 0 };
}

function countOutputs(items) {
  const counts = emptyCounts();
  for (const item of items) {
    if (item.isFizzBuzz) counts.fizzbuzz += 1;
    else if (item.isFizz) counts.fizz += 1;
    else if (item.isBuzz) counts.buzz += 1;
    else counts.number += 1;
  }
  return counts;
}

export function buildFizzBuzzSteps({
  start = 1,
  end = 20,
  divisorA = FIZZ_DIVISOR,
  divisorB = BUZZ_DIVISOR,
} = {}) {
  requireRange(start, end);
  requirePositiveInteger(divisorA, "divisorA");
  requirePositiveInteger(divisorB, "divisorB");

  const sequence = buildFizzBuzzSequence({ start, end, divisorA, divisorB });
  const steps = [
    {
      kind: "intro",
      index: 0,
      start,
      end,
      current: null,
      number: null,
      modA: null,
      modB: null,
      isFizz: false,
      isBuzz: false,
      isFizzBuzz: false,
      output: null,
      completed: [],
      counts: emptyCounts(),
      next: sequence[0]?.number ?? null,
      nextKind: sequence.length ? "number" : "done",
    },
  ];

  sequence.forEach((item, index) => {
    const completed = sequence.slice(0, index + 1);
    const isLast = index === sequence.length - 1;
    steps.push({
      kind: "step",
      index: index + 1,
      start,
      end,
      current: item.number,
      number: item.number,
      modA: item.modA,
      modB: item.modB,
      isFizz: item.isFizz,
      isBuzz: item.isBuzz,
      isFizzBuzz: item.isFizzBuzz,
      output: item.output,
      completed,
      counts: countOutputs(completed),
      next: isLast ? null : sequence[index + 1].number,
      nextKind: isLast ? "done" : "number",
    });
  });

  steps.push({
    kind: "done",
    index: sequence.length,
    start,
    end,
    current: null,
    number: null,
    modA: null,
    modB: null,
    isFizz: false,
    isBuzz: false,
    isFizzBuzz: false,
    output: null,
    completed: sequence,
    counts: countOutputs(sequence),
    answer: sequence.map((item) => item.output).join(" "),
    next: null,
    nextKind: "done",
  });

  return steps;
}