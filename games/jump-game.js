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
    title: t("กระโดดไปให้ถึงเส้นชัย", "Jump to the finish"),
    description: t(
      "เลือกจุดหมายที่อยู่ในระยะกระโดดจากตำแหน่งปัจจุบัน แล้วไปให้ถึงช่องสุดท้าย",
      "Choose a destination within your current jump range and reach the final position.",
    ),
  });
  let jumps = [2, 3, 1, 1, 4];
  let maxPositions = 100;
  let position = 0;
  let route = [0];
  let completed = false;
  const board = element("div", "number-tiles");
  const routeLabel = element("p", "target-label");
  const undoButton = actionButton(t("ย้อนการกระโดด", "Undo jump"), undo, "button-outline");
  const checkButton = actionButton(t("ส่งเส้นทาง", "Submit route"), checkAnswer, "button-primary");
  const unreachableButton = actionButton(
    t("ไม่มีทางไปถึง", "The finish is unreachable"),
    checkUnreachable,
    "button-outline",
  );
  shell.board.append(routeLabel, board);
  shell.actions.append(
    undoButton,
    checkButton,
    unreachableButton,
    actionButton(t("สุ่มด่านใหม่", "Randomize level"), newRound, "button-secondary"),
  );
  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("ไปถึงเส้นชัยได้หรือไม่?", "Can you reach the finish?"),
    t(
      "ตัวเลขบนช่องคือระยะกระโดดสูงสุดจากช่องนั้น ลองเลือกเส้นทาง หรือส่งคำตอบว่าไปไม่ถึง",
      "Each number is the maximum jump length from that position. Try a route, or submit that the finish is unreachable.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนตำแหน่งสูงสุด", "Maximum number of positions"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxPositions = value;
      newRound();
    },
  });

  function canReachFinish() {
    const reachable = Array(jumps.length).fill(false);
    reachable[0] = true;
    for (let index = 0; index < jumps.length; index += 1) {
      if (!reachable[index]) continue;
      const end = Math.min(jumps.length - 1, index + jumps[index]);
      for (let next = index + 1; next <= end; next += 1) reachable[next] = true;
    }
    return reachable[jumps.length - 1];
  }

  function render() {
    board.replaceChildren(...jumps.map((distance, index) => {
      const card = actionButton("", () => jumpTo(index), "choice-tile");
      card.append(
        element("strong", "", String(distance)),
        element("small", "", index === 0 ? t("เริ่ม", "START") : index === jumps.length - 1 ? t("เส้นชัย", "FINISH") : t(`ช่อง ${index}`, `Position ${index}`)),
      );
      card.classList.toggle("is-selected", route.includes(index));
      card.disabled = completed || index <= position || index > position + jumps[position] || position === jumps.length - 1;
      card.setAttribute("aria-label", t(`ช่อง ${index} ระยะกระโดด ${distance}${index === position ? " ตำแหน่งปัจจุบัน" : ""}`, `Position ${index}, jump range ${distance}${index === position ? ", current position" : ""}`));
      return card;
    }));
    routeLabel.textContent = t(
      `ตำแหน่งปัจจุบัน ${position} · กระโดดได้ถึง ${Math.min(jumps.length - 1, position + jumps[position])}`,
      `Current position ${position} · Can jump as far as ${Math.min(jumps.length - 1, position + jumps[position])}`,
    );
    undoButton.disabled = completed || route.length <= 1 || position === jumps.length - 1;
    checkButton.disabled = completed || position !== jumps.length - 1;
    unreachableButton.disabled = completed;
  }

  function jumpTo(index) {
    if (completed || index <= position || index > position + jumps[position] || index >= jumps.length) return;
    position = index;
    route.push(index);
    clearFeedback(shell);
    if (position === jumps.length - 1) {
      setStatus(shell, t(`ถึงเส้นชัยใน ${route.length - 1} ครั้งกระโดด`, `Reached the finish in ${route.length - 1} jump(s).`));
    } else if (jumps[position] === 0) {
      setStatus(shell, t("ช่องนี้ไม่มีระยะกระโดด — ย้อนกลับแล้วลองเส้นทางอื่น", "This position has no jump range. Undo and try another route."), "error");
    } else {
      setStatus(shell, t(`ลงที่ช่อง ${position} แล้ว เลือกจุดกระโดดถัดไป`, `Landed at position ${position}. Choose your next jump.`));
    }
    render();
  }

  function undo() {
    if (completed || route.length <= 1 || position === jumps.length - 1) return;
    route.pop();
    position = route[route.length - 1];
    clearFeedback(shell);
    setStatus(shell, t("ย้อนกลับหนึ่งครั้ง เลือกเส้นทางใหม่ได้", "Jump undone. Choose another route."));
    render();
  }

  function checkAnswer() {
    if (position !== jumps.length - 1 || completed) return;
    completed = true;
    setStatus(shell, t(`สำเร็จ ไปถึงเส้นชัยใน ${route.length - 1} ครั้งกระโดด`, `Success! You reached the finish in ${route.length - 1} jump(s).`), "success");
    showFeedback(shell, "success", t("ไปถึงช่องสุดท้ายได้แล้ว", "You made it to the last position."));
    render();
  }

  function checkUnreachable() {
    if (completed) return;
    if (canReachFinish()) {
      setStatus(shell, t("ยังมีเส้นทางไปถึงเส้นชัยได้ ลองกระโดดไปให้ถึง", "A route to the finish exists. Try jumping to it."), "error");
      showFeedback(shell, "error", t("ตรวจดูระยะกระโดดของแต่ละช่องอีกครั้ง", "Check the jump range at each position."));
      return;
    }
    completed = true;
    setStatus(shell, t("ถูกต้อง ไม่มีเส้นทางไปถึงช่องสุดท้าย", "Correct! There is no route to the last position."), "success");
    showFeedback(shell, "success", t("ระบุได้ว่าไปไม่ถึงเส้นชัย", "You correctly identified that the finish is unreachable."));
    render();
  }

  function newRound() {
    jumps = Array.from({ length: randomSize(6, maxPositions) }, () => randomInteger(0, 4));
    jumps[0] = Math.max(1, jumps[0]);
    jumps[jumps.length - 1] = 0;
    position = 0;
    route = [0];
    completed = false;
    clearFeedback(shell);
    setStatus(shell, t("เริ่มจากช่องแรก เลือกจุดหมายภายในระยะกระโดด", "Start at the first position and choose a destination within range."));
    render();
  }

  setStatus(shell, t("เริ่มจากช่องแรก เลือกจุดหมายภายในระยะกระโดด", "Start at the first position and choose a destination within range."));
  render();
}
