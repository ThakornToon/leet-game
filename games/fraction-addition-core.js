export const MIN_TERMS = 2;
export const MAX_TERMS = 6;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function formatFraction(num, den) {
  return `${num}/${den}`;
}

export function buildFractionSteps(terms) {
  let curNum = 0;
  let curDen = 1;

  const steps = [
    {
      kind: "intro",
      termIndex: -1,
      term: null,
      before: { num: 0, den: 1 },
      raw: null,
      divisor: 1,
      after: { num: 0, den: 1 },
    },
  ];

  terms.forEach((term, idx) => {
    const rawNum = curNum * term.den + term.num * curDen;
    const rawDen = curDen * term.den;
    const divisor = gcd(rawNum, rawDen);
    const nextNum = rawNum === 0 ? 0 : rawNum / divisor;
    const nextDen = rawNum === 0 ? 1 : rawDen / divisor;

    steps.push({
      kind: idx === terms.length - 1 ? "done" : "step",
      termIndex: idx,
      term,
      before: { num: curNum, den: curDen },
      raw: { num: rawNum, den: rawDen },
      divisor,
      after: { num: nextNum, den: nextDen },
    });

    curNum = nextNum;
    curDen = nextDen;
  });

  return steps;
}

export function randomizeTerms(count = randomInt(3, 5)) {
  const safeCount = Math.max(MIN_TERMS, Math.min(MAX_TERMS, count));
  return Array.from({ length: safeCount }, (_, i) => {
    const sign = i === 0 ? (Math.random() < 0.4 ? -1 : 1) : (Math.random() < 0.5 ? -1 : 1);
    const num = sign * randomInt(1, 9);
    const den = randomInt(2, 10);
    return { num, den };
  });
}

export function formatTerm(term, isFirst = false) {
  if (term.num < 0) return `-${Math.abs(term.num)}/${term.den}`;
  return isFirst ? `${term.num}/${term.den}` : `+${term.num}/${term.den}`;
}
