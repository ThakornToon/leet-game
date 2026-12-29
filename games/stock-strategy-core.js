export const MIN_DAYS = 2;
export const MAX_DAYS = 8;
export const MIN_PRICE = 1;
export const MAX_PRICE = 20;

export function randomInteger(min, max, rng = Math.random) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function generateRandomProblem(maxDays = MAX_DAYS, maxK = MAX_DAYS, rng = Math.random) {
  const safeMaxDays = Math.max(MIN_DAYS, Math.min(MAX_DAYS, Math.floor(maxDays)));
  const n = randomInteger(MIN_DAYS, safeMaxDays, rng);
  const maxEvenK = Math.min(Math.floor(n / 2) * 2, Math.max(2, Math.floor(maxK / 2) * 2));
  const evenOptions = [];
  for (let val = 2; val <= maxEvenK; val += 2) evenOptions.push(val);
  const k = evenOptions[randomInteger(0, evenOptions.length - 1, rng)];
  const prices = Array.from({ length: n }, () => randomInteger(MIN_PRICE, MAX_PRICE, rng));
  const strategy = Array.from({ length: n }, () => randomInteger(-1, 1, rng));
  return { prices, strategy, k };
}

export function validateInput(prices, strategy, k) {
  if (!Array.isArray(prices) || !Array.isArray(strategy) || prices.length < 2 || prices.length !== strategy.length) {
    throw new Error("prices and strategy must have the same length >= 2");
  }
  for (const p of prices) {
    if (!Number.isInteger(p) || p < 0) throw new Error("prices must be non-negative integers");
  }
  for (const s of strategy) {
    if (s !== -1 && s !== 0 && s !== 1) throw new Error("strategy values must be -1, 0, or 1");
  }
  if (!Number.isInteger(k) || k < 2 || k > prices.length || k % 2 !== 0) {
    throw new Error("k must be an even integer between 2 and prices.length");
  }
  return { n: prices.length, k, halfK: k / 2 };
}

/**
 * Sliding window matching:
 *   base_profit = sum(strategy[i] * prices[i])
 *   For each window [start, start + k - 1]:
 *     first half (k/2) -> 0 (hold)
 *     second half (k/2) -> 1 (sell)
 *     change = modified_sum - original_sum
 *   answer = base_profit + max(0, max change)
 */
export function solve(prices, strategy, k) {
  const { n, halfK } = validateInput(prices, strategy, k);

  let baseProfit = 0;
  for (let i = 0; i < n; i += 1) {
    baseProfit += strategy[i] * prices[i];
  }

  let originalSum = 0;
  let modifiedSum = 0;
  for (let i = 0; i < k; i += 1) {
    originalSum += strategy[i] * prices[i];
    if (i >= halfK) modifiedSum += prices[i];
  }

  let currentChange = modifiedSum - originalSum;
  let maxChange = currentChange > 0 ? currentChange : 0;
  let bestStart = currentChange > 0 ? 0 : null;

  const windows = [
    {
      start: 0,
      end: k - 1,
      midStart: halfK,
      originalSum,
      modifiedSum,
      change: currentChange,
      maxChange,
      bestStart,
      totalProfit: baseProfit + currentChange,
      improved: currentChange > 0,
      slide: null,
    },
  ];

  for (let start = 1; start <= n - k; start += 1) {
    const end = start + k - 1;
    const exitIdx = start - 1;
    const dropFromModIdx = start + halfK - 1;
    const enterIdx = end;

    const prevOrig = originalSum;
    const prevMod = modifiedSum;
    const origOut = strategy[exitIdx] * prices[exitIdx];
    const modOut = prices[dropFromModIdx];
    const origIn = strategy[enterIdx] * prices[enterIdx];
    const modIn = prices[enterIdx];

    originalSum = prevOrig - origOut + origIn;
    modifiedSum = prevMod - modOut + modIn;
    currentChange = modifiedSum - originalSum;

    const improved = currentChange > maxChange;
    if (improved) {
      maxChange = currentChange;
      bestStart = start;
    }

    windows.push({
      start,
      end,
      midStart: start + halfK,
      originalSum,
      modifiedSum,
      change: currentChange,
      maxChange,
      bestStart,
      totalProfit: baseProfit + currentChange,
      improved,
      slide: {
        prevOrig,
        prevMod,
        exitIdx,
        origOut,
        dropFromModIdx,
        modOut,
        enterIdx,
        origIn,
        modIn,
      },
    });
  }

  return {
    n,
    k,
    halfK,
    baseProfit,
    maxChange,
    bestStart,
    answer: baseProfit + maxChange,
    windows,
  };
}

export function buildSteps(prices, strategy, k) {
  const result = solve(prices, strategy, k);
  const pCopy = prices.slice();
  const sCopy = strategy.slice();

  const steps = [
    {
      kind: "intro",
      n: result.n,
      k: result.k,
      halfK: result.halfK,
      prices: pCopy,
      strategy: sCopy,
      baseProfit: result.baseProfit,
      maxChange: 0,
      bestStart: null,
      answer: null,
    },
    {
      kind: "base",
      n: result.n,
      k: result.k,
      halfK: result.halfK,
      prices: pCopy,
      strategy: sCopy,
      baseProfit: result.baseProfit,
      maxChange: 0,
      bestStart: null,
      answer: null,
    },
  ];

  result.windows.forEach((win, idx) => {
    steps.push({
      kind: idx === 0 ? "first-window" : "slide",
      windowIndex: idx,
      totalWindows: result.windows.length,
      n: result.n,
      k: result.k,
      halfK: result.halfK,
      prices: pCopy,
      strategy: sCopy,
      baseProfit: result.baseProfit,
      ...win,
      answer: null,
    });
  });

  steps.push({
    kind: "done",
    n: result.n,
    k: result.k,
    halfK: result.halfK,
    prices: pCopy,
    strategy: sCopy,
    baseProfit: result.baseProfit,
    maxChange: result.maxChange,
    bestStart: result.bestStart,
    answer: result.answer,
    windows: result.windows,
  });

  return { steps, ...result };
}
