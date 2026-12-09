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

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("สำรวจหาเกาะที่ใหญ่ที่สุด", "Find the largest island"),
    description: t(
      "สำรวจพื้นที่บนแผนที่ แล้วเลือกเกาะที่มีจำนวนช่องแผ่นดินมากที่สุด",
      "Explore the map and choose the island containing the most land cells.",
    ),
  });
  let grid = [];
  let components = [];
  let componentAt = [];
  let discovered = new Set();
  let selected = null;
  let maxDimension = 20;
  const map = element("div", "cell-grid island-grid");
  const stats = element("span", "stat-chip");
  const checkButton = actionButton(t("ส่งคำตอบ", "Submit choice"), checkAnswer, "button-primary");
  shell.board.append(map, stats);
  shell.actions.append(checkButton, actionButton(t("สุ่มแผนที่ใหม่", "Randomize map"), newMap, "button-secondary"));
  sidePanel(
    shell.sidebar,
    t("ภารกิจ", "Mission"),
    t("เลือกพื้นที่ใหญ่ที่สุด", "Choose the largest area"),
    t(
      "แตะแผ่นดินเพื่อสำรวจเกาะที่เชื่อมต่อกัน จากนั้นเลือกเกาะที่คิดว่ามีพื้นที่มากที่สุดแล้วส่งคำตอบ",
      "Select land to reveal its connected island. Choose the island you think is largest, then submit.",
    ),
  );
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("การเชื่อมต่อ", "Connectivity")),
    element("h3", "", t("แนวตั้งและแนวนอน", "Up, down, left, and right")),
    element("p", "", t("ช่องที่แตะกันเฉียง ๆ ไม่นับว่าเป็นเกาะเดียวกัน", "Diagonally touching cells belong to separate islands.")),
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

  function findComponents() {
    components = [];
    componentAt = grid.map((row) => row.map(() => -1));
    grid.forEach((row, rowIndex) => row.forEach((land, columnIndex) => {
      if (!land || componentAt[rowIndex][columnIndex] !== -1) return;
      const id = components.length;
      const queue = [[rowIndex, columnIndex]];
      const cells = [];
      componentAt[rowIndex][columnIndex] = id;
      for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const [currentRow, currentColumn] = queue[cursor];
        cells.push([currentRow, currentColumn]);
        directions.forEach(([rowOffset, columnOffset]) => {
          const nextRow = currentRow + rowOffset;
          const nextColumn = currentColumn + columnOffset;
          if (
            grid[nextRow]?.[nextColumn] &&
            componentAt[nextRow][nextColumn] === -1
          ) {
            componentAt[nextRow][nextColumn] = id;
            queue.push([nextRow, nextColumn]);
          }
        });
      }
      components.push(cells);
    }));
  }

  function explore(row, column) {
    const id = componentAt[row][column];
    if (id < 0) return;
    if (!discovered.has(id)) {
      discovered.add(id);
      setStatus(shell, t(
        `สำรวจพบเกาะใหม่ มีแผ่นดิน ${components[id].length} ช่อง`,
        `New island discovered: ${components[id].length} land cell(s).`,
      ));
    } else {
      setStatus(shell, t(`เลือกเกาะพื้นที่ ${components[id].length} ช่องแล้ว`, `Island with ${components[id].length} cells selected.`));
    }
    selected = id;
    clearFeedback(shell);
    render();
  }

  function render() {
    map.style.gridTemplateColumns = `repeat(${grid[0].length}, minmax(0, 1fr))`;
    map.replaceChildren();
    grid.forEach((row, rowIndex) => row.forEach((land, columnIndex) => {
      const id = componentAt[rowIndex][columnIndex];
      const isDiscovered = id >= 0 && discovered.has(id);
      const button = actionButton(
        land ? "●" : "·",
        () => explore(rowIndex, columnIndex),
        `cell-button ${land ? "cell-land" : "cell-water"}${isDiscovered ? ` island-color-${id % 6}` : ""}${id === selected ? " is-selected" : ""}`,
      );
      if (id === selected) {
        button.style.borderColor = "#354e3a";
        button.style.borderWidth = "3px";
      }
      button.disabled = !land;
      button.setAttribute("aria-pressed", String(id === selected));
      button.setAttribute("aria-label", t(
        `แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: ${!land ? "น้ำ" : isDiscovered ? `เกาะที่ ${id + 1} พื้นที่ ${components[id].length}` : "แผ่นดินที่ยังไม่สำรวจ"}`,
        `Row ${rowIndex + 1}, column ${columnIndex + 1}: ${!land ? "water" : isDiscovered ? `island ${id + 1}, area ${components[id].length}` : "unexplored land"}`,
      ));
      map.append(button);
    }));
    stats.replaceChildren(
      document.createTextNode(t("สำรวจแล้ว", "Explored")),
      element("strong", "", String(discovered.size)),
      document.createTextNode(t(` / ${components.length} เกาะ`, ` / ${components.length} islands`)),
      document.createTextNode(selected === null ? t(" · ยังไม่ได้เลือก", " · no island selected") : t(` · พื้นที่ที่เลือก ${components[selected].length}`, ` · selected area ${components[selected].length}`)),
    );
    checkButton.disabled = selected === null;
  }

  function checkAnswer() {
    if (selected === null) return;
    const largest = Math.max(...components.map((cells) => cells.length));
    const area = components[selected].length;
    if (area === largest) {
      setStatus(shell, t(`ถูกต้อง! เกาะนี้มีพื้นที่ ${area} ช่อง ซึ่งใหญ่ที่สุด`, `Correct! This island has ${area} cells, the largest area.`), "success");
      showFeedback(shell, "success", t("เลือกเกาะที่ใหญ่ที่สุดได้แล้ว", "You found an island with the maximum area."));
    } else {
      setStatus(shell, t(`เกาะที่เลือกมี ${area} ช่อง ยังไม่ใช่พื้นที่ใหญ่ที่สุด`, `Your island has ${area} cells; it is not the largest.`), "error");
      showFeedback(shell, "error", t("ลองสำรวจเกาะอื่นแล้วเปรียบเทียบพื้นที่", "Explore other islands and compare their areas."));
    }
  }

  function newMap() {
    const height = randomSize(6, maxDimension);
    const width = randomSize(6, maxDimension);
    grid = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => Number(Math.random() < 0.43)),
    );
    if (!grid.some((row) => row.includes(1))) grid[randomInteger(0, height - 1)][randomInteger(0, width - 1)] = 1;
    findComponents();
    discovered = new Set();
    selected = null;
    clearFeedback(shell);
    setStatus(shell, t("แตะแผ่นดินเพื่อเริ่มสำรวจเกาะ", "Select land to start exploring."));
    render();
  }

  newMap();
}
