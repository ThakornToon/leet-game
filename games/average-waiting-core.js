export const MIN_CUSTOMERS = 3;
export const MAX_CUSTOMERS = 7;
export const DEFAULT_CUSTOMERS = 4;

export function randomizeCustomers(count = DEFAULT_CUSTOMERS) {
  const n = Math.max(MIN_CUSTOMERS, Math.min(MAX_CUSTOMERS, Number(count) || DEFAULT_CUSTOMERS));
  const customers = [];
  let arrival = 1;
  for (let i = 0; i < n; i += 1) {
    arrival += Math.floor(Math.random() * 4);
    const prep = Math.floor(Math.random() * 5) + 1;
    customers.push([arrival, prep]);
  }
  return customers;
}

export function buildAverageWaitingSteps(customers) {
  let chefTime = 0;
  let totalWait = 0;
  const records = [];

  const steps = [
    {
      kind: "intro",
      custIdx: -1,
      chefTime: 0,
      totalWait: 0,
      average: 0,
      records: [],
    },
  ];

  customers.forEach(([arrival, prep], custIdx) => {
    const start = Math.max(chefTime, arrival);
    const finish = start + prep;
    const wait = finish - arrival;
    chefTime = finish;
    totalWait += wait;
    records.push({ custIdx, arrival, prep, start, finish, wait });
    steps.push({
      kind: "serve",
      custIdx,
      arrival,
      prep,
      start,
      finish,
      wait,
      chefTime,
      totalWait,
      average: totalWait / (custIdx + 1),
      records: records.map((r) => ({ ...r })),
    });
  });

  steps.push({
    kind: "done",
    custIdx: customers.length - 1,
    chefTime,
    totalWait,
    average: totalWait / customers.length,
    records: records.map((r) => ({ ...r })),
  });

  return steps;
}
