(() => {
  const init = () => {
    const input = document.getElementById("help-search-input");
    const cards = [...document.querySelectorAll("[data-help-card]")];
    const emptyState = document.querySelector("[data-help-empty]");
    if (!input || !cards.length || input.dataset.searchReady === "true") return;
    input.dataset.searchReady = "true";

    const currentLanguage = () =>
      document.documentElement.dataset.siteLang === "en" ? "en" : "zh";

    const updatePlaceholder = () => {
      const language = currentLanguage();
      input.placeholder = language === "en"
        ? input.dataset.placeholderEn || "Search help"
        : input.dataset.placeholderZh || "搜索帮助";
      input.setAttribute("aria-label", language === "en"
        ? input.dataset.ariaLabelEn || "Search help topics"
        : input.dataset.ariaLabelZh || "搜索帮助条目");
    };

    const normalize = (value) => String(value || "")
      .normalize("NFKC")
      .toLocaleLowerCase()
      .replace(/[，。；、/\\|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const applyFilter = () => {
      const terms = normalize(input.value).split(" ").filter(Boolean);
      let visible = 0;

      cards.forEach((card) => {
        const haystack = normalize(`${card.dataset.search || ""} ${card.textContent || ""}`);
        const show = terms.length === 0 || terms.every((term) => haystack.includes(term));
        card.hidden = !show;
        card.classList.toggle("is-hidden", !show);
        if (show) visible += 1;
      });

      if (emptyState) emptyState.hidden = visible !== 0;
    };

    input.addEventListener("input", applyFilter);
    input.addEventListener("search", applyFilter);
    document.addEventListener("motiquies:languagechange", updatePlaceholder);

    updatePlaceholder();
    applyFilter();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
