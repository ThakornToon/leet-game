import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const headings = ["↑", "→", "↓", "←"];
const directionNames = [["เหนือ", "north"], ["ตะวันออก", "east"], ["ใต้", "south"], ["ตะวันตก", "west"]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("บังคับหุ่นยนต์เดิน", "Guide the walking robot"),
    description: t(
      "สั่งหุ่นยนต์เลี้ยวและเดินทีละคำสั่ง ระวังสิ่งกีดขวาง แล้วส่งระยะห่างกำลังสองที่ไกลที่สุดจากจุดเริ่ม",
      "Turn and move the robot through each command, avoiding obstacles. Submit the greatest squared distance from the origin.",
    ),
  });
  let commands = [2, -1, 3, -2, 1, -1, 2];
  let obstacles = new Set(["2,2", "-1,4"]);
  let x = 0;
  let y = 0;
  let direction = 0;
  let nextCommand = 0;
  let furthest = 0;
  let farthestPosition = [0, 0];
  let trail = new Set(["0,0"]);
  let maxCommands = 100;
  let maxObstacles = 100;
  const map = element("div", "cell-grid robot-grid");
  const commandList = element("div", "number-tiles robot-command-list");
  const commandHeader = element("div", "robot-section-heading");
  const commandProgress = element("span", "robot-command-progress");
  commandHeader.append(
    element("p", "robot-section-title", t("ลำดับคำสั่ง", "Command sequence")),
    commandProgress,
  );
  const commandSection = element("section", "robot-command-section");
  commandSection.append(commandHeader, commandList);
  const mapSection = element("section", "robot-map-section");
  mapSection.append(
    element("p", "robot-section-title", t("แผนที่การเดินทาง", "Robot map")),
    map,
  );
  const legend = element("div", "robot-legend");
  [
    ["robot-legend-player", t("หุ่นยนต์", "Robot")],
    ["robot-legend-trail", t("เส้นทางที่เดินแล้ว", "Trail")],
    ["robot-legend-obstacle", t("สิ่งกีดขวาง", "Obstacle")],
    ["robot-legend-origin", t("จุดเริ่ม", "Origin")],
    ["robot-legend-farthest", t("จุดที่ไกลสุด", "Farthest point")],
  ].forEach(([swatchClass, label]) => {
    const item = element("span", "robot-legend-item");
    item.append(
      element("span", `robot-legend-swatch ${swatchClass}`),
      element("span", "", label),
    );
    legend.append(item);
  });
  mapSection.append(legend);
  const distance = element("span", "stat-chip robot-distance");
  const answerField = document.createElement("input");
  answerField.className = "module-input";
  answerField.type = "number";
  answerField.min = "0";
  answerField.step = "1";
  answerField.setAttribute("aria-label", t("ระยะห่างกำลังสองสูงสุด", "Maximum squared distance"));
  const answerLabel = element("label", "module-field", t("ระยะห่างกำลังสองสูงสุด", "Maximum squared distance"));
  answerLabel.append(answerField);
  const checkButton = actionButton(t("ส่งคำตอบ", "Submit answer"), checkAnswer, "button-primary");
  const panel = sidePanel(
    shell.sidebar,
    t("ภารกิจหุ่นยนต์", "Robot mission"),
    t("ไกลจากจุดเริ่มแค่ไหน?", "How far from the origin?"),
    t("ทำตามคำสั่งทั้งหมด แล้วส่งค่า x² + y² ที่มากที่สุดซึ่งหุ่นยนต์เคยไปถึง", "Run every command, then submit the largest value of x² + y² the robot reached."),
  );
  panel.append(answerLabel, checkButton, distance);
  shell.board.append(commandSection, mapSection);
  const stepButton = actionButton(t("ทำคำสั่งถัดไป", "Run next command"), runCommand, "button-primary");
  shell.actions.append(
    stepButton,
    actionButton(t("สุ่มเส้นทางใหม่", "Randomize route"), newRound, "button-secondary"),
  );
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("คำสั่ง", "Commands")),
    element("h3", "", t("ซ้าย −1 · ขวา −2", "Left −1 · right −2")),
    element("p", "", t("จำนวนบวกคือระยะเดินไปข้างหน้า หุ่นยนต์จะหยุดก่อนชนสิ่งกีดขวาง", "Positive numbers move forward. The robot stops before an obstacle.")),
  );
  shell.sidebar.append(guide);
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนคำสั่งสูงสุด", "Maximum number of commands"),
    min: 7,
    max: 100,
    onApply: (value) => {
      maxCommands = value;
      newRound();
    },
  });
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนสิ่งกีดขวางสูงสุด", "Maximum number of obstacles"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxObstacles = value;
      newRound();
    },
  });

  function render() {
    commandList.replaceChildren(...commands.map((command, index) => {
      const state = index === nextCommand && nextCommand < commands.length
        ? "is-current"
        : index < nextCommand ? "is-complete" : "is-upcoming";
      const kind = command === -1
        ? "is-turn-left"
        : command === -2 ? "is-turn-right" : "is-forward";
      const item = element(
        "span",
        `stat-chip robot-command ${kind} ${state}`,
        command === -1 ? "↶" : command === -2 ? "↷" : `↑ ${command}`,
      );
      item.setAttribute("aria-label", t(
        command === -1 ? "เลี้ยวซ้าย" : command === -2 ? "เลี้ยวขวา" : `เดินหน้า ${command} ช่อง`,
        command === -1 ? "Turn left" : command === -2 ? "Turn right" : `Move forward ${command} spaces`,
      ));
      if (state === "is-current") item.setAttribute("aria-current", "step");
      return item;
    }));
    commandProgress.textContent = nextCommand === commands.length
      ? t(`ครบ ${commands.length} คำสั่งแล้ว`, `All ${commands.length} commands complete`)
      : t(`คำสั่งถัดไป ${nextCommand + 1} / ${commands.length}`, `Next command ${nextCommand + 1} of ${commands.length}`);
    map.style.gridTemplateColumns = "repeat(17, minmax(0, 1fr))";
    map.replaceChildren();
    for (let row = 8; row >= -8; row -= 1) {
      for (let column = -8; column <= 8; column += 1) {
        const key = `${column},${row}`;
        const isRobot = x === column && y === row;
        const isOrigin = column === 0 && row === 0;
        const isFarthest = farthestPosition[0] === column && farthestPosition[1] === row;
        const isObstacle = obstacles.has(key);
        const classes = ["cell-button", "robot-cell"];
        if (isObstacle) classes.push("robot-obstacle");
        if (trail.has(key)) classes.push("robot-trail");
        if (isOrigin) classes.push("robot-origin");
        if (isFarthest) classes.push("robot-farthest");
        if (isRobot) classes.push("robot-player");
        const cell = element(
          "div",
          classes.join(" "),
          isRobot ? headings[direction] : isObstacle ? "■" : isFarthest ? "★" : isOrigin ? "⌖" : "",
        );
        const [directionTh, directionEn] = directionNames[direction];
        cell.setAttribute(
          "aria-label",
          t(
            `พิกัด ${column}, ${row}${isRobot ? `, หุ่นยนต์หันไปทาง${directionTh}` : ""}${isObstacle ? ", สิ่งกีดขวาง" : ""}${isOrigin ? ", จุดเริ่ม" : ""}${isFarthest ? ", จุดที่ไกลสุด" : ""}`,
            `Coordinate ${column}, ${row}${isRobot ? `, robot facing ${directionEn}` : ""}${isObstacle ? ", obstacle" : ""}${isOrigin ? ", origin" : ""}${isFarthest ? ", farthest point" : ""}`,
          ),
        );
        map.append(cell);
      }
    }
    distance.replaceChildren(
      document.createTextNode(t("ตำแหน่ง", "Position")),
      element("strong", "", `(${x}, ${y})`),
      document.createTextNode(t(" · ไกลสุด", " · farthest")),
      element("strong", "", String(furthest)),
      document.createTextNode(t(" ที่ ", " at ")),
      element("strong", "", `(${farthestPosition[0]}, ${farthestPosition[1]})`),
    );
    stepButton.disabled = nextCommand >= commands.length;
  }

  function runCommand() {
    if (nextCommand >= commands.length) return;
    const command = commands[nextCommand];
    nextCommand += 1;
    if (command === -1) direction = (direction + 3) % 4;
    else if (command === -2) direction = (direction + 1) % 4;
    else {
      const offsets = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      for (let step = 0; step < command; step += 1) {
        const nextX = x + offsets[direction][0];
        const nextY = y + offsets[direction][1];
        if (obstacles.has(`${nextX},${nextY}`)) break;
        x = nextX;
        y = nextY;
        trail.add(`${x},${y}`);
        const squaredDistance = x * x + y * y;
        if (squaredDistance > furthest) {
          furthest = squaredDistance;
          farthestPosition = [x, y];
        }
      }
    }
    clearFeedback(shell);
    setStatus(shell, nextCommand === commands.length
      ? t(`ครบทุกคำสั่งแล้ว ระยะห่างกำลังสองสูงสุดคือ ${furthest}`, `All commands complete. Maximum squared distance: ${furthest}.`)
      : t(`ทำคำสั่งที่ ${nextCommand} จาก ${commands.length} แล้ว`, `Ran command ${nextCommand} of ${commands.length}.`));
    render();
  }

  function checkAnswer() {
    const value = answerField.value.trim();
    const answer = Number(value);
    if (!value || !Number.isInteger(answer) || answer < 0) {
      answerField.setCustomValidity(t("ใส่จำนวนเต็มตั้งแต่ 0 ขึ้นไป", "Enter a whole number greater than or equal to 0."));
      answerField.reportValidity();
      return;
    }
    answerField.setCustomValidity("");
    if (nextCommand !== commands.length) {
      setStatus(shell, t("ทำคำสั่งให้ครบก่อนส่งคำตอบ", "Run all commands before submitting your answer."), "error");
      return;
    }
    const expected = calculateFarthest(commands, obstacles);
    if (answer === expected) {
      setStatus(shell, t(`ถูกต้อง ระยะห่างกำลังสองสูงสุดคือ ${expected}`, `Correct! The maximum squared distance is ${expected}.`), "success");
      showFeedback(shell, "success", t("หุ่นยนต์เดินตามคำสั่งได้ถูกต้อง", "You simulated the robot correctly."));
    } else {
      setStatus(shell, t(`คำตอบที่ส่งคือ ${answer} ลองตรวจการเลี้ยวและสิ่งกีดขวาง`, `You submitted ${answer}. Check the turns and obstacles.`), "error");
      showFeedback(shell, "error", t(`คำตอบที่ถูกคือ ${expected}`, `The correct answer is ${expected}.`));
    }
  }

  function calculateFarthest(sequence, blocked) {
    let px = 0;
    let py = 0;
    let facing = 0;
    let best = 0;
    const offsets = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (const command of sequence) {
      if (command === -1) facing = (facing + 3) % 4;
      else if (command === -2) facing = (facing + 1) % 4;
      else {
        for (let step = 0; step < command; step += 1) {
          const nx = px + offsets[facing][0];
          const ny = py + offsets[facing][1];
          if (blocked.has(`${nx},${ny}`)) break;
          px = nx;
          py = ny;
          best = Math.max(best, px * px + py * py);
        }
      }
    }
    return best;
  }

  function newRound() {
    let remainingSteps = 8;
    commands = Array.from({ length: randomSize(7, maxCommands) }, () => {
      if (remainingSteps === 0 || Math.random() < 0.38) return Math.random() < 0.5 ? -1 : -2;
      const distance = randomInteger(1, Math.min(3, remainingSteps));
      remainingSteps -= distance;
      return distance;
    });
    if (!commands.some((command) => command > 0)) commands[0] = 2;
    obstacles = new Set();
    const obstacleCount = randomSize(6, maxObstacles);
    while (obstacles.size < obstacleCount) {
      const ox = randomInteger(-6, 6);
      const oy = randomInteger(-6, 6);
      if (ox !== 0 || oy !== 0) obstacles.add(`${ox},${oy}`);
    }
    x = 0;
    y = 0;
    direction = 0;
    nextCommand = 0;
    furthest = 0;
    farthestPosition = [0, 0];
    trail = new Set(["0,0"]);
    answerField.value = "";
    answerField.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("ทำคำสั่งทีละรายการ แล้วหาค่าระยะห่างสูงสุด", "Run the commands one at a time and find the greatest distance."));
    render();
  }

  answerField.addEventListener("input", () => answerField.setCustomValidity(""));
  setStatus(shell, t("หุ่นยนต์เริ่มที่ (0, 0) และหันขึ้นเหนือ", "The robot starts at (0, 0), facing north."));
  render();
}
