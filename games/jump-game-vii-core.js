// Jump Game VII (#1871): reachability with a min/max jump range.
// Pure, DOM-free core shared by the UI and tests.

export const LIMITS = Object.freeze({
  minN: 2,
  maxN: 12,
  minJump: 1,
  maxMinJump: 3,
  maxJump: 8,
  defaultN: 8,
  defaultMinJump: 1,
  defaultMaxJump: 3,
  defaultMaxLength: 10,
  defaultMaxMinJump: 3,
  defaultMaxMaxJump: 5,
});

// Curated default: solvable, with a blocked landing at index 2 and another
// at index 5 so the step-through has visible false cases before the answer.
export const DEFAULT_BOARD = Object.freeze({ s: "00100100", minJump: 1, maxJump: 3 });

export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(rng, min, max) {
  if (typeof rng !== "function") throw new TypeError("rng must be a function");
  if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
    throw new RangeError("invalid integer range");
  }
  return min + Math.floor(rng() * (max - min + 1));
}

export function isValidBoard(board) {
  if (!board || typeof board !== "object") return false;
  const { s, minJump, maxJump } = board;
  if (typeof s !== "string") return false;
  if (s.length < LIMITS.minN || s.length > LIMITS.maxN) return false;
  if (!/^[01]+$/.test(s) || s[0] !== "0") return false;
  if (!Number.isInteger(minJump) || !Number.isInteger(maxJump)) return false;
  if (minJump < LIMITS.minJump || minJump > LIMITS.maxMinJump) return false;
  if (maxJump < LIMITS.minJump || maxJump > LIMITS.maxJump) return false;
  if (minJump > maxJump) return false;
  if (maxJump >= s.length) return false;
  return true;
}

function assertValidBoard(board) {
  if (!isValidBoard(board)) {
    throw new Error(
      "Invalid board: expected s[0] === '0', s in {0,1}, 2 <= n <= 12, 1 <= minJump <= min(3,maxJump), and maxJump < n.",
    );
  }
}

// Independent-of-buildSteps oracle used by the step builder: scan the allowed
// source range for each target. The UI shows this same window scan.
export function solve(board) {
  assertValidBoard(board);
  const { s, minJump, maxJump } = board;
  const n = s.length;
  const reachable = new Array(n).fill(false);
  reachable[0] = true;

  for (let i = 1; i < n; i += 1) {
    const start = Math.max(0, i - maxJump);
    const end = i - minJump;
    let window = 0;
    for (let j = start; j <= end; j += 1) {
      if (reachable[j]) window += 1;
    }
    reachable[i] = s[i] === "0" && window > 0;
  }

  return { reachable, answer: reachable[n - 1], n, s, minJump, maxJump };
}

export function buildSteps(board) {
  assertValidBoard(board);
  const { s, minJump, maxJump } = board;
  const n = s.length;
  const { reachable, answer } = solve(board);
  const steps = [];

  const introReachable = new Array(n).fill(null);
  introReachable[0] = true;
  steps.push({
    kind: "intro",
    index: -1,
    s,
    minJump,
    maxJump,
    n,
    reachable: introReachable,
    answer: null,
    allowedStart: 0,
    allowedEnd: -1,
    sources: [],
    windowBefore: 0,
    char: s[0],
    blockedByOne: false,
    reachableAfter: true,
    startIndex: 0,
    targetIndex: n - 1,
  });

  for (let i = 1; i < n; i += 1) {
    const start = Math.max(0, i - maxJump);
    const end = i - minJump;
    const sources = [];
    for (let j = start; j <= end; j += 1) {
      if (reachable[j]) sources.push(j);
    }
    const windowBefore = sources.length;
    const char = s[i];
    const blockedByOne = char === "1";
    const reachableAfter = !blockedByOne && windowBefore > 0;
    const prefix = new Array(n).fill(null);
    for (let k = 0; k <= i; k += 1) prefix[k] = reachable[k];

    steps.push({
      kind: "index",
      index: i,
      s,
      minJump,
      maxJump,
      n,
      reachable: prefix,
      answer: null,
      allowedStart: start,
      allowedEnd: end,
      sources,
      windowBefore,
      char,
      blockedByOne,
      reachableAfter,
    });
  }

  const trueCount = reachable.filter(Boolean).length;
  steps.push({
    kind: "done",
    index: n - 1,
    s,
    minJump,
    maxJump,
    n,
    reachable: reachable.slice(),
    answer,
    allowedStart: 0,
    allowedEnd: -1,
    sources: [],
    windowBefore: 0,
    char: s[n - 1],
    blockedByOne: s[n - 1] === "1",
    reachableAfter: answer,
    startIndex: 0,
    targetIndex: n - 1,
    reachableCount: trueCount,
    falseCount: n - trueCount,
    targetChar: s[n - 1],
  });

  return { steps, answer, reachable: reachable.slice() };
}

