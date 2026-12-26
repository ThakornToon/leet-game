import {
  DEFAULT_GRID,
  LIMITS,
  buildSteps,
  buildSolution,
  parseAnswer,
  randomGrid,
  randomInstance,
} from "./where-will-the-ball-fall-core.js?v=3";
import {
  actionButton,
  answerPanel,
  comparePanel,
  createGameShell,
  element,
  gridDimensionsControl,
  setStatus,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 900;
const COLUMN_DELAY_MS = 1400;
const SVG_NS = "http://www.w3.org/2000/svg";

function svgNode(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

function statBox(label) {
  const item = element("div", "bwf-stat");
  const value = element("strong", "bwf-stat-value", "");
  item.append(element("span", "bwf-stat-label", label), value);
  return { item, value };
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ลูกบอลจะตกช่องไหน?", "Where will the ball fall?"),
    description: t(
      "เลือกลูกบอลจากด้านบนแล้วปล่อยให้ไหลผ่านแผงเอียงทีละแถว ถ้าแผงข้างเคียงเอียงทิศเดียวกันและอยู่ในกระดาน ลูกบอลจะเลื่อนไปตามแนวทแยง ถ้าไม่ เช่นชนขอบหรือแผงต่างกัน ลูกบอลจะติด",
      "Pick a ball at the top and guide it through the slanted panels one row at a time. Matching adjacent slopes move it diagonally; a wall or a mismatch traps it.",
    ),
  });

  let rows = LIMITS.defaultRows;
  let cols = LIMITS.defaultCols;
  let grid = DEFAULT_GRID.map((row) => [...row]);
  let built = buildSteps(grid, 0);
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;
  let sequence = null;

  const startRow = element("div", "bwf-start-row");
  const startLabel = element("p", "bwf-start-label", t("คอลัมน์เริ่มต้น", "Starting column"));
  const startChips = element("div", "bwf-start-chips");
  startRow.append(startLabel, startChips);

  const boardStage = element("div", "bwf-board");
  const stepCard = element("section", "bwf-step-card");
  const stepKicker = element("p", "bwf-kicker");
  const stepTitle = element("h3", "bwf-step-title");
  const stepBody = element("p", "bwf-step-body");
  const stepMath = element("p", "bwf-step-math");
  const stepResult = element("div", "bwf-result");
  stepResult.hidden = true;
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, stepResult);

  const arrayPanel = element("section", "bwf-array-panel");
  arrayPanel.hidden = true;
  const arrayTitle = element("h3", "bwf-array-title", t("คำตอบทุกคอลัมน์", "Answer array"));
  const arrayText = element("p", "bwf-array-text", "");
  const arrayChips = element("div", "bwf-array-chips");
  const arrayNote = element("p", "bwf-array-note", t("−1 = ลูกบอลติดอยู่ในแผง", "−1 = the ball is stuck"));
  arrayPanel.append(arrayTitle, arrayText, arrayChips, arrayNote);

  const pathRow = element("div", "bwf-path-row");
  const pathLabel = element("p", "bwf-path-label", t("เส้นทางของลูกบอล", "Ball path"));
  const pathChips = element("div", "bwf-path-chips");
  pathRow.append(pathLabel, pathChips);

  const statsRow = element("div", "bwf-stats");
  const statStep = statBox(t("ขั้น", "Step"));
  const statPosition = statBox(t("ตำแหน่ง", "Position"));
  const statExit = statBox(t("ทางออก", "Exit"));
  const statVisited = statBox(t("จุดผ่าน", "Visited"));
  statsRow.append(statStep.item, statPosition.item, statExit.item, statVisited.item);

  shell.board.append(startRow, boardStage, stepCard, arrayPanel, pathRow, statsRow);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  for (const [button, action] of [
    [previousButton, "previous"],
    [nextButton, "next"],
    [autoButton, "auto"],
    [resultButton, "result"],
    [restartButton, "restart"],
    [randomButton, "randomize"],
  ]) button.dataset.action = action;
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("แผงเอียงพาลูกบอลไปตามทิศทาง", "Sloped panels steer the ball"),
    t(
      "แต่ละเซลล์มีแผงเอียง: 1 ชี้จากมุมซ้ายบนไปมุมล่างขวา (ขวา), -1 ชี้จากมุมบนขวาไปมุมล่างซ้าย (ซ้าย) ลูกบอลเข้าจากด้านบนแล้วลงทีละแถว ในแถวปัจจุบัน ถ้าเซลล์ถัดไปในทิศทางเดิมมีแผงเอียงตรงกันและอยู่ในกระดาน ลูกบอลจะเลื่อนไปคอลัมน์นั้นแล้วลงไปแถวถัดไป ถ้าไม่ ชนขอบหรือแผงต่างกันจะติดทันที",
      "Each cell has a slanted board: 1 runs from the top-left to the bottom-right (right), -1 runs from the top-right to the bottom-left (left). The ball enters from the top and drops one row at a time. In the current row, if the next cell in that direction has the same slope and is inside the grid, the ball shifts there and drops to the next row; otherwise a wall or a mismatch traps it immediately.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ติดตามทุกคอลัมน์", "Trace every column"),
    t("กด เล่นอัตโนมัติ เพื่อไล่ทุกคอลัมน์แล้วดู array คำตอบท้ายสุด", "Press Auto play to walk every column and see the answer array at the end."),
    [
      [t("เวลา", "Time"), "O(rows × cols)", t("ไล่ทุกคอลัมน์เท่าเทียมกัน", "one pass per column")],
      [t("หน่วยความจำ", "Space"), "O(rows × cols)", t("ขั้นของทุกคอลัมน์", "the steps for all columns")],
    ],
  );

  const sizePanel = gridDimensionsControl(shell.sidebar, {
    rows,
    cols,
    minRows: LIMITS.minRows,
    maxRows: LIMITS.maxRows,
    minCols: LIMITS.minCols,
    maxCols: LIMITS.maxCols,
    onApply: (nextRows, nextCols) => applySettings(nextRows, nextCols),
  });
  const sizeFields = [...sizePanel.querySelectorAll('input[type="number"]')];
  const sizeApply = sizePanel.querySelector("button");
  const isValidSize = () => {
    const nextRows = Number(sizeFields[0]?.value);
    const nextCols = Number(sizeFields[1]?.value);
    return Number.isInteger(nextRows) && nextRows >= LIMITS.minRows && nextRows <= LIMITS.maxRows
      && Number.isInteger(nextCols) && nextCols >= LIMITS.minCols && nextCols <= LIMITS.maxCols;
  };
  sizeApply.addEventListener("click", () => {
    if (!isValidSize()) {
      setStatus(
        shell,
        t(`ใส่จำนวนแถว ${LIMITS.minRows}–${LIMITS.maxRows} และคอลัมน์ ${LIMITS.minCols}–${LIMITS.maxCols} ให้เป็นจำนวนเต็ม กระดานปัจจุบันไม่เปลี่ยน`, `Enter whole rows ${LIMITS.minRows}–${LIMITS.maxRows} and columns ${LIMITS.minCols}–${LIMITS.maxCols}; the current board stays.`),
        "error",
      );
    }
  });

  const answerCheck = answerPanel(shell, {
    title: t("ช่องที่ลูกบอลออก", "Exit column"),
    label: t("ช่องที่ลูกบอลออก (1–n หรือ -1 ถ้าติด)", "Exit column (1–n, or -1 if stuck)"),
    placeholder: t("เช่น 3 หรือ -1", "e.g. 3 or -1"),
    type: "number",
    min: -1,
    max: cols,
    step: 1,
    validate(raw) {
      const answer = currentSingleAnswer();
      if (answer === null) {
        return { ok: false, message: t("เลือกคอลัมน์หนึ่งเพื่อตรวจคำตอบ", "Choose a column to check its answer.") };
      }
      const parsed = parseAnswer(raw, currentCols());
      if (!parsed.ok) {
        const messages = {
          empty: t("ใส่ช่องที่ลูกบอลออกก่อน", "Enter the exit column first."),
          integer: t("ใช้จำนวนเต็มเท่านั้น", "Use a whole number only."),
          range: t(`ช่องต้องอยู่ระหว่าง -1 ถึง ${currentCols()}`, `The column must be between -1 and ${currentCols()}.`),
        };
        return { ok: false, message: messages[parsed.code] };
      }
      if (parsed.value !== answer) {
        return { ok: false, message: t("ยังไม่ใช่ผลลัพธ์ ลองดูแถวสุดท้ายและทิศทางของแผง", "Not the result yet — check the last row and the panel slopes.") };
      }
      return {
        ok: true,
        message: parsed.value === -1
          ? t("ถูกต้อง ลูกบอลติดอยู่ในแผง (−1)", "Correct — the ball gets stuck (−1).")
          : t(`ถูกต้อง ลูกบอลออกช่อง b${parsed.value}`, `Correct — the ball exits at column b${parsed.value}.`),
      };
    },
  });

  function currentStep() {
    return sequence === null ? steps[stepIndex] : sequence.steps[stepIndex];
  }

  function currentSteps() {
    return sequence === null ? steps : sequence.steps;
  }

  function currentCols() {
    return sequence === null ? built.cols : sequence.cols;
  }

  function currentSingleAnswer() {
    if (sequence === null) return built.answer;
    const step = currentStep();
    return step.sequenceColumn == null ? null : sequence.columns[step.sequenceColumn].answer;
  }

  function render() {
    const step = currentStep();
    const activeColumn = sequence === null ? built.startColumn : (step.sequenceColumn ?? -1);
    renderStartChips(activeColumn);
    renderSvg(step);
    renderPath(step);
    renderStepCard(step);
    renderStats(step);
    renderStatus(step);
    updateButtons();
    updateAnswerPanel(step);
    const isAllDone = sequence !== null && step.kind === "all-done";
    arrayPanel.hidden = !isAllDone;
    if (isAllDone) renderArray(sequence.answer);
  }

  function renderStartChips(activeColumn) {
    if (startChips.dataset.cols !== String(currentCols())) {
      startChips.replaceChildren();
      for (let column = 0; column < currentCols(); column += 1) {
        const chip = element("button", "bwf-chip", `b${column + 1}`);
        chip.type = "button";
        chip.dataset.startColumn = String(column);
        chip.setAttribute("aria-label", t(`เริ่มจากคอลัมน์ b${column + 1}`, `Start at column b${column + 1}`));
        chip.addEventListener("click", () => chooseStart(column));
        startChips.append(chip);
      }
      startChips.dataset.cols = String(currentCols());
    }
    [...startChips.children].forEach((chip, index) => {
      chip.classList.toggle("is-active", index === activeColumn);
      chip.setAttribute("aria-pressed", String(index === activeColumn));
    });
  }

  function renderSvg(step) {
    const board = sequence === null ? built : step;
    const cell = 64;
    const left = 46;
    const top = 42;
    const width = left + board.cols * cell + 12;
    const height = top + board.rows * cell + 52;
    const svg = svgNode("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": t(`แผนภาพกระดาน ${board.rows} × ${board.cols} และเส้นทางลูกบอล`, `Board ${board.rows} × ${board.cols} and the ball path`),
    });
    const add = (tag, attrs, content = "") => {
      const node = svgNode(tag, attrs);
      if (content) node.textContent = content;
      svg.append(node);
      return node;
    };
    const center = (row, column) => `${left + (column + 0.5) * cell},${top + (row + 0.5) * cell}`;

    for (let column = 0; column <= board.cols; column += 1) {
      add("line", {
        x1: left + column * cell,
        y1: top,
        x2: left + column * cell,
        y2: top + board.rows * cell,
        class: column === 0 || column === board.cols ? "bwf-wall" : "bwf-grid-line",
      });
    }
    for (let row = 0; row <= board.rows; row += 1) {
      add("line", {
        x1: left,
        y1: top + row * cell,
        x2: left + board.cols * cell,
        y2: top + row * cell,
        class: "bwf-grid-line",
      });
    }

    board.grid.forEach((rowValues, row) => {
      rowValues.forEach((slope, column) => {
        const x = left + column * cell;
        const y = top + row * cell;
        add("rect", { x, y, width: cell, height: cell, class: "bwf-cell" });
        add("line", {
          x1: x + (slope === 1 ? 7 : cell - 7),
          y1: y + 7,
          x2: x + (slope === 1 ? cell - 7 : 7),
          y2: y + cell - 7,
          class: "bwf-slope",
        });
      });
    });

    const highlight = (row, column, className) => {
      if (row < 0 || row >= board.rows || column < 0 || column >= board.cols) return;
      add("rect", {
        x: left + column * cell + 2,
        y: top + row * cell + 2,
        width: cell - 4,
        height: cell - 4,
        rx: 6,
        class: className,
      });
    };

    if (step.kind === "intro") highlight(0, board.startColumn, "bwf-next-cell");
    else if (step.kind === "move") {
      highlight(step.from.row, step.from.column, "bwf-current-cell");
      if (step.row < board.rows - 1) highlight(step.to.row, step.to.column, "bwf-next-cell");
    } else if (step.kind === "stuck") highlight(step.row, step.column, "bwf-stuck-cell");
    else if (step.kind === "done") {
      if (step.exit >= 0) highlight(step.row, step.column, "bwf-done-cell");
      else highlight(step.row, step.column, "bwf-stuck-cell");
    }

    if (sequence !== null && step.kind === "all-done") {
      sequence.columns.forEach((column, index) => {
        const x = left + (index + 0.5) * cell;
        const y = top + board.rows * cell + 12;
        if (column.exit >= 0) {
          add("circle", { cx: x, cy: y, r: 11, class: "bwf-exit" });
        } else {
          add("path", {
            d: `M ${x - 7} ${y - 7} L ${x + 7} ${y + 7} M ${x + 7} ${y - 7} L ${x - 7} ${y + 7}`,
            class: "bwf-stuck-x",
          });
        }
      });
    }

    if (step.trail.length > 1) {
      add("polyline", { points: step.trail.map(([row, column]) => center(row, column)).join(" "), class: "bwf-trail" });
    }

    const exiting = (step.kind === "move" && step.row === board.rows - 1)
      || (step.kind === "done" && step.exit >= 0);
    if (exiting) {
      const exitColumn = step.kind === "done" ? step.exit : step.nextColumn;
      const x = left + (exitColumn + 0.5) * cell;
      const y = top + board.rows * cell + 12;
      add("circle", { cx: x, cy: y, r: 12, class: "bwf-exit" });
      add("text", { x, y: y + 5, class: "bwf-exit-label", "text-anchor": "middle" }, `b${exitColumn + 1}`);
    }

    for (let column = 0; column < board.cols; column += 1) {
      add("text", {
        x: left + (column + 0.5) * cell,
        y: top + board.rows * cell + 36,
        class: "bwf-col-label",
        "text-anchor": "middle",
      }, `b${column + 1}`);
    }
    for (let row = 0; row < board.rows; row += 1) {
      add("text", {
        x: 8,
        y: top + row * cell + cell / 2 + 4,
        class: "bwf-row-label",
      }, `r${row + 1}`);
    }

    const ball = ballPosition(step, board);
    if (ball) {
      const cx = left + (ball.column + 0.5) * cell;
      const cy = exiting ? top + board.rows * cell - 2 : top + (ball.row + 0.5) * cell;
      const ballClass = exiting
        ? "bwf-ball is-exit"
        : (step.kind === "stuck" || (step.kind === "done" && step.exit === -1))
          ? "bwf-ball is-stuck"
          : "bwf-ball";
      add("circle", { cx, cy, r: exiting ? 13 : 14, class: ballClass });
    }

    boardStage.replaceChildren(svg);
  }

  function ballPosition(step, board) {
    if (step.kind === "all-intro" || step.kind === "all-done") return null;
    if (step.kind === "intro") return { row: 0, column: board.startColumn };
    if (step.kind === "stuck") return { row: step.row, column: step.column };
    if (step.kind === "move") {
      if (step.row === board.rows - 1) return { row: board.rows - 1, column: step.nextColumn };
      return { row: step.to.row, column: step.to.column };
    }
    if (step.exit >= 0) return { row: board.rows - 1, column: step.exit };
    return { row: step.row, column: step.column };
  }

  function renderPath(step) {
    if (step.kind === "all-intro" || step.kind === "all-done") {
      pathChips.replaceChildren(element("span", "bwf-path-chip is-muted", "—"));
      return;
    }
    const chips = step.trail.map(([, column]) => element("span", "bwf-path-chip", `b${column + 1}`));
    if (step.kind === "done") {
      chips.push(element(
        "span",
        `bwf-path-chip ${step.exit >= 0 ? "is-exit" : "is-stuck"}`,
        step.exit >= 0 ? `b${step.exit + 1} ${t("ออก", "exit")}` : t("ติด (−1)", "stuck (−1)"),
      ));
    }
    pathChips.replaceChildren(...chips);
  }

  function renderStepCard(step) {
    const board = sequence === null ? built : step;
    if (sequence === null) {
      stepKicker.textContent = `${t("ขั้น", "Step")} ${step.index + 1} / ${steps.length}`;
    } else {
      stepKicker.textContent = `${step.sequenceColumn != null ? `${t("ลูก", "Ball")} ${step.sequenceColumn + 1}/${sequence.cols} · ` : ""}${t("ขั้น", "Step")} ${step.index + 1} / ${sequence.steps.length}`;
    }

    if (step.kind === "all-intro") {
      stepTitle.textContent = t(`ไล่ทุกคอลัมน์ b1–b${board.cols}`, `Walk every column b1–b${board.cols}`);
      stepBody.textContent = t(
        `เริ่มที่ b1 แล้วไล่ต่อไปทีละคอลัมน์จน b${board.cols} แต่ละลูกใช้ตรรกะเดิม: ถ้าแผงในเซลล์ปัจจุบันชี้ไปยังเซลล์ถัดไปที่มีทิศทางเดียวกันและอยู่ในกระดาน ลูกบอลจะเลื่อนลง ถ้าไม่ เช่นชนขอบหรือแผงต่างกัน จะติด ท้ายสุดจะแสดง array คำตอบทุกคอลัมน์ (−1 = ติด)`,
        `Start at b1 and walk through every column to b${board.cols}. Each ball uses the same rule: if the panel in the current cell points to a next cell with the same slope and inside the grid, the ball shifts down; otherwise a wall or a mismatch traps it. The end shows the answer array for all columns (−1 = stuck).`,
      );
      stepMath.textContent = t(`คอลัมน์ ${board.cols} · แต่ละลูก 1 แถวต่อขั้น`, `${board.cols} columns · one row per step per ball`);
      stepResult.hidden = true;
      stepResult.textContent = "";
      return;
    }

    if (step.kind === "all-done") {
      stepTitle.textContent = t("คำตอบทุกคอลัมน์", "Answer for every column");
      stepBody.textContent = t(
        `array = [${step.answer.join(", ")}] — ค่า −1 คือลูกบอลติดอยู่ในแผง`,
        `array = [${step.answer.join(", ")}] — −1 means the ball is stuck`,
      );
      stepMath.textContent = t(`answer = [${step.answer.join(", ")}]`, `answer = [${step.answer.join(", ")}]`);
      stepResult.hidden = false;
      stepResult.textContent = t("ดู array ด้านล่าง", "See the array below");
      return;
    }

    if (step.kind === "intro") {
      stepTitle.textContent = t(`เริ่มที่คอลัมน์ b${board.startColumn + 1}`, `Start at column b${board.startColumn + 1}`);
      stepBody.textContent = t(
        "ลูกบอลเริ่มที่ช่องบนสุด คอลัมน์ที่เลือก ทุกแถวให้ดูทิศทางของแผงในเซลล์ที่ลูกบอลอยู่ ถ้าเซลล์ถัดไปทางทิศทางเดิมมีทิศทางตรงกันและอยู่ในกระดาน ลูกบอลจะเลื่อนไปตามแนวทแยงลงหนึ่งแถว ถ้าไม่ เช่นชนขอบหรือแผงต่างกัน จะติดทันที",
        "The ball starts at the top in the chosen column. In each row, check the panel in the ball's cell: if the next cell in that direction has the same slope and is inside the grid, the ball moves diagonally down one row; otherwise a wall or a mismatch traps it immediately.",
      );
      stepMath.textContent = t(`เริ่ม: แถว 1 · คอลัมน์ b${board.startColumn + 1}`, `Start: row 1 · column b${board.startColumn + 1}`);
    } else if (step.kind === "move") {
      const direction = step.slope === 1 ? t("ขวา", "right") : t("ซ้าย", "left");
      const isLast = step.row === board.rows - 1;
      stepTitle.textContent = isLast
        ? t(`ลูกบอลออกด้านล่างที่คอลัมน์ b${step.nextColumn + 1}`, `The ball exits at column b${step.nextColumn + 1}`)
        : t(`ลูกบอลเลื่อนลงแถว ${step.row + 1}`, `The ball moves down row ${step.row + 1}`);
      stepBody.textContent = isLast
        ? t(
            `ในแถว ${step.row + 1} ลูกบอลอยู่คอลัมน์ b${step.column + 1} แผงนี้เอียง ${direction} (${step.slope > 0 ? "+1" : "−1"}) และเซลล์ถัดไป b${step.nextColumn + 1} มีทิศทางเดียวกัน ดังนั้นลูกบอลออกด้านล่างที่ b${step.nextColumn + 1}`,
            `In row ${step.row + 1} the ball is in column b${step.column + 1}; the panel slopes ${direction} (${step.slope > 0 ? "+1" : "−1"}) and the next cell b${step.nextColumn + 1} has the same slope, so the ball leaves the bottom at b${step.nextColumn + 1}.`,
          )
        : t(
            `ในแถว ${step.row + 1} ลูกบอลอยู่คอลัมน์ b${step.column + 1} แผงนี้เอียง ${direction} (${step.slope > 0 ? "+1" : "−1"}) และเซลล์ถัดไป b${step.nextColumn + 1} มีทิศทางเดียวกัน ดังนั้นลูกบอลเลื่อนไป b${step.nextColumn + 1} แล้วลงไปแถว ${step.row + 2}`,
            `In row ${step.row + 1} the ball is in column b${step.column + 1}; the panel slopes ${direction} (${step.slope > 0 ? "+1" : "−1"}) and the next cell b${step.nextColumn + 1} has the same slope, so the ball shifts to b${step.nextColumn + 1} and drops to row ${step.row + 2}.`,
          );
      stepMath.textContent = t(
        `next = column + slope = ${step.column + 1} ${step.slope > 0 ? "+" : "−"} ${Math.abs(step.slope)} = ${step.nextColumn + 1} · grid[${step.row + 1}][${step.nextColumn + 1}] = ${step.slope > 0 ? "1" : "−1"} ✓`,
        `next = column + slope = ${step.column + 1} ${step.slope > 0 ? "+" : "−"} ${Math.abs(step.slope)} = ${step.nextColumn + 1} · grid[${step.row + 1}][${step.nextColumn + 1}] = ${step.slope > 0 ? "1" : "−1"} ✓`,
      );
    } else if (step.kind === "stuck") {
      const direction = step.slope === 1 ? t("ขวา", "right") : t("ซ้าย", "left");
      const reason = step.reason === "wall"
        ? t(`เซลล์ถัดไปอยู่นอกกระดาน (ช่วง b1–b${board.cols})`, `the next cell is outside the grid (b1–b${board.cols})`)
        : t(`เซลล์ถัดไป b${step.nextColumn + 1} เอียง ${step.slope === 1 ? t("ซ้าย", "left") : t("ขวา", "right")}`, `the next cell b${step.nextColumn + 1} slopes ${step.slope === 1 ? t("left", "left") : t("right", "right")}`);
      stepTitle.textContent = t(`ลูกบอลติดที่แถว ${step.row + 1} คอลัมน์ b${step.column + 1}`, `The ball gets stuck at row ${step.row + 1}, column b${step.column + 1}`);
      stepBody.textContent = t(
        `ในแถว ${step.row + 1} ลูกบอลอยู่คอลัมน์ b${step.column + 1} แผงนี้เอียง ${direction} (${step.slope > 0 ? "+1" : "−1"}) ${step.reason === "wall" ? `แต่ ${reason}` : `แต่ ${reason} ต่างกัน`} ดังนั้นลูกบอลไม่สามารถเลื่อนต่อและติดที่นี่`,
        `In row ${step.row + 1} the ball is in column b${step.column + 1}; this panel slopes ${direction} (${step.slope > 0 ? "+1" : "−1"}), but ${reason}${step.reason === "wall" ? "" : ", which differs"}, so the ball cannot move and is stuck here.`,
      );
      stepMath.textContent = t(
        `next = ${step.column + 1} ${step.slope > 0 ? "+" : "−"} ${Math.abs(step.slope)} = ${step.nextColumn < 0 || step.nextColumn >= board.cols ? "outside" : step.nextColumn + 1} · ${step.reason === "wall" ? t("outside grid", "outside grid") : t("slope mismatch", "slope mismatch")}`,
        `next = ${step.column + 1} ${step.slope > 0 ? "+" : "−"} ${Math.abs(step.slope)} = ${step.nextColumn < 0 || step.nextColumn >= board.cols ? "outside" : step.nextColumn + 1} · ${step.reason === "wall" ? "outside grid" : "slope mismatch"}`,
      );
    } else {
      stepTitle.textContent = step.exit >= 0
        ? t(`ลูกบอลออกช่อง b${step.exit + 1}`, `The ball exits at column b${step.exit + 1}`)
        : t("ลูกบอลติดอยู่ในแผง (−1)", "The ball is stuck inside the grid (−1)");
      stepBody.textContent = step.exit >= 0
        ? t(
            `ลูกบอลผ่าน ${step.trail.length} ช่วงแล้วและออกด้านล่างที่ b${step.exit + 1} คำตอบคือ b${step.exit + 1}`,
            `The ball passed through ${step.trail.length} cells and leaves the bottom at b${step.exit + 1}; the answer is b${step.exit + 1}.`,
          )
        : t(
            `ลูกบอลผ่าน ${step.trail.length} ช่วงแล้วแล้วติดที่แถว ${step.row + 1} คอลัมน์ b${step.column + 1} คำตอบคือ −1`,
            `The ball passed through ${step.trail.length} cells and got stuck at row ${step.row + 1}, column b${step.column + 1}; the answer is −1.`,
          );
      stepMath.textContent = t(`exit = ${step.exit >= 0 ? step.exit + 1 : "−1"}`, `exit = ${step.exit >= 0 ? step.exit + 1 : "−1"}`);
    }

    if (step.kind === "done") {
      stepResult.hidden = false;
      stepResult.textContent = step.exit >= 0
        ? t(`ออกที่ b${step.exit + 1}`, `Exits at b${step.exit + 1}`)
        : t("ติด (−1)", "Stuck (−1)");
    } else {
      stepResult.hidden = true;
      stepResult.textContent = "";
    }
  }

  function renderStats(step) {
    const board = sequence === null ? built : step;
    statStep.value.textContent = `${stepIndex + 1} / ${currentSteps().length}`;
    if (step.kind === "all-intro" || step.kind === "all-done") {
      statPosition.value.textContent = t("ทุกคอลัมน์", "Every column");
    } else if (step.kind === "intro") {
      statPosition.value.textContent = t(`เริ่ม b${board.startColumn + 1}`, `Start b${board.startColumn + 1}`);
    } else if (step.kind === "stuck") {
      statPosition.value.textContent = t(`แถว ${step.row + 1} · b${step.column + 1}`, `Row ${step.row + 1} · b${step.column + 1}`);
    } else if (step.kind === "done") {
      statPosition.value.textContent = step.exit >= 0
        ? t(`ออก b${step.exit + 1}`, `Exit b${step.exit + 1}`)
        : t(`ติดที่ b${step.column + 1}`, `Stuck b${step.column + 1}`);
    } else if (step.kind === "move") {
      statPosition.value.textContent = step.row === board.rows - 1
        ? t(`ออก b${step.nextColumn + 1}`, `Exit b${step.nextColumn + 1}`)
        : t(`แถว ${step.to.row + 1} · b${step.to.column + 1}`, `Row ${step.to.row + 1} · b${step.to.column + 1}`);
    }

    statExit.value.textContent = step.kind === "done"
      ? (step.exit >= 0 ? t(`b${step.exit + 1}`, `b${step.exit + 1}`) : t("−1 (ติด)", "−1 (stuck)"))
      : "—";
    statVisited.value.textContent = step.kind === "all-done"
      ? `${sequence.columns.length} ${t("คอลัมน์", "columns")}`
      : String(step.trail.length);
  }

  function renderStatus(step) {
    const columnPrefix = sequence !== null && step.sequenceColumn != null
      ? t(`ลูก ${step.sequenceColumn + 1}/${sequence.cols} (b${step.sequenceColumn + 1}) — `, `Ball ${step.sequenceColumn + 1}/${sequence.cols} (b${step.sequenceColumn + 1}) — `)
      : "";
    if (step.kind === "all-intro") {
      setStatus(shell, t("กำลังเตรียมไล่ทุกคอลัมน์ — กด \"ขั้นถัดไป\" หรือ \"เล่นอัตโนมัติ\"", "Preparing to walk every column — press \"Next step\" or \"Auto play\"."));
    } else if (step.kind === "all-done") {
      setStatus(
        shell,
        t(`คำตอบทุกคอลัมน์: [${sequence.answer.join(", ")}]`, `Answer array: [${sequence.answer.join(", ")}]`),
        "success",
      );
    } else if (step.kind === "intro") {
      setStatus(shell, columnPrefix + t(`เริ่มที่ b${step.startColumn + 1} — กด "ขั้นถัดไป" เพื่อเริ่ม`, `Started at b${step.startColumn + 1} — press "Next step" to begin.`));
    } else if (step.kind === "move") {
      setStatus(shell, columnPrefix + t(`แถว ${step.row + 1}: b${step.column + 1} → b${step.nextColumn + 1}`, `Row ${step.row + 1}: b${step.column + 1} → b${step.nextColumn + 1}`));
    } else if (step.kind === "stuck") {
      setStatus(shell, columnPrefix + t(`ติดที่แถว ${step.row + 1} คอลัมน์ b${step.column + 1}`, `Stuck at row ${step.row + 1}, column b${step.column + 1}`), "error");
    } else {
      setStatus(
        shell,
        columnPrefix + (step.exit >= 0
          ? t(`ออกที่ช่อง b${step.exit + 1}`, `Exits at column b${step.exit + 1}`)
          : t("ลูกบอลติดอยู่ในแผง (−1)", "The ball is stuck inside the grid (−1)")),
        step.exit >= 0 ? "success" : "error",
      );
    }
  }

  function updateButtons() {
    const list = currentSteps();
    const atIntro = stepIndex === 0;
    const atDone = stepIndex === list.length - 1;
    previousButton.disabled = atIntro;
    nextButton.disabled = atDone;
    autoButton.disabled = atDone;
    resultButton.disabled = atDone;
    autoButton.textContent = autoTimer === null
      ? t("เล่นอัตโนมัติ", "Auto play")
      : t("หยุดอัตโนมัติ", "Stop auto");
  }

  function updateAnswerPanel(step) {
    const hasSingleAnswer = sequence === null || step.sequenceColumn != null;
    answerCheck.panel.hidden = !hasSingleAnswer;
    answerCheck.input.max = String(currentCols());
    if (!hasSingleAnswer) answerCheck.reset();
  }

  function renderArray(answer) {
    arrayText.textContent = `[${answer.join(", ")}]`;
    arrayChips.replaceChildren(
      ...answer.map((value, index) => element(
        "span",
        `bwf-array-chip ${value === -1 ? "is-stuck" : "is-exit"}`,
        `b${index + 1} → ${value === -1 ? "−1" : value}`,
      )),
    );
  }

  function stopAuto() {
    if (autoTimer !== null) window.clearTimeout(autoTimer);
    autoTimer = null;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function autoDelayForStep(step) {
    if (sequence === null) return AUTO_DELAY_MS;
    if (step.kind === "intro" && step.sequenceColumn != null) {
      const previous = sequence.steps[step.index - 1];
      if (!previous || previous.sequenceColumn !== step.sequenceColumn) return COLUMN_DELAY_MS;
    }
    return AUTO_DELAY_MS;
  }

  function scheduleAuto(delay) {
    if (autoTimer !== null) window.clearTimeout(autoTimer);
    autoTimer = window.setTimeout(() => {
      autoTimer = null;
      const list = currentSteps();
      if (stepIndex >= list.length - 1) {
        stopAuto();
        render();
        return;
      }
      const previous = currentStep();
      stepIndex += 1;
      const step = currentStep();
      if (sequence !== null && previous.sequenceColumn !== step.sequenceColumn) answerCheck.reset();
      render();
      if (stepIndex >= list.length - 1) {
        stopAuto();
        return;
      }
      scheduleAuto(autoDelayForStep(step));
    }, delay);
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= currentSteps().length - 1) return;
    if (sequence === null) {
      sequence = buildSolution(grid);
      stepIndex = 0;
      answerCheck.reset();
      render();
    }
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    scheduleAuto(autoDelayForStep(currentStep()));
  }

  function move(delta) {
    stopAuto();
    const list = currentSteps();
    const next = stepIndex + delta;
    if (next < 0 || next >= list.length) return;
    if (delta < 0) clearAnswerFeedback();
    const previous = currentStep();
    stepIndex = next;
    const nextStep = currentStep();
    if (sequence !== null && previous.sequenceColumn !== nextStep.sequenceColumn) answerCheck.reset();
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = currentSteps().length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answerCheck.reset();
    render();
  }

  function chooseStart(column) {
    stopAuto();
    sequence = null;
    built = buildSteps(grid, column);
    steps = built.steps;
    stepIndex = 0;
    answerCheck.reset();
    render();
  }

  function syncSizeFields() {
    if (sizeFields[0]) sizeFields[0].value = String(rows);
    if (sizeFields[1]) sizeFields[1].value = String(cols);
  }

  function randomize() {
    stopAuto();
    sequence = null;
    const next = randomInstance(Math.random, LIMITS.maxRows, LIMITS.maxCols);
    rows = next.rows;
    cols = next.cols;
    grid = next.grid;
    built = buildSteps(grid, 0);
    steps = built.steps;
    stepIndex = 0;
    answerCheck.reset();
    syncSizeFields();
    render();
  }

  function applySettings(nextRows, nextCols) {
    stopAuto();
    sequence = null;
    rows = nextRows;
    cols = nextCols;
    grid = randomGrid(Math.random, rows, cols);
    built = buildSteps(grid, 0);
    steps = built.steps;
    stepIndex = 0;
    answerCheck.reset();
    syncSizeFields();
    render();
  }

  function clearAnswerFeedback() {
    if (answerCheck.isSolved()) return;
    answerCheck.message.hidden = true;
    answerCheck.message.textContent = "";
    delete answerCheck.message.dataset.kind;
    answerCheck.input.removeAttribute("aria-invalid");
  }

  render();
}