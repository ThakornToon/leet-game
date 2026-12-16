import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  gridDimensionsControl,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_DIM = 2;
const MAX_DIM = 5;
const DEFAULT_ROWS = 3;
const DEFAULT_COLS = 3;
const MIN_VALUE = -20;
const MAX_VALUE = 20;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Dungeon Game", "Dungeon Game"),
    description: t(
      "เดินจากมุมซ้ายบนไปมุมล่างขวาได้เฉพาะขวาหรือลง แต่ละช่องเปลี่ยนพลังชีวิต จึงต้องหาว่าพลังชีวิตเริ่มต้นต้องมีมากพอที่สุดเพื่อใด",
      "Walk from the top-left to the bottom-right, moving only right or down. Each cell changes your health, so find the minimum health you need to start with.",
    ),
  });

  let dungeon = makeDungeon(DEFAULT_ROWS, DEFAULT_COLS, MIN_VALUE, MAX_VALUE);
  let built = buildSteps(dungeon);
  let steps = built.steps;
  let dp = built.dp;
  let cellStep = built.cellStep;
  let stepIndex = 0;
  let timer = null;
  let auto = false;
  let minValue = MIN_VALUE;
  let maxValue = MAX_VALUE;

  const layout = element("div", "dungeon-layout");
  const dungeonPanel = element("section", "dungeon-panel");
  const dpPanel = element("section", "dungeon-panel");
  const dungeonGrid = element("div", "dungeon-grid");
  const dpGrid = element("div", "dp-grid");

  dungeonGrid.setAttribute("aria-label", t("แผนที่ดันเจียน", "Dungeon map"));
  dpGrid.setAttribute("aria-label", t("ตารางพลังชีวิตขั้นต่ำ", "Minimum health table"));
  dungeonGrid.style.gridTemplateColumns = `repeat(${dungeon[0].length}, minmax(54px, 1fr))`;
  dpGrid.style.gridTemplateColumns = `repeat(${dungeon[0].length}, minmax(54px, 1fr))`;

  dungeonPanel.append(
    element("p", "section-label", t("ดันเจียน", "Dungeon")),
    element(
      "p",
      "module-side-description",
      t("ค่าลบ = ความเสียหาย · ค่าบวก = ฟื้น · S = เริ่ม · G = ออก", "Negative = damage · Positive = heal · S = start · G = exit"),
    ),
    dungeonGrid,
  );
  dpPanel.append(
    element("p", "section-label", t("ตาราง dp", "dp table")),
    element(
      "p",
      "module-side-description",
      t("ค่าในตารางคือ HP ขั้นต่ำที่ต้องมีก่อนเข้าช่องนั้น · — = ยังไม่เติม", "Each value is the minimum HP needed before entering that cell · — = not filled yet"),
    ),
    dpGrid,
  );
  layout.append(dungeonPanel, dpPanel);

  const stepCard = element("section", "dungeon-step-card");
  const kicker = element("p", "dungeon-step-kicker", "");
  const title = element("h3", "dungeon-step-title", "");
  const body = element("p", "dungeon-step-body", "");
  const math = element("p", "dungeon-step-math", "");
  stepCard.append(kicker, title, body, math);

  const meta = element("div", "dungeon-step-meta");
  const counter = element("span", "dungeon-step-counter", "");
  const progressTrack = element("div", "dungeon-progress-track");
  const progressFill = element("div", "dungeon-progress-fill");
  progressTrack.append(progressFill);
  meta.append(counter, progressTrack);
  stepCard.append(meta);

  shell.board.append(layout, stepCard);

  const prevButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => go(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => go(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const regenerateButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    () => applyParameters(dungeon.length, dungeon[0].length, minValue, maxValue),
    "button-outline",
  );
  const resetButton = actionButton(t("เริ่มใหม่", "Restart"), resetGame, "button-outline");
  shell.actions.append(prevButton, nextButton, autoButton, resetButton, regenerateButton);

  sidePanel(
    shell.sidebar,
    t("วิธีทำ", "How to solve"),
    t("เติมจากมุมล่างขวาขึ้นไป", "Fill from the bottom-right"),
    t(
      "dp[i][j] คือ HP ขั้นต่ำที่ต้องมีก่อนเข้าช่อง (i,j) ดังนั้นเริ่มจากช่องออกก่อน แล้วคำนวณย้อนกลับไปด้านบน/ซ้าย วิธีนี้ให้คำตอบที่เล็กที่สุดโดยไม่ต้องลองทุกเส้นทาง",
      "dp[i][j] is the minimum HP needed before entering cell (i,j). Start at the exit and work backwards to the top-left; this gives the smallest starting health without trying every path.",
    ),
  );

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามขนาดดันเจียนและเวลาที่มี", "Choose based on dungeon size and time"),
    [
      [
        t("DP ย้อนกลับจากช่องออก", "Reverse DP from the exit"),
        t("O(rows × cols)", "O(rows × cols)"),
        t("วิธีใน repo (C/RS): DP ย้อนกลับจากช่องออก", "Repo approach (C/RS): reverse DP from the exit"),
      ],
      [
        t("recursive memoization (ช่องและ HP ที่ต้องการ)", "Recursive memoization (cell and required HP)"),
        t("O(rows × cols) state", "O(rows × cols) states"),
        t("ถูกต้องแต่ใช้ stack มากกว่า DP แบบวน", "Correct but uses more stack than the iterative DP"),
      ],
      [
        t("ทดลองทุกเส้นทาง (brute force DFS)", "Try every path (brute force DFS)"),
        t("exponential ตามขนาดกระดาน", "exponential in board size"),
        t("ใช้แค่ดันเจียนเล็กมากเพื่อตรวจสอบ", "Only practical for tiny dungeons to verify"),
      ],
    ],
  );

  sidePanel(
    shell.sidebar,
    t("สัญลักษณ์", "Legend"),
    t("อ่านแผนที่และตาราง", "Read the map and table"),
    t(
      "S คือจุดเริ่ม G คือจุดออก ค่าแดงเป็นความเสียหาย ค่าเขียวเป็นของฟื้น ตาราง dp แสดง HP ที่ต้องมีก่อนเข้าช่อง และเส้นทางเขียวคือทางที่ใช้ HP เริ่มต้นน้อยที่สุด",
      "S is the start and G is the exit. Red cells damage you and green cells heal you. The dp table shows HP needed before entering each cell, and the green path is the route that needs the least starting health.",
    ),
  );

  gridDimensionsControl(shell.sidebar, {
    rows: dungeon.length,
    cols: dungeon[0].length,
    minRows: MIN_DIM,
    minCols: MIN_DIM,
    maxRows: MAX_DIM,
    maxCols: MAX_DIM,
    onApply: (rows, cols) => applyParameters(rows, cols, minValue, maxValue),
  });

  const parameterPanel = settingsPanel(
    shell.sidebar,
    t("พารามิเตอร์ค่า", "Value range"),
    t("ค่าสุ่มในดันเจียน", "Random dungeon values"),
  );
  const valueMin = labelledInput(
    t(`ค่าต่ำสุดของช่วง (${MIN_VALUE}–${MAX_VALUE})`, `Minimum value (${MIN_VALUE}–${MAX_VALUE})`),
    { type: "number", value: String(minValue), min: String(MIN_VALUE), max: String(MAX_VALUE), step: 1 },
  );
  const valueMax = labelledInput(
    t(`ค่าสูงสุดของช่วง (${MIN_VALUE}–${MAX_VALUE})`, `Maximum value (${MIN_VALUE}–${MAX_VALUE})`),
    { type: "number", value: String(maxValue), min: String(MIN_VALUE), max: String(MAX_VALUE), step: 1 },
  );
  const valueHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าในดันเจียนจะถือสุ่มระหว่างค่านี้ และค่าต่ำสุดต้องน้อยกว่าค่าสูงสุด",
      "Dungeon values are random between these limits, and the minimum must be less than the maximum.",
    ),
  );
  const applyValues = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and regenerate"),
    () => {
      const nextMin = valueMin.input.valueAsNumber;
      const nextMax = valueMax.input.valueAsNumber;
      if (!Number.isInteger(nextMin) || nextMin < MIN_VALUE || nextMin > MAX_VALUE) {
        valueMin.input.setCustomValidity(
          t(`ค่าต่ำสุดต้องเป็นจำนวนเต็มระหว่าง ${MIN_VALUE} ถึง ${MAX_VALUE}`, `Minimum must be a whole number from ${MIN_VALUE} to ${MAX_VALUE}.`),
        );
        valueMin.input.reportValidity();
        return;
      }
      if (!Number.isInteger(nextMax) || nextMax < MIN_VALUE || nextMax > MAX_VALUE || nextMin >= nextMax) {
        valueMax.input.setCustomValidity(
          t(`ค่าสูงสุดต้องเป็นจำนวนเต็มในช่วง ${MIN_VALUE}–${MAX_VALUE} และมากกว่าค่าต่ำสุด`, `Maximum must be a whole number from ${MIN_VALUE} to ${MAX_VALUE} and greater than the minimum.`),
        );
        valueMax.input.reportValidity();
        return;
      }
      valueMin.input.setCustomValidity("");
      valueMax.input.setCustomValidity("");
      minValue = nextMin;
      maxValue = nextMax;
      applyParameters(dungeon.length, dungeon[0].length, minValue, maxValue);
    },
    "button-outline",
  );
  parameterPanel.append(valueMin.label, valueMax.label, valueHint, applyValues);

  renderStep();

  function go(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    renderStep();
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      return;
    }
    if (stepIndex === steps.length - 1) {
      stepIndex = 0;
      renderStep();
    }
    auto = true;
    autoButton.textContent = t("หยุดเล่น", "Pause");
    timer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        renderStep();
        return;
      }
      stepIndex += 1;
      renderStep();
    }, 900);
  }

  function stopAuto() {
    if (timer) clearInterval(timer);
    timer = null;
    auto = false;
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function resetGame() {
    stopAuto();
    stepIndex = 0;
    renderStep();
  }

  function renderStep() {
    const step = steps[stepIndex];
    const content = stepContent(step);
    kicker.textContent = content.kicker;
    title.textContent = content.title;
    body.textContent = content.body;
    math.textContent = content.math;
    counter.textContent = t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`);
    progressFill.style.width = `${Math.round(((stepIndex + 1) / steps.length) * 100)}%`;
    renderGrids(step);

    prevButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    autoButton.disabled = stepIndex === steps.length - 1 && !auto;

    setStatus(shell, content.status, "");
    if (step.kind === "result" || step.kind === "path") {
      showFeedback(
        shell,
        "success",
        t(
          `HP เริ่มต้นขั้นต่ำ ${step.answer} · เส้นทาง ${step.path.map(([r, c]) => `[${r + 1},${c + 1}]`).join(" → ")}`,
          `Minimum starting health ${step.answer} · path ${step.path.map(([r, c]) => `[${r + 1},${c + 1}]`).join(" → ")}`,
        ),
      );
    } else {
      clearFeedback(shell);
    }
  }

  function renderGrids(step) {
    const rows = dungeon.length;
    const cols = dungeon[0].length;
    dungeonGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(54px, 1fr))`;
    dpGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(54px, 1fr))`;
    const revealAll = step.kind === "result" || step.kind === "path";
    const path = step.kind === "result" || step.kind === "path" ? step.path : [];
    const pathSet = new Set(path.map(([r, c]) => `${r},${c}`));
    const current = step.kind === "dp" ? `${step.r},${step.c}` : null;

    const cells = dungeon.flatMap((row, r) =>
      row.map((value, c) => {
        const key = `${r},${c}`;
        const isStart = r === 0 && c === 0;
        const isExit = r === rows - 1 && c === cols - 1;
        const classes = [
          "dungeon-cell",
          value < 0 ? "is-damage" : value > 0 ? "is-heal" : "is-zero",
          isStart ? "is-start" : "",
          isExit ? "is-exit" : "",
          stepIndex >= (cellStep.get(key) ?? Infinity) || revealAll ? "is-computed" : "",
          current === key ? "is-current" : "",
          pathSet.has(key) ? "is-path" : "",
        ].filter(Boolean);
        const cell = element("div", classes.join(" "));
        if (isStart) cell.append(element("span", "dungeon-mark", "S"));
        else if (isExit) cell.append(element("span", "dungeon-mark", "G"));
        cell.append(element("span", "dungeon-value", String(value)));
        cell.setAttribute("aria-label", t(`ช่อง [${r + 1}, ${c + 1}] ค่า ${value}`, `Cell [${r + 1}, ${c + 1}] value ${value}`));
        return cell;
      }),
    );
    dungeonGrid.replaceChildren(...cells);

    const dpCells = dp.slice(0, rows).flatMap((row, r) =>
      row.slice(0, cols).map((_, c) => {
        const key = `${r},${c}`;
        const computed = revealAll || stepIndex >= (cellStep.get(key) ?? Infinity);
        const isStart = r === 0 && c === 0;
        const isExit = r === rows - 1 && c === cols - 1;
        const classes = [
          "dp-cell",
          computed ? "is-computed" : "",
          isStart ? "is-start" : "",
          isExit ? "is-exit" : "",
          current === key ? "is-current" : "",
          pathSet.has(key) ? "is-path" : "",
        ].filter(Boolean);
        const cell = element("div", classes.join(" "));
        cell.textContent = computed ? String(dp[r][c]) : "—";
        cell.setAttribute("aria-label", t(`dp ช่อง [${r + 1}, ${c + 1}] ${computed ? `เท่ากับ ${dp[r][c]}` : "ยังไม่เติม"}`, `dp cell [${r + 1}, ${c + 1}] ${computed ? `is ${dp[r][c]}` : "not filled"}`));
        return cell;
      }),
    );
    dpGrid.replaceChildren(...dpCells);
  }

  function applyParameters(rows, cols, nextMin, nextMax) {
    stopAuto();
    dungeon = makeDungeon(rows, cols, nextMin, nextMax);
    built = buildSteps(dungeon);
    steps = built.steps;
    dp = built.dp;
    cellStep = built.cellStep;
    stepIndex = 0;
    renderStep();
  }
}

function makeDungeon(rows, cols, minValue, maxValue) {
  const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => randomInteger(minValue, maxValue)));
  if (!grid.flat().some((value) => value < 0) && minValue < 0) {
    const r = randomInteger(0, rows - 1);
    const c = randomInteger(0, cols - 1);
    grid[r][c] = minValue;
  }
  if (!grid.flat().some((value) => value > 0) && maxValue > 0) {
    const r = randomInteger(0, rows - 1);
    const c = randomInteger(0, cols - 1);
    grid[r][c] = maxValue;
  }
  return grid;
}

function buildSteps(dungeon) {
  const rows = dungeon.length;
  const cols = dungeon[0].length;
  const dp = Array.from({ length: rows + 1 }, () => Array(cols + 1).fill(Infinity));
  dp[rows][cols - 1] = 1;
  dp[rows - 1][cols] = 1;

  const order = [];
  for (let r = rows - 1; r >= 0; r -= 1) {
    for (let c = cols - 1; c >= 0; c -= 1) order.push([r, c]);
  }

  const steps = [introStep()];
  const cellStep = new Map();
  for (const [r, c] of order) {
    const right = c + 1 < cols ? dp[r][c + 1] : r === rows - 1 ? 1 : Infinity;
    const down = r + 1 < rows ? dp[r + 1][c] : c === cols - 1 ? 1 : Infinity;
    const raw = Math.min(right, down) - dungeon[r][c];
    const value = Math.max(1, raw);
    dp[r][c] = value;
    cellStep.set(`${r},${c}`, steps.length);
    steps.push({ kind: "dp", r, c, value: dungeon[r][c], right, down, raw, dp: value });
  }

  const answer = dp[0][0];
  const path = [];
  let r = 0;
  let c = 0;
  path.push([r, c]);
  while (!(r === rows - 1 && c === cols - 1)) {
    const right = c + 1 < cols ? dp[r][c + 1] : Infinity;
    const down = r + 1 < rows ? dp[r + 1][c] : Infinity;
    if (right <= down) c += 1;
    else r += 1;
    path.push([r, c]);
  }

  const hp = [];
  let health = answer;
  for (const [r, c] of path) {
    hp.push({ r, c, before: health, after: health + dungeon[r][c] });
    health += dungeon[r][c];
  }

  steps.push({ kind: "result", answer, path, hp, rows, cols });
  steps.push({ kind: "path", answer, path, hp, rows, cols });
  return { steps, dp, cellStep, path, hp };
}

function introStep() {
  return {
    kind: "intro",
    title: t("เข้าใจห้องและ dp", "Understand the dungeon and dp"),
    body: t(
      "แต่ละช่องมีค่า: ค่าลบทำให้ HP ลด ค่าบวกทำให้ HP เพิ่ม dp[i][j] คือ HP ขั้นต่ำที่ต้องมีก่อนเข้าช่อง (i,j) เริ่มจากช่องออกที่มี HP ต้อง 1 แล้วคำนวณย้อนกลับไปด้านบน/ซ้าย",
      "Each cell has a value: negative means damage, positive means healing. dp[i][j] is the minimum HP needed before entering cell (i,j). Start at the exit with 1 HP and work backwards upward/leftward.",
    ),
    math: "dp[i][j] = max(1, min(dp[right], dp[down]) − dungeon[i][j])",
    status: t("กด ถัดไป เพื่อเริ่มเติมตารางจากมุมล่างขวา", "Press Next to start filling the table from the bottom-right."),
  };
}

function stepContent(step) {
  if (step.kind === "intro") return step;

  if (step.kind === "dp") {
    const right = fmt(step.right);
    const down = fmt(step.down);
    const value = signed(step.value);
    const raw = signed(step.raw);
    return {
      kicker: t("เติม dp", "Fill dp"),
      title: t(`ช่อง [${step.r + 1}, ${step.c + 1}] = ${step.dp}`, `Cell [${step.r + 1}, ${step.c + 1}] = ${step.dp}`),
      body: t(
        `dungeon = ${value} · HP จากด้านข้าง/ล่าง = ${right} / ${down} · min = ${fmt(Math.min(step.right, step.down))} · จึงต้องมี HP อย่างน้อย ${step.dp} ก่อนเข้าช่อง`,
        `dungeon = ${value} · HP from the right/down = ${right} / ${down} · min = ${fmt(Math.min(step.right, step.down))} · you need at least ${step.dp} HP before entering`,
      ),
      math: `min(${right}, ${down}) − ${value} = ${raw} → max(1, ${raw}) = ${step.dp}`,
      status: t(`เติมช่อง [${step.r + 1}, ${step.c + 1}] แล้ว`, `Filled cell [${step.r + 1}, ${step.c + 1}].`),
    };
  }

  if (step.kind === "result") {
    return {
      kicker: t("ผลลัพธ์", "Result"),
      title: t(`HP เริ่มต้นขั้นต่ำ = ${step.answer}`, `Minimum starting health = ${step.answer}`),
      body: t(
        `dp[0][0] = ${step.answer} แปลว่าเริ่มจากมุมซ้ายบนด้วย HP ${step.answer} จะผ่านห้องทั้งหมดได้โดยไม่หยุดที่ 0`,
        `dp[0][0] = ${step.answer}, so starting at the top-left with ${step.answer} HP is enough to finish every room.`,
      ),
      math: `dp[0][0] = ${step.answer}`,
      status: t(`คำตอบคือ HP เริ่มต้น ${step.answer}`, `The answer is a starting health of ${step.answer}.`),
    };
  }

  const hpBefore = step.hp.map((entry) => entry.before).join(" → ");
  const hpAfter = step.hp.at(-1).after;
  return {
    kicker: t("เส้นทาง", "Path"),
    title: t(`เส้นทางที่ดีที่สุด (${step.path.length} ก้าว)`, `Best path (${step.path.length} moves)`),
    body: t(
      `ในแต่ละก้าวเลือกทิศที่ dp น้อยกว่า HP ตามเส้นทาง: ${hpBefore} และหลังออกห้องสุดท้ายเป็น ${hpAfter}`,
      `At each move choose the direction with the smaller dp. HP along the path: ${hpBefore}, ending at ${hpAfter} after the exit.`,
    ),
    math: `HP: ${hpBefore} → ${hpAfter}`,
    status: t("ดูเส้นทางสีเขียวบนกระดานดันเจียน", "See the green path on the dungeon board."),
  };
}

function fmt(value) {
  return Number.isFinite(value) ? String(value) : "∞";
}

function signed(value) {
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}