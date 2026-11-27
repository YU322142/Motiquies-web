(() => {
  const root = document.documentElement;
  const storageKey = "motiquies-language";
  const autoSelectors = [
    ".action-link",
    ".scroll-cue",
    ".section-kicker",
    ".hero-note > strong",
    ".mods-total-label",
    ".mod-filter",
    ".mod-card-status",
    ".mod-card-meta span",
    ".mod-card-link",
    ".adaptation-kind",
    ".adaptation-summary a",
    ".join-step strong",
    ".join-prerequisite",
    ".join-link strong",
    ".join-link small",
    ".site-footer a"
  ];

  const hasChinese = (value) => /[\u3400-\u9fff]/u.test(value);

  function splitBilingualText(node) {
    const value = node.textContent.trim();
    const parts = value.split(/\s+\/\s+/u);
    if (parts.length !== 2 || hasChinese(parts[0]) === hasChinese(parts[1])) return;

    const chinese = hasChinese(parts[0]) ? parts[0] : parts[1];
    const english = hasChinese(parts[0]) ? parts[1] : parts[0];
    const leading = /^\s/u.test(node.textContent) ? " " : "";
    const trailing = /\s$/u.test(node.textContent) ? " " : "";
    const fragment = document.createDocumentFragment();
    const zh = document.createElement("span");
    const en = document.createElement("span");

    zh.lang = "zh-CN";
    zh.className = "site-lang-text";
    zh.textContent = chinese;
    en.lang = "en";
    en.className = "site-lang-text";
    en.textContent = english;

    if (leading) fragment.append(leading);
    fragment.append(zh, en);
    if (trailing) fragment.append(trailing);
    node.replaceWith(fragment);
  }

  function prepareBilingualLabels() {
    const nodes = document.querySelectorAll(autoSelectors.join(","));
    nodes.forEach((element) => {
      [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent.includes(" / "))
        .forEach(splitBilingualText);
    });
  }

  function normalizeLanguage(value) {
    return String(value || "").toLowerCase().startsWith("en") ? "en" : "zh";
  }

  function readStoredLanguage() {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  }

  function readQueryLanguage() {
    try {
      const value = new URLSearchParams(window.location.search).get("lang");
      return value === "en" || value === "zh" ? value : null;
    } catch {
      return null;
    }
  }

  function storeLanguage(language) {
    try {
      localStorage.setItem(storageKey, language);
    } catch {
      // Local files can be opened in privacy-restricted webviews.
    }
  }

  function updateButtons(language) {
    document.querySelectorAll("[data-language-toggle]").forEach((button) => {
      const label = button.querySelector("[data-language-toggle-label]");
      const nextIsEnglish = language === "zh";
      if (label) label.textContent = nextIsEnglish ? "EN" : "中";
      button.setAttribute(
        "aria-label",
        nextIsEnglish ? "Switch to English" : "切换到中文"
      );
      button.title = nextIsEnglish ? "Switch to English" : "切换到中文";
    });
  }

  function updateInternalLinks(language) {
    document.querySelectorAll("a[href]").forEach((link) => {
      const rawHref = link.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#")) return;

      try {
        const url = new URL(rawHref, window.location.href);
        if (!url.pathname.toLowerCase().endsWith(".html")) return;
        const isLocalFile = url.protocol === "file:" && window.location.protocol === "file:";
        const isSameOrigin = url.origin === window.location.origin;
        if (!isLocalFile && !isSameOrigin) return;
        url.searchParams.set("lang", language);

        // Keep local links relative. Absolute file:/// URLs are awkward in
        // embedded browsers and break when the output directory moves.
        const isExplicitExternal = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(rawHref)
          && !isLocalFile
          && !isSameOrigin;
        if (isExplicitExternal) return;

        const hash = url.hash || "";
        const originalPath = rawHref.split("#", 1)[0].split("?", 1)[0];
        const isRootRelative = originalPath.startsWith("/");
        const path = isRootRelative
          ? originalPath.slice(1)
          : (originalPath || url.pathname.split("/").pop());
        link.setAttribute("href", `${path}${url.search}${hash}`);
      } catch {
        // Keep the original relative link when URL parsing is unavailable.
      }
    });
  }

  function applyLanguage(value, persist = false) {
    const language = normalizeLanguage(value);
    root.dataset.siteLang = language;
    root.lang = language === "zh" ? "zh-CN" : "en";
    document.body.classList.toggle("zh", language === "zh");

    const title = language === "zh"
      ? document.body.dataset.titleZh
      : document.body.dataset.titleEn;
    if (title) document.title = title;

    updateButtons(language);
    document.querySelectorAll('img[data-alt-zh][data-alt-en]').forEach((image) => {
      image.alt = language === 'en' ? image.dataset.altEn : image.dataset.altZh;
    });
    updateInternalLinks(language);
    if (persist) storeLanguage(language);
    document.dispatchEvent(new CustomEvent("motiquies:languagechange", {
      detail: { language }
    }));
  }

  prepareBilingualLabels();

  document.querySelectorAll("[data-language-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      applyLanguage(root.dataset.siteLang === "en" ? "zh" : "en", true);
    });
  });

  window.addEventListener("storage", (event) => {
    if (event.key === storageKey && event.newValue) applyLanguage(event.newValue);
  });

  window.MotiquiesLanguage = {
    get: () => root.dataset.siteLang,
    set: (language) => applyLanguage(language, true),
    toggle: () => applyLanguage(root.dataset.siteLang === "en" ? "zh" : "en", true)
  };

  applyLanguage(readQueryLanguage() || readStoredLanguage() || root.dataset.siteLang || "zh");
})();
