import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t
} from "./shared.js";

const MIN_DAYS = 3;
const MAX_DAYS = 12;
const MAX_PRICE = 100;
const DEFAULT_PRICES = [1, 2, 3, 0, 2];
const INITIAL_STATES = { hold: -Infinity, sold: -Infinity, rest: 0 };

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ซื้อขายหุ้นพร้อมวันพัก", "Best Time to Buy and Sell Stock with Cooldown"),
    description: t(
      "คำนวณสถานะถือหุ้น ขายวันนี้ และพัก ทีละวัน เพื่อดูว่าทำไมต้องเว้นหนึ่งวันก่อนซื้อใหม่",
      "Compute the holding, sold-today, and resting states one day at a time to see why a sale requires a cooldown before buying again."
    )
  });

  let prices = [...DEFAULT_PRICES];
  let maximumDays = 8;
  let priceLimit = 20;
  let states = [];
  let computedDays = 0;
  let lastStep = null;
  let result = null;

  const priceField = labelledInput(t("ราคาหุ้นคั่นด้วยจุลภาค", "Comma-separated stock prices"), {
    value: prices.join(", ")
  });
  const inputHint = element("p", "sc-input-hint", t(
    "ใส่ราคาเป็นจำนวนเต็ม 0–100 คำนวณได้สูงสุด 12 วัน",
    "Enter whole-number prices from 0 to 100 for up to 12 days."
  ));
  const timelineScroll = element("div", "sc-timeline-scroll");
  const timeline = element("div", "sc-timeline");

  const stateHeading = element("h3", "sc-heading", t("สถานะล่าสุด", "Latest states"));
  const stateCards = element("div", "sc-state-cards");

  const tableHeading = element("h3", "sc-heading", t("ตารางสถานะ DP", "DP state table"));
  const tableNote = element("p", "sc-table-note", t(
    "hold = ถือหุ้น · sold = ขายวันนี้ · rest = ไม่ถือหุ้น (รวมวันที่พักหลังขาย)",
    "hold = holding · sold = sold today · rest = not holding (including cooldown after a sale)"
  ));
  const tableScroll = element("div", "sc-table-scroll");
  const table = document.createElement("table");
  table.className = "sc-table";
  const tableHead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  [
    t("วัน", "Day"),
    t("ราคา", "Price"),
    "hold",
    "sold",
    "rest"
  ].forEach((label) => {
    const header = document.createElement("th");
    header.scope = "col";
    header.textContent = label;
    headerRow.append(header);
  });
  tableHead.append(headerRow);
  const tableBody = document.createElement("tbody");
  table.append(tableHead, tableBody);
  tableScroll.append(table);

  const stepPanel = element("section", "sc-step-panel");
  const progress = element("p", "sc-progress");
  const stepTitle = element("h3", "sc-step-title");
  const stepExplanation = element("p", "sc-step-explanation");
  const formulaList = element("ul", "sc-formula-list");
  stepPanel.append(progress, stepTitle, stepExplanation, formulaList);

  const answerPanel = element("section", "sc-answer-panel");
  const answerHeading = element("h3", "", t("แผนที่ได้กำไรสูงสุด", "Best trading plan"));
  const answerProfit = element("p", "sc-answer-profit");
  const trades = element("div", "sc-trades");
  answerPanel.append(answerHeading, answerProfit, trades);
  answerPanel.hidden = true;

  timelineScroll.append(timeline);
  shell.board.append(
    priceField.label,
    inputHint,
    timelineScroll,
    stateHeading,
    stateCards,
    tableHeading,
    tableNote,
    tableScroll,
    stepPanel,
    answerPanel
  );

  const nextButton = actionButton(t("คำนวณวันถัดไป", "Compute next day"), nextDay, "button-primary");
  const applyButton = actionButton(t("ใช้ราคาชุดนี้", "Use these prices"), applyPrices, "button-outline");
  const resetButton = actionButton(t("เริ่มตัวอย่างใหม่", "Reset example"), resetExample, "button-outline");
  const randomButton = actionButton(t("สุ่มราคาใหม่", "Randomize prices"), randomizePrices, "button-secondary");
  shell.actions.append(nextButton, applyButton, resetButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก", "Key idea"),
    t("สามสถานะต่อวัน", "Three states per day"),
    t(
      "hold[i] = max(hold[i−1], rest[i−1] − price[i]); sold[i] = hold[i−1] + price[i]; rest[i] = max(rest[i−1], sold[i−1]). เมื่อขายวันนี้ วันถัดไปจะอยู่ในสถานะพัก จึงยังซื้อวันนั้นไม่ได้",
      "hold[i] = max(hold[i−1], rest[i−1] − price[i]); sold[i] = hold[i−1] + price[i]; rest[i] = max(rest[i−1], sold[i−1]). Selling today leads to a cooldown tomorrow, so you cannot buy on that day."
    )
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("สุ่มชุดราคาหุ้น", "Random stock prices")
  );
  const dayLimitField = labelledInput(t("จำนวนวันสูงสุด (3–12)", "Maximum days (3–12)"), {
    type: "number",
    value: String(maximumDays),
    min: MIN_DAYS,
    max: MAX_DAYS,
    step: 1
  });
  const priceLimitField = labelledInput(t("ราคาสูงสุด (1–100)", "Maximum price (1–100)"), {
    type: "number",
    value: String(priceLimit),
    min: 1,
    max: MAX_PRICE,
    step: 1
  });
  const randomHint = element("p", "module-side-description setting-range", t(
    "สุ่ม 3 ถึงจำนวนวันที่กำหนด และสุ่มราคาตั้งแต่ 0 ถึงเพดานราคา",
    "Randomizes 3 through the selected number of days, with prices from 0 through the price limit."
  ));
  settings.append(dayLimitField.label, priceLimitField.label, randomHint, randomButton);

  function formatState(value) {
    return Number.isFinite(value) ? String(value) : "—";
  }

  function formatMath(value) {
    return value === -Infinity ? "−∞" : String(value);
  }

  function resetWalkthrough() {
    states = [];
    computedDays = 0;
    lastStep = null;
    result = null;
    priceField.input.setCustomValidity("");
    answerPanel.hidden = true;
    clearFeedback(shell);
    setStatus(shell, t(
      "เริ่มจากยังไม่ถือหุ้นและกำไร 0 กดคำนวณวันถัดไปเพื่อเริ่ม",
      "Start with no stock and profit 0. Compute the next day to begin."
    ));
    render();
  }

  function nextDay() {
    if (computedDays >= prices.length) return;

    const day = computedDays;
    const price = prices[day];
    const previous = day === 0 ? INITIAL_STATES : states[day - 1];
    const holdFromBuy = previous.rest - price;
    const holdFrom = holdFromBuy > previous.hold ? "rest" : "hold";
    const hold = Math.max(previous.hold, holdFromBuy);
    const sold = previous.hold + price;
    const restFrom = previous.sold > previous.rest ? "sold" : "rest";
    const rest = Math.max(previous.rest, previous.sold);

    const row = { hold, sold, rest, holdFrom, restFrom };
    states.push(row);
    computedDays += 1;
    lastStep = {
      day,
      price,
      previous,
      row,
      holdFrom
    };

    if (computedDays === prices.length) finish();
    else setStatus(shell, t(
      `คำนวณสถานะของวันที่ ${day + 1} แล้ว`,
      `Computed the states for day ${day + 1}.`
    ));
    render();
  }

  function finish() {
    const last = states.at(-1);
    const finalState = last.sold > last.rest ? "sold" : "rest";
    const profit = Math.max(last.sold, last.rest);
    result = { finalState, profit, trades: reconstructTrades(finalState) };
    setStatus(shell, t(
      `เสร็จแล้ว กำไรสูงสุดคือ ${profit}`,
      `Complete. Maximum profit is ${profit}.`
    ), "success");
    showFeedback(shell, "success", t(
      `กำไรสูงสุด: ${profit}`,
      `Maximum profit: ${profit}`
    ));
  }

  function reconstructTrades(finalState) {
    const completedTrades = [];
    let pendingSell = null;
    let state = finalState;

    for (let day = states.length - 1; day >= 0; day -= 1) {
      const row = states[day];
      if (state === "sold") {
        pendingSell = day;
        state = "hold";
      } else if (state === "hold") {
        if (row.holdFrom === "rest") {
          if (pendingSell !== null) {
            completedTrades.push({ buy: day, sell: pendingSell });
            pendingSell = null;
          }
        }
        state = row.holdFrom;
      } else {
        state = row.restFrom;
      }
    }

    return completedTrades.reverse();
  }

  function readPrices() {
    const raw = priceField.input.value.trim();
    const parts = raw ? raw.split(",").map((part) => part.trim()) : [];
    if (
      parts.length < 1 ||
      parts.length > MAX_DAYS ||
      parts.some((part) => !/^\d+$/.test(part))
    ) {
      priceField.input.setCustomValidity(t(
        `ใส่ราคาจำนวนเต็ม 0–${MAX_PRICE} คั่นด้วยจุลภาค 1–${MAX_DAYS} ค่า`,
        `Enter 1–${MAX_DAYS} whole-number prices from 0 to ${MAX_PRICE}, separated by commas.`
      ));
      priceField.input.reportValidity();
      return null;
    }

    const parsed = parts.map(Number);
    if (parsed.some((price) => !Number.isSafeInteger(price) || price > MAX_PRICE)) {
      priceField.input.setCustomValidity(t(
        `ราคาแต่ละวันต้องอยู่ระหว่าง 0 ถึง ${MAX_PRICE}`,
        `Each price must be between 0 and ${MAX_PRICE}.`
      ));
      priceField.input.reportValidity();
      return null;
    }

    priceField.input.setCustomValidity("");
    return parsed;
  }

  function applyPrices() {
    const parsed = readPrices();
    if (!parsed) return;
    prices = parsed;
    priceField.input.value = prices.join(", ");
    resetWalkthrough();
  }

  function randomizePrices() {
    const nextMaximumDays = dayLimitField.input.valueAsNumber;
    const nextPriceLimit = priceLimitField.input.valueAsNumber;
    if (!Number.isInteger(nextMaximumDays) || nextMaximumDays < MIN_DAYS || nextMaximumDays > MAX_DAYS) {
      dayLimitField.input.setCustomValidity(t(
        `เลือกจำนวนเต็มตั้งแต่ ${MIN_DAYS} ถึง ${MAX_DAYS}`,
        `Choose a whole number from ${MIN_DAYS} to ${MAX_DAYS}.`
      ));
      dayLimitField.input.reportValidity();
      return;
    }
    if (!Number.isInteger(nextPriceLimit) || nextPriceLimit < 1 || nextPriceLimit > MAX_PRICE) {
      priceLimitField.input.setCustomValidity(t(
        `เลือกราคาเป็นจำนวนเต็มตั้งแต่ 1 ถึง ${MAX_PRICE}`,
        `Choose a whole-number price limit from 1 to ${MAX_PRICE}.`
      ));
      priceLimitField.input.reportValidity();
      return;
    }

    dayLimitField.input.setCustomValidity("");
    priceLimitField.input.setCustomValidity("");
    maximumDays = nextMaximumDays;
    priceLimit = nextPriceLimit;
    const length = randomInteger(MIN_DAYS, maximumDays);
    prices = Array.from({ length }, () => randomInteger(0, priceLimit));
    priceField.input.value = prices.join(", ");
    resetWalkthrough();
  }

  function resetExample() {
    prices = [...DEFAULT_PRICES];
    priceField.input.value = prices.join(", ");
    resetWalkthrough();
  }

  function renderTimeline() {
    timeline.style.setProperty("--sc-count", String(prices.length));
    const visualMax = Math.max(1, ...prices);
    timeline.replaceChildren(...prices.map((price, day) => {
      const card = element("div", "sc-day");
      if (day < computedDays) card.classList.add("is-computed");
      if (day === computedDays && computedDays < prices.length) card.classList.add("is-current");
      const chart = element("div", "sc-price-chart");
      const bar = element("span", "sc-price-bar");
      const scale = price / visualMax;
      bar.style.setProperty("--sc-bar-height", `${Math.max(8, scale * 100)}%`);
      chart.append(bar);
      card.append(
        element("span", "sc-day-label", t(`วัน ${day + 1}`, `Day ${day + 1}`)),
        chart,
        element("strong", "sc-price-value", String(price))
      );
      return card;
    }));
  }

  function renderStates() {
    const current = computedDays ? states[computedDays - 1] : INITIAL_STATES;
    const stateInfo = [
      ["hold", t("ถือหุ้น", "Holding"), "is-hold"],
      ["sold", t("ขายวันนี้", "Sold today"), "is-sold"],
      ["rest", t("พัก / ไม่ถือหุ้น", "Rest / not holding"), "is-rest"]
    ];
    stateCards.replaceChildren(...stateInfo.map(([key, label, className]) => {
      const card = element("div", `sc-state-card ${className}`);
      card.append(
        element("span", "sc-state-label", label),
        element("strong", "sc-state-value", formatState(current[key]))
      );
      return card;
    }));
  }

  function renderTable() {
    tableBody.replaceChildren(...prices.map((price, day) => {
      const row = document.createElement("tr");
      if (day === computedDays - 1) row.classList.add("is-latest");
      if (day >= computedDays) row.classList.add("is-pending");
      const cells = [
        String(day + 1),
        String(price),
        day < computedDays ? formatState(states[day].hold) : "—",
        day < computedDays ? formatState(states[day].sold) : "—",
        day < computedDays ? formatState(states[day].rest) : "—"
      ];
      cells.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        if (index >= 2 && day < computedDays) cell.classList.add(`sc-${["hold", "sold", "rest"][index - 2]}`);
        row.append(cell);
      });
      return row;
    }));
  }

  function renderStep() {
    progress.textContent = t(
      `คำนวณแล้ว ${computedDays} จาก ${prices.length} วัน`,
      `Computed ${computedDays} of ${prices.length} days`
    );
    if (!lastStep) {
      stepTitle.textContent = t("เริ่มต้น: กำไรยังเป็น 0", "Start: profit is 0");
      stepExplanation.textContent = t(
        "ก่อนวันแรกยังไม่มีหุ้นให้ขาย จึงเริ่มด้วย hold = −∞, sold = −∞ และ rest = 0",
        "Before day 1, there is no stock to sell: hold = −∞, sold = −∞, and rest = 0."
      );
      formulaList.replaceChildren();
      return;
    }

    const { day, price, previous, row, holdFrom } = lastStep;
    stepTitle.textContent = t(`วันที่ ${day + 1}: ราคา ${price}`, `Day ${day + 1}: price ${price}`);
    stepExplanation.textContent = t(
      "คำนวณทั้งสามสถานะจากค่าของวันก่อนหน้า การขายวันนี้จะไปอยู่ในสถานะพักของวันถัดไป",
      "Compute all three states from yesterday. Selling today leads to the rest/cooldown state tomorrow."
    );
    const entries = [
      t(
        `ถือหุ้น: max(ถือเมื่อวาน ${formatMath(previous.hold)}, ซื้อวันนี้ ${formatMath(previous.rest)} − ${price}) = ${formatMath(row.hold)}${holdFrom === "rest" ? " · ซื้อวันนี้" : " · ถือหุ้นต่อ"}`,
        `hold: max(hold yesterday ${formatMath(previous.hold)}, buy today ${formatMath(previous.rest)} − ${price}) = ${formatMath(row.hold)}${holdFrom === "rest" ? " · buy today" : " · keep holding"}`
      ),
      t(
        `ขายวันนี้: ถือเมื่อวาน ${formatMath(previous.hold)} + ราคา ${price} = ${formatMath(row.sold)}`,
        `sold: hold yesterday ${formatMath(previous.hold)} + price ${price} = ${formatMath(row.sold)}`
      ),
      t(
        `พัก / ไม่ถือหุ้น: max(พักเมื่อวาน ${formatMath(previous.rest)}, ขายเมื่อวาน ${formatMath(previous.sold)}) = ${formatMath(row.rest)}${row.restFrom === "sold" ? " · วันนี้เป็นวัน cooldown" : ""}`,
        `rest: max(rest yesterday ${formatMath(previous.rest)}, sold yesterday ${formatMath(previous.sold)}) = ${formatMath(row.rest)}${row.restFrom === "sold" ? " · cooldown today" : ""}`
      )
    ];
    formulaList.replaceChildren(...entries.map((text) => element("li", "", text)));
  }

  function renderAnswer() {
    answerPanel.hidden = !result;
    if (!result) return;
    answerProfit.textContent = t(
      `กำไรสูงสุด = ${result.profit}`,
      `Maximum profit = ${result.profit}`
    );
    if (!result.trades.length) {
      trades.replaceChildren(element("p", "sc-no-trades", t(
        "ไม่ต้องซื้อขาย กำไรสูงสุดยังเป็น 0",
        "No trades are needed; the maximum profit is 0."
      )));
      return;
    }
    trades.replaceChildren(...result.trades.map(({ buy, sell }) => {
      const trade = element("p", "sc-trade");
      trade.textContent = t(
        `ซื้อวันที่ ${buy + 1} ในราคา ${prices[buy]} → ขายวันที่ ${sell + 1} ในราคา ${prices[sell]} (กำไร ${prices[sell] - prices[buy]})`,
        `Buy on day ${buy + 1} at ${prices[buy]} → sell on day ${sell + 1} at ${prices[sell]} (profit ${prices[sell] - prices[buy]})`
      );
      return trade;
    }));
  }

  function render() {
    renderTimeline();
    renderStates();
    renderTable();
    renderStep();
    renderAnswer();
    nextButton.disabled = computedDays === prices.length;
    nextButton.textContent = computedDays === prices.length
      ? t("คำนวณครบแล้ว", "All days computed")
      : t(`คำนวณวัน ${computedDays + 1}`, `Compute day ${computedDays + 1}`);
  }

  priceField.input.addEventListener("input", () => priceField.input.setCustomValidity(""));
  dayLimitField.input.addEventListener("input", () => dayLimitField.input.setCustomValidity(""));
  priceLimitField.input.addEventListener("input", () => priceLimitField.input.setCustomValidity(""));
  resetWalkthrough();
}
