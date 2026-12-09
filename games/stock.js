import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const examples = [
  [7, 1, 5, 3, 6, 4],
  [7, 6, 4, 3, 1],
  [2, 4, 1, 8, 3, 9],
];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("จังหวะซื้อขายหุ้น", "Best time to trade"),
    description: t(
      "เลือกวันซื้อหนึ่งวันและวันขายที่ตามมา เพื่อให้ได้กำไรสูงสุดจากราคาหุ้นที่เปลี่ยนไป",
      "Choose one day to buy and a later day to sell for the maximum profit.",
    ),
  });
  let prices = [...examples[0]];
  let maxDays = 100;
  let buyDay = null;
  let sellDay = null;
  const chart = element("div", "stock-chart");
  const choiceLabel = element("p", "stock-choice");
  const checkTrade = actionButton(t("ตรวจคำตอบ", "Check answer"), () => submitTrade(), "button-primary");
  const noTrade = actionButton(t("ไม่ซื้อขาย", "Do not trade"), () => submitTrade(true), "button-outline");
  const panel = sidePanel(
    shell.sidebar,
    t("ส่งคำตอบ", "Submit your answer"),
    t("หากำไรให้มากที่สุด", "Maximize your profit"),
    t(
      "เลือกวันซื้อก่อน แล้วเลือกวันขายที่อยู่ถัดไป หรือเลือกไม่ซื้อขายถ้ากำไรสูงสุดเป็น 0",
      "Choose a buy day followed by a sell day, or choose not to trade if the maximum profit is zero.",
    ),
  );
  panel.append(
    element("p", "module-side-description", t("ซื้อและขายได้อย่างละหนึ่งครั้ง และต้องซื้อก่อนขาย", "You can buy and sell once, and must buy before selling.")),
    checkTrade,
    noTrade,
  );
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("ดูกราฟราคา", "Read the price chart")),
    element("h3", "", t("ซื้อก่อน แล้วขายทีหลัง", "Buy first, then sell")),
    element("p", "", t("ลองเลือกจุดต่ำก่อนจุดสูง เปรียบเทียบกำไรกับทุกช่วงที่เป็นไปได้", "Choose a low price before a high one, then compare the profit across possible pairs.")),
  );
  shell.sidebar.append(guide);
  shell.board.append(chart, choiceLabel);
  shell.actions.append(actionButton(t("สุ่มราคาชุดใหม่", "Randomize prices"), newPuzzle, "button-secondary"));
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนวันสูงสุด", "Maximum number of days"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxDays = value;
      newPuzzle();
    },
  });

  function maxProfit() {
    let minimum = Infinity;
    let profit = 0;
    for (const price of prices) {
      minimum = Math.min(minimum, price);
      profit = Math.max(profit, price - minimum);
    }
    return profit;
  }

  function render() {
    const maximum = Math.max(...prices) || 1;
    chart.replaceChildren(
      ...prices.map((price, day) => {
        const button = actionButton("", () => selectDay(day), "day-card");
        button.style.setProperty("--bar-height", `${Math.max(14, (price / maximum) * 100)}%`);
        button.append(
          element("span", "day-price", String(price)),
          element("span", "day-bar", ""),
          element("span", "day-label", t(`วันที่ ${day + 1}`, `Day ${day + 1}`)),
          element("span", "day-action", day === buyDay ? t("ซื้อ", "Buy") : day === sellDay ? t("ขาย", "Sell") : ""),
        );
        button.classList.toggle("is-buy-day", day === buyDay);
        button.classList.toggle("is-sell-day", day === sellDay);
        button.setAttribute("aria-pressed", String(day === buyDay || day === sellDay));
        button.setAttribute("aria-label", t(
          `วันที่ ${day + 1} ราคา ${price}${day === buyDay ? ", วันซื้อ" : ""}${day === sellDay ? ", วันขาย" : ""}`,
          `Day ${day + 1}, price ${price}${day === buyDay ? ", buy day" : ""}${day === sellDay ? ", sell day" : ""}`,
        ));
        return button;
      }),
    );
    if (buyDay === null) {
      choiceLabel.textContent = t("เลือกวันที่ต้องการซื้อ", "Choose a day to buy.");
    } else if (sellDay === null) {
      choiceLabel.textContent = t(`ซื้อวันที่ ${buyDay + 1} ราคา ${prices[buyDay]} — เลือกวันขาย`, `Buy on day ${buyDay + 1} for ${prices[buyDay]} — choose a sell day.`);
    } else {
      choiceLabel.textContent = t(`กำไรที่เลือก: ${prices[sellDay] - prices[buyDay]}`, `Selected profit: ${prices[sellDay] - prices[buyDay]}`);
    }
    checkTrade.disabled = buyDay === null || sellDay === null;
  }

  function selectDay(day) {
    if (buyDay === null || sellDay !== null || day <= buyDay) {
      buyDay = day;
      sellDay = null;
      noTrade.disabled = false;
      setStatus(shell, t(`เลือกซื้อวันที่ ${day + 1} แล้ว ตอนนี้เลือกวันขายที่ตามมา`, `Buy day ${day + 1} selected. Now choose a later sell day.`));
    } else {
      sellDay = day;
      setStatus(shell, t(`เลือกขายวันที่ ${day + 1} แล้ว ตรวจว่ากำไรสูงสุดหรือยัง`, `Sell day ${day + 1} selected. Check whether this is the maximum profit.`));
    }
    clearFeedback(shell);
    render();
  }

  function submitTrade(skipTrade = false) {
    const expected = maxProfit();
    if (skipTrade) {
      if (expected === 0) {
        setStatus(shell, t("ถูกต้อง การไม่ซื้อขายให้กำไรสูงสุด 0", "Correct! Not trading gives the maximum profit of 0."), "success");
        showFeedback(shell, "success", t("ไม่มีช่วงซื้อขายที่ทำกำไรได้", "There is no profitable trading window."));
      } else {
        setStatus(shell, t(`ยังมีโอกาสทำกำไรได้สูงสุด ${expected}`, `You can still make a maximum profit of ${expected}.`), "error");
        showFeedback(shell, "error", t("เลือกวันซื้อและวันขายที่เหมาะสมกว่า", "Choose a better pair of buy and sell days."));
      }
      return;
    }
    if (buyDay === null || sellDay === null) {
      setStatus(shell, t("เลือกวันซื้อและวันขายก่อนส่งคำตอบ", "Choose both a buy day and a sell day before submitting."), "error");
      return;
    }
    const profit = prices[sellDay] - prices[buyDay];
    if (profit === expected) {
      setStatus(shell, t(`ถูกต้อง กำไรสูงสุดคือ ${expected}`, `Correct! The maximum profit is ${expected}.`), "success");
      showFeedback(shell, "success", t(`ซื้อวันที่ ${buyDay + 1} และขายวันที่ ${sellDay + 1}`, `Buy on day ${buyDay + 1} and sell on day ${sellDay + 1}.`));
    } else {
      setStatus(shell, t(`ช่วงที่เลือกได้กำไร ${profit} แต่กำไรสูงสุดคือ ${expected}`, `Your trade earns ${profit}, but the maximum profit is ${expected}.`), "error");
      showFeedback(shell, "error", t("ลองหาวันซื้อราคาต่ำและวันขายราคาสูงกว่านี้", "Look for a lower buy price and a higher sell price."));
    }
  }

  function newPuzzle() {
    const days = randomSize(6, maxDays);
    prices = Array.from({ length: days }, () => randomInteger(0, 10_000));
    buyDay = null;
    sellDay = null;
    noTrade.disabled = false;
    clearFeedback(shell);
    setStatus(shell, t("เลือกวันซื้อและวันขายจากกราฟ", "Choose buy and sell days on the chart."));
    render();
  }

  setStatus(shell, t("เลือกวันซื้อก่อนวันขายเพื่อส่งคำตอบ", "Choose a buy day before a sell day, then submit."));
  render();
}
