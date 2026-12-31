import {
  actionButton,
  createGameShell,
  element,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js?v=240";
import { applyStickyActionBar } from "./sticky-actions.js?v=16";
import { LIMITS, buildSteps, generateProblem } from "./parentheses-path-core.js?v=3";

const DEFAULT_GRID = [
  ["(", ")", "(", ")"],
  [")", ")", "(", "("],
  [")", ")", ")", ")"],
];

const RUST_SOLUTION = `pub fn has_valid_path(grid: Vec<Vec<char>>) -> bool {
    let m = grid.len();
    let n = grid[0].len();

    if (m + n - 1) % 2 != 0 || grid[0][0] == ')' || grid[m - 1][n - 1] == '(' {
        return false;
    }

    let max_bal = (m + n) / 2 + 1;
    let mut visited = vec![vec![vec![false; max_bal]; n]; m];

    fn dfs(r: usize, c: usize, mut bal: i32, grid: &Vec<Vec<char>>, visited: &mut Vec<Vec<Vec<bool>>>, m: usize, n: usize) -> bool {
        bal += if grid[r][c] == '(' { 1 } else { -1 };

        let remaining_steps = ((m - 1 - r) + (n - 1 - c)) as i32;
        if bal < 0 || bal > remaining_steps {
            return false;
        }

        if r == m - 1 && c == n - 1 {
            return bal == 0;
        }

        let u_bal = bal as usize;
        if visited[r][c][u_bal] {
            return false;
        }
        visited[r][c][u_bal] = true;

        if r + 1 < m && dfs(r + 1, c, bal, grid, visited, m, n) {
            return true;
        }
        if c + 1 < n && dfs(r, c + 1, bal, grid, visited, m, n) {
            return true;
        }

        false
    }

    dfs(0, 0, 0, &grid, &mut visited, m, n)
}`;

function formatSet(values, emptyLabel) {
  return values.length > 0 ? `{${values.join(", ")}}` : emptyLabel;
}

function stat(label, value) {
  const wrap = element("div", "pp-stat");
  wrap.append(element("span", "pp-stat-label", label), element("strong", "", String(value)));
  return wrap;
}

function legendItem(symbol, label, className) {
  const item = element("div", "pp-legend-item");
  item.append(element("span", `pp-swatch ${className ?? ""}`, symbol));
  item.append(element("span", "", label));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ตรวจสอบเส้นทางวงเล็บที่ถูกต้อง", "Check if There Is a Valid Parentheses String Path"),
    description: t(
      "กำหนดกริดของ '(' และ ')' แล้วเดินจากช่องบนซ้ายไปช่องล่างขวา โดยขับได้แค่ขวาหรือลง คำตอบคือมีเส้นทางใดเส้นทางหนึ่งอ่านเป็นสตริงวงเล็บที่ถูกต้องหรือไม่",
      "Given a grid of '(' and ')', walk from the top-left cell to the bottom-right cell using only right and down moves. Answer whether some path spells a valid parentheses string.",
    ),
  });

  let built = buildSteps(DEFAULT_GRID);
  let stepIndex = 0;
  let maxRows = LIMITS.maxRows;
  let maxCols = LIMITS.maxCols;
  let autoPlaying = false;
  let autoTimer = null;
  let answerSolved = false;

  const board = element("div", "pp-board");
  const stepCard = element("section", "pp-step-card");
  const kicker = element("p", "pp-step-kicker", "");
  const title = element("h3", "pp-step-title", "");
  const body = element("div", "pp-step-body", "");
  const math = element("div", "pp-math", "");
  const ideas = element("ol", "pp-ideas", "");
  const stats = element("div", "pp-step-stats", "");
  stepCard.append(kicker, title, body, math, ideas, stats);

  const stage = element("div", "pp-stage");
  const gridPanel = element("section", "pp-grid-panel");
  const gridHead = element("div", "pp-panel-head");
  const gridTitle = element("h3", "pp-panel-title", t("กระดาน", "Board"));
  const gridHint = element("p", "pp-panel-hint", t("S = เริ่ม · E = ปลายทาง · ส้ม = กำลังประมวลผล · เขียว = สายที่ใช้ · เทา = เผยแพร่แล้ว · แดง = ตัด/ตัน", "S = start · E = end · orange = processing · green = current path · grey = visited · red = pruned/dead"));
  gridHead.append(gridTitle, gridHint);
  const grid = element("div", "pp-grid");
  grid.setAttribute("role", "group");
  const legend = element("div", "pp-legend");
  legend.append(
    legendItem("(", t("วงเล็บในกระดาน", "grid parenthesis")),
    legendItem("S", t("จุดเริ่ม", "start"), "is-start"),
    legendItem("E", t("จุดปลาย", "end"), "is-end"),
    legendItem("▶", t("กำลังประมวลผล", "processing"), "is-current"),
    legendItem("✓", t("ปลายทางที่ถูกต้อง", "valid end"), "is-answer"),
    legendItem("↗", t("สายปัจจุบัน", "current stack"), "is-stack"),
    legendItem("✕", t("ตัด/ตัน", "pruned/dead"), "is-dead"),
  );
  gridPanel.append(gridHead, grid, legend);

  const statePanel = element("section", "pp-state-panel");
  const stateHead = element("div", "pp-panel-head");
  const stateTitle = element("h3", "pp-panel-title", "");
  const stateHint = element("p", "pp-panel-hint", t("0 = ปิดวงเล็บครบ · ลบ = ไม่ถูกต้อง", "0 = balanced · negative = invalid"));
  stateHead.append(stateTitle, stateHint);
  const ladder = element("div", "pp-ladder");
  const stateNote = element("p", "pp-state-note", "");
  statePanel.append(stateHead, ladder, stateNote);

  const logPanel = element("section", "pp-log-panel");
  const logHead = element("div", "pp-log-head");
  const logTitle = element("h3", "pp-panel-title", t("ลำดับการลองทาง", "Path trial log"));
  const logCount = element("span", "pp-log-count", "");
  logHead.append(logTitle, logCount);
  const logList = element("div", "pp-log");
  logPanel.append(logHead, logList);

  stage.append(gridPanel, statePanel);
  board.append(stepCard, stage, logPanel);
  shell.board.append(board);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("ยอดของวงเล็บ", "Parenthesis balance"),
    t(
      "เดินจากมุมบนซ้ายไปมุมล่างขวา ทีละช่อง (ลง/ขวา) นับ ( ลบ ) ถ้าไม่ติดลบและถึงปลายทางเป็น 0 ก็ใช่; ลองทางและจำจุดที่ลองแล้ว",
      "Walk from the top-left to the bottom-right with down/right moves, counting '(' minus ')'; valid if it never goes negative and ends at 0; try paths and remember states already tried.",
    ),
  );

  const answerPanelEl = element("section", "answer-card module-side-panel answer-check-panel");
  answerPanelEl.append(
    element("p", "section-label", t("ตรวจคำตอบ", "Check answer")),
    element("h2", "", t("เส้นทางจากบนซ้ายไปล่างขวา ถูกต้องหรือไม่?", "Is the path from top-left to bottom-right valid?")),
  );
  const selectRow = element("div", "answer-select-row");
  const answerSelect = element("select", "module-input");
  const placeholderOption = element("option", "", t("เลือก...", "Choose..."));
  placeholderOption.value = "";
  placeholderOption.disabled = true;
  placeholderOption.selected = true;
  const validOption = element("option", "", t("Valid · ถูกต้อง", "Valid · correct"));
  validOption.value = "valid";
  const invalidOption = element("option", "", t("Invalid · ไม่ถูกต้อง", "Invalid · not correct"));
  invalidOption.value = "invalid";
  answerSelect.append(placeholderOption, validOption, invalidOption);
  answerSelect.setAttribute("aria-label", t("คำตอบ Valid หรือ Invalid", "Answer Valid or Invalid"));
  const answerCheck = actionButton(t("ตรวจคำตอบ", "Check answer"), checkAnswer, "button-primary");
  const answerMessage = element("div", "result-message answer-check-message", "");
  answerMessage.hidden = true;
  answerMessage.setAttribute("role", "status");
  selectRow.append(answerSelect);
  answerPanelEl.append(selectRow, answerCheck, answerMessage);
  shell.sidebar.append(answerPanelEl);

  answerSelect.addEventListener("change", () => {
    if (answerSolved) return;
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    answerSelect.removeAttribute("aria-invalid");
  });

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าการสุ่ม", "Randomization"), t("ขนาดกระดาน", "Board size"));
  const rowsField = labelledInputForSettings(t(`จำนวนแถวสูงสุด (${LIMITS.minRows}–${LIMITS.maxRows})`, `Maximum rows (${LIMITS.minRows}–${LIMITS.maxRows})`), maxRows, LIMITS.minRows, LIMITS.maxRows);
  const colsField = labelledInputForSettings(t(`จำนวนคอลัมน์สูงสุด (${LIMITS.minCols}–${LIMITS.maxCols})`, `Maximum columns (${LIMITS.minCols}–${LIMITS.maxCols})`), maxCols, LIMITS.minCols, LIMITS.maxCols);
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหลือเป็นขอบเขตบนของการสุ่ม ขนาดจริงอาจเล็กกว่าเพดาน และปุ่มสุ่มใช้เพดานเดิมจนกว่าจะเปลี่ยนค่า",
      "These are upper bounds for the randomized size; the actual board may be smaller. Randomize keeps these bounds until you change them.",
    ),
  );
  const applySettingsButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(rowsField.label, colsField.label, settingsHint, applySettingsButton);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);
  applyStickyActionBar(root, 2267);
  // TOP_STICKY needs the bar before the panel's intro blocks to stick inside
  // the panel; keep the same populated node and move it above the heading.
  const actionPanel = root.querySelector(".game-panel");
  if (actionPanel) actionPanel.insertBefore(shell.actions, actionPanel.firstChild);

  render();

  function labelledInputForSettings(labelText, value, min, max) {
    const label = element("label", "module-field", labelText);
    const input = element("input", "module-input", "");
    input.type = "number";
    input.value = String(value);
    input.min = String(min);
    input.max = String(max);
    input.step = "1";
    label.append(input);
    return { label, input };
  }

  function previousStep() {
    go(stepIndex - 1);
  }

  function nextStep() {
    go(stepIndex + 1);
  }

  function jumpToResult() {
    go(built.steps.length - 1);
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    resetAnswer();
    render();
    setStatus(shell, t("เริ่มใหม่บนกระดานเดิม", "Restarted the same board."));
  }

  function randomize() {
    stopAuto();
    built = buildSteps(generateProblem({ maxRows, maxCols }).grid);
    stepIndex = 0;
    resetAnswer();
    render();
    setStatus(
      shell,
      t(`สร้างโจทย์ใหม่ ${built.rows}×${built.cols} · ความยาว ${built.pathLength}`, `New problem ${built.rows}×${built.cols} · length ${built.pathLength}`),
      "info",
    );
  }

  function applySettings() {
    const nextRows = rowsField.input.valueAsNumber;
    const nextCols = colsField.input.valueAsNumber;
    const rowsValid = Number.isInteger(nextRows) && nextRows >= LIMITS.minRows && nextRows <= LIMITS.maxRows;
    const colsValid = Number.isInteger(nextCols) && nextCols >= LIMITS.minCols && nextCols <= LIMITS.maxCols;
    rowsField.input.setCustomValidity(
      rowsValid ? "" : t(`ใส่จำนวนแถว ${LIMITS.minRows}–${LIMITS.maxRows}`, `Enter rows ${LIMITS.minRows}–${LIMITS.maxRows}.`),
    );
    colsField.input.setCustomValidity(
      colsValid ? "" : t(`ใส่จำนวนคอลัมน์ ${LIMITS.minCols}–${LIMITS.maxCols}`, `Enter columns ${LIMITS.minCols}–${LIMITS.maxCols}.`),
    );
    if (!rowsValid || !colsValid) {
      setStatus(
        shell,
        t(
          `ค่าตั้งความไม่ถูกต้อง: แถว ${LIMITS.minRows}–${LIMITS.maxRows} คอลัมน์ ${LIMITS.minCols}–${LIMITS.maxCols}`,
          `Invalid settings: rows ${LIMITS.minRows}–${LIMITS.maxRows}, columns ${LIMITS.minCols}–${LIMITS.maxCols}.`,
        ),
        "error",
      );
      return;
    }
    if (!rowsField.input.reportValidity() || !colsField.input.reportValidity()) return;
    maxRows = nextRows;
    maxCols = nextCols;
    randomize();
    setStatus(
      shell,
      t(`ใช้ค่าใหม่และสร้างโจทย์ ${built.rows}×${built.cols}`, `Applied the new size and created ${built.rows}×${built.cols}.`),
      "success",
    );
  }

  function go(index) {
    stopAuto();
    if (!answerSolved) resetAnswer();
    stepIndex = Math.max(0, Math.min(built.steps.length - 1, index));
    render();
  }

  function toggleAuto() {
    if (autoTimer) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= built.steps.length - 1) return;
    autoPlaying = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= built.steps.length - 1) {
        stopAuto();
        if (!answerSolved) resetAnswer();
        render();
        return;
      }
      if (!answerSolved) resetAnswer();
      stepIndex += 1;
      render();
      if (stepIndex >= built.steps.length - 1) {
        stopAuto();
        if (!answerSolved) resetAnswer();
        render();
      }
    }, 900);
  }

  function stopAuto() {
    if (autoTimer) window.clearInterval(autoTimer);
    autoTimer = null;
    autoPlaying = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    delete autoButton.dataset.active;
  }

  function checkAnswer() {
    if (answerSolved) return;
    const chosen = answerSelect.value;
    if (chosen !== "valid" && chosen !== "invalid") {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("เลือก Valid หรือ Invalid ก่อน", "Choose Valid or Invalid first.");
      answerSelect.setAttribute("aria-invalid", "true");
      showAnswerFeedback("error", answerMessage.textContent);
      return;
    }
    const selectedValid = chosen === "valid";
    if (selectedValid !== built.answer) {
      answerMessage.hidden = false;
      answerMessage.dataset.kind = "error";
      answerMessage.textContent = t("ยังไม่ถูก — ลองใหม่", "Not yet — try again.");
      answerSelect.setAttribute("aria-invalid", "true");
      showAnswerFeedback("error", answerMessage.textContent);
      return;
    }
    answerSolved = true;
    answerCheck.disabled = true;
    answerSelect.disabled = true;
    answerMessage.hidden = false;
    answerMessage.dataset.kind = "success";
    answerMessage.textContent = t(
      `ถูกต้อง! คำตอบคือ ${built.answer ? "Valid" : "Invalid"}`,
      `Correct! The answer is ${built.answer ? "Valid" : "Invalid"}.`,
    );
    showAnswerFeedback("success", answerMessage.textContent);
  }

  function showAnswerFeedback(kind, message) {
    shell.feedback.dataset.kind = kind;
    shell.feedback.textContent = message;
    shell.feedback.hidden = false;
    setStatus(shell, message, kind);
  }

  function resetAnswer() {
    answerSolved = false;
    answerCheck.disabled = false;
    answerSelect.disabled = false;
    answerSelect.value = "";
    answerMessage.hidden = true;
    answerMessage.textContent = "";
    delete answerMessage.dataset.kind;
    answerSelect.removeAttribute("aria-invalid");
    shell.feedback.hidden = true;
    shell.feedback.textContent = "";
    delete shell.feedback.dataset.kind;
  }

  function eventTotal() {
    return built.steps.length - 2;
  }

  function stackText(stack) {
    return (stack ?? []).map((frame) => t(`(${frame.row},${frame.col}) ยอด ${frame.bal}`, `(${frame.row},${frame.col}) balance ${frame.bal}`)).join(" → ") || "—";
  }

  function pathText(path) {
    return (path ?? []).map((frame) => `(${frame.row},${frame.col})${frame.char}`).join(" → ") || "—";
  }

  function phaseText(step) {
    if (step.phase === "prune") {
      return step.reason === "negative"
        ? t("ตัดเพราะยอดติดลบ", "cut: negative balance")
        : t("ตัดเพราะเหลือไม่พอ", "cut: not enough steps left");
    }
    if (step.phase === "end") {
      return step.ok
        ? t("ถึงปลายทางด้วยยอด 0", "reached the end with balance 0")
        : t("ถึงปลายทางแต่ยอดไม่ 0", "reached the end with a non-zero balance");
    }
    if (step.phase === "visited") return t("เคยไปจุดนี้แล้ว", "this spot was already tried");
    return t("เริ่มสำรวจจุดใหม่", "starting a new spot");
  }

  function precheckReasonText(reason) {
    if (reason === "parity") return t("ความยาวไม่เป็นคู่", "length is not even");
    if (reason === "start") return t("ช่องเริ่มไม่ใช่ (", "start is not (");
    return t("ช่องส่งท้ายไม่ใช่ )", "end is not )");
  }

  function reasonText(reason) {
    if (reason === "negative") return t("ติดลบ", "negative balance");
    if (reason === "tooHigh") return t("เหลือไม่พอ", "not enough steps left");
    if (reason === "end") return t("ถึงปลายทางแต่ยอดไม่ 0", "reached the end with a non-zero balance");
    return t("เคยไปแล้ว", "already tried");
  }

  function directionText(direction) {
    if (direction === "down") return t("ลง", "down");
    if (direction === "right") return t("ขวา", "right");
    return t("ไม่มี", "none");
  }

  function render() {
    const step = built.steps[stepIndex];
    renderGrid(step);
    renderLadder(step);
    renderStepCard(step);
    renderLog(step);
    updateButtons();
    if (step.type === "intro") {
      setStatus(
        shell,
        t(`กระดาน ${built.rows}×${built.cols} · ใช้ ${built.pathLength} ช่อง · กดขั้นถัดไป`, `Board ${built.rows}×${built.cols} · ${built.pathLength} cells · press Next step`),
        "info",
      );
    } else if (step.type === "precheck") {
      setStatus(
        shell,
        t(`ตรวจก่อน: ${precheckReasonText(step.reason)} → ไม่ถูกต้อง`, `Precheck: ${precheckReasonText(step.reason)} → incorrect`),
        "error",
      );
    } else if (step.type === "enter") {
      setStatus(
        shell,
        t(`ขั้น ${step.index}/${eventTotal()} · ช่อง (${step.row}, ${step.col}) · ยอด ${step.balBefore} → ${step.bal} · ${phaseText(step)}`, `Step ${step.index}/${eventTotal()} · cell (${step.row}, ${step.col}) · balance ${step.balBefore} → ${step.bal} · ${phaseText(step)}`),
        "info",
      );
    } else if (step.type === "move") {
      setStatus(
        shell,
        t(`ขั้น ${step.index}/${eventTotal()} · ลอง${directionText(step.direction)} → (${step.target.row}, ${step.target.col}) · ยอด ${step.bal}`, `Step ${step.index}/${eventTotal()} · try ${directionText(step.direction)} → (${step.target.row}, ${step.target.col}) · balance ${step.bal}`),
        "info",
      );
    } else if (step.type === "backtrack") {
      setStatus(
        shell,
        t(`ขั้น ${step.index}/${eventTotal()} · กลับถอย ${directionText(step.direction)} · ยอด ${step.bal}`, `Step ${step.index}/${eventTotal()} · backtrack ${directionText(step.direction)} · balance ${step.bal}`),
        "info",
      );
    } else if (step.type === "return-true") {
      setStatus(
        shell,
        t(`ขั้น ${step.index}/${eventTotal()} · พบเส้นทาง ${step.successfulPath.length} ช่อง`, `Step ${step.index}/${eventTotal()} · found a path of ${step.successfulPath.length} cells`),
        "success",
      );
    } else if (step.type === "return-false") {
      setStatus(
        shell,
        t(`ขั้น ${step.index}/${eventTotal()} · ไม่ไหว · กลับถอย`, `Step ${step.index}/${eventTotal()} · failed · backtrack`),
        "info",
      );
    } else {
      setStatus(
        shell,
        t(`สรุป: ${built.answer ? "Valid" : "Invalid"} · ลอง ${built.visitedCount} จุด · ตัด ${built.prunedNegative + built.prunedHigh} จุด`, `Summary: ${built.answer ? "Valid" : "Invalid"} · ${built.visitedCount} spots tried · ${built.prunedNegative + built.prunedHigh} spots cut`),
        built.answer ? "success" : "error",
      );
    }
    scrollLogToCurrent();
  }

  function renderGrid(step) {
    const visited = new Set(step.visitedCells ?? []);
    const stackCells = new Set((step.stack ?? []).map((frame) => `${frame.row},${frame.col}`));
    const pathCells = new Set();
    const deadCells = new Set();
    if (step.type === "done") {
      if (step.answer && step.successfulPath?.length) {
        step.successfulPath.forEach((frame) => pathCells.add(`${frame.row},${frame.col}`));
      } else if (step.lastFailed?.stack?.length) {
        step.lastFailed.stack.forEach((frame) => deadCells.add(`${frame.row},${frame.col}`));
      }
    } else if (step.type === "return-true" && step.successfulPath?.length) {
      step.successfulPath.forEach((frame) => pathCells.add(`${frame.row},${frame.col}`));
    }
    const current = ["enter", "move", "backtrack", "return-true", "return-false"].includes(step.type)
      ? step
      : null;
    grid.style.setProperty("--pp-cols", String(built.cols));
    const fragment = document.createDocumentFragment();
    for (let row = 0; row < built.rows; row += 1) {
      for (let col = 0; col < built.cols; col += 1) {
        const key = `${row},${col}`;
        const cell = element("div", "pp-cell");
        if (visited.has(key)) cell.classList.add("is-visited");
        if (pathCells.has(key)) cell.classList.add("is-answer");
        if (deadCells.has(key)) cell.classList.add("is-dead");
        if (stackCells.has(key) && !pathCells.has(key)) cell.classList.add("is-stack");
        if (current && current.row === row && current.col === col) {
          cell.classList.add("is-current");
          if (step.type === "enter" && step.phase === "prune") cell.classList.add("is-dead");
        }
        if (row === 0 && col === 0) cell.classList.add("is-start");
        if (row === built.rows - 1 && col === built.cols - 1) cell.classList.add("is-end");
        cell.textContent = built.grid[row][col];
        if (row === 0 && col === 0) cell.append(element("span", "pp-cell-tag", "S"));
        if (row === built.rows - 1 && col === built.cols - 1) cell.append(element("span", "pp-cell-tag", "E"));
        cell.setAttribute(
          "aria-label",
          t(
            `ช่องแถว ${row + 1} คอลัมน์ ${col + 1} ${built.grid[row][col]}${visited.has(key) ? " เผยแพร่แล้ว" : ""}${pathCells.has(key) ? " อยู่ในสายที่ใช้" : ""}${deadCells.has(key) ? " ถูกตัด" : ""}${current && current.row === row && current.col === col ? " กำลังประมวลผล" : ""}`,
            `Cell row ${row + 1}, column ${col + 1}, ${built.grid[row][col]}${visited.has(key) ? ", visited" : ""}${pathCells.has(key) ? ", on the current path" : ""}${deadCells.has(key) ? ", pruned/dead" : ""}${current && current.row === row && current.col === col ? ", processing" : ""}`,
          ),
        );
        fragment.append(cell);
      }
    }
    grid.replaceChildren(fragment);
  }

  function renderLadder(step) {
    ladder.replaceChildren();
    const values = new Set();
    if (step.type === "intro" || step.type === "precheck") values.add(0);
    else if (step.type === "done") {
      if (step.answer) values.add(0);
      else if (step.lastFailed) values.add(step.lastFailed.bal);
    } else if (typeof step.bal === "number") {
      values.add(step.bal);
    }
    if (typeof step.bal === "number" && step.bal < 0) values.add(-1);
    const min = values.has(-1) ? -1 : 0;
    const max = built.pathLength;
    const title =
      step.type === "intro"
        ? t("ก่อนเริ่ม", "Before start")
        : step.type === "precheck"
          ? t("ก่อน DFS", "Before DFS")
          : step.type === "done"
            ? t("ผลลัพธ์", "Result")
            : step.type === "enter"
              ? t(`ยอดหลัง (${step.row}, ${step.col})`, `After (${step.row}, ${step.col})`)
              : t(`ยอดใน stack (${step.row}, ${step.col})`, `Balance in stack (${step.row}, ${step.col})`);
    stateTitle.textContent = title;
    for (let balance = min; balance <= max; balance += 1) {
      const chip = element("span", "pp-balance", String(balance));
      if (balance === -1) chip.classList.add("is-missing");
      if (values.has(balance)) chip.classList.add("is-on");
      if (step.type === "intro" && balance === 0) chip.classList.add("is-start-balance");
      if (step.type === "done" && balance === 0) {
        chip.classList.add(step.answer ? "is-answer" : "is-missing");
      }
      ladder.append(chip);
    }
    if (step.type === "intro") {
      stateNote.textContent = t(
        `ยอดเริ่มต้น 0 · ยอดสูงสุดที่ต้องใช้ ${built.maxBal}`,
        `Starting balance 0 · maximum balance needed ${built.maxBal}`,
      );
    } else if (step.type === "precheck") {
      stateNote.textContent = t(
        "ตรวจก่อนเดิน: ความยาวต้องเป็นคู่ · เริ่มต้อง ( · ส่งท้ายต้อง )",
        "Before walking: length even · start ( · end ).",
      );
    } else if (step.type === "done") {
      stateNote.textContent = t(
        step.answer
          ? `Valid · สาย ${step.successfulPath.length} ช่อง · ลอง ${built.visitedCount} จุด · ตัดลบ ${built.prunedNegative} / สูง ${built.prunedHigh}`
          : `Invalid · ไม่พบเส้นทางที่ยอด 0 · ลอง ${built.visitedCount} จุด · ตัดลบ ${built.prunedNegative} / สูง ${built.prunedHigh}`,
        step.answer
          ? `Valid · path ${step.successfulPath.length} cells · ${built.visitedCount} spots tried · pruned negative ${built.prunedNegative} / high ${built.prunedHigh}`
          : `Invalid · no path to balance 0 · ${built.visitedCount} spots tried · pruned negative ${built.prunedNegative} / high ${built.prunedHigh}`,
      );
    } else if (step.type === "enter") {
      stateNote.textContent = t(
        step.phase === "prune"
          ? `ยอด ${step.bal} ตัดทันที (${reasonText(step.reason)}) · เหลือ ${step.remaining} ช่อง`
          : step.phase === "end"
            ? `ถึงปลายทาง ยอด ${step.bal} → ${step.ok ? "Valid" : "Invalid"}`
            : step.phase === "visited"
              ? `จุด (${step.row}, ${step.col}, ${step.bal}) เคยไปแล้ว → ข้าม`
              : `ยอด ${step.bal} · เหลือ ${step.remaining} ช่อง · ความลึก ${step.depth}`,
        step.phase === "prune"
          ? `balance ${step.bal} cut immediately (${reasonText(step.reason)}) · ${step.remaining} steps left`
          : step.phase === "end"
            ? `end balance ${step.bal} → ${step.ok ? "Valid" : "Invalid"}`
            : step.phase === "visited"
              ? `spot (${step.row}, ${step.col}, ${step.bal}) already tried → skip`
              : `balance ${step.bal} · ${step.remaining} steps left · depth ${step.depth}`,
      );
    } else {
      stateNote.textContent = t(
        step.type === "backtrack"
          ? `${step.direction === "down" ? "ลง" : "ขวา"} ล้มกลับ · ยอด ${step.bal} · ความลึก ${step.depth}`
          : step.type === "return-true"
            ? `พบเส้นทาง · ยอด ${step.bal} · ความลึก ${step.depth}`
            : `ไม่ไหว · กลับถอย · ยอด ${step.bal} · ความลึก ${step.depth}`,
        step.type === "backtrack"
          ? `${step.direction === "down" ? "down" : "right"} failed · balance ${step.bal} · depth ${step.depth}`
          : step.type === "return-true"
            ? `path found · balance ${step.bal} · depth ${step.depth}`
            : `failed · backtrack · balance ${step.bal} · depth ${step.depth}`,
      );
    }
  }

  function renderStepCard(step) {
    stepCard.dataset.kind = step.type;
    const totalEvents = eventTotal();

    if (step.type === "intro") {
      kicker.textContent = t("เริ่มต้น", "Start");
      title.textContent = t("อ่านกฎและกระดาน", "Read the rules and the board");
      body.replaceChildren(
        element("p", "pp-line", t(`กระดาน ${built.rows}×${built.cols} มี ${built.totalCells} ช่อง · เดินจากมุมบนซ้ายไปมุมล่างขวา ใช้ ${built.pathLength} ช่อง (ต้องเป็นเลขคู่)`, `The ${built.rows}×${built.cols} board has ${built.totalCells} cells · walk from top-left to bottom-right using ${built.pathLength} cells (even).`)),
        element("p", "pp-line", t("วิธีเล่น: ลองไปทางลงก่อน ถ้าลงไม่ไหวก็ลองขวา ถ้าทั้งสองทางไม่ไหวก็บอกว่าไม่ถูกต้อง", "How to play: try down first; if that fails try right; if both fail, the answer is no.")),
        element("p", "pp-line", t("ระหว่างทางนับจำนวน ( ลบ ) ถ้าเป็นลบให้เลิกเส้นนั้นทันที ถ้าถึงปลายทางแล้วยอดเป็น 0 ก็ถูก", "Count '(' minus ')' along the way. If it goes negative, abandon that path. If it reaches 0 at the end, it is valid.")),
        element("p", "pp-line", t("ถ้าเคยลองจุดนั้นแล้วด้วยเงื่อนไขเดียวกัน ข้ามไปเพื่อไม่ให้ลองซ้ำ", "If that spot and condition were already tried, skip it so you do not try the same thing twice.")),
        element("p", "pp-line", t("ทุกขั้นจะแสดงเส้นที่กำลังเดิน ยอดที่ต้องติดตาม และบันทึกสิ่งที่ลอง/ตัด", "Each step shows the current path, the balance to watch, and what was tried or cut.")),
      );
      math.textContent = t(`เริ่มที่ 0\nยอดสูงสุดที่ต้องใช้ ${built.maxBal}\nจำนวนช่องในเส้นทาง ${built.pathLength}`, `Start at 0\nMaximum balance needed: ${built.maxBal}\nCells in the path: ${built.pathLength}`);
      ideas.replaceChildren(
        element("li", "", t("ตรวจว่าเส้นทางใช้จำนวนตัวอักษรเป็นคู่ ช่องเริ่มต้อง ( และช่องส่งท้ายต้อง )", "Check that the path length is even, the start is (, and the end is )")),
        element("li", "", t("ลองลงก่อน แล้วขวา; ถ้าไม่ทางไหนใช้ได้ก็สรุปว่าไม่ถูกต้อง", "Try down first, then right; if no direction works, the answer is no.")),
        element("li", "", t("บันทึกจุดที่ลองแล้วเพื่อไม่ให้ลองซ้ำ; ตัดเมื่อยอดติดลบหรือเหลือไม่พอ", "Remember tried spots to avoid repeats; cut when the balance goes negative or steps run out.")),
      );
      stats.replaceChildren(
        stat(t("แถว", "Rows"), String(built.rows)),
        stat(t("คอลัมน์", "Columns"), String(built.cols)),
        stat(t("ความยาวเส้นทาง", "Path length"), String(built.pathLength)),
        stat(t("ยอดสูงสุด", "Max balance"), String(built.maxBal)),
      );
      return;
    }

    if (step.type === "precheck") {
      kicker.textContent = t("ตรวจก่อนเริ่ม", "Before starting");
      title.textContent = t("ตรวจเงื่อนไขก่อนเดิน", "Check conditions before walking");
      const failed = [];
      if (!step.prechecks.parity) failed.push(t("ความยาวเส้นทางต้องเป็นเลขคู่", "the path length must be even"));
      if (!step.prechecks.start) failed.push(t("ช่องเริ่มต้องเป็น (", "the start cell must be ("));
      if (!step.prechecks.end) failed.push(t("ช่องส่งท้ายต้องเป็น )", "the end cell must be )"));
      body.replaceChildren(
        element("p", "pp-line", t(`เส้นทางใช้ ${built.rows} + ${built.cols} − 1 = ${built.pathLength} ช่อง · ช่องเริ่ม "${built.grid[0][0]}" · ช่องส่งท้าย "${built.grid[built.rows - 1][built.cols - 1]}"`, `The path uses ${built.rows} + ${built.cols} − 1 = ${built.pathLength} cells · start "${built.grid[0][0]}" · end "${built.grid[built.rows - 1][built.cols - 1]}"`)),
        element("p", "pp-line", t(`ไม่ผ่าน: ${failed.join(" · ")} · จึงหยุดก่อนเดิน`, `Not met: ${failed.join(" · ")} · so we stop before walking`)),
      );
      math.textContent = t("ความยาวต้องเป็นคู่ · เริ่มต้อง ( · ส่งท้ายต้อง )", "Length even · start ( · end )");
      ideas.replaceChildren(
        element("li", "", t("เส้นทางที่ใช้จำนวนตัวอักษรเป็นคู่จึงจะวนกลับมาเป็น 0 ได้", "The path length must be even to return to 0.")),
        element("li", "", t("ช่องเริ่มต้อง ( และช่องส่งท้ายต้อง ) ไม่งั้นไม่มีเส้นทางที่ถูก", "Start must be ( and end must be ) for any valid path.")),
        element("li", "", t("ถ้าไม่ผ่านข้อใดข้อหนึ่ง ขอยกเลิกการเดินเลย", "If any check fails, skip the walk.")),
      );
      const failedLabel = step.reason === "parity"
        ? t("ความยาวไม่เป็นคู่", "Length is not even")
        : step.reason === "start"
          ? t("ช่องเริ่มไม่ใช่ (", "Start is not (")
          : t("ช่องส่งท้ายไม่ใช่ )", "End is not )");
      stats.replaceChildren(
        stat(t("แถว", "Rows"), String(built.rows)),
        stat(t("คอลัมน์", "Columns"), String(built.cols)),
        stat(t("ความยาว", "Length"), String(built.pathLength)),
        stat(t("ไม่ผ่าน", "Failed"), failedLabel),
      );
      return;
    }

    if (step.type === "enter") {
      kicker.textContent = t(`ขั้น ${step.index} / ${totalEvents}`, `Step ${step.index} / ${totalEvents}`);
      const phaseTitle =
        step.phase === "prune"
          ? t(`ตัดที่ (${step.row}, ${step.col})`, `Cut at (${step.row}, ${step.col})`)
          : step.phase === "end"
            ? t(`ถึงปลายทาง (${step.row}, ${step.col})`, `Reached the end (${step.row}, ${step.col})`)
            : step.phase === "visited"
              ? t(`เคยไปที่ (${step.row}, ${step.col}) แล้ว`, `Already tried (${step.row}, ${step.col})`)
              : t(`ช่อง (${step.row}, ${step.col})`, `Cell (${step.row}, ${step.col})`);
      title.textContent = phaseTitle;
      const phaseLabel =
        step.phase === "prune"
          ? step.reason === "negative"
            ? "ตัด (ติดลบ)"
            : "ตัด (เหลือไม่พอ)"
          : step.phase === "end"
            ? step.ok
              ? "ถึงปลายทาง (0)"
              : "ถึงปลายทาง (ไม่ 0)"
            : step.phase === "visited"
              ? "เคยไปแล้ว"
              : "เริ่มสำรวจ";
      const phaseDetail =
        step.phase === "prune"
          ? step.reason === "negative"
            ? t(`ยอด ${step.bal} ติดลบ · เลิกเส้นนี้ทันที`, `Balance ${step.bal} is negative · abandon this path`)
            : t(`ยอด ${step.bal} แต่เหลือแค่ ${step.remaining} ช่อง · เลิกเส้นนี้ทันที`, `Balance ${step.bal} but only ${step.remaining} cells left · abandon this path`)
          : step.phase === "end"
            ? t(`ถึงปลายทาง ยอด ${step.bal} · ${step.ok ? "ใช่" : "ไม่ใช่"}`, `Reached the end with balance ${step.bal} · ${step.ok ? "yes" : "no"}`)
            : step.phase === "visited"
              ? t(`ช่อง (${step.row}, ${step.col}) ยอด ${step.bal} เคยไปแล้ว · ข้าม`, `Spot (${step.row}, ${step.col}) with balance ${step.bal} was already tried · skip`)
              : t("บันทึกจุดนี้แล้วลองลงก่อน แล้วขวา", "Mark this spot, then try down first, then right");
      body.replaceChildren(
        element("p", "pp-line", t(`ช่อง (${step.row}, ${step.col}) เป็น "${step.char}" · ยอดก่อน ${step.balBefore} ${step.char === "(" ? "+1" : "−1"} = ${step.bal}`, `Cell (${step.row}, ${step.col}) is "${step.char}" · balance ${step.balBefore} ${step.char === "(" ? "+1" : "−1"} = ${step.bal}`)),
        element("p", "pp-line", t(`เหลืออีก ${step.remaining} ช่องถึงปลายทาง`, `${step.remaining} cells left to the end`)),
        element("p", "pp-line", phaseDetail),
        element("p", "pp-line", t(`เส้นที่กำลังอยู่: ${stackText(step.stack)}`, `Current path: ${stackText(step.stack)}`)),
      );
      math.textContent = t(`ยอด ${step.balBefore} ${step.char === "(" ? "+1" : "−1"} = ${step.bal}\nเหลือ ${step.remaining}\n${phaseLabel}`, `Balance ${step.balBefore} ${step.char === "(" ? "+1" : "−1"} = ${step.bal}\n${step.remaining} left\n${phaseLabel}`);
      ideas.replaceChildren(
        element("li", "", t("อ่านตัวอักษรในช่องนี้ก่อน", "Read the cell character first.")),
        element("li", "", t("ถ้าไม่ผ่านเงื่อนไขให้เลิกเส้นนี้ทันที", "If a check fails, abandon this path.")),
        element("li", "", t("ถ้าเป็นจุดใหม่ให้บันทึกแล้วลองลงก่อน", "For a new spot, mark it and try down first.")),
      );
      stats.replaceChildren(
        stat(t("ยอดก่อน", "Before"), String(step.balBefore)),
        stat(t("ยอดหลัง", "After"), String(step.bal)),
        stat(t("เหลือช่อง", "Cells left"), String(step.remaining)),
        stat(t("จุดที่ลองแล้ว", "Tried spots"), String(step.visitedCount)),
      );
      return;
    }

    if (step.type === "move") {
      kicker.textContent = t(`ขั้น ${step.index} / ${totalEvents}`, `Step ${step.index} / ${totalEvents}`);
      const dir = directionText(step.direction);
      title.textContent = t(`ลอง${dir} จาก (${step.row}, ${step.col})`, `Try ${dir} from (${step.row}, ${step.col})`);
      const target = step.target;
      body.replaceChildren(
        element("p", "pp-line", t(`ลองไป ${dir} ช่อง (${target.row}, ${target.col}) ซึ่งเป็น "${built.grid[target.row][target.col]}" · ยอดคง ${step.bal}`, `Try ${dir} to cell (${target.row}, ${target.col}), which is "${built.grid[target.row][target.col]}", keeping balance ${step.bal}`)),
        element("p", "pp-line", t(`เส้นที่กำลังอยู่: ${stackText(step.stack)}`, `Current path: ${stackText(step.stack)}`)),
      );
      math.textContent = t(`${dir} ไป (${target.row}, ${target.col}) · ยอด ${step.bal}\nลองทางนี้ก่อน`, `${dir} to (${target.row}, ${target.col}) · balance ${step.bal}\nTry this direction first`);
      ideas.replaceChildren(
        element("li", "", t("ลองลงก่อน ถ้าลงไม่ไหวจะลองขวา", "Try down first; if that fails, try right.")),
        element("li", "", t("ถ้าลงไม่สำเร็จให้กลับถอยแล้วลองทางถัดไป", "If down fails, backtrack and try the next direction.")),
        element("li", "", t("จุดที่ลองแล้วถูกบันทึกไว้เพื่อไม่ให้ลองซ้ำกับยอดเดิม", "Tried spots are remembered so the same spot/balance is not repeated.")),
      );
      stats.replaceChildren(
        stat(t("ทิศทาง", "Direction"), dir),
        stat(t("เป้าหมาย", "Target"), `(${target.row}, ${target.col})`),
        stat(t("ความลึก", "Depth"), String(step.depth)),
        stat(t("จุดที่ลองแล้ว", "Tried spots"), String(step.visitedCount)),
      );
      return;
    }

    if (step.type === "backtrack") {
      kicker.textContent = t(`ขั้น ${step.index} / ${totalEvents}`, `Step ${step.index} / ${totalEvents}`);
      const dir = directionText(step.direction);
      title.textContent = t(`กลับถอยจาก (${step.row}, ${step.col}) หลัง${dir} ล้ม`, `Backtrack from (${step.row}, ${step.col}) after ${dir} failed`);
      const target = step.direction === "down" ? { row: step.row + 1, col: step.col } : { row: step.row, col: step.col + 1 };
      const tryRight = step.direction === "down" && step.col + 1 < built.cols;
      body.replaceChildren(
        element("p", "pp-line", t(`ทาง${dir} ไม่ไหว`, `${dir} failed`)),
        element("p", "pp-line", t(tryRight ? "ลองคู่ขวาใหม่" : "ไม่มีทางถัดไป ให้คืนกลับไปช่องก่อนหน้า", tryRight ? "try right again" : "no next direction, return to the previous cell")),
        element("p", "pp-line", t(`เส้นที่กำลังอยู่: ${stackText(step.stack)}`, `Current path: ${stackText(step.stack)}`)),
      );
      math.textContent = t(`ไม่ไหว\n${tryRight ? "ลองคู่ขวา" : "คืนกลับไปช่องก่อนหน้า"}`, `Failed\n${tryRight ? "try right" : "return to the previous cell"}`);
      ideas.replaceChildren(
        element("li", "", t("กลับถอยหมายถึงปล่อยทางล่าสุดแล้วลองทางอื่น", "Backtrack means undo the latest choice and try another way.")),
        element("li", "", t("จุดที่ลองแล้วช่วยไม่ให้สำรวจซ้ำ", "Tried spots help avoid re-exploring the same place.")),
        element("li", "", t("ถ้าทั้งลงและขวาไม่ไหว ให้คืนกลับไปช่องก่อนหน้า", "If both down and right fail, return to the previous cell.")),
      );
      stats.replaceChildren(
        stat(t("ทิศทาง", "Direction"), dir),
        stat(t("ผล", "Result"), t("ไม่ไหว", "Failed")),
        stat(t("ความลึก", "Depth"), String(step.depth)),
        stat(t("จุดที่ลองแล้ว", "Tried spots"), String(step.visitedCount)),
      );
      return;
    }

    if (step.type === "return-true") {
      kicker.textContent = t(`ขั้น ${step.index} / ${totalEvents}`, `Step ${step.index} / ${totalEvents}`);
      title.textContent = t(`พบเส้นทางที่ใช้ได้ที่ (${step.row}, ${step.col})`, `Found a valid path at (${step.row}, ${step.col})`);
      body.replaceChildren(
        element("p", "pp-line", t("มีเส้นทางที่ใช้ได้ · ส่งข่าวใช่กลับไป", "A valid path was found · send the good news back up.")),
        element("p", "pp-line", t(`เส้น: ${pathText(step.successfulPath)}`, `Path: ${pathText(step.successfulPath)}`)),
        element("p", "pp-line", t(`ยอดสุดท้าย ${step.successfulPath.at(-1).bal} (ต้องเป็น 0) · ความยาว ${step.successfulPath.length}`, `Final balance ${step.successfulPath.at(-1).bal} (must be 0) · length ${step.successfulPath.length}`)),
      );
      math.textContent = t(`เจอเส้นทาง\nความยาว ${step.successfulPath.length} · ยอดสุดท้าย 0`, `Found a path\nlength ${step.successfulPath.length} · final balance 0`);
      ideas.replaceChildren(
        element("li", "", t("เจอเส้นทางที่ใช้ได้ต้องบอกกลับไปทันที ไม่ต้องลองอื่น", "Once a valid path is found, report it immediately; no need to try others.")),
        element("li", "", t("จุดตามเส้นยังถูกบันทึกไว้", "The spots along the path remain marked.")),
        element("li", "", t("คำตอบคือ Valid เพราะมีเส้นทางอย่างน้อยหนึ่งเส้นทาง", "The answer is Valid because at least one path works.")),
      );
      stats.replaceChildren(
        stat(t("ความยาวสาย", "Path length"), String(step.successfulPath.length)),
        stat(t("ยอดสุดท้าย", "Final balance"), String(step.successfulPath.at(-1).bal)),
        stat(t("จุดที่ลองแล้ว", "Tried spots"), String(step.visitedCount)),
        stat(t("ความลึก", "Depth"), String(step.depth)),
      );
      return;
    }

    if (step.type === "return-false") {
      kicker.textContent = t(`ขั้น ${step.index} / ${totalEvents}`, `Step ${step.index} / ${totalEvents}`);
      title.textContent = t(`ทางนี้ไม่ไหวที่ (${step.row}, ${step.col})`, `This path fails at (${step.row}, ${step.col})`);
      body.replaceChildren(
        element("p", "pp-line", t("ทั้งลงและขวาไม่ไหว หรือช่องนี้ไม่มีทิศทางเหลือ", "Both down and right failed, or this cell has no remaining direction.")),
        element("p", "pp-line", t("ส่งว่าไม่ใช่กลับไปช่องก่อนหน้า", "Send \"no\" back to the previous cell.")),
        element("p", "pp-line", t(`เส้นที่กำลังอยู่: ${stackText(step.stack)}`, `Current path: ${stackText(step.stack)}`)),
      );
      math.textContent = t(`ไม่ไหว\nความลึก ${step.depth}`, `Failed\ndepth ${step.depth}`);
      ideas.replaceChildren(
        element("li", "", t("เส้นทางนี้ไม่มีทางที่ถูกต้อง", "This path has no valid way through.")),
        element("li", "", t("ช่องก่อนหน้าจะลองทางอื่น", "The previous cell will try another way.")),
        element("li", "", t("ถ้าทุกเส้นทางไม่ไหว สรุปว่าไม่ถูกต้อง", "If every path fails, the answer is no.")),
      );
      stats.replaceChildren(
        stat(t("ความลึก", "Depth"), String(step.depth)),
        stat(t("จุดที่ลองแล้ว", "Tried spots"), String(step.visitedCount)),
        stat(t("ตัดลบ", "Cut negative"), String(step.prunedNegative)),
        stat(t("ตัดสูง", "Cut too high"), String(step.prunedHigh)),
      );
      return;
    }

    // done
    kicker.textContent = t("สรุป", "Summary");
    title.textContent = built.answer
      ? t("Valid: มีเส้นทางที่ถูกต้อง", "Valid: a valid path exists")
      : t("Invalid: ไม่มีเส้นทางที่ถูกต้อง", "Invalid: no valid path exists");
    const failedChecks = [];
    if (!step.prechecks.parity) failedChecks.push(t("ความยาวเส้นทางต้องเป็นเลขคู่", "the path length must be even"));
    if (!step.prechecks.start) failedChecks.push(t("ช่องเริ่มต้องเป็น (", "the start cell must be ("));
    if (!step.prechecks.end) failedChecks.push(t("ช่องส่งท้ายต้องเป็น )", "the end cell must be )"));
    const reasonText = step.lastFailed?.reason === "negative"
      ? t("ติดลบ", "negative balance")
      : step.lastFailed?.reason === "tooHigh"
        ? t("เหลือไม่พอ", "not enough steps left")
        : step.lastFailed?.reason === "end"
          ? t("ถึงปลายทางแต่ยอดไม่ 0", "reached the end with a non-zero balance")
          : t("เคยไปแล้ว", "already tried");
    const lines = [];
    if (built.answer) {
      lines.push(element("p", "pp-line", t(`พบเส้นทาง ${step.successfulPath.length} ช่อง: ${pathText(step.successfulPath)}`, `Found a path of ${step.successfulPath.length} cells: ${pathText(step.successfulPath)}`)));
      lines.push(element("p", "pp-line", t("ยอดไม่เคยติดลบ และยอดสุดท้ายเป็น 0 ดังนั้นสตริงถูกต้อง", "The balance never went negative and ended at 0, so the string is valid.")));
    } else if (failedChecks.length > 0) {
      lines.push(element("p", "pp-line", t(`ตรวจก่อนไม่ผ่าน: ${failedChecks.join(" · ")} · จึงหยุดก่อนเดิน`, `Precheck failed: ${failedChecks.join(" · ")} · so we stopped before walking`)));
    } else {
      lines.push(element("p", "pp-line", t("ไม่มีเส้นทางไหนถึงปลายทางด้วยยอด 0", "No path reached the end with balance 0.")));
      if (step.lastFailed) {
        lines.push(element("p", "pp-line", t(`จุดที่ตัดล่าสุด: ช่อง (${step.lastFailed.row}, ${step.lastFailed.col}) · ยอด ${step.lastFailed.bal} (${reasonText}) · เส้น: ${stackText(step.lastFailed.stack)}`, `Last cut: cell (${step.lastFailed.row}, ${step.lastFailed.col}) · balance ${step.lastFailed.bal} (${reasonText}) · path: ${stackText(step.lastFailed.stack)}`)));
      }
    }
    lines.push(element("p", "pp-line", t(`ลอง ${built.visitedCount} จุด · ตัด ${built.prunedNegative} จุดที่ติดลบ · ${built.prunedHigh} จุดที่เหลือไม่พอ · เจอซ้ำ ${built.visitedHits} ครั้ง`, `Tried ${built.visitedCount} spots · cut ${built.prunedNegative} negative · ${built.prunedHigh} not enough · repeated ${built.visitedHits} times`)));
    body.replaceChildren(...lines);
    math.textContent = built.answer
      ? `คำตอบ: ใช่\nความยาว ${step.successfulPath.length}\nยอดสุดท้าย 0`
      : `คำตอบ: ไม่ใช่\n${step.lastFailed ? `จุดตัดล่าสุด: (${step.lastFailed.row}, ${step.lastFailed.col}) ยอด ${step.lastFailed.bal} (${reasonText})` : "ตรวจก่อนไม่ผ่าน"}`;
    ideas.replaceChildren(
      element("li", "", t("ดูว่ามีเส้นทางที่ยอด 0 หรือไม่", "Check whether any path ends at balance 0.")),
      element("li", "", t(built.answer ? "มี 0 → ถูกต้อง" : "ไม่มี 0 (หรือตรวจก่อนไม่ผ่าน) → ไม่ถูกต้อง", built.answer ? "0 present → correct" : "no 0 (or an early check failure) → incorrect")),
      element("li", "", t("จุดที่ลองและจุดที่ตัดช่วยตัดเส้นที่ไม่ไปไหน", "Tried and cut spots remove paths that cannot lead anywhere.")),
    );
    stats.replaceChildren(
      stat(t("คำตอบ", "Answer"), built.answer ? "Valid" : "Invalid"),
      stat(t("ความยาวสาย", "Path length"), built.answer ? String(step.successfulPath.length) : "0"),
      stat(t("จุดที่ลองแล้ว", "Tried spots"), String(step.visitedCount)),
      stat(t("ตัดทั้งหมด", "Cut total"), String(built.prunedNegative + built.prunedHigh)),
    );
  }

  function renderLog(step) {
    const totalEvents = eventTotal();
    logCount.textContent = `${step.type === "intro" ? 0 : step.type === "done" ? totalEvents : step.index} / ${totalEvents}`;
    logList.replaceChildren();
    if (step.type === "intro") {
      logList.append(element("p", "pp-log-empty", t("กดขั้นถัดไปเพื่อเริ่มบันทึก", "Press Next step to start the log.")));
      return;
    }
    const builtLog = built.steps.slice(1, -1);
    builtLog.forEach((event) => {
      if (step.type !== "done" && event.index > step.index) return;
      const isCurrent = step.type !== "done" && event.index === step.index;
      const row = element("div", `pp-log-row${isCurrent ? " is-current" : ""}`);
      let cellLabel = "";
      let char = "";
      let before = "";
      let after = "";
      let result = "";
      if (event.type === "enter") {
        cellLabel = `ช่อง (${event.row}, ${event.col})`;
        char = event.char;
        before = String(event.balBefore);
        after = String(event.bal);
        result =
          event.phase === "mark"
            ? "เริ่ม"
            : event.phase === "prune"
              ? `ตัด (${reasonText(event.reason)})`
              : event.phase === "end"
                ? event.ok
                  ? "ถึงปลายทาง (0)"
                  : "ถึงปลายทาง (ไม่ 0)"
                : "เคยไปแล้ว";
      } else if (event.type === "move") {
        cellLabel = `ลอง${directionText(event.direction)} → (${event.target.row}, ${event.target.col})`;
        char = built.grid[event.target.row][event.target.col];
        before = String(event.bal);
        after = "…";
        result = "ลอง";
      } else if (event.type === "backtrack") {
        cellLabel = `กลับถอย (${directionText(event.direction)})`;
        before = String(event.bal);
        after = "ไม่ไหว";
        result = "กลับถอย";
      } else if (event.type === "return-true") {
        cellLabel = "พบทาง";
        before = String(event.bal);
        after = "ใช่";
        result = "พบทาง";
      } else if (event.type === "return-false") {
        cellLabel = "ไม่ไหว";
        before = String(event.bal);
        after = "ไม่ใช่";
        result = "ไม่ไหว";
      }
      row.append(
        element("span", "pp-log-key", String(event.index)),
        element("span", "pp-log-cell", cellLabel),
        element("span", "pp-log-char", char),
        element("span", "pp-log-before", before),
        element("span", "pp-log-after", `${after} · ${result}`),
      );
      logList.append(row);
    });
    if (step.type === "done") {
      const summary = element("div", `pp-log-row is-current${built.answer ? " is-summary" : " is-invalid-summary"}`);
      summary.append(
        element("span", "pp-log-key", "→"),
        element("span", "pp-log-cell", t("ปลายทาง", "End")),
        element("span", "pp-log-char", ""),
        element("span", "pp-log-before", ""),
        element("span", "pp-log-after", `${built.answer ? "Valid" : "Invalid"} · ${built.visitedCount} จุดที่ลอง`),
      );
      logList.append(summary);
    }
  }

  function updateButtons() {
    const final = stepIndex === built.steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = final;
    resultButton.disabled = final;
    autoButton.disabled = final;
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    if (autoTimer) autoButton.dataset.active = "true";
    else delete autoButton.dataset.active;
  }

  function scrollLogToCurrent() {
    const currentRow = logList.querySelector(".is-current");
    if (!currentRow) return;
    const rowRect = currentRow.getBoundingClientRect();
    const listRect = logList.getBoundingClientRect();
    const delta = rowRect.top - listRect.top - (listRect.clientHeight - rowRect.height) / 2;
    if (Math.abs(delta) > 2) logList.scrollTop += delta;
  }
}