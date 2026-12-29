import {
  MAX_COLS,
  MAX_ROWS,
  MAX_SHIELDS,
  MIN_COLS,
  MIN_ROWS,
  buildSteps,
  generateRandomProblem,
} from "./money-robot-core.js?v=3";
import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js?v=231";

const AUTO_DELAY_MS = 1000;
const DEFAULT_GRID = [
  [-5, 8, 2],
  [8, -9, 7],
  [-3, -8, -8],
];

const PHASES = [
  { key: "init", th: "1. เริ่มที่ (0,0)", en: "1. Start (0,0)" },
  { key: "first-row", th: "2. แถวแรก", en: "2. First row" },
  { key: "first-col", th: "3. คอลัมน์แรก", en: "3. First col" },
  { key: "interior", th: "4. ช่องที่เหลือ", en: "4. Rest" },
  { key: "done", th: "5. สรุปค่าสูงสุด", en: "5. Max result" },
];

function coordText(row, col) {
  return `(${row}, ${col})`;
}

function formatNum(value) {
  if (value === null || !Number.isFinite(value)) return "—";
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}

function formatSigned(value) {
  if (value < 0) return `−${Math.abs(value)}`;
  if (value > 0) return `+${value}`;
  return "0";
}

function displayValue(value) {
  return value < 0 ? `R${Math.abs(value)}` : String(value);
}

function dpText(value) {
  return formatNum(value);
}

function dirShort(dir) {
  if (dir === "up") return t("บน", "top");
  if (dir === "left") return t("ซ้าย", "left");
  return t("เริ่ม", "start");
}

function valueLabel(value) {
  return value < 0
    ? t(`robber (เสีย ${Math.abs(value)})`, `robber (loses ${Math.abs(value)})`)
    : t(`เหรียญ ${value}`, `coins ${value}`);
}

function phaseLabel(phase) {
  if (phase === "init") return t("ขั้นที่ 1 · เริ่มต้นที่ (0,0)", "Phase 1 · Initialize (0,0)");
  if (phase === "first-row") return t("ขั้นที่ 2 · เติมแถวแรก (มาจากซ้ายเท่านั้น)", "Phase 2 · First row (from left only)");
  if (phase === "first-col") return t("ขั้นที่ 3 · เติมคอลัมน์แรก (มาจากบนเท่านั้น)", "Phase 3 · First column (from top only)");
  return t("ขั้นที่ 4 · ช่องที่เหลือ (เลือกค่าที่ดีกว่าจากบน/ซ้าย)", "Phase 4 · Interior cell (best of top/left)");
}

function statBox(label, value, accent = false) {
  const item = element("div", `mr-stat${accent ? " is-accent" : ""}`);
  item.append(
    element("span", "mr-stat-label", label),
    element("strong", "mr-stat-value", String(value)),
  );
  return item;
}

function legendItem(symbol, label, className) {
  const item = element("div", "mr-legend-item");
  item.append(element("span", `mr-swatch ${className}`, symbol));
  item.append(element("span", "mr-legend-label", label));
  return item;
}

function bulletItem(text) {
  return element("li", "mr-bullet-item", text);
}

/**
 * Computes the push-style updates for cell (row, col) matching:
 *   - Init at (0,0)
 *   - First row: from left
 *   - First col: from top
 *   - Interior: bestPrev = max(fromTop, fromLeft) for each k, then push to k and k+1
 */
function buildPhaseBreakdown(grid, dpTable, row, col) {
  const currVal = grid[row][col];
  const groups = [];

  if (row === 0 && col === 0) {
    const updates = [
      {
        targetK: 0,
        value: currVal,
        shield: false,
        eq: formatNum(currVal),
        label: currVal < 0
          ? t("ไม่ neutralize (เก็บค่าลบ)", "Don't neutralize (keep negative)")
          : t("เก็บเหรียญช่องเริ่มต้น", "Collect start cell"),
      },
    ];
    if (currVal < 0) {
      updates.push({
        targetK: 1,
        value: 0,
        shield: true,
        eq: "0",
        label: t("neutralize ช่องเริ่มต้นเป็น 0", "Neutralize start cell to 0"),
      });
    }
    groups.push({
      k: null,
      skipped: false,
      bestPrev: null,
      fromTop: null,
      fromLeft: null,
      pickedDir: null,
      updates,
    });
    return groups;
  }

  for (let k = 0; k <= MAX_SHIELDS; k += 1) {
    const fromTop = row > 0 ? dpTable[row - 1][col][k] : null;
    const fromLeft = col > 0 ? dpTable[row][col - 1][k] : null;
    const topValid = fromTop !== null && Number.isFinite(fromTop);
    const leftValid = fromLeft !== null && Number.isFinite(fromLeft);

    if (!topValid && !leftValid) {
      groups.push({
        k,
        skipped: true,
        fromTop: row > 0 ? fromTop : null,
        fromLeft: col > 0 ? fromLeft : null,
        bestPrev: null,
        pickedDir: null,
        updates: [],
      });
      continue;
    }

    let bestPrev;
    let pickedDir;
    if (row === 0) {
      bestPrev = fromLeft;
      pickedDir = "left";
    } else if (col === 0) {
      bestPrev = fromTop;
      pickedDir = "up";
    } else if (topValid && (!leftValid || fromTop >= fromLeft)) {
      bestPrev = fromTop;
      pickedDir = "up";
    } else {
      bestPrev = fromLeft;
      pickedDir = "left";
    }

    const op = currVal < 0 ? `− ${Math.abs(currVal)}` : `+ ${currVal}`;
    const keepVal = bestPrev + currVal;
    const updates = [
      {
        targetK: k,
        value: keepVal,
        shield: false,
        eq: `${formatNum(bestPrev)} ${op} = ${formatNum(keepVal)}`,
        label: currVal < 0
          ? t("ไม่ neutralize", "Don't neutralize")
          : t("บวกเหรียญเพิ่ม", "Add coins"),
      },
    ];

    if (currVal < 0 && k + 1 <= MAX_SHIELDS) {
      updates.push({
        targetK: k + 1,
        value: bestPrev,
        shield: true,
        eq: `${formatNum(bestPrev)} + 0 = ${formatNum(bestPrev)}`,
        label: t(`neutralize (ใช้สิทธิ์ครั้งที่ ${k + 1})`, `Neutralize (use #${k + 1})`),
      });
    }

    groups.push({
      k,
      skipped: false,
      fromTop: row > 0 ? fromTop : null,
      fromLeft: col > 0 ? fromLeft : null,
      bestPrev,
      pickedDir,
      updates,
    });
  }

  return groups;
}

