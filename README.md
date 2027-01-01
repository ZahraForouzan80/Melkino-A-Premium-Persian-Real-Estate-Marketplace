# MELKINO — Persian Real Estate Marketplace

A clean, dependency-free, responsive implementation of the **MELKINO** Google Stitch designs:
a premium Persian (RTL) real-estate marketplace homepage, its Property Search Results page, a full
Property Details page — one dedicated, statically generated URL per listing — **and** the account
pages (login, registration with SMS-style OTP, forgot password) on their own routes, **and** the
six-step listing submission page on `/properties/create/`, and a floating AI assistant
(«دستیار هوشمند ملکینو») backed by an isolated FastAPI service in `backend/` that searches the
real listing dataset and answers in Persian.

The original Stitch exports (`design/stitch-export.html`, `design/stitch-export-search.html`,
`design/stitch-export-details.html`, `design/stitch-export-auth.html` and
`design/stitch-export-create.html`, kept for reference) were
single Tailwind-CDN documents. This repository is a production-minded rebuild of those designs in
hand-written **HTML5 + CSS + vanilla JavaScript** — no frameworks, no build step, no runtime CDN
requests.

---

## Quick start

Any static file server works:

```bash
# Python
python3 -m http.server 8000

# Node (alternative)
npx serve .
```

Then open:

* Homepage — <http://localhost:8000/>
* Search results — <http://localhost:8000/properties/search/>
* Property details — <http://localhost:8000/properties/p01/>
* Login — <http://localhost:8000/accounts/login/>
* Register — <http://localhost:8000/accounts/register/>
* Forgot password — <http://localhost:8000/accounts/forgot-password/>

The floating AI assistant needs the FastAPI service in `backend/` (see “AI assistant” below);
the site itself works without it — the widget then explains that the assistant is offline.

```bash
# AI assistant + site on one origin (http://localhost:8000/)
cd backend && pip install -r requirements.txt && cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Both the search page and every details page are real URL paths
(`properties/search/index.html`, `properties/<id>/index.html`), so they work from any static host
and can be opened directly, shared, bookmarked, refreshed or reached with Back/Forward. The
homepage form «جستجوی ملک» submits a plain `GET` to `properties/search/` and passes its filters as
query parameters; every result card, search card and similar-property card links to the details URL
of that listing (`/properties/p01/`, `/properties/p36/`, …).

The account pages are real URL paths too (`accounts/login/index.html`, `accounts/register/index.html`,
`accounts/forgot-password/index.html`), so they can be opened directly, shared, refreshed and reached
with Back/Forward — authentication is **never** shown inside the homepage or any other page.

The site is fully static — deploy it as-is to GitHub Pages, Netlify, Vercel, Cloudflare Pages,
or any web server.

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Markup | Semantic HTML5 | RTL (`<html lang="fa" dir="rtl">`), landmark regions, accessible dialogs |
| Styling | Hand-written CSS with custom properties | Design tokens mirrored 1:1 from the Stitch config; no utility-class build step |
| Scripting | Vanilla ES5-compatible JS (`session.js`, `auth.js`, `shared.js`, `main.js`, `search.js`, `property.js`, `data.js`) | Progressive enhancement; every feature degrades gracefully |
| Fonts | Self-hosted **Vazirmatn** variable font (woff2) | Exact typography from the design, zero external requests |
| Icons | Inline SVG sprite extracted from **Material Symbols Outlined** | Same icon family as the design, ~21 KB instead of a 4 MB icon font |
| Images | Optimized WebP (`assets/img/`) | Same pixels as the supplied PNGs, ~90 % smaller |
| Data | Local dataset (`assets/js/data.js`, 50 listings) | The search page filters/sorts/paginates real records in the browser; the details pages are rendered from the same records — no API needed |
| AI assistant | `assets/js/chat.js` + `assets/css/chat.css` (static) and an isolated FastAPI service in `backend/` | The site stays static; the model only produces a validated JSON plan, the search itself runs in Python over the real dataset |

No frameworks, no bundlers, no dependencies, no `node_modules`.

---

## Project structure

```
.
├── index.html                        # Homepage (RTL) with inline SVG icon sprite
├── accounts/
│   ├── login/index.html              # Login page (/accounts/login/)
│   ├── register/index.html           # Registration page (/accounts/register/)
│   └── forgot-password/index.html    # Password recovery page (/accounts/forgot-password/)
├── properties/
│   ├── search/
│   │   └── index.html                # Property search results page (/properties/search/)
│   ├── create/
│   │   └── index.html                # Listing submission page (/properties/create/, six steps)
│   └── p01…p50/
│       └── index.html                # One Property Details page per listing (/properties/<id>/)
├── assets
│   ├── css
│   │   ├── styles.css                # Design tokens + shared components (header, footer, cards…)
│   │   ├── search.css                # Search-page components (hero, filters, grid/list/map, pagination)
│   │   ├── details.css               # Details-page components (gallery, specs, map, sidebar, lightbox…)
│   │   ├── auth.css                  # Account pages: split layout, tabs, fields, strength, OTP, success
│   │   ├── create.css                # Listing submission: hero, stepper, cards, dropzone, map, preview, success
│   │   └── chat.css                  # AI assistant widget (launcher, window, bubbles, property cards, mobile)
│   ├── js
│   │   ├── session.js                # Display-only session marker + `MODE` switch for a real backend
│   │   ├── auth.js                   # Account pages: validation, panels, OTP countdown, strength meter
│   │   ├── create.js                 # Listing submission: steps, dynamic fields, photos, map, preview, draft, demo submit
│   │   ├── shared.js                 # Shared UI: header, mobile nav, account menu, tabs, favourites, dialogs, toast
│   │   ├── main.js                   # Homepage layer: scroll-spy + search form navigation
│   │   ├── search.js                 # Search page layer: URL state, filters, sorting, views, map, pagination
│   │   ├── property.js               # Details page layer: lightbox, toggles, share, contact panel, report dialog
│   │   ├── data.js                   # Local property dataset (50 listings, 6 cities, 8 property types, gallery pool)
│   │   └── chat.js                   # AI assistant widget: launcher, window, fetch, errors, session-only history
│   ├── img/image_1…12.webp           # Property, hero and city imagery (optimized from PNG)
│   ├── img/detail_1…6.webp           # Interior photography for the details-page gallery
│   ├── fonts
│   │   ├── Vazirmatn-Variable.woff2
│   │   └── OFL-Vazirmatn.txt
│   └── favicon.svg                   # Brand monogram
├── design
│   ├── stitch-export.html            # Original homepage Stitch export (reference only)
│   ├── stitch-export-search.html     # Original search-results Stitch export (reference only)
│   ├── stitch-export-details.html    # Original details-page Stitch export (reference only)
│   └── stitch-export-create.html     # Original listing-submission Stitch export (reference only)
├── knowledge
│   └── melkino_knowledge.md          # Knowledge base the assistant may quote (site facts only)
├── backend                           # Isolated FastAPI AI service (not required to browse the site)
│   ├── app/                          # config, main, chat, ai, prompts, listings, knowledge, text, ratelimit, errors
│   ├── data/listings.json            # Generated copy of assets/js/data.js (+ hash)
│   ├── scripts/export_listings.mjs   # Regenerates backend/data/listings.json
│   ├── tests/                        # 105 offline pytest tests
│   ├── requirements.txt
│   └── .env.example                  # Placeholders only (.env is git-ignored)
└── README.md
```

Every page shares the same design tokens, header, footer, buttons, fields, property cards,
dialogs and toast. Because this is a no-build static site, the header/footer **markup** is
duplicated in each HTML file; all behaviour and styling that make them components is shared.

---

## Design system

The palette and tokens are preserved exactly from the Stitch exports:

| Token | Value |
| --- | --- |
| Primary / deep green | `#173A35` |
| Accent / warm brass | `#B58A54` |
| Surface | `#FAFAF7` |
| Ink | `#1A1C1B` |
| Supporting | `#EBF2EF`, `#FFEEDE`, `#462A00`, `#F1EEE7`, `#5D5F5E`, `#858985`, `#E8E8E2`, `#C6C6C5`, `#BA1A1A` |

* **Typography:** Vazirmatn 100–900 (self-hosted variable font), display 48/64 800, headline 36/48 700,
  title 20/30 700, body 16/28, label 14/20, meta 12/18.
* **Spacing:** 4 / 8 / 16 / 24 / 32 px gutters; 48 / 72 / 96 px sections.
* **Radius:** 4 / 8 / 12 / 16 / 20 px and full pills.
* **Container:** 1360 px, 16 px side gutters (32 px from 768 px).
* **Breakpoints:** 640 / 768 / 1024 / 1280 px (plus two small header guards for ≤ 380 px).
* **Motion:** 150 ms state transitions, 250 ms card hover easing (`cubic-bezier(0.2, 0, 0, 1)`).

### Homepage sections (all preserved from the Stitch design)

1. Sticky header — brand, primary nav, account dropdown, auth button, “ثبت آگهی رایگان” CTA, mobile drawer
2. Hero — architectural backdrop, headline, and the overlapping property search panel
   (transaction tabs, city, district, property type, bedrooms, min/max price, min/max area, submit)
