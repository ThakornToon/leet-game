import { initializeLanguage, t } from "./i18n.js";

initializeLanguage();
document.title = t("24 เกม — คิดให้ได้ 24", "24 Game — Make 24");

const target = 24;
const epsilon = 1e-6;
const operatorSymbols = { "+": "+", "-": "−", "*": "×", "/": "÷" };

const cardTray = document.querySelector("#card-tray");
const selectionHint = document.querySelector("#selection-hint");
const moveList = document.querySelector("#move-list");
const undoButton = document.querySelector("#undo-move");
const checkButton = document.querySelector("#check-answer");
const resultMessage = document.querySelector("#result-message");
const operatorButtons = [...document.querySelectorAll(".operator-button")];
const truthButtons = [
  document.querySelector("#answer-true"),
  document.querySelector("#answer-false"),
];

let originalCards = [4, 1, 8, 7];
let cards = [];
let selectedIds = [];
let moves = [];
let history = [];
let nextId = 0;
let completed = false;
let truthSubmitted = false;

function createCards(values) {
  return values.map((value) => ({
    id: nextId++,
    value,
    expression: String(value),
  }));
}

function render() {
  cardTray.replaceChildren(...cards.map(renderCard));
  moveList.replaceChildren();

  if (moves.length === 0) {
    const placeholder = document.createElement("span");
    placeholder.className = "move-placeholder";
    placeholder.textContent = t("ขั้นตอนที่คุณทำจะแสดงตรงนี้", "Your calculation steps will appear here.");
    moveList.append(placeholder);
  } else {
    moves.forEach((move, index) => {
      const entry = document.createElement("span");
      entry.className = "move-entry";
      entry.textContent = `${index + 1}. ${move}`;
      moveList.append(entry);
    });
  }

  undoButton.disabled = history.length === 0 || completed;
  checkButton.disabled = cards.length !== 1 || completed;
  truthButtons.forEach((button) => {
    button.disabled = completed || truthSubmitted;
  });
  operatorButtons.forEach((button) => {
    button.disabled = selectedIds.length !== 2 || completed;
  });
  updateSelectionHint();
}

function renderCard(card) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "number-card";
  button.classList.toggle("is-selected", selectedIds.includes(card.id));
  button.disabled = completed;
  button.setAttribute("aria-pressed", String(selectedIds.includes(card.id)));
  button.setAttribute("aria-label", t(`เลือก ${formatNumber(card.value)}`, `Select ${formatNumber(card.value)}`));

  const value = document.createElement("span");
  value.className = "card-value";
  value.textContent = formatNumber(card.value);
  button.append(value);

  if (card.expression !== formatNumber(card.value)) {
    const expression = document.createElement("span");
    expression.className = "card-expression";
    expression.textContent = card.expression;
    button.append(expression);
  }

  button.addEventListener("click", () => toggleSelection(card.id));
  return button;
}

function formatNumber(value) {
  if (Math.abs(value - Math.round(value)) < epsilon) {
    return String(Math.round(value));
  }
  return Number(value.toFixed(4)).toString();
}

function updateSelectionHint() {
  if (completed) {
    selectionHint.textContent = t("โจทย์นี้ตรวจคำตอบเรียบร้อยแล้ว", "This puzzle has already been checked.");
  } else if (selectedIds.length === 0) {
    selectionHint.textContent = t("เลือกไพ่ 2 ใบ เพื่อเริ่มคำนวณ", "Select two cards to start calculating.");
  } else if (selectedIds.length === 1) {
    selectionHint.textContent = t("เลือกอีก 1 ใบ แล้วเลือกเครื่องหมาย", "Select one more card, then choose an operation.");
  } else {
    selectionHint.textContent = t("เลือกเครื่องหมายที่ต้องการใช้", "Choose an operation.");
  }
}

function toggleSelection(id) {
  if (completed) return;

  if (selectedIds.includes(id)) {
    selectedIds = selectedIds.filter((selectedId) => selectedId !== id);
  } else if (selectedIds.length < 2) {
    selectedIds = [...selectedIds, id];
  } else {
    selectedIds = [selectedIds[1], id];
  }
  render();
}

function applyOperation(operator) {
  if (selectedIds.length !== 2 || completed) return;

  const [first, second] = selectedIds.map((id) => cards.find((card) => card.id === id));
  if (!first || !second) return;
  if (operator === "/" && Math.abs(second.value) < epsilon) {
    selectionHint.textContent = t("หารด้วย 0 ไม่ได้ เลือกไพ่คู่อื่น", "Cannot divide by zero. Choose another pair.");
    return;
  }

  const value = calculate(first.value, second.value, operator);
  history.push({ cards: [...cards], moves: [...moves] });
  const expression = `(${first.expression} ${operatorSymbols[operator]} ${second.expression})`;
  cards = cards
    .filter((card) => !selectedIds.includes(card.id))
    .concat({ id: nextId++, value, expression });
  moves = [...moves, expression];
  selectedIds = [];
  clearResult();
  render();
}

