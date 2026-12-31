// Restrained Motion & Deep-Ocean Caustic Light Refraction Engine
// Zero floating cartoons or bouncy gimmicks — pure optical depth & smooth scroll.
(function () {
  const navWrap = document.getElementById("nav-wrap");
  const oceanBand = document.querySelector(".ocean-band");
  const causticCanvas = document.getElementById("caustic-canvas");
  const ctx = causticCanvas ? causticCanvas.getContext("2d") : null;
  let w = 0, h = 0, dpr = 1, t = 0;

  function resize() {
    if (!causticCanvas || !oceanBand) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = oceanBand.clientWidth;
    h = oceanBand.clientHeight;
    causticCanvas.width = w * dpr;
    causticCanvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Subtle horizontal sunlit water caustic ribbons inside the dark ocean band
  function drawCaustics() {
    if (!ctx || !w || !h) return;
    t += 0.0045;
    ctx.clearRect(0, 0, w, h);

    // Soft underwater zenith light cone
    const cone = ctx.createRadialGradient(w * 0.28, -h * 0.1, 20, w * 0.28, h * 0.2, Math.max(w, h) * 0.78);
    cone.addColorStop(0, "rgba(56, 189, 248, 0.20)");
    cone.addColorStop(0.45, "rgba(2, 132, 199, 0.07)");
    cone.addColorStop(1, "rgba(6, 24, 36, 0)");
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, w, h);

    // Delicate overlapping caustic sine curtains (no circles/bubbles)
    for (let layer = 0; layer < 4; layer++) {
      ctx.beginPath();
      const baseY = h * (0.22 + layer * 0.20);
      const amp = 22 + layer * 8;
      const freq = 0.0032 - layer * 0.0004;
      for (let x = 0; x <= w; x += 24) {
        const y =
          baseY +
          Math.sin(x * freq + t * (1.2 + layer * 0.35) + layer * 1.9) * amp +
          Math.cos(x * freq * 1.7 - t * 0.8 + layer) * (amp * 0.45);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(125, 211, 252, ${(0.08 - layer * 0.012).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  function onScroll() {
    const sy = window.scrollY;
    const root = document.documentElement.style;
    root.setProperty("--hero-progress", Math.min(1, sy / 900).toFixed(3));
    if (navWrap) navWrap.classList.toggle("scrolled", sy > 24);

    if (oceanBand) {
      const r = oceanBand.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (window.innerHeight - r.top) / (window.innerHeight + r.height)));
      root.setProperty("--ocean-progress", p.toFixed(3));
    }
  }

  function loop() {
    drawCaustics();
    requestAnimationFrame(loop);
  }

  const obs = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) e.target.classList.add("in");
    },
    { threshold: 0.08 }
  );
  document.querySelectorAll("[data-reveal]").forEach((el) => obs.observe(el));

  window.bindCardTilt = function () {
    // Intentionally calm gallery cards — image subtly scales on hover via CSS
  };

  window.addEventListener("resize", resize);
  window.addEventListener("scroll", onScroll, { passive: true });
  resize();
  onScroll();
  requestAnimationFrame(loop);
})();
