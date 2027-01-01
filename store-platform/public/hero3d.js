// ==========================================================================
// AquaControl Hero — Three.js 3D Scroll-Motion Layer
// Architectural water-level glass vessel + brushed controller ring +
// animated ripple surface + subtle rising micro-droplets.
// Adapts seamlessly to Image, Video, or Pure 3D Hero background modes.
// ==========================================================================
(function () {
  const hero = document.getElementById("top");
  const canvas = document.getElementById("hero-3d-canvas");
  if (!hero || !canvas) return;

  const prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const cfg = {
    enabled: true,
    mediaType: "image", // image | video | 3d
    intensity: "balanced", // subtle | balanced | expressive
    accent: "#38bdf8",
    ocean: "#061824",
  };

  let renderer = null;
  let scene = null;
  let camera = null;
  let group = null;
  let waterGeo = null;
  let waterBase = null;
  let tankGroup = null;
  let haloRing = null;
  let outerRing = null;
  let particles = null;
  let particleSpeeds = null;
  let matAccent = null;
  let matGlow = null;
  let matTankWater = null;
  let matGlass = null;
  let inView = true;
  let destroyed = false;
  let scrollP = 0;
  let targetMX = 0;
  let targetMY = 0;
  let curMX = 0;
  let curMY = 0;
  let animId = 0;
  let clockStart = performance.now();

  function intensityFactor() {
    if (cfg.intensity === "subtle") return 0.55;
    if (cfg.intensity === "expressive") return 1.45;
    return 1.0;
  }

  function hexColor(v, fallback) {
    try {
      return new window.THREE.Color(v || fallback);
    } catch {
      return new window.THREE.Color(fallback);
    }
  }

  function applyVisualMode() {
    if (!canvas) return;
    const active = cfg.enabled && !destroyed;
    canvas.style.display = active ? "block" : "none";
    canvas.style.opacity =
      cfg.mediaType === "3d" ? "1" : cfg.mediaType === "video" ? "0.68" : "0.78";
    if (!scene) return;
    scene.background = cfg.mediaType === "3d" ? hexColor(cfg.ocean, "#061824") : null;
    if (matAccent) matAccent.color.copy(hexColor(cfg.accent, "#38bdf8"));
    if (matGlow) matGlow.color.copy(hexColor(cfg.accent, "#38bdf8"));
    if (matTankWater) {
      matTankWater.opacity = cfg.mediaType === "3d" ? 0.58 : 0.28;
    }
    if (matGlass) {
      matGlass.opacity = cfg.mediaType === "3d" ? 0.22 : 0.14;
    }
  }

  function buildScene() {
    if (typeof window.THREE === "undefined") return false;
    const THREE = window.THREE;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.55, 8.2);

    // Refined studio lighting
    const ambient = new THREE.AmbientLight(0xdbeafe, 1.05);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.75);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-6, 3, -4);
    scene.add(rimLight);

    const underGlow = new THREE.PointLight(0x0ea5e9, 1.4, 16);
    underGlow.position.set(2.4, -2.1, 1.5);
    scene.add(underGlow);

    group = new THREE.Group();
    group.position.set(2.35, -0.1, 0);
    scene.add(group);

    // 1. Sculpted Architectural Overhead Tank (Translucent Glass Cylinder)
    tankGroup = new THREE.Group();
    group.add(tankGroup);

    matGlass = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.16,
      roughness: 0.12,
      metalness: 0.15,
      depthWrite: false,
    });
    const tankShell = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.42, 2.7, 48, 1, true),
      matGlass
    );
    tankGroup.add(tankShell);

    // Precision metallic rims (top, mid gauge, bottom)
    const matRim = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.85,
      transparent: true,
      opacity: 0.65,
    });
    [1.35, 0.0, -1.35].forEach((y, idx) => {
      const rMesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.42, idx === 1 ? 0.012 : 0.026, 16, 64),
        matRim
      );
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.y = y;
      tankGroup.add(rMesh);
    });

    // Translucent water column inside the tank
    matTankWater = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.34,
      roughness: 0.18,
      metalness: 0.08,
      depthWrite: false,
    });
    const waterCol = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.36, 1.72, 48, 1, true),
      matTankWater
    );
    waterCol.position.y = -0.46;
    tankGroup.add(waterCol);

    // Animated vertex-displaced water meniscus disc
    waterGeo = new THREE.CircleGeometry(1.36, 48);
    waterGeo.rotateX(-Math.PI / 2);
    const pos = waterGeo.attributes.position;
    waterBase = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) waterBase[i] = pos.getY(i);
    const meniscus = new THREE.Mesh(
      waterGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x0369a1,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    meniscus.position.y = 0.4;
    tankGroup.add(meniscus);

    // 2. Clean Smart Top Cap + Luminous Controller Ring
    const capMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.52, 0.2, 36),
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.22,
        metalness: 0.25,
      })
    );
    capMesh.position.y = 1.46;
    tankGroup.add(capMesh);

    matAccent = new THREE.MeshBasicMaterial({
      color: hexColor(cfg.accent, "#38bdf8"),
      transparent: true,
      opacity: 0.9,
    });
    haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.016, 14, 96), matAccent);
    haloRing.rotation.x = Math.PI * 0.42;
    haloRing.rotation.y = 0.18;
    group.add(haloRing);

    matGlow = new THREE.MeshBasicMaterial({
      color: hexColor(cfg.accent, "#38bdf8"),
      transparent: true,
      opacity: 0.28,
    });
    outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.01, 12, 112), matGlow);
    outerRing.rotation.x = Math.PI * 0.54;
    outerRing.rotation.z = -0.2;
    group.add(outerRing);

    // 3. Minimalist rising micro-droplet field
    const pCount = 72;
    const pPos = new Float32Array(pCount * 3);
    particleSpeeds = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 10.5;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 5.8;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
      particleSpeeds[i] = 0.14 + Math.random() * 0.28;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.055,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    resize();
    applyVisualMode();
    return true;
  }

  function resize() {
    if (!renderer || !camera) return;
    const r = hero.getBoundingClientRect();
    const w = Math.max(320, r.width);
    const h = Math.max(320, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    // Responsive positioning: shift tank right on desktop, centered softly on mobile
    if (group) {
      if (w < 900) {
        group.position.set(0.0, 0.35, -0.8);
        group.scale.setScalar(0.72);
      } else {
        const isCenter = document.getElementById("hero-content")?.classList.contains("hero-align-center");
        group.position.set(isCenter ? 0 : 2.35, -0.05, isCenter ? -1.4 : 0);
        group.scale.setScalar(isCenter ? 0.92 : 1.0);
      }
    }
  }

  function onScroll() {
    const r = hero.getBoundingClientRect();
    const total = Math.max(1, r.height);
    scrollP = Math.max(0, Math.min(1, -r.top / total));
    inView = r.bottom > -40 && r.top < window.innerHeight + 40;
  }

  function onPointerMove(e) {
    if (prefersReduced) return;
    const r = hero.getBoundingClientRect();
    targetMX = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    targetMY = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
  }

  function animate(now) {
    if (destroyed) return;
    animId = requestAnimationFrame(animate);
    if (!renderer || !scene || !camera || !cfg.enabled || !inView) return;

    const t = (now - clockStart) * 0.001;
    const k = intensityFactor();

    curMX += (targetMX - curMX) * 0.045;
    curMY += (targetMY - curMY) * 0.045;

    // Scroll-linked 3D motion: smooth camera dolly + arc + tank lift
    if (!prefersReduced) {
      camera.position.z = 8.2 - scrollP * 1.45 * k;
      camera.position.y = 0.55 + scrollP * 0.85 * k - curMY * 0.25 * k;
      camera.position.x = scrollP * 0.55 * k + curMX * 0.35 * k;
      camera.lookAt(group ? group.position.x * 0.35 : 0, 0.05 + scrollP * 0.2, 0);

      tankGroup.rotation.y = t * 0.16 + scrollP * 1.6 * k + curMX * 0.2;
      tankGroup.position.y = Math.sin(t * 0.9) * 0.09 + scrollP * 0.55 * k;
      tankGroup.rotation.x = scrollP * 0.16 * k + curMY * 0.06;

      haloRing.rotation.z = t * 0.22 + scrollP * 1.2 * k;
      haloRing.rotation.x = Math.PI * 0.42 + Math.sin(t * 0.5) * 0.06 - scrollP * 0.22 * k;
      outerRing.rotation.z = -t * 0.12 - scrollP * 0.8 * k;

      // Animated water surface ripple vertices
      if (waterGeo && waterBase) {
        const pos = waterGeo.attributes.position;
        const speed = 2.0 + scrollP * 1.8;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const wave =
            Math.sin(x * 2.4 + t * speed) * 0.042 +
            Math.cos(z * 2.7 - t * (speed * 0.8)) * 0.036;
          pos.setY(i, waterBase[i] + wave * (0.8 + k * 0.2));
        }
        pos.needsUpdate = true;
        waterGeo.computeVertexNormals();
      }

      // Gentle upward rising water micro-droplets
      if (particles && particleSpeeds) {
        const attr = particles.geometry.attributes.position;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) + particleSpeeds[i] * 0.012 * (1 + scrollP * 1.2);
          if (y > 3.1) y = -2.9;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
        particles.rotation.y = t * 0.02 + scrollP * 0.35;
      }
    } else {
      camera.lookAt(group ? group.position.x * 0.35 : 0, 0.05, 0);
    }

    renderer.render(scene, camera);
  }

  function init() {
    const ok = buildScene();
    if (!ok) {
      canvas.style.display = "none";
      return;
    }
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", onScroll, { passive: true });
    hero.addEventListener("pointermove", onPointerMove, { passive: true });
    onScroll();
    animId = requestAnimationFrame(animate);
  }

  window.hero3DController = {
    update(settings) {
      if (!settings) return;
      cfg.enabled = settings.hero_3d_enabled !== "0";
      cfg.mediaType = ["image", "video", "3d"].includes(settings.hero_media_type)
        ? settings.hero_media_type
        : "image";
      cfg.intensity = ["subtle", "balanced", "expressive"].includes(settings.hero_3d_intensity)
        ? settings.hero_3d_intensity
        : "balanced";
      if (settings.theme_accent_color) cfg.accent = settings.theme_accent_color;
      if (settings.theme_ocean_color) cfg.ocean = settings.theme_ocean_color;
      applyVisualMode();
      resize();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
