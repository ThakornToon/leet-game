import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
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
    title: t("คำนวณน้ำฝนที่ขัง", "Trapping rain water"),
    description: t(
      "ปรับความสูงของภูมิประเทศ แล้วหาปริมาณน้ำที่กักอยู่ระหว่างแท่ง",
      "Adjust the terrain heights, then find how much water is trapped between the bars.",
    ),
  });
  let heights = [3, 0, 2, 0, 4];
  let maxBars = 100;
  let selectedBarIndex = 0;
  const chartViewport = element("div", "rain-water-chart-viewport");
  const chart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chart.classList.add("rain-water-chart");
  chart.setAttribute("role", "group");
  chart.setAttribute("aria-label", t("แผนภูมิภูมิประเทศและน้ำฝน", "Terrain and trapped water chart"));
  const legend = element("p", "rain-water-legend");
  legend.append(
    element("span", "rain-water-legend-terrain", t("ภูมิประเทศ", "Terrain")),
    element("span", "rain-water-legend-water", t("น้ำที่ขัง", "Trapped water")),
  );
  const selectedBar = element("p", "rain-water-selected");
  const heightControls = element("div", "rain-water-height-controls");
  const lowerButton = actionButton("−", () => changeHeight(selectedBarIndex, -1), "button-outline");
  const raiseButton = actionButton("+", () => changeHeight(selectedBarIndex, 1), "button-outline");
  heightControls.append(lowerButton, raiseButton);
  const barControls = element("div", "rain-water-controls");
  barControls.append(selectedBar, heightControls);
  const answer = labelledInput(t("ปริมาณน้ำที่ขัง", "Trapped water"), { type: "number", min: 0, value: "" });
  const checkButton = actionButton(t("ตรวจปริมาณ", "Check volume"), checkAnswer, "button-primary");
  const panel = sidePanel(
    shell.sidebar,
    t("ปรับภูมิประเทศ", "Shape the terrain"),
    t("แก้ความสูงแต่ละแท่ง", "Adjust each bar"),
    t(
      "เลือกแท่งบนกราฟ แล้วใช้ปุ่ม − และ + ปรับความสูงตั้งแต่ 0 ถึง 8 พื้นที่สีฟ้าแสดงน้ำที่ขัง",
      "Select a bar on the chart and use − and + to set its height from 0 to 8. Blue areas show trapped water.",
    ),
  );
  panel.append(answer.label, checkButton);
  chartViewport.append(chart);
  shell.board.append(chartViewport, legend, barControls);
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

  function waterDepths() {
    const leftMax = [];
    const rightMax = Array(heights.length);
    let maximum = 0;
    for (const height of heights) {
      maximum = Math.max(maximum, height);
      leftMax.push(maximum);
    }
    maximum = 0;
    for (let index = heights.length - 1; index >= 0; index -= 1) {
      maximum = Math.max(maximum, heights[index]);
      rightMax[index] = maximum;
    }
    return heights.map((height, index) => Math.max(0, Math.min(leftMax[index], rightMax[index]) - height));
  }

  function trappedWater() {
    return waterDepths().reduce((total, depth) => total + depth, 0);
  }

  function svgElement(tagName, className) {
    const item = document.createElementNS("http://www.w3.org/2000/svg", tagName);
    if (className) item.setAttribute("class", className);
    return item;
  }

  function render({ restoreFocus = false } = {}) {
    const chartHeight = 250;
    const axisX = 42;
    const rightMargin = 14;
    const plotTop = 24;
    const baseline = 204;
    const unitHeight = 20;
    const step = 42;
    const chartWidth = axisX + rightMargin + heights.length * step;
    const barWidth = step - 2;
    const xFor = (index) => axisX + step * (index + 0.5);
    const depths = waterDepths();
    const labelEvery = Math.ceil(heights.length / 20);
    chart.replaceChildren();
    chart.setAttribute("viewBox", `0 0 ${chartWidth} ${chartHeight}`);
    chart.setAttribute("width", String(chartWidth));
    chart.setAttribute("height", String(chartHeight));
    chart.style.width = `${chartWidth}px`;

    for (let value = 0; value <= 8; value += 2) {
      const y = baseline - value * unitHeight;
      const gridLine = svgElement("line", "rain-water-grid-line");
      gridLine.setAttribute("x1", String(axisX));
      gridLine.setAttribute("x2", String(chartWidth - rightMargin));
      gridLine.setAttribute("y1", String(y));
      gridLine.setAttribute("y2", String(y));
      gridLine.setAttribute("aria-hidden", "true");
      chart.append(gridLine);

      const tick = svgElement("text", "rain-water-axis-label");
      tick.setAttribute("x", String(axisX - 10));
      tick.setAttribute("y", String(y + 4));
      tick.setAttribute("text-anchor", "end");
      tick.setAttribute("aria-hidden", "true");
      tick.textContent = String(value);
      chart.append(tick);
    }

    const axis = svgElement("path", "rain-water-axis");
    axis.setAttribute("d", `M ${axisX} ${plotTop} V ${baseline} H ${chartWidth - rightMargin}`);
    axis.setAttribute("aria-hidden", "true");
    chart.append(axis);

    heights.forEach((height, index) => {
      const center = xFor(index);
      const top = baseline - height * unitHeight;
      if (depths[index] > 0) {
        const water = svgElement("rect", "rain-water-area");
        water.setAttribute("x", String(axisX + step * index));
        water.setAttribute("y", String(top - depths[index] * unitHeight));
        water.setAttribute("width", String(step));
        water.setAttribute("height", String(depths[index] * unitHeight));
        water.setAttribute("aria-hidden", "true");
        chart.append(water);
      }

      const bar = svgElement(
        "rect",
        `rain-water-bar${index === selectedBarIndex ? " is-selected" : ""}`,
      );
      bar.setAttribute("x", String(center - barWidth / 2));
      bar.setAttribute("y", String(top));
      bar.setAttribute("width", String(barWidth));
      bar.setAttribute("height", String(baseline - top));
      bar.setAttribute("aria-hidden", "true");
      chart.append(bar);

      if (index % labelEvery === 0 || index === heights.length - 1) {
        const indexLabel = svgElement("text", "rain-water-index-label");
        indexLabel.setAttribute("x", String(center));
        indexLabel.setAttribute("y", String(baseline + 23));
        indexLabel.setAttribute("text-anchor", "middle");
        indexLabel.setAttribute("aria-hidden", "true");
        indexLabel.textContent = String(index);
        chart.append(indexLabel);
      }

      const hitArea = svgElement("rect", "rain-water-hit-area");
      hitArea.setAttribute("x", String(axisX + step * index));
      hitArea.setAttribute("y", String(plotTop));
      hitArea.setAttribute("width", String(step));
      hitArea.setAttribute("height", String(baseline + 30 - plotTop));
      hitArea.setAttribute("fill", "transparent");
      hitArea.setAttribute("role", "button");
      hitArea.setAttribute("tabindex", "0");
      hitArea.setAttribute("data-index", String(index));
      hitArea.setAttribute("aria-pressed", String(index === selectedBarIndex));
      hitArea.setAttribute(
        "aria-label",
        t(`เลือกแท่งลำดับที่ ${index + 1} ตำแหน่ง ${index} สูง ${height}`, `Select bar ${index}, height ${height}`),
      );
      hitArea.addEventListener("click", () => selectBar(index));
      hitArea.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectBar(index, true);
        } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          selectBar(Math.max(0, Math.min(heights.length - 1, index + (event.key === "ArrowRight" ? 1 : -1))), true);
        } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          changeHeight(index, event.key === "ArrowUp" ? 1 : -1, true);
        }
      });
      chart.append(hitArea);
    });

    const selectedHeight = heights[selectedBarIndex];
    selectedBar.textContent = t(
      `แท่งลำดับที่ ${selectedBarIndex + 1} (ตำแหน่ง ${selectedBarIndex}) · สูง ${selectedHeight} จาก 8`,
      `Bar ${selectedBarIndex + 1} (position ${selectedBarIndex}) · height ${selectedHeight} of 8`,
    );
    lowerButton.disabled = selectedHeight === 0;
    raiseButton.disabled = selectedHeight === 8;
    lowerButton.setAttribute("aria-label", t("ลดความสูงแท่งที่เลือก", "Lower selected bar"));
    raiseButton.setAttribute("aria-label", t("เพิ่มความสูงแท่งที่เลือก", "Raise selected bar"));

    if (restoreFocus) chart.querySelector(`[data-index="${selectedBarIndex}"]`)?.focus();
  }

  function selectBar(index, restoreFocus = false) {
    selectedBarIndex = index;
    setStatus(
      shell,
      t(
        `เลือกแท่งลำดับที่ ${index + 1} แล้ว ปรับความสูงด้วยปุ่ม − และ +`,
        `Bar ${index + 1} selected. Adjust its height with − and +.`,
      ),
    );
    render({ restoreFocus });
  }

  function changeHeight(index, delta, restoreFocus = false) {
    const next = heights[index] + delta;
    if (next < 0 || next > 8) return;
    heights[index] = next;
    selectedBarIndex = index;
    answer.input.setCustomValidity("");
    clearFeedback(shell);
    setStatus(shell, t("ปรับภูมิประเทศแล้ว ใส่ปริมาณน้ำที่คิดว่าขังอยู่", "Terrain adjusted. Enter how much water you think is trapped."));
    render({ restoreFocus });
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
    heights = Array.from({ length: randomSize(6, maxBars) }, () => randomInteger(0, 8));
    selectedBarIndex = 0;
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
