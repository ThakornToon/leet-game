export const MIN_CUTS = 1;
export const MAX_CUTS = 6;
export const MIN_LENGTH = 5;
export const MAX_LENGTH = 30;
export const DEFAULT_LENGTH = 10;
export const DEFAULT_CUTS = Object.freeze([2, 4, 7]);

function randomInt(minimum, maximum, rng) {
  return Math.floor(rng() * (maximum - minimum + 1)) + minimum;
}

function clamp(value, fallback, minimum, maximum) {
  const parsed = Math.trunc(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

export function normalizeStickInput(length, cuts) {
  const n = Number(length);
  if (!Number.isInteger(n) || n < MIN_LENGTH || n > MAX_LENGTH) {
    throw new RangeError(`length must be an integer between ${MIN_LENGTH} and ${MAX_LENGTH}`);
  }
  if (!Array.isArray(cuts) || cuts.length < MIN_CUTS || cuts.length > MAX_CUTS) {
    throw new RangeError(`cuts must contain between ${MIN_CUTS} and ${MAX_CUTS} entries`);
  }
  const seen = new Set();
  const sorted = [];
  for (const raw of cuts) {
    const value = Number(raw);
    if (!Number.isInteger(value) || value <= 0 || value >= n) {
      throw new RangeError(`every cut must be an integer strictly between 0 and ${n}`);
    }
    if (seen.has(value)) throw new RangeError("cuts must be distinct");
    seen.add(value);
    sorted.push(value);
  }
  sorted.sort((a, b) => a - b);
  return { length: n, cuts: sorted };
}

function snapshot(table) {
  return table.map((row) => row.slice());
}

/**
 * Build the interval-DP walkthrough for "Minimum Cost to Cut a Stick".
 *
 * The stick endpoints 0 and n are always present, so the working points are
 * [0, ...cuts, n]. For an interval [i, j] the cost of the first cut is the
 * whole piece length (points[j] - points[i]); the left and right pieces are
 * solved recursively. dp[i][j] = min over k in (i, j) of
 * dp[i][k] + dp[k][j] + (points[j] - points[i]).
 */
export function buildStickSteps(length, cuts) {
  const { length: n, cuts: sortedCuts } = normalizeStickInput(length, cuts);
  const points = [0, ...sortedCuts, n];
  const m = points.length;
  const dp = Array.from({ length: m }, () => Array(m).fill(0));
  const cellCount = ((m - 1) * (m - 2)) / 2;

  const steps = [
    {
      kind: "intro",
      length: n,
      cuts: sortedCuts.slice(),
      points: points.slice(),
      m,
      cellCount,
      dp: snapshot(dp),
    },
  ];

  for (let span = 2; span < m; span += 1) {
    for (let i = 0; i + span < m; i += 1) {
      const j = i + span;
      const cost = points[j] - points[i];
      const candidates = [];
      let bestK = i + 1;
      let bestValue = Infinity;
      const tied = [];
      for (let k = i + 1; k < j; k += 1) {
        const left = dp[i][k];
        const right = dp[k][j];
        const total = left + right + cost;
        candidates.push({ k, left, right, cost, total });
        if (total < bestValue) {
          bestValue = total;
          bestK = k;
          tied.length = 0;
          tied.push(k);
        } else if (total === bestValue) {
          tied.push(k);
        }
      }
      const tableBefore = snapshot(dp);
      dp[i][j] = bestValue;
      steps.push({
        kind: "cell",
        length: n,
        cuts: sortedCuts.slice(),
        points: points.slice(),
        m,
        i,
        j,
        span,
        cost,
        candidates,
        bestK,
        bestValue,
        tied,
        tableBefore,
        tableAfter: snapshot(dp),
      });
    }
  }

  steps.push({
    kind: "done",
    length: n,
    cuts: sortedCuts.slice(),
    points: points.slice(),
    m,
    answer: dp[0][m - 1],
    cellCount,
    dp: snapshot(dp),
  });

  return steps;
}

/**
 * Random instance inside the inclusive caps. The cut count is capped by the
 * available interior positions (length - 1) so a generated board is always
 * valid; neither cap is forced.
 */
export function randomizeBoard(rng = Math.random, maxCuts = MAX_CUTS, maxLength = MAX_LENGTH) {
  const safeMaxCuts = clamp(maxCuts, MAX_CUTS, MIN_CUTS, MAX_CUTS);
  const safeMaxLength = clamp(maxLength, MAX_LENGTH, MIN_LENGTH, MAX_LENGTH);
  const length = randomInt(MIN_LENGTH, safeMaxLength, rng);
  const cutCap = Math.min(safeMaxCuts, length - 1);
  const count = randomInt(MIN_CUTS, cutCap, rng);
  const pool = Array.from({ length: length - 1 }, (_, index) => index + 1);
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(rng() * (index + 1));
    [pool[index], pool[swapWith]] = [pool[swapWith], pool[index]];
  }
  const cuts = pool.slice(0, count).sort((a, b) => a - b);
  return { length, cuts };
}