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

  /* The header CTA «ثبت آگهی رایگان» leads to the submission page. Logged-out
     visitors are sent to the login page first with ?next= so the destination
     survives the round trip (relative to accounts/login/ the submission page
     is ../../properties/create/). */
  var CREATE_NEXT = "../../properties/create/";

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
    var titleEl = card.querySelector(".property-title, .latest-title, .details-title");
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
      var titleEl = card ? card.querySelector(".property-title, .latest-title, .details-title") : null;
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
     Account state — driven by the session written on /accounts/*
     Logged out (default): the header CTA «ثبت آگهی رایگان» and the login link
     point at /accounts/login/, and the account dropdown stays hidden.
     Logged in (demo session): the CTA goes back to the owner section and the
     dropdown shows the demo user. See assets/js/session.js for how a real
     Django session would replace this.
     ------------------------------------------------------------------------ */

  var PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  function faDigits(value) {
    return String(value == null ? "" : value).replace(/\d/g, function (digit) {
      return PERSIAN_DIGITS[Number(digit)];
    });
  }

  function readSession() {
    return global.MelkinoSession ? global.MelkinoSession.get() : null;
  }

  function syncAccountState() {
    var session = readSession();
    var signedIn = !!session;

    var wrap = $(".profile-wrap");
    if (wrap) {
      if (signedIn) wrap.removeAttribute("hidden");
      else wrap.setAttribute("hidden", "");
    }

    var loginLabel = signedIn ? "حساب من" : "ورود / ثبت‌نام";
    ["#login-open", "[data-open-login]"].forEach(function (selector) {
      var link = $(selector);
      if (link) link.textContent = loginLabel;
    });

    var loginLink = $("#login-open");
    $$("[data-owner-cta]").forEach(function (link) {
      var ownerHref = link.getAttribute("data-owner-href");
      var loginHref = loginLink ? loginLink.getAttribute("href") : "";
      if (signedIn && ownerHref) {
        link.setAttribute("href", ownerHref);
      } else if (loginHref) {
        link.setAttribute("href", loginHref + "?next=" + CREATE_NEXT);
      }
    });

    var nameEl = $(".profile-menu-name");
    if (nameEl) nameEl.textContent = signedIn && session.name ? session.name : "کاربر ملکینو";
    var roleEl = $(".profile-menu-role");
    if (roleEl) {
      roleEl.textContent = signedIn
        ? "نشست نمایشی • " + faDigits(session.phone)
        : "وارد نشده‌اید";
    }
  }

  function initSession() {
    syncAccountState();
    document.addEventListener("melkino:session", syncAccountState);
  }

  /* ------------------------------------------------------------------------
     Dialogs — report dialog, toasts
     ------------------------------------------------------------------------ */

  function initDialogs() {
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
    initDialogs: initDialogs,
    syncAccountState: syncAccountState
  };

  global.MelkinoUI = UI;

  /* Shared chrome initialises itself; page scripts only add their own layer. */
  initHeader();
  initFavorites();
  initDialogs();
  initSession();
})(window);