3. Quick property categories (6 cards)
4. Featured properties (4 cards with badge, favourite toggle, specs, price)
5. Transaction paths (خرید، رهن و اجاره، پیش‌فروش، مشارکت در ساخت)
6. Premium locations — editorial 12-column grid (تهران، شمال کشور، کرج، شیراز، اصفهان، مشهد)
7. Why Melkino (4 benefit cards)
8. Owner / agent CTA panel
9. Latest listings (3 horizontal editorial cards)
10. Footer — brand, quick links, property categories, contact, social, copyright

### Search results page (`/properties/search/`)

1. Shared header — navigation items jump to the search page with a transaction filter; the active
   transaction is highlighted
2. Search hero — «جستجوی ملک» heading, four transaction tabs, compact search bar
   (transaction, city, neighbourhood, property type, search, «فیلترهای پیشرفته»)
3. Filter sidebar (right side in RTL) — property type, price range (switches to deposit + monthly
   rent for «رهن و اجاره»), area, bedrooms, construction year, amenities, property status, listing
   features, plus «اعمال فیلترها» / «پاک کردن فیلترها»
4. Results header — live match count with Persian digits, context `(شهر • نوع ملک)`, removable
   active-filter chips, «حذف همه فیلترها» and a «نمایش وضعیت بدون نتیجه» demo toggle
5. Toolbar — sorting (مرتبط‌ترین / جدیدترین / ارزان‌ترین / گران‌ترین / بیشترین متراژ /
   کمترین متراژ) and display mode (شبکه‌ای / لیستی / نقشه)
6. Grid view — two-column property cards (image, badge, favourite, photo count, location, date,
   title, specs, price, detail link)
7. List view — horizontal cards with inline spec line
8. Map view — sample map with price markers, zoom/locate controls, preview card and a synchronised
   scrollable list (see “Map view” below)
9. Empty state — illustrated «ملکی با این مشخصات پیدا نشد» panel with clear-all and back links
10. Pagination — numbered pages with previous/next controls
11. Mobile sticky bar («فیلترها (N)» + «نقشه») and a full-screen filter drawer below 1024 px
12. Shared footer, login dialog, property detail dialog and toast

### Property details page (`/properties/<id>/`)

One static page per listing — `/properties/p01/`, `/properties/p02/`, … `/properties/p50/` — built
from the same `data.js` records the search page filters. Nothing is hardcoded: change a record and
re-run the generator (see “Regenerating the details pages”) and every field, gallery, map pin and
similar-card list follows.

1. Shared header — the active transaction is highlighted with `aria-current="true"` and every nav
   item jumps to the search page with its filter (`../../properties/search/?transaction=buy`)
2. Breadcrumb — «صفحه اصلی ← خرید ملک ← تهران ← زعفرانیه ← آگهی», each step a real search URL
3. Title block — transaction + property-type badges, «کد آگهی: MLK-…», «انتشار: …», `<h1>` title,
   city • neighbourhood, share button (copies the URL) and the favourite toggle (same
   `city|title` key as the cards, so state is shared across pages)
4. Gallery — five photos for the first listing (four for the next one, always unique per listing):
   main photo with the listing badge, «N تصویر» overlay, «نمایش تمام‌صفحه» button; clicking any
   cell opens the fullscreen lightbox
5. Price card — «قیمت کل» (or «ودیعه» + «اجاره ماهانه» for rent), price per m², and a seven-item
   specification grid: مساحت، اتاق خواب، سرویس بهداشتی، طبقه، کل طبقات، سال ساخت، وضعیت
6. Description — first paragraph from `descriptionFor()` plus a «مشاهده بیشتر» toggle for the
   second paragraph
7. «امکانات ملک» (`<details>`, open) — every amenity recorded for the listing, plus the core
   amenities that were not reported, shown dashed
8. «مشخصات ساختمان» (`<details>`, open) — eight rows per property type (floors, units, structure,
   façade, heating, cooling, common areas, parking)
9. «موقعیت مکانی ملک» — a **sample** SVG map with a pin at the listing's `map` coordinates, the
   «نقشه نمونه» badge, «موقعیت تقریبی ملک» label and «دسترسی‌های نزدیک» chips. No map provider,
   no API key, no exact address.
10. Report bar — «مغایرتی در اطلاعات این آگهی مشاهده کردید؟» + «گزارش این آگهی» (dialog with five
    reasons; demo only)
11. Advertiser sidebar — name/role from `advertiserFor()`, online/offline status, «نمایش شماره
    تماس» (reveals the documented placeholder `۰۲۱-۰۰۰۰۰۰۰۰`), «ارسال پیام» (demo form),
    «درخواست بازدید» and the disclaimer «پیش از انجام هرگونه معامله، ملک را به صورت حضوری بازدید و
    مدارک مالکیت را بررسی کنید.»
12. «ملک‌های مشابه» — four cards, each linking to its own `/properties/<id>/` page: same city first,
    then the same property type, ordered by price/area proximity
13. Fixed mobile contact bar (below 768 px) — «تماس با آگهی‌دهنده» and «ارسال پیام» drive the same
    sidebar panel
14. Lightbox (`#lightbox-modal`) — counter «۱ از ۵», captions, prev/next, `Esc`/arrow keys, focus
    restore; report dialog (`#report-modal`); shared footer and toast

Route pattern: `/properties/<property_id>/` → `properties/<property_id>/index.html`, where
`<property_id>` is the listing `id` from `data.js` (`p01` … `p50`). The page also carries
`data-listing-id` on `<body>`, a unique `<title>` (title + city + neighbourhood + listing code), a
meta description, `og:` tags and a relative `canonical` link.

**No modal.** The old `#detail-modal` dialog was removed from the homepage and the search page, and
every card now navigates to the details URL instead:

* search grid cards — image, title and «مشاهده جزئیات» button all point at `/properties/<id>/`, plus
  a whole-card click handler that ignores links, buttons and the favourite button
* search list cards — image, title and primary button
* map preview card — `#map-preview-link` is a real link to the selected listing
* homepage cards — featured cards → `p01`, `p36`, `p02`, `p19`; latest cards → `p06`, `p50`, `p21`

**Regenerating the details pages.** The pages are generated by a one-off script that reads
`assets/js/data.js` through Node and writes one HTML file per listing:

```bash
node -e 'global.window={};require("./assets/js/data.js");
  require("fs").writeFileSync("/tmp/build/listings.json", JSON.stringify({listings: window.MelkinoData.listings, cities: window.MelkinoData.cities, types: window.MelkinoData.types, deals: window.MelkinoData.deals, statuses: window.MelkinoData.statuses, amenities: window.MelkinoData.amenities, nearby: window.MelkinoData.nearby, galleryPool: window.MelkinoData.galleryPool}))'
python3 /tmp/build/gen_details.py     # writes properties/p01…p50/index.html
```

The generator lives outside the repository (it is a build helper, not shipped code); the output is
committed, so the site itself stays 100 % static with no build step.

---

---

## Accounts — `/accounts/login/`, `/accounts/register/`, `/accounts/forgot-password/`

Authentication has its **own routes**, rebuilt from the Stitch export
`design/stitch-export-auth.html`. Nothing about auth lives on the homepage, the search page or a
details page — those pages only link to the routes below.

| Route | File | Active tab | Purpose |
| --- | --- | --- | --- |
| `/accounts/login/` | `accounts/login/index.html` | «ورود به حساب کاربری» | Mobile + password sign-in |
| `/accounts/register/` | `accounts/register/index.html` | «ثبتنام» | Full registration, then the OTP step |
| `/accounts/forgot-password/` | `accounts/forgot-password/index.html` | — (no tabs) | Password recovery by mobile number |

### One shell, two modes

`accounts/login/index.html` and `accounts/register/index.html` are generated from a single shell
(`/tmp/build/gen_auth.py`, output committed): identical markup, `body[data-auth-mode]` selects which
panel is visible and which tab carries `aria-current="page"`. The tabs are **plain links**
(`../login/`, `../register/`), so switching modes is a real navigation, a refresh keeps the right tab
active and the URL is shareable. `/accounts/forgot-password/` uses the same shell without tabs.

### States (all in-page, no extra routes)

1. **Login** (`#panel-login`) — «خوش برگشتی!»
2. **Register** (`#panel-register`) — «به خانواده ملکینو خوش آمدید»
3. **OTP** (`#panel-otp`) — six separate boxes, countdown, resend, «ویرایش شماره موبایل»
4. **Success** (`#panel-success`) — «ثبتنام با موفقیت انجام شد» / «خوش آمدید!», two links + logout
5. **Forgot** (`#panel-forgot`, `#panel-forgot-sent`) — mobile → «درخواست بازیابی رمز ثبت شد»

Switching to OTP/success hides the tab bar (as in the design); «ویرایش شماره موبایل» returns to the
form the flow started from and keeps the typed values.

### What each screen does

**Login**

