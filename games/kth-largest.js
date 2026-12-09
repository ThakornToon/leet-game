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
    title: t("หาอันดับที่ k", "Find the kth largest"),
    description: t(
      "เลือกตัวเลขที่มีค่ามากเป็นอันดับ k โดยไม่ต้องเรียงตัวเลขทั้งชุด",
      "Choose the kth largest value without sorting the entire array.",
    ),
  });
  let values = [3, 2, 1, 5, 6, 4];
  let maxItems = 100;
  let rank = 2;
  let selected = null;
  const prompt = element("p", "target-label", "");
  const tiles = element("div", "number-tiles");
  const checkButton = actionButton(t("ตรวจคำตอบ", "Check answer"), checkChoice, "button-primary");
  checkButton.disabled = true;
  shell.board.append(prompt, tiles);
  shell.actions.append(checkButton, actionButton(t("สุ่มชุดตัวเลขและอันดับ", "Randomize numbers & rank"), newPuzzle, "button-secondary"));
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนตัวเลขสูงสุด", "Maximum number count"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxItems = value;
      newPuzzle();
    },
  });
  sidePanel(
    shell.sidebar,
    t("โจทย์", "Challenge"),
    t("เลือกค่าลำดับที่ต้องการ", "Choose the ranked value"),
    t("อันดับนับจากค่ามากไปหาค่าน้อย ตัวเลขที่มากที่สุดคืออันดับ 1", "Rank values from largest to smallest. The largest number is rank 1."),
  );
  const hint = element("section", "module-guide");
  hint.append(
    element("p", "section-label", t("แนวคิด", "Idea")),
    element("h3", "", t("คัดเลือก ไม่ต้องเรียงทั้งหมด", "Select without sorting everything")),
    element("p", "", t("ลองสังเกตค่าที่ควรอยู่เหนือและใต้ตำแหน่ง k ก่อนเลือกคำตอบ", "Compare which values should be above and below rank k before choosing.")),
  );
  shell.sidebar.append(hint);

  function ordinal(value) {
    if (value % 100 >= 11 && value % 100 <= 13) return `${value}th`;
    const suffix = value % 10 === 1 ? "st" : value % 10 === 2 ? "nd" : value % 10 === 3 ? "rd" : "th";
    return `${value}${suffix}`;
  }

  function render() {
    prompt.textContent = t(
      `ค่าที่มากเป็นอันดับ ${rank} จากมากไปน้อย`,
      `Find the ${ordinal(rank)} largest value`,
    );
    tiles.replaceChildren(
      ...values.map((value) => {
        const tile = actionButton(String(value), () => {
          selected = value;
          clearFeedback(shell);
          setStatus(shell, t(`เลือก ${value} แล้ว กดตรวจคำตอบได้เลย`, `${value} selected. Check your answer.`));
          render();
        }, "choice-tile");
        tile.classList.toggle("is-selected", selected === value);
        tile.setAttribute("aria-pressed", String(selected === value));
        return tile;
      }),
    );
    checkButton.disabled = selected === null;
  }

  function checkChoice() {
    if (selected === null) return;
    const expected = [...values].sort((a, b) => b - a)[rank - 1];
    if (selected === expected) {
      setStatus(shell, t(`${selected} อยู่ในอันดับ ${rank} เมื่อเรียงจากมากไปน้อย`, `${selected} is the ${ordinal(rank)} largest value.`), "success");
      showFeedback(shell, "success", t("ถูกต้อง! คุณหา kth largest ได้แล้ว", "Correct! You found the kth largest value."));
    } else {
      setStatus(shell, t(`${selected} ยังไม่ใช่ค่าลำดับที่ ${rank}`, `${selected} is not the ${ordinal(rank)} largest value.`), "error");
      showFeedback(shell, "error", t("ลองเปรียบเทียบกับตัวเลขที่มากกว่าและน้อยกว่าอีกครั้ง", "Compare it with the values above and below it again."));
    }
  }

  function newPuzzle() {
    values = [];
    const length = randomSize(6, maxItems);
    while (values.length < length) {
      const value = randomInteger(-10_000, 10_000);
      if (!values.includes(value)) values.push(value);
    }
    rank = randomInteger(1, values.length);
    selected = null;
    clearFeedback(shell);
    setStatus(shell, t("เลือกตัวเลขที่คุณคิดว่าอยู่ในอันดับนี้", "Choose the value you think has this rank."));
    render();
  }

  setStatus(shell, t("เลือกตัวเลขที่คุณคิดว่าอยู่ในอันดับนี้", "Choose the value you think has this rank."));
  render();
}
