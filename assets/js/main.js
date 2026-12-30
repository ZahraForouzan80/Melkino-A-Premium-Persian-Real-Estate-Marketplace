/* ==========================================================================
   MELKINO — main.js
   Homepage-only behaviour layer (shared UI lives in shared.js).
   --------------------------------------------------------------------------
   * Scroll-spy keeps the navigation in sync with the section in view.
   * The transaction tabs drive the hidden `transaction` field of the search
     form, so submitting «جستجوی ملک» navigates to the search results page
     (/properties/search/) with the chosen filters in the query string.
   * The form also works without JavaScript: it is a plain GET form whose
     action is properties/search/.
   ========================================================================== */
(function () {
  "use strict";

  var UI = window.MelkinoUI;
  if (!UI) return;

  var $ = UI.$;
  var $$ = UI.$$;
  var header = $("#site-header");

  /* ------------------------------------------------------------------------
     Scroll-spy — keeps the navigation in sync with the section in view
     ------------------------------------------------------------------------ */

  var spySections = ["top", "categories", "featured", "transactions", "locations", "owner-cta", "latest"]
    .map(function (id) {
      return document.getElementById(id);
    })
    .filter(Boolean);

  var navGroups = [
    { container: $(".primary-nav"), selector: "a" },
    { container: $("#mobile-nav"), selector: "a.mobile-link" }
  ].filter(function (group) {
    return group.container;
  });

  function setActiveNav(sectionId) {
    navGroups.forEach(function (group) {
      var assigned = false;
      $$(group.selector, group.container).forEach(function (link) {
        var isMatch = !assigned && link.getAttribute("href") === "#" + sectionId;
        if (isMatch) {
          assigned = true;
          link.setAttribute("aria-current", "page");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    });
  }

  var spyTick = false;

  function syncScrollSpy() {
    spyTick = false;
    if (!spySections.length) return;
    var offset = (header ? header.getBoundingClientRect().height : 0) + 96;
    var currentId = spySections[0].id;

    spySections.forEach(function (section) {
      if (section.getBoundingClientRect().top - offset <= 0) currentId = section.id;
    });

    setActiveNav(currentId);
  }

  function requestSpySync() {
    if (spyTick) return;
    spyTick = true;
    UI.raf(syncScrollSpy);
  }

  window.addEventListener("scroll", requestSpySync, { passive: true });
  window.addEventListener("resize", requestSpySync);
  syncScrollSpy();

  /* ------------------------------------------------------------------------
     Search form — navigate to /properties/search/ with query parameters
     ------------------------------------------------------------------------ */

  var searchForm = $("#search-form");
  var transactionInput = $("#search-transaction");

  UI.initTabs($(".search-tabs"), function (tab) {
    var transaction = tab.getAttribute("data-tab");
    if (!transaction) return;
    if (transactionInput) transactionInput.value = transaction;
  });

  /* Fields sent to the search results page, in a stable order. */
  var SEARCH_FIELDS = [
    "transaction",
    "city",
    "neighborhood",
    "type",
    "bedrooms",
    "min_price",
    "max_price",
    "min_area",
    "max_area"
  ];

  /* City and type are always sent — an empty value means "all". */
  var ALWAYS_SENT = ["transaction", "city", "type"];

  function buildSearchUrl(form) {
    var data = new FormData(form);
    var params = new URLSearchParams();

    SEARCH_FIELDS.forEach(function (name) {
      var value = data.get(name);
      if (value === null) return;
      value = String(value).trim();
      if (value === "" && ALWAYS_SENT.indexOf(name) === -1) return;
      params.set(name, value);
    });

    var action = form.getAttribute("action") || "properties/search/";
    var query = params.toString();
    return action + (query ? "?" + query : "");
  }

  function hasReversedRange(minValue, maxValue) {
    var min = UI.parseNumber(minValue);
    var max = UI.parseNumber(maxValue);
    return min !== null && max !== null && min > max;
  }

  if (searchForm) {
    searchForm.addEventListener("submit", function (event) {
      /* Without URLSearchParams let the native GET form submit instead. */
      if (typeof URLSearchParams === "undefined") return;

      event.preventDefault();

      var data = new FormData(searchForm);

      if (hasReversedRange(data.get("min_price"), data.get("max_price"))) {
        UI.showToast("حداقل قیمت نمی‌تواند بیشتر از حداکثر قیمت باشد");
        return;
      }

      if (hasReversedRange(data.get("min_area"), data.get("max_area"))) {
        UI.showToast("حداقل متراژ نمی‌تواند بیشتر از حداکثر متراژ باشد");
        return;
      }

      UI.navigate(buildSearchUrl(searchForm));
    });
  }
})();