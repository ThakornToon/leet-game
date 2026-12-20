import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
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

const MIN_DAYS = 6;
const MAX_DAYS = 12;
const DEFAULT_DAYS = 8;
const MIN_K = 1;
const MAX_K = 5;
const DEFAULT_K = 3;
const SVG_NS = "http://www.w3.org/2000/svg";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ซื้อ-ขายสูงสุดกับเพดานเทรด", "Best profit with a trade cap"),
    description: t(
      "เลือกราคาซื้อ-ขายได้ไม่เกิน k เทรด ดู DP ทีละวัน แล้วติดตามเทรดที่เลือกบนกราฟ",
      "Choose buy-sell pairs with at most k trades. Follow the daily DP, then trace the chosen trades on the chart.",
    ),
  });

  let days = DEFAULT_DAYS;
  let k = DEFAULT_K;
  let prices = [];
  let analysis = null;
  let steps = [];
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  let chartRefs = null;

  const chartViewport = element("div", "stock-chart-viewport");
  const summary = element("div", "stock-summary");
  const stepCountValue = element("strong", "stock-summary-value", "1 / 1");
  const totalValue = element("strong", "stock-summary-value", "0");
  const tradeCountValue = element("strong", "stock-summary-value", "—");
  const stepSummaryItem = element("div", "stock-summary-item");
  stepSummaryItem.append(element("span", "stock-summary-label", t("ขั้น", "Step")), stepCountValue);
  const totalSummaryItem = element("div", "stock-summary-item is-accent");
  totalSummaryItem.append(
    element("span", "stock-summary-label", t("กำไรสูงสุดถึงตอนนี้", "Best profit so far")),
    totalValue,
  );
  const tradeSummaryItem = element("div", "stock-summary-item");
  tradeSummaryItem.append(
    element("span", "stock-summary-label", t("เทรดที่เลือก", "Chosen trades")),
    tradeCountValue,
  );
  summary.append(stepSummaryItem, totalSummaryItem, tradeSummaryItem);

  const ledger = element("div", "stock-ledger");
  const ledgerHead = element("div", "stock-ledger-head");
  ledgerHead.append(element("span", "stock-ledger-title", t("บันทึกเทรด", "Trade ledger")));
  const ledgerTotal = element("strong", "stock-total-value", "+0");
  ledgerHead.append(ledgerTotal);
  const ledgerItems = element("div", "stock-ledger-items");
  ledger.append(ledgerHead, ledgerItems);

  const stepCard = element("div", "stock-step-card");
  const stepKicker = element("p", "stock-step-kicker");
  const stepTitle = element("h3", "stock-step-title");
  const stepBody = element("p", "stock-step-body is-pre-line");
  const stepMath = element("p", "stock-step-math");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const stepDetails = element("details", "stock-step-details");
  const stepToggle = element("summary");
  stepToggle.textContent = t(
    "ดูทุกขั้น — คลิกเพื่อกระโดดไปยังขั้น",
    "See all steps — click to jump to any step",
  );
  const stepList = element("div", "stock-step-list");
  stepDetails.append(stepToggle, stepList);

  shell.board.append(summary, chartViewport, ledger, stepCard, stepDetails);

  const prevButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), prevStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resetButton = actionButton(t("เริ่มใหม่", "Restart"), resetRun, "button-outline");
  shell.actions.append(prevButton, nextButton, autoButton, resetButton);

  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("ซื้อก่อนขาย ไม่เกิน k เทรด", "Buy before you sell, at most k trades"),
    t(
      "เทรดหนึ่งเทรดคือการซื้อก่อนแล้วขาย กำไรคือราคาขายลบราคาซื้อ เทรดที่สองต้องเริ่มหลังเทรดแรกปิด และคุณไม่จำเป็นต้องใช้ครบทุกเทรด การไม่ซื้อขายก็ได้กำไร 0",
      "A trade buys before it sells, and profit is the sale price minus the buy price. Later trades must start after the previous one closes. You may use fewer than k trades, and doing nothing is valid with profit 0.",
    ),
  );

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตาม k และเวลาที่มี", "Choose based on k and time"),
    [
      [
        t("DP buy/profit ตามจำนวนเทรด", "buy/profit DP by number of trades"),
        t("O(n·k)", "O(n·k)"),
        t("วิธีใน repo: อัปเดต buy[j]/profit[j] ทุกวัน", "Repo approach: update buy[j]/profit[j] every day"),
      ],
      [
        t("recursive memoization (วัน, เทรด, ถือ/ไม่ถือ)", "Recursive memoization (day, trades, holding)"),
        t("O(n·k)", "O(n·k)"),
        t("ถูกต้องแต่ใช้ stack/memory มากกว่า DP แบบวน", "Correct but uses more stack/memory than the iterative DP"),
      ],
      [
        t("ทดลองเลือกเทรดทุกแบบ (brute force)", "Try every trade selection"),
        t("exponential ตาม n/k", "exponential in n/k"),
        t("ใช้แค่ข้อมูลเล็กมากเพื่อตรวจสอบ", "Only practical for tiny inputs to verify"),
      ],
    ],
  );

  const analysisTitle = element("h2", "", t("การวิเคราะห์", "Analysis"));
  const analysisDescription = element("p", "module-side-description", "");
  const analysisTableHost = element("div", "stock4-table-host");
  const analysisNote = element(
    "p",
    "stock4-note",
    t(
      "cash[t] คือกำไรสูงสุดเมื่อใช้เทรดไม่เกิน t หลังผ่านวันนั้น และ hold[t] คือสถานะเมื่อถือหุ้นอยู่ ตารางนี้แสดงค่า cash[t] หลังแต่ละวัน; แถวที่แสงสว่างคือขั้นที่กำลังดู",
      "cash[t] is the best profit with at most t trades after that day, and hold[t] is the state while holding a share. The table shows cash[t] after each day; the highlighted row is the current step.",
    ),
  );
  const analysisPanel = element("section", "answer-card module-side-panel");
  analysisPanel.append(
    element("p", "section-label", t("ขั้นตอนการคำนวณ", "How it is calculated")),
    analysisTitle,
    analysisDescription,
    analysisTableHost,
    analysisNote,
  );
  shell.sidebar.append(analysisPanel);

  const formulaPanel = element("section", "answer-card module-side-panel");
  formulaPanel.append(
    element("p", "section-label", t("สูตร", "Formula")),
    element("h2", "", t("DP แบบถือ/ไม่ถือ", "Hold / no-hold DP")),
    element(
      "p",
      "module-side-description is-pre-line",
      t(
        "เริ่มจาก cash[t]=0 และ hold[t]=-Infinity (ยกเว้น t=0)\nแต่ละวันสำหรับ t=1..k:\nhold[t]=max(hold[t], cash[t-1]-price)\ncash[t]=max(cash[t], hold[t]+price)\nกำไรสูงสุดคือ cash[k]",
        "Start with cash[t]=0 and hold[t]=-Infinity (except t=0)\nEach day, for t=1..k:\nhold[t]=max(hold[t], cash[t-1]-price)\ncash[t]=max(cash[t], hold[t]+price)\nThe answer is cash[k]",
      ),
    ),
  );
  shell.sidebar.append(formulaPanel);

  const settings = settingsPanel(
    shell.sidebar,
    t("พารามิเตอร์และการสุ่ม", "Parameters and randomness"),
    t("กำหนดจำนวนวันและเพดาน k", "Set the number of days and the cap k"),
  );
  const daysField = labelledInput(t(`จำนวนวัน (${MIN_DAYS}–${MAX_DAYS})`, `Number of days (${MIN_DAYS}–${MAX_DAYS})`), {
    type: "number",
    value: String(days),
    min: MIN_DAYS,
    max: MAX_DAYS,
    step: 1,
  });
  daysField.input.addEventListener("input", () => daysField.input.setCustomValidity(""));
  const kField = labelledInput(t(`จำนวนเทรดสูงสุด (${MIN_K}–${MAX_K})`, `Maximum transactions (${MIN_K}–${MAX_K})`), {
    type: "number",
    value: String(k),
    min: MIN_K,
    max: MAX_K,
    step: 1,
  });
  kField.input.addEventListener("input", () => kField.input.setCustomValidity(""));
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const nextDays = daysField.input.valueAsNumber;
      const nextK = kField.input.valueAsNumber;
      daysField.input.setCustomValidity(
        Number.isInteger(nextDays) && nextDays >= MIN_DAYS && nextDays <= MAX_DAYS
          ? ""
          : t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_DAYS} ถึง ${MAX_DAYS}`, `Enter a whole number from ${MIN_DAYS} to ${MAX_DAYS}.`),
      );
      kField.input.setCustomValidity(
        Number.isInteger(nextK) && nextK >= MIN_K && nextK <= MAX_K
          ? ""
          : t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_K} ถึง ${MAX_K}`, `Enter a whole number from ${MIN_K} to ${MAX_K}.`),
      );
      if (!daysField.input.reportValidity() || !kField.input.reportValidity()) return;
      days = nextDays;
      k = nextK;
      newPuzzle();
    },
    "button-primary",
  );
  const randomButton = actionButton(
    t("สุ่มราคาฉบับใหม่", "Randomize example"),
    newPuzzle,
    "button-outline",
  );
  settings.append(
    daysField.label,
    element(
      "p",
      "module-side-description setting-range",
      t(
        `ช่วง ${MIN_DAYS}–${MAX_DAYS} วัน · ค่าที่เลือกใช้เป็นจำนวนวันของบทใหม่`,
        `Allowed range: ${MIN_DAYS}–${MAX_DAYS} days. The chosen value is the number of days for a new example.`,
      ),
    ),
    kField.label,
    element(
      "p",
      "module-side-description setting-range",
      t(
        `ช่วง ${MIN_K}–${MAX_K} เทรด · ค่านี้คือเพดานสูงสุด ไม่ต้องใช้ครบทุกเทรด`,
        `Allowed range: ${MIN_K}–${MAX_K} trades. This is a cap; you do not have to use all of them.`,
      ),
    ),
    applyButton,
    randomButton,
  );

  const finalAnswer = answerPanel(shell, {
    title: t("คำตอบสุดท้าย: กำไรสูงสุด", "Final answer: maximum profit"),
    label: t("กำไรสูงสุด (ดอลลาร์, ไม่ติดลบ)", "Maximum profit (non-negative dollars)"),
    placeholder: t("เช่น 6", "e.g. 6"),
    type: "number",
    min: 0,
    step: 1,
    validate(raw) {
      const text = raw.trim();
      if (!/^\+?\d+$/.test(text)) {
        return {
          ok: false,
          message: t("ใส่จำนวนเต็มที่ไม่ติดลบ เช่น 6", "Enter a non-negative whole number, e.g. 6."),
        };
      }
      const value = Number(text);
      if (value !== analysis.bestProfit) {
        return {
          ok: false,
          message: t("ยังไม่ตรงกับกำไรสูงสุด ลองดูขั้นสรุปหรือ analysis", "Not the maximum profit yet. Check the final step or analysis."),
        };
      }
      return {
        ok: true,
        message: t(`ถูกต้อง กำไรสูงสุด +${value}`, `Correct! Maximum profit +${value}.`),
      };
    },
  });

  newPuzzle();

  function buildSteps() {
    return [
      { kind: "intro" },
      ...prices.map((_, index) => ({ kind: "day", day: index })),
      { kind: "result" },
      { kind: "trades" },
    ];
  }

  function createPrices(count) {
    return Array.from({ length: count }, () => randomInteger(1, 100));
  }

  function analyze(values, cap) {
    const n = values.length;
    let cash = new Array(cap + 1).fill(0);
    let hold = new Array(cap + 1).fill(-Infinity);
    const cashHistory = [cash.slice()];
    const holdHistory = [hold.slice()];

    for (const price of values) {
      const prevCash = cash;
      const prevHold = hold;
      const nextCash = cash.slice();
      const nextHold = hold.slice();
      for (let t = 1; t <= cap; t += 1) {
        nextHold[t] = Math.max(prevHold[t], prevCash[t - 1] - price);
        nextCash[t] = Math.max(prevCash[t], prevHold[t] + price);
      }
      cash = nextCash;
      hold = nextHold;
      cashHistory.push(cash.slice());
      holdHistory.push(hold.slice());
    }

    // Recover one optimal set of trades by walking the cash/hold histories backward.
    const events = [];
    let index = n - 1;
    let state = "cash";
    let capLeft = cap;
    while (index >= 0) {
      if (state === "cash") {
        let changeDay = index;
        while (changeDay >= 0 && cashHistory[changeDay + 1][capLeft] === cashHistory[changeDay][capLeft]) {
          changeDay -= 1;
        }
        if (changeDay < 0) break;
        events.push({ day: changeDay, type: "sell", t: capLeft });
        index = changeDay - 1;
        state = "hold";
      } else {
        let changeDay = index;
        while (
          changeDay >= 0 &&
          holdHistory[changeDay + 1][capLeft] === holdHistory[changeDay][capLeft]
        ) {
          changeDay -= 1;
        }
        if (changeDay < 0) break;
        events.push({ day: changeDay, type: "buy", t: capLeft });
        index = changeDay - 1;
        state = "cash";
        capLeft -= 1;
        if (capLeft < 0) break;
      }
    }

    events.reverse();
    const trades = [];
    let open = null;
    for (const event of events) {
      if (event.type === "buy") {
        if (open) trades.push({ buy: open.buy, sell: open.sell, profit: 0 });
        open = { buy: event.day, sell: null, profit: 0 };
      } else if (open) {
        open.sell = event.day;
        open.profit = values[event.day] - values[open.buy];
        trades.push(open);
        open = null;
      } else {
        trades.push({ buy: null, sell: event.day, profit: null });
      }
    }
    if (open) trades.push({ ...open, profit: 0 });

    return {
      values: [...values],
      n,
      cap,
      bestProfit: cash[cap],
      cashHistory,
      holdHistory,
      trades,
      events,
    };
  }

  function newPuzzle() {
    stopAuto();
    prices = createPrices(days);
    analysis = analyze(prices, k);
    steps = buildSteps();
    stepIndex = 0;
    finalAnswer.reset();
    clearFeedback(shell);
    buildChart();
    buildStepList();
    renderStep();
    setStatus(
      shell,
      t(
        "มีบทใหม่แล้ว กด “ขั้นถัดไป” หรือ “เล่นอัตโนมัติ” เพื่อเริ่มดู",
        "A new example is ready. Press “Next step” or “Play auto” to start.",
      ),
    );
  }

  function describeStep(step) {
    const index = stepIndex + 1;
    if (step.kind === "intro") {
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · กฎ`, `Step ${index} of ${steps.length} · rules`),
        title: t("กฎและ DP", "Rules and DP"),
        body: t(
          `มี ${prices.length} วัน และ k=${k} คือจำนวนเทรดสูงสุด (ไม่ต้องใช้ครบ)\ncash[t] คือกำไรสูงสุดด้วยเทรดไม่เกิน t\nhold[t] คือสถานะเมื่อถือหุ้น\nเริ่มจาก cash[t]=0 และ hold[t]=-Infinity (ยกเว้น t=0)`,
          `There are ${prices.length} days and k=${k} is the maximum number of trades, not a requirement.\ncash[t] is the best profit with at most t trades.\nhold[t] is the state while holding a share.\nStart with cash[t]=0 and hold[t]=-Infinity (except t=0).`,
        ),
        math: t(
          `cash[t] =\nmax(cash[t], hold[t]+price)\nhold[t] =\nmax(hold[t], cash[t-1]-price)`,
          `cash[t] =\nmax(cash[t], hold[t]+price)\nhold[t] =\nmax(hold[t], cash[t-1]-price)`,
        ),
      };
    }

    if (step.kind === "day") {
      const beforeCash = analysis.cashHistory[step.day];
      const afterCash = analysis.cashHistory[step.day + 1];
      const beforeHold = analysis.holdHistory[step.day];
      const afterHold = analysis.holdHistory[step.day + 1];
      const changes = [];
      for (let t = 1; t <= k; t += 1) {
        if (afterCash[t] !== beforeCash[t]) {
          changes.push(`cash[${t}] ${formatValue(beforeCash[t])}→${formatValue(afterCash[t])} (sell)`);
        }
        if (afterHold[t] !== beforeHold[t]) {
          changes.push(`hold[${t}] ${formatValue(beforeHold[t])}→${formatValue(afterHold[t])} (buy)`);
        }
      }
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · วันที่ ${step.day + 1}`, `Step ${index} of ${steps.length} · day ${step.day + 1}`),
        title: t(`วันที่ ${step.day + 1} · ราคา ${prices[step.day]}`, `Day ${step.day + 1} · price ${prices[step.day]}`),
        body: t(
          `ก่อนวันนี้ cash[k]=${formatValue(beforeCash[k])} hold[k]=${formatValue(beforeHold[k])}\nหลังวันนี้ cash[k]=${formatValue(afterCash[k])} hold[k]=${formatValue(afterHold[k])}` +
            (changes.length ? `\nการเปลี่ยนแปลง:\n${changes.join("\n")}` : "\nไม่มีการเปลี่ยนแปลงในวันนี้"),
          `Before today cash[k]=${formatValue(beforeCash[k])} hold[k]=${formatValue(beforeHold[k])}\nAfter today cash[k]=${formatValue(afterCash[k])} hold[k]=${formatValue(afterHold[k])}` +
            (changes.length ? `\nChanges:\n${changes.join("\n")}` : "\nNo change today."),
        ),
        math: t(
          `hold[${k}] =\nmax(hold[${k}], cash[${k - 1}]−${prices[step.day]})\ncash[${k}] =\nmax(cash[${k}], hold[${k}]+${prices[step.day]})`,
          `hold[${k}] =\nmax(hold[${k}], cash[${k - 1}]−${prices[step.day]})\ncash[${k}] =\nmax(cash[${k}], hold[${k}]+${prices[step.day]})`,
        ),
      };
    }

    if (step.kind === "result") {
      const trades = analysis.trades;
      const tradeText =
        trades.length === 0
          ? t("ไม่มีช่วงที่ทำกำไรได้ การไม่ซื้อขายให้กำไร 0", "No window is profitable, so not trading is optimal with profit 0.")
          : t(
              `${trades.length} เทรดให้ผลรวม ${formatNumber(analysis.bestProfit)} และใช้เพดาน k=${k} ได้${trades.length === k ? " ครบทุกเทรด" : ` ใช้ ${trades.length} จาก ${k}`}`,
              `${trades.length} trade(s) sum to ${formatNumber(analysis.bestProfit)} using ${trades.length === k ? "all" : `${trades.length} of`} the k=${k} cap.`,
            );
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · ผลลัพธ์`, `Step ${index} of ${steps.length} · result`),
        title: t(`กำไรสูงสุด ${formatNumber(analysis.bestProfit)}`, `Maximum profit ${formatNumber(analysis.bestProfit)}`),
        body: t(`${tradeText}\nกำไรสูงสุดคือ cash[${k}] = ${formatNumber(analysis.bestProfit)}`, `${tradeText}\nThe answer is cash[${k}] = ${formatNumber(analysis.bestProfit)}.`),
        math: t(`cash[${k}] = ${formatNumber(analysis.bestProfit)}`, `cash[${k}] = ${formatNumber(analysis.bestProfit)}`),
      };
    }

    const tradeLines = analysis.trades
      .map(
        (trade, tradeIndex) =>
          `${tradeIndex + 1}) ซื้อวันที่ ${trade.buy + 1} ราคา ${prices[trade.buy]} → ขายวันที่ ${trade.sell + 1} ราคา ${prices[trade.sell]} · +${trade.profit}`,
      )
      .join("\n");
    return {
      kicker: t(`ขั้น ${index} จาก ${steps.length} · เทรดที่เลือก`, `Step ${index} of ${steps.length} · chosen trades`),
      title: t("เทรดที่เลือก", "Chosen trades"),
      body: t(
        analysis.trades.length === 0
          ? "ไม่มีเทรดที่ทำกำไรได้"
          : tradeLines,
        analysis.trades.length === 0 ? "No profitable trade." : tradeLines,
      ),
      math: t(`ผลรวม = ${formatNumber(analysis.bestProfit)}`, `sum = ${formatNumber(analysis.bestProfit)}`),
    };
  }

  function renderStep() {
    const step = steps[stepIndex];
    const currentBest =
      step.kind === "intro" ? 0 : step.kind === "day" ? analysis.cashHistory[step.day + 1][k] : analysis.bestProfit;
    const chosen = step.kind === "result" || step.kind === "trades" ? analysis.trades.length : null;

    stepCountValue.textContent = `${stepIndex + 1} / ${steps.length}`;
    totalValue.textContent = formatNumber(currentBest);
    tradeCountValue.textContent = chosen === null ? "—" : `${chosen} / ${k}`;

    const copy = describeStep(step);
    stepKicker.textContent = copy.kicker;
    stepTitle.textContent = copy.title;
    stepBody.textContent = copy.body;
    stepMath.textContent = copy.math;

    renderLedger(step);
    paintChart(step);
    renderAnalysis(step);

    [...stepList.children].forEach((item, index) => item.classList.toggle("is-current", index === stepIndex));
    prevButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    nextButton.textContent =
      stepIndex === steps.length - 1
        ? t("อยู่ที่ขั้นสุดท้าย", "At the last step")
        : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function renderLedger(step) {
    ledgerItems.replaceChildren();
    if (step.kind === "intro" || step.kind === "day") {
      ledgerItems.append(
        element("span", "stock-ledger-empty", t("ยังไม่มีเทรดที่ตัดสิน", "No trades decided yet.")),
      );
      ledgerTotal.textContent = "+0";
      return;
    }
    if (analysis.trades.length === 0) {
      ledgerItems.append(
        element("span", "stock-ledger-empty", t("ไม่มีเทรดที่ทำกำไรได้", "No profitable trade.")),
      );
      ledgerTotal.textContent = "+0";
      return;
    }
    analysis.trades.forEach((trade, index) => {
      const item = element("div", "stock-ledger-item");
      item.append(
        element("span", "stock-ledger-index", String(index + 1)),
        document.createTextNode(
          t(
            `ซื้อวันที่ ${trade.buy + 1} (${prices[trade.buy]}) → ขายวันที่ ${trade.sell + 1} (${prices[trade.sell]}) · +${trade.profit}`,
            `Buy day ${trade.buy + 1} (${prices[trade.buy]}) → sell day ${trade.sell + 1} (${prices[trade.sell]}) · +${trade.profit}`,
          ),
        ),
      );
      ledgerItems.append(item);
    });
    ledgerTotal.textContent = `+${formatNumber(analysis.bestProfit)}`;
  }

  function renderAnalysis(step) {
    if (step.kind === "intro") {
      analysisDescription.textContent = t(
        `เริ่มจากวันที่ 0 ก่อนซื้อขาย: cash[t]=0 ทุก t; hold[t]=-Infinity (ยกเว้น t=0)`,
        `Start at day 0 before any trade: cash[t]=0 for every t; hold[t]=-Infinity (except t=0).`,
      );
    } else if (step.kind === "day") {
      analysisDescription.textContent = t(
        `กำลังดูวันที่ ${step.day + 1}: cash[${k}] หลังวันนี้ = ${formatNumber(analysis.cashHistory[step.day + 1][k])}`,
        `Looking at day ${step.day + 1}: cash[${k}] after today = ${formatNumber(analysis.cashHistory[step.day + 1][k])}.`,
      );
    } else {
      analysisDescription.textContent = t(
        `ผลลัพธ์: cash[${k}] = ${formatNumber(analysis.bestProfit)}; แถวสุดท้ายคือหลังวันที่ ${analysis.n}`,
        `Result: cash[${k}] = ${formatNumber(analysis.bestProfit)}; the last row is after day ${analysis.n}.`,
      );
    }
    renderTable(step);
  }

  function renderTable(step) {
    const maxRow = step.kind === "intro" ? 0 : step.kind === "day" ? step.day + 1 : analysis.n;
    const wrap = element("div", "stock4-table-wrap");
    const table = element("table", "stock4-table");
    const thead = element("thead");
    const headRow = element("tr");
    headRow.append(element("th", "", t("วัน", "Day")));
    for (let tIndex = 1; tIndex <= k; tIndex += 1) headRow.append(element("th", "", `t=${tIndex}`));
    thead.append(headRow);

    const tbody = element("tbody");
    for (let day = 0; day <= maxRow; day += 1) {
      const tr = element("tr");
      if (
        (step.kind === "intro" && day === 0) ||
        (step.kind === "day" && day === step.day + 1) ||
        ((step.kind === "result" || step.kind === "trades") && day === analysis.n)
      ) {
        tr.classList.add("is-current");
      }
      const rowHead = element("th", "", day === 0 ? t("ก่อน", "before") : String(day));
      rowHead.setAttribute("scope", "row");
      tr.append(rowHead);
      for (let tIndex = 1; tIndex <= k; tIndex += 1) {
        tr.append(element("td", "", String(analysis.cashHistory[day][tIndex])));
      }
      tbody.append(tr);
    }
    table.append(thead, tbody);
    wrap.append(table);
    analysisTableHost.replaceChildren(wrap);
  }

  function buildChart() {
    const width = Math.max(280, Math.floor(chartViewport.clientWidth) - 16);
    const height = width < 420 ? 250 : width < 620 ? 292 : 332;
    const padLeft = 46;
    const padRight = 18;
    const top = 42;
    const bottom = 34;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - top - bottom;
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const span = Math.max(1, maxPrice - minPrice);
    const yMin = minPrice - span * 0.16;
    const yMax = maxPrice + span * 0.2;
    const yRange = yMax - yMin;
    const baseline = top + plotHeight;
    const xFor = (index) =>
      prices.length === 1
        ? padLeft + plotWidth / 2
        : padLeft + (index / (prices.length - 1)) * plotWidth;
    const yFor = (value) => top + plotHeight - ((value - yMin) / yRange) * plotHeight;

    const svg = svgElement("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": t("แผนภูมิราคาหุ้นกับเทรดที่เลือก", "Stock price chart with chosen trades"),
    });
    svg.classList.add("stock-svg");

    const defs = svgElement("defs");
    const gradient = svgElement("linearGradient", {
      id: "stock4-area-fill",
      x1: "0",
      y1: "0",
      x2: "0",
      y2: "1",
    });
    gradient.append(
      svgElement("stop", { offset: "0%", "stop-color": "#7d9d75", "stop-opacity": "0.2" }),
      svgElement("stop", { offset: "100%", "stop-color": "#7d9d75", "stop-opacity": "0.02" }),
    );
    defs.append(gradient);
    svg.append(defs);

    for (let tick = 0; tick <= 4; tick += 1) {
      const value = yMin + (yRange * tick) / 4;
      const y = yFor(value);
      svg.append(svgElement("line", { class: "stk-grid", x1: padLeft, x2: width - padRight, y1: y, y2: y }));
      const label = svgElement("text", {
        class: "stk-axis-label",
        x: padLeft - 10,
        y: y + 4,
        "text-anchor": "end",
      });
      label.textContent = formatTick(value);
      svg.append(label);
    }

    const points = prices.map((price, index) => `${xFor(index)},${yFor(price)}`);
    const areaD = `M ${points.join(" L ")} L ${xFor(prices.length - 1)},${baseline} L ${xFor(0)},${baseline} Z`;
    svg.append(svgElement("path", { class: "stock4-area", d: areaD, fill: "url(#stock4-area-fill)" }));
    svg.append(svgElement("path", { class: "stock4-line", d: `M ${points.join(" L ")}` }));

    const dayLabelEvery = Math.max(1, Math.ceil(prices.length / 12));
    prices.forEach((price, index) => {
      if (index % dayLabelEvery !== 0 && index !== prices.length - 1) return;
      const label = svgElement("text", {
        class: "stk-axis-label stk-day-label",
        x: xFor(index),
        y: height - 10,
        "text-anchor": "middle",
      });
      label.textContent = String(index + 1);
      svg.append(label);
    });

    const dotGroup = svgElement("g", { class: "stock4-dots" });
    const dots = prices.map((price, index) => {
      const circle = svgElement("circle", {
        class: "stk-dot",
        cx: xFor(index),
        cy: yFor(price),
        r: 3.6,
      });
      const title = svgElement("title");
      title.textContent = t(`วันที่ ${index + 1}: ${price}`, `Day ${index + 1}: ${price}`);
      circle.append(title);
      dotGroup.append(circle);
      return circle;
    });
    svg.append(dotGroup);

    const tradeGroup = svgElement("g", { class: "stock4-trades" });
    const bands = analysis.trades.map((trade, index) => {
      const rect = svgElement("rect", {
        class: `stock4-band stock4-band-${index + 1}`,
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        rx: 6,
      });
      applyBand(rect, trade, xFor, yFor);
      tradeGroup.append(rect);
      return rect;
    });
    const badges = analysis.trades.map((trade, index) => {
      const group = svgElement("g", { class: "stock4-badge" });
      const rect = svgElement("rect", { x: -20, y: -12, width: 40, height: 24, rx: 12 });
      const text = svgElement("text", { x: 0, y: 5, "text-anchor": "middle" });
      text.textContent = `#${index + 1}`;
      group.append(rect, text);
      placeBadge(group, trade, xFor, yFor, width, height);
      tradeGroup.append(group);
      return group;
    });
    svg.append(tradeGroup);

    const currentGroup = svgElement("g", { class: "stock4-current" });
    const currentLine = svgElement("line", {
      class: "stock4-current-line",
      x1: 0,
      x2: 0,
      y1: top,
      y2: top + plotHeight,
    });
    const currentDot = svgElement("circle", {
      class: "stock4-current-dot",
      cx: 0,
      cy: 0,
      r: 5,
    });
    currentGroup.append(currentLine, currentDot);
    svg.append(currentGroup);

    chartViewport.replaceChildren(svg);
    chartRefs = {
      svg,
      width,
      height,
      xFor,
      yFor,
      bands,
      badges,
      dots,
      currentLine,
      currentDot,
    };
  }

  function paintChart(step) {
    if (!chartRefs) return;
    const showTrades = step.kind === "result" || step.kind === "trades";
    chartRefs.bands.forEach((band) => band.classList.toggle("is-visible", showTrades));
    chartRefs.badges.forEach((badge) => badge.classList.toggle("is-visible", showTrades));
    const day = step.kind === "day" ? step.day : -1;
    chartRefs.dots.forEach((dot, index) => dot.classList.toggle("is-active", index === day));
    if (day >= 0) {
      chartRefs.currentLine.classList.add("is-visible");
      chartRefs.currentDot.classList.add("is-visible");
      chartRefs.currentLine.setAttribute("x1", String(chartRefs.xFor(day)));
      chartRefs.currentLine.setAttribute("x2", String(chartRefs.xFor(day)));
      chartRefs.currentDot.setAttribute("cx", String(chartRefs.xFor(day)));
      chartRefs.currentDot.setAttribute("cy", String(chartRefs.yFor(prices[day])));
    } else {
      chartRefs.currentLine.classList.remove("is-visible");
      chartRefs.currentDot.classList.remove("is-visible");
    }
  }

  function applyBand(rect, trade, xFor, yFor) {
    const x1 = xFor(trade.buy);
    const x2 = xFor(trade.sell);
    const y1 = yFor(prices[trade.buy]);
    const y2 = yFor(prices[trade.sell]);
    rect.setAttribute("x", String(Math.min(x1, x2)));
    rect.setAttribute("y", String(Math.min(y1, y2)));
    rect.setAttribute("width", String(Math.max(1, Math.abs(x2 - x1))));
    rect.setAttribute("height", String(Math.max(1, Math.abs(y2 - y1))));
  }

  function placeBadge(group, trade, xFor, yFor, width, height) {
    const midX = (xFor(trade.buy) + xFor(trade.sell)) / 2;
    const highY = Math.min(yFor(prices[trade.buy]), yFor(prices[trade.sell]));
    const x = Math.max(28, Math.min(width - 28, midX));
    const y = Math.max(20, Math.min(height - 40, highY - 30));
    group.setAttribute("transform", `translate(${x},${y})`);
  }

  function buildStepList() {
    stepList.replaceChildren();
    steps.forEach((step, index) => {
      const button = actionButton(stepButtonLabel(step, index), () => {
        stopAuto();
        clearFeedback(shell);
        setStep(index);
        setStatus(shell, t(`อยู่ที่ขั้น ${index + 1} จาก ${steps.length}`, `At step ${index + 1} of ${steps.length}.`));
      }, "button-outline");
      button.classList.add("stock-step-jump");
      stepList.append(button);
    });
    renderStep();
  }

  function stepButtonLabel(step, index) {
    if (step.kind === "intro") return t(`ขั้น ${index + 1} · กฎ`, `Step ${index + 1} · rules`);
    if (step.kind === "day") return t(`ขั้น ${index + 1} · วันที่ ${step.day + 1}`, `Step ${index + 1} · day ${step.day + 1}`);
    if (step.kind === "result") return t(`ขั้น ${index + 1} · ผลลัพธ์`, `Step ${index + 1} · result`);
    return t(`ขั้น ${index + 1} · เทรด`, `Step ${index + 1} · trades`);
  }

  function prevStep() {
    if (stepIndex === 0) return;
    stopAuto();
    setStep(stepIndex - 1);
    setStatus(shell, t(`อยู่ที่ขั้น ${stepIndex} จาก ${steps.length}`, `At step ${stepIndex} of ${steps.length}.`));
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    setStep(stepIndex + 1);
    if (stepIndex === steps.length - 1) finishRun();
    else setStatus(shell, t(`กำลังที่ขั้น ${stepIndex + 1} จาก ${steps.length}`, `Step ${stepIndex + 1} of ${steps.length}.`));
  }

  function toggleAuto() {
    if (autoPlaying) {
      stopAuto();
      setStatus(shell, t("หยุดการเดินอัตโนมัติ", "Auto-play paused."));
      return;
    }
    if (stepIndex >= steps.length - 1) setStep(0);
    startAuto();
  }

  function startAuto() {
    stopAuto();
    autoPlaying = true;
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        finishRun();
        return;
      }
      setStep(stepIndex + 1);
      if (stepIndex === steps.length - 1) finishRun();
    }, 1300);
    renderStep();
  }

  function stopAuto() {
    autoPlaying = false;
    if (autoTimer !== null) clearInterval(autoTimer);
    autoTimer = null;
  }

  function setStep(index) {
    stepIndex = Math.max(0, Math.min(steps.length - 1, index));
    renderStep();
  }

  function finishRun() {
    stopAuto();
    renderStep();
    setStatus(
      shell,
      t(`เดินทุกขั้นแล้ว กำไรสูงสุด ${formatNumber(analysis.bestProfit)}`, `You walked every step — maximum profit ${formatNumber(analysis.bestProfit)}.`),
      "success",
    );
    const trades = analysis.trades;
    showFeedback(
      shell,
      "success",
      trades.length === 0
        ? t("ไม่มีช่วงที่ทำกำไรได้ การไม่ซื้อขายคือคำตอบที่ดีที่สุด", "No window is profitable, so not trading is optimal.")
        : t(
            `${trades.length} เทรด: ${trades.map((trade) => `+${trade.profit}`).join(" + ")} = ${formatNumber(analysis.bestProfit)}`,
            `${trades.length} trade(s): ${trades.map((trade) => `+${trade.profit}`).join(" + ")} = ${formatNumber(analysis.bestProfit)}`,
          ),
    );
  }

  function resetRun() {
    stopAuto();
    setStep(0);
    clearFeedback(shell);
    setStatus(
      shell,
      t("เริ่มที่ขั้นแรกแล้ว กด “ขั้นถัดไป” หรือ “เล่นอัตโนมัติ”", "Back to the first step. Press “Next step” or “Play auto”."),
    );
  }

  let resizeTimer = null;
  const handleResize = () => {
    if (resizeTimer !== null) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      if (!chartRefs) return;
      const width = Math.max(280, Math.floor(chartViewport.clientWidth) - 16);
      if (Math.abs(width - chartRefs.width) < 4) return;
      buildChart();
      renderStep();
    }, 80);
  };
  window.addEventListener("resize", handleResize);
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(chartViewport);
}

function formatValue(value) {
  return Number.isFinite(value) ? String(value) : "—";
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatTick(value) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function svgElement(tagName, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tagName);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}