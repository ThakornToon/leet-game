import { problemCatalog } from "./catalog.js";
import { getDifficultyLabel, getLanguage, initializeLanguage, t } from "./i18n.js";

const gameLoaders = new Map([
  [374, () => import("./games/guess-number.js")],
  [200, () => import("./games/number-of-islands.js")],
  [735, () => import("./games/asteroid-collision.js")],
  [289, () => import("./games/game-of-life.js")],
  [994, () => import("./games/rotting-oranges.js")],
  [1, () => import("./games/two-sum.js")],
  [215, () => import("./games/kth-largest.js")],
  [121, () => import("./games/stock.js")],
  [70, () => import("./games/climbing-stairs.js")],
  [20, () => import("./games/valid-parentheses.js")],
  [11, () => import("./games/container-with-most-water.js")],
  [22, () => import("./games/generate-parentheses.js")],
  [42, () => import("./games/trapping-rain-water.js")],
  [54, () => import("./games/spiral-matrix.js")],
  [55, () => import("./games/jump-game.js")],
  [56, () => import("./games/merge-intervals.js")],
  [73, () => import("./games/set-matrix-zeroes.js")],
  [79, () => import("./games/word-search.js")],
  [146, () => import("./games/lru-cache.js")],
  [278, () => import("./games/first-bad-version.js")],
  [529, () => import("./games/minesweeper.js")],
  [695, () => import("./games/max-area-of-island.js")],
  [733, () => import("./games/flood-fill.js")],
  [739, () => import("./games/daily-temperatures.js")],
  [752, () => import("./games/open-the-lock.js")],
  [874, () => import("./games/walking-robot-simulation.js")],
  [950, () => import("./games/reveal-cards-in-increasing-order.js")],
  [1091, () => import("./games/shortest-path-binary-matrix.js")],
  [1219, () => import("./games/path-with-maximum-gold.js")],
  [1275, () => import("./games/tic-tac-toe.js")],
  [1706, () => import("./games/where-will-the-ball-fall.js")],
]);

initializeLanguage();
const language = getLanguage();
const requestedNumber = Number(new URLSearchParams(location.search).get("problem"));
const problem = problemCatalog.find(
  (item) => item.number === requestedNumber && item.status === "ready",
);
const loadGame = gameLoaders.get(requestedNumber);
const playError = document.querySelector("#play-error");

if (!problem || !loadGame) {
  playError.hidden = false;
  playError.textContent = t(
    "ไม่พบเกมนี้ในคลัง ลองกลับไปเลือกเกมจากหน้าเมนู",
    "This game is not in the catalog. Return to the menu and choose another one.",
  );
} else {
  document.title = `${problem.title} — LeetCode #${problem.number}`;
  document.querySelector("#problem-number").textContent = `#${problem.number}`;
  document.querySelector("#page-title").textContent = problem.title;
  document.querySelector("#problem-description").textContent =
    language === "en" ? problem.descriptionEn : problem.description;
  const difficulty = document.querySelector("#problem-difficulty");
  difficulty.className = `difficulty-pill difficulty-${problem.difficulty.toLowerCase()}`;
  difficulty.textContent = getDifficultyLabel(problem.difficulty);
  loadGame()
    .then(({ mount }) => mount(document.querySelector("#game-host")))
    .catch((error) => {
      console.error(`Failed to load game #${requestedNumber}.`, error);
      playError.hidden = false;
      playError.textContent = t(
        "โหลดเกมไม่สำเร็จ ลองรีเฟรชหน้าหรือกลับไปเลือกเกมจากเมนู",
        "The game could not be loaded. Refresh the page or return to the menu.",
      );
    });
}
