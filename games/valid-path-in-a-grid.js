import {
  actionButton,
  answerPanel,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  sidePanel,
  t,
} from "./shared.js?v=229";
import {
  LIMITS,
  buildSteps,
  createExample,
  createRng,
  parseAnswer,
  randomGrid,
} from "./valid-path-in-a-grid-core.js?v=2";

const AUTO_DELAY_MS = 1000;
const SVG_NS = "http://www.w3.org/2000/svg";
const STREET_META = {
  1: { th: "แนวนอน", en: "Horizontal", path: "M 0 50 L 100 50" },
  2: { th: "แนวตั้ง", en: "Vertical", path: "M 50 0 L 50 100" },
  3: { th: "ซ้าย+ล่าง", en: "Left + bottom", path: "M 0 50 L 20 50 A 30 30 0 0 1 50 80 L 50 100" },
  4: { th: "ขวา+ล่าง", en: "Right + bottom", path: "M 100 50 L 80 50 A 30 30 0 0 0 50 80 L 50 100" },
  5: { th: "ซ้าย+บน", en: "Left + top", path: "M 0 50 L 20 50 A 30 30 0 0 0 50 20 L 50 0" },
  6: { th: "ขวา+บน", en: "Right + top", path: "M 100 50 L 80 50 A 30 30 0 0 1 50 20 L 50 0" },
};

const cellKey = (row, column) => `${row},${column}`;

function newSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

function createStreetSvg(type, className = "vpa-street-svg") {
  const meta = STREET_META[type];
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", "100");
  bg.setAttribute("height", "100");
  bg.setAttribute("class", "vpa-road-bg");

  const border = document.createElementNS(SVG_NS, "path");
  border.setAttribute("d", meta.path);
  border.setAttribute("class", "vpa-road-border");

  const fill = document.createElementNS(SVG_NS, "path");
  fill.setAttribute("d", meta.path);
  fill.setAttribute("class", "vpa-road-fill");

  const dash = document.createElementNS(SVG_NS, "path");
  dash.setAttribute("d", meta.path);
  dash.setAttribute("class", "vpa-road-dash");

  svg.append(bg, border, fill, dash);
  return svg;
}

function streetLegendItem(type, label) {
  const item = element("div", "vpa-legend-item");
  const swatch = element("span", `vpa-swatch vpa-swatch-street is-type-${type}`);
  swatch.append(createStreetSvg(type, "vpa-street-svg"));
  item.append(swatch, element("span", "", label));
  return item;
}

function legendItem(symbol, label, className) {
  const item = element("div", "vpa-legend-item");
  item.append(element("span", `vpa-swatch ${className}`, symbol));
  item.append(element("span", "", label));
  return item;
}

