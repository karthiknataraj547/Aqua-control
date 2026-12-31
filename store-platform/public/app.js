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
  ["overlay", "cart-drawer", "qv-modal", "checkout-modal", "account-modal"].forEach((id) => {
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
  const setText = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
  const setShow = (id, flag) => { const el = document.getElementById(id); if (el) el.style.display = flag === "0" ? "none" : ""; };

  setText("announcement-bar", s.announcement);
  setText("header-brand", s.brand_name);
  setText("footer-brand", s.brand_name);
  setText("hero-eyebrow", s.hero_eyebrow);
  setText("hero-title", s.hero_title);
  setText("hero-subtitle", s.hero_subtitle);
  setText("statement-quote", s.statement_quote);
  setText("statement-cite", s.statement_cite);
  setText("footer-tagline", s.footer_tagline);
  setText("footer-email", s.support_email);
  setText("footer-phone", s.support_phone);
  setText("footer-address", s.footer_address);
  setText("footer-copyright", s.footer_copyright);

  if (s.hero_image_url) {
    const hm = document.getElementById("hero-media");
    if (hm) hm.style.backgroundImage = `url("${s.hero_image_url}")`;
  }
  const c1 = document.getElementById("hero-cta-primary");
  if (c1) {
    if (s.hero_cta_primary_text) c1.textContent = s.hero_cta_primary_text;
    if (s.hero_cta_primary_link) c1.href = s.hero_cta_primary_link;
  }
  const c2 = document.getElementById("hero-cta-secondary");
  if (c2) {
    if (s.hero_cta_secondary_text) c2.textContent = s.hero_cta_secondary_text;
    if (s.hero_cta_secondary_link) c2.href = s.hero_cta_secondary_link;
  }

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

  // Section visibility toggles
  setShow("announcement-bar", s.show_announcement);
  setShow("sec-spec-strip", s.show_spec_strip);
  setShow("collection", s.show_collection);
  setShow("demo-3d", s.show_demo_3d);
  setShow("how", s.show_how_it_works);
  setShow("sec-statement", s.show_statement);
  setShow("sec-track-block", s.show_track);
  setShow("concierge", s.show_concierge);
  setShow("sec-newsletter", s.show_newsletter);
  const trackWrap = document.getElementById("track");
  if (trackWrap) trackWrap.style.display = s.show_track === "0" && s.show_concierge === "0" ? "none" : "";

  // Shopify-style live section reordering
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
