export const LIMITS = Object.freeze({ minN: 2, maxN: 10, minValue: 1, maxValue: 99 });
export const DEFAULT_N = 5;
export const DEFAULT_VALUES = Object.freeze([5, 3, 1, 4, 2]);

export function normalizeBoard(n, values) {
  if (!Number.isInteger(n) || n < LIMITS.minN || n > LIMITS.maxN) {
    throw new RangeError(`n must be an integer between ${LIMITS.minN} and ${LIMITS.maxN}`);
  }
  if (!Array.isArray(values) || values.length !== n) {
    throw new RangeError(`values must contain exactly ${n} entries`);
  }
  for (const value of values) {
    if (!Number.isInteger(value) || value < LIMITS.minValue || value > LIMITS.maxValue) {
      throw new RangeError(`every value must be an integer between ${LIMITS.minValue} and ${LIMITS.maxValue}`);
    }
  }
  return { n, values: [...values] };
}

function prefixSums(values) {
  const prefix = [0];
  for (const value of values) prefix.push(prefix.at(-1) + value);
  return prefix;
}

function computeTable(values, recordSteps) {
  const n = values.length;
  const prefix = prefixSums(values);
  const sum = (i, j) => prefix[j + 1] - prefix[i];
  const dp = Array.from({ length: n }, () => Array(n).fill(0));
  const cellCount = (n * (n + 1)) / 2;
  const steps = [];
  if (recordSteps) {
    steps.push({
      kind: "intro",
      n,
      values,
      dp: dp.map((row) => [...row]),
      cellCount,
    });
  }

  for (let length = 1; length <= n; length += 1) {
    for (let i = 0; i + length <= n; i += 1) {
      const j = i + length - 1;
      const dpBefore = dp.map((row) => [...row]);
      let bestMove = "diagonal";
      let bestValue = 0;
      let candidates = [];
      if (length > 1) {
        const leftRemaining = sum(i + 1, j);
        const rightRemaining = sum(i, j - 1);
        const leftOption = leftRemaining - dp[i + 1][j];
        const rightOption = rightRemaining - dp[i][j - 1];
        bestMove = leftOption >= rightOption ? "left" : "right";
        bestValue = Math.max(leftOption, rightOption);
        dp[i][j] = bestValue;
        candidates = [
          {
            side: "left",
            index: i,
            value: values[i],
            next: [i + 1, j],
            remainingSum: leftRemaining,
            opponentDp: dp[i + 1][j],
            option: leftOption,
          },
          {
            side: "right",
            index: j,
            value: values[j],
            next: [i, j - 1],
            remainingSum: rightRemaining,
            opponentDp: dp[i][j - 1],
            option: rightOption,
          },
        ];
      }
      if (recordSteps) {
        steps.push({
          kind: "cell",
          n,
          values,
          i,
          j,
          length,
          base: length === 1,
          dpBefore,
          dpAfter: dp.map((row) => [...row]),
          bestMove,
          bestValue,
          candidates,
          tied: length > 1 && candidates[0].option === candidates[1].option,
        });
      }
    }
  }

  const path = [];
  let i = 0;
  let j = n - 1;
  let turn = 0;
  let aliceScore = 0;
  let bobScore = 0;
  while (i <= j) {
    let index;
    let side;
    let score;
    if (i === j) {
      index = i;
      side = "only";
      score = 0;
    } else {
      const leftOption = sum(i + 1, j) - dp[i + 1][j];
      const rightOption = sum(i, j - 1) - dp[i][j - 1];
      if (leftOption >= rightOption) {
        index = i;
        side = "left";
        score = sum(i + 1, j);
        i += 1;
      } else {
        index = j;
        side = "right";
        score = sum(i, j - 1);
        j -= 1;
      }
    }
    if (turn === 0) aliceScore += score;
    else bobScore += score;
    path.push({
      move: path.length + 1,
      player: turn === 0 ? "Alice" : "Bob",
      index,
      value: values[index],
      side,
      score,
      aliceScore,
      bobScore,
      difference: aliceScore - bobScore,
      remaining: [i, j],
    });
    if (side === "only") break;
    turn = 1 - turn;
  }

  const difference = aliceScore - bobScore;
  const tie = difference === 0;
  const winner = tie ? "Tie" : difference > 0 ? "Alice" : "Bob";
  if (recordSteps) {
    steps.push({
      kind: "done",
      n,
      values,
      dp: dp.map((row) => [...row]),
      path,
      cellCount,
      answer: difference,
      aliceScore,
      bobScore,
      difference,
      tie,
      winner,
    });
  }

  return {
    n,
    values,
    dp,
    path,
    steps,
    answer: difference,
    aliceScore,
    bobScore,
    difference,
    tie,
    winner,
    cellCount,
  };
}

export function buildSteps(board) {
  const { n, values } = normalizeBoard(board.n, board.values);
  return computeTable(values, true);
}

export function solveDifference(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new RangeError("values must be a non-empty array");
  }
  for (const value of values) {
    if (!Number.isInteger(value) || value < 1) {
      throw new RangeError("every value must be a positive integer");
    }
  }
  return computeTable(values, false).difference;
}

export function randomBoard(rng = Math.random, maxN = LIMITS.maxN, maxValue = LIMITS.maxValue) {
  const hiN = Math.max(LIMITS.minN, Math.min(maxN, LIMITS.maxN));
  const hiValue = Math.max(LIMITS.minValue, Math.min(maxValue, LIMITS.maxValue));
  const n = LIMITS.minN + Math.floor(rng() * (hiN - LIMITS.minN + 1));
  const values = Array.from({ length: n }, () => {
    const span = hiValue - LIMITS.minValue + 1;
    return LIMITS.minValue + Math.floor(rng() * span);
  });
  return { n, values };
}

export function parseDifference(raw) {
  const text = String(raw ?? "").trim().replace(/\u2212/g, "-");
  if (text === "") return { ok: false, code: "empty" };
  if (!/^[+-]?\d+$/.test(text)) return { ok: false, code: "integer" };
  const value = Number(text);
  if (value < -1000000 || value > 1000000) return { ok: false, code: "range" };
  return { ok: true, value };
}