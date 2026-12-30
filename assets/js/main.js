/* ==========================================================================
   MELKINO — main.js
   Homepage-only behaviour layer (shared UI lives in shared.js).
   --------------------------------------------------------------------------
   * Scroll-spy keeps the navigation in sync with the section in view.
   * The transaction tabs drive the hidden `transaction` field of the search
     form, so the chosen deal type is submitted with the form.
   * Searching is a plain, native HTML GET form submission: the form's action
     is `properties/search/`, so the browser performs a real page navigation
     to /properties/search/?<filters>. This file does NOT listen for the
     submit event, does NOT call preventDefault() and does NOT render any
     search results on the homepage — there is no inline results section,
     no modal and no AJAX anywhere in the homepage layer.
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
     Search form — native GET submission to /properties/search/
     ------------------------------------------------------------------------
     The transaction tabs only fill the hidden `transaction` input; the form
     itself is submitted by the browser (method="get", action="properties/
     search/"). Every named field — transaction, city, neighborhood, type,
     bedrooms, min_price, max_price, min_area, max_area — travels in the URL
     query string to the dedicated search results page.
     ------------------------------------------------------------------------ */

  var transactionInput = $("#search-transaction");

  UI.initTabs($(".search-tabs"), function (tab) {
    var transaction = tab.getAttribute("data-tab");
    if (!transaction) return;
    if (transactionInput) transactionInput.value = transaction;
  });
})();