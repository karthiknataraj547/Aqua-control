// Silky 60fps Scroll-Linked 3D Sculpture & Parallax Choreography Engine
// Zero external CDN dependencies — runs natively on Canvas + CSS 3D transforms.
(function () {
  const canvas = document.getElementById("scroll3d-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let w = 0, h = 0, dpr = 1;
  let targetScroll = 0;
  let smoothScroll = 0;
  let mouseX = 0.5, mouseY = 0.5;
  let tick = 0;

  // Ambient floating water-light orbs orbiting the 3D scroll sculpture
  const particles = Array.from({ length: 42 }, (_, i) => ({
    angle: (i / 42) * Math.PI * 2,
    radius: 130 + (i % 7) * 44,
    z: ((i % 5) - 2) * 55,
    speed: 0.002 + (i % 4) * 0.001,
    size: 1.2 + (i % 3) * 0.9,
    hue: i % 3 === 0 ? "138, 216, 248" : "245, 180, 97",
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

  function updateScrollProps(p, scrollY) {
    const root = document.documentElement.style;
    root.setProperty("--hero-parallax", (scrollY * 0.28).toFixed(1));
    root.setProperty("--hero-zoom", Math.min(1, scrollY / 700).toFixed(3));
    root.setProperty("--hero-tilt", (Math.min(1, scrollY / 800) * 6).toFixed(2));
    root.setProperty("--hero-text-shift", (scrollY * -0.14).toFixed(1));

    const storySec = document.getElementById("story");
    if (storySec) {
      const r = storySec.getBoundingClientRect();
      const norm = Math.max(-1, Math.min(1, (r.top + r.height * 0.35 - h * 0.5) / h));
      root.setProperty("--story-rot", (norm * -9).toFixed(2));
      root.setProperty("--story-pitch", (norm * 5).toFixed(2));
      root.setProperty("--story-zoom", Math.max(0, 1 - Math.abs(norm)).toFixed(3));
    }

    const nav = document.getElementById("nav-wrap");
    if (nav) nav.classList.toggle("scrolled", scrollY > 40);
  }

  // Projects a 3D ring point onto screen coordinates with perspective depth
  function drawRing(cx, cy, radius, rotX, rotY, strokeStyle, lineWidth, segments = 96) {
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      let x = Math.cos(a) * radius;
      let y = Math.sin(a) * radius;
      let z = 0;

      // Rotate X
      const y1 = y * Math.cos(rotX) - z * Math.sin(rotX);
      const z1 = y * Math.sin(rotX) + z * Math.cos(rotX);
      y = y1; z = z1;

      // Rotate Y
      const x2 = x * Math.cos(rotY) + z * Math.sin(rotY);
      const z2 = -x * Math.sin(rotY) + z * Math.cos(rotY);
      x = x2; z = z2;

      const persp = 680 / (680 + z);
      const sx = cx + x * persp;
      const sy = cy + y * persp;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  function render() {
    tick += 0.012;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScroll = window.scrollY;
    smoothScroll += (targetScroll - smoothScroll) * 0.085;
    const progress = smoothScroll / maxScroll;

    updateScrollProps(progress, smoothScroll);

    if (ctx) {
      ctx.clearRect(0, 0, w, h);

      // Sculpture glides subtly from right-of-hero → center-behind-story → far horizon
      const cx = w * (0.76 - Math.sin(progress * Math.PI * 1.15) * 0.34) + (mouseX - 0.5) * 32;
      const cy = h * (0.48 - Math.cos(progress * Math.PI * 2) * 0.08) + (mouseY - 0.5) * 24;
      const scale = Math.min(w, h) / 780;
      const baseR = (175 + Math.sin(progress * Math.PI) * 55) * Math.max(0.65, scale);

      // Soft ambient halo glow
      const glow = ctx.createRadialGradient(cx, cy, baseR * 0.15, cx, cy, baseR * 1.9);
      glow.addColorStop(0, "rgba(245, 180, 97, 0.10)");
      glow.addColorStop(0.5, "rgba(138, 216, 248, 0.035)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Scroll-rotated intersecting 3D rings (sculptural water dial motif)
      const rx1 = 1.12 + progress * Math.PI * 1.6 + Math.sin(tick * 0.7) * 0.08;
      const ry1 = progress * Math.PI * 2.1 + tick * 0.25;
      drawRing(cx, cy, baseR, rx1, ry1, "rgba(245, 180, 97, 0.28)", 1.5);
      drawRing(cx, cy, baseR * 0.82, rx1 - 0.55, ry1 + 1.05, "rgba(138, 216, 248, 0.18)", 1.1);
      drawRing(cx, cy, baseR * 1.24, rx1 + 0.7, -ry1 * 0.65, "rgba(255, 217, 163, 0.12)", 0.9);

      // Orbiting light droplets in 3D space
      for (const pt of particles) {
        pt.angle += pt.speed;
        const a = pt.angle + progress * 4.2;
        const x = Math.cos(a) * pt.radius * scale;
        const y = Math.sin(a * 0.8 + progress * 2) * pt.radius * 0.42 * scale + pt.z * 0.4;
        const z = Math.sin(a) * pt.radius * scale;
        const persp = 700 / (700 + z);
        const alpha = Math.max(0.08, Math.min(0.65, persp * 0.45));
        ctx.fillStyle = `rgba(${pt.hue}, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx + x * persp, cy + y * persp, pt.size * persp, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    requestAnimationFrame(render);
  }

  // Reveal observer
  const revealObs = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) e.target.classList.add("in");
      }
    },
    { threshold: 0.12 }
  );

  function bindReveals() {
    document.querySelectorAll("[data-reveal]").forEach((el) => revealObs.observe(el));
  }

  // 3D mouse-tilt physics for product cards
  window.bindCardTilt = function () {
    document.querySelectorAll(".product-card").forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = "1";
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(1000px) rotateY(${(x * 10).toFixed(2)}deg) rotateX(${(-y * 9).toFixed(2)}deg) translateY(-6px)`;
      });
      card.addEventListener("mouseleave", () => {
        card.style.transform = "perspective(1000px) rotateY(0deg) rotateX(0deg) translateY(0)";
      });
    });
  };

  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", (e) => {
    mouseX = e.clientX / Math.max(1, window.innerWidth);
    mouseY = e.clientY / Math.max(1, window.innerHeight);
  });

  resize();
  bindReveals();
  window.bindCardTilt();
  requestAnimationFrame(render);
})();
