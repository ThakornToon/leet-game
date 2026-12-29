export const MIN_DAYS = 2;
export const MAX_DAYS = 8;
export const MIN_K = 1;
export const MAX_K = 4;
export const MIN_PRICE = 1;
export const MAX_PRICE = 25;

export const STATE_FLAT = 0;
export const STATE_LONG = 1;
export const STATE_SHORT = 2;

export function randomInteger(min, max, rng = Math.random) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function generateRandomProblem(maxDays = MAX_DAYS, maxK = MAX_K, rng = Math.random) {
  const safeMaxDays = Math.max(MIN_DAYS, Math.min(MAX_DAYS, Math.floor(maxDays)));
  const n = randomInteger(MIN_DAYS, safeMaxDays, rng);
  const kLimit = Math.min(MAX_K, Math.floor(n / 2), Math.max(MIN_K, Math.floor(maxK)));
  const k = randomInteger(MIN_K, Math.max(MIN_K, kLimit), rng);
  const prices = Array.from({ length: n }, () => randomInteger(MIN_PRICE, MAX_PRICE, rng));

  if (prices.every((p) => p === prices[0])) {
    const idx = randomInteger(0, n - 1, rng);
    prices[idx] = prices[idx] < MAX_PRICE ? prices[idx] + 3 : prices[idx] - 3;
  }

  return { prices, k };
}

export function validateInput(prices, k) {
  if (!Array.isArray(prices) || prices.length < 2) {
    throw new Error("prices must be an array of at least 2 integers");
  }
  for (const p of prices) {
    if (!Number.isInteger(p) || p < 0) {
      throw new Error("all prices must be non-negative integers");
    }
  }
  if (!Number.isInteger(k) || k < 1) {
    throw new Error("k must be a positive integer");
  }
  return { n: prices.length, k };
}

function emptyDayTable(k) {
  return Array.from({ length: k + 1 }, () => [null, null, null]);
}

function cloneDp(dp) {
  return dp.map((day) => day.map((row) => row.slice()));
}

/**
 * Forward bottom-up 3-state DP:
 *   dp[i][j][z] = max profit from day 1..i with j transactions remaining and state z
 *     z = 0: Flat (no open position)
 *     z = 1: Long (bought earlier, waiting to sell)
 *     z = 2: Short (sold short earlier, waiting to buy back)
 *   Base case: dp[0][j][0] = 0 for all j = 0..k
 *   Answer: dp[n][0][0]
 */
export function solve(prices, k) {
  const { n } = validateInput(prices, k);
  const dp = Array.from({ length: n + 1 }, () =>
    Array.from({ length: k + 1 }, () => [-Infinity, -Infinity, -Infinity]),
  );
  const choice = Array.from({ length: n + 1 }, () =>
    Array.from({ length: k + 1 }, () => [null, null, null]),
  );

  // Base case at day 0: Flat with any remaining j = 0..k starts at profit 0
  for (let j = 0; j <= k; j += 1) {
    dp[0][j][STATE_FLAT] = 0;
    choice[0][j][STATE_FLAT] = { action: "start", prevJ: j, prevZ: STATE_FLAT };
  }

  for (let i = 1; i <= n; i += 1) {
    const p = prices[i - 1];
    for (let j = k; j >= 0; j -= 1) {
      // State 0 (Flat): idle, close Long (+p), or close Short (-p)
      let bestFlat = dp[i - 1][j][STATE_FLAT];
      let flatChoice = Number.isFinite(bestFlat)
        ? { action: "idle", prevJ: j, prevZ: STATE_FLAT }
        : null;

      const closeLong = dp[i - 1][j][STATE_LONG] + p;
      if (Number.isFinite(closeLong) && closeLong > bestFlat) {
        bestFlat = closeLong;
        flatChoice = { action: "close-long", prevJ: j, prevZ: STATE_LONG };
      }

      const closeShort = dp[i - 1][j][STATE_SHORT] - p;
      if (Number.isFinite(closeShort) && closeShort > bestFlat) {
        bestFlat = closeShort;
        flatChoice = { action: "close-short", prevJ: j, prevZ: STATE_SHORT };
      }

      dp[i][j][STATE_FLAT] = bestFlat;
      choice[i][j][STATE_FLAT] = flatChoice;

      // State 1 (Long): keep holding, or open Long from state 0 with j+1 (-p)
      let bestLong = dp[i - 1][j][STATE_LONG];
      let longChoice = Number.isFinite(bestLong)
        ? { action: "hold-long", prevJ: j, prevZ: STATE_LONG }
        : null;

      if (j < k) {
        const openLong = dp[i - 1][j + 1][STATE_FLAT] - p;
        if (Number.isFinite(openLong) && openLong > bestLong) {
          bestLong = openLong;
          longChoice = { action: "open-long", prevJ: j + 1, prevZ: STATE_FLAT };
        }
      }

      dp[i][j][STATE_LONG] = bestLong;
      choice[i][j][STATE_LONG] = longChoice;

      // State 2 (Short): keep holding, or open Short from state 0 with j+1 (+p)
      let bestShort = dp[i - 1][j][STATE_SHORT];
      let shortChoice = Number.isFinite(bestShort)
        ? { action: "hold-short", prevJ: j, prevZ: STATE_SHORT }
        : null;

      if (j < k) {
        const openShort = dp[i - 1][j + 1][STATE_FLAT] + p;
        if (Number.isFinite(openShort) && openShort > bestShort) {
          bestShort = openShort;
          shortChoice = { action: "open-short", prevJ: j + 1, prevZ: STATE_FLAT };
        }
      }

      dp[i][j][STATE_SHORT] = bestShort;
      choice[i][j][STATE_SHORT] = shortChoice;
    }
  }

  const answer = dp[n][0][STATE_FLAT];
  const trades = reconstructTrades(prices, choice);
  return { n, k, dp, choice, answer, trades };
}

