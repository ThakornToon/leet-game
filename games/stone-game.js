import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, showFeedback, sidePanel, settingsPanel, t } from "./shared.js";

const MIN_STONES = 4;
const MAX_STONES = 10;
const SAMPLE = [5, 3, 4, 5];

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game — เลือกหินจากปลายแถว", "Stone Game — pick from either end"),
    description: t("ผลัดกันหยิบหินจากซ้ายหรือขวา เป้าหมายคือทำคะแนนให้มากกว่าอีกฝ่าย ดูวิธีเติมตาราง DP ทีละช่วงเพื่อหาผลลัพธ์ที่ดีที่สุด", "Take a pile from the left or right end on each turn. Build the DP table one interval at a time to see how optimal play decides the winner."),
  });
  let piles = [...SAMPLE], states = [], step = 0;
  const row = element("div", "stone-game-row");
  const progress = element("p", "stone-game-progress");
  const explanation = element("p", "stone-game-explanation");
  const tableTitle = element("h3", "", t("ตาราง DP: ค่าของช่วงหิน", "DP table: value of each interval"));
  const table = element("div", "stone-game-table");
  shell.board.append(row, progress, explanation, tableTitle, table);
  const previous = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const result = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => { step = states.length; render(); }, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previous, next, result, restartButton, randomButton);
  sidePanel(shell.sidebar, t("แนวคิด DP", "DP idea"), t("ส่วนต่างคะแนนที่ทำได้ดีที่สุด", "Best achievable score difference"), t("dp[i][j] คือคะแนนปัจจุบันของผู้เล่นที่ถึงตา ลบคะแนนอีกฝ่าย เมื่อเหลือกองปลายแถว i ถึง j ให้เลือกซ้ายหรือขวา แล้วหักคำตอบของคู่แข่งในช่วงที่เหลือ", "dp[i][j] is the best score difference the current player can force from piles i through j. Choose either end, then subtract the opponent’s best result on the remaining interval."));
  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าการสุ่ม", "Randomization"), t("จำนวนกองหิน", "Number of piles"));
  const sizeField = labelledInput(t(`จำนวนกอง (${MIN_STONES}–${MAX_STONES})`, `Pile count (${MIN_STONES}–${MAX_STONES})`), { type: "number", value: 6, min: MIN_STONES, max: MAX_STONES, step: 1 });
  settings.append(sizeField.label, element("p", "module-side-description", t("ค่าสุ่มของแต่ละกองอยู่ระหว่าง 1 ถึง 10", "Each randomized pile has a value from 1 to 10.")));
  function build() { const n = piles.length; const dp = Array.from({ length: n }, () => Array(n).fill(0)); states = []; for (let len = 1; len <= n; len++) for (let i = 0; i + len <= n; i++) { const j = i + len - 1; const left = piles[i] - (i + 1 <= j ? dp[i + 1][j] : 0); const right = piles[j] - (i <= j - 1 ? dp[i][j - 1] : 0); dp[i][j] = Math.max(left, right); states.push({ dp: dp.map(r => [...r]), i, j, left, right, value: dp[i][j] }); } }
  function render() { const state = states[Math.max(0, step - 1)]; row.replaceChildren(...piles.map((v, i) => element("span", `stone-game-pile${state && (i === state.i || i === state.j) ? " is-active" : ""}`, String(v)))); progress.textContent = t(`ขั้น ${step} / ${states.length} · เติมช่วงยาว ${state ? state.j - state.i + 1 : 1}`, `Step ${step} / ${states.length} · filling interval length ${state ? state.j - state.i + 1 : 1}`); explanation.textContent = state ? t(`ช่วง [${state.i}, ${state.j}]: หยิบซ้ายได้ส่วนต่าง ${piles[state.i]} − ${state.i < state.j ? state.dp[state.i + 1][state.j] : 0} = ${state.left}; หยิบขวาได้ ${piles[state.j]} − ${state.i < state.j ? state.dp[state.i][state.j - 1] : 0} = ${state.right} → เลือกค่ามากสุด ${state.value}`, `Interval [${state.i}, ${state.j}]: left gives ${state.left}; right gives ${state.right} → keep the maximum ${state.value}.`) : t("เริ่มจากช่วงสั้นที่สุด: เมื่อเหลือกองเดียว ส่วนต่างเท่ากับค่ากองนั้น.", "Start with the shortest intervals: a single remaining pile has a difference equal to its value."); table.style.setProperty("--stone-cols", String(piles.length)); table.replaceChildren(); table.append(element("span", "stone-game-axis", "i\\j")); for (let j = 0; j < piles.length; j++) table.append(element("span", "stone-game-axis", String(j))); for (let i = 0; i < piles.length; i++) { table.append(element("span", "stone-game-axis", String(i))); for (let j = 0; j < piles.length; j++) { const done = step >= states.findIndex(s => s.i === i && s.j === j) + 1; const cell = element("span", `stone-game-cell${i <= j && state && state.i === i && state.j === j ? " is-active" : ""}${i > j ? " is-empty" : ""}`, i <= j && done ? String(states[states.length - 1].dp[i][j]) : i > j ? "" : "·"); table.append(cell); } } previous.disabled = step === 0; next.disabled = step >= states.length; result.disabled = step >= states.length; if (step >= states.length) { const diff = states.at(-1).value; const msg = diff > 0 ? t(`ผู้เล่นคนแรกชนะด้วยส่วนต่าง ${diff}`, `The first player wins by ${diff}.`) : t("ผู้เล่นคนแรกเสมอเมื่อเล่นดีที่สุด", "The first player can at least tie with optimal play."); setStatus(shell, msg, "success"); showFeedback(shell, "success", msg); } }
  function move(d) { step = Math.max(0, Math.min(states.length, step + d)); clearFeedback(shell); render(); }
  function restart() { step = 0; clearFeedback(shell); build(); render(); setStatus(shell, t("เริ่มการแสดงทีละขั้นใหม่", "Walkthrough restarted.")); }
  function randomize() { const n = sizeField.input.valueAsNumber; sizeField.input.setCustomValidity(Number.isInteger(n) && n >= MIN_STONES && n <= MAX_STONES ? "" : t(`ใส่จำนวนเต็ม ${MIN_STONES}–${MAX_STONES}`, `Enter a whole number from ${MIN_STONES} to ${MAX_STONES}.`)); if (!sizeField.input.reportValidity()) return; piles = Array.from({ length: n }, () => randomInteger(1, 10)); restart(); }
  build(); render(); setStatus(shell, t("ตารางพร้อมแล้ว เริ่มดูขั้นแรกได้เลย", "The table is ready. Start with the first step."));
}
