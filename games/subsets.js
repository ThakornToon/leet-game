import { actionButton, clearFeedback, createGameShell, element, randomInteger, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, { title: t("สร้างทุกชุดย่อย", "Subsets"), description: t("เลือกหรือไม่เลือกแต่ละตัวเลขเพื่อสร้างชุดย่อยทั้งหมดของชุดตั้งต้น", "Include or exclude each value to build every subset of the original set.") });
  let values = [1, 2, 3, 4]; const chosen = new Set(); const saved = new Set();
  const cards = element("div", "number-tiles"); const collection = element("p", "module-side-description");
  shell.board.append(cards, collection);
  shell.actions.append(actionButton(t("บันทึกชุดนี้", "Save this subset"), save, "button-primary"), actionButton(t("เริ่มใหม่", "New set"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("ชุดย่อย", "Subsets"), t("ทุกค่ามีสองทางเลือก", "Each value has two choices"), t("เพิ่มหรือไม่เพิ่มค่านั้น แล้วบันทึกชุดปัจจุบันให้ครบทุกแบบ", "Include or exclude each value, then save every possible selection."));
  function key() { return [...chosen].sort((a, b) => a - b).join(","); }
  function render() {
    cards.replaceChildren(...values.map((value) => { const button = actionButton(String(value), () => { chosen.has(value) ? chosen.delete(value) : chosen.add(value); render(); }, "choice-tile"); button.classList.toggle("is-selected", chosen.has(value)); button.setAttribute("aria-pressed", String(chosen.has(value))); return button; }));
    collection.textContent = t(`บันทึกแล้ว ${saved.size}/${2 ** values.length} ชุด · ชุดปัจจุบัน: {${key()}}`, `${saved.size}/${2 ** values.length} subsets saved · Current: {${key()}}`);
  }
  function save() { saved.add(key()); if (saved.size === 2 ** values.length) { setStatus(shell, t("สร้างครบทุกชุดย่อยแล้ว!", "Every subset is complete!"), "success"); showFeedback(shell, "success", t(`${saved.size} ชุด`, `${saved.size} subsets`)); } else setStatus(shell, t("บันทึกชุดนี้แล้ว ลองเปลี่ยนการเลือก", "Subset saved. Change your selection and continue.")); render(); }
  function reset() { values = Array.from({ length: 4 }, (_, i) => i + randomInteger(1, 3)); values = [...new Set(values)]; while (values.length < 4) values.push(Math.max(...values) + 1); chosen.clear(); saved.clear(); clearFeedback(shell); setStatus(shell, t("บันทึกทุกชุดย่อยที่เป็นไปได้", "Save every possible subset.")); render(); }
  render();
}
