export const MIN_CHOOSABLE_INTEGER = 1;
export const MAX_CHOOSABLE_INTEGER = 20;
export const MIN_RANDOM_CHOOSABLE_LIMIT = 3;
export const MAX_RANDOM_CHOOSABLE_LIMIT = 9;
export const MIN_RANDOM_TARGET_LIMIT = 4;
export const MAX_RANDOM_TARGET_LIMIT = 46;
export const MAX_DESIRED_TOTAL = 300;

function randomInteger(minimum, maximum, random) {
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
    throw new RangeError("random must return a number from 0 inclusive to 1 exclusive");
  }
  return Math.floor(sample * (maximum - minimum + 1)) + minimum;
}

function validateGame(maxChoosableInteger, desiredTotal) {
  if (
    !Number.isInteger(maxChoosableInteger) ||
    maxChoosableInteger < MIN_CHOOSABLE_INTEGER ||
    maxChoosableInteger > MAX_CHOOSABLE_INTEGER
  ) {
    throw new TypeError(
      `maxChoosableInteger must be an integer from ${MIN_CHOOSABLE_INTEGER} to ${MAX_CHOOSABLE_INTEGER}`,
    );
  }
  if (!Number.isInteger(desiredTotal) || desiredTotal < 1 || desiredTotal > MAX_DESIRED_TOTAL) {
    throw new TypeError(`desiredTotal must be an integer from 1 to ${MAX_DESIRED_TOTAL}`);
  }
}

function numbersFromMask(usedMask, maxChoosableInteger) {
  const numbers = [];
  for (let number = 1; number <= maxChoosableInteger; number += 1) {
    if (usedMask & (1 << (number - 1))) numbers.push(number);
  }
  return numbers;
}

function createSolver(maxChoosableInteger) {
  const memo = new Map();
  const frames = [];
  let traceSink = null;

  function record(type, details = {}) {
    if (!traceSink) return;
    traceSink.push({
      type,
      ...details,
      stack: frames.map((frame) => ({
        ...frame,
        usedNumbers: [...frame.usedNumbers],
      })),
      memoizedStateCount: memo.size,
    });
  }

  function solve(usedMask, remainingTarget) {
    const frame = {
      usedMask,
      usedNumbers: numbersFromMask(usedMask, maxChoosableInteger),
      remainingTarget,
      currentNumber: null,
      nextTarget: null,
      childCanWin: null,
      result: null,
      action: "enter",
    };
    frames.push(frame);

    if (remainingTarget <= 0) {
      frame.result = false;
      frame.action = "already-lost";
      record("already-lost");
      frames.pop();
      return { canWin: false, winningPick: null };
    }

    if (memo.has(usedMask)) {
      const cached = memo.get(usedMask);
      frame.result = cached.canWin;
      frame.currentNumber = cached.winningPick;
      frame.action = "memo-hit";
      record("memo-hit", { result: cached });
      frames.pop();
      return cached;
    }

    record("enter");

    let winningPick = null;
    for (let number = 1; number <= maxChoosableInteger; number += 1) {
      const bit = 1 << (number - 1);
      if (usedMask & bit) continue;

      frame.currentNumber = number;
      frame.action = "try-number";
      record("try-number", { number });
      if (number >= remainingTarget) {
        winningPick = number;
        frame.action = "reaches-target";
        record("reaches-target", { number });
        break;
      }

      frame.nextTarget = remainingTarget - number;
      frame.action = "call-next-state";
      record("call-next-state", { number, nextTarget: frame.nextTarget });
      const opponent = solve(usedMask | bit, frame.nextTarget);
      frame.childCanWin = opponent.canWin;
      frame.action = opponent.canWin ? "opponent-can-win" : "opponent-cannot-win";
      record("child-result", {
        number,
        opponentCanWin: opponent.canWin,
        opponentWinningPick: opponent.winningPick,
      });
      if (!opponent.canWin) {
        winningPick = number;
        break;
      }
    }

    const result = { canWin: winningPick !== null, winningPick };
    memo.set(usedMask, result);
    frame.result = result.canWin;
    frame.action = "store-result";
    record("store-result", { result });
    frames.pop();
    return result;
  }

  return {
    memo,
    solve,
    setTraceSink(sink) {
      traceSink = sink;
    },
  };
}

