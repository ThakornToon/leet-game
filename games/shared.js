import { t } from "../i18n.js";

export { t };

export function element(tagName, className = "", text = "") {
  const item = document.createElement(tagName);
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}

export function actionButton(text, onClick, variant = "button-outline") {
  const item = element("button", `button ${variant}`, text);
  item.type = "button";
  item.addEventListener("click", onClick);
  return item;
}

export function createGameShell(root, { title, description }) {
  const layout = element("section", "game-layout", "");
  layout.setAttribute("aria-label", title);
  const main = element("section", "game-panel module-panel", "");
  const heading = element("div", "panel-heading", "");
  const headingCopy = element("div", "", "");
  headingCopy.append(
    element("p", "section-label", t("โจทย์ปัจจุบัน", "Current problem")),
    element("h2", "", title),
  );
  heading.append(headingCopy);

  const descriptionText = element("p", "module-description", description);
  const board = element("div", "module-board", "");
  const status = element("p", "module-status", "");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const actions = element("div", "game-actions", "");
  const feedback = element("div", "result-message", "");
  feedback.setAttribute("role", "status");
  feedback.setAttribute("aria-live", "polite");
  feedback.hidden = true;
  main.append(heading, descriptionText, board, status, actions, feedback);

  const sidebar = element("aside", "side-panel", "");
  layout.append(main, sidebar);
  root.replaceChildren(layout);
  return { main, board, status, actions, feedback, sidebar };
}

export function sidePanel(sidebar, label, title, description = "") {
  const panel = element("section", "answer-card module-side-panel", "");
  panel.append(element("p", "section-label", label), element("h2", "", title));
  if (description) panel.append(element("p", "module-side-description", description));
  sidebar.append(panel);
  return panel;
}

export function settingsPanel(sidebar, label, title) {
  const panel = element("section", "custom-deal module-settings", "");
  panel.append(element("p", "section-label", label), element("h2", "", title));
  sidebar.append(panel);
  return panel;
}

export function randomSizeLimitControl(sidebar, { label, min, max, onApply }) {
  const panel = settingsPanel(
    sidebar,
    t("ตั้งค่าการสุ่ม", "Randomization"),
    t("กำหนดเพดานขนาด", "Set a size limit"),
  );
  const field = labelledInput(label, { type: "number", value: max, min, max, step: 1 });
  const hint = element(
    "p",
    "module-side-description",
    t(
      "สุ่มขนาดตั้งแต่อย่างน้อยครึ่งหนึ่งของเพดานจนถึงเพดาน",
      "Randomized size ranges from at least half the limit up to the limit.",
    ),
  );
  const applyButton = actionButton(
    t("ใช้ค่าและสุ่มใหม่", "Apply and randomize"),
    () => {
      const value = field.input.valueAsNumber;
      field.input.setCustomValidity(
        Number.isInteger(value) && value >= min && value <= max
          ? ""
          : t(`ใส่จำนวนเต็มตั้งแต่ ${min} ถึง ${max}`, `Enter a whole number from ${min} to ${max}.`),
      );
      if (!field.input.reportValidity()) return;
      onApply(value);
    },
    "button-outline",
  );
  field.input.addEventListener("input", () => field.input.setCustomValidity(""));
  panel.append(field.label, hint, applyButton);
}

export function gridDimensionsControl(sidebar, { rows, cols, minRows = 1, maxRows = 20, minCols = 1, maxCols = 20, square = false, onApply }) {
  const panel = settingsPanel(sidebar, t("ตั้งค่าขนาดกระดาน", "Board dimensions"), t("เลือกจำนวนแถวและคอลัมน์", "Choose rows and columns"));
  const rowField = labelledInput(t("แถว", "Rows"), { type: "number", value: rows, min: minRows, max: maxRows, step: 1 });
  const colField = square ? null : labelledInput(t("คอลัมน์", "Columns"), { type: "number", value: cols, min: minCols, max: maxCols, step: 1 });
  rowField.input.addEventListener("input", () => rowField.input.setCustomValidity(""));
  colField?.input.addEventListener("input", () => colField.input.setCustomValidity(""));
  const apply = actionButton(t("ใช้ขนาดและสุ่มกระดานใหม่", "Apply size and create a new board"), () => {
    const nextRows = rowField.input.valueAsNumber;
    const nextCols = square ? nextRows : colField.input.valueAsNumber;
    const validRows = Number.isInteger(nextRows) && nextRows >= minRows && nextRows <= maxRows;
    const validCols = Number.isInteger(nextCols) && nextCols >= minCols && nextCols <= maxCols;
    rowField.input.setCustomValidity(validRows ? "" : t(`ใส่จำนวนแถว ${minRows}–${maxRows}`, `Enter ${minRows}–${maxRows} rows.`));
    if (colField) colField.input.setCustomValidity(validCols ? "" : t(`ใส่จำนวนคอลัมน์ ${minCols}–${maxCols}`, `Enter ${minCols}–${maxCols} columns.`));
    if (!rowField.input.reportValidity() || (colField && !colField.input.reportValidity())) return;
    onApply(nextRows, nextCols);
  }, "button-outline");
  panel.append(rowField.label);
  if (colField) panel.append(colField.label);
  panel.append(apply);
  return panel;
}

export function labelledInput(labelText, {
  type = "text",
  value = "",
  min,
  max,
  step,
  placeholder = "",
  className = "module-input",
} = {}) {
  const label = element("label", "module-field", labelText);
  const input = element("input", className, "");
  input.type = type;
  input.value = value;
  if (min !== undefined) input.min = String(min);
  if (max !== undefined) input.max = String(max);
  if (step !== undefined) input.step = String(step);
  if (placeholder) input.placeholder = placeholder;
  label.append(input);
  return { label, input };
}

export function showFeedback(shell, kind, message) {
  shell.feedback.dataset.kind = kind;
  shell.feedback.textContent = message;
  shell.feedback.hidden = false;
}

export function setStatus(shell, message, kind = "") {
  shell.status.textContent = message;
  if (kind) shell.status.dataset.kind = kind;
  else delete shell.status.dataset.kind;
}

export function clearFeedback(shell) {
  shell.feedback.hidden = true;
  shell.feedback.textContent = "";
  delete shell.feedback.dataset.kind;
}

export function randomInteger(minimum, maximum) {
  return Math.floor(Math.random() * (maximum - minimum + 1)) + minimum;
}

export function randomSize(minimum, maximum) {
  return randomInteger(Math.max(minimum, Math.ceil(maximum / 2)), maximum);
}
