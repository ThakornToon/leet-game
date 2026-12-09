import {
  actionButton,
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

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("สำรวจแผนที่เกาะ", "Explore the islands"),
    description: t(
      "นับกลุ่มแผ่นดินที่เชื่อมติดกัน โดยนับการเชื่อมต่อแนวตั้งและแนวนอนเท่านั้น",
      "Count connected land groups. Cells connect vertically and horizontally, not diagonally.",
    ),
  });
  let grid = [
    [1, 1, 0, 0, 0, 1],
    [1, 1, 0, 0, 1, 1],
    [0, 0, 0, 0, 0, 0],
    [0, 1, 0, 1, 1, 0],
    [0, 1, 0, 1, 1, 0],
    [0, 0, 0, 0, 0, 0],
  ];
  let revealed = new Map();
  let islandCount = 0;
  let maxDimension = 20;
  const map = element("div", "cell-grid island-grid");
  const discoveryCount = element("span", "stat-chip");
  const answerField = labelledInput(t("จำนวนเกาะ", "Number of islands"), { type: "number", min: 0, value: "" });
  const checkButton = actionButton(t("ส่งจำนวนเกาะ", "Submit count"), checkAnswer, "button-primary");
  const answerPanel = sidePanel(
    shell.sidebar,
    t("นับพื้นที่", "Count land areas"),
    t("มีกี่เกาะ?", "How many islands?"),
    t(
      "แตะแผ่นดินที่ยังไม่เคยสำรวจเพื่อเปิดเผยทั้งกลุ่ม จากนั้นส่งจำนวนเกาะที่คุณคิดว่ามี",
      "Select an unexplored land cell to reveal its whole island, then submit your total.",
    ),
  );
  answerPanel.append(answerField.label, checkButton, discoveryCount);
  shell.board.append(map);
  shell.actions.append(actionButton(t("สุ่มแผนที่และขนาด", "Randomize map & size"), newMap, "button-secondary"));

  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("การเชื่อมต่อ", "Connectivity")),
    element("h3", "", t("เดินได้ 4 ทิศทาง", "Four directions")),
    element("p", "", t("แผ่นดินที่แตะกันเฉียง ๆ ถือเป็นคนละเกาะ", "Diagonally touching land belongs to separate islands.")),
  );
  shell.sidebar.append(guide);
  randomSizeLimitControl(shell.sidebar, {
    label: t("ความยาวด้านสูงสุด", "Maximum side length"),
    min: 6,
    max: 20,
    onApply: (value) => {
      maxDimension = value;
      newMap();
    },
  });

  function componentFrom(startRow, startColumn) {
    const queue = [[startRow, startColumn]];
    const seen = new Set([`${startRow},${startColumn}`]);
    const cells = [];
    while (queue.length > 0) {
      const [row, column] = queue.shift();
      cells.push([row, column]);
      for (const [rowOffset, columnOffset] of directions) {
        const nextRow = row + rowOffset;
        const nextColumn = column + columnOffset;
        const key = `${nextRow},${nextColumn}`;
        if (
          nextRow >= 0 &&
          nextRow < grid.length &&
          nextColumn >= 0 &&
          nextColumn < grid[0].length &&
          grid[nextRow][nextColumn] === 1 &&
          !seen.has(key)
        ) {
          seen.add(key);
          queue.push([nextRow, nextColumn]);
        }
      }
    }
    return cells;
  }

  function countIslands() {
    const seen = new Set();
    let count = 0;
    for (let row = 0; row < grid.length; row += 1) {
      for (let column = 0; column < grid[0].length; column += 1) {
        const key = `${row},${column}`;
        if (grid[row][column] !== 1 || seen.has(key)) continue;
        count += 1;
        for (const [cellRow, cellColumn] of componentFrom(row, column)) {
          seen.add(`${cellRow},${cellColumn}`);
        }
      }
    }
    return count;
  }

  function explore(row, column) {
    if (grid[row][column] !== 1 || revealed.has(`${row},${column}`)) return;
    islandCount += 1;
    for (const [cellRow, cellColumn] of componentFrom(row, column)) {
      revealed.set(`${cellRow},${cellColumn}`, islandCount - 1);
    }
    setStatus(shell, t(`สำรวจพบเกาะที่ ${islandCount} แล้ว`, `Island ${islandCount} discovered.`), "success");
    render();
  }

  function render() {
    map.style.gridTemplateColumns = `repeat(${grid[0].length}, minmax(0, 1fr))`;
    map.replaceChildren();
    grid.forEach((row, rowIndex) => {
      row.forEach((cell, columnIndex) => {
        const island = revealed.get(`${rowIndex},${columnIndex}`);
        const button = element(
          "button",
          `cell-button ${cell ? "cell-land" : "cell-water"}${island !== undefined ? ` island-color-${island % 6}` : ""}`,
          cell ? "●" : "·",
        );
        button.type = "button";
        button.disabled = !cell || island !== undefined;
        button.setAttribute(
          "aria-label",
          t(
            `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: ${cell ? "แผ่นดิน" : "น้ำ"}${island !== undefined ? ` เกาะที่ ${island + 1}` : ""}`,
            `Row ${rowIndex + 1}, column ${columnIndex + 1}: ${cell ? "land" : "water"}${island !== undefined ? `, island ${island + 1}` : ""}`,
          ),
        );
        button.addEventListener("click", () => explore(rowIndex, columnIndex));
        map.append(button);
      });
    });
    discoveryCount.replaceChildren(
      document.createTextNode(t("สำรวจพบ", "Discovered")),
      element("strong", "", String(islandCount)),
      document.createTextNode(t("เกาะ", "islands")),
    );
  }

  function checkAnswer() {
    const answer = Number(answerField.input.value);
    if (!Number.isInteger(answer) || answer < 0) {
      answerField.input.setCustomValidity(t("ใส่จำนวนเต็มตั้งแต่ 0 ขึ้นไป", "Enter a whole number greater than or equal to 0."));
      answerField.input.reportValidity();
      return;
    }
    answerField.input.setCustomValidity("");
    const actual = countIslands();
    if (answer === actual) {
      setStatus(shell, t(`ถูกต้อง มีทั้งหมด ${actual} เกาะ`, `Correct! There are ${actual} islands.`), "success");
      showFeedback(shell, "success", t("นับจำนวนเกาะได้ถูกต้อง", "You counted the islands correctly."));
    } else {
      setStatus(shell, t(`คำตอบที่ส่งคือ ${answer} เกาะ ลองเช็กพื้นที่ที่เชื่อมติดกันอีกครั้ง`, `You counted ${answer}. Check which land cells connect to each other.`), "error");
      showFeedback(shell, "error", t("จำนวนเกาะยังไม่ตรงกับแผนที่", "That count does not match the map."));
    }
  }

  function newMap() {
    const height = randomSize(6, maxDimension);
    const width = randomSize(6, maxDimension);
    grid = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => (Math.random() < 0.42 ? 1 : 0)),
    );
    if (grid.every((row) => row.every((cell) => cell === 0))) {
      grid[randomInteger(0, height - 1)][randomInteger(0, width - 1)] = 1;
    }
    revealed = new Map();
    islandCount = 0;
    answerField.input.value = "";
    answerField.input.setCustomValidity("");
    shell.feedback.hidden = true;
    setStatus(shell, t("แตะแผ่นดินเพื่อสำรวจเกาะ", "Select land cells to explore the islands."));
    render();
  }

  answerField.input.addEventListener("input", () => answerField.input.setCustomValidity(""));
  setStatus(shell, t("แตะแผ่นดินที่ยังไม่เปิดเพื่อสำรวจทั้งเกาะ", "Select an unrevealed land cell to explore its island."));
  render();
}
