# ReCare — Used Medical Devices Marketplace (frontend)

Vite + React + TypeScript frontend for the Used Medical Devices Marketplace,
wired to the **real backend API** — no mock data, no fake lists. Every screen
calls the endpoints in `~/workspace/used-medical-devices-marketplace/Controllers/`
(base `http://localhost:5000`, JWT `Bearer` from localStorage,
`{ success, data, message, errors }` envelope). The brand is **ReCare**
everywhere, and donations never go in the cart (separate verification flow).

## Run it

```bash
# 1. Start the backend first (on Tarek's Windows machine):
#    cd used-medical-devices-marketplace && dotnet run
#    API at http://localhost:5000, Swagger at http://localhost:5000/swagger

# 2. Install and run the frontend (port 5173 — already allowed by CORS):
npm install
npm run dev
```

Open http://localhost:5173. The marketplace loads without logging in
(`GET /api/devices` is public). Sign in with a demo account to test auth —
all demo accounts use password `Demo@1234`:
`buyer@demo.local`, `seller@demo.local`, `donor@demo.local`,
`beneficiary@demo.local`, `reviewer@demo.local`, `admin@demo.local`.

To point at a different API, copy `.env.example` to `.env` and set
`VITE_API_URL`.

## Who sees what (roles)

Roles come from `GET /api/auth/me` after login. The nav and the routes are
role-aware: a screen you don't have the role for never renders — the app
redirects you to the marketplace (or to sign-in if logged out). The backend
still enforces authorization server-side; this is only the frontend hiding
the wrong screens.

| Role | Sees |
| --- | --- |
| Not signed in | Marketplace (browse/search), Sign in, Create account |
| **User** — buyer / seller / donor / beneficiary (every new account) | Everything above, plus My dashboard (my orders, my donation requests, reviews I received), My devices, Add device, Cart & checkout, Messages, Notifications, Disputes, Delivery tracking, Reviews, My profile |
| **Reviewer** | Everything a User sees, plus the **Reviewer Dashboard**: cases queue (Medical + Technical) with filters and case detail (verify / reject / request-info / add note) |
| **Admin** | Everything a User sees, plus the **Admin Dashboard**: stats, listing approvals, donation approvals + fulfill, deliveries update, disputes resolve (incl. refund), users (suspend/unsuspend), identity verifications, payments, refunds, reports, audit log, settings, shipping fees |

Demo accounts (all password `Demo@1234`): `buyer@demo.local` (User),
`seller@demo.local` (User), `donor@demo.local` (User),
`beneficiary@demo.local` (User), `reviewer@demo.local` (Reviewer),
`admin@demo.local` (Admin). Sign in as the reviewer, then as the admin, to
see how the nav and the dashboards change.

## Run it over HTTPS

Plain HTTP (`npm run dev`) is the default and stays working. For HTTPS:

```bash
# 1. Trust the ASP.NET dev cert once (on the Windows machine):
dotnet dev-certs https --trust

# 2. Run the backend on both ports:
dotnet run --urls "http://localhost:5000;https://localhost:5001"

# 3. Run the frontend over HTTPS (port 5173):
npm run dev:https

# 4. Open https://localhost:5173 — accept the local dev-cert warning
#    in the browser if it appears (it is your own local server).
```

How it works: `vite.config.https.ts` adds Vite's `@vitejs/plugin-basic-ssl`,
which generates a self-signed dev cert **in memory** every time the server
starts. No private key or cert file is written to disk and none is committed
to the repo. Mixed-content rule: an HTTPS page may only call an HTTPS API, so
when the page is served over HTTPS the app uses `https://localhost:5001`
automatically (or whatever `VITE_API_URL` is set to in `.env`); over HTTP it
uses `http://localhost:5000`.

## What's built

**Phase 1 — Auth** (`src/pages/Login.tsx`, `Register.tsx`, `Profile.tsx`)
Sign in (with one-click demo accounts + forgot/reset password via the
`DEMO-RESET` token), register (`POST /api/auth/register`), profile view/edit
(`GET/PUT /api/users/me`) and identity verification
(`POST /api/users/me/identity-verification`). A 401 clears the token and
sends the user back to sign-in. Routes are role-aware in `src/App.tsx`.

**Phase 2 — Marketplace** (`Marketplace.tsx`, `AddDevice.tsx`, `MyDevices.tsx`)
Browse + search (`q`), filters (listing type, brand, min/max price,
condition, governorate, city), sort (`newest` / `price_asc` / `price_desc`),
listing-detail modal (add to cart for Sale, request donation, message seller —
never for your own listing). Add device (`POST /api/devices`, then
submit-for-review), my devices with status.

