(() => {
  const siteRoot = document.body?.dataset.siteRoot || "";
  const documentBase = document.querySelector("base")?.getAttribute("href") || "";
  const siteBaseUrl = new URL(documentBase || siteRoot || "./", window.location.href);
  const siteHref = (href) => new URL(`${siteRoot}${href}`, siteBaseUrl).href;

  const revealPage = () => {
    if (document.body.classList.contains("site-page-ready")) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => document.body.classList.add("site-page-ready"));
    });
  };
  if (document.readyState === "complete") {
    revealPage();
  } else {
    window.addEventListener("load", revealPage, { once: true });
  }
  window.setTimeout(revealPage, 1800);

  const siteProgress = (() => {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let current = 0;
    let startedAt = 0;
    let finishing = false;
    let timers = [];

    const clearTimers = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers = [];
    };

    const set = (value) => {
      current = Math.max(current, Math.min(1, value));
      root.style.setProperty("--site-page-progress", current.toFixed(3));
    };

    const show = () => {
      root.classList.remove("site-progress-complete");
      root.classList.add("site-progress-active");
    };

    const start = () => {
      clearTimers();
      finishing = false;
      current = 0;
      startedAt = performance.now();
      root.style.setProperty("--site-page-progress", "0");
      show();

      if (reducedMotion.matches) {
        set(1);
        return;
      }

      set(.08);
      requestAnimationFrame(() => set(.28));
      timers.push(window.setTimeout(() => set(.56), 190));
      timers.push(window.setTimeout(() => set(.74), 620));
    };

    const depart = () => {
      clearTimers();
      show();
      set(reducedMotion.matches ? 1 : Math.max(current, .78));
      if (!reducedMotion.matches) {
        timers.push(window.setTimeout(() => set(.9), 90));
      }
    };

    const finish = () => {
      if (finishing) return;
      finishing = true;
      clearTimers();
      const minimumVisibleTime = reducedMotion.matches ? 0 : 260;
      const wait = Math.max(0, minimumVisibleTime - (performance.now() - startedAt));

      timers.push(window.setTimeout(() => {
        show();
        set(1);
        root.classList.add("site-progress-complete");
        timers.push(window.setTimeout(() => {
          root.classList.remove("site-progress-active", "site-progress-complete");
          root.style.setProperty("--site-page-progress", "0");
          current = 0;
          finishing = false;
        }, reducedMotion.matches ? 0 : 380));
      }, wait));
    };

    return { start, depart, finish };
  })();

  siteProgress.start();
  if (document.readyState === "complete") {
    siteProgress.finish();
  } else {
    window.addEventListener("load", siteProgress.finish, { once: true });
  }

  let siteNavigationPending = false;
  document.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !(event.target instanceof Element)
    ) return;

    const link = event.target.closest("a[href]");
    if (!link || link.hasAttribute("download")) return;
    if (link.target && link.target.toLowerCase() !== "_self") return;

    const rawHref = link.getAttribute("href")?.trim() || "";
    if (!rawHref || rawHref.startsWith("#")) return;
    if (/^(?:mailto|tel|javascript|data|blob):/i.test(rawHref)) return;

    let targetUrl;
    try {
      targetUrl = new URL(link.href, window.location.href);
    } catch {
      return;
    }

    const currentUrl = new URL(window.location.href);
    const isHtmlPage = /\.html$/i.test(targetUrl.pathname);
    const isSameSite = targetUrl.protocol === "file:"
      ? currentUrl.protocol === "file:" && targetUrl.pathname.startsWith(siteBaseUrl.pathname)
      : targetUrl.origin === currentUrl.origin;
    const isSameDocument =
      targetUrl.protocol === currentUrl.protocol &&
      targetUrl.host === currentUrl.host &&
      targetUrl.pathname === currentUrl.pathname &&
      targetUrl.search === currentUrl.search;

    if (!isHtmlPage || !isSameSite || isSameDocument || siteNavigationPending) return;

    event.preventDefault();
    siteNavigationPending = true;
    siteProgress.depart();
    window.setTimeout(() => window.location.assign(targetUrl.href), 150);
  });

  window.addEventListener("pagehide", siteProgress.depart);
  window.addEventListener("pageshow", (event) => {
    siteNavigationPending = false;
    if (event.persisted) {
      siteProgress.start();
      siteProgress.finish();
    }
  });

  const page = document.body.dataset.sitePage || "";
  const main = document.querySelector("main");
  if (main && !main.id) main.id = "main-content";

  const links = [
    { key: "home", href: "server.html", zh: "首页", en: "Home" },
    { key: "mods", href: "server-mods.html", zh: "模组", en: "Mods" },
    { key: "history", href: "server-history.html", zh: "历程", en: "History" },
    { key: "thanks", href: "server-thanks.html", zh: "鸣谢", en: "Thanks" },
    { key: "rules", href: "server-rules.html", zh: "规则", en: "Rules" },
    { key: "download", href: "server-download.html", zh: "下载", en: "Download" },
    { key: "help", href: "server-help.html", zh: "帮助", en: "Help" }
  ];

  const languageText = (zh, en) =>
    `<span class="lang-zh">${zh}</span><span class="lang-en" lang="en">${en}</span>`;

  const primaryLinks = links.map((item) => {
    const current = page === item.key ? ' aria-current="page"' : "";
    return `<a href="${siteHref(item.href)}"${current}>${languageText(item.zh, item.en)}</a>`;
  }).join("");

  const header = document.querySelector("[data-site-header]");
  if (header) {
    header.className = "site-nav";
    header.setAttribute("aria-label", "主导航 / Main navigation");
    header.innerHTML = `
      <a class="brand" href="${siteHref("server.html")}" aria-label="返回首页 / Return home">
        <span class="brand-accessible">动静交映 / Motiquies</span>
        <strong class="brand-rotator" data-brand-rotator aria-hidden="true"></strong>
      </a>
      <nav class="nav-links" aria-label="主要页面 / Primary pages">${primaryLinks}</nav>
      <div class="nav-actions">
        <button class="site-language-toggle" type="button" data-language-toggle>
          <span data-language-toggle-label>EN</span>
        </button>
        <a class="nav-community" href="${siteHref("server-join.html")}"${page === "join" ? ' aria-current="page"' : ""}>
          ${languageText("加入", "Join")}
        </a>
      </div>`;
    const skipLink = document.createElement("a");
    skipLink.className = "skip-link";
    skipLink.tabIndex = 0;
    skipLink.href = `#${main?.id || "main-content"}`;
    skipLink.innerHTML = languageText("跳至正文", "Skip to content");
    header.prepend(skipLink);
    main?.setAttribute("tabindex", "-1");
  }

  const footer = document.querySelector("[data-site-footer]");
  if (footer) {
    const footerLinks = [
      ...links,
      { key: "join", href: "server-join.html", zh: "加入", en: "Join" }
    ];
    const linkMarkup = footerLinks.map((item) =>
      `<a href="${siteHref(item.href)}">${languageText(item.zh, item.en)}</a>`
    ).join("<span aria-hidden=\"true\"> · </span>");
    const showRegionalFiling = window.location.hostname.toLowerCase() === "mc.yzstu.top";
    footer.className = "site-footer";
    footer.innerHTML = `
      <span>${languageText("动静交映", "Motiquies")} · 3.3.0 · NeoForge 1.21.1</span>
      <span class="site-footer-links">
        ${linkMarkup}<span aria-hidden="true"> · </span>
        <a href="https://github.com/YU322142/Motiquies-web" target="_blank" rel="noreferrer">${languageText("网站源码", "Website source")}</a><span aria-hidden="true"> · </span>
        <a href="#top">${languageText("回到顶部", "Top")} <span aria-hidden="true">↑</span></a>
      </span>`;
    const footerMeta = document.createElement("span");
    footerMeta.className = "site-footer-meta";
    const footerIdentity = footer.firstElementChild;
    if (footerIdentity) footerMeta.append(footerIdentity);
    if (showRegionalFiling) {
      const filing = document.createElement("span");
      filing.className = "site-footer-record";
      filing.setAttribute("aria-label", "备案信息");
      filing.textContent = "苏ICP备2026011040号/苏公网安备32090302000745号";
      footerMeta.append(filing);
    }
    footer.prepend(footerMeta);
  }

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const brandRotator = document.querySelector("[data-brand-rotator]");
  const brandWords = [
    { text: "动静交映", lang: "zh-CN" },
    { text: "Motiquies", lang: "en" }
  ];
  let brandIndex = document.documentElement.dataset.siteLang === "en" ? 1 : 0;
  let brandSwapTimer = 0;
  let brandLeaveTimer = 0;

  const renderBrand = (index, animate = true) => {
    if (!brandRotator) return;
    const word = brandWords[index];
    const wrapper = document.createElement("span");
    wrapper.className = `brand-word${animate ? " is-entering" : ""}`;
    wrapper.dataset.brandLanguage = word.lang;
    Array.from(word.text).forEach((character, characterIndex) => {
      const span = document.createElement("span");
      span.className = "brand-character";
      span.style.setProperty("--brand-character-index", characterIndex);
      span.textContent = character;
      wrapper.append(span);
    });
    brandRotator.replaceChildren(wrapper);
  };

  const scheduleBrandSwap = () => {
    window.clearInterval(brandSwapTimer);
    window.clearTimeout(brandLeaveTimer);
    brandSwapTimer = 0;
    brandLeaveTimer = 0;
    if (!brandRotator || prefersReducedMotion.matches) return;
    brandSwapTimer = window.setInterval(() => {
      const current = brandRotator.querySelector(".brand-word");
      current?.classList.remove("is-entering");
      current?.classList.add("is-leaving");
      brandLeaveTimer = window.setTimeout(() => {
        brandIndex = (brandIndex + 1) % brandWords.length;
        renderBrand(brandIndex);
      }, 430);
    }, 5000);
  };

  const pauseBrandSwap = () => {
    window.clearInterval(brandSwapTimer);
    window.clearTimeout(brandLeaveTimer);
    brandSwapTimer = 0;
    brandLeaveTimer = 0;
    brandRotator?.querySelector(".brand-word")?.classList.remove("is-entering", "is-leaving");
  };

  const resumeBrandSwap = () => {
    if (!document.hidden && !brandSwapTimer && !prefersReducedMotion.matches) {
      scheduleBrandSwap();
    }
  };

  if (brandRotator) {
    renderBrand(brandIndex, !prefersReducedMotion.matches);
    scheduleBrandSwap();
    document.addEventListener("motiquies:languagechange", (event) => {
      brandIndex = event.detail?.language === "en" ? 1 : 0;
      renderBrand(brandIndex, !prefersReducedMotion.matches);
      scheduleBrandSwap();
    });
  }

  const motionButtons = document.querySelectorAll([
    ".action-link",
    ".mod-card-link",
    ".mod-filter",
    ".nav-community",
    ".site-language-toggle",
    ".scroll-cue",
    ".rules-page .rule-tools button"
  ].join(","));
  motionButtons.forEach((button) => {
    if (button.matches(".site-language-toggle, .rules-page .rule-tools button")) {
      button.classList.add("site-utility-fx");
    } else if (button.matches(".scroll-cue")) {
      button.classList.add("site-scroll-fx");

    } else {
      button.classList.add("site-button-fx");
    }
    const clearButtonLight = () => {
      button.classList.remove("site-pointer-hover");
      button.style.removeProperty("--button-x");
      button.style.removeProperty("--button-y");
    };
    const updateButtonLight = (event) => {
      if (event.pointerType !== "mouse") {
        clearButtonLight();
        return;
      }
      button.classList.add("site-pointer-hover");
      const bounds = button.getBoundingClientRect();
      button.style.setProperty("--button-x", `${event.clientX - bounds.left}px`);
      button.style.setProperty("--button-y", `${event.clientY - bounds.top}px`);
    };
    button.addEventListener("pointerenter", updateButtonLight, { passive: true });
    button.addEventListener("pointermove", updateButtonLight, { passive: true });
    button.addEventListener("pointerleave", clearButtonLight, { passive: true });
    button.addEventListener("pointercancel", clearButtonLight, { passive: true });
  });

  const titleTargets = document.querySelectorAll([
    ".copy-stage .title",
    ".copy-stage .subtitle",
    ".rules-subtitle",
    ".content-title",
    ".article-title",
    ".section-heading > span",
    ".mod-category-heading h2 > span",
    ".adaptation-heading h2 > span",
    ".catalog-heading h2 > span",
    ".hero-title-accent",
    ".rules-page .hero h1"
  ].join(","));
  titleTargets.forEach((title) => title.classList.add("site-title-shine"));

  if (!prefersReducedMotion.matches) {
    let titleFrame = 0;
    let pointerClientX = -1000;
    let pointerClientY = -1000;
    let titleX = 0;
    let titleY = 0;
    let pointerActive = false;
    const renderTitleLight = () => {
      titleFrame = 0;
      if (!pointerActive) {
        document.documentElement.style.setProperty("--title-shadow-x", "0px");
        document.documentElement.style.setProperty("--title-shadow-y", "0px");
        document.documentElement.style.setProperty("--site-pointer-x", "50%");
        document.documentElement.style.setProperty("--site-pointer-y", "50%");
        document.documentElement.style.setProperty("--site-sheen-shift-x", "-120vw");
        titleTargets.forEach((title) => {
          title.style.setProperty("--title-x", "-1000px");
          title.style.setProperty("--title-y", "-1000px");
        });
        return;
      }
      const ratioX = pointerClientX / window.innerWidth;
      const ratioY = pointerClientY / window.innerHeight;
      const bandProjection = Math.max(0, Math.min(1,
        (pointerClientX + pointerClientY * .38) /
        (window.innerWidth + window.innerHeight * .38)
      ));
      document.documentElement.style.setProperty("--title-shadow-x", `${titleX.toFixed(2)}px`);
      document.documentElement.style.setProperty("--title-shadow-y", `${titleY.toFixed(2)}px`);
      document.documentElement.style.setProperty("--site-pointer-x", `${(ratioX * 100).toFixed(2)}%`);
      document.documentElement.style.setProperty("--site-pointer-y", `${(ratioY * 100).toFixed(2)}%`);
      document.documentElement.style.setProperty(
        "--site-sheen-shift-x",
        `${((bandProjection - .5) * window.innerWidth * .9).toFixed(2)}px`
      );
      titleTargets.forEach((title) => {
        const bounds = title.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        title.style.setProperty("--title-x", `${pointerClientX - bounds.left}px`);
        title.style.setProperty("--title-y", `${pointerClientY - bounds.top}px`);
      });
    };
    const resetPointerLight = () => {
      delete document.documentElement.dataset.sitePointerActive;
      pointerActive = false;
      pointerClientX = -1000;
      pointerClientY = -1000;
      titleX = 0;
      titleY = 0;
      if (!titleFrame) titleFrame = requestAnimationFrame(renderTitleLight);
    };
    resetPointerLight();
    window.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") {
        resetPointerLight();
        return;
      }
      resumeBrandSwap();
      document.documentElement.dataset.sitePointerActive = "true";
      pointerActive = true;
      pointerClientX = event.clientX;
      pointerClientY = event.clientY;
      titleX = (event.clientX / window.innerWidth - .5) * 3.5;
      titleY = (event.clientY / window.innerHeight - .5) * 2.5;
      if (!titleFrame) titleFrame = requestAnimationFrame(renderTitleLight);
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => {
      resetPointerLight();
      pauseBrandSwap();
    });
    document.documentElement.addEventListener("pointercancel", resetPointerLight);
    window.addEventListener("mouseout", (event) => {
      if (!event.relatedTarget) {
        resetPointerLight();
        pauseBrandSwap();
      }
    });
    window.addEventListener("blur", () => {
      resetPointerLight();
      pauseBrandSwap();
    });
    window.addEventListener("focus", resumeBrandSwap);
    window.addEventListener("pagehide", () => {
      resetPointerLight();
      pauseBrandSwap();
    });
    window.addEventListener("pageshow", () => {
      resetPointerLight();
      resumeBrandSwap();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        resetPointerLight();
        pauseBrandSwap();
      } else {
        resumeBrandSwap();
      }
    });
    window.addEventListener("resize", () => {
      if (!titleFrame) titleFrame = requestAnimationFrame(renderTitleLight);
    }, { passive: true });
    window.addEventListener("scroll", () => {
      if (!titleFrame) titleFrame = requestAnimationFrame(renderTitleLight);
    }, { passive: true });
    document.addEventListener("motiquies:languagechange", () => {
      if (!titleFrame) titleFrame = requestAnimationFrame(renderTitleLight);
    });
  }

  document.querySelectorAll(".mod-icon-marquee").forEach((marquee) => {
    const track = marquee.querySelector(".mod-icon-track");
    const source = track?.querySelector(".mod-icon-strip");
    if (!track || !source || track.dataset.loopReady === "true") return;

    const clone = source.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll("a").forEach((link) => link.setAttribute("tabindex", "-1"));
    track.append(clone);
    track.dataset.loopReady = "true";
  });

  const readCount = (node) => {
    const raw = (node.dataset.count || "").trim();
    const decimals = Number(node.dataset.countDecimals || 0);
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 20) return null;
    // A decimal statistic must declare its precision. Dates and versions stay static.
    const pattern = decimals ? /^\d+(?:\.\d+)?$/ : /^\d+$/;
    const value = Number(raw);
    return pattern.test(raw) && Number.isFinite(value) ? { value, decimals } : null;
  };
  const formatCount = (node, value, decimals) =>
    `${node.dataset.countPrefix || ""}${value.toFixed(decimals)}${node.dataset.countSuffix || ""}`;

  // Fit statistic values to their own cards, including long units and English
  // labels. Measure the final counter value so animation cannot outgrow it.
  const fitValues = [...document.querySelectorAll(
    ".history-preview-facts > div > strong, .current-stat strong, " +
    ".history-fact > strong, .mods-fact strong, .adaptation-stat strong, .fact-value"
  )];
  if (fitValues.length) {
    let fitFrame = 0;
    const fitStatistics = () => {
      fitFrame = 0;
      const probe = document.createElement("span");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;white-space:nowrap;width:max-content;";
      document.body.append(probe);
      fitValues.forEach((node) => {
        node.classList.remove("site-fit-value");
        node.style.removeProperty("--site-fit-size");
        if (!node.getClientRects().length) return;
        const style = getComputedStyle(node);
        const available = node.clientWidth - 2;
        if (available <= 0) return;
        const count = readCount(node);
        const text = count ? formatCount(node, count.value, count.decimals) : node.innerText.trim();
        probe.style.fontFamily = style.fontFamily;
        probe.style.fontSize = style.fontSize;
        probe.style.fontWeight = style.fontWeight;
        probe.style.fontStyle = style.fontStyle;
        probe.style.letterSpacing = style.letterSpacing;
        probe.style.fontVariantNumeric = style.fontVariantNumeric;
        probe.textContent = text;
        const measured = probe.getBoundingClientRect().width;
        if (measured > available) {
          const size = Math.max(16, Math.floor(parseFloat(style.fontSize) * available / measured * 10) / 10);
          node.style.setProperty("--site-fit-size", `${size}px`);
          node.classList.add("site-fit-value");
        }
      });
      probe.remove();
    };
    const scheduleFit = () => {
      if (!fitFrame) fitFrame = requestAnimationFrame(fitStatistics);
    };
    if ("ResizeObserver" in window) {
      const widths = new WeakMap();
      const observer = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          // Font fitting changes height; only width changes need another pass.
          if (widths.get(entry.target) === entry.contentRect.width) return;
          widths.set(entry.target, entry.contentRect.width);
          scheduleFit();
        });
      });
      new Set(fitValues.map((node) => node.parentElement)).forEach((card) => observer.observe(card));
    }
    window.addEventListener("resize", scheduleFit, { passive: true });
    document.addEventListener("motiquies:languagechange", scheduleFit);
    document.fonts?.ready.then(scheduleFit);
    scheduleFit();
  }

  // Numbers animate only after entering the viewport, so long pages stay calm on load.
  const countTargets = document.querySelectorAll("[data-count]");
  const reducedCountMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const animateCount = (node) => {
    const count = readCount(node);
    if (!count) return;
    const { value: target, decimals } = count;
    const render = (value) => { node.textContent = formatCount(node, value, decimals); };
    if (reducedCountMotion) {
      render(target);
      return;
    }
    const startedAt = performance.now();
    const duration = Number(node.dataset.countDuration || 1000);
    const tick = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      render(target * eased);
      if (progress < 1) requestAnimationFrame(tick);
    };
    render(0);
    requestAnimationFrame(tick);
  };
  if (countTargets.length) {
    if ("IntersectionObserver" in window) {
      const countObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || entry.target.dataset.countStarted === "true") return;
          entry.target.dataset.countStarted = "true";
          animateCount(entry.target);
          observer.unobserve(entry.target);
        });
      }, { threshold: .42, rootMargin: "0px 0px -8% 0px" });
      countTargets.forEach((node) => countObserver.observe(node));
    } else {
      countTargets.forEach(animateCount);
    }
  }
})();