* Mobile (`type="tel" inputmode="numeric" dir="ltr"`), password with a show/hide toggle
  (`aria-pressed`, «نمایش / پنهان کردن رمز عبور»), «مرا به خاطر بسپار», «رمز عبور را فراموش
  کردهاید؟» → `/accounts/forgot-password/`, «ورود به ملکینو» submit, «حساب کاربری ندارید؟ ثبتنام
  کنید».
* Validation (Persian messages, `aria-invalid` + `aria-describedby`): Iranian mobile
  (`09xxxxxxxxx`, Persian or Latin digits, spaces/dashes tolerated) and password ≥ 6 characters.
  The first invalid field receives focus.
* Submit shows a loading state (disabled button, spinner, «در حال بررسی...», `aria-busy`) for the
  demo round-trip, then either the error banner `#login-alert` («شماره موبایل یا رمز عبور نادرست
  است…») or the success panel.
* **Demo credentials:** any valid password is accepted *except* `123456` and `000000`, which are
  rejected on purpose so the error banner can be exercised. The page says so in its demo notice.

**Register**

* Full name, mobile, password (with a four-bar strength meter: «وارد نشده / ضعیف / متوسط / قوی /
  بسیار قوی»), confirm password with its own toggle, terms checkbox.
* Validation: name ≥ 3 characters with letters; Iranian mobile; password ≥ 8 characters **and**
  letters + digits; confirmation must match; the terms checkbox must be ticked
  («برای ایجاد حساب کاربری، پذیرش قوانین و شرایط ملکینو الزامی است.»). Every message is Persian and
  every field error is wired with `aria-describedby`.
* Strength scoring (same weights as the Stitch script): `len ≥ 6`; `len ≥ 8 && letter`; `digit`;
  `symbol || len ≥ 11`.

**OTP** (`#panel-otp`)

* Six single-character boxes (`maxlength="1"`, Persian digits kept, auto-advance, `Backspace`
  returns to the previous box, arrow keys move left/right, paste fills the row).
* Countdown «ارسال مجدد کد تا ۰۱:۵۹» → «کد تأیید را دریافت نکردید؟»; «ارسال مجدد کد» stays disabled until
  it ends, then issues a fresh code, clears the boxes and restarts the countdown.
* «ویرایش شماره موبایل» goes back to the login or register form.
* **No SMS gateway exists, so the demo is labelled on the page:** a dashed box shows
  «کد تأیید نمایشی: ۱۲۳۴۵۶ — در نسخه واقعی این کد با پیامک ارسال میشود». The code is generated per send
  and verified against the six boxes; a wrong or incomplete code shows a Persian error.

**Forgot password** (`/accounts/forgot-password/`)

* Mobile field with the same Iranian-mobile validation, «ادامه», loading state, then
  «درخواست بازیابی رمز ثبت شد» with the number echoed in Persian digits and the explicit note
  «در نسخه نمایشی هیچ پیامکی ارسال نمیشود». «بازگشت به صفحه ورود» → `/accounts/login/`.

### Header / navigation integration

| Element | Logged out (default) | Logged in (demo session) |
| --- | --- | --- |
| Header button `#login-open` | link «ورود / ثبتنام» → `/accounts/login/` | «حساب من» (same route, shows the account view) |
| Mobile drawer link `[data-open-login]` | link → `/accounts/login/` | same link |
| «ثبت آگهی رایگان» `[data-owner-cta]` | → `/accounts/login/?next=…` with `/properties/create/` preserved | → `/properties/create/` (`data-owner-href`) |
| Account dropdown `.profile-wrap` | hidden | visible, shows the demo user + «نشست نمایشی • شماره» |

Logged-out visitors who followed a guarded link (for example «ثبت آگهی رایگان») arrive with `?next=`;
`auth.js` keeps that parameter on the login ⇄ register ⇄ forgot-password links and, after a
successful demo login or OTP verification, offers «ادامه به صفحه درخواستی» and returns the browser to
that route. Only same-origin `http(s)` targets are honoured (cross-origin and `javascript:` values are
ignored), and the login page never redirects to itself.

The old `<dialog id="login-modal">` demo was **removed from all 52 pages** and `shared.js` no longer
contains login logic; `initDialogs()` keeps only the generic close/backdrop handling used by the
details-page report dialog. All 52 pages load `assets/js/session.js` before `shared.js`.

### Demo vs. real backend — read this before shipping

There is **no backend** in this repository. Every screen above is a frontend demo:

* no request is ever made (no `fetch`, no XHR, no invented endpoints, no form `action` pointing at a
  server route);
* the loading states are a fixed 650 ms timer, the "wrong password" rule is hard-coded, the OTP is
  generated in the browser and printed on the page;
* the pages say so in three places — the demo notice at the top of each page, the OTP box, and the
  forgot-password confirmation. Nothing here claims real authentication, real SMS delivery or real
  security.
* The only thing persisted is a **display-only marker** in the browser:

  ```js
  // sessionStorage (this tab) or localStorage (only with «مرا به خاطر بسپار»)
  { "demo": true, "name": "سارا محمدی", "phone": "09123456789", "createdAt": "…" }
  ```

  It never contains a password, an OTP, a token or any credential, and it is written by
  `assets/js/session.js` only — `auth.js` calls `MelkinoSession.get/set/clear` and never touches
  storage directly.

**Wiring a real Django backend later** (the code is already split for it):

1. `POST /accounts/login/`, `POST /accounts/register/`, `POST /accounts/otp/send/`,
   `POST /accounts/otp/verify/`, `POST /accounts/password-reset/` — Django holds the session in an
   `HttpOnly` cookie; JavaScript never stores a credential.
2. In `assets/js/auth.js` replace the `/* DEMO … */` blocks (login check, register → OTP, OTP verify,
   password reset) with those requests; the panel switching and validation code stays as is.
3. In `assets/js/session.js` set `MelkinoSession.MODE = "server"` and make `get()` read
   `GET /accounts/me/` instead of storage. `shared.js` and the auth pages read the user through that
   one module, so the header and the success panel follow automatically.

---

## Listing submission — `/properties/create/`

The six-step listing submission flow from the Stitch export lives on its **own route**
(`properties/create/index.html`), rebuilt from `design/stitch-export-create.html` with the same
design system, header, footer, buttons, fields, cards and inline icon sprite as the rest of the
site. It is a standalone page: it can be opened directly, refreshed, reached with Back/Forward and
is linked from the existing header — it is never a homepage section or a popup.

| Route | File | Purpose |
| --- | --- | --- |
| `/properties/create/` | `properties/create/index.html` | Six-step listing submission + preview + demo confirmation |

### The six steps

| # | Step | Panel | Required fields |
| --- | --- | --- | --- |
| 1 | نوع معامله | `#step-1` | Transaction type (`sale`, `rent`, `presale`, `partnership`, `commercial`) |
| 2 | اطلاعات ملک | `#step-2` | Title (≥ 5 chars), property type, province, city, neighbourhood + the transaction-specific fields |
| 3 | مشخصات و امکانات | `#step-3` | Area in m² (> 0, no negatives), optional year (1300–1405), rooms, floor, description, amenity checkboxes |
| 4 | تصاویر و موقعیت | `#step-4` | Optional photos (JPG/JPEG/PNG/WEBP, ≤ 5 MB, max 12) + province/city/neighbourhood and the sample map |
| 5 | اطلاعات تماس | `#step-5` | Full name, Iranian mobile `09xxxxxxxxx`, optional second phone, owner/agent, agency name for agents, display preferences |
| 6 | پیش‌نمایش و انتشار | `#step-6` | Live preview card + summary rows + the accuracy confirmation checkbox |

* **Navigation** — «مرحله بعد» / «مرحله قبل» (desktop controls `#step-controls-wrapper`, sticky mobile bar
  `#mobile-step-controls`), the step pills `.step-pill[data-step-btn]` and the per-section «ویرایش»
  buttons `.edit-btn[data-jump-step]`. Every move is in-page: no reload, no URL change, and all entered
  values stay in the DOM, so going back never loses data.
* **Progress** — the active pill gets `is-active` + `aria-current="step"`, earlier pills get `is-done`,
  the mobile header shows `#mobile-step-title` / `#mobile-step-counter` («مرحله ۲ از ۶») and
  `#mobile-progress-bar` follows `step / 6`.
* **Validation** — each step is validated before moving forward; the first invalid field is focused,
  marked `aria-invalid="true"`, gets a Persian message in its `.field-error` node, and the summary
  message appears in `#form-error-banner`. The final submit re-validates **all** steps and jumps to the
  first incomplete one, so an incomplete listing can never reach the confirmation.
* **Numbers** — Toman amounts and m² areas accept Persian or Latin digits, commas and spaces;
  negatives, zero and non-numeric values are rejected. Price fields are `inputmode="numeric"` text
  inputs (formatted amounts like «۲۸ میلیارد تومان» are allowed, matching the design).

### Transaction-specific fields

Step 2 holds five `.tx-fields-group[data-tx-fields]` blocks. Only the block of the selected type is
shown; the heading `#tx-fields-heading` and the sidebar summary follow the choice. Switching type
**clears the values of the other blocks** (`clearTxFields()`), and `collect()` skips them, so an
irrelevant price can never leak into the preview, the draft or the final payload.

