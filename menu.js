import { problemCatalog } from "./catalog.js?v=408";
import { getDifficultyLabel, getLanguage, initializeLanguage, t } from "./i18n.js";

initializeLanguage();
const language = getLanguage();
const pageSizeSelect = document.querySelector("#page-size");
let pageSize = Number(pageSizeSelect.value);
const gameGrid = document.querySelector("#game-grid");
const searchInput = document.querySelector("#problem-search");
const topicFilter = document.querySelector("#topic-filter");
const difficultyFilter = document.querySelector("#difficulty-filter");
const sortFilter = document.querySelector("#sort-filter");
const resultCount = document.querySelector("#result-count");
const emptyState = document.querySelector("#empty-state");
const ideaDialog = document.querySelector("#idea-dialog");
const pagination = document.querySelector("#pagination");
const previousPageButton = document.querySelector("#previous-page");
const nextPageButton = document.querySelector("#next-page");
const pageNumberInput = document.querySelector("#page-number");
const pageCountLabel = document.querySelector("#page-count");

const DIFFICULTY_ORDER = { Easy: 0, Medium: 1, Hard: 2 };
const searchIndex = new Map(
  problemCatalog.map((problem) => [
    problem.number,
    [
      String(problem.number),
      problem.title,
      problem.description,
      problem.descriptionEn,
      problem.gameConcept,
      problem.gameConceptEn,
      ...problem.topics,
    ]
      .join(" ")
      .toLocaleLowerCase(),
  ]),
);

const topics = [...new Set(problemCatalog.flatMap((problem) => problem.topics))]
  .sort((a, b) => a.localeCompare(b, "en"));
for (const topic of topics) {
  const option = document.createElement("option");
  option.value = topic;
  option.textContent = topic;
  topicFilter.append(option);
}

const readyCount = problemCatalog.filter((problem) => problem.status === "ready").length;
const plannedCount = problemCatalog.length - readyCount;
if (plannedCount === 0) {
  document.querySelector("#catalog-copy").textContent = t(
    "เลือกโจทย์ที่อยากฝึก แล้วลองเล่นทีละขั้นพร้อมสุ่มข้อมูลใหม่ได้ตลอด",
    "Pick a problem to practice, step through the logic, and randomize new inputs anytime.",
  );
  document.querySelector(".stats-divider").hidden = true;
  document.querySelector("#planned-stat").parentElement.hidden = true;
} else {
  document.querySelector("#catalog-copy").textContent = t(
    `เล่นได้แล้ว ${readyCount} ข้อ พร้อมโจทย์ในคิวอีก ${plannedCount} ข้อ — เลือกเล่นทีละขั้นและสุ่มข้อมูลใหม่ได้`,
    `${readyCount} games ready to play and ${plannedCount} more planned — step through and randomize inputs anytime.`,
  );
}
document.querySelector("#playable-count").textContent = readyCount;
document.querySelector("#planned-stat").textContent = plannedCount;
document.querySelector("#total-count").textContent = problemCatalog.length;
document.title = t("เลือกเกม — คิดให้เป็นเกม", "Choose a game — Think It Through");
let currentPage = 0;

function renderCatalog() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const topic = topicFilter.value;
  const difficulty = difficultyFilter.value;
  const visibleProblems = problemCatalog.filter((problem) => {
    const matchesQuery =
      query.length === 0 || searchIndex.get(problem.number).includes(query);
    const matchesTopic = topic === "all" || problem.topics.includes(topic);
    const matchesDifficulty = difficulty === "all" || problem.difficulty === difficulty;
    return matchesQuery && matchesTopic && matchesDifficulty;
  });
  visibleProblems.sort((first, second) => {
    switch (sortFilter.value) {
      case "number-desc":
        return second.number - first.number;
      case "title-asc":
        return first.title.localeCompare(second.title, "en");
      case "difficulty":
        return (
          (DIFFICULTY_ORDER[first.difficulty] ?? 99) -
            (DIFFICULTY_ORDER[second.difficulty] ?? 99) ||
          first.number - second.number
        );
      default:
        return first.number - second.number;
    }
  });

  const pageCount = Math.max(1, Math.ceil(visibleProblems.length / pageSize));
  currentPage = Math.min(currentPage, pageCount - 1);
  const pageProblems = visibleProblems.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );
  gameGrid.replaceChildren(...pageProblems.map((problem) => renderProblem(problem, topic)));
  const firstResult = visibleProblems.length === 0 ? 0 : currentPage * pageSize + 1;
  const lastResult = Math.min((currentPage + 1) * pageSize, visibleProblems.length);
  resultCount.textContent =
    visibleProblems.length === 0
      ? t("0 ข้อ", "0 problems")
      : language === "en"
        ? `${firstResult}–${lastResult} of ${visibleProblems.length}`
        : `${firstResult}–${lastResult} / ${visibleProblems.length} ข้อ`;
  pagination.hidden = visibleProblems.length <= pageSize;
  previousPageButton.disabled = currentPage === 0;
  nextPageButton.disabled = currentPage >= pageCount - 1;
  pageNumberInput.max = String(pageCount);
  pageNumberInput.value = String(currentPage + 1);
  pageCountLabel.textContent = String(pageCount);
  emptyState.hidden = visibleProblems.length !== 0;
}

