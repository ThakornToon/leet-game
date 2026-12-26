import {
  DEFAULT_VALUES,
  LIMITS,
  buildSteps,
  randomBoard,
  parseDifference,
} from "./stone-game-vii-core.js?v=1";
import {
  actionButton,
  answerPanel,
  comparePanel,
  createGameShell,
  element,
  labelledInput,
  setStatus,
  settingsPanel,
  showFeedback,
  clearFeedback,
  sidePanel,
  t,
} from "./shared.js?v=230";

const AUTO_DELAY_MS = 950;

function statBox(label, value, accent = false) {
  const item = element("div", `sgvii-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "sgvii-stat-label", label), element("strong", "sgvii-stat-value", value));
  return item;
}

function stoneChip(value, index, { state, badge = "", owner = "", chosen = false, tied = false }) {
  const classes = ["sgvii-stone", `is-${state}`];
  if (chosen) classes.push("is-chosen");
  if (tied) classes.push("is-tied");
  const chip = element("div", classes.join(" "));
  const head = element("div", "sgvii-stone-head");
  head.append(element("span", "sgvii-stone-index", `#${index}`));
  if (badge) {
    head.append(element("span", `sgvii-stone-badge${chosen ? " is-chosen" : ""}${tied ? " is-tied" : ""}${owner ? ` is-${owner.toLowerCase()}` : ""}`, badge));
  }
  chip.append(head, element("strong", "sgvii-stone-value", String(value)));

  const parts = [t(`หิน #${index} ค่า ${value}`, `Stone #${index} value ${value}`)];
  if (owner) parts.push(t(`หยิบโดย ${owner}`, `removed by ${owner}`));
  if (state === "single") parts.push(t("เหลือหินก้อนเดียว", "only stone left"));
  if (state === "end") parts.push(t("ปลายที่หยิบได้", "removable end"));
  if (state === "active") parts.push(t("อยู่ในช่วงที่กำลังคำนวณ", "inside current interval"));
  if (state === "dim") parts.push(t("อยู่นอกช่วง", "outside current interval"));
  if (chosen) parts.push(t("ทางเลือกที่ดีที่สุด", "best choice"));
  if (tied) parts.push(t("เท่ากัน", "tied"));
  const label = parts.join(" · ");
  chip.title = label;
  chip.setAttribute("aria-label", label);
  return chip;
}

function playerChip(player) {
  return element("span", `sgvii-player is-${player === "Alice" ? "alice" : "bob"}`, player);
}

function sideLabel(side) {
  if (side === "left") return t("ซ้าย", "left");
  if (side === "right") return t("ขวา", "right");
  return t("ก้อนเดียว", "only stone");
}

function winnerText(winner) {
  if (winner === "Alice") return t("Alice ชนะ", "Alice wins");
  if (winner === "Bob") return t("Bob ชนะ", "Bob wins");
  return t("เสมอกัน", "Tie");
}

function candidateRow(label, detail, { best = false, tied = false, badge = "", side = "" } = {}) {
  const classes = ["sgvii-candidate"];
  if (side) classes.push(`is-${side}`);
  if (best) classes.push("is-best");
  if (tied) classes.push("is-tied");
  const row = element("div", classes.join(" "));
  const head = element("div", "sgvii-candidate-head");
  head.append(element("strong", "", label));
  if (badge) head.append(element("span", "sgvii-candidate-badge", badge));
  row.append(head, element("p", "sgvii-candidate-detail", detail));
  return row;
}

function candidateNote(text) {
  return element("div", "sgvii-candidate is-note", text);
}

function legendItem(state, label) {
  const item = element("span", `sgvii-legend-item is-${state}`);
  item.append(element("span", "sgvii-legend-swatch"), element("span", "sgvii-legend-label", label));
  return item;
}

function resultItem(label, value, accent = false) {
  const item = element("div", `sgvii-result-item${accent ? " is-accent" : ""}`);
  item.append(element("span", "sgvii-result-label", label), element("strong", "sgvii-result-value", String(value)));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Stone Game VII", "Stone Game VII"),
    description: t(
      "Alice กับ Bob ผลัดกันเอาหินออกจากปลายแถว (ซ้ายหรือขวา) เมื่อหยิบก้อนหนึ่ง ผู้เล่นจะได้แต้มเท่ากับผลรวมของหินที่เหลือทั้งหมด ทั้งคู่เลือกแบบ optimal จงหาผลต่างคะแนน Alice − Bob",
      "Alice and Bob alternate taking a stone from either end of the row; a player earns the sum of the stones remaining after the removal. Both play optimally; return Alice's score minus Bob's.",
    ),
  });

  let values = [...DEFAULT_VALUES];
  let maxN = LIMITS.maxN;
  let maxValue = LIMITS.maxValue;
  let steps = buildSteps({ n: values.length, values }).steps;
  let stepIndex = 0;
  let autoTimer = null;
  let solved = false;

  const progressTrack = element("div", "sgvii-progress-track");
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", t("ความคืบหน้าของขั้นตอน", "Walkthrough progress"));
  const progressFill = element("span", "sgvii-progress-fill");
  progressTrack.append(progressFill);

  const statsRow = element("div", "sgvii-stats");

  const stonesPanel = element("section", "sgvii-panel");
  const stonesTitle = element("p", "sgvii-panel-title", t("แถวหิน", "Stones row"));
  const stonesChips = element("div", "sgvii-stones");
  const stonesLegend = element("div", "sgvii-legend");
  const stonesSummary = element("p", "sgvii-stones-summary");
  stonesPanel.append(stonesTitle, stonesChips, stonesLegend, stonesSummary);

  const tablePanel = element("section", "sgvii-panel");
  const tableTitle = element("p", "sgvii-panel-title", t("ตาราง DP (คลิกช่องเพื่อกระโดดไปขั้นนั้น)", "DP table (click any cell to jump)"));
  const tableScroll = element("div", "sgvii-table-scroll");
  const table = element("div", "sgvii-table");
  tableScroll.append(table);
  const tableLegend = element("div", "sgvii-legend");
  const tableCaption = element("p", "sgvii-table-caption");
  tablePanel.append(tableTitle, tableScroll, tableLegend, tableCaption);

  const stepCard = element("section", "sgvii-step-card");
  const stepHead = element("div", "sgvii-step-head");
  const stepKicker = element("span", "sgvii-kicker");
  const stepCounter = element("span", "sgvii-step-counter");
  stepHead.append(stepKicker, stepCounter);
  const stepTitle = element("h3", "sgvii-step-title");
  const stepBody = element("p", "sgvii-step-body");
  const candidateList = element("div", "sgvii-candidates");
  const stepMath = element("p", "sgvii-step-math");
  const resultBox = element("div", "sgvii-result");
  resultBox.hidden = true;
  stepCard.append(progressTrack, stepHead, stepTitle, stepBody, candidateList, stepMath, resultBox);

  const pathPanel = element("section", "sgvii-path-panel");
  const pathTitle = element("p", "sgvii-panel-title", t("ลำดับการหยิบ (optimal play)", "Move sequence (optimal play)"));
  const pathList = element("div", "sgvii-path-list");
  const pathSummary = element("div", "sgvii-path-summary");
  pathPanel.append(pathTitle, pathList, pathSummary);
  pathPanel.hidden = true;

  const logSection = element("section", "sgvii-log-section");
  const logTitle = element("p", "sgvii-log-title", t("ลำดับขั้น (คลิกเพื่อข้ามไป)", "Steps (click to jump)"));
  const logList = element("div", "sgvii-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stonesPanel, tablePanel, stepCard, pathPanel, logSection);

  // Standard walkthrough buttons (UX_UI_STANDARD.md §3.1)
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

  // Sidebar (stationary, never sticky)
  sidePanel(
    shell.sidebar,
    t("แนวคิด", "Approach"),
    t("DP ช่วง: ผลต่างของคนถัดไป", "Interval DP: the opponent's difference"),
    t(
      "ให้ dp[i][j] เป็นผลต่างที่ดีที่สุดของคนที่จะหยิบในช่วง [i, j] ถ้าหยิบซ้าย จะได้แต้มเท่ากับผลรวม i+1..j แล้วเหลือช่วง [i+1, j] ให้คู่แข่งที่มี dp[i+1][j] ดังนั้นผลต่างของเรา = แต้มซ้าย − dp[i+1][j] ทำแบบเดียวกันกับขวาแล้วเลือกค่ามากที่สุด เริ่มจากช่วงความยาว 1 (dp = 0) แล้วขยายทีละ 1",
      "Let dp[i][j] be the best difference for the player to move on [i, j]. Taking left scores sum(i+1..j) and leaves [i+1, j] for the opponent, giving score − dp[i+1][j]; do the same for right and take the larger. Start with length 1 (dp = 0) and expand by 1.",
    ),
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานจำนวนหินและค่าหิน", "Set stone count and value ceilings"),
  );
  const maxNField = labelledInput(t(`เพดานจำนวนหิน (${LIMITS.minN}–${LIMITS.maxN})`, `Max stones (${LIMITS.minN}–${LIMITS.maxN})`), {
    type: "number",
    value: maxN,
    min: LIMITS.minN,
    max: LIMITS.maxN,
    step: 1,
  });
  const maxValueField = labelledInput(t(`เพดานค่าหิน (${LIMITS.minValue}–${LIMITS.maxValue})`, `Max stone value (${LIMITS.minValue}–${LIMITS.maxValue})`), {
    type: "number",
    value: maxValue,
    min: LIMITS.minValue,
    max: LIMITS.maxValue,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      `ค่าที่กรอกคือเพดานสูงสุด (n: ${LIMITS.minN}–เพดาน, ค่าหิน: ${LIMITS.minValue}–เพดาน) ปุ่ม “สุ่มพารามิเตอร์” ใช้เพดานเดิมจนกว่าคุณจะเปลี่ยนค่า`,
      `Values are upper bounds (n: ${LIMITS.minN}–ceiling, values: ${LIMITS.minValue}–ceiling). “Randomize parameters” keeps these ceilings until you change them.`,
    ),
  );
  const settingsStatus = element("p", "sgvii-settings-status", "");
  settingsStatus.setAttribute("role", "status");
  settingsStatus.setAttribute("aria-live", "polite");
  [maxNField.input, maxValueField.input].forEach((input) => {
    input.addEventListener("input", () => input.setCustomValidity(""));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applySettings();
      }
    });
  });
  settings.append(maxNField.label, maxValueField.label, settingsHint, applyButton, settingsStatus);

  const answerCheck = answerPanel(shell, {
    title: t("ผลต่างคะแนน (Alice − Bob)", "Score difference (Alice − Bob)"),
    label: t("ผลต่าง (จำนวนเต็ม อาจเป็นลบ)", "Difference (whole number, may be negative)"),
    placeholder: t("เช่น 6", "e.g. 6"),
    type: "number",
    min: -1000000,
    max: 1000000,
    step: 1,
    validate(raw) {
      const parsed = parseDifference(raw);
      if (!parsed.ok) {
        const messages = {
          empty: t("ใส่ผลต่างเป็นจำนวนเต็มให้ถูกก่อน", "Enter a whole number first."),
          integer: t("ใช้เลขจำนวนเต็มเท่านั้น", "Use a whole number only."),
          range: t("ผลต่างต้องอยู่ระหว่าง -1000000 และ 1000000", "The difference must be between -1000000 and 1000000."),
        };
        return { ok: false, message: messages[parsed.code] };
      }
      const answer = steps.at(-1).answer;
      if (parsed.value !== answer) {
        return {
          ok: false,
          message: t("ยังไม่ใช่ผลต่างที่ถูกต้อง ลองดูตาราง dp และเปรียบเทียบทางเลือกซ้าย/ขวาอีกครั้ง", "Not the difference yet — check the dp table and compare left vs right choices."),
        };
      }
      solved = true;
      render();
      return {
        ok: true,
        message: t(`ผลต่างคือ ${answer} — ตอบถูกต้อง!`, `The difference is ${answer} — correct!`),
      };
    },
  });

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ตาราง dp n × n", "n × n dp table"),
    t("เกมนี้จำกัด n ที่ 10 เพื่อให้ตารางอ่านง่าย ข้อสอบจริงยอมรับ n ถึง 1000", "The game caps n at 10 for a readable table; the original problem allows n up to 1000."),
    [
      [t("เวลา", "Time"), "O(n²)", t("n ความยาว × จุดเริ่ม", "n lengths × start positions")],
      [t("หน่วยความจำ", "Space"), "O(n²)", t("ตาราง dp และ prefix sum", "dp table and prefix sums")],
    ],
  );

  function updateSettingsStatus(customNote = "") {
    settingsStatus.textContent = customNote || t(
      `เพดานปัจจุบัน: n ≤ ${maxN} · ค่าหิน ≤ ${maxValue}`,
      `Current ceilings: n ≤ ${maxN} · values ≤ ${maxValue}`,
    );
  }

  function stepIndexForCell(row, col) {
    return steps.findIndex((step) => step.kind === "cell" && step.i === row && step.j === col);
  }

  function computedCellSet(currentStepIndex) {
    const set = new Set();
    for (let idx = 0; idx <= currentStepIndex; idx += 1) {
      const s = steps[idx];
      if (s.kind === "cell") set.add(`${s.i},${s.j}`);
      if (s.kind === "done") {
        for (let r = 0; r < s.n; r += 1) {
          for (let c = r; c < s.n; c += 1) set.add(`${r},${c}`);
        }
      }
    }
    return set;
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
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
    autoButton.textContent = t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.add("is-active");
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      if (stepIndex >= steps.length - 1) stopAuto();
      render();
    }, AUTO_DELAY_MS);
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
    solved = false;
    answerCheck.reset();
    render();
  }

  function randomize(customNote = "") {
    stopAuto();
    const next = randomBoard(Math.random, maxN, maxValue);
    values = next.values;
    steps = buildSteps({ n: next.n, values }).steps;
    stepIndex = 0;
    solved = false;
    answerCheck.reset();
    updateSettingsStatus(customNote || t(
      `สุ่มใหม่แล้ว: n = ${values.length} (เพดาน n ≤ ${maxN}, ค่าหิน ≤ ${maxValue})`,
      `Randomized: n = ${values.length} (ceilings n ≤ ${maxN}, values ≤ ${maxValue})`,
    ));
    render();
  }

  function applySettings() {
    stopAuto();
    const rawN = maxNField.input.value.trim();
    const rawVal = maxValueField.input.value.trim();
    const nextMaxN = Number(rawN);
    const nextMaxValue = Number(rawVal);

    const validN = rawN !== "" && Number.isInteger(nextMaxN) && nextMaxN >= LIMITS.minN && nextMaxN <= LIMITS.maxN;
    const validVal = rawVal !== "" && Number.isInteger(nextMaxValue) && nextMaxValue >= LIMITS.minValue && nextMaxValue <= LIMITS.maxValue;

    maxNField.input.setCustomValidity(
      validN ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minN}–${LIMITS.maxN}`, `Enter a whole number ${LIMITS.minN}–${LIMITS.maxN}.`),
    );
    maxValueField.input.setCustomValidity(
      validVal ? "" : t(`ใส่จำนวนเต็ม ${LIMITS.minValue}–${LIMITS.maxValue}`, `Enter a whole number ${LIMITS.minValue}–${LIMITS.maxValue}.`),
    );

    if (!maxNField.input.reportValidity() || !maxValueField.input.reportValidity()) return;

    maxN = nextMaxN;
    maxValue = nextMaxValue;
    randomize(t(
      `ใช้เพดานใหม่แล้ว: n ≤ ${maxN} · ค่าหิน ≤ ${maxValue}`,
      `Applied ceilings: n ≤ ${maxN} · values ≤ ${maxValue}`,
    ));
  }

  function move(delta) {
    stopAuto();
    const next = Math.max(0, Math.min(steps.length - 1, stepIndex + delta));
    if (next === stepIndex) return;
    stepIndex = next;
    render();
  }

  function winnerLabel(step) {
    return t(
      `${winnerText(step.winner)} · Alice ${step.aliceScore} ต่อ Bob ${step.bobScore}`,
      `${winnerText(step.winner)} · Alice ${step.aliceScore} to Bob ${step.bobScore}`,
    );
  }

  function renderStats(step) {
    statsRow.replaceChildren(
      statBox(t("จำนวนหิน", "Stones"), String(step.n)),
      statBox(
        t("ช่วงที่สนใจ", "Interval"),
        step.kind === "intro"
          ? t(`ทั้งแถว [0, ${step.n - 1}]`, `whole row [0, ${step.n - 1}]`)
          : step.kind === "cell"
            ? t(`[${step.i}, ${step.j}] · L${step.length}`, `[${step.i}, ${step.j}] · L${step.length}`)
            : t(`[0, ${step.n - 1}] · L${step.n}`, `[0, ${step.n - 1}] · L${step.n}`),
      ),
      statBox(
        t("dp / คำตอบ", "dp / answer"),
        step.kind === "intro"
          ? "—"
          : step.kind === "cell"
            ? step.base
              ? `dp[${step.i}][${step.i}] = 0`
              : `dp[${step.i}][${step.j}] = ${step.bestValue}`
            : `dp[0][${step.n - 1}] = ${step.answer}`,
        step.kind === "done" || (step.kind === "cell" && !step.base),
      ),
      statBox(
        t("สถานะ", "Status"),
        step.kind === "done"
          ? winnerLabel(step)
          : step.kind === "intro"
            ? t("เตรียมเติมตาราง", "ready to fill")
            : step.base
              ? t("เติมกรณีฐาน", "base case")
              : t("เลือกปลายที่ดีที่สุด", "choosing best end"),
        step.kind === "done",
      ),
    );
  }

  function stoneProps(step, index) {
    if (step.kind === "done") {
      const mv = step.path.find((candidate) => candidate.index === index);
      if (mv?.player === "Alice") {
        return { state: "alice", owner: "Alice", badge: `#${mv.move} A` };
      }
      if (mv?.player === "Bob") {
        return { state: "bob", owner: "Bob", badge: `#${mv.move} B` };
      }
      return { state: "available" };
    }
    if (step.kind === "intro") {
      return { state: "available" };
    }
    if (index < step.i || index > step.j) {
      return { state: "dim" };
    }
    if (step.base) {
      return { state: "single", badge: t("ก้อนเดียว", "only") };
    }
    if (index === step.i) {
      const chosen = !step.tied && step.bestMove === "left";
      return {
        state: "end",
        chosen,
        tied: step.tied,
        badge: chosen
          ? t("ซ้าย ✓", "L ✓")
          : step.tied
            ? t("ซ้าย =", "L =")
            : t("ซ้าย", "L"),
      };
    }
    if (index === step.j) {
      const chosen = !step.tied && step.bestMove === "right";
      return {
        state: "end",
        chosen,
        tied: step.tied,
        badge: chosen
          ? t("ขวา ✓", "R ✓")
          : step.tied
            ? t("ขวา =", "R =")
            : t("ขวา", "R"),
      };
    }
    return { state: "active" };
  }

  function renderStones(step) {
    stonesChips.replaceChildren(
      ...values.map((value, index) => stoneChip(value, index, stoneProps(step, index))),
    );

    const legend = [];
    if (step.kind === "done") {
      legend.push(legendItem("alice", t("Alice หยิบ (พร้อมลำดับ)", "Alice removed (#)")));
      legend.push(legendItem("bob", t("Bob หยิบ (พร้อมลำดับ)", "Bob removed (#)")));
    } else if (step.kind === "cell" && step.base) {
      legend.push(legendItem("single", t("เหลือหินก้อนเดียว (0 แต้ม)", "single stone (0 pts)")));
      legend.push(legendItem("dim", t("อยู่นอกช่วง", "outside interval")));
    } else if (step.kind === "cell") {
      legend.push(legendItem("chosen", t("ปลายที่เลือก (ดีที่สุด)", "chosen optimal end")));
      legend.push(legendItem("end", t("ปลายอีกฝั่งที่เทียบ", "other removable end")));
      legend.push(legendItem("active", t("หินที่เหลือข้างใน", "remaining inner stones")));
      legend.push(legendItem("dim", t("อยู่นอกช่วง", "outside interval")));
    } else {
      legend.push(legendItem("available", t("หินทั้งหมดในแถว", "all stones in row")));
    }
    stonesLegend.replaceChildren(...legend);

    if (step.kind === "done") {
      const aliceMoves = step.path.filter((mv) => mv.player === "Alice").length;
      const bobMoves = step.path.filter((mv) => mv.player === "Bob").length;
      stonesSummary.textContent = t(
        `Alice หยิบ ${aliceMoves} ก้อน / Bob หยิบ ${bobMoves} ก้อน · คะแนนรวม Alice ${step.aliceScore} − Bob ${step.bobScore} = ${step.answer}`,
        `Alice took ${aliceMoves} / Bob took ${bobMoves} stones · scores Alice ${step.aliceScore} − Bob ${step.bobScore} = ${step.answer}`,
      );
    } else if (step.kind === "cell" && step.base) {
      stonesSummary.textContent = t(
        `ช่วง [${step.i}, ${step.i}] เหลือหิน #${step.i} = ${values[step.i]} ก้อนเดียว หยิบแล้วไม่เหลือหิน → ได้ 0 แต้ม`,
        `Interval [${step.i}, ${step.i}] has only stone #${step.i} = ${values[step.i]}; taking it leaves nothing → 0 points.`,
      );
    } else if (step.kind === "cell") {
      const left = step.candidates[0];
      const right = step.candidates[1];
      stonesSummary.textContent = t(
        `ช่วง [${step.i}, ${step.j}] · ผลรวมทั้งช่วง = ${values.slice(step.i, step.j + 1).reduce((a, b) => a + b, 0)} · หยิบซ้ายได้ +${left.remainingSum} · หยิบขวาได้ +${right.remainingSum}`,
        `Interval [${step.i}, ${step.j}] · interval sum = ${values.slice(step.i, step.j + 1).reduce((a, b) => a + b, 0)} · take left for +${left.remainingSum} · take right for +${right.remainingSum}`,
      );
    } else {
      stonesSummary.textContent = t(
        `หิน ${step.n} ก้อน · ผลรวมเริ่มต้น = ${values.reduce((sum, value) => sum + value, 0)} (แต้มที่ได้แต่ละตาคือผลรวมหินที่เหลือหลังหยิบ)`,
        `${step.n} stones · initial sum = ${values.reduce((sum, value) => sum + value, 0)} (each turn scores the remaining sum after removal)`,
      );
    }
  }

  function renderTable(step) {
    const n = step.n;
    const dpTable = step.kind === "cell" ? step.dpAfter : step.dp;
    const computed = computedCellSet(stepIndex);

    const pathIntervals = new Set();
    if (step.kind === "done") {
      pathIntervals.add(`0,${n - 1}`);
      for (const mv of step.path) {
        const [r, c] = mv.remaining;
        if (r <= c) pathIntervals.add(`${r},${c}`);
      }
    }

    const depLeftKey = step.kind === "cell" && !step.base ? `${step.i + 1},${step.j}` : "";
    const depRightKey = step.kind === "cell" && !step.base ? `${step.i},${step.j - 1}` : "";

    table.style.setProperty("--sgvii-cols", String(n + 1));
    const cells = [element("div", "sgvii-corner", t("i \\ j", "i \\ j"))];
    for (let j = 0; j < n; j += 1) cells.push(element("div", "sgvii-col-head", String(j)));

    for (let i = 0; i < n; i += 1) {
      cells.push(element("div", "sgvii-row-head", String(i)));
      for (let j = 0; j < n; j += 1) {
        if (j < i) {
          cells.push(element("div", "sgvii-cell is-empty", "·"));
          continue;
        }
        const key = `${i},${j}`;
        const classes = ["sgvii-cell"];
        let text = "–";
        let tag = "";
        const targetStep = stepIndexForCell(i, j);

        const isCurrent = step.kind === "cell" && step.i === i && step.j === j;
        const isDepLeft = key === depLeftKey;
        const isDepRight = key === depRightKey;
        const isComputed = computed.has(key);

        if (isCurrent) {
          classes.push("is-current");
          if (i === j) classes.push("is-base");
          text = String(dpTable[i][j]);
        } else if (isDepLeft) {
          classes.push("is-dep-left");
          if (!step.tied && step.bestMove === "left") classes.push("is-dep-chosen");
          text = String(dpTable[i][j]);
          tag = t("ซ้าย", "L");
        } else if (isDepRight) {
          classes.push("is-dep-right");
          if (!step.tied && step.bestMove === "right") classes.push("is-dep-chosen");
          text = String(dpTable[i][j]);
          tag = t("ขวา", "R");
        } else if (step.kind === "done" && i === 0 && j === n - 1) {
          classes.push("is-answer");
          text = String(dpTable[i][j]);
        } else if (step.kind === "done" && pathIntervals.has(key)) {
          classes.push("is-path");
          text = String(dpTable[i][j]);
        } else if (i === j && isComputed) {
          classes.push("is-base");
          text = "0";
        } else if (isComputed) {
          classes.push("is-computed");
          text = String(dpTable[i][j]);
        } else {
          classes.push("is-pending");
          text = i === j ? "0" : "–";
        }

        const cell = element(targetStep >= 0 ? "button" : "div", classes.join(" "));
        if (targetStep >= 0) {
          cell.type = "button";
          cell.addEventListener("click", () => {
            stopAuto();
            stepIndex = targetStep;
            render();
          });
        }
        cell.append(element("span", "sgvii-cell-val", text));
        if (tag) cell.append(element("span", "sgvii-cell-tag", tag));
        const label = t(
          `dp[${i}][${j}] = ${text}${isCurrent ? " (กำลังคำนวณ)" : ""}${isDepLeft ? " (ค่าอ้างอิงถ้าหยิบซ้าย)" : ""}${isDepRight ? " (ค่าอ้างอิงถ้าหยิบขวา)" : ""}`,
          `dp[${i}][${j}] = ${text}${isCurrent ? " (current)" : ""}${isDepLeft ? " (left subproblem)" : ""}${isDepRight ? " (right subproblem)" : ""}`,
        );
        cell.title = label;
        cell.setAttribute("aria-label", label);
        cells.push(cell);
      }
    }
    table.replaceChildren(...cells);

    const tLegend = [];
    if (step.kind === "done") {
      tLegend.push(legendItem("tbl-answer", t("คำตอบ dp[0][n−1]", "answer dp[0][n−1]")));
      tLegend.push(legendItem("tbl-path", t("ช่วงบนเส้นทาง optimal", "optimal path intervals")));
      tLegend.push(legendItem("tbl-base", t("กรณีฐาน dp[i][i]=0", "base dp[i][i]=0")));
    } else if (step.kind === "cell" && !step.base) {
      tLegend.push(legendItem("tbl-current", t("ช่องที่กำลังเติม dp[i][j]", "current dp[i][j]")));
      tLegend.push(legendItem("tbl-dep-left", t("อ้างอิงหยิบซ้าย dp[i+1][j]", "left subproblem dp[i+1][j]")));
      tLegend.push(legendItem("tbl-dep-right", t("อ้างอิงหยิบขวา dp[i][j−1]", "right subproblem dp[i][j−1]")));
      tLegend.push(legendItem("tbl-base", t("กรณีฐาน dp[i][i]=0", "base dp[i][i]=0")));
    } else {
      tLegend.push(legendItem("tbl-current", t("ช่องที่กำลังเติม", "current cell")));
      tLegend.push(legendItem("tbl-base", t("กรณีฐาน dp[i][i]=0", "base dp[i][i]=0")));
      tLegend.push(legendItem("tbl-computed", t("คำนวณแล้ว", "computed")));
    }
    tableLegend.replaceChildren(...tLegend);

    tableCaption.textContent = t(
      `ค่าหิน: ${values.map((value, index) => `#${index}=${value}`).join(" · ")} · เซลล์ [i][j] = ผลต่างดีที่สุดของช่วง i..j`,
      `Stones: ${values.map((value, index) => `#${index}=${value}`).join(" · ")} · cell [i][j] = best difference on i..j`,
    );
  }

  function renderStepCard(step) {
    const total = steps.length;
    const pct = total > 1 ? ((stepIndex + 1) / total) * 100 : 100;
    progressFill.style.width = `${pct}%`;
    progressTrack.setAttribute("aria-valuemin", "1");
    progressTrack.setAttribute("aria-valuemax", String(total));
    progressTrack.setAttribute("aria-valuenow", String(stepIndex + 1));
    stepCounter.textContent = t(`ขั้นที่ ${stepIndex + 1} / ${total}`, `Step ${stepIndex + 1} / ${total}`);

    stepKicker.textContent = "";
    stepTitle.textContent = "";
    stepBody.textContent = "";
    candidateList.replaceChildren();
    stepMath.textContent = "";
    resultBox.hidden = true;
    resultBox.replaceChildren();

    if (step.kind === "intro") {
      stepKicker.className = "sgvii-kicker is-intro";
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(`หิน ${step.n} ก้อน: [${step.values.join(", ")}]`, `${step.n} stones: [${step.values.join(", ")}]`);
      stepBody.textContent = t(
        "Alice กับ Bob ผลัดกันหยิบหินจากปลายซ้ายหรือขวา แต้มที่ได้ในแต่ละตาคือผลรวมของหินที่เหลือทั้งหมด (ไม่ใช่ค่าของก้อนที่หยิบ) ทั้งคู่เล่นแบบ optimal เพื่อหาผลต่าง Alice − Bob",
        "Alice and Bob alternate removing a stone from either end. Each move scores the sum of the remaining stones (not the removed stone's value). Both play optimally; return Alice − Bob.",
      );
      stepMath.textContent = "dp[i][j] = max( sum(i+1..j) − dp[i+1][j],  sum(i..j−1) − dp[i][j−1] )\ndp[i][i] = 0";
      candidateList.append(
        candidateNote(t(
          "เริ่มจากช่วงความยาว 1 (แนวทแยง dp[i][i] = 0) แล้วขยายความยาวทีละ 1 จนถึง dp[0][n−1]",
          "Start with length 1 (diagonal dp[i][i] = 0), then expand by 1 up to dp[0][n−1].",
        )),
      );
      return;
    }

    if (step.kind === "cell") {
      stepKicker.className = `sgvii-kicker ${step.base ? "is-base" : "is-cell"}`;
      stepKicker.textContent = step.base
        ? t(`ฐาน · ช่วง [${step.i}, ${step.i}]`, `Base · interval [${step.i}, ${step.i}]`)
        : t(`ช่วง [${step.i}, ${step.j}] · ความยาว ${step.length}`, `Interval [${step.i}, ${step.j}] · length ${step.length}`);
      stepTitle.textContent = step.base
        ? t(`dp[${step.i}][${step.i}] = 0 (เหลือหินก้อนเดียว)`, `dp[${step.i}][${step.i}] = 0 (one stone left)`)
        : t(`dp[${step.i}][${step.j}] = ${step.bestValue}`, `dp[${step.i}][${step.j}] = ${step.bestValue}`);

      if (step.base) {
        stepBody.textContent = t(
          `เหลือหินก้อนเดียว #${step.i} = ${values[step.i]} เมื่อหยิบแล้วจะไม่เหลือหิน จึงได้ 0 แต้ม และผลต่างเท่ากับ 0`,
          `Only stone #${step.i} = ${values[step.i]} remains; removing it leaves nothing, so score and difference are 0.`,
        );
        stepMath.textContent = `dp[${step.i}][${step.i}] = 0`;
        candidateList.append(
          candidateNote(t("กรณีฐาน: ไม่เหลือหินให้บวกคะแนนต่อ", "Base case: no remaining stones left to score.")),
        );
        return;
      }

      const left = step.candidates[0];
      const right = step.candidates[1];
      const tieNote = step.tied
        ? t("ทั้งสองทางเท่ากัน (เลือกซ้ายเป็น tie-break)", "Both options tie (left is used as tie-break).")
        : t(`เลือกหยิบทาง${step.bestMove === "left" ? "ซ้าย" : "ขวา"} เพราะให้ผลต่างมากกว่า`, `Choose ${step.bestMove} for the larger difference.`);

      stepBody.textContent = t(
        `เทียบ 2 ทางเลือกของช่วง [${step.i}, ${step.j}]: หยิบซ้ายได้ ${left.option} เทียบกับหยิบขวาได้ ${right.option} — ${tieNote}`,
        `Compare both ends of [${step.i}, ${step.j}]: left gives ${left.option} vs right gives ${right.option} — ${tieNote}`,
      );
      stepMath.textContent = `dp[${step.i}][${step.j}] = max(${left.remainingSum} − ${left.opponentDp}, ${right.remainingSum} − ${right.opponentDp}) = max(${left.option}, ${right.option}) = ${step.bestValue}`;
      candidateList.append(
        candidateRow(
          t(`หยิบซ้าย: หิน #${left.index} = ${left.value}`, `Take left: stone #${left.index} = ${left.value}`),
          t(
            `ได้แต้ม ${left.remainingSum} · เหลือช่วง [${left.next[0]}, ${left.next[1]}] ซึ่งคู่แข่งทำผลต่างได้ dp[${left.next[0]}][${left.next[1]}] = ${left.opponentDp} → ผลต่างของเรา = ${left.remainingSum} − ${left.opponentDp} = ${left.option}`,
            `Scores ${left.remainingSum} · leaves [${left.next[0]}, ${left.next[1]}] where opponent gets dp[${left.next[0]}][${left.next[1]}] = ${left.opponentDp} → our diff = ${left.remainingSum} − ${left.opponentDp} = ${left.option}`,
          ),
          {
            side: "left",
            best: !step.tied && step.bestMove === "left",
            tied: step.tied,
            badge: step.tied ? t("เท่ากัน", "tie") : step.bestMove === "left" ? t("เลือก ✓", "best ✓") : "",
          },
        ),
        candidateRow(
          t(`หยิบขวา: หิน #${right.index} = ${right.value}`, `Take right: stone #${right.index} = ${right.value}`),
          t(
            `ได้แต้ม ${right.remainingSum} · เหลือช่วง [${right.next[0]}, ${right.next[1]}] ซึ่งคู่แข่งทำผลต่างได้ dp[${right.next[0]}][${right.next[1]}] = ${right.opponentDp} → ผลต่างของเรา = ${right.remainingSum} − ${right.opponentDp} = ${right.option}`,
            `Scores ${right.remainingSum} · leaves [${right.next[0]}, ${right.next[1]}] where opponent gets dp[${right.next[0]}][${right.next[1]}] = ${right.opponentDp} → our diff = ${right.remainingSum} − ${right.opponentDp} = ${right.option}`,
          ),
          {
            side: "right",
            best: !step.tied && step.bestMove === "right",
            tied: step.tied,
            badge: step.tied ? t("เท่ากัน", "tie") : step.bestMove === "right" ? t("เลือก ✓", "best ✓") : "",
          },
        ),
      );
      return;
    }

    // done
    stepKicker.className = "sgvii-kicker is-done";
    stepKicker.textContent = t("ผลลัพธ์", "Result");
    stepTitle.textContent = t(`ผลต่าง Alice − Bob = ${step.answer}`, `Alice − Bob difference = ${step.answer}`);
    stepBody.textContent = t(
      `${winnerText(step.winner)} · Alice ได้ ${step.aliceScore} และ Bob ได้ ${step.bobScore} ผลต่างเท่ากับ ${step.difference}`,
      `${winnerText(step.winner)} · Alice scored ${step.aliceScore} and Bob scored ${step.bobScore}, difference ${step.difference}.`,
    );
    stepMath.textContent = `dp[0][${step.n - 1}] = ${step.answer}\nAlice ${step.aliceScore} − Bob ${step.bobScore} = ${step.difference}`;
    candidateList.append(
      candidateNote(t(
        `ดูลำดับการหยิบจริงด้านล่าง (${step.path.length} ก้อน) พร้อมแต้มสะสมในแต่ละตา`,
        `See the optimal move sequence below (${step.path.length} stones) with running scores.`,
      )),
    );

    const resultGrid = element("div", "sgvii-result-grid");
    resultGrid.append(
      resultItem(t("Alice", "Alice"), step.aliceScore),
      resultItem(t("Bob", "Bob"), step.bobScore),
      resultItem(t("ผลต่าง", "Difference"), step.answer, true),
    );
    resultBox.append(
      element("p", "sgvii-result-line", winnerLabel(step)),
      resultGrid,
      element("p", "sgvii-result-answer", t(`คำตอบ → ${step.answer}`, `Answer → ${step.answer}`)),
    );
    if (step.tie) {
      resultBox.append(element("p", "sgvii-result-note", t("ผลต่างเป็น 0 จึงเสมอกัน", "The difference is 0, so it is a tie.")));
    }
    resultBox.hidden = false;
  }

  function renderPath(step) {
    if (step.kind !== "done") {
      pathPanel.hidden = true;
      pathList.replaceChildren();
      pathSummary.replaceChildren();
      return;
    }
    pathPanel.hidden = false;
    pathList.replaceChildren(
      ...step.path.map((mv) => {
        const row = element("div", `sgvii-path-row is-${mv.player.toLowerCase()}`);
        row.append(
          element("span", "sgvii-path-move", `#${mv.move}`),
          playerChip(mv.player),
          element("span", "sgvii-path-side", sideLabel(mv.side)),
          element("span", "sgvii-path-stone", `#${mv.index} = ${mv.value}`),
          element("span", "sgvii-path-score", `+${mv.score}`),
          element("span", "sgvii-path-total", t(`Alice ${mv.aliceScore} · Bob ${mv.bobScore} · ต่าง ${mv.difference}`, `Alice ${mv.aliceScore} · Bob ${mv.bobScore} · diff ${mv.difference}`)),
        );
        return row;
      }),
    );
    pathSummary.replaceChildren(
      element("p", "sgvii-path-summary-line", `Alice ${step.aliceScore} − Bob ${step.bobScore} = ${step.answer}`),
      element("p", "sgvii-path-note", t("แต้มแต่ละรอบคือผลรวมของหินที่เหลือหลังหยิบ ไม่ใช่ค่าของหินที่หยิบ", "Each round scores the remaining sum after removal, not the removed stone's value.")),
    );
  }

  function renderLog() {
    const chips = steps.map((step, index) => {
      const label = index === 0
        ? t("เริ่ม", "Start")
        : step.kind === "cell"
          ? `L${step.length} [${step.i},${step.j}]`
          : t("ผล", "Result");
      const chip = element("button", `sgvii-log-chip${stepIndex === index ? " is-active" : ""}`, label);
      chip.type = "button";
      chip.addEventListener("click", () => {
        stopAuto();
        stepIndex = index;
        render();
      });
      return chip;
    });
    logList.replaceChildren(...chips);
  }

  function updateActions() {
    const done = stepIndex === steps.length - 1;
    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done && autoTimer === null;
    autoButton.textContent = autoTimer !== null ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");
  }

  function render() {
    const step = steps[stepIndex];
    renderStats(step);
    renderStones(step);
    renderTable(step);
    renderStepCard(step);
    renderPath(step);
    renderLog();
    updateActions();

    if (step.kind === "done") {
      setStatus(shell, t(`สรุปผล: ผลต่าง Alice − Bob = ${step.answer}`, `Result: Alice − Bob = ${step.answer}`), "success");
      showFeedback(
        shell,
        "success",
        t(`สรุป: ${winnerText(step.winner)} · Alice ${step.aliceScore} − Bob ${step.bobScore} = ${step.answer}`, `Summary: ${winnerText(step.winner)} · Alice ${step.aliceScore} − Bob ${step.bobScore} = ${step.answer}`),
      );
    } else if (solved) {
      const finalAnswer = steps.at(-1).answer;
      setStatus(shell, t(`ตอบถูกแล้ว! ผลต่างคือ ${finalAnswer}`, `Solved! Difference is ${finalAnswer}`), "success");
      showFeedback(shell, "success", t(`ตอบถูกแล้ว! ผลต่างคือ ${finalAnswer}`, `Already solved! Difference is ${finalAnswer}.`));
    } else if (step.kind === "cell") {
      setStatus(shell, t(`กำลังเติม dp[${step.i}][${step.j}]`, `Filling dp[${step.i}][${step.j}]`));
      clearFeedback(shell);
    } else {
      setStatus(shell, t("กด “ขั้นถัดไป” เพื่อเริ่มเติมตาราง dp", "Press “Next step” to start filling the dp table."));
      clearFeedback(shell);
    }
  }

  const onKeyDown = (event) => {
    if (!shell.main.isConnected) {
      window.removeEventListener("keydown", onKeyDown);
      stopAuto();
      return;
    }
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  updateSettingsStatus();
  render();
}
