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

const START = "0000";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เปิดรหัสล็อก", "Open the Lock"),
    description: t(
      "หมุนวงล้อทีละหลักจาก 0000 ไปยังรหัสเป้าหมาย หลีกเลี่ยงรหัสต้องห้าม แล้วขอเฉลยเพื่อดูเส้นทางที่สั้นที่สุด",
      "Turn one digit at a time from 0000 to the target, avoid deadends, then reveal the shortest solution.",
    ),
  });

  let target = "1357";
  let deadends = new Set();
  let code = START;
  let turns = 0;
  let maxDeadends = 24;
  let finished = false;
  let revealed = false;
  let solution = [];

  const targetCard = element("div", "otl-target");
  const currentLabel = element("p", "otl-current");
  const wheels = element("div", "otl-wheels");
  const deadendLabel = element("p", "otl-deadends");
  const solutionPanel = element("section", "otl-solution");
  solutionPanel.hidden = true;
  shell.board.append(targetCard, currentLabel, wheels, deadendLabel, solutionPanel);

  const revealButton = actionButton(t("ขอเฉลย", "Reveal solution"), revealSolution, "button-primary");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");
  shell.actions.append(revealButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("ภารกิจ", "Mission"),
    t("เปิดรหัสเป้าหมาย", "Open the target lock"),
    t(
      "กด + หรือ − เพื่อหมุนหนึ่งหลักขึ้นหรือลง เลขจะวนระหว่าง 0 กับ 9 ห้ามเข้า deadend เมื่อถึงเป้าหมาย เกมจะแสดงจำนวนครั้งที่ใช้ ส่วนปุ่มขอเฉลยจะแสดงเส้นทางสั้นที่สุดที่คำนวณด้วย BFS",
      "Use + or − to turn one digit up or down. Digits wrap between 0 and 9. Avoid deadends. Reach the target to see your turn count, or reveal the BFS shortest path.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนรหัสต้องห้ามสูงสุด", "Maximum number of deadends"),
    min: 6,
    max: 100,
    initial: maxDeadends,
    onApply: (value) => { maxDeadends = value; newRound(); },
  });

  function neighbors(value) {
    const result = [];
    for (let position = 0; position < 4; position += 1) {
      for (const delta of [-1, 1]) {
        const digit = (Number(value[position]) + delta + 10) % 10;
        result.push(`${value.slice(0, position)}${digit}${value.slice(position + 1)}`);
      }
    }
    return result;
  }

  function shortestPath() {
    const queue = [START];
    const parent = new Map([[START, null]]);
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head];
      if (current === target) break;
      for (const next of neighbors(current)) {
        if (deadends.has(next) || parent.has(next)) continue;
        parent.set(next, current);
        queue.push(next);
      }
    }
    if (!parent.has(target)) return [];
    const path = [];
    for (let value = target; value !== null; value = parent.get(value)) path.push(value);
    return path.reverse();
  }

  function rotate(position, delta) {
    if (finished || revealed) return;
    const digit = (Number(code[position]) + delta + 10) % 10;
    const next = `${code.slice(0, position)}${digit}${code.slice(position + 1)}`;
    if (deadends.has(next)) {
      setStatus(shell, t(`${next} เป็นรหัสต้องห้าม ลองหมุนอีกทาง`, `${next} is a deadend. Try turning the other way.`), "error");
      showFeedback(shell, "error", t("รหัสยังไม่เปลี่ยน", "The lock did not move."));
      return;
    }
    code = next;
    turns += 1;
    clearFeedback(shell);
    if (code === target) {
      finished = true;
      setStatus(shell, t(`เปิดล็อกสำเร็จใน ${turns} ครั้งที่หมุน`, `Lock opened in ${turns} turns.`), "success");
      showFeedback(shell, "success", t("ทำได้แล้ว! กดขอเฉลยเพื่อเทียบกับเส้นทางสั้นที่สุด", "You opened it! Reveal the solution to compare with the shortest path."));
    } else {
      setStatus(shell, t(`หมุนแล้ว ${turns} ครั้ง`, `${turns} turn(s) used.`));
    }
    render();
  }

  function render() {
    targetCard.replaceChildren(
      element("span", "otl-label", t("รหัสเป้าหมาย", "Target code")),
      element("strong", "otl-code-large is-target", target),
    );
    currentLabel.replaceChildren(
      element("span", "otl-label", t("รหัสปัจจุบัน", "Current code")),
      element("strong", "otl-current-code", code),
      element("span", "otl-turn-count", t(`หมุน ${turns} ครั้ง`, `${turns} turns`)),
    );
    wheels.replaceChildren(...code.split("").map((digit, position) => {
      const wheel = element("div", "otl-wheel");
      const up = actionButton("＋", () => rotate(position, 1), "button-outline");
      const face = element("strong", "otl-wheel-face", digit);
      const down = actionButton("−", () => rotate(position, -1), "button-outline");
      up.setAttribute("aria-label", t(`หมุนหลักที่ ${position + 1} ขึ้น`, `Turn digit ${position + 1} up`));
      down.setAttribute("aria-label", t(`หมุนหลักที่ ${position + 1} ลง`, `Turn digit ${position + 1} down`));
      up.disabled = finished || revealed;
      down.disabled = finished || revealed;
      wheel.append(up, face, down);
      return wheel;
    }));
    deadendLabel.replaceChildren(
      element("strong", "", t("รหัสต้องห้าม", "Deadends")),
      element("span", "", [...deadends].join(", ")),
    );
    revealButton.disabled = revealed;
    revealButton.textContent = revealed ? t("แสดงเฉลยแล้ว", "Solution revealed") : t("ขอเฉลย", "Reveal solution");
  }

  function revealSolution() {
    if (revealed) return;
    revealed = true;
    solutionPanel.hidden = false;
    solutionPanel.replaceChildren(
      element("h3", "", t("เฉลย: เส้นทางสั้นที่สุด", "Solution: shortest path")),
      element("p", "otl-solution-count", t(`ใช้ ${solution.length - 1} ครั้งที่หมุน`, `${solution.length - 1} turns`)),
      element("div", "otl-solution-path", solution.join(" → ")),
      element("p", "otl-solution-note", t("BFS สำรวจรหัสตามจำนวนครั้งที่หมุน จึงรับประกันว่าเส้นทางนี้สั้นที่สุดและไม่ผ่าน deadend", "BFS explores codes by turn count, so this path is shortest and avoids every deadend.")),
    );
    setStatus(shell, t(`เส้นทางสั้นที่สุดใช้ ${solution.length - 1} ครั้ง`, `The shortest path takes ${solution.length - 1} turns.`), "success");
    showFeedback(shell, "success", t("ลองเทียบเส้นทางของคุณกับเฉลยได้เลย", "Compare your route with the solution."));
    render();
  }

  function restart() {
    code = START;
    turns = 0;
    finished = false;
    revealed = false;
    solutionPanel.hidden = true;
    clearFeedback(shell);
    setStatus(shell, t("เริ่มจาก 0000 แล้วหมุนไปยังรหัสเป้าหมาย", "Starting at 0000. Turn the wheels to reach the target."));
    render();
  }

  function newRound() {
    do {
      target = String(randomInteger(1, 9999)).padStart(4, "0");
      deadends = new Set();
      const count = randomSize(6, maxDeadends);
      while (deadends.size < count) {
        const candidate = String(randomInteger(0, 9999)).padStart(4, "0");
        if (candidate !== START && candidate !== target) deadends.add(candidate);
      }
      solution = shortestPath();
    } while (solution.length === 0);
    restart();
    setStatus(shell, t(`ไปให้ถึง ${target} โดยหลบรหัสต้องห้าม`, `Reach ${target} while avoiding the deadends.`));
  }

  newRound();
}
