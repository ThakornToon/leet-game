export const DICE_FACES = 6;
export const MIN_N = 2;
export const MAX_N = 6;
export const MIN_LIMIT = 1;
export const MAX_LIMIT = 4;
export const MOD = 1_000_000_007;

function emptyLayer(maxRun) {
  return Array.from({ length: DICE_FACES }, () => Array(maxRun + 1).fill(null));
}

function zeroLayer(maxRun) {
  return Array.from({ length: DICE_FACES }, () => Array(maxRun + 1).fill(0));
}

function cloneLayer(layer) {
  return layer.map((row) => row.slice());
}

export function buildDiceRollSimulationSteps({ n, limits }) {
  if (!Number.isInteger(n) || n < 1 || n > 12) {
    throw new RangeError("n must be an integer between 1 and 12");
  }
  if (!Array.isArray(limits) || limits.length !== DICE_FACES) {
    throw new RangeError("limits must contain exactly 6 values");
  }
  if (limits.some((value) => !Number.isInteger(value) || value < 1 || value > 15)) {
    throw new RangeError("each limit must be an integer between 1 and 15");
  }

  const maxRun = Math.max(...limits);
  const steps = [];
  const layers = [zeroLayer(maxRun)];

  const firstLayer = emptyLayer(maxRun);
  for (let face = 0; face < DICE_FACES; face += 1) {
    firstLayer[face][1] = 1;
    steps.push({
      kind: "base",
      pos: 1,
      face,
      run: 1,
      previous: cloneLayer(layers[0]),
      layer: cloneLayer(firstLayer),
      contributions: [],
      value: 1,
    });
  }
  layers.push(firstLayer);

  let previous = firstLayer;
  for (let pos = 2; pos <= n; pos += 1) {
    const layer = emptyLayer(maxRun);
    let snapshot = emptyLayer(maxRun);

    for (let face = 0; face < DICE_FACES; face += 1) {
      const contributions = [];
      let value = 0;

      for (let prevFace = 0; prevFace < DICE_FACES; prevFace += 1) {
        if (prevFace === face) continue;
        for (let run = 1; run <= limits[prevFace]; run += 1) {
          const part = previous[prevFace][run] ?? 0;
          if (part > 0) {
            contributions.push({ face: prevFace, run, value: part });
            value = (value + part) % MOD;
          }
        }
      }

      layer[face][1] = value;
      snapshot[face][1] = value;
      steps.push({
        kind: "cell",
        pos,
        face,
        run: 1,
        previous: cloneLayer(previous),
        layer: cloneLayer(snapshot),
        contributions,
        value,
      });

      for (let run = 2; run <= limits[face]; run += 1) {
        const from = previous[face][run - 1] ?? 0;
        layer[face][run] = from;
        snapshot[face][run] = from;
        steps.push({
          kind: "cell",
          pos,
          face,
          run,
          previous: cloneLayer(previous),
          layer: cloneLayer(snapshot),
          contributions: [{ face, run: run - 1, value: from }],
          value: from,
        });
      }
    }

    layers.push(layer);
    previous = layer;
  }

  const finalLayer = layers[n];
  const contributions = [];
  let answer = 0;
  for (let face = 0; face < DICE_FACES; face += 1) {
    let faceSum = 0;
    for (let run = 1; run <= limits[face]; run += 1) {
      faceSum = (faceSum + (finalLayer[face][run] ?? 0)) % MOD;
    }
    contributions.push({ face, run: 0, value: faceSum });
    answer = (answer + faceSum) % MOD;
  }

  steps.push({
    kind: "summary",
    pos: n,
    face: -1,
    run: -1,
    previous: cloneLayer(layers[n - 1]),
    layer: cloneLayer(finalLayer),
    contributions,
    value: answer,
  });

  return { n, limits, maxRun, steps, answer };
}