import {
  DEFAULT_CUTS,
  DEFAULT_LENGTH,
  MAX_CUTS,
  MAX_LENGTH,
  MIN_CUTS,
  MIN_LENGTH,
  buildStickSteps,
  randomizeBoard,
} from "./minimum-cost-to-cut-a-stick-core.js";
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
  const item = element("div", `mcs-stat${accent ? " is-accent" : ""}`);
  item.append(element("span", "mcs-stat-label", label), element("strong", "mcs-stat-value", value));
  return item;
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("Minimum Cost to Cut a Stick", "Minimum Cost to Cut a Stick"),
    description: t(
      "ตัดไม้ที่ตำแหน่งที่กำหนด ตัดครั้งหนึ่งเสียค่าใช้จ่ายเท่ากับความยาวของไม้ที่ตัด จัดลำดับการตัดให้ต้นทุนรวมต่ำที่สุด แล้วดูตาราง DP ช่วงเล็กไปใหญ่",
      "Cut the stick at the given positions; cutting a piece costs its length. Choose the order to minimize the total cost, and follow the interval DP from small pieces to the whole stick.",
    ),
  });

  let length = DEFAULT_LENGTH;
  let cuts = [...DEFAULT_CUTS];
  let maxCuts = MAX_CUTS;
  let maxLength = MAX_LENGTH;
  let steps = buildStickSteps(length, cuts);
  let stepIndex = 0;
  let autoTimer = null;

  const statsRow = element("div", "mcs-stats");
  const stickTrack = element("div", "mcs-stick-track");
  const stickCaption = element("div", "mcs-stick-caption", "");
  const stick = element("div", "mcs-stick");
  stick.append(stickTrack, stickCaption);

  const tableScroll = element("div", "mcs-table-scroll");
  const table = element("div", "mcs-table");
  const tableCaption = element("div", "mcs-table-caption", "");
  tableScroll.append(table);

  const stepCard = element("section", "mcs-step-card");
  const stepKicker = element("p", "mcs-kicker", "");
  const stepTitle = element("h3", "mcs-step-title", "");
  const stepBody = element("p", "mcs-step-body", "");
  const candidateList = element("div", "mcs-candidates");
  const stepMath = element("p", "mcs-step-math", "");
  stepCard.append(stepKicker, stepTitle, stepBody, candidateList, stepMath);

  const logSection = element("section", "mcs-log-section");
  const logTitle = element("p", "mcs-log-title", t("ลำดับช่วงที่คำนวณ (คลิกเพื่อข้ามไปขั้นนั้น)", "Intervals computed (click to jump)"));
  const logList = element("div", "mcs-log");
  logSection.append(logTitle, logList);

  shell.board.append(statsRow, stick, stepCard, tableScroll, tableCaption, logSection);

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
    t("ช่วงเล็กก่อน แล้วค่อยใหญ่ขึ้น", "Small intervals first"),
    t(
      "เริ่มจากจุดตัดทั้งหมดพร้อม 0 และปลายไม้ แล้วแก้ช่วงเล็กก่อน การตัดช่วง [i,j] ที่ k แบ่งเป็น [i,k] และ [k,j] ต้นทุนของการตัดครั้งนี้คือความยาวของไม้ช่วงนั้น (points[j]-points[i]) และต้นทุนรวมคือผลรวมของสองช่วงย่อยบวกกับค่าตัดนี้ ย้ายจากช่วงแคบไปช่วงกว้างจนถึงช่วงทั้งเส้น",
      "Add 0 and n to the cuts, then solve small intervals first. Cutting [i,j] at k splits it into [i,k] and [k,j]; this cut costs the piece length points[j]-points[i], and the total adds both sub-costs. Move from narrow intervals to wider ones until the whole stick is solved.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ตาราง DP m x m", "m x m DP table"),
    t("m = จำนวนจุดตัดรวมทั้ง 0 และปลายไม้", "m = number of points including 0 and the ends"),
    [
      [t("เวลา", "Time"), `O(m^3)`, t("ช่วง x จุดตัดที่เลือก", "intervals x candidate cuts")],
      [t("หน่วยความจำ", "Space"), `O(m^2)`, t("ตาราง dp", "the dp table")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าขนาด", "Size settings"),
    t("จำนวนจุดตัดและความยาวไม้", "Number of cuts and stick length"),
  );
  const cutsField = labelledInput(t(`เพดานจุดตัด (${MIN_CUTS}–${MAX_CUTS})`, `Max cuts (${MIN_CUTS}–${MAX_CUTS})`), {
    type: "number",
    value: MAX_CUTS,
    min: MIN_CUTS,
    max: MAX_CUTS,
    step: 1,
  });
  const lengthField = labelledInput(t(`เพดานความยาวไม้ (${MIN_LENGTH}–${MAX_LENGTH})`, `Max stick length (${MIN_LENGTH}–${MAX_LENGTH})`), {
    type: "number",
    value: MAX_LENGTH,
    min: MIN_LENGTH,
    max: MAX_LENGTH,
    step: 1,
  });
  const applyButton = actionButton(t("ใช้ค่าและเริ่มใหม่", "Apply & restart"), applySettings, "button-outline");
  const settingsHint = element(
    "p",
    "module-side-description",
    t(
      "ค่าที่เลือกใช้เป็นขอบเขตบนของการสุ่ม และจำนวนจุดตัดจะไม่เกินจำนวนช่วงภายในของไม้",
      "The values are upper bounds for random draws; the cut count also cannot exceed the interior positions of the stick.",
    ),
  );
  cutsField.input.addEventListener("input", () => cutsField.input.setCustomValidity(""));
  lengthField.input.addEventListener("input", () => lengthField.input.setCustomValidity(""));
  settings.append(cutsField.label, lengthField.label, settingsHint, applyButton);

  const answer = answerPanel(shell, {
    title: t("ค่าใช้จ่ายต่ำสุด", "Minimum cost"),
    label: t("ค่าใช้จ่ายรวมที่ต่ำที่สุด (จำนวนเต็ม)", "Minimum total cost (whole number)"),
    placeholder: t("เช่น 20", "e.g. 20"),
    type: "number",
    min: 0,
    max: 1000000,
    step: 1,
    validate(raw) {
      const text = String(raw).trim();
      const value = Number(text);
      if (text === "" || !Number.isInteger(value) || value < 0) {
        return { ok: false, message: t("ใส่เลขจำนวนเต็มไม่ติดลบให้ถูกก่อน", "Enter a non-negative whole number first.") };
      }
      const answer = steps[steps.length - 1].answer;
      if (value !== answer) {
        return { ok: false, message: t("ยังไม่ใช่ค่าที่ต่ำที่สุด ลองดูช่วงปัจจุบันและตารางอีกครั้ง", "Not the minimum cost yet — check the current interval and the table.") };
      }
      return { ok: true, message: t(`ค่าใช้จ่ายต่ำสุดคือ ${answer} — ตอบถูกต้อง!`, `The minimum cost is ${answer} — correct!`) };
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
    const board = randomizeBoard(Math.random, maxCuts, maxLength);
    length = board.length;
    cuts = board.cuts;
    rebuild();
  }

  function rebuild() {
    steps = buildStickSteps(length, cuts);
    stepIndex = 0;
    answer.reset();
    render();
  }

  function applySettings() {
    const nextMaxCuts = cutsField.input.valueAsNumber;
    const nextMaxLength = lengthField.input.valueAsNumber;
    cutsField.input.setCustomValidity(
      Number.isInteger(nextMaxCuts) && nextMaxCuts >= MIN_CUTS && nextMaxCuts <= MAX_CUTS
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_CUTS}–${MAX_CUTS}`, `Enter a whole number from ${MIN_CUTS} to ${MAX_CUTS}.`),
    );
    lengthField.input.setCustomValidity(
      Number.isInteger(nextMaxLength) && nextMaxLength >= MIN_LENGTH && nextMaxLength <= MAX_LENGTH
        ? ""
        : t(`ใส่จำนวนเต็ม ${MIN_LENGTH}–${MAX_LENGTH}`, `Enter a whole number from ${MIN_LENGTH} to ${MAX_LENGTH}.`),
    );
    if (!cutsField.input.reportValidity() || !lengthField.input.reportValidity()) {
      setStatus(shell, t("การตั้งค่าไม่ถูก ใช้ค่าเดิมก่อน", "Invalid settings — keeping the current board."), "error");
      return;
    }
    stopAuto();
    maxCuts = nextMaxCuts;
    maxLength = nextMaxLength;
    const board = randomizeBoard(Math.random, maxCuts, maxLength);
    length = board.length;
    cuts = board.cuts;
    rebuild();
  }

  function renderStick(step) {
    const pct = (value) => `${(value / step.length) * 100}%`;
    stickTrack.replaceChildren();
    stickTrack.append(element("div", "mcs-stick-base"));
    if (step.kind === "cell") {
      const interval = element("div", "mcs-stick-interval");
      interval.style.left = pct(step.points[step.i]);
      interval.style.width = `${((step.points[step.j] - step.points[step.i]) / step.length) * 100}%`;
      interval.setAttribute("aria-label", t(`ช่วง ${step.points[step.i]} ถึง ${step.points[step.j]}`, `interval ${step.points[step.i]} to ${step.points[step.j]}`));
      stickTrack.append(interval);
    }
    for (const point of step.points) {
      const tick = element("div", "mcs-stick-tick");
      tick.style.left = pct(point);
      tick.setAttribute("aria-hidden", "true");
      stickTrack.append(tick);
    }
    if (step.kind === "cell") {
      const chosen = element("div", "mcs-stick-chosen");
      chosen.style.left = pct(step.points[step.bestK]);
      chosen.title = t(`ตัดที่ ${step.points[step.bestK]}`, `cut at ${step.points[step.bestK]}`);
      stickTrack.append(chosen);
    }
    stickCaption.textContent = t(`ตำแหน่งบนไม้: ${step.points.join(" · ")}`, `stick positions: ${step.points.join(" · ")}`);
  }

  function renderTable(step) {
    const m = step.m;
    const valueAt = (row, column) => (step.kind === "done" ? step.dp[row][column] : step.tableAfter[row][column]);
    table.style.setProperty("--mcs-cols", String(m + 1));
    const nodes = [element("div", "mcs-corner", "")];
    for (let column = 0; column < m; column += 1) nodes.push(element("div", "mcs-head", String(column)));

    for (let row = 0; row < m; row += 1) {
      nodes.push(element("div", "mcs-rowhead", String(row)));
      for (let column = 0; column < m; column += 1) {
        let classes = "mcs-cell";
        let text = "";
        let state = null;
        if (row === column) state = "diagonal";
        else if (row > column) state = "empty";
        else if (step.kind === "cell") {
          if (row === step.i && column === step.j) state = "current";
          else if ((row === step.i && column === step.bestK) || (row === step.bestK && column === step.j)) state = "used";
          else if (column - row === 1) state = "base";
          else if (column - row <= step.span) state = "value";
          else state = "pending";
        } else if (step.kind === "intro") {
          state = column - row === 1 ? "base" : "pending";
        } else if (step.kind === "done") {
          if (column - row === 1) state = "base";
          else if (row === 0 && column === m - 1) state = "answer";
          else state = "value";
        }

        if (state === "diagonal") {
          classes += " is-diagonal";
          text = "0";
        } else if (state === "empty") {
          classes += " is-empty";
        } else if (state === "base") {
          classes += " is-base";
          text = "0";
        } else if (state === "pending") {
          classes += " is-pending";
          text = "–";
        } else {
          text = String(valueAt(row, column));
          if (state === "current") classes += " is-current";
          else if (state === "used") classes += " is-used";
          else if (state === "answer") classes += " is-answer";
        }
        nodes.push(element("div", classes, text));
      }
    }
    table.replaceChildren(...nodes);
    tableCaption.textContent = t(
      `ดัชนี:ตำแหน่ง — ${step.points.map((point, index) => `${index}:${point}`).join(" · ")}`,
      `index:point — ${step.points.map((point, index) => `${index}:${point}`).join(" · ")}`,
    );
  }

  function renderStepCard(step) {
    if (step.kind === "intro") {
      stepKicker.textContent = t("เริ่มต้น", "Start");
      stepTitle.textContent = t(
        `ไม้ยาว ${step.length} ตัด ${step.cuts.length} จุด: ${step.cuts.join(", ")}`,
        `Stick of length ${step.length} with ${step.cuts.length} cut(s): ${step.cuts.join(", ")}`,
      );
      stepBody.textContent = t(
        "เรียงจุดตัดพร้อม 0 และปลายไม้แล้วเริ่มจากช่วงแคบที่สุด ค่าใช้จ่ายในการตัดช่วงเท่ากับความยาวของช่วงที่ถูกตัด",
        "Sort the cuts with 0 and the stick ends, then start with the narrowest interval; cutting an interval costs its length.",
      );
      stepMath.textContent = `points = [0, ${step.cuts.join(", ")}, ${step.length}]`;
      candidateList.replaceChildren();
      return;
    }

    if (step.kind === "cell") {
      stepKicker.textContent = t(`ขั้นที่ ${stepIndex} · ช่วง [${step.i}, ${step.j}]`, `Step ${stepIndex} · interval [${step.i}, ${step.j}]`);
      stepTitle.textContent = t(
        `ตัดช่วง ${step.points[step.i]} → ${step.points[step.j]} (ยาว ${step.span})`,
        `Cut the piece ${step.points[step.i]} → ${step.points[step.j]} (length ${step.span})`,
      );
      stepBody.textContent = t(
        `เทียบการตัดทุกจุด k ในช่วง — dp ซ้าย + dp ขวา + ความยาวช่วง ${step.cost}:`,
        `Compare every cut k in the interval — left dp + right dp + piece length ${step.cost}:`,
      );
      candidateList.replaceChildren(
        ...step.candidates.map((candidate) => {
          const isBest = candidate.total === step.bestValue;
          const row = element("div", "mcs-candidate");
          if (isBest) row.classList.add("is-best");
          if (candidate.k === step.bestK) row.classList.add("is-picked");
          if (isBest && candidate.k !== step.bestK) row.classList.add("is-tied");

          const head = element("div", "mcs-candidate-head");
          head.append(
            element("span", "mcs-candidate-k", `k=${candidate.k}`),
            element("span", "mcs-candidate-sep", " · "),
            element("span", "mcs-candidate-pos", t(`ตำแหน่ง ${step.points[candidate.k]}`, `position ${step.points[candidate.k]}`)),
          );

          const expr = element(
            "div",
            "mcs-candidate-expr",
            `dp[${step.i}][${candidate.k}] + dp[${candidate.k}][${step.j}] + ${step.cost}`,
          );
          const total = element("div", "mcs-candidate-total", String(candidate.total));

          const badge = element("span", "mcs-candidate-badge");
          if (isBest) {
            badge.textContent =
              candidate.k === step.bestK
                ? t("เลือก", "chosen")
                : t("เท่ากันต่ำสุด", "tied lowest");
          }

          row.append(head, expr, total, badge);
          return row;
        }),
      );
      const expression = step.candidates
        .map(
          (candidate) =>
            `dp[${step.i}][${candidate.k}] + dp[${candidate.k}][${step.j}] + ${candidate.cost}`,
        )
        .join(", ");
      stepMath.textContent =
        step.candidates.length === 1
          ? `dp[${step.i}][${step.j}] = ${expression} = ${step.bestValue}`
          : `dp[${step.i}][${step.j}] = min(${expression}) = ${step.bestValue}`;
      if (step.tied.length > 1) {
        stepMath.textContent += ` · ${t(
          `เลือก k=${step.bestK} (ซ้ายสุดของ ${step.tied.length} จุดที่เท่ากัน)`,
          `using k=${step.bestK} (leftmost of ${step.tied.length} tied cuts)`,
        )}`;
      }
      return;
    }

    candidateList.replaceChildren();

    stepKicker.textContent = t("สรุปผลลัพธ์", "Final result");
    stepTitle.textContent = t(`ค่าใช้จ่ายต่ำสุด = ${step.answer}`, `Minimum cost = ${step.answer}`);
    stepBody.textContent = t(
      `ช่วง [0, ${step.m - 1}] คือไม้ทั้งเส้น ตัดครบทุกจุดแล้วต้นทุนรวมต่ำสุดคือ ${step.answer}`,
      `Interval [0, ${step.m - 1}] is the whole stick; after every cut the minimum total is ${step.answer}.`,
    );
    stepMath.textContent = `dp[0][${step.m - 1}] = ${step.answer}`;
    showFeedback(shell, "success", t(`ค่าใช้จ่ายต่ำสุดคือ ${step.answer}`, `The minimum cost is ${step.answer}`));
  }

  function renderLog() {
    logList.replaceChildren(
      ...steps.map((entry, index) => {
        const button = element("button", `mcs-log-chip${index === stepIndex ? " is-current" : ""}`);
        button.type = "button";
        button.textContent =
          entry.kind === "intro"
            ? t("เริ่ม", "Start")
            : entry.kind === "done"
              ? t("สรุป", "Result")
              : `[${entry.i},${entry.j}] k=${entry.bestK} → ${entry.bestValue}`;
        button.setAttribute(
          "aria-label",
          t(
            `ขั้นที่ ${index + 1}: ${entry.kind === "cell" ? `ช่วง [${entry.i},${entry.j}] ตัดที่ ${entry.bestK} ได้ ${entry.bestValue}` : entry.kind === "done" ? `ค่าใช้จ่ายต่ำสุด ${entry.answer}` : "เริ่มต้น"}`,
            `Step ${index + 1}: ${entry.kind === "cell" ? `interval [${entry.i},${entry.j}] cut at ${entry.bestK} costs ${entry.bestValue}` : entry.kind === "done" ? `minimum cost ${entry.answer}` : "start"}`,
          ),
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
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;

    statsRow.replaceChildren(
      statBox(t("จุดตัด (รวมปลายไม้)", "Points including ends"), String(step.m)),
      statBox(
        t("ช่วงปัจจุบัน", "Current interval"),
        step.kind === "intro" ? "—" : step.kind === "done" ? `[0, ${step.m - 1}]` : `[${step.i}, ${step.j}] · ยาว ${step.span}`,
      ),
      statBox(t("ตัดที่ k", "Cut at k"), step.kind === "cell" ? String(step.bestK) : "—"),
      statBox(
        done ? t("ค่าใช้จ่ายต่ำสุด", "Minimum cost") : t("dp ของช่วงนี้", "dp for this interval"),
        step.kind === "intro" ? "—" : done ? String(step.answer) : String(step.bestValue),
        done,
      ),
    );

    renderStick(step);
    renderTable(step);
    renderStepCard(step);
    renderLog();

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;

    setStatus(
      shell,
      done
        ? t(`สรุป · ค่าใช้จ่ายต่ำสุด ${step.answer}`, `Result · minimum cost ${step.answer}`)
        : step.kind === "intro"
          ? t(`ขั้น 0 / ${steps.length - 1} · เริ่มต้น`, `Step 0 / ${steps.length - 1} · start`)
          : t(`ขั้น ${stepIndex} / ${steps.length - 1} · ช่วง [${step.i}, ${step.j}]`, `Step ${stepIndex} / ${steps.length - 1} · interval [${step.i}, ${step.j}]`),
      done ? "success" : "",
    );
  }

  render();
}