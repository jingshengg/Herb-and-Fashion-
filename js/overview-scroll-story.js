(() => {
  const root = document.documentElement;
  const header = document.querySelector(".site-header");
  const productSection = document.querySelector(".products-preview");
  const productTrack = document.querySelector("[data-products-intro-track]");
  const productTitle = document.querySelector("[data-products-title]");
  const productTagline = document.querySelector("[data-products-tagline]");
  const serviceSection = document.querySelector(".services-preview");
  const serviceStage = serviceSection?.querySelector("[data-services-stage]");
  const servicePoints = Array.from(serviceSection?.querySelectorAll("[data-service-point]") || []);
  const serviceHeadings = servicePoints.map((point) => point.querySelector(".service-typewriter"));
  const serviceTitle = serviceSection?.querySelector("#services-title");
  const serviceCta = serviceSection?.querySelector("[data-services-cta]");
  const serviceLink = serviceCta?.querySelector("a");
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wideBreakpoint = 1100;
  const scrubEase = (progress) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    const x1 = .22;
    const y1 = 1;
    const x2 = .36;
    const y2 = 1;
    let low = 0;
    let high = 1;
    let parameter = progress;
    for (let iteration = 0; iteration < 12; iteration += 1) {
      parameter = (low + high) / 2;
      const inverse = 1 - parameter;
      const x = 3 * inverse * inverse * parameter * x1
        + 3 * inverse * parameter * parameter * x2
        + parameter * parameter * parameter;
      if (x < progress) low = parameter;
      else high = parameter;
    }
    const inverse = 1 - parameter;
    return 3 * inverse * inverse * parameter * y1
      + 3 * inverse * parameter * parameter * y2
      + parameter * parameter * parameter;
  };

  let storyTimeline = null;
  let productTitleTimeline = null;
  let resizeTimer = 0;
  let lastMode = null;
  let lastViewportWidth = 0;
  let lastViewportHeight = 0;
  let lastAccessVisiblePoints = -1;
  let lastAccessCtaVisible = null;

  // Use the same layout viewport as ScrollTrigger and the CSS 100vh fallback.
  const viewportHeight = () => Math.round(window.innerHeight || document.documentElement.clientHeight);
  const viewportWidth = () => Math.round(window.innerWidth || document.documentElement.clientWidth);
  const headerHeight = () => Math.max(0, Math.round(header?.getBoundingClientRect().height || 80));
  const stageHeight = () => Math.max(320, viewportHeight() - headerHeight());
  const currentLanguage = () => root.lang.toLowerCase().startsWith("zh") ? "zh" : "en";
  const mode = () => viewportWidth() > wideBreakpoint ? "wide" : "stacked";

  function syncDimensions() {
    const height = viewportHeight();
    const width = viewportWidth();
    const headerSize = headerHeight();
    const stage = Math.max(320, height - headerSize);
    root.style.setProperty("--overview-header-height", `${headerSize}px`);
    root.style.setProperty("--overview-stage-height", `${stage}px`);
    return { height, width, headerSize, stage };
  }

  function headingText(element, language = currentLanguage()) {
    if (!element) return "";
    return language === "zh" ? element.dataset.typeZh || "" : element.dataset.typeEn || "";
  }

  function renderServicesTitle(language = currentLanguage()) {
    if (!serviceTitle) return;
    const lines = language === "zh" ? ["我们的", "服务"] : ["Our", "Services"];
    serviceTitle.replaceChildren(...lines.map((line) => {
      const span = document.createElement("span");
      span.className = "services-title-line";
      span.textContent = line;
      return span;
    }));
    serviceTitle.setAttribute("aria-label", language === "zh" ? "我们的服务" : "Our Services");
  }

  function renderTypewriter(language = currentLanguage()) {
    serviceHeadings.forEach((element) => {
      if (!element) return;
      const text = headingText(element, language);
      const heading = element.closest("h3");
      if (heading) heading.setAttribute("aria-label", text);
      element.setAttribute("aria-hidden", "true");
      element.replaceChildren();

      const segments = language === "zh"
        ? text.match(/[\p{Script=Latin}\p{Number}]+(?:[&/+.-][\p{Script=Latin}\p{Number}]+)*|./gu) || []
        : text.split(/(\s+)/u);
      segments.forEach((segment) => {
        if (!segment) return;
        if (/^\s+$/u.test(segment)) {
          element.append(document.createTextNode(segment));
          return;
        }
        const word = document.createElement("span");
        word.className = "service-type-word";
        Array.from(segment).forEach((glyph) => {
          const span = document.createElement("span");
          span.className = "service-type-char";
          span.textContent = glyph;
          word.append(span);
        });
        element.append(word);
      });
    });
  }

  function setAccess(visiblePoints = 0, ctaVisible = false) {
    const visible = Math.max(0, Math.min(servicePoints.length, visiblePoints));
    if (visible !== lastAccessVisiblePoints) {
      servicePoints.forEach((point, index) => {
        const hidden = index >= visible;
        if (point.getAttribute("aria-hidden") !== String(hidden)) {
          point.setAttribute("aria-hidden", String(hidden));
        }
      });
      lastAccessVisiblePoints = visible;
    }
    if (ctaVisible !== lastAccessCtaVisible) {
      if (serviceCta) serviceCta.setAttribute("aria-hidden", String(!ctaVisible));
      if (serviceLink) serviceLink.tabIndex = ctaVisible ? 0 : -1;
      lastAccessCtaVisible = ctaVisible;
    }
  }

  function clearStory() {
    storyTimeline?.scrollTrigger?.kill();
    storyTimeline?.kill();
    storyTimeline = null;
    productTitleTimeline?.scrollTrigger?.kill();
    productTitleTimeline?.kill();
    productTitleTimeline = null;
    root.classList.remove(
      "overview-scroll-story-ready",
      "overview-scroll-story-ready-wide",
      "overview-scroll-story-ready-stacked",
      "overview-scroll-story-ready-mobile-flow",
      "overview-story-active",
      "overview-scroll-story-static"
    );
    if (serviceStage) gsap?.set(serviceStage, { clearProps: "transform,position,top,left,width,zIndex" });
    servicePoints.forEach((point) => gsap?.set(point, { clearProps: "opacity,visibility,transform,zIndex" }));
    serviceHeadings.forEach((heading) => {
      heading?.querySelectorAll(".service-type-char").forEach((glyph) => {
        gsap?.set(glyph, { clearProps: "opacity,visibility,transform" });
      });
    });
    if (serviceTitle) gsap?.set(serviceTitle, { clearProps: "opacity,visibility,transform" });
    if (serviceCta) gsap?.set(serviceCta, { clearProps: "opacity,visibility,transform" });
    setAccess(servicePoints.length, true);
  }

  function showStaticFallback() {
    clearStory();
    root.classList.add("overview-scroll-story-static");
    syncDimensions();
    renderServicesTitle();
    if (serviceTitle) {
      serviceTitle.style.opacity = "1";
      serviceTitle.style.transform = "none";
      serviceTitle.style.visibility = "visible";
    }
    [productTitle, productTagline].forEach((element) => {
      if (!element) return;
      element.style.opacity = "1";
      element.style.transform = "none";
      element.style.visibility = "visible";
    });
    servicePoints.forEach((point) => {
      point.style.opacity = "1";
      point.style.visibility = "visible";
      point.style.transform = "none";
    });
    if (serviceCta) {
      serviceCta.style.opacity = "1";
      serviceCta.style.visibility = "visible";
      serviceCta.style.transform = "none";
    }
    if (serviceLink) serviceLink.tabIndex = 0;
    serviceHeadings.forEach((element) => {
      if (!element) return;
      element.removeAttribute("aria-hidden");
      element.textContent = headingText(element);
      element.closest("h3")?.removeAttribute("aria-label");
    });
  }

  if (!productSection || !serviceSection || !serviceStage || servicePoints.length !== 4) {
    showStaticFallback();
    return;
  }

  if (!gsap || !ScrollTrigger || reduceMotion.matches) {
    showStaticFallback();
    window.addEventListener("herb-language-change", (event) => {
      serviceHeadings.forEach((element) => {
        if (!element) return;
        element.removeAttribute("aria-hidden");
        element.textContent = headingText(element, event.detail?.language === "zh" ? "zh" : "en");
        element.closest("h3")?.removeAttribute("aria-label");
      });
    });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  function addProductHeadingReveal() {
    productTitleTimeline?.scrollTrigger?.kill();
    productTitleTimeline?.kill();
    productTitleTimeline = null;
    if (!productTrack || !productTitle || !productTagline) return;

    productTitleTimeline = gsap.timeline({
      scrollTrigger: {
        trigger: productTrack,
        start: "top 90%",
        once: true,
        invalidateOnRefresh: true
      }
    });
    productTitleTimeline
      .fromTo(productTitle,
        { y: 18, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, ease: scrubEase, duration: .65 }, 0)
      .fromTo(productTagline,
        { y: 12, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, ease: scrubEase, duration: .65 }, .08);
  }

  function buildStory() {
    clearStory();
    const layout = mode();
    const dimensions = syncDimensions();
    lastMode = layout;
    lastViewportWidth = dimensions.width;
    lastViewportHeight = dimensions.height;
    const mobileFlow = dimensions.width < 768;
    renderTypewriter();
    root.classList.add("overview-scroll-story-ready", layout === "wide"
      ? "overview-scroll-story-ready-wide"
      : "overview-scroll-story-ready-stacked");
    if (mobileFlow) root.classList.add("overview-scroll-story-ready-mobile-flow");

    // Wide layouts pin the products-to-services handoff. Narrow layouts let
    // Featured Products flow naturally, then pin only the services section.
    // Each card uses two scroll steps: a 1/3 peek, then center.
    const totalDistance = Math.round(dimensions.height * 3.8);
    const coverDistance = mobileFlow
      ? 0
      : Math.round(Math.max(240, dimensions.stage * .42));
    const ctaHoldDistance = Math.round(dimensions.height * .3);
    const coverDelay = layout === "wide" || mobileFlow
      ? 0
      : Math.round(dimensions.stage * .14);
    const cardScrollStep = Math.round(Math.max(
      88,
      (totalDistance - coverDelay - coverDistance - ctaHoldDistance) / (servicePoints.length * 2)
    ));
    const cardTravelDistance = cardScrollStep * 2;
    const ctaRevealStart = coverDelay + Math.round(coverDistance * .58);
    const ctaDuration = Math.max(70, Math.round(dimensions.stage * .13));
    const pointsStart = coverDelay + coverDistance;
    const pointsEnd = cardTravelDistance * servicePoints.length;
    const holdStart = pointsStart + pointsEnd;
    const glyphDuration = Math.max(8, Math.min(28, Math.round(cardScrollStep * .1)));
    const glyphStagger = Math.round(cardScrollStep * .08);

    gsap.set(serviceStage, { yPercent: mobileFlow ? 0 : 100, autoAlpha: 1, force3D: true });
    gsap.set(serviceTitle, { autoAlpha: 0, y: 12, force3D: true });
    servicePoints.forEach((point, index) => {
      gsap.set(point, { zIndex: index + 1, autoAlpha: 0, y: 0, x: 0, scale: 1, rotationZ: 0 });
      gsap.set(point.querySelectorAll(".service-type-char"), { autoAlpha: 0 });
    });
    gsap.set(serviceCta, { autoAlpha: 0, y: 8 });
    setAccess(0, false);

    const useProductPin = layout === "wide" || !mobileFlow;
    const pinTarget = useProductPin ? productSection : serviceSection;
    const storyTrigger = pinTarget;

    storyTimeline = gsap.timeline({
      defaults: { ease: scrubEase },
      scrollTrigger: {
        trigger: storyTrigger,
        start: useProductPin ? "bottom bottom" : () => `top top+=${headerHeight()}`,
        end: () => `+=${totalDistance}`,
        pin: pinTarget,
        pinSpacing: true,
        scrub: .32,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onEnter: () => {
          root.classList.add("overview-story-active");
        },
        onEnterBack: () => {
          root.classList.add("overview-story-active");
        },
        onLeave: () => {
          root.classList.remove("overview-story-active");
          gsap.set(serviceStage, { yPercent: 0, force3D: true });
          setAccess(servicePoints.length, true);
        },
        onLeaveBack: () => {
          root.classList.remove("overview-story-active");
          gsap.set(serviceStage, { yPercent: mobileFlow ? 0 : 100, force3D: true });
          setAccess(0, false);
        },
        onUpdate: (self) => {
          const scrollDistance = self.progress * totalDistance;
          const elapsed = scrollDistance - pointsStart;
          const visiblePoints = Math.max(0, Math.min(servicePoints.length,
            Math.ceil(Math.max(0, elapsed) / cardTravelDistance)));
          setAccess(visiblePoints, scrollDistance >= ctaRevealStart);
        }
      }
    });

    if (!mobileFlow) {
      storyTimeline.fromTo(serviceStage,
        { yPercent: 100, force3D: true },
        { yPercent: 0, duration: coverDistance, force3D: true, immediateRender: false }, coverDelay);
    }
    storyTimeline.fromTo([serviceTitle, serviceCta],
      { autoAlpha: 0, y: 12, force3D: true },
      { autoAlpha: 1, y: 0, duration: ctaDuration, force3D: true, immediateRender: false },
      ctaRevealStart);

    servicePoints.forEach((point, index) => {
      const pointStart = pointsStart + cardTravelDistance * index;
      const teaserY = () => Math.round(stageHeight() / 2 + point.offsetHeight / 6);
      const hiddenY = () => Math.round(stageHeight() / 2 + point.offsetHeight / 2 + 16);
      storyTimeline.fromTo(point,
        { y: hiddenY, autoAlpha: 0, scale: .97, rotationZ: index % 2 ? .9 : -.9, force3D: true },
        {
          y: teaserY,
          autoAlpha: 1,
          duration: cardScrollStep,
          ease: scrubEase,
          force3D: true,
          immediateRender: false
        }, pointStart).to(point, {
          y: 0,
          scale: 1,
          rotationZ: 0,
          duration: cardScrollStep,
          ease: scrubEase,
          force3D: true
        }, pointStart + cardScrollStep);

      servicePoints.slice(0, index).forEach((previous, previousIndex) => {
        const depth = index - previousIndex;
        const direction = previousIndex % 2 === 0 ? -1 : 1;
        storyTimeline.to(previous, {
          x: direction * depth * 3,
          y: depth * 14,
          scale: 1 - depth * .025,
          rotationZ: direction * depth * .65,
          duration: cardScrollStep,
          ease: scrubEase,
          force3D: true
        }, pointStart + cardScrollStep);
      });

      const glyphs = point.querySelectorAll(".service-type-char");
      if (glyphs.length) {
        storyTimeline.to(glyphs, {
          autoAlpha: 1,
          duration: glyphDuration,
          stagger: { amount: glyphStagger, from: "start" },
          ease: scrubEase
        }, pointStart + Math.min(8, cardScrollStep * .06));
      }
    });

    // Keep the finished scene pinned for a short 30vh breathing pause after
    // the fourth card has settled, then release directly into the next section.
    const ctaHold = { progress: 0 };
    storyTimeline.to(ctaHold, {
      progress: 1,
      duration: ctaHoldDistance
    }, holdStart);

    addProductHeadingReveal();
    ScrollTrigger.refresh();
  }

  buildStory();

  function scheduleLayoutRefresh() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const width = viewportWidth();
      const height = viewportHeight();
      const modeChanged = mode() !== lastMode;
      const widthChanged = Math.abs(width - lastViewportWidth) > 24;
      const heightChanged = Math.abs(height - lastViewportHeight) > 48;
      if (modeChanged || widthChanged || heightChanged) buildStory();
      else {
        syncDimensions();
        ScrollTrigger.refresh();
      }
    }, 260);
  }

  window.addEventListener("resize", scheduleLayoutRefresh, { passive: true });
  window.addEventListener("herb-language-change", () => buildStory());
  window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
  serviceStage.querySelector("video")?.addEventListener("loadedmetadata", () => ScrollTrigger.refresh(), { once: true });
  if (document.fonts?.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();






