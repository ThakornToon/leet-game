import { actionButton, clearFeedback, createGameShell, element, labelledInput, randomInteger, setStatus, showFeedback, sidePanel, settingsPanel, t } from "./shared.js";

export function solve(piles) {
  const n = piles.length;
  const suffix = Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + piles[i];
  const dp = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0));
  const moves = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0));
  const steps = [];
  for (let i = n - 1; i >= 0; i--) {
    for (let m = 1; m <= n; m++) {
      const choices = [];
      for (let x = 1; x <= Math.min(2 * m, n - i); x++) {
        const opponent = dp[i + x][Math.max(m, x)];
        choices.push({ x, opponent, score: suffix[i] - opponent });
      }
      const best = choices.reduce((a, b) => b.score > a.score ? b : a);
      dp[i][m] = best.score;
      moves[i][m] = best.x;
      steps.push({ i, m, choices, best });
    }
  }
  const turns = [];
  for (let i = 0, m = 1, player = 0; i < n; player = 1 - player) {
    const x = moves[i][m];
    const score = suffix[i] - suffix[i + x];
    turns.push({ i, m, x, score, player });
    i += x;
    m = Math.max(m, x);
  }
  return { dp, suffix, steps, turns };
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game II — หยิบกองตามค่า M", "Stone Game II — take piles with M"),
    description: t("ผลัดกันหยิบกองหินจากด้านหน้า ครั้งละ 1 ถึง 2M กอง เริ่ม M = 1 และอัปเดต M = max(M, X) เป้าหมายคือเก็บหินให้มากที่สุด", "Take turns taking 1 to 2M piles from the front. Start with M = 1 and update M = max(M, X). Maximize your stones."),
  });
  let piles = [2, 7, 9, 4, 4], data = solve(piles), step = 0;
  const board = element("div", "sgii-board");
  shell.board.append(board);
  const previous = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const next = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  let timer = null;
  const auto = actionButton(t("เล่นอัตโนมัติ", "Auto play"), () => {
    if (timer) return stop();
    auto.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    timer = setInterval(() => { move(1); if (step === total()) stop(); }, 1100);
  }, "button-secondary");
  const result = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => { stop(); step = total(); render(); }, "button-outline");
  const restart = actionButton(t("เริ่มใหม่", "Restart"), () => { stop(); step = 0; render(); }, "button-outline");
  const random = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), () => {
    const n = size.input.valueAsNumber;
    if (!Number.isInteger(n) || n < 2 || n > 8) { size.input.reportValidity(); return; }
    stop(); piles = Array.from({ length: n }, () => randomInteger(1, 12)); data = solve(piles); step = 0; render();
  }, "button-outline");
  shell.actions.append(previous, next, auto, result, restart, random);
  sidePanel(shell.sidebar, t("แนวคิด DP", "DP idea"), t("คะแนนสูงสุดของผู้เล่นที่ถึงตา", "Maximum score for the current player"), t("dp[i][M] คือหินมากที่สุดที่ผู้เล่นปัจจุบันเก็บได้จากกอง i เป็นต้นไป ลองทุก X แล้วใช้ผลรวมหินที่เหลือ ลบคะแนนที่คู่แข่งจะเก็บได้", "dp[i][M] is the most stones the current player can collect from index i. Try each X and subtract the opponent’s best score from the remaining sum."));
  const settings = settingsPanel(shell.sidebar, t("ตั้งค่าการสุ่ม", "Randomization"), t("จำนวนกองหิน", "Number of piles"));
  const size = labelledInput(t("จำนวนกอง (2–8)", "Pile count (2–8)"), { type: "number", value: 5, min: 2, max: 8, step: 1 });
  settings.append(size.label);
  function total() { return data.steps.length + data.turns.length; }
  function stop() { if (timer) clearInterval(timer); timer = null; auto.textContent = t("เล่นอัตโนมัติ", "Auto play"); }
  function move(delta) { step = Math.max(0, Math.min(total(), step + delta)); render(); }
  function render() {
    clearFeedback(shell);
    const current = step > 0 && step <= data.steps.length ? data.steps[step - 1] : null;
    const turnIndex = step - data.steps.length - 1;
    const turn = data.turns[turnIndex];
    const start = current?.i ?? turn?.i ?? 0;
    const m = current?.m ?? turn?.m ?? 1;
    board.replaceChildren();
    const row = element("div");
    row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:12px 0";
    piles.forEach((v, i) => {
      const tile = element("div", "", String(v));
      tile.style.cssText = "padding:14px;border:2px solid var(--border-color,#94a3b8);border-radius:10px;font-weight:bold";
      if (i < start) tile.style.opacity = ".35";
      else if (i < start + Math.min(2 * m, piles.length - start)) tile.style.borderColor = "#16a34a";
      row.append(tile);
    });
    board.append(element("h3", "", t("กองหินจากซ้ายไปขวา", "Piles from left to right")), row);
    board.append(element("p", "", `M = ${m} · ` + t(`หยิบได้สูงสุด ${Math.min(2*m, piles.length-start)} กอง`, `Take up to ${Math.min(2*m, piles.length-start)} piles`)));
    if (current) {
      board.append(element("h3", "", `dp[${current.i}][${current.m}]`));
      current.choices.forEach(c => board.append(element("p", "", `X = ${c.x} · ${data.suffix[start]} − ${c.opponent} = ${c.score}` + (c === current.best ? t(" ✓ ดีที่สุด", " ✓ Best") : ""))));
    } else if (turn) {
      board.append(element("p", "", t(`ผู้เล่น ${turn.player + 1} หยิบ ${turn.x} กอง ได้ ${turn.score} หิน`, `Player ${turn.player + 1} takes ${turn.x} piles for ${turn.score} stones.`)));
    } else board.append(element("p", "", t("เริ่มคำนวณจากกองท้ายย้อนกลับ เพื่อรู้คะแนนของตาถัดไปก่อน", "Compute backwards so future scores are available first.")));
    const table = element("table");
    table.style.cssText = "width:100%;text-align:center;border-collapse:collapse";
    table.append(element("caption", "", t("ตาราง DP ที่คำนวณแล้ว", "Computed DP table")));
    const header = element("tr"); header.append(element("th", "", "i / M"));
    piles.forEach((_, j) => header.append(element("th", "", String(j + 1))));
    table.append(header);
    piles.forEach((_, i) => {
      const tr = element("tr"); tr.append(element("th", "", String(i)));
      piles.forEach((_, j) => {
        const computed = step >= (piles.length - 1 - i) * piles.length + j + 1;
        const td = element("td", "", computed ? String(data.dp[i][j+1]) : "·");
        td.style.padding = "6px";
        if (current?.i === i && current.m === j+1) td.style.background = "#86efac";
        tr.append(td);
      }); table.append(tr);
    });
    board.append(table);
    setStatus(shell, t(`ขั้น ${step} / ${total()}`, `Step ${step} / ${total()}`));
    previous.disabled = step === 0; next.disabled = result.disabled = auto.disabled = step === total();
    if (step === total()) {
      stop();
      showFeedback(shell, "success", t(`ผู้เล่นแรกเก็บได้มากที่สุด ${data.dp[0][1]} หิน`, `The first player can collect ${data.dp[0][1]} stones.`));
    }
  }
  render();
}