function stat(label, value) {
  const wrap = element("div", "vpa-stat");
  wrap.append(element("span", "", label), element("strong", "", String(value)));
  return wrap;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t(
      "ตรวจสอบเส้นทางที่ถูกต้องในกริด",
      "Check if There Is a Valid Path in a Grid",
    ),
    description: t(
      "เดินจากมุมบนซ้ายไปมุมล่างขวาโดยใช้ถนนที่เชื่อมกัน แล้วดูว่า BFS ถึงปลายทางหรือไม่",
      "Walk from the top-left to the bottom-right using connected streets, then see whether BFS reaches the goal.",
    ),
  });

  let rows = 3;
  let cols = 3;
  let grid = createExample();
  let steps = buildSteps(grid);
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;

  const board = element("div", "vpa-board");
  const stepCard = element("section", "vpa-step-card");
  const kicker = element("p", "vpa-kicker", "");
  const stepTitle = element("h3", "vpa-step-title", "");
  const stepBody = element("p", "vpa-step-body", "");
  const stepMath = element("p", "vpa-step-math", "");
  const stats = element("div", "vpa-stats", "");
  const decisions = element("div", "vpa-decisions", "");
  stepCard.append(kicker, stepTitle, stepBody, stepMath, stats, decisions);

  const gridEl = element("div", "vpa-grid");
  gridEl.setAttribute("role", "group");
  gridEl.setAttribute("aria-label", t("กระดานปัจจุบัน", "Current board"));

  const legend = element("div", "vpa-legend");
  legend.append(
    streetLegendItem(1, t("1 แนวนอน", "1 horizontal")),
    streetLegendItem(2, t("2 แนวตั้ง", "2 vertical")),
    streetLegendItem(3, t("3 ซ้าย+ล่าง", "3 left + bottom")),
    streetLegendItem(4, t("4 ขวา+ล่าง", "4 right + bottom")),
    streetLegendItem(5, t("5 ซ้าย+บน", "5 left + top")),
    streetLegendItem(6, t("6 ขวา+บน", "6 right + top")),
    legendItem("S", t("จุดเริ่ม", "start"), "is-start"),
    legendItem("G", t("เป้าหมาย", "goal"), "is-goal"),
    legendItem("●", t("กำลังตรวจ", "current"), "is-current"),
    legendItem("◌", t("ในคิว", "in queue"), "is-queue"),
    legendItem("●", t("สำรวจแล้ว", "visited"), "is-visited"),
    legendItem("✓", t("บนเส้นทาง", "on path"), "is-path"),
    legendItem("·", t("ยังไม่ถึง", "unvisited"), "is-open"),
  );

  const queueCard = element("section", "vpa-queue-card");
  const queueHead = element("div", "vpa-queue-head");
  const queueLabel = element("p", "vpa-queue-label", t("คิว BFS (frontier)", "BFS queue (frontier)"));
  const queueCount = element("span", "vpa-queue-count", "");
  queueHead.append(queueLabel, queueCount);
  const queueChips = element("div", "vpa-chips");
  const queueNote = element("p", "vpa-queue-note", "");
  queueCard.append(queueHead, queueChips, queueNote);

  const logCard = element("section", "vpa-log-card");
  const logHead = element("div", "vpa-log-head");
  const logTitle = element("p", "vpa-log-title", t("ลำดับขั้น", "Step log"));
  const logCount = element("span", "vpa-log-count", "");
  logHead.append(logTitle, logCount);
  const logList = element("ol", "vpa-log");
  logCard.append(logHead, logList);

  board.append(stepCard, gridEl, legend, queueCard, logCard);
  shell.board.append(board);

  sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("BFS บนถนน", "BFS on streets"),
    t(
      "แต่ละช่องมีถนน 6 แบบ: 1 แนวนอน 2 แนวตั้ง 3 ซ้าย+ล่าง 4 ขวา+ล่าง 5 ซ้าย+บน 6 ขวา+บน เดินได้เมื่อถนนของช่องปัจจุบันเปิดไปช่องถัดไป และช่องถัดไปเปิดกลับมา",
      "Each cell has one of six street types: 1 horizontal, 2 vertical, 3 left + bottom, 4 right + bottom, 5 left + top, 6 right + top. Move only when the current tile opens toward the neighbor and the neighbor connects back.",
    ),
  );
  const guide = element("div", "vpa-guide");
  const guideTitle = element("p", "vpa-guide-title", t("สิ่งที่เปลี่ยนในแต่ละขั้น", "What changes each step"));
  const guideList = element("ul", "vpa-guide-list");
  guideList.append(
    element("li", "", t("ช่องส้มคือช่องที่ถูกนำออกจากคิวเพื่อตรวจเพื่อนบ้าน", "The orange cell is the queue front being expanded.")),
    element("li", "", t("ช่องน้ำเงินคือช่องที่มีสถานะรออยู่ในคิว", "Blue cells have a state waiting in the queue.")),
    element("li", "", t("ตัวเลขในช่องคือระยะทางที่สั้นที่สุดจาก S ถึงช่องนั้น", "The number in a cell is the shortest distance found from S.")),
    element("li", "", t("ช่องเขียวคือเส้นทางที่ฟื้นจาก parent เมื่อถึง G", "The green path is reconstructed from parent links when G is reached.")),
    element("li", "", t("ถ้าคิวว่างและไม่ถึง G คำตอบคือ ไม่ใช่", "If the queue empties without G, the answer is no.")),
  );
  guide.append(guideTitle, guideList);
  shell.sidebar.append(guide);

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่ากระดาน", "Board settings"),
    t("ขนาดแถว/คอลัมน์", "Rows and columns"),
  );
  const rowsField = labelledInput(
    t(`แถว (${LIMITS.minRows}–${LIMITS.maxRows})`, `Rows (${LIMITS.minRows}–${LIMITS.maxRows})`),
    { type: "number", value: rows, min: LIMITS.minRows, max: LIMITS.maxRows, step: 1 },
  );
  const colsField = labelledInput(
    t(`คอลัมน์ (${LIMITS.minCols}–${LIMITS.maxCols})`, `Columns (${LIMITS.minCols}–${LIMITS.maxCols})`),
    { type: "number", value: cols, min: LIMITS.minCols, max: LIMITS.maxCols, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหล่านี้เป็นขอบเขตของเกม กระดานใหม่จะสุ่มถนนที่เหลือ อาจมีหรือไม่มีเส้นทาง",
      "These are game limits; a new board has random streets and may or may not have a path.",
    ),
  );
  const settingsApply = actionButton(
    t("ใช้ขนาดและสร้างกระดานใหม่", "Apply size and create a new board"),
    applySettings,
    "button-outline",
  );
  settings.append(rowsField.label, colsField.label, settingsHint, settingsApply);

  const answer = answerPanel(shell, {
    title: t("มีเส้นทางที่ถูกต้องไหม?", "Is there a valid path?"),
    label: t("คำตอบ (1/0, yes/no, ใช่/ไม่ใช่)", "Answer (1/0, yes/no, yes/no)"),
    placeholder: t("1 = ใช่, 0 = ไม่ใช่", "1 = yes, 0 = no"),
    validate(value) {
      const parsed = parseAnswer(value);
      if (!parsed.ok) {
        return {
          ok: false,
          message: parsed.error === "empty"
            ? t("ใส่คำตอบ yes/no", "Enter yes or no")
            : t("ใช่/ไม่ใช่ หรือ 1/0", "Answer yes/no or 1/0"),
        };
      }
      const expected = steps[steps.length - 1].answer;
      if (parsed.value !== expected) {
        return {
          ok: false,
          message: t(
            `ยังไม่ถูก — คำตอบคือ ${expected ? "ใช่" : "ไม่ใช่"}`,
            `Not yet — the answer is ${expected ? "yes" : "no"}`,
          ),
        };
      }
      return {
        ok: true,
        message: t(
          `ถูกต้อง! คำตอบคือ ${expected ? "ใช่" : "ไม่ใช่"}`,
          `Correct! The answer is ${expected ? "yes" : "no"}`,
        ),
      };
    },
  });
  answer.input.disabled = true;
  answer.check.disabled = true;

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

  render();

  function loadBoard() {
    grid = randomGrid(rows, cols, createRng(newSeed()));
    steps = buildSteps(grid);
    stepIndex = 0;
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoPlaying = false;
  }

  function startAuto() {
    if (stepIndex >= steps.length - 1) return;
    autoPlaying = true;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex < steps.length - 1) {
        answer.reset();
        answer.input.disabled = true;
        answer.check.disabled = true;
      }
      render();
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
      }
    }, AUTO_DELAY_MS);
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      render();
      return;
    }
    startAuto();
    render();
  }

  function go(index) {
    stopAuto();
    stepIndex = Math.max(0, Math.min(steps.length - 1, index));
    if (stepIndex < steps.length - 1) {
      answer.reset();
      answer.input.disabled = true;
      answer.check.disabled = true;
    } else {
      answer.input.disabled = false;
      answer.check.disabled = false;
    }
    render();
  }

  function previousStep() {
    if (stepIndex > 0) go(stepIndex - 1);
  }

  function nextStep() {
    if (stepIndex < steps.length - 1) go(stepIndex + 1);
  }

  function jumpToResult() {
    if (stepIndex === steps.length - 1) return;
    go(steps.length - 1);
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    answer.input.disabled = true;
    answer.check.disabled = true;
    render();
    setStatus(shell, t(
      "เริ่มใหม่บนกระดานเดิม กดขั้นถัดไป",
      "Restarted the same grid; press Next step.",
    ));
  }

  function randomize() {
    stopAuto();
    loadBoard();
    answer.reset();
    answer.input.disabled = true;
    answer.check.disabled = true;
    clearFeedback(shell);
    render();
    setStatus(shell, t(
      "สร้างกระดานใหม่ สุ่มถนนที่เหลือ",
      "Created a new grid with random streets.",
    ), "success");
  }

  function applySettings() {
    const nextRows = rowsField.input.valueAsNumber;
    const nextCols = colsField.input.valueAsNumber;
    const validRows = Number.isInteger(nextRows) && nextRows >= LIMITS.minRows && nextRows <= LIMITS.maxRows;
    const validCols = Number.isInteger(nextCols) && nextCols >= LIMITS.minCols && nextCols <= LIMITS.maxCols;
    rowsField.input.setCustomValidity(
      validRows ? "" : t(`ใส่จำนวนแถว ${LIMITS.minRows}–${LIMITS.maxRows}`, `Enter ${LIMITS.minRows}–${LIMITS.maxRows} rows.`),
    );
    colsField.input.setCustomValidity(
      validCols ? "" : t(`ใส่จำนวนคอลัมน์ ${LIMITS.minCols}–${LIMITS.maxCols}`, `Enter ${LIMITS.minCols}–${LIMITS.maxCols} columns.`),
    );
    if (!validRows || !validCols) {
      setStatus(shell, t(
        `กรุณาใส่จำนวนเต็มแถว ${LIMITS.minRows}–${LIMITS.maxRows} และคอลัมน์ ${LIMITS.minCols}–${LIMITS.maxCols}`,
        `Enter whole numbers for rows ${LIMITS.minRows}–${LIMITS.maxRows} and columns ${LIMITS.minCols}–${LIMITS.maxCols}.`,
      ), "error");
      return;
    }
    rows = nextRows;
    cols = nextCols;
    stopAuto();
    loadBoard();
    answer.reset();
    answer.input.disabled = true;
    answer.check.disabled = true;
    clearFeedback(shell);
    render();
    setStatus(shell, t(
      "ใช้ขนาดใหม่และสร้างกระดานแล้ว",
      "Applied the new size and created a new grid.",
    ), "success");
  }

  function render() {
    const step = steps[stepIndex];
    const total = steps.length;
    const final = stepIndex === total - 1;

    kicker.textContent = step.kind === "intro"
      ? t("เริ่มต้น", "Start")
      : t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`);

    decisions.replaceChildren();
    if (step.kind === "intro") {
      stepTitle.textContent = t("อ่านกระดานและกฎของเกม", "Read the board and the rules");
      stepBody.textContent = t(
        `มี ${rows}×${cols} ช่อง ถนน 1–6 แสดงเป็นลายถนนบนพื้นเหลือง S คือมุมบนซ้ายและ G คือมุมล่างขวา เดิน 4 ทิศโดยไม่ทแยง และถนนสองช่องต้องเชื่อมกันทั้งทางเข้าและทางออก`,
        `There is a ${rows}×${cols} grid. Street types 1–6 are drawn as road tiles on a yellow background. S is the top-left and G is the bottom-right. Move in four directions without diagonals; both street ends must connect.`,
      );
      stepMath.textContent = t(
        `ถนน 1–6 · S (1, 1) → G (${rows}, ${cols})`,
        `Streets 1–6 · S (1, 1) → G (${rows}, ${cols})`,
      );
      stats.replaceChildren(
        stat(t("ขนาดกระดาน", "Board"), `${rows}×${cols}`),
        stat(t("ช่องทั้งหมด", "Cells"), String(rows * cols)),
        stat(t("คิว", "Queue"), "0"),
        stat(t("สำรวจแล้ว", "Visited"), "0"),
        stat(t("คำตอบ", "Answer"), "—"),
      );
    } else if (step.kind === "start") {
      stepTitle.textContent = t("เริ่มที่ S", "Start at S");
      stepBody.textContent = t(
        "ใส่ S ลงคิวเป็นจุดแรก ระยะทางเป็น 0 เพราะยังไม่ได้เดิน",
        "Put S in the queue first. The distance is 0 because no move has been made.",
      );
      stepMath.textContent = t("S = (1, 1) · ระยะ 0", "S = (1, 1) · distance 0");
      stats.replaceChildren(
        stat(t("คิว", "Queue"), "1"),
        stat(t("สำรวจแล้ว", "Visited"), "1"),
        stat(t("ระยะ S", "S distance"), "0"),
        stat(t("ขั้น", "Step"), `2 / ${total}`),
      );
    } else if (step.kind === "expand") {
      const [row, column] = step.current;
      stepTitle.textContent = t(
        `ตรวจแถว ${row + 1} คอลัมน์ ${column + 1} · ระยะ ${step.distances[row][column]}`,
        `Inspect row ${row + 1}, column ${column + 1} · distance ${step.distances[row][column]}`,
      );
      stepBody.textContent = t(
        "หยิบสถานะหน้าคิวออก แล้วลองขึ้น ขวา ลง ซ้าย แต่ละทางต้องใช้ถนนที่เชื่อมกันทั้งสองปลาย ถ้าไม่เชื่อมหรือเคยพบแล้วจะข้าม",
        "Take the queue front and try up, right, down and left. Each move needs both street ends to connect; skip a neighbor that is disconnected or already visited.",
      );
      stepMath.textContent = t(
        `ระยะ ${step.distances[row][column]} → ${step.distances[row][column] + 1} · คิว ${step.queue.length}`,
        `Distance ${step.distances[row][column]} → ${step.distances[row][column] + 1} · queue ${step.queue.length}`,
      );
      stats.replaceChildren(
        stat(t("เพิ่มลงคิว", "Added to queue"), String(step.discovered.length)),
        stat(t("เหลือในคิว", "Queue size"), String(step.queue.length)),
        stat(t("สำรวจแล้ว", "Visited"), String(step.visited.length)),
        stat(t("ขั้น", "Step"), `${stepIndex + 1} / ${total}`),
      );
      const names = [t("ขึ้น", "Up"), t("ขวา", "Right"), t("ลง", "Down"), t("ซ้าย", "Left")];
      step.decisions.forEach((decision, index) => {
        const item = element("div", `vpa-decision is-${decision.reason}`);
        item.append(element("strong", "", `${names[index]} (${decision.row + 1}, ${decision.column + 1})`));
        let explanation;
        if (decision.reason === "outside") explanation = t("อยู่นอกกระดาน จึงข้าม", "Outside the grid. Skip.");
        else if (decision.reason === "disconnected") explanation = t("ถนนสองช่องไม่เชื่อมกัน จึงข้าม", "The street ends do not connect. Skip.");
        else if (decision.reason === "visited") explanation = t("เคยพบช่องนี้แล้ว จึงไม่เพิ่มซ้ำ", "This cell was already found. Skip.");
        else explanation = t("ถนนเชื่อมกันและยังไม่เคยพบ เพิ่มลงคิว", "The streets connect and the cell is new. Enqueue.");
        item.append(element("span", "", explanation));
        decisions.append(item);
      });
    } else if (step.kind === "goal") {
      stepTitle.textContent = t(`ถึง G! มีเส้นทาง (${step.distance} ก้าว)`, `Reached G! A path exists (${step.distance} steps)`);
      stepBody.textContent = t(
        `BFS ถึง G ใน ${step.distance} ก้าว เส้นทางสีเขียวคือเส้นทางที่ฟื้นจาก parent คำตอบคือ ใช่`,
        `BFS reached G in ${step.distance} steps. The green path is reconstructed from parent links. The answer is yes.`,
      );
      stepMath.textContent = t(`${step.distance} ก้าว · ใช่`, `${step.distance} steps · yes`);
      stats.replaceChildren(
        stat(t("คำตอบ", "Answer"), t("ใช่", "yes")),
        stat(t("จุดบนเส้นทาง", "Path cells"), String(step.path.length)),
        stat(t("สำรวจแล้ว", "Visited"), String(step.visited.length)),
        stat(t("ขั้น", "Step"), `${total} / ${total}`),
      );
    } else {
      stepTitle.textContent = t("คิวว่าง — ไม่มีเส้นทาง", "Queue empty — no path");
      stepBody.textContent = t(
        `สำรวจช่องที่เข้าถึงได้แล้วแต่ไม่ถึง G คำตอบคือ ไม่ใช่`,
        `Every reachable cell has been explored, but G is not reached. The answer is no.`,
      );
      stepMath.textContent = t("ไม่ใช่", "no");
      stats.replaceChildren(
        stat(t("คำตอบ", "Answer"), t("ไม่ใช่", "no")),
        stat(t("สำรวจแล้ว", "Visited"), String(step.visited.length)),
        stat(t("คิว", "Queue"), "0"),
        stat(t("ขั้น", "Step"), `${total} / ${total}`),
      );
    }

    renderGrid(step);
    renderQueue(step);
    renderLog(step, steps, stepIndex, logList);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = final;
    resultButton.disabled = final;
    autoButton.disabled = final;
    autoButton.textContent = autoPlaying
      ? t("หยุดอัตโนมัติ", "Stop auto")
      : t("เล่นอัตโนมัติ", "Auto play");

    if (final) {
      answer.input.disabled = false;
      answer.check.disabled = false;
    } else {
      answer.reset();
      answer.input.disabled = true;
      answer.check.disabled = true;
    }

    if (final) {
      setStatus(
        shell,
        step.kind === "goal"
          ? t(`ถึง G — คำตอบคือ ใช่`, `Goal reached — the answer is yes`)
          : t(`คิวว่าง — คำตอบคือ ไม่ใช่`, `Queue empty — the answer is no`),
        "success",
      );
    } else if (step.kind === "intro") {
      setStatus(shell, t("กดขั้นถัดไปหรือเล่นอัตโนมัติเพื่อเริ่ม", "Press Next step or Auto play to begin."));
    } else {
      setStatus(shell, t(`ขั้น ${stepIndex + 1} จาก ${total}`, `Step ${stepIndex + 1} of ${total}`));
    }
  }

  function renderGrid(step) {
    gridEl.style.setProperty("--vpa-cols", String(cols));
    gridEl.replaceChildren();
    const pathKeys = new Set((step.path || []).map(([row, column]) => cellKey(row, column)));
    const queueKeys = new Set((step.queue || []).map(([row, column]) => cellKey(row, column)));

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < cols; column += 1) {
        const isStart = row === 0 && column === 0;
        const isGoal = row === rows - 1 && column === cols - 1;
        const type = grid[row][column];
        const meta = STREET_META[type];
        const inPath = pathKeys.has(cellKey(row, column));
        const inQueue = queueKeys.has(cellKey(row, column));
        const isCurrent = Boolean(step.current) && step.current[0] === row && step.current[1] === column;
        const distance = step.distances[row][column];
        const classes = ["vpa-cell", `is-type-${type}`];
        const cell = element("div", classes.join(" "));

        if (step.kind === "intro") {
          classes.push("is-open");
        } else if (isCurrent) {
          classes.push("is-current");
        } else if (inPath) {
          classes.push("is-path");
        } else if (inQueue) {
          classes.push("is-queue");
        } else if (distance !== null) {
          classes.push("is-visited");
        } else {
          classes.push("is-open");
        }
        if (isStart) classes.push("is-start");
        if (isGoal) classes.push("is-goal");

        cell.append(createStreetSvg(type, "vpa-street-svg"));
        cell.append(element("span", "vpa-cell-code", String(type)));
        if (isStart) cell.append(element("small", "vpa-cell-flag is-start-flag", "S"));
        else if (isGoal) cell.append(element("small", "vpa-cell-flag is-goal-flag", "G"));
        if (distance !== null) {
          cell.append(element("small", "vpa-cell-distance", String(distance)));
        }

        cell.className = classes.join(" ");
        cell.setAttribute(
          "aria-label",
          t(
            `แถว ${row + 1} คอลัมน์ ${column + 1}: ถนน ${type} (${meta.th}) · ${distance === null ? t("ยังไม่ถึง", "not reached") : t(`ระยะ ${distance}`, `distance ${distance}`)} · ${isStart ? t("เริ่ม", "start") : isGoal ? t("เป้าหมาย", "goal") : ""}`,
            `Row ${row + 1}, column ${column + 1}: street ${type} (${meta.en}) · ${distance === null ? t("not reached", "not reached") : t(`distance ${distance}`, `distance ${distance}`)} · ${isStart ? t("start", "start") : isGoal ? t("goal", "goal") : ""}`,
          ),
        );
        gridEl.append(cell);
      }
    }
  }

  function renderQueue(step) {
    const states = step.queue || [];
    queueCount.textContent = String(states.length);
    queueChips.replaceChildren(
      ...states.map(([row, column]) => element("span", "vpa-chip", `${row + 1},${column + 1}`)),
    );
    if (states.length === 0) queueChips.append(element("span", "vpa-chip vpa-chip-empty", "—"));
    queueNote.textContent =
      step.kind === "intro"
        ? t("กดขั้นถัดไปเพื่อเริ่มคิว", "Press Next step to start the queue.")
        : states.length === 0
          ? t("คิวว่างแล้ว", "The queue is empty.")
          : t("อ่านจากซ้ายไปขวา · รายการแรกจะถูกตรวจถัดไป", "Read left to right; the first entry is next.");
  }

  function renderLog(step, allSteps, stepIndex, logList) {
    const labels = {
      intro: t("เริ่มต้น", "Start"),
      start: t("เริ่ม", "Start"),
      expand: t("ตรวจ", "Inspect"),
      goal: t("ถึง G", "Goal"),
      exhausted: t("คิวว่าง", "Queue empty"),
    };
    logList.replaceChildren();
    for (let index = 0; index <= stepIndex; index += 1) {
      const item = allSteps[index];
      const row = element("li", `vpa-log-row${index === stepIndex ? " is-current" : ""}`);
      row.append(element("span", "vpa-log-index", String(index + 1)));
      row.append(element("strong", "vpa-log-action", labels[item.kind] || item.kind));
      row.append(element("span", "vpa-log-pos", item.current ? `(${item.current[0] + 1},${item.current[1] + 1})` : "—"));
      row.append(element("span", "vpa-log-stats", `Q=${item.queue.length} · V=${item.visited.length}`));
      let detail = "—";
      let detailClass = "vpa-log-detail is-muted";
      if (item.kind === "expand") {
        detail = `+${item.discovered.length} / -${item.skipped.length}`;
        detailClass = "vpa-log-detail";
      } else if (item.kind === "goal") {
        detail = t("ใช่", "yes");
        detailClass = "vpa-log-detail is-yes";
      } else if (item.kind === "exhausted") {
        detail = t("ไม่ใช่", "no");
        detailClass = "vpa-log-detail is-no";
      }
      row.append(element("span", detailClass, detail));
      logList.append(row);
    }
    logCount.textContent = `${Math.min(stepIndex + 1, allSteps.length)} / ${allSteps.length}`;
  }
}