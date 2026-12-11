import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  gridDimensionsControl,
  labelledInput,
  randomInteger,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เปิดช่องหลบระเบิด", "Reveal cells, avoid mines"),
    description: t(
      "เปิดช่องปลอดภัยและใช้ตัวเลขบอกจำนวนระเบิดรอบข้างเพื่อเคลียร์กระดาน",
      "Reveal safe cells and use neighboring mine counts to clear the board.",
    ),
  });
  let rowCount = 8;
  let columnCount = 8;
  let mineCount = 10;
  let board = [];
  let firstMove = true;
  let flagMode = false;
  let finished = false;
  const grid = element("div", "cell-grid minesweeper-grid");
  const legend = element("div", "minesweeper-legend");
  const counter = element("span", "stat-chip minesweeper-counter");
  const modeButton = actionButton("", toggleMode, "button-outline");
  legend.append(
    element("span", "minesweeper-legend-item minesweeper-legend-covered", t("ยังไม่เปิด", "Unrevealed")),
    element("span", "minesweeper-legend-item minesweeper-legend-revealed", t("เปิดแล้ว", "Revealed")),
    element("span", "minesweeper-legend-item minesweeper-legend-flagged", t("ปักธง", "Flagged")),
  );
  shell.board.append(legend, grid, counter);
  shell.actions.append(modeButton, actionButton(t("สุ่มกระดานใหม่", "Randomize board"), newRound, "button-secondary"));
  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("ใช้เบาะแสตัวเลข", "Use the number clues"),
    t(
      "เปิดช่องปลอดภัยให้ครบ ตัวเลขแสดงจำนวนระเบิดใน 8 ช่องรอบข้าง กดโหมดปักธงแล้วแตะช่องที่สงสัย",
      "Reveal every safe cell. Numbers count mines in the eight surrounding cells. Switch to flag mode to mark suspected mines.",
    ),
  );
  const mineField = labelledInput(t("จำนวนระเบิด", "Mine count"), { type: "number", value: mineCount, min: 1, max: rowCount * columnCount - 1, step: 1 });
  const mineRange = element(
    "p",
    "module-side-description setting-range",
    t(`ช่วง 1–${rowCount * columnCount - 1} ระเบิด`, `Range: 1–${rowCount * columnCount - 1} mines.`),
  );
  const syncMineRange = () => {
    const maxMines = rowCount * columnCount - 1;
    mineField.input.max = String(maxMines);
    mineField.label.firstChild.nodeValue = t(`จำนวนระเบิด (1–${maxMines})`, `Mine count (1–${maxMines})`);
    mineRange.textContent = t(`ช่วง 1–${maxMines} ระเบิด`, `Range: 1–${maxMines} mines.`);
  };
  syncMineRange();
  shell.sidebar.append(mineField.label, mineRange, actionButton(t("ใช้จำนวนระเบิด", "Apply mine count"), () => {
    const next = mineField.input.valueAsNumber;
    if (!Number.isInteger(next) || next < 1 || next >= rowCount * columnCount) {
      mineField.input.setCustomValidity(t(`ใส่จำนวนระเบิดตั้งแต่ 1 ถึง ${rowCount * columnCount - 1}`, `Enter 1 to ${rowCount * columnCount - 1} mines.`));
      mineField.input.reportValidity();
      return;
    }
    mineCount = next;
    newRound();
  }, "button-outline"));
  mineField.input.addEventListener("input", () => mineField.input.setCustomValidity(""));
  gridDimensionsControl(shell.sidebar, { rows: rowCount, cols: columnCount, minRows: 2, minCols: 2, maxRows: 20, maxCols: 20, onApply: (rows, cols) => {
    rowCount = rows;
    columnCount = cols;
    mineCount = Math.min(mineCount, rows * cols - 1);
    syncMineRange();
    mineField.input.value = String(mineCount);
    newRound();
  } });

  function makeBoard() {
    const cells = Array.from({ length: rowCount }, () =>
      Array.from({ length: columnCount }, () => ({ mine: false, revealed: false, flagged: false })),
    );
    let placed = 0;
    while (placed < mineCount) {
      const row = randomInteger(0, rowCount - 1);
      const column = randomInteger(0, columnCount - 1);
      if (cells[row][column].mine) continue;
      cells[row][column].mine = true;
      placed += 1;
    }
    return cells;
  }

  function adjacentMines(row, column) {
    return directions.reduce((total, [rowOffset, columnOffset]) => {
      const nextRow = row + rowOffset;
      const nextColumn = column + columnOffset;
      return total + Number(Boolean(board[nextRow]?.[nextColumn]?.mine));
    }, 0);
  }

  function reveal(row, column) {
    const cell = board[row][column];
    if (finished || cell.revealed || cell.flagged) return;
    if (firstMove) {
      firstMove = false;
      if (cell.mine) {
        cell.mine = false;
        const safeCells = board.flatMap((line, cellRow) =>
          line.map((candidate, cellColumn) => ({ candidate, row: cellRow, column: cellColumn })),
        ).filter(({ candidate, row: candidateRow, column: candidateColumn }) =>
          !candidate.mine && (candidateRow !== row || candidateColumn !== column),
        );
        const replacement = safeCells[randomInteger(0, safeCells.length - 1)];
        replacement.candidate.mine = true;
      }
    }
    if (cell.mine) {
      finished = true;
      render();
      setStatus(shell, t("เจอระเบิดแล้ว! เริ่มกระดานใหม่ได้เลย", "You found a mine. Start a new board to try again."), "error");
      showFeedback(shell, "error", t("ช่องที่เปิดมีระเบิด", "The revealed cell contained a mine."));
      return;
    }
    revealArea(row, column);
    if (board.flat().every((candidate) => candidate.mine || candidate.revealed)) {
      finished = true;
      setStatus(shell, t("เยี่ยมมาก! เปิดช่องปลอดภัยครบแล้ว", "Great job! You revealed every safe cell."), "success");
      showFeedback(shell, "success", t("เคลียร์กระดานได้สำเร็จ", "You cleared the board."));
    } else {
      clearFeedback(shell);
      setStatus(shell, t("ปลอดภัย! ใช้ตัวเลขช่วยตัดสินใจช่องถัดไป", "Safe! Use the numbers to choose your next cell."));
    }
    render();
  }

  function revealArea(startRow, startColumn) {
    const queue = [[startRow, startColumn]];
    for (let index = 0; index < queue.length; index += 1) {
      const [row, column] = queue[index];
      const cell = board[row][column];
      if (cell.revealed || cell.flagged || cell.mine) continue;
      cell.revealed = true;
      if (adjacentMines(row, column) !== 0) continue;
      for (const [rowOffset, columnOffset] of directions) {
        const nextRow = row + rowOffset;
        const nextColumn = column + columnOffset;
        if (board[nextRow]?.[nextColumn] && !board[nextRow][nextColumn].revealed) {
          queue.push([nextRow, nextColumn]);
        }
      }
    }
  }

  function toggleFlag(row, column) {
    const cell = board[row][column];
    if (finished || cell.revealed) return;
    cell.flagged = !cell.flagged;
    clearFeedback(shell);
    setStatus(shell, cell.flagged ? t("ปักธงแล้ว", "Flag placed.") : t("ถอนธงแล้ว", "Flag removed."));
    render();
  }

  function toggleMode() {
    if (finished) return;
    flagMode = !flagMode;
    clearFeedback(shell);
    setStatus(shell, flagMode
      ? t("โหมดปักธง: แตะช่องที่สงสัย", "Flag mode: select cells you suspect.")
      : t("โหมดเปิดช่อง: แตะช่องเพื่อสำรวจ", "Reveal mode: select a cell to explore."));
    render();
  }

  function render() {
    grid.style.gridTemplateColumns = `repeat(${columnCount}, minmax(0, 1fr))`;
    grid.replaceChildren();
    board.forEach((line, row) => line.forEach((cell, column) => {
      const revealedMine = cell.mine && finished;
      const isRevealed = cell.revealed || revealedMine;
      const number = cell.revealed && !cell.mine ? adjacentMines(row, column) : 0;
      const label = isRevealed
        ? (cell.mine ? "✹" : number ? String(number) : "")
        : cell.flagged ? "⚑" : "";
      const button = actionButton(label, () => {
        if (flagMode) toggleFlag(row, column);
        else reveal(row, column);
      }, `cell-button minesweeper-cell${isRevealed ? " is-revealed" : cell.flagged ? " is-flagged" : " is-covered"}${revealedMine ? " cell-mine" : ""}`);
      if (cell.revealed && number > 0) button.classList.add(`mine-count-${number}`);
      button.disabled = finished || (cell.revealed && !revealedMine);
      button.setAttribute("aria-label", t(
        `แถว ${row + 1} คอลัมน์ ${column + 1}: ${revealedMine ? "ระเบิด" : cell.revealed ? `มีระเบิดข้างเคียง ${number} ลูก` : cell.flagged ? "ปักธง" : "ยังไม่เปิด"}`,
        `Row ${row + 1}, column ${column + 1}: ${revealedMine ? "mine" : cell.revealed ? `${number} neighboring mine(s)` : cell.flagged ? "flagged" : "unrevealed"}`,
      ));
      button.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        toggleFlag(row, column);
      });
      grid.append(button);
    }));
    const flags = board.flat().filter((cell) => cell.flagged).length;
    counter.textContent = t(`ธง ${flags} / ${mineCount} · ช่องปลอดภัยที่เปิด ${board.flat().filter((cell) => cell.revealed).length}`, `Flags ${flags} / ${mineCount} · safe cells revealed ${board.flat().filter((cell) => cell.revealed).length}`);
    modeButton.textContent = flagMode ? t("เปลี่ยนเป็นโหมดเปิดช่อง", "Switch to reveal mode") : t("เปลี่ยนเป็นโหมดปักธง", "Switch to flag mode");
    modeButton.disabled = finished;
  }

  function newRound() {
    board = makeBoard();
    firstMove = true;
    flagMode = false;
    finished = false;
    clearFeedback(shell);
    setStatus(shell, t("เปิดช่องเพื่อเริ่มต้น ช่องแรกจะปลอดภัยเสมอ", "Select a cell to begin. Your first reveal is always safe."));
    render();
  }

  setStatus(shell, t("เปิดช่องเพื่อเริ่มต้น ช่องแรกจะปลอดภัยเสมอ", "Select a cell to begin. Your first reveal is always safe."));
  newRound();
}
