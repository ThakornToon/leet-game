import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("สร้างวงเล็บที่ถูกต้อง", "Generate valid parentheses"),
    description: t(
      "เติมวงเล็บเปิดและปิดทีละตัว โดยให้ลำดับสมบูรณ์และสมดุล",
      "Add opening and closing parentheses one at a time to build a complete balanced sequence.",
    ),
  });
  let pairs = 3;
  let maxPairs = 8;
  let sequence = "";
  const prompt = element("p", "target-label");
  const display = element("p", "choice-tile");
  display.style.minHeight = "70px";
  display.style.fontSize = "30px";
  display.setAttribute("aria-live", "polite");
  const controls = element("div", "number-tiles");
  const openButton = actionButton("(", () => append("("), "choice-tile");
  const closeButton = actionButton(")", () => append(")"), "choice-tile");
  const undoButton = actionButton(t("ย้อนกลับ", "Undo"), undo, "button-outline");
  const checkButton = actionButton(t("ส่งคำตอบ", "Submit"), checkAnswer, "button-primary");
  shell.board.append(prompt, display, controls);
  controls.append(openButton, closeButton);
  shell.actions.append(undoButton, checkButton, actionButton(t("สุ่มจำนวนคู่ใหม่", "Randomize pair count"), newRound, "button-secondary"));
  sidePanel(
    shell.sidebar,
    t("กติกา", "Rules"),
    t("รักษาวงเล็บให้สมดุล", "Keep parentheses balanced"),
    t(
      "ไม่สามารถปิดวงเล็บได้ก่อนเปิดวงเล็บ และต้องใช้จำนวนวงเล็บเปิดกับปิดเท่ากัน",
      "You cannot close more parentheses than you have opened. Finish with the same number of each.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนคู่วงเล็บสูงสุด", "Maximum number of pairs"),
    min: 6,
    max: 8,
    onApply: (value) => {
      maxPairs = value;
      newRound();
    },
  });

  function counts() {
    return {
      opened: [...sequence].filter((char) => char === "(").length,
      closed: [...sequence].filter((char) => char === ")").length,
    };
  }

  function render() {
    const { opened, closed } = counts();
    prompt.textContent = t(`สร้างลำดับที่มีวงเล็บ ${pairs} คู่ (${sequence.length}/${pairs * 2})`, `Build a sequence with ${pairs} pairs (${sequence.length}/${pairs * 2})`);
    display.textContent = sequence || t("เริ่มเติมวงเล็บ", "Add a parenthesis to begin");
    openButton.disabled = opened >= pairs || sequence.length >= pairs * 2;
    closeButton.disabled = closed >= opened || sequence.length >= pairs * 2;
    undoButton.disabled = sequence.length === 0;
    checkButton.disabled = sequence.length !== pairs * 2;
  }

  function append(char) {
    if (sequence.length >= pairs * 2) return;
    const { opened, closed } = counts();
    if (char === "(" && opened < pairs) sequence += char;
    else if (char === ")" && closed < opened) sequence += char;
    else return;
    clearFeedback(shell);
    setStatus(shell, t("เติมลำดับต่อได้เลย เมื่อครบแล้วกดส่งคำตอบ", "Continue building the sequence. Submit when all positions are filled."));
    render();
  }

  function undo() {
    if (!sequence) return;
    sequence = sequence.slice(0, -1);
    clearFeedback(shell);
    setStatus(shell, t("นำวงเล็บตัวล่าสุดออกแล้ว", "Removed the last parenthesis."));
    render();
  }

  function checkAnswer() {
    if (sequence.length !== pairs * 2) return;
    let balance = 0;
    let valid = true;
    for (const char of sequence) {
      balance += char === "(" ? 1 : -1;
      if (balance < 0) valid = false;
    }
    valid &&= balance === 0;
    if (valid) {
      setStatus(shell, t("ถูกต้อง ลำดับวงเล็บสมดุล", "Correct! The sequence is balanced."), "success");
      showFeedback(shell, "success", t(`สร้าง ${sequence} ได้สำเร็จ`, `You generated ${sequence}.`));
    } else {
      setStatus(shell, t("ลำดับนี้ยังไม่ถูกต้อง", "This sequence is not valid yet."), "error");
      showFeedback(shell, "error", t("ตรวจว่าปิดวงเล็บหลังจากเปิด และปิดครบทุกคู่", "Make sure every closing parenthesis follows an opening one and every pair is closed."));
    }
  }

  function newRound() {
    pairs = randomInteger(6, maxPairs);
    sequence = "";
    clearFeedback(shell);
    setStatus(shell, t("เติมวงเล็บทีละตัวให้ครบทุกคู่", "Add parentheses one at a time until every pair is complete."));
    render();
  }

  setStatus(shell, t("เติมวงเล็บเปิดและปิดทีละตัว", "Add opening and closing parentheses one at a time."));
  render();
}
