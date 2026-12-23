export function buildDiceRollSteps({ dice, faces, target }) {
  if (!Number.isInteger(dice) || dice < 0) {
    throw new RangeError("dice must be a non-negative integer");
  }
  if (!Number.isInteger(faces) || faces < 1) {
    throw new RangeError("faces must be a positive integer");
  }
  if (!Number.isInteger(target) || target < 0) {
    throw new RangeError("target must be a non-negative integer");
  }
  if (target > dice * faces) {
    throw new RangeError("target cannot exceed dice * faces");
  }

  const width = target + 1;
  const emptyRow = () => Array(width).fill(null);
  const baseRow = Array(width).fill(0);
  baseRow[0] = 1;

  const steps = [{
    kind: "base",
    dice: 0,
    sum: 0,
    row: baseRow.slice(),
    previous: null,
    contributions: [],
    value: 1,
    final: dice === 0 && target === 0,
  }];
  const rows = [baseRow.slice()];

  let previous = baseRow;
  for (let die = 1; die <= dice; die += 1) {
    const row = emptyRow();
    for (let sum = 0; sum <= target; sum += 1) {
      const contributions = [];
      let value = 0;

      if (sum > 0) {
        const maxFace = Math.min(faces, sum);
        for (let face = 1; face <= maxFace; face += 1) {
          const fromSum = sum - face;
          const part = previous[fromSum] ?? 0;
          contributions.push({ face, fromSum, value: part });
          value += part;
        }
      }

      row[sum] = value;
      steps.push({
        kind: "cell",
        dice: die,
        sum,
        row: row.slice(),
        previous,
        contributions,
        value,
        final: die === dice && sum === target,
      });
    }
    previous = row;
    rows.push(row.slice());
  }

  return { dice, faces, target, rows, steps, answer: previous[target] };
}