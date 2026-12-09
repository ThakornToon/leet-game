import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ทายวันที่อากาศอุ่นขึ้น", "Predict the warmer day"),
    description: t(
      "เปิดดูอุณหภูมิรายวัน แล้วทายว่าต้องรอกี่วันจึงจะพบวันที่อุ่นกว่าวันที่เลือก",
      "Reveal daily temperatures and predict how many days until a warmer day than your chosen day.",
    ),
  });
  let temperatures = [];
  let maxDays = 100;
  let revealed = new Set();
  let selectedDay = null;
  let finished = false;
  const days = element("div", "cell-grid");
  days.style.gridTemplateColumns = "repeat(4, minmax(0, 1fr))";
  const answerField = labelledInput(t("จำนวนวันที่รอ (0 หากไม่มีวันที่อุ่นกว่า)", "Days to wait (0 if none is warmer)"), {
    type: "number",
    min: 0,
    max: 30,
    value: "",
  });
  const checkButton = actionButton(t("ส่งคำตอบ", "Submit answer"), checkAnswer, "button-primary");
  const revealedLabel = element("span", "stat-chip");
  shell.board.append(days, answerField.label);
  shell.actions.append(checkButton, actionButton(t("สุ่มสัปดาห์ใหม่", "Randomize week"), newRound, "button-secondary"));
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนวันสูงสุด", "Maximum number of days"),
    min: 7,
    max: 100,
    onApply: (value) => {
      maxDays = value;
      newRound();
    },
  });
  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("หาอุณหภูมิที่สูงกว่า", "Find the next warmer day"),
    t(
      "แตะการ์ดวันเพื่อเปิดอุณหภูมิ เลือกวันเริ่มต้น แล้วส่งจำนวนวันจนถึงวันที่มีอุณหภูมิสูงขึ้นครั้งแรก ถ้าไม่มีให้ตอบ 0",
      "Tap day cards to reveal temperatures. Choose a starting day, then enter how many days until the first warmer temperature, or 0 if none exists.",
    ),
  );
  shell.sidebar.append(revealedLabel);

  function render() {
    days.replaceChildren(...temperatures.map((temperature, index) => {
      const isRevealed = revealed.has(index);
      const button = actionButton(
        isRevealed ? `${temperature}°` : t(`วันที่ ${index + 1}`, `Day ${index + 1}`),
        () => {
          if (finished) return;
          revealed.add(index);
          selectedDay = index;
          answerField.input.value = "";
          answerField.input.setCustomValidity("");
          clearFeedback(shell);
          setStatus(shell, t(
            `เลือกวันที่ ${index + 1} (${temperature}°) เป็นวันเริ่มต้น`,
            `Day ${index + 1} (${temperature}°) selected as the starting day.`,
          ));
          render();
        },
        `choice-tile${selectedDay === index ? " is-selected" : ""}`,
      );
      button.disabled = finished;
      button.setAttribute("aria-pressed", String(selectedDay === index));
      button.setAttribute("aria-label", t(
        `วันที่ ${index + 1}${isRevealed ? ` อุณหภูมิ ${temperature} องศา` : " ยังไม่เปิด"}`,
        `Day ${index + 1}${isRevealed ? `, ${temperature} degrees` : ", temperature hidden"}`,
      ));
      return button;
    }));
    revealedLabel.textContent = t(`เปิดดูแล้ว ${revealed.size} / ${temperatures.length} วัน`, `${revealed.size} / ${temperatures.length} days revealed`);
    checkButton.disabled = finished;
    answerField.input.disabled = finished;
  }

  function checkAnswer() {
    if (finished) return;
    if (selectedDay === null) {
      setStatus(shell, t("เลือกวันเริ่มต้นก่อนส่งคำตอบ", "Choose a starting day before submitting."), "error");
      showFeedback(shell, "error", t("ยังไม่ได้เลือกวัน", "No starting day selected."));
      return;
    }
    const rawAnswer = answerField.input.value.trim();
    const answer = Number(rawAnswer);
    if (rawAnswer === "" || !Number.isInteger(answer) || answer < 0 || answer > temperatures.length - selectedDay - 1) {
      answerField.input.setCustomValidity(t(
        `ใส่จำนวนเต็มตั้งแต่ 0 ถึง ${temperatures.length - selectedDay - 1}`,
        `Enter a whole number from 0 to ${temperatures.length - selectedDay - 1}.`,
      ));
      answerField.input.reportValidity();
      return;
    }
    answerField.input.setCustomValidity("");
    let expected = 0;
    for (let day = selectedDay + 1; day < temperatures.length; day += 1) {
      if (temperatures[day] > temperatures[selectedDay]) {
        expected = day - selectedDay;
        break;
      }
    }
    if (answer === expected) {
      finished = true;
      const explanation = expected === 0
        ? t("ไม่มีวันถัดไปที่อุ่นกว่านี้", "There is no later warmer day.")
        : t(`วันที่อุ่นกว่าครั้งแรกคือวันที่ ${selectedDay + expected + 1}`, `The first warmer day is day ${selectedDay + expected + 1}.`);
      setStatus(shell, t(`ถูกต้อง! ${explanation}`, `Correct! ${explanation}`), "success");
      showFeedback(shell, "success", t("คำนวณจำนวนวันที่ต้องรอได้ถูกต้อง", "You found the correct waiting time."));
    } else {
      setStatus(shell, t(`คำตอบ ${answer} วันยังไม่ถูก ลองเทียบกับอุณหภูมิที่เปิดดู`, `${answer} days is not correct. Compare the revealed temperatures again.`), "error");
      showFeedback(shell, "error", t("มองหาวันถัดไปที่อุณหภูมิสูงกว่าวันเริ่มต้น", "Look for the next day warmer than your starting day."));
    }
    render();
  }

  function newRound() {
    const length = randomSize(7, maxDays);
    temperatures = Array.from({ length }, () => randomInteger(5, 35));
    revealed = new Set();
    selectedDay = null;
    finished = false;
    answerField.input.value = "";
    answerField.input.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("เปิดการ์ดและเลือกวันเริ่มต้น", "Reveal a card and choose a starting day."));
    render();
  }

  answerField.input.addEventListener("input", () => answerField.input.setCustomValidity(""));
  newRound();
}
