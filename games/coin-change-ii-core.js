export const MIN_COINS = 2;
export const MAX_COINS = 4;
export const MIN_AMOUNT = 1;
export const MAX_AMOUNT = 15;
export const MIN_MAX_COIN = 5;
export const MAX_MAX_COIN = 20;

function randomInteger(rng, minimum, maximum) {
  const safe = Math.min(0.999999999999, Math.max(0, rng()));
  return minimum + Math.floor(safe * (maximum - minimum + 1));
}

function shuffle(items, rng) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapWith = randomInteger(rng, 0, index);
    [items[index], items[swapWith]] = [items[swapWith], items[index]];
  }
  return items;
}

export function buildTable(coins, amount) {
  if (!Array.isArray(coins) || coins.length === 0) {
    throw new TypeError("coins must be a non-empty array");
  }
  if (!coins.every((coin) => Number.isInteger(coin) && coin > 0)) {
    throw new RangeError("coins must contain positive integers");
  }
  if (!Number.isInteger(amount) || amount < 0) {
    throw new RangeError("amount must be a non-negative integer");
  }

  const n = coins.length;
  const dp = Array.from({ length: n + 1 }, () => Array(amount + 1).fill(0));
  dp[0][0] = 1;

  for (let row = 1; row <= n; row += 1) {
    const coin = coins[row - 1];
    for (let value = 0; value <= amount; value += 1) {
      dp[row][value] = dp[row - 1][value];
      if (value >= coin) {
        // Unlimited coins: the current row's left cell already includes
        // additional uses of this same coin.
        dp[row][value] += dp[row][value - coin];
      }
    }
  }

  return dp;
}

export function createProblem(coins, amount) {
  if (!Array.isArray(coins) || coins.length === 0) {
    throw new TypeError("coins must be a non-empty array");
  }
  if (!coins.every((coin) => Number.isInteger(coin) && coin > 0)) {
    throw new RangeError("coins must contain positive integers");
  }
  if (!Number.isInteger(amount) || amount < 0) {
    throw new RangeError("amount must be a non-negative integer");
  }

  const sortedCoins = [...coins].sort((a, b) => a - b);
  const dp = buildTable(sortedCoins, amount);
  return {
    coins: sortedCoins,
    amount,
    dp,
    n: sortedCoins.length,
    answer: dp[sortedCoins.length][amount],
  };
}

function generateCoins(count, maxCoin, rng) {
  if (count < 1 || count > maxCoin) {
    throw new RangeError("count must be between 1 and maxCoin");
  }
  const pool = Array.from({ length: maxCoin }, (_, index) => index + 1);
  shuffle(pool, rng);
  return pool.slice(0, count).sort((a, b) => a - b);
}

export function randomProblem(coins, amount, maxCoin, rng = Math.random) {
  if (
    !Number.isInteger(coins) ||
    coins < MIN_COINS ||
    coins > MAX_COINS ||
    !Number.isInteger(amount) ||
    amount < MIN_AMOUNT ||
    amount > MAX_AMOUNT ||
    !Number.isInteger(maxCoin) ||
    maxCoin < MIN_MAX_COIN ||
    maxCoin > MAX_MAX_COIN ||
    maxCoin < coins
  ) {
    throw new RangeError(
      `coins must be ${MIN_COINS}-${MAX_COINS}, amount ${MIN_AMOUNT}-${MAX_AMOUNT}, and maxCoin ${MIN_MAX_COIN}-${MAX_MAX_COIN} with maxCoin >= coins`,
    );
  }

  let problem = null;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const generated = generateCoins(coins, maxCoin, rng);
    problem = createProblem(generated, amount);
    if (problem.answer > 0) return problem;
  }

  // Extremely unlikely with these ranges: keep the last generated problem
  // rather than returning nothing.
  return problem;
}

export function buildSteps(problem) {
  const { coins, amount, dp, n } = problem;
  const steps = [
    {
      kind: "intro",
      rowIndex: 0,
      coin: null,
      previousRow: dp[0],
      row: dp[0],
      updates: [],
      isLastRow: false,
    },
  ];

  for (let row = 1; row <= n; row += 1) {
    const coin = coins[row - 1];
    const updates = [];
    for (let value = 0; value <= amount; value += 1) {
      const without = dp[row - 1][value];
      const withCoin = value >= coin ? dp[row][value - coin] : null;
      updates.push({
        amount: value,
        value: dp[row][value],
        without,
        withCoin,
        usedCoin: value >= coin,
      });
    }
    steps.push({
      kind: "row",
      rowIndex: row,
      coin,
      previousRow: dp[row - 1],
      row: dp[row],
      updates,
      isLastRow: row === n,
    });
  }

  steps.push({
    kind: "done",
    rowIndex: n,
    coin: null,
    previousRow: dp[n - 1],
    row: dp[n],
    updates: [],
    isLastRow: true,
    answer: problem.answer,
  });

  return steps;
}