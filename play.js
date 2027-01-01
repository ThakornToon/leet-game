import { problemCatalog } from "./catalog.js?v=408";
import { getDifficultyLabel, getLanguage, initializeLanguage, t } from "./i18n.js";
import { applyStickyActionBar } from "./games/sticky-actions.js?v=18";

import { gameLoaders } from "./game-loaders.js?v=291";

const gameStyles = new Map([
  [150, ["./games/evaluate-rpn.css?v=2", false]],
  [224, ["./games/basic-calculator.css?v=2", false]],
  [1074, ["./games/submatrix-walkthrough.css?v=1", false]],
  [1155, ["./games/dice-rolls.css?v=2", false]],
  [1219, ["./games/path-with-maximum-gold.css?v=10", false]],
  [1223, ["./games/dice-roll-simulation.css?v=4", false]],
  [1235, ["./games/job-scheduling.css?v=1", false]],
  [1237, ["./games/positive-integer-equation.css?v=1", false]],
  [1249, ["./games/minimum-remove-parentheses.css?v=2", false]],
  [1277, ["./games/count-square-submatrices.css?v=3", false]],
  [1284, ["./games/minimum-flips.css?v=2", false]],
  [1293, ["./games/shortest-path-obstacles.css?v=3", false]],
  [1335, ["./games/minimum-difficulty-job-schedule.css?v=1", false]],
  [1352, ["./games/product-last-k.css?v=2", false]],
  [1380, ["./games/lucky-numbers-in-a-matrix.css?v=1", false]],
  [1388, ["./games/pizza-3n-slices.css?v=2", false]],
  [1389, ["./games/create-target-array.css?v=1", false]],
  [1391, ["./games/valid-path-in-a-grid.css?v=3", false]],
  [1406, ["./games/stone-game-iii.css?v=4", false]],
  [1510, ["./games/stone-game-iv.css?v=2", false]],
  [1535, ["./games/array-game.css?v=1", false]],
  [1547, ["./games/min-cost-cut-stick.css?v=4", false]],
  [1560, ["./games/most-visited-sector.css?v=1", false]],
  [1563, ["./games/stone-game-v.css?v=2", false]],
  [1572, ["./games/matrix-diagonal-sum.css?v=2", false]],
  [1575, ["./games/count-all-possible-routes.css?v=3", false]],
  [1582, ["./games/special-positions.css?v=4", false]],
  [1599, ["./games/centennial-wheel.css?v=2", false]],
  [1605, ["./games/valid-matrix.css?v=4", false]],
  [1606, ["./games/server-load.css?v=2", false]],
  [1631, ["./games/path-effort.css?v=3", false]],
  [1646, ["./games/get-max-generated.css?v=1", false]],
  [1686, ["./games/stone-game-vi.css?v=1", false]],
  [1690, ["./games/stone-game-vii.css?v=2", false]],
  [1696, ["./games/jump-game-vi.css?v=3", false]],
  [1700, ["./games/students-lunch.css?v=3", false]],
  [1706, ["./games/where-will-the-ball-fall.css?v=4", false]],
  [1727, ["./games/largest-submatrix-with-rearrangements.css?v=9", false]],
  [1765, ["./games/map-highest-peak.css?v=2", false]],
  [1770, ["./games/maximum-score-multiplication.css?v=10", false]],
  [1861, ["./games/rotating-box.css?v=1", false]],
  [1871, ["./games/jump-game-vii.css?v=3", false]],
  [1872, ["./games/stone-game-viii.css?v=4", false]],
  [1914, ["./games/cyclic-grid.css?v=8", false]],
  [1927, ["./games/sum-game.css?v=8", false]],
  [2029, ["./games/stone-game-ix.css?v=6", false]],
  [2075, ["./games/decode-slanted-ciphertext.css?v=1", false]],
  [2161, ["./games/partition-pivot.css?v=1", true]],
  [2267, ["./games/parentheses-path.css?v=7", false]],
  [2596, ["./games/knight-tour-configuration.css?v=9", false]],
  [2770, ["./games/maximum-jumps.css?v=3", false]],
  [2946, ["./games/matrix-shift-check.css?v=3", true]],
  [3418, ["./games/money-robot.css?v=17", false]],
  [3573, ["./games/stock-v.css?v=1", false]],
  [3652, ["./games/stock-strategy.css?v=1", false]],
]);

function loadGameStylesheet(problemNumber) {
  const entry = gameStyles.get(problemNumber);
  if (!entry) return Promise.resolve();
  const [href, afterPlayCss] = entry;
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.addEventListener("load", resolve, { once: true });
    link.addEventListener("error", resolve, { once: true });
    const playCss = document.querySelector("#play-css");
    if (playCss) {
      if (afterPlayCss) playCss.after(link);
      else playCss.before(link);
    } else {
      document.head.append(link);
    }
  });
}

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
    const [{ mount }] = await Promise.all([
      loadGame(),
      loadGameStylesheet(problemNumber),
    ]);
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
