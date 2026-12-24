import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  gridDimensionsControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";
import {
  MAX_COLS,
  MAX_ROWS,
  MIN_COLS,
  MIN_ROWS,
  analyzeGrid,
  applyFlips,
  createPuzzle,
  traceCandidate,
} from "./minimum-flips-core.js?v=3";

const MAX_PICK_FLIPS = 6;

function cellKey(row, col) {
  return `${row}:${col}`;
}

function stat(label, value) {
  const wrap = element("div", "mf-stat");
  wrap.append(element("span", "mf-stat-label", label), element("strong", "", value));
  return wrap;
}

function legendRow(symbol, label, className) {
  const row = element("div", "mf-legend-row");
  row.append(element("span", `mf-swatch ${className}`, symbol), element("span", "", label));
  return row;
}

function renderBoard(container, grid, options = {}) {
  const { chosen = null, fail = null, cross = null, solved = false, firstRow = false } = options;
  container.style.setProperty("--mf-cols", String(grid[0].length));
  const cells = [];
  for (let row = 0; row < grid.length; row += 1) {
    for (let col = 0; col < grid[row].length; col += 1) {
      const key = cellKey(row, col);
      const classes = ["mf-cell"];
      if (solved) classes.push("is-solved");
      else if (grid[row][col] === 1) classes.push("is-one");
      else classes.push("is-zero");
      if (firstRow && row === 0) classes.push("is-first-row");
      if (chosen?.has(key)) classes.push("is-chosen");
      if (fail?.has(key)) classes.push("is-fail");
      if (cross?.has(key)) classes.push("is-cross");
      cells.push(
        element(
          "div",
          classes.join(" "),
          String(grid[row][col]),
        ),
      );
      cells.at(-1).setAttribute("role", "img");
      cells.at(-1).setAttribute(
        "aria-label",
        t(
          `แถว ${row + 1} คอลัมน์ ${col + 1}: ${grid[row][col] === 1 ? "1" : "0"}`,
          `Row ${row + 1}, column ${col + 1}: ${grid[row][col]}`,
        ),
      );
    }
  }
  container.replaceChildren(...cells);
}

function renderTrail(container, flips, currentIndex = -1) {
  if (!flips || flips.length === 0) {
    container.replaceChildren();
    return;
  }
  const chips = flips.map((flip, index) => {
    const chip = element(
      "span",
      `mf-chip${index === currentIndex ? " is-current" : index < currentIndex ? " is-past" : ""}`,
      t(`(${flip.row + 1}, ${flip.col + 1})`, `(${flip.row + 1}, ${flip.col + 1})`),
    );
    chip.setAttribute(
      "aria-label",
      t(`พลิกครั้งที่ ${index + 1}: แถว ${flip.row + 1} คอลัมน์ ${flip.col + 1}`,
        `Flip ${index + 1}: row ${flip.row + 1}, column ${flip.col + 1}`),
    );
    return chip;
  });
  container.replaceChildren(...chips);
}

