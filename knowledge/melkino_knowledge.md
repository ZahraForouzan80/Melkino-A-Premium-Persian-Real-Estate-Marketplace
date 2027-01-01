# MELKINO Knowledge Base

Verified facts about the MELKINO website, written from the actual project files in this repository
(`index.html`, `properties/search/index.html`, `properties/p01…p50/index.html`,
`properties/create/index.html`, `accounts/*/index.html`, `assets/js/data.js`, `assets/js/search.js`,
`assets/js/shared.js`, `assets/js/create.js`, `assets/js/auth.js`, `README.md`).

This file is the **only** source of website facts for the assistant. If something is not written
here, the assistant must say it does not know instead of guessing. Update this file when the site
changes — the backend loads it at start-up (`backend/app/knowledge.py`), no code change needed.

---

## What MELKINO is

MELKINO («ملکینو») is a Persian (RTL) real-estate marketplace website. It is a static site
(HTML5 + CSS + vanilla JavaScript, no framework, no build step) with 50 sample property listings
in `assets/js/data.js` across six cities: تهران، کرج، مشهد، اصفهان، شیراز و شمال کشور. Visitors can
browse listings, search with filters, open a dedicated page for every listing, save favourites,
create a listing and use a floating AI assistant («دستیار هوشمند ملکینو»). The site is currently a
front-end demo: there is no server, no database and no real authentication — see «Current
limitations».

## Website pages and navigation

| Page | Route | What it does |
| --- | --- | --- |
| Homepage | `/` | Hero search, categories, featured and latest listings, city guides, owner call-to-action, footer |
| Search results | `/properties/search/` | Filterable list of the 50 listings: transaction tabs, city, neighbourhood, property type, price/deposit/rent ranges, area range, bedrooms, build year, amenities, status, features, sorting, grid/list/map views, pagination |
| Property details | `/properties/<id>/` (for example `/properties/p01/`) | One dedicated page per listing: gallery with lightbox, specs, amenities, building information, description, approximate location on a sample map, nearby places, advertiser card, favourite button, share, report dialog, similar listings |
| Listing submission | `/properties/create/` | Six-step listing form with live preview, local draft and a demo confirmation |
| Login | `/accounts/login/` | Demo sign-in form (mobile + password) |
| Register | `/accounts/register/` | Demo registration with a 6-digit demo verification code |
| Forgot password | `/accounts/forgot-password/` | Demo password recovery by mobile number |

The header («صفحه اصلی»، «خرید ملک»، «رهن و اجاره»، «پیشفروش»، «مشارکت در ساخت»، «خرید ملک»،
«راهنمای خرید ملک» etc.), the mobile drawer and the footer appear on every page. The header button
«ثبت آگهی رایگان» opens `/properties/create/` (signed-in visitors go straight there; signed-out
visitors are sent to `/accounts/login/` first and returned afterwards).

## Property categories and transaction types

Property types used across the site: آپارتمان، خانه و ویلا، زمین و کلنگی، دفتر کار، مغازه، واحد
تجاری، انبار، سایر.

Transaction types in search and on listing pages: خرید، رهن و اجاره، پیشفروش، مشارکت در ساخت.

Transaction types offered when submitting a listing on `/properties/create/`: فروش ملک، رهن و
اجاره، پیشفروش، مشارکت در ساخت، املاک تجاری و اداری. Each type shows its own fields (for example
total price for sale, deposit and monthly rent for rent, delivery date and progress for presale,
land area/street width for partnership, usage/area/price for commercial).

## How to search for properties

1. Open «جستجوی ملک» in the header or the search form on the homepage.
2. On `/properties/search/` choose the transaction type, city, neighbourhood (free text), property
   type, price range (for rent: deposit and monthly rent), area range, number of bedrooms, build
   year, amenities, listing status and features (has photos, has video, complete listing).
3. Sort by مرتبطترین، جدیدترین، ارزانترین، گرانترین، بزرگترین or کوچکترین; switch between grid,
   list and map views.
4. Every filter lives in the URL query string (for example
   `/properties/search/?transaction=buy&city=tehran&type=apartment`), so a search can be shared,
   refreshed or reached with Back/Forward.
5. Results show 6 cards per page; each card links to the listing's own details page.

## How to view a property and contact the advertiser

Every listing has its own page `/properties/<id>/`. It shows the gallery (click a photo to open the
lightbox), the price or rental terms, area, bedrooms, year, floor, amenities, building details, the
description, an approximate location on a labelled sample map with nearby places, and an advertiser
card. To contact the advertiser, click «نمایش شماره تماس» in the contact card — the number is a
sample placeholder (`۰۲۱-۰۰۰۰۰۰۰۰`). The site never sends messages or calls anywhere and never
publishes a precise address: the location is always approximate («موقعیت تقریبی»).

## How to submit a listing

