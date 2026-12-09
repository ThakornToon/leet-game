import {
  actionButton,
  clearFeedback,
  createGameShell,
  element,
  labelledInput,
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
    title: t("ค้นหาเวอร์ชันเสีย", "Find the first bad version"),
    description: t(
      "ตรวจเวอร์ชันแล้วใช้ผลดีหรือเสียเพื่อตัดช่วงค้นหาให้แคบลง",
      "Test versions and use the good/bad result to narrow the search range.",
    ),
  });
  let versionCount = 40;
  let firstBad = 1;
  let low = 1;
  let high = versionCount;
  let tests = 0;
  let finished = false;
  let maxVersions = 1000;
  const rangeLabel = element("p", "target-label", "");
  const testHistory = element("ol", "guess-history");
  const inputField = labelledInput(t("เวอร์ชันที่ต้องการตรวจ", "Version to test"), {
    type: "number",
    min: 1,
    max: versionCount,
    placeholder: t("ใส่หมายเลขเวอร์ชัน", "Enter a version number"),
  });
  const testButton = actionButton(t("ตรวจเวอร์ชัน", "Test version"), testVersion, "button-primary");
  const optimalLabel = element("span", "stat-chip", "");
  const panel = sidePanel(
    shell.sidebar,
    t("ตรวจสอบเวอร์ชัน", "Test versions"),
    t("หาเวอร์ชันเสียแรกสุด", "Find the first bad version"),
    t(
      "เวอร์ชันหลังจากเวอร์ชันเสียแรกสุดจะเสียทั้งหมด พยายามหาคำตอบโดยตรวจให้น้อยครั้ง",
      "Every version after the first bad one is also bad. Find it with as few tests as possible.",
    ),
  );
  panel.append(inputField.label, testButton, optimalLabel);
  shell.board.append(
    rangeLabel,
    element("p", "lane-label", t("ประวัติการตรวจ", "Test history")),
    testHistory,
  );
  shell.actions.append(actionButton(t("สุ่มเวอร์ชันใหม่", "Randomize versions"), newRound, "button-secondary"));
  randomSizeLimitControl(shell.sidebar, {
    label: t("จำนวนเวอร์ชันสูงสุด", "Maximum number of versions"),
    min: 20,
    max: 1000,
    onApply: (value) => {
      maxVersions = value;
      newRound();
    },
  });
  inputField.input.addEventListener("input", () => inputField.input.setCustomValidity(""));
  inputField.input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") testVersion();
  });

  function render() {
    rangeLabel.textContent = t(
      `ช่วงที่ยังเป็นไปได้: ${low} – ${high}`,
      `Possible range: ${low} – ${high}`,
    );
    optimalLabel.textContent = t(
      `ค้นหาได้ในไม่เกิน ${Math.ceil(Math.log2(versionCount))} ครั้ง`,
      `Binary search needs at most ${Math.ceil(Math.log2(versionCount))} tests.`,
    );
    inputField.input.min = String(low);
    inputField.input.max = String(high);
    inputField.input.disabled = finished;
    testButton.disabled = finished;
  }

  function testVersion() {
    if (finished) return;
    const version = Number(inputField.input.value);
    if (!Number.isInteger(version) || version < low || version > high) {
      inputField.input.setCustomValidity(t(
        `ใส่จำนวนเต็มในช่วง ${low} ถึง ${high}`,
        `Enter a whole number from ${low} to ${high}.`,
      ));
      inputField.input.reportValidity();
      return;
    }
    inputField.input.setCustomValidity("");
    tests += 1;
    const bad = version >= firstBad;
    const entry = element("li", "guess-entry");
    entry.append(
      element("span", "guess-value", `#${version}`),
      element("span", bad ? "guess-high" : "guess-low", bad ? t("เสีย", "Bad") : t("ดี", "Good")),
    );
    testHistory.append(entry);
    if (bad) high = version;
    else low = version + 1;
    inputField.input.value = "";
    clearFeedback(shell);
    if (low === high) {
      finished = true;
      const limit = Math.ceil(Math.log2(versionCount));
      setStatus(shell, t(
        `เวอร์ชันเสียแรกสุดคือ ${low} พบใน ${tests} ครั้ง`,
        `The first bad version is ${low}. Found in ${tests} tests.`,
      ), "success");
      showFeedback(
        shell,
        "success",
        tests <= limit
          ? t("ถูกต้อง และค้นหาได้ภายในจำนวนครั้งแบบ binary search", "Correct, and found within the binary-search limit.")
          : t("ถูกต้องแล้ว ครั้งต่อไปลองตัดช่วงค้นหาครึ่งหนึ่งทุกครั้ง", "Correct. Next time, halve the search range each time."),
      );
    } else {
      setStatus(shell, t("ช่วงค้นหาแคบลงแล้ว เลือกเวอร์ชันถัดไป", "The search range is narrower. Choose the next version."));
    }
    render();
  }

  function newRound() {
    versionCount = randomSize(20, maxVersions);
    firstBad = randomInteger(1, versionCount);
    low = 1;
    high = versionCount;
    tests = 0;
    finished = false;
    inputField.input.value = "";
    inputField.input.setCustomValidity("");
    inputField.input.disabled = false;
    testHistory.replaceChildren();
    clearFeedback(shell);
    setStatus(shell, t("ทดสอบเวอร์ชันเพื่อหาจุดเริ่มต้นของความเสียหาย", "Test versions to find where the failures begin."));
    render();
  }

  newRound();
}
