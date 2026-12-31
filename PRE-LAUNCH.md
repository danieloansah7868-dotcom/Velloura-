# VELLOURA — pre-launch checklist (live customer orders)

Last checked: **2026-12-31** · branch `arena/b7bb124a-velloura` · production domain `https://vellouracollection.com` + payment access-code fix.

This is the Velloura version of the older pre-launch checklist. Several items from that
older list no longer apply to this codebase: there is no `adminPassword`, no `sellerKey`
or `seller_auth` table, and no `bookings` table. Seller Center uses real Supabase Auth
plus an `admin_users` allowlist and database row-level security. Do not re-add those
old credentials.

**Short version:** the storefront, catalog, SEO pages and database schema are built and
passing all 52 local checks. Three external things stand between the current site and
real customer orders:

1. Onboard **Velloura** as a tenant on Valmont-Pay and set `VALMONTPAY_TENANT_SECRET_KEY` in Vercel (payments).
2. Confirm the Supabase project in `js/config.js` (`tslvalxmctnjimrbbvsd`) is live and run the SQL setup there (orders/products/admin login).
3. Point `vellouracollection.com` DNS at Vercel (the domain is already added to the Vercel project), then optionally enable Google Sign-In and set the Supabase Auth site URL to `https://vellouracollection.com`.

---

## 1. Payment integration (MTN MoMo, Vodafone Cash, AirtelTigo, card)

### What the code does now

* `js/checkout.js` saves the order (`VEL-####`) to `public.orders` first, then shows an
  **Order received** screen with a **Pay now** button and a WhatsApp fallback.
* Clicking **Pay now** calls `POST /api/valmont-pay` (`api/valmont-pay.js`, a Vercel
  serverless function). That function holds the Valmont-Pay tenant secret on the server,
  calls `https://valmontpay.app/api/transaction/initialize`, and returns
  `pay.html?access_code=ac_…` for the browser to open.
* `js/config.js` has `valmontPayUrl: "https://valmontpay.app"` and
  `valmontPayEndpoint: "/api/valmont-pay"`. **No payment secret is in the browser.**
* Customer **email is required** at checkout: Valmont-Pay requires `email` to mint an
  access code and to send the receipt.

> **Why the old checklist step is wrong:** pasting
> `valmontPayUrl: "https://valmontpay.app/pay/YOUR_MERCHANT_SLUG"` does not work.
> The old unsigned `pay.html?amount=…&merchant=…` flow is **retired** in Valmont-Pay
> production: it renders *"Payment Link Invalid"* and charges nothing. The only public
> path is `pay.html?access_code=…`, minted server-side. See
> `docs/tenant-integration.md` in the `Valmont-pay` repository.

### Owner steps

1. **Add the Velloura tenant** at `https://valmontpay.app/admin-login.html` →
   `tenants.html` → **Add Tenant**:
   * Slug: `velloura` (lowercase), display name: `VELLOURA`.
   * **Allowed domains:** keep `valmontpay.app`, add `vellouracollection.com` and
     `velloura.vercel.app` (plus any Vercel preview domain if previews should pay).
   * Environment: **Live**. Add Velloura's notification phone/email if she should get
     her own receipt messages; set a Paystack subaccount if payouts settle separately.
   * **Copy the three secrets shown once** (`secret_key_1`, signing secret, etc.).
2. **Set the Vercel environment variables** on project `velloura` (Vercel → Settings →
   Environment Variables, all environments):
   * `VALMONTPAY_TENANT_SECRET_KEY` = the tenant's `secret_key_1` (secret).
   * `VALMONTPAY_CALLBACK_URL` = `https://vellouracollection.com/track.html` (optional; only
     after `vellouracollection.com` is connected and allowlisted for the tenant — otherwise leave
     unset so the gateway uses its own confirmation page).
3. **Verify the tenant** with the checks in `docs/tenant-onboarding-checklist.md` §4
   (`GET /api/tenants/velloura`, bearer verify call, GHS 1.00 initialize).
4. **Test purchase:** on the deployed site, add an item, check out with a real Ghana
   phone + email, tap **Pay now**, and pay **GHS 1.00** with MTN MoMo and with card.
   Confirm the transaction appears on `valmontpay.app/dashboard.html`, the receipt is
   sent, and the merchant gets notified. If Pay now shows *"Online payment is not
   enabled yet"*, the Vercel env var is missing or the deploy predates `api/`.

---

## 2. Google Sign-In for customers (optional)

### What the code does now

* `account-login.html` and `js/account-login.js` show **Continue with Google** on both
  login and register panels, wired to `loginWithGoogle()` in `js/customers.js`.
* `loginWithGoogle()` calls Supabase `signInWithOAuth({ provider: "google" })` and
  returns to `account-login.html?next=…`. Email/password accounts and guest checkout
  work without Google, so this is optional before launch.

### Owner steps

1. **Google Cloud Console → Credentials** → create an **OAuth 2.0 Client ID**
   (*Web application*). Under **Authorized redirect URIs** add:
   `https://tslvalxmctnjimrbbvsd.supabase.co/auth/v1/callback`
   Copy the **Client ID** and **Client Secret**.
2. **Supabase Dashboard → Authentication → Providers → Google**: toggle **ON** and paste
   the Client ID and Client Secret.
3. **Supabase → Authentication → URL Configuration**:
   * Site URL: `https://vellouracollection.com`.
   * Redirect URLs: `https://vellouracollection.com/**`, `https://*.vercel.app/**`.
   * Note: customer OAuth sign-up needs **Allow new users to sign up** left **ON**
     (this contradicts the older `DEPLOYMENT.md` §3 advice to disable signups — keep it
     on if Google customer accounts are wanted; the `admin_users` allowlist still keeps
     non-owner users out of Seller Center).
