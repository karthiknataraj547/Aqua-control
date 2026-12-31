# AquaControl Storefront & Separate Website Management Platform

This platform is **100% separated** from the IoT device backend & admin panel (`cloudflare-worker/`, `aquacontrol-db`).

- **Public Storefront (`/`):** Consumer luxury 3D scroll-driven promotional website & e-commerce catalog with zero hardware/tech jargon, realistic studio & lifestyle photography, shopping bag, promo codes, server-validated checkout, order tracking, concierge inquiries, newsletter, and dedicated store customer accounts.
- **Separate Website Admin (`/store-admin`):** Mandatory login gated by **Google Authenticator (TOTP 2FA)** with offline local SVG QR code (`/qr.js`). Manages Products CMS, Orders Fulfillment, Store Customers (isolated `store_users` DB), Promo Codes, Live Website Content CMS, Inquiries, Newsletter, and Audit Logs.
- **Separate Database (`aquacontrol-store-db`):** Schema in [`schema.sql`](schema.sql) — completely isolated from the IoT platform's `aquacontrol-db`.

## Run Locally

```powershell
cd "d:\water meter\store-platform"
npx.cmd wrangler dev --port 8787
```

- Storefront: `http://127.0.0.1:8787/`
- Separate Website Admin: `http://127.0.0.1:8787/store-admin`

## Deploy Separately to Cloudflare Workers

1. Create a **new** D1 database (do NOT reuse `aquacontrol-db`):
   ```powershell
   npx.cmd wrangler d1 create aquacontrol-store-db
   ```
2. Paste its returned `database_id` into [`wrangler.jsonc`](wrangler.jsonc).
3. Deploy:
   ```powershell
   npx.cmd wrangler deploy
   ```
4. Visit `/store-admin` once to set up your separate Website Owner password and scan the offline Google Authenticator QR code.
