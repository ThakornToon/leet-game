import { actionButton, clearFeedback, createGameShell, element, randomInteger, randomSize, randomSizeLimitControl, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("กระโดดให้น้อยครั้ง", "Jump Game II"),
    description: t("แต่ละช่องบอกระยะกระโดดไกลสุดจากตำแหน่งนั้น พาโทเคนถึงเส้นชัยด้วยจำนวนครั้งน้อยที่สุด", "Each value is the maximum jump length from that position. Reach the finish in as few jumps as possible."),
  });
  let jumps = [2, 3, 1, 1, 4];
  let maxPositions = 100;
  let maxJump = 20;
  let path = [0];
  const board = element("div", "number-tiles");
  const route = element("p", "module-side-description");
  shell.board.append(board, route);
  shell.actions.append(actionButton(t("ย้อนกลับ", "Undo"), undo, "button-outline"), actionButton(t("สุ่มด่านใหม่", "New level"), newRound, "button-secondary"));
  sidePanel(shell.sidebar, t("การเดินทาง", "Route"), t("เลือกช่องที่ไปถึงได้", "Choose a reachable cell"), t("เลขบนช่องปัจจุบันคือจำนวนช่องสูงสุดที่กระโดดไปข้างหน้าได้", "The current cell's value is the maximum number of positions you can jump forward."));
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนตำแหน่งสูงสุด", "Maximum number of positions"),
    min: 2,
    max: 100,
    onApply: (value) => { maxPositions = value; newRound(); },
  });
  randomSizeLimitControl(shell.sidebar, {
    label: t("ระยะกระโดดสูงสุดที่สุ่มได้", "Maximum generated jump length"),
    min: 1,
    max: 1000,
    onApply: (value) => { maxJump = value; newRound(); },
  });

  function minimumJumps() {
    const distance = Array(jumps.length).fill(Infinity);
    distance[0] = 0;
    for (let i = 0; i < jumps.length; i += 1) {
      for (let j = i + 1; j <= Math.min(jumps.length - 1, i + jumps[i]); j += 1) distance[j] = Math.min(distance[j], distance[i] + 1);
    }
    return distance.at(-1);
  }
  function render() {
    const current = path.at(-1);
    board.replaceChildren(...jumps.map((value, index) => {
      const button = actionButton(String(value), () => move(index), "choice-tile");
      button.classList.toggle("is-selected", path.includes(index));
      button.classList.toggle("is-current", current === index);
      button.disabled = current === jumps.length - 1 || index <= current || index > current + jumps[current];
      button.setAttribute("aria-label", t(`ตำแหน่ง ${index}, กระโดดได้ ${value} ช่อง`, `Position ${index}, jump up to ${value} places`));
      return button;
    }));
    route.textContent = t(`เส้นทาง: ${path.join(" → ")} · ${path.length - 1} ครั้ง`, `Path: ${path.join(" → ")} · ${path.length - 1} jumps`);
  }
  function move(index) {
    if (index <= path.at(-1) || index > path.at(-1) + jumps[path.at(-1)]) return;
    path.push(index);
    clearFeedback(shell);
    if (index === jumps.length - 1) {
      if (path.length - 1 === minimumJumps()) {
        setStatus(shell, t("ถึงเส้นชัยด้วยจำนวนครั้งน้อยที่สุด!", "You reached the finish with the fewest jumps!"), "success");
        showFeedback(shell, "success", t(`${minimumJumps()} ครั้ง`, `${minimumJumps()} jumps`));
      } else {
        setStatus(shell, t(`ถึงแล้ว แต่ใช้ ${path.length - 1} ครั้ง; ทำได้ใน ${minimumJumps()} ครั้ง`, `Finished in ${path.length - 1} jumps; the minimum is ${minimumJumps()}.`), "error");
        showFeedback(shell, "error", t("เริ่มใหม่แล้วลองเลือกจุดลงที่ไกลขึ้น", "Start over and try landing farther ahead."));
      }
    } else setStatus(shell, t("เลือกจุดลงถัดไป", "Choose the next landing position."));
    render();
  }
  function undo() {
    if (path.length > 1) path.pop();
    clearFeedback(shell);
    setStatus(shell, t("ย้อนกลับหนึ่งครั้ง", "Undid one jump."));
    render();
  }
  function newRound() {
    const length = randomSize(2, maxPositions);
    jumps = Array.from({ length }, () => randomInteger(0, maxJump));
    jumps[length - 1] = 0;
    let reachable = 0;
    while (reachable < length - 1) {
      if (jumps[reachable] === 0) jumps[reachable] = 1;
      reachable = randomInteger(reachable + 1, Math.min(length - 1, reachable + jumps[reachable]));
    }
    path = [0];
    clearFeedback(shell);
    setStatus(shell, t("พาโทเคนไปถึงช่องสุดท้าย", "Move the token to the final position."));
    render();
  }
  render();
}
