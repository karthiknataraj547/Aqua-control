import {
  buildOtpAuthUri,
  generateBase32Secret,
  hashPassword,
  randomHex,
  sha256Hex,
  verifyPassword,
  verifyTotp,
} from "./totp";

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface Env {
  STORE_DB: D1Database;
  ASSETS: Fetcher;
}

const ADMIN_COOKIE = "aqc_store_admin_session";
const USER_COOKIE = "aqc_store_user_session";
const ADMIN_TTL_SEC = 7 * 24 * 60 * 60;
const USER_TTL_SEC = 30 * 24 * 60 * 60;
let schemaReady = false;

async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaReady) return;
  const ddl = [
    `CREATE TABLE IF NOT EXISTS store_admins (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, full_name TEXT NOT NULL, password_hash TEXT NOT NULL, totp_secret TEXT NOT NULL, totp_enabled INTEGER NOT NULL DEFAULT 1, role TEXT NOT NULL DEFAULT 'owner', created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS store_admin_sessions (token_hash TEXT PRIMARY KEY, admin_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (admin_id) REFERENCES store_admins(id) ON DELETE CASCADE)`,
    `CREATE TABLE IF NOT EXISTS store_users (id TEXT PRIMARY KEY, full_name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, phone TEXT, password_hash TEXT NOT NULL, default_address TEXT, default_city TEXT, default_state TEXT, default_postal TEXT, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS store_user_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (user_id) REFERENCES store_users(id) ON DELETE CASCADE)`,
    `CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, subtitle TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'edition', price_cents INTEGER NOT NULL, compare_at_cents INTEGER, currency TEXT NOT NULL DEFAULT 'INR', image_url TEXT NOT NULL, gallery_json TEXT DEFAULT '[]', finishes_json TEXT DEFAULT '["Obsidian Matte","Brushed Champagne"]', description TEXT NOT NULL, highlights_json TEXT DEFAULT '[]', warranty_text TEXT DEFAULT '3-Year White-Glove Warranty', stock_qty INTEGER NOT NULL DEFAULT 25, is_featured INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS promo_codes (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, discount_type TEXT NOT NULL DEFAULT 'percent', discount_value INTEGER NOT NULL, min_order_cents INTEGER NOT NULL DEFAULT 0, max_uses INTEGER NOT NULL DEFAULT 1000, uses_count INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, order_number TEXT NOT NULL UNIQUE, user_id TEXT, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, customer_phone TEXT NOT NULL, shipping_address TEXT NOT NULL, shipping_city TEXT NOT NULL, shipping_state TEXT NOT NULL, shipping_postal TEXT NOT NULL, payment_method TEXT NOT NULL DEFAULT 'card', payment_status TEXT NOT NULL DEFAULT 'pending', fulfillment_status TEXT NOT NULL DEFAULT 'confirmed', tracking_number TEXT, promo_code TEXT, subtotal_cents INTEGER NOT NULL, discount_cents INTEGER NOT NULL DEFAULT 0, shipping_cents INTEGER NOT NULL DEFAULT 0, total_cents INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'INR', notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (user_id) REFERENCES store_users(id) ON DELETE SET NULL)`,
    `CREATE TABLE IF NOT EXISTS order_items (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, product_id TEXT NOT NULL, product_name TEXT NOT NULL, finish TEXT, unit_price_cents INTEGER NOT NULL, quantity INTEGER NOT NULL, line_total_cents INTEGER NOT NULL, image_url TEXT, FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE)`,
    `CREATE TABLE IF NOT EXISTS site_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS inquiries (id TEXT PRIMARY KEY, full_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT, topic TEXT NOT NULL DEFAULT 'Private Consultation', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS newsletter_subscribers (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS store_audit_logs (id TEXT PRIMARY KEY, actor_email TEXT, action TEXT NOT NULL, target TEXT, details TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    `CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, product_slug TEXT, author_name TEXT NOT NULL, author_city TEXT, author_email TEXT, order_number TEXT, rating INTEGER NOT NULL DEFAULT 5, title TEXT, body TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'website', is_verified INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  ];
  for (const sql of ddl) await db.prepare(sql).run();

  // Seed default consumer-friendly Overhead Tank Water Controller catalog (no raw hardware jargon)
  const countRow = await db.prepare(`SELECT COUNT(*) AS c FROM products`).first<{ c: number }>();
  if ((countRow?.c ?? 0) === 0) {
    const seedProducts = [
      {
        id: "prod-home",
        slug: "aquacontrol-home",
        name: "AquaControl Home",
        subtitle: "Smart Overhead Tank Controller for Apartments & Homes",
        category: "edition",
        price_cents: 1499900,
        compare_at_cents: 1799900,
        image_url: "/images/product-home.jpg",
        finishes: ["Pearl White", "Mist Silver", "Slate Blue"],
        description:
          "Built specifically for single overhead water tanks in modern homes and apartments. AquaControl Home automatically refills before your tank runs low, stops cleanly before overflow, and keeps your family's water supply effortlessly balanced.",
        highlights: [
          "Automatic overhead tank refill & overflow prevention",
          "Dry-run protection to safeguard your home water pump",
          "Clean, whisper-quiet design that blends into any utility wall",
          "Instant phone alerts & 3-year white-glove warranty",
        ],
        warranty: "3-Year White-Glove Warranty",
        stock: 40,
        featured: 1,
        sort: 1,
      },
      {
        id: "prod-villa",
        slug: "aquacontrol-villa",
        name: "AquaControl Villa",
        subtitle: "Dual-Reserve Overhead Tank Edition for Independent Houses",
        category: "edition",
        price_cents: 2499900,
        compare_at_cents: 2899900,
        image_url: "/images/product-villa.jpg",
        finishes: ["Pearl & Titanium", "Arctic White", "Ocean Slate"],
        description:
          "Tailored for independent villas and rooftop overhead tanks exposed to sun and rain. Enjoy uninterrupted water pressure from morning to night, automatic pump rest protection, and effortless water clarity checks.",
        highlights: [
          "All-weather sealed rooftop tank unit with indoor controller",
          "Automatic refill schedules & smart dry-run safety",
          "Live tank level & water freshness overview from anywhere",
          "Priority installation & 5-year signature warranty",
        ],
        warranty: "5-Year Signature Warranty",
        stock: 22,
        featured: 1,
        sort: 2,
      },
      {
        id: "prod-estate",
        slug: "aquacontrol-estate",
        name: "AquaControl Estate",
        subtitle: "Multi-Tank Suite for Large Homes & Gated Properties",
        category: "collection",
        price_cents: 4499900,
        compare_at_cents: 5299900,
        image_url: "/images/product-estate.jpg",
        finishes: ["Glacier Silver", "Pearl Collection"],
        description:
          "Orchestrate multiple overhead tanks across main residences, guest floors, and gardens from one calm experience. Stops wasted water, prevents pump burnout, and gives your entire property effortless autonomy.",
        highlights: [
          "Coordinates multiple overhead tanks across one property",
          "Daily water usage insights & instant leak awareness",
          "On-site specialist setup & tailored tank calibration",
          "5-year priority replacement & dedicated support line",
        ],
        warranty: "5-Year Estate Care Warranty",
        stock: 10,
        featured: 1,
        sort: 3,
      },
      {
        id: "prod-care",
        slug: "aquacontrol-care-kit",
        name: "AquaControl Tank Care Kit",
        subtitle: "Annual Maintenance & Water Clarity Care Box",
        category: "accessory",
        price_cents: 249900,
        compare_at_cents: 299900,
        image_url: "/images/product-care.jpg",
        finishes: ["Standard Edition"],
        description:
          "Keep your rooftop overhead tank controller looking pristine and reading effortlessly year after year with sealed protective caps, a glass water sampling vessel, and soft microfiber care essentials.",
        highlights: [
          "Weatherproof replacement protective care caps",
          "Optical-grade glass sampling vessel for clarity checks",
          "Soft lint-free microfiber cleaning cloth",
          "Includes annual seasonal check-up guide",
        ],
        warranty: "1-Year Quality Guarantee",
        stock: 85,
        featured: 0,
        sort: 4,
      },
    ];
    for (const p of seedProducts) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO products
           (id, slug, name, subtitle, category, price_cents, compare_at_cents, currency, image_url, finishes_json, description, highlights_json, warranty_text, stock_qty, is_featured, is_active, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .bind(
          p.id,
          p.slug,
          p.name,
          p.subtitle,
          p.category,
          p.price_cents,
          p.compare_at_cents,
          p.image_url,
          JSON.stringify(p.finishes),
          p.description,
          JSON.stringify(p.highlights),
          p.warranty,
          p.stock,
          p.featured,
          p.sort
        )
        .run();
    }
  }

  // Seed default promo codes
  await db
    .prepare(
      `INSERT OR IGNORE INTO promo_codes (id, code, discount_type, discount_value, min_order_cents, max_uses, is_active)
       VALUES ('promo-welcome', 'WELCOME10', 'percent', 10, 500000, 500, 1)`
    )
    .run();

  // Seed live CMS site settings (Sections, Layout, Header/Footer, SEO & Meta)
  const defaults: Array<[string, string]> = [
    ["brand_name", "AquaControl"],
    ["announcement", "Free doorstep delivery on all Smart Overhead Tank Controllers · Use code WELCOME10 for 10% off"],
    ["hero_eyebrow", "SMART OVERHEAD TANK CONTROLLER"],
    ["hero_title", "Your rooftop tank, effortlessly full."],
    ["hero_subtitle", "Never run dry in the morning or climb to check the roof again. AquaControl refills automatically, stops overflow cleanly, and protects your pump around the clock."],
    ["hero_image_url", "/images/hero-home.jpg"],
    ["hero_media_type", "image"],
    ["hero_video_url", ""],
    ["hero_video_overlay", "0.45"],
    ["hero_3d_enabled", "1"],
    ["hero_3d_intensity", "balanced"],
    ["hero_cta_primary_text", "Shop Editions"],
    ["hero_cta_primary_link", "#collection"],
    ["hero_cta_secondary_text", "See How It Works"],
    ["hero_cta_secondary_link", "#how"],
    ["hero_buttons", JSON.stringify([
      { label: "Shop Editions", href: "#collection", style: "light" },
      { label: "See How It Works", href: "#how", style: "outline-light" },
    ])],
    ["show_reviews", "1"],
    ["reviews_kicker", "Verified Homeowner Reviews"],
    ["reviews_heading", "Honest words from real homes."],
    ["reviews_sub", "Every review here is submitted by an actual customer and moderated before publishing. No fabricated quotes."],
    ["statement_quote", "“The finest home systems disappear into your routine. You simply turn on the tap — and water is always there.”"],
    ["statement_cite", "AquaControl Design Philosophy"],
    ["footer_tagline", "Quietly perfecting rooftop water management for modern homes, villas, and estates."],
    ["footer_address", "Indiranagar, Bengaluru, India"],
    ["footer_copyright", "© 2026 AquaControl. All rights reserved."],
    ["social_instagram", ""],
    ["social_youtube", ""],
    ["social_linkedin", ""],
    ["social_x", ""],
    ["free_shipping_threshold_cents", "1000000"],
    ["shipping_fee_cents", "49900"],
    ["support_email", "care@aquacontrol.in"],
    ["support_phone", "+91 80 4120 8890"],
    // Section visibility toggles ("1" = visible, "0" = hidden)
    ["show_announcement", "1"],
    ["show_spec_strip", "1"],
    ["show_collection", "1"],
    ["show_how_it_works", "1"],
    ["show_statement", "1"],
    ["show_track", "1"],
    ["show_concierge", "1"],
    ["show_newsletter", "1"],
    // Layout & Shopify-style section ordering
    ["layout_hero_align", "left"],
    ["layout_hero_height", "standard"],
    ["layout_collection_cols", "2"],
    ["show_demo_3d", "1"],
    ["sections_order", JSON.stringify(["spec_strip", "collection", "demo_3d", "how_it_works", "statement", "track_concierge", "newsletter"])],
    // SEO & Meta settings
    ["seo_title", "AquaControl — Smart Overhead Tank Water Controller"],
    ["seo_description", "Automatic refill, zero rooftop overflow, and dry-run pump protection for modern homes, villas, and multi-tank estates. Insured delivery across India."],
    ["seo_keywords", "smart overhead tank controller, automatic water level controller, zero overflow tank, dry run pump protection, rooftop water controller"],
    ["seo_canonical_url", ""],
    ["seo_og_image", "/images/hero-home.jpg"],
    ["seo_robots", "index, follow"],
    ["seo_theme_color", "#061824"],
    ["seo_twitter_handle", "@aquacontrol"],
  ];
  for (const [k, v] of defaults) {
    await db.prepare(`INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)`).bind(k, v).run();
  }

  schemaReady = true;
}

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function redirect(to: string): Response {
  return new Response(null, { status: 302, headers: { Location: to, "Cache-Control": "no-store" } });
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.get("cookie") ?? "";
  const map: Record<string, string> = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

function isHttps(req: Request): boolean {
  return new URL(req.url).protocol === "https:";
}

function makeCookie(name: string, value: string, maxAge: number, secure: boolean): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

async function getStoreAdmin(req: Request, env: Env) {
  const token = parseCookies(req)[ADMIN_COOKIE];
  if (!token) return null;
  const th = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.STORE_DB.prepare(
    `SELECT a.id, a.email, a.full_name, a.role, s.expires_at
     FROM store_admin_sessions s
     JOIN store_admins a ON a.id = s.admin_id
     WHERE s.token_hash = ?`
  )
    .bind(th)
    .first<{ id: string; email: string; full_name: string; role: string; expires_at: number }>();
  if (!row || row.expires_at < now) return null;
  return { id: row.id, email: row.email, full_name: row.full_name, role: row.role };
}

async function getStoreUser(req: Request, env: Env) {
  const cookies = parseCookies(req);
  const authHdr = req.headers.get("authorization") ?? "";
  const bearer = authHdr.startsWith("Bearer ") ? authHdr.slice(7).trim() : "";
  const token = bearer || cookies[USER_COOKIE];
  if (!token) return null;
  const th = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.STORE_DB.prepare(
    `SELECT u.id, u.full_name, u.email, u.phone, u.default_address, u.default_city, u.default_state, u.default_postal, u.status, s.expires_at
     FROM store_user_sessions s
     JOIN store_users u ON u.id = s.user_id
     WHERE s.token_hash = ?`
  )
    .bind(th)
    .first<Record<string, unknown>>();
  if (!row || Number(row.expires_at) < now || row.status !== "active") return null;
  return row;
}

async function getSettingsMap(db: D1Database): Promise<Record<string, string>> {
  const rows = await db.prepare(`SELECT key, value FROM site_settings`).all<{ key: string; value: string }>();
  const map: Record<string, string> = {};
  for (const r of rows.results) map[r.key] = r.value;
  return map;
}

async function audit(db: D1Database, actor: string | null, action: string, target: string, details = "") {
  await db
    .prepare(`INSERT INTO store_audit_logs (id, actor_email, action, target, details) VALUES (?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(), actor, action, target, details)
    .run();
}

function hydrateProduct(row: Record<string, unknown>) {
  const safeJson = (val: unknown, fb: unknown) => {
    try {
      return JSON.parse(String(val ?? ""));
    } catch {
      return fb;
    }
  };
  return {
    ...row,
    finishes: safeJson(row.finishes_json, ["Obsidian Matte"]),
    highlights: safeJson(row.highlights_json, []),
    gallery: safeJson(row.gallery_json, []),
  };
}

async function serveAsset(env: Env, req: Request, path: string): Promise<Response> {
  const u = new URL(req.url);
  u.pathname = path;
  const res = await env.ASSETS.fetch(new Request(u.toString(), { method: "GET" }));
  const h = new Headers(res.headers);
  // Allow same-origin framing on storefront pages so /store-admin/editor iframe preview works;
  // keep DENY on admin auth/panel pages.
  const isAdminPage = path.includes("store-admin") || path.includes("store-editor");
  h.set("X-Frame-Options", isAdminPage ? "DENY" : "SAMEORIGIN");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (path.endsWith(".jpg") || path.endsWith(".png") || path.endsWith(".webp") || path.endsWith(".js") || path.endsWith(".css")) {
    h.set("Cache-Control", "public, max-age=3600");
  } else {
    h.set("Cache-Control", "no-store");
  }
  return new Response(res.body, { status: res.status, headers: h });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;
    const method = req.method.toUpperCase();
    const secure = isHttps(req);

    try {
      await ensureSchema(env.STORE_DB);

      // Static assets
      if (
        method === "GET" &&
        (pathname.startsWith("/images/") ||
          pathname === "/styles.css" ||
          pathname === "/app.js" ||
          pathname === "/scene3d.js" ||
          pathname === "/hero3d.js" ||
          pathname === "/product3d.js" ||
          pathname === "/qr.js")
      ) {
        return serveAsset(env, req, pathname);
      }

      // Block direct HTML access to internal templates/admin files
      if (
        pathname === "/store-admin.html" ||
        pathname === "/store-admin-login.html" ||
        pathname === "/store-editor.html" ||
        pathname === "/product.html"
      ) {
        return redirect(pathname === "/product.html" ? "/" : "/store-admin");
      }

      // Health
      if (pathname === "/api/store/health" && method === "GET") {
        await env.STORE_DB.prepare("SELECT 1").first();
        return json({ status: "ok", service: "aquacontrol-store", database: "store-db-connected" });
      }

      // ─────────────────────────────────────────────────────────────────────
      // Public Storefront APIs
      // ─────────────────────────────────────────────────────────────────────
      if (pathname === "/api/store/bootstrap" && method === "GET") {
        const [settings, prods] = await Promise.all([
          getSettingsMap(env.STORE_DB),
          env.STORE_DB.prepare(`SELECT * FROM products WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC`).all<Record<string, unknown>>(),
        ]);
        return json({
          settings,
          products: prods.results.map(hydrateProduct),
        });
      }

      if (pathname === "/api/store/products" && method === "GET") {
        const rows = await env.STORE_DB.prepare(`SELECT * FROM products WHERE is_active = 1 ORDER BY sort_order ASC`).all<Record<string, unknown>>();
        return json({ products: rows.results.map(hydrateProduct) });
      }

      if (pathname === "/api/store/promo/validate" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as { code?: string; subtotalCents?: number };
        const code = String(b.code ?? "").trim().toUpperCase();
        const subtotal = Math.max(0, Number(b.subtotalCents ?? 0));
        if (!code) return json({ error: "Enter a promo code." }, 400);
        const promo = await env.STORE_DB.prepare(`SELECT * FROM promo_codes WHERE code = ? AND is_active = 1`).bind(code).first<Record<string, unknown>>();
        if (!promo) return json({ error: "Promo code is invalid or expired." }, 404);
        if (Number(promo.uses_count) >= Number(promo.max_uses)) return json({ error: "Promo code usage limit reached." }, 400);
        if (subtotal < Number(promo.min_order_cents)) {
          return json({ error: `Minimum order ₹${Math.round(Number(promo.min_order_cents) / 100).toLocaleString("en-IN")} required.` }, 400);
        }
        const discountCents =
          promo.discount_type === "flat"
            ? Math.min(subtotal, Number(promo.discount_value))
            : Math.round((subtotal * Number(promo.discount_value)) / 100);
        return json({ code, discountCents, discountType: promo.discount_type, discountValue: promo.discount_value });
      }

      // Separate Storefront Customer Auth (isolated in store_users table)
      if (pathname === "/api/store/auth/register" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as { fullName?: string; email?: string; phone?: string; password?: string };
        const fullName = String(b.fullName ?? "").trim();
        const email = String(b.email ?? "").trim().toLowerCase();
        const phone = String(b.phone ?? "").trim();
        const password = String(b.password ?? "");
        if (!fullName || !email.includes("@") || password.length < 8) {
          return json({ error: "Enter your name, a valid email, and a password of at least 8 characters." }, 400);
        }
        const exists = await env.STORE_DB.prepare(`SELECT id FROM store_users WHERE email = ?`).bind(email).first();
        if (exists) return json({ error: "An account with this email already exists." }, 409);

        const id = crypto.randomUUID();
        const pwHash = await hashPassword(password);
        await env.STORE_DB.prepare(
          `INSERT INTO store_users (id, full_name, email, phone, password_hash, status) VALUES (?, ?, ?, ?, ?, 'active')`
        )
          .bind(id, fullName, email, phone || null, pwHash)
          .run();

        const token = randomHex(32);
        const th = await sha256Hex(token);
        await env.STORE_DB.prepare(`INSERT INTO store_user_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`)
          .bind(th, id, Math.floor(Date.now() / 1000) + USER_TTL_SEC)
          .run();
        await audit(env.STORE_DB, email, "store_user.registered", id, fullName);
        return json(
          { user: { id, full_name: fullName, email, phone } },
          201,
          { "Set-Cookie": makeCookie(USER_COOKIE, token, USER_TTL_SEC, secure) }
        );
      }

      if (pathname === "/api/store/auth/login" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
        const email = String(b.email ?? "").trim().toLowerCase();
        const password = String(b.password ?? "");
        const user = await env.STORE_DB.prepare(
          `SELECT id, full_name, email, phone, password_hash, status FROM store_users WHERE email = ?`
        )
          .bind(email)
          .first<{ id: string; full_name: string; email: string; phone: string; password_hash: string; status: string }>();
        if (!user || !(await verifyPassword(password, user.password_hash))) {
          return json({ error: "Invalid email or password." }, 401);
        }
        if (user.status !== "active") return json({ error: "This account is suspended." }, 403);

        const token = randomHex(32);
        const th = await sha256Hex(token);
        await env.STORE_DB.prepare(`INSERT INTO store_user_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`)
          .bind(th, user.id, Math.floor(Date.now() / 1000) + USER_TTL_SEC)
          .run();
        return json(
          { user: { id: user.id, full_name: user.full_name, email: user.email, phone: user.phone } },
          200,
          { "Set-Cookie": makeCookie(USER_COOKIE, token, USER_TTL_SEC, secure) }
        );
      }

      if (pathname === "/api/store/auth/logout" && method === "POST") {
        const token = parseCookies(req)[USER_COOKIE];
        if (token) {
          await env.STORE_DB.prepare(`DELETE FROM store_user_sessions WHERE token_hash = ?`).bind(await sha256Hex(token)).run();
        }
        return json({ ok: true }, 200, { "Set-Cookie": makeCookie(USER_COOKIE, "", 0, secure) });
      }

      if (pathname === "/api/store/auth/me" && method === "GET") {
        const user = await getStoreUser(req, env);
        if (!user) return json({ user: null });
        const orders = await env.STORE_DB.prepare(
          `SELECT order_number, fulfillment_status, payment_status, total_cents, currency, tracking_number, created_at
           FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
        )
          .bind(user.id)
          .all();
        return json({ user, orders: orders.results });
      }

      // Server-validated Checkout & Order Creation
      if (pathname === "/api/store/orders" && method === "POST") {
        const user = await getStoreUser(req, env);
        const b = (await req.json().catch(() => ({}))) as {
          items?: Array<{ productId: string; quantity: number; finish?: string }>;
          customerName?: string;
          customerEmail?: string;
          customerPhone?: string;
          shippingAddress?: string;
          shippingCity?: string;
          shippingState?: string;
          shippingPostal?: string;
          paymentMethod?: string;
          promoCode?: string;
          notes?: string;
        };

        const items = Array.isArray(b.items) ? b.items : [];
        if (items.length === 0) return json({ error: "Your cart is empty." }, 400);
        const customerName = String(b.customerName ?? "").trim();
        const customerEmail = String(b.customerEmail ?? "").trim().toLowerCase();
        const customerPhone = String(b.customerPhone ?? "").trim();
        const shippingAddress = String(b.shippingAddress ?? "").trim();
        const shippingCity = String(b.shippingCity ?? "").trim();
        const shippingState = String(b.shippingState ?? "").trim();
        const shippingPostal = String(b.shippingPostal ?? "").trim();
        if (!customerName || !customerEmail.includes("@") || !customerPhone || !shippingAddress || !shippingCity || !shippingPostal) {
          return json({ error: "Please complete all required shipping details." }, 400);
        }

        let subtotalCents = 0;
        const verifiedItems: Array<{
          productId: string;
          name: string;
          finish: string;
          unitPrice: number;
          qty: number;
          lineTotal: number;
          imageUrl: string;
        }> = [];

        for (const it of items) {
          const qty = Math.max(1, Math.min(20, Math.floor(Number(it.quantity) || 0)));
          const prod = await env.STORE_DB.prepare(
            `SELECT id, name, price_cents, stock_qty, image_url FROM products WHERE id = ? AND is_active = 1`
          )
            .bind(String(it.productId))
            .first<{ id: string; name: string; price_cents: number; stock_qty: number; image_url: string }>();
          if (!prod) return json({ error: "One of the selected items is no longer available." }, 400);
          if (prod.stock_qty < qty) return json({ error: `Only ${prod.stock_qty} of ${prod.name} currently available.` }, 400);
          const lineTotal = prod.price_cents * qty;
          subtotalCents += lineTotal;
          verifiedItems.push({
            productId: prod.id,
            name: prod.name,
            finish: String(it.finish ?? "Obsidian Matte"),
            unitPrice: prod.price_cents,
            qty,
            lineTotal,
            imageUrl: prod.image_url,
          });
        }

        let discountCents = 0;
        let appliedPromo: string | null = null;
        if (b.promoCode?.trim()) {
          const code = b.promoCode.trim().toUpperCase();
          const promo = await env.STORE_DB.prepare(`SELECT * FROM promo_codes WHERE code = ? AND is_active = 1`)
            .bind(code)
            .first<Record<string, unknown>>();
          if (promo && Number(promo.uses_count) < Number(promo.max_uses) && subtotalCents >= Number(promo.min_order_cents)) {
            discountCents =
              promo.discount_type === "flat"
                ? Math.min(subtotalCents, Number(promo.discount_value))
                : Math.round((subtotalCents * Number(promo.discount_value)) / 100);
            appliedPromo = code;
            await env.STORE_DB.prepare(`UPDATE promo_codes SET uses_count = uses_count + 1 WHERE id = ?`).bind(promo.id).run();
          }
        }

        const settings = await getSettingsMap(env.STORE_DB);
        const freeThreshold = Number(settings.free_shipping_threshold_cents ?? 1000000);
        const baseShipping = Number(settings.shipping_fee_cents ?? 49900);
        const shippingCents = subtotalCents - discountCents >= freeThreshold ? 0 : baseShipping;
        const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents);

        const orderId = crypto.randomUUID();
        const suffix = randomHex(2).toUpperCase();
        const orderNumber = `AQC-WEB-${new Date().getFullYear()}-${suffix}`;
        const paymentMethod = ["card", "upi", "cod"].includes(String(b.paymentMethod)) ? String(b.paymentMethod) : "card";
        const paymentStatus = paymentMethod === "cod" ? "cod_due" : "authorized";

        await env.STORE_DB.prepare(
          `INSERT INTO orders (id, order_number, user_id, customer_name, customer_email, customer_phone, shipping_address, shipping_city, shipping_state, shipping_postal, payment_method, payment_status, fulfillment_status, promo_code, subtotal_cents, discount_cents, shipping_cents, total_cents, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            orderId,
            orderNumber,
            user ? String(user.id) : null,
            customerName,
            customerEmail,
            customerPhone,
            shippingAddress,
            shippingCity,
            shippingState,
            shippingPostal,
            paymentMethod,
            paymentStatus,
            appliedPromo,
            subtotalCents,
            discountCents,
            shippingCents,
            totalCents,
            b.notes?.trim() || null
          )
          .run();

        for (const v of verifiedItems) {
          await env.STORE_DB.prepare(
            `INSERT INTO order_items (id, order_id, product_id, product_name, finish, unit_price_cents, quantity, line_total_cents, image_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(crypto.randomUUID(), orderId, v.productId, v.name, v.finish, v.unitPrice, v.qty, v.lineTotal, v.imageUrl)
            .run();
          await env.STORE_DB.prepare(`UPDATE products SET stock_qty = MAX(0, stock_qty - ?) WHERE id = ?`)
            .bind(v.qty, v.productId)
            .run();
        }

        if (user) {
          await env.STORE_DB.prepare(
            `UPDATE store_users SET default_address = ?, default_city = ?, default_state = ?, default_postal = ?, phone = COALESCE(?, phone) WHERE id = ?`
          )
            .bind(shippingAddress, shippingCity, shippingState, shippingPostal, customerPhone || null, String(user.id))
            .run();
        }

        return json(
          {
            order: {
              id: orderId,
              orderNumber,
              subtotalCents,
              discountCents,
              shippingCents,
              totalCents,
              paymentMethod,
              paymentStatus,
              fulfillmentStatus: "confirmed",
              items: verifiedItems,
            },
          },
          201
        );
      }

      if (pathname === "/api/store/orders/track" && method === "GET") {
        const orderNumber = (url.searchParams.get("orderNumber") ?? "").trim().toUpperCase();
        const email = (url.searchParams.get("email") ?? "").trim().toLowerCase();
        if (!orderNumber || !email) return json({ error: "Provide both order number and email." }, 400);
        const order = await env.STORE_DB.prepare(
          `SELECT id, order_number, customer_name, fulfillment_status, payment_status, tracking_number, total_cents, currency, created_at, updated_at, shipping_city
           FROM orders WHERE order_number = ? AND lower(customer_email) = ?`
        )
          .bind(orderNumber, email)
          .first<Record<string, unknown>>();
        if (!order) return json({ error: "Order not found for that email address." }, 404);
        const items = await env.STORE_DB.prepare(
          `SELECT product_name, finish, quantity, unit_price_cents, line_total_cents, image_url FROM order_items WHERE order_id = ?`
        )
          .bind(String(order.id))
          .all();
        return json({ order, items: items.results });
      }

      if (pathname === "/api/store/inquiries" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as { fullName?: string; email?: string; phone?: string; topic?: string; message?: string };
        if (!b.fullName?.trim() || !b.email?.includes("@") || !b.message?.trim()) {
          return json({ error: "Please fill in your name, email, and message." }, 400);
        }
        await env.STORE_DB.prepare(
          `INSERT INTO inquiries (id, full_name, email, phone, topic, message) VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(crypto.randomUUID(), b.fullName.trim(), b.email.trim().toLowerCase(), b.phone?.trim() || null, b.topic?.trim() || "Private Consultation", b.message.trim())
          .run();
        return json({ ok: true, message: "Thank you. Our concierge team will reach out shortly." }, 201);
      }

      if (pathname === "/api/store/newsletter" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as { email?: string };
        const email = String(b.email ?? "").trim().toLowerCase();
        if (!email.includes("@")) return json({ error: "Enter a valid email address." }, 400);
        await env.STORE_DB.prepare(`INSERT OR IGNORE INTO newsletter_subscribers (id, email) VALUES (?, ?)`).bind(crypto.randomUUID(), email).run();
        return json({ ok: true }, 201);
      }

      // Genuine Customer Reviews API (only approved reviews are public; verified when order matches)
      if (pathname === "/api/store/reviews" && method === "GET") {
        const productSlug = (url.searchParams.get("product") ?? "").trim().toLowerCase();
        const rows = productSlug
          ? await env.STORE_DB.prepare(
              `SELECT id, product_slug, author_name, author_city, rating, title, body, source, is_verified, created_at
               FROM reviews WHERE status = 'approved' AND (product_slug = ? OR product_slug IS NULL OR product_slug = '')
               ORDER BY is_verified DESC, created_at DESC LIMIT 60`
            )
              .bind(productSlug)
              .all<Record<string, unknown>>()
          : await env.STORE_DB.prepare(
              `SELECT id, product_slug, author_name, author_city, rating, title, body, source, is_verified, created_at
               FROM reviews WHERE status = 'approved'
               ORDER BY is_verified DESC, created_at DESC LIMIT 60`
            ).all<Record<string, unknown>>();
        const list = rows.results;
        const count = list.length;
        const avg = count ? Math.round((list.reduce((s, r) => s + Number(r.rating || 5), 0) / count) * 10) / 10 : 0;
        const verifiedCount = list.filter((r) => Number(r.is_verified) === 1).length;
        return json({ reviews: list, summary: { count, average: avg, verifiedCount } });
      }

      if (pathname === "/api/store/reviews" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as {
          productSlug?: string;
          authorName?: string;
          authorCity?: string;
          authorEmail?: string;
          orderNumber?: string;
          rating?: number;
          title?: string;
          body?: string;
        };
        const authorName = String(b.authorName ?? "").trim().slice(0, 80);
        const body = String(b.body ?? "").trim().slice(0, 1200);
        const authorEmail = String(b.authorEmail ?? "").trim().toLowerCase().slice(0, 120);
        const orderNumber = String(b.orderNumber ?? "").trim().toUpperCase().slice(0, 40);
        const rating = Math.max(1, Math.min(5, Math.round(Number(b.rating ?? 5))));
        if (!authorName || body.length < 10) {
          return json({ error: "Please enter your name and share at least 10 characters of honest feedback." }, 400);
        }

        // Check if this reviewer is a genuine verified buyer in our isolated store orders DB
        let isVerified = 0;
        if (orderNumber && authorEmail) {
          const ord = await env.STORE_DB.prepare(
            `SELECT id FROM orders WHERE order_number = ? AND lower(customer_email) = ? AND fulfillment_status <> 'cancelled'`
          )
            .bind(orderNumber, authorEmail)
            .first();
          if (ord) isVerified = 1;
        }

        const id = crypto.randomUUID();
        await env.STORE_DB.prepare(
          `INSERT INTO reviews (id, product_slug, author_name, author_city, author_email, order_number, rating, title, body, source, is_verified, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'website', ?, 'pending')`
        )
          .bind(
            id,
            String(b.productSlug ?? "").trim().toLowerCase() || null,
            authorName,
            String(b.authorCity ?? "").trim().slice(0, 60) || null,
            authorEmail || null,
            orderNumber || null,
            rating,
            String(b.title ?? "").trim().slice(0, 120) || null,
            body,
            isVerified
          )
          .run();
        return json(
          {
            ok: true,
            verified: isVerified === 1,
            message: isVerified
              ? "Thank you! Your verified purchase review has been submitted and will appear once approved."
              : "Thank you for your review! It has been submitted for moderation before publishing.",
          },
          201
        );
      }

      // ─────────────────────────────────────────────────────────────────────
      // Separate Website Management Admin Auth (Google Authenticator TOTP 2FA)
      // ─────────────────────────────────────────────────────────────────────
      if (pathname === "/api/store-admin/auth/status" && method === "GET") {
        const row = await env.STORE_DB.prepare(`SELECT COUNT(*) AS c FROM store_admins`).first<{ c: number }>();
        const admin = await getStoreAdmin(req, env);
        return json({ configured: (row?.c ?? 0) > 0, authenticated: !!admin, admin });
      }

      if (pathname === "/api/store-admin/auth/setup/begin" && method === "POST") {
        const row = await env.STORE_DB.prepare(`SELECT COUNT(*) AS c FROM store_admins`).first<{ c: number }>();
        if ((row?.c ?? 0) > 0) return json({ error: "Store admin already configured." }, 403);
        const b = (await req.json().catch(() => ({}))) as { email?: string };
        const email = (b.email ?? "admin@aquacontrol.store").trim().toLowerCase();
        const secret = generateBase32Secret(20);
        return json({ secret, otpauthUri: buildOtpAuthUri(email, secret, "AquaControl Store") });
      }

      if (pathname === "/api/store-admin/auth/setup/complete" && method === "POST") {
        const row = await env.STORE_DB.prepare(`SELECT COUNT(*) AS c FROM store_admins`).first<{ c: number }>();
        if ((row?.c ?? 0) > 0) return json({ error: "Store admin already configured." }, 403);
        const b = (await req.json().catch(() => ({}))) as { fullName?: string; email?: string; password?: string; totpSecret?: string; totpCode?: string };
        const email = String(b.email ?? "").trim().toLowerCase();
        const fullName = String(b.fullName ?? "Store Owner").trim();
        const password = String(b.password ?? "");
        const secret = String(b.totpSecret ?? "").trim().toUpperCase();
        const code = String(b.totpCode ?? "").trim();
        if (!email.includes("@") || password.length < 10) return json({ error: "Valid email and password (10+ chars) required." }, 400);
        if (secret.length < 16 || !(await verifyTotp(secret, code, 1))) {
          return json({ error: "Invalid 6-digit code from Google Authenticator." }, 401);
        }
        const id = crypto.randomUUID();
        await env.STORE_DB.prepare(
          `INSERT INTO store_admins (id, email, full_name, password_hash, totp_secret, totp_enabled, role) VALUES (?, ?, ?, ?, ?, 1, 'owner')`
        )
          .bind(id, email, fullName, await hashPassword(password), secret)
          .run();
        const token = randomHex(32);
        await env.STORE_DB.prepare(`INSERT INTO store_admin_sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)`)
          .bind(await sha256Hex(token), id, Math.floor(Date.now() / 1000) + ADMIN_TTL_SEC)
          .run();
        await audit(env.STORE_DB, email, "store_admin.setup", id, "2FA enabled");
        return json({ ok: true }, 201, { "Set-Cookie": makeCookie(ADMIN_COOKIE, token, ADMIN_TTL_SEC, secure) });
      }

      if (pathname === "/api/store-admin/auth/login" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string; totpCode?: string };
        const email = String(b.email ?? "").trim().toLowerCase();
        const admin = await env.STORE_DB.prepare(`SELECT * FROM store_admins WHERE email = ?`).bind(email).first<{
          id: string;
          email: string;
          full_name: string;
          password_hash: string;
          totp_secret: string;
          role: string;
        }>();
        if (!admin || !(await verifyPassword(String(b.password ?? ""), admin.password_hash))) {
          return json({ error: "Invalid credentials." }, 401);
        }
        if (!(await verifyTotp(admin.totp_secret, String(b.totpCode ?? ""), 1))) {
          return json({ error: "Invalid Google Authenticator 6-digit code." }, 401);
        }
        const token = randomHex(32);
        await env.STORE_DB.prepare(`INSERT INTO store_admin_sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)`)
          .bind(await sha256Hex(token), admin.id, Math.floor(Date.now() / 1000) + ADMIN_TTL_SEC)
          .run();
        await audit(env.STORE_DB, email, "store_admin.login", admin.id, "2FA verified");
        return json(
          { ok: true, admin: { id: admin.id, email: admin.email, full_name: admin.full_name, role: admin.role } },
          200,
          { "Set-Cookie": makeCookie(ADMIN_COOKIE, token, ADMIN_TTL_SEC, secure) }
        );
      }

      if (pathname === "/api/store-admin/auth/logout" && method === "POST") {
        const token = parseCookies(req)[ADMIN_COOKIE];
        if (token) {
          await env.STORE_DB.prepare(`DELETE FROM store_admin_sessions WHERE token_hash = ?`).bind(await sha256Hex(token)).run();
        }
        return json({ ok: true }, 200, { "Set-Cookie": makeCookie(ADMIN_COOKIE, "", 0, secure) });
      }

      // Password-verified Google Authenticator (2FA) Re-initiation (for deleted/lost authenticator app)
      if (pathname === "/api/store-admin/auth/2fa-reset/begin" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
        const email = String(b.email ?? "").trim().toLowerCase();
        const admin = await env.STORE_DB.prepare(`SELECT id, email, password_hash FROM store_admins WHERE email = ?`)
          .bind(email)
          .first<{ id: string; email: string; password_hash: string }>();
        if (!admin || !(await verifyPassword(String(b.password ?? ""), admin.password_hash))) {
          return json({ error: "Invalid admin email or password." }, 401);
        }
        const secret = generateBase32Secret(20);
        return json({ email: admin.email, secret, otpauthUri: buildOtpAuthUri(admin.email, secret, "AquaControl Store") });
      }

      if (pathname === "/api/store-admin/auth/2fa-reset/complete" && method === "POST") {
        const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string; totpSecret?: string; totpCode?: string };
        const email = String(b.email ?? "").trim().toLowerCase();
        const secret = String(b.totpSecret ?? "").trim().toUpperCase();
        const code = String(b.totpCode ?? "").trim();
        const admin = await env.STORE_DB.prepare(`SELECT id, email, full_name, role, password_hash FROM store_admins WHERE email = ?`)
          .bind(email)
          .first<{ id: string; email: string; full_name: string; role: string; password_hash: string }>();
        if (!admin || !(await verifyPassword(String(b.password ?? ""), admin.password_hash))) {
          return json({ error: "Invalid admin email or password." }, 401);
        }
        if (secret.length < 16 || !(await verifyTotp(secret, code, 1))) {
          return json({ error: "Invalid 6-digit code from your new Google Authenticator entry." }, 401);
        }
        await env.STORE_DB.prepare(`UPDATE store_admins SET totp_secret = ?, totp_enabled = 1 WHERE id = ?`)
          .bind(secret, admin.id)
          .run();
        await env.STORE_DB.prepare(`DELETE FROM store_admin_sessions WHERE admin_id = ?`).bind(admin.id).run();
        const token = randomHex(32);
        await env.STORE_DB.prepare(`INSERT INTO store_admin_sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)`)
          .bind(await sha256Hex(token), admin.id, Math.floor(Date.now() / 1000) + ADMIN_TTL_SEC)
          .run();
        await audit(env.STORE_DB, admin.email, "store_admin.2fa_reinitiated", admin.id, "Re-paired Google Authenticator");
        return json(
          { ok: true, admin: { id: admin.id, email: admin.email, full_name: admin.full_name, role: admin.role } },
          200,
          { "Set-Cookie": makeCookie(ADMIN_COOKIE, token, ADMIN_TTL_SEC, secure) }
        );
      }

      // ─────────────────────────────────────────────────────────────────────
      // Protected Store Management Admin APIs
      // ─────────────────────────────────────────────────────────────────────
      if (pathname.startsWith("/api/store-admin/")) {
        const admin = await getStoreAdmin(req, env);
        if (!admin) return json({ error: "Unauthorized" }, 401);

        if (pathname === "/api/store-admin/overview" && method === "GET") {
          const [rev, ordCnt, usrCnt, prodCnt, inqCnt, subCnt, recentOrders] = await Promise.all([
            env.STORE_DB.prepare(`SELECT COALESCE(SUM(total_cents), 0) AS v FROM orders WHERE fulfillment_status <> 'cancelled'`).first<{ v: number }>(),
            env.STORE_DB.prepare(`SELECT COUNT(*) AS c FROM orders`).first<{ c: number }>(),
            env.STORE_DB.prepare(`SELECT COUNT(*) AS c FROM store_users`).first<{ c: number }>(),
            env.STORE_DB.prepare(`SELECT COUNT(*) AS c FROM products WHERE is_active = 1`).first<{ c: number }>(),
            env.STORE_DB.prepare(`SELECT COUNT(*) AS c FROM inquiries WHERE status = 'open'`).first<{ c: number }>(),
            env.STORE_DB.prepare(`SELECT COUNT(*) AS c FROM newsletter_subscribers`).first<{ c: number }>(),
            env.STORE_DB.prepare(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 8`).all(),
          ]);
          return json({
            admin,
            kpis: {
              revenueCents: rev?.v ?? 0,
              orders: ordCnt?.c ?? 0,
              customers: usrCnt?.c ?? 0,
              activeProducts: prodCnt?.c ?? 0,
              openInquiries: inqCnt?.c ?? 0,
              subscribers: subCnt?.c ?? 0,
            },
            recentOrders: recentOrders.results,
          });
        }

        if (pathname === "/api/store-admin/products" && method === "GET") {
          const rows = await env.STORE_DB.prepare(`SELECT * FROM products ORDER BY sort_order ASC, created_at DESC`).all<Record<string, unknown>>();
          return json({ products: rows.results.map(hydrateProduct) });
        }

        if (pathname === "/api/store-admin/products" && method === "POST") {
          const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
          const name = String(b.name ?? "").trim();
          const slug = String(b.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
          const priceCents = Math.max(100, Math.round(Number(b.priceInr ?? 0) * 100));
          if (!name || !slug) return json({ error: "Product name is required." }, 400);
          const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
          await env.STORE_DB.prepare(
            `INSERT INTO products (id, slug, name, subtitle, category, price_cents, compare_at_cents, image_url, description, finishes_json, highlights_json, stock_qty, is_featured, is_active, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
          )
            .bind(
              id,
              slug,
              name,
              String(b.subtitle ?? "Signature Edition"),
              String(b.category ?? "edition"),
              priceCents,
              b.compareAtInr ? Math.round(Number(b.compareAtInr) * 100) : null,
              String(b.imageUrl || "/images/product-home.jpg"),
              String(b.description ?? ""),
              JSON.stringify(Array.isArray(b.finishes) ? b.finishes : ["Obsidian Matte"]),
              JSON.stringify(Array.isArray(b.highlights) ? b.highlights : []),
              Math.max(0, Number(b.stockQty ?? 15)),
              b.isFeatured ? 1 : 0,
              Number(b.sortOrder ?? 10)
            )
            .run();
          await audit(env.STORE_DB, admin.email, "product.created", slug, name);
          const created = await env.STORE_DB.prepare(`SELECT * FROM products WHERE id = ?`).bind(id).first<Record<string, unknown>>();
          return json({ id, slug, product: created ? hydrateProduct(created) : null }, 201);
        }

        const prodMatch = pathname.match(/^\/api\/store-admin\/products\/([^/]+)$/);
        if (prodMatch && method === "PATCH") {
          const id = decodeURIComponent(prodMatch[1]);
          const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
          const existing = await env.STORE_DB.prepare(`SELECT * FROM products WHERE id = ?`).bind(id).first<Record<string, unknown>>();
          if (!existing) return json({ error: "Product not found." }, 404);
          await env.STORE_DB.prepare(
            `UPDATE products
             SET name = ?, subtitle = ?, category = ?, price_cents = ?, compare_at_cents = ?,
                 stock_qty = ?, is_active = ?, is_featured = ?, description = ?, warranty_text = ?,
                 image_url = ?, gallery_json = ?, finishes_json = ?, highlights_json = ?
             WHERE id = ?`
          )
            .bind(
              b.name !== undefined ? String(b.name).trim() : existing.name,
              b.subtitle !== undefined ? String(b.subtitle).trim() : existing.subtitle,
              b.category !== undefined ? String(b.category).trim() : existing.category,
              b.priceInr !== undefined ? Math.round(Number(b.priceInr) * 100) : existing.price_cents,
              b.compareAtInr !== undefined ? (b.compareAtInr ? Math.round(Number(b.compareAtInr) * 100) : null) : existing.compare_at_cents,
              b.stockQty !== undefined ? Math.max(0, Number(b.stockQty)) : existing.stock_qty,
              b.isActive !== undefined ? (b.isActive ? 1 : 0) : existing.is_active,
              b.isFeatured !== undefined ? (b.isFeatured ? 1 : 0) : existing.is_featured,
              b.description !== undefined ? String(b.description).trim() : existing.description,
              b.warrantyText !== undefined ? String(b.warrantyText).trim() : existing.warranty_text,
              b.imageUrl !== undefined ? String(b.imageUrl).trim() : existing.image_url,
              Array.isArray(b.gallery) ? JSON.stringify(b.gallery.filter(Boolean)) : existing.gallery_json,
              Array.isArray(b.finishes) ? JSON.stringify(b.finishes.filter(Boolean)) : existing.finishes_json,
              Array.isArray(b.highlights) ? JSON.stringify(b.highlights.filter(Boolean)) : existing.highlights_json,
              id
            )
            .run();
          await audit(env.STORE_DB, admin.email, "product.updated", id, String(b.name ?? existing.name));
          const updated = await env.STORE_DB.prepare(`SELECT * FROM products WHERE id = ?`).bind(id).first<Record<string, unknown>>();
          return json({ ok: true, product: updated ? hydrateProduct(updated) : null });
        }
        if (prodMatch && method === "DELETE") {
          const id = decodeURIComponent(prodMatch[1]);
          await env.STORE_DB.prepare(`DELETE FROM products WHERE id = ?`).bind(id).run();
          await audit(env.STORE_DB, admin.email, "product.deleted", id);
          return json({ deleted: true });
        }

        if (pathname === "/api/store-admin/orders" && method === "GET") {
          const orders = await env.STORE_DB.prepare(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 200`).all<Record<string, unknown>>();
          const items = await env.STORE_DB.prepare(`SELECT * FROM order_items`).all<Record<string, unknown>>();
          const byOrder = new Map<string, unknown[]>();
          for (const it of items.results) {
            const k = String(it.order_id);
            if (!byOrder.has(k)) byOrder.set(k, []);
            byOrder.get(k)!.push(it);
          }
          return json({ orders: orders.results.map((o) => ({ ...o, items: byOrder.get(String(o.id)) ?? [] })) });
        }

        const ordMatch = pathname.match(/^\/api\/store-admin\/orders\/([^/]+)$/);
        if (ordMatch && method === "PATCH") {
          const id = decodeURIComponent(ordMatch[1]);
          const b = (await req.json().catch(() => ({}))) as { fulfillmentStatus?: string; trackingNumber?: string; paymentStatus?: string };
          const allowed = ["confirmed", "processing", "shipped", "delivered", "cancelled"];
          if (b.fulfillmentStatus && !allowed.includes(b.fulfillmentStatus)) {
            return json({ error: "Invalid fulfillment status." }, 400);
          }
          await env.STORE_DB.prepare(
            `UPDATE orders SET fulfillment_status = COALESCE(?, fulfillment_status), tracking_number = COALESCE(?, tracking_number), payment_status = COALESCE(?, payment_status), updated_at = datetime('now') WHERE id = ?`
          )
            .bind(b.fulfillmentStatus || null, b.trackingNumber?.trim() || null, b.paymentStatus || null, id)
            .run();
          await audit(env.STORE_DB, admin.email, "order.updated", id, `${b.fulfillmentStatus ?? ""} ${b.trackingNumber ?? ""}`);
          return json({ ok: true });
        }

        if (pathname === "/api/store-admin/users" && method === "GET") {
          const rows = await env.STORE_DB.prepare(
            `SELECT u.id, u.full_name, u.email, u.phone, u.default_city, u.status, u.created_at,
                    COUNT(o.id) AS order_count, COALESCE(SUM(o.total_cents), 0) AS total_spent_cents
             FROM store_users u
             LEFT JOIN orders o ON o.user_id = u.id AND o.fulfillment_status <> 'cancelled'
             GROUP BY u.id
             ORDER BY u.created_at DESC`
          ).all();
          return json({ users: rows.results });
        }

        const usrMatch = pathname.match(/^\/api\/store-admin\/users\/([^/]+)$/);
        if (usrMatch && method === "PATCH") {
          const id = decodeURIComponent(usrMatch[1]);
          const b = (await req.json().catch(() => ({}))) as { status?: string };
          const st = b.status === "suspended" ? "suspended" : "active";
          await env.STORE_DB.prepare(`UPDATE store_users SET status = ? WHERE id = ?`).bind(st, id).run();
          await audit(env.STORE_DB, admin.email, "store_user.status_changed", id, st);
          return json({ ok: true });
        }

        if (pathname === "/api/store-admin/promos" && method === "GET") {
          const rows = await env.STORE_DB.prepare(`SELECT * FROM promo_codes ORDER BY created_at DESC`).all();
          return json({ promos: rows.results });
        }

        if (pathname === "/api/store-admin/promos" && method === "POST") {
          const b = (await req.json().catch(() => ({}))) as { code?: string; discountType?: string; discountValue?: number; minOrderInr?: number; maxUses?: number };
          const code = String(b.code ?? "").trim().toUpperCase();
          if (!code) return json({ error: "Promo code is required." }, 400);
          const type = b.discountType === "flat" ? "flat" : "percent";
          const val = type === "flat" ? Math.round(Number(b.discountValue ?? 0) * 100) : Math.min(90, Math.max(1, Number(b.discountValue ?? 10)));
          await env.STORE_DB.prepare(
            `INSERT INTO promo_codes (id, code, discount_type, discount_value, min_order_cents, max_uses, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`
          )
            .bind(crypto.randomUUID(), code, type, val, Math.round(Number(b.minOrderInr ?? 0) * 100), Math.max(1, Number(b.maxUses ?? 500)))
            .run();
          await audit(env.STORE_DB, admin.email, "promo.created", code, `${type} ${val}`);
          return json({ ok: true }, 201);
        }

        const promoMatch = pathname.match(/^\/api\/store-admin\/promos\/([^/]+)$/);
        if (promoMatch && method === "DELETE") {
          await env.STORE_DB.prepare(`DELETE FROM promo_codes WHERE id = ?`).bind(decodeURIComponent(promoMatch[1])).run();
          await audit(env.STORE_DB, admin.email, "promo.deleted", promoMatch[1]);
          return json({ deleted: true });
        }

        if (pathname === "/api/store-admin/settings" && method === "GET") {
          return json({ settings: await getSettingsMap(env.STORE_DB) });
        }

        if (pathname === "/api/store-admin/settings" && method === "PUT") {
          const b = (await req.json().catch(() => ({}))) as Record<string, string>;
          for (const [k, v] of Object.entries(b)) {
            await env.STORE_DB.prepare(
              `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
               ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
            )
              .bind(k, String(v))
              .run();
          }
          await audit(env.STORE_DB, admin.email, "cms.settings_updated", "site_settings", Object.keys(b).join(","));
          return json({ ok: true });
        }

        if (pathname === "/api/store-admin/inquiries" && method === "GET") {
          const rows = await env.STORE_DB.prepare(`SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 100`).all();
          return json({ inquiries: rows.results });
        }

        const inqMatch = pathname.match(/^\/api\/store-admin\/inquiries\/([^/]+)$/);
        if (inqMatch && method === "PATCH") {
          const id = decodeURIComponent(inqMatch[1]);
          await env.STORE_DB.prepare(`UPDATE inquiries SET status = 'resolved' WHERE id = ?`).bind(id).run();
          await audit(env.STORE_DB, admin.email, "inquiry.resolved", id);
          return json({ ok: true });
        }

        if (pathname === "/api/store-admin/newsletter" && method === "GET") {
          const rows = await env.STORE_DB.prepare(`SELECT * FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 200`).all();
          return json({ subscribers: rows.results });
        }

        if (pathname === "/api/store-admin/audit-logs" && method === "GET") {
          const rows = await env.STORE_DB.prepare(`SELECT * FROM store_audit_logs ORDER BY created_at DESC LIMIT 100`).all();
          return json({ logs: rows.results });
        }

        // Admin Genuine Reviews Moderation & Entry
        if (pathname === "/api/store-admin/reviews" && method === "GET") {
          const rows = await env.STORE_DB.prepare(`SELECT * FROM reviews ORDER BY created_at DESC LIMIT 200`).all();
          return json({ reviews: rows.results });
        }

        if (pathname === "/api/store-admin/reviews" && method === "POST") {
          const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
          const authorName = String(b.authorName ?? "").trim();
          const body = String(b.body ?? "").trim();
          if (!authorName || body.length < 6) return json({ error: "Author name and review text are required." }, 400);
          const id = crypto.randomUUID();
          await env.STORE_DB.prepare(
            `INSERT INTO reviews (id, product_slug, author_name, author_city, order_number, rating, title, body, source, is_verified, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
          )
            .bind(
              id,
              String(b.productSlug ?? "").trim().toLowerCase() || null,
              authorName,
              String(b.authorCity ?? "").trim() || null,
              String(b.orderNumber ?? "").trim().toUpperCase() || null,
              Math.max(1, Math.min(5, Math.round(Number(b.rating ?? 5)))),
              String(b.title ?? "").trim() || null,
              body,
              String(b.source ?? "direct").trim(),
              b.isVerified ? 1 : 0
            )
            .run();
          await audit(env.STORE_DB, admin.email, "review.created", id, `${authorName} (${b.source ?? "direct"})`);
          return json({ ok: true, id }, 201);
        }

        const revMatch = pathname.match(/^\/api\/store-admin\/reviews\/([^/]+)$/);
        if (revMatch && method === "PATCH") {
          const id = decodeURIComponent(revMatch[1]);
          const b = (await req.json().catch(() => ({}))) as { status?: string; isVerified?: boolean };
          const st = ["pending", "approved", "rejected"].includes(String(b.status)) ? String(b.status) : null;
          await env.STORE_DB.prepare(
            `UPDATE reviews SET status = COALESCE(?, status), is_verified = COALESCE(?, is_verified) WHERE id = ?`
          )
            .bind(st, b.isVerified !== undefined ? (b.isVerified ? 1 : 0) : null, id)
            .run();
          await audit(env.STORE_DB, admin.email, "review.moderated", id, `${st ?? ""}`);
          return json({ ok: true });
        }
        if (revMatch && method === "DELETE") {
          const id = decodeURIComponent(revMatch[1]);
          await env.STORE_DB.prepare(`DELETE FROM reviews WHERE id = ?`).bind(id).run();
          await audit(env.STORE_DB, admin.email, "review.deleted", id);
          return json({ deleted: true });
        }

        // In-panel Google Authenticator rotation (when already logged in)
        if (pathname === "/api/store-admin/security/2fa/begin" && method === "POST") {
          const b = (await req.json().catch(() => ({}))) as { currentPassword?: string };
          const row = await env.STORE_DB.prepare(`SELECT id, email, password_hash FROM store_admins WHERE id = ?`)
            .bind(admin.id)
            .first<{ id: string; email: string; password_hash: string }>();
          if (!row || !(await verifyPassword(String(b.currentPassword ?? ""), row.password_hash))) {
            return json({ error: "Current password is incorrect." }, 401);
          }
          const secret = generateBase32Secret(20);
          return json({ email: row.email, secret, otpauthUri: buildOtpAuthUri(row.email, secret, "AquaControl Store") });
        }

        if (pathname === "/api/store-admin/security/2fa/complete" && method === "POST") {
          const b = (await req.json().catch(() => ({}))) as { totpSecret?: string; totpCode?: string };
          const secret = String(b.totpSecret ?? "").trim().toUpperCase();
          if (secret.length < 16 || !(await verifyTotp(secret, String(b.totpCode ?? ""), 1))) {
            return json({ error: "Invalid 6-digit code from Google Authenticator." }, 401);
          }
          await env.STORE_DB.prepare(`UPDATE store_admins SET totp_secret = ?, totp_enabled = 1 WHERE id = ?`)
            .bind(secret, admin.id)
            .run();
          await audit(env.STORE_DB, admin.email, "store_admin.2fa_rotated", admin.id, "Rotated from admin panel");
          return json({ ok: true });
        }

        return json({ error: "Not found" }, 404);
      }

      // Dynamic SEO files
      if (pathname === "/robots.txt" && method === "GET") {
        const s = await getSettingsMap(env.STORE_DB);
        const base = (s.seo_canonical_url || url.origin).replace(/\/+$/, "");
        const allow = !(s.seo_robots || "").toLowerCase().includes("noindex");
        const txt = allow
          ? `User-agent: *\nAllow: /\nDisallow: /store-admin\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`
          : `User-agent: *\nDisallow: /\n`;
        return new Response(txt, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }

      if (pathname === "/sitemap.xml" && method === "GET") {
        const s = await getSettingsMap(env.STORE_DB);
        const base = (s.seo_canonical_url || url.origin).replace(/\/+$/, "");
        const today = new Date().toISOString().slice(0, 10);
        const prods = await env.STORE_DB.prepare(`SELECT slug FROM products WHERE is_active = 1`).all<{ slug: string }>();
        const urls = ["/", "/#collection", "/#how", "/#track", ...prods.results.map((p) => `/products/${p.slug}`)];
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
          .map((u) => `  <url><loc>${base}${u}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq></url>`)
          .join("\n")}\n</urlset>`;
        return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
      }

      // ─────────────────────────────────────────────────────────────────────
      // Dedicated Product Detail Pages (/products/:slug) with JSON-LD SEO
      // ─────────────────────────────────────────────────────────────────────
      const pdpMatch = pathname.match(/^\/products\/([a-z0-9-]+)\/?$/i);
      if (pdpMatch && method === "GET") {
        const slug = pdpMatch[1].toLowerCase();
        const prod = await env.STORE_DB.prepare(`SELECT * FROM products WHERE slug = ? AND is_active = 1`)
          .bind(slug)
          .first<Record<string, unknown>>();
        const assetRes = await serveAsset(env, req, "/product.html");
        let html = await assetRes.text();
        if (prod) {
          const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
          const title = esc(`${prod.name} — AquaControl`);
          const desc = esc(String(prod.subtitle || prod.description || ""));
          const img = esc(`${url.origin}${prod.image_url}`);
          const ld = JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: prod.name,
            description: prod.description,
            image: [`${url.origin}${prod.image_url}`],
            brand: { "@type": "Brand", name: "AquaControl" },
            offers: {
              "@type": "Offer",
              priceCurrency: "INR",
              price: (Number(prod.price_cents) / 100).toFixed(2),
              availability: Number(prod.stock_qty) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
              url: `${url.origin}/products/${slug}`,
            },
          });
          html = html.replace(
            /<!--\s*PRODUCT_SEO_START\s*-->[\s\S]*?<!--\s*PRODUCT_SEO_END\s*-->/,
            `<!-- PRODUCT_SEO_START -->\n  <title>${title}</title>\n  <meta name="description" content="${desc}" />\n  <meta property="og:title" content="${title}" />\n  <meta property="og:description" content="${desc}" />\n  <meta property="og:image" content="${img}" />\n  <script type="application/ld+json">${ld}</script>\n  <!-- PRODUCT_SEO_END -->`
          );
        }
        const h = new Headers(assetRes.headers);
        h.set("Content-Type", "text/html; charset=utf-8");
        h.set("Cache-Control", "no-store");
        return new Response(html, { status: prod ? 200 : 404, headers: h });
      }

      // ─────────────────────────────────────────────────────────────────────
      // Page Routes (Storefront + Separate Website Admin Gate + Theme Editor)
      // ─────────────────────────────────────────────────────────────────────
      if (pathname === "/store-admin/login" && method === "GET") {
        if (await getStoreAdmin(req, env)) return redirect("/store-admin");
        return serveAsset(env, req, "/store-admin-login.html");
      }

      if (pathname === "/store-admin/editor" && method === "GET") {
        if (!(await getStoreAdmin(req, env))) return redirect("/store-admin/login");
        return serveAsset(env, req, "/store-editor.html");
      }

      if (pathname === "/store-admin" || pathname.startsWith("/store-admin/")) {
        if (!(await getStoreAdmin(req, env))) return redirect("/store-admin/login");
        return serveAsset(env, req, "/store-admin.html");
      }

      if (pathname === "/" || pathname === "/shop" || pathname === "/track" || pathname === "/account") {
        const assetRes = await serveAsset(env, req, "/index.html");
        let html = await assetRes.text();
        const s = await getSettingsMap(env.STORE_DB);
        const esc = (v: string) =>
          v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        const title = esc(s.seo_title || "AquaControl — Smart Overhead Tank Water Controller");
        const desc = esc(s.seo_description || "Automatic refill, zero overflow, and dry-run pump protection.");
        const kw = esc(s.seo_keywords || "");
        const robots = esc(s.seo_robots || "index, follow");
        const theme = esc(s.seo_theme_color || "#061824");
        const canonical = esc((s.seo_canonical_url || `${url.origin}/`).trim());
        const ogImgRaw = (s.seo_og_image || "/images/hero-home.jpg").trim();
        const ogImg = esc(ogImgRaw.startsWith("http") ? ogImgRaw : `${url.origin}${ogImgRaw}`);
        const tw = esc(s.seo_twitter_handle || "");

        const seoBlock = [
          `<title>${title}</title>`,
          `<meta name="description" content="${desc}" />`,
          kw ? `<meta name="keywords" content="${kw}" />` : "",
          `<meta name="robots" content="${robots}" />`,
          `<meta name="theme-color" content="${theme}" />`,
          `<link rel="canonical" href="${canonical}" />`,
          `<meta property="og:type" content="website" />`,
          `<meta property="og:title" content="${title}" />`,
          `<meta property="og:description" content="${desc}" />`,
          `<meta property="og:url" content="${canonical}" />`,
          `<meta property="og:image" content="${ogImg}" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
          tw ? `<meta name="twitter:site" content="${tw}" />` : "",
          `<meta name="twitter:title" content="${title}" />`,
          `<meta name="twitter:description" content="${desc}" />`,
          `<meta name="twitter:image" content="${ogImg}" />`,
        ]
          .filter(Boolean)
          .join("\n  ");

        html = html.replace(/<!--\s*SEO_META_START\s*-->[\s\S]*?<!--\s*SEO_META_END\s*-->/, `<!-- SEO_META_START -->\n  ${seoBlock}\n  <!-- SEO_META_END -->`);
        const h = new Headers(assetRes.headers);
        h.set("Content-Type", "text/html; charset=utf-8");
        h.set("Cache-Control", "no-store");
        return new Response(html, { status: 200, headers: h });
      }

      return redirect("/");
    } catch (err) {
      console.error("[Store Worker Error]", err);
      return json({ error: "Internal server error" }, 500);
    }
  },
};
