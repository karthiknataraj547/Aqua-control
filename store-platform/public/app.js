// AquaControl Luxury Storefront Client — 100% wired to separate Store DB APIs
const state = {
  settings: {},
  products: [],
  filter: "all",
  cart: JSON.parse(localStorage.getItem("aqc_store_cart") || "[]"),
  promo: null,
  user: null,
  orders: [],
  accountMode: "login",
  selectedFinish: {},
};

const fmtInr = (cents) =>
  "₹" + Math.round((Number(cents) || 0) / 100).toLocaleString("en-IN");

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function saveCart() {
  localStorage.setItem("aqc_store_cart", JSON.stringify(state.cart));
  const count = state.cart.reduce((s, i) => s + i.qty, 0);
  document.getElementById("bag-count").textContent = count;
}

function closeAllOverlays() {
  ["overlay", "cart-drawer", "qv-modal", "checkout-modal", "account-modal", "review-modal"].forEach((id) => {
    document.getElementById(id)?.classList.remove("open");
  });
}

function showModal(id) {
  closeAllOverlays();
  document.getElementById("overlay").classList.add("open");
  document.getElementById(id).classList.add("open");
}

function openCart() {
  renderCart();
  showModal("cart-drawer");
}

function toggleMobileMenu() {
  document.getElementById("mobile-menu")?.classList.toggle("open");
}