function buildResultTable(step) {
  const table = element("div", "mr-options mr-final-compare");
  const head = element("div", "mr-option-head mr-final-head");
  head.append(
    element("span", "", t("ระดับ k", "Level k")),
    element("span", "", t(`dp[${step.rows - 1}][${step.cols - 1}][k]`, `dp[${step.rows - 1}][${step.cols - 1}][k]`)),
    element("span", "", t("ความหมาย", "Meaning")),
  );
  table.append(head);

  const meanings = [
    t("ไม่ใช้สิทธิ์ neutralize เลย", "No neutralize used"),
    t("ใช้สิทธิ์ neutralize 1 ครั้ง", "1 neutralize used"),
    t("ใช้สิทธิ์ neutralize 2 ครั้ง", "2 neutralizes used"),
  ];

  for (let k = 0; k <= MAX_SHIELDS; k += 1) {
    const val = step.dpTable[step.rows - 1][step.cols - 1][k];
    const isBest = k === step.answerK;
    const row = element("div", `mr-option-row mr-final-row is-k${k}${isBest ? " is-winner" : ""}`);
    row.append(
      element("span", `mr-k-pill is-k${k}`, `k = ${k}`),
      element("strong", `mr-option-num${Number.isFinite(val) ? "" : " is-muted"}`, dpText(val)),
      element("span", "mr-final-meaning", isBest ? `${meanings[k]} · ${t("สูงสุด ✓", "best ✓")}` : meanings[k]),
    );
    table.append(row);
  }
  return table;
}

function buildCellResultStrip(step) {
  const wrap = element("div", "mr-result-strip");
  const label = element("p", "mr-strip-label", t("ค่าสุดท้ายของช่องนี้หลังอัปเดต", "Final values of this cell after update"));
  const row = element("div", "mr-strip-cells");

  for (let k = 0; k <= MAX_SHIELDS; k += 1) {
    const val = step.dp[k];
    const isValid = Number.isFinite(val);
    const chip = element("div", `mr-strip-chip is-k${k}${isValid ? "" : " is-invalid"}`);
    chip.append(
      element("span", "mr-strip-k", `k = ${k}`),
      element("strong", "mr-strip-v", isValid ? formatNum(val) : "—"),
    );
    row.append(chip);
  }

  wrap.append(label, row);
  return wrap;
}

function buildPushGroupCard(group, row, col) {
  if (group.k === null) {
    const card = element("article", "mr-state-card is-k0");
    const head = element("div", "mr-state-head");
    head.append(
      element("span", "mr-state-code", t(`ค่าเริ่มต้นที่ ${coordText(row, col)}`, `Start value at ${coordText(row, col)}`)),
    );
    card.append(head);

    const list = element("ul", "mr-cand-list");
    for (const u of group.updates) {
      const li = element("li", `mr-cand-row${u.shield ? " is-shield-push" : " is-picked"}`);
      const left = element("div", "mr-cand-main");
      left.append(
        element("span", "mr-cand-dir", u.label),
        element("code", "mr-cand-eq", `dp[0][0][${u.targetK}] = ${u.eq}`),
      );
      const badge = element(
        "span",
        `mr-status-badge ${u.shield ? "is-shield" : "is-picked"}`,
        `k = ${u.targetK}`,
      );
      li.append(left, badge);
      list.append(li);
    }
    card.append(list);
    return card;
  }

  const card = element("article", `mr-state-card is-k${group.k}${group.skipped ? " is-invalid" : ""}`);
  const head = element("div", "mr-state-head");
  const titleWrap = element("div", "mr-state-title-wrap");
  titleWrap.append(
    element("span", `mr-k-pill is-k${group.k}`, `k = ${group.k}`),
    element("span", "mr-state-code", t(`เริ่มจากสถานะที่ใช้สิทธิ์แล้ว ${group.k} ครั้ง`, `From k = ${group.k} state`)),
  );
  head.append(titleWrap);
  card.append(head);

  if (group.skipped) {
    card.append(
      element(
        "p",
        "mr-skipped-note",
        t(
          "ช่องก่อนหน้ายังไปไม่ถึงที่ k นี้ (ค่าเป็น −∞) จึงข้ามไป",
          "Previous cell(s) are unreachable at this k (−∞), so skip.",
        ),
      ),
    );
    return card;
  }

  // Show bestPrev selection cleanly
  const prevBox = element("div", "mr-prev-box");
  if (row === 0) {
    prevBox.append(
      element("span", "mr-prev-label", t("มาจากด้านซ้ายเท่านั้น:", "From left only:")),
      element("code", "mr-prev-eq", `dp[0][${col - 1}][${group.k}] = ${formatNum(group.fromLeft)}`),
    );
  } else if (col === 0) {
    prevBox.append(
      element("span", "mr-prev-label", t("มาจากด้านบนเท่านั้น:", "From top only:")),
      element("code", "mr-prev-eq", `dp[${row - 1}][0][${group.k}] = ${formatNum(group.fromTop)}`),
    );
  } else {
    prevBox.append(
      element("span", "mr-prev-label", t("เลือกค่าที่มากกว่าก่อน:", "Pick larger neighbor first:")),
      element(
        "code",
        "mr-prev-eq",
        `max(${t("บน", "top")} ${formatNum(group.fromTop)}, ${t("ซ้าย", "left")} ${formatNum(group.fromLeft)}) = ${formatNum(group.bestPrev)} (${dirShort(group.pickedDir)})`,
      ),
    );
  }
  card.append(prevBox);

  // Show push updates to k and k+1
  const list = element("ul", "mr-cand-list");
  for (const u of group.updates) {
    const li = element("li", `mr-cand-row${u.shield ? " is-shield-push" : " is-picked"}`);
    const left = element("div", "mr-cand-main");
    const line = element("div", "mr-cand-source");
    line.append(
      element("span", "mr-cand-dir", u.label),
      element("span", `mr-mode-tag${u.shield ? " is-shield" : ""}`, `→ k = ${u.targetK}`),
    );
    left.append(
      line,
      element("code", "mr-cand-eq", `dp[${row}][${col}][${u.targetK}] ← max(เดิม, ${u.eq})`),
    );
    const right = element("div", "mr-cand-status");
    right.append(
      element(
        "span",
        `mr-status-badge ${u.shield ? "is-shield" : "is-picked"}`,
        formatNum(u.value),
      ),
    );
    li.append(left, right);
    list.append(li);
  }
  card.append(list);

  return card;
}

