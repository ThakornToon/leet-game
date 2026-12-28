// Sum Game (#1927) — pure rules, analysis, and step model. No DOM.
export const LIMITS = {
  minLength: 4,
  maxLength: 12,
  minQuestionMarks: 0,
  maxQuestionMarks: 6,
  defaultMaxLength: 12,
  defaultMaxQuestionMarks: 6,
  defaultQuestion: "1?2?4?5?",
};

export function createRng(seed) {
  let state = seed >>> 0;
  return function rng() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(minimum, maximum, random = Math.random) {
  return Math.floor(random() * (maximum - minimum + 1)) + minimum;
}

export function isValidNumberString(value, { minLength = 2, maxLength = 12 } = {}) {
  if (typeof value !== "string") return false;
  if (value.length < minLength || value.length > maxLength) return false;
  if (value.length % 2 !== 0) return false;
  return /^[0-9?]+$/.test(value);
}

// Exact game outcome for a state described by the two known sums and the
// number of empty slots in each half. The four numbers are enough: the
// identities of the slots do not change the sums or the remaining moves.
export function evaluateGame({ s1, s2, q1, q2 }) {
  if (![s1, s2, q1, q2].every(Number.isInteger)) {
    throw new Error("s1, s2, q1 and q2 must be integers.");
  }
  if (s1 < 0 || s2 < 0 || q1 < 0 || q2 < 0) {
    throw new Error("s1, s2, q1 and q2 must be non-negative.");
  }

  const totalQ = q1 + q2;
  const diff = s1 - s2;
  const qdiff = q2 - q1;
  const lhs = 2 * diff;
  const rhs = 9 * qdiff;
  const balanced = lhs === rhs;
  const bobWins = totalQ % 2 === 0 && balanced;

  return { totalQ, diff, qdiff, lhs, rhs, balanced, equal: balanced, bobWins, aliceWins: !bobWins };
}

export function analyze(num) {
  if (typeof num !== "string" || num.length === 0 || num.length % 2 !== 0) {
    throw new Error("The number string must be non-empty and have an even length.");
  }
  if (!/^[0-9?]+$/.test(num)) {
    throw new Error("The number string may contain only digits and ?.");
  }

  const half = num.length / 2;
  const left = num.slice(0, half);
  const right = num.slice(half);
  const countQuestion = (value) => [...value].filter((char) => char === "?").length;
  const sumDigits = (value) =>
    [...value].filter((char) => char !== "?").reduce((total, char) => total + Number(char), 0);

  const q1 = countQuestion(left);
  const q2 = countQuestion(right);
  const s1 = sumDigits(left);
  const s2 = sumDigits(right);

  return {
    num,
    length: num.length,
    half,
    left,
    right,
    q1,
    q2,
    s1,
    s2,
    ...evaluateGame({ s1, s2, q1, q2 }),
  };
}

export function buildSteps(num) {
  const data = analyze(num);
  const steps = [
    { ...data, kind: "intro", index: 0, focus: "halves" },
    { ...data, kind: "counts", index: 1, focus: "question" },
    { ...data, kind: "sums", index: 2, focus: "digit" },
    { ...data, kind: "parity", index: 3, focus: "question", parity: data.totalQ % 2, winner: "alice", reason: "last-move" },
  ];

  if (data.totalQ % 2 === 1) {
    steps.push({
      ...data,
      kind: "done",
      index: 4,
      focus: "result",
      winner: "alice",
      reason: "last-move",
    });
  } else {
    steps.push({
      ...data,
      kind: "balance",
      index: 4,
      focus: "question",
      lhs: data.lhs,
      rhs: data.rhs,
      equal: data.balanced,
      bobWins: data.bobWins,
      winner: data.bobWins ? "bob" : "alice",
      reason: data.bobWins ? "balance" : "gap",
    });
    steps.push({
      ...data,
      kind: "done",
      index: 5,
      focus: "result",
      winner: data.bobWins ? "bob" : "alice",
      reason: data.bobWins ? "balance" : "gap",
    });
  }

  const totalSteps = steps.length;
  steps.forEach((step, index) => {
    step.index = index;
    step.totalSteps = totalSteps;
  });

  return {
    steps,
    answer: steps[steps.length - 1].winner,
    totalSteps,
    ...data,
  };
}

export function generateRandomProblem(
  maxLength = LIMITS.maxLength,
  maxQuestionMarks = LIMITS.maxQuestionMarks,
  random = Math.random,
) {
  if (!Number.isInteger(maxLength) || maxLength < LIMITS.minLength || maxLength > LIMITS.maxLength || maxLength % 2 !== 0) {
    throw new Error(`maxLength must be an even integer from ${LIMITS.minLength} to ${LIMITS.maxLength}.`);
  }
  if (
    !Number.isInteger(maxQuestionMarks) ||
    maxQuestionMarks < LIMITS.minQuestionMarks ||
    maxQuestionMarks > LIMITS.maxQuestionMarks
  ) {
    throw new Error(`maxQuestionMarks must be an integer from ${LIMITS.minQuestionMarks} to ${LIMITS.maxQuestionMarks}.`);
  }

  const lengths = [];
  for (let length = LIMITS.minLength; length <= maxLength; length += 2) lengths.push(length);
  const length = lengths[Math.floor(random() * lengths.length)];
  const questionMarks = randomInt(LIMITS.minQuestionMarks, Math.min(maxQuestionMarks, length), random);

  const chars = Array.from({ length }, () => String(randomInt(0, 9, random)));
  const positions = Array.from({ length }, (_, index) => index);
  for (let index = positions.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(random() * (index + 1));
    [positions[index], positions[swapWith]] = [positions[swapWith], positions[index]];
  }
  for (let index = 0; index < questionMarks; index += 1) chars[positions[index]] = "?";

  return { num: chars.join(""), length, questionMarks };
}