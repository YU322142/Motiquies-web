(() => {
  const url = new URL(window.location.href);
  const isRecipeArticle = url.searchParams.get("article") === "gameplay-recipes"
    || url.hash === "#gameplay-recipes" || url.hash.startsWith("#gameplay-recipes-");
  if (!isRecipeArticle) return;

  const main = document.getElementById("main-content");
  const article = document.getElementById("gameplay-recipes-template");
  document.body.classList.remove("help-page");
  document.body.classList.add("article-page", "help-article-page");
  document.body.dataset.titleZh = "动静交映 · 玩法与配方对照";
  document.body.dataset.titleEn = "Motiquies · Gameplay and recipe differences";
  main.classList.add("article-main");
  main.replaceChildren(article.content);
})();