function renderProblem(problem, selectedTopic) {
  const isReady = problem.status === "ready";
  const card = document.createElement(isReady ? "a" : "article");
  card.className = `game-card${isReady ? " game-card-ready" : " game-card-planned"}`;
  if (isReady) card.href = problem.href;

  const top = document.createElement("div");
  top.className = "game-card-top";

  const problemNumber = document.createElement("span");
  problemNumber.className = "problem-number";
  problemNumber.textContent = `#${problem.number}`;
  top.append(problemNumber);

  const statusBadge = document.createElement("span");
  statusBadge.className = `status-badge ${isReady ? "status-ready" : "status-planned"}`;
  statusBadge.textContent = isReady ? t("เล่นได้", "Ready") : t("อยู่ในคิว", "Planned");
  top.append(statusBadge);
  card.append(top);

  const title = document.createElement("h3");
  title.textContent = problem.title;
  card.append(title);

  const difficulty = document.createElement("span");
  difficulty.className = `difficulty-pill difficulty-${problem.difficulty.toLowerCase()}`;
  difficulty.textContent = getDifficultyLabel(problem.difficulty);
  card.append(difficulty);

  const description = document.createElement("p");
  description.className = "game-card-description";
  description.textContent = language === "en" ? problem.descriptionEn : problem.description;
  card.append(description);

  const concept = document.createElement("p");
  concept.className = "game-card-concept";
  const conceptLabel = document.createElement("span");
  conceptLabel.textContent = t("วิธีฝึก", "How to play");
  concept.append(
    conceptLabel,
    document.createTextNode(language === "en" ? problem.gameConceptEn : problem.gameConcept),
  );
  card.append(concept);

  const footer = document.createElement("div");
  footer.className = "game-card-footer";
  const topicList = document.createElement("span");
  topicList.className = "topic-list";
  const visibleTopics = selectedTopic === "all"
    ? problem.topics
    : [selectedTopic, ...problem.topics.filter((topic) => topic !== selectedTopic)];
  topicList.textContent = visibleTopics.slice(0, 2).join(" · ");
  footer.append(topicList);

  const action = document.createElement("span");
  action.className = `card-action${isReady ? " action-ready" : ""}`;
  action.textContent = isReady ? t("เริ่มเล่น →", "Play →") : t("วางแผนไว้", "Planned");
  footer.append(action);
  card.append(footer);

  if (!isReady) {
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute(
      "aria-label",
      t(
        `ดูไอเดียเกม ${problem.title} ข้อ ${problem.number}`,
        `View the game idea for ${problem.title}, problem ${problem.number}`,
      ),
    );
    card.addEventListener("click", () => showIdea(problem));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        showIdea(problem);
      }
    });
  }
  return card;
}

function showIdea(problem) {
  document.querySelector("#dialog-number").textContent = `LEETCODE #${problem.number}`;
  document.querySelector("#dialog-title").textContent = problem.title;
  const dialogDifficulty = document.querySelector("#dialog-difficulty");
  dialogDifficulty.textContent = getDifficultyLabel(problem.difficulty);
  dialogDifficulty.className = `difficulty-pill difficulty-${problem.difficulty.toLowerCase()}`;
  document.querySelector("#dialog-description").textContent =
    language === "en" ? problem.descriptionEn : problem.description;
  document.querySelector("#dialog-concept").textContent =
    language === "en" ? problem.gameConceptEn : problem.gameConcept;
  const dialogTopics = document.querySelector("#dialog-topics");
  dialogTopics.replaceChildren(
    ...problem.topics.map((topic) => {
      const tag = document.createElement("span");
      tag.className = "topic-tag";
      tag.textContent = topic;
      return tag;
    }),
  );
  ideaDialog.showModal();
}

function resetPageAndRender() {
  currentPage = 0;
  renderCatalog();
}

function navigateToEnteredPage() {
  if (!pageNumberInput.reportValidity()) return;
  const page = pageNumberInput.valueAsNumber - 1;
  if (page === currentPage) return;
  currentPage = page;
  renderCatalog();
}

searchInput.addEventListener("input", resetPageAndRender);
topicFilter.addEventListener("change", resetPageAndRender);
difficultyFilter.addEventListener("change", resetPageAndRender);
sortFilter.addEventListener("change", resetPageAndRender);
pageSizeSelect.addEventListener("change", () => {
  pageSize = Number(pageSizeSelect.value);
  currentPage = 0;
  renderCatalog();
});
pageNumberInput.addEventListener("input", () => pageNumberInput.setCustomValidity(""));
pageNumberInput.addEventListener("change", navigateToEnteredPage);
pageNumberInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    navigateToEnteredPage();
  }
});
previousPageButton.addEventListener("click", () => {
  currentPage -= 1;
  renderCatalog();
});
nextPageButton.addEventListener("click", () => {
  currentPage += 1;
  renderCatalog();
});

renderCatalog();
