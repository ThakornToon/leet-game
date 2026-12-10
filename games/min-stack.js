import { actionButton, clearFeedback, createGameShell, element, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, { title: t("กองที่รู้ค่าต่ำสุด", "Min Stack"), description: t("ทดลอง push และ pop แล้วดูว่ากองข้อมูลติดตามค่าน้อยสุดได้ทันทีอย่างไร", "Push and pop values, then see how the stack reports its minimum in constant time.") });
  let stack = []; const input = element("input", "module-input"); input.type = "number"; input.value = "7"; const field = element("label", "module-field", t("ค่าที่จะ push", "Value to push")); field.append(input);
  const view = element("div", "stack-view"); shell.board.append(field, view);
  shell.actions.append(actionButton(t("Push", "Push"), push, "button-primary"), actionButton(t("Pop", "Pop"), pop, "button-outline"), actionButton(t("สุ่มคำสั่ง", "New sequence"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("โครงสร้างข้อมูล", "Data structure"), t("ดูค่าน้อยสุดได้ทันที", "Read the minimum instantly"), t("ด้านบนของกองอยู่ท้ายรายการ คำสั่ง pop นำค่านั้นออก", "The top is at the end of the list. Pop removes that value."));
  function render() { const min = stack.length ? Math.min(...stack) : null; view.replaceChildren(...[...stack].reverse().map((v, i) => element("div", "stack-item", `${v}${v === min ? ` · ${t("ต่ำสุด", "min")}` : ""}`))); if (!stack.length) view.textContent = t("กองว่าง", "Stack is empty"); }
  function push() { const value = Number(input.value); if (!Number.isFinite(value)) return; stack.push(value); setStatus(shell, t(`push(${value})`, `push(${value})`)); render(); }
  function pop() { if (!stack.length) { setStatus(shell, t("กองว่าง จึง pop ไม่ได้", "The stack is empty; nothing to pop."), "error"); return; } const removed = stack.pop(); setStatus(shell, t(`นำ ${removed} ออกจากกอง`, `Popped ${removed}.`)); clearFeedback(shell); render(); if (stack.length) showFeedback(shell, "success", t(`ค่าต่ำสุดตอนนี้คือ ${Math.min(...stack)}`, `The current minimum is ${Math.min(...stack)}.`)); }
  function reset() { stack = Array.from({ length: randomInteger(3, 6) }, () => randomInteger(-9, 20)); clearFeedback(shell); setStatus(shell, t("สร้างกองตัวอย่างใหม่แล้ว", "Loaded a new sample stack.")); render(); }
  render();
}
