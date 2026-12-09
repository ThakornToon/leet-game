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
    title: t("ภาชนะกักน้ำ", "Container with most water"),
    description: t(
      "เลือกเส้นกั้นสองตำแหน่งเพื่อสร้างภาชนะที่กักน้ำได้มากที่สุด",
      "Choose two lines to form the container that holds the most water.",
    ),
  });
  let heights = [1, 8, 6, 2, 5, 4, 8, 3, 7];
  let maxLines = 100;
  let selected = [];
  const chart = element("div", "number-tiles");
  const prompt = element("p", "target-label");
  const checkButton = actionButton(t("ตรวจพื้นที่", "Check area"), checkAnswer, "button-primary");
  checkButton.disabled = true;
  shell.board.append(prompt, chart);
  shell.actions.append(
    checkButton,
    actionButton(t("สุ่มเส้นกั้นชุดใหม่", "Randomize lines"), newRound, "button-secondary"),
  );
  sidePanel(
    shell.sidebar,
    t("วิธีเล่น", "How to play"),
    t("เลือกเส้นกั้นสองเส้น", "Choose two lines"),
    t(
      "พื้นที่น้ำ = ระยะห่างระหว่างเส้น × ความสูงของเส้นที่สั้นกว่า เลือกคู่ที่มีพื้นที่มากที่สุด",
      "Water area = distance between lines × the shorter line's height. Find the pair with the greatest area.",
    ),
  );
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนเส้นสูงสุด", "Maximum number of lines"),
    min: 6,
    max: 100,
    onApply: (value) => {
      maxLines = value;
      newRound();
    },
  });

  function maxArea() {
    let best = 0;
    for (let left = 0; left < heights.length; left += 1) {
      for (let right = left + 1; right < heights.length; right += 1) {
        best = Math.max(best, (right - left) * Math.min(heights[left], heights[right]));
      }
    }
    return best;
  }

  function render() {
    prompt.textContent = t("เลือกเส้นกั้น 2 ตำแหน่ง", "Select exactly 2 lines");
    chart.replaceChildren(...heights.map((height, index) => {
      const line = actionButton("", () => toggle(index), "choice-tile");
      line.style.minHeight = "104px";
      line.style.alignContent = "end";
      line.style.gap = "6px";
      line.append(
        element("span", "", String(height)),
        element("span", "", "▮".repeat(height)),
        element("small", "", String(index)),
      );
      line.classList.toggle("is-selected", selected.includes(index));
      line.setAttribute("aria-pressed", String(selected.includes(index)));
      line.setAttribute("aria-label", t(`ตำแหน่ง ${index}, ความสูง ${height}`, `Line ${index}, height ${height}`));
      return line;
    }));
    checkButton.disabled = selected.length !== 2;
  }

  function toggle(index) {
    selected = selected.includes(index)
      ? selected.filter((item) => item !== index)
      : selected.length < 2
        ? [...selected, index]
        : [selected[1], index];
    clearFeedback(shell);
    setStatus(shell, t("เลือกเส้นกั้นสองตำแหน่งแล้วตรวจพื้นที่ได้เลย", "Choose two lines, then check their area."));
    render();
  }

  function checkAnswer() {
    if (selected.length !== 2) return;
    const [left, right] = [...selected].sort((a, b) => a - b);
    const area = (right - left) * Math.min(heights[left], heights[right]);
    const best = maxArea();
    if (area === best) {
      setStatus(shell, t(`ถูกต้อง พื้นที่สูงสุดคือ ${best}`, `Correct! The maximum area is ${best}.`), "success");
      showFeedback(shell, "success", t(`เลือกตำแหน่ง ${left} และ ${right}`, `You chose lines ${left} and ${right}.`));
    } else {
      setStatus(shell, t(`คู่นี้กักน้ำได้ ${area} หน่วย ยังไม่ใช่ค่าสูงสุด ${best}`, `This pair holds ${area} units; the maximum is ${best}.`), "error");
      showFeedback(shell, "error", t("ลองพิจารณาความสูงที่สั้นกว่าและระยะห่างระหว่างเส้น", "Consider both the shorter height and the distance between the lines."));
    }
  }

  function newRound() {
    const length = randomInteger(6, maxLines);
    heights = Array.from({ length }, () => randomInteger(1, 9));
    selected = [];
    clearFeedback(shell);
    setStatus(shell, t("เลือกเส้นกั้นสองตำแหน่งที่คิดว่าจะกักน้ำได้มากที่สุด", "Choose the two lines you think hold the most water."));
    render();
  }

  setStatus(shell, t("เลือกเส้นกั้นสองตำแหน่งที่คิดว่าจะกักน้ำได้มากที่สุด", "Choose the two lines you think hold the most water."));
  render();
}
