const LANGUAGE_KEY = "leet-game-language";
const supportedLanguages = new Set(["th", "en"]);

export function getLanguage() {
  const savedLanguage = localStorage.getItem(LANGUAGE_KEY);
  return supportedLanguages.has(savedLanguage) ? savedLanguage : "th";
}

export function t(thai, english) {
  return getLanguage() === "en" ? english : thai;
}

export function getDifficultyLabel(difficulty) {
  switch (difficulty) {
    case "Easy":
      return t("ง่าย", "Easy");
    case "Medium":
      return t("ปานกลาง", "Medium");
    case "Hard":
      return t("ยาก", "Hard");
    default:
      return difficulty;
  }
}

export function initializeLanguage() {
  const language = getLanguage();
  document.documentElement.lang = language;

  const toggle = document.querySelector("#language-toggle");
  if (toggle) {
    const nextLanguage = language === "en" ? "th" : "en";
    const nextLanguageLabel = nextLanguage === "en" ? "EN" : "TH";
    const accessibleLabel =
      language === "en" ? "Switch language to Thai" : "เปลี่ยนภาษาเป็น English";
    toggle.querySelector(".language-toggle-label").textContent = nextLanguageLabel;
    toggle.setAttribute("aria-label", accessibleLabel);
    toggle.title = accessibleLabel;
    toggle.addEventListener("click", () => {
      localStorage.setItem(LANGUAGE_KEY, nextLanguage);
      const url = new URL(window.location.href);
      url.searchParams.set("_language_reload", String(Date.now()));
      window.location.replace(url.toString());
    });
  }

  document.querySelectorAll("[data-i18n-th][data-i18n-en]").forEach((item) => {
    item.textContent = language === "en" ? item.dataset.i18nEn : item.dataset.i18nTh;
  });
  document.querySelectorAll("[data-placeholder-th][data-placeholder-en]").forEach((item) => {
    item.placeholder =
      language === "en" ? item.dataset.placeholderEn : item.dataset.placeholderTh;
  });
  document.querySelectorAll("[data-aria-th][data-aria-en]").forEach((item) => {
    item.setAttribute(
      "aria-label",
      language === "en" ? item.dataset.ariaEn : item.dataset.ariaTh,
    );
  });
}
