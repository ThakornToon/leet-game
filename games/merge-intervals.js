import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  randomInteger,
  randomSize,
  randomSizeLimitControl,
  setStatus,
  showFeedback,
  sidePanel,
  t,
} from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, {
    title: t("รวมช่วงเวลาที่ทับกัน", "Merge overlapping intervals"),
    description: t(
      "เลือกช่วงเวลาสองช่วงที่ทับกัน แล้วรวมเป็นช่วงเดียว ส่งคำตอบเมื่อไม่มีช่วงใดทับกันแล้ว",
      "Select two overlapping intervals and merge them. Submit when no intervals overlap.",
    ),
  });

  let intervals = [];
  let maxIntervals = 16;
  let selected = [];

  const intervalList = element("div", "number-tiles");
  const summary = element("div", "stat-row");
  const countChip = element("span", "stat-chip");
  const selectedChip = element("span", "stat-chip");
  summary.append(countChip, selectedChip);

  const hint = element(
    "p",
    "module-side-description",
    t("เลือกช่วงสองช่วงที่ทับหรือแตะกัน แล้วกดรวมช่วง", "Select two overlapping or touching intervals, then merge them."),
  );

  const mergeButton = actionButton(t("รวมช่วงที่เลือก", "Merge selected"), mergeSelected, "button-primary");
  const submitButton = actionButton(t("ส่งคำตอบ", "Submit intervals"), submitAnswer, "button-primary");
  const panel = sidePanel(
    shell.sidebar,
    t("จัดการช่วงเวลา", "Work with intervals"),
    t("รวมช่วงที่ทับกัน", "Merge overlapping ranges"),
    t(
      "เลือกช่วงสองช่วงที่ทับหรือแตะกัน แล้วรวมให้ครอบคลุมทั้งสองช่วง",
      "Select two ranges that overlap or touch, then merge them to cover both.",
    ),
  );
  panel.append(mergeButton, submitButton);

  shell.board.append(hint, summary, intervalList);
  shell.actions.append(actionButton(t("สุ่มช่วงเวลาใหม่", "Randomize intervals"), newRound, "button-secondary"));

  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนช่วงสูงสุด", "Maximum number of intervals"),
    min: 6,
    max: 30,
    initial: 16,
    onApply: (value) => {
      maxIntervals = value;
      newRound();
    },
  });

  function sorted(values) {
    return [...values].sort((a, b) => a.start - b.start || a.end - b.end);
  }

  function expectedIntervals(values) {
    const result = [];
    for (const interval of sorted(values)) {
      const previous = result[result.length - 1];
      if (previous && interval.start <= previous.end) {
        previous.end = Math.max(previous.end, interval.end);
      } else {
        result.push({ ...interval });
      }
    }
    return result;
  }

  function render() {
    const ordered = sorted(intervals);
    intervalList.replaceChildren(
      ...ordered.map((interval) => {
        const button = actionButton(`[${interval.start}, ${interval.end}]`, () => toggleSelection(interval.id), "choice-tile");
        button.classList.toggle("is-selected", selected.includes(interval.id));
        button.setAttribute("aria-pressed", String(selected.includes(interval.id)));
        button.setAttribute(
          "aria-label",
          t(
            `ช่วง ${interval.start} ถึง ${interval.end}${selected.includes(interval.id) ? " เลือกแล้ว" : ""}`,
            `Interval ${interval.start} to ${interval.end}${selected.includes(interval.id) ? ", selected" : ""}`,
          ),
        );
        return button;
      }),
    );
    countChip.textContent = t(`ช่วงทั้งหมด ${ordered.length}`, `Intervals ${ordered.length}`);
    selectedChip.textContent = t(`เลือก ${selected.length}/2`, `Selected ${selected.length}/2`);
    mergeButton.disabled = selected.length !== 2;
  }

  function toggleSelection(id) {
    if (selected.includes(id)) {
      selected = selected.filter((item) => item !== id);
    } else if (selected.length < 2) {
      selected = [...selected, id];
    } else {
      selected = [selected[1], id];
    }
    clearFeedback(shell);
    setStatus(
      shell,
      selected.length === 2
        ? t("เลือกสองช่วงแล้วกดรวมช่วง", "Two intervals selected. Merge them.")
        : t("เลือกช่วงที่ทับกันสองช่วง แล้วกดรวมช่วง", "Select two overlapping intervals, then merge them."),
    );
    render();
  }

  function mergeSelected() {
    if (selected.length !== 2) return;
    const first = intervals.find((interval) => interval.id === selected[0]);
    const second = intervals.find((interval) => interval.id === selected[1]);
    if (!first || !second) return;
    if (first.start > second.end || second.start > first.end) {
      setStatus(
        shell,
        t("สองช่วงนี้ไม่ทับกัน เลือกช่วงที่ทับหรือแตะกัน", "Those intervals do not overlap. Choose ranges that overlap or touch."),
        "error",
      );
      showFeedback(shell, "error", t("ยังรวมช่วงที่เลือกไม่ได้", "The selected intervals cannot be merged."));
      return;
    }
    intervals = intervals.filter((interval) => !selected.includes(interval.id));
    intervals.push({
      id: Math.max(...intervals.map((interval) => interval.id), first.id, second.id) + 1,
      start: Math.min(first.start, second.start),
      end: Math.max(first.end, second.end),
    });
    selected = [];
    clearFeedback(shell);
    setStatus(shell, t("รวมช่วงแล้ว ตรวจดูว่ายังมีช่วงอื่นทับกันหรือไม่", "Merged. Check whether any other intervals still overlap."));
    render();
  }

  function submitAnswer() {
    if (selected.length > 0) {
      setStatus(shell, t("ยกเลิกการเลือกช่วงก่อนส่งคำตอบ", "Deselect the intervals before submitting."), "error");
      return;
    }
    const expected = expectedIntervals(intervals);
    const actual = sorted(intervals);
    const correct =
      actual.length === expected.length &&
      actual.every((interval, index) => interval.start === expected[index].start && interval.end === expected[index].end);
    if (correct) {
      setStatus(shell, t("ถูกต้อง! ไม่มีช่วงใดทับกันแล้ว", "Correct! No intervals overlap."), "success");
      showFeedback(shell, "success", t("รวมช่วงทั้งหมดได้ถูกต้อง", "You merged all intervals correctly."));
    } else {
      setStatus(
        shell,
        t("ยังมีช่วงที่ควรรวมอีก หรือมีช่วงที่ถูกรวมเกินไป", "Some intervals still need merging, or a merge covered too much."),
        "error",
      );
      showFeedback(shell, "error", t("ตรวจช่วงที่ทับกันแล้วลองอีกครั้ง", "Check the overlapping ranges and try again."));
    }
  }

  function generateIntervals(count) {
    const firstStart = randomInteger(0, 12);
    const firstEnd = firstStart + randomInteger(3, 7);
    const overlappingStart = randomInteger(firstStart + 1, firstEnd);
    const overlappingEnd = overlappingStart + randomInteger(2, 6);

    const generated = [
      { id: 0, start: firstStart, end: firstEnd },
      { id: 1, start: overlappingStart, end: overlappingEnd },
    ];
    const seen = new Set(generated.map(({ start, end }) => `${start}:${end}`));

    while (generated.length < count) {
      const start = randomInteger(0, 28);
      const end = start + randomInteger(1, 7);
      const key = `${start}:${end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      generated.push({ id: generated.length, start, end });
    }

    return generated;
  }

  function newRound() {
    const count = randomSize(6, maxIntervals);
    let candidate = generateIntervals(count);
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (expectedIntervals(candidate).length <= candidate.length - 2) break;
      candidate = generateIntervals(count);
    }
    intervals = candidate;
    selected = [];
    clearFeedback(shell);
    setStatus(shell, t("เลือกช่วงสองช่วงที่ทับเพื่อเริ่มรวม", "Select two overlapping intervals to begin merging."));
    render();
  }

  newRound();
}