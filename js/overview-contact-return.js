(() => {
  const contactSection = document.querySelector("#contact.contact-preview");
  const resourceLinks = contactSection?.querySelectorAll(".contact-resource-links a");
  if (!contactSection || !resourceLinks?.length) return;

  const storageKey = "herb-overview-contact-return";
  const maxAge = 30 * 60 * 1000;

  resourceLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.target && link.target !== "_self") return;
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({
          contactTop: contactSection.getBoundingClientRect().top,
          createdAt: Date.now()
        }));
      } catch {}
    });
  });

  window.addEventListener("pageshow", () => {
    let saved;
    try {
      saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (saved) sessionStorage.removeItem(storageKey);
    } catch { return; }
    if (!saved || !Number.isFinite(saved.contactTop) || !Number.isFinite(saved.createdAt) || Date.now() - saved.createdAt > maxAge) return;

    const rootStyle = document.documentElement.style;
    const originalScrollBehavior = rootStyle.scrollBehavior;
    rootStyle.scrollBehavior = "auto";
    let active = true;
    let cleanupTimer = 0;
    const correctionTimers = [];

    const cleanup = () => {
      if (!active) return;
      active = false;
      window.clearTimeout(cleanupTimer);
      correctionTimers.forEach((timer) => window.clearTimeout(timer));
      ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) => {
        window.removeEventListener(type, cancelForUserInput);
      });
      rootStyle.scrollBehavior = originalScrollBehavior;
    };
    const cancelForUserInput = () => cleanup();
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) => {
      window.addEventListener(type, cancelForUserInput, { once: true, passive: type !== "keydown" });
    });

    const restoreContactPosition = () => {
      if (!active || !contactSection.isConnected) return;
      const offset = contactSection.getBoundingClientRect().top - saved.contactTop;
      if (Math.abs(offset) > 0.5) window.scrollTo(window.scrollX, window.scrollY + offset);
    };
    const scheduleFrameCorrection = () => window.requestAnimationFrame(() => window.requestAnimationFrame(restoreContactPosition));

    window.ScrollTrigger?.refresh();
    scheduleFrameCorrection();
    [120, 360, 760, 1180].forEach((delay) => {
      correctionTimers.push(window.setTimeout(restoreContactPosition, delay));
    });
    if (document.fonts?.ready) document.fonts.ready.then(restoreContactPosition);
    cleanupTimer = window.setTimeout(cleanup, 1400);
  });
})();