function buildOpponentReplies(maxChoosableInteger, desiredTotal, firstPick) {
  const { solve } = createSolver(maxChoosableInteger);
  const firstPickMask = 1 << (firstPick - 1);
  const replies = [];

  for (let opponentPick = 1; opponentPick <= maxChoosableInteger; opponentPick += 1) {
    const opponentBit = 1 << (opponentPick - 1);
    if (firstPickMask & opponentBit) continue;

    const totalAfterOpponent = firstPick + opponentPick;
    if (totalAfterOpponent >= desiredTotal) {
      replies.push({
        opponentPick,
        totalAfterOpponent,
        targetRemaining: 0,
        outcome: "opponent-wins-now",
      });
      continue;
    }

    const usedAfterOpponent = firstPickMask | opponentBit;
    const yourState = solve(usedAfterOpponent, desiredTotal - totalAfterOpponent);
    if (yourState.canWin) {
      const yourWinningPick = yourState.winningPick;
      const totalAfterYourReply = totalAfterOpponent + yourWinningPick;
      const yourMoveReachesTarget = totalAfterYourReply >= desiredTotal;
      const opponentCanWinAfterYourReply = !yourMoveReachesTarget && solve(
        usedAfterOpponent | (1 << (yourWinningPick - 1)),
        desiredTotal - totalAfterYourReply,
      ).canWin;
      replies.push({
        opponentPick,
        totalAfterOpponent,
        targetRemaining: desiredTotal - totalAfterOpponent,
        outcome: "you-can-force-win",
        yourPick: yourWinningPick,
        totalAfterYourPick: totalAfterYourReply,
        targetRemainingAfterYourPick: Math.max(0, desiredTotal - totalAfterYourReply),
        yourMoveReachesTarget,
        opponentCanWinAfterYourPick: opponentCanWinAfterYourReply,
      });
      continue;
    }

    let yourLosingPick = null;
    for (let number = 1; number <= maxChoosableInteger; number += 1) {
      if (!(usedAfterOpponent & (1 << (number - 1)))) {
        yourLosingPick = number;
        break;
      }
    }
    if (yourLosingPick === null) {
      throw new Error("A reachable target must leave a number for the losing player to choose");
    }

    const totalAfterYourPick = totalAfterOpponent + yourLosingPick;
    const usedAfterYourPick = usedAfterOpponent | (1 << (yourLosingPick - 1));
    const opponentState = solve(usedAfterYourPick, desiredTotal - totalAfterYourPick);
    const opponentWinningPick = opponentState.winningPick;
    if (!opponentState.canWin || opponentWinningPick === null) {
      throw new Error("A losing state must give the opponent a winning reply");
    }
    const totalAfterCounter = opponentWinningPick === null
      ? totalAfterYourPick
      : totalAfterYourPick + opponentWinningPick;
    const opponentCanForceWinAfterCounter = totalAfterCounter >= desiredTotal ||
      !solve(
        usedAfterYourPick | (1 << (opponentWinningPick - 1)),
        desiredTotal - totalAfterCounter,
      ).canWin;
    replies.push({
      opponentPick,
      totalAfterOpponent,
      targetRemaining: Math.max(0, desiredTotal - totalAfterOpponent),
      outcome: "opponent-can-force-win",
      yourPick: yourLosingPick,
      totalAfterYourPick,
      targetRemainingAfterYourPick: Math.max(0, desiredTotal - totalAfterYourPick),
      opponentWinningPick,
      totalAfterCounter,
      targetRemainingAfterCounter: Math.max(0, desiredTotal - totalAfterCounter),
      opponentCanForceWinAfterCounter,
    });
  }

  return replies;
}

export function solveCanIWin(maxChoosableInteger, desiredTotal) {
  validateGame(maxChoosableInteger, desiredTotal);
  const maximumSum = (maxChoosableInteger * (maxChoosableInteger + 1)) / 2;
  if (maximumSum < desiredTotal) {
    return { canWin: false, winningPick: null, memoizedStateCount: 0 };
  }
  if (maxChoosableInteger >= desiredTotal) {
    return { canWin: true, winningPick: desiredTotal, memoizedStateCount: 0 };
  }

  const { memo, solve } = createSolver(maxChoosableInteger);
  const result = solve(0, desiredTotal);
  return {
    ...result,
    memoizedStateCount: memo.size,
  };
}