4. **Test:** tap **Continue with Google** on `account-login.html`, confirm redirect back
   to `account.html`, then confirm checkout pre-fills the customer's name/email.

---

## 3. Database & Supabase setup

### What the code does now

* `js/config.js` points at `supabaseUrl: "https://tslvalxmctnjimrbbvsd.supabase.co"`
  with publishable key `sb_publishable_d6HyDpoKRQiGiND_LH5Nxg_OMZhnK1M`.
* `supabase/setup.sql` creates `products`, `orders`, `admin_users`, `is_admin()`,
  `track_order()`, RLS policies and the public `product-images` storage bucket.
* `supabase/catalog-seed.sql` loads the 276 canonical fashion products (idempotent).
* `supabase/migrations/20260909_auth_catalog_alignment.sql` upgrades an existing live
  project and drops the obsolete `bookings` / `seller_auth` objects.
* **Access check (2026-12-31):** the connected Supabase account can see
  `VALMONT-PAY` and `Valmont-Gadgets`, but **not** `tslvalxmctnjimrbbvsd` (403).
  Confirm in the Supabase dashboard that `tslvalxmctnjimrbbvsd` still exists and belongs
  to the owner's account; if it was deleted or moved, create/connect the right project
  and update `supabaseUrl` + publishable key in `js/config.js`.

### Owner steps

1. **Fresh project:** run `supabase/setup.sql` in the SQL Editor, then
   `supabase/catalog-seed.sql`.
   **Existing tables:** follow `DEPLOYMENT.md` §1–2 and run
   `supabase/migrations/20260909_auth_catalog_alignment.sql`, then
   `supabase/catalog-seed.sql`.
2. **Authentication → Providers → Email:** enable. Create the owner's user with a new
   strong password (Authentication → Users → Add user) and confirm the email if needed.
3. Run `supabase/bootstrap-admin.sql` after replacing `OWNER_EMAIL` with that address.
4. Verify: `select count(*) from public.products` → **276**;
   `select * from public.admin_users` → owner only;
   `select to_regclass('public.bookings'), to_regclass('public.seller_auth')` → **null, null**.
5. Place a test order and confirm the row lands in `public.orders`, appears in Seller
   Center (`admin.html`), and resolves via `track.html` with order code + phone.

---

## 4. Security & admin credentials

| Old checklist item | Current state |
|---|---|
| Old plaintext seller password in `js/config.js` | **Gone.** Do not reintroduce. Seller Center (`login.html` → `admin.html`) uses Supabase Auth email + password; `scripts/validate.py` fails the build if the old `adminPassword`/`adminEmail` keys reappear. |
| `sellerKey` + `seller_auth` table | **Gone.** RLS allows only `admin_users` members to edit products, read/update orders, or upload to `product-images`. |
| `whatsappNumber: "233556555317"` | Still in `js/config.js` (`phoneDisplay: "055 655 5317"`). Verify it is the active WhatsApp Business line, international format without `+`. |

Owner actions: set a strong, private owner password in Supabase Auth; keep the
publishable anon key only in `js/config.js` (never a service-role or Valmont secret);
confirm no seller-sharing links or demo credentials exist anywhere.

---

## 5. Final store checks

| Item | Location | Status / what to check |
|---|---|---|
| **Delivery fees** | `js/delivery.js` (75 Greater Accra areas: GHS 25 near Pokuase, GHS 30 inner/far) | Confirm against rider rates. Seller Center → Delivery edits are **browser-local only** (`localStorage`), not synced to Supabase; change `js/delivery.js` and redeploy for a permanent change. |
| **Free delivery threshold** | `js/config.js` (`freeDeliveryThreshold: 500`) | GHS 500, consistent with `delivery-returns.html`; adjust here if needed. |
| **Products & photos** | `js/catalog.js`, `supabase/catalog-seed.sql`, `assets/products/`, `admin.html` | 276 fashion listings with photos and stock flags. Seller Center edits persist to Supabase for signed-in admins; confirm real stock numbers before launch. |
| **SEO pages** | `scripts/build-seo.py` → `p/`, `delivery-*.html`, type landings, `sitemap.xml` | Rebuild with `python3 scripts/build-seo.py`; `git status` should stay clean. Run `python3 scripts/validate.py` (52/52 checks). |
| **Custom domain** | Vercel project `velloura`, Spaceship DNS | `vellouracollection.com` is **added in Vercel and DNS is configured** (`A @ → 216.198.79.1`, `64.29.17.1`; `CNAME www → cname.vercel-dns.com.`; Vercel reports `misconfigured: false`, `http-01` challenge accepted). All site URLs/canonicals/sitemap use `https://vellouracollection.com`. Production serves the new domain + access-code payment code once this branch is merged to `main`. |
| **Social links** | Footers across all pages, `contact.html`, `about.html` | Instagram `@vellouragh` — confirm handle is active. |

---

## Verification commands

```bash
python3 scripts/validate.py        # 52 local checks (catalog, SQL, SEO, copy, secrets)
python3 scripts/build-seo.py       # regenerates p/, delivery-*.html, landings, sitemap
node --check js/checkout.js && node --check api/valmont-pay.js
```

Live checks that cannot be run from the repo: Supabase SQL/API checks and Seller Center
browser flows in `DEPLOYMENT.md` §8–9, Valmont-Pay GHS 1.00 MoMo/card test, and the
Google OAuth redirect test.
