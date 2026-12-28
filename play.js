import { problemCatalog } from "./catalog.js?v=398";
import { getDifficultyLabel, getLanguage, initializeLanguage, t } from "./i18n.js";
import { applyStickyActionBar } from "./games/sticky-actions.js?v=11";

import { gameLoaders } from "./game-loaders.js?v=257";

function showError(message) {
  const playError = document.querySelector("#play-error");
  playError.hidden = false;
  playError.textContent = message;
}

function renderProblemHeader(problem, language) {
  document.title = `${problem.title} — LeetCode #${problem.number}`;
  document.querySelector("#problem-number").textContent = `#${problem.number}`;

  const pageTitle = document.querySelector("#page-title");
  pageTitle.classList.toggle("sdb-page-title", problem.number === 449);
  pageTitle.textContent = problem.title;

  document.querySelector("#problem-description").textContent =
    language === "en" ? problem.descriptionEn : problem.description;

  const difficulty = document.querySelector("#problem-difficulty");
  difficulty.className = `difficulty-pill difficulty-${problem.difficulty.toLowerCase()}`;
  difficulty.textContent = getDifficultyLabel(problem.difficulty);
}

async function openGame(loadGame, problemNumber) {
  try {
    const { mount } = await loadGame();
    const host = document.querySelector("#game-host");
    mount(host);
    applyStickyActionBar(host, problemNumber);
  } catch (error) {
    console.error(`Failed to load game #${problemNumber}.`, error);
    showError(`${t("โหลดเกมไม่สำเร็จ", "The game could not be loaded.")} ${error?.message || error}`);
  }
}

function initializePlayPage() {
  initializeLanguage();
  const language = getLanguage();
  const requestedNumber = Number(new URLSearchParams(location.search).get("problem"));
  document.body.classList.toggle("reading-layout", (requestedNumber >= 1 && requestedNumber <= 1074) || requestedNumber === 1219);
  const problem = problemCatalog.find(
    (item) => item.number === requestedNumber && item.status === "ready",
  );
  const loadGame = gameLoaders.get(requestedNumber);

  if (!problem || !loadGame) {
    showError(t(
      "ไม่พบเกมนี้ในคลัง ลองกลับไปเลือกเกมจากหน้าเมนู",
      "This game is not in the catalog. Return to the menu and choose another one.",
    ));
    return;
  }

  renderProblemHeader(problem, language);
  openGame(loadGame, requestedNumber);
}

initializePlayPage();
