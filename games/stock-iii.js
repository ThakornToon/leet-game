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

const EXAMPLE_PRICES = [3, 3, 5, 0, 0, 3, 1, 4];
const MIN_DAYS = 6;
const MAX_DAYS = 16;
const DEFAULT_DAYS = 8;
const SVG_NS = "http://www.w3.org/2000/svg";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ซื้อ-ขายสองรอบกับภาพกราฟ", "Two trades, one chart"),
    description: t(
      "ทำกำไรจากการซื้อ-ขายไม่เกินสองรอบ ดูLeft/Right pass ก่อน แล้วติดตามเทรดสองเทรดบนกราฟทีละขั้น",
      "Maximize profit with at most two transactions. Follow the left and right passes, then trace both trades on the chart step by step.",
    ),
  });

  let prices = [...EXAMPLE_PRICES];
  let days = DEFAULT_DAYS;
  let analysis = analyze(prices);
  let steps = buildSteps(analysis);
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  let chartRefs = null;

  const chartViewport = element("div", "stock-chart-viewport");
  const summary = element("div", "stock-summary");
  const stepCountValue = element("strong", "stock-summary-value", "1 / 7");
  const totalValue = element("strong", "stock-summary-value", "0");
  const tradeCountValue = element("strong", "stock-summary-value", "0 / 2");

  const stepSummaryItem = element("div", "stock-summary-item");
  stepSummaryItem.append(element("span", "stock-summary-label", t("ขั้น", "Step")), stepCountValue);
  const totalSummaryItem = element("div", "stock-summary-item is-accent");
  totalSummaryItem.append(
    element("span", "stock-summary-label", t("กำไรสะสม", "Cumulative profit")),
    totalValue,
  );
  const tradeSummaryItem = element("div", "stock-summary-item");
  tradeSummaryItem.append(
    element("span", "stock-summary-label", t("เทรด", "Trades")),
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
  const stepBody = element("p", "stock-step-body");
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
    t("ไม่เกินสองเทรด", "At most two trades"),
    t(
      "เทรดหนึ่งเทรดคือการซื้อก่อนแล้วขาย กำไรคือราคาขายลบราคาซื้อ เทรดที่สองต้องเริ่มหลังเทรดแรกปิด และคุณไม่จำเป็นต้องใช้สองเทรดก็ได้",
      "A trade buys before it sells, and profit is the sale price minus the buy price. The second trade must start after the first one closes, and you do not have to use both trades.",
    ),
  );

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามจำนวนจุดแบ่งและเวลาที่มี", "Choose based on the split points and time"),
    [
      [
        t("state machine สองเทรด (buy1/profit1/buy2/sum_profit)", "Two-transaction state machine"),
        t("O(n)", "O(n)"),
        t("วิธีใน repo: อัปเดต buy1/profit1/buy2/sum_profit ทุกวัน", "Repo approach: update buy1/profit1/buy2/sum_profit every day"),
      ],
      [
        t("ลองจุดแบ่งทุกตำแหน่ง", "Try every split point"),
        t("O(n²) ถ้าคำนวณใหม่ทุกจุด", "O(n²) if recalculated at every split"),
        t("เข้าใจง่ายกว่า แต่ช้าเมื่อ n ใหญ่", "Easier to understand, but slower when n is large"),
      ],
      [
        t("recursive memoization (วัน, เทรด, ถือ/ไม่ถือ)", "Recursive memoization (day, trades, holding)"),
        t("O(n)", "O(n)"),
        t("ถูกต้องแต่ใช้ stack/memory มากกว่า DP แบบวน", "Correct but uses more stack/memory than the iterative DP"),
      ],
    ],
  );

  const analysisTitle = element("h2", "", t("การวิเคราะห์", "Analysis"));
  const analysisDescription = element("p", "module-side-description", "");
  const analysisContent = element("div", "stock3-content");
  const analysisPanel = element("section", "answer-card module-side-panel");
  analysisPanel.append(
    element("p", "section-label", t("ขั้นตอนการคำนวณ", "How it is calculated")),
    analysisTitle,
    analysisDescription,
    analysisContent,
  );
  shell.sidebar.append(analysisPanel);

  sidePanel(
    shell.sidebar,
    t("สูตร", "Formula"),
    t("กำไรของเทรด", "Profit of a trade"),
    t(
      "เทรดแต่เทรดซื้อที่จุดต่ำก่อนขายที่จุดสูง กำไรคือราคาขายลบราคาซื้อ และกำไรทั้งหมดคือผลรวมของเทรดที่เลือก",
      "Each trade buys at a valley and sells at a later peak. Profit is the sale price minus the buy price, and total profit is the sum of the chosen trades.",
    ),
  );
  sidePanel(
    shell.sidebar,
    t("สัญลักษณ์", "Legend"),
    t("อ่านกราฟ", "Reading the chart"),
    "",
  ).append(
    legendRow("is-green", t("เทรด 1 (สีเขียว)", "Trade 1 (green)")),
    legendRow("is-orange", t("เทรด 2 (สีส้ม)", "Trade 2 (orange)")),
    legendRow("is-split", t("จุดแบ่งส่วน (เส้นประ)", "Split point (dashed)")),
    legendRow("is-dashed", t("ราคาลงโดยไม่ซื้อขาย", "Price falls with no trade")),
  );

  const settings = settingsPanel(
      shell.sidebar,
      t("ตั้งค่าการสุ่ม", "Randomization"),
      t("กำหนดจำนวนวัน", "Set the number of days"),
    );
    const dayField = labelledInput(t("จำนวนวัน (6–16)", "Number of days (6–16)"), {
      type: "number",
      value: String(days),
      min: MIN_DAYS,
      max: MAX_DAYS,
      step: 1,
    });
    dayField.input.addEventListener("input", () => dayField.input.setCustomValidity(""));
    const applyDays = actionButton(
      t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
      () => {
        const value = dayField.input.valueAsNumber;
        dayField.input.setCustomValidity(
          Number.isInteger(value) && value >= MIN_DAYS && value <= MAX_DAYS
            ? ""
            : t(`ใส่จำนวนเต็มตั้งแต่ ${MIN_DAYS} ถึง ${MAX_DAYS}`, `Enter a whole number from ${MIN_DAYS} to ${MAX_DAYS}.`),
        );
        if (!dayField.input.reportValidity()) return;
        days = value;
        newPuzzle();
      },
      "button-primary",
    );
    const newExample = actionButton(
      t("สุ่มราคาฉบับใหม่", "Randomize example"),
      newPuzzle,
      "button-outline",
    );
    settings.append(
      dayField.label,
      element(
        "p",
        "module-side-description setting-range",
        t(
          `ช่วงที่กำหนด: ${MIN_DAYS}–${MAX_DAYS} · ค่าที่เลือกใช้เป็นจำนวนวันของบทใหม่`,
          `Allowed range: ${MIN_DAYS}–${MAX_DAYS}. The chosen value is the number of days for a new example.`,
        ),
      ),
      applyDays,
      newExample,
    );

  const finalAnswer = answerPanel(shell, {
    title: t("คำตอบสุดท้าย: กำไรสูงสุด", "Final answer: maximum profit"),
    label: t("กำไรสูงสุด (ดอลลาร์)", "Maximum profit (dollars)"),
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
      if (value !== analysis.bestTotal) {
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

  buildChart();
  buildStepList();
  renderStep();
  setStatus(
    shell,
    t(
      "กด “ขั้นถัดไป” หรือ “เล่นอัตโนมัติ” เพื่อดูวิธีทำ",
      "Press “Next step” or “Play auto” to walk through the solution.",
    ),
  );

  function legendRow(className, text) {
    const row = element("div", "stock-legend-item");
    const swatch = element("span", `stock-legend-swatch ${className}`);
    row.append(swatch, element("span", "", text));
    return row;
  }

  function analyze(values) {
    const n = values.length;
    const left = new Array(n).fill(0);
    const leftBuy = new Array(n).fill(-1);
    const leftSell = new Array(n).fill(-1);
    let minPrice = Infinity;
    let minIndex = -1;
    let best = 0;
    let bestBuy = -1;
    let bestSell = -1;
    for (let i = 0; i < n; i += 1) {
      if (values[i] < minPrice) {
        minPrice = values[i];
        minIndex = i;
      }
      const candidate = values[i] - minPrice;
      if (candidate > best) {
        best = candidate;
        bestBuy = minIndex;
        bestSell = i;
      }
      left[i] = best;
      leftBuy[i] = bestBuy;
      leftSell[i] = bestSell;
    }

    const right = new Array(n).fill(0);
    const rightBuy = new Array(n).fill(-1);
    const rightSell = new Array(n).fill(-1);
    let maxPrice = -Infinity;
    let maxIndex = -1;
    let bestRight = 0;
    let bestRightBuy = -1;
    let bestRightSell = -1;
    for (let i = n - 1; i >= 0; i -= 1) {
      if (values[i] > maxPrice) {
        maxPrice = values[i];
        maxIndex = i;
      }
      const candidate = maxPrice - values[i];
      if (candidate > bestRight) {
        bestRight = candidate;
        bestRightBuy = i;
        bestRightSell = maxIndex;
      }
      right[i] = bestRight;
      rightBuy[i] = bestRightBuy;
      rightSell[i] = bestRightSell;
    }

    // Keep the last best split: it pairs the two runs without overlapping them.
    let bestTotal = 0;
    let bestSplit = -1;
    for (let i = 0; i < n; i += 1) {
      const total = left[i] + (i + 1 < n ? right[i + 1] : 0);
      if (total >= bestTotal) {
        bestTotal = total;
        bestSplit = i;
      }
    }

    const rightIndex = bestSplit + 1;
    const leftTrade =
      bestSplit >= 0 && leftBuy[bestSplit] >= 0
        ? {
            buy: leftBuy[bestSplit],
            sell: leftSell[bestSplit],
            profit: values[leftSell[bestSplit]] - values[leftBuy[bestSplit]],
          }
        : null;
    const rightTrade =
      rightIndex < n && rightBuy[rightIndex] >= 0
        ? {
            buy: rightBuy[rightIndex],
            sell: rightSell[rightIndex],
            profit: values[rightSell[rightIndex]] - values[rightBuy[rightIndex]],
          }
        : null;

    const splits = Array.from({ length: n }, (_, i) => ({
      after: i + 1,
      left: left[i],
      right: i + 1 < n ? right[i + 1] : 0,
      total: left[i] + (i + 1 < n ? right[i + 1] : 0),
    }));

    return {
      values: [...values],
      n,
      left,
      right,
      leftBuy,
      leftSell,
      rightBuy,
      rightSell,
      bestTotal,
      bestSplit,
      splits,
      leftTrade,
      rightTrade,
      oneTrade:
        leftBuy[n - 1] >= 0 && leftSell[n - 1] >= 0
          ? { buy: leftBuy[n - 1], sell: leftSell[n - 1], profit: left[n - 1] }
          : null,
    };
  }

  function hasTwoTrades(analysisRef) {
    return Boolean(
      analysisRef.leftTrade &&
        analysisRef.rightTrade &&
        analysisRef.leftTrade.profit > 0 &&
        analysisRef.rightTrade.profit > 0 &&
        analysisRef.leftTrade.sell < analysisRef.rightTrade.buy,
    );
  }

  function tradeSlots(analysisRef) {
    if (hasTwoTrades(analysisRef)) return 2;
    if (analysisRef.leftTrade && analysisRef.leftTrade.profit > 0) return 1;
    return 0;
  }

  function buildSteps(analysisRef) {
    if (hasTwoTrades(analysisRef)) {
      return [
        { kind: "intro" },
        { kind: "left" },
        { kind: "right" },
        { kind: "split" },
        { kind: "trade", tradeIndex: 0 },
        { kind: "trade", tradeIndex: 1 },
        { kind: "done" },
      ];
    }
    if (analysisRef.leftTrade && analysisRef.leftTrade.profit > 0) {
      return [
        { kind: "intro" },
        { kind: "left" },
        { kind: "right" },
        { kind: "split" },
        { kind: "trade", tradeIndex: 0 },
        { kind: "done" },
      ];
    }
    return [{ kind: "intro" }, { kind: "left" }, { kind: "right" }, { kind: "split" }, { kind: "done" }];
  }

  function renderStep() {
    const step = steps[stepIndex];
    const slots = tradeSlots(analysis);
    let revealed = 0;
    if (step.kind === "trade") revealed = Math.min(step.tradeIndex + 1, slots);
    else if (step.kind === "done") revealed = slots;
    const shownTotal =
      revealed === 0
        ? 0
        : revealed === 1
          ? analysis.leftTrade?.profit ?? 0
          : analysis.bestTotal;

    stepCountValue.textContent = `${stepIndex + 1} / ${steps.length}`;
    totalValue.textContent = formatNumber(shownTotal);
    tradeCountValue.textContent = `${revealed} / ${slots}`;

    const copy = describeStep(step);
    stepKicker.textContent = copy.kicker;
    stepTitle.textContent = copy.title;
    stepBody.textContent = copy.body;
    stepMath.textContent = copy.math;

    renderLedger(revealed);
    paintChart(step);
    renderAnalysis();

    [...stepList.children].forEach((item, index) => item.classList.toggle("is-current", index === stepIndex));
    prevButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    nextButton.textContent =
      stepIndex === steps.length - 1
        ? t("อยู่ที่ขั้นสุดท้าย", "At the last step")
        : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function describeStep(step) {
    const index = stepIndex + 1;
    const splitDay = analysis.bestSplit + 1;
    const leftValue = analysis.left[analysis.bestSplit];
    const rightValue = analysis.right[analysis.bestSplit + 1] ?? 0;

    if (step.kind === "intro") {
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · กฎ`, `Step ${index} of ${steps.length} · rules`),
        title: t("ซื้อ-ขายไม่เกินสองรอบ", "At most two buy-sell transactions"),
        body: t(
          "เทรดหนึ่งเทรดคือการซื้อก่อนแล้วขาย กำไรคือราคาขายลบราคาซื้อ คุณใช้เทรดได้ไม่เกินสองรอบ และเทรดที่สองต้องเริ่มหลังเทรดแรกปิด การไม่ซื้อขายก็เป็นทางเลือกที่ถูกต้อง",
          "A trade buys before it sells, and profit is the sale price minus the buy price. You may complete at most two transactions, and the second must start after the first closes. Doing nothing is also a valid choice.",
        ),
        math: t("ไม่เกิน 2 เทรด · กำไร = ผลรวมเทรด", "At most 2 trades · profit = sum of trades"),
      };
    }

    if (step.kind === "left") {
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · Left pass`, `Step ${index} of ${steps.length} · left pass`),
        title: t("หาผลกำไรสูงสุดถึงแต่ละวัน", "Best profit up to each day"),
        body: t(
          `Left[${splitDay}] = ${leftValue} เป็นผลกำไรจากเทรดเดียวที่ดีที่สุดโดยใช้วันที่ 1 ถึงวันที่ ${splitDay} Left[${analysis.n}] = ${analysis.left[analysis.n - 1]} เป็นเทรดเดียวที่ดีที่สุดทั้งหมด ซึ่งทับซ้อนกับเทรดที่สอง`,
          `Left[${splitDay}] = ${leftValue} is the best one-trade profit using days 1 through ${splitDay}. Left[${analysis.n}] = ${analysis.left[analysis.n - 1]} is the best single trade overall, and it overlaps the second trade.`,
        ),
        math: t(`Left[${splitDay}] = ${leftValue}`, `Left[${splitDay}] = ${leftValue}`),
      };
    }

    if (step.kind === "right") {
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · Right pass`, `Step ${index} of ${steps.length} · right pass`),
        title: t("หาผลกำไรสูงสุดจากแต่ละวัน", "Best profit from each day"),
        body: t(
          `Right[${splitDay + 1}] = ${rightValue} เป็นผลกำไรจากเทรดเดียวที่ดีที่สุดโดยใช้วันที่ ${splitDay + 1} ถึงวันที่ ${analysis.n} Right[${analysis.n}] = ${analysis.right[analysis.n - 1]} เพราะเหลือแค่วันสุดท้าย`,
          `Right[${splitDay + 1}] = ${rightValue} is the best one-trade profit using days ${splitDay + 1} through ${analysis.n}. Right[${analysis.n}] = ${analysis.right[analysis.n - 1]} because only the last day remains.`,
        ),
        math: t(`Right[${splitDay + 1}] = ${rightValue}`, `Right[${splitDay + 1}] = ${rightValue}`),
      };
    }

    if (step.kind === "split") {
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · รวมสองฝั่ง`, `Step ${index} of ${steps.length} · combine both sides`),
        title: t("ลองทุกจุดแบ่ง", "Try every split"),
        body: t(
          `ที่จุดแบ่งหลังวันที่ ${splitDay} จะเอา Left[${splitDay}] + Right[${splitDay + 1}] = ${leftValue} + ${rightValue} = ${analysis.bestTotal} ลองทุกจุดแล้วเลือกค่าสูงสุด`,
          `At the split after day ${splitDay}, use Left[${splitDay}] + Right[${splitDay + 1}] = ${leftValue} + ${rightValue} = ${analysis.bestTotal}. Try every split and keep the maximum.`,
        ),
        math: t(`${leftValue} + ${rightValue} = ${analysis.bestTotal}`, `${leftValue} + ${rightValue} = ${analysis.bestTotal}`),
      };
    }

    if (step.kind === "trade") {
      const trade = step.tradeIndex === 0 ? analysis.leftTrade : analysis.rightTrade;
      if (!trade) {
        return {
          kicker: t(`ขั้น ${index} จาก ${steps.length} · สรุป`, `Step ${index} of ${steps.length} · summary`),
          title: t("ไม่มีเทรดที่ทำกำไรได้", "No profitable trade"),
          body: t("ราคาลดลงหรือเท่าเดิมทุกวัน การไม่ซื้อขายให้กำไร 0 ซึ่งเป็นคำตอบที่ดีที่สุด", "Prices fall or stay flat, so not trading is optimal with a profit of 0."),
          math: t("กำไร = 0", "Profit = 0"),
        };
      }
      const cumulative = step.tradeIndex === 0 ? trade.profit : analysis.bestTotal;
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · เทรด ${step.tradeIndex + 1}`, `Step ${index} of ${steps.length} · trade ${step.tradeIndex + 1}`),
        title: t(
          `ซื้อวันที่ ${trade.buy + 1} ที่ ${prices[trade.buy]} · ขายวันที่ ${trade.sell + 1} ที่ ${prices[trade.sell]}`,
          `Buy day ${trade.buy + 1} at ${prices[trade.buy]} · sell day ${trade.sell + 1} at ${prices[trade.sell]}`,
        ),
        body: t(
          `กำไร ${trade.profit} = ${prices[trade.sell]} − ${prices[trade.buy]} · กำไรสะสม ${cumulative}`,
          `Profit ${trade.profit} = ${prices[trade.sell]} − ${prices[trade.buy]} · cumulative ${cumulative}`,
        ),
        math: t(`+${trade.profit} · สะสม +${cumulative}`, `+${trade.profit} · cumulative +${cumulative}`),
      };
    }

    const trades = [analysis.leftTrade, analysis.rightTrade].filter(Boolean);
    if (hasTwoTrades(analysis)) {
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · สรุปผล`, `Step ${index} of ${steps.length} · result`),
        title: t(`กำไรสูงสุด ${analysis.bestTotal} จาก ${trades.length} เทรด`, `Maximum profit ${analysis.bestTotal} from ${trades.length} trades`),
        body: t(
          `เทรดเดียวที่ดีที่สุดคือ +${analysis.oneTrade?.profit ?? 0} สองเทรดให้ +${analysis.leftTrade?.profit ?? 0} + ${analysis.rightTrade?.profit ?? 0} = ${analysis.bestTotal} ดังนั้นเลือกใช้สองเทรด`,
          `The best single trade is +${analysis.oneTrade?.profit ?? 0}; the two trades give +${analysis.leftTrade?.profit ?? 0} + ${analysis.rightTrade?.profit ?? 0} = ${analysis.bestTotal}, so use both.`,
        ),
        math: t(`${analysis.oneTrade?.profit ?? 0} (หนึ่งเทรด) < ${analysis.bestTotal} (สองเทรด)`, `${analysis.oneTrade?.profit ?? 0} (one trade) < ${analysis.bestTotal} (two trades)`),
      };
    }
    return {
      kicker: t(`ขั้น ${index} จาก ${steps.length} · สรุปผล`, `Step ${index} of ${steps.length} · result`),
      title: t(`กำไรสูงสุด ${analysis.bestTotal}`, `Maximum profit ${analysis.bestTotal}`),
      body: t(
        analysis.leftTrade?.profit
          ? `มีเทรดที่ดีที่สุดเพียงเทรดเดียว +${analysis.leftTrade.profit} การเพิ่มเทรดที่สองไม่เพิ่มกำไร`
          : "ไม่มีช่วงที่ทำกำไรได้ การไม่ซื้อขายให้กำไร 0",
        analysis.leftTrade?.profit
          ? `The best solution is a single trade worth +${analysis.leftTrade.profit}; a second trade does not improve the total.`
          : "No window is profitable, so not trading is optimal with a profit of 0.",
      ),
      math: t(`กำไร = ${analysis.bestTotal}`, `Profit = ${analysis.bestTotal}`),
    };
  }

  function renderLedger(count) {
    ledgerItems.replaceChildren();
    const trades = [analysis.leftTrade, analysis.rightTrade].filter(Boolean);
    if (count === 0) {
      ledgerItems.append(
        element(
          "span",
          "stock-ledger-empty",
          t("ยังไม่มีเทรด — ดูขั้น analysis ก่อน", "No trades yet — review the analysis steps first."),
        ),
      );
    } else {
      trades.slice(0, count).forEach((trade, index) => {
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
    }
    ledgerTotal.textContent = `+${formatNumber(
      count === 0 ? 0 : count === 1 ? analysis.leftTrade?.profit ?? 0 : analysis.bestTotal,
    )}`;
  }

  function buildStepList() {
    stepList.replaceChildren();
    steps.forEach((step, index) => {
      const button = actionButton(stepButtonLabel(step, index), () => {
        stopAuto();
        clearFeedback(shell);
        setStep(index);
        setStatus(
          shell,
          t(`อยู่ที่ขั้น ${index + 1} จาก ${steps.length}`, `At step ${index + 1} of ${steps.length}.`),
        );
      }, "button-outline");
      button.classList.add("stock-step-jump");
      stepList.append(button);
    });
    renderStep();
  }

  function stepButtonLabel(step, index) {
    if (step.kind === "intro") return t(`ขั้น ${index + 1} · กฎ`, `Step ${index + 1} · rules`);
    if (step.kind === "left") return t(`ขั้น ${index + 1} · Left pass`, `Step ${index + 1} · left pass`);
    if (step.kind === "right") return t(`ขั้น ${index + 1} · Right pass`, `Step ${index + 1} · right pass`);
    if (step.kind === "split") return t(`ขั้น ${index + 1} · รวม split`, `Step ${index + 1} · combine split`);
    if (step.kind === "trade") {
      const trade = step.tradeIndex === 0 ? analysis.leftTrade : analysis.rightTrade;
      return t(
        `ขั้น ${index + 1} · เทรด ${step.tradeIndex + 1} +${trade?.profit ?? 0}`,
        `Step ${index + 1} · trade ${step.tradeIndex + 1} +${trade?.profit ?? 0}`,
      );
    }
    return t(`ขั้น ${index + 1} · สรุป ${analysis.bestTotal}`, `Step ${index + 1} · total ${analysis.bestTotal}`);
  }

  function renderAnalysis() {
    const step = steps[stepIndex];
    const splitDay = analysis.bestSplit + 1;
    const leftValue = analysis.left[analysis.bestSplit];
    const rightValue = analysis.right[analysis.bestSplit + 1] ?? 0;
    let title = "";
    let description = "";
    let content = [];

    if (step.kind === "intro") {
      title = t("ไม่เกินสองเทรด", "At most two trades");
      description = t(
        "เทรดหนึ่งเทรดซื้อก่อนขาย เทรดที่สองต้องเริ่มหลังเทรดแรกปิด และสามารถใช้เทรดได้ 0–1 หรือ 2 เทรด",
        "Each trade buys before it sells. The second must start after the first closes, and you may use 0, 1, or 2 trades.",
      );
      content = [introCards()];
    } else if (step.kind === "left") {
      title = t("Left pass: ถึงแต่ละวัน", "Left pass: up to each day");
      description = t(
        `Left[${splitDay}] = ${leftValue} · Left[${analysis.n}] = ${analysis.left[analysis.n - 1]} (เทรดเดียวที่ดีที่สุด)`,
        `Left[${splitDay}] = ${leftValue} · Left[${analysis.n}] = ${analysis.left[analysis.n - 1]} (best single trade)`,
      );
      content = [chipRow(analysis.left, { highlight: analysis.bestSplit }), element("div", "stock3-table-note", leftNote())];
    } else if (step.kind === "right") {
      title = t("Right pass: จากแต่ละวัน", "Right pass: from each day");
      description = t(
        `Right[${splitDay + 1}] = ${rightValue} · Right[${analysis.n}] = ${analysis.right[analysis.n - 1]}`,
        `Right[${splitDay + 1}] = ${rightValue} · Right[${analysis.n}] = ${analysis.right[analysis.n - 1]}`,
      );
      content = [chipRow(analysis.right, { highlight: analysis.bestSplit + 1 }), element("div", "stock3-table-note", rightNote())];
    } else if (step.kind === "split") {
      title = t("ลองทุกจุดแบ่ง", "Try every split");
      description = t(
        `Left[i] + Right[i+1] ที่แบ่งหลังวันที่ ${splitDay} = ${leftValue} + ${rightValue} = ${analysis.bestTotal}`,
        `Left[i] + Right[i+1] at the split after day ${splitDay} = ${leftValue} + ${rightValue} = ${analysis.bestTotal}`,
      );
      content = [splitTable(), element("div", "stock3-table-note", splitNote())];
    } else if (step.kind === "trade") {
      const trade = step.tradeIndex === 0 ? analysis.leftTrade : analysis.rightTrade;
      const cumulative = step.tradeIndex === 0 ? (trade?.profit ?? 0) : analysis.bestTotal;
      title = step.tradeIndex === 0 ? t("เทรด 1", "Trade 1") : t("เทรด 2", "Trade 2");
      description = trade
        ? t(
            `ซื้อวันที่ ${trade.buy + 1} ราคา ${prices[trade.buy]} → ขายวันที่ ${trade.sell + 1} ราคา ${prices[trade.sell]} · กำไร +${trade.profit} · สะสม +${cumulative}`,
            `Buy day ${trade.buy + 1} at ${prices[trade.buy]} → sell day ${trade.sell + 1} at ${prices[trade.sell]} · profit +${trade.profit} · cumulative +${cumulative}`,
          )
        : t("ไม่มีเทรด", "No trade");
      content = [tradeCard(step.tradeIndex)];
    } else {
      title = t("ผลลัพธ์", "Result");
      description = t(
        `เทรดเดียว +${analysis.oneTrade?.profit ?? 0} เทียบกับสองเทรด +${analysis.bestTotal}`,
        `Best one trade +${analysis.oneTrade?.profit ?? 0} versus two trades +${analysis.bestTotal}`,
      );
      content = [comparisonCards()];
    }

    analysisTitle.textContent = title;
    analysisDescription.textContent = description;
    analysisContent.replaceChildren(...content);
  }

  function leftNote() {
    const trade = analysis.leftTrade;
    if (!trade) return t("ยังไม่มีเทรดที่ทำกำไร","No profitable trade yet.");
    return t(
      `เทรดซ้าย: ซื้อวันที่ ${trade.buy + 1} ราคา ${prices[trade.buy]} → ขายวันที่ ${trade.sell + 1} ราคา ${prices[trade.sell]} = +${trade.profit}`,
      `Left trade: buy day ${trade.buy + 1} at ${prices[trade.buy]} → sell day ${trade.sell + 1} at ${prices[trade.sell]} = +${trade.profit}.`,
    );
  }

  function rightNote() {
    const trade = analysis.rightTrade;
    if (!trade) return t("ยังไม่มีเทรดที่ทำกำไร","No profitable trade yet.");
    return t(
      `เทรดขวา: ซื้อวันที่ ${trade.buy + 1} ราคา ${prices[trade.buy]} → ขายวันที่ ${trade.sell + 1} ราคา ${prices[trade.sell]} = +${trade.profit}`,
      `Right trade: buy day ${trade.buy + 1} at ${prices[trade.buy]} → sell day ${trade.sell + 1} at ${prices[trade.sell]} = +${trade.profit}.`,
    );
  }

  function splitNote() {
    const ties = analysis.splits
      .filter((row) => row.total === analysis.bestTotal && row.after !== analysis.bestSplit + 1)
      .map((row) => row.after);
    return t(
      `ดีที่สุดหลังวันที่ ${analysis.bestSplit + 1}: ${analysis.left[analysis.bestSplit]} + ${analysis.right[analysis.bestSplit + 1] ?? 0} = ${analysis.bestTotal}.${ties.length ? ` จุดอื่นที่ได้เท่าๆ กัน: วัน ${ties.join(", ")}` : ""}`,
      `Best after day ${analysis.bestSplit + 1}: ${analysis.left[analysis.bestSplit]} + ${analysis.right[analysis.bestSplit + 1] ?? 0} = ${analysis.bestTotal}.${ties.length ? ` Other splits also reach it: days ${ties.join(", ")}` : ""}.`,
    );
  }

  function chipRow(values, { highlight = -1 } = {}) {
    const wrap = element("div", "stock3-chips");
    values.forEach((value, index) => {
      const chip = element("div", "stock3-chip");
      if (index === highlight) chip.classList.add("is-highlight");
      chip.append(
        element("span", "stock3-chip-day", String(index + 1)),
        element("strong", "stock3-chip-value", String(value)),
      );
      chip.title = t(`วันที่ ${index + 1}: ${value}`, `Day ${index + 1}: ${value}`);
      wrap.append(chip);
    });
    return wrap;
  }

  function splitTable() {
    const wrap = element("div", "stock3-table-wrap");
    const table = element("table", "stock3-table");
    const thead = element("thead");
    const headRow = element("tr");
    [
      t("แบ่งหลัง", "After day"),
      t("Left", "Left"),
      t("Right", "Right"),
      t("รวม", "Total"),
    ].forEach((text) => headRow.append(element("th", "", text)));
    thead.append(headRow);

    const tbody = element("tbody");
    analysis.splits.forEach((row) => {
      const tr = element("tr");
      if (row.after === analysis.bestSplit + 1) tr.classList.add("is-best");
      else if (row.total === analysis.bestTotal) tr.classList.add("is-tie");
      const headerCell = element("th", "", String(row.after));
      headerCell.setAttribute("scope", "row");
      const totalCell = element("td", "");
      totalCell.append(element("strong", "", String(row.total)));
      tr.append(
        headerCell,
        element("td", "", String(row.left)),
        element("td", "", String(row.right)),
        totalCell,
      );
      tbody.append(tr);
    });
    table.append(thead, tbody);
    wrap.append(table);
    return wrap;
  }

  function introCards() {
    const grid = element("div", "stock3-cards");
    grid.append(
      stockCard(t("เทรด 1", "Trade 1"), t("ซื้อก่อนขาย แล้วปิดเทรดก่อนเริ่มเทรดถัดไป", "Buy, then sell; close it before the next trade."), "is-one"),
      stockCard(t("เทรด 2", "Trade 2"), t("เริ่มหลังเทรดแรกปิด และไม่ทับซ้อนกับเทรดแรก", "Start after the first trade closes and do not overlap it."), "is-two"),
      stockCard(t("ขีดจำลอง", "Limit"), t("ใช้ 0, 1 หรือ 2 เทรด; ไม่ซื้อขายก็ได้", "Use 0, 1, or 2 trades; not trading is allowed."), "is-neutral is-wide"),
    );
    return grid;
  }

  function stockCard(title, note, className) {
    const card = element("div", `stock3-card ${className}`);
    card.append(
      element("div", "stock3-card-title", title),
      element("div", "stock3-card-note", note),
    );
    return card;
  }

  function tradeCard(index) {
    const trade = index === 0 ? analysis.leftTrade : analysis.rightTrade;
    const cumulative = index === 0 ? (trade?.profit ?? 0) : analysis.bestTotal;
    const card = element("div", `stock3-card is-${index === 0 ? "one" : "two"}`);
    card.append(
      element("div", "stock3-card-title", index === 0 ? t("เทรด 1", "Trade 1") : t("เทรด 2", "Trade 2")),
      element("strong", "stock3-card-value", `+${trade?.profit ?? 0}`),
      element(
        "div",
        "stock3-card-note",
        trade
          ? t(
              `ซื้อวันที่ ${trade.buy + 1} ราคา ${prices[trade.buy]} → ขายวันที่ ${trade.sell + 1} ราคา ${prices[trade.sell]}`,
              `Buy day ${trade.buy + 1} at ${prices[trade.buy]} → sell day ${trade.sell + 1} at ${prices[trade.sell]}`,
            )
          : t("ไม่มีเทรด", "No trade"),
      ),
      element(
        "div",
        "stock3-card-note",
        t(`กำไร +${trade?.profit ?? 0} · กำไรสะสม +${cumulative}`, `Profit +${trade?.profit ?? 0} · cumulative +${cumulative}`),
      ),
    );
    return card;
  }

  function comparisonCards() {
    const wrap = element("div", "stock3-compare");
    const oneProfit = analysis.oneTrade?.profit ?? 0;
    const one = element("div", "stock3-card is-neutral");
    one.append(
      element("div", "stock3-card-title", t("เทรดเดียวที่ดีที่สุด", "Best one trade")),
      element("strong", "stock3-card-value", `+${oneProfit}`),
      element(
        "div",
        "stock3-card-note",
        analysis.oneTrade
          ? t(
              `ซื้อวันที่ ${analysis.oneTrade.buy + 1} ราคา ${prices[analysis.oneTrade.buy]} → ขายวันที่ ${analysis.oneTrade.sell + 1} ราคา ${prices[analysis.oneTrade.sell]}`,
              `Buy day ${analysis.oneTrade.buy + 1} at ${prices[analysis.oneTrade.buy]} → sell day ${analysis.oneTrade.sell + 1} at ${prices[analysis.oneTrade.sell]}`,
            )
          : t("ไม่มีเทรดที่ทำกำไร", "No profitable trade"),
      ),
    );

    const two = element("div", "stock3-card is-two");
    if (hasTwoTrades(analysis)) {
      two.append(
        element("div", "stock3-card-title", t("สองเทรดที่ดีที่สุด", "Best two trades")),
        element("strong", "stock3-card-value", `+${analysis.bestTotal}`),
        element(
          "div",
          "stock3-card-note",
          t(
            `เทรด 1 +${analysis.leftTrade?.profit ?? 0} + เทรด 2 +${analysis.rightTrade?.profit ?? 0}`,
            `Trade 1 +${analysis.leftTrade?.profit ?? 0} + Trade 2 +${analysis.rightTrade?.profit ?? 0}`,
          ),
        ),
      );
    } else {
      two.append(
        element("div", "stock3-card-title", t("สองเทรด", "Two trades")),
        element("strong", "stock3-card-value", `+${analysis.bestTotal}`),
        element("div", "stock3-card-note", t("ไม่มีเทรดที่สองเพิ่มกำไรได้", "A second trade does not improve the total.")),
      );
    }
    wrap.append(one, two);

    const winner = element("div", "stock3-card is-winner");
    if (hasTwoTrades(analysis)) {
      winner.append(
        element("div", "stock3-card-title", t("เลือกสองเทรด", "Choose two trades")),
        element("strong", "stock3-card-value", `+${analysis.bestTotal}`),
        element("div", "stock3-card-note", t(`ดีกว่าเทรดเดียว +${oneProfit}`, `Beats the best one trade +${oneProfit}`)),
      );
    } else {
      winner.append(
        element("div", "stock3-card-title", t("เก็บเทรดเดียว", "Keep the one trade")),
        element("strong", "stock3-card-value", `+${analysis.bestTotal}`),
        element("div", "stock3-card-note", t("เทรดเดียวเพียงพอ", "One trade is enough.")),
      );
    }
    wrap.append(winner);
    return wrap;
  }

  function svgElement(tagName, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tagName);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    return node;
  }

  function formatTick(value) {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  }

  function formatNumber(value) {
    return new Intl.NumberFormat("en-US").format(value);
  }

  function makeTag(svg, label) {
    const group = svgElement("g", { class: "stk3-tag" });
    const rect = svgElement("rect", { x: -36, y: 0, width: 72, height: 22, rx: 11 });
    const text = svgElement("text", { x: 0, y: 14, "text-anchor": "middle" });
    text.textContent = label;
    group.append(rect, text);
    svg.append(group);
    return { group, text };
  }

  function makeBadge(svg, label, orange = false) {
    const group = svgElement("g", { class: `stk3-badge${orange ? " is-orange" : ""}` });
    const rect = svgElement("rect", { x: -24, y: -12, width: 48, height: 24, rx: 12 });
    const text = svgElement("text", { x: 0, y: 5, "text-anchor": "middle" });
    text.textContent = label;
    group.append(rect, text);
    svg.append(group);
    return { group, text };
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
      "aria-label": t("แผนภูมิราคาหุ้นกับเทรดไม่เกินสองรอบ", "Stock price chart with up to two trades"),
    });
    svg.classList.add("stock-svg");

    const defs = svgElement("defs");
    const gradient = svgElement("linearGradient", {
      id: "stock3-area-fill",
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
      svg.append(
        svgElement("line", { class: "stk-grid", x1: padLeft, x2: width - padRight, y1: y, y2: y }),
      );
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
    svg.append(svgElement("path", { class: "stk-area", d: areaD, fill: "url(#stock3-area-fill)" }));

    const bandGroup = svgElement("g", { class: "stk3-bands" });
    const bandOne = svgElement("rect", { class: "stk3-band stk3-band-one", x: 0, y: 0, width: 0, height: 0, rx: 6 });
    const bandTwo = svgElement("rect", { class: "stk3-band stk3-band-two", x: 0, y: 0, width: 0, height: 0, rx: 6 });
    if (analysis.leftTrade) applyBand(bandOne, analysis.leftTrade, xFor, yFor);
    if (analysis.rightTrade) applyBand(bandTwo, analysis.rightTrade, xFor, yFor);
    bandGroup.append(bandOne, bandTwo);

    const splitLine = svgElement("line", {
      class: "stk3-split-line",
      x1: 0,
      x2: 0,
      y1: top,
      y2: top + plotHeight,
    });
    const splitLabel = svgElement("text", {
      class: "stk3-split-label",
      x: 0,
      y: top + 12,
      "text-anchor": "middle",
    });
    splitLabel.textContent = t("แบ่ง", "split");
    if (analysis.leftTrade && analysis.rightTrade && analysis.bestSplit + 1 < analysis.n) {
      const splitX = (xFor(analysis.bestSplit) + xFor(analysis.bestSplit + 1)) / 2;
      splitLine.setAttribute("x1", String(splitX));
      splitLine.setAttribute("x2", String(splitX));
      splitLabel.setAttribute("x", String(splitX));
    }

    svg.append(bandGroup, splitLine, splitLabel);
    svg.append(svgElement("path", { class: "stk3-line", d: `M ${points.join(" L ")}` }));

    const dayLabelEvery = Math.ceil(prices.length / 12);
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

    const badgeGroup = svgElement("g", { class: "stk3-badges" });
    const badgeOne = makeBadge(badgeGroup, `+${analysis.leftTrade?.profit ?? 0}`, false);
    const badgeTwo = makeBadge(badgeGroup, `+${analysis.rightTrade?.profit ?? 0}`, true);

    const tagGroup = svgElement("g", { class: "stk3-tags" });
    const tagBuyOne = makeTag(tagGroup, "");
    const tagSellOne = makeTag(tagGroup, "");
    const tagBuyTwo = makeTag(tagGroup, "");
    const tagSellTwo = makeTag(tagGroup, "");

    const dotGroup = svgElement("g", { class: "stk3-dots" });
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

    svg.append(badgeGroup, dotGroup, tagGroup);

    chartViewport.replaceChildren(svg);
    chartRefs = {
      svg,
      width,
      height,
      xFor,
      yFor,
      bands: [bandOne, bandTwo],
      splitLine,
      splitLabel,
      badges: [badgeOne, badgeTwo],
      tags: [tagBuyOne, tagSellOne, tagBuyTwo, tagSellTwo],
      dots,
    };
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

  function placeTag(tag, day, text, preferBelow = false) {
    if (!chartRefs) return;
    tag.text.textContent = text;
    const boxWidth = 72;
    const boxHeight = 22;
    const x = chartRefs.xFor(day);
    const y = chartRefs.yFor(prices[day]);
    const halfWidth = boxWidth / 2;
    // The group origin is the centre of the tag, so keep its visual box inside the SVG.
    const left = Math.max(4 + halfWidth, Math.min(chartRefs.width - halfWidth - 4, x));
    let top = preferBelow ? y + 12 : y - boxHeight - 10;
    if (!preferBelow && top < 4) top = y + 12;
    top = Math.max(4, Math.min(chartRefs.height - boxHeight - 4, top));
    tag.group.setAttribute("transform", `translate(${left},${top})`);
    tag.group.classList.add("is-visible");
  }

  function placeBadge(badge, trade) {
    if (!chartRefs) return;
    const midX = (chartRefs.xFor(trade.buy) + chartRefs.xFor(trade.sell)) / 2;
    const highY = Math.min(
      chartRefs.yFor(prices[trade.buy]),
      chartRefs.yFor(prices[trade.sell]),
    );
    const y = Math.max(20, Math.min(chartRefs.height - 40, highY - 30));
    // Keep the 48px-wide badge fully inside the SVG, including near the edges.
    const clampedX = Math.max(28, Math.min(chartRefs.width - 28, midX));
    badge.group.setAttribute("transform", `translate(${clampedX},${y})`);
  }

  function tagLabel(kind, price) {
    return t(
      `${kind === "buy" ? "ซื้อ" : "ขาย"} ${price}`,
      `${kind === "buy" ? "Buy" : "Sell"} ${price}`,
    );
  }

  function paintChart(step) {
    if (!chartRefs) return;
    const isDone = step.kind === "done";
    const currentTrade = step.kind === "trade" ? step.tradeIndex : -1;
    const slots = tradeSlots(analysis);
    let revealed = 0;
    if (step.kind === "trade") revealed = Math.min(currentTrade + 1, slots);
    else if (isDone) revealed = slots;

    const showFaintBoth = step.kind === "split";
    const showFaintLeft = step.kind === "left";
    const showFaintRight = step.kind === "right";

    chartRefs.bands.forEach((band, index) => {
      if (!band) return;
      band.classList.toggle("is-visible", revealed >= index + 1 || isDone || showFaintBoth || (index === 0 && showFaintLeft) || (index === 1 && showFaintRight));
      band.classList.toggle("is-current", currentTrade === index);
      band.classList.toggle("is-past", isDone || currentTrade > index);
    });

    chartRefs.splitLine.classList.toggle("is-visible", step.kind === "split" || step.kind === "trade" || isDone);
    chartRefs.splitLabel.classList.toggle("is-visible", step.kind === "split" || step.kind === "trade" || isDone);

    chartRefs.badges.forEach((badge, index) => {
      badge.group.classList.toggle("is-visible", isDone || (step.kind === "trade" && currentTrade >= index));
    });

    const showTagsOne = step.kind === "trade" && currentTrade === 0 || step.kind === "trade" && currentTrade === 1 || isDone;
    const showTagsTwo = step.kind === "trade" && currentTrade === 1 || isDone;
    const [tagBuyOne, tagSellOne, tagBuyTwo, tagSellTwo] = chartRefs.tags;
    if (analysis.leftTrade) {
      if (showTagsOne) {
        placeTag(tagBuyOne, analysis.leftTrade.buy, tagLabel("buy", prices[analysis.leftTrade.buy]));
        placeTag(tagSellOne, analysis.leftTrade.sell, tagLabel("sell", prices[analysis.leftTrade.sell]), true);
      } else {
        tagBuyOne.group.classList.remove("is-visible");
        tagSellOne.group.classList.remove("is-visible");
      }
      if (chartRefs.badges[0]) placeBadge(chartRefs.badges[0], analysis.leftTrade);
    }
    if (analysis.rightTrade) {
      if (showTagsTwo) {
        placeTag(tagBuyTwo, analysis.rightTrade.buy, tagLabel("buy", prices[analysis.rightTrade.buy]));
        placeTag(tagSellTwo, analysis.rightTrade.sell, tagLabel("sell", prices[analysis.rightTrade.sell]), true);
      } else {
        tagBuyTwo.group.classList.remove("is-visible");
        tagSellTwo.group.classList.remove("is-visible");
      }
      if (chartRefs.badges[1]) placeBadge(chartRefs.badges[1], analysis.rightTrade);
    }

    const active = new Set();
    if (step.kind === "trade") {
      const trade = currentTrade === 0 ? analysis.leftTrade : analysis.rightTrade;
      if (trade) {
        active.add(trade.buy);
        active.add(trade.sell);
      }
    } else if (isDone) {
      [analysis.leftTrade, analysis.rightTrade].forEach((trade) => {
        if (trade) {
          active.add(trade.buy);
          active.add(trade.sell);
        }
      });
    }
    chartRefs.dots.forEach((dot, index) => {
      dot.classList.toggle("is-active", active.has(index));
      dot.classList.toggle("is-buy", isTradeBuy(index));
      dot.classList.toggle("is-sell", isTradeSell(index));
    });
  }

  function isTradeBuy(index) {
    return [analysis.leftTrade, analysis.rightTrade].some((trade) => trade && trade.buy === index);
  }

  function isTradeSell(index) {
    return [analysis.leftTrade, analysis.rightTrade].some((trade) => trade && trade.sell === index);
  }

  function createPrices(dayCount) {
    const n = dayCount;
    const b = Math.max(2, Math.floor((n - 3) / 2));
    const c = Math.min(n - 2, b + Math.max(1, Math.floor((n - b) / 3)));
    const d = n - 1;
    if (!(b < c && c < d)) return [...EXAMPLE_PRICES];

    const build = (noise) => {
      const values = new Array(n).fill(0);
      for (let i = 0; i < n; i += 1) {
        let value;
        if (i <= b) value = 20 + ((90 - 20) * i) / b;
        else if (i <= c) value = 90 + ((10 - 90) * (i - b)) / (c - b);
        else value = 10 + ((80 - 10) * (i - c)) / (d - c);
        values[i] = Math.max(0, Math.round(value + randomInteger(-noise, noise)));
      }
      values[0] = 20;
      values[b] = 90;
      values[c] = 10;
      values[d] = 80;
      return values;
    };

    for (const noise of [3, 1, 0]) {
      const values = build(noise);
      const check = analyze(values);
      if (
        check.leftTrade &&
        check.rightTrade &&
        check.leftTrade.profit > 0 &&
        check.rightTrade.profit > 0 &&
        check.leftTrade.sell < check.rightTrade.buy &&
        check.bestTotal === check.leftTrade.profit + check.rightTrade.profit
      ) {
        return values;
      }
    }
    return build(0);
  }

  function newPuzzle() {
    stopAuto();
    prices = createPrices(days);
    analysis = analyze(prices);
    steps = buildSteps(analysis);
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

  function prevStep() {
    if (stepIndex === 0) return;
    stopAuto();
    const next = stepIndex - 1;
    setStep(next);
    setStatus(shell, t(`อยู่ที่ขั้น ${next + 1} จาก ${steps.length}`, `At step ${next + 1} of ${steps.length}.`));
  }

  function nextStep() {
    if (stepIndex >= steps.length - 1) return;
    stopAuto();
    const next = stepIndex + 1;
    setStep(next);
    if (next === steps.length - 1) finishRun();
    else setStatus(shell, t(`กำลังที่ขั้น ${next} จาก ${steps.length}`, `Step ${next} of ${steps.length}.`));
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
    }, 1400);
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
      t(`เดินทุกขั้นแล้ว กำไรสูงสุด ${analysis.bestTotal}`, `You walked every step — maximum profit ${analysis.bestTotal}.`),
      "success",
    );
    const trades = [analysis.leftTrade, analysis.rightTrade].filter(Boolean);
    showFeedback(
      shell,
      "success",
      trades.length === 0
        ? t("ไม่มีช่วงที่ทำกำไรได้ การไม่ซื้อขายคือคำตอบที่ดีที่สุด", "No window is profitable, so not trading is optimal.")
        : t(
            `${trades.length} เทรด: ${trades.map((trade) => `+${trade.profit}`).join(" + ")} = ${analysis.bestTotal}`,
            `${trades.length} trade(s): ${trades.map((trade) => `+${trade.profit}`).join(" + ")} = ${analysis.bestTotal}`,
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