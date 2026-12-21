import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  settingsPanel,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const EXAMPLE_PRICES = [7, 1, 5, 3, 6, 4];
const SVG_NS = "http://www.w3.org/2000/svg";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ซื้อ-ขายหลายรอบทีละขั้น", "Many trades, one step at a time"),
    description: t(
      "รวมกำไรจากการซื้อก่อนขายในแต่ละช่วงที่ราคาสูงขึ้น โดยซื้อขายได้หลายครั้ง",
      "Follow the daily price chart from valley to peak. Every trade is explained and added to the total step by step.",
    ),
  });

  let prices = [...EXAMPLE_PRICES];
  let maxDays = 16;
  let trades = [];
  let steps = [];
  let stepIndex = 0;
  let autoPlaying = false;
  let autoTimer = null;
  let chartRefs = null;

  const chartViewport = element("div", "stock-chart-viewport");
  const summary = element("div", "stock-summary");
  const stepCountValue = element("strong", "stock-summary-value", "1 / 5");
  const totalValue = element("strong", "stock-summary-value", "0");
  const tradeCountValue = element("strong", "stock-summary-value", "0 / 0");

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
    "ดูแผนทั้งหมด — คลิกเพื่อกระโดดไปยังขั้น",
    "See all steps — click to jump to any step",
  );
  const stepList = element("div", "stock-step-list");
  stepDetails.append(stepToggle, stepList);

  shell.board.append(summary, chartViewport, ledger, stepCard, stepDetails);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resetButton = actionButton(t("เริ่มใหม่", "Restart"), resetRun, "button-outline");
  const newButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newPuzzle, "button-secondary");
  shell.actions.append(nextButton, autoButton, resetButton, newButton);

  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("อ่านกราฟแล้วเดินทีละขั้น", "Read the chart, then walk the steps"),
    t(
      "กด “ขั้นถัดไป” เพื่อดูแต่ละจุด หรือกด “เล่นอัตโนมัติ” ให้เกมเดินให้เอง เส้นเขียวคือเทรดที่เกิดขึ้น เส้นประเทาคือช่วงที่ราคาลงและไม่ซื้อขาย",
      "Press “Next step” to inspect each point, or “Play auto” to let the game run. Green segments are trades; dashed gray segments are drops with no trade.",
    ),
  );

  const alternatives = comparePanel(
    shell.sidebar,
    t("ทางเลือก", "Alternatives"),
    t("เทียบวิธี", "Compare the approaches"),
    t("เลือกตามรูปลงที่ของราคาและเวลาที่มี", "Choose based on the price pattern and time"),
    [
      [
        t("เก็บผลต่างรายวัน (greedy peak-valley)", "Collect daily differences (greedy peak-valley)"),
        t("O(n)", "O(n)"),
        t("วิธีใน repo: อ่านราคาทุกวัน ซื้อ/ขายที่จุดเปลี่ยน", "Repo approach: scan prices and trade at each change"),
      ],
      [
        t("DP ถือ/ไม่ถือ (hold/cash)", "Hold / no-hold DP"),
        t("O(n)", "O(n)"),
        t("ซับซ้อนกว่าในการอ่าน แต่ชัดเจนเมื่อต้องปรับเงื่อนไข", "More verbose, but clearer when conditions change"),
      ],
      [
        t("ทดลองซื้อ-ขายทุกคู่ (brute force)", "Try every buy-sell pair"),
        t("O(n²)", "O(n²)"),
        t("ถูกต้องแต่ช้า ใช้ตรวจกับข้อมูลเล็ก", "Correct but slow; useful for small inputs"),
      ],
    ],
  );

  const formulaPanel = sidePanel(
    shell.sidebar,
    t("สูตร", "Formula"),
    t("กำไรของหนึ่งเทรด", "Profit of one trade"),
    t(
      "เทรดแต่เทรดต้องซื้อที่จุดต่ำก่อนแล้วขายที่จุดสูง กำไรคือราคาขายลบราคาซื้อ",
      "Each trade buys at a valley and sells at a later peak. Profit is the selling price minus the buying price.",
    ),
  );
  formulaPanel.append(element("div", "stock-formula", "profit = Σ (peak − valley)"));

  const legendPanel = sidePanel(
    shell.sidebar,
    t("สัญลักษณ์", "Legend"),
    t("อ่านกราฟ", "Reading the chart"),
    "",
  );
  legendPanel.append(
    legendRow("is-green", t("เทรดที่กำลังทำหรือเสร็จสิ้น", "Trade in progress or completed")),
    legendRow("is-dashed", t("ราคาลง ไม่ซื้อขาย", "Price falls — no trade")),
    legendRow("is-orange", t("จุดขาย (peak)", "Sell point (peak)")),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดจำนวนวัน", "Set the number of days"),
  );
  const dayField = labelledInput(t("จำนวนวัน (6–24)", "Number of days (6–24)"), {
    type: "number",
    value: String(maxDays),
    min: 6,
    max: 24,
    step: 1,
  });
  dayField.input.addEventListener("input", () => dayField.input.setCustomValidity(""));
  const applyDays = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const value = dayField.input.valueAsNumber;
      dayField.input.setCustomValidity(
        Number.isInteger(value) && value >= 6 && value <= 24
          ? ""
          : t("ใส่จำนวนเต็มตั้งแต่ 6 ถึง 24", "Enter a whole number from 6 to 24."),
      );
      if (!dayField.input.reportValidity()) return;
      maxDays = value;
      newPuzzle();
    },
    "button-outline",
  );
  settings.append(
    dayField.label,
    element(
      "p",
      "module-side-description",
      t("สุ่มจำนวนวันระหว่าง 6 ถึงค่าที่เลือก", "Randomize a number of days between 6 and the chosen limit."),
    ),
    applyDays,
  );

  trades = buildTrades(prices);
  steps = buildSteps(trades);

  const finalAnswer = answerPanel(shell, {
    title: t("คำตอบสุดท้าย: กำไรสูงสุด", "Final answer: maximum profit"),
    label: t("กำไรสูงสุด (ดอลลาร์)", "Maximum profit (dollars)"),
    placeholder: t("เช่น 5", "e.g. 5"),
    type: "number",
    min: 0,
    step: 1,
    validate(raw) {
      const text = raw.trim();
      if (!/^\+?\d+$/.test(text)) {
        return {
          ok: false,
          message: t("ใส่จำนวนเต็มที่ไม่ติดลบ เช่น 5", "Enter a non-negative whole number, e.g. 5."),
        };
      }
      const value = Number(text);
      const total = steps[steps.length - 1].totalAfter;
      if (value !== total) {
        return {
          ok: false,
          message: t("ยังไม่ตรงกับกำไรสูงสุด ลองดูขั้นสรุปหรือ ledger", "Not the maximum profit yet. Check the final step or ledger."),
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
  setStatus(
    shell,
    steps[0].kind === "none"
      ? t("ไม่มีช่วงที่ทำกำไร — การไม่ซื้อขายคือคำตอบที่ดีที่สุด", "No profitable window — not trading is the best answer.")
      : t("กด “ขั้นถัดไป” เพื่อเริ่มดูวิธีทำ หรือเลือก “เล่นอัตโนมัติ”", "Press “Next step” or “Play auto” to walk through the solution."),
  );

  function legendRow(className, text) {
    const row = element("div", "stock-legend-item");
    const swatch = element("span", `stock-legend-swatch ${className}`);
    row.append(swatch, element("span", "", text));
    return row;
  }

  // Scan valley-to-peak runs: drop to a local low, then climb to a local high.
  // Each run is one trade, and summing those profits gives the optimum with unlimited trades.
  function buildTrades(values) {
    const result = [];
    let index = 0;
    while (index < values.length - 1) {
      while (index < values.length - 1 && values[index + 1] <= values[index]) index += 1;
      const buy = index;
      while (index < values.length - 1 && values[index + 1] >= values[index]) index += 1;
      const sell = index;
      if (values[sell] > values[buy]) {
        result.push({ buy, sell, profit: values[sell] - values[buy] });
      }
      if (sell === buy) index = sell + 1;
    }
    return result;
  }

  // Each trade becomes a buy step and a sell step, then a final summary step.
  function buildSteps(tradeList) {
    if (tradeList.length === 0) {
      return [{ kind: "none", tradeIndex: -1, buy: -1, sell: -1, profit: 0, totalAfter: 0 }];
    }
    const result = [];
    let total = 0;
    tradeList.forEach((trade, tradeIndex) => {
      result.push({
        kind: "buy",
        tradeIndex,
        buy: trade.buy,
        sell: trade.sell,
        profit: 0,
        totalAfter: total,
      });
      total += trade.profit;
      result.push({
        kind: "sell",
        tradeIndex,
        buy: trade.buy,
        sell: trade.sell,
        profit: trade.profit,
        totalAfter: total,
      });
    });
    result.push({ kind: "done", tradeIndex: -1, buy: -1, sell: -1, profit: 0, totalAfter: total });
    return result;
  }

  function createPrices() {
    const days = randomInteger(6, maxDays);
    let price = 100;
    const values = [price];
    for (let index = 1; index < days; index += 1) {
      price = Math.max(20, Math.min(240, price + randomInteger(-7, 7)));
      values.push(price);
    }
    if (buildTrades(values).length === 0) values[values.length - 1] = values[0] + 12;
    return values;
  }

  function setPuzzle(nextPrices) {
    prices = nextPrices;
    trades = buildTrades(prices);
    steps = buildSteps(trades);
    stepIndex = 0;
    finalAnswer.reset();
    stopAuto();
    clearFeedback(shell);
    buildChart();
    buildStepList();
    setStatus(
      shell,
      t("กด “ขั้นถัดไป” เพื่อเริ่มดูวิธีทำ หรือเลือก “เล่นอัตโนมัติ”", "Press “Next step” or “Play auto” to walk through the solution."),
    );
  }

  function newPuzzle() {
    stopAuto();
    setPuzzle(createPrices());
  }

  function resetRun() {
    stopAuto();
    setStep(0);
    clearFeedback(shell);
    setStatus(
      shell,
      t("กด “ขั้นถัดไป” เพื่อเริ่มดู หรือเลือก “เล่นอัตโนมัติ”", "Back to the first step. Press “Next step” or “Play auto”."),
    );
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
    const total = steps[steps.length - 1].totalAfter;
    renderStep();
    setStatus(
      shell,
      t(`ดูครบทุกขั้นแล้ว กำไรสูงสุด ${total}`, `You walked every step — maximum profit ${total}.`),
      "success",
    );
    showFeedback(
      shell,
      "success",
      trades.length === 0
        ? t("ไม่มีช่วงไหนทำกำไรได้ การไม่ซื้อขายคือคำตอบที่ดีที่สุด", "No window is profitable, so not trading is optimal.")
        : t(
            `${trades.length} เทรด: ${trades.map((trade) => `+${trade.profit}`).join(" + ")} = ${total}`,
            `${trades.length} trade(s): ${trades.map((trade) => `+${trade.profit}`).join(" + ")} = ${total}`,
          ),
    );
  }

  function renderStep() {
    const step = steps[stepIndex];
    const trade = step.tradeIndex >= 0 ? trades[step.tradeIndex] : null;
    const revealed =
      step.kind === "buy" ? step.tradeIndex : step.kind === "sell" ? step.tradeIndex + 1 : trades.length;

    stepCountValue.textContent = `${stepIndex + 1} / ${steps.length}`;
    totalValue.textContent = formatNumber(step.totalAfter);
    tradeCountValue.textContent = `${revealed} / ${trades.length}`;

    const copy = describeStep(step, trade);
    stepKicker.textContent = copy.kicker;
    stepTitle.textContent = copy.title;
    stepBody.textContent = copy.body;
    stepMath.textContent = copy.math;

    renderLedger(revealed);
    paintChart(step);

    [...stepList.children].forEach((item, index) => item.classList.toggle("is-current", index === stepIndex));
    nextButton.disabled = stepIndex === steps.length - 1;
    nextButton.textContent =
      stepIndex === steps.length - 1 ? t("อยู่ที่ขั้นสุดท้าย", "At the last step") : t("ขั้นถัดไป", "Next step");
    autoButton.textContent = autoPlaying ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function describeStep(step, trade) {
    const index = stepIndex + 1;
    const total = steps[steps.length - 1].totalAfter;

    if (step.kind === "none") {
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · ไม่มีเทรด`, `Step ${index} of ${steps.length} · no trades`),
        title: t("ไม่มีช่วงที่ทำกำไรได้", "No profitable window"),
        body: t(
          "ราคาลดลงหรือเท่าเดิมทุกวัน การซื้อ-ขายไม่ได้กำไร กำไรสูงสุดคือ 0",
          "Prices fall or stay flat every day, so buying and selling would not make a profit. The maximum profit is 0.",
        ),
        math: t("กำไร = 0", "Profit = 0"),
      };
    }

    if (step.kind === "buy") {
      const price = prices[step.buy];
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · หาจุดซื้อ`, `Step ${index} of ${steps.length} · find the buy`),
        title: t(`ซื้อวันที่ ${step.buy + 1} ราคา ${price}`, `Buy on day ${step.buy + 1} at ${price}`),
        body: t(
          "จุดต่ำคือจุดที่ราคาหยุดลงและเริ่มขึ้น ซื้อที่จุดนี้แล้วรอจุดสูงถัดไป",
          "A valley is where prices stop falling and start rising. Buy here, then wait for the next peak.",
        ),
        math: t(`ซื้อ ${price} · กำไรสะสม ${step.totalAfter}`, `Buy ${price} · cumulative profit ${step.totalAfter}`),
      };
    }

    if (step.kind === "sell") {
      const buyPrice = prices[trade.buy];
      const price = prices[trade.sell];
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · ขายเพื่อเก็บกำไร`, `Step ${index} of ${steps.length} · sell to lock profit`),
        title: t(`ขายวันที่ ${trade.sell + 1} ราคา ${price}`, `Sell on day ${trade.sell + 1} at ${price}`),
        body: t(
          `จุดสูงคือจุดที่ราคาเริ่มลง ขายที่ราคา ${price} ได้กำไร ${trade.profit} = ${price} − ${buyPrice}`,
          `A peak is where prices start falling. Sell at ${price} for a profit of ${trade.profit} = ${price} − ${buyPrice}.`,
        ),
        math: t(`กำไร +${trade.profit} · สะสม ${step.totalAfter}`, `Profit +${trade.profit} · cumulative ${step.totalAfter}`),
      };
    }

    if (trades.length === 0) {
      return {
        kicker: t(`ขั้น ${index} จาก ${steps.length} · สรุป`, `Step ${index} of ${steps.length} · summary`),
        title: t("ไม่มีเทรดที่ทำกำไรได้", "No profitable trades"),
        body: t(
          "ทุกช่วงราคาลงหรือเท่าเดิม การไม่ซื้อขายให้กำไร 0 ซึ่งเป็นคำตอบที่ดีที่สุด",
          "Every window falls or stays flat, so not trading is optimal with a profit of 0.",
        ),
        math: t("กำไร = 0", "Profit = 0"),
      };
    }

    return {
      kicker: t(`ขั้น ${index} จาก ${steps.length} · สรุปผล`, `Step ${index} of ${steps.length} · summary`),
      title: t(`กำไรสูงสุด ${total} จาก ${trades.length} เทรด`, `Maximum profit ${total} from ${trades.length} trades`),
      body: t(
        `รวมกำไรทุกเทรด: ${trades.map((item) => `+${item.profit}`).join(" + ")} = ${total}`,
        `Sum every trade: ${trades.map((item) => `+${item.profit}`).join(" + ")} = ${total}`,
      ),
      math: t(`Σ กำไรเทรด = ${total}`, `Σ trade profits = ${total}`),
    };
  }

  function renderLedger(count) {
    ledgerItems.replaceChildren();
    if (count === 0) {
      ledgerItems.append(
        element(
          "span",
          "stock-ledger-empty",
          t("ยังไม่มีเทรด — เริ่มจากขั้นแรก", "No trades yet — start from the first step."),
        ),
      );
    } else {
      trades.slice(0, count).forEach((trade, index) => {
        const item = element("div", "stock-ledger-item");
        item.append(
          element("span", "stock-ledger-index", String(index + 1)),
          document.createTextNode(
            `ซื้อ วันที่ ${trade.buy + 1} (${prices[trade.buy]}) → ขาย วันที่ ${trade.sell + 1} (${prices[trade.sell]}) · +${trade.profit}`,
          ),
        );
        ledgerItems.append(item);
      });
    }
    ledgerTotal.textContent = `+${formatNumber(steps[stepIndex].totalAfter)}`;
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
    if (step.kind === "buy") {
      return t(
        `ขั้น ${index + 1} · ซื้อวันที่ ${step.buy + 1} (${prices[step.buy]})`,
        `Step ${index + 1} · buy day ${step.buy + 1} (${prices[step.buy]})`,
      );
    }
    if (step.kind === "sell") {
      return t(
        `ขั้น ${index + 1} · ขายวันที่ ${step.sell + 1} (+${step.profit})`,
        `Step ${index + 1} · sell day ${step.sell + 1} (+${step.profit})`,
      );
    }
    if (step.kind === "none") return t("ขั้น 1 · ไม่มีเทรด", "Step 1 · no trades");
    return t(
      `ขั้น ${index + 1} · สรุป ${steps[steps.length - 1].totalAfter}`,
      `Step ${index + 1} · total ${steps[steps.length - 1].totalAfter}`,
    );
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
    const group = svgElement("g", { class: "stk-tag" });
    const rect = svgElement("rect", { x: -36, y: 0, width: 72, height: 22, rx: 11 });
    const text = svgElement("text", { x: 0, y: 14, "text-anchor": "middle" });
    text.textContent = label;
    group.append(rect, text);
    svg.append(group);
    return { group, text };
  }

  function buildChart() {
    const width = Math.max(280, Math.floor(chartViewport.clientWidth) - 16);
    const height = width < 420 ? 250 : width < 620 ? 292 : 332;
    const padLeft = 44;
    const padRight = 18;
    const top = 34;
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
      prices.length === 1 ? padLeft + plotWidth / 2 : padLeft + (index / (prices.length - 1)) * plotWidth;
    const yFor = (value) => top + plotHeight - ((value - yMin) / yRange) * plotHeight;

    const svg = svgElement("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": t("แผนภูมิราคาหุ้นพร้อมช่วงเทรด", "Stock price chart with trade ranges"),
    });
    svg.classList.add("stock-svg");

    const defs = svgElement("defs");
    const gradient = svgElement("linearGradient", {
      id: "stock-area-fill",
      x1: "0",
      y1: "0",
      x2: "0",
      y2: "1",
    });
    gradient.append(
      svgElement("stop", { offset: "0%", "stop-color": "#7d9d75", "stop-opacity": "0.22" }),
      svgElement("stop", { offset: "100%", "stop-color": "#7d9d75", "stop-opacity": "0.02" }),
    );
    defs.append(gradient);
    svg.append(defs);

    for (let tick = 0; tick <= 4; tick += 1) {
      const value = yMin + (yRange * tick) / 4;
      const y = yFor(value);
      svg.append(
        svgElement("line", {
          class: "stk-grid",
          x1: padLeft,
          x2: width - padRight,
          y1: y,
          y2: y,
        }),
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
    svg.append(svgElement("path", { class: "stk-area", d: areaD, fill: "url(#stock-area-fill)" }));

    const regionGroup = svgElement("g", { class: "stk-regions" });
    trades.forEach((trade) => {
      const top = Math.min(yFor(prices[trade.buy]), yFor(prices[trade.sell]));
      const bottom = Math.max(yFor(prices[trade.buy]), yFor(prices[trade.sell]));
      regionGroup.append(
        svgElement("rect", {
          class: "stk-region",
          x: xFor(trade.buy),
          y: top,
          width: Math.max(1, xFor(trade.sell) - xFor(trade.buy)),
          height: Math.max(1, bottom - top),
          rx: 6,
        }),
      );
    });
    svg.append(regionGroup);

    svg.append(svgElement("path", { class: "stk-base-line", d: `M ${points.join(" L ")}` }));

    const segmentGroup = svgElement("g", { class: "stk-segments" });
    const segments = [];
    prices.forEach((price, index) => {
      if (index === 0) return;
      const tradeIndex = trades.findIndex(
        (trade) => trade.buy <= index - 1 && index <= trade.sell,
      );
      const path = svgElement("path", {
        class: "stk-segment",
        d: `M ${xFor(index - 1)},${yFor(prices[index - 1])} L ${xFor(index)},${yFor(price)}`,
      });
      const title = svgElement("title");
      title.textContent = `วันที่ ${index} → ${index + 1}: ${prices[index - 1]} → ${price}`;
      path.append(title);
      segmentGroup.append(path);
      segments.push({ path, tradeIndex });
    });
    svg.append(segmentGroup);

    const badgeGroup = svgElement("g", { class: "stk-badges" });
    const badges = trades.map((trade) => {
      const group = svgElement("g", { class: "stk-badge" });
      group.append(
        svgElement("rect", { x: -24, y: -12, width: 48, height: 24, rx: 12 }),
        svgElement("text", { x: 0, y: 5, "text-anchor": "middle" }),
      );
      group.lastElementChild.textContent = `+${trade.profit}`;
      badgeGroup.append(group);
      return { group, text: group.lastElementChild };
    });
    svg.append(badgeGroup);

    const buyTag = makeTag(svg, `ซื้อ ${prices[trades[0]?.buy ?? 0]}`);
    const sellTag = makeTag(svg, `ขาย ${prices[trades[0]?.sell ?? 0]}`);

    const dotGroup = svgElement("g", { class: "stk-dots" });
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
    const dots = prices.map((price, index) => {
      const circle = svgElement("circle", {
        class: "stk-dot",
        cx: xFor(index),
        cy: yFor(price),
        r: 3.6,
      });
      const title = svgElement("title");
      title.textContent = `วันที่ ${index + 1}: ${price}`;
      circle.append(title);
      dotGroup.append(circle);
      return circle;
    });
    svg.append(dotGroup);
    svg.append(buyTag.group, sellTag.group);
    chartViewport.replaceChildren(svg);

    chartRefs = {
      svg,
      width,
      height,
      xFor,
      yFor,
      segments,
      regions: [...regionGroup.children],
      badges,
      buyTag,
      sellTag,
      dots,
    };
  }

  function placeTag(tag, day, text, preferBelow = false) {
    if (!chartRefs) return;
    tag.text.textContent = text;
    const boxWidth = 72;
    const boxHeight = 22;
    const x = chartRefs.xFor(day);
    const y = chartRefs.yFor(prices[day]);
    const left = Math.max(6, Math.min(chartRefs.width - boxWidth - 6, x - boxWidth / 2));
    let top = preferBelow ? y + 12 : y - boxHeight - 10;
    if (!preferBelow && top < 4) top = y + 12;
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
    badge.group.setAttribute("transform", `translate(${midX},${y})`);
  }

  function paintChart(step) {
    if (!chartRefs) return;
    const currentTrade = step.tradeIndex;
    const isDone = step.kind === "done";

    chartRefs.segments.forEach(({ path, tradeIndex }) => {
      path.classList.toggle("is-skip", tradeIndex === -1);
      path.classList.toggle(
        "is-future",
        !isDone && tradeIndex >= 0 && tradeIndex > currentTrade,
      );
      path.classList.toggle("is-current", !isDone && tradeIndex >= 0 && tradeIndex === currentTrade);
      path.classList.toggle(
        "is-captured",
        isDone || (tradeIndex >= 0 && tradeIndex < currentTrade),
      );
    });

    chartRefs.regions.forEach((region, index) => {
      region.classList.toggle(
        "is-visible",
        isDone || index === currentTrade || index < currentTrade,
      );
    });

    chartRefs.badges.forEach((badge, index) => {
      badge.group.classList.toggle(
        "is-visible",
        isDone || (step.kind === "sell" && index === currentTrade),
      );
    });

    chartRefs.dots.forEach((dot, index) => {
      dot.classList.toggle("is-active", index === step.buy || index === step.sell);
      dot.classList.toggle("is-buy", index === step.buy);
      dot.classList.toggle("is-sell", index === step.sell);
    });

    if (step.kind === "buy" && currentTrade >= 0) {
      const trade = trades[currentTrade];
      placeTag(chartRefs.buyTag, trade.buy, `ซื้อ ${prices[trade.buy]}`);
    } else {
      chartRefs.buyTag.group.classList.remove("is-visible");
    }

    if (step.kind === "sell" && currentTrade >= 0) {
      const trade = trades[currentTrade];
      placeTag(chartRefs.sellTag, trade.sell, `ขาย ${prices[trade.sell]}`, true);
    } else {
      chartRefs.sellTag.group.classList.remove("is-visible");
    }

    chartRefs.badges.forEach((badge, index) => placeBadge(badge, trades[index]));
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