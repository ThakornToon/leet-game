import { actionButton, createGameShell, element, labelledInput, setStatus, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ซื้อขายหุ้นพร้อมค่าธรรมเนียม", "Stock Trading with Transaction Fee"),
    description: t("ไล่ดูราคาทีละวันและเปรียบเทียบสถานะเงินสด (cash) กับถือหุ้น (hold) โดยหัก fee เมื่อขาย", "Walk through prices day by day, comparing cash and hold states while charging the fee on each sale."),
  });
  const pricesInput = labelledInput(t("ราคาหุ้นรายวัน (คั่นด้วย comma)", "Daily prices (comma-separated)"), { value: "1,3,2,8,4,9" });
  const feeInput = labelledInput(t("ค่าธรรมเนียมต่อการขาย", "Fee per sale"), { type: "number", value: 2, min: 0, step: 1 });
  const chart = element("div", "stock-fee-prices");
  const stateView = element("div", "stock-fee-states");
  const explanation = element("p", "stock-fee-explanation");
  shell.board.append(pricesInput.label, feeInput.label, chart, stateView, explanation);
  let prices = [1,3,2,8,4,9], fee = 2, steps = [], index = 0;
  const previous = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const result = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => { index = steps.length - 1; render(); }, "button-outline");
  const restart = actionButton(t("เริ่มใหม่", "Restart"), () => { index = 0; render(); }, "button-outline");
  const random = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  const apply = actionButton(t("ใช้ข้อมูล", "Apply data"), loadInputs, "button-secondary");
  shell.actions.append(previous, next, result, restart, random, apply);
  sidePanel(shell.sidebar, t("สถานะ DP", "DP states"), t("cash = กำไรสูงสุดโดยไม่ถือหุ้น", "cash = best profit while not holding"), t("hold = กำไรสุทธิสูงสุดขณะถือหุ้น; เมื่อขายให้นำ fee ออก: cash ใหม่ = max(cash เดิม, hold เดิม + ราคา − fee)", "hold = best net profit while holding; selling pays the fee: new cash = max(old cash, old hold + price − fee)."));
  function build() {
    let cash = 0, hold = -prices[0];
    steps = [{ day: -1, cash, hold, oldCash: cash, oldHold: hold }];
    prices.forEach((price, day) => {
      const oldCash = cash, oldHold = hold;
      const buy = oldCash - price;
      const sell = oldHold + price - fee;
      cash = Math.max(oldCash, sell);
      hold = Math.max(oldHold, buy);
      steps.push({ day, price, oldCash, oldHold, buy, sell, cash, hold, actionCash: sell > oldCash ? "sell" : "rest", actionHold: buy > oldHold ? "buy" : "hold" });
    });
    index = 1;
  }
  function render() {
    const step = steps[index];
    chart.replaceChildren(element("p", "stock-fee-chart-title", t("กราฟราคาหุ้น · ไฮไลต์คือวันที่กำลังคำนวณ", "Stock price chart · highlighted day is being processed")), ...prices.map((price, day) => {
      const col = element("div", `stock-fee-day${step.day === day ? " is-current" : ""}${day < step.day ? " is-past" : ""}`);
      const bar = element("span", "stock-fee-bar"); bar.style.height = `${Math.max(8, (price / Math.max(1, ...prices)) * 92)}px`;
      col.append(element("small", "", `${t("วัน", "Day")} ${day}`), bar, element("strong", "", String(price)));
      return col;
    }));
    const cashCard = element("section", `stock-fee-state cash${step.actionCash === "sell" ? " is-chosen" : ""}`);
    cashCard.append(element("span", "stock-fee-state-label", t("เงินสด · ไม่ถือหุ้น", "CASH · no share")), element("strong", "", String(step.cash)));
    const holdCard = element("section", `stock-fee-state hold${step.actionHold === "buy" ? " is-chosen" : ""}`);
    holdCard.append(element("span", "stock-fee-state-label", t("ถือหุ้น 1 หน่วย", "HOLD · 1 share")), element("strong", "", Number.isFinite(step.hold) ? String(step.hold) : "−∞"));
    if (step.day >= 0) {
      cashCard.append(element("small", "stock-fee-candidate", t(`พัก: ${step.oldCash} · ขาย: ${step.oldHold} + ${step.price} − fee ${fee} = ${step.sell}`, `Rest: ${step.oldCash} · Sell: ${step.oldHold} + ${step.price} − fee ${fee} = ${step.sell}`)), element("b", "stock-fee-choice", step.actionCash === "sell" ? t("เลือกขาย", "SELL chosen") : t("เลือกรอ", "REST chosen")));
      holdCard.append(element("small", "stock-fee-candidate", t(`ถือเดิม: ${step.oldHold} · ซื้อ: ${step.oldCash} − ${step.price} = ${step.buy}`, `Keep: ${step.oldHold} · Buy: ${step.oldCash} − ${step.price} = ${step.buy}`)), element("b", "stock-fee-choice", step.actionHold === "buy" ? t("เลือกซื้อ", "BUY chosen") : t("เลือกถือต่อ", "HOLD chosen")));
    }
    stateView.replaceChildren(cashCard, element("span", "stock-fee-state-arrow", "→"), holdCard);
    if (step.day < 0) explanation.textContent = t("เริ่มต้น: ยังไม่มีเงินสดจากการขาย และถือหุ้นเสมือนซื้อก่อนข้อมูลชุดนี้", "Initial state: no sale proceeds yet; holding state represents buying before this sequence.");
    else explanation.textContent = t(`วันที่ ${step.day}: เปรียบเทียบ 2 ทางเลือกของแต่ละสถานะ · การขายหักค่าธรรมเนียม ${fee} ก่อนบันทึกเป็น cash`, `Day ${step.day}: compare two choices for each state · subtract the ${fee} fee when selling before recording cash.`);
    previous.disabled = index <= 1; next.disabled = index >= steps.length - 1; result.disabled = index >= steps.length - 1;
    setStatus(shell, index === steps.length - 1 ? t(`กำไรสูงสุด ${steps.at(-1).cash}`, `Maximum profit ${steps.at(-1).cash}.`) : t(`กำลังดู ${step.day < 0 ? "ค่าเริ่มต้น" : `วันที่ ${step.day}`}`, `Viewing ${step.day < 0 ? "initial state" : `day ${step.day}`}.`), index === steps.length - 1 ? "success" : "");
  }
  function move(delta) { index = Math.max(1, Math.min(steps.length - 1, index + delta)); render(); }
  function loadInputs() {
    const list = pricesInput.input.value.split(",").map((x) => x.trim()); const parsed = list.map(Number); const f = feeInput.input.valueAsNumber;
    if (list.length < 2 || list.length > 12 || list.some((x) => x === "") || parsed.some((x) => !Number.isInteger(x) || x < 0 || x > 99) || !Number.isInteger(f) || f < 0 || f > 20) { setStatus(shell, t("ใส่ราคา 2–12 ค่า (0–99) และ fee เป็นจำนวนเต็ม 0–20", "Enter 2–12 prices (0–99) and an integer fee from 0–20."), "error"); return; }
    prices = parsed; fee = f; build(); render();
  }
  function randomize() { const n = 5 + Math.floor(Math.random() * 4); prices = Array.from({length:n}, () => Math.floor(Math.random() * 20) + 1); fee = Math.floor(Math.random() * 5); pricesInput.input.value = prices.join(","); feeInput.input.value = String(fee); build(); render(); }
  pricesInput.input.value = prices.join(","); build(); render();
}
