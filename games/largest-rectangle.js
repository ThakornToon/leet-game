import { actionButton, clearFeedback, createGameShell, element, randomInteger, randomSizeLimitControl, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, { title: t("สี่เหลี่ยมใหญ่สุด", "Largest Rectangle in Histogram"), description: t("เลือกแท่งต่อเนื่อง แล้วหาพื้นที่สี่เหลี่ยมที่เตี้ยที่สุดในช่วงนั้นครอบได้", "Choose consecutive bars and find the largest rectangle that fits beneath them.") });
  let bars = [2, 1, 5, 6, 2, 3]; let selected = []; let maxBars = 50; let maxHeight = 20;
  const chart = element("div", "histogram-chart"); const result = element("p", "module-side-description");
  shell.board.append(chart, result);
  shell.actions.append(actionButton(t("ตรวจพื้นที่", "Check area"), check, "button-primary"), actionButton(t("สุ่มแท่งใหม่", "New histogram"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("พื้นที่สี่เหลี่ยม", "Rectangle area"), t("ความกว้าง × ความสูง", "Width × height"), t("ความสูงของกรอบถูกจำกัดด้วยแท่งที่เตี้ยที่สุดในช่วงที่เลือก", "The rectangle height is limited by the shortest bar in the selected range."));
  randomSizeLimitControl(shell.sidebar, { label: t("จำนวนแท่งสูงสุด", "Maximum number of bars"), min: 1, max: 100, onApply: (value) => { maxBars = value; reset(); } });
  randomSizeLimitControl(shell.sidebar, { label: t("ความสูงสูงสุดที่สุ่มได้", "Maximum generated height"), min: 1, max: 10000, onApply: (value) => { maxHeight = value; reset(); } });
  function best() { let max = 0; for (let i = 0; i < bars.length; i += 1) { let h = Infinity; for (let j = i; j < bars.length; j += 1) { h = Math.min(h, bars[j]); max = Math.max(max, h * (j - i + 1)); } } return max; }
  function render() { chart.replaceChildren(...bars.map((height, i) => { const b = actionButton(String(height), () => { selected = selected.includes(i) ? selected.filter((x) => x !== i) : [...selected, i].sort((a, c) => a - c); clearFeedback(shell); render(); }, "histogram-bar"); b.style.height = `${height * 24}px`; b.classList.toggle("is-selected", selected.includes(i)); return b; })); result.textContent = t(`แท่งที่เลือก: ${selected.length ? `${selected[0]}–${selected.at(-1) + 1}` : "ยังไม่เลือก"}`, `Selected bars: ${selected.length ? `${selected[0]}–${selected.at(-1) + 1}` : "none"}`); }
  function check() { const contiguous = selected.length && selected.every((x, i) => i === 0 || x === selected[i - 1] + 1); const area = contiguous ? Math.min(...selected.map((i) => bars[i])) * selected.length : 0; if (area === best()) { setStatus(shell, t("พบพื้นที่ใหญ่ที่สุดแล้ว!", "You found the largest rectangle!"), "success"); showFeedback(shell, "success", t(`พื้นที่ ${area}`, `Area ${area}`)); } else { setStatus(shell, t(`ช่วงที่เลือกมีพื้นที่ ${area}; ค่าสูงสุดคือ ${best()}`, `That selection has area ${area}; the maximum is ${best()}.`), "error"); showFeedback(shell, "error", t("เลือกแท่งที่ต่อเนื่องกันและลองช่วงอื่น", "Choose consecutive bars and try another range.")); } }
  function reset() { bars = Array.from({ length: randomInteger(Math.max(1, Math.ceil(maxBars / 2)), maxBars) }, () => randomInteger(1, maxHeight)); selected = []; clearFeedback(shell); render(); }
  render();
}
