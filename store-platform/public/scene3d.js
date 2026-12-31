// Real-Time 3D Scrolling Translucent Overhead Water Tank Experience
// As the user scrolls, the 3D overhead tank rotates smoothly and fills from 22% → 96%
// with animated wave meniscus, rising droplets, and subtle daylight specular lighting.
(function () {
  const canvas = document.getElementById("scroll3d-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let w = 0, h = 0, dpr = 1;
  let smoothScroll = 0;
  let mouseX = 0.5, mouseY = 0.5;
  let t = 0;

  const bubbles = Array.from({ length: 18 }, (_, i) => ({
    angle: (i / 18) * Math.PI * 2,
    rFrac: 0.15 + (i % 5) * 0.15,
    yOff: (i * 0.08) % 1,
    speed: 0.002 + (i % 3) * 0.001,
    size: 1.8 + (i % 3) * 1.1,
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

  function updateScrollCss(scrollY) {
    const r = document.documentElement.style;
    r.setProperty("--hero-parallax", (scrollY * 0.22).toFixed(1));
    r.setProperty("--hero-zoom", Math.min(1, scrollY / 700).toFixed(3));
    r.setProperty("--hero-tilt", (Math.min(1, scrollY / 900) * 4).toFixed(2));
    r.setProperty("--hero-text-shift", (scrollY * -0.10).toFixed(1));

    const story = document.getElementById("story");
    if (story) {
      const b = story.getBoundingClientRect();
      const norm = Math.max(-1, Math.min(1, (b.top + b.height * 0.35 - h * 0.5) / h));
      r.setProperty("--story-rot", (norm * -6).toFixed(2));
      r.setProperty("--story-pitch", (norm * 4).toFixed(2));
      r.setProperty("--story-zoom", Math.max(0, 1 - Math.abs(norm)).toFixed(3));
    }

    const nav = document.getElementById("nav-wrap");
    if (nav) nav.classList.toggle("scrolled", scrollY > 36);
  }

  function drawOverheadTank(cx, cy, radius, height, fillPct, phase) {
    const tiltY = radius * 0.30; // 3D isometric ellipse ratio
    const topY = cy - height / 2;
    const botY = cy + height / 2;
    const waterTopY = botY - height * fillPct;

    ctx.save();

    // Soft daylight floor shadow
    const sh = ctx.createRadialGradient(cx, botY + 18, radius * 0.1, cx, botY + 18, radius * 1.35);
    sh.addColorStop(0, "rgba(11, 34, 51, 0.14)");
    sh.addColorStop(1, "rgba(11, 34, 51, 0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(cx, botY + 18, radius * 1.25, tiltY * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer frosted acrylic/ceramic tank back shell
    ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
    ctx.beginPath();
    ctx.moveTo(cx - radius, topY);
    ctx.lineTo(cx - radius, botY);
    ctx.ellipse(cx, botY, radius, tiltY, 0, Math.PI, 0, true);
    ctx.lineTo(cx + radius, topY);
    ctx.ellipse(cx, topY, radius, tiltY, 0, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();

    // Luminous water column inside tank
    const wGrad = ctx.createLinearGradient(cx - radius, waterTopY, cx + radius, botY);
    wGrad.addColorStop(0, "rgba(14, 165, 233, 0.62)");
    wGrad.addColorStop(0.5, "rgba(6, 182, 212, 0.48)");
    wGrad.addColorStop(1, "rgba(2, 132, 199, 0.72)");
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.moveTo(cx - radius + 2, waterTopY);
    ctx.lineTo(cx - radius + 2, botY);
    ctx.ellipse(cx, botY, radius - 2, tiltY - 1, 0, Math.PI, 0, true);
    ctx.lineTo(cx + radius - 2, waterTopY);
    ctx.closePath();
    ctx.fill();

    // Rising bubbles inside the water column
    for (const b of bubbles) {
      b.yOff = (b.yOff + b.speed) % 1;
      const by = botY - b.yOff * (height * fillPct - 10);
      const bx = cx + Math.cos(b.angle + phase * 0.6) * (radius * b.rFrac);
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.arc(bx, by, b.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated water meniscus top surface
    const mGrad = ctx.createLinearGradient(cx - radius, waterTopY - tiltY, cx + radius, waterTopY + tiltY);
    mGrad.addColorStop(0, "rgba(224, 242, 254, 0.92)");
    mGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.78)");
    mGrad.addColorStop(1, "rgba(14, 165, 233, 0.85)");
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.ellipse(cx, waterTopY + Math.sin(phase * 2) * 1.6, radius - 2, tiltY - 1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Subtle concentric wave ring on water surface
    const ripScale = 0.25 + ((phase * 0.35) % 0.65);
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.75 * (1 - ripScale)).toFixed(2)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, waterTopY, radius * ripScale, tiltY * ripScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Tank ribs & crisp glass highlights
    ctx.strokeStyle = "rgba(11, 34, 51, 0.16)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - radius, topY);
    ctx.lineTo(cx - radius, botY);
    ctx.moveTo(cx + radius, topY);
    ctx.lineTo(cx + radius, botY);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, botY, radius, tiltY, 0, 0, Math.PI);
    ctx.stroke();

    // Subtle horizontal level ticks on the side of the tank
    for (let k = 1; k <= 3; k++) {
      const ty = botY - height * (k / 4);
      ctx.strokeStyle = "rgba(11, 34, 51, 0.10)";
      ctx.beginPath();
      ctx.ellipse(cx, ty, radius, tiltY, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    // Specular vertical sheen
    const spec = ctx.createLinearGradient(cx - radius * 0.72, topY, cx - radius * 0.32, topY);
    spec.addColorStop(0, "rgba(255, 255, 255, 0)");
    spec.addColorStop(0.5, "rgba(255, 255, 255, 0.45)");
    spec.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = spec;
    ctx.fillRect(cx - radius * 0.72, topY, radius * 0.4, height);

    // Top dome rim
    ctx.strokeStyle = "rgba(11, 34, 51, 0.22)";
    ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, topY, radius, tiltY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Minimalist white cap on top of tank
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(2, 132, 199, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, topY - 4, radius * 0.28, tiltY * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Percentage indicator inside pill directly synced with scroll
    const pctText = `${Math.round(fillPct * 100)}%`;
    const pillEl = document.getElementById("tank-scroll-pct");
    if (pillEl) pillEl.textContent = pctText;

    ctx.restore();
  }

  function render() {
    t += 0.018;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    smoothScroll += (window.scrollY - smoothScroll) * 0.09;
    const progress = Math.max(0, Math.min(1, smoothScroll / maxScroll));

    updateScrollCss(smoothScroll);

    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      if (w >= 960) {
        // Only show floating 3D overhead tank gently in right-hand breathing space (never obscures cards)
        const fillPct = 0.22 + progress * 0.74;
        const opacity = progress < 0.06 ? 0.85 : progress > 0.72 ? Math.max(0.18, 1 - (progress - 0.72) * 3) : 0.48;
        ctx.save();
        ctx.globalAlpha = opacity;
        const cx = w * 0.87 + (mouseX - 0.5) * 20;
        const cy = h * 0.50 + Math.sin(t * 0.8) * 6 + (mouseY - 0.5) * 14;
        const r = Math.min(96, Math.max(66, w * 0.068));
        drawOverheadTank(cx, cy, r, r * 2.15, fillPct, t);
        ctx.restore();
      }
    }

    requestAnimationFrame(render);
  }

  const revealObs = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) e.target.classList.add("in");
    },
    { threshold: 0.1 }
  );
  document.querySelectorAll("[data-reveal]").forEach((el) => revealObs.observe(el));

  window.bindCardTilt = function () {
    document.querySelectorAll(".product-card").forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = "1";
      card.addEventListener("mousemove", (e) => {
        const b = card.getBoundingClientRect();
        const x = (e.clientX - b.left) / b.width - 0.5;
        const y = (e.clientY - b.top) / b.height - 0.5;
        card.style.transform = `perspective(1000px) rotateY(${(x * 8).toFixed(2)}deg) rotateX(${(-y * 7).toFixed(2)}deg) translateY(-5px)`;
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
  window.bindCardTilt();
  requestAnimationFrame(render);
})();