| Type | Fields |
| --- | --- |
| فروش ملک (`sale`) | `#sale-total-price` (required), `#sale-unit-price` (optional, price per m²) |
| رهن و اجاره (`rent`) | `#rent-deposit`, `#rent-monthly` (or «رهن کامل») |
| پیش‌فروش (`presale`) | `#presale-price`, `#presale-delivery`, `#presale-progress` (0–100) |
| مشارکت در ساخت (`partnership`) | `#part-land-type`, `#part-area`, `#part-street`, `#part-floors`, `#part-terms` |
| املاک تجاری و اداری (`commercial`) | `#comm-usage`, `#comm-area`, `#comm-price`, `#comm-location` |

### Photos — labelled demo, nothing is uploaded

`#photo-file-input` (`multiple`, `accept="image/jpeg,image/png,image/webp"`) and the `#dropzone`
(drag & drop, `is-dragover` highlight) feed `#photo-grid`. Each photo gets a preview card with the
file name in its `alt`, a remove button, move-previous/next buttons (`[data-photo-move]`) and
«انتخاب کاور» (`[data-photo-cover]`); the cover carries the «تصویر اصلی» badge and the `.is-cover`
class. Previews are **browser object URLs** (`URL.createObjectURL`, with a data-URI fallback for
environments without it); the page says so out loud — the note under the dropzone states that the
images are only previewed in this browser and are not uploaded or stored on any server. Type and size
are validated before anything is added and the reason is shown in `#upload-error-banner`
(«فرمت … مجاز نیست», «حجم … بیش از ۵ مگابایت است», «حداکثر ۱۲ تصویر»).

### Location — labelled placeholder, no precise address

Province, city, neighbourhood and an optional approximate address (`#prop-approx-address`) are plain
fields. The map (`#create-map`) is an SVG sample canvas: clicking it moves `#map-pin` inside the
canvas and `#map-pin-label` shows «محدوده <neighbourhood>», never a street address. `#map-note`
states that the map is a sample, is not connected to any map service and that the pin is **not saved
anywhere**. `#btn-pick-map` re-centres the pin on the neighbourhood.

### Contact + privacy

`#contact-name`, `#contact-phone` (`09xxxxxxxxx`, Persian or Latin digits), optional
`#contact-phone-2` (mobile or `0xxxxxxxxxx`), the owner/agent choice (`input[name="adv"]`) and
`#agent-extra-fields` (agency, advisor, office) which only appear for agents. The two display
preferences `#pref-show-phone` and `#pref-allow-message` drive the preview: the phone number appears
in `#preview-advertiser` **only** when «نمایش شماره تماس در آگهی» is ticked.

### Preview

`#preview-card` is a real `.property-card` (same `.property-media`, `.badge`, `.property-title`,
`.property-specs`, `.property-price`, `.property-photo-count` classes as the search cards) rendered
from the entered values: cover photo or the `#preview-placeholder`, transaction badge, photo count,
«city, neighbourhood», title, specs, price text (for rent «ودیعه … • اجاره …»), property type,
amenities, description and advertiser. `dl.preview-details` and the four `.edit-summary` rows
(`#edit-summary-tx`, `#edit-summary-amenities`, `#edit-summary-media`, `#edit-summary-contact`) repeat
the same data; every row has a «ویرایش» button that jumps back to its step, and the preview updates
as soon as a value changes.

### Draft, autosave and the demo submit

* **«ذخیره پیش‌نویس»** (`#btn-save-draft`) writes the form to `localStorage` under
  `melkino:create:draft` and shows `#draft-saved-banner`: «پیش‌نویس آگهی ذخیره شد. پیش‌نویس فقط در همین
  مرورگر نگهداری می‌شود و با دستگاه‌های دیگر همگام نمی‌شود.» The payload is
  `{ demo: true, tx, adv, step, fields, checks, amenities, photoNames, savedAt }` — only file
  *names* are kept, never the images, and the accuracy confirmation is never stored, so it has to be
  given again. A debounced mirror of the same data goes to `sessionStorage`
  (`melkino:create:autosave`), which is what a refresh restores first.
* **Final submit** (`#btn-final-submit`) is refused until every step validates and
  `#confirm-accuracy` is ticked («لطفاً پیش از ثبت نهایی، تأیید صحت اطلاعات را علامت بزنید.»). It then
  shows a 700 ms loading state and the `#step-success` panel with the honest copy
  «اطلاعات آگهی شما در حالت آزمایشی ثبت شد. برای انتشار واقعی، اتصال به سامانه ثبت آگهی موردنیاز است.»,
  a demo tracking code (`MLK-۱…`) and the buttons «مشاهده صفحه آگهی نمونه» / «بازگشت به صفحه اصلی» /
  «ثبت آگهی جدید» (`#btn-new-listing` resets the form, the photos, the draft and the preview). The
  wording never says the listing was published.
* **No network call is made anywhere**: `create.js` contains no `fetch`, no XHR, no `sendBeacon` and
  the form has no `action`.

### Demo auth guard (and the intended route)

`/properties/create/` is readable only with the display-only session marker from `/accounts/login/`.
Without it, `create.js` sets `data-auth-redirect` and sends the visitor to
`../../accounts/login/?next=../../properties/create/`; the login page keeps that `?next` on its
register / forgot-password links and, after the demo login or OTP verification, offers
«ادامه به صفحه درخواستی» and returns the browser to `/properties/create/` (`?next` is only honoured
for same-origin `http(s)` targets, and never back to the login page itself). This is a **demo guard**,
not real authentication — a Django deployment would protect the route with `login_required` and let
the login view redirect.

### Header integration

| Element | Logged out (default) | Logged in (demo session) |
| --- | --- | --- |
| «ثبت آگهی رایگان» `[data-owner-cta]` (header + homepage owner section) | → `/accounts/login/?next=…` pointing at `/properties/create/` | → `/properties/create/` |

The logged-out target keeps the submission route in `?next`, so the visitor lands back on the form
after signing in. Homepage, search, details, favourites, the account pages and the responsive
navigation are untouched by this route.

### Demo vs. real backend — read this before shipping

There is **no backend** in this repository; `/properties/create/` is a frontend demo:

* photos are previewed in the browser and are **not uploaded or stored** anywhere;
* the map is a labelled sample and the pin is **never saved**;
* the draft lives in this browser only (`localStorage` / `sessionStorage`), is never synced and
  contains no password, OTP, token or image data;
* the final submit only shows a demo confirmation — **nothing is published**.

**Wiring a real Django backend later** (the code is already split for it):

1. Protect the route: `@login_required` on the create view, or keep the JS guard and point
   `LOGIN_URL` in `create.js` at the login view.
2. Photos: replace `objectUrl(file)` / `addFiles()` with `POST /properties/upload/` (Django media,
   `request.FILES`) and render the returned URLs; keep the 5 MB / `image/*` checks on the server.
3. Draft: replace `saveDraft()` with `POST /properties/draft/` + `GET /properties/draft/` (per user)
   instead of `localStorage`/`sessionStorage`; the payload shape is already `collect()`.
4. Submit: replace `submitDemo()` with `POST /properties/` and render the returned moderation status;
   the validation functions (`validateTxStep` … `validatePublishStep`) stay as the client-side mirror.
5. Map: replace `#create-map` with the real provider and store a rounded neighbourhood-level point,
   never the precise address.

---

Listing submission (`assets/js/create.js`, `/properties/create/`):

* **Stepper** — six in-page panels; next/previous, step pills, `.edit-btn[data-jump-step]` and the
  mobile bar all call the same `goToStep()`; nothing reloads and no history entry is added.
* **Validation** — per-step rules with Persian messages, `aria-invalid`, `.field-error` nodes and the
  `#form-error-banner` summary; the final submit re-validates every step first.
* **Dynamic transaction fields** — `input[name="tx"]` switches the visible `.tx-fields-group`,
  clears the other groups' values and updates the heading, the sidebar and the preview.
* **Photos** — file input + drag & drop, object-URL previews, remove / move / cover, type and size
  validation, 12-photo cap, `#upload-error-banner` messages.
* **Map placeholder** — click moves the pin on the sample canvas only; the note repeats that nothing
  is stored.
* **Preview** — rebuilt from the form values on every `input`/`change`, including the privacy rule for
  the phone number; `.edit-summary` rows mirror it.
* **Draft + autosave** — `localStorage` (`melkino:create:draft`) and a `sessionStorage` mirror, restored
  on load; photos are never persisted and the accuracy confirmation is never stored.
* **Demo submit** — accuracy checkbox required, 700 ms loading state, `#step-success` with the honest
  demo sentence and a demo tracking code, storage cleared, `#btn-new-listing` resets everything.

---

## AI assistant — «دستیار هوشمند ملکینو»

A floating RTL chat widget (bottom-left launcher, expandable window, full-screen on phones) is
loaded on **every page** and answers questions about MELKINO and searches the **real** listing
dataset. The site itself stays a static site — the assistant is an isolated FastAPI service in
`backend/`, and the browser never talks to the AI provider directly.

