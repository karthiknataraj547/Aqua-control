// Real-Time Fluid Liquid Water Morphism Engine
// Renders organic morphing translucent water droplets, caustic shimmer highlights,
// smooth scroll-driven liquid parallax, and real expanding click ripples.
(function () {
  const canvas = document.getElementById("scroll3d-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let w = 0, h = 0, dpr = 1;
  let smoothScroll = 0;
  let mouseX = 0.5, mouseY = 0.5;
  let t = 0;

  // Floating refractive micro-droplets
  const droplets = Array.from({ length: 24 }, (_, i) => ({
    xFrac: ((i * 37) % 100) / 100,
    yFrac: ((i * 53) % 100) / 100,
    r: 4 + (i % 5) * 4.2,
    speed: 0.004 + (i % 4) * 0.002,
    phase: i * 1.3,
    drift: 18 + (i % 4) * 10,
  }));

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Draws an organic harmonic morphing liquid blob with specular glass refraction
  function drawMorphBlob(cx, cy, baseR, phase, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wobble =
        Math.sin(a * 3 + phase) * 0.09 +
        Math.cos(a * 2 - phase * 1.3) * 0.06 +
        Math.sin(a * 5 + phase * 0.7) * 0.025;
      const r = baseR * (1 + wobble);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();

    const grad = ctx.createRadialGradient(
      cx - baseR * 0.34, cy - baseR * 0.34, baseR * 0.06,
      cx, cy, baseR * 1.15
    );
    grad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    grad.addColorStop(0.32, "rgba(186, 230, 253, 0.42)");
    grad.addColorStop(0.68, "rgba(14, 165, 233, 0.20)");
    grad.addColorStop(1, "rgba(6, 182, 212, 0.32)");
    ctx.fillStyle = grad;
    ctx.fill();

    // Liquid glass rim highlight
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
    ctx.stroke();

    // Specular curved sunlight crescent inside the droplet
    ctx.beginPath();
    ctx.ellipse(
      cx - baseR * 0.32,
      cy - baseR * 0.34,
      baseR * 0.24,
      baseR * 0.11,
      -0.65,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.fill();
    ctx.restore();
  }

  function updateScrollCss(scrollY) {
    const r = document.documentElement.style;
    r.setProperty("--hero-copy-y", (scrollY * -0.07).toFixed(1));
    r.setProperty("--hero-img-y", (scrollY * 0.09).toFixed(1));
    r.setProperty("--hero-img-rot", (Math.min(1, scrollY / 900) * -6).toFixed(2));

    const story = document.getElementById("story");
    if (story) {
      const b = story.getBoundingClientRect();
      const norm = Math.max(-1, Math.min(1, (b.top + b.height * 0.3 - h * 0.5) / h));
      r.setProperty("--story-rot", (norm * 5).toFixed(2));
    }

    const nav = document.getElementById("nav-wrap");
    if (nav) nav.classList.toggle("scrolled", scrollY > 40);
  }

  function render() {
    t += 0.016;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    smoothScroll += (window.scrollY - smoothScroll) * 0.08;
    const progress = Math.max(0, Math.min(1, smoothScroll / maxScroll));

    updateScrollCss(smoothScroll);

    if (ctx) {
      ctx.clearRect(0, 0, w, h);

      // Large ambient fluid morphing glass spheres gliding with scroll
      const orb1X = w * (0.14 + Math.sin(progress * Math.PI * 1.4) * 0.12) + (mouseX - 0.5) * 28;
      const orb1Y = h * (0.26 + progress * 0.32) + Math.cos(t * 0.7) * 14;
      drawMorphBlob(orb1X, orb1Y, Math.min(w, h) * 0.095, t * 1.1, 0.58);

      const orb2X = w * (0.88 - Math.cos(progress * Math.PI * 1.2) * 0.06) + (mouseX - 0.5) * -22;
      const orb2Y = h * (0.72 - progress * 0.35) + Math.sin(t * 0.85) * 16;
      drawMorphBlob(orb2X, orb2Y, Math.min(w, h) * 0.075, t * 0.9 + 2, 0.48);

      // Gentle floating water micro-droplets
      for (const d of droplets) {
        const y = ((d.yFrac * h - smoothScroll * (0.06 + d.speed * 10) + Math.sin(t + d.phase) * d.drift) % h + h) % h;
        const x = d.xFrac * w + Math.cos(t * 0.6 + d.phase) * 14;
        const g = ctx.createRadialGradient(x - d.r * 0.3, y - d.r * 0.3, 0.5, x, y, d.r);
        g.addColorStop(0, "rgba(255, 255, 255, 0.88)");
        g.addColorStop(0.55, "rgba(186, 230, 253, 0.42)");
        g.addColorStop(1, "rgba(14, 165, 233, 0.18)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    requestAnimationFrame(render);
  }

  // Fluid click ripple on buttons
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn, .pill");
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const rip = document.createElement("span");
    rip.className = "water-ripple";
    rip.style.width = rip.style.height = `${size}px`;
    rip.style.left = `${e.clientX - rect.left - size / 2}px`;
    rip.style.top = `${e.clientY - rect.top - size / 2}px`;
    btn.appendChild(rip);
    setTimeout(() => rip.remove(), 680);
  });

  // Scroll reveal
  const obs = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) e.target.classList.add("in");
    },
    { threshold: 0.1 }
  );
  document.querySelectorAll("[data-reveal]").forEach((el) => obs.observe(el));

  // Fluid 3D tilt on product vessels
  window.bindCardTilt = function () {
    document.querySelectorAll(".product-card").forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = "1";
      card.addEventListener("mousemove", (e) => {
        const b = card.getBoundingClientRect();
        const x = (e.clientX - b.left) / b.width - 0.5;
        const y = (e.clientY - b.top) / b.height - 0.5;
        card.style.transform = `perspective(1100px) rotateY(${(x * 9).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg) translateY(-6px)`;
      });
      card.addEventListener("mouseleave", () => {
        card.style.transform = "perspective(1100px) rotateY(0deg) rotateX(0deg) translateY(0)";
      });
    });
  };

  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", (e) => {
    mouseX = e.clientX / Math.max(1, window.innerWidth);
    mouseY = e.clientY / Math.max(1, window.innerHeight);
  });

  resize();
  window.bindCardTilt();
  requestAnimationFrame(render);
})();
