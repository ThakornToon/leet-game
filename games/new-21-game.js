import { actionButton, createGameShell, element, setStatus, showFeedback, settingsPanel, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: "New 21 Game",
    description: t(
      "ดูทีละแต้มว่าความน่าจะเป็นสะสมอย่างไร: จั่วเลข 1 ถึง W ขณะคะแนนยังน้อยกว่า K แล้วหยุดเมื่อถึง K",
      "See how probability builds score by score: draw 1 through W while below K, then stop once the score reaches K.",
    ),
  });
  const summary = element("div", "new21-summary");
  const scoreTrack = element("div", "new21-track");
  const stepTitle = element("h3", "new21-step-title");
  const explanation = element("p", "new21-explanation");
  const windowView = element("section", "new21-window");
  const chart = element("div", "new21-chart");
  const answer = element("div", "new21-answer");
  shell.board.append(summary, scoreTrack, stepTitle, explanation, windowView, chart, answer);

  let params = { n: 21, k: 17, w: 10 };
  let states = [];
  let index = 0;
  let timer = null;

  const previous = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const auto = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const result = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => { index = states.length - 1; render(); }, "button-outline");
  const restart = actionButton(t("เริ่มใหม่", "Restart"), () => { stopAuto(); index = 0; render(); }, "button-outline");
  const random = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previous, next, auto, result, restart, random);

  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าเกม", "Game settings"), t("เลือกขอบเขตแต้ม", "Set score limits"));
  const fields = [
    makeField("N", t("แต้มสูงสุดที่ชนะได้", "Highest winning score"), 21, 0, 40),
    makeField("K", t("เริ่มหยุดจั่วเมื่อถึง", "Stop drawing at"), 17, 0, 35),
    makeField("W", t("แต้มที่สุ่มได้: 1 ถึง W", "Draw values: 1 to W"), 10, 1, 15),
  ];
  fields.forEach((field) => settings.append(field.label));
  const apply = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply and restart"), applySettings, "button-outline");
  settings.append(apply);
  sidePanel(shell.sidebar, t("กติกาและแนวคิด", "Rules and idea"), t("เฉลี่ยจากแต้มก่อนหน้า", "Average the previous scores"), t(
    "ถ้าแต้มยังต่ำกว่า K ผู้เล่นจั่วเลข 1–W ด้วยโอกาสเท่ากัน คะแนนตั้งแต่ K ขึ้นไปหยุดทันที dp[x] คือโอกาสที่จะมาถึงแต้ม x",
    "While the score is below K, draw 1–W with equal chance. Scores at or above K stop. dp[x] is the chance of reaching score x.",
  ));
  const recurrence = sidePanel(shell.sidebar, t("สูตรทีละขั้น", "Step-by-step formula"), "dp[x] = window / W", t(
    "window รวมโอกาสของแต้มก่อนหน้า x−W ถึง x−1 ที่ยังจั่วต่อได้ เมื่อขยับ x ไปข้างหน้า เราเพิ่มแต้มใหม่และตัดแต้มที่พ้นหน้าต่างออก",
    "window sums the chances from x−W through x−1 that can still draw. As x advances, add the new score and remove the score that leaves the window.",
  ));
  recurrence.append(element("p", "module-side-description", t("เวลา O(N + W) · หน่วยความจำ O(N + W)", "Time O(N + W) · Space O(N + W)")));

  function makeField(name, labelText, value, min, max) {
    const label = element("label", "module-field");
    label.append(element("span", "module-field-label", `${name} · ${labelText}`));
    const input = element("input");
    input.type = "number"; input.min = String(min); input.max = String(max); input.step = "1"; input.value = String(value);
    label.append(input);
    return { label, input, min, max };
  }

  function applySettings() {
    const values = fields.map(({ input, min, max }) => Number(input.value));
    if (values.some((value, i) => !Number.isInteger(value) || value < fields[i].min || value > fields[i].max)) {
      setStatus(shell, t("ตรวจช่วงค่า: N 0–40, K 0–35 และ W 1–15", "Check the ranges: N 0–40, K 0–35, and W 1–15."), "error");
      return;
    }
    if (values[0] < values[1] - 1) {
      setStatus(shell, t("N ควรไม่น้อยกว่า K−1 เพื่อให้มีโอกาสชนะ", "N should be at least K−1 to allow a chance to win."), "error");
      return;
    }
    params = { n: values[0], k: values[1], w: values[2] };
    reset();
  }

  function randomize() {
    stopAuto();
    const k = 5 + Math.floor(Math.random() * 15);
    params = { k, n: k - 1 + Math.floor(Math.random() * 13), w: 3 + Math.floor(Math.random() * 10) };
    syncFields(); reset();
  }

  function syncFields() {
    [params.n, params.k, params.w].forEach((value, i) => { fields[i].input.value = String(value); });
  }

  function reset() {
    stopAuto(); index = 0; states = buildStates(params); render();
    setStatus(shell, t("เริ่มจากคะแนน 0 ซึ่งมีโอกาส 100%", "Start at score 0 with 100% probability."));
    shell.feedback.hidden = true;
  }

  function buildStates({ n, k, w }) {
    const limit = k + w - 1;
    const dp = Array(limit + 1).fill(0); dp[0] = 1;
    if (k === 0) return [{ score: 0, dp, window: 1, outcome: 1 }];
    let window = 1;
    const list = [{ score: 0, dp: [...dp], window, outcome: 0 }];
    for (let score = 1; score <= limit; score += 1) {
      const calculationWindow = window;
      dp[score] = calculationWindow / w;
      if (score < k) window += dp[score];
      const outcome = score >= k && score <= n ? dp[score] : 0;
      list.push({ score, dp: [...dp], window: calculationWindow, outcome });
      window -= dp[score - w] || 0;
    }
    return list;
  }

  function move(delta) {
    index = Math.max(0, Math.min(states.length - 1, index + delta)); render();
    setStatus(shell, index === states.length - 1 ? t("ไล่ครบทุกแต้มแล้ว", "All scores have been processed.") : t(`กำลังคำนวณแต้ม ${states[index].score}`, `Processing score ${states[index].score}.`));
  }

  function toggleAuto() {
    if (timer) { stopAuto(); return; }
    if (index >= states.length - 1) index = 0;
    auto.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    timer = setInterval(() => { if (index >= states.length - 1) { stopAuto(); return; } move(1); }, 700);
  }

  function stopAuto() {
    if (timer) clearInterval(timer);
    timer = null; auto.textContent = t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const state = states[index];
    const total = state.dp.reduce((sum, probability) => sum + probability, 0);
    const winning = states.at(-1).dp.slice(params.k, params.n + 1).reduce((sum, probability) => sum + probability, 0);
    summary.replaceChildren(
      metric("N", params.n), metric("K", params.k), metric("W", params.w),
      metric(t("โอกาสชนะ", "Win chance"), `${(winning * 100).toFixed(2)}%`),
    );
    scoreTrack.replaceChildren();
    for (let score = 0; score <= params.k + params.w - 1; score += 1) {
      const chip = element("span", "new21-score", String(score));
      if (score === state.score) chip.classList.add("is-current");
      if (score >= params.k) chip.classList.add(score <= params.n ? "is-win" : "is-loss");
      scoreTrack.append(chip);
    }
    stepTitle.textContent = index === 0 ? t("จุดเริ่มต้น · คะแนน 0", "Start · score 0") : t(`ขั้น ${index} · พิจารณาคะแนน ${state.score}`, `Step ${index} · process score ${state.score}`);
    explanation.textContent = state.score === 0
      ? t("เริ่มที่ 0: โอกาส 100% จากนั้นแต่ละการจั่วมี W ผลลัพธ์ที่เป็นไปได้เท่ากัน", "Begin at 0 with 100% chance. Each draw then has W equally likely outcomes.")
      : state.score < params.k
        ? t(`เราหาโอกาสที่จะมาถึงแต้ม ${state.score} โดยนำโอกาสจากแต้มก่อนหน้าที่จั่วต่อได้มารวมกัน ได้ ${state.window.toFixed(4)} แล้วหาร ${params.w} เพราะมีเลขให้จั่ว ${params.w} แบบที่โอกาสเท่ากัน ผลคือ ${(state.dp[state.score] * 100).toFixed(2)}%`, `To find the chance of reaching score ${state.score}, add the chances from earlier scores that can still draw. Their total is ${state.window.toFixed(4)}. Divide by ${params.w} because there are ${params.w} equally likely draw values. The result is ${(state.dp[state.score] * 100).toFixed(2)}%.`)
        : state.score <= params.n
          ? t(`แต้ม ${state.score} ถึงเกณฑ์หยุดและไม่เกิน N=${params.n}: จบด้วยชัยชนะ เพิ่มโอกาส ${(state.dp[state.score] * 100).toFixed(2)}%`, `Score ${state.score} reaches the stop threshold and is within N=${params.n}: it wins, adding ${(state.dp[state.score] * 100).toFixed(2)}%.`)
          : t(`แต้ม ${state.score} เกิน N=${params.n}: จบเกมและแพ้ โอกาสนี้ไม่รวมในคำตอบ`, `Score ${state.score} exceeds N=${params.n}: the game ends in a loss and is excluded from the answer.`);
    renderWindow(state);
    chart.replaceChildren();
    const maxProb = Math.max(...state.dp.slice(0, params.k), 0.001);
    state.dp.forEach((probability, score) => {
      const row = element("div", "new21-bar-row");
      const label = element("span", "new21-bar-label", String(score));
      const rail = element("span", "new21-bar-rail");
      const bar = element("span", "new21-bar");
      bar.style.width = `${probability ? Math.max(1, probability / maxProb * 100) : 0}%`;
      if (score === state.score) bar.classList.add("is-current");
      if (score >= params.k) bar.classList.add(score <= params.n ? "is-win" : "is-loss");
      rail.append(bar);
      const value = element("span", "new21-bar-value", `${(probability * 100).toFixed(2)}%`);
      row.append(label, rail, value); chart.append(row);
    });
    answer.textContent = t(`โอกาสชนะรวม = ${winning.toFixed(6)} (${(winning * 100).toFixed(2)}%) · ผลรวมโอกาสที่คำนวณถึงตอนนี้ ${total.toFixed(4)}`, `Total win probability = ${winning.toFixed(6)} (${(winning * 100).toFixed(2)}%) · probability mass processed so far ${total.toFixed(4)}`);
    previous.disabled = index === 0;
    next.disabled = index === states.length - 1;
    result.disabled = index === states.length - 1;
    if (index === states.length - 1) showFeedback(shell, "success", t("คำตอบสุดท้ายคือโอกาสที่คะแนนหยุดอยู่ระหว่าง K ถึง N รวมกัน", "The final answer sums the probabilities of stopping from K through N."));
  }

  function renderWindow(state) {
    windowView.replaceChildren();
    windowView.append(element("h3", "new21-window-title", t("หน้าต่างที่กำลังเฉลี่ย", "The active sliding window")));
    const start = Math.max(0, state.score - params.w);
    const end = state.score === 0 ? 0 : state.score - 1;
    const slots = element("div", "new21-window-slots");
    const terms = [];
    for (let score = start; score <= end; score += 1) {
      if (score >= params.k) continue;
      const probability = state.dp[score] || 0;
      const slot = element("div", "new21-window-slot");
      if (score === start && state.score >= params.w && state.score > 0) slot.classList.add("is-leaving");
      if (score === end) slot.classList.add("is-latest");
      slot.append(element("span", "new21-window-index", `dp[${score}]`));
      slot.append(element("strong", "new21-window-value", probability.toFixed(4)));
      if (score === start && state.score >= params.w && state.score > 0) slot.append(element("small", "", t("เลื่อนออก", "leaves next")));
      slots.append(slot);
      terms.push(probability);
    }
    if (!terms.length) slots.append(element("p", "new21-window-empty", t("ยังไม่มีแต้มก่อนหน้า · window = 0", "No earlier scores yet · window = 0")));
    windowView.append(slots);
    const sum = terms.reduce((total, probability) => total + probability, 0);
    const formula = state.score === 0
      ? t("เริ่มต้น: dp[0] = 1.0000", "Initial state: dp[0] = 1.0000")
      : t(`รวมโอกาสจากแต้มก่อนหน้าได้ ${sum.toFixed(4)} จากนั้นหาร ${params.w} (เลขที่จั่วได้มี ${params.w} แบบ) จึงมาถึงแต้ม ${state.score} ด้วยโอกาส ${(state.dp[state.score] || 0).toFixed(4)} หรือ ${((state.dp[state.score] || 0) * 100).toFixed(2)}%`, `Add the chances from the earlier scores to get ${sum.toFixed(4)}. Then divide by ${params.w} (the number of possible draw values). The chance of reaching score ${state.score} is ${(state.dp[state.score] || 0).toFixed(4)}, or ${((state.dp[state.score] || 0) * 100).toFixed(2)}%.`);
    windowView.append(element("p", "new21-window-formula", formula));
    if (state.score > 0) {
      const transition = state.score < params.k
        ? t(`ขั้นถัดไป: เพิ่ม dp[${state.score}] เข้า window`, `Next: add dp[${state.score}] to the window`)
        : t("แต้มนี้ถึง K แล้ว จึงหยุดจั่วและไม่เพิ่มเข้า window", "This score has reached K, so drawing stops and it is not added to the window.");
      const leaving = state.score >= params.w && state.score - params.w < params.k
        ? t(`จากนั้นเลื่อนซ้าย: ตัด dp[${state.score - params.w}] ออก`, `Then slide left: remove dp[${state.score - params.w}]`)
        : t("ยังไม่มีช่องเก่าพ้นหน้าต่าง", "No older score has left the window yet.");
      windowView.append(element("p", "new21-window-transition", `${transition} · ${leaving}`));
    }
  }

  function metric(label, value) { const item = element("div", "new21-metric"); item.append(element("span", "", String(label)), element("strong", "", String(value))); return item; }
  reset();
}
