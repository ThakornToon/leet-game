import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
  randomInteger,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("คำนวณน้ำฝนที่ขัง", "Trapping rain water"),
    description: t(
      "ปรับความสูงของภูมิประเทศ แล้วหาปริมาณน้ำที่กักอยู่ระหว่างแท่ง",
      "Adjust the terrain heights, then find how much water is trapped between the bars.",
    ),
  });
  let heights = [3, 0, 2, 0, 4];
  let maxBars = 100;
  const terrain = element("div", "number-tiles");
  const answer = labelledInput(t("ปริมาณน้ำที่ขัง", "Trapped water"), { type: "number", min: 0, value: "" });
  const checkButton = actionButton(t("ตรวจปริมาณ", "Check volume"), checkAnswer, "button-primary");
  const panel = sidePanel(
    shell.sidebar,
    t("ปรับภูมิประเทศ", "Shape the terrain"),
    t("แก้ความสูงแต่ละแท่ง", "Adjust each bar"),
    t(
      "ใช้ปุ่ม − และ + ปรับความสูงตั้งแต่ 0 ถึง 8 แล้วคำนวณน้ำที่ขังเหนือแต่ละตำแหน่ง",
      "Use − and + to set each height from 0 to 8, then calculate the water trapped above the bars.",
    ),
  );
  panel.append(answer.label, checkButton);
  shell.board.append(terrain);
  shell.actions.append(actionButton(t("สุ่มภูมิประเทศใหม่", "Randomize terrain"), newRound, "button-secondary"));
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนแท่งสูงสุด", "Maximum number of bars"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxBars = value;
      newRound();
    },
  });

  function trappedWater() {
    let total = 0;
    for (let index = 0; index < heights.length; index += 1) {
      const left = Math.max(...heights.slice(0, index + 1));
      const right = Math.max(...heights.slice(index));
      total += Math.max(0, Math.min(left, right) - heights[index]);
    }
    return total;
  }

  function render() {
    terrain.replaceChildren(...heights.map((height, index) => {
      const column = element("div", "choice-tile");
      column.style.display = "grid";
      column.style.gap = "5px";
      column.style.padding = "7px";
      column.append(
        element("strong", "", String(height)),
        element("span", "", "▮".repeat(Math.max(1, height))),
        element("small", "", String(index)),
      );
      const controls = element("div", "number-tiles");
      controls.style.gap = "4px";
      const lower = actionButton("−", () => changeHeight(index, -1), "button-outline");
      const raise = actionButton("+", () => changeHeight(index, 1), "button-outline");
      lower.disabled = height === 0;
      raise.disabled = height === 8;
      lower.setAttribute("aria-label", t(`ลดความสูงตำแหน่ง ${index}`, `Lower bar ${index}`));
      raise.setAttribute("aria-label", t(`เพิ่มความสูงตำแหน่ง ${index}`, `Raise bar ${index}`));
      controls.append(lower, raise);
      column.append(controls);
      return column;
    }));
  }

  function changeHeight(index, delta) {
    const next = heights[index] + delta;
    if (next < 0 || next > 8) return;
    heights[index] = next;
    answer.input.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("ปรับภูมิประเทศแล้ว ใส่ปริมาณน้ำที่คิดว่าขังอยู่", "Terrain adjusted. Enter how much water you think is trapped."));
    render();
  }

  function checkAnswer() {
    const value = answer.input.value.trim();
    const guess = Number(value);
    if (value === "" || !Number.isInteger(guess) || guess < 0) {
      answer.input.setCustomValidity(t("ใส่จำนวนเต็มตั้งแต่ 0 ขึ้นไป", "Enter a whole number greater than or equal to 0."));
      answer.input.reportValidity();
      return;
    }
    answer.input.setCustomValidity("");
    const expected = trappedWater();
    if (guess === expected) {
      setStatus(shell, t(`ถูกต้อง มีน้ำขัง ${expected} หน่วย`, `Correct! ${expected} units of water are trapped.`), "success");
      showFeedback(shell, "success", t("คำนวณปริมาณน้ำได้ถูกต้อง", "You calculated the trapped water correctly."));
    } else {
      setStatus(shell, t(`คำตอบ ${guess} ยังไม่ตรงกับปริมาณน้ำจริง`, `Your answer ${guess} does not match the trapped volume.`), "error");
      showFeedback(shell, "error", t(`ลองหาความสูงของกำแพงที่ต่ำกว่าทางซ้ายและขวาในแต่ละตำแหน่ง`, "For each position, compare the shorter boundary on its left and right."));
    }
  }

  function newRound() {
    heights = Array.from({ length: randomInteger(6, maxBars) }, () => randomInteger(0, 8));
    answer.input.value = "";
    answer.input.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("ปรับความสูงของแท่ง แล้วส่งปริมาณน้ำที่ขัง", "Adjust the bars and submit the trapped water volume."));
    render();
  }

  answer.input.addEventListener("input", () => answer.input.setCustomValidity(""));
  setStatus(shell, t("ปรับความสูงของภูมิประเทศ แล้วคำนวณน้ำที่ขัง", "Adjust the terrain and calculate the trapped water."));
  render();
}
