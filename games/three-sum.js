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
    title: t("สามตัวรวมศูนย์", "3Sum"),
    description: t(
      "เลือกการ์ดสามตำแหน่งที่มีผลรวมเป็นศูนย์ ตำแหน่งเดิมเลือกซ้ำไม่ได้",
      "Choose three distinct cards whose values add up to zero.",
    ),
  });

  let values = [-4, -1, 0, 1, 2, 5, 7];
  let maxValues = 20;
  let maxMagnitude = 100;
  let selected = [];

  const cards = element("div", "number-tiles");
  const count = element("p", "module-side-description");
  const check = actionButton(t("ตรวจสามใบนี้", "Check these three"), checkSelection, "button-primary");
  check.disabled = true;
  shell.board.append(cards, count);
  shell.actions.append(
    check,
    actionButton(t("สุ่มชุดใหม่", "New numbers"), newRound, "button-secondary"),
  );

  sidePanel(
    shell.sidebar,
    t("เป้าหมาย", "Goal"),
    t("ผลรวมต้องเป็น 0", "The sum must be 0"),
    t("เลือกการ์ดสามใบ ค่าซ้ำกันได้ถ้าเป็นคนละตำแหน่ง", "Choose three cards. Values may repeat when they come from different positions."),
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนตัวเลขสูงสุด", "Maximum number of values"),
    min: 6,
    max: 40,
    initial: 20,
    onApply: (value) => {
      maxValues = value;
      newRound();
    },
  });

  randomSizeLimitControl(shell.sidebar, {
    label: t("ค่าสัมบูรณ์สูงสุด", "Maximum absolute value"),
    min: 1,
    max: 10000,
    initial: 100,
    onApply: (value) => {
      maxMagnitude = value;
      newRound();
    },
  });

  function render() {
    cards.replaceChildren(
      ...values.map((value, index) => {
        const button = actionButton(String(value), () => toggle(index), "choice-tile");
        button.classList.toggle("is-selected", selected.includes(index));
        button.setAttribute("aria-pressed", String(selected.includes(index)));
        button.setAttribute(
          "aria-label",
          t(`ค่า ${value} ตำแหน่ง ${index + 1}`, `Value ${value}, position ${index + 1}`),
        );
        return button;
      }),
    );
    count.textContent = t(
      `${values.length} การ์ด · เลือกแล้ว ${selected.length}/3`,
      `${values.length} cards · ${selected.length}/3 selected`,
    );
    check.disabled = selected.length !== 3;
  }

  function toggle(index) {
    selected = selected.includes(index)
      ? selected.filter((item) => item !== index)
      : selected.length < 3
        ? [...selected, index]
        : [...selected.slice(1), index];
    clearFeedback(shell);
    setStatus(shell, t(`เลือกแล้ว ${selected.length} จาก 3 ใบ`, `${selected.length} of 3 cards selected.`));
    render();
  }

  function checkSelection() {
    const sum = selected.reduce((total, index) => total + values[index], 0);
    if (sum === 0) {
      setStatus(shell, t("ถูกต้อง: ผลรวมเป็น 0", "Correct: the sum is 0."), "success");
      showFeedback(shell, "success", selected.map((index) => values[index]).join(" + ") + " = 0");
    } else {
      setStatus(shell, t(`ผลรวมของชุดนี้คือ ${sum}`, `These cards add up to ${sum}.`), "error");
      showFeedback(
        shell,
        "error",
        t("ลองสลับการ์ดหนึ่งใบแล้วตรวจอีกครั้ง", "Swap one card and try again."),
      );
    }
  }

  function newRound() {
    const count = randomSize(6, maxValues);
    values = Array.from({ length: count }, () => randomInteger(-maxMagnitude, maxMagnitude));

    const a = randomInteger(-maxMagnitude, maxMagnitude);
    let b = randomInteger(-maxMagnitude, maxMagnitude);
    let c = -(a + b);
    while (c < -maxMagnitude || c > maxMagnitude) {
      b = randomInteger(-maxMagnitude, maxMagnitude);
      c = -(a + b);
    }
    values.splice(0, 3, a, b, c);
    shuffle(values);
    selected = [];
    clearFeedback(shell);
    setStatus(shell, t("เลือกสามใบที่รวมกันได้ศูนย์", "Find three cards that sum to zero."));
    render();
  }

  function shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swapWith = Math.floor(Math.random() * (index + 1));
      [items[index], items[swapWith]] = [items[swapWith], items[index]];
    }
    return items;
  }

  render();
}