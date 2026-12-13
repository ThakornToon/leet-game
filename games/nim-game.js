import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const MIN_PILE_SIZE = 4;
const MAX_PILE_SIZE = 40;
const MAX_TAKE = 3;

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Nim Game — วางแผนหยิบหิน", "Nim Game — plan each move"),
    description: t(
      "ผู้เล่นผลัดกันหยิบหิน 1–3 ก้อน คนที่หยิบก้อนสุดท้ายชนะ ลองดูว่าการเหลือหินเป็นกลุ่มละ 4 ช่วยวางแผนอย่างไร",
      "Players take 1–3 stones in turn; whoever takes the last stone wins. See how leaving multiples of four guides the strategy.",
    ),
  });

  let startingStones = 10;
  let pile = startingStones;
  let minimumPile = 8;
  let maximumPile = 20;
  let turn = 1;
  let winner = 0;
  let moves = [];

  const count = element("strong", "nim-pile-count");
  const pileGroups = element("div", "nim-pile-groups");
  const pileSummary = element("p", "nim-pile-summary");
  const turnStatus = element("p", "nim-turn-status");
  const strategyNote = element("p", "nim-strategy-note");
  const lastMove = element("p", "nim-last-move");
  const pileView = element("section", "nim-pile-view");
  pileView.append(count, pileGroups, pileSummary, turnStatus, strategyNote, lastMove);
  const moveChoices = element("div", "nim-move-choices");
  const historyTitle = element("h3", "", t("บันทึกการหยิบ","Move history"));
  const history = element("ol", "nim-history");
  const historySection = element("section", "nim-history-panel");
  historySection.append(historyTitle, history);
  shell.board.append(pileView, moveChoices, historySection);

  const opponentButton = actionButton(t("ให้คู่แข่งหยิบ","Let opponent move"), playOpponent, "button-secondary");
  const restartButton = actionButton(t("เริ่มเกมนี้ใหม่","Restart this game"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มจำนวนหินใหม่","New random pile"), randomizePile, "button-secondary");
  shell.actions.append(opponentButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("กลยุทธ์ชนะ","Winning strategy"),
    t("เหลือเป็นจำนวนเท่าของ 4","Leave a multiple of four"),
    t(
      "ถ้าจำนวนหินหาร 4 ไม่ลงตัว ให้หยิบเศษที่เหลือเมื่อหาร 4 เพื่อส่งจำนวนเท่าของ 4 ให้อีกฝ่าย จากนั้นถ้าอีกฝ่ายหยิบ x ก้อน ให้หยิบ 4 − x ก้อนตอบ",
      "If the pile is not divisible by 4, take its remainder to leave a multiple of 4. After the opponent takes x stones, take 4 − x in reply.",
    ),
  );
  const guide = element("section", "module-guide");
  guide.append(
    element("p", "section-label", t("วิธีเล่น","How to play")),
    element("h3", "", t("คิดเป็นรอบละ 4 ก้อน","Think in groups of four")),
    element("p", "", t(
      "เลือกหยิบ 1–3 ก้อน แล้วกดปุ่มคู่แข่งเพื่อดูการตอบโต้ ถ้าหยิบได้ก้อนสุดท้ายจะชนะทันที",
      "Choose 1–3 stones, then let the opponent respond. Taking the last stone wins immediately.",
    )),
  );
  shell.sidebar.append(guide);

  const randomization = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม","Randomization"),
    t("ช่วงจำนวนหินเริ่มต้น","Starting pile range"),
  );
  const minimumField = labelledInput(t(`จำนวนน้อยสุด (${MIN_PILE_SIZE}–${MAX_PILE_SIZE})`,`Minimum pile size (${MIN_PILE_SIZE}–${MAX_PILE_SIZE})`), {
    type: "number", value: minimumPile, min: MIN_PILE_SIZE, max: MAX_PILE_SIZE, step: 1,
  });
  const maximumField = labelledInput(t(`จำนวนมากสุด (${MIN_PILE_SIZE}–${MAX_PILE_SIZE})`,`Maximum pile size (${MIN_PILE_SIZE}–${MAX_PILE_SIZE})`), {
    type: "number", value: maximumPile, min: MIN_PILE_SIZE, max: MAX_PILE_SIZE, step: 1,
  });
  const randomHint = element(
    "p",
    "module-side-description setting-range",
    t("สุ่มจำนวนหินเริ่มต้นในช่วงที่เลือก โดยกติกาการหยิบยังคงเป็น 1–3 ก้อน","Randomizes the starting pile in this range; the move rule stays at 1–3 stones."),
  );
  const applySettings = actionButton(t("ใช้ช่วงและสุ่มเกม","Apply range and randomize"), applyRandomSettings, "button-outline");
  randomization.append(minimumField.label, maximumField.label, randomHint, applySettings);
  minimumField.input.addEventListener("input", () => minimumField.input.setCustomValidity(""));
  maximumField.input.addEventListener("input", () => maximumField.input.setCustomValidity(""));

  function renderPile() {
    pileGroups.replaceChildren();
    count.textContent = String(pile);
    if (pile === 0) {
      pileGroups.append(element("p", "nim-empty-pile", t("ไม่มีหินเหลือ","No stones remain")));
    }
    for (let groupStart = 0; groupStart < pile; groupStart += 4) {
      const size = Math.min(4, pile - groupStart);
      const group = element("div", `nim-stone-group${size < 4 ? " is-remainder" : ""}`);
      for (let i = 0; i < size; i += 1) group.append(element("span", "nim-stone", "●"));
      pileGroups.append(group);
    }
    const groupsOfFour = Math.floor(pile / 4);
    const remainder = pile % 4;
    pileSummary.textContent = t(
      `${pile} ก้อน = ${groupsOfFour} กลุ่ม กลุ่มละ 4${remainder ? ` + เศษ ${remainder}` : ""}`,
      `${pile} stones = ${groupsOfFour} group${groupsOfFour === 1 ? "" : "s"} of 4${remainder ? ` + remainder ${remainder}` : ""}`,
    );

    turnStatus.textContent = winner
      ? t(winner === 1 ? "คุณชนะ! หยิบก้อนสุดท้ายได้แล้ว" : "คู่แข่งชนะ หยิบก้อนสุดท้ายได้แล้ว", winner === 1 ? "You win! You took the last stone." : "Opponent wins; they took the last stone.")
      : t(turn === 1 ? "ตาคุณ — เลือกหยิบ 1–3 ก้อน" : "ตาคู่แข่ง — กดให้คู่แข่งหยิบ", turn === 1 ? "Your turn — choose 1–3 stones." : "Opponent's turn — let them move.");

    if (winner) {
      strategyNote.textContent = t(
        `เริ่มจาก ${startingStones} ก้อน · ${startingStones % 4 === 0 ? "เป็นจำนวนเท่าของ 4 จึงไม่มีทางชนะด้วยการเล่นที่ดีที่สุด" : `กลยุทธ์แรกคือหยิบ ${startingStones % 4} ก้อน`}`,
        `Started with ${startingStones} stones · ${startingStones % 4 === 0 ? "a multiple of 4, so the first player cannot force a win" : `the winning first move was to take ${startingStones % 4}`}`,
      );
    } else if (turn === 1) {
      const recommended = pile % 4;
      strategyNote.textContent = recommended
        ? t(`แนะนำ: หยิบ ${recommended} ก้อน เพื่อเหลือ ${pile - recommended} ซึ่งหาร 4 ลงตัว`, `Suggested move: take ${recommended} to leave ${pile - recommended}, a multiple of 4.`)
        : t("เป็นจำนวนเท่าของ 4 — ไม่มีวิธีหยิบที่รับประกันชนะ หากคู่แข่งเล่นดีที่สุด", "This is a multiple of 4 — no move guarantees a win against perfect play.");
    } else {
      const response = pile % 4 || 1;
      strategyNote.textContent = t(
        `คู่แข่งจะหยิบ ${response} ก้อน${pile % 4 ? ` เพื่อเหลือ ${pile - response} ซึ่งหาร 4 ลงตัว` : ""}`,
        `The opponent will take ${response}${pile % 4 ? ` to leave ${pile - response}, a multiple of 4` : ""}.`,
      );
    }

    moveChoices.replaceChildren();
    for (let amount = 1; amount <= MAX_TAKE; amount += 1) {
      const button = actionButton(
        t(`หยิบ ${amount} ก้อน`, `Take ${amount}`),
        () => takeStones(1, amount),
        `button-outline nim-move${pile % 4 === amount && turn === 1 ? " is-recommended" : ""}`,
      );
      button.disabled = Boolean(winner) || turn !== 1 || amount > pile;
      moveChoices.append(button);
    }
    opponentButton.disabled = Boolean(winner) || turn !== 2;
    history.replaceChildren();
    if (moves.length === 0) history.append(element("li", "nim-history-empty", t("ยังไม่มีใครหยิบหิน","No moves yet")));
    for (const move of moves) history.append(element(
      "li",
      "nim-history-item",
      t(
        `${move.player === 1 ? "คุณ" : "คู่แข่ง"} หยิบ ${move.amount} ก้อน · เหลือ ${move.remaining}`,
        `${move.player === 1 ? "You" : "Opponent"} took ${move.amount} · ${move.remaining} remain`,
      ),
    ));
  }

  function takeStones(player, amount) {
    pile -= amount;
    moves.push({ player, amount, remaining: pile });
    if (pile === 0) winner = player;
    else turn = player === 1 ? 2 : 1;
    lastMove.textContent = t(
      `${player === 1 ? "คุณ" : "คู่แข่ง"}หยิบ ${amount} ก้อน`,
      `${player === 1 ? "You" : "Opponent"} took ${amount} stone${amount === 1 ? "" : "s"}.`,
    );
    clearFeedback(shell);
    renderPile();
    if (winner) {
      const message = winner === 1 ? t("คุณหยิบก้อนสุดท้าย ชนะแล้ว!","You took the last stone and won!") : t("คู่แข่งหยิบก้อนสุดท้าย คุณแพ้เกมนี้","The opponent took the last stone. You lost this game.");
      setStatus(shell, message, winner === 1 ? "success" : "error");
      showFeedback(shell, winner === 1 ? "success" : "error", message);
    } else {
      setStatus(shell, t(`เหลือ ${pile} ก้อน`, `${pile} stones remain.`));
    }
  }

  function playOpponent() {
    if (turn !== 2 || winner) return;
    const amount = pile % 4 || 1;
    takeStones(2, Math.min(amount, pile));
  }

  function restart() {
    startGame(startingStones);
  }

  function randomizePile() {
    startGame(randomInteger(minimumPile, maximumPile));
  }

  function startGame(stones) {
    startingStones = stones;
    pile = stones;
    turn = 1;
    winner = 0;
    moves = [];
    lastMove.textContent = "";
    clearFeedback(shell);
    setStatus(shell, t("เริ่มเกมใหม่ เลือกจำนวนหินที่จะหยิบ","New game started. Choose how many stones to take."));
    renderPile();
  }

  function applyRandomSettings() {
    const minimum = minimumField.input.valueAsNumber;
    const maximum = maximumField.input.valueAsNumber;
    const validMinimum = Number.isInteger(minimum) && minimum >= MIN_PILE_SIZE && minimum <= MAX_PILE_SIZE;
    const validMaximum = Number.isInteger(maximum) && maximum >= MIN_PILE_SIZE && maximum <= MAX_PILE_SIZE;
    minimumField.input.setCustomValidity(validMinimum && minimum <= maximum ? "" : t(
      `ใส่จำนวน ${MIN_PILE_SIZE}–${MAX_PILE_SIZE} และต้องไม่มากกว่าค่าสูงสุด`,
      `Enter ${MIN_PILE_SIZE}–${MAX_PILE_SIZE}, no greater than the maximum.`,
    ));
    maximumField.input.setCustomValidity(validMaximum && maximum >= minimum ? "" : t(
      `ใส่จำนวน ${MIN_PILE_SIZE}–${MAX_PILE_SIZE} และต้องไม่น้อยกว่าค่าต่ำสุด`,
      `Enter ${MIN_PILE_SIZE}–${MAX_PILE_SIZE}, no less than the minimum.`,
    ));
    const minimumValid = minimumField.input.reportValidity();
    const maximumValid = maximumField.input.reportValidity();
    if (!minimumValid || !maximumValid) return;
    minimumPile = minimum;
    maximumPile = maximum;
    randomizePile();
  }

  renderPile();
  setStatus(shell, t("เลือกหยิบหิน 1–3 ก้อน แล้วดูว่าคู่แข่งตอบโต้อย่างไร","Take 1–3 stones, then see how the opponent responds."));
}
