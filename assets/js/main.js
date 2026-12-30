/* ==========================================================================
   MELKINO — main.js
   Progressive-enhancement layer for the static homepage.
   Vanilla JS, no dependencies. Every feature degrades gracefully.
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (selector, context) {
    return (context || document).querySelector(selector);
  };

  var $$ = function (selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  };

  var prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var scrollBehavior = prefersReducedMotion ? "auto" : "smooth";
  var raf =
    typeof window.requestAnimationFrame === "function"
      ? window.requestAnimationFrame.bind(window)
      : function (callback) {
          return window.setTimeout(callback, 16);
        };

  function scrollToSection(element) {
    if (!element) return;
    if (typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ behavior: scrollBehavior, block: "start" });
    }
  }

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */

  var ICON_SPRITE_IDS = ["favorite", "favorite-filled", "check", "call", "search", "close"];

  var toastEl = $("#toast");
  var toastTimer = null;

  function showToast(message, iconId) {
    if (!toastEl) return;
    var icon = ICON_SPRITE_IDS.indexOf(iconId) !== -1 ? iconId : "check";
    toastEl.innerHTML =
      '<svg class="icon" aria-hidden="true"><use href="#i-' + icon + '"></use></svg><span>' + message + "</span>";
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove("is-visible");
    }, 3200);
  }

  function toPersianDigits(value) {
    try {
      return Number(value).toLocaleString("fa-IR");
    } catch (error) {
      return String(value);
    }
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      if (dialog.open) dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  }

  /* ------------------------------------------------------------------------
     Sticky header — elevation state
     ------------------------------------------------------------------------ */

  var header = $("#site-header");

  function syncHeaderState() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }

  syncHeaderState();
  window.addEventListener("scroll", syncHeaderState, { passive: true });

  /* ------------------------------------------------------------------------
     Mobile navigation drawer
     ------------------------------------------------------------------------ */

  var menuBtn = $("#mobile-menu-btn");
  var mobileNav = $("#mobile-nav");
  var menuIconUse = menuBtn ? menuBtn.querySelector("use") : null;

  function setMobileMenu(open) {
    if (!menuBtn || !mobileNav) return;
    mobileNav.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
    if (menuIconUse) menuIconUse.setAttribute("href", open ? "#i-close" : "#i-menu");
  }

  if (menuBtn && mobileNav) {
    menuBtn.addEventListener("click", function () {
      setMobileMenu(!mobileNav.classList.contains("is-open"));
    });

    mobileNav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setMobileMenu(false);
    });

    document.addEventListener("click", function (event) {
      if (!mobileNav.classList.contains("is-open")) return;
      if (event.target.closest("#mobile-nav") || event.target.closest("#mobile-menu-btn")) return;
      setMobileMenu(false);
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth >= 1024) setMobileMenu(false);
    });
  }

  /* ------------------------------------------------------------------------
     Account dropdown
     ------------------------------------------------------------------------ */

  var profileBtn = $("#profile-btn");
  var profileMenu = $("#profile-menu");

  function setProfileMenu(open) {
    if (!profileBtn || !profileMenu) return;
    profileMenu.classList.toggle("is-open", open);
    profileBtn.setAttribute("aria-expanded", String(open));
  }

  if (profileBtn && profileMenu) {
    profileBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      setProfileMenu(!profileMenu.classList.contains("is-open"));
    });

    document.addEventListener("click", function (event) {
      if (!event.target.closest(".profile-wrap")) setProfileMenu(false);
    });

    profileMenu.addEventListener("click", function (event) {
      if (event.target.closest("a")) setProfileMenu(false);
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (profileMenu && profileMenu.classList.contains("is-open")) {
      setProfileMenu(false);
      profileBtn.focus();
    }
    if (mobileNav && mobileNav.classList.contains("is-open")) {
      setMobileMenu(false);
      menuBtn.focus();
    }
  });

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
    raf(syncScrollSpy);
  }

  window.addEventListener("scroll", requestSpySync, { passive: true });
  window.addEventListener("resize", requestSpySync);
  syncScrollSpy();

  /* ------------------------------------------------------------------------
     Search transaction tabs (accessible tablist, RTL arrow-key support)
     ------------------------------------------------------------------------ */

  var tabs = $$(".search-tab");
  var activeTab = "buy";

  function selectTab(tab, shouldFocus) {
    tabs.forEach(function (item) {
      var isSelected = item === tab;
      item.setAttribute("aria-selected", String(isSelected));
      item.tabIndex = isSelected ? 0 : -1;
    });
    activeTab = tab.dataset.tab;
    if (shouldFocus) tab.focus();
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      selectTab(tab);
    });

    tab.addEventListener("keydown", function (event) {
      var step = 0;
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") step = 1;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") step = -1;
      if (!step) return;
      event.preventDefault();
      var nextIndex = (index + step + tabs.length) % tabs.length;
      selectTab(tabs[nextIndex], true);
    });
  });

  /* ------------------------------------------------------------------------
     Search filtering
     ------------------------------------------------------------------------ */

  var searchForm = $("#search-form");
  var statusEl = $("#search-status");
  var emptyState = $("#empty-state");
  var featuredGrid = $("#featured-grid");
  var latestGrid = $("#latest-grid");
  var listings = $$("[data-listing]");
  var searchHasRun = false;

  var TRANSACTION_LABELS = {
    buy: "خرید",
    rent: "رهن و اجاره",
    presale: "پیش‌فروش",
    partnership: "مشارکت در ساخت"
  };

  function parseAreaRange(value) {
    if (!value) return null;
    if (value === "300+") return { min: 300, max: Infinity };
    var parts = value.split("-");
    return { min: Number(parts[0]), max: Number(parts[1]) };
  }

  function listingHaystack(listing) {
    return (listing.textContent || "").replace(/\s+/g, " ");
  }

  function matchesFilters(listing, filters) {
    if (filters.city && listing.dataset.city !== filters.city) return false;
    if (filters.type && listing.dataset.type !== filters.type) return false;
    if (filters.deal && listing.dataset.deal !== filters.deal) return false;

    var price = parseFloat(listing.dataset.price);
    if (!isNaN(price)) {
      if (filters.minPrice && price < filters.minPrice) return false;
      if (filters.maxPrice && price > filters.maxPrice) return false;
    }

    var area = parseFloat(listing.dataset.area);
    if (filters.area && !isNaN(area)) {
      if (area < filters.area.min || area > filters.area.max) return false;
    }

    if (filters.district) {
      if (listingHaystack(listing).indexOf(filters.district) === -1) return false;
    }

    return true;
  }

  function visibleCount(grid) {
    if (!grid) return 0;
    return $$("[data-listing]", grid).filter(function (item) {
      return !item.hidden;
    }).length;
  }

  function runSearch() {
    if (!searchForm) return;
    var data = new FormData(searchForm);

    var filters = {
      city: data.get("city") || "tehran",
      district: String(data.get("district") || "").trim(),
      type: String(data.get("type") || ""),
      minPrice: data.get("minPrice") ? Number(data.get("minPrice")) : 0,
      maxPrice: data.get("maxPrice") ? Number(data.get("maxPrice")) : Infinity,
      area: parseAreaRange(data.get("area")),
      deal: activeTab
    };

    var total = 0;
    listings.forEach(function (listing) {
      var isMatch = matchesFilters(listing, filters);
      listing.hidden = !isMatch;
      if (isMatch) total += 1;
    });

    searchHasRun = true;

    var featuredCount = visibleCount(featuredGrid);
    var latestCount = visibleCount(latestGrid);

    if (featuredGrid) featuredGrid.hidden = featuredCount === 0;
    if (latestGrid) latestGrid.hidden = latestCount === 0;

    var emptyText = emptyState ? emptyState.querySelector("p") : null;
    var sectionLabel = TRANSACTION_LABELS[activeTab] || TRANSACTION_LABELS.buy;

    if (emptyState) {
      emptyState.classList.toggle("is-visible", featuredCount === 0);
      if (emptyText && featuredCount === 0) {
        emptyText.textContent =
          total === 0
            ? "در بخش «" + sectionLabel + "» ملکی با این مشخصات پیدا نشد. فیلترها را تغییر بده یا دوباره جستجو کن."
            : "در بخش «ملک‌های منتخب» ملکی با این مشخصات پیدا نشد؛ نتایج در بخش «جدیدترین آگهی‌های ملک» نمایش داده شد.";
      }
    }

    if (statusEl) {
      var actions = total === 0
        ? '<button type="button" class="btn btn-outline" data-reset-filters>پاک کردن فیلترها</button>'
        : '<button type="button" class="btn btn-outline" data-view-results>مشاهده نتایج</button>' +
          '<button type="button" class="btn btn-outline" data-reset-filters>پاک کردن فیلترها</button>';

      statusEl.innerHTML =
        "<span>" +
        (total === 0
          ? "در بخش «" + sectionLabel + "» موردی با فیلترهای انتخاب‌شده پیدا نشد."
          : "در بخش «" + sectionLabel + "» <strong>" + toPersianDigits(total) + "</strong> ملک با فیلترهای شما مطابقت دارد.") +
        "</span>" +
        '<span class="search-status-actions">' + actions + "</span>";
      statusEl.classList.add("is-visible");
    }
  }

  function resetSearch() {
    if (!searchForm) return;
    searchForm.reset();
    listings.forEach(function (listing) {
      listing.hidden = false;
    });
    if (featuredGrid) featuredGrid.hidden = false;
    if (latestGrid) latestGrid.hidden = false;
    if (emptyState) emptyState.classList.remove("is-visible");
    if (statusEl) {
      statusEl.classList.remove("is-visible");
      statusEl.innerHTML = "";
    }
    searchHasRun = false;
  }

  if (searchForm) {
    searchForm.addEventListener("submit", function (event) {
      event.preventDefault();
      runSearch();
    });

    document.addEventListener("click", function (event) {
      if (event.target.closest("[data-view-results]")) {
        scrollToSection(document.getElementById("featured"));
        return;
      }
      if (!event.target.closest("[data-reset-filters]")) return;
      resetSearch();
      scrollToSection(document.getElementById("featured"));
    });
  }

  /* ------------------------------------------------------------------------
     Favorites — persisted locally, filled/outlined icon swap
     ------------------------------------------------------------------------ */

  var FAVORITES_KEY = "melkino:favorites";

  function readFavorites() {
    try {
      var raw = window.localStorage.getItem(FAVORITES_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function writeFavorites(list) {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
    } catch (error) {
      /* storage unavailable — favourites still toggle for this session */
    }
  }

  function listingKey(card) {
    if (!card) return "";
    var titleEl = card.querySelector(".property-title, .latest-title");
    return (card.dataset.city || "") + "|" + (titleEl ? titleEl.textContent.trim() : "");
  }

  function applyFavoriteState(button, isFavorited) {
    button.classList.toggle("is-active", isFavorited);
    button.setAttribute("aria-pressed", String(isFavorited));
    var use = button.querySelector("use");
    if (use) use.setAttribute("href", isFavorited ? "#i-favorite-filled" : "#i-favorite");
    var subject = button.dataset.subject || "ملک";
    button.setAttribute(
      "aria-label",
      isFavorited ? "حذف " + subject + " از علاقه‌مندی‌ها" : "افزودن " + subject + " به علاقه‌مندی‌ها"
    );
  }

  var favButtons = $$("[data-favorite]");
  var favorites = readFavorites();

  favButtons.forEach(function (button) {
    var card = button.closest("[data-listing]");
    var titleEl = card ? card.querySelector(".property-title, .latest-title") : null;
    button.dataset.subject = titleEl ? titleEl.textContent.trim() : "ملک";
    var key = listingKey(card);
    button.dataset.favKey = key;
    applyFavoriteState(button, favorites.indexOf(key) !== -1);

    button.addEventListener("click", function () {
      var isFavorited = !button.classList.contains("is-active");
      applyFavoriteState(button, isFavorited);
      var next = readFavorites();
      var index = next.indexOf(key);
      if (isFavorited && index === -1) next.push(key);
      if (!isFavorited && index !== -1) next.splice(index, 1);
      writeFavorites(next);
      showToast(isFavorited ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد", isFavorited ? "favorite-filled" : "favorite");
    });
  });

  /* ------------------------------------------------------------------------
     Dialogs — login and property details
     ------------------------------------------------------------------------ */

  var loginModal = $("#login-modal");
  var loginForm = $("#login-form");
  var detailModal = $("#detail-modal");

  var loginOpeners = [$("#login-open")].concat($$("[data-open-login]")).filter(Boolean);
  loginOpeners.forEach(function (opener) {
    opener.addEventListener("click", function () {
      if (mobileNav && mobileNav.classList.contains("is-open")) setMobileMenu(false);
      setProfileMenu(false);
      openDialog(loginModal);
    });
  });

  if (loginForm) {
    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      closeDialog(loginModal);
      loginForm.reset();
      showToast("ورود آزمایشی انجام شد؛ خوش آمدی!", "check");
    });
  }

  $$("[data-close-modal]").forEach(function (button) {
    button.addEventListener("click", function () {
      closeDialog(button.closest("dialog"));
    });
  });

  $$("dialog.modal").forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeDialog(dialog);
    });
  });

  $$("[data-detail]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      var card = link.closest("[data-listing]");
      if (!card) return;

      var image = card.querySelector("img");
      var titleEl = card.querySelector(".property-title, .latest-title");
      var metaEl = card.querySelector(".property-meta") || card.querySelector(".latest-sub");
      var priceEl = card.querySelector(".property-price, .latest-price");
      var specEls = $$(".property-specs li", card).filter(function (item) {
        return item.textContent.trim() !== "•";
      });

      var title = titleEl ? titleEl.textContent.trim() : "جزئیات ملک";
      $("#detail-title").textContent = title;
      $("#detail-image").src = image ? image.getAttribute("src") : "";
      $("#detail-image").alt = image ? image.getAttribute("alt") : title;
      $("#detail-location").textContent = metaEl ? metaEl.textContent.trim().replace(/\s+/g, " ") : "";
      $("#detail-price").textContent = priceEl ? priceEl.textContent.trim() : "";
      $("#detail-specs").innerHTML = specEls
        .map(function (item) {
          return "<li>" + item.textContent.trim() + "</li>";
        })
        .join("");

      openDialog(detailModal);
    });
  });

  var contactButton = $("#detail-contact");
  if (contactButton) {
    contactButton.addEventListener("click", function () {
      closeDialog(detailModal);
      showToast("درخواست تماس شما ثبت شد (نسخه نمایشی)", "call");
    });
  }

  /* ------------------------------------------------------------------------
     Keep the search state honest if the user resets the form manually
     ------------------------------------------------------------------------ */

  if (searchForm) {
    searchForm.addEventListener("reset", function () {
      window.setTimeout(function () {
        if (searchHasRun) resetSearch();
      }, 0);
    });
  }
})();