function renderBars(container, analysis) {
  const maxCount = Math.max(...analysis.candidates.map((candidate) => candidate.count), 1);
  const rows = analysis.candidates.map((candidate, index) => {
    const isBest = candidate.valid && candidate.count === analysis.best?.count;
    const row = element("div", `mf-bar-row${isBest ? " is-best" : ""}${candidate.valid ? "" : " is-invalid"}`);
    const label = element(
      "span",
      "mf-bar-label",
      `${index + 1} ${candidate.maskBits.map((bit) => (bit ? "1" : "0")).join("")}`,
    );
    label.setAttribute(
      "aria-label",
      t(
        `ตัวเลือก ${index + 1} บิต ${candidate.maskBits.map((bit) => (bit ? "1" : "0")).join("")} ${candidate.valid ? `${candidate.count} ครั้ง` : "ไม่สำเร็จ"}`,
        `Option ${index + 1} bits ${candidate.maskBits.map((bit) => (bit ? "1" : "0")).join("")} ${candidate.valid ? `${candidate.count} flips` : "invalid"}`,
      ),
    );
    const track = element("span", "mf-bar-track");
    const fill = element("span", "mf-bar-fill");
    fill.style.width = `${candidate.valid ? Math.max(8, (candidate.count / maxCount) * 100) : 100}%`;
    track.append(fill);
    const value = element(
      "span",
      "mf-bar-value",
      candidate.valid ? String(candidate.count) : "—",
    );
    row.append(label, track, value);
    return row;
  });
  container.replaceChildren(...rows);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t(
      "พลิกให้เป็นศูนย์",
      "Minimum Number of Flips to Convert Binary Matrix to Zero Matrix",
    ),
    description: t(
      "พลิกช่องหนึ่งครั้งจะสลับช่องนั้นและเพื่อนบ้าน 4 ช่อง ให้หาวิธีทำให้ทุกช่องเป็น 0 ด้วยจำนวนครั้งที่น้อยที่สุด",
      "One flip toggles a cell and its four neighbors. Find the shortest sequence that turns the whole matrix to zero.",
    ),
  });

  let rows = 3;
  let cols = 3;
  let grid = createPuzzle(rows, cols, Math.random, MAX_PICK_FLIPS);
  let analysis = analyzeGrid(grid);
  let steps = buildSteps();
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;

  const visual = element("div", "mf-visual");
  const boardStage = element("div", "mf-stage");
  const boardGrid = element("div", "mf-board");
  const boardCaption = element("p", "mf-caption", "");
  boardStage.append(boardGrid, boardCaption);
  const barsPanel = element("div", "mf-bars-panel");
  const barsCaption = element("p", "mf-caption", "");
  const barsBox = element("div", "mf-bars");
  barsPanel.append(barsCaption, barsBox);
  visual.append(boardStage, barsPanel);

  const stepCard = element("section", "mf-step-card");
  const kicker = element("p", "mf-kicker", "");
  const title = element("h3", "", "");
  const body = element("p", "", "");
  const math = element("div", "mf-math", "");
  const stats = element("div", "mf-stats", "");
  const trail = element("div", "mf-trail", "");
  stepCard.append(kicker, title, body, math, stats, trail);

  const workspace = element("div", "mf-workspace");
  workspace.append(visual, stepCard);
  shell.board.append(workspace);

  const guide = sidePanel(
    shell.sidebar,
    t("วิธีทำ", "How to solve"),
    t("เริ่มจากแถวบน แล้วคำนวณทีละแถว", "Start with the top row, then compute the rest"),
    t(
      "การพลิกหนึ่งครั้งจะเปลี่ยนช่องที่เลือกและช่องข้าง 4 ช่อง (0 ↔ 1) เป้าหมายคือทำให้ทุกช่องเป็น 0 ด้วยจำนวนครั้งที่น้อยที่สุด",
      "One flip changes the chosen cell and its four neighbors (0 ↔ 1). The goal is all zeros in as few moves as possible.",
    ),
  );
  guide.append(
    legendRow("1", t("ช่อง 1 ที่ยังต้องเปลี่ยน", "a cell that is still 1"), "is-one"),
    legendRow("0", t("ช่อง 0 ของกระดาน", "a 0 cell in the board"), "is-zero"),
    legendRow("◫", t("ช่องที่ถูกพลิกในขั้นนี้", "cells toggled by the current flip"), "is-cross"),
    legendRow("◪", t("ช่องที่เหลือ 1 หลังพลิกครบแล้ว", "cells still 1 after a candidate finishes"), "is-fail"),
    legendRow("◩", t("ช่องแถวบนตามที่เลือก", "top-row cells in the chosen mask"), "is-chosen"),
  );
  guide.append(
    element(
      "p",
      "module-side-description",
      t(
        `แต่ละช่องในแถวบนมี 2 ทาง (พลิกหรือไม่พลิก) และมี ${cols} ช่อง ดังนั้นมี ${2 ** cols} กรณี เลือกการพลิกแถวบนแล้ว ถ้าแถวบนยังเหลือ 1 ช่องนั้นต้องพลิกช่องข้างล่างเพื่อแก้ จากนั้นแถวถัดไปก็ถูกกำหนดตามลักษณะเดียวกัน ลองทุกกรณีและเลือกกรณีที่ใช้พลิกน้อยที่สุดที่ทำให้ทุกช่องเป็น 0`,
        `Each top-row cell has 2 choices (flip or not), and there are ${cols} cells, so there are ${2 ** cols} cases. After choosing the top row, any remaining 1 must be cleared by flipping the cell below; the next row then follows the same way. Try every case and keep the shortest one that reaches all zeros.`,
      ),
    ),
  );

  const settings = gridDimensionsControl(shell.sidebar, {
    rows,
    cols,
    minRows: MIN_ROWS,
    maxRows: MAX_ROWS,
    minCols: MIN_COLS,
    maxCols: MAX_COLS,
    onApply: (nextRows, nextCols) => {
      setProblem(createPuzzle(nextRows, nextCols, Math.random, MAX_PICK_FLIPS), nextRows, nextCols);
    },
  });
  settings.querySelectorAll('input[type="number"]').forEach((input) => {
    input.addEventListener("input", () => {
      input.setCustomValidity("");
      if (!input.reportValidity()) {
        setStatus(shell, t("ตรวจสอบค่าขนาดอีกครั้ง", "Check the board size."), "error");
      }
    });
  });
  settings.append(
    element(
      "p",
      "module-side-description setting-range",
      t(
        "แถว 2–10 · คอลัมน์ 2–6 — คอลัมน์มากขึ้นจะทำให้มีกรณีให้ลองเพิ่มขึ้น",
        "Rows 2–10 · columns 2–6 — more columns means more cases to try",
      ),
    ),
  );

  comparePanel(
    shell.sidebar,
    t("เปรียบเทียบ", "Compare"),
    t("วิธีแก้", "Approaches"),
    t(
      "ทั้งสองวิธีหาจำนวนครั้งต่ำสุด แต่วิธีแรกเห็นภาพชัดและเร็วกว่าในกระดานขนาดนี้",
      "Both find the minimum, but the first is easier to follow and faster for these board sizes.",
    ),
    [
      [
        t("ลองแถวบน (วิธีเร็ว)", "Try the top row (fast)"),
        `O(2^${cols} × ${rows} × ${cols})`,
        t(`ลอง ${2 ** cols} กรณี แล้วคำนวณทีละแถว`, `Try ${2 ** cols} cases, then compute row by row`),
      ],
      [
        t("BFS ค้นทุกสถานะ", "BFS over every state"),
        `O(2^(${rows}×${cols}) × ${rows}×${cols})`,
        t("ค้นสถานะของกระดานทุกแบบตามระยะทางที่สั้นที่สุด", "Explores every board state in order of distance"),
      ],
    ],
  );

  const answer = answerPanel(shell, {
    title: t("จำนวนครั้งที่พลิก", "Minimum number of flips"),
    label: t("ตอบจำนวนครั้งที่น้อยที่สุด", "Enter the minimum number of flips"),
    validate(value) {
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0) {
        return { ok: false, message: t("ใส่จำนวนเต็มไม่ติดลบ", "Enter a non-negative whole number") };
      }
      if (parsed !== analysis.best.count) {
        return {
          ok: false,
          message: t(`ยังไม่ถูก — คำตอบคือ ${analysis.best.count}`, `Not yet — the answer is ${analysis.best.count}`),
        };
      }
      return {
        ok: true,
        message: t(`ถูกต้อง! คำตอบคือ ${analysis.best.count} ครั้ง`, `Correct! The answer is ${analysis.best.count} flips`),
      };
    },
  });

  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    () => previousStep(),
    "button-outline",
  );
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    newRound,
    "button-outline",
  );
  shell.actions.append(
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomButton,
  );

  function buildSteps() {
    const steps = [{ kind: "intro" }, { kind: "idea" }];
    // Show the reasoning for one alternative and the winning choice in detail.
    // The comparison still includes every possible top-row choice.
    const alternative = analysis.candidates.find((candidate) => !candidate.valid)
      ?? analysis.candidates.find((candidate) => candidate !== analysis.best);
    for (const candidate of [alternative, analysis.best].filter(Boolean)) {
      const trace = traceCandidate(grid, candidate);
      for (const row of trace) steps.push({ kind: "trial-row", candidate, ...row });
      steps.push({ kind: "trial-check", candidate, trace });
    }
    steps.push({ kind: "compare", best: analysis.best });
    for (const [index, flip] of analysis.best.flips.entries()) {
      steps.push({
        kind: "replay",
        flip,
        index,
        total: analysis.best.flips.length,
        before: applyFlips(grid, analysis.best.flips.slice(0, index)),
        after: applyFlips(grid, analysis.best.flips.slice(0, index + 1)),
      });
    }
    steps.push({ kind: "done", best: analysis.best });
    return steps;
  }

  function setProblem(nextGrid, nextRows = rows, nextCols = cols) {
    rows = nextRows;
    cols = nextCols;
    grid = nextGrid;
    analysis = analyzeGrid(grid);
    steps = buildSteps();
    stepIndex = 0;
    stopAuto();
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function newRound() {
    setProblem(createPuzzle(rows, cols, Math.random, MAX_PICK_FLIPS));
  }

  function restart() {
    setProblem(grid);
  }

  function nextStep() {
    stopAuto();
    if (stepIndex < steps.length - 1) {
      stepIndex += 1;
      render();
    }
  }

  function previousStep() {
    stopAuto();
    if (stepIndex > 0) {
      stepIndex -= 1;
      render();
    }
  }

  function showResult() {
    stopAuto();
    if (stepIndex !== steps.length - 1) {
      stepIndex = steps.length - 1;
      render();
    }
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    auto = true;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      render();
    }, steps.length > 40 ? 600 : 900);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    auto = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function ones(grid) {
    return grid.flat().filter((value) => value === 1).length;
  }

  function crossCells(flip) {
    const cells = new Set();
    for (const [row, col] of [
      [flip.row, flip.col],
      [flip.row - 1, flip.col],
      [flip.row + 1, flip.col],
      [flip.row, flip.col - 1],
      [flip.row, flip.col + 1],
    ]) {
      if (row >= 0 && row < rows && col >= 0 && col < cols) cells.add(cellKey(row, col));
    }
    return cells;
  }

  function renderStepCopy(step) {
    visual.querySelector(".mf-replay")?.remove();
    if (step.kind !== "compare") barsBox.replaceChildren();
    if (step.kind === "intro") {
      kicker.textContent = t(
        `ขั้น ${stepIndex + 1} / ${steps.length}`,
        `Step ${stepIndex + 1} / ${steps.length}`,
      );
      title.textContent = t(
        "อ่านกระดานก่อน: 1 = ยังต้องเปลี่ยน, 0 = เรียบร้อย",
        "First, read the board: 1 = still needs changing, 0 = done",
      );
      body.textContent = t(
        `การพลิกหนึ่งครั้งจะเปลี่ยนช่องที่เลือกและช่องข้างบน/ล่าง/ซ้าย/ขวา (0 ↔ 1) เป้าหมายคือทำให้ทุกช่องเป็น 0 ด้วยจำนวนครั้งที่น้อยที่สุด กระดานนี้มี ${ones(grid)} ช่องที่เป็น 1`,
        `One flip changes the chosen cell and its top/bottom/left/right neighbors (0 ↔ 1). The goal is all zeros in as few moves as possible. This board has ${ones(grid)} cells equal to 1.`,
      );
      math.textContent = t(
        `${rows} × ${cols} = ${rows * cols} ช่อง`,
        `${rows} × ${cols} = ${rows * cols} cells`,
      );
      stats.replaceChildren(
        stat(t("ขนาดกระดาน", "Board size"), `${rows}×${cols}`),
        stat(t("ช่อง 1 เริ่มต้น", "Starting ones"), String(ones(grid))),
        stat(t("ช่องทั้งหมด", "Total cells"), String(rows * cols)),
      );
      trail.replaceChildren();
      renderBoard(boardGrid, grid, { firstRow: true });
      boardCaption.textContent = t("กระดานเริ่มต้น (แถวบนถูกไฮไลต์)", "Starting board (top row highlighted)");
      barsPanel.hidden = true;
      boardStage.hidden = false;
      return;
    }

    if (step.kind === "idea") {
      kicker.textContent = t(
        `ขั้น ${stepIndex + 1} / ${steps.length}`,
        `Step ${stepIndex + 1} / ${steps.length}`,
      );
      title.textContent = t(
        "หลักการ: เลือกแถวบนก่อน แถวถัดไปจึงตามมา",
        "Key idea: choose the top row first, then the rest follows",
      );
      body.textContent = t(
        `สมมติเราเลือกการพลิกแถวบนแล้ว ถ้าช่องใดในแถวบนยังเหลือ 1 จะต้องพลิกช่องข้างล่างช่องนั้นเพื่อแก้ (เราไม่ได้พลิกแถวบนเพิ่ม) เช่น ถ้าแถวบนช่องที่ 2 เป็น 1 ให้พลิกช่อง (แถว 2, คอลัมน์ 2) จากนั้นแถวที่ 2 จะถูกกำหนดตามแถวบน และทำต่อไปทีละแถว ลองได้ทุกกรณีของแถวบน: แต่ละช่องมี 2 ทาง (พลิก/ไม่พลิก) และมี ${cols} ช่อง จึงเป็น ${2 ** cols} กรณี เลือกกรณีที่ใช้พลิกน้อยที่สุดที่ทำให้ทุกช่องเป็น 0`,
        `Suppose we choose the top-row flips. Any remaining 1 in the top row must be cleared by flipping the cell below it (we are not flipping the top row again). For example, if the top row has a 1 in column 2, flip the cell at row 2, column 2. Then row 2 is determined by row 1, and so on. Try every top-row case: each cell has 2 choices and there are ${cols} cells, giving ${2 ** cols} cases. Pick the shortest one that reaches all zeros.`,
      );
      math.textContent = t(
        `${2 ** cols} กรณีของแถวบน · ขั้นต่อไปแสดงตัวอย่างทีละแถวก่อนเทียบทุกกรณี`,
        `${2 ** cols} top-row cases · Next, trace examples row by row before comparing all cases`,
      );
      stats.replaceChildren(
        stat(t("กรณีที่ต้องลอง", "Cases to try"), String(2 ** cols)),
        stat(t("แถว", "Rows"), String(rows)),
        stat(t("คอลัมน์", "Columns"), String(cols)),
      );
      trail.replaceChildren();
      renderBoard(boardGrid, grid, { firstRow: true });
      boardCaption.textContent = t("แถวบนคือส่วนที่เลือกได้ แถวถัดไปคำนวณตามมา", "The top row is the free choice; lower rows follow");
      barsPanel.hidden = true;
      boardStage.hidden = false;
      return;
    }

    if (step.kind === "trial-row" || step.kind === "trial-check") {
      const { candidate } = step;
      const option = candidate.maskBits.map(String).join("");
      const optionName = candidate === analysis.best
        ? t(`กรณีที่ดีที่สุด ${option}`, `Best case ${option}`)
        : t(`กรณีตัวอย่าง ${option}`, `Example case ${option}`);
      kicker.textContent = t(
        `ขั้น ${stepIndex + 1} / ${steps.length} · ${optionName}`,
        `Step ${stepIndex + 1} / ${steps.length} · ${optionName}`,
      );
      barsPanel.hidden = true;
      trail.replaceChildren();

      if (step.kind === "trial-check") {
        const remaining = ones(candidate.final);
        title.textContent = candidate.valid
          ? t("ตรวจแถวสุดท้าย: สำเร็จ", "Check the last row: valid")
          : t("ตรวจแถวสุดท้าย: ไม่สำเร็จ", "Check the last row: invalid");
        body.textContent = candidate.valid
          ? t(`ทุกช่องเป็น 0 แล้ว กรณีนี้ใช้ ${candidate.count} ครั้ง เก็บจำนวนนี้ไว้เพื่อเปรียบเทียบ`,
              `Every cell is now 0. This case uses ${candidate.count} flips; keep the count for comparison.`)
          : t(`แถวสุดท้ายยังเหลือ 1 จำนวน ${remaining} ช่อง ไม่มีแถวถัดไปให้พลิกเพื่อแก้ กรณีนี้จึงใช้ไม่ได้`,
              `The last row still has ${remaining} ones. There is no row below to clear them, so this case is invalid.`);
        math.textContent = t(`พลิก ${candidate.count} ครั้ง · เหลือ 1 จำนวน ${remaining} ช่อง`,
          `${candidate.count} flips · ${remaining} ones remain`);
        stats.replaceChildren(
          stat(t("จำนวนครั้ง", "Flips"), String(candidate.count)),
          stat(t("ช่อง 1 ที่เหลือ", "Remaining ones"), String(remaining)),
        );
        const fail = new Set();
        candidate.final.forEach((row, r) => row.forEach((value, c) => {
          if (value) fail.add(cellKey(r, c));
        }));
        renderBoard(boardGrid, candidate.final, { fail, solved: candidate.valid });
        boardCaption.textContent = candidate.valid
          ? t("ผลของกรณีนี้: ทุกช่องเป็น 0", "Case result: all zeros")
          : t("ช่องสีแดงคือ 1 ที่เหลือ", "Red cells are remaining ones");
        boardStage.hidden = false;
        return;
      }

      const { row, before, after, flips } = step;
      const columns = flips.map((flip) => flip.col + 1).join(", ");
      const previousOnes = row === 0 ? [] : before[row - 1]
        .map((value, col) => value ? col + 1 : null).filter(Boolean);
      title.textContent = row === 0
        ? t("เลือกช่องที่จะพลิกในแถวบน", "Choose flips in the top row")
        : t(`แถว ${row + 1}: ดูช่อง 1 ในแถว ${row}`, `Row ${row + 1}: inspect row ${row}`);
      body.textContent = row === 0
        ? t(`บิต ${option} อ่านจากซ้ายไปขวา 1 หมายถึงพลิก 0 หมายถึงข้าม ${columns ? `พลิกคอลัมน์ ${columns}` : "ไม่พลิกแถวบน"}`,
            `Read ${option} from left to right. 1 means flip, 0 means skip. ${columns ? `Flip columns ${columns}.` : "Skip all top-row flips."}`)
        : previousOnes.length
          ? t(`แถว ${row} ยังมี 1 ที่คอลัมน์ ${previousOnes.join(", ")} จึงต้องพลิกช่องตรงข้างล่างในแถว ${row + 1} คอลัมน์เดียวกัน แล้วจึงตรวจแถวต่อไป`,
              `Row ${row} still has 1s in columns ${previousOnes.join(", ")}. Flip the cells directly below them in row ${row + 1}, then inspect the next row.`)
          : t(`แถว ${row} เป็น 0 ทั้งหมดแล้ว จึงไม่ต้องพลิกแถว ${row + 1}`,
              `Row ${row} is already all zeros, so no flips are needed in row ${row + 1}.`);
      math.textContent = columns
        ? t(`พลิกแถว ${row + 1} คอลัมน์ ${columns}`, `Flip row ${row + 1}, columns ${columns}`)
        : t("ข้ามแถวนี้", "Skip this row");
      stats.replaceChildren(
        stat(t("แถวที่กำลังทำ", "Current row"), String(row + 1)),
        stat(t("พลิกในแถวนี้", "Flips in this row"), String(flips.length)),
        stat(t("ช่อง 1 หลังทำแถวนี้", "Ones after this row"), String(ones(after))),
      );
      renderTrail(trail, flips);
      visual.querySelector(".mf-replay")?.remove();
      const pair = element("div", rows * cols > 24 ? "mf-replay mf-replay--single" : "mf-replay");
      const chosen = new Set(flips.map((flip) => cellKey(flip.row, flip.col)));
      const touched = new Set(flips.flatMap((flip) => [...crossCells(flip)]));
      for (const [label, state, options] of [
        [t("ก่อนทำแถวนี้ · กรอบน้ำเงิน = ช่องที่จะพลิก", "Before · blue outline = flip here"), before, { chosen }],
        [t("หลังทำแถวนี้ · กรอบเขียว = ช่องที่ได้รับผล", "After · green outline = affected cells"), after, { cross: touched }],
      ]) {
        const panel = element("div", "mf-mini");
        const board = element("div", "mf-board");
        renderBoard(board, state, options);
        panel.append(element("p", "mf-mini-label", label), board);
        pair.append(panel);
      }
      boardStage.hidden = true;
      visual.append(pair);
      return;
    }

    if (step.kind === "compare") {
      kicker.textContent = t(
        `ขั้น ${stepIndex + 1} / ${steps.length}`,
        `Step ${stepIndex + 1} / ${steps.length}`,
      );
      title.textContent = t("เทียบตัวเลือกทั้งหมดด้วยแผนภูมิ", "Compare every option with bars");
      body.textContent = t(
        `แต่ละแถวคือหนึ่งตัวเลือก ยาวของแถวเท่าจำนวนครั้งที่ใช้ แถวที่ไฮไลต์คือต่ำสุด (${analysis.best.count} ครั้ง) และมาจากตัวเลือก ${analysis.candidates.findIndex((candidate) => candidate.valid && candidate.count === analysis.best.count) + 1} มี ${analysis.candidates.filter((candidate) => candidate.valid).length} ตัวเลือกที่สำเร็จจาก ${analysis.candidates.length} ตัวเลือก ส่วนที่ไม่สำเร็จจะขึ้นแถวเทาและไม่มีค่า`,
        `Each row is one option; the bar length is the number of moves. The highlighted row is the minimum (${analysis.best.count} moves) from option ${analysis.candidates.findIndex((candidate) => candidate.valid && candidate.count === analysis.best.count) + 1}. ${analysis.candidates.filter((candidate) => candidate.valid).length} of ${analysis.candidates.length} options are valid; invalid options show a gray bar with no value.`,
      );
      math.textContent = t(
        `ต่ำสุด ${analysis.best.count} ครั้ง`,
        `minimum ${analysis.best.count} moves`,
      );
      stats.replaceChildren(
        stat(t("ตัวเลือกที่สำเร็จ", "Valid options"), String(analysis.candidates.filter((candidate) => candidate.valid).length)),
        stat(t("ไม่สำเร็จ", "Invalid options"), String(analysis.candidates.filter((candidate) => !candidate.valid).length)),
        stat(t("ค่าต่ำสุด", "Minimum"), String(analysis.best.count)),
      );
      trail.replaceChildren();
      renderBars(barsBox, analysis);
      barsCaption.textContent = t(
        "ความยาวของแถวเท่าจำนวนครั้ง แถวที่ไฮไลต์คือคำตอบต่ำสุด",
        "Bar length is the number of moves; the highlighted row is the minimum",
      );
      boardStage.hidden = true;
      barsPanel.hidden = false;
      return;
    }

    if (step.kind === "replay") {
      const { flip, index, total, before, after } = step;
      const cross = crossCells(flip);
      kicker.textContent = t(
        `ขั้น ${stepIndex + 1} / ${steps.length}`,
        `Step ${stepIndex + 1} / ${steps.length}`,
      );
      title.textContent = t(
        `คำตอบ ครั้งที่ ${index + 1}/${total}: พลิกแถว ${flip.row + 1} คอลัมน์ ${flip.col + 1}`,
        `Solution move ${index + 1}/${total}: flip row ${flip.row + 1}, column ${flip.col + 1}`,
      );
      const changeNote = ones(before) === ones(after)
        ? t(
            "จำนวน 1 ยังเท่าเดิม เพราะมีช่อง 1→0 และ 0→1 คู่กัน",
            "The number of 1s is unchanged because one 1 became 0 and one 0 became 1",
          )
        : "";
      body.textContent = t(
        `นี่คือลำดับในคำตอบที่ดีที่สุด พลิกช่อง (แถว ${flip.row + 1}, คอลัมน์ ${flip.col + 1}) จะเปลี่ยนช่องตัวเองและช่องข้าง 4 ช่อง (0 ↔ 1) จำนวน 1 เปลี่ยนจาก ${ones(before)} เป็น ${ones(after)}${changeNote ? ` — ${changeNote}` : ""} หลังครั้งที่ ${index + 1} จาก ${total} ช่องที่ถูกเปลี่ยนถูกไฮไลต์เขียว`,
        `This is the order in the best solution. Flipping row ${flip.row + 1}, column ${flip.col + 1} changes that cell and its four neighbors (0 ↔ 1); the number of 1s goes from ${ones(before)} to ${ones(after)}${changeNote ? ` — ${changeNote}` : ""} after move ${index + 1} of ${total}. The changed cells are highlighted green.`,
      );
      math.textContent = t(
        `${ones(before)} → ${ones(after)} หน่วย 1 · ครั้งที่ ${index + 1}/${total}`,
        `${ones(before)} → ${ones(after)} ones · move ${index + 1}/${total}`,
      );
      stats.replaceChildren(
        stat(t("ครั้งที่", "Move"), `${index + 1} / ${total}`),
        stat(t("เหลือ 1", "Remaining ones"), String(ones(after))),
        stat(t("ใช้ไป", "Used"), String(index + 1)),
      );
      renderTrail(trail, analysis.best.flips, index);
      boardStage.hidden = true;
      barsPanel.hidden = true;
      const replay = element("div", rows * cols > 24 ? "mf-replay mf-replay--single" : "mf-replay");
      const beforePanel = element("div", "mf-mini");
      const beforeLabel = element("p", "mf-mini-label",
        t("ก่อนพลิก · กรอบน้ำเงิน = ช่องที่จะพลิก", "Before · blue outline = flip here"));
      const beforeGrid = element("div", "mf-board");
      renderBoard(beforeGrid, before, { chosen: new Set([cellKey(flip.row, flip.col)]) });
      beforePanel.append(beforeLabel, beforeGrid);
      const afterPanel = element("div", "mf-mini");
      const afterLabel = element("p", "mf-mini-label",
        t("หลังพลิก · กรอบเขียว = ช่องที่เปลี่ยน", "After · green outline = changed cells"));
      const afterGrid = element("div", "mf-board");
      renderBoard(afterGrid, after, { cross });
      afterPanel.append(afterLabel, afterGrid);
      replay.append(beforePanel, afterPanel);
      visual.append(replay);
      return;
    }

    // done
    kicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${steps.length}`,
      `Step ${stepIndex + 1} / ${steps.length}`,
    );
    title.textContent = t(
      "ทำสำเร็จ: กระดานเป็น 0 ทุกช่อง — นี่คือคำตอบต่ำสุด",
      "Done: the board is all zeros — this is the minimum",
    );
    body.textContent = t(
      `ลองทุกกรณีของแถวบนแล้ว ตัวเลือกที่ดีที่สุดใช้ ${analysis.best.count} ครั้ง และกระดานเป็น 0 ทุกช่อง ลำดับการพลิกอยู่ในชิปด้านล่าง ตรวจคำตอบที่ช่องด้านข้างได้`,
      `The best top-row case uses ${analysis.best.count} moves and the board is all zeros; the flip order is shown by the chips below. You can check the answer in the side panel.`,
    );
    math.textContent = t(
      `min flips = ${analysis.best.count}`,
      `min flips = ${analysis.best.count}`,
    );
    stats.replaceChildren(
      stat(t("จำนวนครั้งขั้นต่ำ", "Minimum flips"), String(analysis.best.count)),
      stat(t("ตัวเลือกที่ตรวจสอบ", "Options checked"), String(analysis.candidates.length)),
      stat(t("ช่อง 1 ที่เหลือ", "Remaining ones"), "0"),
    );
    renderTrail(trail, analysis.best.flips, -1);
    renderBoard(boardGrid, analysis.best.final, { solved: true });
    boardCaption.textContent = t("กระดานสุดท้าย: เป็น 0 ทุกช่อง", "Final board: all zeros");
    barsPanel.hidden = true;
    boardStage.hidden = false;
    showFeedback(
      shell,
      "success",
      t(`คำตอบคือ ${analysis.best.count} ครั้ง`, `The answer is ${analysis.best.count} flips`),
    );
  }

  function render() {
    const step = steps[stepIndex];
    renderStepCopy(step);
    const done = stepIndex === steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    answer.input.disabled = !done;
    answer.check.disabled = !done;
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    if (!done) clearFeedback(shell);
    setStatus(
      shell,
      done
        ? t(`คำตอบคือ ${analysis.best.count} ครั้ง — ตรวจคำตอบในด้านข้างได้`, `The answer is ${analysis.best.count} flips — check it in the side panel.`)
        : step.kind === "intro"
          ? t("กดขั้นถัดไปหรือเล่นอัตโนมัติเพื่อเริ่ม", "Press Next step or Auto play to begin.")
          : step.kind === "idea"
            ? t(`ขั้นความรู้: จะลอง ${2 ** cols} กรณีของแถวบน`, `Key idea: we will try ${2 ** cols} top-row cases`)
            : step.kind === "trial-row" || step.kind === "trial-check"
              ? t("กำลังลองกรณีแถวบนทีละแถว", "Tracing a top-row case row by row")
              : step.kind === "compare"
                ? t("กำลังเทียบจำนวนครั้งของแต่ละตัวเลือก", "Comparing the flip counts.")
                : t(`กำลังพลิกครั้งที่ ${step.index + 1}/${step.total}`, `Applying flip ${step.index + 1}/${step.total}`),
      done ? "success" : "",
    );
  }

  render();
}
