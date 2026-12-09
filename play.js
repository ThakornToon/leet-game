import { problemCatalog } from "./catalog.js";
import { getDifficultyLabel, getLanguage, initializeLanguage, t } from "./i18n.js";
import { mount as mountGuessNumber } from "./games/guess-number.js";
import { mount as mountNumberOfIslands } from "./games/number-of-islands.js";
import { mount as mountAsteroidCollision } from "./games/asteroid-collision.js";
import { mount as mountGameOfLife } from "./games/game-of-life.js";
import { mount as mountRottingOranges } from "./games/rotting-oranges.js";
import { mount as mountTwoSum } from "./games/two-sum.js";
import { mount as mountKthLargest } from "./games/kth-largest.js";
import { mount as mountStock } from "./games/stock.js";
import { mount as mountClimbingStairs } from "./games/climbing-stairs.js";

const gameModules = new Map([
  [374, mountGuessNumber],
  [200, mountNumberOfIslands],
  [735, mountAsteroidCollision],
  [289, mountGameOfLife],
  [994, mountRottingOranges],
  [1, mountTwoSum],
  [215, mountKthLargest],
  [121, mountStock],
  [70, mountClimbingStairs],
]);

initializeLanguage();
const language = getLanguage();
const requestedNumber = Number(new URLSearchParams(location.search).get("problem"));
const problem = problemCatalog.find(
  (item) => item.number === requestedNumber && item.status === "ready",
);
const mountGame = gameModules.get(requestedNumber);

if (!problem || !mountGame) {
  const error = document.querySelector("#play-error");
  error.hidden = false;
  error.textContent = t(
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
  mountGame(document.querySelector("#game-host"));
}
