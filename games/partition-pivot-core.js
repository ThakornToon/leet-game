export const MIN_LEN = 5;
export const MAX_LEN = 10;
export const DEFAULT_LEN = 7;

export function randomizePartitionInput(len = DEFAULT_LEN, random = Math.random) {
  const n = Math.min(MAX_LEN, Math.max(MIN_LEN, Number.isInteger(len) ? len : DEFAULT_LEN));
  const nums = Array.from({ length: n }, () => Math.floor(random() * 15) + 1);
  const pivot = nums[Math.floor(random() * n)];
  return { nums, pivot };
}

function copyCounts(counts) {
  return { less: counts.less, equal: counts.equal, greater: counts.greater };
}

function copyGroups(groups) {
  return { less: [...groups.less], equal: [...groups.equal], greater: [...groups.greater] };
}

export function buildPartitionPivotSteps(nums, pivot) {
  if (!Array.isArray(nums)) throw new Error("nums must be an array");
  if (!Number.isInteger(pivot)) throw new Error("pivot must be an integer");

  const n = nums.length;
  const result = new Array(n).fill(null);
  const counts = { less: 0, equal: 0, greater: 0 };
  const groups = { less: [], equal: [], greater: [] };

  const steps = [
    {
      kind: "intro",
      idx: -1,
      val: null,
      bucket: null,
      counts: copyCounts(counts),
      positions: { less: 0, equal: 0, greater: 0 },
      result: [...result],
      groups: copyGroups(groups),
      phase: "intro",
    },
  ];

  // Pass 1: count how many values fall in each bucket. Nothing is placed yet.
  for (let idx = 0; idx < n; idx += 1) {
    const val = nums[idx];
    const countsBefore = copyCounts(counts);
    let bucket;
    if (val < pivot) {
      counts.less += 1;
      bucket = "less";
    } else if (val === pivot) {
      counts.equal += 1;
      bucket = "equal";
    } else {
      counts.greater += 1;
      bucket = "greater";
    }
    groups[bucket].push(val);
    steps.push({
      kind: "count",
      idx,
      val,
      bucket,
      countsBefore,
      counts: copyCounts(counts),
      positions: { less: 0, equal: 0, greater: 0 },
      result: [...result],
      groups: copyGroups(groups),
      phase: "count",
    });
  }

  // The two write positions start after the less and equal blocks.
  const positions = { less: 0, equal: counts.less, greater: counts.less + counts.equal };
  steps.push({
    kind: "positions",
    idx: -1,
    val: null,
    bucket: null,
    counts: copyCounts(counts),
    positions: { ...positions },
    result: [...result],
    groups: copyGroups(groups),
    phase: "positions",
  });

  // Pass 2: walk the original order again and fill each bucket's block.
  let lessPos = positions.less;
  let equalPos = positions.equal;
  let greaterPos = positions.greater;
  for (let idx = 0; idx < n; idx += 1) {
    const val = nums[idx];
    const resultBefore = [...result];
    let pos;
    let bucket;
    if (val < pivot) {
      pos = lessPos;
      result[lessPos] = val;
      lessPos += 1;
      bucket = "less";
    } else if (val === pivot) {
      pos = equalPos;
      result[equalPos] = val;
      equalPos += 1;
      bucket = "equal";
    } else {
      pos = greaterPos;
      result[greaterPos] = val;
      greaterPos += 1;
      bucket = "greater";
    }
    steps.push({
      kind: "place",
      idx,
      val,
      bucket,
      pos,
      posBefore: pos,
      posAfter: pos + 1,
      counts: copyCounts(counts),
      positions: { less: lessPos, equal: equalPos, greater: greaterPos },
      result: [...result],
      resultBefore,
      resultAfter: [...result],
      groups: copyGroups(groups),
      phase: "place",
    });
  }

  steps.push({
    kind: "done",
    idx: n - 1,
    val: null,
    bucket: null,
    counts: copyCounts(counts),
    positions: { less: lessPos, equal: equalPos, greater: greaterPos },
    result: [...result],
    groups: copyGroups(groups),
    phase: "done",
  });

  return steps;
}