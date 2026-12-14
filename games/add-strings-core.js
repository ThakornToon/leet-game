export const MIN_LENGTH = 1;
export const MAX_LENGTH = 18;

export function normalizeNumberString(value) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new RangeError("number string must contain only digits");
  }
  const normalized = value.replace(/^0+(?=\d)/, "");
  if (normalized.length > MAX_LENGTH) {
    throw new RangeError(`number string must be at most ${MAX_LENGTH} digits`);
  }
  return normalized;
}

export function validateNumberString(value) {
  try {
    return { ok: true, value: normalizeNumberString(value) };
  } catch {
    return { ok: false, value: null };
  }
}

function digitAt(value, place) {
  const index = value.length - 1 - place;
  return index >= 0 ? Number(value[index]) : 0;
}

function hasDigitAt(value, place) {
  return place < value.length;
}

function randomDigit(rng) {
  return Math.floor(rng() * 10);
}

export function randomizeAddStringsParams(rng = Math.random) {
  const makeNumber = () => {
    const length = 2 + Math.floor(rng() * 7); // 2..8
    let value = String(1 + Math.floor(rng() * 9));
    for (let index = 1; index < length; index += 1) {
      value += String(randomDigit(rng));
    }
    return value;
  };
  return { num1: makeNumber(), num2: makeNumber() };
}

function totalColumnCount(left, right) {
  const maxLength = Math.max(left.length, right.length);
  let carry = 0;
  let columns = 0;
  for (let place = 0; place < maxLength; place += 1) {
    carry = Math.floor((digitAt(left, place) + digitAt(right, place) + carry) / 10);
    columns += 1;
  }
  return columns + (carry > 0 ? 1 : 0);
}

export function buildAddStringsSteps(num1, num2) {
  const left = normalizeNumberString(num1);
  const right = normalizeNumberString(num2);
  const totalColumns = totalColumnCount(left, right);
  const steps = [
    {
      kind: "intro",
      index: 0,
      num1: left,
      num2: right,
      totalColumns,
      activePlace: null,
      partialResult: "",
      carryCount: 0,
    },
  ];

  let carry = 0;
  let carryCount = 0;
  let partialResult = "";

  for (let place = 0; place < totalColumns; place += 1) {
    const d1 = digitAt(left, place);
    const d2 = digitAt(right, place);
    const sum = d1 + d2 + carry;
    const digitOut = sum % 10;
    const carryOut = Math.floor(sum / 10);
    if (carryOut > 0) carryCount += 1;
    partialResult = String(digitOut) + partialResult;
    steps.push({
      kind: "step",
      index: place + 1,
      place,
      num1: left,
      num2: right,
      hasDigit1: hasDigitAt(left, place),
      hasDigit2: hasDigitAt(right, place),
      d1,
      d2,
      carryIn: carry,
      sum,
      digitOut,
      carryOut,
      partialResult,
      carryCount,
      activePlace: place,
      nextPlace: place + 1 < totalColumns ? place + 1 : null,
      nextKind: place + 1 < totalColumns ? "step" : "done",
    });
    carry = carryOut;
  }

  steps.push({
    kind: "done",
    index: totalColumns + 1,
    num1: left,
    num2: right,
    totalColumns,
    activePlace: null,
    partialResult: partialResult,
    carryCount,
    answer: partialResult,
  });

  return steps;
}