function applySiteSettings(s) {
  const setText = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined && val !== "") el.textContent = val; };
  const setLink = (id, text, href) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (text) el.textContent = text;
    if (href) el.href = href;
  };
  const setShow = (id, flag) => { const el = document.getElementById(id); if (el) el.style.display = flag === "0" ? "none" : ""; };

  // Global Theme Colors
  if (s.theme_accent_color) document.documentElement.style.setProperty("--water", s.theme_accent_color);
  if (s.theme_ocean_color) document.documentElement.style.setProperty("--ocean", s.theme_ocean_color);

  // Announcement bar styling + text
  const ann = document.getElementById("announcement-bar");
  if (ann) {
    if (s.announcement) ann.textContent = s.announcement;
    if (s.announcement_bg) ann.style.background = s.announcement_bg;
    if (s.announcement_color) ann.style.color = s.announcement_color;
  }

  // Header brand + nav links + Bag label
  setText("header-brand", s.brand_name);
  setText("footer-brand", s.brand_name);
  setText("header-bag-label", s.header_bag_label);
  setLink("nav-link-1", s.nav_link_1_text, s.nav_link_1_href);
  setLink("nav-link-2", s.nav_link_2_text, s.nav_link_2_href);
  setLink("nav-link-3", s.nav_link_3_text, s.nav_link_3_href);
  setLink("nav-link-4", s.nav_link_4_text, s.nav_link_4_href);

  // Hero copy + media mode (Image / Video / Pure Three.js 3D)
  setText("hero-eyebrow", s.hero_eyebrow);
  setText("hero-title", s.hero_title);
  setText("hero-subtitle", s.hero_subtitle);

  const heroMedia = document.getElementById("hero-media");
  const heroVideo = document.getElementById("hero-video");
  const heroEmbedWrap = document.getElementById("hero-embed-wrap");
  const heroEmbed = document.getElementById("hero-embed");
  const heroScrim = document.getElementById("hero-scrim");
  const mediaType = ["image", "video", "3d"].includes(s.hero_media_type) ? s.hero_media_type : "image";
  const imgUrl = s.hero_image_url || "/images/hero-home.jpg";

  if (heroMedia) {
    heroMedia.style.backgroundImage = `url("${imgUrl}")`;
    heroMedia.style.display = mediaType === "image" ? "block" : "none";
  }

  const videoUrl = (s.hero_video_url || "").trim();
  const embedSrc = mediaType === "video" ? toVideoEmbedUrl(videoUrl) : "";
  if (heroVideo && heroEmbedWrap && heroEmbed) {
    if (mediaType === "video" && videoUrl && !embedSrc) {
      if (heroVideo.getAttribute("data-src") !== videoUrl) {
        heroVideo.src = videoUrl;
        heroVideo.setAttribute("data-src", videoUrl);
      }
      heroVideo.poster = imgUrl;
      heroVideo.style.display = "block";
      heroVideo.play?.().catch(() => {});
      heroEmbedWrap.style.display = "none";
      heroEmbed.src = "";
    } else if (mediaType === "video" && embedSrc) {
      heroVideo.style.display = "none";
      heroVideo.pause?.();
      heroEmbedWrap.style.display = "block";
      if (heroEmbed.getAttribute("data-src") !== embedSrc) {
        heroEmbed.src = embedSrc;
        heroEmbed.setAttribute("data-src", embedSrc);
      }
    } else {
      heroVideo.style.display = "none";
      heroVideo.pause?.();
      heroEmbedWrap.style.display = "none";
      if (heroEmbed.src) heroEmbed.src = "";
      if (mediaType === "video" && heroMedia) heroMedia.style.display = "block";
    }
  }

  if (heroScrim) {
    const ov = s.hero_video_overlay !== undefined && s.hero_video_overlay !== ""
      ? Math.max(0.08, Math.min(0.9, Number(s.hero_video_overlay)))
      : 0.45;
    heroScrim.style.background =
      `linear-gradient(180deg, rgba(6,24,36,${(ov * 0.45).toFixed(2)}) 0%, rgba(6,24,36,${(ov * 0.25).toFixed(2)}) 38%, rgba(6,24,36,${Math.min(0.92, ov + 0.34).toFixed(2)}) 100%),` +
      `linear-gradient(90deg, rgba(6,24,36,${Math.min(0.86, ov + 0.2).toFixed(2)}) 0%, rgba(6,24,36,${(ov * 0.25).toFixed(2)}) 58%, rgba(6,24,36,0) 100%)`;
  }

  // Update Three.js 3D scroll-motion hero layer live
  if (window.hero3DController) window.hero3DController.update(s);

  // Dynamic Hero Buttons (add/remove unlimited buttons; falls back to legacy primary/secondary)
  const heroActions = document.getElementById("hero-actions");
  if (heroActions) {
    let heroBtns = null;
    if (s.hero_buttons !== undefined && s.hero_buttons !== "") {
      try { heroBtns = JSON.parse(s.hero_buttons); } catch {}
    }
    if (!Array.isArray(heroBtns)) {
      heroBtns = [];
      if (s.hero_cta_primary_text !== "") heroBtns.push({ label: s.hero_cta_primary_text || "Shop Editions", href: s.hero_cta_primary_link || "#collection", style: "light" });
      if (s.hero_cta_secondary_text !== "") heroBtns.push({ label: s.hero_cta_secondary_text || "See How It Works", href: s.hero_cta_secondary_link || "#how", style: "outline-light" });
    }
    heroActions.innerHTML = renderButtonList(heroBtns, true);
  }

  // Dynamic Buttons for all other built-in sections
  const secBtnMap = [
    ["spec-strip-btns", s.spec_strip_buttons, false],
    ["collection-btns", s.collection_buttons, false],
    ["demo3d-btns", s.demo_3d_buttons, false],
    ["how-btns", s.how_it_works_buttons, true],
    ["reviews-btns", s.reviews_buttons, false],
    ["statement-btns", s.statement_buttons, s.statement_theme === "ocean"],
    ["track-btns", s.track_buttons, false],
    ["concierge-btns", s.concierge_buttons, false],
    ["newsletter-btns", s.newsletter_buttons, false],
  ];
  for (const [elId, raw, darkBg] of secBtnMap) {
    const mount = document.getElementById(elId);
    if (!mount) continue;
    let arr = [];
    try { arr = JSON.parse(raw || "[]"); } catch {}
    mount.innerHTML = Array.isArray(arr) && arr.length ? renderButtonList(arr, darkBg) : "";
  }

  // Spec strip (all 4 cards)
  for (let i = 1; i <= 4; i++) {
    setText(`spec-${i}-t`, s[`spec_${i}_title`]);
    setText(`spec-${i}-d`, s[`spec_${i}_desc`]);
  }

  // Collection headings & tab labels
  setText("col-kicker", s.col_kicker);
  setText("col-heading", s.col_heading);
  setText("col-tab-all", s.col_tab_all);
  setText("col-tab-edition", s.col_tab_edition);
  setText("col-tab-collection", s.col_tab_collection);
  setText("col-tab-accessory", s.col_tab_accessory);

  // 3D Product Turntable Demo section
  setText("demo3d-kicker", s.demo3d_kicker);
  setText("demo3d-heading", s.demo3d_heading);
  setText("demo3d-sub", s.demo3d_sub);
  setText("demo3d-hint", s.demo3d_hint);
  if (showcaseViewer) {
    if (s.demo3d_default_edition) showcaseViewer.setEdition(s.demo3d_default_edition);
    if (s.demo3d_default_finish) showcaseViewer.setFinish(s.demo3d_default_finish);
  }

  // 3D How It Works Cutaway (all 4 steps)
  setText("how-kicker", s.how_kicker);
  setText("how-heading", s.how_heading);
  for (let i = 1; i <= 4; i++) {
    setText(`how-${i}-t`, s[`how_${i}_title`]);
    setText(`how-${i}-d`, s[`how_${i}_desc`]);
  }

  // Statement quote + background style
  setText("statement-quote", s.statement_quote);
  setText("statement-cite", s.statement_cite);
  const stSec = document.getElementById("sec-statement");
  if (stSec && s.statement_theme) {
    if (s.statement_theme === "ocean") {
      stSec.style.background = "var(--ocean)";
      stSec.style.color = "#fff";
      document.getElementById("statement-quote").style.color = "#fff";
    } else if (s.statement_theme === "white") {
      stSec.style.background = "#ffffff";
      stSec.style.color = "var(--ink)";
      document.getElementById("statement-quote").style.color = "var(--ink)";
    } else {
      stSec.style.background = "var(--paper)";
      stSec.style.color = "var(--ink)";
      document.getElementById("statement-quote").style.color = "var(--ink)";
    }
  }

  // Tracking & Consultation
  setText("track-kicker", s.track_kicker);
  setText("track-heading", s.track_heading);
  setText("track-sub", s.track_sub);
  setText("track-btn", s.track_btn);
  setText("con-kicker", s.con_kicker);
  setText("con-heading", s.con_heading);
  setText("con-sub", s.con_sub);
  setText("con-btn", s.con_btn);

  // Newsletter
  setText("nl-heading", s.nl_heading);
  setText("nl-sub", s.nl_sub);
  setText("nl-btn", s.nl_btn);
  const nlIn = document.getElementById("nl-email");
  if (nlIn && s.nl_placeholder) nlIn.placeholder = s.nl_placeholder;

  // Footer
  setText("footer-tagline", s.footer_tagline);
  setText("footer-email", s.support_email);
  setText("footer-phone", s.support_phone);
  setText("footer-address", s.footer_address);
  setText("footer-copyright", s.footer_copyright);

  // Hero height & alignment layout
  const hero = document.querySelector(".hero");
  if (hero) {
    hero.classList.remove("hero-h-compact", "hero-h-tall");
    if (s.layout_hero_height === "compact") hero.classList.add("hero-h-compact");
    if (s.layout_hero_height === "tall") hero.classList.add("hero-h-tall");
  }
  const heroContent = document.getElementById("hero-content");
  if (heroContent) {
    heroContent.classList.toggle("hero-align-center", s.layout_hero_align === "center");
  }

  // Collection grid columns (2 / 3 / 4)
  const grid = document.getElementById("products-grid");
  if (grid) {
    grid.classList.remove("cols-2", "cols-3", "cols-4");
    const cols = ["2", "3", "4"].includes(s.layout_collection_cols) ? s.layout_collection_cols : "2";
    grid.classList.add(`cols-${cols}`);
  }

  // Genuine Reviews headings & visibility
  setText("reviews-kicker", s.reviews_kicker);
  setText("reviews-heading", s.reviews_heading);
  setText("reviews-sub", s.reviews_sub);

  // Section visibility toggles
  setShow("announcement-bar", s.show_announcement);
  setShow("sec-spec-strip", s.show_spec_strip);
  setShow("collection", s.show_collection);
  setShow("demo-3d", s.show_demo_3d);
  setShow("how", s.show_how_it_works);
  setShow("reviews", s.show_reviews);
  setShow("sec-statement", s.show_statement);
  setShow("sec-track-block", s.show_track);
  setShow("concierge", s.show_concierge);
  setShow("sec-newsletter", s.show_newsletter);
  const trackWrap = document.getElementById("track");
  if (trackWrap) trackWrap.style.display = s.show_track === "0" && s.show_concierge === "0" ? "none" : "";

  // Render dynamic custom sections added from the Shopify-style Theme Editor
  renderCustomSections(s);

  // Shopify-style live section reordering (interleaves built-in + custom sections)
  if (s.sections_order) {
    try {
      const root = document.getElementById("cms-sections-root");
      const order = JSON.parse(s.sections_order);
      if (root && Array.isArray(order)) {
        for (const secId of order) {
          const el = root.querySelector(`[data-section-id="${secId}"]`);
          if (el) root.appendChild(el);
        }
      }
    } catch {}
  }

  // Social links in footer
  const soc = document.getElementById("footer-social");
  if (soc) {
    const items = [
      ["Instagram", s.social_instagram],
      ["YouTube", s.social_youtube],
      ["LinkedIn", s.social_linkedin],
      ["X", s.social_x],
    ].filter(([, url]) => url && url.trim().startsWith("http"));
    soc.innerHTML = items
      .map(([lbl, url]) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${lbl}</a>`)
      .join("");
  }
}

function escHtml(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function toVideoEmbedUrl(raw) {
  const url = String(raw || "").trim();
  if (!url) return "";
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}?autoplay=1&mute=1&loop=1&playlist=${yt[1]}&controls=0&playsinline=1&rel=0&modestbranding=1`;
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}?autoplay=1&muted=1&loop=1&background=1`;
  return "";
}

function renderButtonList(btns, darkBg) {
  if (!Array.isArray(btns) || !btns.length) return "";
  return btns
    .map((b) => {
      const st = b.style || (darkBg ? "light" : "dark");
      let cls = "btn ";
      if (st === "link") cls += "btn-link-inline";
      else if (st === "outline-light" || (st === "outline" && darkBg)) cls += "btn-outline-light";
      else if (st === "outline") cls += "btn-outline";
      else if (st === "light") cls += "btn-light";
      else cls += darkBg ? "btn-light" : "btn-dark";
      const href = escHtml(b.href || "#collection");
      const ext = b.newTab || href.startsWith("http") ? ` target="_blank" rel="noopener"` : "";
      return `<a href="${href}" class="${cls}"${ext}>${escHtml(b.label || "Learn more")}</a>`;
    })
    .join("");
}

function renderCustomButtons(btns, darkBg) {
  if (!Array.isArray(btns) || !btns.length) return "";
  return `<div class="cs-btns">${renderButtonList(btns, darkBg)}</div>`;
}

// Genuine Verified Customer Reviews (from D1 reviews table; never fabricated)
async function loadReviews() {
  const mount = document.getElementById("reviews-mount");
  const sumEl = document.getElementById("reviews-summary");
  if (!mount) return;
  try {
    const res = await fetch("/api/store/reviews");
    const d = await res.json();
    const list = d.reviews || [];
    const sum = d.summary || { count: 0, average: 0, verifiedCount: 0 };
    if (!list.length) {
      if (sumEl) sumEl.style.display = "none";
      mount.innerHTML = `
        <div class="reviews-empty">
          <h3>No published reviews yet</h3>
          <p>We only display genuine reviews written by real homeowners and verified buyers — never placeholder ratings. Purchased an AquaControl edition? Share your experience.</p>
          <button type="button" class="btn btn-outline" onclick="openReviewModal()">Be the first to review</button>
        </div>`;
      return;
    }
    if (sumEl) {
      const fullStars = Math.round(sum.average);
      sumEl.style.display = "inline-flex";
      sumEl.innerHTML = `<span class="stars">${"★".repeat(fullStars)}${"☆".repeat(Math.max(0, 5 - fullStars))}</span> ${sum.average.toFixed(1)} · ${sum.count} review${sum.count === 1 ? "" : "s"}${sum.verifiedCount ? ` (${sum.verifiedCount} verified)` : ""}`;
    }
    mount.innerHTML = `<div class="reviews-grid">${list
      .map((r) => {
        const n = Math.max(1, Math.min(5, Number(r.rating || 5)));
        const dt = String(r.created_at || "").slice(0, 10);
        return `<article class="review-card">
          <div>
            <div class="review-stars" aria-label="${n} out of 5 stars">${"★".repeat(n)}${"☆".repeat(5 - n)}</div>
            ${r.title ? `<div class="review-title">${escHtml(r.title)}</div>` : ""}
            <p class="review-body">“${escHtml(r.body)}”</p>
          </div>
          <div class="review-meta">
            <div class="review-author">
              <strong>${escHtml(r.author_name)}</strong>
              <span>${[r.author_city, dt].filter(Boolean).map(escHtml).join(" · ") || "Customer"}</span>
            </div>
            ${Number(r.is_verified) === 1 ? `<span class="verified-badge">✓ Verified Purchase</span>` : ""}
          </div>
        </article>`;
      })
      .join("")}</div>`;
  } catch {
    mount.innerHTML = `<div class="reviews-empty"><p>Reviews are temporarily unavailable.</p></div>`;
  }
}

function openReviewModal() {
  const sel = document.getElementById("rv-product");
  if (sel && sel.options.length <= 1 && state.products.length) {
    sel.innerHTML = `<option value="">General experience</option>` + state.products.map((p) => `<option value="${escHtml(p.slug)}">${escHtml(p.name)}</option>`).join("");
  }
  const res = document.getElementById("rv-result");
  if (res) res.innerHTML = "";
  showModal("review-modal");
}

async function submitReview(e) {
  e.preventDefault();
  const out = document.getElementById("rv-result");
  out.innerHTML = "";
  try {
    const res = await fetch("/api/store/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        authorName: document.getElementById("rv-name").value.trim(),
        authorCity: document.getElementById("rv-city").value.trim(),
        rating: Number(document.getElementById("rv-rating").value),
        productSlug: document.getElementById("rv-product").value,
        title: document.getElementById("rv-title").value.trim(),
        body: document.getElementById("rv-body").value.trim(),
        orderNumber: document.getElementById("rv-order").value.trim(),
        authorEmail: document.getElementById("rv-email").value.trim(),
      }),
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || "Could not submit review");
    e.target.reset();
    out.innerHTML = `<div class="status-box status-ok">${escHtml(d.message)}</div>`;
  } catch (err) {
    out.innerHTML = `<div class="status-box status-err">${escHtml(err.message)}</div>`;
  }
}

function renderCustomSections(s) {
  const root = document.getElementById("cms-sections-root");
  if (!root) return;
  let sections = [];
  try { sections = JSON.parse(s.custom_sections || "[]"); } catch {}
  if (!Array.isArray(sections)) sections = [];

  // Remove old dynamic nodes no longer present
  const validIds = new Set(sections.map((sec) => sec.id));
  root.querySelectorAll("[data-custom-section='1']").forEach((el) => {
    if (!validIds.has(el.dataset.sectionId)) el.remove();
  });

  for (const sec of sections) {
    let el = root.querySelector(`[data-section-id="${sec.id}"]`);
    if (!el) {
      el = document.createElement("div");
      el.dataset.sectionId = sec.id;
      el.dataset.customSection = "1";
      el.id = `sec-${sec.id}`;
      root.appendChild(el);
    }
    if (sec.visible === false) {
      el.style.display = "none";
      continue;
    }
    el.style.display = "";
    const theme = ["white", "paper", "ocean"].includes(sec.theme) ? sec.theme : "white";
    const darkBg = theme === "ocean" || sec.type === "callout_banner";
    const center = sec.align === "center" ? " cs-center" : "";

    if (sec.type === "rich_text") {
      el.innerHTML = `<section class="cs-sec cs-theme-${theme}"><div class="cs-inner${center}">
        ${sec.kicker ? `<div class="kicker">${escHtml(sec.kicker)}</div>` : ""}
        ${sec.heading ? `<h2 class="cs-title serif">${escHtml(sec.heading)}</h2>` : ""}
        ${sec.body ? `<p class="cs-body">${escHtml(sec.body)}</p>` : ""}
        ${renderCustomButtons(sec.buttons, darkBg)}
      </div></section>`;
    } else if (sec.type === "image_text") {
      const right = sec.imagePos === "right" ? " img-right" : "";
      el.innerHTML = `<section class="cs-sec cs-theme-${theme}"><div class="cs-inner"><div class="cs-split${right}">
        <div class="cs-media"><img src="${escHtml(sec.imageUrl || "/images/lifestyle-morning.jpg")}" alt="${escHtml(sec.heading || "")}" loading="lazy" /></div>
        <div>
          ${sec.kicker ? `<div class="kicker">${escHtml(sec.kicker)}</div>` : ""}
          ${sec.heading ? `<h2 class="cs-title serif">${escHtml(sec.heading)}</h2>` : ""}
          ${sec.body ? `<p class="cs-body">${escHtml(sec.body)}</p>` : ""}
          ${renderCustomButtons(sec.buttons, darkBg)}
        </div>
      </div></div></section>`;
    } else if (sec.type === "feature_grid") {
      const cols = ["2", "3", "4"].includes(String(sec.cols)) ? String(sec.cols) : "3";
      const items = Array.isArray(sec.items) ? sec.items : [];
      el.innerHTML = `<section class="cs-sec cs-theme-${theme}"><div class="cs-inner${center}">
        ${sec.kicker ? `<div class="kicker">${escHtml(sec.kicker)}</div>` : ""}
        ${sec.heading ? `<h2 class="cs-title serif">${escHtml(sec.heading)}</h2>` : ""}
        ${sec.body ? `<p class="cs-body">${escHtml(sec.body)}</p>` : ""}
        <div class="cs-fgrid cols-${cols}">
          ${items.map((it) => `<div class="cs-fcard"><strong>${escHtml(it.title)}</strong><p>${escHtml(it.desc)}</p></div>`).join("")}
        </div>
        ${renderCustomButtons(sec.buttons, darkBg)}
      </div></section>`;
    } else if (sec.type === "callout_banner") {
      const op = Math.max(0, Math.min(0.92, Number(sec.overlay ?? 0.55)));
      el.innerHTML = `<section class="cs-banner">
        <div class="cs-banner-bg" style="background-image:url('${escHtml(sec.imageUrl || "/images/hero-home.jpg")}')"></div>
        <div class="cs-banner-scrim" style="opacity:${op}"></div>
        <div class="cs-inner${center}">
          ${sec.kicker ? `<div class="kicker">${escHtml(sec.kicker)}</div>` : ""}
          ${sec.heading ? `<h2 class="cs-title serif">${escHtml(sec.heading)}</h2>` : ""}
          ${sec.body ? `<p class="cs-body">${escHtml(sec.body)}</p>` : ""}
          ${renderCustomButtons(sec.buttons, true)}
        </div>
      </section>`;
    } else if (sec.type === "faq") {
      const items = Array.isArray(sec.items) ? sec.items : [];
      el.innerHTML = `<section class="cs-sec cs-theme-${theme}"><div class="cs-inner cs-center">
        ${sec.kicker ? `<div class="kicker">${escHtml(sec.kicker)}</div>` : ""}
        ${sec.heading ? `<h2 class="cs-title serif">${escHtml(sec.heading)}</h2>` : ""}
        <div class="cs-faq">${items.map((it) => `<details><summary>${escHtml(it.q)}</summary><p>${escHtml(it.a)}</p></details>`).join("")}</div>
      </div></section>`;
    } else if (sec.type === "testimonials") {
      const items = Array.isArray(sec.items) ? sec.items : [];
      el.innerHTML = `<section class="cs-sec cs-theme-${theme}"><div class="cs-inner">
        ${sec.kicker ? `<div class="kicker">${escHtml(sec.kicker)}</div>` : ""}
        ${sec.heading ? `<h2 class="cs-title serif">${escHtml(sec.heading)}</h2>` : ""}
        <div class="cs-quotes">${items.map((it) => `<div class="cs-qcard"><blockquote class="serif">“${escHtml(it.quote)}”</blockquote><cite>${escHtml(it.author)}${it.role ? ` · ${escHtml(it.role)}` : ""}</cite></div>`).join("")}</div>
      </div></section>`;
    } else if (sec.type === "button_strip") {
      el.innerHTML = `<section class="cs-sec cs-theme-${theme}" style="padding:44px 28px"><div class="cs-inner cs-center">
        ${sec.heading ? `<div class="kicker" style="margin-bottom:4px">${escHtml(sec.heading)}</div>` : ""}
        ${renderCustomButtons(sec.buttons, darkBg)}
      </div></section>`;
    } else if (sec.type === "spacer") {
      const h = Math.max(16, Math.min(200, Number(sec.height ?? 64)));
      el.innerHTML = `<div class="cs-spacer cs-theme-${theme}" style="height:${h}px">${sec.showLine ? `<div class="cs-spacer-line"></div>` : ""}</div>`;
    }
  }
}

async function bootstrap() {
  try {
    const res = await fetch("/api/store/bootstrap");
    const data = await res.json();
    state.settings = data.settings || {};
    state.products = data.products || [];

    applySiteSettings(state.settings);
    renderProducts();
    saveCart();
    initShowcase3D();
    loadReviews();
    await loadCurrentUser();
    if (new URLSearchParams(location.search).get("openBag") === "1") {
      openCart();
    }
  } catch {
    document.getElementById("products-grid").innerHTML =
      `<p style="color:var(--err)">Unable to load the collection right now. Please refresh.</p>`;
  }
}

// Live Shopify-style Theme Editor postMessage receiver
window.addEventListener("message", (ev) => {
  if (!ev.data || ev.data.type !== "AQC_CMS_PREVIEW") return;
  state.settings = { ...state.settings, ...(ev.data.settings || {}) };
  applySiteSettings(state.settings);
  if (ev.data.scrollTo) {
    document.getElementById(ev.data.scrollTo)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
});

// Storefront Interactive 3D Product Turntable Demo Controls
let showcaseViewer = null;
let demoRotating = true;
let demoHalo = true;

function initShowcase3D() {
  const cv = document.getElementById("showcase-3d-canvas");
  if (!cv || typeof window.createAqua3DViewer !== "function" || showcaseViewer) return;
  showcaseViewer = window.createAqua3DViewer(cv, { edition: "aquacontrol-home", finish: "Pearl White" });
}
function setDemoEdition(slug, _name, btn) {
  document.querySelectorAll("#demo-edition-pills .pill").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  if (showcaseViewer) showcaseViewer.setEdition(slug);
  const link = document.getElementById("demo-pdp-link");
  if (link) link.href = `/products/${slug}`;
}
function setDemoFinish(finish, btn) {
  document.querySelectorAll("#demo-finish-pills .pill").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  if (showcaseViewer) showcaseViewer.setFinish(finish);
}
function toggleDemoRotate() {
  demoRotating = !demoRotating;
  if (showcaseViewer) showcaseViewer.setAutoRotate(demoRotating);
  document.getElementById("btn-demo-rot").textContent = demoRotating ? "Pause rotation" : "Auto-rotate";
}
function toggleDemoHalo() {
  demoHalo = !demoHalo;
  if (showcaseViewer) showcaseViewer.setHalo(demoHalo);
}

async function loadCurrentUser() {
  try {
    const res = await fetch("/api/store/auth/me");
    const data = await res.json();
    state.user = data.user;
    state.orders = data.orders || [];
    document.getElementById("account-btn").textContent = state.user
      ? state.user.full_name.split(" ")[0]
      : "Account";
  } catch {}
}

function filterProducts(cat, btn) {
  state.filter = cat;
  document.querySelectorAll(".tabs .tab").forEach((p) => p.classList.remove("active"));
  btn.classList.add("active");
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById("products-grid");
  const list = state.filter === "all"
    ? state.products
    : state.products.filter((p) => p.category === state.filter);

  if (!list.length) {
    grid.innerHTML = `<p style="color:var(--ink-3)">No editions in this category yet.</p>`;
    return;
  }

  grid.innerHTML = list
    .map((p) => {
      const defFinish = state.selectedFinish[p.id] || (p.finishes && p.finishes[0]) || "Pearl White";
      const out = p.stock_qty <= 0;
      return `
      <article class="product-card">
        <a href="/products/${p.slug}" class="product-media" style="display:block">
          <img src="${p.image_url}" alt="${p.name}" loading="lazy" />
          ${p.is_featured ? `<span class="product-badge">Featured</span>` : ""}
        </a>
        <div class="product-meta">
          <div>
            <a href="/products/${p.slug}" class="product-title" style="text-decoration:none">${p.name}</a>
            <div class="product-sub">${p.subtitle}</div>
          </div>
          <div class="product-pricing">
            <span class="price">${fmtInr(p.price_cents)}</span>
            ${p.compare_at_cents && p.compare_at_cents > p.price_cents ? `<span class="compare">${fmtInr(p.compare_at_cents)}</span>` : ""}
          </div>
        </div>
        <div class="product-footer">
          <button class="product-link" ${out ? "disabled" : ""} onclick="addToCart('${p.id}', '${defFinish}')">
            ${out ? "Out of stock" : "Add to bag"}
          </button>
          <a href="/products/${p.slug}" class="product-link product-link-muted" style="text-decoration:none">View edition</a>
        </div>
      </article>`;
    })
    .join("");
}

function openQuickView(id) {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  const finish = state.selectedFinish[p.id] || (p.finishes && p.finishes[0]) || "Obsidian Matte";
  document.getElementById("qv-content").innerHTML = `
    <div class="qv-grid">
      <img src="${p.image_url}" alt="${p.name}" />
      <div>
        <div class="kicker" style="margin-bottom:10px">${p.category.toUpperCase()}</div>
        <h2 class="serif" style="font-size:36px;line-height:1.05">${p.name}</h2>
        <p style="color:var(--ink-2);font-size:13.5px;margin:8px 0 14px">${p.subtitle}</p>
        <div class="price-row" style="margin-bottom:14px">
          <span class="price" style="font-size:28px">${fmtInr(p.price_cents)}</span>
          ${p.compare_at_cents ? `<span class="compare">${fmtInr(p.compare_at_cents)}</span>` : ""}
        </div>
        <p style="font-size:13.5px;color:var(--ink-2);line-height:1.6">${p.description}</p>
        <div style="margin-top:16px;font-size:11px;letter-spacing:0.12em;color:var(--ink-3);text-transform:uppercase;font-weight:600">Select Finish</div>
        <div class="finish-pills">
          ${(p.finishes || ["Obsidian Matte"])
            .map(
              (f) => `<button class="pill ${f === finish ? "active" : ""}" onclick="selectFinish('${p.id}','${f}', this)">${f}</button>`
            )
            .join("")}
        </div>
        <ul class="highlight-list">
          ${(p.highlights || []).map((h) => `<li>${h}</li>`).join("")}
        </ul>
        <button class="btn btn-dark" style="width:100%" ${p.stock_qty <= 0 ? "disabled" : ""} onclick="addToCart('${p.id}', state.selectedFinish['${p.id}'] || '${finish}'); openCart();">
          ${p.stock_qty <= 0 ? "Out of stock" : "Add to bag"}
        </button>
      </div>
    </div>`;
  showModal("qv-modal");
}

function selectFinish(id, finish, btn) {
  state.selectedFinish[id] = finish;
  btn.parentElement.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
}

function addToCart(productId, finish) {
  const p = state.products.find((x) => x.id === productId);
  if (!p) return;
  const f = finish || (p.finishes && p.finishes[0]) || "Obsidian Matte";
  const existing = state.cart.find((i) => i.productId === productId && i.finish === f);
  if (existing) existing.qty = Math.min(20, existing.qty + 1);
  else state.cart.push({ productId, finish: f, qty: 1 });
  saveCart();
  toast(`Added ${p.name} to bag`);
}

function updateQty(idx, delta) {
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
  saveCart();
  renderCart();
}

function cartTotals() {
  let subtotal = 0;
  for (const it of state.cart) {
    const p = state.products.find((x) => x.id === it.productId);
    if (p) subtotal += p.price_cents * it.qty;
  }
  const discount = state.promo
    ? state.promo.discountType === "flat"
      ? Math.min(subtotal, state.promo.discountValue)
      : Math.round((subtotal * state.promo.discountValue) / 100)
    : 0;
  const freeThreshold = Number(state.settings.free_shipping_threshold_cents ?? 1000000);
  const shipFee = Number(state.settings.shipping_fee_cents ?? 49900);
  const afterDisc = Math.max(0, subtotal - discount);
  const shipping = subtotal === 0 ? 0 : afterDisc >= freeThreshold ? 0 : shipFee;
  return { subtotal, discount, shipping, total: afterDisc + shipping, freeThreshold };
}

function renderCart() {
  const wrap = document.getElementById("cart-items");
  if (!state.cart.length) {
    wrap.innerHTML = `<p style="color:var(--ink-3);padding:32px 0;text-align:center">Your bag is currently empty.</p>`;
  } else {
    wrap.innerHTML = state.cart
      .map((it, idx) => {
        const p = state.products.find((x) => x.id === it.productId);
        if (!p) return "";
        return `
        <div class="cart-item">
          <img src="${p.image_url}" alt="${p.name}" />
          <div>
            <div style="font-weight:700;font-size:14px">${p.name}</div>
            <div style="font-size:12px;color:var(--ink-3)">${it.finish}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
              <div class="qty-row">
                <button class="qty-btn" onclick="updateQty(${idx}, -1)">−</button>
                <span style="font-size:13px">${it.qty}</span>
                <button class="qty-btn" onclick="updateQty(${idx}, 1)">+</button>
              </div>
              <strong style="color:var(--ink);font-size:14px">${fmtInr(p.price_cents * it.qty)}</strong>
            </div>
          </div>
        </div>`;
      })
      .join("");
  }

  const t = cartTotals();
  document.getElementById("sum-subtotal").textContent = fmtInr(t.subtotal);
  document.getElementById("sum-shipping").textContent = t.shipping === 0 ? (t.subtotal > 0 ? "Complimentary" : "₹0") : fmtInr(t.shipping);
  document.getElementById("sum-total").textContent = fmtInr(t.total);
  const dRow = document.getElementById("discount-row");
  if (t.discount > 0) {
    dRow.style.display = "flex";
    document.getElementById("sum-discount").textContent = "-" + fmtInr(t.discount);
  } else {
    dRow.style.display = "none";
  }

  const pct = Math.min(100, (t.subtotal / Math.max(1, t.freeThreshold)) * 100);
  document.getElementById("ship-bar").style.width = `${pct}%`;
  document.getElementById("ship-hint").textContent =
    pct >= 100
      ? "You unlocked complimentary white-glove delivery!"
      : `Add ${fmtInr(t.freeThreshold - t.subtotal)} more for complimentary delivery`;
}

async function applyPromo() {
  const code = document.getElementById("promo-input").value.trim().toUpperCase();
  const msgEl = document.getElementById("promo-msg");
  const t = cartTotals();
  try {
    const res = await fetch("/api/store/promo/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotalCents: t.subtotal }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Invalid promo code");
    state.promo = data;
    msgEl.innerHTML = `<div class="status-box status-ok">Applied <strong>${data.code}</strong> — saving ${fmtInr(data.discountCents)}!</div>`;
    renderCart();
  } catch (e) {
    state.promo = null;
    msgEl.innerHTML = `<div class="status-box status-err">${e.message}</div>`;
    renderCart();
  }
}

function openCheckout() {
  if (!state.cart.length) return toast("Add an edition to your bag first");
  const t = cartTotals();
  const u = state.user || {};
  document.getElementById("checkout-body").innerHTML = `
    <form onsubmit="submitOrder(event)">
      <div class="field-row">
        <div class="field"><label>Full Name</label><input id="co-name" value="${u.full_name || ""}" required /></div>
        <div class="field"><label>Phone Number</label><input id="co-phone" value="${u.phone || ""}" required /></div>
      </div>
      <div class="field"><label>Email Address</label><input id="co-email" type="email" value="${u.email || ""}" required /></div>
      <div class="field"><label>Delivery Address</label><input id="co-addr" value="${u.default_address || ""}" required /></div>
      <div class="field-row">
        <div class="field"><label>City</label><input id="co-city" value="${u.default_city || ""}" required /></div>
        <div class="field"><label>State</label><input id="co-state" value="${u.default_state || ""}" required /></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Postal / PIN Code</label><input id="co-pin" value="${u.default_postal || ""}" required /></div>
        <div class="field">
          <label>Payment Preference</label>
          <select id="co-pay">
            <option value="upi">UPI / Instant Transfer</option>
            <option value="card">Credit / Debit Card</option>
            <option value="cod">Cash on Delivery</option>
          </select>
        </div>
      </div>
      <div class="field"><label>Delivery Notes (Optional)</label><input id="co-notes" placeholder="Preferred call window or gate instructions" /></div>
      <div class="summary-total"><span>Total Payable</span><span>${fmtInr(t.total)}</span></div>
      <div id="co-err"></div>
      <button type="submit" class="btn btn-dark" style="width:100%">Place order (${fmtInr(t.total)})</button>
    </form>`;
  showModal("checkout-modal");
}

async function submitOrder(e) {
  e.preventDefault();
  const errEl = document.getElementById("co-err");
  errEl.innerHTML = "";
  try {
    const res = await fetch("/api/store/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: state.cart.map((i) => ({ productId: i.productId, quantity: i.qty, finish: i.finish })),
        customerName: document.getElementById("co-name").value.trim(),
        customerEmail: document.getElementById("co-email").value.trim(),
        customerPhone: document.getElementById("co-phone").value.trim(),
        shippingAddress: document.getElementById("co-addr").value.trim(),
        shippingCity: document.getElementById("co-city").value.trim(),
        shippingState: document.getElementById("co-state").value.trim(),
        shippingPostal: document.getElementById("co-pin").value.trim(),
        paymentMethod: document.getElementById("co-pay").value,
        promoCode: state.promo ? state.promo.code : null,
        notes: document.getElementById("co-notes").value.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not place order");

    state.cart = [];
    state.promo = null;
    saveCart();
    await loadCurrentUser();

    document.getElementById("checkout-body").innerHTML = `
      <div style="text-align:center;padding:18px 8px">
        <div style="font-size:42px;color:var(--ok);margin-bottom:10px">✓</div>
        <h3 class="serif" style="font-size:32px;margin-bottom:8px">Thank you for your order.</h3>
        <p style="color:var(--ink-2);font-size:14px;margin-bottom:18px">Our delivery team will confirm your schedule shortly.</p>
        <div style="background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:20px;margin-bottom:20px">
          <div style="font-size:11px;letter-spacing:0.16em;color:var(--ink-3);font-weight:600">ORDER REFERENCE</div>
          <div class="mono" style="font-size:20px;font-weight:700;margin:6px 0">${data.order.orderNumber}</div>
          <div style="font-size:13px;color:var(--ink-2)">Total: ${fmtInr(data.order.totalCents)} · Status: ${data.order.fulfillmentStatus.toUpperCase()}</div>
        </div>
        <button class="btn btn-dark" onclick="closeAllOverlays()">Continue browsing</button>
      </div>`;
  } catch (err) {
    errEl.innerHTML = `<div class="status-box status-err">${err.message}</div>`;
  }
}

async function trackOrder(e) {
  e.preventDefault();
  const out = document.getElementById("track-result");
  const num = document.getElementById("track-num").value.trim();
  const email = document.getElementById("track-email").value.trim();
  try {
    const res = await fetch(`/api/store/orders/track?orderNumber=${encodeURIComponent(num)}&email=${encodeURIComponent(email)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Order not found");
    const o = data.order;
    out.innerHTML = `
      <div class="status-box status-ok">
        <strong class="mono">${o.order_number}</strong> · ${o.fulfillment_status.toUpperCase()}<br />
        Total: ${fmtInr(o.total_cents)} · Destination: ${o.shipping_city || "—"}<br />
        ${o.tracking_number ? `Tracking: <span class="mono">${o.tracking_number}</span>` : "Dispatch tracking will appear here once shipped."}
      </div>`;
  } catch (err) {
    out.innerHTML = `<div class="status-box status-err">${err.message}</div>`;
  }
}

