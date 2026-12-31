// ==========================================================================
// Spatial 3D Architectural Cutaway — How AquaControl Works
// Interactive true-3D isometric projection (mouse/touch orbit + scroll &
// click-synced 4-stage choreography). Zero external CDNs, 60fps Canvas.
// Consumer-friendly only — zero hardware/electronics jargon.
// ==========================================================================
(function () {
  const navWrap = document.getElementById("nav-wrap");
  const oceanBand = document.querySelector(".ocean-band");
  const stageCanvas = document.getElementById("spatial-tank-canvas");
  const ctx = stageCanvas ? stageCanvas.getContext("2d") : null;
  const readoutEl = document.getElementById("stage-readout");
  const stageLabelEl = document.getElementById("stage-label");

  const STAGES = [
    {
      id: 0,
      code: "01",
      title: "Low level detected",
      readout: "Overhead Tank · 22%",
      targetLevel: 0.22,
      sourceLevel: 0.85,
      flowing: false,
      halo: "rgba(56, 189, 248, 0.9)",
      yawOffset: -0.22,
    },
    {
      id: 1,
      code: "02",
      title: "Quiet automatic refill",
      readout: "Refilling · Rising to full",
      targetLevel: 0.72,
      sourceLevel: 0.74,
      flowing: true,
      halo: "rgba(14, 165, 233, 1.0)",
      yawOffset: 0.14,
    },
    {
      id: 2,
      code: "03",
      title: "Full — clean auto-stop",
      readout: "Overhead Tank · 96% · Stopped",
      targetLevel: 0.96,
      sourceLevel: 0.65,
      flowing: false,
      halo: "rgba(52, 211, 153, 0.95)",
      yawOffset: 0.34,
    },
    {
      id: 3,
      code: "04",
      title: "Dry-run motor safeguard",
      readout: "Source Low · Pump Protected",
      targetLevel: 0.42,
      sourceLevel: 0.10,
      flowing: false,
      halo: "rgba(251, 191, 36, 0.95)",
      yawOffset: -0.30,
    },
  ];

  let activeStage = 1;
  let userLockedStage = false;
  let tankLevel = 0.72;
  let sourceLevel = 0.74;
  let yaw = 0.62;
  let pitch = 0.44;
  let targetYaw = 0.62;
  let dragYaw = 0;
  let dragging = false;
  let lastX = 0;
  let flowOffset = 0;
  let time = 0;
  let w = 0, h = 0, dpr = 1;

  function resize() {
    if (!stageCanvas) return;
    const rect = stageCanvas.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(300, rect.width);
    h = Math.max(360, rect.height);
    stageCanvas.width = w * dpr;
    stageCanvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // 3D rotation + gentle perspective projection around origin
  function project(x, y, z) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    // Rotate around Y
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    // Rotate around X
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    const scale = Math.min(w, h) / 420;
    const persp = 680 / (680 + z2 * 0.65);
    return {
      x: w * 0.5 + x1 * scale * persp,
      y: h * 0.56 - y2 * scale * persp,
      z: z2,
      s: scale * persp,
    };
  }

  function drawPoly(pts, fill, stroke, lw = 1) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function drawBox(x0, y0, z0, x1, y1, z1, colors) {
    const p = {
      a: project(x0, y0, z0), b: project(x1, y0, z0),
      c: project(x1, y0, z1), d: project(x0, y0, z1),
      e: project(x0, y1, z0), f: project(x1, y1, z0),
      g: project(x1, y1, z1), h: project(x0, y1, z1),
    };
    const faces = [
      { pts: [p.e, p.f, p.g, p.h], col: colors.top },
      { pts: [p.a, p.b, p.f, p.e], col: colors.front },
      { pts: [p.d, p.c, p.g, p.h], col: colors.back || colors.front },
      { pts: [p.b, p.c, p.g, p.f], col: colors.side },
      { pts: [p.a, p.d, p.h, p.e], col: colors.sideAlt || colors.side },
    ];
    faces.sort((u, v) => {
      const zu = u.pts.reduce((s, q) => s + q.z, 0) / 4;
      const zv = v.pts.reduce((s, q) => s + q.z, 0) / 4;
      return zv - zu;
    });
    for (const f of faces) {
      drawPoly(f.pts, f.col, "rgba(255,255,255,0.10)", 1);
    }
  }

  // Draws a 3D translucent cylinder with water level inside
  function drawCylinderWater(cx, yBot, cz, r, cylH, fill, opts) {
    const segs = 40;
    const ringPts = (y, rad = r) => {
      const arr = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        arr.push(project(cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad));
      }
      return arr;
    };

    const yTop = yBot + cylH;
    const yWater = yBot + Math.max(0.02, Math.min(0.98, fill)) * cylH;

    // Back shell silhouette
    const bot = ringPts(yBot);
    const top = ringPts(yTop);
    const water = ringPts(yWater);

    // Subtle caustic halo on floor directly under tank
    const glowCenter = project(cx, yBot - 2, cz);
    const gr = ctx.createRadialGradient(glowCenter.x, glowCenter.y, 4, glowCenter.x, glowCenter.y, r * glowCenter.s * 1.65);
    gr.addColorStop(0, opts.caustic);
    gr.addColorStop(1, "rgba(6,24,36,0)");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.ellipse(glowCenter.x, glowCenter.y, r * glowCenter.s * 1.65, r * glowCenter.s * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base shadow disc
    drawPoly(bot, "rgba(2, 14, 22, 0.55)", "rgba(255,255,255,0.14)", 1);

    // Outer glass shell strips sorted back-to-front
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const zAvg = (bot[i].z + bot[n].z) * 0.5;
      if (zAvg < 0) continue; // back half
      drawPoly([bot[i], bot[n], top[n], top[i]], "rgba(200, 232, 248, 0.08)", null);
    }

    // Water column walls
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const ang = (i / segs) * Math.PI * 2;
      const shade = 0.42 + Math.max(0, Math.cos(ang - yaw + 0.8)) * 0.34;
      const col = opts.isLowWarn
        ? `rgba(251, 191, 36, ${(shade * 0.65).toFixed(2)})`
        : `rgba(14, 165, 233, ${(shade * 0.72).toFixed(2)})`;
      drawPoly([bot[i], bot[n], water[n], water[i]], col, null);
    }

    // Animated water meniscus top surface
    const waveWater = ringPts(yWater + Math.sin(time * 2.4) * 1.4, r - 1.5);
    const wc = project(cx, yWater, cz);
    const mGrad = ctx.createRadialGradient(wc.x - r * 0.25, wc.y - 6, 4, wc.x, wc.y, r * wc.s * 1.2);
    if (opts.isLowWarn) {
      mGrad.addColorStop(0, "rgba(254, 243, 199, 0.9)");
      mGrad.addColorStop(1, "rgba(245, 158, 11, 0.65)");
    } else {
      mGrad.addColorStop(0, "rgba(224, 242, 254, 0.92)");
      mGrad.addColorStop(0.55, "rgba(56, 189, 248, 0.76)");
      mGrad.addColorStop(1, "rgba(2, 132, 199, 0.72)");
    }
    drawPoly(waveWater, mGrad, "rgba(255,255,255,0.7)", 1.1);

    // Expanding surface ripple when actively refilling
    if (opts.flowing) {
      const rp = (time * 0.55) % 1;
      const ripplePts = ringPts(yWater + 1.5, Math.max(4, r * rp * 0.88));
      drawPoly(ripplePts, null, `rgba(255,255,255,${(0.75 * (1 - rp)).toFixed(2)})`, 1.4);
    }

    // Front glass walls + vertical specular edge
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const zAvg = (bot[i].z + bot[n].z) * 0.5;
      if (zAvg >= 0) continue;
      drawPoly([bot[i], bot[n], top[n], top[i]], "rgba(226, 244, 255, 0.08)", null);
    }

    // Precision metallic rims (bottom, mid measurement ring, top)
    drawPoly(bot, null, "rgba(255,255,255,0.34)", 1.4);
    drawPoly(ringPts(yBot + cylH * 0.5), null, "rgba(255,255,255,0.12)", 1);
    drawPoly(top, "rgba(255,255,255,0.06)", "rgba(255,255,255,0.48)", 1.5);

    // Clean top sensor cap sitting centered on overhead tank lid
    if (opts.showCap) {
      const capBot = ringPts(yTop + 1, 14);
      const capTop = ringPts(yTop + 8, 12);
      drawPoly(capBot, "rgba(226,232,240,0.92)", "rgba(255,255,255,0.7)", 1);
      drawPoly(capTop, "#f8fafc", "rgba(2,132,199,0.5)", 1.1);
      const led = project(cx, yTop + 9, cz);
      ctx.fillStyle = opts.haloColor;
      ctx.beginPath();
      ctx.arc(led.x, led.y, 3.2 * led.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPipePath(nodes, flowing) {
    const pts = nodes.map((n) => project(n[0], n[1], n[2]));
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Outer casing pipe
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.38)";
    ctx.lineWidth = 9;
    ctx.stroke();

    // Inner channel
    ctx.strokeStyle = flowing ? "rgba(14, 165, 233, 0.45)" : "rgba(15, 23, 42, 0.45)";
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Animated flowing water pulse dashes when refilling
    if (flowing) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = "rgba(224, 242, 254, 0.96)";
      ctx.lineWidth = 3.2;
      ctx.setLineDash([10, 14]);
      ctx.lineDashOffset = -flowOffset;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawLabel(x, y, z, text, sub) {
    const p = project(x, y, z);
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "600 10.5px Inter, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillText(text, p.x + 8, p.y + 3);
    if (sub) {
      ctx.font = "400 9.5px Inter, sans-serif";
      ctx.fillStyle = "rgba(148, 197, 230, 0.85)";
      ctx.fillText(sub, p.x + 8, p.y + 15);
    }
    ctx.restore();
  }

  function render() {
    time += 0.016;
    const st = STAGES[activeStage];

    // Smoothly interpolate water levels & camera angle
    if (st.flowing) {
      // Gentle continuous cycle while showcasing "Auto Refill"
      const waveTarget = 0.35 + ((Math.sin(time * 0.55) + 1) * 0.28);
      tankLevel += (waveTarget - tankLevel) * 0.05;
      flowOffset += 1.65;
    } else {
      tankLevel += (st.targetLevel - tankLevel) * 0.04;
    }
    sourceLevel += (st.sourceLevel - sourceLevel) * 0.045;
    yaw += (targetYaw + st.yawOffset + dragYaw - yaw) * 0.06;

    if (readoutEl) {
      readoutEl.textContent = st.flowing
        ? `Refilling · ${Math.round(tankLevel * 100)}%`
        : st.readout;
    }
    if (stageLabelEl) stageLabelEl.textContent = `${st.code} · ${st.title}`;

    if (ctx && w && h) {
      ctx.clearRect(0, 0, w, h);

      // Subtle architectural backdrop radial light
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.6);
      bg.addColorStop(0, "rgba(14, 165, 233, 0.16)");
      bg.addColorStop(0.55, "rgba(12, 38, 54, 0.06)");
      bg.addColorStop(1, "rgba(6, 24, 36, 0)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle isometric reference grid base
      for (let g = -120; g <= 120; g += 40) {
        const a = project(g, -96, -120), b = project(g, -96, 120);
        const c = project(-120, -96, g), d = project(120, -96, g);
        ctx.strokeStyle = "rgba(125, 211, 252, 0.06)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
      }

      // 1. Minimalist residence architectural plinth (lower floor + roof deck)
      drawBox(-110, -96, -86, 110, -82, 86, {
        top: "rgba(30, 58, 78, 0.85)",
        front: "rgba(12, 30, 44, 0.92)",
        side: "rgba(18, 42, 58, 0.92)",
      });

      // Lower ground source reserve tank (shows dry-run protection!)
      drawCylinderWater(-56, -82, 34, 32, 46, sourceLevel, {
        caustic: st.id === 3 ? "rgba(251, 191, 36, 0.22)" : "rgba(14, 165, 233, 0.22)",
        isLowWarn: st.id === 3,
        flowing: false,
        showCap: false,
        haloColor: st.halo,
      });

      // Minimalist villa side structural column supporting rooftop slab
      drawBox(32, -82, -62, 92, 8, 22, {
        top: "rgba(44, 72, 92, 0.9)",
        front: "rgba(16, 36, 52, 0.92)",
        side: "rgba(22, 46, 66, 0.92)",
      });

      // Compact Ground Pump Unit
      drawBox(-2, -82, 22, 26, -62, 46, {
        top: "rgba(226, 232, 240, 0.85)",
        front: "rgba(148, 163, 184, 0.78)",
        side: "rgba(100, 116, 139, 0.78)",
      });

      // Wall-mounted AquaControl Controller unit (with glowing status halo ring)
      drawBox(30, -34, -22, 36, -6, 6, {
        top: "#f8fafc",
        front: "#e2e8f0",
        side: "#cbd5e1",
      });
      const ctrlLed = project(29, -20, -8);
      ctx.save();
      ctx.shadowColor = st.halo;
      ctx.shadowBlur = 14 + Math.sin(time * 4) * 4;
      ctx.fillStyle = st.halo;
      ctx.beginPath();
      ctx.arc(ctrlLed.x, ctrlLed.y, 4.2 * ctrlLed.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Supply water pipe connecting Ground Reserve → Pump → Rooftop Tank Inlet
      drawPipePath(
        [
          [-26, -70, 34],
          [12, -70, 34],
          [12, 128, 34],
          [12, 128, -22],
          [42, 128, -22],
        ],
        st.flowing
      );

      // Rooftop Slab
      drawBox(-6, 8, -74, 102, 18, 34, {
        top: "rgba(56, 84, 104, 0.92)",
        front: "rgba(18, 40, 56, 0.95)",
        side: "rgba(26, 54, 74, 0.95)",
      });

      // 2. Hero Overhead Tank on Rooftop
      drawCylinderWater(56, 18, -22, 38, 104, tankLevel, {
        caustic: st.id === 2 ? "rgba(52, 211, 153, 0.22)" : "rgba(56, 189, 248, 0.28)",
        isLowWarn: false,
        flowing: st.flowing,
        showCap: true,
        haloColor: st.halo,
      });

      // Clean architectural callout pins
      drawLabel(56, 134, -22, "Overhead Tank", `${Math.round(tankLevel * 100)}% full`);
      drawLabel(36, -20, -24, "Controller", st.id === 3 ? "Motor safe" : st.flowing ? "Refilling" : "Standby");
      drawLabel(-56, -30, 34, "Source Reserve", st.id === 3 ? "Low water" : "Available");
    }

    requestAnimationFrame(render);
  }

  window.setSpatialStage = function (idx, manual = true) {
    activeStage = Math.max(0, Math.min(STAGES.length - 1, idx));
    if (manual) userLockedStage = true;
    document.querySelectorAll(".ocean-row").forEach((el, i) => {
      el.classList.toggle("active", i === activeStage);
    });
  };

  function onScroll() {
    const sy = window.scrollY;
    document.documentElement.style.setProperty("--hero-progress", Math.min(1, sy / 900).toFixed(3));
    if (navWrap) navWrap.classList.toggle("scrolled", sy > 24);

    if (oceanBand && !userLockedStage) {
      const r = oceanBand.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (window.innerHeight * 0.65 - r.top) / (r.height * 0.85)));
      const autoIdx = Math.min(STAGES.length - 1, Math.floor(p * STAGES.length));
      if (r.top < window.innerHeight && r.bottom > 0 && autoIdx !== activeStage) {
        window.setSpatialStage(autoIdx, false);
      }
    }
  }

  // Smooth interactive 3D orbit drag
  if (stageCanvas) {
    stageCanvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      stageCanvas.setPointerCapture(e.pointerId);
    });
    stageCanvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      dragYaw = Math.max(-0.85, Math.min(0.85, dragYaw + dx * 0.008));
    });
    const endDrag = () => { dragging = false; };
    stageCanvas.addEventListener("pointerup", endDrag);
    stageCanvas.addEventListener("pointercancel", endDrag);
  }

  const obs = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) e.target.classList.add("in");
    },
    { threshold: 0.08 }
  );
  document.querySelectorAll("[data-reveal]").forEach((el) => obs.observe(el));

  window.addEventListener("resize", resize);
  window.addEventListener("scroll", onScroll, { passive: true });
  resize();
  window.setSpatialStage(1, false);
  onScroll();
  requestAnimationFrame(render);
})();
