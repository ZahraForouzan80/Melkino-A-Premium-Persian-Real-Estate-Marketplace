# MELKINO — Persian Real Estate Marketplace

A clean, dependency-free, responsive implementation of the **MELKINO** Google Stitch design:
a premium Persian (RTL) real-estate marketplace homepage.

The original Stitch export (`design/stitch-export.html`, kept for reference) was a single
Tailwind-CDN document. This repository is a production-minded rebuild of that exact design in
hand-written **HTML5 + CSS + vanilla JavaScript** — no frameworks, no build step, no runtime
CDN requests.

view now:
https://zahraforouzan80.github.io/Melkino-A-Premium-Persian-Real-Estate-Marketplace/

---

## Quick start

Any static file server works:

```bash
# Python
python3 -m http.server 8000

# Node (alternative)
npx serve .
```

Then open <http://localhost:8000>.

The site is fully static — deploy it as-is to GitHub Pages, Netlify, Vercel, Cloudflare Pages,
or any web server.

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Markup | Semantic HTML5 | RTL (`<html lang="fa" dir="rtl">`), landmark regions, accessible dialogs |
| Styling | Hand-written CSS with custom properties | Design tokens mirrored 1:1 from the Stitch config; no utility-class build step |
| Scripting | Vanilla ES5-compatible JS (`assets/js/main.js`) | Progressive enhancement; every feature degrades gracefully |
| Fonts | Self-hosted **Vazirmatn** variable font (woff2) | Exact typography from the design, zero external requests |
| Icons | Inline SVG sprite extracted from **Material Symbols Outlined** | Same icon family as the design, ~16 KB instead of a 4 MB icon font |
| Images | Optimized WebP (`assets/img/`) | Same pixels as the supplied PNGs, ~90 % smaller |

No frameworks, no bundlers, no dependencies, no `node_modules`.

---

## Project structure

```
.
├── index.html                  # Full homepage (RTL) with inline SVG icon sprite
├── assets
│   ├── css/styles.css          # Design tokens + all component styles
│   ├── js/main.js              # Navigation, search, favourites, dialogs, scroll-spy
│   ├── img/image_1…12.webp     # Property, hero and city imagery (optimized from PNG)
│   ├── fonts
│   │   ├── Vazirmatn-Variable.woff2
│   │   └── OFL-Vazirmatn.txt
│   └── favicon.svg             # Brand monogram
├── design/stitch-export.html   # Original Google Stitch export (reference only)
└── README.md
```

---

## Design system

The palette and tokens are preserved exactly from the Stitch export:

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

### Page sections (all preserved from the Stitch design)

1. Sticky header — brand, primary nav, account dropdown, auth button, “ثبت آگهی رایگان” CTA, mobile drawer
2. Hero — architectural backdrop, headline, and the overlapping property search panel
   (transaction tabs, city, district, property type, min/max price, area, submit)
3. Quick property categories (6 cards)
4. Featured properties (4 cards with badge, favourite toggle, specs, price)
5. Transaction paths (خرید، رهن و اجاره، پیش‌فروش، مشارکت در ساخت)
6. Premium locations — editorial 12-column grid (تهران، شمال کشور، کرج، شیراز، اصفهان، مشهد)
7. Why Melkino (4 benefit cards)
8. Owner / agent CTA panel
9. Latest listings (3 horizontal editorial cards)
10. Footer — brand, quick links, property categories, contact, social, copyright

---

## Interactions

Everything is implemented in `assets/js/main.js` and works without any backend:

* **Mobile navigation drawer** — toggles with the hamburger, swaps to a close icon, closes on
  link click, outside click, `Esc`, or when the viewport reaches the desktop breakpoint.
* **Account dropdown** — opens from the profile button, closes on outside click / `Esc` / link.
* **Transaction tabs** — accessible tablist with roving `tabindex` and RTL arrow-key navigation.
* **Working search** — the form filters the featured and latest listings in place by city,
  district text, property type, min/max price, area and transaction type. A status bar under the
  form reports the number of matches and offers “مشاهده نتایج” (jump to the filtered results) and
  “پاک کردن فیلترها” (reset). When nothing matches, an empty state explains why and the featured
  grid is hidden instead of showing an empty box.
* **Favourites** — heart buttons toggle a filled icon, update `aria-pressed`/`aria-label`, and
  persist to `localStorage`.
* **Property detail dialog** — “مشاهده جزئیات” / “جزئیات” opens a native `<dialog>` populated from
  the selected card (image, location, specs, price) with a demo contact action.
* **Login dialog** — “ورود / ثبت‌نام” opens a native `<dialog>` with a demo submit and toast.
* **Scroll-spy** — the navigation underline follows the section in view.
* **Sticky header elevation**, **smooth anchor scrolling** with sticky-header offset, toast
  notifications, and full `prefers-reduced-motion` support.

---

## Responsive behaviour

| Breakpoint | Layout |
| --- | --- |
| < 640 px | Single column; search form stacked; hamburger menu; header CTA collapses its icon under 380 px |
| ≥ 640 px | 2-column search form, category, property, benefit and footer grids; latest cards become horizontal |
| ≥ 768 px | Desktop typography (48 px display / 36 px headline), desktop search grid (7 columns at ≥ 1024 px), inline auth button, mobile drawer hidden at ≥ 1024 px |
| ≥ 1024 px | Desktop navigation, 6-column categories, 4-column property/benefit/deal grids, 12-column editorial location grid, 3-column latest cards, 12-column footer |
| ≥ 1280 px | Latest cards return to horizontal media + content layout |

The design is RTL throughout; `scroll-margin-top` keeps anchor targets clear of the sticky header.

---

## Assets & credits

* **Photography** — the 12 images supplied with the design, converted from PNG to WebP
  (quality 86) at their original pixel dimensions. No visual changes were made.
* **Vazirmatn** — © Saber Rastikerdar and contributors, SIL Open Font License 1.1
  (`assets/fonts/OFL-Vazirmatn.txt`).
* **Material Symbols Outlined** — Google, Apache License 2.0. The 29 icons used by the design
  were extracted from the official variable font at 24 px and inlined in `index.html` as an SVG
  sprite so the site ships no icon font.
* **Design source** — Google Stitch export (`design/stitch-export.html`), kept unmodified for
  provenance. It is not loaded by the site (it expects its own Tailwind CDN and `images/*.png`
  assets).

---

## Browser support

Evergreen browsers (Chrome, Edge, Firefox, Safari) on desktop, tablet and mobile. The site uses
CSS custom properties, CSS Grid, `aspect-ratio`, native `<dialog>`, and an inline SVG sprite.
The progressive-enhancement layer requires ES5-compatible JavaScript only.
