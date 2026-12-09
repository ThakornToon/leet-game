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
    title: t("จับคู่ให้ได้เป้า", "Find the pair"),
    description: t(
      "เลือกตัวเลขสองตัวในแถวให้ผลรวมเท่ากับเป้าหมาย แต่ละตำแหน่งเลือกได้ครั้งเดียว",
      "Choose two numbers that add up to the target. Each position can be used only once.",
    ),
  });
  let numbers = [2, 7, 11, 15];
  let target = 9;
  let maxItems = 100;
  let selection = [];
  const targetLabel = element("p", "target-label", "");
  const tiles = element("div", "number-tiles sum-tiles");
  const checkButton = actionButton(t("ตรวจคำตอบ", "Check answer"), checkSelection, "button-primary");
  checkButton.disabled = true;
  shell.board.append(targetLabel, tiles);
  shell.actions.append(checkButton, actionButton(t("สุ่มตัวเลขและเริ่ม", "Randomize numbers & start"), newPuzzle, "button-secondary"));

  sidePanel(
    shell.sidebar,
    t("เป้าหมาย", "The goal"),
    t("หาเลขสองตำแหน่ง", "Find two positions"),
    t(
      "เลือกการ์ดสองใบแล้วตรวจว่าผลรวมเท่ากับเป้าหมายหรือไม่ ตำแหน่งของการ์ดสำคัญกว่าค่าตัวเลข",
      "Choose two cards and check whether their sum equals the target. Card positions matter, even when values repeat.",
    ),
  );
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("กติกา", "Rules")),
    element("h3", "", t("อย่าเลือกการ์ดใบเดิมซ้ำ", "Do not reuse a card")),
    element("p", "", t("เลขแต่ละใบแทน index หนึ่งตำแหน่ง การ์ดคนละใบอาจมีค่าเท่ากันได้", "Each card represents one array index. Different cards may have the same value.")),
  );
  shell.sidebar.append(guide);
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนตัวเลขสูงสุด", "Maximum number count"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxItems = value;
      newPuzzle();
    },
  });

  function render() {
    targetLabel.replaceChildren(
      element("span", "", t("เป้าหมาย", "Target")),
      element("strong", "", String(target)),
    );
    tiles.replaceChildren(
      ...numbers.map((value, index) => {
        const tile = actionButton(String(value), () => toggle(index), "choice-tile");
        tile.classList.toggle("is-selected", selection.includes(index));
        tile.setAttribute("aria-pressed", String(selection.includes(index)));
        tile.setAttribute("aria-label", t(`เลข ${value}, ใบที่ ${index + 1}`, `Number ${value}, card ${index + 1}`));
        return tile;
      }),
    );
    checkButton.disabled = selection.length !== 2;
  }

  function toggle(index) {
    selection = selection.includes(index)
      ? selection.filter((selected) => selected !== index)
      : selection.length < 2
        ? [...selection, index]
        : [selection[1], index];
    clearFeedback(shell);
    setStatus(shell, selection.length === 2 ? t("ได้สองใบแล้ว ตรวจผลรวมได้เลย", "Two cards selected. Check their sum.") : t("เลือกการ์ดให้ครบสองใบ", "Select two cards."));
    render();
  }

  function checkSelection() {
    if (selection.length !== 2) return;
    const sum = numbers[selection[0]] + numbers[selection[1]];
    if (sum === target) {
      const chosen = selection.map((index) => numbers[index]);
      setStatus(shell, `${chosen[0]} + ${chosen[1]} = ${target}`, "success");
      showFeedback(shell, "success", t("ถูกต้อง! พบคู่ตัวเลขที่รวมกันได้เท่ากับเป้าหมาย", "Correct! These two numbers add up to the target."));
    } else {
      setStatus(shell, t(`${sum} ยังไม่เท่ากับ ${target} ลองเลือกคู่อื่น`, `${sum} is not ${target}. Try another pair.`), "error");
      showFeedback(shell, "error", t(`ผลรวมของคู่นี้คือ ${sum}`, `This pair adds up to ${sum}.`));
    }
  }

  function newPuzzle() {
    const first = randomInteger(-500_000_000, 500_000_000);
    let second = randomInteger(-500_000_000, 500_000_000);
    while (second === first) {
      second = randomInteger(-500_000_000, 500_000_000);
    }
    target = first + second;
    numbers = [first, second];
    const length = randomSize(6, maxItems);
    while (numbers.length < length) {
      const candidate = randomInteger(-1_000_000_000, 1_000_000_000);
      if (numbers.some((value) => value + candidate === target)) continue;
      numbers.push(candidate);
    }
    for (let index = numbers.length - 1; index > 0; index -= 1) {
      const swapIndex = randomInteger(0, index);
      [numbers[index], numbers[swapIndex]] = [numbers[swapIndex], numbers[index]];
    }
    selection = [];
    clearFeedback(shell);
    setStatus(shell, t("เลือกการ์ดสองใบที่รวมกันได้ตามเป้า", "Choose two cards that add up to the target."));
    render();
  }

  setStatus(shell, t("เลือกการ์ดสองใบที่รวมกันได้ตามเป้า", "Choose two cards that add up to the target."));
  render();
}