**Phase 3 — Buy / Donate** (`Cart.tsx`, `Donate.tsx`, `Dashboard.tsx`)
Cart is local state + localStorage, Sale devices only. Checkout creates one
order per device, shipping quoted per item
(`GET /api/shipping-fees/quote`), total = price + shipping, commission 0%
shown; payment goes to the real `POST /api/orders/{id}/pay` endpoint — the
backend simulates it with MockGateway (no real money moves, card data is not
stored). The card fields are prefilled with the standard test card
`4242…4242` for the demo and are editable. Donation requests
(`POST /api/donations/{deviceId}/requests`) are a separate flow with
identity + medical document URLs. Dashboard: my orders (pay / cancel /
inspect-accept-or-reject), my donation requests, reviews received.

**Phase 4 — Dashboards + missing screens**
- Delivery tracking (`Deliveries.tsx`) — by order or donation request, with
  a status timeline (Created → Collected → InTransit → DeliveryAttempt →
  Delivered → Accepted).
- Disputes (`Disputes.tsx`) — create, list, detail, add evidence
  (Open → Resolved only, per the backend).
- Messaging (`Messages.tsx`) — conversations list + thread + start by user ID
  (route is `/api/messages`, not `/api/conversations`).
- Notifications (`Notifications.tsx`) — list, mark one / mark all read.
- Reviews (`Reviews.tsx`) — create after a Completed order or Fulfilled
  donation only (backend rule), my reviews, reviews of a user.
- Reviewer (`Reviewer.tsx`) — cases list with filters, case detail,
  verify / reject / request-info / add note (Medical + Technical cases).
- Admin (`Admin.tsx`) — tabbed: Overview, Listings (approve/reject),
  Donations (approve/reject/fulfill), Deliveries (manual status update),
  Disputes (resolve, incl. refund), Users (suspend/unsuspend), Identity
  verifications, Payments, Refunds, Reports, Audit log, Settings, Shipping
  fees.

Shared code: `src/lib/api.ts` (fetch client, envelope, Bearer JWT, 401
handling), `src/lib/types.ts` (DTOs mirroring the backend), `src/lib/auth.tsx`
(session), `src/lib/cart.tsx` (Sale-only cart), `src/lib/i18n.tsx`
(Arabic/English), `src/components/ui.tsx` (shared UI + delivery timeline).

## Language (Arabic / English)

The header has an always-visible **عربي / English** toggle. No library:
a small `LanguageContext` + dictionaries in `src/lib/i18n.tsx` (343 keys,
every key in both languages — TypeScript enforces it). Arabic switches the
whole page to full RTL (`document.dir = 'rtl'`, `lang='ar'`); English is LTR.
The choice is saved in localStorage (`recare_lang`) and survives reload;
default is English (matching the Figma). Only UI text is translated — data
from the API (device names, user names, …) is shown as-is.

## Responsive (all devices / screen sizes)

Mobile-first CSS in `src/App.css`, breakpoints **640px** (tablet) and
**1024px** (desktop), plus 1440px for wide screens. On phones (<768px) the
nav collapses behind a hamburger (☰) and the language toggle stays visible
in the header bar; the marketplace grid is 1 column on phones, 2 on tablets,
3 on desktop, 4 on wide screens; filters stack to 1 column; forms are
full-width with 44px tap targets and 16px inputs (stops iOS Safari zooming);
tables scroll inside their card instead of overflowing the page; the admin
tabs scroll horizontally; modals become full-width bottom sheets.
`index.html` has the viewport meta tag. Layout was checked mentally at
360px (Android phone), 768px (tablet), 1280px and 1920px (desktop/Mac), in
both Arabic RTL and English LTR — no fixed pixel widths that overflow, no
page-level horizontal scrolling. Same ReCare styling, just fluid.

## Known limitations

- The API runs only on Tarek's Windows machine at `localhost:5000`
  (`:5001` for HTTPS). Nothing here can be tested against a live API from
  this machine — run the backend with `dotnet run` and test in the browser.
- Payment is simulated by the backend's MockGateway: no real money moves.
  A real gateway (Paymob / Fawry) would replace it on the backend.
- Device photos are a URL field (`photoUrl`) — there is no upload endpoint,
  so the add-device form takes a photo URL.
- No rental, no cash on delivery, no delivery-agent role — per the project
  BRD (sale + donation only, admin updates deliveries manually).
- Build is `npm run build` (`tsc -b && vite build`); strict TypeScript
  (`noUnusedLocals`, `verbatimModuleSyntax` — use `import type` for types).
