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
    title: t("จัดสำรับไพ่", "Arrange the deck"),
    description: t(
      "จัดไพ่ลงสำรับ จากนั้นเปิดใบบนสุดและย้ายใบบนสุดถัดไปไปท้ายสำรับ เป้าหมายคือเปิดไพ่จากน้อยไปมาก",
      "Arrange the deck, then reveal the top card and move the next top card to the bottom. Reveal the cards in increasing order.",
    ),
  });
  let cards = [17, 4, 29, 11, 23, 8];
  let totalCards = cards.length;
  let deck = [];
  let maxCards = 99;
  let revealed = [];
  let remaining = [];
  let phase = "arrange";
  let walkthroughStep = 0;
  const hand = element("div", "number-tiles");
  const deckView = element("div", "number-tiles");
  const revealedView = element("div", "number-tiles");
  const walkthrough = element("section", "module-guide reveal-walkthrough");
  const walkthroughHeading = element("h3", "", t("วิธีคิดทีละขั้น", "Solution walkthrough"));
  const walkthroughText = element("p");
  const walkthroughTarget = element("div", "number-tiles");
  const walkthroughDeck = element("div", "number-tiles");
  const walkthroughRevealed = element("div", "number-tiles");
  walkthrough.append(
    walkthroughHeading,
    walkthroughText,
    element("p", "lane-label", t("ไพ่เรียงจากน้อยไปมาก", "Cards sorted in increasing order")),
    walkthroughTarget,
    element("p", "lane-label", t("คิวตำแหน่ง · หัวคิวอยู่ซ้าย", "Index queue · front is on the left")),
    walkthroughDeck,
    element("p", "lane-label", t("สำรับผลลัพธ์ · ช่องที่เติมแล้ว", "Result deck · filled positions")),
    walkthroughRevealed,
  );
  const checkButton = actionButton(t("ตรวจลำดับที่เปิด", "Check revealed order"), checkAnswer, "button-primary");
  shell.board.append(walkthrough);
  shell.actions.append(
    actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline"),
    actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary"),
    actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToResult, "button-outline"),
    actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline"),
    actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline"),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนไพ่สูงสุด", "Maximum number of cards"),
    min: 6,
    max: 99,
    onApply: (value) => {
      maxCards = value;
      newRound();
    },
  });
  const panel = sidePanel(
    shell.sidebar,
    t("จัดลำดับ", "Arrange the order"),
    t("สร้างสำรับที่เปิดเรียง", "Build a deck that reveals in order"),
    t("เลือกไพ่ทีละใบเพื่อวางท้ายสำรับ เมื่อจัดครบแล้วจึงจำลองการเปิดไพ่", "Select cards one by one to build the deck. Once all are placed, simulate revealing them."),
  );
  const counter = element("span", "stat-chip");
  panel.append(counter);
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("การเปิดไพ่", "Reveal rule")),
    element("h3", "", t("เปิด แล้วหมุนสำรับ", "Reveal, then rotate")),
    element("p", "", t("หลังเปิดใบบนสุด ให้ย้ายใบบนสุดถัดไปไปไว้ท้ายสำรับ ก่อนเปิดใบทัดไป", "After revealing the top card, move the next top card to the bottom before continuing.")),
  );
  shell.sidebar.append(guide);

  function render() {
    hand.replaceChildren(...cards.map((value) => actionButton(String(value), () => placeCard(value), "choice-tile")));
    counter.replaceChildren(
      document.createTextNode(t("จัดแล้ว", "Placed")),
      element("strong", "", `${deck.length}/${totalCards}`),
      document.createTextNode(t(" · เปิดแล้ว", " · revealed")),
      element("strong", "", String(revealed.length)),
    );
    shell.actions.children[0].disabled = walkthroughStep === 0;
    shell.actions.children[1].disabled = false;
    checkButton.disabled = phase !== "done";
    const sorted = [...cards, ...deck].sort((a, b) => a - b);
    const solution = buildSolution(sorted);
    const step = solution[Math.min(walkthroughStep, solution.length - 1)];
    walkthroughText.textContent = step?.text || "";
    walkthroughTarget.replaceChildren(...(step?.sorted || []).map((value, index) => element("span", `choice-tile${index === step?.cardIndex ? " is-current" : " is-selected"}`, String(value))));
    walkthroughDeck.replaceChildren(...(step?.queue || []).map((value, index) => element("span", `choice-tile${index === 0 ? " is-current" : ""}`, `${index === 0 ? "↑ " : ""}${value}`)));
    walkthroughRevealed.replaceChildren(...(step?.result || []).map((value, index) => element("span", `choice-tile${value == null ? "" : " is-selected"}`, value == null ? "·" : String(value))));
    shell.actions.children[0].disabled = walkthroughStep === 0;
    shell.actions.children[1].disabled = walkthroughStep >= solution.length - 1;
    shell.actions.children[2].disabled = walkthroughStep >= solution.length - 1;
  }

  function buildSolution(sorted) {
    const n = sorted.length;
    const q = Array.from({ length: n }, (_, index) => index);
    const result = Array(n).fill(null);
    const steps = [{ text: t(`ขั้น 1: เรียงไพ่จากน้อยไปมาก แล้วเตรียมคิวตำแหน่ง 0 ถึง ${n - 1}`, `Step 1: Sort the cards, then prepare the index queue from 0 to ${n - 1}.`), sorted: [...sorted], cardIndex: -1, queue: [...q], result: [...result] }];
    sorted.forEach((card, cardIndex) => {
      const position = q.shift();
      result[position] = card;
      const rotated = q.length ? q.shift() : null;
      if (rotated !== null) q.push(rotated);
      steps.push({ text: t(`ขั้น ${steps.length + 1}: วางไพ่ ${card} ที่ช่อง ${position}${rotated === null ? " คิวหมดพอดี" : ` จากนั้นย้าย index ${rotated} ไปท้ายคิว`}`, `Step ${steps.length + 1}: Place card ${card} in slot ${position}${rotated === null ? "; the queue is now empty" : `, then move index ${rotated} to the queue back`}.`), sorted: [...sorted], cardIndex, queue: [...q], result: [...result] });
    });
    return steps;
  }
  function nextStep() {
    const lastStep = buildSolution([...cards, ...deck].sort((a, b) => a - b)).length - 1;
    walkthroughStep = Math.min(walkthroughStep + 1, lastStep);
    render();
  }
  function previousStep() { walkthroughStep = Math.max(0, walkthroughStep - 1); render(); }
  function jumpToResult() {
    walkthroughStep = buildSolution([...cards, ...deck].sort((a, b) => a - b)).length - 1;
    render();
  }
  function restart() { walkthroughStep = 0; newRoundSame(); }
  function newRoundSame() { cards = [...cards, ...deck]; deck = []; revealed = []; remaining = []; phase = "arrange"; render(); }

  function placeCard(value) {
    if (phase !== "arrange") return;
    deck.push(value);
    cards = cards.filter((card) => card !== value);
    if (!cards.length) {
      phase = "reveal";
      remaining = [...deck];
      setStatus(shell, t("จัดสำรับครบแล้ว เริ่มเปิดไพ่ทีละใบ", "Deck complete. Start revealing cards one at a time."));
    } else {
      clearFeedback(shell);
      setStatus(shell, t(`วางไพ่ ${value} แล้ว เลือกไพ่ใบถัดไป`, `Placed ${value}. Choose the next card.`));
    }
    render();
  }

  function undoPlacement() {
    if (
      (phase !== "arrange" && !(phase === "reveal" && revealed.length === 0)) ||
      !deck.length
    ) return;
    phase = "arrange";
    cards.push(deck.pop());
    clearFeedback(shell);
    setStatus(shell, t("นำไพ่ใบล่าสุดกลับเข้ามือแล้ว", "Returned the last placed card to your hand."));
    render();
  }

  function revealNext() {
    if (phase !== "reveal" || !remaining.length) return;
    revealed.push(remaining.shift());
    if (remaining.length > 0) remaining.push(remaining.shift());
    if (!remaining.length) {
      phase = "done";
      setStatus(shell, t("เปิดครบทุกใบแล้ว ส่งคำตอบเพื่อตรวจลำดับ", "All cards revealed. Submit to check the order."));
    } else {
      clearFeedback(shell);
      setStatus(shell, t(`เปิดได้ ${revealed[revealed.length - 1]} แล้ว`, `Revealed ${revealed[revealed.length - 1]}.`));
    }
    render();
  }

  function checkAnswer() {
    if (phase !== "done") return;
    const expected = [...deck].sort((a, b) => a - b);
    if (revealed.every((value, index) => value === expected[index])) {
      setStatus(shell, t("ถูกต้อง เปิดไพ่จากน้อยไปมากได้ครบ", "Correct! The cards were revealed in increasing order."), "success");
      showFeedback(shell, "success", t("จัดสำรับได้สำเร็จ", "You arranged the deck successfully."));
    } else {
      setStatus(shell, t("ลำดับที่เปิดยังไม่เรียงจากน้อยไปมาก", "The revealed order is not increasing."), "error");
      showFeedback(shell, "error", t(`ลำดับที่ถูกต้องคือ ${expected.join(" → ")}`, `The correct order is ${expected.join(" → ")}.`));
    }
  }

  function newRound() {
    const count = randomSize(6, maxCards);
    totalCards = count;
    const unique = new Set();
    while (unique.size < count) unique.add(randomInteger(1, 99));
    cards = [...unique];
    for (let index = cards.length - 1; index > 0; index -= 1) {
      const swapIndex = randomInteger(0, index);
      [cards[index], cards[swapIndex]] = [cards[swapIndex], cards[index]];
    }
    deck = [];
    revealed = [];
    remaining = [];
    phase = "arrange";
    walkthroughStep = 0;
    clearFeedback(shell);
    setStatus(shell, t("เลือกไพ่เพื่อสร้างสำรับ แล้วลองเปิดตามกติกา", "Choose cards to build a deck, then reveal them using the rule."));
    render();
  }

  setStatus(shell, t("เลือกไพ่ใบแรกเพื่อวางท้ายสำรับ", "Choose the first card to place at the bottom of the deck."));
  render();
}
