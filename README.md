# MELKINO — Persian Real Estate Marketplace

A clean, dependency-free, responsive implementation of the **MELKINO** Google Stitch designs:
a premium Persian (RTL) real-estate marketplace homepage **and** its Property Search Results page.

The original Stitch exports (`design/stitch-export.html` and `design/stitch-export-search.html`,
kept for reference) were single Tailwind-CDN documents. This repository is a production-minded
rebuild of those designs in hand-written **HTML5 + CSS + vanilla JavaScript** — no frameworks,
no build step, no runtime CDN requests.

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

The search page is a real URL path (`properties/search/index.html`), so it works from any static
host and can be opened directly, shared or bookmarked. The homepage form «جستجوی ملک» submits a
plain `GET` to `properties/search/` and passes its filters as query parameters.

The site is fully static — deploy it as-is to GitHub Pages, Netlify, Vercel, Cloudflare Pages,
or any web server.

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Markup | Semantic HTML5 | RTL (`<html lang="fa" dir="rtl">`), landmark regions, accessible dialogs |
| Styling | Hand-written CSS with custom properties | Design tokens mirrored 1:1 from the Stitch config; no utility-class build step |
| Scripting | Vanilla ES5-compatible JS (`shared.js`, `main.js`, `search.js`, `data.js`) | Progressive enhancement; every feature degrades gracefully |
| Fonts | Self-hosted **Vazirmatn** variable font (woff2) | Exact typography from the design, zero external requests |
| Icons | Inline SVG sprite extracted from **Material Symbols Outlined** | Same icon family as the design, ~21 KB instead of a 4 MB icon font |
| Images | Optimized WebP (`assets/img/`) | Same pixels as the supplied PNGs, ~90 % smaller |
| Data | Local dataset (`assets/js/data.js`) | The search page filters/sorts/paginates real records in the browser — no API needed |

No frameworks, no bundlers, no dependencies, no `node_modules`.

---

## Project structure

```
.
├── index.html                        # Homepage (RTL) with inline SVG icon sprite
├── properties/
│   └── search/
│       └── index.html                # Property search results page (/properties/search/)
├── assets
│   ├── css
│   │   ├── styles.css                # Design tokens + shared components (header, footer, cards…)
│   │   └── search.css                # Search-page components (hero, filters, grid/list/map, pagination)
│   ├── js
│   │   ├── shared.js                 # Shared UI: header, mobile nav, account menu, tabs, favourites, dialogs, toast
│   │   ├── main.js                   # Homepage layer: scroll-spy + search form navigation
│   │   ├── search.js                 # Search page layer: URL state, filters, sorting, views, map, pagination
│   │   └── data.js                   # Local property dataset (49 listings, 5 cities, 8 property types)
│   ├── img/image_1…12.webp           # Property, hero and city imagery (optimized from PNG)
│   ├── fonts
│   │   ├── Vazirmatn-Variable.woff2
│   │   └── OFL-Vazirmatn.txt
│   └── favicon.svg                   # Brand monogram
├── design
│   ├── stitch-export.html            # Original homepage Stitch export (reference only)
│   └── stitch-export-search.html     # Original search-results Stitch export (reference only)
└── README.md
```

Both pages share the same design tokens, header, footer, buttons, fields, property cards, dialogs
and toast. Because this is a no-build static site, the header/footer **markup** is duplicated in
the two HTML files; all behaviour and styling that make them components is shared.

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
* **Property detail dialog** — “مشاهده جزئیات” / “جزئیات” opens a native `<dialog>` populated from
  the selected card (image, location, specs, price) with a demo contact action and toast.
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
* **Map** — clicking a marker or a list item highlights both, updates the preview card and offers a
  «جزئیات» link into the detail dialog. The map is a **labelled sample map** (“نقشه نمونه” badge):
  it draws a stylised SVG street layout and plots each result's approximate position. There is no
  map provider, no network request and no API key. District labels are shown for Tehran and hidden
  for other cities or when all cities are selected.
* **Pagination** — 6 results per page, previous/next and numbered buttons with `aria-current`.
* **Empty state** — appears whenever the filters match nothing (or when the demo toggle is used).
* **Mobile filter drawer** — the sidebar becomes a full-screen panel with sticky header/footer;
  the sticky bottom bar shows the active filter count and a map shortcut.
* **Demo toggle** — «نمایش وضعیت بدون نتیجه» previews the empty state without changing the real
  results or the URL.

---

## Responsive behaviour

| Breakpoint | Homepage | Search page |
| --- | --- | --- |
| < 640 px | Single column; search form stacked; hamburger menu | Hero stacked; search bar 1 column; filter sidebar becomes a full-screen drawer behind the sticky bottom bar; cards 1 column; map stacked (canvas above list) |
| ≥ 640 px | 2-column search form, category, property, benefit and footer grids; latest cards become horizontal | Search bar 2 columns; results grid 2 columns; list cards horizontal; map preview card floats bottom-right |
| ≥ 768 px | Desktop typography (48 px display / 36 px headline), inline auth button | Hero heading 36 px; intro and tabs on one row |
| ≥ 1024 px | Desktop navigation, 6-column categories, 4-column property/benefit/deal grids, 12-column editorial location grid, 3-column latest cards, 12-column footer | Search bar 12-column grid; 3fr/9fr filter sidebar + results layout; sidebar always visible; mobile bottom bar hidden; map 7fr/5fr split |
| ≥ 1280 px | Latest cards return to horizontal media + content layout | — |

The design is RTL throughout; `scroll-margin-top` keeps anchor targets clear of the sticky header.

---

## Verification

Run the checks that were used while building (Node + `jsdom` + `html-validate` in a throwaway
`/tmp` folder; none of this is shipped in the repository):

```bash
python3 -m http.server 8000          # serve the repo
# HTML validity
html-validate index.html properties/search/index.html
# Behavioural tests (jsdom)
node test.js                         # homepage: 37 assertions
node test_search.js                  # search page: 170 assertions
node e2e.js                          # homepage → /properties/search/ integration: 95 assertions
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

---

## Assets & credits

* **Photography** — the 12 images supplied with the designs, converted from PNG to WebP
  (quality 86) at their original pixel dimensions. No visual changes were made.
* **Vazirmatn** — © Saber Rastikerdar and contributors, SIL Open Font License 1.1
  (`assets/fonts/OFL-Vazirmatn.txt`).
* **Material Symbols Outlined** — Google, Apache License 2.0. The 39 icons used by both pages were
  extracted from the official variable font at 24 px and inlined as an SVG sprite (29 in the
  homepage, plus 10 search-page glyphs) so the site ships no icon font.
* **Design sources** — Google Stitch exports (`design/stitch-export.html` and
  `design/stitch-export-search.html`), kept unmodified for provenance. They are not loaded by the
  site (they expect their own Tailwind CDN and `images/*.png` assets).

---

## Known limitations & configuration notes

* **Static, no backend.** Listings, cities and amenities come from the local dataset in
  `assets/js/data.js` (49 sample listings). To connect a real API, replace the dataset or adapt
  `filterListings`/`sortListings` in `search.js`; the URL contract stays the same.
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
* **Forms are demo-only** — the login and contact actions do not send data anywhere.

---

## Browser support

Evergreen browsers (Chrome, Edge, Firefox, Safari) on desktop, tablet and mobile. The site uses
CSS custom properties, CSS Grid, `aspect-ratio`, native `<dialog>`, `history.pushState`,
`URLSearchParams`, and an inline SVG sprite. The progressive-enhancement layer requires
ES5-compatible JavaScript only.