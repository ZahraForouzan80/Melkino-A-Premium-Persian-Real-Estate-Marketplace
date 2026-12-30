/* ==========================================================================
   MELKINO — shared.js
   Shared behaviour for every page of the site (homepage + search results).
   --------------------------------------------------------------------------
   Extracted from main.js so the header, navigation, account dropdown,
   favourites, dialogs and toasts stay identical across pages.
   Exposes the small `window.MelkinoUI` namespace used by main.js and
   search.js. Vanilla JS, no dependencies.
   ========================================================================== */
(function (global) {
  "use strict";

  var document = global.document;

  function $(selector, context) {
    return (context || document).querySelector(selector);
  }

  function $$(selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  }

  var prefersReducedMotion =
    typeof global.matchMedia === "function" &&
    global.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var scrollBehavior = prefersReducedMotion ? "auto" : "smooth";
  var raf =
    typeof global.requestAnimationFrame === "function"
      ? global.requestAnimationFrame.bind(global)
      : function (callback) {
          return global.setTimeout(callback, 16);
        };

  function scrollToSection(element) {
    if (!element) return;
    if (typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ behavior: scrollBehavior, block: "start" });
    }
  }

  /* ------------------------------------------------------------------------
     Small utilities
     ------------------------------------------------------------------------ */

  var ICON_SPRITE_IDS = ["favorite", "favorite-filled", "check", "call", "search", "close", "location"];

  var toastEl = $("#toast");
  var toastTimer = null;

  function showToast(message, iconId) {
    if (!toastEl) return;
    var icon = ICON_SPRITE_IDS.indexOf(iconId) !== -1 ? iconId : "check";
    toastEl.innerHTML =
      '<svg class="icon" aria-hidden="true"><use href="#i-' + icon + '"></use></svg><span>' + message + "</span>";
    toastEl.classList.add("is-visible");
    global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(function () {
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

  /* Convert Persian / Arabic digits in user input to Latin digits. */
  function toLatinDigits(value) {
    return String(value == null ? "" : value).replace(/[۰-۹٠-٩]/g, function (character) {
      var code = character.charCodeAt(0);
      if (code >= 0x06f0) return String(code - 0x06f0); /* Persian ۰-۹ */
      return String(code - 0x0660); /* Arabic ٠-٩ */
    });
  }

  /* Parse a numeric field typed with either Persian or Latin digits. */
  function parseNumber(value) {
    if (value == null || value === "") return null;
    var cleaned = toLatinDigits(String(value))
      .replace(/[٬,]/g, "")
      .replace(/[٫]/g, ".")
      .replace(/[^0-9.\-]/g, "");
    if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
    var number = Number(cleaned);
    return isNaN(number) ? null : number;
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

  function navigate(url) {
    global.location.assign(url);
  }

  /* ------------------------------------------------------------------------
     Sticky header, mobile navigation drawer, account dropdown
     ------------------------------------------------------------------------ */

  var header = $("#site-header");
  var menuBtn = $("#mobile-menu-btn");
  var mobileNav = $("#mobile-nav");
  var menuIconUse = menuBtn ? menuBtn.querySelector("use") : null;
  var profileBtn = $("#profile-btn");
  var profileMenu = $("#profile-menu");

  function syncHeaderState() {
    if (!header) return;
    header.classList.toggle("is-scrolled", global.scrollY > 8);
  }

  function setMobileMenu(open) {
    if (!menuBtn || !mobileNav) return;
    mobileNav.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
    if (menuIconUse) menuIconUse.setAttribute("href", open ? "#i-close" : "#i-menu");
  }

  function setProfileMenu(open) {
    if (!profileBtn || !profileMenu) return;
    profileMenu.classList.toggle("is-open", open);
    profileBtn.setAttribute("aria-expanded", String(open));
  }

  function initHeader() {
    syncHeaderState();
    global.addEventListener("scroll", syncHeaderState, { passive: true });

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

      global.addEventListener("resize", function () {
        if (global.innerWidth >= 1024) setMobileMenu(false);
      });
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
  }

  /* ------------------------------------------------------------------------
     Tablist helper — roving tabindex, RTL arrow keys
     Used by the homepage transaction tabs and the search page tabs.
     ------------------------------------------------------------------------ */

  function initTabs(container, onChange) {
    if (!container) return [];
    var tabs = $$('[role="tab"]', container);

    function selectTab(tab, shouldFocus) {
      tabs.forEach(function (item) {
        var isSelected = item === tab;
        item.setAttribute("aria-selected", String(isSelected));
        item.tabIndex = isSelected ? 0 : -1;
      });
      if (shouldFocus) tab.focus();
      if (typeof onChange === "function") onChange(tab);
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

    return tabs;
  }

  /* ------------------------------------------------------------------------
     Favourites — persisted in localStorage, shared by every page
     Key: "<city>|<title>" so the same property keeps its state everywhere.
     ------------------------------------------------------------------------ */

  var FAVORITES_KEY = "melkino:favorites";

  function readFavorites() {
    try {
      var raw = global.localStorage.getItem(FAVORITES_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function writeFavorites(list) {
    try {
      global.localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
    } catch (error) {
      /* storage unavailable — favourites still toggle for this session */
    }
  }

  function favoriteKey(button) {
    var card = button.closest("[data-listing]");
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

  function refreshFavorites(root) {
    var scope = root || document;
    var favorites = readFavorites();
    $$("[data-favorite]", scope).forEach(function (button) {
      var card = button.closest("[data-listing]");
      var titleEl = card ? card.querySelector(".property-title, .latest-title") : null;
      button.dataset.subject = titleEl ? titleEl.textContent.trim() : "ملک";
      button.dataset.favKey = favoriteKey(button);
      applyFavoriteState(button, favorites.indexOf(button.dataset.favKey) !== -1);
    });
  }

  function initFavorites() {
    /* Delegated so cards rendered later (search results) work too. */
    document.addEventListener("click", function (event) {
      var button = event.target.closest("[data-favorite]");
      if (!button) return;
      event.preventDefault();

      var key = button.dataset.favKey || favoriteKey(button);
      button.dataset.favKey = key;
      var isFavorited = !button.classList.contains("is-active");
      applyFavoriteState(button, isFavorited);

      var next = readFavorites();
      var index = next.indexOf(key);
      if (isFavorited && index === -1) next.push(key);
      if (!isFavorited && index !== -1) next.splice(index, 1);
      writeFavorites(next);
      showToast(
        isFavorited ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد",
        isFavorited ? "favorite-filled" : "favorite"
      );
    });

    refreshFavorites(document);
  }

  /* ------------------------------------------------------------------------
     Dialogs — login, property details, toasts
     ------------------------------------------------------------------------ */

  function fillDetailModal(data) {
    var detailModal = $("#detail-modal");
    if (!detailModal || !data) return;

    var titleNode = $("#detail-title");
    var imageNode = $("#detail-image");
    var locationNode = $("#detail-location");
    var priceNode = $("#detail-price");
    var specsNode = $("#detail-specs");

    var title = data.title || "جزئیات ملک";
    if (titleNode) titleNode.textContent = title;
    if (imageNode) {
      imageNode.src = data.image || "";
      imageNode.alt = data.alt || title;
    }
    if (locationNode) locationNode.textContent = data.location || "";
    if (priceNode) priceNode.textContent = data.price || "";
    if (specsNode) {
      specsNode.innerHTML = (data.specs || [])
        .map(function (item) {
          return "<li>" + item + "</li>";
        })
        .join("");
    }

    openDialog(detailModal);
  }

  function openDetailFromCard(card) {
    if (!card) return;

    var image = card.querySelector("img");
    var titleEl = card.querySelector(".property-title, .latest-title");
    var metaEl = card.querySelector(".property-meta") || card.querySelector(".latest-sub");
    var priceEl = card.querySelector(".property-price, .latest-price");
    var specEls = $$(".property-specs li", card).filter(function (item) {
      return item.textContent.trim() !== "•";
    });

    /* List view cards describe their specs in a single sentence. */
    var specs = specEls.map(function (item) {
      return item.textContent.trim();
    });
    if (!specs.length) {
      var inlineSpecs = card.querySelector(".property-list-specs");
      if (inlineSpecs) {
        specs = inlineSpecs.textContent
          .split("•")
          .map(function (item) {
            return item.trim();
          })
          .filter(Boolean);
      }
    }

    fillDetailModal({
      title: titleEl ? titleEl.textContent.trim() : "جزئیات ملک",
      image: image ? image.getAttribute("src") : "",
      alt: image ? image.getAttribute("alt") : "",
      location: metaEl ? metaEl.textContent.trim().replace(/\s+/g, " ") : "",
      price: priceEl ? priceEl.textContent.trim() : "",
      specs: specs
    });
  }

  function initDialogs() {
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

    /* Detail links are delegated: search result cards are rendered by JS. */
    document.addEventListener("click", function (event) {
      var detailLink = event.target.closest("[data-detail]");
      if (!detailLink) return;
      event.preventDefault();
      openDetailFromCard(detailLink.closest("[data-listing]"));
    });

    var contactButton = $("#detail-contact");
    if (contactButton) {
      contactButton.addEventListener("click", function () {
        closeDialog(detailModal);
        showToast("درخواست تماس شما ثبت شد (نسخه نمایشی)", "call");
      });
    }
  }

  var UI = {
    $: $,
    $$: $$,
    scrollBehavior: scrollBehavior,
    raf: raf,
    scrollToSection: scrollToSection,
    showToast: showToast,
    toPersianDigits: toPersianDigits,
    toLatinDigits: toLatinDigits,
    parseNumber: parseNumber,
    openDialog: openDialog,
    closeDialog: closeDialog,
    navigate: navigate,
    initHeader: initHeader,
    initTabs: initTabs,
    setMobileMenu: setMobileMenu,
    setProfileMenu: setProfileMenu,
    readFavorites: readFavorites,
    writeFavorites: writeFavorites,
    favoriteKey: favoriteKey,
    applyFavoriteState: applyFavoriteState,
    refreshFavorites: refreshFavorites,
    initFavorites: initFavorites,
    fillDetailModal: fillDetailModal,
    openDetailFromCard: openDetailFromCard,
    initDialogs: initDialogs
  };

  global.MelkinoUI = UI;

  /* Shared chrome initialises itself; page scripts only add their own layer. */
  initHeader();
  initFavorites();
  initDialogs();
})(window);