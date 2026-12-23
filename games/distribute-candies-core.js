export const MIN_CANDIES = 5;
export const MAX_CANDIES = 60;
export const DEFAULT_CANDIES = 10;

export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 8;
export const DEFAULT_PEOPLE = 3;

export function randomizeDistributeParams(candiesLimit = MAX_CANDIES, peopleLimit = MAX_PEOPLE) {
  const maxC = Math.max(MIN_CANDIES, Math.min(MAX_CANDIES, Math.floor(Number(candiesLimit) || MAX_CANDIES)));
  const maxP = Math.max(MIN_PEOPLE, Math.min(MAX_PEOPLE, Math.floor(Number(peopleLimit) || MAX_PEOPLE)));
  const candies = Math.floor(Math.random() * (maxC - MIN_CANDIES + 1)) + MIN_CANDIES;
  const people = Math.floor(Math.random() * (maxP - MIN_PEOPLE + 1)) + MIN_PEOPLE;
  return { candies, people };
}

export function buildDistributeCandiesSteps(candies, numPeople) {
  const counts = Array(numPeople).fill(0);
  let remaining = candies;
  let give = 1;
  let turn = 0;

  const steps = [
    {
      kind: "intro",
      person: -1,
      given: 0,
      nextGive: 1,
      remaining,
      counts: [...counts],
    },
  ];

  while (remaining > 0) {
    const person = turn % numPeople;
    const actual = Math.min(give, remaining);
    counts[person] += actual;
    remaining -= actual;
    steps.push({
      kind: "give",
      person,
      given: actual,
      wanted: give,
      nextGive: give + 1,
      remaining,
      counts: [...counts],
    });
    give += 1;
    turn += 1;
  }

  steps.push({
    kind: "done",
    person: -1,
    given: 0,
    nextGive: give,
    remaining: 0,
    counts: [...counts],
  });

  return steps;
}
