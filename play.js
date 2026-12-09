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
import { mount as mountContainerWithMostWater } from "./games/container-with-most-water.js";
import { mount as mountGenerateParentheses } from "./games/generate-parentheses.js";
import { mount as mountTrappingRainWater } from "./games/trapping-rain-water.js";
import { mount as mountSpiralMatrix } from "./games/spiral-matrix.js";
import { mount as mountJumpGame } from "./games/jump-game.js";
import { mount as mountMergeIntervals } from "./games/merge-intervals.js";
import { mount as mountSetMatrixZeroes } from "./games/set-matrix-zeroes.js";
import { mount as mountWordSearch } from "./games/word-search.js";
import { mount as mountLruCache } from "./games/lru-cache.js";
import { mount as mountFirstBadVersion } from "./games/first-bad-version.js";
import { mount as mountMinesweeper } from "./games/minesweeper.js";
import { mount as mountMaxAreaOfIsland } from "./games/max-area-of-island.js";
import { mount as mountFloodFill } from "./games/flood-fill.js";
import { mount as mountDailyTemperatures } from "./games/daily-temperatures.js";
import { mount as mountOpenTheLock } from "./games/open-the-lock.js";
import { mount as mountWalkingRobotSimulation } from "./games/walking-robot-simulation.js";
import { mount as mountRevealCardsInIncreasingOrder } from "./games/reveal-cards-in-increasing-order.js";
import { mount as mountShortestPathBinaryMatrix } from "./games/shortest-path-binary-matrix.js";
import { mount as mountPathWithMaximumGold } from "./games/path-with-maximum-gold.js";
import { mount as mountTicTacToe } from "./games/tic-tac-toe.js";
import { mount as mountWhereWillTheBallFall } from "./games/where-will-the-ball-fall.js";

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
  [11, mountContainerWithMostWater],
  [22, mountGenerateParentheses],
  [42, mountTrappingRainWater],
  [54, mountSpiralMatrix],
  [55, mountJumpGame],
  [56, mountMergeIntervals],
  [73, mountSetMatrixZeroes],
  [79, mountWordSearch],
  [146, mountLruCache],
  [278, mountFirstBadVersion],
  [529, mountMinesweeper],
  [695, mountMaxAreaOfIsland],
  [733, mountFloodFill],
  [739, mountDailyTemperatures],
  [752, mountOpenTheLock],
  [874, mountWalkingRobotSimulation],
  [950, mountRevealCardsInIncreasingOrder],
  [1091, mountShortestPathBinaryMatrix],
  [1219, mountPathWithMaximumGold],
  [1275, mountTicTacToe],
  [1706, mountWhereWillTheBallFall],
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
