export const MIN_N = 1;
export const MAX_N = 12;
export const MIN_VALUE = 1;
export const MAX_VALUE = 99;
export const DEFAULT_N = 6;
export const DEFAULT_VALUES = Object.freeze([6, 2, 3, 4, 5, 5]);

function randomInt(minimum, maximum, rng) {
  return Math.floor(rng() * (maximum - minimum + 1)) + minimum;
}

function clamp(value, fallback, minimum, maximum) {
  const parsed = Math.trunc(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

export function normalizeBoard(n, values) {
  const size = Number(n);
  if (!Number.isInteger(size) || size < MIN_N || size > MAX_N) {
    throw new RangeError(`n must be an integer between ${MIN_N} and ${MAX_N}`);
  }
  if (!Array.isArray(values) || values.length !== size) {
    throw new RangeError(`values must contain exactly ${size} entries`);
  }
  const normalized = values.map((raw) => {
    const value = Number(raw);
    if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
      throw new RangeError(`every value must be an integer between ${MIN_VALUE} and ${MAX_VALUE}`);
    }
    return value;
  });
  const prefix = [0];
  for (const value of normalized) prefix.push(prefix.at(-1) + value);
  return { n: size, values: normalized, total: prefix.at(-1), prefix };
}

function snapshot(table) {
  return table.map((row) => row.slice());
}

function rangeSum(prefix, i, j) {
  return prefix[j + 1] - prefix[i];
}

/**
 * Build the interval-DP walkthrough for Stone Game V.
 *
 * dp[i][j] is Alice's best score on [i, j]. For each split k, Bob discards
 * the higher-sum side; when the sums tie, Alice chooses the side with the
 * better future score. The cell score is the kept sum plus the kept side's
 * dp, and the best split is the first k that reaches the cell maximum.
 */
export function buildStoneGameSteps(values) {
  const board = normalizeBoard(values.length, values);
  const { n, values: stones, total, prefix } = board;
  const dp = Array.from({ length: n }, () => Array(n).fill(0));
  const cellCount = (n * (n + 1)) / 2;
  const steps = [
    {
      kind: "intro",
      n,
      values: stones.slice(),
      total,
      prefix: prefix.slice(),
      cellCount,
      table: snapshot(dp),
    },
  ];
  const splitsByInterval = new Map();

  for (let i = 0; i < n; i += 1) {
    const tableBefore = snapshot(dp);
    dp[i][i] = 0;
    steps.push({
      kind: "cell",
      n,
      values: stones.slice(),
      total,
      prefix: prefix.slice(),
      i,
      j: i,
      length: 1,
      base: true,
      splits: [],
      bestK: null,
      bestValue: 0,
      tied: [],
      tie: false,
      tableBefore,
      tableAfter: snapshot(dp),
    });
  }

  for (let length = 2; length <= n; length += 1) {
    for (let i = 0; i + length <= n; i += 1) {
      const j = i + length - 1;
      const splits = [];
      let bestValue = 0;
      let bestK = i;
      const tied = [];
      for (let k = i; k < j; k += 1) {
        const leftSum = prefix[k + 1] - prefix[i];
        const rightSum = prefix[j + 1] - prefix[k + 1];
        const leftScore = leftSum + dp[i][k];
        const rightScore = rightSum + dp[k + 1][j];
        let keptSide;
        let discardedSide;
        let next;
        let future;
        let score;
        let sumsEqual = false;
        let chosenSide = null;
        let choiceTie = false;
        if (leftSum < rightSum) {
          keptSide = "left";
          discardedSide = "right";
          next = [i, k];
          future = dp[i][k];
          score = leftScore;
        } else if (leftSum > rightSum) {
          keptSide = "right";
          discardedSide = "left";
          next = [k + 1, j];
          future = dp[k + 1][j];
          score = rightScore;
        } else {
          sumsEqual = true;
          chosenSide = leftScore >= rightScore ? "left" : "right";
          keptSide = chosenSide;
          discardedSide = chosenSide === "left" ? "right" : "left";
          next = chosenSide === "left" ? [i, k] : [k + 1, j];
          future = dp[next[0]][next[1]];
          score = Math.max(leftScore, rightScore);
          choiceTie = leftScore === rightScore;
        }
        splits.push({
          k,
          leftSum,
          rightSum,
          keptSide,
          discardedSide,
          keptSum: keptSide === "left" ? leftSum : rightSum,
          next,
          future,
          score,
          sumsEqual,
          chosenSide,
          choiceTie,
          leftScore,
          rightScore,
          isBest: false,
          isTie: false,
        });
        if (score > bestValue) {
          bestValue = score;
          bestK = k;
          tied.length = 0;
          tied.push(k);
        } else if (score === bestValue) {
          tied.push(k);
        }
      }
      for (const split of splits) {
        split.isBest = split.score === bestValue;
        split.isTie = split.isBest && split.k !== bestK;
      }
      const tableBefore = snapshot(dp);
      dp[i][j] = bestValue;
      splitsByInterval.set(`${i},${j}`, { splits, bestK, bestValue });
      steps.push({
        kind: "cell",
        n,
        values: stones.slice(),
        total,
        prefix: prefix.slice(),
        i,
        j,
        length,
        base: false,
        splits,
        bestK,
        bestValue,
        tied,
        tie: tied.length > 1,
        tableBefore,
        tableAfter: snapshot(dp),
      });
    }
  }

  const path = [];
  let cursorI = 0;
  let cursorJ = n - 1;
  while (cursorI < cursorJ) {
    const entry = splitsByInterval.get(`${cursorI},${cursorJ}`);
    const split = entry.splits.find((candidate) => candidate.score === entry.bestValue);
    path.push({
      round: path.length + 1,
      i: cursorI,
      j: cursorJ,
      k: split.k,
      leftSum: split.leftSum,
      rightSum: split.rightSum,
      keptSide: split.keptSide,
      discardedSide: split.discardedSide,
      keptSum: split.keptSum,
      score: split.score,
      next: split.next.slice(),
      remaining: split.next[1] - split.next[0] + 1,
      cumulative: path.reduce((sum, round) => sum + round.keptSum, 0) + split.keptSum,
    });
    [cursorI, cursorJ] = split.next;
  }

  steps.push({
    kind: "done",
    n,
    values: stones.slice(),
    total,
    prefix: prefix.slice(),
    dp: snapshot(dp),
    answer: dp[0][n - 1],
    path,
    rounds: path.length,
    cellCount,
  });

  return steps;
}

export function randomizeBoard(rng = Math.random, maxN = MAX_N, maxValue = MAX_VALUE) {
  const safeMaxN = clamp(maxN, MAX_N, MIN_N, MAX_N);
  const safeMaxValue = clamp(maxValue, MAX_VALUE, MIN_VALUE, MAX_VALUE);
  const n = randomInt(MIN_N, safeMaxN, rng);
  const values = Array.from({ length: n }, () => randomInt(MIN_VALUE, safeMaxValue, rng));
  return { n, values };
}

export function parseScore(raw, maximum = Infinity) {
  const text = String(raw).trim();
  if (text === "") return { ok: false, code: "empty" };
  const value = Number(text);
  if (!Number.isInteger(value)) return { ok: false, code: "integer" };
  if (value < 0 || value > maximum) return { ok: false, code: "range" };
  return { ok: true, value };
}