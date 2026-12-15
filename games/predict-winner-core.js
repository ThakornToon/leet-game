export const MIN_LENGTH = 1;
export const MAX_LENGTH = 10;
export const MIN_VALUE = 0;
export const MAX_VALUE = 20;

function normalizeValues(input = {}) {
  const values = Array.isArray(input) ? input : input?.nums;
  if (!Array.isArray(values) || values.length < MIN_LENGTH || values.length > MAX_LENGTH) {
    return { ok: false, error: "length" };
  }
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
      return { ok: false, error: "value", index };
    }
  }
  return { ok: true, nums: values.slice(), n: values.length, total: values.reduce((sum, value) => sum + value, 0) };
}

export function normalizeInstance(input = {}) {
  const normalized = normalizeValues(input);
  if (!normalized.ok) return normalized;
  return { ok: true, nums: normalized.nums, n: normalized.n, total: normalized.total };
}

export function solvePredictWinner(input = {}) {
  const normalized = normalizeInstance(input);
  if (!normalized.ok) throw new TypeError(`invalid instance: ${normalized.error}`);

  const { nums, n, total } = normalized;
  const dp = Array.from({ length: n }, () => Array(n).fill(0));

  for (let length = 1; length <= n; length += 1) {
    for (let i = 0; i + length <= n; i += 1) {
      const j = i + length - 1;
      if (length === 1) {
        dp[i][j] = nums[i];
        continue;
      }
      const left = nums[i] - dp[i + 1][j];
      const right = nums[j] - dp[i][j - 1];
      dp[i][j] = Math.max(left, right);
    }
  }

  const diff = dp[0][n - 1];
  const player1 = (total + diff) / 2;
  const player2 = (total - diff) / 2;
  const answer = diff >= 0;
  const tie = diff === 0;

  const moves = [];
  let i = 0;
  let j = n - 1;
  let player = 1;
  while (i <= j) {
    let side;
    if (i === j) {
      side = "left";
    } else {
      const left = nums[i] - dp[i + 1][j];
      const right = nums[j] - dp[i][j - 1];
      side = left >= right ? "left" : "right";
    }
    const index = side === "left" ? i : j;
    const value = nums[index];
    moves.push({ player, side, index, value });
    if (side === "left") i += 1;
    else j -= 1;
    player = 3 - player;
  }

  return { nums, n, total, dp, diff, player1, player2, answer, tie, winner: answer ? "Player 1" : "Player 2", moves };
}

export function buildSteps(input = {}) {
  const solution = solvePredictWinner(input);
  const { nums, n, total, dp, diff, player1, player2, answer, tie, winner, moves } = solution;
  const empty = () => Array.from({ length: n }, () => Array(n).fill(0));
  const clone = (table) => table.map((row) => row.slice());
  const initial = empty();
  const steps = [{
    kind: "intro",
    index: 0,
    nums,
    n,
    total,
    table: initial,
    before: initial,
    after: initial,
    updated: [],
    current: null,
    used: [],
    value: null,
    left: null,
    right: null,
    choice: null,
    tie: false,
    answer: null,
    diff: null,
    player1: null,
    player2: null,
    winner: null,
    moves: [],
  }];

  const working = empty();
  let cellIndex = 0;
  for (let length = 1; length <= n; length += 1) {
    for (let i = 0; i + length <= n; i += 1) {
      const j = i + length - 1;
      const before = clone(working);
      let value;
      let left = null;
      let right = null;
      let choice;

      if (length === 1) {
        value = nums[i];
        choice = "base";
      } else {
        left = nums[i] - working[i + 1][j];
        right = nums[j] - working[i][j - 1];
        value = Math.max(left, right);
        choice = left >= right ? "left" : "right";
      }

      working[i][j] = value;
      const after = clone(working);
      cellIndex += 1;
      steps.push({
        kind: "cell",
        index: cellIndex,
        i,
        j,
        length,
        nums,
        n,
        total,
        before,
        after,
        table: after,
        updated: [{ row: i, column: j, before: 0, after: value }],
        current: { row: i, column: j },
        used: length === 1 ? [] : [{ row: i + 1, column: j }, { row: i, column: j - 1 }],
        value,
        left,
        right,
        choice,
        tie: length > 1 && left === right,
        answer: null,
        diff: null,
        player1: null,
        player2: null,
        winner: null,
        moves: [],
      });
    }
  }

  steps.push({
    kind: "done",
    index: cellIndex + 1,
    nums,
    n,
    total,
    before: clone(dp),
    after: clone(dp),
    table: clone(dp),
    updated: [],
    current: { row: 0, column: n - 1 },
    used: [],
    value: diff,
    left: null,
    right: null,
    choice: "done",
    tie,
    answer,
    diff,
    player1,
    player2,
    winner,
    moves,
  });

  return steps;
}

function randomInteger(minimum, maximum, random) {
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random must return a number from 0 inclusive to 1 exclusive");
  }
  return Math.floor(sample * (maximum - minimum + 1)) + minimum;
}

function validateLimit(value, name, minimum, maximum) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${name} must be an integer from ${minimum} to ${maximum}`);
  }
}

function fallbackInstance({ maxLength, maxValue }) {
  if (maxLength >= 3 && maxValue >= 3) return { nums: [1, 2, 3] };
  if (maxLength >= 2 && maxValue >= 1) return { nums: [0, 1] };
  if (maxLength >= 1) return { nums: [Math.min(1, maxValue)] };
  return { nums: [0] };
}

export function randomizePredictWinner({
  maxLength = 6,
  maxValue = 20,
  random = Math.random,
} = {}) {
  if (typeof random !== "function") throw new TypeError("random must be a function");
  validateLimit(maxLength, "maxLength", MIN_LENGTH, MAX_LENGTH);
  validateLimit(maxValue, "maxValue", MIN_VALUE, MAX_VALUE);

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const length = randomInteger(MIN_LENGTH, maxLength, random);
    const nums = Array.from({ length }, () => randomInteger(MIN_VALUE, maxValue, random));
    const normalized = normalizeInstance({ nums });
    if (!normalized.ok) continue;
    if (maxLength === 1) return { nums };
    if (maxValue === 0) return { nums };
    if (length >= 2 && nums.some((value) => value > 0)) return { nums };
  }

  return fallbackInstance({ maxLength, maxValue });
}