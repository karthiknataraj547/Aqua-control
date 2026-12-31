// ==========================================================================
// Reusable Interactive 3D Product Studio Viewer (AquaControl Editions)
// Renders finish-reactive 3D architectural models for:
//   - home   (pearl/silver/slate rounded controller + subtle luminous ring)
//   - villa  (wall controller + domed weatherproof rooftop cap pair)
//   - estate (3-piece multi-tank suite on stepped plinths)
//   - care   (open keepsake care box + dual caps + glass sampling vessel)
// Zero external CDNs; crisp HiDPI 60fps pointer-drag 360° rotation.
// ==========================================================================
window.createAqua3DViewer = function (canvas, initialOpts = {}) {
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");
  const state = {
    edition: initialOpts.edition || "home",
    finish: initialOpts.finish || "Pearl White",
    autoRotate: initialOpts.autoRotate !== false,
    haloActive: initialOpts.haloActive !== false,
    yaw: 0.52,
    pitch: 0.34,
    dragging: false,
    lastX: 0,
    lastY: 0,
    time: 0,
    w: 0,
    h: 0,
    dpr: 1,
    destroyed: false,
  };

  function paletteFor(finish) {
    const f = String(finish || "").toLowerCase();
    if (f.includes("slate") || f.includes("ocean") || f.includes("obsidian") || f.includes("noir")) {
      return { body: "#263847", top: "#384e60", side: "#182530", rim: "#8fa8ba", accent: "#38bdf8", glow: "rgba(56,189,248,0.85)" };
    }
    if (f.includes("silver") || f.includes("titanium") || f.includes("glacier")) {
      return { body: "#cbd5e1", top: "#e2e8f0", side: "#94a3b8", rim: "#f8fafc", accent: "#0ea5e9", glow: "rgba(14,165,233,0.8)" };
    }
    if (f.includes("champagne") || f.includes("amber")) {
      return { body: "#e6dfd5", top: "#f3eee7", side: "#c4b9aa", rim: "#ffffff", accent: "#0284c7", glow: "rgba(14,165,233,0.85)" };
    }
    return { body: "#f1f5f9", top: "#ffffff", side: "#d7e0ea", rim: "#ffffff", accent: "#0284c7", glow: "rgba(14,165,233,0.9)" };
  }

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.w = Math.max(240, r.width);
    state.h = Math.max(240, r.height);
    canvas.width = state.w * state.dpr;
    canvas.height = state.h * state.dpr;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function proj(x, y, z) {
    const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
    const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    const s = Math.min(state.w, state.h) / 310;
    const p = 640 / (640 + z2 * 0.7);
    return { x: state.w * 0.5 + x1 * s * p, y: state.h * 0.54 - y2 * s * p, z: z2, s: s * p };
  }

  function poly(pts, fill, stroke, lw = 1) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function box(x0, y0, z0, x1, y1, z1, pal, stroke = "rgba(15,23,42,0.08)") {
    const v = {
      a: proj(x0, y0, z0), b: proj(x1, y0, z0), c: proj(x1, y0, z1), d: proj(x0, y0, z1),
      e: proj(x0, y1, z0), f: proj(x1, y1, z0), g: proj(x1, y1, z1), h: proj(x0, y1, z1),
    };
    const faces = [
      { pts: [v.e, v.f, v.g, v.h], col: pal.top },
      { pts: [v.a, v.b, v.f, v.e], col: pal.body },
      { pts: [v.d, v.c, v.g, v.h], col: pal.side },
      { pts: [v.b, v.c, v.g, v.f], col: pal.side },
      { pts: [v.a, v.d, v.h, v.e], col: pal.body },
    ];
    faces.sort((u, w2) => w2.pts.reduce((s, q) => s + q.z, 0) - u.pts.reduce((s, q) => s + q.z, 0));
    for (const f of faces) poly(f.pts, f.col, stroke, 0.9);
  }

  function cylinder(cx, y0, cz, r, h, pal, capDome = false) {
    const segs = 36;
    const ring = (y, rad = r) =>
      Array.from({ length: segs }, (_, i) => {
        const a = (i / segs) * Math.PI * 2;
        return proj(cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad);
      });
    const bot = ring(y0);
    const top = ring(y0 + h);
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const a = (i / segs) * Math.PI * 2;
      const lit = Math.cos(a - state.yaw + 0.9);
      const col = lit > 0.25 ? pal.top : lit > -0.25 ? pal.body : pal.side;
      poly([bot[i], bot[n], top[n], top[i]], col, null);
    }
    poly(top, capDome ? pal.top : pal.body, pal.rim, 1.1);
    if (capDome) {
      poly(ring(y0 + h + 8, r * 0.68), pal.top, pal.rim, 0.9);
      poly(ring(y0 + h + 13, r * 0.34), "#ffffff", "rgba(2,132,199,0.28)", 0.8);
    }
    poly(bot, null, "rgba(15,23,42,0.12)", 1);
  }

  function statusRing(cx, cy, cz, r, pal, axis = "z") {
    const pulse = state.haloActive ? 0.72 + Math.sin(state.time * 3.2) * 0.28 : 0.22;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push(
        axis === "y"
          ? proj(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r)
          : proj(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz)
      );
    }
    ctx.save();
    if (state.haloActive) {
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 16;
    }
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  }

  function drawGroundShadow(radius = 88) {
    const c = proj(0, -58, 0);
    const g = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, radius * c.s * 1.4);
    g.addColorStop(0, "rgba(10, 20, 28, 0.16)");
    g.addColorStop(0.65, "rgba(10, 20, 28, 0.05)");
    g.addColorStop(1, "rgba(10, 20, 28, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, radius * c.s * 1.4, radius * c.s * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function render() {
    if (state.destroyed) return;
    state.time += 0.016;
    if (state.autoRotate && !state.dragging) state.yaw += 0.0065;

    ctx.clearRect(0, 0, state.w, state.h);
    const pal = paletteFor(state.finish);
    const ed = state.edition.toLowerCase();

    // Soft studio radial lighting
    const bg = ctx.createRadialGradient(state.w * 0.5, state.h * 0.36, 12, state.w * 0.5, state.h * 0.5, Math.max(state.w, state.h) * 0.65);
    bg.addColorStop(0, "#ffffff");
    bg.addColorStop(1, "#eef2f5");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, state.w, state.h);

    if (ed.includes("care")) {
      drawGroundShadow(92);
      // Open minimalist keepsake presentation box
      box(-64, -52, -46, 64, -22, 46, { top: "#e2e8f0", body: pal.body, side: pal.side });
      box(-60, -22, -42, 60, -18, 42, { top: "#f8fafc", body: pal.top, side: pal.side });
      // Two sealed brushed caps inside
      cylinder(-28, -18, -6, 15, 22, { body: "#cbd5e1", top: "#f8fafc", side: "#94a3b8", rim: "#fff" }, true);
      cylinder(10, -18, -14, 15, 22, { body: "#cbd5e1", top: "#f8fafc", side: "#94a3b8", rim: "#fff" }, true);
      // Optical glass sampling vessel
      cylinder(36, -18, 18, 10, 46, { body: "rgba(186,230,253,0.55)", top: "rgba(224,242,254,0.85)", side: "rgba(56,189,248,0.45)", rim: "#ffffff" }, false);
    } else if (ed.includes("estate")) {
      drawGroundShadow(115);
      // Architectural plinths
      box(-96, -58, -56, 96, -42, 56, { top: "#f8fafc", body: "#e2e8f0", side: "#cbd5e1" });
      // Two rooftop tank units + central controller hub
      cylinder(-48, -42, -8, 25, 76, pal, true);
      statusRing(-48, 36, -8, 16, pal, "y");
      cylinder(48, -42, -16, 25, 62, pal, true);
      statusRing(48, 22, -16, 16, pal, "y");
      box(-22, -42, 16, 22, 16, 36, pal);
      statusRing(0, -12, 37, 13, pal, "z");
    } else if (ed.includes("villa")) {
      drawGroundShadow(100);
      // Circular wall controller + sealed domed rooftop cap pair
      cylinder(-38, -28, 0, 40, 22, pal, false);
      statusRing(-38, -5, 0, 25, pal, "y");
      // Domed rooftop tank sensor cap
      cylinder(46, -42, 6, 30, 32, { body: "#cbd5e1", top: "#f1f5f9", side: "#94a3b8", rim: "#ffffff", accent: pal.accent, glow: pal.glow }, true);
      statusRing(46, -9, 6, 20, pal, "y");
    } else {
      // AquaControl Home: signature sculpted rounded controller
      drawGroundShadow(82);
      box(-46, -48, -14, 46, 52, 14, pal);
      box(-40, -42, 14, 40, 46, 17, { top: pal.rim, body: pal.top, side: pal.body });
      // Subtle recessed status dial ring
      statusRing(0, 6, 18, 22, pal, "z");
      // Micro bezel indicator dot
      const dot = proj(0, -24, 18);
      ctx.fillStyle = state.haloActive ? pal.accent : "#94a3b8";
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 2.8 * dot.s, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(render);
  }

  canvas.addEventListener("pointerdown", (e) => {
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!state.dragging) return;
    state.yaw += (e.clientX - state.lastX) * 0.011;
    state.pitch = Math.max(0.08, Math.min(0.85, state.pitch + (e.clientY - state.lastY) * 0.008));
    state.lastX = e.clientX;
    state.lastY = e.clientY;
  });
  const end = () => { state.dragging = false; };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  window.addEventListener("resize", resize);

  resize();
  requestAnimationFrame(render);

  return {
    setEdition(ed) { state.edition = ed; },
    setFinish(f) { state.finish = f; },
    setAutoRotate(v) { state.autoRotate = !!v; },
    setHalo(v) { state.haloActive = !!v; },
    reset() { state.yaw = 0.52; state.pitch = 0.34; },
    destroy() { state.destroyed = true; window.removeEventListener("resize", resize); },
  };
};