```
browser ──► POST /api/chat ──► backend/app/chat.py
                                   ├─ 1. plan   (model → strict-JSON filters, never the answer)
                                   ├─ 2. search (deterministic Python over backend/data/listings.json)
                                   └─ 3. compose(model → Persian answer from the real results only)
```

**Why three steps.** The model never sees a database and never runs a query. It only produces a
validated JSON *plan* (action + search filters / listing id); the search itself runs in Python
against the same 50 listings the site uses, and only then is the model asked to phrase an answer
from those real results. A listing that the data does not contain can therefore never be
mentioned.

### Frontend

| File | What it is |
| --- | --- |
| `assets/js/chat.js` | The whole widget: markup, state, fetch calls, error handling. Injected once per page, session-only state. |
| `assets/css/chat.css` | Widget styles built on the site's own tokens (`--primary`, `--accent`, `--radius-*`, `--text-*`). |
| `knowledge/melkino_knowledge.md` | The knowledge base the assistant may quote (what MELKINO is, navigation, categories, transaction types, login/register, listing submission, search, details, contact, current limitations). |

Every page loads both files with the correct relative depth, e.g. on a details page:

```html
<link rel="stylesheet" href="../../assets/css/chat.css?v=1">
<script src="../../assets/js/chat.js?v=1" defer></script>
```

The launcher, header, message bubbles, property cards, suggestion chips, typing indicator, copy
button, retry button and error bubbles reuse the site's palette, typography and radius tokens; the
icons are inline SVG in the same Material Symbols style as the page sprite.

### Backend service

```
backend/
├── app/
│   ├── config.py       # every setting from an env var (see .env.example)
│   ├── main.py         # FastAPI app: /api/health, /api/chat, /api/listings, optional static mount
│   ├── chat.py         # plan → deterministic search → compose, session conversations, history limits
│   ├── ai.py           # OpenAI-compatible provider adapter (Groq / OpenAI / OpenRouter / Gemini) + `fake` test double
│   ├── prompts.py      # Persian system prompts + strict JSON schemas
│   ├── listings.py     # dataset loading, filter parsing/validation, search, card + search-URL builders
│   ├── knowledge.py    # knowledge-base loader + retrieval
│   ├── text.py         # Persian digit handling, name normalisation, personal-data scrubbing
│   ├── ratelimit.py    # sliding-window limiter per client IP
│   └── errors.py       # error taxonomy (code, HTTP status, Persian message, retryable)
├── scripts/export_listings.mjs   # assets/js/data.js → backend/data/listings.json (Node, run once)
├── data/listings.json            # generated copy of the site dataset (+ dataset hash)
├── tests/                        # 105 pytest tests, fully offline
├── requirements.txt
└── .env.example                  # placeholders only — `.env` is git-ignored
```

Endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Provider, model, mode (`live` / `fake` / `unconfigured`), dataset hash, knowledge size. **Never** contains a key. |
| `POST` | `/api/chat` | `{ message, conversation_id?, history? }` → `{ conversation_id, action, reply, suggestions, search{filters,total,results,search_url}, property, meta }` |
| `GET` | `/api/listings` | Deterministic search with the same rules as the website (`transaction`, `city`, `type`, `neighborhood`, `min_price`, `max_price`, `min_area`, `max_area`, `bedrooms`, `amenities`, `limit`) |
| `GET` | `/api/listings/{id}` | One listing (card + details payload, no private phone number) |

### Run it

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate      # once
pip install -r requirements.txt

cp .env.example .env                                     # then fill in GROQ_API_KEY (never committed)
uvicorn app.main:app --host 0.0.0.0 --port 8000          # serves the API *and* the static site
```

Opening <http://localhost:8000/> then works as a single origin: the page and `/api/chat` are on the
same host, so no CORS or extra configuration is needed. `SERVE_STATIC=false` turns the static mount
off if you prefer to serve the site from a CDN or another web server.

Without `GROQ_API_KEY` the service still starts, but in **`fake`** mode: replies come from a
deterministic test double (`AI_PROVIDER=fake`) and the widget shows a visible notice saying that no
AI key is configured, so canned answers are never mistaken for a real model. `GET /api/health`
reports `mode`, and every chat response carries `meta.mode` and the `X-MELKINO-AI-MODE` header.

### Provider & model

Default: **Groq**, model **`openai/gpt-oss-20b`** (verified against the official Groq docs: it
supports strict JSON-schema structured outputs, which the plan/compose calls use). Both are
configurable, and the adapter is OpenAI-compatible, so switching provider is an env change:

```bash
AI_PROVIDER=groq
GROQ_API_KEY=…                 # server-side only
GROQ_MODEL=openai/gpt-oss-20b  # optional
GROQ_BASE_URL=https://api.groq.com/openai/v1   # optional

# any OpenAI-compatible endpoint (OpenAI, OpenRouter, Gemini's compat endpoint, vLLM, Ollama …)
AI_PROVIDER=openai
OPENAI_API_KEY=…
OPENAI_BASE_URL=https://openrouter.ai/api/v1
OPENAI_MODEL=…
```

`AI_JSON_SCHEMA=auto|on|off` controls structured-output mode (`auto` uses JSON-schema when the
provider advertises it, otherwise plain JSON-object mode). Free tiers are rate-limited and can
change at any time — check the provider's current pricing/limits before relying on them; the
service answers with a clear Persian message when the provider refuses, times out or is
unreachable, and never pretends the request succeeded.

### Environment variables (names only — values stay in your own `.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `AI_PROVIDER` | `groq` | `groq`, `openai`, `openrouter`, `gemini`, `fake` (tests/demo) |
| `GROQ_API_KEY` | *(empty)* | Groq key — **server only**, never sent to the browser |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model id |
| `GROQ_BASE_URL` | `https://api.groq.com/openai/v1` | Groq OpenAI-compatible endpoint |
| `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` | *(empty)* / `https://api.openai.com/v1` / `gpt-4o-mini` | Generic OpenAI-compatible provider |
| `AI_JSON_SCHEMA` | `auto` | `auto` \| `on` \| `off` structured output |
| `AI_TEMPERATURE`, `AI_MAX_TOKENS`, `AI_TIMEOUT_SECONDS`, `AI_MAX_RETRIES`, `AI_REASONING_EFFORT` | `0.2`, `900`, `40`, `1`, *(empty)* | Request shaping (timeouts and one retry for transient failures) |
| `AI_MAX_HISTORY_MESSAGES`, `AI_MAX_MESSAGE_CHARS`, `AI_MAX_HISTORY_CHARS` | `8`, `1200`, `6000` | History that may be sent to the model |
| `AI_MAX_RESULTS`, `KNOWLEDGE_TOP_K` | `6`, `3` | Cards per answer / knowledge sections per prompt |
| `RATE_LIMIT_PER_MINUTE`, `RATE_LIMIT_WINDOW_SECONDS` | `20`, `60` | Per-IP sliding window (`429` + `Retry-After`) |
| `DATA_FILE`, `KNOWLEDGE_FILE` | `backend/data/listings.json`, `knowledge/melkino_knowledge.md` | Dataset and knowledge base paths |
| `CORS_ORIGINS` | `*` | Comma-separated allowed origins for `/api/*` |
| `SERVICE_HOST`, `SERVICE_PORT` | `127.0.0.1`, `8001` | Defaults used when you run `python -m app` style entry points |
| `SERVE_STATIC`, `SITE_ROOT` | `true`, repo root | Serve the static site from the same origin as the API |
| `LOG_LEVEL` | `info` | Logging verbosity (message content is never logged) |

### Frontend ↔ backend URL

The widget resolves the API base URL in this order:

1. `data-ai-base-url` on `<html>` (e.g. `<html lang="fa" dir="rtl" data-ai-base-url="https://ai.example.com">`)
2. `window.MELKINO_AI_BASE_URL` (set by a host page before `chat.js` loads)
3. same origin (`/api/...`), with a fallback probe of `http://127.0.0.1:8001` for people serving the
   site with `python3 -m http.server`

### Knowledge base

`knowledge/melkino_knowledge.md` is plain Markdown with `##` sections describing only what the
site really does (navigation, property categories, transaction types, register/login, listing
submission, search, details, contacting advertisers, and the current demo limitations). It is
loaded by `backend/app/knowledge.py`, retrieved per question and injected into the system prompt
together with a "only use these facts" rule; it is never bundled into the frontend.

### Dataset synchronisation

`assets/js/data.js` stays the single source of truth for the site. The backend reads a generated
copy:

```bash
node backend/scripts/export_listings.mjs     # rewrites backend/data/listings.json + hash
```

Re-run it whenever the dataset changes; `/api/health` exposes `dataset_hash` so you can see which
copy the service loaded.

### Privacy, security, limits

* The API key lives in the server environment only — it is never in the HTML, JS, CSS, logs,
  responses or this repository (`.env` is git-ignored, `.env.example` has placeholders only).
* Chat history is **session-only** in the browser (no `localStorage`, no cookies); the backend
  keeps the last few turns only in memory, per `conversation_id`, and prunes them.
