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

const DEFAULT_COINS = [1, 2, 5];
const DEFAULT_AMOUNT = 11;
const MAX_COINS = 8;
const MAX_DENOMINATION = 20;
const MAX_AMOUNT = 50;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ทอนเหรียญให้น้อยที่สุด", "Coin Change"),
    description: t(
      "เติม dp ทีละยอด โดยลองใช้เหรียญแต่ละชนิดเป็นเหรียญสุดท้าย แล้วเก็บจำนวนเหรียญที่น้อยที่สุด",
      "Build dp one amount at a time. Try each coin as the last coin and keep the fewest-coin option."
    )
  });

  let coins = [...DEFAULT_COINS];
  let amount = DEFAULT_AMOUNT;
  let targetLimit = 20;
  let denominationLimit = 10;
  let dp = [];
  let chosenCoin = [];
  let computed = 0;
  let lastStep = null;
  let result = null;

  const coinField = labelledInput(t("ชนิดเหรียญคั่นด้วยจุลภาค", "Coin denominations, comma-separated"), {
    value: coins.join(", ")
  });
  const amountField = labelledInput(t("ยอดเงินเป้าหมาย (0–50)", "Target amount (0–50)"), {
    type: "number",
    value: String(amount),
    min: 0,
    max: MAX_AMOUNT,
    step: 1
  });
  const inputHint = element("p", "cc-input-hint", t(
    "ใส่เหรียญจำนวนเต็มไม่ซ้ำกันตั้งแต่ 1 ถึง 20 และยอดเงินตั้งแต่ 0 ถึง 50",
    "Enter unique whole-number coins from 1 to 20 and a target from 0 to 50."
  ));
  const setupSummary = element("div", "cc-setup-summary");
  const coinChips = element("div", "cc-coin-chips");
  const targetSummary = element("p", "cc-target-summary");
  setupSummary.append(coinChips, targetSummary);

  const progress = element("p", "cc-progress");
  const stepPanel = element("section", "cc-step-panel");
  const stepTitle = element("h3", "cc-step-title");
  const stepExplanation = element("p", "cc-step-explanation");
  const candidateList = element("div", "cc-candidates");
  stepPanel.append(progress, stepTitle, stepExplanation, candidateList);

  const dpHeading = element("h3", "cc-heading", t("ตาราง dp", "DP table"));
  const dpNote = element("p", "cc-note", t(
    "dp[x] คือจำนวนเหรียญน้อยที่สุดที่ทำยอด x ได้ · — ยังไม่คำนวณ · ∞ ทำยอดนั้นไม่ได้",
    "dp[x] is the fewest coins needed to make x · — not computed yet · ∞ impossible with these coins."
  ));
  const dpScroll = element("div", "cc-dp-scroll");
  const dpTable = element("div", "cc-dp-table");
  dpTable.setAttribute("role", "list");
  dpTable.setAttribute("aria-label", t("ตารางจำนวนเหรียญขั้นต่ำ","Minimum-coin table"));
  dpScroll.append(dpTable);

  const answerPanel = element("section", "cc-answer-panel");
  const answerHeading = element("h3", "", t("คำตอบ", "Answer"));
  const answerSummary = element("p", "cc-answer-summary");
  const chosenCoins = element("div", "cc-chosen-coins");
  answerPanel.append(answerHeading, answerSummary, chosenCoins);
  answerPanel.hidden = true;

  shell.board.append(
    coinField.label,
    amountField.label,
    inputHint,
    setupSummary,
    stepPanel,
    dpHeading,
    dpNote,
    dpScroll,
    answerPanel
  );

  const nextButton = actionButton(t("คำนวณยอดถัดไป", "Compute next amount"), nextStep, "button-primary");
  const applyButton = actionButton(t("ใช้เหรียญและยอดนี้", "Use these coins and amount"), applyCustom, "button-outline");
  const resetButton = actionButton(t("เริ่มตัวอย่างใหม่", "Reset example"), resetExample, "button-outline");
  shell.actions.append(nextButton, applyButton, resetButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิดหลัก", "Key idea"),
    t("เหรียญสุดท้ายของยอด x", "The last coin for amount x"),
    t(
      "ถ้าใช้เหรียญ c เป็นเหรียญสุดท้าย จะเหลือยอด x−c ดังนั้น dp[x] = min(dp[x−c] + 1) สำหรับทุกเหรียญ c ที่ไม่เกิน x และเลือกค่าที่น้อยที่สุด",
      "If coin c is the last coin, the remaining amount is x−c. So dp[x] = min(dp[x−c] + 1) over every coin c ≤ x."
    )
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("สุ่มเหรียญและยอดเงิน", "Randomize coins and amount")
  );
  const targetLimitField = labelledInput(t("ยอดเงินสุ่มสูงสุด (1–50)", "Maximum random target (1–50)"), {
    type: "number",
    value: String(targetLimit),
    min: 1,
    max: MAX_AMOUNT,
    step: 1
  });
  const denominationLimitField = labelledInput(t("ชนิดเหรียญสุ่มสูงสุด (2–20)", "Maximum denomination (2–20)"), {
    type: "number",
    value: String(denominationLimit),
    min: 2,
    max: MAX_DENOMINATION,
    step: 1
  });
  const randomHint = element("p", "module-side-description setting-range", t(
    "สุ่มยอดตั้งแต่ 1 ถึงเพดาน และสุ่มเหรียญไม่ซ้ำ 2–5 ชนิดจาก 1 ถึงเพดานเหรียญ",
    "Picks a target from 1 through its limit and 2–5 unique denominations from 1 through the coin limit."
  ));
  const randomButton = actionButton(t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"), randomize, "button-outline");
  settings.append(targetLimitField.label, denominationLimitField.label, randomHint, randomButton);

  function parseCustomInput() {
    const rawCoins = coinField.input.value.trim();
    const parts = rawCoins ? rawCoins.split(",").map((part) => part.trim()) : [];
    const coinPartsValid = parts.length > 0 &&
      parts.length <= MAX_COINS &&
      parts.every((part) => /^\d+$/.test(part));
    const parsedCoins = coinPartsValid ? parts.map(Number) : [];
    const coinsValid = coinPartsValid &&
      parsedCoins.every((coin) => Number.isSafeInteger(coin) && coin >= 1 && coin <= MAX_DENOMINATION) &&
      new Set(parsedCoins).size === parsedCoins.length;
    const parsedAmount = amountField.input.valueAsNumber;
    const amountValid = Number.isInteger(parsedAmount) && parsedAmount >= 0 && parsedAmount <= MAX_AMOUNT;

    coinField.input.setCustomValidity(coinsValid ? "" : t(
      `ใส่เหรียญไม่ซ้ำ 1–${MAX_COINS} ชนิด เป็นจำนวนเต็มตั้งแต่ 1 ถึง ${MAX_DENOMINATION}`,
      `Enter 1–${MAX_COINS} unique whole-number coins from 1 to ${MAX_DENOMINATION}.`
    ));
    amountField.input.setCustomValidity(amountValid ? "" : t(
      `ใส่ยอดเงินเป็นจำนวนเต็มตั้งแต่ 0 ถึง ${MAX_AMOUNT}`,
      `Enter a whole-number target from 0 to ${MAX_AMOUNT}.`
    ));
    if (!coinField.input.reportValidity() || !amountField.input.reportValidity()) return null;
    return { coins: [...parsedCoins].sort((a, b) => a - b), amount: parsedAmount };
  }

  function resetWalkthrough() {
    dp = Array(amount + 1).fill(Infinity);
    dp[0] = 0;
    chosenCoin = Array(amount + 1).fill(0);
    computed = 0;
    lastStep = null;
    result = null;
    answerPanel.hidden = true;
    clearFeedback(shell);
    if (amount === 0) finish();
    else setStatus(shell, t(
      "เริ่มจากฐาน dp[0] = 0 แล้วค่อยคำนวณยอด 1, 2, 3…",
      "Start from the base case dp[0] = 0, then compute amounts 1, 2, 3…"
    ));
    render();
  }

  function finish() {
    const reachable = Number.isFinite(dp[amount]);
    const selected = [];
    if (reachable) {
      for (let remaining = amount; remaining > 0; remaining -= chosenCoin[remaining]) {
        selected.push(chosenCoin[remaining]);
      }
    }
    result = { reachable, count: reachable ? dp[amount] : null, coins: selected };
    const message = reachable
      ? t(`ทำยอด ${amount} ได้โดยใช้เหรียญน้อยที่สุด ${dp[amount]} เหรียญ`, `Minimum coins for ${amount}: ${dp[amount]}.`)
      : t(`ทำยอด ${amount} ไม่ได้ด้วยเหรียญชุดนี้`, `Amount ${amount} cannot be made with these coins.`);
    setStatus(shell, message, reachable ? "success" : "error");
    showFeedback(shell, reachable ? "success" : "error", message);
  }

  function nextStep() {
    if (computed >= amount) return;
    const currentAmount = computed + 1;
    const candidates = coins
      .filter((coin) => coin <= currentAmount)
      .map((coin) => {
        const remainder = currentAmount - coin;
        const previousCount = dp[remainder];
        return {
          coin,
          remainder,
          previousCount,
          count: Number.isFinite(previousCount) ? previousCount + 1 : Infinity
        };
      });

    let bestCount = Infinity;
    let bestCoin = 0;
    for (const candidate of candidates) {
      if (
        candidate.count < bestCount ||
        (candidate.count === bestCount && candidate.count < Infinity && candidate.coin > bestCoin)
      ) {
        bestCount = candidate.count;
        bestCoin = candidate.coin;
      }
    }

    dp[currentAmount] = bestCount;
    chosenCoin[currentAmount] = bestCoin;
    computed = currentAmount;
    lastStep = { amount: currentAmount, candidates, bestCoin, bestCount };
    render();

    if (computed === amount) {
      finish();
      render();
    } else {
      setStatus(shell, t(
        Number.isFinite(bestCount)
          ? `คำนวณ dp[${currentAmount}] = ${bestCount} แล้ว`
          : `ยอด ${currentAmount} ทำไม่ได้ด้วยเหรียญชุดนี้`,
        Number.isFinite(bestCount)
          ? `Computed dp[${currentAmount}] = ${bestCount}.`
          : `Amount ${currentAmount} is impossible with these coins.`
      ), Number.isFinite(bestCount) ? "" : "error");
    }
  }

  function applyCustom() {
    const parsed = parseCustomInput();
    if (!parsed) return;
    coins = parsed.coins;
    amount = parsed.amount;
    coinField.input.value = coins.join(", ");
    resetWalkthrough();
  }

  function randomize() {
    const nextTargetLimit = targetLimitField.input.valueAsNumber;
    const nextDenominationLimit = denominationLimitField.input.valueAsNumber;
    const targetLimitValid = Number.isInteger(nextTargetLimit) && nextTargetLimit >= 1 && nextTargetLimit <= MAX_AMOUNT;
    const denominationLimitValid = Number.isInteger(nextDenominationLimit) &&
      nextDenominationLimit >= 2 &&
      nextDenominationLimit <= MAX_DENOMINATION;
    targetLimitField.input.setCustomValidity(targetLimitValid ? "" : t(
      `ใส่จำนวนเต็มตั้งแต่ 1 ถึง ${MAX_AMOUNT}`,
      `Enter a whole number from 1 to ${MAX_AMOUNT}.`
    ));
    denominationLimitField.input.setCustomValidity(denominationLimitValid ? "" : t(
      `ใส่จำนวนเต็มตั้งแต่ 2 ถึง ${MAX_DENOMINATION}`,
      `Enter a whole number from 2 to ${MAX_DENOMINATION}.`
    ));
    if (!targetLimitField.input.reportValidity() || !denominationLimitField.input.reportValidity()) return;

    targetLimit = nextTargetLimit;
    denominationLimit = nextDenominationLimit;
    amount = randomInteger(1, targetLimit);
    const coinCount = randomInteger(2, Math.min(5, denominationLimit));
    const pool = Array.from({ length: denominationLimit }, (_, index) => index + 1);
    const selected = [];
    while (selected.length < coinCount) {
      selected.push(pool.splice(randomInteger(0, pool.length - 1), 1)[0]);
    }
    coins = selected.sort((a, b) => a - b);
    coinField.input.value = coins.join(", ");
    amountField.input.value = String(amount);
    resetWalkthrough();
  }

  function resetExample() {
    coins = [...DEFAULT_COINS];
    amount = DEFAULT_AMOUNT;
    coinField.input.value = coins.join(", ");
    amountField.input.value = String(amount);
    coinField.input.setCustomValidity("");
    amountField.input.setCustomValidity("");
    resetWalkthrough();
  }

  function renderSetup() {
    coinChips.replaceChildren(...coins.map((coin) => element("span", "cc-coin-chip", String(coin))));
    targetSummary.textContent = t(`เป้าหมาย: ${amount}`, `Target: ${amount}`);
  }

  function renderCandidates() {
    candidateList.replaceChildren();
    if (!lastStep) {
      candidateList.append(element("p", "cc-start-note", t(
        "ยอด 0 ใช้ 0 เหรียญ จึงเป็นฐานของตาราง",
        "Amount 0 needs 0 coins, so it is the base case."
      )));
      return;
    }
    if (lastStep.candidates.length === 0) {
      candidateList.append(element("p", "cc-impossible-note", t(
        `ไม่มีเหรียญที่มีค่าไม่เกิน ${lastStep.amount} จึงทำยอดนี้ไม่ได้`,
        `No coin is small enough to make amount ${lastStep.amount}.`
      )));
      return;
    }
    candidateList.replaceChildren(...lastStep.candidates.map((candidate) => {
      const isBest = candidate.coin === lastStep.bestCoin;
      const label = Number.isFinite(candidate.count)
        ? t(
          `เหรียญ ${candidate.coin}: dp[${candidate.remainder}] + 1 = ${candidate.count}`,
          `Coin ${candidate.coin}: dp[${candidate.remainder}] + 1 = ${candidate.count}`
        )
        : t(
          `เหรียญ ${candidate.coin}: dp[${candidate.remainder}] ทำไม่ได้`,
          `Coin ${candidate.coin}: dp[${candidate.remainder}] is impossible`
        );
      return element("span", `cc-candidate${isBest ? " is-best" : ""}`, label);
    }));
    if (!Number.isFinite(lastStep.bestCount)) {
      candidateList.append(element("p", "cc-impossible-note", t(
        `ไม่มีเศษยอดใดที่ทำได้ จึงกำหนด dp[${lastStep.amount}] = ∞`,
        `None of the remainders are reachable, so dp[${lastStep.amount}] = ∞.`
      )));
    }
  }

  function renderTable() {
    dpTable.style.setProperty("--cc-count", String(amount + 1));
    dpTable.replaceChildren(...dp.map((count, value) => {
      const isComputed = value <= computed;
      const cell = element(
        "div",
        `cc-dp-cell${isComputed ? " is-computed" : ""}${value === computed && computed > 0 ? " is-current" : ""}${value === 0 ? " is-base" : ""}`
      );
      cell.setAttribute("role", "listitem");
      cell.setAttribute("aria-label", t(
        `ยอด ${value}: ${isComputed ? (Number.isFinite(count) ? count : "ทำไม่ได้") : "ยังไม่คำนวณ"}`,
        `Amount ${value}: ${isComputed ? (Number.isFinite(count) ? count : "impossible") : "not computed"}`
      ));
      cell.append(
        element("span", "cc-dp-amount", String(value)),
        element("strong", "cc-dp-value", !isComputed ? "—" : (Number.isFinite(count) ? String(count) : "∞"))
      );
      return cell;
    }));
  }

  function renderAnswer() {
    answerPanel.hidden = !result;
    if (!result) return;
    if (!result.reachable) {
      answerSummary.textContent = t(
        `ทำยอด ${amount} ไม่ได้ด้วยเหรียญ [${coins.join(", ")}]`,
        `Amount ${amount} cannot be made with coins [${coins.join(", ")}].`
      );
      chosenCoins.replaceChildren(element("p", "cc-unreachable", t(
        "ไม่มีชุดเหรียญที่รวมได้ยอดเป้าหมาย",
        "No combination of these coins reaches the target."
      )));
      return;
    }

    answerSummary.textContent = t(
      `จำนวนเหรียญน้อยที่สุด: ${result.count}`,
      `Fewest coins: ${result.count}`
    );
    chosenCoins.replaceChildren(
      element("p", "cc-equation", result.coins.length ? `${amount} = ${result.coins.join(" + ")}` : `${amount} = 0`),
      ...result.coins.map((coin) => element("span", "cc-coin-chip", String(coin)))
    );
  }

  function render() {
    renderSetup();
    progress.textContent = t(
      `คำนวณแล้ว ${computed} จาก ${amount} ยอด`,
      `Computed ${computed} of ${amount} amounts`
    );
    renderCandidates();
    renderTable();
    renderAnswer();
    nextButton.disabled = computed === amount;
    nextButton.textContent = computed === amount
      ? t("คำนวณครบแล้ว", "All amounts computed")
      : t(`คำนวณ dp[${computed + 1}]`, `Compute dp[${computed + 1}]`);
    stepTitle.textContent = result
      ? t("เสร็จแล้ว", "Complete")
      : lastStep
        ? t(`กำลังพิจารณายอด ${lastStep.amount}`, `Considering amount ${lastStep.amount}`)
        : t("เริ่มจาก dp[0] = 0", "Start from dp[0] = 0");
    stepExplanation.textContent = result
      ? result.reachable
        ? t(`dp[${amount}] เก็บจำนวนเหรียญน้อยที่สุดที่ทำยอดเป้าหมายได้`, `dp[${amount}] stores the fewest coins that make the target.`)
        : t(`dp[${amount}] เป็น ∞ เพราะไม่มีชุดเหรียญที่รวมได้ยอดเป้าหมาย`, `dp[${amount}] is ∞ because no coin combination reaches the target.`)
      : lastStep
        ? t(
          `ลองให้เหรียญหนึ่งชนิดเป็นเหรียญสุดท้ายของยอด ${lastStep.amount} แล้วเลือกจำนวนรวมที่น้อยที่สุด`,
          `Try each denomination as the final coin for ${lastStep.amount}, then choose the smallest total.`
        )
        : t(
          "เริ่มด้วยยอด 0 ที่ใช้ 0 เหรียญ จากนั้นเพิ่มยอดทีละ 1",
          "Start with amount 0 using 0 coins, then increase the amount one at a time."
        );
  }

  coinField.input.addEventListener("input", () => coinField.input.setCustomValidity(""));
  amountField.input.addEventListener("input", () => amountField.input.setCustomValidity(""));
  targetLimitField.input.addEventListener("input", () => targetLimitField.input.setCustomValidity(""));
  denominationLimitField.input.addEventListener("input", () => denominationLimitField.input.setCustomValidity(""));
  resetWalkthrough();
}
