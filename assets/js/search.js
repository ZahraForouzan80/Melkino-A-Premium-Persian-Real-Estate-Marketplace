/* ==========================================================================
   MELKINO — search.js
   Search results page behaviour (/properties/search/).
   --------------------------------------------------------------------------
   * Reads the filters from the URL query string and hydrates every control
     (transaction tabs, search bar, filter sidebar, sort, view, page).
   * Filters, sorts and paginates the local dataset (data.js) — results are
     always computed from the current filters, never hardcoded.
   * Writes the active state back to the URL (pushState / replaceState) so
     any result set can be shared, bookmarked or reloaded.
   * Grid / list / map display modes share the same filter state; the map is
     a clearly labelled sample map (no map provider, no API key).
   ========================================================================== */
(function () {
  "use strict";

  var UI = window.MelkinoUI;
  var DATA = window.MelkinoData;
  if (!UI || !DATA) return;

  var $ = UI.$;
  var $$ = UI.$$;
  var document = window.document;

  var PAGE_SIZE = 6;
  var CURRENT_YEAR = 1404;
  var SORTS = ["relevant", "newest", "cheapest", "expensive", "largest", "smallest"];
  var VIEWS = ["grid", "list", "map"];

  /* ------------------------------------------------------------------------
     Labels
     ------------------------------------------------------------------------ */

  function labelMap(list) {
    var map = {};
    list.forEach(function (item) {
      map[item.id] = item.label;
    });
    return map;
  }

  var CITY_LABELS = labelMap(DATA.cities);
  var TYPE_LABELS = labelMap(DATA.types);
  var DEAL_LABELS = labelMap(DATA.deals);
  var STATUS_LABELS = labelMap(DATA.statuses);
  var AMENITY_LABELS = labelMap(DATA.amenities);
  var FEATURE_LABELS = labelMap(DATA.features);
  var YEAR_LABELS = labelMap(DATA.yearBuckets);

  function hasId(list, id) {
    return list.some(function (item) {
      return item.id === id;
    });
  }

  /* ------------------------------------------------------------------------
     State — the single source of truth for the whole page
     ------------------------------------------------------------------------ */

  function emptyState() {
    return {
      transaction: "buy",
      city: "tehran",
      neighborhood: "",
      types: ["apartment"],
      min_price: null,
      max_price: null,
      min_rent: null,
      max_rent: null,
      min_area: null,
      max_area: null,
      bedrooms: [],
      years: [],
      amenities: [],
      statuses: [],
      features: [],
      sort: "relevant",
      view: "grid",
      page: 1
    };
  }

  /* A bare /properties/search/ URL shows the Stitch design's default state:
     Tehran apartments, 100–200 m², 2–3 bedrooms. */
  function bareDefaultState() {
    var state = emptyState();
    state.min_area = 100;
    state.max_area = 200;
    state.bedrooms = [2, 3];
    return state;
  }

  function cloneState(source) {
    return {
      transaction: source.transaction,
      city: source.city,
      neighborhood: source.neighborhood,
      types: source.types.slice(),
      min_price: source.min_price,
      max_price: source.max_price,
      min_rent: source.min_rent,
      max_rent: source.max_rent,
      min_area: source.min_area,
      max_area: source.max_area,
      bedrooms: source.bedrooms.slice(),
      years: source.years.slice(),
      amenities: source.amenities.slice(),
      statuses: source.statuses.slice(),
      features: source.features.slice(),
      sort: source.sort,
      view: source.view,
      page: source.page
    };
  }

  function splitList(value) {
    if (!value) return [];
    return String(value)
      .split(",")
      .map(function (item) {
        return item.trim();
      })
      .filter(Boolean);
  }

  /* Parse a money input typed with Persian or Latin digits. Units are
     optional: «۵۰۰ میلیون» → 0.5 میلیارد, «۳ میلیارد» → 3 میلیارد. */
  function parseMoney(raw, targetUnit) {
    if (raw == null) return null;
    var text = UI.toLatinDigits(String(raw)).trim();
    if (text === "") return null;
    var isMillion = /میلیون|million/i.test(text);
    var isBillion = /میلیارد|billion/i.test(text);
    var number = UI.parseNumber(text);
    if (number === null) return null;
    if (targetUnit === "billion") {
      return isMillion && !isBillion ? number / 1000 : number;
    }
    return isBillion && !isMillion ? number * 1000 : number;
  }

  function parseState(search) {
    if (!search) return bareDefaultState();

    var params = new URLSearchParams(search);
    var state = emptyState();

    var transaction = params.get("transaction");
    if (transaction && hasId(DATA.deals, transaction)) state.transaction = transaction;

    if (params.has("city")) {
      var city = params.get("city");
      state.city = hasId(DATA.cities, city) ? city : "";
    }

    state.neighborhood = (params.get("neighborhood") || "").trim();

    if (params.has("type")) {
      state.types = splitList(params.get("type")).filter(function (id) {
        return hasId(DATA.types, id);
      });
    }

    state.min_price = parseMoney(params.get("min_price"), "billion");
    state.max_price = parseMoney(params.get("max_price"), "billion");
    state.min_rent = parseMoney(params.get("min_rent"), "million");
    state.max_rent = parseMoney(params.get("max_rent"), "million");
    state.min_area = UI.parseNumber(params.get("min_area"));
    state.max_area = UI.parseNumber(params.get("max_area"));

    state.bedrooms = splitList(params.get("bedrooms"))
      .map(function (value) {
        return Number(value);
      })
      .filter(function (value) {
        return value >= 0 && value <= 5;
      });

    state.years = splitList(params.get("year")).filter(function (id) {
      return hasId(DATA.yearBuckets, id);
    });
    state.amenities = splitList(params.get("amenities")).filter(function (id) {
      return hasId(DATA.amenities, id);
    });
    state.statuses = splitList(params.get("status")).filter(function (id) {
      return hasId(DATA.statuses, id);
    });
    state.features = splitList(params.get("feature")).filter(function (id) {
      return hasId(DATA.features, id);
    });

    var sort = params.get("sort");
    state.sort = SORTS.indexOf(sort) !== -1 ? sort : "relevant";

    var view = params.get("view");
    state.view = VIEWS.indexOf(view) !== -1 ? view : "grid";

    var page = parseInt(params.get("page"), 10);
    state.page = page >= 1 ? page : 1;

    return state;
  }

  function buildQuery(state) {
    var params = new URLSearchParams();
    params.set("transaction", state.transaction);
    params.set("city", state.city);
    params.set("type", state.types.join(","));
    if (state.neighborhood) params.set("neighborhood", state.neighborhood);
    if (state.min_price !== null) params.set("min_price", String(state.min_price));
    if (state.max_price !== null) params.set("max_price", String(state.max_price));
    if (state.min_rent !== null) params.set("min_rent", String(state.min_rent));
    if (state.max_rent !== null) params.set("max_rent", String(state.max_rent));
    if (state.min_area !== null) params.set("min_area", String(state.min_area));
    if (state.max_area !== null) params.set("max_area", String(state.max_area));
    if (state.bedrooms.length) params.set("bedrooms", state.bedrooms.join(","));
    if (state.years.length) params.set("year", state.years.join(","));
    if (state.amenities.length) params.set("amenities", state.amenities.join(","));
    if (state.statuses.length) params.set("status", state.statuses.join(","));
    if (state.features.length) params.set("feature", state.features.join(","));
    if (state.sort !== "relevant") params.set("sort", state.sort);
    if (state.view !== "grid") params.set("view", state.view);
    if (state.page > 1) params.set("page", String(state.page));
    return params.toString();
  }

  function writeUrl(state, mode) {
    var query = buildQuery(state);
    var url = window.location.pathname + (query ? "?" + query : "");
    try {
      if (mode === "push") window.history.pushState({}, "", url);
      else window.history.replaceState({}, "", url);
    } catch (error) {
      /* History API unavailable (e.g. file://) — the page still works. */
    }
  }

  /* ------------------------------------------------------------------------
     URL normalisation
     ------------------------------------------------------------------------
     The homepage form is a native GET form, so the browser can hand us a
     query string with empty values (e.g. neighborhood=&bedrooms=&min_price=).
     Once the state is known, rewrite the address bar to the canonical query
     string. replaceState adds no history entry, so the Back button still
     returns to the homepage, and the page stays 100% URL-driven on reload.
     A bare /properties/search/ (no query at all) keeps the design's default
     state and is left untouched.
     ------------------------------------------------------------------------ */

  function canonicalizeUrl() {
    if (!window.location.search) return;
    var canonical = buildQuery(state);
    if (canonical === window.location.search.replace(/^\?/, "")) return;
    writeUrl(state, "replace");
  }

  /* ------------------------------------------------------------------------
     Filtering & sorting
     ------------------------------------------------------------------------ */

  function normalizeText(value) {
    return String(value || "")
      .replace(/[\u200c\u200d\u200e\u200f]/g, " ")
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function neighborhoodTokens(value) {
    return normalizeText(value)
      .split(/[,،/|]+/)
      .map(function (token) {
        return token.trim();
      })
      .filter(Boolean);
  }

  function yearBucket(year) {
    if (!year) return "";
    if (year >= CURRENT_YEAR - 1) return "new";
    var age = CURRENT_YEAR - year;
    if (age <= 5) return "5";
    if (age <= 10) return "5-10";
    if (age <= 20) return "10-20";
    return "20+";
  }

  function matchesListing(listing, state) {
    if (state.transaction !== listing.deal) return false;
    if (state.city && listing.city !== state.city) return false;
    if (state.types.length && state.types.indexOf(listing.type) === -1) return false;

    var tokens = neighborhoodTokens(state.neighborhood);
    if (tokens.length) {
      var haystack = normalizeText(
        listing.neighborhood + " " + listing.title + " " + (CITY_LABELS[listing.city] || "")
      );
      var matched = tokens.some(function (token) {
        return haystack.indexOf(token) !== -1;
      });
      if (!matched) return false;
    }

    if (state.min_price !== null && listing.price < state.min_price) return false;
    if (state.max_price !== null && listing.price > state.max_price) return false;
    if (state.min_rent !== null && (!listing.rent || listing.rent < state.min_rent)) return false;
    if (state.max_rent !== null && (!listing.rent || listing.rent > state.max_rent)) return false;

    if (state.min_area !== null && listing.area < state.min_area) return false;
    if (state.max_area !== null && listing.area > state.max_area) return false;

    if (state.bedrooms.length) {
      var bedroomMatch = state.bedrooms.some(function (bedroom) {
        if (bedroom === 5) return listing.bedrooms >= 5;
        return listing.bedrooms === bedroom;
      });
      if (!bedroomMatch) return false;
    }

    if (state.years.length) {
      var bucket = yearBucket(listing.year);
      if (state.years.indexOf(bucket) === -1) return false;
    }

    if (state.amenities.length) {
      var hasAllAmenities = state.amenities.every(function (id) {
        return listing.amenities.indexOf(id) !== -1;
      });
      if (!hasAllAmenities) return false;
    }

    if (state.statuses.length && state.statuses.indexOf(listing.status) === -1) return false;

    if (state.features.indexOf("with_photos") !== -1 && !listing.photos) return false;
    if (state.features.indexOf("with_video") !== -1 && !listing.video) return false;
    if (state.features.indexOf("complete") !== -1 && !listing.complete) return false;

    return true;
  }

  function filterListings(state) {
    return DATA.listings.filter(function (listing) {
      return matchesListing(listing, state);
    });
  }

  function sortListings(list, sort) {
    var copy = list.slice();
    switch (sort) {
      case "newest":
        copy.sort(function (a, b) {
          return a.days - b.days || b.score - a.score;
        });
        break;
      case "cheapest":
        copy.sort(function (a, b) {
          return a.price - b.price || a.days - b.days;
        });
        break;
      case "expensive":
        copy.sort(function (a, b) {
          return b.price - a.price || a.days - b.days;
        });
        break;
      case "largest":
        copy.sort(function (a, b) {
          return b.area - a.area || a.days - b.days;
        });
        break;
      case "smallest":
        copy.sort(function (a, b) {
          return a.area - b.area || a.days - b.days;
        });
        break;
      default:
        copy.sort(function (a, b) {
          return b.score - a.score || a.days - b.days;
        });
    }
    return copy;
  }

  function findListing(id) {
    for (var i = 0; i < DATA.listings.length; i++) {
      if (DATA.listings[i].id === id) return DATA.listings[i];
    }
    return null;
  }

  /* ------------------------------------------------------------------------
     Formatting
     ------------------------------------------------------------------------ */

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatNumber(value) {
    try {
      return Number(value).toLocaleString("fa-IR", { maximumFractionDigits: 1 });
    } catch (error) {
      return UI.toPersianDigits(value);
    }
  }

  function formatPrice(listing) {
    if (listing.deal === "rent") {
      return formatNumber(listing.price) + " میلیارد ودیعه";
    }
    return formatNumber(listing.price) + " میلیارد تومان";
  }

  function formatMarkerPrice(listing) {
    return formatNumber(listing.price) + " میلیارد";
  }

  function bedroomText(bedrooms) {
    if (!bedrooms) return "بدون اتاق";
    if (bedrooms >= 5) return "۵ خواب و بیشتر";
    return formatNumber(bedrooms) + " خواب";
  }

  function metaText(listing) {
    return (CITY_LABELS[listing.city] || "") + "، " + listing.neighborhood;
  }

  function specItems(listing) {
    var items = [formatNumber(listing.area) + " متر", bedroomText(listing.bedrooms)];
    if (listing.year) items.push("ساخت " + formatNumber(listing.year));
    else if (listing.status) items.push(STATUS_LABELS[listing.status] || "");
    if (listing.deal === "rent") items.push("اجاره " + formatNumber(listing.rent) + " میلیون");
    return items.filter(Boolean);
  }

  function specLine(listing) {
    var items = specItems(listing);
    var amenities = listing.amenities
      .slice(0, 3)
      .map(function (id) {
        return AMENITY_LABELS[id] || "";
      })
      .filter(Boolean);
    if (amenities.length) items.push(amenities.join("، "));
    return items.join(" • ");
  }

  function formatRange(min, max, unit) {
    if (min !== null && max !== null) return formatNumber(min) + " تا " + formatNumber(max) + " " + unit;
    if (min !== null) return "حداقل " + formatNumber(min) + " " + unit;
    return "حداکثر " + formatNumber(max) + " " + unit;
  }

  function bedroomChipText(bedrooms) {
    var sorted = bedrooms.slice().sort(function (a, b) {
      return a - b;
    });
    if (sorted.length === 1) {
      if (sorted[0] === 0) return "بدون اتاق";
      if (sorted[0] === 5) return "۵ اتاق و بیشتر";
      return formatNumber(sorted[0]) + " اتاق";
    }
    var consecutive = sorted.every(function (value, index) {
      return index === 0 || value === sorted[index - 1] + 1;
    });
    if (consecutive) return formatNumber(sorted[0]) + " تا " + formatNumber(sorted[sorted.length - 1]) + " اتاق";
    return (
      sorted
        .map(function (value) {
          return value === 0 ? "بدون اتاق" : formatNumber(value);
        })
        .join("، ") + " اتاق"
    );
  }

  /* ------------------------------------------------------------------------
     Element references
     ------------------------------------------------------------------------ */

  var els = {
    tabs: $("#transaction-tabs"),
    topForm: $("#search-bar-form"),
    topTransaction: $("#top-transaction"),
    topCity: $("#top-city"),
    topNeighborhood: $("#top-neighborhood"),
    topType: $("#top-type"),
    advancedBtn: $("#toggle-advanced-btn"),
    sidebar: $("#filter-sidebar"),
    filterForm: $("#filter-form"),
    priceTitle: $("#price-group-title"),
    buyPriceFields: $("#buy-price-fields"),
    rentPriceFields: $("#rent-price-fields"),
    buyMinPrice: $("#buy-min-price"),
    buyMaxPrice: $("#buy-max-price"),
    rentMinDeposit: $("#rent-min-deposit"),
    rentMaxDeposit: $("#rent-max-deposit"),
    rentMinRent: $("#rent-min-rent"),
    rentMaxRent: $("#rent-max-rent"),
    minArea: $("#min-area"),
    maxArea: $("#max-area"),
    bedroomChips: $("#bedroom-chips"),
    yearChips: $("#year-chips"),
    countTitle: $("#results-count-title"),
    context: $("#results-context"),
    demoEmptyToggle: $("#demo-empty-toggle"),
    chips: $("#active-chips"),
    sortSelect: $("#sort-select"),
    viewButtons: $$(".view-mode-btn"),
    gridPanel: $("#grid-view-panel"),
    listPanel: $("#list-view-panel"),
    mapPanel: $("#map-view-panel"),
    mapTitle: $("#map-title"),
    mapMarkers: $("#map-markers"),
    mapList: $("#map-list"),
    mapPreviewCard: $("#map-preview-card"),
    mapPreviewImg: $("#map-preview-img"),
    mapPreviewTitle: $("#map-preview-title"),
    mapPreviewLoc: $("#map-preview-loc"),
    mapPreviewPrice: $("#map-preview-price"),
    mapPreviewLink: $("#map-preview-link"),
    emptyPanel: $("#empty-state-panel"),
    restoreBtn: $("#restore-results-btn"),
    pagination: $("#pagination"),
    openFilterBtn: $("#open-mobile-filter-btn"),
    closeFilterBtn: $("#close-filter-btn"),
    mobileFilterLabel: $("#mobile-filter-label"),
    mobileMapToggle: $("#mobile-map-toggle-btn"),
    navLinks: $$("[data-nav-transaction]")
  };

  var state = parseState(window.location.search);
  var demoEmpty = false;
  var selectedMapId = null;

  /* ------------------------------------------------------------------------
     Chips
     ------------------------------------------------------------------------ */

  function buildChips() {
    var chips = [];

    if (state.city) {
      chips.push({ key: "city", label: CITY_LABELS[state.city] || state.city });
    }

    state.types.forEach(function (type) {
      chips.push({ key: "type:" + type, label: TYPE_LABELS[type] || type });
    });

    if (state.neighborhood) {
      chips.push({ key: "neighborhood", label: state.neighborhood });
    }

    if (state.min_price !== null || state.max_price !== null) {
      chips.push({
        key: "price",
        label: (state.transaction === "rent" ? "ودیعه " : "") + formatRange(state.min_price, state.max_price, "میلیارد")
      });
    }

    if (state.min_rent !== null || state.max_rent !== null) {
      chips.push({ key: "rent", label: "اجاره " + formatRange(state.min_rent, state.max_rent, "میلیون") });
    }

    if (state.min_area !== null || state.max_area !== null) {
      chips.push({ key: "area", label: formatRange(state.min_area, state.max_area, "متر") });
    }

    if (state.bedrooms.length) {
      chips.push({ key: "bedrooms", label: bedroomChipText(state.bedrooms) });
    }

    if (state.years.length) {
      chips.push({
        key: "year",
        label: state.years
          .map(function (id) {
            return YEAR_LABELS[id] || id;
          })
          .join("، ")
      });
    }

    if (state.amenities.length) {
      chips.push({
        key: "amenities",
        label: state.amenities
          .map(function (id) {
            return AMENITY_LABELS[id] || id;
          })
          .join("، ")
      });
    }

    if (state.statuses.length) {
      chips.push({
        key: "status",
        label: state.statuses
          .map(function (id) {
            return STATUS_LABELS[id] || id;
          })
          .join("، ")
      });
    }

    if (state.features.length) {
      chips.push({
        key: "feature",
        label: state.features
          .map(function (id) {
            return FEATURE_LABELS[id] || id;
          })
          .join("، ")
      });
    }

    return chips;
  }

  function renderChips() {
    var chips = buildChips();
    var html = chips
      .map(function (chip) {
        return (
          '<span class="chip-item">' +
          "<span>" + escapeHtml(chip.label) + "</span>" +
          '<button type="button" class="chip-remove" data-chip="' + escapeHtml(chip.key) + '" aria-label="حذف فیلتر ' + escapeHtml(chip.label) + '">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-close"></use></svg>' +
          "</button>" +
          "</span>"
        );
      })
      .join("");

    if (chips.length) {
      html += '<button type="button" class="clear-all-btn" data-clear-all>حذف همه فیلترها</button>';
    }

    els.chips.innerHTML = html;
    els.mobileFilterLabel.textContent = "فیلترها (" + formatNumber(chips.length) + ")";
  }

  function removeChip(key) {
    var next = cloneState(state);

    if (key === "city") next.city = "";
    else if (key === "neighborhood") next.neighborhood = "";
    else if (key.indexOf("type:") === 0) {
      var type = key.slice(5);
      next.types = next.types.filter(function (item) {
        return item !== type;
      });
    } else if (key === "price") {
      next.min_price = null;
      next.max_price = null;
    } else if (key === "rent") {
      next.min_rent = null;
      next.max_rent = null;
    } else if (key === "area") {
      next.min_area = null;
      next.max_area = null;
    } else if (key === "bedrooms") next.bedrooms = [];
    else if (key === "year") next.years = [];
    else if (key === "amenities") next.amenities = [];
    else if (key === "status") next.statuses = [];
    else if (key === "feature") next.features = [];

    next.page = 1;
    applyState(next, { push: true });
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */

  function render() {
    var matches = sortListings(filterListings(state), state.sort);
    var total = matches.length;
    var totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    if (state.page > totalPages) {
      state.page = totalPages;
      writeUrl(state, "replace");
    }

    var startIndex = (state.page - 1) * PAGE_SIZE;
    var pageListings = matches.slice(startIndex, startIndex + PAGE_SIZE);

    renderSummary(total);
    renderChips();
    renderGrid(pageListings);
    renderList(pageListings);
    renderMap(pageListings);
    renderPagination(state.page, totalPages);
    renderVisibility(total, totalPages);
    UI.refreshFavorites(document);
  }

  function renderSummary(total) {
    els.countTitle.textContent = formatNumber(total) + " ملک مطابق جستجوی شما پیدا شد";

    var cityText = state.city ? CITY_LABELS[state.city] || state.city : "همه شهرها";
    var typeText = state.types.length === 1
      ? TYPE_LABELS[state.types[0]] || state.types[0]
      : state.types.length
        ? state.types
            .map(function (id) {
              return TYPE_LABELS[id] || id;
            })
            .join("، ")
        : "همه موارد";

    els.context.textContent = "(" + cityText + " • " + typeText + ")";
  }

  function gridCard(listing) {
    var badge = listing.badge
      ? '<span class="badge badge--' + listing.badgeStyle + '">' + escapeHtml(listing.badge) + "</span>"
      : "";

    var specs = specItems(listing)
      .map(function (item) {
        return "<li>" + escapeHtml(item) + "</li>";
      })
      .join('<li aria-hidden="true">•</li>');

    return (
      '<article class="property-card" data-listing data-id="' + listing.id + '" data-city="' + listing.city + '" data-type="' + listing.type + '" data-deal="' + listing.deal + '">' +
        '<div class="property-media">' +
          '<a class="property-media-link" href="../../properties/' + listing.id + '/" tabindex="-1" aria-label="مشاهده جزئیات ' + escapeHtml(listing.title) + '">' +
            '<img src="../../assets/img/' + listing.image + '" alt="" width="1200" height="896" loading="lazy">' +
          "</a>" +
          badge +
          '<button type="button" class="fav-btn" data-favorite aria-pressed="false" aria-label="افزودن ' + escapeHtml(listing.title) + ' به علاقه‌مندی‌ها">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-favorite"></use></svg>' +
          "</button>" +
          '<span class="property-photo-count"><svg class="icon" aria-hidden="true"><use href="#i-photo-camera"></use></svg>' +
            formatNumber(listing.photos) + " تصویر</span>" +
        "</div>" +
        '<header class="property-body">' +
          '<div class="property-card-top">' +
            '<p class="property-meta"><svg class="icon" aria-hidden="true"><use href="#i-location"></use></svg><span>' + escapeHtml(metaText(listing)) + "</span></p>" +
            '<span class="property-date">' + escapeHtml(listing.dateLabel) + "</span>" +
          "</div>" +
          '<h3 class="property-title"><a href="../../properties/' + listing.id + '/">' + escapeHtml(listing.title) + "</a></h3>" +
        "</header>" +
        '<div class="property-specs"><ul>' + specs + "</ul></div>" +
        '<footer class="property-footer">' +
          '<span class="property-price">' + escapeHtml(formatPrice(listing)) + "</span>" +
          '<a href="../../properties/' + listing.id + '/" class="property-link"><span>مشاهده جزئیات</span>' +
            '<svg class="icon" aria-hidden="true"><use href="#i-arrow-back"></use></svg></a>' +
        "</footer>" +
      "</article>"
    );
  }

  function listCard(listing) {
    var badge = listing.badge
      ? '<span class="badge badge--' + listing.badgeStyle + '">' + escapeHtml(listing.badge) + "</span>"
      : "";

    return (
      '<article class="property-card property-card--list" data-listing data-id="' + listing.id + '" data-city="' + listing.city + '" data-type="' + listing.type + '" data-deal="' + listing.deal + '">' +
        '<div class="property-media">' +
          '<a class="property-media-link" href="../../properties/' + listing.id + '/" tabindex="-1" aria-label="مشاهده جزئیات ' + escapeHtml(listing.title) + '">' +
            '<img src="../../assets/img/' + listing.image + '" alt="" width="1200" height="896" loading="lazy">' +
          "</a>" +
          badge +
        "</div>" +
        '<div class="property-list-body">' +
          "<div>" +
            '<div class="property-list-head">' +
              '<p class="property-meta"><svg class="icon" aria-hidden="true"><use href="#i-location"></use></svg><span>' + escapeHtml(metaText(listing)) + "</span></p>" +
              '<span class="property-date">' + escapeHtml(listing.dateLabel) + "</span>" +
            "</div>" +
            '<h3 class="property-title"><a href="../../properties/' + listing.id + '/">' + escapeHtml(listing.title) + "</a></h3>" +
            '<p class="property-list-specs">' + escapeHtml(specLine(listing)) + "</p>" +
          "</div>" +
          '<div class="property-list-footer">' +
            '<span class="property-price">' + escapeHtml(formatPrice(listing)) + "</span>" +
            '<a href="../../properties/' + listing.id + '/" class="btn btn-primary">مشاهده جزئیات</a>' +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function renderGrid(pageListings) {
    els.gridPanel.innerHTML = pageListings.map(gridCard).join("");
  }

  function renderList(pageListings) {
    els.listPanel.innerHTML = pageListings.map(listCard).join("");
  }

  function mapScopeLabel() {
    if (!state.city) return "همه شهرها";
    if (state.city === "tehran") return "شمال و مرکز تهران";
    return CITY_LABELS[state.city] || state.city;
  }

  function renderMap(pageListings) {
    els.mapTitle.textContent = "جستجوی روی نقشه — " + mapScopeLabel();
    els.mapPanel.classList.toggle("map-panel--generic", state.city !== "tehran");

    els.mapMarkers.innerHTML = pageListings
      .map(function (listing) {
        return (
          '<button type="button" class="map-marker" data-marker="' + listing.id + '" style="left:' + listing.map[0] + "%;top:" + listing.map[1] + '%">' +
          escapeHtml(formatMarkerPrice(listing)) +
          "</button>"
        );
      })
      .join("");

    els.mapList.innerHTML = pageListings
      .map(function (listing) {
        return (
          '<button type="button" class="map-list-item" data-marker="' + listing.id + '">' +
            '<img src="../../assets/img/' + listing.image + '" alt="" width="64" height="64" loading="lazy">' +
            '<span class="map-list-body">' +
              '<span class="map-list-title">' + escapeHtml(listing.title) + "</span>" +
              '<span class="map-list-meta">' +
                escapeHtml(formatNumber(listing.area) + " متر • " + bedroomText(listing.bedrooms) + " • " + (listing.year ? formatNumber(listing.year) : "—")) +
              "</span>" +
              '<span class="map-list-price">' + escapeHtml(formatPrice(listing)) + "</span>" +
            "</span>" +
          "</button>"
        );
      })
      .join("");

    if (pageListings.length) {
      var stillVisible = pageListings.some(function (listing) {
        return listing.id === selectedMapId;
      });
      selectMarker(stillVisible ? selectedMapId : pageListings[0].id, false);
    } else {
      selectedMapId = null;
    }
  }

  function selectMarker(id, scroll) {
    var listing = findListing(id);
    if (!listing) return;

    selectedMapId = id;

    $$(".map-marker", els.mapPanel).forEach(function (marker) {
      marker.classList.toggle("is-active", marker.getAttribute("data-marker") === id);
    });

    $$(".map-list-item", els.mapPanel).forEach(function (item) {
      var isActive = item.getAttribute("data-marker") === id;
      item.classList.toggle("is-active", isActive);
      if (isActive && scroll && typeof item.scrollIntoView === "function") {
        item.scrollIntoView({ block: "nearest" });
      }
    });

    els.mapPreviewImg.src = "../../assets/img/" + listing.image;
    els.mapPreviewImg.alt = listing.title;
    els.mapPreviewTitle.textContent = listing.title;
    els.mapPreviewLoc.textContent = metaText(listing) + " • " + formatNumber(listing.area) + " متر";
    els.mapPreviewPrice.textContent = formatPrice(listing);
    els.mapPreviewLink.setAttribute("href", "../../properties/" + listing.id + "/");
  }

  function pageNumbers(current, total) {
    if (total <= 7) {
      var all = [];
      for (var i = 1; i <= total; i++) all.push(i);
      return all;
    }
    var pages = [1];
    var start = Math.max(2, current - 1);
    var end = Math.min(total - 1, current + 1);
    if (start > 2) pages.push("…");
    for (var page = start; page <= end; page++) pages.push(page);
    if (end < total - 1) pages.push("…");
    pages.push(total);
    return pages;
  }

  function renderPagination(current, totalPages) {
    if (totalPages <= 1) {
      els.pagination.innerHTML = "";
      els.pagination.hidden = true;
      return;
    }

    els.pagination.hidden = false;

    var html =
      '<button type="button" class="page-btn" data-page="' + (current - 1) + '"' + (current === 1 ? " disabled" : "") + ' aria-label="صفحه قبلی">' +
      '<svg class="icon" aria-hidden="true"><use href="#i-chevron-right"></use></svg>' +
      "</button>";

    pageNumbers(current, totalPages).forEach(function (page) {
      if (page === "…") {
        html += '<span class="page-ellipsis">…</span>';
      } else {
        html +=
          '<button type="button" class="page-btn" data-page="' + page + '"' + (page === current ? ' aria-current="page"' : "") + ">" +
          formatNumber(page) +
          "</button>";
      }
    });

    html +=
      '<button type="button" class="page-btn" data-page="' + (current + 1) + '"' + (current === totalPages ? " disabled" : "") + ' aria-label="صفحه بعدی">' +
      '<svg class="icon" aria-hidden="true"><use href="#i-chevron-left"></use></svg>' +
      "</button>";

    els.pagination.innerHTML = html;
  }

  function renderVisibility(total, totalPages) {
    var isEmpty = total === 0 || demoEmpty;

    els.gridPanel.hidden = isEmpty || state.view !== "grid";
    els.listPanel.hidden = isEmpty || state.view !== "list";
    els.mapPanel.hidden = isEmpty || state.view !== "map";
    els.emptyPanel.hidden = !isEmpty;

    if (isEmpty) {
      els.pagination.hidden = true;
    } else if (totalPages > 1) {
      els.pagination.hidden = false;
    } else {
      els.pagination.hidden = true;
    }
  }

  /* ------------------------------------------------------------------------
     Controls <-> state sync
     ------------------------------------------------------------------------ */

  function setPressed(buttons, isPressed) {
    buttons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(isPressed(button)));
    });
  }

  function syncControls() {
    /* Transaction tabs */
    $$(".search-tab", els.tabs).forEach(function (tab) {
      var isSelected = tab.getAttribute("data-tx") === state.transaction;
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
    });

    /* Top search bar */
    if (els.topTransaction) els.topTransaction.value = state.transaction;
    if (els.topCity) els.topCity.value = state.city;
    if (els.topNeighborhood) els.topNeighborhood.value = state.neighborhood;
    if (els.topType) els.topType.value = state.types.length === 1 ? state.types[0] : "";

    /* Navigation highlight */
    els.navLinks.forEach(function (link) {
      if (link.getAttribute("data-nav-transaction") === state.transaction) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    /* Sidebar: property types */
    $$('input[data-filter="type"]', els.filterForm).forEach(function (input) {
      input.checked = state.types.indexOf(input.value) !== -1;
    });

    /* Sidebar: price fields (buy vs deposit/rent) */
    var isRent = state.transaction === "rent";
    if (els.buyPriceFields) els.buyPriceFields.hidden = isRent;
    if (els.rentPriceFields) els.rentPriceFields.hidden = !isRent;
    if (els.priceTitle) {
      els.priceTitle.textContent = isRent ? "ودیعه و اجاره (تومان)" : "محدوده قیمت (تومان)";
    }
    if (isRent) {
      if (els.rentMinDeposit) els.rentMinDeposit.value = state.min_price === null ? "" : formatNumber(state.min_price);
      if (els.rentMaxDeposit) els.rentMaxDeposit.value = state.max_price === null ? "" : formatNumber(state.max_price);
      if (els.rentMinRent) els.rentMinRent.value = state.min_rent === null ? "" : formatNumber(state.min_rent);
      if (els.rentMaxRent) els.rentMaxRent.value = state.max_rent === null ? "" : formatNumber(state.max_rent);
    } else {
      if (els.buyMinPrice) els.buyMinPrice.value = state.min_price === null ? "" : formatNumber(state.min_price);
      if (els.buyMaxPrice) els.buyMaxPrice.value = state.max_price === null ? "" : formatNumber(state.max_price);
    }

    /* Sidebar: area */
    if (els.minArea) els.minArea.value = state.min_area === null ? "" : formatNumber(state.min_area);
    if (els.maxArea) els.maxArea.value = state.max_area === null ? "" : formatNumber(state.max_area);

    /* Sidebar: bedrooms & construction year toggles */
    setPressed($$("[data-bedroom]", els.bedroomChips), function (button) {
      return state.bedrooms.indexOf(Number(button.getAttribute("data-bedroom"))) !== -1;
    });
    setPressed($$("[data-year]", els.yearChips), function (button) {
      return state.years.indexOf(button.getAttribute("data-year")) !== -1;
    });

    /* Sidebar: amenities, status, listing features */
    $$('input[data-filter="amenity"]', els.filterForm).forEach(function (input) {
      input.checked = state.amenities.indexOf(input.value) !== -1;
    });
    $$('input[data-filter="status"]', els.filterForm).forEach(function (input) {
      input.checked = state.statuses.indexOf(input.value) !== -1;
    });
    $$('input[data-filter="feature"]', els.filterForm).forEach(function (input) {
      input.checked = state.features.indexOf(input.value) !== -1;
    });

    /* Sorting & display mode */
    if (els.sortSelect) els.sortSelect.value = state.sort;
    els.viewButtons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-view") === state.view));
    });

    syncDemoToggle();
  }

  function syncDemoToggle() {
    if (!els.demoEmptyToggle) return;
    els.demoEmptyToggle.setAttribute("aria-pressed", String(demoEmpty));
    els.demoEmptyToggle.textContent = demoEmpty ? "بازگشت به نتایج" : "نمایش وضعیت بدون نتیجه";
  }

  /* ------------------------------------------------------------------------
     State changes
     ------------------------------------------------------------------------ */

  function applyState(next, options) {
    options = options || {};
    state = next;
    if (state.page < 1) state.page = 1;
    demoEmpty = false;

    writeUrl(state, options.push ? "push" : "replace");
    syncControls();
    render();

    if (options.scroll) {
      var target = $("#results");
      if (target) UI.scrollToSection(target);
    }
  }

  function clearAll() {
    closeDrawer();
    applyState(emptyState(), { push: true, scroll: true });
  }

  function readFilterForm() {
    var next = cloneState(state);

    next.types = $$('input[data-filter="type"]:checked', els.filterForm).map(function (input) {
      return input.value;
    });

    if (state.transaction === "rent") {
      next.min_price = parseMoney(els.rentMinDeposit.value, "billion");
      next.max_price = parseMoney(els.rentMaxDeposit.value, "billion");
      next.min_rent = parseMoney(els.rentMinRent.value, "million");
      next.max_rent = parseMoney(els.rentMaxRent.value, "million");
    } else {
      next.min_price = parseMoney(els.buyMinPrice.value, "billion");
      next.max_price = parseMoney(els.buyMaxPrice.value, "billion");
      next.min_rent = null;
      next.max_rent = null;
    }

    next.min_area = UI.parseNumber(els.minArea.value);
    next.max_area = UI.parseNumber(els.maxArea.value);

    next.bedrooms = $$("[data-bedroom]", els.bedroomChips)
      .filter(function (button) {
        return button.getAttribute("aria-pressed") === "true";
      })
      .map(function (button) {
        return Number(button.getAttribute("data-bedroom"));
      })
      .sort(function (a, b) {
        return a - b;
      });

    next.years = $$("[data-year]", els.yearChips)
      .filter(function (button) {
        return button.getAttribute("aria-pressed") === "true";
      })
      .map(function (button) {
        return button.getAttribute("data-year");
      });

    next.amenities = $$('input[data-filter="amenity"]:checked', els.filterForm).map(function (input) {
      return input.value;
    });
    next.statuses = $$('input[data-filter="status"]:checked', els.filterForm).map(function (input) {
      return input.value;
    });
    next.features = $$('input[data-filter="feature"]:checked', els.filterForm).map(function (input) {
      return input.value;
    });

    return next;
  }

  function hasReversedRange(min, max) {
    return min !== null && max !== null && min > max;
  }

  /* ------------------------------------------------------------------------
     Mobile filter drawer
     ------------------------------------------------------------------------ */

  function openDrawer() {
    if (!els.sidebar) return;
    els.sidebar.classList.add("is-open");
    document.body.classList.add("filter-open");
    if (els.closeFilterBtn && els.closeFilterBtn.focus) els.closeFilterBtn.focus();
  }

  function closeDrawer() {
    if (!els.sidebar || !els.sidebar.classList.contains("is-open")) return;
    els.sidebar.classList.remove("is-open");
    document.body.classList.remove("filter-open");
  }

  /* ------------------------------------------------------------------------
     Events
     ------------------------------------------------------------------------ */

  /* Transaction tabs */
  UI.initTabs(els.tabs, function (tab) {
    var transaction = tab.getAttribute("data-tx");
    if (!transaction || transaction === state.transaction) return;

    var next = cloneState(state);
    next.transaction = transaction;
    next.page = 1;
    if (transaction !== "rent") {
      next.min_rent = null;
      next.max_rent = null;
    }
    applyState(next, { push: true });
  });

  /* Top search bar: transaction select applies immediately */
  if (els.topTransaction) {
    els.topTransaction.addEventListener("change", function () {
      var transaction = els.topTransaction.value;
      if (transaction === state.transaction) return;
      var next = cloneState(state);
      next.transaction = transaction;
      next.page = 1;
      if (transaction !== "rent") {
        next.min_rent = null;
        next.max_rent = null;
      }
      applyState(next, { push: true });
    });
  }

  /* Top search bar: submit applies city, neighbourhood and type */
  if (els.topForm) {
    els.topForm.addEventListener("submit", function (event) {
      event.preventDefault();

      var next = cloneState(state);
      var transaction = els.topTransaction.value;
      if (transaction !== state.transaction) {
        next.transaction = transaction;
        if (transaction !== "rent") {
          next.min_rent = null;
          next.max_rent = null;
        }
      }
      next.city = els.topCity.value;
      next.neighborhood = els.topNeighborhood.value.trim();
      next.types = els.topType.value ? [els.topType.value] : [];
      next.page = 1;

      applyState(next, { push: true, scroll: true });
    });
  }

  /* Advanced filters button — opens the drawer on mobile, focuses the sidebar on desktop */
  if (els.advancedBtn) {
    els.advancedBtn.addEventListener("click", function () {
      if (window.innerWidth < 1024) {
        openDrawer();
        return;
      }
      if (els.sidebar) UI.scrollToSection(els.sidebar);
      var target = state.transaction === "rent" ? els.rentMinDeposit : els.buyMinPrice;
      if (target && target.focus) target.focus();
    });
  }

  /* Sidebar: bedroom / year toggle buttons */
  [els.bedroomChips, els.yearChips].forEach(function (container) {
    if (!container) return;
    container.addEventListener("click", function (event) {
      var button = event.target.closest(".filter-chip-btn");
      if (!button) return;
      var pressed = button.getAttribute("aria-pressed") === "true";
      button.setAttribute("aria-pressed", String(!pressed));
    });
  });

  /* Sidebar: apply */
  if (els.filterForm) {
    els.filterForm.addEventListener("submit", function (event) {
      event.preventDefault();

      var next = readFilterForm();

      if (hasReversedRange(next.min_price, next.max_price)) {
        UI.showToast("حداقل قیمت نمی‌تواند بیشتر از حداکثر قیمت باشد");
        return;
      }
      if (next.transaction === "rent" && hasReversedRange(next.min_rent, next.max_rent)) {
        UI.showToast("حداقل اجاره نمی‌تواند بیشتر از حداکثر اجاره باشد");
        return;
      }
      if (hasReversedRange(next.min_area, next.max_area)) {
        UI.showToast("حداقل متراژ نمی‌تواند بیشتر از حداکثر متراژ باشد");
        return;
      }

      next.page = 1;
      closeDrawer();
      applyState(next, { push: true, scroll: true });
    });
  }

  /* Sorting */
  if (els.sortSelect) {
    els.sortSelect.addEventListener("change", function () {
      var next = cloneState(state);
      next.sort = SORTS.indexOf(els.sortSelect.value) !== -1 ? els.sortSelect.value : "relevant";
      next.page = 1;
      applyState(next, { push: false });
    });
  }

  /* Display mode */
  els.viewButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var view = button.getAttribute("data-view");
      if (VIEWS.indexOf(view) === -1 || view === state.view) return;
      var next = cloneState(state);
      next.view = view;
      applyState(next, { push: false });
    });
  });

  /* Demo: preview the empty state without touching the real results */
  if (els.demoEmptyToggle) {
    els.demoEmptyToggle.addEventListener("click", function () {
      demoEmpty = !demoEmpty;
      syncDemoToggle();
      render();
    });
  }

  /* Restore / clear all */
  if (els.restoreBtn) {
    els.restoreBtn.addEventListener("click", function () {
      clearAll();
    });
  }

  /* Delegated clicks: clear-all, chips, pagination, map markers */
  document.addEventListener("click", function (event) {
    if (event.target.closest("[data-clear-all]")) {
      clearAll();
      return;
    }

    var chipButton = event.target.closest(".chip-remove");
    if (chipButton) {
      removeChip(chipButton.getAttribute("data-chip"));
      return;
    }

    var pageButton = event.target.closest("#pagination [data-page]");
    if (pageButton) {
      if (pageButton.disabled) return;
      var page = Number(pageButton.getAttribute("data-page"));
      if (!page || page < 1 || page === state.page) return;
      var next = cloneState(state);
      next.page = page;
      applyState(next, { push: false, scroll: true });
      return;
    }

    /* Whole-card click opens the property page — links, buttons and the
       favourite toggle keep their own behaviour. */
    var card = event.target.closest("[data-listing]");
    if (card && !event.target.closest("a, button, input, select, textarea, label")) {
      var detailsLink = card.querySelector(".property-link");
      if (detailsLink) window.location.assign(detailsLink.getAttribute("href"));
      return;
    }

    var marker = event.target.closest(".map-marker, .map-list-item");
    if (marker) {
      selectMarker(marker.getAttribute("data-marker"), marker.classList.contains("map-marker"));
    }
  });

  /* Mobile filter bar */
  if (els.openFilterBtn) {
    els.openFilterBtn.addEventListener("click", openDrawer);
  }
  if (els.closeFilterBtn) {
    els.closeFilterBtn.addEventListener("click", closeDrawer);
  }
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeDrawer();
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth >= 1024) closeDrawer();
  });

  /* Mobile map shortcut */
  if (els.mobileMapToggle) {
    els.mobileMapToggle.addEventListener("click", function () {
      if (state.view !== "map") {
        var next = cloneState(state);
        next.view = "map";
        applyState(next, { push: false });
      }
      if (els.mapPanel && !els.mapPanel.hidden) UI.scrollToSection(els.mapPanel);
    });
  }

  /* Back / forward navigation */
  window.addEventListener("popstate", function () {
    state = parseState(window.location.search);
    demoEmpty = false;
    syncControls();
    render();
  });

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  syncControls();
  render();
  canonicalizeUrl();
})();