async function submitInquiry(e) {
  e.preventDefault();
  const out = document.getElementById("inq-result");
  try {
    const res = await fetch("/api/store/inquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: document.getElementById("inq-name").value.trim(),
        email: document.getElementById("inq-email").value.trim(),
        phone: document.getElementById("inq-phone").value.trim(),
        message: document.getElementById("inq-msg").value.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Submission failed");
    e.target.reset();
    out.innerHTML = `<div class="status-box status-ok">${data.message}</div>`;
  } catch (err) {
    out.innerHTML = `<div class="status-box status-err">${err.message}</div>`;
  }
}

async function subscribeNewsletter(e) {
  e.preventDefault();
  const email = document.getElementById("nl-email").value.trim();
  const res = await fetch("/api/store/newsletter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (res.ok) {
    e.target.reset();
    toast("Welcome to AquaControl private notes");
  }
}

function openAccountModal() {
  renderAccountModal();
  showModal("account-modal");
}

function renderAccountModal() {
  const el = document.getElementById("account-body");
  if (state.user) {
    el.innerHTML = `
      <div style="margin-bottom:18px">
        <strong style="font-size:16px">${state.user.full_name}</strong>
        <div style="font-size:13px;color:var(--ink-3)">${state.user.email}</div>
      </div>
      <div style="font-size:11px;letter-spacing:0.14em;color:var(--ink-3);font-weight:600;margin-bottom:10px">YOUR ORDERS</div>
      ${state.orders.length
        ? state.orders
            .map(
              (o) => `
          <div style="padding:12px 14px;border-radius:10px;background:var(--paper);border:1px solid var(--line);margin-bottom:8px">
            <div style="display:flex;justify-content:space-between">
              <strong class="mono" style="font-size:13px">${o.order_number}</strong>
              <span style="font-size:11px;color:var(--water);font-weight:600;text-transform:uppercase">${o.fulfillment_status}</span>
            </div>
            <div style="font-size:12px;color:var(--ink-3);margin-top:4px">${fmtInr(o.total_cents)} ${o.tracking_number ? `· Tracking: ${o.tracking_number}` : ""}</div>
          </div>`
            )
            .join("")
        : `<p style="color:var(--ink-3);font-size:13px;margin-bottom:14px">No orders placed yet.</p>`}
      <button class="btn btn-outline" style="width:100%;margin-top:12px" onclick="storeLogout()">Sign out</button>`;
    return;
  }

  const isReg = state.accountMode === "register";
  el.innerHTML = `
    <p style="font-size:12.5px;color:var(--ink-3);margin-bottom:16px">
      Dedicated storefront account for order history and saved delivery details.
    </p>
    <form onsubmit="submitStoreAuth(event)">
      ${isReg ? `<div class="field"><label>Full Name</label><input id="au-name" required /></div><div class="field"><label>Phone</label><input id="au-phone" /></div>` : ""}
      <div class="field"><label>Email Address</label><input id="au-email" type="email" required /></div>
      <div class="field"><label>Password (min 8 chars)</label><input id="au-pass" type="password" minlength="8" required /></div>
      <div id="au-err"></div>
      <button type="submit" class="btn btn-dark" style="width:100%;margin-top:8px">${isReg ? "Create store account" : "Sign in"}</button>
    </form>
    <button class="btn btn-outline btn-sm" style="width:100%;margin-top:12px" onclick="state.accountMode='${isReg ? "login" : "register"}';renderAccountModal();">
      ${isReg ? "Already have a store account? Sign in" : "New here? Create a store account"}
    </button>`;
}

async function submitStoreAuth(e) {
  e.preventDefault();
  const isReg = state.accountMode === "register";
  const errEl = document.getElementById("au-err");
  try {
    const res = await fetch(isReg ? "/api/store/auth/register" : "/api/store/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: document.getElementById("au-name")?.value.trim(),
        phone: document.getElementById("au-phone")?.value.trim(),
        email: document.getElementById("au-email").value.trim(),
        password: document.getElementById("au-pass").value,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Sign in failed");
    await loadCurrentUser();
    renderAccountModal();
    toast(isReg ? "Store account created" : "Welcome back");
  } catch (err) {
    errEl.innerHTML = `<div class="status-box status-err">${err.message}</div>`;
  }
}

async function storeLogout() {
  await fetch("/api/store/auth/logout", { method: "POST" });
  state.user = null;
  state.orders = [];
  document.getElementById("account-btn").textContent = "Account";
  renderAccountModal();
  toast("Signed out");
}

bootstrap();
