
import {
  MAX_N,
  MIN_N,
  buildSteps,
  randomizeDivisorGameN,
} from "./divisor-game-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  setStatus,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 900;

function statBox(label, value, accent = false) {
  const item = element("div", `dg-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "dg-stat-label", label), element("strong", "dg-stat-value", value));
  return item;
}

function chipRow(items, className = "dg-chips") {
  const row = element("div", className);
  items.forEach((item) => row.append(item));
  return row;
}

function dpCell(value) {
  const classes = ["dg-dp-cell"];
  if (value === null) classes.push("is-pending");
  else if (value) classes.push("is-win");
  else classes.push("is-loss");
  return element("span", classes.join(" "), value === null ? "·" : value ? "W" : "L");
}

function trackRow(n, current, through) {
  const row = element("div", "dg-track");
  row.setAttribute("role", "list");
  row.setAttribute("aria-label", t("เส้นทาง 1 ถึง n", "track from 1 to n"));
  for (let value = 1; value <= n; value += 1) {
    const classes = ["dg-track-dot"];
    if (value === current) classes.push("is-current");
    if (value <= through) classes.push("is-known");
    if (value === n) classes.push("is-answer");
    const dot = element("span", classes.join(" "), String(value));
    dot.setAttribute("role", "listitem");
    row.append(dot);
  }
  return row;
}

function moveChips(step) {
  const moves = step.candidates.map((move) => {
    const classes = ["dg-move"];
    if (move.wins) classes.push("is-winning");
    if (step.winningMove && move.x === step.winningMove.x) classes.push("is-chosen");
    return element("span", classes.join(" "), `${move.x} → ${move.to}`);
  });
  return chipRow(moves, "dg-moves");
}

function pathChips(step) {
  if (step.path.length === 0) {
    return element("span", "dg-path-empty", t("ยังไม่มีการเลือก", "no move yet"));
  }
  const chips = step.path.map((move) => element(
    "span",
    "dg-path-chip",
    `${move.player}: ${move.from} − ${move.x} = ${move.to}`,
  ));
  return chipRow(chips, "dg-path");
}

function divisorText(step) {
  if (step.candidates.length === 0) return t("—", "—");
  return step.candidates.map((move) => move.x).join(", ");
}

function buildMessage(step) {
  if (step.kind === "intro") {
    return t(
      "Alice เริ่มจาก n ต้องเลือกตัวหาร x ที่ x < n แล้วส่ง n − x ให้ Bob ใครไม่มีทางเลือก (เหลือ 1) ถือว่าแพ้",
      "Alice starts at n and must subtract a divisor x < n, passing n − x to Bob. A player with no move (left with 1) loses.",
    );
  }
  if (step.kind === "done") {
    return t(
      `ดึงตารางจนถึง n = ${step.n} ได้ dp[${step.n}] = ${step.value} — ${step.winner} ชนะ`,
      `Filled the table to n = ${step.n}: dp[${step.n}] = ${step.value} — ${step.winner} wins`,
    );
  }
  const rule = step.value
    ? t("มีทางที่ผู้เล่นคนนั้นบังคับให้ชนะได้", "some move leaves the opponent losing")
    : t("ทุกทางทำให้คู่แข่งชนะ", "every move leaves the opponent winning");
  return t(
    `n = ${step.current}: ตัวหาร ${divisorText(step)} → ${rule}`,
    `n = ${step.current}: divisors ${divisorText(step)} → ${rule}`,
  );
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Divisor Game — ตาราง DP จาก 1 ถึง n", "Divisor Game — fill the DP table from 1 to n"),
    description: t(
      "Alice กับ Bob เลือกแบบสมบูรณ์ (perfect play) ที่ n เริ่มต้น Alice เลือกตัวหาร x < n แล้วส่ง n − x ให้ Bob ใครเลือกไม่ได้คือแพ้ เล่นไปเรื่อย ๆ แล้วอ่านตาราง dp เพื่อดูว่าใครชนะ",
      "Alice and Bob play perfect play. Alice starts at n, subtracts a divisor x < n and passes n − x to Bob. With no move you lose. Play it out, then read the dp table to see who wins.",
    ),
  });

  let n = 8;
  let steps = buildSteps({ n });
  let stepIndex = 0;
  let autoTimer = null;

  const stats = element("div", "dg-stats");
  const stepCard = element("section", "dg-step-card");
  const stepKicker = element("p", "dg-step-kicker", "");
  const stepTitle = element("h3", "dg-step-title", "");
  const stepBody = element("p", "dg-step-body", "");
  const stepMath = element("p", "dg-step-math", "");
  const answerRow = element("div", "dg-answer-row");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath, answerRow);

  const track = element("div", "dg-track-wrap");
  const dpPanel = element("div", "dg-table-wrap");
  const logSection = element("section", "dg-log-section");
  const logTitle = element("p", "dg-log-title", t(
    "เส้นทางการเล่น (คลิกเพื่อข้ามไปขั้นนั้น)",
    "Play path (click to jump)",
  ));
  const logList = element("div", "dg-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(stats, stepCard, track, dpPanel, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), () => move(-1), "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => move(1), "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), jumpToDone, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), () => { stopAuto(); n = randomizeDivisorGameN(MAX_N); rebuild(); }, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("dp[x] = Alice ชนะหรือแพ้จาก x", "dp[x] = does Alice win starting from x"),
    t(
      "dp[x] = true ถ้ามีตัวหาร x′ ที่เหลือ x − x′ แล้ว Bob แพ้ (dp[x − x′] = false); ถ้าทุกตัวหารทำให้ Bob ชนะ dp[x] = false",
      "dp[x] = true when some divisor x′ leaves x − x′ with dp[x − x′] = false; if every divisor leaves Bob winning, dp[x] = false",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เติมตาราง n ช่อง", "Fill n cells"),
    t("แต่ละค่า x สแกนตัวหารที่เป็นไปได้ทั้งหมด", "Each x scans its possible divisors"),
    [
      [t("เวลา", "Time"), "O(n²)", t("สำหรับแต่ละ x ตรวจ x′ ทั้งหมด", "for each x, test every x′")],
      [t("หน่วยความจำ", "Space"), "O(n)", t("เก็บ dp[1..n] และตัวหาร", "store dp[1..n] and candidate moves")],
    ],
  );

  const randomizeField = element("label", "module-field");
  randomizeField.append(
    element("span", "module-field-label", t(`n (${MIN_N}–${MAX_N})`, `n (${MIN_N}–${MAX_N})`)),
  );
  const randomizeInput = element("input", "module-input");
  randomizeInput.type = "number";
  randomizeInput.min = String(MIN_N);
  randomizeInput.max = String(MAX_N);
  randomizeInput.step = "1";
  randomizeInput.value = String(n);
  randomizeField.append(randomizeInput);
  const applyButton = actionButton(
    t("ใช้ค่า n และสร้างเกมใหม่", "Apply n and start a new game"),
    () => {
      const value = randomizeInput.valueAsNumber;
      randomizeInput.setCustomValidity(
        Number.isInteger(value) && value >= MIN_N && value <= MAX_N
          ? ""
          : t(`ใส่จำนวนเต็ม ${MIN_N}–${MAX_N}`, `Enter a whole number from ${MIN_N} to ${MAX_N}.`),
      );
      if (!randomizeInput.reportValidity()) {
        setStatus(shell, t(`ค่า n ต้องเป็นจำนวนเต็ม ${MIN_N}–${MAX_N}`, `n must be an integer from ${MIN_N} to ${MAX_N}.`), "error");
        return;
      }
      stopAuto();
      n = value;
      rebuild();
    },
    "button-outline",
  );
  randomizeInput.addEventListener("input", () => randomizeInput.setCustomValidity(""));
  const settings = element("section", "custom-deal module-settings");
  settings.append(
    element("p", "section-label", t("ตั้งค่าการสุ่ม", "Randomization")),
    element("h2", "", t("เลือกค่า n เริ่มต้น", "Choose a starting n")),
    randomizeField,
    element("p", "module-side-description setting-range", t(
      "ค่าที่ใช้จริงอาจน้อยกว่าที่พิมพ์ถ้าเครื่องสุ่มเลือกค่าที่เล็กลง",
      "The actual n may be smaller than typed when the draw picks a smaller value.",
    )),
    applyButton,
  );
  shell.sidebar.append(settings);

  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    autoButton.textContent = t("เล่นอัตโนมัติ", "Auto play");
    autoButton.dataset.running = "false";
  }

  function rebuild() {
    stopAuto();
    steps = buildSteps({ n });
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function move(delta) {
    if (autoTimer !== null) stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    clearFeedback(shell);
    render();
  }

  function jumpToDone() {
    if (autoTimer !== null) stopAuto();
    stepIndex = steps.length - 1;
    clearFeedback(shell);
    render();
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      setStatus(shell, t("หยุดการเล่นอัตโนมัติ", "Auto play paused."));
      return;
    }
    if (stepIndex >= steps.length - 1) stepIndex = 0;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.dataset.running = "true";
    autoTimer = setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        setStatus(shell, t("จบการเดินอัตโนมัติ", "Auto play finished."));
        return;
      }
      stepIndex += 1;
      render();
    }, AUTO_DELAY_MS);
    setStatus(shell, t("กำลังเล่นอัตโนมัติ…", "Auto playing…"));
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
    setStatus(shell, t("เริ่มใหม่: เห็นตารางว่างและขั้นแรก", "Restarted: empty table and first step."));
  }

  function render() {
    const current = steps[stepIndex];
    const knownThrough = current.kind === "intro" ? 0 : current.current;
    const isDone = stepIndex === steps.length - 1;
    const isIntro = stepIndex === 0;

    stats.replaceChildren(
      statBox(t("n เริ่มต้น", "starting n"), String(n)),
      statBox(t("คำนวณแล้ว", "values filled"), String(knownThrough)),
      statBox(t("dp[n]", "dp[n]"), current.answer === null ? "—" : String(current.answer), true),
      statBox(t("ผู้ชนะ", "winner"), isDone ? current.winner : "—", true),
    );

    stepKicker.textContent = isIntro
      ? t("เริ่มต้น", "Intro")
      : isDone
        ? t("สรุป", "Result")
        : t(`ขั้นที่ ${stepIndex + 1} / ${steps.length}`, `Step ${stepIndex + 1} / ${steps.length}`);
    stepTitle.textContent = isIntro
      ? t("Alice เริ่มจาก n ต้องเลือกตัวหาร", "Alice starts at n and must subtract a divisor")
      : isDone
        ? t("สรุปตาราง dp จาก 1 ถึง n", "The finished dp table")
        : t(`dp[${current.current}] = ${current.value ? "true" : "false"}`, `dp[${current.current}] = ${current.value ? "true" : "false"}`);
    stepBody.textContent = buildMessage(current);
    stepMath.textContent = isDone
      ? t(
        `dp[n] = ${current.value} → ${current.winner} ชนะ`,
        `dp[n] = ${current.value} → ${current.winner} wins`,
      )
      : current.kind === "intro"
        ? t("dp[1] = false เพราะ 1 ไม่มีตัวหาร x < 1", "dp[1] = false because 1 has no divisor x < 1")
        : t(
          `${current.candidates.map((move) => `${move.x}: dp[${move.to}]=${move.nextWin}`).join("  ·  ")} → เลือกตัวที่ dp[next] = false`,
          `${current.candidates.map((move) => `${move.x}: dp[${move.to}]=${move.nextWin}`).join("  ·  ")} → pick one with dp[next] = false`,
        );

    track.replaceChildren(trackRow(n, isIntro || isDone ? null : current.current, knownThrough));

    dpPanel.replaceChildren();
    const head = element("div", "dg-dp-head");
    head.append(element("span", "dg-dp-corner"), element("span", "dg-dp-x", t("x", "x")), element("span", "dg-dp-x", t("dp[x]", "dp[x]")));
    dpPanel.append(head);
    for (let value = 1; value <= n; value += 1) {
      const classes = ["dg-dp-row"];
      if (value === current.current && !isIntro) classes.push("is-current");
      if (value === n && isDone) classes.push("is-answer");
      if (value > knownThrough) classes.push("is-pending");
      const row = element("div", classes.join(" "));
      row.append(element("span", "dg-dp-x", String(value)));
      row.append(dpCell(current.dp[value]));
      dpPanel.append(row);
    }

    logList.replaceChildren();
    const visible = current.path;
    if (visible.length === 0) {
      logList.append(element("div", "dg-log-empty", t("ยังไม่มีการเลือก", "no moves yet")));
    } else {
      visible.forEach((move, index) => {
        const row = element("div", index === visible.length - 1 ? "dg-log-row is-current" : "dg-log-row");
        row.append(element("span", "dg-log-player", move.player), element("span", "dg-log-move", `${move.from} − ${move.x} = ${move.to}`));
        logList.append(row);
      });
    }

    answerRow.replaceChildren();
    const board = element("div", "dg-candidates");
    board.append(element("p", "dg-candidates-label", t("ตัวหารที่ใช้ได้", "valid divisors")));
    board.append(moveChips(current));
    board.append(element("p", "dg-path-label", t("เส้นทางเล่น", "play path")));
    board.append(pathChips(current));
    answerRow.append(board);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = stepIndex === steps.length - 1;
    resultButton.disabled = isDone;
    if (isDone) {
      setStatus(shell, t("เดินจบแล้ว: ใช้เริ่มใหม่หรือสุ่มใหม่ได้", "Walkthrough complete. Use Restart or Randomize to start over."));
    } else {
      setStatus(shell, t("กด ขั้นถัดไป เพื่อดู dp[ถัดไป]", "Press Next step to see the next dp value."));
    }
  }

  rebuild();
}
