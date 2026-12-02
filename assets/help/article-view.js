(() => {
  const url = new URL(window.location.href);
  const isRecipeHash = (hash) => hash === "#gameplay-recipes" || hash.startsWith("#gameplay-recipes-");
  const getArticle = (name) => document.getElementById(`${name}-template`);
  const article = getArticle(url.searchParams.get("article"))
    ?? (isRecipeHash(url.hash) ? getArticle("gameplay-recipes") : null);

  if (!(article instanceof HTMLTemplateElement)) {
    window.addEventListener("hashchange", () => {
      if (!isRecipeHash(window.location.hash)) return;
      const articleUrl = new URL(window.location.href);
      articleUrl.searchParams.set("article", "gameplay-recipes");
      window.location.replace(articleUrl.href);
    });
    return;
  }

  const main = document.getElementById("main-content");
  document.body.classList.remove("help-page");
  document.body.classList.add("article-page", "help-article-page");
  document.body.dataset.titleZh = article.dataset.titleZh;
  document.body.dataset.titleEn = article.dataset.titleEn;
  main.classList.add("article-main");
  main.replaceChildren(article.content);
})();
