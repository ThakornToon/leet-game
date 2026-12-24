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
import {
  MAX_DAYS,
  MAX_JOBS,
  MIN_DAYS,
  MIN_JOBS,
  buildSteps,
  randomCase,
} from "./minimum-difficulty-job-schedule-core.js";

const AUTO_DELAY_MS = 900;
const INITIAL_JOBS = [6, 5, 4, 3, 2, 1];
const INITIAL_DAYS = 2;

function validCellCount(jobs, days) {
  let count = 0;
  for (let i = 1; i <= jobs; i += 1) count += Math.min(i, days);
  return count;
}

function linearIndex(i, k, days) {
  let count = 0;
  for (let row = 1; row < i; row += 1) count += Math.min(row, days);
  return count + (k - 1);
}

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("ความยากขั้นต่ำของตารางงาน", "Minimum Difficulty of a Job Schedule"),
    description: t(
      "แบ่งงานเป็น d ช่วงต่อเนื่องตามลำดับ ค่าวันหนึ่งมีค่าใช้จ่ายเป็นค่าสูงสุดของงานในวันนั้น จัดให้ผลรวมต่ำที่สุดด้วย DP",
      "Split jobs into d contiguous segments in order; a day costs the maximum difficulty in it. Minimize the total with DP.",
    ),
  });

  let maxJobs = MAX_JOBS;
  let maxDays = MAX_DAYS;
  let jobDifficulty = [...INITIAL_JOBS];
  let days = INITIAL_DAYS;
  let steps = buildSteps(jobDifficulty, days);
  let stepIndex = 0;
  let auto = false;
  let autoTimer = null;

  // Left column: job chips and the DP table.
  const visual = element("div", "mds-visual");

  const jobsCard = element("section", "mds-card");
  const jobsHead = element("div", "mds-card-head");
  jobsHead.append(
    element("p", "section-label", t("ข้อมูลปัจจุบัน", "Current data")),
    element("h3", "", t("งานและวัน", "Jobs and days")),
  );
  const jobsMeta = element("div", "mds-meta");
  const jobsMetaCount = element("span", "mds-chip", "");
  const jobsMetaDays = element("span", "mds-chip", "");
  const jobsMetaFeasible = element("span", "mds-chip", "");
  jobsMeta.append(jobsMetaCount, jobsMetaDays, jobsMetaFeasible);
  const jobsBoard = element("div", "mds-jobs");
  const jobsCaption = element(
    "p",
    "mds-caption",
    t("ลำดับงานต้องคงเดิม แต่ละวันเป็นช่วงต่อเนื่องและวันละอย่างน้อย 1 งาน", "Jobs keep their order; each day is a contiguous block with at least one job."),
  );
  jobsCard.append(jobsHead, jobsMeta, jobsBoard, jobsCaption);

  const dpCard = element("section", "mds-card");
  const dpHead = element("div", "mds-card-head");
  dpHead.append(
    element("p", "section-label", t("ผลลัพธ์", "Result")),
    element("h3", "", t("ตาราง DP", "DP table")),
  );
  const dpWrap = element("div", "mds-dp-wrap");
  const dpTable = document.createElement("table");
  dpTable.className = "mds-dp-table";
  dpTable.setAttribute("aria-label", t("ตาราง dp[i][k]", "dp[i][k] table"));
  dpWrap.append(dpTable);
  const dpCaption = element(
    "p",
    "mds-caption",
    t(
      "dp[i][k] คือความยากรวมต่ำสุดของงาน i งานแรกที่แบ่งเป็น k วัน · · ยังไม่คำนวณ – ไม่ใช่ได้ (k > i) ∞ = เป็นไปไม่ได้",
      "dp[i][k] is the minimum total difficulty for the first i jobs in k days. · not calculated yet, – not applicable (k > i), ∞ impossible.",
    ),
  );
  dpCard.append(dpHead, dpWrap, dpCaption);

  visual.append(jobsCard, dpCard);

  // Step card: explanation, candidate choices, and live stats.
  const stepCard = element("section", "mds-step-card");
  const progress = element("div", "mds-progress");
  const progressFill = element("span");
  progress.append(progressFill);
  const kicker = element("p", "mds-kicker", "");
  const stepTitle = element("h3", "mds-step-title", "");
  const stepBody = element("p", "mds-step-body", "");
  const stepMath = element("p", "mds-step-math", "");
  const detail = element("div", "mds-detail");
  const stats = element("div", "mds-stats", "");
  stepCard.append(progress, kicker, stepTitle, stepBody, stepMath, detail, stats);

  const layout = element("div", "mds-layout");
  layout.append(visual, stepCard);
  shell.board.append(layout);

  function jobChip(index, value) {
    const chip = element("div", "mds-job");
    chip.append(
      element("span", "mds-job-index", String(index)),
      element("strong", "", String(value)),
    );
    chip.setAttribute(
      "aria-label",
      t(`งาน ${index} ความยาก ${value}`, `Job ${index}, difficulty ${value}`),
    );
    return chip;
  }

  function renderJobs(step) {
    jobsMetaCount.textContent = t(`งาน: ${step.jobs.length}`, `Jobs: ${step.jobs.length}`);
    jobsMetaDays.textContent = t(`วัน: ${step.days}`, `Days: ${step.days}`);
    const feasible = step.jobs.length > 0 && step.days <= step.jobs.length;
    jobsMetaFeasible.textContent = feasible ? t("ใช้ได้", "Feasible") : t("ไม่ใช้ได้", "Not feasible");
    jobsMetaFeasible.classList.toggle("is-bad", !feasible);

    jobsBoard.replaceChildren();

    if (step.kind === "done") {
      const daysWrap = element("div", "mds-days");
      for (const segment of step.segments) {
        const day = element("div", "mds-day");
        const head = element("div", "mds-day-head");
        head.append(
          element("span", "", t(`วัน ${segment.day}`, `Day ${segment.day}`)),
          element("strong", "", t(`ค่าสูงสุด ${segment.max}`, `max ${segment.max}`)),
        );
        const chips = element("div", "mds-day-jobs");
        segment.jobs.forEach((value, offset) => {
          chips.append(jobChip(segment.start + offset + 1, value));
        });
        day.append(head, chips);
        daysWrap.append(day);
      }
      jobsBoard.append(daysWrap);
      return;
    }

    const list = element("div", "mds-jobs");
    step.jobs.forEach((value, index) => list.append(jobChip(index + 1, value)));
    jobsBoard.append(list);

    if (step.kind === "cell") {
      const chosenStart = step.chosenJ;
      const chosenEnd = step.i - 1;
      step.jobs.forEach((value, index) => {
        if (index >= chosenStart && index <= chosenEnd) {
          const chip = list.children[index];
          chip.classList.add("is-segment");
        }
      });
      const segment = step.jobs.slice(chosenStart, chosenEnd + 1);
      jobsBoard.append(
        element(
          "p",
          "mds-segment-note",
          t(
            `ช่วงวันที่ ${step.k}: งาน ${chosenStart + 1}–${step.i} · ค่าสูงสุด ${Math.max(...segment)}`,
            `Day ${step.k} segment: jobs ${chosenStart + 1}–${step.i} · max ${Math.max(...segment)}`,
          ),
        ),
      );
    }

    if (step.kind === "impossible") {
      jobsBoard.append(
        element(
          "p",
          "mds-warning",
          t(
            `d = ${step.days} > งาน ${step.jobs.length} จึงไม่มีตารางเวลาที่ใช้ได้`,
            `d = ${step.days} > ${step.jobs.length} jobs, so no valid schedule exists.`,
          ),
        ),
      );
    }
  }

  function renderDp(step) {
    const n = step.jobs.length;
    const totalCells =
      step.kind === "done"
        ? validCellCount(n, step.days)
        : step.kind === "cell"
          ? linearIndex(step.i, step.k, step.days) + 1
          : 0;

    dpTable.replaceChildren();

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    const corner = document.createElement("th");
    corner.scope = "col";
    corner.textContent = "i/k";
    headRow.append(corner);
    for (let k = 0; k <= step.days; k += 1) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = String(k);
      th.setAttribute("aria-label", t(`วัน ${k}`, `Days ${k}`));
      headRow.append(th);
    }
    thead.append(headRow);
    dpTable.append(thead);

    const tbody = document.createElement("tbody");
    for (let i = 0; i <= n; i += 1) {
      const row = document.createElement("tr");
      const rowHead = document.createElement("th");
      rowHead.scope = "row";
      rowHead.textContent = String(i);
      rowHead.setAttribute("aria-label", t(`งาน ${i}`, `Jobs ${i}`));
      row.append(rowHead);

      for (let k = 0; k <= step.days; k += 1) {
        const td = document.createElement("td");
        const value = step.dp[i][k];
        let text = "·";
        let classes = ["mds-dp-cell"];
        let label = t(
          `dp[${i}][${k}] ยังไม่คำนวณ`,
          `dp[${i}][${k}] not calculated`,
        );

        if (i === 0 || k === 0) {
          classes.push("is-base");
          text = value === Infinity ? "∞" : String(value);
          label = t(
            `dp[${i}][${k}] = ${text} (ฐาน)`,
            `dp[${i}][${k}] = ${text} (base)`,
          );
        } else if (k > i) {
          classes.push("is-na");
          text = "–";
          label = t(
            `dp[${i}][${k}] ไม่ใช่ได้เพราะ k > i`,
            `dp[${i}][${k}] not applicable because k > i`,
          );
        } else if (linearIndex(i, k, step.days) >= totalCells) {
          classes.push("is-pending");
        } else {
          classes.push("is-computed");
          text = value === Infinity ? "∞" : String(value);
          label = t(
            `dp[${i}][${k}] = ${text}`,
            `dp[${i}][${k}] = ${text}`,
          );

          if (step.kind === "cell" && i === step.i && k === step.k) {
            classes.push("is-current");
            label += ` · ${t("ช่องปัจจุบัน", "current cell")}`;
          }
          if (
            step.kind === "cell" &&
            i === step.chosenJ &&
            k === step.k - 1
          ) {
            classes.push("is-prev");
            label += ` · ${t("จุดต่อยอดที่เลือก", "chosen predecessor")}`;
          }
          if (step.kind === "done" && i === n && k === step.days) {
            classes.push("is-answer");
            label += ` · ${t("คำตอบ", "answer")}`;
          }
        }

        td.className = classes.join(" ");
        td.textContent = text;
        td.setAttribute("aria-label", label);
        row.append(td);
      }
      tbody.append(row);
    }

    dpTable.append(tbody);
  }

  function renderCandidates(step) {
    const list = element("div", "mds-candidates");
    step.candidates.forEach((candidate, index) => {
      const row = element(
        "div",
        index === step.bestIndex ? "mds-candidate is-best" : "mds-candidate",
      );
      row.append(
        element("span", "mds-candidate-j", `j = ${candidate.j}`),
        element(
          "span",
          "mds-candidate-expr",
          t(
            `dp[${candidate.j}][${step.k - 1}] ${candidate.dpPrev} + max(งาน ${candidate.start + 1}–${candidate.end + 1}) ${candidate.maxSegment} = ${candidate.candidate}`,
            `dp[${candidate.j}][${step.k - 1}] ${candidate.dpPrev} + max(jobs ${candidate.start + 1}–${candidate.end + 1}) ${candidate.maxSegment} = ${candidate.candidate}`,
          ),
        ),
      );
      if (index === step.bestIndex) {
        row.append(element("span", "mds-badge", t("ที่ดีที่สุด", "best")));
      }
      list.append(row);
    });
    detail.replaceChildren(list);
  }

  function renderTrace(step) {
    const list = element("div", "mds-trace");
    let row = step.i;
    let col = step.k;

    while (col > 0) {
      const cellStep = steps.find((item) => item.kind === "cell" && item.i === row && item.k === col);
      const chosen = cellStep.candidates[cellStep.bestIndex];
      const line = element("div", "mds-trace-line");
      line.append(
        element("span", "mds-trace-label", `dp[${row}][${col}]`),
        element(
          "span",
          "mds-trace-expr",
          t(
            `= dp[${chosen.j}][${col - 1}] ${chosen.dpPrev} + max(งาน ${chosen.start + 1}–${chosen.end + 1}) ${chosen.maxSegment} = ${chosen.candidate}`,
            `= dp[${chosen.j}][${col - 1}] ${chosen.dpPrev} + max(jobs ${chosen.start + 1}–${chosen.end + 1}) ${chosen.maxSegment} = ${chosen.candidate}`,
          ),
        ),
      );
      list.append(line);
      row = chosen.j;
      col -= 1;
    }

    detail.replaceChildren(
      list,
      element("div", "mds-trace-total", t(`ผลรวม = ${step.answer}`, `Total = ${step.answer}`)),
    );
  }

  function renderStats(step) {
    if (step.kind === "intro") {
      stats.replaceChildren(
        stat(t("จำนวนงาน", "Jobs"), String(step.jobs.length)),
        stat(t("จำนวนวัน", "Days"), String(step.days)),
        stat(t("ใช้ได้หรือไม่", "Feasible"), step.jobs.length > 0 && step.days <= step.jobs.length ? t("ได้", "Yes") : t("ไม่ได้", "No")),
        stat(t("ช่องที่คำนวณ", "Cells computed"), `0 / ${validCellCount(step.jobs.length, step.days)}`),
      );
      return;
    }

    if (step.kind === "cell") {
      const best = step.candidates[step.bestIndex];
      stats.replaceChildren(
        stat(t(`dp[${step.i}][${step.k}]`, `dp[${step.i}][${step.k}]`), String(best.candidate)),
        stat(t("ตัวเลือก j", "Candidate j splits"), String(step.candidates.length)),
        stat(t("ตัดก่อนงาน", "Split before job"), String(best.j)),
        stat(t("ช่วงวันที่", "Day segment"), `${best.j + 1}–${step.i}`),
        stat(t("วันที่", "Day"), String(step.k)),
      );
      return;
    }

    if (step.kind === "done") {
      const sum = step.segments.reduce((total, segment) => total + segment.cost, 0);
      stats.replaceChildren(
        stat(t("คำตอบ", "Answer"), String(step.answer)),
        stat(t("จำนวนวัน", "Days"), String(step.days)),
        stat(t("จำนวนงาน", "Jobs"), String(step.jobs.length)),
        stat(t("วันสูงสุด", "Largest day"), String(Math.max(...step.segments.map((segment) => segment.cost)))),
        stat(t("ตรวจสอบผลรวม", "Sum check"), `${sum} = ${step.answer}`),
      );
      return;
    }

    stats.replaceChildren(
      stat(t("จำนวนงาน", "Jobs"), String(step.jobs.length)),
      stat(t("จำนวนวัน", "Days"), String(step.days)),
      stat(t("ใช้ได้หรือไม่", "Feasible"), t("ไม่ได้", "No")),
      stat(t("คำตอบ", "Answer"), "-1"),
    );
  }

  function stat(label, value) {
    const wrap = element("div", "mds-stat");
    wrap.append(element("span", "mds-stat-label", label), element("strong", "", value));
    return wrap;
  }

  function renderDetail(step) {
    if (step.kind === "cell") {
      renderCandidates(step);
      return;
    }

    if (step.kind === "done") {
      renderTrace(step);
      return;
    }

    if (step.kind === "impossible") {
      detail.replaceChildren(
        element(
          "div",
          "mds-warning",
          t(
            `ต้องมีงานอย่างน้อย 1 งานต่อวัน ดังนั้น d = ${step.days} ต้องไม่เกินจำนวนงาน ${step.jobs.length}`,
            `Each day needs at least one job, so d must be at most the ${step.jobs.length} jobs.`,
          ),
        ),
      );
      return;
    }

    detail.replaceChildren();
  }

  function render() {
    const step = steps[stepIndex];
    const final = stepIndex === steps.length - 1;
    const totalCells = validCellCount(step.jobs.length, step.days);
    const progress = steps.length > 1 ? stepIndex / (steps.length - 1) : 0;

    progressFill.style.width = `${progress * 100}%`;
    kicker.textContent = t(
      `ขั้น ${stepIndex + 1} / ${steps.length}`,
      `Step ${stepIndex + 1} / ${steps.length}`,
    );

    if (step.kind === "intro") {
      stepTitle.textContent = t("อ่านงานและตาราง DP", "Read the jobs and the DP table");
      stepBody.textContent = t(
        `มีงาน ${step.jobs.length} ช่องตามลำดับ ต้องแบ่งเป็น ${step.days} วัน แต่ละวันต่อเนื่องและวันละอย่างน้อย 1 งาน ค่าวันหนึ่งมีค่าใช้จ่ายเป็นค่าสูงสุดของงานในวันนั้น ผลรวมคือความยากรวมที่ต้องลดให้ต่ำสุด`,
        `There are ${step.jobs.length} jobs in order. Split them into ${step.days} contiguous days, each with at least one job; a day costs its maximum difficulty. Minimize the total.`,
      );
      stepMath.textContent = t(
        "dp[i][k] = min_{k-1 ≤ j < i} (dp[j][k-1] + max(งาน j+1..i))\ndp[0][0] = 0 · dp[i][0] = dp[0][k] = ∞\nคำตอบ = dp[n][d]",
        "dp[i][k] = min_{k-1 ≤ j < i} (dp[j][k-1] + max(jobs j+1..i))\ndp[0][0] = 0 · dp[i][0] = dp[0][k] = ∞\nanswer = dp[n][d]",
      );
      if (step.jobs.length === 0 || step.days > step.jobs.length) {
        stepBody.textContent = t(
          `แต่ละวันต้องมีงานอย่างน้อย 1 ช่อง ดังนั้น d = ${step.days} ต้องไม่เกินจำนวนงาน ${step.jobs.length} หากเกินจะคำตอบเป็น -1`,
          `Each day needs at least one job, so d = ${step.days} must not exceed the ${step.jobs.length} jobs; otherwise the answer is -1.`,
        );
      }
      detail.replaceChildren();
    } else if (step.kind === "cell") {
      const best = step.candidates[step.bestIndex];
      stepTitle.textContent = t(
        `คำนวณ dp[${step.i}][${step.k}] = ${best.candidate}`,
        `Compute dp[${step.i}][${step.k}] = ${best.candidate}`,
      );

      if (step.k === 1) {
        stepBody.textContent = t(
          `วันแรกต้องทำงานงาน ${1}–${step.i} ทั้งหมด ค่าใช้จ่ายวันนั้นคือค่าสูงสุดของงานช่วงนี้ = ${best.maxSegment} ดังนั้น dp[${step.i}][1] = ${best.candidate}`,
          `The first day must do jobs 1–${step.i}; its cost is the maximum in that block = ${best.maxSegment}, so dp[${step.i}][1] = ${best.candidate}.`,
        );
      } else {
        stepBody.textContent = t(
          `วันสุดท้ายต้องตัดก่อนงานหนึ่งจุด (j ตั้งแต่ ${step.k - 1} ถึง ${step.i - 1}) แต่ละจุดจะได้ dp[j][${step.k - 1}] + max(งาน j+1–${step.i}) ลองทุกจุดแล้วเลือกค่าต่ำสุด ที่ดีที่สุดคือ j = ${best.j} ช่วง ${best.j + 1}–${step.i} ค่าสูงสุด ${best.maxSegment} รวม ${best.candidate}`,
          `The last day ends at job ${step.i}; choose a split j from ${step.k - 1} to ${step.i - 1}. Each j gives dp[j][${step.k - 1}] + max(jobs j+1–${step.i}). Try all and take the minimum; the best is j = ${best.j}, block ${best.j + 1}–${step.i}, max ${best.maxSegment}, total ${best.candidate}.`,
        );
      }

      stepMath.textContent = t(
        step.k === 1
          ? `dp[${step.i}][1] = max(งาน 1–${step.i}) = ${best.candidate}`
          : `dp[${step.i}][${step.k}] = min (${best.j}) = ${best.candidate}`,
        step.k === 1
          ? `dp[${step.i}][1] = max(jobs 1–${step.i}) = ${best.candidate}`
          : `dp[${step.i}][${step.k}] = min (j=${best.j}) = ${best.candidate}`,
      );

      renderDetail(step);
    } else if (step.kind === "done") {
      stepTitle.textContent = t(
        `คำตอบ: ${step.answer}`,
        `Answer: ${step.answer}`,
      );
      const schedule = step.segments
        .map(
          (segment) =>
            t(
              `วัน ${segment.day}: งาน ${segment.start + 1}–${segment.end + 1} (สูงสุด ${segment.max})`,
              `Day ${segment.day}: jobs ${segment.start + 1}–${segment.end + 1} (max ${segment.max})`,
            ),
        )
        .join(" · ");

      stepBody.textContent = t(
        `ตารางเวลาที่ดีที่สุดใช้ ${step.days} วัน: ${schedule} ผลรวมคือ ${step.answer}`,
        `The best schedule uses ${step.days} days: ${schedule} The total is ${step.answer}.`,
      );
      stepMath.textContent = t(
        `${step.answer} = ${step.segments.map((segment) => segment.cost).join(" + ")}`,
        `${step.answer} = ${step.segments.map((segment) => segment.cost).join(" + ")}`,
      );

      renderDetail(step);
    } else {
      stepTitle.textContent = t("d > n ไม่สามารถจัดได้", "d > n is impossible");
      stepBody.textContent = t(
        `แต่ละวันต้องมีงานอย่างน้อย 1 ช่อง และงานต้องคงลำดับ ดังนั้นงาน ${step.jobs.length} ช่องทำได้ไม่เกิน ${step.jobs.length} วัน เมื่อ d = ${step.days} > ${step.jobs.length} คำตอบคือ -1`,
        `Each day needs at least one job and jobs keep their order, so ${step.jobs.length} jobs can span at most ${step.jobs.length} days. With d = ${step.days} > ${step.jobs.length}, the answer is -1.`,
      );
      stepMath.textContent = t("-1", "-1");

      renderDetail(step);
    }

    renderJobs(step);
    renderDp(step);
    renderStats(step);

    previousButton.disabled = stepIndex === 0;
    nextButton.disabled = final;
    resultButton.disabled = final;
    autoButton.disabled = final;
    autoButton.textContent = auto ? t("หยุดอัตโนมัติ", "Stop auto") : t("เล่นอัตโนมัติ", "Auto play");

    if (final) {
      answer.input.disabled = false;
      answer.check.disabled = false;
    } else {
      answer.reset();
      answer.input.disabled = true;
      answer.check.disabled = true;
    }

    if (final) {
      if (step.kind === "done") {
        setStatus(
          shell,
          t(`คำตอบที่ดีที่สุดคือ ${step.answer}`, `The best total difficulty is ${step.answer}.`),
          "success",
        );
        showFeedback(
          shell,
          "success",
          t(`พบคำตอบที่ดีที่สุด: ${step.answer}`, `Found the best total: ${step.answer}.`),
        );
      } else {
        setStatus(
          shell,
          t("d > n จึงไม่มีตารางเวลาที่ใช้ได้ คำตอบคือ -1", "d > n, so no valid schedule exists; the answer is -1."),
          "error",
        );
        showFeedback(
          shell,
          "error",
          t("ไม่มีตารางเวลาที่ใช้ได้ — คำตอบคือ -1", "No valid schedule — the answer is -1."),
        );
      }
    } else {
      setStatus(
        shell,
        stepIndex === 0
          ? t("กดขั้นถัดไปหรือเล่นอัตโนมัติเพื่อเริ่มคำนวณ", "Press Next step or Auto play to start computing.")
          : t(
              `ขั้น ${stepIndex + 1} / ${steps.length} · กำลังคำนวณ dp[${step.i}][${step.k}]`,
              `Step ${stepIndex + 1} / ${steps.length} · computing dp[${step.i}][${step.k}]`,
            ),
        "",
      );
      clearFeedback(shell);
    }
  }

  const previousButton = actionButton(
    t("ขั้นก่อนหน้า", "Previous step"),
    () => {
      stopAuto();
      if (stepIndex > 0) {
        stepIndex -= 1;
        render();
      }
    },
    "button-outline",
  );
  const nextButton = actionButton(t("ขั้นถัดไป", "Next step"), () => {
    stopAuto();
    if (stepIndex < steps.length - 1) {
      stepIndex += 1;
      render();
    }
  }, "button-primary");
  const autoButton = actionButton(t("เล่นอัตโนมัติ", "Auto play"), toggleAuto, "button-secondary");
  const resultButton = actionButton(t("ไปที่ผลลัพธ์", "Jump to result"), () => {
    stopAuto();
    if (stepIndex !== steps.length - 1) {
      stepIndex = steps.length - 1;
      render();
    }
  }, "button-outline");
  const restartButton = actionButton(t("เริ่มใหม่", "Restart"), () => {
    stopAuto();
    stepIndex = 0;
    render();
  }, "button-outline");
  const randomButton = actionButton(t("สุ่มพารามิเตอร์", "Randomize parameters"), newRound, "button-outline");

  previousButton.dataset.action = "previous";
  nextButton.dataset.action = "next";
  autoButton.dataset.action = "auto";
  resultButton.dataset.action = "result";
  restartButton.dataset.action = "restart";
  randomButton.dataset.action = "randomize";

  shell.actions.append(
    previousButton,
    nextButton,
    autoButton,
    resultButton,
    restartButton,
    randomButton,
  );

  const answer = answerPanel(shell, {
    title: t("คำตอบที่ดีที่สุด", "Best total difficulty"),
    label: t("ความยากรวม", "Total difficulty"),
    type: "number",
    min: -1,
    validate(value) {
      if (value.trim() === "") {
        return { ok: false, message: t("ใส่คำตอบ", "Enter the answer") };
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        return { ok: false, message: t("ใส่จำนวนเต็ม", "Enter a whole number") };
      }
      const expected = steps[steps.length - 1].answer;
      if (parsed !== expected) {
        return {
          ok: false,
          message: t(`ยังไม่ถูก — คำตอบคือ ${expected}`, `Not yet — the answer is ${expected}`),
        };
      }
      return {
        ok: true,
        message: t(`ถูกต้อง! คำตอบคือ ${expected}`, `Correct! The answer is ${expected}`),
      };
    },
  });
  answer.input.disabled = true;
  answer.check.disabled = true;

  const how = sidePanel(
    shell.sidebar,
    t("วิธีคิด", "How it works"),
    t("dp ตามจำนวนงานและวัน", "dp over jobs and days"),
    t(
      "dp[i][k] คือความยากรวมต่ำสุดของงาน i งานแรก (ตามลำดับ) เมื่อต้องแบ่งเป็น k วัน แต่ละวันต่อเนื่องและวันละอย่างน้อย 1 งาน",
      "dp[i][k] is the minimum total difficulty for the first i jobs, in order, split into k days.",
    ),
  );
  how.append(
    element(
      "div",
      "mds-formula",
      [
        t(
          "dp[i][k] = min_{k-1 ≤ j < i} (dp[j][k-1] + max(งาน j+1..i))",
          "dp[i][k] = min_{k-1 ≤ j < i} (dp[j][k-1] + max(jobs j+1..i))",
        ),
        "dp[0][0] = 0",
        "dp[i][0] = dp[0][k] = ∞",
        t("คำตอบ = dp[n][d]", "answer = dp[n][d]"),
      ].join("\n"),
    ),
    element(
      "p",
      "mds-side-note",
      t(
        "i คือจำนวนงานที่ทำไปแล้ว k คือจำนวนวัน j คือจำนวนงานที่ใช้ k-1 วันแรก ส่วนวันสุดท้ายใช้งาน j+1..i และค่าใช้จ่ายวันนั้นคือค่าสูงสุดของช่วงนั้น",
        "i is jobs completed, k is days, and j is jobs done in the first k-1 days. The last day covers jobs j+1..i and costs their maximum.",
      ),
    ),
  );

  const howLegend = element("div", "mds-legend");
  howLegend.append(
    legendItem("0 / ∞", t("ฐานหรือเป็นไปไม่ได้", "base or impossible"), "is-base"),
    legendItem("·", t("ยังไม่คำนวณ", "not calculated"), "is-pending"),
    legendItem("–", t("ไม่ใช่ได้ k > i", "not applicable k > i"), "is-na"),
    legendItem("●", t("ช่องปัจจุบัน", "current cell"), "is-current"),
    legendItem("◌", t("จุดต่อยอดที่เลือก", "chosen predecessor"), "is-prev"),
    legendItem("★", t("คำตอบ", "answer"), "is-answer"),
  );
  how.append(howLegend);

  sidePanel(
    shell.sidebar,
    t("เหตุผล", "Why it works"),
    t("ย่อยปัญหาและการเลือกตัดจุด", "Subproblem and split choice"),
    t(
      "ถ้าทำงาน i งานใน k วัน วันสุดท้ายต้องใช้งานช่วง j+1..i ส่วน j งานแรกต้องใช้ k-1 วันและดีที่สุด ลองจุดตัดทุกจุดแล้วเลือกผลรวมต่ำสุด",
      "If i jobs take k days, the last day covers jobs j+1..i and the first j jobs need k-1 optimal days. Try every split and keep the minimum total.",
    ),
  );
  sidePanel(
    shell.sidebar,
    t("ตัวอย่าง", "Example"),
    t("[6,5,4,3,2,1] ใน 2 วัน", "[6,5,4,3,2,1] in 2 days"),
    t(
      "ตัวอย่างเริ่มต้น: วันแรกทำงาน 1–5 ค่าสูงสุด 6 และวันที่สองทำงาน 6 ค่า 1 ผลรวม 7",
      "The initial example: day 1 does jobs 1–5 (max 6) and day 2 does job 6 (1), total 7.",
    ),
  );

  comparePanel(
    shell.sidebar,
    t("ความซับซ้อน", "Complexity"),
    t("ทำไม DP เร็ว", "Why DP is fast"),
    t(
      "การตรวจทุกตารางเวลาจะต้องเลือกจุดคั่นและคำนวณค่าสูงสุด ส่วน DP คำนวณแต่ละเซลล์ครั้งเดียวและนำค่าก่อนมาใช้",
      "Brute force tries schedules and recomputes costs; DP computes each cell once and reuses earlier results.",
    ),
    [
      [
        t("ตรวจทุกตารางเวลา", "brute force"),
        t("O(C(n−1, d−1) · n)", "O(C(n−1, d−1) · n)"),
        t("เลือกจุดคั่น d−1 จุด แล้วคำนวณค่าสูงสุดแต่ละวัน", "Choose d-1 cut points, then compute each day's maximum"),
      ],
      [
        t("DP นี้", "this DP"),
        t("O(n²d)", "O(n²d)"),
        t("แต่ละเซลล์ dp[i][k] ลองจุดตัดและอัปเดตค่าสูงสุดจากขวาไปซ้าย", "Each dp[i][k] tries splits and updates the segment max from right to left"),
      ],
      [
        t("พื้นที่", "space"),
        t("O(nd)", "O(nd)"),
        t("ตาราง dp ขนาด (n+1) × (d+1)", "A dp table of size (n+1) × (d+1)"),
      ],
    ],
  );

  const settings = settingsPanel(
    shell.sidebar,
    t("ตั้งค่า", "Settings"),
    t("เพดานอินพุต", "Input limits"),
  );
  const jobsField = labelledInput(t("เพดานจำนวนงาน (3–8)", "Maximum jobs (3–8)"), {
    type: "number",
    value: String(maxJobs),
    min: String(MIN_JOBS),
    max: String(MAX_JOBS),
    step: "1",
  });
  const daysField = labelledInput(t("เพดานจำนวนวัน (1–8)", "Maximum days (1–8)"), {
    type: "number",
    value: String(maxDays),
    min: String(MIN_DAYS),
    max: String(MAX_DAYS),
    step: "1",
  });
  const settingsHint = element(
    "p",
    "module-side-description setting-range",
    t(
      "ค่านี้เป็นเพดานของการสุ่ม ไม่ใช่ขนาดตายตัว การสุ่มจะเลือกงาน 3–เพดานงาน และวัน 1–เพดานวัน โดยมักให้ d ≤ n แต่บางครั้ง d > n เพื่อแสดงคำตอบ -1",
      "These are randomization ceilings, not fixed sizes. Random picks 3–max jobs and 1–max days, usually with d ≤ n but sometimes d > n to show -1.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้เพดานและสุ่มใหม่", "Apply limits and randomize"),
    applyLimits,
    "button-outline",
  );
  settings.append(jobsField.label, daysField.label, settingsHint, applyButton);

  function newRound() {
    stopAuto();
    const next = randomCase(maxJobs, maxDays);
    jobDifficulty = next.jobs;
    days = next.days;
    steps = buildSteps(jobDifficulty, days);
    stepIndex = 0;
    answer.reset();
    answer.input.disabled = true;
    answer.check.disabled = true;
    render();
  }

  function applyLimits() {
    const nextJobs = jobsField.input.valueAsNumber;
    const nextDays = daysField.input.valueAsNumber;

    jobsField.input.setCustomValidity(
      Number.isInteger(nextJobs) && nextJobs >= MIN_JOBS && nextJobs <= MAX_JOBS
        ? ""
        : t(`ใส่จำนวนงานตั้งแต่ ${MIN_JOBS} ถึง ${MAX_JOBS}`, `Enter jobs from ${MIN_JOBS} to ${MAX_JOBS}.`),
    );
    daysField.input.setCustomValidity(
      Number.isInteger(nextDays) && nextDays >= MIN_DAYS && nextDays <= MAX_DAYS
        ? ""
        : t(`ใส่จำนวนวันตั้งแต่ ${MIN_DAYS} ถึง ${MAX_DAYS}`, `Enter days from ${MIN_DAYS} to ${MAX_DAYS}.`),
    );

    if (!jobsField.input.reportValidity() || !daysField.input.reportValidity()) {
      setStatus(shell, t("ตรวจสอบค่าเพดานอีกครั้ง", "Check the input limits."), "error");
      return;
    }

    maxJobs = nextJobs;
    maxDays = nextDays;
    newRound();
  }

  function toggleAuto() {
    if (auto) {
      stopAuto();
      render();
      return;
    }
    if (stepIndex >= steps.length - 1) return;

    auto = true;
    autoTimer = window.setInterval(() => {
      if (stepIndex >= steps.length - 1) {
        stopAuto();
        render();
        return;
      }
      stepIndex += 1;
      render();
    }, AUTO_DELAY_MS);
    render();
  }

  function stopAuto() {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
    auto = false;
  }

  function legendItem(symbol, label, className) {
    const item = element("div", "mds-legend-item");
    item.append(element("span", `mds-swatch ${className}`, symbol));
    item.append(element("span", "", label));
    return item;
  }

  render();
}