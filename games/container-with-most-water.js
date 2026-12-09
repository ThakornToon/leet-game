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
    title: t("ภาชนะกักน้ำ", "Container with most water"),
    description: t(
      "เลือกเส้นกั้นสองตำแหน่งเพื่อสร้างภาชนะที่กักน้ำได้มากที่สุด",
      "Choose two lines to form the container that holds the most water.",
    ),
  });
  let heights = [1, 8, 6, 2, 5, 4, 8, 3, 7];
  let maxLines = 100;
  let selected = [];
  const chartViewport = element("div", "container-chart-viewport");
  const chart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chart.classList.add("container-chart");
  chart.setAttribute("role", "group");
  chart.setAttribute("aria-label", t("แผนภูมิความสูงของเส้นกั้น", "Container height chart"));
  const prompt = element("p", "target-label");
  const areaSummary = element("p", "container-area");
  areaSummary.id = "container-area-summary";
  chart.setAttribute("aria-describedby", areaSummary.id);
  const checkButton = actionButton(t("ตรวจพื้นที่", "Check area"), checkAnswer, "button-primary");
  checkButton.disabled = true;
  chartViewport.append(chart);
  shell.board.append(prompt, chartViewport, areaSummary);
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
    prompt.textContent = t(
      "เลือกเส้นกั้น 2 เส้นเพื่อดูพื้นที่น้ำที่เกิดขึ้น",
      "Select two lines to preview the water they can hold.",
    );
    chart.replaceChildren();
    const chartWidth = Math.max(chartViewport.clientWidth || 520, 60 + heights.length * 24);
    const chartHeight = 250;
    const axisX = 42;
    const rightMargin = 14;
    const plotTop = 24;
    const baseline = 204;
    const unitHeight = 20;
    const step = (chartWidth - axisX - rightMargin) / heights.length;
    const barWidth = Math.min(16, step * 0.5);
    const xFor = (index) => axisX + step * (index + 0.5);
    chart.setAttribute("viewBox", `0 0 ${chartWidth} ${chartHeight}`);
    chart.setAttribute("width", String(chartWidth));
    chart.setAttribute("height", String(chartHeight));
    chart.style.width = `${chartWidth}px`;

    for (let value = 0; value <= 8; value += 2) {
      const y = baseline - value * unitHeight;
      const gridLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
      gridLine.setAttribute("class", "container-grid-line");
      gridLine.setAttribute("x1", String(axisX));
      gridLine.setAttribute("x2", String(chartWidth - rightMargin));
      gridLine.setAttribute("y1", String(y));
      gridLine.setAttribute("y2", String(y));
      gridLine.setAttribute("aria-hidden", "true");
      chart.append(gridLine);

      const tick = document.createElementNS("http://www.w3.org/2000/svg", "text");
      tick.setAttribute("class", "container-axis-label");
      tick.setAttribute("x", String(axisX - 10));
      tick.setAttribute("y", String(y + 4));
      tick.setAttribute("text-anchor", "end");
      tick.setAttribute("aria-hidden", "true");
      tick.textContent = String(value);
      chart.append(tick);
    }

    if (selected.length === 2) {
      const [left, right] = [...selected].sort((a, b) => a - b);
      const waterHeight = Math.min(heights[left], heights[right]) * unitHeight;
      const water = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      water.setAttribute("class", "container-water-area");
      water.setAttribute("x", String(xFor(left) + barWidth / 2));
      water.setAttribute("y", String(baseline - waterHeight));
      water.setAttribute("width", String(xFor(right) - xFor(left) - barWidth));
      water.setAttribute("height", String(waterHeight));
      water.setAttribute("aria-hidden", "true");
      chart.append(water);
      const area = (right - left) * Math.min(heights[left], heights[right]);
      areaSummary.textContent = t(
        `พื้นที่น้ำ ${area} = ระยะห่าง ${right - left} × ความสูง ${Math.min(heights[left], heights[right])}`,
        `Water area ${area} = distance ${right - left} × height ${Math.min(heights[left], heights[right])}`,
      );
    } else {
      areaSummary.textContent = t(
        "เลือกเส้นให้ครบ 2 เส้นเพื่อดูพื้นที่น้ำ",
        "Choose two lines to see the water area.",
      );
    }

    const axis = document.createElementNS("http://www.w3.org/2000/svg", "path");
    axis.setAttribute("class", "container-axis");
    axis.setAttribute(
      "d",
      `M ${axisX} ${plotTop} V ${baseline} H ${chartWidth - rightMargin}`,
    );
    axis.setAttribute("aria-hidden", "true");
    chart.append(axis);

    heights.forEach((height, index) => {
      const center = xFor(index);
      const top = baseline - height * unitHeight;
      const bar = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      bar.setAttribute(
        "class",
        `container-bar${selected.includes(index) ? " is-selected" : ""}`,
      );
      bar.setAttribute("x", String(center - barWidth / 2));
      bar.setAttribute("y", String(top));
      bar.setAttribute("width", String(barWidth));
      bar.setAttribute("height", String(baseline - top));
      bar.setAttribute("aria-hidden", "true");
      chart.append(bar);

      const valueLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
      valueLabel.setAttribute("class", "container-value-label");
      valueLabel.setAttribute("x", String(center));
      valueLabel.setAttribute("y", String(top - 7));
      valueLabel.setAttribute("text-anchor", "middle");
      valueLabel.setAttribute("aria-hidden", "true");
      valueLabel.textContent = String(height);
      chart.append(valueLabel);

      const indexLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
      indexLabel.setAttribute("class", "container-index-label");
      indexLabel.setAttribute("x", String(center));
      indexLabel.setAttribute("y", String(baseline + 23));
      indexLabel.setAttribute("text-anchor", "middle");
      indexLabel.setAttribute("aria-hidden", "true");
      indexLabel.textContent = String(index);
      chart.append(indexLabel);

      const hitArea = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      hitArea.setAttribute("class", "container-hit-area");
      hitArea.setAttribute("x", String(axisX + step * index));
      hitArea.setAttribute("y", String(plotTop));
      hitArea.setAttribute("width", String(step));
      hitArea.setAttribute("height", String(baseline + 30 - plotTop));
      hitArea.setAttribute("fill", "transparent");
      hitArea.setAttribute("role", "button");
      hitArea.setAttribute("tabindex", "0");
      hitArea.setAttribute("aria-pressed", String(selected.includes(index)));
      hitArea.setAttribute(
        "aria-label",
        t(
          `ตำแหน่ง ${index} ความสูง ${height}`,
          `Line ${index}, height ${height}`,
        ),
      );
      hitArea.addEventListener("click", () => toggle(index));
      hitArea.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggle(index);
        }
      });
      chart.append(hitArea);
    });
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
    const length = randomSize(6, maxLines);
    heights = Array.from({ length }, () => randomInteger(1, 9));
    selected = [];
    clearFeedback(shell);
    setStatus(shell, t("เลือกเส้นกั้นสองตำแหน่งที่คิดว่าจะกักน้ำได้มากที่สุด", "Choose the two lines you think hold the most water."));
    render();
  }

  window.addEventListener("resize", render);
  setStatus(shell, t("เลือกเส้นกั้นสองตำแหน่งที่คิดว่าจะกักน้ำได้มากที่สุด", "Choose the two lines you think hold the most water."));
  render();
}
