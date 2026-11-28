/* Shared homepage geometry, pointer easing and ripples for every hero. */
(() => {
      const root = document.documentElement;
      const bandsReveal = document.querySelector('.bands-reveal');
      if (!bandsReveal) return;
      const scene = bandsReveal.closest('section');
      const clickEffects = document.querySelector('.click-effects');
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let targetX = 0;
      let targetY = 0;
      let currentX = 0;
      let currentY = 0;
      let pointerInside = false;
      let animationFrame = 0;
      let clickStartedAt = 0;

      const updatePointer = (event) => {
        if (event.pointerType !== 'mouse' || reduceMotion.matches) {
          resetPointer();
          return;
        }
        targetX = (event.clientX / window.innerWidth) * 2 - 1;
        targetY = (event.clientY / window.innerHeight) * 2 - 1;
        pointerInside = true;
        root.style.setProperty('--pointer-light-opacity', '1');
        requestPointerRender();
      };

      const resetPointer = () => {
        targetX = 0;
        targetY = 0;
        pointerInside = false;
        root.style.setProperty('--pointer-light-opacity', '0');
        requestPointerRender();
      };

      const createClickEffect = (event) => {
        if (event.button !== 0 || !clickEffects || reduceMotion.matches) return;

        const ripples = clickEffects.querySelectorAll('.click-ripple');
        if (ripples.length >= 4) {
          ripples[0].remove();
        }

        const ripple = document.createElement('span');
        ripple.className = 'click-ripple';
        ripple.style.left = `${event.clientX - clickEffects.getBoundingClientRect().left}px`;
        ripple.style.top = `${event.clientY - clickEffects.getBoundingClientRect().top}px`;
        clickEffects.append(ripple);
        ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
        if (!clickStartedAt) {
          clickStartedAt = performance.now();
        }
        requestPointerRender();
      };

      const updateBandGeometry = () => {
        const sceneHeight = scene?.getBoundingClientRect().height || window.innerHeight;
        const layoutScale = Math.min(window.innerWidth / 1280, sceneHeight / 720);
        const angle = Math.atan2(sceneHeight * .66, window.innerWidth) * 180 / Math.PI;
        root.style.setProperty('--layout-scale', layoutScale.toFixed(5));
        root.style.setProperty('--band-angle', `${angle.toFixed(4)}deg`);
      };

      const resetLayout = () => {
        if (animationFrame) {
          window.cancelAnimationFrame(animationFrame);
        }
        animationFrame = 0;
        targetX = 0;
        targetY = 0;
        currentX = 0;
        currentY = 0;
        pointerInside = false;
        clickStartedAt = 0;
        root.style.setProperty('--mouse-x', '0');
        root.style.setProperty('--mouse-y', '0');
        root.style.setProperty('--pointer-x', '50vw');
        root.style.setProperty('--pointer-y', '50vh');
        root.style.setProperty('--pointer-light-opacity', '0');
        root.style.setProperty('--click-lift', '0');
        updateBandGeometry();
      };

      const renderPointer = (timestamp) => {
        const easing = pointerInside ? .12 : .075;
        currentX += (targetX - currentX) * easing;
        currentY += (targetY - currentY) * easing;
        root.style.setProperty('--mouse-x', currentX.toFixed(4));
        root.style.setProperty('--mouse-y', currentY.toFixed(4));
        root.style.setProperty('--pointer-x', `${((currentX + 1) * .5 * window.innerWidth).toFixed(2)}px`);
        root.style.setProperty('--pointer-y', `${((currentY + 1) * .5 * window.innerHeight).toFixed(2)}px`);

        let clickIsActive = false;
        if (clickStartedAt) {
          const progress = Math.min((timestamp - clickStartedAt) / 520, 1);
          root.style.setProperty('--click-lift', Math.sin(progress * Math.PI).toFixed(4));
          clickIsActive = progress < 1;
          if (!clickIsActive) {
            clickStartedAt = 0;
            root.style.setProperty('--click-lift', '0');
          }
        }

        if (
          Math.abs(targetX - currentX) > .0005 ||
          Math.abs(targetY - currentY) > .0005 ||
          clickIsActive
        ) {
          animationFrame = window.requestAnimationFrame(renderPointer);
        } else {
          currentX = targetX;
          currentY = targetY;
          root.style.setProperty('--mouse-x', currentX.toFixed(4));
          root.style.setProperty('--mouse-y', currentY.toFixed(4));
          animationFrame = 0;
        }
      };

      function requestPointerRender() {
        if (!animationFrame && !reduceMotion.matches) {
          animationFrame = window.requestAnimationFrame(renderPointer);
        }
      }

      reduceMotion.addEventListener("change", resetLayout);
      updateBandGeometry();
      if (document.fonts) {
        void document.fonts.load('500 1em "HarmonyOS Embedded"');
      }

      bandsReveal?.addEventListener('animationend', (event) => {
        if (event.target === bandsReveal && event.animationName === 'bands-reveal') {
          bandsReveal.classList.add('is-revealed');
        }
      });

      window.addEventListener('resize', resetLayout, { passive: true });
      window.visualViewport?.addEventListener('resize', resetLayout, { passive: true });

      if ('ResizeObserver' in window) {
        const layoutObserver = new ResizeObserver(resetLayout);
        layoutObserver.observe(document.documentElement);
      }


      {
        window.addEventListener('pointermove', updatePointer, { passive: true });
        window.addEventListener('pointerdown', createClickEffect, { passive: true });
        document.documentElement.addEventListener('pointerleave', resetPointer);
        window.addEventListener('blur', resetPointer);
      }

})();

document.querySelectorAll("nav.toc").forEach((nav) => {
  const links = Array.from(nav.querySelectorAll("a[href^='#']"))
    .filter((link) => document.getElementById(link.hash.slice(1)));

  const setCurrent = (hash) => {
    for (const link of links) {
      if (link.hash === hash) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  };

  const syncHash = () => setCurrent(window.location.hash);
  syncHash();
  window.addEventListener("hashchange", syncHash);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) setCurrent(`#${entry.target.id}`);
      }
    }, { rootMargin: "-22% 0px -66% 0px" });
    for (const link of links) observer.observe(document.getElementById(link.hash.slice(1)));
  }
});