1. Sign in (or register) via «ورود / ثبتنام» in the header. The site's accounts are a front-end
   demo: the sign-in is simulated locally and the session is a display-only marker in the browser.
2. Click «ثبت آگهی رایگان» in the header, or open `/properties/create/` directly.
3. Complete the six steps: (1) نوع معامله — transaction type, (2) اطلاعات ملک — title, property
   type, province, city, neighbourhood and the transaction-specific price fields, (3) مشخصات و
   امکانات — area, rooms, year, amenities and description, (4) تصاویر و موقعیت — photos and the
   approximate location on a sample map, (5) اطلاعات تماس — name, mobile, owner/agent choice and
   display preferences, (6) پیشنمایش و انتشار — preview the card, tick the accuracy confirmation and
   submit.
4. Photos (JPG/JPEG/PNG/WEBP, up to 5 MB each, maximum 12) are only previewed in the browser; they
   are not uploaded anywhere. The map is a labelled sample and the pin is not saved.
5. «ذخیره پیشنویس» stores the form in this browser only (localStorage); the draft is not synced
   between devices and never contains photos.
6. The final submit shows a demo confirmation: «اطلاعات آگهی شما در حالت آزمایشی ثبت شد. برای انتشار
   واقعی، اتصال به سامانه ثبت آگهی موردنیاز است.» Nothing is published and no listing is created.

## How to register, log in and reset a password

The account pages are `/accounts/register/`, `/accounts/login/` and `/accounts/forgot-password/`.
Registration asks for a name, mobile number (`09xxxxxxxxx`), password and confirmation, then shows
a 6-digit demo verification code on the page itself. Login accepts any mobile number and a password
of at least 6 characters (the demo passwords `123456` and `000000` are rejected on purpose).
«مرا به خاطر بسپار» keeps the demo session in localStorage; otherwise it lives in sessionStorage for
the current tab. «خروج از حساب کاربری» clears it. Password recovery only echoes the number and shows
a demo confirmation. No SMS or email is sent, no real account is created and no credential is
stored — the only persisted value is a display-only marker `{ demo, name, phone, createdAt }`.

## Favourites, sharing and reporting

The heart button on any card or details page toggles a favourite and stores it in this browser under
`melkino:favorites` (no account sync). The share button copies the page link. The report dialog
«گزارش آگهی» is a demo form: the report is acknowledged in the page but nothing is sent to a server.

## AI assistant

The floating button «دستیار هوشمند ملکینو» (bottom-left, sparkle icon) opens a chat window that
answers questions about MELKINO and searches the 50 listings. Property cards shown in the chat are
real listings with links to their `/properties/<id>/` pages. The assistant answers from this
knowledge base and the live listing data only; it does not know anything about users' private data,
it does not publish or edit listings, and its answers should be verified against the listing page.
If a filter combination has no match it says so and suggests changing the price range or the
neighbourhood.

## Current limitations

* **No backend.** The site is static; there is no server, no database and no file upload. The only
  AI service is the optional local chatbot backend (`backend/`), which reads the same listing data
  and calls an external AI provider when `GROQ_API_KEY` (or another provider) is configured.
* **Demo accounts.** Login, registration, the verification code and password reset are simulated in
  the browser; no real authentication exists and the session is a display-only marker.
* **Demo listing submission.** Photos are previewed locally only, drafts stay in this browser and
  the final submit never publishes a listing.
* **Sample map and approximate location.** Maps are labelled SVG samples, not a real map service;
  the location is always approximate and a precise address is never shown or stored.
* **Sample data.** The 50 listings, their prices, photos, titles, amenities, advertiser names and
  the phone number `۰۲۱-۰۰۰۰۰۰۰۰` are sample data. Prices are in «میلیارد تومان» (deposit for rent
  listings) and monthly rent in «میلیون تومان».
* **No payments, no messaging, no notifications, no legal or mortgage services, no SMS/email.**
* **AI assistant quality.** The assistant is a language model; it can be wrong or outdated. It only
  sees this knowledge base and the listing data, never a user's private information.

## Cities, price units and common Persian terms

* Cities: تهران (tehran), کرج (karaj), مشهد (mashhad), اصفهان (isfahan), شیراز (shiraz), شمال کشور
  (north — includes writing شهر and villages such as نوشهر).
* Prices: for «خرید» listings the price is in میلیارد تومان (for example «۲۸ میلیارد تومان»);
  for «رهن و اجاره» the deposit (ودیعه) is in میلیارد تومان and the monthly rent (اجاره) in میلیون
  تومان. «رهن کامل» means a full deposit without monthly rent.
* Areas are in متر مربع (m²). Build years are Solar Hijri (شمسی), the current year is ۱۴۰۴.
* Amenities: آسانسور، پارکینگ، انبار، بالکن، استخر، سونا، جکوزی، نگهبانی، لابی، هوشمندسازی.
* Listing statuses: آماده تحویل، در حال ساخت، کلیدنخورده، بازسازیشده.