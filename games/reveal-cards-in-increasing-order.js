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
  const hand = element("div", "number-tiles");
  const deckView = element("div", "number-tiles");
  const revealedView = element("div", "number-tiles");
  const checkButton = actionButton(t("ตรวจลำดับที่เปิด", "Check revealed order"), checkAnswer, "button-primary");
  shell.board.append(
    element("p", "lane-label", t("ไพ่ในมือ · เลือกเพื่อวางท้ายสำรับ", "Cards in hand · choose one to place at the deck bottom")),
    hand,
    element("p", "lane-label", t("สำรับ · บนสุดอยู่ซ้าย", "Deck · top is on the left")),
    deckView,
    element("p", "lane-label", t("ไพ่ที่เปิดแล้ว", "Revealed cards")),
    revealedView,
  );
  shell.actions.append(
    actionButton(t("เปิดไพ่ / ย้ายใบบนสุด", "Reveal / move top card"), revealNext, "button-primary"),
    actionButton(t("ย้อนการจัดหนึ่งใบ", "Undo last placement"), undoPlacement, "button-outline"),
    actionButton(t("สุ่มสำรับใหม่", "Randomize deck"), newRound, "button-secondary"),
    checkButton,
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
    const displayedDeck = phase === "arrange" ? deck : remaining;
    deckView.replaceChildren(...(displayedDeck.length
      ? displayedDeck.map((value, index) => element("span", "choice-tile", `${index === 0 ? "↑ " : ""}${value}`))
      : [element("span", "lane-empty", t("ยังไม่มีไพ่ในสำรับ", "The deck is empty"))]));
    revealedView.replaceChildren(...(revealed.length
      ? revealed.map((value) => element("span", "choice-tile is-selected", String(value)))
      : [element("span", "lane-empty", t("ยังไม่มีไพ่ที่เปิด", "No cards revealed yet"))]));
    counter.replaceChildren(
      document.createTextNode(t("จัดแล้ว", "Placed")),
      element("strong", "", `${deck.length}/${totalCards}`),
      document.createTextNode(t(" · เปิดแล้ว", " · revealed")),
      element("strong", "", String(revealed.length)),
    );
    hand.querySelectorAll("button").forEach((button) => {
      button.disabled = phase !== "arrange";
    });
    shell.actions.children[0].disabled = phase !== "reveal" || remaining.length === 0;
    shell.actions.children[1].disabled =
      (phase !== "arrange" && !(phase === "reveal" && revealed.length === 0)) ||
      deck.length === 0;
    checkButton.disabled = phase !== "done";
  }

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
    clearFeedback(shell);
    setStatus(shell, t("เลือกไพ่เพื่อสร้างสำรับ แล้วลองเปิดตามกติกา", "Choose cards to build a deck, then reveal them using the rule."));
    render();
  }

  setStatus(shell, t("เลือกไพ่ใบแรกเพื่อวางท้ายสำรับ", "Choose the first card to place at the bottom of the deck."));
  render();
}
