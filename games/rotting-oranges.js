import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const examples = [
  [[2, 1, 1], [1, 1, 0], [0, 1, 1]],
  [[2, 1, 1], [0, 1, 1], [1, 0, 1]],
];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("หยุดการแพร่กระจาย", "Stop the spread"),
    description: t(
      "ส้มเน่าทำให้ส้มสดที่อยู่ติดกันเน่าทุกนาที คำนวณว่าต้องใช้เวลากี่นาทีหรือมีส้มที่ไปไม่ถึงหรือไม่",
      "Rotting oranges spread to adjacent fresh oranges each minute. Find the time needed, or determine if some can never rot.",
    ),
  });
  let initialGrid = examples[0].map((row) => [...row]);
  let grid = initialGrid.map((row) => [...row]);
  let minute = 0;
  let finished = false;
  let maxDimension = 20;
  const map = element("div", "cell-grid orange-grid");
  const minuteLabel = element("span", "stat-chip");
  const answerPanel = sidePanel(
    shell.sidebar,
    t("ส่งคำตอบ", "Submit your answer"),
    t("ใช้เวลากี่นาที?", "How many minutes?"),
    t("ส่งจำนวนเต็มของนาที หรือส่ง -1 ถ้ามีส้มสดที่ไม่มีทางเน่า", "Enter the number of minutes, or -1 if some fresh oranges can never rot."),
  );
  const answerField = labelledInput(t("นาทีทั้งหมด", "Total minutes"), { type: "number", min: -1, value: "" });
  const checkButton = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  answerPanel.append(answerField.label, checkButton, minuteLabel);
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("จำลองเวลา", "Time simulation")),
    element("h3", "", t("หนึ่งครั้ง = หนึ่งนาที", "One step = one minute")),
    element("p", "", t("ส้มที่เน่าแล้วจะแพร่เชื้อขึ้น ลง ซ้าย และขวาพร้อมกัน", "Rotting oranges spread up, down, left, and right at the same time.")),
  );
  shell.sidebar.append(guide);
  shell.board.append(map);
  const stepButton = actionButton(t("เดินหนึ่งนาที", "Advance one minute"), advanceMinute, "button-primary");
  shell.actions.append(
    stepButton,
    actionButton(t("สุ่มตารางและเริ่ม", "Randomize grid & start"), newPuzzle, "button-secondary"),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"),
    min: 6,
    max: 20,
    onApply: (value) => {
      maxDimension = value;
      newPuzzle();
    },
  });

  function render() {
    map.style.gridTemplateColumns = `repeat(${grid[0].length}, minmax(0, 1fr))`;
    map.replaceChildren();
    grid.forEach((row, rowIndex) => {
      row.forEach((value, columnIndex) => {
        const type = value === 0 ? t("ว่าง", "empty") : value === 1 ? t("สด", "fresh") : t("เน่า", "rotten");
        const cell = element(
          "div",
          `cell-button orange-cell orange-${value}`,
          value === 0 ? "·" : value === 1 ? "●" : "◉",
        );
        cell.setAttribute("aria-label", t(
          `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: ${type}`,
          `Row ${rowIndex + 1}, column ${columnIndex + 1}: ${type}`,
        ));
        map.append(cell);
      });
    });
    minuteLabel.replaceChildren(
      element("span", "", t("เวลาจำลอง", "Simulated time")),
      element("strong", "", t(`${minute} นาที`, `${minute} min`)),
    );
    stepButton.disabled = finished;
  }

  function advanceMinute() {
    if (finished) return;
    const next = grid.map((row) => [...row]);
    const newlyRotten = [];
    grid.forEach((row, rowIndex) => {
      row.forEach((value, columnIndex) => {
        if (value !== 2) return;
        for (const [rowOffset, columnOffset] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nextRow = rowIndex + rowOffset;
          const nextColumn = columnIndex + columnOffset;
          if (
            nextRow >= 0 &&
            nextRow < grid.length &&
            nextColumn >= 0 &&
            nextColumn < grid[0].length &&
            grid[nextRow][nextColumn] === 1
          ) {
            next[nextRow][nextColumn] = 2;
            newlyRotten.push([nextRow, nextColumn]);
          }
        }
      });
    });

    if (newlyRotten.length > 0) {
      grid = next;
      minute += 1;
      const freshRemain = grid.some((row) => row.includes(1));
      if (!freshRemain) {
        finished = true;
        setStatus(shell, t(`ส้มทุกผลเน่าแล้วใน ${minute} นาที`, `All oranges rotted in ${minute} minute(s).`), "success");
      } else {
        setStatus(shell, t(`นาทีที่ ${minute}: ส้มใหม่เน่า ${newlyRotten.length} ผล`, `Minute ${minute}: ${newlyRotten.length} more orange(s) rotted.`));
      }
    } else {
      finished = true;
      const freshRemain = grid.some((row) => row.includes(1));
      setStatus(
        shell,
        freshRemain
          ? t("ไม่มีส้มเน่าที่อยู่ติดส้มสดแล้ว จึงแพร่ต่อไม่ได้", "No rotting orange can reach the remaining fresh oranges.")
          : t(`ครบทุกผลแล้ว ใช้ ${minute} นาที`, `All oranges are rotten. Time: ${minute} minute(s).`),
        freshRemain ? "error" : "success",
      );
    }
    render();
  }

  function minMinutes(initial) {
    let current = initial.map((row) => [...row]);
    let elapsed = 0;
    while (current.some((row) => row.includes(1))) {
      const next = current.map((row) => [...row]);
      let changed = false;
      current.forEach((row, rowIndex) => {
        row.forEach((value, columnIndex) => {
          if (value !== 2) return;
          for (const [rowOffset, columnOffset] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nextRow = rowIndex + rowOffset;
            const nextColumn = columnIndex + columnOffset;
            if (
              nextRow >= 0 &&
              nextRow < current.length &&
              nextColumn >= 0 &&
              nextColumn < current[0].length &&
              current[nextRow][nextColumn] === 1
            ) {
              next[nextRow][nextColumn] = 2;
              changed = true;
            }
          }
        });
      });
      if (!changed) return -1;
      current = next;
      elapsed += 1;
    }
    return elapsed;
  }

  function checkAnswer() {
    const answer = Number(answerField.input.value);
    if (!Number.isInteger(answer) || answer < -1) {
      answerField.input.setCustomValidity(t("ใส่จำนวนเต็มตั้งแต่ -1 ขึ้นไป", "Enter a whole number greater than or equal to -1."));
      answerField.input.reportValidity();
      return;
    }
    answerField.input.setCustomValidity("");
    const expected = minMinutes(initialGrid);
    if (answer === expected) {
      setStatus(shell, expected === -1 ? t("ถูกต้อง มีส้มสดที่ไปไม่ถึง", "Correct! Some fresh oranges cannot be reached.") : t(`ถูกต้อง ใช้ ${expected} นาที`, `Correct! It takes ${expected} minute(s).`), "success");
      showFeedback(shell, "success", t("คำตอบตรงกับเวลาที่ต้องใช้", "Your answer matches the required time."));
    } else {
      setStatus(shell, t(`คำตอบที่ถูกคือ ${expected} นาที`, `The correct answer is ${expected} minute(s).`), "error");
      showFeedback(shell, "error", t("ลองคิดการแพร่กระจายทีละนาทีอีกครั้ง", "Trace how the rot spreads one minute at a time."));
    }
  }

  function newPuzzle() {
    const height = randomSize(6, maxDimension);
    const width = randomSize(6, maxDimension);
    initialGrid = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => randomInteger(0, 2)),
    );
    initialGrid[0][0] = 2;
    initialGrid[height - 1][width - 1] = 1;
    grid = initialGrid.map((row) => [...row]);
    minute = 0;
    finished = false;
    answerField.input.value = "";
    answerField.input.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("กดเดินหนึ่งนาทีเพื่อจำลองการแพร่กระจาย", "Advance one minute to simulate the spread."));
    render();
  }

  answerField.input.addEventListener("input", () => answerField.input.setCustomValidity(""));
  setStatus(shell, t("ดูตำแหน่งส้มแต่ละผล แล้วเริ่มจำลอง", "Inspect the orange positions, then start the simulation."));
  render();
}
