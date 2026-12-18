export const MIN_BOTTLES = 3;
export const MAX_BOTTLES = 30;
export const DEFAULT_BOTTLES = 15;

export const MIN_EXCHANGE = 2;
export const MAX_EXCHANGE = 6;
export const DEFAULT_EXCHANGE = 4;

export function randomizeWaterBottles(maxBottles = 25, maxExchange = MAX_EXCHANGE) {
  const bMax = Math.max(MIN_BOTTLES, Math.min(MAX_BOTTLES, Number(maxBottles) || 25));
  const eMax = Math.max(MIN_EXCHANGE, Math.min(MAX_EXCHANGE, Number(maxExchange) || MAX_EXCHANGE));
  const numBottles = Math.floor(Math.random() * (bMax - MIN_BOTTLES + 1)) + MIN_BOTTLES;
  const numExchange = Math.floor(Math.random() * (eMax - MIN_EXCHANGE + 1)) + MIN_EXCHANGE;
  return { numBottles, numExchange };
}

export function buildWaterBottlesSteps(numBottles, numExchange) {
  let full = numBottles;
  let empty = 0;
  let drunk = 0;

  const steps = [
    {
      kind: "intro",
      full,
      empty,
      drunk,
      delta: 0,
    },
  ];

  while (full > 0) {
    const drankNow = full;
    drunk += drankNow;
    empty += drankNow;
    full = 0;
    steps.push({
      kind: "drink",
      full,
      empty,
      drunk,
      delta: drankNow,
    });

    if (empty >= numExchange) {
      const gained = Math.floor(empty / numExchange);
      const usedEmpty = gained * numExchange;
      empty %= numExchange;
      full = gained;
      steps.push({
        kind: "exchange",
        full,
        empty,
        drunk,
        delta: gained,
        usedEmpty,
      });
    }
  }

  steps.push({
    kind: "done",
    full: 0,
    empty,
    drunk,
    delta: 0,
  });

  return steps;
}
