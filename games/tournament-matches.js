import {
  DEFAULT_TEAMS,
  MAX_TEAMS,
  MIN_TEAMS,
  buildTournamentSteps,
  randomizeTeams,
} from "./tournament-matches-core.js";
import {
  actionButton,
  clearFeedback,
  comparePanel,
  createGameShell,
  element,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

const AUTO_DELAY_MS = 850;

function statBox(label, value, accent = false) {
  const item = element("div", `obp-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "obp-stat-label", label), element("strong", "obp-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Count of Matches in Tournament", "Count of Matches in Tournament"),
    description: t(
      "จำลองการแข่งขันแบบแพ้คัดออกทีละรอบ: ถ้าจำนวนทีมเป็นคู่จะจับคู่แข่งทั้งหมด ถ้าเป็นคี่จะมี 1 ทีมได้ผ่านเข้ารอบอัตโนมัติ (Bye)",
      "Simulate a knockout tournament round by round: even teams pair up completely, while odd teams grant 1 team a bye to the next round.",
    ),
  });

  let n = DEFAULT_TEAMS;
  let steps = buildTournamentSteps(n);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "obp-stats");

  const stepCard = element("section", "obp-step-card");
  const stepKicker = element("p", "obp-step-kicker", "");
  const stepTitle = element("h3", "obp-step-title", "");
  const stepBody = element("p", "obp-step-body", "");
  const stepMath = element("p", "obp-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, stepMath);

  const bracketCard = element("section", "cta-card");

  const logSection = element("section", "obp-log-section");
  const logTitle = element("p", "obp-log-title", t("ลำดับรอบแข่ง (คลิกเพื่อข้ามไปขั้นนั้น)", "Round history (click to jump)"));
  const logList = element("div", "obp-log-list");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stepCard, bracketCard, logSection);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("ทุกแมตช์คัดออก 1 ทีม", "Every match eliminates 1 team"),
    t(
      "จากทีมทั้งหมด n ทีม ต้องคัดออก n - 1 ทีมเพื่อหาผู้ชนะเพียง 1 ทีม ดังนั้นจำนวนแมตช์รวมจะเท่ากับ n - 1 เสมอ",
      "Out of n teams, n - 1 teams must be eliminated to crown 1 winner, so total matches always equals n - 1.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("จำลองทีละรอบ / สูตรลัด O(1)", "Round simulation / O(1) math"),
    t("จำนวนทีมลดลงครึ่งหนึ่งในทุกรอบ", "Teams halve every round."),
    [
      [t("เวลา", "Time"), "O(log n)", t("จำลองทีละรอบ (หรือ O(1) จาก n-1)", "Per-round simulation (or O(1) via n-1)")],
      [t("หน่วยความจำ", "Space"), "O(1)", t("ตัวแปรนับทีมและแมตช์", "Constant counters")],
    ],
  );

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนทีมสูงสุด", "Max teams"),
    min: MIN_TEAMS,
    max: MAX_TEAMS,
    initial: n,
    onApply(nextN) {
      stopAuto();
      n = randomizeTeams(nextN);
      rebuild();
    },
  });

  function rebuild() {
    steps = buildTournamentSteps(n);
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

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

  function previousStep() {
    stopAuto();
    if (stepIndex <= 0) return;
    stepIndex -= 1;
    clearFeedback(shell);
    render();
  }

  function nextStep() {
    stopAuto();
    if (stepIndex >= steps.length - 1) return;
    stepIndex += 1;
    render();
  }

  function showResult() {
    stopAuto();
    stepIndex = steps.length - 1;
    render();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    clearFeedback(shell);
    render();
  }

  function randomize() {
    stopAuto();
    n = randomizeTeams(MAX_TEAMS);
    rebuild();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("ทีมเริ่มต้น", "Initial teams"), String(n)),
      statBox(t("ทีมในรอบนี้", "Teams in round"), String(step.teams)),
      statBox(t("แมตช์รอบนี้", "Round matches"), step.kind === "round" ? String(step.matches) : "-"),
      statBox(t("แมตช์สะสม", "Total matches"), String(step.totalMatches), done),
    );

    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Initial state");
      stepTitle.textContent = t(`มี ${n} ทีมเข้าร่วมแข่งขัน`, `${n} teams enter the tournament`);
      stepBody.textContent = t(
        `กด "ขั้นถัดไป" เพื่อจับคู่แข่งในรอบแรก`,
        `Press "Next step" to pair teams for Round 1.`,
      );
      stepMath.textContent = `teams = ${n},  totalMatches = 0`;
    } else if (step.kind === "round") {
      stepKicker.textContent = t(`รอบที่ ${step.round}`, `Round ${step.round}`);
      stepTitle.textContent = step.bye
        ? t(`${step.teams} ทีม (คี่): แข่ง ${step.matches} คู่ + 1 ทีมได้ Bye → เหลือ ${step.advance} ทีม`, `${step.teams} teams (odd): ${step.matches} matches + 1 bye → ${step.advance} advance`)
        : t(`${step.teams} ทีม (คู่): แข่ง ${step.matches} คู่ → เหลือ ${step.advance} ทีม`, `${step.teams} teams (even): ${step.matches} matches → ${step.advance} advance`);
      stepBody.textContent = t(
        `มีผู้ชนะเข้ารอบ ${step.advance} ทีม และสะสมแมตช์แล้วทั้งหมด ${step.totalMatches} แมตช์`,
        `${step.advance} teams advance to the next round. Total matches so far: ${step.totalMatches}.`,
      );
      stepMath.textContent = `matches = ${step.matches},  advance = ${step.advance},  totalMatches = ${step.totalMatches}`;
    } else {
      stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
      stepTitle.textContent = t(`ได้แชมป์แล้ว! แข่งทั้งหมด ${step.totalMatches} แมตช์`, `Champion crowned! Total matches: ${step.totalMatches}`);
      stepBody.textContent = t(
        `สังเกตว่า ${n} - 1 = ${step.totalMatches} แมตช์พอดี`,
        `Notice that ${n} - 1 = ${step.totalMatches} matches exactly.`,
      );
      stepMath.textContent = `totalMatches = ${n} - 1 = ${step.totalMatches}`;
      showFeedback(shell, "success", t(`ทั้งหมด ${step.totalMatches} แมตช์`, `Total matches: ${step.totalMatches}`));
    }

    const matchesGrid = element("div", "cp-trips-grid");
    if (step.kind === "round") {
      for (let m = 1; m <= step.matches; m += 1) {
        const card = element("div", "cp-trip-chip is-active");
        card.append(
          element("strong", "", `Match ${m}`),
          element("span", "", `T${m * 2 - 1} vs T${m * 2}`),
        );
        matchesGrid.append(card);
      }
      if (step.bye) {
        const byeCard = element("div", "cp-trip-chip");
        byeCard.append(
          element("strong", "", t("ได้บาย (Bye)", "Bye")),
          element("span", "", `T${step.teams}`),
        );
        matchesGrid.append(byeCard);
      }
    } else if (step.kind === "intro") {
      for (let i = 1; i <= n; i += 1) {
        const card = element("div", "cp-trip-chip");
        card.append(element("strong", "", `Team ${i}`), element("span", "", t("พร้อมแข่ง", "Ready")));
        matchesGrid.append(card);
      }
    } else {
      const champ = element("div", "cp-trip-chip is-active");
      champ.append(element("strong", "", t("🏆 แชมเปียน", "🏆 Champion")), element("span", "", t("1 ทีมสุดท้าย", "1 winner")));
      matchesGrid.append(champ);
    }

    bracketCard.replaceChildren(
      element("h3", "cp-section-title", t("สายการแข่งขันในรอบนี้", "Current round matchups")),
      matchesGrid,
    );

    logList.replaceChildren(
      ...steps.map((s, idx) => {
        const btn = element("button", `obp-log-chip${idx === stepIndex ? " is-current" : ""}`);
        btn.type = "button";
        if (s.kind === "intro") btn.textContent = t("เริ่ม", "Start");
        else if (s.kind === "round") btn.textContent = `R${s.round}: +${s.matches}`;
        else btn.textContent = t("แชมป์", "Winner");
        btn.addEventListener("click", () => {
          stopAuto();
          stepIndex = idx;
          clearFeedback(shell);
          render();
        });
        return btn;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`แข่งทั้งหมด ${step.totalMatches} แมตช์`, `Total matches: ${step.totalMatches}`)
        : t(`ขั้นที่ ${stepIndex} / ${steps.length - 1} · แมตช์สะสม ${step.totalMatches}`, `Step ${stepIndex} / ${steps.length - 1} · Matches: ${step.totalMatches}`),
      done ? "success" : "",
    );
  }

  render();
}
