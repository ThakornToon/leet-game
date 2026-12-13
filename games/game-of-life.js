import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_DIMENSION = 6;
const MAX_DIMENSION = 20;
const MIN_DENSITY = 10;
const MAX_DENSITY = 70;

const seed = [
  [0, 1, 0, 0, 0],
  [1, 1, 0, 0, 0],
  [0, 1, 1, 0, 0],
  [0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0],
];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Game of Life — ดูการเปลี่ยนทีละช่อง", "Game of Life — step through each cell"),
    description: t(
      "ดูเพื่อนบ้านทั้ง 8 ช่อง แล้วใช้กติกาเกิด อยู่รอด หรือตาย เพื่อคำนวณรุ่นถัดไปทีละช่อง",
      "Count each cell's eight neighbors and apply the birth, survival, or death rule to build the next generation one cell at a time.",
    ),
  });

  let current = seed.map((row) => [...row]);
  let next = emptyGrid(current.length, current[0].length);
  let stepIndex = 0;
  let generation = 0;
  let maxDimension = 20;
  let density = 34;

  const boards = element("div", "life-boards");
  const currentBoard = element("div", "life-board");
  const nextBoard = element("div", "life-board");
  const currentSection = element("section", "life-board-section");
  currentSection.append(
    element("h3", "", t("รุ่นปัจจุบัน · แตะเพื่อสลับ", "Current generation · tap to toggle")),
    currentBoard,
  );
  const nextSection = element("section", "life-board-section");
  nextSection.append(
    element("h3", "", t("รุ่นถัดไป · เปิดทีละช่อง", "Next generation · reveal one cell at a time")),
    nextBoard,
  );
  boards.append(currentSection, nextSection);

  const walkthrough = element("section", "life-walkthrough");
  const stepCount = element("p", "life-step-count");
  const stepTitle = element("h3", "");
  const stepDescription = element("p", "life-step-description");
  const neighborhoodTitle = element("p", "life-neighborhood-title", t("เพื่อนบ้านรอบช่องนี้","Neighbors around this cell"));
  const neighborhood = element("div", "life-neighborhood");
  walkthrough.append(stepCount, stepTitle, stepDescription, neighborhoodTitle, neighborhood);
  shell.board.append(boards, walkthrough);

  const nextButton = actionButton("", advance, "button-primary");
  const finishButton = actionButton(t("คำนวณทั้งรุ่น","Finish generation"), finishGeneration, "button-secondary");
  const restartButton = actionButton(t("เริ่มรุ่นนี้ใหม่","Restart generation"), restartGeneration, "button-outline");
  const randomButton = actionButton(t("สุ่มกระดานใหม่","New random board"), randomPattern, "button-secondary");
  shell.actions.append(nextButton, finishButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("กติกาเซลล์","Cell rules"),
    t("เกิด · อยู่รอด · ตาย","Birth · survival · death"),
    t(
      "เซลล์ตายที่มีเพื่อนบ้านมีชีวิต 3 ช่องจะเกิด เซลล์มีชีวิตที่มี 2 หรือ 3 ช่องจะอยู่รอด นอกนั้นจะตาย ขอบกระดานไม่วนไปอีกฝั่ง",
      "A dead cell with exactly 3 live neighbors is born. A live cell with 2 or 3 neighbors survives. All other cells die. The board does not wrap at the edges.",
    ),
  );
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("วิธีเดินเกม","How to step through")),
    element("h3", "", t("นับรอบช่องที่กำลังไฮไลต์","Count around the highlighted cell")),
    element("p", "", t(
      "ช่องสีเหลืองคือช่องที่กำลังพิจารณา ช่องสีเขียวคือเพื่อนบ้านที่มีชีวิต กด “คำนวณช่องนี้” เพื่อเปิดผลในกระดานขวา",
      "The yellow cell is being evaluated; green cells are its live neighbors. Press “Evaluate this cell” to reveal its result on the right.",
    )),
  );
  shell.sidebar.append(guide);

  const randomization = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม","Randomization"),
    t("ขนาดกระดานและความหนาแน่น","Board size and live-cell density"),
  );
  const sizeField = labelledInput(t(`ความยาวด้านสูงสุด (${MIN_DIMENSION}–${MAX_DIMENSION})`,`Maximum side length (${MIN_DIMENSION}–${MAX_DIMENSION})`), {
    type: "number", value: maxDimension, min: MIN_DIMENSION, max: MAX_DIMENSION, step: 1,
  });
  const densityField = labelledInput(t(`โอกาสสุ่มเซลล์มีชีวิต (%) (${MIN_DENSITY}–${MAX_DENSITY})`,`Chance of a live cell (%) (${MIN_DENSITY}–${MAX_DENSITY})`), {
    type: "number", value: density, min: MIN_DENSITY, max: MAX_DENSITY, step: 1,
  });
  const randomHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "สุ่มจำนวนแถวและคอลัมน์ตั้งแต่ 6 ถึงเพดานที่เลือก แล้วสุ่มสถานะเซลล์ตามเปอร์เซ็นต์",
      "Rows and columns are randomized from 6 up to the selected limit; each cell is made alive using the chosen percentage.",
    ),
  );
  const applyRandom = actionButton(t("ใช้ค่าและสุ่มกระดาน","Apply and randomize"), applyRandomSettings, "button-outline");
  randomization.append(sizeField.label, densityField.label, randomHint, applyRandom);
  sizeField.input.addEventListener("input", () => sizeField.input.setCustomValidity(""));
  densityField.input.addEventListener("input", () => densityField.input.setCustomValidity(""));

  function emptyGrid(rows, columns) {
    return Array.from({ length: rows }, () => Array(columns).fill(0));
  }

  function countNeighbors(grid, row, column) {
    let count = 0;
    for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
      for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
        if (rowOffset === 0 && columnOffset === 0) continue;
        const neighborRow = row + rowOffset;
        const neighborColumn = column + columnOffset;
        if (
          neighborRow >= 0 &&
          neighborRow < grid.length &&
          neighborColumn >= 0 &&
          neighborColumn < grid[neighborRow].length
        ) {
          count += grid[neighborRow][neighborColumn];
        }
      }
    }
    return count;
  }

  function evaluateCell(grid, row, column) {
    const neighbors = countNeighbors(grid, row, column);
    const alive = grid[row][column] === 1;
    return {
      neighbors,
      alive: alive ? neighbors === 2 || neighbors === 3 : neighbors === 3,
    };
  }

  function renderBoard(container, grid, editable, prefix, focus, revealed = () => true) {
    container.replaceChildren();
    const largestSide = Math.max(grid.length, grid[0].length);
    grid.forEach((row, rowIndex) => {
      row.forEach((alive, columnIndex) => {
        const isRevealed = revealed(rowIndex, columnIndex);
        const isFocus = focus?.row === rowIndex && focus?.column === columnIndex;
        const isNeighbor = focus &&
          Math.abs(focus.row - rowIndex) <= 1 &&
          Math.abs(focus.column - columnIndex) <= 1 &&
          !isFocus;
        const label = isRevealed
          ? `${prefix}, row ${rowIndex + 1}, column ${columnIndex + 1}: ${alive ? "alive" : "dead"}`
          : `${prefix}, row ${rowIndex + 1}, column ${columnIndex + 1}: not calculated`;
        const button = actionButton(
          isRevealed ? (alive ? "●" : "·") : "?",
          () => {
            if (editable) toggleCell(rowIndex, columnIndex);
          },
          `life-cell${isRevealed && alive ? " is-alive" : ""}${editable ? " is-editable" : ""}${isFocus ? " is-focus" : ""}${isNeighbor ? " is-neighbor" : ""}${!isRevealed ? " is-pending" : ""}`,
        );
        button.disabled = !editable;
        button.style.minHeight = `${Math.max(16, 38 - largestSide)}px`;
        button.setAttribute("aria-pressed", String(Boolean(alive && isRevealed)));
        button.setAttribute("aria-label", t(
          `${prefix} แถว ${rowIndex + 1} คอลัมน์ ${columnIndex + 1}: ${isRevealed ? (alive ? "มีชีวิต" : "ตาย") : "ยังไม่คำนวณ"}`,
          label,
        ));
        container.append(button);
      });
    });
  }

  function renderNeighborhood(row, column) {
    neighborhood.replaceChildren();
    for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
      for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
        const cellRow = row + rowOffset;
        const cellColumn = column + columnOffset;
        const isCenter = rowOffset === 0 && columnOffset === 0;
        const inBounds = cellRow >= 0 &&
          cellRow < current.length &&
          cellColumn >= 0 &&
          cellColumn < current[cellRow].length;
        const alive = inBounds && current[cellRow][cellColumn] === 1;
        const cell = element(
          "span",
          `life-neighbor${alive ? " is-alive" : ""}${isCenter ? " is-center" : ""}${!inBounds ? " is-outside" : ""}`,
          inBounds ? (alive ? "●" : "·") : "—",
        );
        cell.setAttribute("aria-label", isCenter
          ? t("เซลล์ที่กำลังคำนวณ", "Cell being evaluated")
          : inBounds
            ? t(alive ? "เพื่อนบ้านมีชีวิต" : "เพื่อนบ้านตาย", alive ? "Live neighbor" : "Dead neighbor")
            : t("อยู่นอกกระดาน", "Outside the board"));
        neighborhood.append(cell);
      }
    }
  }

  function render() {
    const rows = current.length;
    const columns = current[0].length;
    const total = rows * columns;
    const isComplete = stepIndex === total;
    const focusIndex = isComplete ? total - 1 : stepIndex;
    const focus = {
      row: Math.floor(focusIndex / columns),
      column: focusIndex % columns,
    };
    currentBoard.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    nextBoard.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    renderBoard(currentBoard, current, true, t("รุ่นปัจจุบัน", "Current generation"), focus);
    renderBoard(
      nextBoard,
      next,
      false,
      t("รุ่นถัดไป", "Next generation"),
      null,
      (row, column) => row * columns + column < stepIndex,
    );
    stepCount.textContent = isComplete
      ? t(`รุ่น ${generation + 1} เสร็จแล้ว · ${total} จาก ${total} ช่อง`,`Generation ${generation + 1} complete · ${total} of ${total} cells`)
      : t(`รุ่น ${generation} → ${generation + 1} · ขั้น ${stepIndex + 1} จาก ${total}`,`Generation ${generation} → ${generation + 1} · Step ${stepIndex + 1} of ${total}`);
    nextButton.textContent = isComplete
      ? t("ไปยังรุ่นถัดไป", "Advance generation")
      : t("คำนวณช่องนี้", "Evaluate this cell");
    nextButton.disabled = false;
    finishButton.disabled = isComplete;

    if (isComplete) {
      stepTitle.textContent = t(`ได้รุ่น ${generation + 1} แล้ว`,`Generation ${generation + 1} is ready`);
      stepDescription.textContent = t(
        "ทุกช่องคำนวณจากสถานะของรุ่นเดิมพร้อมกันแล้ว กด “ไปยังรุ่นถัดไป” เพื่อใช้ผลนี้เป็นรุ่นปัจจุบัน",
        "Every cell was calculated from the same previous generation. Press “Advance generation” to use this result as the current board.",
      );
    } else {
      const state = current[focus.row][focus.column] === 1;
      const result = evaluateCell(current, focus.row, focus.column);
      const outcome = state
        ? result.alive
          ? t("อยู่รอด","survives")
          : t("ตาย","dies")
        : result.alive
          ? t("เกิดใหม่","is born")
          : t("ยังคงตาย","stays dead");
      stepTitle.textContent = t(
        `ช่อง (${focus.row + 1}, ${focus.column + 1}) ${state ? "มีชีวิต" : "ตาย"}`,
        `Cell (${focus.row + 1}, ${focus.column + 1}) is ${state ? "alive" : "dead"}`,
      );
      stepDescription.textContent = t(
        `มีเพื่อนบ้านมีชีวิต ${result.neighbors} ช่อง → ช่องนี้${outcome}`,
        `${result.neighbors} live neighbor${result.neighbors === 1 ? "" : "s"} → this cell ${outcome}`,
      );
    }
    renderNeighborhood(focus.row, focus.column);
  }

  function toggleCell(row, column) {
    current[row][column] = current[row][column] ? 0 : 1;
    restartGeneration();
  }

  function restartGeneration() {
    next = emptyGrid(current.length, current[0].length);
    stepIndex = 0;
    clearFeedback(shell);
    setStatus(shell, t("เริ่มจากช่องแรกของรุ่นนี้","Restarted this generation from the first cell."));
    render();
  }

  function advance() {
    const total = current.length * current[0].length;
    if (stepIndex === total) {
      current = next.map((row) => [...row]);
      generation += 1;
      restartGeneration();
      return;
    }
    const columns = current[0].length;
    const row = Math.floor(stepIndex / columns);
    const column = stepIndex % columns;
    const result = evaluateCell(current, row, column);
    next[row][column] = Number(result.alive);
    stepIndex += 1;
    render();
    if (stepIndex === total) {
      const message = t(`รุ่น ${generation + 1} คำนวณครบแล้ว`,`Generation ${generation + 1} is fully calculated.`);
      setStatus(shell, message, "success");
      showFeedback(shell, "success", message);
    } else {
      setStatus(shell, t(
        `คำนวณช่อง (${row + 1}, ${column + 1}) แล้ว`,
        `Calculated cell (${row + 1}, ${column + 1}).`,
      ));
    }
  }

  function finishGeneration() {
    const columns = current[0].length;
    const total = current.length * columns;
    for (let index = stepIndex; index < total; index += 1) {
      const row = Math.floor(index / columns);
      const column = index % columns;
      next[row][column] = Number(evaluateCell(current, row, column).alive);
    }
    stepIndex = total;
    render();
    const message = t(`รุ่น ${generation + 1} คำนวณครบแล้ว`,`Generation ${generation + 1} is fully calculated.`);
    setStatus(shell, message, "success");
    showFeedback(shell, "success", message);
  }

  function randomPattern() {
    const rows = randomInteger(MIN_DIMENSION, maxDimension);
    const columns = randomInteger(MIN_DIMENSION, maxDimension);
    current = Array.from({ length: rows }, () =>
      Array.from({ length: columns }, () => (Math.random() * 100 < density ? 1 : 0)),
    );
    generation = 0;
    restartGeneration();
    setStatus(shell, t("สุ่มกระดานแล้ว กดคำนวณเพื่อเริ่มเดินรุ่น","Random board created. Evaluate cells to step through the generation."));
  }

  function applyRandomSettings() {
    const maxSide = sizeField.input.valueAsNumber;
    const liveDensity = densityField.input.valueAsNumber;
    const validSize = Number.isInteger(maxSide) && maxSide >= MIN_DIMENSION && maxSide <= MAX_DIMENSION;
    const validDensity = Number.isInteger(liveDensity) && liveDensity >= MIN_DENSITY && liveDensity <= MAX_DENSITY;
    sizeField.input.setCustomValidity(validSize ? "" : t(
      `ใส่ความยาวด้านตั้งแต่ ${MIN_DIMENSION} ถึง ${MAX_DIMENSION}`,
      `Enter a side length from ${MIN_DIMENSION} to ${MAX_DIMENSION}.`,
    ));
    densityField.input.setCustomValidity(validDensity ? "" : t(
      `ใส่เปอร์เซ็นต์ตั้งแต่ ${MIN_DENSITY} ถึง ${MAX_DENSITY}`,
      `Enter a percentage from ${MIN_DENSITY} to ${MAX_DENSITY}.`,
    ));
    if (!sizeField.input.reportValidity() || !densityField.input.reportValidity()) return;
    maxDimension = maxSide;
    density = liveDensity;
    randomPattern();
  }

  render();
  setStatus(shell, t("นับเพื่อนบ้านรอบช่องที่ไฮไลต์ แล้วค่อยเปิดผลทีละช่อง","Count the highlighted cell's neighbors, then reveal its result one cell at a time."));
}
