(() => {
  if (!document.body?.classList.contains("overview-page")) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.Lenis || !window.gsap || !window.ScrollTrigger) return;

  const lenis = new window.Lenis({
    lerp: 0.09,
    smoothWheel: true,
    syncTouch: false,
    autoRaf: false
  });

  lenis.on("scroll", window.ScrollTrigger.update);
  const rafLenis = (time) => lenis.raf(time * 1000);
  window.gsap.ticker.add(rafLenis);
  window.gsap.ticker.lagSmoothing(0);

  window.addEventListener("pagehide", () => {
    window.gsap.ticker.remove(rafLenis);
    lenis.destroy();
  }, { once: true });
})();
