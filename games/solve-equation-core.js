export const MIN_TERMS = 2;
export const MAX_TERMS = 5;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function parseSide(side) {
  let coeffX = 0;
  let constant = 0;
  const tokens = side.match(/[+-]?[^+-]+/g) || [];
  for (const tok of tokens) {
    if (tok.endsWith("x")) {
      const raw = tok.slice(0, -1);
      if (raw === "" || raw === "+") coeffX += 1;
      else if (raw === "-") coeffX -= 1;
      else coeffX += Number(raw);
    } else {
      constant += Number(tok);
    }
  }
  return { tokens, coeffX, constant };
}

export function formatLinear(x, c) {
  const parts = [];
  if (x !== 0) {
    if (x === 1) parts.push("x");
    else if (x === -1) parts.push("-x");
    else parts.push(`${x}x`);
  }
  if (c !== 0 || parts.length === 0) {
    if (c > 0 && parts.length > 0) parts.push(`+${c}`);
    else parts.push(`${c}`);
  }
  return parts.join("");
}

export function buildEquationSteps(equation) {
  const [lhsRaw, rhsRaw] = equation.replace(/\s+/g, "").split("=");
  const left = parseSide(lhsRaw);
  const right = parseSide(rhsRaw);
  const netX = left.coeffX - right.coeffX;
  const netConst = right.constant - left.constant;

  let answer = "No solution";
  if (netX === 0 && netConst === 0) answer = "Infinite solutions";
  else if (netX !== 0) answer = `x=${netConst / netX}`;

  return {
    equation: `${lhsRaw}=${rhsRaw}`,
    left,
    right,
    netX,
    netConst,
    answer,
    steps: [
      {
        kind: "intro",
        leftX: null,
        leftConst: null,
        rightX: null,
        rightConst: null,
        display: `${lhsRaw} = ${rhsRaw}`,
      },
      {
        kind: "lhs",
        leftX: left.coeffX,
        leftConst: left.constant,
        rightX: null,
        rightConst: null,
        display: `${formatLinear(left.coeffX, left.constant)} = ${rhsRaw}`,
      },
      {
        kind: "rhs",
        leftX: left.coeffX,
        leftConst: left.constant,
        rightX: right.coeffX,
        rightConst: right.constant,
        display: `${formatLinear(left.coeffX, left.constant)} = ${formatLinear(right.coeffX, right.constant)}`,
      },
      {
        kind: "move",
        leftX: netX,
        leftConst: 0,
        rightX: 0,
        rightConst: netConst,
        display: `${formatLinear(netX, 0)} = ${netConst}`,
      },
      {
        kind: "done",
        leftX: netX,
        leftConst: 0,
        rightX: 0,
        rightConst: netConst,
        display: answer,
      },
    ],
  };
}

function makeSide(termCount) {
  const parts = [];
  for (let i = 0; i < termCount; i += 1) {
    const isX = Math.random() < 0.5;
    const sign = i === 0 ? (Math.random() < 0.25 ? "-" : "") : Math.random() < 0.5 ? "+" : "-";
    if (isX) {
      const k = randomInt(1, 3);
      parts.push(`${sign}${k === 1 ? "" : k}x`);
    } else {
      parts.push(`${sign}${randomInt(1, 9)}`);
    }
  }
  return parts.join("");
}

export function randomizeEquation(termsPerSide = 3) {
  const safeTerms = Math.max(MIN_TERMS, Math.min(MAX_TERMS, termsPerSide));
  // Try a few times to get a clean integer solution (or occasional special case)
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const lhs = makeSide(safeTerms);
    const rhs = makeSide(safeTerms);
    const plan = buildEquationSteps(`${lhs}=${rhs}`);
    if (plan.netX === 0 || Number.isInteger(plan.netConst / plan.netX)) {
      return `${lhs}=${rhs}`;
    }
  }
  return "x+5-3+x=6+x-2";
}