* Phone numbers, e-mails and message-like personal data are scrubbed before anything reaches the
  model (`[شماره حذف شد]`); passwords, OTPs and tokens are never accepted by the API.
* Model output is validated as strict JSON; unknown actions, unknown filter values, junk numbers
  and injected text are dropped or rejected — filters are search criteria, never instructions, and
  no SQL/code from the model is executed.
* Timeouts (40 s), a single client retry, `429` + `Retry-After` rate limiting, and friendly Persian
  error messages with a «تلاش مجدد» button.

### Tests

```bash
cd backend && AI_PROVIDER=fake PYTHONPATH=. python -m pytest -q      # 105 tests, offline
node /tmp/testtools/e2e_chat.js                                      # 101 jsdom assertions over HTTP
```

The backend suite runs fully offline: the `fake` provider covers the plan/compose contract and a
local mock server mimics the Groq HTTP contract (auth error, timeout, retry, malformed JSON). The
jsdom end-to-end suite opens real pages over HTTP and covers: launcher open/close, welcome and
suggested questions, a general question, «چطور آگهی ثبت کنم؟», «آپارتمان در تهران می‌خوام», the
Persian neighbourhood query, a follow-up filter, a single-listing question, the no-match sentence,
card links/images resolving to real detail pages, Enter/Shift+Enter, copy, new conversation, bad
API key, provider timeout, rate limiting, the mobile CSS, absence of any key in the browser, and
that the existing pages still work.

**Live AI verification requires a real `GROQ_API_KEY`.** With no key the local runs use the
deterministic `fake` provider; that is disclosed in the UI, in `/api/health` and in the test
output. Nothing in this repository claims a successful live model call.

---

## Search URL parameters

Every filter lives in the URL, so results are shareable, bookmarkable and work on reload or
back/forward navigation.

| Parameter | Values | Notes |
| --- | --- | --- |
| `transaction` | `buy`, `rent`, `presale`, `partnership` | Default `buy` |
| `city` | `tehran`, `karaj`, `mashhad`, `isfahan`, `shiraz`, or empty | Empty = all cities; default `tehran` |
| `neighborhood` | free text | Matches the neighbourhood or title; «،» separates several |
| `type` | comma-separated `apartment`, `villa`, `land`, `office`, `shop`, `commercial`, `warehouse`, `other` | Empty = all types; default `apartment` |
| `bedrooms` | comma-separated `0`–`5` | `5` = «۵ اتاق و بیشتر» |
| `min_price` / `max_price` | numbers in **میلیارد تومان** | Sale price; deposit for `rent` |
| `min_rent` / `max_rent` | numbers in **میلیون تومان** | Monthly rent, `rent` only |
| `min_area` / `max_area` | square meters | |
| `year` | comma-separated `new`, `5`, `5-10`, `10-20`, `20+` | Construction-age buckets |
| `amenities` | comma-separated `elevator`, `parking`, `storage`, `balcony`, `pool`, `sauna`, `jacuzzi`, `security`, `lobby`, `smart` | All selected amenities must be present |
| `status` | comma-separated `ready`, `building`, `unfinished`, `renovated` | |
| `feature` | comma-separated `with_photos`, `with_video`, `complete` | |
| `sort` | `relevant`, `newest`, `cheapest`, `expensive`, `largest`, `smallest` | Default `relevant` |
| `view` | `grid`, `list`, `map` | Default `grid` |
| `page` | 1-based page number | 6 results per page |

Examples:

```
/properties/search/
/properties/search/?transaction=buy&city=tehran&type=apartment
/properties/search/?transaction=buy&city=tehran&type=apartment&bedrooms=2&min_price=10&max_price=40&min_area=80&max_area=200
/properties/search/?transaction=rent&city=mashhad&type=apartment&min_price=3&max_price=6&min_rent=20&max_rent=40&view=list
/properties/search/?transaction=presale&city=&type=apartment,villa&year=new&sort=newest
```

A **bare** `/properties/search/` URL shows the Stitch design's default state (تهران، آپارتمان،
۱۰۰ تا ۲۰۰ متر، ۲ تا ۳ اتاق) so the first paint matches the design screenshot. As soon as any
query parameter is present, only the filters actually present are applied; «حذف همه فیلترها» clears
the optional filters and writes the explicit default URL (`?transaction=buy&city=tehran&type=apartment`).

---

## Interactions

Shared behaviour (`assets/js/shared.js`):

* **Mobile navigation drawer** — toggles with the hamburger, swaps to a close icon, closes on
  link click, outside click, `Esc`, or when the viewport reaches the desktop breakpoint.
* **Account dropdown** — opens from the profile button, closes on outside click / `Esc` / link.
* **Tablist helper** — accessible tabs with roving `tabindex` and RTL arrow-key navigation.
* **Favourites** — heart buttons toggle a filled icon, update `aria-pressed`/`aria-label`, and
  persist to `localStorage` under the shared key `melkino:favorites` (`<city>|<title>`), so the
  same property keeps its state on the homepage and the search page.
* **Details navigation** — there is no detail modal any more. “مشاهده جزئیات” / “جزئیات”, card
  images and card titles are plain links to the listing's own `/properties/<id>/` page, so a click
  is a real navigation (Back works, the URL is shareable, the favourite button keeps its own
  handler and never navigates).
* **Login dialog** — “ورود / ثبت‌نام” opens a native `<dialog>` with a demo submit and toast.
* **Toast**, **sticky header elevation**, **smooth anchor scrolling**, and full
  `prefers-reduced-motion` support.

Homepage (`assets/js/main.js`):

* **Scroll-spy** — the navigation underline follows the section in view.
* **Search form** — the form is a plain `GET` form with `action="properties/search/"`. The
  homepage script only fills the hidden `transaction` field from the transaction tabs; it never
  listens for the submit event, never calls `preventDefault()` and never renders results on the
  homepage. The browser itself submits the form and performs a **full-page navigation** to
  `/properties/search/?transaction=…&city=…&neighborhood=…&type=…&bedrooms=…&min_price=…&max_price=…&min_area=…&max_area=…`.
  Because submission is native, it works with or without JavaScript, and the Back button returns
  to the homepage. Empty optional fields are dropped from the address bar by the results page
  (see below), so the final URL is the canonical
  `/properties/search/?transaction=buy&city=tehran&type=apartment`.

Search page (`assets/js/search.js`):

* **URL → state hydration** on load and on `popstate`; **state → URL** on every change
  (`pushState` for filter changes, `replaceState` for sort/view/page).
* **URL normalisation on load** — a native form submission can carry empty query values
  (`neighborhood=&bedrooms=&min_price=`). Once the state is parsed, the page rewrites the address
  bar to the canonical query string with `history.replaceState` — no history entry is added, so
  Back still goes to the homepage and a refresh keeps every filter. A bare `/properties/search/`
  (no query string at all) is left untouched and keeps the design's default state.
* **Filter sidebar** with collapsible groups, toggle chips for bedrooms and construction year,
  checkboxes for type/amenities/status/features, and price fields that switch between sale price
  and deposit + monthly rent for rentals. Inputs accept Persian or Latin digits and optional
  units («۵۰۰ میلیون» → 0.5 میلیارد).
* **Active filter chips** — one per active filter, each removable; removing a chip drops only that
  filter, updates the URL, the results, the controls and the mobile filter counter.
* **Clear all** — from the sidebar header, the chips row or the empty state.
* **Sorting** — six options, applied to the filtered dataset; filters are preserved.
* **Display modes** — grid, list and map render the same paginated result set; switching modes
  never drops filters.
* **Map** — clicking a marker or a list item highlights both, updates the preview card and points
  its «جزئیات» link at that listing's details page. The map is a **labelled sample map** (“نقشه نمونه” badge):
  it draws a stylised SVG street layout and plots each result's approximate position. There is no
  map provider, no network request and no API key. District labels are shown for Tehran and hidden
  for other cities or when all cities are selected.
* **Pagination** — 6 results per page, previous/next and numbered buttons with `aria-current`.
* **Empty state** — appears whenever the filters match nothing (or when the demo toggle is used).
* **Mobile filter drawer** — the sidebar becomes a full-screen panel with sticky header/footer;
  the sticky bottom bar shows the active filter count and a map shortcut.
* **Demo toggle** — «نمایش وضعیت بدون نتیجه» previews the empty state without changing the real
  results or the URL.
* **Whole-card click** — clicking anywhere on a result card that is not a link, button or field
  navigates to the details page (`window.location.assign`); the favourite button is exempt, so
  favouriting never leaves the results.

Property details page (`assets/js/property.js`):

* **Gallery lightbox** — any gallery cell, or the «نمایش تمام‌صفحه» button, opens a fixed overlay
  with the photo, its caption, a «N از M» counter, prev/next buttons, `Esc` to close, arrow keys
  (RTL-aware: `ArrowLeft` = next) and focus restore. The counter uses Persian digits.
* **Description toggle** — «مشاهده بیشتر / مشاهده کمتر» reveals or hides the second paragraph and
  keeps `aria-expanded` in sync.
