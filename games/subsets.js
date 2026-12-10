import { actionButton, clearFeedback, createGameShell, element, randomInteger, randomSizeLimitControl, setStatus, showFeedback, sidePanel, t } from "./shared.js";

export function mount(root) {
  const shell = createGameShell(root, { title: t("สร้างทุกชุดย่อย", "Subsets"), description: t("เลือกหรือไม่เลือกแต่ละตัวเลขเพื่อสร้างชุดย่อยทั้งหมดของชุดตั้งต้น", "Include or exclude each value to build every subset of the original set.") });
  let values = [1, 2, 3, 4]; let maxValues=8; const chosen = new Set(); const saved = new Set();
  const cards = element("div", "number-tiles"); const collection = element("p", "module-side-description");
  const history = document.createElement("details"); history.className = "subset-answer-history";
  const historySummary = element("summary"); const historyList = element("ol", "subset-answer-list");
  history.append(historySummary, historyList);
  shell.board.append(cards, collection, history);
  shell.actions.append(actionButton(t("บันทึกชุดนี้", "Save this subset"), save, "button-primary"), actionButton(t("เริ่มใหม่", "New set"), reset, "button-secondary"));
  sidePanel(shell.sidebar, t("ชุดย่อย", "Subsets"), t("ทุกค่ามีสองทางเลือก", "Each value has two choices"), t("เพิ่มหรือไม่เพิ่มค่านั้น แล้วบันทึกชุดปัจจุบันให้ครบทุกแบบ", "Include or exclude each value, then save every possible selection."));
  randomSizeLimitControl(shell.sidebar,{label:t("จำนวนค่ามากที่สุด","Maximum number of values"),min:1,max:10,onApply:value=>{maxValues=value;reset();}});
  function key() { return [...chosen].sort((a, b) => a - b).join(","); }
  function render() {
    cards.replaceChildren(...values.map((value) => { const button = actionButton(String(value), () => { chosen.has(value) ? chosen.delete(value) : chosen.add(value); render(); }, "choice-tile"); button.classList.toggle("is-selected", chosen.has(value)); button.setAttribute("aria-pressed", String(chosen.has(value))); return button; }));
    collection.textContent = t(`บันทึกแล้ว ${saved.size}/${2 ** values.length} ชุด · ชุดปัจจุบัน: {${key()}}`, `${saved.size}/${2 ** values.length} subsets saved · Current: {${key()}}`);
    historySummary.textContent = t(`ชุดคำตอบที่ส่งแล้ว (${saved.size})`, `Submitted subsets (${saved.size})`);
    historyList.replaceChildren(...[...saved].sort((a, b) => compareKeys(a, b)).map((answer, index) => {
      const valuesLabel = answer ? `{${answer}}` : "∅";
      return element("li", "subset-answer-item", `${index + 1}. ${valuesLabel}`);
    }));
  }
  function compareKeys(a, b) { const left = a ? a.split(",").map(Number) : []; const right = b ? b.split(",").map(Number) : []; if (left.length !== right.length) return left.length - right.length; for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return left[i] - right[i]; return 0; }
  function save() { const wasAdded = !saved.has(key()); saved.add(key()); history.open = true; if (saved.size === 2 ** values.length) { setStatus(shell, t("สร้างครบทุกชุดย่อยแล้ว!", "Every subset is complete!"), "success"); showFeedback(shell, "success", t(`${saved.size} ชุด`, `${saved.size} subsets`)); } else setStatus(shell, wasAdded ? t("บันทึกชุดนี้แล้ว ลองเปลี่ยนการเลือก", "Subset saved. Change your selection and continue.") : t("ชุดนี้ส่งไปแล้ว", "This subset was already submitted.")); render(); }
  function reset() { const size=randomInteger(Math.max(1,Math.ceil(maxValues/2)),maxValues); values = Array.from({length:size},(_,i)=>i+1); chosen.clear(); saved.clear(); clearFeedback(shell); setStatus(shell, t("บันทึกทุกชุดย่อยที่เป็นไปได้", "Save every possible subset.")); render(); }
  render();
}
