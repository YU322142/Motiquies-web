(() => {
  const url = new URL(window.location.href);
  const isRecipeHash = (hash) => hash === "#gameplay-recipes" || hash.startsWith("#gameplay-recipes-");
  if (url.searchParams.get("article") !== "gameplay-recipes" && !isRecipeHash(url.hash)) {
    window.addEventListener("hashchange", () => {
      if (!isRecipeHash(window.location.hash)) return;
      const articleUrl = new URL(window.location.href);
      articleUrl.searchParams.set("article", "gameplay-recipes");
      window.location.replace(articleUrl.href);
    });
    return;
  }

  const main = document.getElementById("main-content");
  const article = document.getElementById("gameplay-recipes-template");
  document.body.classList.remove("help-page");
  document.body.classList.add("article-page", "help-article-page");
  document.body.dataset.titleZh = "动静交映 · 玩法与配方对照";
  document.body.dataset.titleEn = "Motiquies · Gameplay and recipe differences";
  main.classList.add("article-main");
  main.replaceChildren(article.content);
})();
