export const MIN_LENGTH = 2;
export const MAX_LENGTH = 10;
export const MIN_K = 1;
export const MAX_K = 10;
export const MAX_VALUE = 99;
export const DEFAULT_LENGTH = 6;
export const DEFAULT_K = 3;

function randomInt(minimum, maximum, rng) {
  return Math.floor(rng() * (maximum - minimum + 1)) + minimum;
}

function assertValid(values, k) {
  if (!Array.isArray(values) || values.length < MIN_LENGTH || values.length > MAX_LENGTH) {
    throw new RangeError(`values.length must be between ${MIN_LENGTH} and ${MAX_LENGTH}`);
  }
  const seen = new Set();
  for (const value of values) {
    if (!Number.isInteger(value) || value < 1 || value > MAX_VALUE) {
      throw new RangeError(`every value must be an integer in 1..${MAX_VALUE}`);
    }
    if (seen.has(value)) throw new RangeError("values must be distinct");
    seen.add(value);
  }
  if (!Number.isInteger(k) || k < MIN_K || k > MAX_K) {
    throw new RangeError(`k must be an integer between ${MIN_K} and ${MAX_K}`);
  }
}

function range(start, stop) {
  return Array.from({ length: stop - start + 1 }, (_, index) => start + index);
}

function shuffled(items, rng) {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(rng() * (index + 1));
    [result[index], result[swapWith]] = [result[swapWith], result[index]];
  }
  return result;
}

/**
 * Build the explicit walkthrough for the array game.
 *
 * The champion starts as arr[0] with a streak of 0. Each new player is compared
 * with the current champion: the larger value keeps the title and gains a win,
 * the smaller value becomes the new champion with a streak of 1. The first
 * champion to reach k wins; if the array is exhausted first, the largest value
 * wins (the champion is then necessarily the maximum).
 */
export function buildWinnerSteps(values, k) {
  assertValid(values, k);
  const arr = values.slice();
  const n = arr.length;
  let champion = arr[0];
  let streak = 0;

  const steps = [
    {
      kind: "intro",
      n,
      k,
      values: arr.slice(),
      champion,
      streak: 0,
      nextIndex: 1,
      remaining: arr.slice(1),
      comparisons: 0,
    },
  ];

  let comparisons = 0;
  for (let index = 1; index < n; index += 1) {
    const challenger = arr[index];
    const championBefore = champion;
    const streakBefore = streak;
    const championWon = champion > challenger;
    if (championWon) streak += 1;
    else {
      champion = challenger;
      streak = 1;
    }
    comparisons += 1;

    const decided = streak === k;
    steps.push({
      kind: "compare",
      n,
      k,
      values: arr.slice(),
      index,
      position: index + 1,
      challenger,
      championBefore,
      championWon,
      streakBefore,
      streakAfter: streak,
      championAfter: champion,
      decided,
      winner: decided ? champion : null,
      comparisons,
    });

    if (decided) break;
  }

  const last = steps[steps.length - 1];
  const maxValue = Math.max(...arr);
  const maxIndex = arr.indexOf(maxValue);
  steps.push({
    kind: "done",
    n,
    k,
    values: arr.slice(),
    winner: last.decided ? last.winner : maxValue,
    reason: last.decided ? "k-streak" : "max",
    comparisons,
    champion: last.championAfter,
    streak: last.streakAfter,
    maxValue,
    maxIndex,
  });

  return steps;
}

/**
 * Randomized instance inside the game caps. The k >= n case is mixed in on
 * purpose so the "largest value wins" branch stays reachable; it never leaves
 * the inclusive bounds. maxLength/maxK are inclusive ceilings.
 */
export function randomizeBoard(rng = Math.random, maxLength = MAX_LENGTH, maxK = MAX_K) {
  const safeMaxLength = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.trunc(Number(maxLength)) || MAX_LENGTH));
  const safeMaxK = Math.min(MAX_K, Math.max(MIN_K, Math.trunc(Number(maxK)) || MAX_K));
  const length = randomInt(MIN_LENGTH, safeMaxLength, rng);
  const values = shuffled(range(1, MAX_VALUE), rng).slice(0, length);
  let k = randomInt(MIN_K, safeMaxK, rng);
  if (safeMaxK >= length && rng() < 0.35) k = randomInt(length, safeMaxK, rng);
  return { values, k };
}