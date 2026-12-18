export const MIN_INS = 4;
export const MAX_INS = 10;
export const DEFAULT_INS = 6;

export const DIRS = [
  { dx: 0, dy: 1, arrow: "↑", nameTh: "เหนือ (N)", nameEn: "North (N)" },
  { dx: 1, dy: 0, arrow: "→", nameTh: "ตะวันออก (E)", nameEn: "East (E)" },
  { dx: 0, dy: -1, arrow: "↓", nameTh: "ใต้ (S)", nameEn: "South (S)" },
  { dx: -1, dy: 0, arrow: "←", nameTh: "ตะวันตก (W)", nameEn: "West (W)" },
];

export function randomizeRobotInstructions(len = DEFAULT_INS) {
  const n = Math.max(MIN_INS, Math.min(MAX_INS, Number(len) || DEFAULT_INS));
  const choices = ["G", "G", "L", "R"];
  let out = "";
  for (let i = 0; i < n; i += 1) {
    out += choices[Math.floor(Math.random() * choices.length)];
  }
  return out;
}

export function buildRobotBoundedSteps(instructions) {
  let x = 0;
  let y = 0;
  let dir = 0;
  const trail = [[0, 0]];

  const steps = [
    {
      kind: "intro",
      cmdIndex: -1,
      cmd: "",
      x,
      y,
      dir,
      trail: [[0, 0]],
      bounded: null,
    },
  ];

  for (let i = 0; i < instructions.length; i += 1) {
    const cmd = instructions[i];
    if (cmd === "G") {
      x += DIRS[dir].dx;
      y += DIRS[dir].dy;
      trail.push([x, y]);
    } else if (cmd === "L") {
      dir = (dir + 3) % 4;
    } else if (cmd === "R") {
      dir = (dir + 1) % 4;
    }
    steps.push({
      kind: "cmd",
      cmdIndex: i,
      cmd,
      x,
      y,
      dir,
      trail: trail.map((p) => [...p]),
      bounded: null,
    });
  }

  const bounded = (x === 0 && y === 0) || dir !== 0;
  steps.push({
    kind: "done",
    cmdIndex: instructions.length - 1,
    cmd: "",
    x,
    y,
    dir,
    trail: trail.map((p) => [...p]),
    bounded,
  });

  return steps;
}
