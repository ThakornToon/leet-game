export const MIN_N = 4;
export const MAX_N = 10;
export const DEFAULT_N = 5;

export function randomizeBuildArray(maxN = DEFAULT_N) {
  const n = Math.max(MIN_N, Math.min(MAX_N, Number(maxN) || DEFAULT_N));
  const target = [];
  for (let v = 1; v <= n; v += 1) {
    if (Math.random() < 0.58) target.push(v);
  }
  if (target.length === 0) target.push(1, n);
  return { n, target };
}

export function buildArrayStackSteps(target, n) {
  const stack = [];
  const ops = [];
  let tIdx = 0;

  const steps = [
    {
      kind: "intro",
      streamVal: 0,
      op: "",
      tIdx: 0,
      stack: [],
      ops: [],
    },
  ];

  for (let v = 1; v <= n && tIdx < target.length; v += 1) {
    stack.push(v);
    ops.push("Push");
    steps.push({
      kind: "push",
      streamVal: v,
      op: "Push",
      tIdx,
      stack: [...stack],
      ops: [...ops],
    });

    if (v === target[tIdx]) {
      tIdx += 1;
    } else {
      stack.pop();
      ops.push("Pop");
      steps.push({
        kind: "pop",
        streamVal: v,
        op: "Pop",
        tIdx,
        stack: [...stack],
        ops: [...ops],
      });
    }
  }

  steps.push({
    kind: "done",
    streamVal: target[target.length - 1],
    op: "",
    tIdx,
    stack: [...stack],
    ops: [...ops],
  });

  return steps;
}
