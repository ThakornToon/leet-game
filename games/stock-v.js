import {
  MAX_DAYS,
  MAX_K,
  MIN_DAYS,
  MIN_K,
  STATE_FLAT,
  STATE_LONG,
  STATE_SHORT,
  buildSteps,
  generateRandomProblem,
} from "./stock-v-core.js?v=2";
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

const AUTO_DELAY_MS = 1050;
const DEFAULT_PRICES = [1, 7, 9, 8, 2];
const DEFAULT_K = 2;

const PHASES = [
  { key: "base", th: "1. กรณีฐาน (วันที่ 0)", en: "1. Base case (day 0)" },
  { key: "day", th: "2. ไล่วันที่ 1 → วัน n", en: "2. Forward day 1 → n" },
  { key: "done", th: "3. สรุป dp[n][0][0]", en: "3. Final dp[n][0][0]" },
];

function formatNum(value) {
  if (value === null || !Number.isFinite(value)) return "—";
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}

function stateShort(z) {
  if (z === STATE_FLAT) return t("ว่าง", "Flat");
  if (z === STATE_LONG) return "Long";
  return "Short";
}

function statBox(label, value, accent = false) {
  const item = element("div", `sv-stat${accent ? " is-accent" : ""}`);
  item.append(
    element("span", "sv-stat-label", label),
    element("strong", "sv-stat-value", String(value)),
  );
  return item;
}

function legendItem(symbol, label, className) {
  const item = element("div", "sv-legend-item");
  item.append(element("span", `sv-swatch ${className}`, symbol));
  item.append(element("span", "sv-legend-label", label));
  return item;
}

function bulletItem(text) {
  return element("li", "sv-bullet-item", text);
}

function buildDayBreakdown(step, day, j) {
  const p = step.prices[day - 1];
  const prevDay = step.dpTable[day - 1];
  const k = step.k;
  const res = [];

  // State 0: Flat (idle, close Long from yesterday, or close Short from yesterday)
  const flatCands = [
    {
      label: t("อยู่เฉยๆ (ไม่ทำอะไร)", "Idle (do nothing)"),
      eq: `dp[${day - 1}][${j}][0] = ${formatNum(prevDay[j][STATE_FLAT])}`,
      value: prevDay[j][STATE_FLAT],
    },
    {
      label: t("จบช่วง buy จากเมื่อวาน (ขายปิด)", "Close yesterday's Long (sell)"),
      eq: Number.isFinite(prevDay[j][STATE_LONG])
        ? `dp[${day - 1}][${j}][1] + ${p} = ${formatNum(prevDay[j][STATE_LONG])} + ${p} = ${formatNum(prevDay[j][STATE_LONG] + p)}`
        : `dp[${day - 1}][${j}][1] + ${p} = —`,
      value: Number.isFinite(prevDay[j][STATE_LONG]) ? prevDay[j][STATE_LONG] + p : -Infinity,
    },
    {
      label: t("จบช่วง short sell จากเมื่อวาน (ซื้อคืนปิด)", "Close yesterday's Short (buy back)"),
      eq: Number.isFinite(prevDay[j][STATE_SHORT])
        ? `dp[${day - 1}][${j}][2] − ${p} = ${formatNum(prevDay[j][STATE_SHORT])} − ${p} = ${formatNum(prevDay[j][STATE_SHORT] - p)}`
        : `dp[${day - 1}][${j}][2] − ${p} = —`,
      value: Number.isFinite(prevDay[j][STATE_SHORT]) ? prevDay[j][STATE_SHORT] - p : -Infinity,
    },
  ];
  res.push({ z: STATE_FLAT, cands: flatCands, result: step.dpTable[day][j][STATE_FLAT] });

  // State 1: Long (keep holding, or start buying from state 0 with j+1)
  const longCands = [
    {
      label: t("ค้างช่วง buy ต่อจากเมื่อวาน", "Keep holding Long from yesterday"),
      eq: Number.isFinite(prevDay[j][STATE_LONG])
        ? `dp[${day - 1}][${j}][1] = ${formatNum(prevDay[j][STATE_LONG])}`
        : `dp[${day - 1}][${j}][1] = —`,
      value: prevDay[j][STATE_LONG],
    },
  ];
  if (j < k) {
    const openLongVal = Number.isFinite(prevDay[j + 1][STATE_FLAT])
      ? prevDay[j + 1][STATE_FLAT] - p
      : -Infinity;
    longCands.push({
      label: t("เริ่มซื้อใหม่ (หัก 1 สิทธิ์จาก j+1)", "Open Long (use 1 tx from j+1)"),
      eq: Number.isFinite(prevDay[j + 1][STATE_FLAT])
        ? `dp[${day - 1}][${j + 1}][0] − ${p} = ${formatNum(prevDay[j + 1][STATE_FLAT])} − ${p} = ${formatNum(openLongVal)}`
        : `dp[${day - 1}][${j + 1}][0] − ${p} = —`,
      value: openLongVal,
    });
  }
  res.push({ z: STATE_LONG, cands: longCands, result: step.dpTable[day][j][STATE_LONG] });

  // State 2: Short (keep holding, or start shorting from state 0 with j+1)
  const shortCands = [
    {
      label: t("ค้างช่วง short sell ต่อจากเมื่อวาน", "Keep holding Short from yesterday"),
      eq: Number.isFinite(prevDay[j][STATE_SHORT])
        ? `dp[${day - 1}][${j}][2] = ${formatNum(prevDay[j][STATE_SHORT])}`
        : `dp[${day - 1}][${j}][2] = —`,
      value: prevDay[j][STATE_SHORT],
    },
  ];
  if (j < k) {
    const openShortVal = Number.isFinite(prevDay[j + 1][STATE_FLAT])
      ? prevDay[j + 1][STATE_FLAT] + p
      : -Infinity;
    shortCands.push({
      label: t("เริ่มขายชอร์ตใหม่ (หัก 1 สิทธิ์จาก j+1)", "Open Short (use 1 tx from j+1)"),
      eq: Number.isFinite(prevDay[j + 1][STATE_FLAT])
        ? `dp[${day - 1}][${j + 1}][0] + ${p} = ${formatNum(prevDay[j + 1][STATE_FLAT])} + ${p} = ${formatNum(openShortVal)}`
        : `dp[${day - 1}][${j + 1}][0] + ${p} = —`,
      value: openShortVal,
    });
  }
  res.push({ z: STATE_SHORT, cands: shortCands, result: step.dpTable[day][j][STATE_SHORT] });

  return res;
}