export function reconstructTrades(prices, choice) {
  const n = prices.length;
  const trades = [];
  let i = n;
  let j = 0;
  let z = STATE_FLAT;
  let closeInfo = null;

  while (i > 0) {
    const step = choice[i][j][z];
    if (!step) break;
    if (step.action === "close-long") {
      closeInfo = { type: "long", closeDay: i, closePrice: prices[i - 1] };
    } else if (step.action === "close-short") {
      closeInfo = { type: "short", closeDay: i, closePrice: prices[i - 1] };
    } else if (step.action === "open-long" && closeInfo) {
      trades.unshift({
        type: "long",
        openDay: i,
        closeDay: closeInfo.closeDay,
        openPrice: prices[i - 1],
        closePrice: closeInfo.closePrice,
        profit: closeInfo.closePrice - prices[i - 1],
      });
      closeInfo = null;
    } else if (step.action === "open-short" && closeInfo) {
      trades.unshift({
        type: "short",
        openDay: i,
        closeDay: closeInfo.closeDay,
        openPrice: prices[i - 1],
        closePrice: closeInfo.closePrice,
        profit: prices[i - 1] - closeInfo.closePrice,
      });
      closeInfo = null;
    }
    j = step.prevJ;
    z = step.prevZ;
    i -= 1;
  }

  return trades;
}

export function buildSteps(prices, k) {
  const result = solve(prices, k);
  const { n, dp, choice, answer, trades } = result;
  const copy = prices.slice();
  const snapshot = Array.from({ length: n + 1 }, () => emptyDayTable(k));

  const steps = [
    {
      kind: "intro",
      n,
      k,
      prices: copy,
      dpTable: snapshot.map((day) => day.map((row) => row.slice())),
      computedDays: 0,
      answer: null,
      trades: [],
    },
  ];

  // Step 1: base case day 0
  snapshot[0] = dp[0].map((row) => row.slice());
  steps.push({
    kind: "base",
    day: 0,
    n,
    k,
    prices: copy,
    dpDay: dp[0].map((row) => row.slice()),
    dpTable: snapshot.map((day) => day.map((row) => row.slice())),
    computedDays: 1,
    answer: null,
    trades: [],
  });

  // Steps 2..n+1: forward day 1 -> day n
  for (let day = 1; day <= n; day += 1) {
    snapshot[day] = dp[day].map((row) => row.slice());
    steps.push({
      kind: "day",
      day,
      price: copy[day - 1],
      n,
      k,
      prices: copy,
      dpDay: dp[day].map((row) => row.slice()),
      choicesDay: choice[day].map((row) => row.map((c) => (c ? { ...c } : null))),
      dpTable: snapshot.map((d) => d.map((row) => row.slice())),
      computedDays: day + 1,
      answer: null,
      trades: [],
    });
  }

  steps.push({
    kind: "done",
    n,
    k,
    prices: copy,
    dpTable: cloneDp(dp),
    computedDays: n + 1,
    answer,
    trades: trades.map((trade) => ({ ...trade })),
  });

  return { steps, dp, choice, answer, trades };
}
