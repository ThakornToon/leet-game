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
  showFeedback,
  sidePanel,
  settingsPanel,
  t,
} from "./shared.js";
import {
  MAX_AMOUNT,
  MAX_COINS,
  MAX_MAX_COIN,
  MIN_AMOUNT,
  MIN_COINS,
  MIN_MAX_COIN,
  buildSteps,
  randomProblem,
} from "./coin-change-ii-core.js?v=1";

const DEFAULT_COINS = 3;
const DEFAULT_AMOUNT = 8;
const DEFAULT_MAX_COIN = 10;
const AUTO_DELAY_MS = 1100;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Coin Change II — นับ combination", "Coin Change II — count combinations"),
    description: t(
      "ดูตาราง DP ที่เติมทีละแถว: dp[i][a] ใช้เหรียญ i ตัวแรก (ใช้ซ้ำได้) แล้วอ่าน cell ซ้ายแถวเดียวกันเมื่อใช้เหรียญนี้ — ดูการคำนวณและคำตอบทีละขั้น",
      "Watch the DP table fill row by row: dp[i][a] uses the first i coin types (unlimited), and the current row's left cell supplies the extra uses of this coin. Follow each calculation to the answer.",
    ),
  });

  let problem = null;
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;
  let resizeTimer = 0;
  let lastTableWidth = "";
  let coinsCount = DEFAULT_COINS;
  let amount = DEFAULT_AMOUNT;
  let maxCoin = DEFAULT_MAX_COIN;
  let wasDone = false;
  let answerSolved = false;

  const problemCard = element("section", "btp-panel");
  const problemLabel = element(
    "p",
    "btp-panel-label",
    t("ปัญหา", "Problem"),
  );
  const problemLine = element("div", "cc2-problem-line");
  const coinsKey = element("span", "cc2-problem-key", t("เหรียญ", "Coins"));
  const coinsChips = element("div", "cc2-coins");
  const amountKey = element("span", "cc2-problem-key", t("ยอดรวม", "Amount"));
  const amountChip = element("span", "cc2-amount-chip", "");
  problemLine.append(coinsKey, coinsChips, amountKey, amountChip);
  const problemNote = element(
    "p",
    "module-side-description",
    t(
      "ลำดับของเหรียญไม่สำคัญ: [1, 2] และ [2, 1] เป็น combination เดียวกัน",
      "Order does not matter: [1, 2] and [2, 1] are the same combination.",
    ),
  );
  problemCard.append(problemLabel, problemLine, problemNote);

  const tableWrap = element("div", "cc2-table-wrap");
  tableWrap.setAttribute(
    "aria-label",
    t("ตาราง DP จำนวน combination", "DP table of combination counts"),
  );

  const stepCard = element("section", "btp-step-card");
  const kicker = element("p", "btp-kicker");
  const title = element("h3", "");
  const body = element("p", "btp-body");
  const math = element("p", "btp-math");
  stepCard.append(kicker, title, body, math);

  const stats = element("div", "btp-stats");
  const legend = element("div", "btp-legend");
  legend.append(
    legendItem("cc2-dot-base", t("แถวฐาน (row 0)", "Base row (row 0)")),
    legendItem("cc2-dot-computed", t("แถวที่คำนวณแล้ว", "Computed rows")),
    legendItem("cc2-dot-current", t("แถวปัจจุบัน", "Current row")),
    legendItem("cc2-dot-answer", t("ช่องคำตอบ", "Answer cell")),
    legendItem("cc2-dot-pending", t("ยังไม่คำนวณ", "Not computed")),
  );

  const log = element("div", "btp-log");
  log.setAttribute("aria-label", t("บันทึกขั้น", "Step log"));

  shell.board.append(problemCard, tableWrap, stepCard, stats, legend, log);
  shell.main.insertBefore(shell.actions, shell.board);

  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-outline");
  const randomizeButton = actionButton(
    t("สุ่มพารามิเตอร์", "Randomize parameters"),
    randomizeParameters,
    "button-outline",
  );
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  randomizeButton.title = t(
    "สร้างปัญหาใหม่ด้วยพารามิเตอร์สุ่ม",
    "Build a new problem with random parameters",
  );
  restartButton.title = t("เริ่มใหม่บนปัญหาเดิม", "Restart the same problem");
  shell.actions.append(nextButton, autoButton, randomizeButton, restartButton);

  const answer = answerPanel(shell, {
    title: t("ตรวจคำตอบ", "Check answer"),
    label: t("จำนวน combinations", "Number of combinations"),
    placeholder: "0",
    type: "number",
    min: 0,
    step: 1,
    validate(value) {
      const parsed = Number(value);
      if (value.trim() === "" || !Number.isInteger(parsed) || parsed < 0) {
        return {
          ok: false,
          message: t("กรอกจำนวนเต็มไม่ติดลบ", "Enter a non-negative whole number."),
        };
      }
      if (parsed !== problem.answer) {
        return {
          ok: false,
          message: t(
            `ยังไม่ถูก — คำตอบคือ ${problem.answer}`,
            `Not yet — the answer is ${problem.answer}.`,
          ),
        };
      }
      answerSolved = true;
      return {
        ok: true,
        message: t(
          `ถูกต้อง! คำตอบคือ ${problem.answer}`,
          `Correct! The answer is ${problem.answer}.`,
        ),
      };
    },
  });
  shell.sidebar.prepend(answer.panel);

  sidePanel(
    shell.sidebar,
    t("วิธีแก้", "Approach"),
    t("DP แบบ 2 มิติ", "2D DP"),
    t(
      "ให้ dp[i][a] เป็นจำนวน combination ที่ใช้เหรียญ i ตัวแรก (ใช้ซ้ำได้) ถึงยอด a เริ่มจาก dp[0][0] = 1 แล้วเติมแถวละเหรียญ: dp[i][a] = dp[i-1][a] + (a >= coin[i] ? dp[i][a-coin[i]] : 0)",
      "Let dp[i][a] be the number of combinations using the first i coin types (unlimited coins) to make amount a. Start with dp[0][0] = 1, then fill one coin row at a time: dp[i][a] = dp[i-1][a] + (a >= coin[i] ? dp[i][a-coin[i]] : 0).",
    ),
  );

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("อ่านแถวเดียวกันเพราะเหรียญใช้ซ้ำได้", "Read the current row because coins are reusable"),
    t(
      "dp[i-1][a] คือเวลานี้ไม่ใช้เหรียญตัวที่ i ส่วน dp[i][a-coin[i]] คือเมื่อใช้เหรียญตัวนี้อย่างน้อยหนึ่งเหรียญและเหลือยอด a-coin[i] เนื่องจากอยู่ในแถวเดียวกันจึงนับกรณีใช้ซ้ำได้ด้วย",
      "dp[i-1][a] is the count without coin i, while dp[i][a-coin[i]] is the count after using coin i at least once. Reading the current row lets the same coin be reused.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ต้นทุน", "Cost"),
    t("ทำไมเร็วขึ้น", "Why it is efficient"),
    "",
    [
      [t("เติมตาราง", "Fill the table"), "O(n × amount)", t("n คือจำนวนเหรียญ และ amount คือยอดรวม", "n is the number of coins and amount is the target.")],
      [t("พื้นที่ 2D", "2D space"), "O(n × amount)", t("ถ้าใช้ 1D ลดเป็น O(amount)", "A 1D version can reduce this to O(amount).")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าปัญหา", "Problem settings"),
    t("พารามิเตอร์", "Parameters"),
  );
  const coinsField = labelledInput(t("จำนวนเหรียญ (2–4)", "Number of coins (2–4)"), {
    type: "number",
    value: String(coinsCount),
    min: MIN_COINS,
    max: MAX_COINS,
    step: 1,
  });
  const amountField = labelledInput(t("ยอดรวม (1–15)", "Amount (1–15)"), {
    type: "number",
    value: String(amount),
    min: MIN_AMOUNT,
    max: MAX_AMOUNT,
    step: 1,
  });
  const maxCoinField = labelledInput(t("ค่าเหรียญสูงสุด (5–20)", "Maximum coin value (5–20)"), {
    type: "number",
    value: String(maxCoin),
    min: MIN_MAX_COIN,
    max: MAX_MAX_COIN,
    step: 1,
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่าเหรียญจะสุ่มไม่ซ้ำในช่วง 1–maxCoin แล้วเรียงจากน้อยไปมาก และยอดรวมจะถูกสร้างให้ทำให้ได้",
      "Coin values are unique in 1–maxCoin and sorted, and the amount is guaranteed to be reachable.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสร้างใหม่", "Apply and build a new problem"),
    applySettings,
    "button-primary",
  );
  settings.append(coinsField.label, amountField.label, maxCoinField.label, settingsHint, applyButton);
  coinsField.input.addEventListener("input", () => coinsField.input.setCustomValidity(""));
  amountField.input.addEventListener("input", () => amountField.input.setCustomValidity(""));
  maxCoinField.input.addEventListener("input", () => maxCoinField.input.setCustomValidity(""));

  startNewProblem(coinsCount, amount, maxCoin, "");

  let resizeObserver = null;
  const scheduleRender = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 120);
  };
  window.addEventListener("resize", scheduleRender);
  resizeObserver = new ResizeObserver(() => {
    const key = `${tableWrap.clientWidth}`;
    if (key !== lastTableWidth) {
      lastTableWidth = key;
      scheduleRender();
    }
  });
  resizeObserver.observe(tableWrap);

  function legendItem(className, label) {
    const item = element("span", "btp-legend-item");
    item.append(element("i", className), element("span", "", label));
    return item;
  }

  function statChip(label, value, modifier = "") {
    const chip = element("div", `stat-chip ${modifier}`.trim());
    chip.append(document.createTextNode(`${label} `), element("strong", "", String(value)));
    return chip;
  }

  function applySettings() {
    const nextCoins = coinsField.input.valueAsNumber;
    const nextAmount = amountField.input.valueAsNumber;
    const nextMaxCoin = maxCoinField.input.valueAsNumber;
    coinsField.input.setCustomValidity(
      Number.isInteger(nextCoins) && nextCoins >= MIN_COINS && nextCoins <= MAX_COINS
        ? ""
        : t(`ใส่จำนวนเหรียญ ${MIN_COINS}–${MAX_COINS}`, `Enter a coin count from ${MIN_COINS} to ${MAX_COINS}.`),
    );
    amountField.input.setCustomValidity(
      Number.isInteger(nextAmount) && nextAmount >= MIN_AMOUNT && nextAmount <= MAX_AMOUNT
        ? ""
        : t(`ใส่ยอดรวม ${MIN_AMOUNT}–${MAX_AMOUNT}`, `Enter an amount from ${MIN_AMOUNT} to ${MAX_AMOUNT}.`),
    );
    maxCoinField.input.setCustomValidity(
      Number.isInteger(nextMaxCoin) &&
        nextMaxCoin >= MIN_MAX_COIN &&
        nextMaxCoin <= MAX_MAX_COIN &&
        nextMaxCoin >= nextCoins
        ? ""
        : t(`ใส่ค่าเหรียญสูงสุด ${MIN_MAX_COIN}–${MAX_MAX_COIN} และ >= จำนวนเหรียญ`, `Enter a maximum coin value from ${MIN_MAX_COIN} to ${MAX_MAX_COIN} and at least the coin count.`),
    );
    if (!coinsField.input.reportValidity() || !amountField.input.reportValidity() || !maxCoinField.input.reportValidity()) {
      return;
    }
    startNewProblem(
      nextCoins,
      nextAmount,
      nextMaxCoin,
      t("สร้างปัญหาใหม่จากค่าที่ตั้ง", "Built a new problem from the settings."),
    );
  }

  function randomizeParameters() {
    const nextCoins = randomInteger(MIN_COINS, MAX_COINS);
    const nextAmount = randomInteger(MIN_AMOUNT, MAX_AMOUNT);
    const nextMaxCoin = randomInteger(Math.max(MIN_MAX_COIN, nextCoins), MAX_MAX_COIN);
    coinsField.input.value = String(nextCoins);
    amountField.input.value = String(nextAmount);
    maxCoinField.input.value = String(nextMaxCoin);
    startNewProblem(
      nextCoins,
      nextAmount,
      nextMaxCoin,
      t(
        `สุ่มปัญหาใหม่: ${nextCoins} เหรียญ, ยอด ${nextAmount}, ค่าสูงสุด ${nextMaxCoin}`,
        `New problem: ${nextCoins} coins, amount ${nextAmount}, max coin ${nextMaxCoin}.`,
      ),
    );
  }

  function resetProgress(notice = "") {
    stopAuto();
    stepIndex = 0;
    wasDone = false;
    answerSolved = false;
    answer.reset();
    answer.check.disabled = true;
    answer.input.disabled = true;
    render();
    setStatus(shell, notice || t("เริ่มทำปัญหาใหม่", "Started a new problem."));
  }

  function startNewProblem(count, target, maxCoinValue, notice = "") {
    problem = randomProblem(count, target, maxCoinValue);
    steps = buildSteps(problem);
    coinsCount = problem.coins.length;
    amount = problem.amount;
    maxCoin = maxCoinValue;
    resetProgress(notice);
  }

  function restart() {
    resetProgress(t("เริ่มใหม่บนปัญหาเดิม", "Restarted the same problem."));
  }

  function nextStep() {
    if (steps[stepIndex].kind === "done") return;
    stopAuto();
    stepIndex += 1;
    render();
  }

  function toggleAuto() {
    if (steps[stepIndex].kind === "done") return;
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    autoButton.textContent = t("หยุดการเล่นอัตโนมัติ", "Stop auto play");
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        return;
      }
      stepIndex += 1;
      render();
      if (steps[stepIndex].kind === "done") stopAuto();
    }, AUTO_DELAY_MS);
  }

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function rowClass(index, currentRow, kind) {
    if (index === 0) return " is-base";
    if (kind === "done" && index === problem.n) return " is-answer-row";
    if (index === currentRow && kind !== "done") return " is-current";
    if (index < currentRow) return " is-computed";
    return " is-pending";
  }

  function cellClass(index, amountIndex, currentRow, kind) {
    if (index === 0) return " is-base";
    if (kind === "done" && index === problem.n && amountIndex === problem.amount) return " is-answer";
    if (kind === "row" && index === currentRow && amountIndex === problem.amount) return " is-row-answer";
    if (index > currentRow && kind !== "done") return " is-pending";
    if (index === currentRow && kind !== "done") return " is-current";
    return " is-computed";
  }

  function renderTable(step) {
    const currentRow = step.kind === "intro" ? 0 : step.kind === "row" ? step.rowIndex : problem.n;
    const grid = element("div", "cc2-table-grid");
    grid.style.gridTemplateColumns = `72px repeat(${problem.amount + 1}, minmax(40px, 1fr))`;
    grid.style.minWidth = `${72 + (problem.amount + 1) * 40 + (problem.amount + 2) * 4}px`;

    grid.append(element("div", "cc2-corner", t("เหรียญ \\ ยอด", "coins \\ amount")));
    for (let value = 0; value <= problem.amount; value += 1) {
      grid.append(element("div", "cc2-col-head", String(value)));
    }

    for (let row = 0; row <= problem.n; row += 1) {
      const rowHead = element(
        "div",
        `cc2-row-head${rowClass(row, currentRow, step.kind)}`.trim(),
        row === 0 ? t("start", "start") : `${row}: ${problem.coins[row - 1]}`,
      );
      grid.append(rowHead);
      for (let value = 0; value <= problem.amount; value += 1) {
        const pending = row > currentRow && step.kind !== "done";
        const cell = element("div", `cc2-cell${cellClass(row, value, currentRow, step.kind)}`.trim());
        cell.textContent = pending ? "—" : String(problem.dp[row][value]);
        if (row === problem.n && value === problem.amount && step.kind === "done") {
          cell.setAttribute("aria-label", t(`คำตอบ: ${problem.dp[row][value]}`, `Answer: ${problem.dp[row][value]}`));
        }
        grid.append(cell);
      }
    }

    tableWrap.replaceChildren(grid);
  }

  function stepCopy(step) {
    if (step.kind === "intro") {
      return {
        kicker: t("เริ่มต้น", "Start"),
        title: t("เริ่มต้นตาราง dp", "Start the DP table"),
        body: t(
          "dp[i][a] คือจำนวน combination ที่ใช้เหรียญ i ตัวแรก (ใช้ซ้ำได้) ถึงทำให้ยอดเงิน a เริ่มจาก dp[0][0] = 1 และ dp[0][a>0] = 0",
          "dp[i][a] is the number of combinations using the first i coin types (unlimited coins) to make amount a. Start with dp[0][0] = 1 and dp[0][a > 0] = 0.",
        ),
        math: `dp[0][0] = 1\ndp[0][a > 0] = 0\ncoins = [${problem.coins.join(", ")}]\namount = ${problem.amount}`,
      };
    }

    if (step.kind === "row") {
      const suffix = step.isLastRow
        ? t(
            " แถวนี้คือแถวสุดท้าย dp[n][amount] คือคำตอบ",
            " This is the last row; dp[n][amount] is the answer.",
          )
        : t(
            " แถวถัดไปจะใช้แถวนี้เป็นแถวข้างก่อน",
            " The next row uses this row as its previous row.",
          );
      return {
        kicker: t("แถวที่ i", "Row i"),
        title: t(`เหรียญที่ ${step.rowIndex}: ${step.coin}`, `Coin ${step.rowIndex}: ${step.coin}`),
        body: t(
          `dp[i][a] = dp[i-1][a] + (a >= ${step.coin} ? dp[i][a-${step.coin}] : 0) เติมจากซ้ายไปขวา; ถ้าใช้เหรียญได้ ให้นำ cell ซ้ายในแถวเดียวกันมาบวก`,
          `dp[i][a] = dp[i-1][a] + (a >= ${step.coin} ? dp[i][a-${step.coin}] : 0). Fill left to right; when the coin applies, add the left cell in the current row.`,
        ) + suffix,
        math: `coin = ${step.coin}\nrow ${step.rowIndex} = [${step.row.join(", ")}]\ndp[${step.rowIndex}][${problem.amount}] = ${step.row[problem.amount]}`,
      };
    }

    return {
      kicker: t("สรุป", "Done"),
      title: t(`คำตอบ: ${problem.answer}`, `Answer: ${problem.answer}`),
      body: t(
        `dp[${problem.n}][${problem.amount}] = ${problem.answer} นี่คือจำนวน combination ทั้งหมดที่ใช้เหรียญทุกตัวสร้างยอด ${problem.amount}`,
        `dp[${problem.n}][${problem.amount}] = ${problem.answer}. That is the total number of combinations using all coins to make ${problem.amount}.`,
      ),
      math: `dp[${problem.n}][${problem.amount}] = ${problem.answer}\ncoins = [${problem.coins.join(", ")}]\namount = ${problem.amount}`,
    };
  }

  function statusMessage(step) {
    if (step.kind === "done") return t(`คำตอบ: ${problem.answer}`, `Answer: ${problem.answer}`);
    if (step.kind === "intro") return t("เริ่มต้น dp[0][0] = 1", "Started with dp[0][0] = 1");
    return t(
      `แถว ${step.rowIndex} (เหรียญ ${step.coin}) · dp[${step.rowIndex}][${problem.amount}] = ${step.row[problem.amount]}`,
      `Row ${step.rowIndex} (coin ${step.coin}) · dp[${step.rowIndex}][${problem.amount}] = ${step.row[problem.amount]}`,
    );
  }

  function logText(step) {
    if (step.kind === "intro") return t("เริ่ม dp[0][0] = 1", "Start dp[0][0] = 1");
    if (step.kind === "done") return t(`คำตอบ = ${problem.answer}`, `Answer = ${problem.answer}`);
    return t(
      `แถว ${step.rowIndex} (เหรียญ ${step.coin}) · dp[${step.rowIndex}][${problem.amount}] = ${step.row[problem.amount]}`,
      `Row ${step.rowIndex} (coin ${step.coin}) · dp[${step.rowIndex}][${problem.amount}] = ${step.row[problem.amount]}`,
    );
  }

  function scrollAnswerIntoView() {
    const answerCell = tableWrap.querySelector(".cc2-cell.is-answer");
    if (!answerCell) return;
    const cellRect = answerCell.getBoundingClientRect();
    const wrapRect = tableWrap.getBoundingClientRect();
    if (cellRect.left < wrapRect.left + 8 || cellRect.right > wrapRect.right - 8) {
      tableWrap.scrollLeft = Math.max(0, cellRect.left - wrapRect.left - 8);
    }
  }

  function render() {
    if (!problem) return;
    const step = steps[stepIndex];
    const copy = stepCopy(step);

    kicker.textContent = `${copy.kicker} · ${t("ขั้น", "Step")} ${stepIndex + 1} / ${steps.length}`;
    title.textContent = copy.title;
    body.textContent = copy.body;
    math.textContent = copy.math;

    coinsChips.replaceChildren(
      ...problem.coins.map((coin) => element("span", "cc2-coin-chip", String(coin))),
    );
    amountChip.textContent = String(problem.amount);

    renderTable(step);
    if (step.kind !== "done") tableWrap.scrollLeft = 0;
    if (step.kind === "done") scrollAnswerIntoView();

    stats.replaceChildren(
      statChip(
        t("แถวปัจจุบัน", "Current row"),
        step.kind === "intro" ? "0" : `${step.rowIndex} / ${problem.n}`,
      ),
      statChip(
        t("เหรียญ", "Coin"),
        step.kind === "intro" ? "—" : step.kind === "done" ? String(problem.coins[problem.n - 1]) : String(step.coin),
      ),
      statChip(t("ยอดรวม", "Amount"), String(problem.amount)),
      statChip(
        t("dp[i][amount]", "dp[i][amount]"),
        step.kind === "intro"
          ? String(problem.dp[0][problem.amount])
          : step.kind === "done"
            ? String(problem.answer)
            : String(step.row[problem.amount]),
        step.kind === "done" ? "is-answer" : "",
      ),
    );

    log.replaceChildren(
      ...steps.map((item, index) => {
        const row = element("div", `btp-log-item${index === stepIndex ? " is-current" : ""}`);
        row.append(element("span", "btp-log-index", String(index + 1)), element("span", "", logText(item)));
        return row;
      }),
    );

    const isDone = step.kind === "done";
    const justFinished = isDone && !wasDone;
    wasDone = isDone;
    if (isDone && !answerSolved) {
      answer.check.disabled = false;
      answer.input.disabled = false;
      if (justFinished) {
        showFeedback(
          shell,
          "success",
          t("เติมครบทุกแถวแล้ว — ตรวจคำตอบได้", "All rows filled — you can check your answer."),
        );
        setStatus(
          shell,
          t(`คำตอบ: ${problem.answer}`, `Answer: ${problem.answer}`),
          "success",
        );
      }
    } else if (!answerSolved) {
      answer.check.disabled = true;
      answer.input.disabled = true;
      clearFeedback(shell);
      setStatus(shell, statusMessage(step));
    }

    nextButton.disabled = step.kind === "done";
    autoButton.disabled = step.kind === "done";
  }
}