const TRUE_WORDS = new Set(["true", "1", "yes", "y", "ใช่", "จริง", "ถูก"]);
const FALSE_WORDS = new Set(["false", "0", "no", "n", "ไม่ใช่", "เท็จ", "ผิด"]);

export function parseBooleanAnswer(raw) {
  const value = String(raw ?? "").trim().toLowerCase();
  if (value === "") return { ok: false, code: "empty" };
  if (TRUE_WORDS.has(value)) return { ok: true, value: true };
  if (FALSE_WORDS.has(value)) return { ok: true, value: false };
  return { ok: false, code: "invalid" };
}

export function generateProblem({ rng, n, minJump, maxJump }) {
  if (typeof rng !== "function") throw new TypeError("rng must be a function");
  if (!Number.isInteger(n) || n < LIMITS.minN || n > LIMITS.maxN) {
    throw new RangeError(`n must be an integer in ${LIMITS.minN}–${LIMITS.maxN}`);
  }
  if (!Number.isInteger(minJump) || minJump < LIMITS.minJump || minJump > LIMITS.maxMinJump) {
    throw new RangeError(`minJump must be an integer in ${LIMITS.minJump}–${LIMITS.maxMinJump}`);
  }
  if (!Number.isInteger(maxJump) || maxJump < LIMITS.minJump || maxJump > LIMITS.maxJump) {
    throw new RangeError(`maxJump must be an integer in ${LIMITS.minJump}–${LIMITS.maxJump}`);
  }
  if (minJump > maxJump || maxJump >= n) {
    throw new RangeError("require minJump <= maxJump < n");
  }

  const chars = ["0"];
  for (let i = 1; i < n; i += 1) chars.push(rng() < 0.5 ? "0" : "1");
  return { s: chars.join(""), minJump, maxJump };
}

export function generateRandomProblem({
  rng = Math.random,
  maxLength = LIMITS.maxN,
  maxMinJump = LIMITS.maxMinJump,
  maxMaxJump = LIMITS.maxJump,
} = {}) {
  if (typeof rng !== "function") throw new TypeError("rng must be a function");
  if (!Number.isInteger(maxLength) || maxLength < LIMITS.minN || maxLength > LIMITS.maxN) {
    throw new RangeError(`maxLength must be an integer in ${LIMITS.minN}–${LIMITS.maxN}`);
  }
  if (!Number.isInteger(maxMinJump) || maxMinJump < LIMITS.minJump || maxMinJump > LIMITS.maxMinJump) {
    throw new RangeError(`maxMinJump must be an integer in ${LIMITS.minJump}–${LIMITS.maxMinJump}`);
  }
  if (!Number.isInteger(maxMaxJump) || maxMaxJump < LIMITS.minJump || maxMaxJump > LIMITS.maxJump) {
    throw new RangeError(`maxMaxJump must be an integer in ${LIMITS.minJump}–${LIMITS.maxJump}`);
  }

  const n = randomInt(rng, LIMITS.minN, maxLength);
  const upperMin = Math.min(maxMinJump, maxMaxJump, n - 1);
  if (upperMin < LIMITS.minJump) {
    throw new RangeError("no valid minJump/maxJump exists inside the ceilings");
  }
  const minJump = randomInt(rng, LIMITS.minJump, upperMin);
  const maxJump = randomInt(rng, minJump, Math.min(maxMaxJump, n - 1));
  return generateProblem({ rng, n, minJump, maxJump });
}