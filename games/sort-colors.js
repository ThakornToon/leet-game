import { actionButton, clearFeedback, createGameShell, element, randomInteger, randomSize, randomSizeLimitControl, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("เรียงสามสี", "Sort Colors"),
    description: t("จัดการ์ดสามสีให้เรียงเป็นกลุ่ม 0, 1, 2 โดยสลับตำแหน่งการ์ด", "Group the 0, 1, and 2 cards by swapping their positions."),
  });
  let values = [2, 0, 2, 1, 1, 0]; let selected = null; let swaps = 0; let maxValues=100;
  const board = element("div", "number-tiles"); const count = element("p", "module-side-description");
  shell.board.append(board, count);
  shell.actions.append(actionButton(t("ตรวจลำดับ", "Check order"), check, "button-primary"), actionButton(t("สุ่มไพ่ใหม่", "New cards"), newRound, "button-secondary"));
  sidePanel(shell.sidebar, t("การสลับ", "Swapping"), t("เลือกสองใบเพื่อสลับ", "Select two cards to swap"), t("สีแทนค่า 0, 1 และ 2 เรียงค่าจากน้อยไปมาก", "Colors represent 0, 1, and 2. Sort them in ascending order."));
  randomSizeLimitControl(shell.sidebar,{label:t("จำนวนการ์ดสูงสุด","Maximum number of cards"),min:1,max:100,onApply:value=>{maxValues=value;newRound();}});
  function render() { board.replaceChildren(...values.map((value, index) => { const tile = actionButton(["🔴", "⚪", "🔵"][value], () => choose(index), "choice-tile"); tile.classList.toggle("is-selected", selected === index); tile.setAttribute("aria-label", t(`สีแทนค่า ${value}, ตำแหน่ง ${index + 1}`, `Color value ${value}, position ${index + 1}`)); return tile; })); count.textContent = t(`สลับแล้ว ${swaps} ครั้ง`, `${swaps} swaps`); }
  function choose(index) { if (selected === null) selected = index; else { [values[selected], values[index]] = [values[index], values[selected]]; if (selected !== index) swaps += 1; selected = null; clearFeedback(shell); setStatus(shell, t("สลับการ์ดแล้ว", "Cards swapped.")); } render(); }
  function check() { if (values.every((value, index) => index === 0 || values[index - 1] <= value)) { setStatus(shell, t("สีเรียงถูกต้องแล้ว!", "Colors are sorted!"), "success"); showFeedback(shell, "success", t(`ใช้ ${swaps} ครั้งในการสลับ`, `${swaps} swaps used`)); } else { setStatus(shell, t("ยังมีสีที่อยู่ผิดกลุ่ม", "Some colors are still out of order."), "error"); showFeedback(shell, "error", t("วางเลข 0 ไว้ก่อน ตามด้วย 1 และ 2", "Place all 0s first, then 1s, then 2s.")); } }
  function newRound() { values = Array.from({ length: randomSize(1,maxValues) }, () => randomInteger(0, 2)); values.sort(() => Math.random() - 0.5); selected = null; swaps = 0; clearFeedback(shell); render(); }
  render();
}