function buildStateBlock(stateInfo, day, j) {
  const isValid = stateInfo.result !== null && Number.isFinite(stateInfo.result);
  const block = element("article", `sv-state-card is-z${stateInfo.z}${isValid ? "" : " is-invalid"}`);

  const head = element("div", "sv-state-head");
  const titleWrap = element("div", "sv-state-title-wrap");
  titleWrap.append(
    element("span", `sv-z-pill is-z${stateInfo.z}`, `z=${stateInfo.z} ${stateShort(stateInfo.z)}`),
    element("code", "sv-state-code", `dp[${day}][${j}][${stateInfo.z}]`),
  );
  head.append(
    titleWrap,
    element(
      "span",
      `sv-state-result${isValid ? " is-valid" : " is-invalid"}`,
      isValid ? `= ${formatNum(stateInfo.result)}` : "—",
    ),
  );
  block.append(head);

  const list = element("ul", "sv-cand-list");
  let pickedOnce = false;
  for (const cand of stateInfo.cands) {
    const valid = Number.isFinite(cand.value);
    const isBest = !pickedOnce && isValid && valid && cand.value === stateInfo.result;
    if (isBest) pickedOnce = true;

    const li = element("li", `sv-cand-row${isBest ? " is-picked" : ""}${valid ? "" : " is-cut"}`);
    const left = element("div", "sv-cand-main");
    left.append(
      element("span", "sv-cand-dir", cand.label),
      element("code", "sv-cand-eq", cand.eq),
    );
    const badge = element(
      "span",
      `sv-status-badge${isBest ? " is-picked" : valid ? " is-alt" : " is-cut"}`,
      isBest ? t("เลือก ✓", "Best ✓") : valid ? t("น้อยกว่า", "Lower") : t("ไปไม่ถึง", "N/A"),
    );
    li.append(left, badge);
    list.append(li);
  }
  block.append(list);

  return block;
}

