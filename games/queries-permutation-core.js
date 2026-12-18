export const MIN_M = 3;
export const MAX_M = 9;
export const DEFAULT_M = 5;

export function randomizeQueriesPerm(m = DEFAULT_M) {
  const size = Math.max(MIN_M, Math.min(MAX_M, Number(m) || DEFAULT_M));
  const qLen = Math.min(7, size + 1);
  const queries = [];
  for (let i = 0; i < qLen; i += 1) {
    queries.push(Math.floor(Math.random() * size) + 1);
  }
  return { m: size, queries };
}

export function buildQueriesPermSteps(m, queries) {
  const perm = Array.from({ length: m }, (_, i) => i + 1);
  const result = [];
  const steps = [
    {
      kind: "intro",
      qIdx: -1,
      query: null,
      foundAt: -1,
      perm: [...perm],
      result: [],
    },
  ];

  queries.forEach((q, qIdx) => {
    const foundAt = perm.indexOf(q);
    result.push(foundAt);
    perm.splice(foundAt, 1);
    perm.unshift(q);
    steps.push({
      kind: "query",
      qIdx,
      query: q,
      foundAt,
      perm: [...perm],
      result: [...result],
    });
  });

  steps.push({
    kind: "done",
    qIdx: queries.length - 1,
    query: null,
    foundAt: -1,
    perm: [...perm],
    result: [...result],
  });

  return steps;
}
