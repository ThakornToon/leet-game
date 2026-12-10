import { actionButton, clearFeedback, createGameShell, element, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, { title: t("บันทึกคะแนนเบสบอล", "Baseball Game"), description: t("ประมวลผลคำสั่งคะแนน: ตัวเลขเพิ่มแต้ม, + รวมสองรอบ, D คูณสอง, C ยกเลิกรอบล่าสุด", "Process score commands: numbers add points, + sums two rounds, D doubles, and C cancels the last round.") });
  let scores = []; const display = element("div", "number-tiles"); const total = element("p", "target-label"); shell.board.append(display, total);
  const commands = ["5", "-2", "4", "C", "D", "+"];
  shell.actions.append(...commands.map((command) => actionButton(command, () => apply(command), "button-outline")), actionButton(t("เริ่มเกมใหม่", "New game"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("สกอร์บอร์ด", "Scoreboard"), t("คำสั่งเปลี่ยนประวัติคะแนน", "Commands update score history"), t("คำสั่ง +, D และ C อ้างอิงคะแนนก่อนหน้า", "The +, D, and C commands refer to recent scores."));
  function render() { display.replaceChildren(...scores.map((score) => element("span", "stat-chip", String(score)))); total.textContent = t(`คะแนนรวม ${scores.reduce((a, b) => a + b, 0)}`, `Total ${scores.reduce((a, b) => a + b, 0)} points`); }
  function apply(command) { if (command === "C") scores.pop(); else if (command === "D" && scores.length) scores.push(scores.at(-1) * 2); else if (command === "+" && scores.length >= 2) scores.push(scores.at(-1) + scores.at(-2)); else if (/^-?\d+$/.test(command)) scores.push(Number(command)); else { setStatus(shell, t("คำสั่งนี้ใช้กับคะแนนปัจจุบันไม่ได้", "This command is not valid for the current history."), "error"); return; } clearFeedback(shell); setStatus(shell, t(`ใช้คำสั่ง ${command}`, `Applied ${command}.`)); render(); }
  function reset() { scores = []; for (const command of [String(randomInteger(1, 8)), String(randomInteger(1, 8)), "+", "D"]) apply(command); setStatus(shell, t("สร้างรอบตัวอย่างแล้ว ทดลองคำสั่งต่อ", "Sample round loaded. Try more commands.")); }
  render();
}
