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
    title: t("เรียงสามสี", "Sort Colors"),
    description: t(
      "เรียงการ์ดตามค่า 0, 1, 2: สีแดงมาก่อนสีขาว แล้วตามด้วยสีน้ำเงิน",
      "Sort by value: 0 is red, 1 is white, and 2 is blue.",
    ),
  });

  let values = [2, 0, 2, 1, 1, 0];
  let selected = null;
  let swaps = 0;
  let maxValues = 24;

  const legend = element("div", "sort-colors-legend");
  const colorNames = [t("แดง", "red"), t("ขาว", "white"), t("น้ำเงิน", "blue")];
  colorNames.forEach((name, value) => {
    legend.append(
      element(
        "span",
        "sort-color-key",
        `${value} · ${t(`กลุ่มที่ ${value + 1}`, `group ${value + 1}`)} · ${["🔴", "⚪", "🔵"][value]} ${name}`,
      ),
    );
  });

  const board = element("div", "number-tiles sort-colors-board");
  const count = element("p", "module-side-description");
  shell.board.append(legend, board, count);
  shell.actions.append(
    actionButton(t("ตรวจลำดับ", "Check order"), check, "button-primary"),
    actionButton(t("สุ่มไพ่ใหม่", "New cards"), newRound, "button-secondary"),
  );

  sidePanel(
    shell.sidebar,
    t("การสลับ", "Swapping"),
    t("เลือกสองใบเพื่อสลับ", "Select two cards to swap"),
    t("เรียงกลุ่มสีแดง (0) → สีขาว (1) → สีน้ำเงิน (2)", "Sort red (0) → white (1) → blue (2)."),
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนการ์ดสูงสุด", "Maximum number of cards"),
    min: 6,
    max: 40,
    initial: 24,
    onApply: (value) => {
      maxValues = value;
      newRound();
    },
  });

  function render() {
    board.replaceChildren(
      ...values.map((value, index) => {
        const tile = actionButton("", () => choose(index), "choice-tile sort-color-tile");
        tile.append(
          element("span", "sort-color-emoji", ["🔴", "⚪", "🔵"][value]),
          element("span", "sort-color-value", String(value)),
        );
        tile.classList.toggle("is-selected", selected === index);
        tile.setAttribute(
          "aria-label",
          t(
            `ค่า ${value} สี${colorNames[value]}, กลุ่มที่ ${value + 1}, ตำแหน่ง ${index + 1}`,
            `Value ${value}, ${colorNames[value]}, group ${value + 1}, position ${index + 1}`,
          ),
        );
        return tile;
      }),
    );
    count.textContent = t(
      `${values.length} การ์ด · สลับแล้ว ${swaps} ครั้ง`,
      `${values.length} cards · ${swaps} swaps`,
    );
  }

  function choose(index) {
    if (selected === null) {
      selected = index;
    } else {
      [values[selected], values[index]] = [values[index], values[selected]];
      if (selected !== index) swaps += 1;
      selected = null;
      clearFeedback(shell);
      setStatus(shell, t("สลับการ์ดแล้ว", "Cards swapped."));
    }
    render();
  }

  function check() {
    if (values.every((value, index) => index === 0 || values[index - 1] <= value)) {
      setStatus(shell, t("สีเรียงถูกต้องแล้ว!", "Colors are sorted!"), "success");
      showFeedback(shell, "success", t(`ใช้ ${swaps} ครั้งในการสลับ`, `${swaps} swaps used`));
    } else {
      setStatus(shell, t("ยังมีสีที่อยู่ผิดกลุ่ม", "Some colors are still out of order."), "error");
      showFeedback(
        shell,
        "error",
        t("วางเลข 0 ไว้ก่อน ตามด้วย 1 และ 2", "Place all 0s first, then 1s, then 2s."),
      );
    }
  }

  function newRound() {
    const length = randomSize(6, maxValues);
    values = Array.from({ length: length - 3 }, () => randomInteger(0, 2));
    values.push(0, 1, 2);
    shuffle(values);
    selected = null;
    swaps = 0;
    clearFeedback(shell);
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