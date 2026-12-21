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

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("บวกเลขลิสต์", "Add two numbers"),
    description: t(
      "ตัวเลขแต่ละจำนวนเก็บใน linked list โดยเริ่มจากหลักหน่วย บวกทีละหลักและทดไปยังหลักถัดไปเมื่อผลรวมเกิน 9",
      "Digits are stored least significant first in linked lists. Add one column at a time and carry to the next.",
    ),
  });
  let first = [2, 4, 3];
  let second = [5, 6, 4];
  let index = 0;
  let carry = 0;
  let answer = [];
  let selectedDigit = null;
  const equation = element("div", "addition-board");
  const firstRow = element("p", "addition-number");
  const secondRow = element("p", "addition-number");
  const carryRow = element("p", "addition-carry");
  const answerRow = element("p", "addition-answer");
  const prompt = element("p", "addition-prompt");
  const digitTiles = element("div", "number-tiles");
  equation.append(firstRow, secondRow, carryRow, answerRow, prompt, digitTiles);
  shell.board.append(equation);
  const submit = actionButton(t("ยืนยันหลักนี้", "Submit this digit"), submitDigit, "button-primary");
  const next = actionButton(t("สุ่มโจทย์ใหม่", "New round"), newPuzzle, "button-secondary");
  shell.actions.append(submit, next);
  sidePanel(
    shell.sidebar,
    t("กติกา", "How to play"),
    t("บวกจากหลักหน่วย", "Add from the ones place"),
    t("เลือกเลขหลักผลลัพธ์ที่ถูกต้องในแต่ละรอบ รวมตัวทดจากรอบก่อนด้วย", "Choose the correct result digit each turn, including the carry from the previous turn."),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนหลักสูงสุด", "Maximum number of digits"),
    min: 3,
    max: 8,
    onApply: (size) => newPuzzle(size),
  });

  function rowText(digits, activeIndex) {
    return [...digits].map((digit, place) => {
      const token = element("span", `addition-digit${place === activeIndex ? " is-current" : ""}`, String(digit));
      return token;
    });
  }

  function render() {
    const width = Math.max(first.length, second.length, answer.length, 1);
    firstRow.replaceChildren(element("strong", "", "A: "), ...rowText(first, index));
    secondRow.replaceChildren(element("strong", "", "B: "), ...rowText(second, index));
    carryRow.textContent = t(`ตัวทดเข้า: ${carry}`, `Carry in: ${carry}`);
    answerRow.replaceChildren(element("strong", "", `${t("ผลลัพธ์", "Result")}: `), ...Array.from({ length: width }, (_, place) => {
      const digit = answer[place];
      return element("span", "addition-digit", digit === undefined ? "·" : String(digit));
    }));
    const finished = index >= Math.max(first.length, second.length) && carry === 0;
    if (finished) {
      prompt.textContent = t("ครบทุกหลักแล้ว!", "All columns are complete!");
      digitTiles.replaceChildren();
      submit.disabled = true;
      return;
    }
    prompt.textContent = t(`เลือกเลขผลลัพธ์หลักที่ ${index + 1} (เริ่มจากหลักหน่วย)`, `Choose result digit ${index + 1} (starting at the ones place)`);
    digitTiles.replaceChildren(...Array.from({ length: 10 }, (_, digit) => {
      const tile = actionButton(String(digit), () => {
        selectedDigit = digit;
        digitTiles.querySelectorAll("button").forEach((button) => {
          const selected = Number(button.textContent) === digit;
          button.classList.toggle("is-selected", selected);
          button.setAttribute("aria-pressed", String(selected));
        });
        submit.disabled = false;
      }, "choice-tile");
      tile.setAttribute("aria-pressed", String(selectedDigit === digit));
      if (selectedDigit === digit) tile.classList.add("is-selected");
      return tile;
    }));
    submit.disabled = selectedDigit === null;
  }

  function submitDigit() {
    if (selectedDigit === null) return;
    const sum = (first[index] ?? 0) + (second[index] ?? 0) + carry;
    const expected = sum % 10;
    if (selectedDigit !== expected) {
      setStatus(shell, t(`หลักนี้รวมได้ ${sum} ต้องใส่เลข ${expected}`, `This column totals ${sum}; the digit should be ${expected}.`), "error");
      showFeedback(shell, "error", t("ลองรวมตัวเลขของหลักนี้กับตัวทดอีกครั้ง", "Add this column's digits and the incoming carry again."));
      return;
    }
    answer.push(expected);
    carry = Math.floor(sum / 10);
    index += 1;
    selectedDigit = null;
    clearFeedback(shell);
    setStatus(shell, t("ถูกต้อง ไปยังหลักถัดไป", "Correct. Move to the next column."), "success");
    render();
    if (index >= Math.max(first.length, second.length) && carry === 0) {
      showFeedback(shell, "success", t(`คำตอบคือ ${[...answer].reverse().join("")}`, `The sum is ${[...answer].reverse().join("")}.`));
    }
  }

  function newPuzzle(requestedLength) {
    const length = requestedLength ?? randomSize(3, 8);
    const makeNumber = () => Array.from({ length }, (_, place) =>
      place === length - 1 ? randomInteger(1, 9) : randomInteger(0, 9));
    first = makeNumber();
    second = makeNumber();
    index = 0;
    carry = 0;
    answer = [];
    selectedDigit = null;
    clearFeedback(shell);
    setStatus(shell, t("บวกทีละหลัก เริ่มจากด้านซ้ายของลิสต์ (หลักหน่วย)", "Add one column at a time, starting at the left of each list (the ones place)."));
    render();
  }

  setStatus(shell, t("บวกทีละหลัก เริ่มจากหลักหน่วย", "Add one column at a time, starting with the ones place."));
  render();
}