function buildResultBox(step) {
  const box = element("div", "sv-result");
  box.append(
    element("p", "sv-result-label", t("กำไรสูงสุดทั้งหมด", "Maximum total profit")),
    element("p", "sv-result-answer", formatNum(step.answer)),
    element("p", "sv-result-sublabel", t("รายการธุรกรรมที่เลือก", "Optimal transactions")),
  );

  if (step.trades.length === 0) {
    box.append(
      element(
        "p",
        "sv-result-line",
        t("ไม่ทำธุรกรรมใด ๆ ได้กำไร 0", "No transactions executed — profit is 0."),
      ),
    );
    return box;
  }

  const list = element("div", "sv-trade-list");
  const terms = [];
  step.trades.forEach((tr, idx) => {
    terms.push(String(tr.profit));
    const card = element("div", `sv-trade-card is-${tr.type}`);
    const top = element("div", "sv-trade-head");
    top.append(
      element(
        "span",
        `sv-trade-type is-${tr.type}`,
        tr.type === "long"
          ? t(`#${idx + 1} Long (ซื้อ→ขาย)`, `#${idx + 1} Long (buy→sell)`)
          : t(`#${idx + 1} Short (ขายชอร์ต→ซื้อคืน)`, `#${idx + 1} Short (sell→buy back)`),
      ),
      element("strong", "sv-trade-profit", `+${tr.profit}`),
    );
    const detail = element(
      "p",
      "sv-trade-detail",
      tr.type === "long"
        ? t(
            `วันที่ ${tr.openDay} (ราคา ${tr.openPrice}) → วันที่ ${tr.closeDay} (ราคา ${tr.closePrice}) · กำไร ${tr.closePrice} − ${tr.openPrice} = ${tr.profit}`,
            `Day ${tr.openDay} (${tr.openPrice}) → Day ${tr.closeDay} (${tr.closePrice}) · profit ${tr.closePrice} − ${tr.openPrice} = ${tr.profit}`,
          )
        : t(
            `วันที่ ${tr.openDay} (ราคา ${tr.openPrice}) → วันที่ ${tr.closeDay} (ราคา ${tr.closePrice}) · กำไร ${tr.openPrice} − ${tr.closePrice} = ${tr.profit}`,
            `Day ${tr.openDay} (${tr.openPrice}) → Day ${tr.closeDay} (${tr.closePrice}) · profit ${tr.openPrice} − ${tr.closePrice} = ${tr.profit}`,
          ),
    );
    card.append(top, detail);
    list.append(card);
  });
  box.append(list);

  if (step.trades.length > 1) {
    box.append(element("code", "sv-result-sum", `${terms.join(" + ")} = ${formatNum(step.answer)}`));
  }

  return box;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Best Time to Buy and Sell Stock V", "Best Time to Buy and Sell Stock V"),
    description: t(
      "เลือกเปิดสถานะ Long (ซื้อแล้วขาย) หรือ Short (ขายชอร์ตแล้วซื้อคืน) ได้ไม่เกิน k ธุรกรรม โดยไล่คิดจากวันที่ 1 ไปจนถึงวันที่ n ด้วย DP 3 สถานะ (ว่าง / ช่วง buy / ช่วง short sell)",
      "Make at most k non-overlapping Long (buy→sell) or Short (sell→buy back) transactions using forward bottom-up 3-state DP from day 1 to day n.",
    ),
  });

  let maxDays = MAX_DAYS;
  let maxK = MAX_K;
  let currentPrices = DEFAULT_PRICES.slice();
  let currentK = DEFAULT_K;
  let built = buildSteps(currentPrices, currentK);
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;
  let correct = false;

  const board = element("div", "sv-board");

  // ─── Price Chart Card ───
  const chartCard = element("section", "sv-card");
  const chartHead = element("div", "sv-card-head");
  chartHead.append(
    element("p", "sv-section-label", t("ราคาหุ้นรายวัน", "Daily prices")),
    element("h3", "sv-card-title", t("กราฟ prices (วันที่ 1..n)", "prices chart (day 1..n)")),
  );
  const chartMeta = element("div", "sv-meta");
  const metaDays = element("span", "sv-chip sv-chip-meta", "");
  const metaK = element("span", "sv-chip sv-chip-meta", "");
  chartMeta.append(metaDays, metaK);
  const chartBars = element("div", "sv-chart");
  chartBars.setAttribute("role", "group");
  chartBars.setAttribute("aria-label", t("กราฟราคาหุ้นรายวัน", "Daily stock prices chart"));
  const chartLegend = element("div", "sv-legend");
  chartLegend.append(
    legendItem("●", t("วันนี้ (i)", "today (i)"), "is-current"),
    legendItem("←", t("เมื่อวาน (i−1)", "yesterday (i−1)"), "is-source"),
    legendItem("L", t("ธุรกรรม Long", "Long trade"), "is-long"),
    legendItem("S", t("ธุรกรรม Short", "Short trade"), "is-short"),
  );
  chartCard.append(chartHead, chartMeta, chartBars, chartLegend);

  // ─── DP Overview Grid Card ───
  const dpCard = element("section", "sv-card");
  const dpHead = element("div", "sv-card-head");
  dpHead.append(
    element("p", "sv-section-label", t("ตาราง DP เดินหน้า", "Forward DP table")),
    element("h3", "sv-card-title", t("สถานะ dp[i][j][0] (ว่าง)", "dp[i][j][0] overview (Flat)")),
  );
  const dpCaption = element(
    "p",
    "sv-caption",
    t(
      "แต่ละแถวคือวันที่ i (เติมจากบนลงล่าง: วัน 0 → n) · คอลัมน์คือสิทธิ์คงเหลือ j = 0..k · คำตอบอยู่ที่มุมล่างซ้าย dp[n][0][0]",
      "Rows are days i (filled top-down: day 0 → n) · columns are remaining transactions j = 0..k · answer is at bottom-left dp[n][0][0].",
    ),
  );
  const dpTableWrap = element("div", "sv-table-wrap");
  dpCard.append(dpHead, dpCaption, dpTableWrap);

  // ─── Step Card ───
  const stepCard = element("section", "sv-step-card");
  const progressTrack = element("div", "sv-progress");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้น", "Walkthrough progress"));
  const progressFill = element("span", "sv-progress-fill");
  progressTrack.append(progressFill);

  const phaseStrip = element("div", "sv-phase-strip");
  const phaseNodes = new Map();
  for (const phase of PHASES) {
    const node = element("span", "sv-phase-chip", t(phase.th, phase.en));
    phaseNodes.set(phase.key, node);
    phaseStrip.append(node);
  }

  const stepHead = element("div", "sv-step-head");
  const stepKicker = element("p", "sv-kicker", "");
  const stepCounter = element("span", "sv-step-counter", "");
  stepHead.append(stepKicker, stepCounter);

  const stepTitle = element("h3", "sv-step-title", "");
  const stepBody = element("div", "sv-step-body");

  const currentDerivation = element("section", "sv-derivation");
  currentDerivation.hidden = true;

  const resultBoxNode = element("div", "sv-result-slot");
  resultBoxNode.hidden = true;

  const statRoot = element("div", "sv-stats");

  const historyWrap = element("details", "sv-history");
  historyWrap.hidden = true;
  const historySummary = element("summary", "sv-history-summary", "");
  const historyList = element("div", "sv-history-list");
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

  board.append(chartCard, dpCard, stepCard);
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

  // ─── Sidebar ───
  const answerCheck = answerPanel(shell, {
    title: t("กำไรสูงสุด", "Maximum profit"),
    label: t("กำไรรวม (จำนวนเต็ม ≥ 0)", "Total profit (integer ≥ 0)"),
    placeholder: t("เช่น 14", "e.g. 14"),
    type: "number",
    min: 0,
    max: 1000000,
    step: 1,
    validate(raw) {
      const text = raw.trim();
      if (text === "") {
        return { ok: false, message: t("กรอกกำไรรวมเป็นจำนวนเต็มก่อน", "Enter the total profit as a whole number first.") };
      }
      if (!/^[+-]?\d+$/.test(text)) {
        return { ok: false, message: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use a whole number only.") };
      }
      const value = Number(text);
      const answer = steps.at(-1).answer;
      if (value !== answer) {
        return {
          ok: false,
          message: t("ยังไม่ถูกต้อง ลองดูค่า dp[n][0][0] ที่ตารางและรายการธุรกรรม", "Not quite — check dp[n][0][0] and the optimal trades."),
        };
      }
      correct = true;
      render();
      return { ok: true, message: t(`คำตอบคือ ${answer} — ถูกต้อง!`, `The answer is ${answer} — correct!`) };
    },
  });

  sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก", "Core idea"),
    t("3 สถานะ · คิดเดินหน้าจากวันที่ 1 → n", "3 states · forward day 1 → n"),
    t(
      "เก็บ dp[i][j][z] = กำไรสูงสุดตั้งแต่วันที่ 1 ถึงวันที่ i โดยเหลือสิทธิ์ j ครั้ง และมีสถานะ z\n• z = 0 ว่าง (Flat)\n• z = 1 อยู่ระหว่างช่วง buy (Long)\n• z = 2 อยู่ระหว่างช่วง short sell (Short)",
      "Store dp[i][j][z] = max profit from day 1 to day i with j transactions left in state z\n• z = 0 Flat\n• z = 1 Long (bought)\n• z = 2 Short (sold short)",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("กฎการเปลี่ยนสถานะ", "Transitions"),
    t("เริ่มเปิดจึงหักสิทธิ์ · ปิดรับกำไร", "Opening uses 1 tx · closing realizes profit"),
    t(
      "• สถานะ 0 (ว่าง): อยู่เฉยๆ / จบ buy (+price) / จบ short sell (−price)\n• สถานะ 1 (buy): ค้างต่อ / เริ่ม buy จากสถานะ 0 ที่ j+1 (−price)\n• สถานะ 2 (short): ค้างต่อ / เริ่ม short จากสถานะ 0 ที่ j+1 (+price)",
      "• State 0 (Flat): idle / close Long (+price) / close Short (−price)\n• State 1 (Long): hold / open Long from Flat at j+1 (−price)\n• State 2 (Short): hold / open Short from Flat at j+1 (+price)",
    ),
  );

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่า", "Settings"), t("เพดานการสุ่มโจทย์", "Randomize limits"));
  const daysField = element("label", "module-field", t(`เพดานจำนวนวัน (${MIN_DAYS}–${MAX_DAYS})`, `Max days (${MIN_DAYS}–${MAX_DAYS})`));
  const daysInput = element("input", "module-input", "");
  daysInput.type = "number";
  daysInput.value = String(maxDays);
  daysInput.min = String(MIN_DAYS);
  daysInput.max = String(MAX_DAYS);
  daysInput.step = "1";
  daysField.append(daysInput);
  const kField = element("label", "module-field", t(`เพดานจำนวนธุรกรรม k (${MIN_K}–${MAX_K})`, `Max transactions k (${MIN_K}–${MAX_K})`));
  const kInput = element("input", "module-input", "");
  kInput.type = "number";
  kInput.value = String(maxK);
  kInput.min = String(MIN_K);
  kInput.max = String(MAX_K);
  kInput.step = "1";
  kField.append(kInput);
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าที่กรอกคือเพดาน (ขอบเขตบน) การสุ่มจะเลือกจำนวนวันและ k ไม่เกินเพดาน (และ k ≤ ⌊n/2⌋)",
      "Values are ceilings (upper bounds). Randomize picks days and k within these limits (with k ≤ ⌊n/2⌋).",
    ),
  );
  const settingsStatus = element("p", "sv-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  const applyButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(daysField, kField, settingsHint, applyButton, settingsStatus);
  [daysInput, kInput].forEach((input) => input.addEventListener("input", () => input.setCustomValidity("")));

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เวลาและพื้นที่", "Time & space"),
    t(
      "คำนวณครบทุก (วัน i, สิทธิ์เหลือ j, สถานะ z) ใน O(1) ต่อช่อง",
      "Every (day i, remaining j, state z) is computed in O(1).",
    ),
    [
      [t("DP นี้", "this DP"), t("O(n·k)", "O(n·k)"), t("3 สถานะต่อ (i, j)", "3 states per (i, j)")],
      [t("ลองทั้งหมด", "brute force"), t("exponential", "exponential"), t("ลองทุกการซื้อ/ขาย/ชอร์ต", "all trade combos")],
      [t("พื้นที่", "space"), t("O(n·k)", "O(n·k)"), t("ตาราง 3 มิติ", "3D table")],
    ],
  );

  // ─── Render helpers ───
  function renderPhaseStrip(step) {
    const activeKey = step.kind === "done" ? "done" : step.kind === "day" ? "day" : step.kind === "base" ? "base" : null;
    const order = PHASES.map((p) => p.key);
    const activeIdx = activeKey ? order.indexOf(activeKey) : -1;
    PHASES.forEach((p, idx) => {
      const node = phaseNodes.get(p.key);
      node.classList.toggle("is-active", idx === activeIdx);
      node.classList.toggle("is-done", activeIdx > idx);
    });
  }

  function renderChart(step) {
    const maxPrice = Math.max(...step.prices, 1);
    const tradeDayTag = new Map();
    if (step.kind === "done") {
      for (const tr of step.trades) {
        tradeDayTag.set(tr.openDay, { type: tr.type, role: "open" });
        tradeDayTag.set(tr.closeDay, { type: tr.type, role: "close" });
      }
    }

    const cols = step.prices.map((price, idx) => {
      const dayNum = idx + 1;
      const isCurrent = step.kind === "day" && step.day === dayNum;
      const isSource = step.kind === "day" && step.day - 1 === dayNum;
      const tag = tradeDayTag.get(dayNum);

      const classes = ["sv-bar-col"];
      if (isCurrent) classes.push("is-current");
      if (isSource) classes.push("is-source");
      if (tag) classes.push(`is-${tag.type}`);

      const col = element("div", classes.join(" "));
      const pct = Math.max(18, Math.round((price / maxPrice) * 100));

      const barTrack = element("div", "sv-bar-track");
      const bar = element("div", "sv-bar");
      bar.style.height = `${pct}%`;
      bar.append(element("span", "sv-bar-val", String(price)));
      barTrack.append(bar);

      const dayLabel = element("span", "sv-bar-day", `d${dayNum}`);
      col.append(barTrack, dayLabel);

      if (tag) {
        const label = tag.type === "long"
          ? (tag.role === "open" ? t("ซื้อ", "Buy") : t("ขาย", "Sell"))
          : (tag.role === "open" ? t("ชอร์ต", "Short") : t("คืน", "Cover"));
        col.append(element("span", `sv-bar-tag is-${tag.type}`, label));
      } else {
        col.append(element("span", "sv-bar-tag is-empty", " "));
      }

      col.setAttribute("aria-label", t(`วันที่ ${dayNum} ราคา ${price}`, `Day ${dayNum} price ${price}`));
      return col;
    });

    chartBars.replaceChildren(...cols);
    metaDays.textContent = t(`จำนวนวัน n = ${step.n}`, `days n = ${step.n}`);
    metaK.textContent = t(`สิทธิ์สูงสุด k = ${step.k}`, `max k = ${step.k}`);
  }

  function renderDpTable(step) {
    const table = element("table", "sv-dp-table");
    const thead = element("thead", "");
    const hrow = element("tr", "");
    hrow.append(element("th", "sv-th-day", t("วัน (i)", "Day (i)")));
    for (let j = step.k; j >= 0; j -= 1) {
      hrow.append(element("th", "", `j=${j}`));
    }
    thead.append(hrow);
    table.append(thead);

    const tbody = element("tbody", "");
    for (let day = 0; day <= step.n; day += 1) {
      const isCurrent = (step.kind === "day" && step.day === day) || (step.kind === "base" && step.day === day);
      const isSource = step.kind === "day" && step.day - 1 === day;
      const tr = element(
        "tr",
        `${isCurrent ? "is-current" : ""}${isSource ? " is-source" : ""}`.trim(),
      );
      const dayLabel = day === 0 ? t("i=0 (เริ่ม)", "i=0 (init)") : `i=${day} (${step.prices[day - 1]})`;
      tr.append(element("th", "sv-td-day", dayLabel));

      for (let j = step.k; j >= 0; j -= 1) {
        const val = step.dpTable[day][j][STATE_FLAT];
        const isAnswer = step.kind === "done" && day === step.n && j === 0;
        const td = element(
          "td",
          `sv-td-val${val === null ? " is-pending" : ""}${isAnswer ? " is-answer" : ""}`,
          val === null ? "·" : formatNum(val),
        );
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(tbody);
    dpTableWrap.replaceChildren(table);
  }

  function renderCurrentDerivation(step) {
    if (step.kind !== "day") {
      currentDerivation.replaceChildren();
      currentDerivation.hidden = true;
      return;
    }

    currentDerivation.hidden = false;
    const head = element("div", "sv-derivation-head");
    head.append(
      element("p", "sv-section-label", t("แจกแจง 3 สถานะ", "3-state breakdown")),
      element(
        "h4",
        "sv-derivation-title",
        t(
          `วันที่ ${step.day} (ราคา ${step.price}) · อ้างอิงเมื่อวาน (วันที่ ${step.day - 1})`,
          `Day ${step.day} (price ${step.price}) · referencing yesterday (day ${step.day - 1})`,
        ),
      ),
    );

    const wrap = element("div", "sv-j-groups");
    for (let j = step.k; j >= 0; j -= 1) {
      const group = element("div", "sv-j-group");
      group.append(
        element(
          "div",
          "sv-j-title",
          t(`เหลือสิทธิ์ j = ${j} ครั้ง`, `Remaining transactions j = ${j}`),
        ),
      );
      const grid = element("div", "sv-state-grid");
      for (const info of buildDayBreakdown(step, step.day, j)) {
        grid.append(buildStateBlock(info, step.day, j));
      }
      group.append(grid);
      wrap.append(group);
    }

    currentDerivation.replaceChildren(head, wrap);
  }

  function renderHistory(step) {
    if (step.kind === "intro" || step.kind === "base") {
      historyWrap.hidden = true;
      historyList.replaceChildren();
      return;
    }

    const days = [];
    for (let day = 1; day <= step.n; day += 1) {
      if (step.kind === "day" && day === step.day) continue;
      if (step.dpTable[day][0][STATE_FLAT] !== null) days.push(day);
    }

    if (days.length === 0) {
      historyWrap.hidden = true;
      historyList.replaceChildren();
      return;
    }

    historyWrap.hidden = false;
    historySummary.textContent = t(
      `ดูรายละเอียดวันที่คำนวณแล้ว (${days.length} วัน)`,
      `Show previously computed days (${days.length} days)`,
    );

    const items = days.map((day) => {
      const details = element("details", "sv-history-day");
      const summary = element("summary", "sv-history-day-summary");
      summary.append(
        element("span", "sv-history-day-title", t(`วันที่ ${day} (ราคา ${step.prices[day - 1]})`, `Day ${day} (price ${step.prices[day - 1]})`)),
        element(
          "span",
          "sv-history-day-dp",
          `dp[${day}][0][0] = ${formatNum(step.dpTable[day][0][STATE_FLAT])}`,
        ),
      );
      details.append(summary);

      const body = element("div", "sv-history-day-body");
      for (let j = step.k; j >= 0; j -= 1) {
        for (const info of buildDayBreakdown(step, day, j)) {
          body.append(buildStateBlock(info, day, j));
        }
      }
      details.append(body);
      return details;
    });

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
        `ราคา ${step.n} วัน · ทำธุรกรรมได้สูงสุด ${step.k} ครั้ง`,
        `${step.n} days · at most ${step.k} transactions`,
      );

      const bullets = element("ul", "sv-bullets");
      bullets.append(
        bulletItem(t(
          "dp[i][j][z] = กำไรสูงสุดตั้งแต่วันที่ 1 ถึงวันที่ i โดยเหลือสิทธิ์ j ครั้ง และอยู่ในสถานะ z",
          "dp[i][j][z] = max profit from day 1 to day i with j transactions remaining in state z.",
        )),
        bulletItem(t(
          "3 สถานะ: ว่าง (0), อยู่ระหว่างช่วง buy (1), และอยู่ระหว่างช่วง short sell (2)",
          "3 states: Flat (0), in a Long/buy position (1), and in a Short position (2).",
        )),
        bulletItem(t(
          `เริ่มจากกรณีฐานวันที่ 0 ตั้ง dp[0][j][0] = 0 สำหรับทุก j = 0..${step.k} (จึงรองรับการใช้สิทธิ์ ≤ k ครั้งอัตโนมัติ)`,
          `Start at day 0 with dp[0][j][0] = 0 for all j = 0..${step.k} (so ≤ k transactions are handled automatically).`,
        )),
        bulletItem(t(
          "ไล่คิดจากวันที่ 1 → n (และในแต่ละวันไล่ j จาก k → 0) · คำตอบสุดท้ายอยู่ที่ dp[n][0][0]",
          "Fill forward from day 1 → n (iterating j from k → 0) · final answer is dp[n][0][0].",
        )),
      );
      stepBody.append(
        bullets,
        element(
          "p",
          "sv-step-hint",
          t(
            'กด "ขั้นถัดไป" หรือ "เล่นอัตโนมัติ" เพื่อดูการเติมตารางทีละวัน',
            'Press "Next step" or "Auto play" to watch the table fill day by day.',
          ),
        ),
      );
    } else if (step.kind === "base") {
      stepKicker.textContent = t("ขั้นที่ 1 · กรณีฐาน", "Phase 1 · Base case");
      stepTitle.textContent = t("วันที่ 0 (ก่อนเริ่มตลาด)", "Day 0 (before market opens)");
      const list = element("ul", "sv-bullets");
      list.append(
        bulletItem(t(
          `กำหนด dp[0][j][0] = 0 สำหรับทุก j = 0..${step.k} เพื่อใช้พิจารณาในวันที่ 1`,
          `Set dp[0][j][0] = 0 for all j = 0..${step.k} so day 1 can transition from it.`,
        )),
        bulletItem(t(
          "สถานะ buy (z = 1) และ short sell (z = 2) ยังไม่เกิดขึ้นในวันที่ 0 → กำหนดเป็น — (−∞)",
          "Long (z = 1) and Short (z = 2) are impossible on day 0 → marked — (−∞).",
        )),
      );
      stepBody.append(list);
    } else if (step.kind === "day") {
      stepKicker.textContent = t(
        `ขั้นที่ 2 · เติมเดินหน้า (วันที่ ${step.day} / ${step.n})`,
        `Phase 2 · Forward step (day ${step.day} / ${step.n})`,
      );
      stepTitle.textContent = t(
        `วันที่ ${step.day} · ราคาหุ้น = ${step.price}`,
        `Day ${step.day} · stock price = ${step.price}`,
      );
      stepBody.append(
        element(
          "p",
          "sv-step-lead",
          t(
            `ไล่สิทธิ์คงเหลือ j จาก ${step.k} ลงมา 0 โดยอ้างอิงสถานะจากเมื่อวาน (วันที่ ${step.day - 1}, กรอบเส้นประสีน้ำเงิน)`,
            `Scan remaining j from ${step.k} down to 0 using yesterday's states (day ${step.day - 1}, blue dashed border).`,
          ),
        ),
      );
    } else {
      stepKicker.textContent = t("ขั้นที่ 3 · สรุปผล", "Phase 3 · Final result");
      stepTitle.textContent = t(
        `คำตอบ: dp[${step.n}][0][0] = ${formatNum(step.answer)}`,
        `Answer: dp[${step.n}][0][0] = ${formatNum(step.answer)}`,
      );
      stepBody.append(
        element(
          "p",
          "sv-step-lead",
          t(
            `เติมตารางครบทั้ง ${step.n} วันแล้ว · เลือกทำทั้งหมด ${step.trades.length}/${step.k} ธุรกรรม เพื่อทำกำไรสูงสุด ${formatNum(step.answer)}`,
            `All ${step.n} days are filled · ${step.trades.length}/${step.k} transactions achieve max profit ${formatNum(step.answer)}.`,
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
    const dayBest = step.kind === "day"
      ? step.dpDay[0][STATE_FLAT]
      : step.kind === "done"
        ? step.answer
        : null;
    const goalVal = step.dpTable[step.n][0][STATE_FLAT];
    const tradesCount = step.kind === "done" ? `${step.trades.length} / ${step.k}` : "—";

    statRoot.replaceChildren(
      statBox(t("วันที่เติมแล้ว", "Days filled"), `${step.computedDays} / ${step.n + 1}`),
      statBox(t("dp[i][0][0] วันนี้", "Today dp[i][0][0]"), formatNum(dayBest), Number.isFinite(dayBest)),
      statBox(t("คำตอบ dp[n][0][0]", "Goal dp[n][0][0]"), formatNum(goalVal), Number.isFinite(goalVal)),
      statBox(t("ธุรกรรมที่ใช้", "Trades used"), tradesCount),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";

    renderChart(step);
    renderDpTable(step);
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
        t(`เสร็จสิ้น: กำไรสูงสุด dp[${step.n}][0][0] = ${formatNum(step.answer)}`, `Finished: max profit dp[${step.n}][0][0] = ${formatNum(step.answer)}.`),
        "success",
      );
      showFeedback(shell, "success", t(`คำตอบคือ ${formatNum(step.answer)}`, `The answer is ${formatNum(step.answer)}.`));
    } else if (correct) {
      const ans = steps.at(-1).answer;
      setStatus(shell, t(`ตอบถูกต้องแล้ว: ${formatNum(ans)}`, `Correct: ${formatNum(ans)}.`), "success");
      showFeedback(shell, "success", t(`ตอบถูกต้องแล้ว! คำตอบคือ ${formatNum(ans)}`, `Correct! The answer is ${formatNum(ans)}.`));
    } else {
      setStatus(
        shell,
        stepIndex === 0
          ? t(`พร้อมแล้ว (${step.n} วัน, k=${step.k}) · กดขั้นถัดไปหรือเล่นอัตโนมัติเพื่อเริ่ม`, `Ready (${step.n} days, k=${step.k}) · press Next step or Auto play.`)
          : step.kind === "base"
            ? t(`ขั้น ${stepIndex + 1} / ${steps.length} · กรณีฐานวันที่ 0`, `Step ${stepIndex + 1} / ${steps.length} · base case day 0`)
            : t(`ขั้น ${stepIndex + 1} / ${steps.length} · กำลังคำนวณวันที่ ${step.day}`, `Step ${stepIndex + 1} / ${steps.length} · computing day ${step.day}`),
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

  function setProblem(prices, k, note) {
    stopAuto();
    currentPrices = prices.slice();
    currentK = k;
    built = buildSteps(currentPrices, currentK);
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
    const nextDays = readLimit(daysInput, MIN_DAYS, MAX_DAYS);
    const nextK = readLimit(kInput, MIN_K, MAX_K);
    const validDays = nextDays !== null;
    const validK = nextK !== null;
    daysInput.setCustomValidity(validDays ? "" : t(`ใส่จำนวนเต็ม ${MIN_DAYS}–${MAX_DAYS}`, `Enter ${MIN_DAYS}–${MAX_DAYS}.`));
    kInput.setCustomValidity(validK ? "" : t(`ใส่จำนวนเต็ม ${MIN_K}–${MAX_K}`, `Enter ${MIN_K}–${MAX_K}.`));
    if (!validDays || !validK || !daysInput.reportValidity() || !kInput.reportValidity()) {
      settingsStatus.textContent = t(
        "ยังใช้โจทย์เดิม เพราะค่าเพดานอยู่นอกช่วงที่อนุญาต",
        "Keeping the current problem because limits are out of range.",
      );
      return;
    }

    settingsStatus.textContent = "";
    maxDays = nextDays;
    maxK = nextK;
    const generated = generateRandomProblem(maxDays, maxK);
    setProblem(
      generated.prices,
      generated.k,
      t(
        `ใช้เพดานใหม่: วัน ≤ ${maxDays}, k ≤ ${maxK} · สร้างโจทย์ ${generated.prices.length} วัน (k = ${generated.k})`,
        `New limits: days ≤ ${maxDays}, k ≤ ${maxK} · generated ${generated.prices.length} days (k = ${generated.k}).`,
      ),
    );
  }

  function randomize() {
    stopAuto();
    const generated = generateRandomProblem(maxDays, maxK);
    setProblem(
      generated.prices,
      generated.k,
      t(
        `สุ่มโจทย์ใหม่: ${generated.prices.length} วัน (k = ${generated.k})`,
        `New random problem: ${generated.prices.length} days (k = ${generated.k}).`,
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