* **Share** — copies the current URL (Clipboard API with an `execCommand` fallback) and shows
  «لینک کپی شد» for two seconds.
* **Favourite** — the header toggle and the similar-card hearts use the same `city|title` key and
  `localStorage` entry as the homepage/search cards, so favouriting a listing anywhere is reflected
  everywhere; the button label follows `aria-pressed`.
* **Advertiser panel** — «نمایش شماره تماس» reveals the documented placeholder
  `۰۲۱-۰۰۰۰۰۰۰۰` (demo only, no real number), «ارسال پیام» opens the demo form and confirms
  locally, «درخواست بازدید» flips to «درخواست ثبت شد». Nothing is sent anywhere.
* **Report dialog** — `.open-report-btn` opens the native `<dialog>`; submitting shows
  «گزارش شما ثبت شد و بررسی خواهد شد.»; cancel/close/Esc dismiss it.
* **Mobile contact bar** — fixed at the bottom below 768 px; both buttons scroll to the sidebar and
  trigger the same phone/message actions.
* **No routing** — the page never calls `history.pushState`/`replaceState`, so Back from a details
  page returns to the exact search URL (query string included).

---

## Responsive behaviour

| Breakpoint | Homepage | Search page | Details page |
| --- | --- | --- | --- |
| < 640 px | Single column; search form stacked; hamburger menu | Hero stacked; search bar 1 column; filter sidebar becomes a full-screen drawer behind the sticky bottom bar; cards 1 column; map stacked (canvas above list) | Gallery 2 columns (main photo spans both); specs 2 columns; amenities 2 columns; similar cards 1 column; contact actions stacked; **fixed bottom contact bar** |
| ≥ 640 px | 2-column search form, category, property, benefit and footer grids; latest cards become horizontal | Search bar 2 columns; results grid 2 columns; list cards horizontal; map preview card floats bottom-right | Gallery 4 columns (main 2×2); specs 2 columns; amenities 2 columns; similar cards 2 columns; mobile bar visible below 768 px |
| ≥ 768 px | Desktop typography (48 px display / 36 px headline), inline auth button | Hero heading 36 px; intro and tabs on one row | Gallery 4 columns; specs 4 columns; amenities 3 columns; sidebar below the main column; mobile bar hidden |
| ≥ 1024 px | Desktop navigation, 6-column categories, 4-column property/benefit/deal grids, 12-column editorial location grid, 3-column latest cards, 12-column footer | Search bar 12-column grid; 3fr/9fr filter sidebar + results layout; sidebar always visible; mobile bottom bar hidden; map 7fr/5fr split | 8fr/4fr grid with a **sticky advertiser sidebar**; specs 7 columns in one row; similar cards 4 columns; mobile bar hidden |
| ≥ 1280 px | Latest cards return to horizontal media + content layout | — | — |

Listing submission page (`/properties/create/`):

| Breakpoint | Layout |
| --- | --- |
| < 640 px | Single column; transaction/advertiser cards 1 column; stepper hidden behind the mobile progress header; sticky bottom bar with «مرحله قبل / بعد»; photo grid 2 columns; sidebar below the form |
| ≥ 640 px | Transaction and advertiser cards 2 columns, form grids 2 columns, photo grid 3 columns, sidebar still below the form |
| ≥ 768 px | Stepper shows 3 columns; the mobile progress header and the sticky bottom bar disappear, the desktop «مرحله قبل / بعد» row appears; heading 36 px |
| ≥ 1024 px | Stepper 6 columns; two-column layout with a sticky sidebar (`2fr / 1fr`); photo grid 4 columns |

Account pages (`/accounts/*`):

| Breakpoint | Layout |
| --- | --- |
| < 640 px | Single column: form first, brand panel below it; 24 px side padding; OTP boxes 44 px tall with 6 px gaps; remember/forgot row stacks |
| ≥ 640 px | Form padding 32 px, card padding 32 px, headline 26 px, OTP boxes 56 px tall, brand panel 340 px min-height |
| ≥ 1024 px | Two equal columns: form panel (sticky-height column, 48 px side padding) + full-height brand panel with the architectural photo, scrim and the three benefit bullets |

The design is RTL throughout; `scroll-margin-top` keeps anchor targets clear of the sticky header.
The phone inputs are `dir="ltr"` with right-aligned digits, and the OTP row is `dir="ltr"` so the six
boxes read left-to-right exactly like the design.

---

## Verification

Run the checks that were used while building (Node + `jsdom` + `html-validate` in a throwaway
`/tmp` folder; none of this is shipped in the repository):

```bash
python3 -m http.server 8000          # serve the repo
# HTML validity
html-validate index.html properties/search/index.html properties/*/index.html
# Behavioural tests (jsdom)
node test.js                         # homepage: 51 assertions
node test_search.js                  # search page: 177 assertions
node e2e.js                          # homepage → /properties/search/ integration: 56 assertions
node test_details.js                 # details pages: 5620 assertions (50 pages + behaviour + CSS)
node e2e_details.js                  # details page TEST 1–8 over HTTP: 73 assertions
node test_auth.js                    # accounts: 111 assertions (routes, validation, OTP, a11y, honesty)
node e2e_auth.js                     # accounts over HTTP + nav sweep of all 52 pages: 47 assertions
node e2e_create.js                   # listing submission over HTTP (20 scenarios): 190 assertions
node e2e_chat.js                     # AI assistant over HTTP (launcher, search, follow-up, errors): 101 assertions
# AI service unit/API tests (offline; needs fastapi + httpx + pytest)
cd backend && AI_PROVIDER=fake PYTHONPATH=. python -m pytest -q     # 105 tests
```

Covered behaviours:

* Homepage → search is a **native form submission**: no `submit` listener calls `preventDefault()`,
  the browser navigates to `/properties/search/` and the results page opens as a new document
  (different `<title>`, `main#search-results`, no homepage `#search-form`).
* Homepage Buy + Tehran + Apartment → «جستجوی ملک» → `/properties/search/?transaction=buy&city=tehran&type=apartment`
  (empty optional fields are normalised away with `replaceState`) → the page hydrates the buy tab,
  Tehran, Apartment, and shows only matching listings.
* Refreshing the results URL returns identical state (tabs, fields, sidebar, chips, count, cards).
* Because the results page only uses `replaceState` on load (never `pushState`), the browser Back
  button returns to the homepage.
* Direct `/properties/search/` → design default state, 11 matches, 4 chips, 2 pages.
* Min/max price applied in the sidebar → URL contains `min_price`/`max_price`, count and cards change.
* Removing a chip → only that filter is dropped, URL/results/controls update.
* Sorting and grid/list/map switching → filters, count and page listings are preserved.
* Mobile: the filter sidebar opens as a full-screen drawer (`is-open` + body scroll lock), closes
  with the close button or `Esc`, and the sticky bottom bar is present; CSS media queries at
  640/768/1024 px cover the responsive layouts.
* **TEST 1** — homepage intact: native `GET` search form, cards link at `properties/p01/`,
  `p36`, `p02`, `p19` (featured) and `p06`, `p50`, `p21` (latest), no detail modal.
* **TEST 2** — search filters still work: `?transaction=buy&city=tehran&type=apartment` → ۱۶ matches,
  every card's image/title/detail button points at `../../properties/<id>/`, the favourite button
  toggles in place and does not navigate, the card link click is never cancelled.
* **TEST 3** — first card → `/properties/p01/` (HTTP 200) with that listing's title, price, code,
  gallery photo and no modal.
* **TEST 4** — a second listing (`p02`) opens its own URL with its own h1, price, address, advertiser
  and a different document.
* **TEST 5** — refresh and direct navigation return the identical document; the page never touches
  `history`; lightbox, favourite and keyboard controls work over HTTP.
* **TEST 6** — a similar-property card leads to its own `/properties/<id>/` page with the same
  title/price and its own similar section (never linking back to itself).
* **TEST 7** — Back: the details page adds no history entry, the breadcrumb links back into the
  search page with the transaction filter, and the search URL still carries the query string.
* **TEST 8** — responsive: viewport meta, fixed mobile bar hidden on desktop and shown below
  768 px, gallery/specs/sidebar breakpoints, ≥ 44 px touch targets, mobile call button reveals the
  phone.
* **Accounts (jsdom, `test_auth.js`)** — `/accounts/login/`, `/accounts/register/` and
  `/accounts/forgot-password/` are separate documents with the correct tab active and no homepage
  sections; login validation (empty, short phone, wrong credentials `123456`, `000000`), show/hide
  password toggle, loading state, success panel, «مرا به خاطر بسپار» → `localStorage`, refresh with a
  session → account view, logout; register validation (name, phone, password rules, confirm, terms),
  strength labels/bars/level, confirm toggle; OTP six boxes, Persian digits, auto-advance, Backspace
  and arrow keys, incomplete/wrong code, correct code → success, countdown → resend → new code,
  «ویرایش شماره موبایل»; forgot password validation + confirmation panel; a11y (labels,
  `aria-describedby`, live regions, `role="alert"`, button types, skip link, labelled OTP group);
  and the frontend-only rules (no `fetch`/XHR, no storage of credentials, `MODE` switch present).