export function buildCanIWinSteps(maxChoosableInteger, desiredTotal) {
  validateGame(maxChoosableInteger, desiredTotal);
  const maximumSum = (maxChoosableInteger * (maxChoosableInteger + 1)) / 2;
  const canReachTarget = maximumSum >= desiredTotal;
  const solver = createSolver(maxChoosableInteger);
  const { memo, solve } = solver;
  const testedChoices = [];
  const steps = [{
    kind: "intro",
    number: null,
    desiredTotal,
    maxChoosableInteger,
    maximumSum,
    testedChoices: [],
    memoizedStateCount: 0,
    firstPlayerCanWin: canReachTarget ? null : false,
    opponentReplies: [],
  }];

  for (let number = 1; number <= maxChoosableInteger; number += 1) {
    const immediateWin = number >= desiredTotal;
    const previousChoices = testedChoices.map((tested) => ({ ...tested }));
    const traceEvents = [{
      type: "root-choice",
      number,
      remainingTarget: desiredTotal,
      usedNumbers: [],
      stack: [],
      memoizedStateCount: memo.size,
    }];
    let opponentState = null;

    if (immediateWin) {
      traceEvents.push({
        type: "root-immediate-win",
        number,
        remainingTarget: desiredTotal,
        usedNumbers: [],
        stack: [],
        memoizedStateCount: memo.size,
      });
    } else if (!canReachTarget) {
      traceEvents.push({
        type: "target-unreachable",
        number,
        remainingTarget: desiredTotal,
        maximumSum,
        usedNumbers: [],
        stack: [],
        memoizedStateCount: memo.size,
      });
    } else {
      const branchTrace = [];
      solver.setTraceSink(branchTrace);
      opponentState = solve(1 << (number - 1), desiredTotal - number);
      solver.setTraceSink(null);
      traceEvents.push(...branchTrace);
    }

    const firstPlayerCanWin = canReachTarget &&
      (immediateWin || !opponentState?.canWin);
    const choice = { number, canWin: firstPlayerCanWin, immediateWin };
    testedChoices.push(choice);
    const opponentReplies = canReachTarget && !immediateWin
      ? buildOpponentReplies(maxChoosableInteger, desiredTotal, number)
      : [];
    traceEvents.push({
      type: "root-result",
      number,
      firstPlayerCanWin,
      opponentCanWin: opponentState?.canWin ?? false,
      winningPick: opponentState?.winningPick ?? null,
      remainingTarget: desiredTotal,
      usedNumbers: [],
      stack: [],
      memoizedStateCount: memo.size,
    });
    steps.push({
      kind: "choice",
      number,
      desiredTotal,
      maxChoosableInteger,
      maximumSum,
      immediateWin,
      firstPlayerCanWin,
      opponentCanWin: opponentState?.canWin ?? false,
      winningPick: opponentState?.winningPick ?? null,
      testedChoices: previousChoices,
      allTestedChoices: testedChoices.map((tested) => ({ ...tested })),
      memoizedStateCount: memo.size,
      opponentReplies,
      traceEvents,
    });
  }

  const winningChoice = testedChoices.find((choice) => choice.canWin);
  const firstPlayerCanWin = canReachTarget && Boolean(winningChoice);
  steps.push({
    kind: "done",
    number: null,
    desiredTotal,
    maxChoosableInteger,
    maximumSum,
    testedChoices: testedChoices.map((choice) => ({ ...choice })),
    memoizedStateCount: memo.size,
    firstPlayerCanWin,
    winningPick: winningChoice?.number ?? null,
    opponentReplies: [],
    traceEvents: [],
  });
  return steps;
}

export function randomizeCanIWin({
  maxChoosableLimit,
  desiredTotalLimit,
  random = Math.random,
}) {
  if (
    !Number.isInteger(maxChoosableLimit) ||
    maxChoosableLimit < MIN_RANDOM_CHOOSABLE_LIMIT ||
    maxChoosableLimit > MAX_RANDOM_CHOOSABLE_LIMIT
  ) {
    throw new TypeError(
      `maxChoosableLimit must be an integer from ${MIN_RANDOM_CHOOSABLE_LIMIT} to ${MAX_RANDOM_CHOOSABLE_LIMIT}`,
    );
  }
  if (
    !Number.isInteger(desiredTotalLimit) ||
    desiredTotalLimit < MIN_RANDOM_TARGET_LIMIT ||
    desiredTotalLimit > MAX_RANDOM_TARGET_LIMIT
  ) {
    throw new TypeError(
      `desiredTotalLimit must be an integer from ${MIN_RANDOM_TARGET_LIMIT} to ${MAX_RANDOM_TARGET_LIMIT}`,
    );
  }
  if (typeof random !== "function") throw new TypeError("random must be a function");

  const maxChoosableInteger = randomInteger(
    MIN_RANDOM_CHOOSABLE_LIMIT,
    Math.min(maxChoosableLimit, desiredTotalLimit - 1),
    random,
  );
  const maximumSum = (maxChoosableInteger * (maxChoosableInteger + 1)) / 2;
  const desiredTotal = randomInteger(
    maxChoosableInteger + 1,
    Math.min(desiredTotalLimit, maximumSum + 1),
    random,
  );
  return { maxChoosableInteger, desiredTotal };
}