function calculate(first, second, operator) {
  switch (operator) {
    case "+":
      return first + second;
    case "-":
      return first - second;
    case "*":
      return first * second;
    case "/":
      return first / second;
    default:
      throw new Error(`Unsupported operator: ${operator}`);
  }
}

function canMakeTarget(values) {
  if (values.length === 1) return Math.abs(values[0] - target) < epsilon;

  for (let firstIndex = 0; firstIndex < values.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < values.length; secondIndex += 1) {
      const first = values[firstIndex];
      const second = values[secondIndex];
      const remaining = values.filter(
        (_, index) => index !== firstIndex && index !== secondIndex,
      );
      const results = [
        first + second,
        first - second,
        second - first,
        first * second,
      ];

      if (Math.abs(second) >= epsilon) results.push(first / second);
      if (Math.abs(first) >= epsilon) results.push(second / first);

      if (results.some((result) => canMakeTarget([...remaining, result]))) {
        return true;
      }
    }
  }
  return false;
}

function submitTruth(hasSolution) {
  if (completed) return;
  const actualAnswer = canMakeTarget(originalCards);
  const isCorrect = actualAnswer === hasSolution;
  if (isCorrect && hasSolution) truthSubmitted = true;
  if (isCorrect && !hasSolution) completed = true;

  if (isCorrect) {
    showResult(
      "success",
      hasSolution
        ? t("ถูกต้อง! โจทย์นี้ทำให้ได้ 24 ลองรวมไพ่ให้ครบเพื่อดูสมการของคุณ", "Correct! This puzzle can make 24. Combine all cards to reveal your equation.")
        : t("ถูกต้อง! ชุดตัวเลขนี้ไม่มีวิธีคำนวณให้ได้ 24", "Correct! There is no way to make 24 with these numbers."),
    );
  } else {
    showResult(
      "error",
      actualAnswer
        ? t("ยังไม่ใช่ ชุดนี้มีวิธีทำให้ได้ 24 ลองคิดอีกครั้ง", "Not quite. This set can make 24. Try again.")
        : t("ยังไม่ใช่ ชุดนี้ไม่มีวิธีทำให้ได้ 24 ลองตรวจอีกครั้ง", "Not quite. This set cannot make 24. Check your answer again."),
    );
  }
  render();
}

function submitCalculation() {
  if (cards.length !== 1 || completed) return;
  const isCorrect = Math.abs(cards[0].value - target) < epsilon;
  completed = isCorrect;
  showResult(
    isCorrect ? "success" : "error",
    isCorrect
      ? t(`เยี่ยมเลย! ${cards[0].expression} = 24`, `Great! ${cards[0].expression} = 24`)
      : t(`ได้ ${formatNumber(cards[0].value)} ยังไม่ใช่ 24 ย้อนกลับไปลองใหม่ได้`, `You got ${formatNumber(cards[0].value)}, not 24. Undo a step and try again.`),
  );
  render();
}

function showResult(kind, message) {
  resultMessage.hidden = false;
  resultMessage.dataset.kind = kind;
  resultMessage.textContent = message;
}

function clearResult() {
  resultMessage.hidden = true;
  resultMessage.textContent = "";
  delete resultMessage.dataset.kind;
}

function startDeal(values) {
  originalCards = [...values];
  ["card1", "card2", "card3", "card4"].forEach((name, index) => {
    document.querySelector(`[name="${name}"]`).value = String(values[index]);
  });
  cards = createCards(values);
  selectedIds = [];
  moves = [];
  history = [];
  completed = false;
  truthSubmitted = false;
  clearResult();
  render();
}

operatorButtons.forEach((button) => {
  button.addEventListener("click", () => applyOperation(button.dataset.operator));
});

undoButton.addEventListener("click", () => {
  const previous = history.pop();
  if (!previous || completed) return;
  cards = previous.cards;
  moves = previous.moves;
  selectedIds = [];
  clearResult();
  render();
});

checkButton.addEventListener("click", submitCalculation);
truthButtons[0].addEventListener("click", () => submitTruth(true));
truthButtons[1].addEventListener("click", () => submitTruth(false));

document.querySelector("#new-deal").addEventListener("click", () => {
  const randomCards = Array.from({ length: 4 }, () => Math.floor(Math.random() * 9) + 1);
  startDeal(randomCards);
});

document.querySelector("#custom-deal").addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const values = ["card1", "card2", "card3", "card4"].map((name) =>
    Number(formData.get(name)),
  );
  if (values.some((value) => !Number.isInteger(value) || value < 1 || value > 9)) {
    event.currentTarget.reportValidity();
    return;
  }
  startDeal(values);
});

startDeal(originalCards);
