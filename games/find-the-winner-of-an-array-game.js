import {
  DEFAULT_K,
  MAX_K,
  MAX_LENGTH,
  MAX_VALUE,
  MIN_K,
  MIN_LENGTH,
  buildWinnerSteps,
  randomizeBoard,
} from "./find-the-winner-of-an-array-game-core.js";
import {
  actionButton,
  answerPanel,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 950;

function statBox(label, value, accent = false) {
  const item = element("div", `awg-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "awg-stat-label", label), element("strong", "awg-stat-value", value));
  return item;
}

function playerChip(index, value, state) {
  const chip = element("div", `awg-chip ${state}`.trim());
  chip.append(element("span", "awg-chip-index", String(index + 1)));
  chip.append(element("strong", "awg-chip-value", String(value)));
  const label = t(`ผู้เล่น ${index + 1}: ค่า ${value}`, `Player ${index + 1}: strength ${value}`);
  chip.setAttribute("aria-label", label);
  chip.title = label;
  return chip;
}

function playerState(step, index) {
  if (step.kind === "intro") {
    if (index === 0) return "is-champion";
    if (index === 1) return "is-challenger";
    return "is-pending";
  }
  if (step.kind === "done") {
    if (step.values[index] === step.winner) return "is-winner is-champion";
    return index === step.champion ? "is-champion" : "is-seen";
  }
  if (index === step.index) {
    return step.championAfter === step.values[index] ? "is-champion is-challenger" : "is-challenger";
  }
  if (step.decided && step.championAfter === step.values[index]) return "is-winner is-champion";
  if (step.championAfter === step.values[index]) return "is-champion";
  if (step.championBefore === step.values[index]) return "is-lost";
  return index < step.index ? "is-seen" : "is-pending";
}

function fighterCard(label, value, note, badge = null) {
  const card = element("div", "awg-fighter");
  card.append(element("span", "awg-fighter-label", label));
  card.append(element("strong", "awg-fighter-value", String(value)));
  card.append(element("span", "awg-fighter-note", note));
  if (badge) card.append(element("span", `awg-fighter-badge ${badge.kind}`.trim(), badge.text));
  return card;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Find the Winner of an Array Game", "Find the Winner of an Array Game"),
    description: t(
      "จำลองการแข่งขันแบบต่อแถว: แชมป์ปัจจุบันเผชิญกับคนถัดไป ซึ่งคนที่ชนะต่อเนื่อง k เกมคือผู้ชนะ ถ้าไม่มีใครถึง k ค่าที่มากที่สุดจะเป็นผู้ชนะ",
      "Simulate a queue: the current champion faces the next player. The first to win k games in a row wins; if the array runs out first, the largest value wins.",
    ),
  });

  let values = [5, 1, 4, 3, 2];
  let k = DEFAULT_K;
  let maxLength = MAX_LENGTH;
  let maxK = MAX_K;
  let steps = buildWinnerSteps(values, k);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "awg-stats");
  const playersRow = element("div", "awg-players");
  const duel = element("div", "awg-duel");
  const meterDots = element("div", "awg-dots");
  const meterLabel = element("span", "awg-meter-label", "");
  const meter = element("div", "awg-meter");
  meter.append(meterDots, meterLabel);

  const stepCard = element("section", "awg-step-card");
  const stepKicker = element("p", "awg-kicker", "");
  const stepTitle = element("h3", "awg-step-title", "");
  const stepBody = element("p", "awg-step-body", "");
  const stepMath = element("p", "awg-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const logSection = element("section", "awg-log-section");
  const logTitle = element("p", "awg-log-title", t("ลำดับการแข่งขัน (คลิกเพื่อข้ามไปขั้นนั้น)", "Match log (click to jump)"));
  const logList = element("div", "awg-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, playersRow, stepCard, duel, meter, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("แชมป์ปัจจุบัน vs คนถัดไป", "Current champion vs next player"),
    t(
      "ผู้เล่นคนแรกเป็นแชมป์ แล้วลงแข่งกับคนถัดไปทีละคน ถ้าแชมป์เก่งกว่า จะสะสมสตรีคต่อเนื่อง ถ้าแพ้ ผู้ที่ชนะจะกลายเป็นแชมป์ใหม่และสตรีคเริ่มแค่ 1 ถ้ามีคนสะสมต่อเนื่อง k เกมจะชนะทันที ถ้าจบแถวโดยยังไม่มีใครถึง k ค่าที่มากที่สุดจะเป็นผู้ชนะ",
      "The first player is the champion and faces the next player one at a time. A champion with the larger value keeps the title and gains a win; a smaller value becomes the new champion with a streak of 1. Reach k wins in a row to win immediately; if the array runs out first, the largest value wins.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("หนึ่งแถวต่อกับรอบ", "One pass over the array"),
    t("แต่ละคนถูกเทียบกับแชมป์ปัจจุบันเพียงครั้งเดียว", "Each player is compared with the current champion once."),
    [
      [t("เวลา", "Time"), "O(n)", t("n = จำนวนคน", "n = number of players")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("เฉพาะตัวแปรแชมป์และสตรีค", "just the champion and the streak")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("จำนวนคนและค่า k", "Players and streak k"),
  );
  const lengthField = labelledInput(t(`เพดานจำนวนคน (${MIN_LENGTH}–${MAX_LENGTH})`, `Max players (${MIN_LENGTH}–${MAX_LENGTH})`), {
    type: "number",
    value: MAX_LENGTH,
    min: MIN_LENGTH,
    max: MAX_LENGTH,
    step: 1,
  });
  const kField = labelledInput(t(`เพดานค่า k (${MIN_K}–${MAX_K})`, `Max streak k (${MIN_K}–${MAX_K})`), {
    type: "number",
    value: MAX_K,
    min: MIN_K,
    max: MAX_K,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply & restart"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description",
    t(
      "ค่าที่เลือกใช้เป็นขอบเขตบนของการสุ่ม ขีดจำกัดของเกมคือ 10 คนและ k ≤ 10 (โจทย์ LeetCode กำหนดสูงกว่ามาก)",
      "The value you enter is the upper bound for randomized draws. Game caps are 10 players and k ≤ 10; the original LeetCode limits are much larger.",
    ),
  );
  lengthField.input.addEventListener("input", () => lengthField.input.setCustomValidity(""));
  kField.input.addEventListener("input", () => kField.input.setCustomValidity(""));
  settings.append(lengthField.label, kField.label, settingsHint, applyButton);

  const answer = answerPanel(shell, {
    title: t("ผู้ชนะของเกม", "The winner"),
    label: t("ค่าความแข็งของผู้ชนะ (เลขจำนวนเต็ม)", "Winner's strength value (whole number)"),
    placeholder: t("เช่น 5", "e.g. 5"),
    type: "number",
    min: 1,
    max: MAX_VALUE,
    step: 1,
    validate(raw) {
      const text = String(raw).trim();
      const value = Number(text);
      if (text === "" || !Number.isInteger(value)) {
        return { ok: false, message: t("ใส่เลขจำนวนเต็มให้ถูกก่อน", "Enter a whole number first.") };
      }
      const winner = steps[steps.length - 1].winner;
      if (value !== winner) {
        return { ok: false, message: t("ยังไม่ใช่ผู้ชนะ ลองดูสถานะปัจจุบันอีกครั้ง", "Not the winner yet — check the current state again.") };
      }
      return { ok: true, message: t(`ผู้ชนะคือ ${winner} — ตอบถูกต้อง!`, `The winner is ${winner} — correct!`) };
    },
  });

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.classList.remove("is-active");
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    clearFeedback(shell);
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
      if (stepIndex >= steps.length - 1) stopAuto();
    }, AUTO_DELAY_MS);
    render();
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    if (!answer.isSolved()) clearFeedback(shell);
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    if (!answer.isSolved()) clearFeedback(shell);
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    render();
  }

  function randomize() {
    stopAuto();
    const board = randomizeBoard(Math.random, maxLength, maxK);
    values = board.values;
    k = board.k;
    rebuild();
  }

  function rebuild() {
    steps = buildWinnerSteps(values, k);
    stepIndex = 0;
    answer.reset();
    render();
  }

  function applySettings() {
    const nextMaxLength = lengthField.input.valueAsNumber;
    const nextMaxK = kField.input.valueAsNumber;
    lengthField.input.setCustomValidity(
      Number.isInteger(nextMaxLength) && nextMaxLength >= MIN_LENGTH && nextMaxLength <= MAX_LENGTH
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_LENGTH}–${MAX_LENGTH}`, `Enter a whole number from ${MIN_LENGTH} to ${MAX_LENGTH}.`),
    );
    kField.input.setCustomValidity(
      Number.isInteger(nextMaxK) && nextMaxK >= MIN_K && nextMaxK <= MAX_K
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_K}–${MAX_K}`, `Enter a whole number from ${MIN_K} to ${MAX_K}.`),
    );
    if (!lengthField.input.reportValidity() || !kField.input.reportValidity()) {
      setStatus(shell, t("การตั้งค่าไม่ถูก ใช้ค่าเดิมก่อน", "Invalid settings — keeping the current board."), "error");
      return;
    }
    stopAuto();
    maxLength = nextMaxLength;
    maxK = nextMaxK;
    const board = randomizeBoard(Math.random, maxLength, maxK);
    values = board.values;
    k = board.k;
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ต้องการชนะต่อเนื่อง", "Wins in a row"), String(step.k)),
      statBox(t("สต्रีคปัจจุบัน", "Current streak"), step.kind === "done" ? `${step.k} / ${step.k}` : `${step.streakAfter ?? step.streak ?? 0} / ${step.k}`, done),
      statBox(t("เกมที่เล่นแล้ว", "Comparisons"), String(step.comparisons ?? 0)),
      statBox(t("คนเหลือในแถว", "Players left"), String(step.kind === "done" ? 0 : Math.max(0, step.n - (step.nextIndex ?? step.index + 1)))),
    );

    playersRow.replaceChildren(...step.values.map((value, index) => playerChip(index, value, playerState(step, index))));

    if (step.kind === "done") {
      const result = element("div", "awg-result");
      result.append(element("p", "awg-result-eyebrow", t("ผลลัพธ์", "Result")));
      result.append(element("p", "awg-result-value", String(step.winner)));
      result.append(
        element(
          "p",
          "awg-result-note",
          step.reason === "k-streak"
            ? t(`ชนะต่อเนื่อง ${step.k} เกม`, `won ${step.k} games in a row`)
            : t(`ไม่มีใครชนะต่อเนื่อง ${step.k} ครั้ง ค่าที่มากที่สุดคือผู้ชนะ`, `nobody reached ${step.k} in a row, so the largest value wins`),
        ),
      );
      duel.replaceChildren(result);
    } else {
      const isIntro = step.kind === "intro";
      const champion = isIntro ? step.champion : step.championAfter;
      const championNote = isIntro
        ? t("ตำแหน่งเริ่มต้น", "Starting position")
        : t(`สตรีค ${step.streakBefore} → ${step.streakAfter} / ${step.k}`, `streak ${step.streakBefore} → ${step.streakAfter} / ${step.k}`);
      const challenger = isIntro ? step.values[1] : step.challenger;
      const challengerNote = isIntro
        ? t("คนถัดไปในแถว", "Next in line")
        : step.championWon
          ? t(`แพ้ · สต्रีค ${step.streakBefore} → ${step.streakAfter}`, `lost · streak ${step.streakBefore} → ${step.streakAfter}`)
          : t(`ชนะ · สต्रีค 1 / ${step.k}`, `won · streak 1 / ${step.k}`);
      const versus = isIntro
        ? "vs"
        : `${Math.max(step.championBefore, step.challenger)} > ${Math.min(step.championBefore, step.challenger)}`;
      duel.replaceChildren(
        fighterCard(
          isIntro ? t("แชมป์ปัจจุบัน", "Current champion") : t("แชมป์หลังเทียบ", "Champion after comparison"),
          champion,
          championNote,
          isIntro ? null : { kind: step.decided ? "is-win" : "", text: step.decided ? t("ผู้ชนะ", "Winner") : "" },
        ),
        element("div", "awg-versus", versus),
        fighterCard(t("คนถัดไป", "Next challenger"), challenger, challengerNote),
      );
    }

    meterDots.replaceChildren(
      ...Array.from({ length: step.k }, (_, index) => {
        const filled = index < (step.kind === "done" ? step.k : step.streakAfter ?? 0);
        const dot = element("span", `awg-dot${filled ? " is-filled" : ""}`);
        dot.setAttribute("aria-hidden", "true");
        return dot;
      }),
    );
    meterLabel.textContent =
      step.kind === "done"
        ? step.reason === "k-streak"
          ? t(`ติดต่อกัน ${step.k} ครั้ง`, `${step.k} in a row`)
          : t(`ไม่ถึง ${step.k} ครั้ง — ค่าสูงสุดชนะ`, `below ${step.k} in a row — the largest value wins`)
        : t(`สตรีค ${step.streakAfter ?? step.streak ?? 0} / ${step.k}`, `streak ${step.streakAfter ?? step.streak ?? 0} / ${step.k}`);

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(`มี ${step.n} คน ต้องชนะต่อเนื่อง ${step.k} เกม`, `${step.n} players, first to ${step.k} wins in a row`);
      stepBody.textContent = t(
        `คนแรก (ค่า ${step.champion}) เป็นแชมป์ แล้วจะลงแข่งกับคนถัดไปเรื่อย ๆ`,
        `Player 1 (strength ${step.champion}) starts as champion and faces the next player in turn.`,
      );
      stepMath.textContent = `champion = ${step.champion},  streak = 0 / ${step.k}`;
    } else if (step.kind === "compare") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} · เปรียบเทียบ`, `Step ${stepIndex} · Compare`);
      stepTitle.textContent = t(`เทียบ ${step.championBefore} กับ ${step.challenger}`, `Compare ${step.championBefore} vs ${step.challenger}`);
      stepBody.textContent = step.championWon
        ? t(
            `${step.championBefore} เก่งกว่า ${step.challenger} จงยืนเป็นแชมป์ สตรีค ${step.streakBefore} → ${step.streakAfter} / ${step.k}` +
              (step.decided ? ` ถึง ${step.k} ครั้ง — ${step.winner} เป็นผู้ชนะ!` : ""),
            `${step.championBefore} beats ${step.challenger}, so it keeps the title: streak ${step.streakBefore} → ${step.streakAfter} / ${step.k}` +
              (step.decided ? ` Reached ${step.k} — ${step.winner} wins!` : ""),
          )
        : t(
            `${step.challenger} เก่งกว่า ${step.championBefore} จึงเป็นแชมป์ใหม่ สตรีคเริ่มที่ 1 / ${step.k}` +
              (step.decided ? ` ถึง ${step.k} ครั้ง — ${step.winner} เป็นผู้ชนะ!` : ""),
            `${step.challenger} beats ${step.championBefore}, so it becomes the new champion with a streak of 1 / ${step.k}` +
              (step.decided ? ` Reached ${step.k} — ${step.winner} wins!` : ""),
          );
      stepMath.textContent = `${step.championBefore} vs ${step.challenger} → champion ${step.championAfter}, streak ${step.streakBefore}→${step.streakAfter}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`ผู้ชนะ: ${step.winner}`, `Winner: ${step.winner}`);
      stepBody.textContent =
        step.reason === "k-streak"
          ? t(`${step.winner} ชนะต่อเนื่อง ${step.k} เกม จนเป็นผู้ชนะ`, `${step.winner} won ${step.k} games in a row and took the match.`)
          : t(
              `ไม่มีใครชนะต่อเนื่อง ${step.k} ครั้ง แชมป์สุดท้ายมีค่าสูงสุด (${step.maxValue}) จึงเป็นผู้ชนะ`,
              `Nobody reached ${step.k} wins in a row, so the last champion — the maximum value ${step.maxValue} — wins.`,
            );
      stepMath.textContent =
        step.reason === "k-streak"
          ? `winner = ${step.winner},  streak = ${step.k} / ${step.k}`
          : `max(values) = ${step.maxValue},  winner = ${step.winner}`;
      showFeedback(shell, "success", t(`ผู้ชนะคือ ${step.winner}`, `The winner is ${step.winner}`));
    }

    logList.replaceChildren(
      ...steps.map((entry, index) => {
        const button = element("button", `awg-log-chip${index === stepIndex ? " is-current" : ""}`);
        button.type = "button";
        button.textContent =
          entry.kind === "intro"
            ? t("เริ่ม", "Start")
            : entry.kind === "done"
              ? t("สรุป", "Result")
              : `${entry.championBefore}>${entry.challenger}`;
        button.setAttribute(
          "aria-label",
          t(`ขั้นที่ ${index + 1}: ${entry.kind === "compare" ? `${entry.championBefore} vs ${entry.challenger}` : entry.kind === "done" ? `ผู้ชนะ ${entry.winner}` : "เริ่มต้น"}`, `Step ${index + 1}: ${entry.kind === "compare" ? `${entry.championBefore} vs ${entry.challenger}` : entry.kind === "done" ? `winner ${entry.winner}` : "start"}`),
        );
        button.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          if (!answer.isSolved()) clearFeedback(shell);
          render();
        });
        return button;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`สรุป · ผู้ชนะ ${step.winner}`, `Result · winner ${step.winner}`)
        : t(`ขั้น ${stepIndex} / ${steps.length - 1} · สตรีค ${step.streakAfter ?? step.streak ?? 0} / ${step.k}`, `Step ${stepIndex} / ${steps.length - 1} · streak ${step.streakAfter ?? step.streak ?? 0} / ${step.k}`),
      done ? "success" : "",
    );
  }

  render();
}