function buildResultBox(step) {
  const box = element("div", "mr-result");
  const shielded = new Set(step.shields.map(([row, col]) => `${row},${col}`));

  box.append(
    element("p", "mr-result-label", t("คำตอบสุดท้าย", "Final answer")),
    element("p", "mr-result-answer", formatNum(step.answer)),
    element("p", "mr-result-sublabel", t("เปรียบเทียบค่าปลายทางทั้ง 3 ระดับ", "Compare goal cell across all 3 levels")),
    buildResultTable(step),
    element("p", "mr-result-sublabel", t("เส้นทางที่ดีที่สุด", "Best path")),
  );

  const path = element("div", "mr-path");
  const terms = [];
  step.path.forEach(([row, col], idx) => {
    if (idx > 0) path.append(element("span", "mr-path-arrow", "→"));
    const isShielded = shielded.has(`${row},${col}`);
    const cellVal = step.grid[row][col];
    const effective = isShielded ? 0 : cellVal;
    terms.push(effective < 0 ? `(−${Math.abs(effective)})` : String(effective));

    const chip = element("span", `mr-path-chip${isShielded ? " is-shield" : ""}`);
    chip.append(element("span", "mr-path-coord", coordText(row, col)));
    chip.append(element("span", "mr-path-val", isShielded ? "0" : formatSigned(cellVal)));
    if (isShielded) {
      chip.append(element("span", "mr-path-shield", t("กัน", "neutralize")));
    }
    path.append(chip);
  });
  box.append(path);
  box.append(element("code", "mr-result-sum", `${terms.join(" + ")} = ${formatNum(step.answer)}`));
  box.append(
    element(
      "p",
      "mr-result-line",
      step.shields.length === 0
        ? t("เส้นทางนี้ไม่ต้องใช้สิทธิ์ neutralize เลย (k = 0)", "This path uses no neutralize (k = 0).")
        : t(
            `ใช้สิทธิ์ neutralize ${step.shields.length}/${MAX_SHIELDS} ครั้ง ที่ช่อง ${step.shields.map(([r, c]) => coordText(r, c)).join(" และ ")}`,
            `Used ${step.shields.length}/${MAX_SHIELDS} neutralizes at ${step.shields.map(([r, c]) => coordText(r, c)).join(" and ")}.`,
          ),
    ),
  );
  return box;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Maximum Amount of Money Robot Can Earn", "Maximum Amount of Money Robot Can Earn"),
    description: t(
      "เดินจากมุมบนซ้าย (0,0) ไปมุมล่างขวา (ลง/ขวาเท่านั้น) เก็บเหรียญและเลือก neutralize ช่องลบได้สูงสุด 2 ครั้ง โดยเติมตาราง 4 ขั้น: จุดเริ่ม → แถวแรก → คอลัมน์แรก → ช่องที่เหลือ",
      "Walk from top-left (0,0) to bottom-right (down/right only), collect coins, and neutralize at most 2 robber cells in 4 phases: start → first row → first column → remaining cells.",
    ),
  });

  let maxRows = MAX_ROWS;
  let maxCols = MAX_COLS;
  let currentGrid = DEFAULT_GRID.map((row) => row.slice());
  let built = buildSteps(currentGrid);
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;
  let correct = false;

  const board = element("div", "mr-board");

  // ─── Input board card ───
  const inputCard = element("section", "mr-card");
  const inputHead = element("div", "mr-card-head");
  inputHead.append(
    element("p", "mr-section-label", t("กระดานโจทย์", "Input board")),
    element("h3", "mr-card-title", t("ตาราง coins", "coins grid")),
  );
  const inputMeta = element("div", "mr-meta");
  const inputSize = element("span", "mr-chip mr-chip-meta", "");
  const inputShields = element("span", "mr-chip mr-chip-meta", "");
  inputMeta.append(inputSize, inputShields);
  const inputGridNode = element("div", "mr-grid mr-input-grid");
  inputGridNode.setAttribute("role", "group");
  inputGridNode.setAttribute("aria-label", t("ตาราง coins", "coins grid"));
  const inputLegend = element("div", "mr-legend");
  inputLegend.append(
    legendItem("+", t("เก็บเงิน", "gain"), "is-positive"),
    legendItem("R", t("robber (ลบ)", "robber"), "is-negative"),
    legendItem("0", t("ศูนย์", "zero"), "is-zero"),
    legendItem("S", t("เริ่ม (0,0)", "start (0,0)"), "is-start-badge"),
    legendItem("G", t("เป้าหมาย", "goal"), "is-end-badge"),
    legendItem("●", t("กำลังคิด", "current"), "is-current"),
    legendItem("→", t("เส้นทาง", "best path"), "is-path"),
    legendItem("★", t("neutralize", "neutralize"), "is-shield"),
  );
  inputCard.append(inputHead, inputMeta, inputGridNode, inputLegend);

  // ─── DP table card ───
  const dpCard = element("section", "mr-card");
  const dpHead = element("div", "mr-card-head");
  dpHead.append(
    element("p", "mr-section-label", t("สถานะคำนวณ", "DP state")),
    element("h3", "mr-card-title", t("ตาราง dp[i][j][k]", "dp[i][j][k] table")),
  );
  const dpCaption = element(
    "p",
    "mr-caption",
    t(
      "k = จำนวนครั้งที่ใช้ neutralize แล้วพอดี (0, 1, 2) · — = ยังไปไม่ถึง (−∞)",
      "k = exact number of neutralizes used (0, 1, 2) · — = unreachable (−∞).",
    ),
  );
  const dpGridNode = element("div", "mr-grid mr-dp-grid");
  dpGridNode.setAttribute("role", "group");
  dpGridNode.setAttribute("aria-label", t("ตาราง dp", "dp table"));
  const dpLegend = element("div", "mr-legend");
  dpLegend.append(
    legendItem("←↑", t("ช่องอ้างอิง", "source"), "is-source"),
    legendItem("●", t("กำลังคิด", "current"), "is-current"),
    legendItem("·", t("ยังไม่คำนวณ", "pending"), "is-pending"),
    legendItem("—", t("ไปไม่ถึง", "unreachable"), "is-invalid"),
    legendItem("k0", t("ใช้ 0 ครั้ง", "0 used"), "is-k0"),
    legendItem("k1", t("ใช้ 1 ครั้ง", "1 used"), "is-k1"),
    legendItem("k2", t("ใช้ 2 ครั้ง", "2 used"), "is-k2"),
    legendItem("✓", t("คำตอบ", "answer"), "is-answer"),
  );
  dpCard.append(dpHead, dpCaption, dpGridNode, dpLegend);

  // ─── Step-by-step walkthrough card ───
  const stepCard = element("section", "mr-step-card");
  const progressTrack = element("div", "mr-progress");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้น", "Walkthrough progress"));
  const progressFill = element("span", "mr-progress-fill");
  progressTrack.append(progressFill);

  const phaseStrip = element("div", "mr-phase-strip");
  const phaseNodes = new Map();
  for (const phase of PHASES) {
    const node = element("span", "mr-phase-chip", t(phase.th, phase.en));
    phaseNodes.set(phase.key, node);
    phaseStrip.append(node);
  }

  const stepHead = element("div", "mr-step-head");
  const stepKicker = element("p", "mr-kicker", "");
  const stepCounter = element("span", "mr-step-counter", "");
  stepHead.append(stepKicker, stepCounter);

  const stepTitle = element("h3", "mr-step-title", "");
  const stepBody = element("div", "mr-step-body");

  const currentDerivation = element("section", "mr-derivation");
  currentDerivation.hidden = true;

  const resultBoxNode = element("div", "mr-result-slot");
  resultBoxNode.hidden = true;

  const statRoot = element("div", "mr-stats");

  const historyWrap = element("details", "mr-history");
  historyWrap.hidden = true;
  const historySummary = element("summary", "mr-history-summary", "");
  const historyList = element("div", "mr-history-list");
  historyWrap.append(historySummary, historyList);

  stepCard.append(
    progressTrack,
    phaseStrip,
    stepHead,
    stepTitle,
    stepBody,
    currentDerivation,
    resultBoxNode,
    statRoot,
    historyWrap,
  );

  board.append(inputCard, dpCard, stepCard);
  shell.board.append(board);

  // ─── Standard action bar (UX_UI_STANDARD.md §3.1) ───
  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  // ─── Sidebar panels ───
  const answerCheck = answerPanel(shell, {
    title: t("เงินที่ได้สูงสุด", "Maximum money"),
    label: t("เงินรวม (จำนวนเต็ม อาจติดลบได้)", "Total money (integer, may be negative)"),
    placeholder: t("เช่น 17", "e.g. 17"),
    type: "number",
    min: -1000000,
    max: 1000000,
    step: 1,
    validate(raw) {
      const text = raw.trim();
      if (text === "") {
        return { ok: false, message: t("กรอกเงินรวมเป็นจำนวนเต็มก่อน", "Enter the total money as a whole number first.") };
      }
      if (!/^[+-]?\d+$/.test(text)) {
        return { ok: false, message: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use a whole number only.") };
      }
      const value = Number(text);
      if (!Number.isSafeInteger(value)) {
        return { ok: false, message: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use a whole number only.") };
      }
      const answer = steps.at(-1).answer;
      if (value !== answer) {
        return {
          ok: false,
          message: t("ยังไม่ถูกต้อง ลองเทียบค่า dp ของมุมล่างขวาทั้ง k = 0, 1, 2", "Not quite — compare k = 0, 1, 2 at the bottom-right cell."),
        };
      }
      correct = true;
      render();
      return { ok: true, message: t(`คำตอบคือ ${answer} — ถูกต้อง!`, `The answer is ${answer} — correct!`) };
    },
  });

  const how = sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก", "Core idea"),
    t("4 ขั้นตอนแบบเข้าใจง่าย", "4 clean phases"),
    t(
      "เก็บค่า dp[i][j][k] = เงินสูงสุดเมื่อถึง (i, j) โดยใช้ neutralize ไปแล้ว k ครั้ง (k = 0, 1, 2) ยอดเงินสะสมสามารถติดลบได้",
      "Store dp[i][j][k] = max money reaching (i, j) using exactly k neutralizes (k = 0, 1, 2). Running totals may be negative.",
    ),
  );
  how.append(
    element(
      "p",
      "mr-side-note",
      t(
        "1. ตั้งค่าเริ่มต้นที่ (0, 0)\n2. เติมแถวแรก (ดูจากซ้าย)\n3. เติมคอลัมน์แรก (ดูจากบน)\n4. เติมช่องที่เหลือจาก max(บน, ซ้าย)\n5. เลือกค่าสูงสุดของมุมล่างขวาจาก k = 0, 1, 2",
        "1. Initialize (0, 0)\n2. Fill first row (from left)\n3. Fill first column (from top)\n4. Fill remaining cells from max(top, left)\n5. Take the max at bottom-right across k = 0, 1, 2",
      ),
    ),
  );

  sidePanel(
    shell.sidebar,
    t("กฎการเปลี่ยนสถานะ", "Transition rule"),
    t("เมื่อเจอช่องลบเลือกได้ 2 ทาง", "Two choices on negative cells"),
    t(
      "จากค่าดีที่สุดก่อนหน้า (bestPrev) ที่ระดับ k:\n• ไม่ neutralize → นำ bestPrev + ค่าช่อง ไปอัปเดตระดับ k\n• neutralize (ถ้าค่าช่อง < 0 และ k < 2) → นำ bestPrev ไปอัปเดตระดับ k+1",
      "From the best previous value (bestPrev) at level k:\n• Don't neutralize → update level k with bestPrev + cell\n• Neutralize (if cell < 0 and k < 2) → update level k+1 with bestPrev",
    ),
  );

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่า", "Settings"), t("เพดานขนาดกระดาน", "Board size limits"));
  const rowsField = element("label", "module-field", t(`เพดานแถว (${MIN_ROWS}–${MAX_ROWS})`, `Max rows (${MIN_ROWS}–${MAX_ROWS})`));
  const rowsInput = element("input", "module-input", "");
  rowsInput.type = "number";
  rowsInput.value = String(maxRows);
  rowsInput.min = String(MIN_ROWS);
  rowsInput.max = String(MAX_ROWS);
  rowsInput.step = "1";
  rowsField.append(rowsInput);
  const colsField = element("label", "module-field", t(`เพดานคอลัมน์ (${MIN_COLS}–${MAX_COLS})`, `Max columns (${MIN_COLS}–${MAX_COLS})`));
  const colsInput = element("input", "module-input", "");
  colsInput.type = "number";
  colsInput.value = String(maxCols);
  colsInput.min = String(MIN_COLS);
  colsInput.max = String(MAX_COLS);
  colsInput.step = "1";
  colsField.append(colsInput);
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าที่กรอกคือเพดาน (ขอบเขตบน) การสุ่มจะเลือกขนาดจริงระหว่าง 1 ถึงเพดานแล้วสุ่มค่าในกระดาน",
      "These values are ceilings (upper bounds). Randomize chooses an actual size from 1 up to each ceiling.",
    ),
  );
  const settingsStatus = element("p", "mr-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  const applyButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(rowsField, colsField, settingsHint, applyButton, settingsStatus);
  [rowsInput, colsInput].forEach((input) => input.addEventListener("input", () => input.setCustomValidity("")));

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เวลาและพื้นที่", "Time & space"),
    t(
      "แต่ละช่องคำนวณเพียง 3 ระดับ (k = 0, 1, 2) ครั้งเดียว",
      "Each cell processes only 3 levels (k = 0, 1, 2) once.",
    ),
    [
      [t("DP นี้", "this DP"), t("O(m·n·3)", "O(m·n·3)"), t("3 สถานะต่อช่อง", "3 states per cell")],
      [t("ลองทั้งหมด", "brute force"), t("exponential", "exponential"), t("ลองทุกเส้นทางและทุกชุดสิทธิ์", "all paths & shield subsets")],
      [t("พื้นที่", "space"), t("O(m·n·3)", "O(m·n·3)"), t("ตาราง dp 3 มิติ", "3D dp table")],
    ],
  );

  // ─── Render helpers ───
  function renderPhaseStrip(step) {
    const activeKey = step.kind === "done" ? "done" : step.kind === "cell" ? step.phase : null;
    const order = PHASES.map((p) => p.key);
    const activeIdx = activeKey ? order.indexOf(activeKey) : -1;

    PHASES.forEach((p, idx) => {
      const node = phaseNodes.get(p.key);
      node.classList.toggle("is-active", idx === activeIdx);
      node.classList.toggle("is-done", activeIdx > idx);
    });
  }

  function renderInput(step) {
    inputGridNode.style.setProperty("--cols", String(step.cols));
    const pathSet = new Set((step.path || []).map(([row, col]) => `${row},${col}`));
    const shieldSet = new Set((step.shields || []).map(([row, col]) => `${row},${col}`));
    const done = step.kind === "done";
    const cells = [];

    for (let row = 0; row < step.rows; row += 1) {
      for (let col = 0; col < step.cols; col += 1) {
        const value = step.grid[row][col];
        const key = `${row},${col}`;
        const classes = ["mr-cell", value < 0 ? "is-negative" : value > 0 ? "is-positive" : "is-zero"];
        const hasStart = row === 0 && col === 0;
        const hasEnd = row === step.rows - 1 && col === step.cols - 1;
        const hasShield = done && shieldSet.has(key);
        const isCurrent = step.kind === "cell" && step.row === row && step.col === col;
        const isSource = step.kind === "cell" && (
          (row === step.row - 1 && col === step.col) ||
          (row === step.row && col === step.col - 1)
        );
        if (hasStart) classes.push("is-start");
        if (hasEnd) classes.push("is-end");
        if (isSource) classes.push("is-source");
        if (isCurrent) classes.push("is-current");
        if (done && pathSet.has(key)) classes.push("is-path");
        if (hasShield) classes.push("is-shield");

        const cell = element("div", classes.join(" "));
        const head = element("div", "mr-cell-head");
        head.append(element("span", "mr-coord", coordText(row, col)));
        const badges = element("span", "mr-cell-badges");
        if (hasStart) badges.append(element("span", "mr-badge is-start-badge", "S"));
        if (hasEnd) badges.append(element("span", "mr-badge is-end-badge", "G"));
        if (hasShield) {
          const shield = element("span", "mr-badge is-shield-badge", "★");
          shield.setAttribute("aria-label", t("neutralize", "neutralized"));
          badges.append(shield);
        }
        if (badges.childElementCount > 0) head.append(badges);
        cell.append(head);

        cell.append(element("span", value < 0 ? "mr-value mr-robber" : "mr-value", displayValue(value)));

        let label = t(
          `ช่อง ${coordText(row, col)} ${valueLabel(value)}`,
          `Cell ${coordText(row, col)} ${valueLabel(value)}`,
        );
        if (hasStart) label += ` · ${t("จุดเริ่ม", "start")}`;
        if (hasEnd) label += ` · ${t("เป้าหมาย", "goal")}`;
        if (isCurrent) label += ` · ${t("กำลังคำนวณ", "current cell")}`;
        if (isSource) label += ` · ${t("ช่องอ้างอิง", "source cell")}`;
        if (done && pathSet.has(key)) label += ` · ${t("อยู่ในเส้นทางที่ดีที่สุด", "on best path")}`;
        if (hasShield) label += ` · ${t("neutralize", "neutralized")}`;
        cell.setAttribute("aria-label", label);
        cells.push(cell);
      }
    }

    inputGridNode.replaceChildren(...cells);
    inputSize.textContent = t(`ขนาด ${step.rows}×${step.cols}`, `size ${step.rows}×${step.cols}`);
    inputShields.textContent = t(`neutralize สูงสุด ${MAX_SHIELDS}`, `max neutralizes ${MAX_SHIELDS}`);
  }

  function renderDp(step) {
    dpGridNode.style.setProperty("--cols", String(step.cols));
    const pathSet = new Set((step.path || []).map(([row, col]) => `${row},${col}`));
    const shieldSet = new Set((step.shields || []).map(([row, col]) => `${row},${col}`));
    const done = step.kind === "done";
    const cells = [];

    for (let row = 0; row < step.rows; row += 1) {
      for (let col = 0; col < step.cols; col += 1) {
        const values = step.dpTable[row][col];
        const key = `${row},${col}`;
        const classes = ["mr-dp-cell"];
        const isCurrent = step.kind === "cell" && step.row === row && step.col === col;
        const isSource = step.kind === "cell" && (
          (row === step.row - 1 && col === step.col) ||
          (row === step.row && col === step.col - 1)
        );
        const isPending = values.every((value) => value === null);
        classes.push(isPending ? "is-pending" : "is-computed");
        if (isSource) classes.push("is-source");
        if (isCurrent) classes.push("is-current");
        if (done && pathSet.has(key)) classes.push("is-path");
        if (done && shieldSet.has(key)) classes.push("is-shield");
        if (done && row === step.rows - 1 && col === step.cols - 1) classes.push("is-answer");

        const cell = element("div", classes.join(" "));
        cell.append(element("span", "mr-dp-coord", coordText(row, col)));

        if (isPending) {
          cell.append(element("span", "mr-dp-pending", "·"));
        } else {
          const stack = element("div", "mr-dp-stack");
          for (let k = 0; k <= MAX_SHIELDS; k += 1) {
            const val = values[k];
            const isValid = Number.isFinite(val);
            const isWinnerRow = done && row === step.rows - 1 && col === step.cols - 1 && k === step.answerK;
            const rowLine = element(
              "div",
              `mr-dp-row is-k${k}${!isValid ? " is-invalid" : ""}${isWinnerRow ? " is-winner-k" : ""}`,
            );
            rowLine.append(
              element("i", "", `k${k}`),
              element("strong", "", isValid ? formatNum(val) : "—"),
            );
            stack.append(rowLine);
          }
          cell.append(stack);
        }

        let label = isPending
          ? t(`dp ช่อง ${coordText(row, col)} ยังไม่คำนวณ`, `dp cell ${coordText(row, col)} not calculated`)
          : t(
              `dp ช่อง ${coordText(row, col)}: k=0 ${dpText(values[0])}, k=1 ${dpText(values[1])}, k=2 ${dpText(values[2])}`,
              `dp cell ${coordText(row, col)}: k=0 ${dpText(values[0])}, k=1 ${dpText(values[1])}, k=2 ${dpText(values[2])}`,
            );
        if (isCurrent) label += ` · ${t("กำลังคำนวณ", "current cell")}`;
        if (isSource) label += ` · ${t("ช่องอ้างอิง", "source cell")}`;
        if (done && row === step.rows - 1 && col === step.cols - 1) {
          label += ` · ${t(`คำตอบ (k=${step.answerK})`, `answer (k=${step.answerK})`)}`;
        }
        cell.setAttribute("aria-label", label);
        cells.push(cell);
      }
    }

    dpGridNode.replaceChildren(...cells);
  }

  function renderCurrentDerivation(step) {
    if (step.kind !== "cell") {
      currentDerivation.replaceChildren();
      currentDerivation.hidden = true;
      return;
    }

    currentDerivation.hidden = false;
    const head = element("div", "mr-derivation-head");
    head.append(
      element("p", "mr-section-label", t("แจกแจงการอัปเดต", "Update breakdown")),
      element(
        "h4",
        "mr-derivation-title",
        step.phase === "init"
          ? t("ตั้งค่าเริ่มต้นที่ (0, 0)", "Initialize (0, 0)")
          : t(
              `ส่งต่อค่าจากแต่ละระดับ k = 0 → 1 → 2 เข้าช่อง ${coordText(step.row, step.col)}`,
              `Propagate from k = 0 → 1 → 2 into cell ${coordText(step.row, step.col)}`,
            ),
      ),
    );

    const groups = buildPhaseBreakdown(step.grid, step.dpTable, step.row, step.col);
    const grid = element("div", "mr-state-grid");
    for (const group of groups) {
      grid.append(buildPushGroupCard(group, step.row, step.col));
    }

    currentDerivation.replaceChildren(head, grid, buildCellResultStrip(step));
  }

  function renderHistory(step) {
    if (step.kind === "intro") {
      historyWrap.hidden = true;
      historyList.replaceChildren();
      return;
    }

    const computedCells = [];
    for (let row = 0; row < step.rows; row += 1) {
      for (let col = 0; col < step.cols; col += 1) {
        if (step.kind === "cell" && row === step.row && col === step.col) continue;
        const vals = step.dpTable[row][col];
        if (!vals.every((v) => v === null)) computedCells.push({ row, col });
      }
    }

    if (computedCells.length === 0) {
      historyWrap.hidden = true;
      historyList.replaceChildren();
      return;
    }

    historyWrap.hidden = false;
    historySummary.textContent = t(
      `ดูวิธีคิดช่องที่คำนวณแล้ว (${computedCells.length} ช่อง)`,
      `Show previously computed cells (${computedCells.length} cells)`,
    );

    const pathSet = new Set((step.path || []).map(([r, c]) => `${r},${c}`));
    const shieldSet = new Set((step.shields || []).map(([r, c]) => `${r},${c}`));
    const items = [];

    for (const { row, col } of computedCells) {
      const key = `${row},${col}`;
      const isPath = step.kind === "done" && pathSet.has(key);
      const isShield = step.kind === "done" && shieldSet.has(key);
      const isAnswer = step.kind === "done" && row === step.rows - 1 && col === step.cols - 1;

      const details = element(
        "details",
        `mr-history-cell${isPath ? " is-path" : ""}${isShield ? " is-shield" : ""}${isAnswer ? " is-answer" : ""}`,
      );
      const tags = [];
      if (isAnswer) tags.push(t("คำตอบ", "answer"));
      else if (isPath) tags.push(t("เส้นทาง", "path"));
      if (isShield) tags.push(t("neutralize", "neutralize"));

      const summary = element("summary", "mr-history-cell-summary");
      summary.append(
        element("span", "mr-history-cell-title", `${coordText(row, col)} = ${displayValue(step.grid[row][col])}`),
        element(
          "span",
          "mr-history-cell-dp",
          `k0: ${dpText(step.dpTable[row][col][0])} · k1: ${dpText(step.dpTable[row][col][1])} · k2: ${dpText(step.dpTable[row][col][2])}`,
        ),
      );
      if (tags.length > 0) {
        summary.append(element("span", "mr-history-cell-tag", tags.join(" · ")));
      }
      details.append(summary);

      const inner = element("div", "mr-history-cell-body");
      const groups = buildPhaseBreakdown(step.grid, step.dpTable, row, col);
      for (const group of groups) {
        inner.append(buildPushGroupCard(group, row, col));
      }
      details.append(inner);
      items.push(details);
    }

    historyList.replaceChildren(...items);
  }

  function renderStepCard(step) {
    const total = steps.length;
    progressFill.style.width = `${total > 1 ? ((stepIndex + 1) / total) * 100 : 100}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));

    renderPhaseStrip(step);
    stepCounter.textContent = t(`ขั้น ${stepIndex + 1} / ${total}`, `Step ${stepIndex + 1} / ${total}`);
    stepBody.replaceChildren();

    if (step.kind === "intro") {
      stepKicker.textContent = t("ภาพรวมวิธีคิด", "Overview");
      stepTitle.textContent = t(
        `เดินเก็บเหรียญบนกระดาน ${step.rows}×${step.cols} (แบ่งเป็น 4 ช่วง)`,
        `Walk the ${step.rows}×${step.cols} board in 4 phases`,
      );

      const bullets = element("ul", "mr-bullets");
      bullets.append(
        bulletItem(t(
          "dp[i][j][k] = เงินสูงสุดเมื่อถึงช่อง (i, j) โดยใช้ neutralize ไปแล้ว k ครั้ง (k = 0, 1, 2) · ยอดติดลบได้",
          "dp[i][j][k] = max money at cell (i, j) using exactly k neutralizes (k = 0, 1, 2) · negative totals allowed.",
        )),
        bulletItem(t(
          "ช่วงที่ 1 — เริ่มต้นที่ (0, 0): ถ้าติดลบเลือกได้ทั้งเก็บ (k = 0) หรือ neutralize เป็น 0 (k = 1)",
          "Phase 1 — Start at (0, 0): if negative, you may keep it (k = 0) or neutralize to 0 (k = 1).",
        )),
        bulletItem(t(
          "ช่วงที่ 2–3 — เติมแถวแรก (มาจากซ้าย) และคอลัมน์แรก (มาจากบน)",
          "Phases 2–3 — Fill first row (from left) and first column (from top).",
        )),
        bulletItem(t(
          "ช่วงที่ 4 — ช่องที่เหลือ: หยิบค่าที่มากกว่าจากบนหรือซ้ายก่อน แล้วส่งต่อไปยัง k (ไม่ neutralize) และ k+1 (ถ้าช่องติดลบและ neutralize)",
          "Phase 4 — Remaining cells: pick max(top, left) first, then push to k (keep) and k+1 (if negative & neutralize).",
        )),
        bulletItem(t(
          "สุดท้าย — เลือกค่ามากที่สุดที่มุมล่างขวาจาก k = 0, 1, 2",
          "Finally — take the maximum across k = 0, 1, 2 at the bottom-right corner.",
        )),
      );

      stepBody.append(
        bullets,
        element(
          "p",
          "mr-step-hint",
          t(
            'กด "ขั้นถัดไป" หรือ "เล่นอัตโนมัติ" เพื่อดูการเติมตารางทีละช่อง',
            'Press "Next step" or "Auto play" to watch the table fill cell by cell.',
          ),
        ),
      );
    } else if (step.kind === "cell") {
      stepKicker.textContent = phaseLabel(step.phase);
      stepTitle.textContent = step.value < 0
        ? t(
            `ช่อง ${coordText(step.row, step.col)} = R${Math.abs(step.value)} (robber ลบ ${Math.abs(step.value)})`,
            `Cell ${coordText(step.row, step.col)} = R${Math.abs(step.value)} (robber −${Math.abs(step.value)})`,
          )
        : t(
            `ช่อง ${coordText(step.row, step.col)} = ${formatSigned(step.value)}`,
            `Cell ${coordText(step.row, step.col)} = ${formatSigned(step.value)}`,
          );

      const leadText = step.phase === "init"
        ? step.value < 0
          ? t(
              "ช่องเริ่มต้นติดลบ จึงตั้งค่าได้ 2 ทาง: เก็บค่าลบไว้ที่ k = 0 หรือ neutralize ให้เป็น 0 ที่ k = 1 (ส่วน k = 2 ยังไม่ถูกใช้)",
              "The start cell is negative, so we set two states: keep the negative value at k = 0, or neutralize to 0 at k = 1 (k = 2 stays unreachable).",
            )
          : t(
              "ช่องเริ่มต้นไม่ติดลบ จึงเก็บค่าไว้ที่ k = 0 เท่านั้น (k = 1 และ k = 2 ยังไปไม่ถึง)",
              "The start cell is non-negative, so we only set k = 0 (k = 1 and k = 2 stay unreachable).",
            )
        : step.value < 0
          ? t(
              "ช่องนี้เป็นค่าลบ — สำหรับแต่ละระดับ k ที่ไปถึงได้ เราเลือกไม่ neutralize (อยู่ k เดิม) หรือ neutralize (ขยับไป k + 1)",
              "This cell is negative — from each reachable k, we can either keep the penalty (stay at k) or neutralize (move to k + 1).",
            )
          : t(
              "ช่องนี้ไม่ติดลบ — สำหรับแต่ละระดับ k ที่ไปถึงได้ บวกค่าช่องนี้เข้าไปที่ระดับ k เดิม (ไม่ต้องใช้ neutralize)",
              "This cell is non-negative — from each reachable k, just add the value at the same level k (no neutralize needed).",
            );
      stepBody.append(element("p", "mr-step-lead", leadText));
    } else {
      stepKicker.textContent = t("ขั้นที่ 5 · สรุปผล", "Phase 5 · Final result");
      stepTitle.textContent = t(
        `คำตอบสูงสุด = ${formatNum(step.answer)} (ที่ k = ${step.answerK})`,
        `Maximum answer = ${formatNum(step.answer)} (at k = ${step.answerK})`,
      );
      stepBody.append(
        element(
          "p",
          "mr-step-lead",
          t(
            `เติมครบทั้ง ${step.rows * step.cols} ช่องแล้ว · เลือกค่าสูงสุดจาก dp[${step.rows - 1}][${step.cols - 1}][0..2]`,
            `All ${step.rows * step.cols} cells are filled · pick the max from dp[${step.rows - 1}][${step.cols - 1}][0..2].`,
          ),
        ),
      );
    }

    if (step.kind === "done") {
      resultBoxNode.replaceChildren(buildResultBox(step));
      resultBoxNode.hidden = false;
    } else {
      resultBoxNode.replaceChildren();
      resultBoxNode.hidden = true;
    }
  }

  function renderStats(step) {
    const totalCells = step.rows * step.cols;
    const computed = step.kind === "intro" ? 0 : step.kind === "done" ? totalCells : step.computed;
    const cellBest = step.kind === "cell"
      ? Math.max(...step.dp.filter(Number.isFinite))
      : step.kind === "done"
        ? step.answer
        : null;
    const goalBest = step.kind === "done"
      ? step.answer
      : step.kind === "cell" && step.row === step.rows - 1 && step.col === step.cols - 1
        ? Math.max(...step.dp.filter(Number.isFinite))
        : null;
    const shieldsUsed = step.kind === "done" ? step.answerK : null;

    statRoot.replaceChildren(
      statBox(t("ช่องที่เติมแล้ว", "Cells filled"), `${computed} / ${totalCells}`),
      statBox(t("ค่าสูงสุดของช่องนี้", "Best at current cell"), dpText(cellBest), Number.isFinite(cellBest)),
      statBox(t("คำตอบปลายทาง", "Goal answer"), dpText(goalBest), Number.isFinite(goalBest)),
      statBox(
        t("ใช้ neutralize", "Neutralizes used"),
        shieldsUsed === null ? "—" : `${shieldsUsed} / ${MAX_SHIELDS}`,
      ),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";

    renderInput(step);
    renderDp(step);
    renderStepCard(step);
    renderCurrentDerivation(step);
    renderStats(step);
    renderHistory(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.toggle("is-active", autoTimer !== null);

    if (done) {
      setStatus(
        shell,
        t(
          `เสร็จสิ้น: ค่าสูงสุด = ${formatNum(step.answer)} (ใช้ neutralize ${step.answerK} ครั้ง)`,
          `Finished: maximum = ${formatNum(step.answer)} (${step.answerK} neutralizes used).`,
        ),
        "success",
      );
      showFeedback(shell, "success", t(`คำตอบคือ ${formatNum(step.answer)}`, `The answer is ${formatNum(step.answer)}.`));
    } else if (correct) {
      setStatus(
        shell,
        t(`ตอบถูกต้องแล้ว: ${formatNum(steps.at(-1).answer)}`, `Correct: ${formatNum(steps.at(-1).answer)}.`),
        "success",
      );
      showFeedback(
        shell,
        "success",
        t(`ตอบถูกต้องแล้ว! คำตอบคือ ${formatNum(steps.at(-1).answer)}`, `Correct! The answer is ${formatNum(steps.at(-1).answer)}.`),
      );
    } else {
      setStatus(
        shell,
        stepIndex === 0
          ? t(
              `กระดาน ${step.rows}×${step.cols} พร้อมแล้ว · กดขั้นถัดไปหรือเล่นอัตโนมัติเพื่อเริ่ม`,
              `Board ${step.rows}×${step.cols} ready · press Next step or Auto play to start.`,
            )
          : t(
              `ขั้น ${stepIndex + 1} / ${steps.length} · ${phaseLabel(step.phase)} · ${coordText(step.row, step.col)}`,
              `Step ${stepIndex + 1} / ${steps.length} · ${phaseLabel(step.phase)} · ${coordText(step.row, step.col)}`,
            ),
        "",
      );
      clearFeedback(shell);
    }
  }

  function clearUnsolvedAnswer() {
    if (
      !answerCheck.isSolved() &&
      !answerCheck.message.hidden &&
      answerCheck.message.dataset.kind === "error"
    ) {
      answerCheck.reset();
    }
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    clearUnsolvedAnswer();
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    clearUnsolvedAnswer();
    stepIndex = next;
    render();
  }

  function showResult() {
    stopAuto();
    clearUnsolvedAnswer();
    stepIndex = steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    correct = false;
    answerCheck.reset();
    render();
  }

  function generateRandomBoard() {
    const rows = MIN_ROWS + Math.floor(Math.random() * (maxRows - MIN_ROWS + 1));
    const cols = MIN_COLS + Math.floor(Math.random() * (maxCols - MIN_COLS + 1));
    return generateRandomProblem(rows, cols).grid;
  }

  function setBoard(nextGrid, note) {
    stopAuto();
    currentGrid = nextGrid;
    built = buildSteps(currentGrid);
    steps = built.steps;
    stepIndex = 0;
    correct = false;
    answerCheck.reset();
    render();
    setStatus(shell, note, "");
  }

  function readLimit(input, min, max) {
    const text = input.value.trim();
    if (text === "") return null;
    const value = Number(text);
    return Number.isInteger(value) && value >= min && value <= max ? value : null;
  }

  function applyLimits() {
    const nextRows = readLimit(rowsInput, MIN_ROWS, MAX_ROWS);
    const nextCols = readLimit(colsInput, MIN_COLS, MAX_COLS);
    const validRows = nextRows !== null;
    const validCols = nextCols !== null;
    rowsInput.setCustomValidity(
      validRows ? "" : t(`ใส่จำนวนเต็ม ${MIN_ROWS}–${MAX_ROWS}`, `Enter a whole number ${MIN_ROWS}–${MAX_ROWS}.`),
    );
    colsInput.setCustomValidity(
      validCols ? "" : t(`ใส่จำนวนเต็ม ${MIN_COLS}–${MAX_COLS}`, `Enter a whole number ${MIN_COLS}–${MAX_COLS}.`),
    );
    if (!validRows || !validCols || !rowsInput.reportValidity() || !colsInput.reportValidity()) {
      settingsStatus.textContent = t(
        "ยังใช้กระดานเดิม เพราะค่าเพดานอยู่นอกช่วงที่อนุญาต",
        "Keeping the current board because the limits are outside the allowed range.",
      );
      return;
    }

    settingsStatus.textContent = "";
    maxRows = nextRows;
    maxCols = nextCols;
    const nextGrid = generateRandomBoard();
    setBoard(
      nextGrid,
      t(
        `ใช้เพดานใหม่: แถว ≤ ${maxRows} · คอลัมน์ ≤ ${maxCols} · สร้าง ${nextGrid.length}×${nextGrid[0].length}`,
        `New ceilings: rows ≤ ${maxRows} · cols ≤ ${maxCols} · created ${nextGrid.length}×${nextGrid[0].length}`,
      ),
    );
  }

  function randomize() {
    stopAuto();
    const nextGrid = generateRandomBoard();
    setBoard(
      nextGrid,
      t(
        `สร้างโจทย์ใหม่ ${nextGrid.length}×${nextGrid[0].length} · เพดานแถว ≤ ${maxRows} · คอลัมน์ ≤ ${maxCols}`,
        `New problem ${nextGrid.length}×${nextGrid[0].length} · row ceiling ≤ ${maxRows} · column ceiling ≤ ${maxCols}`,
      ),
    );
  }

  function onKeyDown(event) {
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
  }
  window.addEventListener("keydown", onKeyDown);

  render();
}
