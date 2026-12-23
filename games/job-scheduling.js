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
  sidePanel,
  t,
} from "./shared.js";
import {
  MAX_END,
  MAX_JOBS,
  MAX_PROFIT,
  MIN_END,
  MIN_JOBS,
  buildSteps,
  generateJobs,
  isValidSettings,
} from "./job-scheduling-core.js?v=7";

const AUTO_DELAY_MS = 900;

function stat(label, value, accent = false) {
  const chip = element("div", `stat-chip${accent ? " is-accent" : ""}`);
  chip.append(element("span", "", label), element("strong", "", String(value)));
  return chip;
}

function candidateChip(label, isWin = false) {
  return element("span", `js-candidate${isWin ? " is-win" : ""}`, label);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ทำกำไรสูงสุดจากชุดงาน", "Maximum Profit in Job Scheduling"),
    description: t(
      "เรียงงานตามเวลาสิ้นสุดแล้วค่อย ๆ คำนวณ dp[i] = max(dp[i−1], กำไรงาน i + dp[งานก่อนหน้าที่ไม่ทับช่วง]) เพื่อหากำไรสูงสุด",
      "Sort jobs by end time, then build dp[i] = max(dp[i−1], job i profit + dp[previous non-overlapping job]) to find the maximum profit.",
    ),
  });

  const ceilings = { count: 5, maxEnd: 24, maxProfit: 30 };
  let jobs = [];
  let steps = [];
  let stepIndex = 0;
  let autoTimer = null;

  const summary = element("div", "js-summary");

  const timeline = element("section", "js-timeline");
  const timelineHeading = element("p", "js-timeline-heading", "");
  const legend = element("div", "js-legend");
  const legendCurrent = element("span", "js-legend-item");
  legendCurrent.append(element("span", "js-swatch is-current"), document.createTextNode(t("กำลังพิจารณา", "current")));
  const legendSelected = element("span", "js-legend-item");
  legendSelected.append(element("span", "js-swatch is-selected"), document.createTextNode(t("ที่เลือก", "selected")));
  const legendPending = element("span", "js-legend-item");
  legendPending.append(element("span", "js-swatch"), document.createTextNode(t("รอ / ไม่เลือก", "pending")));
  legend.append(legendCurrent, legendSelected, legendPending);
  const axis = element("div", "js-axis");
  const axisTicks = element("div", "js-axis-ticks");
  const rows = element("div", "js-rows");
  axis.append(axisTicks);
  timeline.append(timelineHeading, legend, axis, rows);

  const stepCard = element("section", "js-step-card");
  const kicker = element("p", "js-step-kicker", "");
  const title = element("h3", "js-step-title", "");
  const body = element("p", "js-step-body", "");
  const searchLine = element("p", "js-search", "");
  const equation = element("p", "js-equation", "");
  const candidates = element("div", "js-candidates");
  stepCard.append(kicker, title, body, searchLine, equation, candidates);

  const dpPanel = element("section", "js-dp-panel");
  const dpHeading = element("p", "js-dp-heading", t("แถว dp", "DP row"));
  const dpStrip = element("div", "js-dp");
  dpPanel.append(dpHeading, dpStrip);

  const log = element("div", "js-log");
  log.setAttribute("aria-label", t("ขั้นของ walkthrough", "Walkthrough steps"));

  shell.board.append(stepCard, summary, timeline, dpPanel, log);

  const previousButton = actionButton(t("ขั้นก่อนหน้า", "Previous step"), previousStep, "button-outline");
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), nextStep, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), showResult, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), restart, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), randomize, "button-outline");
  shell.actions.append(previousButton, nextButton, autoButton, resultButton, restartButton, randomButton);

  sidePanel(
    shell.sidebar,
    t("แนวคิด DP", "DP idea"),
    t("เลือกหรือข้ามงานแต่ละรายการที่จบเร็วที่สุด", "Take or skip each job in end-time order"),
    t(
      "dp[i] คือกำไรสูงสุดจากงาน i รายการแรก ถ้าไม่เลือกงาน i ได้ dp[i−1] ถ้าเลือก ต้องบวกกำไรงาน i กับ dp ของงานสุดท้ายที่จบก่อนเริ่มงาน i (ค้นหาด้วย binary search)",
      "dp[i] is the best profit from the first i jobs. Skip job i and keep dp[i−1]; take it only when you add its profit to dp of the last job that ends before it starts, found by binary search.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("เรียงลำดับ + binary search + dp", "Sorting + binary search + DP"),
    t("การค้นหางานก่อนหน้าใช้ binary search เพราะงานเรียงตามเวลาสิ้นสุดแล้ว", "The predecessor search is a binary search because jobs are sorted by end time."),
    [
      [t("เรียงงาน", "Sort"), "O(n log n)", t("เรียงตาม end", "by end time")],
      [t("dp ทีละงาน", "DP scan"), "O(n log n)", t("n งาน × binary search", "n jobs × binary search")],
      [t("รวมทั้งหมด", "Total"), "O(n log n)", t("ในหน่วยความจำเป็น O(n)", "O(n) space")],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("จำนวนงานและขอบเขต", "Job count and bounds"),
  );
  const countField = labelledInput(
    t(`เพดานจำนวนงาน (${MIN_JOBS}–${MAX_JOBS})`, `Maximum job count (${MIN_JOBS}–${MAX_JOBS})`),
    { type: "number", value: String(ceilings.count), min: MIN_JOBS, max: MAX_JOBS, step: 1 },
  );
  const endField = labelledInput(
    t(`เวลาสิ้นสุดสูงสุด (${MIN_END}–${MAX_END})`, `Maximum end time (${MIN_END}–${MAX_END})`),
    { type: "number", value: String(ceilings.maxEnd), min: MIN_END, max: MAX_END, step: 1 },
  );
  const profitField = labelledInput(
    t(`กำไรสูงสุดต่องาน (1–${MAX_PROFIT})`, `Maximum job profit (1–${MAX_PROFIT})`),
    { type: "number", value: String(ceilings.maxProfit), min: 1, max: MAX_PROFIT, step: 1 },
  );
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "แต่ละค่าเป็นเพดานการสุ่ม จำนวนงานสุ่มตั้งแต่จำนวนขั้นต่ำถึงเพดาน ส่วนเวลาและกำไรจะไม่เกินเพดานที่ตั้งไว้",
      "Each value is a randomization ceiling. Job count ranges from the minimum to its ceiling; times and profits stay within their ceilings.",
    ),
  );
  const applyButton = actionButton(t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"), applySettings, "button-outline");
  settings.append(countField.label, endField.label, profitField.label, settingsHint, applyButton);

  const answer = answerPanel(shell, {
    title: t("กำไรสูงสุด", "Maximum profit"),
    label: t("ใส่กำไรสูงสุดที่หาได้", "Enter the maximum profit"),
    placeholder: "0",
    type: "number",
    min: 0,
    step: 1,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่กำไรสูงสุด", "Enter the maximum profit.") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0) {
        return { ok: false, message: t("ใส่จำนวนเต็มไม่ติดลบ", "Enter a non-negative whole number.") };
      }
      const expected = steps[steps.length - 1].answer;
      if (parsed !== expected) {
        return { ok: false, message: t("ยังไม่ตรง ลองไปสิ้นสุดขั้นเพื่อดูคำตอบ", "Not yet — walk through to the summary step.") };
      }
      return { ok: true, message: t(`ถูกต้อง! กำไรสูงสุด ${parsed}`, `Correct! Maximum profit is ${parsed}.`) };
    },
  });

  [countField, endField, profitField].forEach((field) => {
    field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  });

  function revealStepCard() {
    const rect = stepCard.getBoundingClientRect();
    if (rect.bottom > window.innerHeight - 80 || rect.top < 0) {
      stepCard.scrollIntoView({ block: "center" });
    }
  }

  function rebuild() {
    jobs = generateJobs({
      count: ceilings.count,
      maxEnd: ceilings.maxEnd,
      maxProfit: ceilings.maxProfit,
    });
    steps = buildSteps(jobs);
    stepIndex = 0;
    countField.input.value = String(ceilings.count);
    endField.input.value = String(ceilings.maxEnd);
    profitField.input.value = String(ceilings.maxProfit);
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function applySettings() {
    const next = {
      count: countField.input.valueAsNumber,
      maxEnd: endField.input.valueAsNumber,
      maxProfit: profitField.input.valueAsNumber,
    };
    countField.input.setCustomValidity(
      Number.isInteger(next.count) && next.count >= MIN_JOBS && next.count <= MAX_JOBS
        ? ""
        : t(`ใส่จำนวนงาน ${MIN_JOBS}–${MAX_JOBS}`, `Enter job count ${MIN_JOBS}–${MAX_JOBS}.`),
    );
    endField.input.setCustomValidity(
      Number.isInteger(next.maxEnd) && next.maxEnd >= MIN_END && next.maxEnd <= MAX_END
        ? ""
        : t(`ใส่เวลาสิ้นสุด ${MIN_END}–${MAX_END}`, `Enter end time ${MIN_END}–${MAX_END}.`),
    );
    profitField.input.setCustomValidity(
      Number.isInteger(next.maxProfit) && next.maxProfit >= 1 && next.maxProfit <= MAX_PROFIT
        ? ""
        : t(`ใส่กำไร 1–${MAX_PROFIT}`, `Enter profit 1–${MAX_PROFIT}.`),
    );
    if (!isValidSettings(next)) {
      countField.input.reportValidity();
      endField.input.reportValidity();
      profitField.input.reportValidity();
      setStatus(
        shell,
        t("ตั้งค่าไม่ถูกต้อง ใช้ค่าในช่วงที่ระบุแล้วลองอีกครั้ง", "Invalid settings. Use the listed ranges and try again."),
        "error",
      );
      return;
    }
    Object.assign(ceilings, next);
    stopAuto();
    rebuild();
  }

  function randomize() {
    stopAuto();
    rebuild();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
  }

  function toggleAuto() {
    if (autoTimer !== null) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;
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

  function previousStep() {
    stopAuto();
    if (stepIndex <= 0) return;
    stepIndex -= 1;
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
    revealStepCard();
  }

  function restart() {
    stopAuto();
    stepIndex = 0;
    answer.reset();
    clearFeedback(shell);
    render();
  }

  function render() {
    const step = steps[stepIndex];
    const done = stepIndex === steps.length - 1;
    const current = step.kind === "job" ? step.job : null;
    const chosenIds = new Set(step.kind === "done" ? step.chosenJobs.map((job) => job.index) : []);
    const horizon = Math.max(...step.jobs.map((job) => job.end), 1);

    summary.replaceChildren(
      stat(t("จำนวนงาน", "Jobs"), String(step.jobs.length)),
      stat(t("กำไรรวมทุกงาน", "All-job profit"), String(step.allProfit ?? step.jobs.reduce((sum, job) => sum + job.profit, 0)), true),
    );

    timelineHeading.textContent = t(
      "แต่ละงานเป็นช่วงเวลา เรียงตามเวลาสิ้นสุด",
      "Each job is a time window, sorted by end time",
    );
    axisTicks.replaceChildren(
      element("span", "", "0"),
      element("span", "", String(horizon)),
    );

    rows.replaceChildren(...step.jobs.map((job) => {
      const isCurrent = Boolean(current) && job.index === current.index;
      const isChosen = done && chosenIds.has(job.index);
      const isProcessed = !isCurrent && job.index < (current ? current.index : 0);
      const isPredecessor = isCurrent && step.kind === "job" && step.predecessor === job.index;
      const classes = ["js-row"];
      if (isCurrent) classes.push("is-current");
      else if (isChosen) classes.push("is-selected");
      else if (isProcessed || done) classes.push("is-done");
      else classes.push("is-pending");
      if (isPredecessor) classes.push("is-predecessor");

      const row = element("div", classes.join(" "));
      row.setAttribute("aria-label", t(
        `งาน J${job.index} เริ่ม ${job.start} จบ ${job.end} กำไร ${job.profit}`,
        `Job J${job.index} starts ${job.start} ends ${job.end} profit ${job.profit}`,
      ));
      const label = element("span", "js-row-label", `J${job.index}`);
      const track = element("div", "js-track");
      track.setAttribute("role", "img");
      track.setAttribute("aria-label", t(
        `ช่วง ${job.start} ถึง ${job.end}`,
        `Interval ${job.start} to ${job.end}`,
      ));
      const bar = element("span", "js-bar");
      bar.style.left = `${(job.start / horizon) * 100}%`;
      bar.style.width = `${((job.end - job.start) / horizon) * 100}%`;
      bar.title = `[${job.start}, ${job.end}]`;
      track.append(bar);
      const meta = element("span", "js-row-meta", `${done && isChosen ? "✓ " : ""}[${job.start}, ${job.end}] · ${job.profit}`);
      row.append(label, track, meta);
      return row;
    }));

    const dpValues = step.dp ?? [];
    const dpChips = [];
    for (let index = 0; index <= step.n; index += 1) {
      const value = index < dpValues.length ? dpValues[index] : null;
      const classes = ["js-dp-chip"];
      if (value === null) classes.push("is-pending");
      if (step.kind === "intro" && index === 0) classes.push("is-current");
      if (step.kind === "job" && index === step.index) classes.push("is-current");
      if (step.kind === "job" && step.predecessor === index && index !== step.index) classes.push("is-predecessor");
      if (done && index === step.n) classes.push("is-answer");
      const chip = element("div", classes.join(" "));
      chip.append(element("small", "", `dp[${index}]`), element("strong", "", value === null ? "—" : String(value)));
      dpChips.push(chip);
    }
    dpStrip.replaceChildren(...dpChips);

    if (step.kind === "intro") {
      kicker.textContent = t("เริ่มต้น", "Start");
      title.textContent = t(`เตรียมงาน ${step.n} ชิ้น เรียงตามเวลาสิ้นสุด`, `Prepare ${step.n} jobs sorted by end time`);
      body.textContent = t(
        `dp[0] = 0 กับงานว่างเปล่า จากนั้นทีละงานจะเทียบระหว่างข้ามงานกับเลือกงานที่จบที่เร็วที่สุด`,
        `dp[0] = 0 with no jobs, then each job compares skipping it versus taking it.`,
      );
      searchLine.hidden = true;
      searchLine.textContent = "";
      equation.textContent = "dp[0] = 0";
      candidates.replaceChildren();
    } else if (step.kind === "job") {
      const { job, predecessor, dpBefore, dpP, candidate, dpAfter } = step;
      const previousJob = predecessor > 0 ? step.jobs[predecessor - 1] : null;
      kicker.textContent = t(`งานที่ ${step.index} จาก ${step.n}`, `Job ${step.index} of ${step.n}`);
      title.textContent = t(
        `งาน J${job.index}: [${job.start}, ${job.end}] · กำไร ${job.profit}`,
        `Job J${job.index}: [${job.start}, ${job.end}] · profit ${job.profit}`,
      );
      body.textContent = previousJob
        ? t(
            `งาน J${job.index} เริ่มที่ ${job.start} ซึ่งหลังหรือเท่ากับจุดสิ้นสุดของ J${predecessor} (${previousJob.end}) จึงไม่ทับ ใช้ dp[${predecessor}] = ${dpP} แล้วเทียบกับ dp[${job.index - 1}] = ${dpBefore}`,
            `Job J${job.index} starts at ${job.start}, at or after J${predecessor} ends at ${previousJob.end}, so they do not overlap. Use dp[${predecessor}] = ${dpP} and compare it with dp[${job.index - 1}] = ${dpBefore}.`,
          )
        : t(
            `ยังไม่มีงานใดจบก่อนเริ่มของ J${job.index} จึงใช้ dp[0] = 0 เป็นค่าอ้างอิงในการเทียบ`,
            `No job ends before J${job.index} starts, so use dp[0] = 0 as the reference.`,
          );
      searchLine.hidden = false;
      const parts = step.search.comparisons.map((comparison) => t(
        `mid ${comparison.mid}: end ${comparison.end} ${comparison.goRight ? "≤" : ">"} start → ${comparison.goRight ? "ขวา" : "ซ้าย"}`,
        `mid ${comparison.mid}: end ${comparison.end} ${comparison.goRight ? "<=" : ">"} start → ${comparison.goRight ? "right" : "left"}`,
      ));
      searchLine.textContent = parts.length
        ? `${parts.join(" · ")} → p=${predecessor}`
        : t(`p=0 (ไม่มีงานก่อนหน้า)`, `p=0 (no earlier job)`);
      equation.textContent = t(
        `dp[${job.index}] = max(dp[${job.index - 1}], ${job.profit} + dp[${predecessor}]) = max(${dpBefore}, ${candidate}) = ${dpAfter}`,
        `dp[${job.index}] = max(dp[${job.index - 1}], ${job.profit} + dp[${predecessor}]) = max(${dpBefore}, ${candidate}) = ${dpAfter}`,
      );
      candidates.replaceChildren(
        candidateChip(`dp[${job.index - 1}] = ${dpBefore}`, false),
        candidateChip(`กำไร + dp[${predecessor}] = ${job.profit} + ${dpP} = ${candidate}`, candidate > dpBefore),
        candidateChip(`dp[${job.index}] = ${dpAfter}`, true),
      );
    } else {
      kicker.textContent = t("สรุปผล", "Result");
      title.textContent = t(`กำไรสูงสุด ${step.answer}`, `Maximum profit ${step.answer}`);
      const list = step.chosenJobs.map((job) => t(
        `J${job.index} [${job.start}, ${job.end}] (${job.profit})`,
        `J${job.index} [${job.start}, ${job.end}] (${job.profit})`,
      )).join(", ");
      body.textContent = t(
        `เลือกงาน ${list} รวมเป็น ${step.answer}`,
        `Selected ${list} for a total of ${step.answer}.`,
      );
      searchLine.hidden = true;
      searchLine.textContent = "";
      equation.textContent = `dp[${step.n}] = ${step.answer}`;
      candidates.replaceChildren(candidateChip(`dp[${step.n}] = ${step.answer}`, true));
    }

    const solved = done && answer.check.disabled && answer.message.dataset.kind === "success";
    answer.check.disabled = !done || solved;
    answer.input.disabled = !done || solved;

    log.replaceChildren(
      ...steps.map((item, index) => {
        const button = element("button", `js-log-chip${index === stepIndex ? " is-current" : ""}`);
        button.type = "button";
        button.textContent = index === 0
          ? t("เริ่ม", "Start")
          : index === steps.length - 1
            ? t("สรุป", "Result")
            : String(index);
        button.addEventListener("click", () => {
          stopAuto();
          stepIndex = index;
          render();
        });
        return button;
      }),
    );

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = done;
    resultButton.disabled = done;
    autoButton.disabled = done;
    autoButton.textContent = autoTimer === null
      ? t("เล่นอัตโนมัติ", "Auto play")
      : t("หยุดอัตโนมัติ", "Stop auto");
    autoButton.classList.toggle("is-active", autoTimer !== null);

    if (done) {
      setStatus(
        shell,
        t(`จัดตารางงานครบ กำไรสูงสุด ${step.answer}`, `Done — maximum profit ${step.answer}.`),
        "success",
      );
    } else if (step.kind === "intro") {
      setStatus(shell, t(`เริ่มจาก dp[0] = 0 กับ ${step.n} งาน`, `Start with dp[0] = 0 and ${step.n} jobs.`));
    } else {
      setStatus(
        shell,
        t(`กำลังพิจารณางาน J${current.index} (dp[${current.index}] = ${step.dpAfter})`, `Considering job J${current.index} (dp[${current.index}] = ${step.dpAfter}).`),
      );
    }
  }

  rebuild();
  revealStepCard();
  window.setTimeout(revealStepCard, 300);
}
