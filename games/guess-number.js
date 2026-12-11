import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  renderSearchRange,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เดาเลขลับ", "Guess the hidden number"),
    description: t(
      "หาตัวเลขลับในช่วงที่กำหนด ใช้คำใบ้สูงไปหรือต่ำไปเพื่อเดาให้เจอภายในจำนวนครั้งที่น้อยที่สุด",
      "Find the hidden number using higher-or-lower hints, in as few guesses as possible.",
    ),
  });
  let maximum = 100;
  let lowerBound = 1;
  let upperBound = maximum;
  let secret = randomInteger(1, maximum);
  let attempts = [];
  let finished = false;
  const limitLabel = element("span", "stat-chip");
  const counterLabel = element("strong", "range-value");
  const guessList = element("ol", "guess-history");
  const guessForm = element("form", "answer-check guess-form");
  const guessField = labelledInput(t("ใส่ตัวเลขที่เดา", "Your guess"), {
    type: "number",
    min: 1,
    max: maximum,
    placeholder: t("เช่น 50", "e.g. 50"),
  });
  const guessButton = element("button", "button button-primary", t("ลองเดา", "Guess"));
  guessButton.type = "submit";
  guessForm.append(guessField.label, guessButton);
  const range = element("div", "guess-range");
  const boundaryView = element("div", "search-range-host");
  range.append(element("span", "", t("ช่วงค้นหา", "Search range")), boundaryView);
  shell.board.append(range, element("div", "guess-stats", ""), guessList, guessForm);
  const stats = shell.board.querySelector(".guess-stats");
  stats.append(limitLabel, counterLabel);
  shell.actions.append(actionButton(t("สุ่มเลขใหม่", "New number"), () => startRound(maximum), "button-secondary"));

  const guide = sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("ใช้คำใบ้ตัดช่วง", "Narrow the range"),
    t(
      "หลังเดาแต่ละครั้งจะบอกว่าสูงหรือต่ำไป พยายามลดช่วงค้นหาลงครึ่งหนึ่งทุกครั้ง",
      "Each guess tells you whether it was too high or too low. Try to cut the search range in half.",
    ),
  );
  guide.append(element("p", "module-side-description", t("เลขลับจะไม่แสดงจนกว่าจะเดาถูกหรือใช้จำนวนครั้งหมด", "The number stays hidden until you guess it or run out of attempts.")));
  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าโจทย์", "Puzzle settings"), t("เลือกช่วงตัวเลข", "Choose the number range"));
  const maximumField = labelledInput(t("เลขสูงสุด (1–2,147,483,647)", "Maximum number (1–2,147,483,647)"), {
    type: "number",
    value: maximum,
    min: 1,
    max: 2_147_483_647,
  });
  const startButton = actionButton(t("เริ่มโจทย์ใหม่", "Start a new round"), () => {
    const nextMaximum = Number(maximumField.input.value);
    if (!Number.isInteger(nextMaximum) || nextMaximum < 1 || nextMaximum > 2_147_483_647) {
      maximumField.input.setCustomValidity(t("เลือกเลขสูงสุดตั้งแต่ 1 ถึง 2,147,483,647", "Choose a maximum from 1 to 2,147,483,647."));
      maximumField.input.reportValidity();
      return;
    }
    maximumField.input.setCustomValidity("");
    startRound(nextMaximum);
  });
  const randomizeButton = actionButton(
    t("สุ่มช่วงแล้วเริ่ม", "Randomize range & start"),
    () => {
      const randomizedMaximum = randomInteger(10, 1000);
      maximumField.input.value = String(randomizedMaximum);
      startRound(randomizedMaximum);
    },
    "button-secondary",
  );
  maximumField.input.addEventListener("input", () => maximumField.input.setCustomValidity(""));
  guessField.input.addEventListener("input", () => guessField.input.setCustomValidity(""));
  settings.append(
    maximumField.label,
    element(
      "p",
      "module-side-description",
      t(
        "ข้อจำกัด: 1 ≤ n ≤ 2^31 − 1 · สุ่ม n ในช่วง 10–1,000",
        "Constraint: 1 ≤ n ≤ 2^31 − 1 · Random n: 10–1,000",
      ),
    ),
    startButton,
    randomizeButton,
  );

  const syncGuessRange = () => {
    guessField.label.firstChild.nodeValue = t(`ใส่ตัวเลขที่เดา (${lowerBound}–${upperBound})`, `Your guess (${lowerBound}–${upperBound})`);
  };

  function startRound(nextMaximum) {
    maximum = nextMaximum;
    maximumField.input.value = String(maximum);
    maximumField.input.setCustomValidity("");
    lowerBound = 1;
    upperBound = maximum;
    secret = randomInteger(1, maximum);
    attempts = [];
    finished = false;
    guessField.input.min = String(lowerBound);
    guessField.input.max = String(upperBound);
    guessField.input.value = "";
    guessField.input.disabled = false;
    guessField.input.setCustomValidity("");
    syncGuessRange();
    guessButton.disabled = false;
    guessList.replaceChildren();
    renderSearchRange(boundaryView, { min: 1, max: maximum, low: lowerBound, high: upperBound });
    counterLabel.textContent = t("ทายแล้ว 0 ครั้ง", "0 guesses");
    limitLabel.textContent = t(
      `ควรทายไม่เกิน ${Math.ceil(Math.log2(maximum + 1))} ครั้ง`,
      `Try to solve it in ${Math.ceil(Math.log2(maximum + 1))} guesses or fewer.`,
    );
    setStatus(shell, t("เริ่มเดาได้เลย ระบบจะบอกว่าตัวเลขลับสูงหรือต่ำกว่าที่คุณทาย", "Start guessing. The hint will tell you if the hidden number is higher or lower."));
    clearFeedback(shell);
  }

  guessForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (finished) return;
    const guess = Number(guessField.input.value);
    if (!Number.isInteger(guess) || guess < lowerBound || guess > upperBound) {
      guessField.input.setCustomValidity(t(
        `ใส่จำนวนเต็มตั้งแต่ ${lowerBound} ถึง ${upperBound}`,
        `Enter a whole number from ${lowerBound} to ${upperBound}.`,
      ));
      guessField.input.reportValidity();
      return;
    }
    guessField.input.setCustomValidity("");
    const resultKind = guess === secret ? "correct" : guess < secret ? "low" : "high";
    const resultLabel = resultKind === "correct" ? t("ถูกต้อง", "Correct") : resultKind === "low" ? t("ต่ำไป", "Too low") : t("สูงไป", "Too high");
    attempts = [...attempts, { guess, result: resultKind }];
    const entry = element("li", "guess-entry");
    entry.append(element("span", "guess-value", String(guess)), element("span", `guess-${resultKind}`, resultLabel));
    guessList.append(entry);
    counterLabel.textContent = t(`ทายแล้ว ${attempts.length} ครั้ง`, `${attempts.length} guesses`);
    if (resultKind === "correct") {
      finished = true;
      guessButton.disabled = true;
      guessField.input.disabled = true;
      setStatus(shell, t(
        `เก่งมาก! เลขลับคือ ${secret} คุณใช้ ${attempts.length} ครั้ง`,
        `Great job! The hidden number was ${secret}. You guessed it in ${attempts.length} tries.`,
      ), "success");
      showFeedback(shell, "success", t(`ตอบถูกใน ${attempts.length} ครั้ง`, `Solved in ${attempts.length} guesses.`));
      return;
    }
    if (resultKind === "low") {
      lowerBound = guess + 1;
      setStatus(shell, t("ต่ำไป — ลองเลขที่มากกว่านี้", "Too low — try a higher number."), "error");
    } else {
      upperBound = guess - 1;
      setStatus(shell, t("สูงไป — ลองเลขที่น้อยกว่านี้", "Too high — try a lower number."), "error");
    }
    guessField.input.min = String(lowerBound);
    guessField.input.max = String(upperBound);
    syncGuessRange();
    renderSearchRange(boundaryView, { min: 1, max: maximum, low: lowerBound, high: upperBound });
    const limit = Math.ceil(Math.log2(maximum + 1));
    if (attempts.length >= limit) {
      finished = true;
      guessButton.disabled = true;
      guessField.input.disabled = true;
      setStatus(shell, t(`ใช้ครบ ${limit} ครั้งแล้ว เลขลับคือ ${secret}`, `You used all ${limit} guesses. The hidden number was ${secret}.`), "error");
      showFeedback(shell, "error", t("หมดจำนวนครั้งที่แนะนำ ลองเริ่มโจทย์ใหม่แล้วใช้ binary search ดูนะ", "You reached the suggested limit. Start a new round and try binary search."));
    }
    guessField.input.value = "";
    guessField.input.focus();
  });

  startRound(maximum);
}