* **Accounts over HTTP (`e2e_auth.js`)** — the three routes return 200 HTML and every `href`/`src`
  resolves; login → success → logout, register → OTP → success and forgot password run end-to-end
  with the real scripts; all **52 pages** expose the login link, the mobile login link, the owner CTA
  pointing at `/accounts/login/` and no `#login-modal`; the homepage/search/details pages still
  hydrate without errors in both the logged-out and the signed-in (demo session) state.
* **Listing submission (`e2e_create.js`)** — the route returns 200 HTML and every `href`/`src`
  resolves; the demo guard redirects a signed-out visitor to the login page with `?next=` and blocks
  the script, while a signed-in visitor gets the form; the login round trip honours `?next`
  (cross-origin and `javascript:` values are refused); all five transaction types show only their own
  fields and switching clears the previous values; the six steps advance and go back in one document
  with the progress indicator, the banner, `aria-invalid` and Persian messages; every required field
  is checked (title, type, province, city, neighbourhood, price, area, year, name, mobile, second
  phone, agency) including negative and zero amounts; photos add / reorder / cover / remove, reject
  bad formats and > 5 MB files, cap at 12 and work through drag & drop; the map pin and the privacy
  rule for the phone number behave; the preview follows edits; the draft saves to `localStorage`,
  restores on a fresh document and never stores photos, secrets or the accuracy checkbox; the final
  submit is refused without the confirmation and, with it, shows the exact demo sentence, a demo
  code, no claim of publication, clears storage and resets; the mobile bar, breakpoints and the
  hamburger menu work.

---

## Assets & credits

* **Photography** — the 12 images supplied with the designs, converted from PNG to WebP
  (quality 86) at their original pixel dimensions, plus six further images from the details export
  (`assets/img/detail_1…6.webp`, resized to 1200×896, quality 86) used by the details-page gallery.
  No visual changes were made.
* **Vazirmatn** — © Saber Rastikerdar and contributors, SIL Open Font License 1.1
  (`assets/fonts/OFL-Vazirmatn.txt`).
* **Material Symbols Outlined** — Google, Apache License 2.0. The icons used by the site were
  extracted from the official variable font at 24 px (`wght 400`, `FILL 0`, `GRAD 0`, `opsz 24`,
  y-flipped into the project's `viewBox="0 -960 960 960"` convention) and inlined as an SVG sprite
  (39 base glyphs plus 30 details-page glyphs — 69 in total — plus 17 glyphs inlined on the account
  pages: `arrow_forward`, `call`, `person`, `lock`, `lock_reset`, `visibility`, `visibility_off`,
  `error`, `progress_activity`, `info`, `sms`, `villa`, `manage_search`, `workspace_premium`,
  `handshake`, `logout`, `verified`) so the site ships no icon font.
* **Design sources** — Google Stitch exports (`design/stitch-export.html`,
  `design/stitch-export-search.html`, `design/stitch-export-details.html` and
  `design/stitch-export-auth.html`), kept unmodified for provenance. They are not loaded by the site (they expect their own Tailwind CDN and
  `images/*.png` assets).

---

## Known limitations & configuration notes

* **Static, no backend.** Listings, cities and amenities come from the local dataset in
  `assets/js/data.js` (50 sample listings — the 49 from the search build plus `p50` «ویلای دوبلکس در
  نوشهر» for the «شمال کشور» city shown on the homepage). To connect a real API, replace the dataset
  or adapt `filterListings`/`sortListings` in `search.js`; the URL contract stays the same.
* **Details pages are generated, not served by an app.** Each `properties/<id>/index.html` is
  written by a one-off generator from `data.js`; the generator is not part of the site. Adding or
  editing a listing means re-running it (see “Regenerating the details pages”) — otherwise the new
  record simply has no details URL and the card links will 404 until it is generated.
* **Missing fields are derived, never invented as facts.** Floors, bathrooms, building rows, the
  advertiser name/role and the listing code come from deterministic helpers in `data.js`
  (`buildingFloorsFor`, `floorFor`, `bathroomsFor`, `buildingFor`, `advertiserFor`); the phone
  number is the documented placeholder `۰۲۱-۰۰۰۰۰۰۰۰` and the map is a labelled sample. No
  verification, licence or trust claims are shown anywhere.
* **Gallery photos are shared stock imagery.** Every listing gets its own combination of the 18
  gallery images (50 unique sets), but the photos are the supplied stock set — they are not photos
  of that specific property.
* **Similar properties fall back to the same property type** when the listing's city has fewer
  than four other listings (only «شمال کشور» currently has a single listing).
* **Map is a placeholder.** The map view is an intentionally labelled sample map (SVG street layout
  + percentage-positioned markers). It makes no network requests and needs no API key. To use a
  real map provider, replace the `.map-canvas` contents in `properties/search/index.html` and keep
  the `data-marker` / `data-listing` wiring in `search.js`.
* **Persian digits are accepted** in price, deposit, rent and area inputs; values are stored as
  numbers in the URL.
* **Bare URL defaults** — `/properties/search/` without a query string shows the design's default
  filters (Tehran apartments, 100–200 m², 2–3 bedrooms). Add `?transaction=buy&city=tehran&type=apartment`
  for an unfiltered start.
* **No pagination beyond the local dataset** — 6 results per page, computed client-side.
* **Favourites** are stored per browser (`localStorage`); there is no account sync.
* **Authentication is a frontend demo — there is no backend.** No endpoint is called, no SMS is sent,
  the OTP is generated and shown on the page, and the only stored value is the display-only marker
  `{ demo, name, phone, createdAt }` (never a password, OTP or token). The demo notice on each account
  page, the OTP box and the reset confirmation say this out loud. The “wrong password” rule
  (`123456`, `000000`) is hard-coded and the 650 ms delay is a timer, not a network round-trip.
* **Logged-in UI is demo-only too.** The signed-in header (account dropdown, «حساب من», owner CTA)
  appears only when that marker exists, and it is labelled «نشست نمایشی». Clearing the browser
  sessionStorage (or pressing «خروج از حساب کاربری») returns every page to the logged-out state.
* **The account pages are generated from one shell** (`/tmp/build/gen_auth.py` writes
  `accounts/*/index.html`, including the inline icon sprite); the generator is not shipped, the output
  is committed. Editing `assets/js/auth.js` or `auth.css` needs no regeneration.
* **Password reset and registration do not create accounts.** Both are simulated locally: the
  reset panel only echoes the number, and registration ends with the success panel — nothing is
  stored on a server, so the same mobile number can be “registered” repeatedly.
* **Forms are demo-only** — the contact actions on the details page and the report dialog send no
  data anywhere.
* **Listing submission is a frontend demo — nothing is uploaded or published.** Photos are previewed
  with browser object URLs and are never sent anywhere (a refresh loses them; only file *names* are
  kept in the draft). The map is a labelled SVG sample and the pin is never stored. «ذخیره پیش‌نویس»
  writes to this browser only (`localStorage` / `sessionStorage`), is never synced, and holds no
  images and no credentials. The final submit shows a demo confirmation and a demo tracking code — it
  does **not** publish a listing.
* **The create-page guard is a demo guard.** It only checks the display-only session marker, so a
  visitor can read the markup without signing in; a real deployment must protect the route on the
  server (`login_required`).
* **The AI assistant needs the `backend/` service, and it needs a key to be “real”.** Without
  `GROQ_API_KEY` the service runs on the deterministic `fake` provider (the UI says so, and
  `/api/health` reports `mode: fake`). With a key it calls the configured OpenAI-compatible
  provider; if the provider is unreachable, rate-limited or returns something unusable, the
  widget shows a Persian error and offers «تلاش مجدد» — it never invents an answer.
* **Chat history is session-only.** Nothing is stored in the browser or in a database: reloading
  the page or restarting the service starts a fresh conversation. Follow-up filters
  («فقط پارکینگ‌دارها», «تا ۱۵ میلیارد») live in the service's memory, keyed by `conversation_id`,
  and expire after an hour. That is a deliberate privacy choice — a real deployment that wants
  history needs its own authenticated store.
* **One message = two model calls** (plan, then compose), so answers take a moment; the widget shows
  a typing indicator and a stop button. Streaming is not implemented.
* **The assistant only knows the 50 local listings and `knowledge/melkino_knowledge.md`.** It
  cannot see anything outside them, does not publish listings, and does not verify advertisers,
  licences or legal claims — the same honesty rules as the rest of the site.
* **The create page is generated** (`/tmp/build/gen_create.py` writes
  `properties/create/index.html`, including the inline icon sprite, from the shared header/footer of
  the search page); the generator is not shipped, the output is committed. Editing `assets/js/create.js`
  or `create.css` needs no regeneration.

---

## Browser support

Evergreen browsers (Chrome, Edge, Firefox, Safari) on desktop, tablet and mobile. The site uses
CSS custom properties, CSS Grid, `aspect-ratio`, native `<dialog>`, `history.pushState`,
`URLSearchParams`, and an inline SVG sprite. The progressive-enhancement layer requires
ES5-compatible JavaScript only.