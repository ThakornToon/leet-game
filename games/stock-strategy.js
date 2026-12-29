import {
  MAX_DAYS,
  MIN_DAYS,
  buildSteps,
  generateRandomProblem,
} from "./stock-strategy-core.js?v=1";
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

const AUTO_DELAY_MS = 1100;
const DEFAULT_PRICES = [4, 2, 8, 5, 3, 7];
const DEFAULT_STRATEGY = [-1, 0, 1, -1, 1, 0];
const DEFAULT_K = 4;

const PHASES = [
  { key: "base", th: "1. กำไรตั้งต้น", en: "1. Base profit" },
  { key: "first-window", th: "2. ช่วงแรก [0..k−1]", en: "2. First window" },
  { key: "slide", th: "3. เลื่อนช่วง (Sliding)", en: "3. Slide window" },
  { key: "done", th: "4. สรุปคำตอบ", en: "4. Max profit" },
];

function formatNum(value) {
  if (value === null || !Number.isFinite(value)) return "—";
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}

function formatSigned(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return "0";
}

function strategyLabel(s) {
  if (s === -1) return t("ซื้อ (−1)", "Buy (−1)");
  if (s === 0) return t("ถือ (0)", "Hold (0)");
  return t("ขาย (+1)", "Sell (+1)");
}

function strategyShort(s) {
  if (s === -1) return "−1";
  if (s === 0) return "0";
  return "+1";
}

function statBox(label, value, accent = false) {
  const item = element("div", `ss-stat${accent ? " is-accent" : ""}`);
  item.append(
    element("span", "ss-stat-label", label),
    element("strong", "ss-stat-value", String(value)),
  );
  return item;
}

function legendItem(symbol, label, className) {
  const item = element("div", "ss-legend-item");
  item.append(element("span", `ss-swatch ${className}`, symbol));
  item.append(element("span", "ss-legend-label", label));
  return item;
}

function bulletItem(text) {
  return element("li", "ss-bullet-item", text);
}

function formatTerm(val) {
  return val < 0 ? `(−${Math.abs(val)})` : String(val);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Best Time to Buy and Sell Stock using Strategy", "Best Time to Buy and Sell Stock using Strategy"),
    description: t(
      "เลือกช่วงติดกันยาว k ได้ไม่เกิน 1 ครั้ง เพื่อเปลี่ยนครึ่งแรกเป็นถือ (0) และครึ่งหลังเป็นขาย (1) โดยใช้ Sliding Window หาส่วนต่างกำไรที่เพิ่มขึ้นมากที่สุด",
      "Optionally modify one contiguous window of even length k (first k/2 → 0 hold, last k/2 → 1 sell) and use a sliding window to maximize profit.",
    ),
  });

  let maxDays = MAX_DAYS;
  let maxK = MAX_DAYS;
  let currentPrices = DEFAULT_PRICES.slice();
  let currentStrategy = DEFAULT_STRATEGY.slice();
  let currentK = DEFAULT_K;
  let built = buildSteps(currentPrices, currentStrategy, currentK);
  let steps = built.steps;
  let stepIndex = 0;
  let autoTimer = null;
  let correct = false;

  const board = element("div", "ss-board");

  // ─── Timeline Strip Card ───
  const timelineCard = element("section", "ss-card");
  const timelineHead = element("div", "ss-card-head");
  timelineHead.append(
    element("p", "ss-section-label", t("กระดานราคาและกลยุทธ์", "Prices & strategy")),
    element("h3", "ss-card-title", t("ช่วงหน้าต่างที่กำลังพิจารณา", "Active sliding window")),
  );
  const metaRow = element("div", "ss-meta");
  const metaN = element("span", "ss-chip ss-chip-meta", "");
  const metaK = element("span", "ss-chip ss-chip-meta", "");
  const metaHalf = element("span", "ss-chip ss-chip-meta", "");
  metaRow.append(metaN, metaK, metaHalf);

  const stripNode = element("div", "ss-strip");
  stripNode.setAttribute("role", "group");
  stripNode.setAttribute("aria-label", t("ตารางราคาและกลยุทธ์รายวัน", "Daily prices and strategy"));

  const legend = element("div", "ss-legend");
  legend.append(
    legendItem("0", t("ครึ่งแรก → ถือ (0)", "First half → hold (0)"), "is-hold"),
    legendItem("1", t("ครึ่งหลัง → ขาย (1)", "Second half → sell (1)"), "is-sell"),
    legendItem("←", t("ออกจากช่วง", "Exits window"), "is-exit"),
    legendItem("→", t("เข้าช่วงใหม่", "Enters window"), "is-enter"),
    legendItem("★", t("ช่วงที่ดีที่สุด", "Best window"), "is-best"),
  );
  timelineCard.append(timelineHead, metaRow, stripNode, legend);

  // ─── Step Card ───
  const stepCard = element("section", "ss-step-card");
  const progressTrack = element("div", "ss-progress");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้น", "Walkthrough progress"));
  const progressFill = element("span", "ss-progress-fill");
  progressTrack.append(progressFill);

  const phaseStrip = element("div", "ss-phase-strip");
  const phaseNodes = new Map();
  for (const phase of PHASES) {
    const node = element("span", "ss-phase-chip", t(phase.th, phase.en));
    phaseNodes.set(phase.key, node);
    phaseStrip.append(node);
  }

  const stepHead = element("div", "ss-step-head");
  const stepKicker = element("p", "ss-kicker", "");
  const stepCounter = element("span", "ss-step-counter", "");
  stepHead.append(stepKicker, stepCounter);

  const stepTitle = element("h3", "ss-step-title", "");
  const stepBody = element("div", "ss-step-body");
  const detailSlot = element("div", "ss-detail-slot");
  const statRoot = element("div", "ss-stats");

  stepCard.append(
    progressTrack,
    phaseStrip,
    stepHead,
    stepTitle,
    stepBody,
    detailSlot,
    statRoot,
  );

  board.append(timelineCard, stepCard);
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
    label: t("กำไรรวม (จำนวนเต็ม อาจติดลบได้)", "Total profit (integer, may be negative)"),
    placeholder: t("เช่น 16", "e.g. 16"),
    type: "number",
    min: -1000000,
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
          message: t("ยังไม่ถูกต้อง ลองเช็ก base profit + max change", "Not quite — check base profit + max change."),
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
    t("แยกกำไรฐาน + ส่วนต่างที่ดีที่สุด", "Base profit + best window delta"),
    t(
      "ไม่ต้องคำนวณกำไรทั้งอาร์เรย์ใหม่ทุกครั้ง แค่หาว่าช่วง [start, end] ยาว k ทำให้กำไรเปลี่ยนไปเท่าไร:\n• change = modified_sum − original_sum\n• คำตอบ = base_profit + max(0, max_change)",
      "Instead of recomputing the whole array, track how much a window [start, end] of length k changes profit:\n• change = modified_sum − original_sum\n• answer = base_profit + max(0, max_change)",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("การเลื่อนหน้าต่าง", "Sliding update"),
    t("อัปเดตได้ใน O(1) ต่อก้าว", "O(1) update per shift"),
    t(
      "เมื่อเลื่อนขวา 1 ช่อง (จาก start−1 → start):\n• ผลรวมเดิม: ลบช่อง start−1, บวกช่อง end\n• ผลรวมปรับแล้ว: ลบช่อง start+k/2−1 (หลุดจากครึ่งหลัง), บวกช่อง end (เข้าครึ่งหลัง)",
      "When shifting right by 1 (start−1 → start):\n• original_sum: remove start−1, add end\n• modified_sum: remove start+k/2−1 (leaves second half), add end (enters second half)",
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

  const kField = element("label", "module-field", t(`เพดาน k (เลขคู่ 2–${MAX_DAYS})`, `Max k (even 2–${MAX_DAYS})`));
  const kInput = element("input", "module-input", "");
  kInput.type = "number";
  kInput.value = String(maxK);
  kInput.min = "2";
  kInput.max = String(MAX_DAYS);
  kInput.step = "2";
  kField.append(kInput);

  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าที่กรอกคือเพดาน (ขอบเขตบน) การสุ่มจะเลือกจำนวนวันและเลขคู่ k ≤ เพดาน",
      "Values are ceilings. Randomize picks day count and even k within these limits.",
    ),
  );
  const settingsStatus = element("p", "ss-settings-status", "");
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
    t("เร็วกว่าคำนวณซ้ำทุกช่วง", "Faster than recomputing"),
    t(
      "Sliding Window เลื่อนทีละช่องด้วย O(1) ไม่ต้องวนบวกซ้ำ k ช่อง",
      "Sliding window shifts in O(1) without re-summing k elements.",
    ),
    [
      [t("วิธีนี้", "this method"), t("O(n)", "O(n)"), t("เลื่อนช่วงครั้งเดียว", "single pass")],
      [t("บวกซ้ำทุกช่วง", "naive"), t("O(n·k)", "O(n·k)"), t("คำนวณใหม่ทุก window", "re-sum every window")],
      [t("พื้นที่", "space"), t("O(1)", "O(1)"), t("ใช้แค่ตัวแปรผลรวม", "constant extra vars")],
    ],
  );

  // ─── Render helpers ───
  function renderPhaseStrip(step) {
    const activeKey = step.kind === "intro" ? null : step.kind;
    const order = PHASES.map((p) => p.key);
    const activeIdx = activeKey ? order.indexOf(activeKey) : -1;
    PHASES.forEach((p, idx) => {
      const node = phaseNodes.get(p.key);
      node.classList.toggle("is-active", idx === activeIdx);
      node.classList.toggle("is-done", activeIdx > idx);
    });
  }

  function renderStrip(step) {
    const showWin = step.kind === "first-window" || step.kind === "slide";
    const showBest = step.kind === "done" && step.bestStart !== null;
    const winStart = showWin ? step.start : showBest ? step.bestStart : null;
    const winEnd = winStart !== null ? winStart + step.k - 1 : null;
    const midStart = winStart !== null ? winStart + step.halfK : null;

    const cards = step.prices.map((price, idx) => {
      const strat = step.strategy[idx];
      const baseContrib = strat * price;
      const inWin = winStart !== null && idx >= winStart && idx <= winEnd;
      const inFirstHalf = inWin && idx < midStart;
      const inSecondHalf = inWin && idx >= midStart;
      const isExit = step.kind === "slide" && step.slide.exitIdx === idx;
      const isDropMod = step.kind === "slide" && step.slide.dropFromModIdx === idx;
      const isEnter = step.kind === "slide" && step.slide.enterIdx === idx;

      const classes = ["ss-day-card"];
      if (inFirstHalf) classes.push("is-hold");
      if (inSecondHalf) classes.push("is-sell");
      if (showBest && inWin) classes.push("is-best");
      if (isExit) classes.push("is-exit");
      if (isEnter) classes.push("is-enter");

      const card = element("div", classes.join(" "));
      const head = element("div", "ss-day-head");
      head.append(element("span", "ss-day-idx", `i=${idx}`));
      if (isExit) head.append(element("span", "ss-ev-badge is-exit", t("ออก", "out")));
      else if (isEnter) head.append(element("span", "ss-ev-badge is-enter", t("เข้า", "in")));
      else if (isDropMod) head.append(element("span", "ss-ev-badge is-shift", t("ลด mod", "−mod")));

      const priceEl = element("strong", "ss-day-price", `$${price}`);
      const origEl = element(
        "div",
        "ss-day-row",
        `${t("เดิม", "orig")}: ${strategyShort(strat)} (${formatSigned(baseContrib)})`,
      );

      let modText;
      if (inFirstHalf) modText = `${t("ใหม่", "new")}: 0 (0)`;
      else if (inSecondHalf) modText = `${t("ใหม่", "new")}: +1 (+${price})`;
      else modText = `${t("ใหม่", "new")}: ${strategyShort(strat)} (${formatSigned(baseContrib)})`;
      const modEl = element("div", `ss-day-row ss-day-mod${inWin ? " is-changed" : ""}`, modText);

      card.append(head, priceEl, origEl, modEl);
      card.setAttribute(
        "aria-label",
        t(
          `วันที่ ${idx} ราคา ${price} กลยุทธ์เดิม ${strategyLabel(strat)}`,
          `Day ${idx} price ${price} original strategy ${strategyLabel(strat)}`,
        ),
      );
      return card;
    });

    stripNode.replaceChildren(...cards);
    metaN.textContent = `n = ${step.n}`;
    metaK.textContent = `k = ${step.k}`;
    metaHalf.textContent = `k/2 = ${step.halfK}`;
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
    detailSlot.replaceChildren();

    if (step.kind === "intro") {
      stepKicker.textContent = t("ภาพรวมวิธีคิด", "Overview");
      stepTitle.textContent = t(
        `หาช่วงติดกันยาว k = ${step.k} ที่ทำให้กำไรเพิ่มสูงสุด`,
        `Find the best window of length k = ${step.k}`,
      );
      const bullets = element("ul", "ss-bullets");
      bullets.append(
        bulletItem(t(
          "กลยุทธ์: −1 = ซื้อ (เสียเงิน −price), 0 = ถือ (0), +1 = ขาย (ได้เงิน +price)",
          "Strategy: −1 = buy (−price), 0 = hold (0), +1 = sell (+price).",
        )),
        bulletItem(t(
          `เลือกปรับได้ไม่เกิน 1 ช่วงยาว k = ${step.k}: เปลี่ยน ${step.halfK} ช่องแรกเป็น 0 และ ${step.halfK} ช่องหลังเป็น 1`,
          `Modify at most 1 window of k = ${step.k}: first ${step.halfK} → 0 (hold), last ${step.halfK} → 1 (sell).`,
        )),
        bulletItem(t(
          "หากไม่มีช่วงใดที่ทำให้กำไรเพิ่มขึ้น (change ≤ 0) จะไม่ปรับกลยุทธ์เลย (max_change = 0)",
          "If no window improves profit (change ≤ 0), make no modification (max_change = 0).",
        )),
      );
      stepBody.append(
        bullets,
        element(
          "p",
          "ss-step-hint",
          t('กด "ขั้นถัดไป" หรือ "เล่นอัตโนมัติ" เพื่อดู Sliding Window ทีละก้าว', 'Press "Next step" or "Auto play" to trace the sliding window.'),
        ),
      );
    } else if (step.kind === "base") {
      stepKicker.textContent = t("ขั้นที่ 1 · คำนวณกำไรตั้งต้น", "Phase 1 · Base profit");
      stepTitle.textContent = t(
        `กำไรก่อนปรับ (base_profit) = ${formatNum(step.baseProfit)}`,
        `Original profit (base_profit) = ${formatNum(step.baseProfit)}`,
      );
      stepBody.append(
        element(
          "p",
          "ss-step-lead",
          t(
            "นำ strategy[i] × prices[i] ของทุกวันมารวมกันเป็นฐาน ก่อนเริ่มเลื่อนช่วงเพื่อดูส่วนต่างที่เพิ่มขึ้น",
            "Sum strategy[i] × prices[i] across all days as the baseline before scanning windows.",
          ),
        ),
      );
      const terms = step.prices.map((p, i) => formatTerm(step.strategy[i] * p));
      const baseBox = element("div", "ss-calc-box");
      baseBox.append(element("code", "ss-calc-eq", `${terms.join(" + ")} = ${formatNum(step.baseProfit)}`));
      detailSlot.append(baseBox);
    } else if (step.kind === "first-window") {
      stepKicker.textContent = t(
        `ขั้นที่ 2 · สร้างหน้าต่างแรก (ช่วงที่ 1 / ${step.totalWindows})`,
        `Phase 2 · First window (1 / ${step.totalWindows})`,
      );
      stepTitle.textContent = t(
        `ช่วง [${step.start}..${step.end}] · change = ${formatSigned(step.change)}`,
        `Window [${step.start}..${step.end}] · change = ${formatSigned(step.change)}`,
      );
      stepBody.append(
        element(
          "p",
          "ss-step-lead",
          t(
            `คำนวณผลรวมเดิม (original_sum) เทียบกับผลรวมหลังปรับครึ่งแรกเป็น 0 ครึ่งหลังเป็น 1 (modified_sum)`,
            "Compute original_sum vs modified_sum (first half set to 0, second half set to 1).",
          ),
        ),
      );

      const box = element("div", "ss-calc-box");
      const origTerms = [];
      const modTerms = [];
      for (let i = step.start; i <= step.end; i += 1) {
        origTerms.push(formatTerm(step.strategy[i] * step.prices[i]));
        if (i >= step.midStart) modTerms.push(String(step.prices[i]));
        else modTerms.push("0");
      }
      box.append(
        rowLine("original_sum", `${origTerms.join(" + ")} = ${formatNum(step.originalSum)}`),
        rowLine("modified_sum", `${modTerms.join(" + ")} = ${formatNum(step.modifiedSum)}`),
        rowLine(
          "current_change",
          `${formatNum(step.modifiedSum)} − ${formatTerm(step.originalSum)} = ${formatSigned(step.change)}`,
          step.change > 0 ? "is-positive" : "is-muted",
        ),
        rowLine(
          t("ผลลัพธ์ max_change", "max_change"),
          step.improved
            ? `${formatSigned(step.maxChange)} (${t("อัปเดตค่าสูงสุดใหม่ ✓", "new best ✓")})`
            : `${formatSigned(step.maxChange)} (${t("ไม่ปรับดีกว่า", "keep 0")})`,
          step.improved ? "is-best" : "",
        ),
      );
      detailSlot.append(box);
    } else if (step.kind === "slide") {
      const s = step.slide;
      stepKicker.textContent = t(
        `ขั้นที่ 3 · เลื่อนหน้าต่าง (${step.windowIndex + 1} / ${step.totalWindows})`,
        `Phase 3 · Slide window (${step.windowIndex + 1} / ${step.totalWindows})`,
      );
      stepTitle.textContent = t(
        `ช่วง [${step.start}..${step.end}] · change = ${formatSigned(step.change)}`,
        `Window [${step.start}..${step.end}] · change = ${formatSigned(step.change)}`,
      );
      stepBody.append(
        element(
          "p",
          "ss-step-lead",
          t(
            `เลื่อนขวา 1 ช่อง: เอา i = ${s.exitIdx} ออก, เอา i = ${s.enterIdx} เข้า และย้าย i = ${s.dropFromModIdx} ออกจากครึ่งหลัง (modified_sum)`,
            `Shift right by 1: drop i = ${s.exitIdx}, add i = ${s.enterIdx}, and move i = ${s.dropFromModIdx} out of the second half.`,
          ),
        ),
      );

      const box = element("div", "ss-calc-box");
      box.append(
        rowLine(
          "original_sum",
          `${formatNum(s.prevOrig)} − ${formatTerm(s.origOut)} + ${formatTerm(s.origIn)} = ${formatNum(step.originalSum)}`,
        ),
        rowLine(
          "modified_sum",
          `${formatNum(s.prevMod)} − ${s.modOut} + ${s.modIn} = ${formatNum(step.modifiedSum)}`,
        ),
        rowLine(
          "current_change",
          `${formatNum(step.modifiedSum)} − ${formatTerm(step.originalSum)} = ${formatSigned(step.change)}`,
          step.change > 0 ? "is-positive" : "is-muted",
        ),
        rowLine(
          t("ผลลัพธ์ max_change", "max_change"),
          step.improved
            ? `${formatSigned(step.maxChange)} (${t("อัปเดตค่าสูงสุดใหม่ ✓", "new best ✓")})`
            : `${formatSigned(step.maxChange)} (${t("คงค่าเดิม", "unchanged")})`,
          step.improved ? "is-best" : "",
        ),
      );
      detailSlot.append(box);
    } else {
      stepKicker.textContent = t("ขั้นที่ 4 · สรุปผล", "Phase 4 · Final answer");
      stepTitle.textContent = t(
        `กำไรสูงสุด = ${formatNum(step.answer)}`,
        `Maximum profit = ${formatNum(step.answer)}`,
      );
      const box = element("div", "ss-result");
      box.append(
        element("p", "ss-result-label", t("คำตอบสุดท้าย", "Final answer")),
        element("p", "ss-result-answer", formatNum(step.answer)),
        element(
          "code",
          "ss-result-sum",
          `base_profit (${formatNum(step.baseProfit)}) + max_change (${formatNum(step.maxChange)}) = ${formatNum(step.answer)}`,
        ),
        element(
          "p",
          "ss-result-line",
          step.bestStart === null
            ? t(
                "ไม่มีช่วงใดทำให้กำไรเพิ่มขึ้น จึงคงกลยุทธ์เดิมไว้",
                "No modification improves profit, so keep the original strategy.",
              )
            : t(
                `ปรับช่วง [${step.bestStart}..${step.bestStart + step.k - 1}]: ตั้ง index ${step.bestStart}..${step.bestStart + step.halfK - 1} เป็น 0 และ ${step.bestStart + step.halfK}..${step.bestStart + step.k - 1} เป็น 1`,
                `Modify window [${step.bestStart}..${step.bestStart + step.k - 1}]: set ${step.bestStart}..${step.bestStart + step.halfK - 1} to 0 and ${step.bestStart + step.halfK}..${step.bestStart + step.k - 1} to 1.`,
              ),
        ),
      );
      detailSlot.append(box);
    }
  }

  function rowLine(label, value, extraClass = "") {
    const row = element("div", `ss-calc-row${extraClass ? ` ${extraClass}` : ""}`);
    row.append(
      element("span", "ss-calc-label", label),
      element("code", "ss-calc-val", value),
    );
    return row;
  }

  function renderStats(step) {
    const currChange = step.kind === "first-window" || step.kind === "slide" ? formatSigned(step.change) : "—";
    const totalNow = step.kind === "done"
      ? formatNum(step.answer)
      : formatNum(step.baseProfit + step.maxChange);

    statRoot.replaceChildren(
      statBox(t("กำไรตั้งต้น", "Base profit"), formatNum(step.baseProfit)),
      statBox(t("ส่วนต่างรอบนี้", "Current change"), currChange),
      statBox(t("ส่วนต่างสูงสุด", "max_change"), formatSigned(step.maxChange), step.maxChange > 0),
      statBox(t("กำไรสูงสุดตอนนี้", "Best total profit"), totalNow, true),
    );
  }

  function render() {
    const step = steps[stepIndex];
    const done = step.kind === "done";

    renderStrip(step);
    renderStepCard(step);
    renderStats(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.toggle("is-active", autoTimer !== null);

    if (done) {
      setStatus(
        shell,
        t(`เสร็จสิ้น: กำไรสูงสุด = ${formatNum(step.answer)}`, `Finished: maximum profit = ${formatNum(step.answer)}.`),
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
          ? t(`พร้อมแล้ว (n=${step.n}, k=${step.k}) · กดขั้นถัดไปหรือเล่นอัตโนมัติ`, `Ready (n=${step.n}, k=${step.k}) · press Next step or Auto play.`)
          : t(`ขั้น ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`),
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

  function setProblem(prices, strategy, k, note) {
    stopAuto();
    currentPrices = prices.slice();
    currentStrategy = strategy.slice();
    currentK = k;
    built = buildSteps(currentPrices, currentStrategy, currentK);
    steps = built.steps;
    stepIndex = 0;
    correct = false;
    answerCheck.reset();
    render();
    setStatus(shell, note, "");
  }

  function readLimit(input, min, max, mustBeEven = false) {
    const text = input.value.trim();
    if (text === "") return null;
    const value = Number(text);
    if (!Number.isInteger(value) || value < min || value > max) return null;
    if (mustBeEven && value % 2 !== 0) return null;
    return value;
  }

  function applyLimits() {
    const nextDays = readLimit(daysInput, MIN_DAYS, MAX_DAYS);
    const nextK = readLimit(kInput, 2, MAX_DAYS, true);
    const validDays = nextDays !== null;
    const validK = nextK !== null;
    daysInput.setCustomValidity(validDays ? "" : t(`ใส่จำนวนเต็ม ${MIN_DAYS}–${MAX_DAYS}`, `Enter ${MIN_DAYS}–${MAX_DAYS}.`));
    kInput.setCustomValidity(validK ? "" : t(`ใส่เลขคู่ 2–${MAX_DAYS}`, `Enter even 2–${MAX_DAYS}.`));
    if (!validDays || !validK || !daysInput.reportValidity() || !kInput.reportValidity()) {
      settingsStatus.textContent = t(
        "ยังใช้โจทย์เดิม เพราะค่าเพดานอยู่นอกช่วงที่อนุญาต",
        "Keeping current problem because limits are invalid.",
      );
      return;
    }

    settingsStatus.textContent = "";
    maxDays = nextDays;
    maxK = nextK;
    const g = generateRandomProblem(maxDays, maxK);
    setProblem(
      g.prices,
      g.strategy,
      g.k,
      t(
        `ใช้เพดานใหม่: n ≤ ${maxDays}, k ≤ ${maxK} · สร้างโจทย์ n = ${g.prices.length}, k = ${g.k}`,
        `New limits: n ≤ ${maxDays}, k ≤ ${maxK} · generated n = ${g.prices.length}, k = ${g.k}.`,
      ),
    );
  }

  function randomize() {
    stopAuto();
    const g = generateRandomProblem(maxDays, maxK);
    setProblem(
      g.prices,
      g.strategy,
      g.k,
      t(
        `สุ่มโจทย์ใหม่: n = ${g.prices.length}, k = ${g.k}`,
        `New random problem: n = ${g.prices.length}, k = ${g.k}.`,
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
