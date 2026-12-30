/* ==========================================================================
   MELKINO — property.js
   Property Details page (/properties/<id>/)
   --------------------------------------------------------------------------
   The page is fully rendered by the server: every value in the markup comes
   from assets/js/data.js at build time. This file only adds the interactive
   behaviour the design calls for:
     • gallery → fullscreen lightbox (prev / next / counter / captions / keys)
     • description "show more" toggle
     • share link copy
     • favourite label sync (the toggle itself lives in shared.js)
     • advertiser panel: reveal placeholder phone, message form, visit request
     • report dialog
     • fixed mobile contact bar
   All contact actions are demo-only: nothing is sent anywhere.
   ========================================================================== */

(function (global) {
  "use strict";

  var document = global.document;
  var body = document.body;
  var UI = global.MelkinoUI || {};
  var DATA = global.MelkinoData || {};

  var listingId = body ? body.getAttribute("data-listing-id") || "" : "";
  var listing = typeof DATA.findListing === "function" ? DATA.findListing(listingId) : null;
  var photos = listing && listing.gallery ? listing.gallery : [];

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function persian(value) {
    return String(value).replace(/[0-9]/g, function (digit) {
      return "۰۱۲۳۴۵۶۷۸۹"[Number(digit)];
    });
  }

  function toast(message, iconId) {
    if (typeof UI.showToast === "function") UI.showToast(message, iconId || "check");
  }

  function scrollToElement(element) {
    if (!element) return;
    if (typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  /* ------------------------------------------------------------------------
     Gallery lightbox
     ------------------------------------------------------------------------ */

  var lightbox = $("#lightbox-modal");
  var lightboxImg = $("#lightbox-img");
  var lightboxCounter = $("#lightbox-counter");
  var lightboxCaption = $("#lightbox-caption");
  var lightboxIndex = 0;
  var lastFocused = null;

  function photoAt(index) {
    if (!photos.length) return null;
    return photos[((index % photos.length) + photos.length) % photos.length];
  }

  function renderLightbox() {
    var photo = photoAt(lightboxIndex);
    if (!photo) return;
    if (lightboxImg) {
      lightboxImg.src = "../../assets/img/" + photo.src;
      lightboxImg.alt = photo.caption;
    }
    if (lightboxCounter) {
      lightboxCounter.textContent = persian(lightboxIndex + 1) + " از " + persian(photos.length);
    }
    if (lightboxCaption) lightboxCaption.textContent = photo.caption;
  }

  function openLightbox(index) {
    if (!lightbox || !photos.length) return;
    lightboxIndex = ((index || 0) % photos.length + photos.length) % photos.length;
    renderLightbox();
    lastFocused = document.activeElement;
    lightbox.hidden = false;
    document.documentElement.classList.add("lightbox-open");
    var closeButton = $("#close-lightbox-btn");
    if (closeButton) closeButton.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.documentElement.classList.remove("lightbox-open");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  function stepLightbox(delta) {
    if (!photos.length) return;
    lightboxIndex = (lightboxIndex + delta + photos.length) % photos.length;
    renderLightbox();
  }

  function initGallery() {
    var grid = $("#gallery-grid");
    if (grid) {
      grid.addEventListener("click", function (event) {
        var cell = event.target.closest("[data-index]");
        if (!cell) return;
        openLightbox(Number(cell.getAttribute("data-index")) || 0);
      });
    }

    var openButton = $("#open-lightbox-btn");
    if (openButton) {
      openButton.addEventListener("click", function (event) {
        event.stopPropagation();
        openLightbox(0);
      });
    }

    if (!lightbox) return;

    var closeButton = $("#close-lightbox-btn");
    if (closeButton) closeButton.addEventListener("click", closeLightbox);

    var prevButton = $("#lightbox-prev");
    if (prevButton) prevButton.addEventListener("click", function () { stepLightbox(-1); });

    var nextButton = $("#lightbox-next");
    if (nextButton) nextButton.addEventListener("click", function () { stepLightbox(1); });

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) closeLightbox();
    });

    document.addEventListener("keydown", function (event) {
      if (!lightbox || lightbox.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
        /* RTL: the next photo sits on the left */
        event.preventDefault();
        stepLightbox(1);
      } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        event.preventDefault();
        stepLightbox(-1);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Description toggle
     ------------------------------------------------------------------------ */

  function initDescription() {
    var button = $("#toggle-desc-btn");
    var extra = $("#desc-extra");
    var label = $("#toggle-desc-text");
    if (!button || !extra) return;

    button.addEventListener("click", function () {
      var expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!expanded));
      extra.hidden = expanded;
      if (label) label.textContent = expanded ? "مشاهده بیشتر" : "مشاهده کمتر";
    });
  }

  /* ------------------------------------------------------------------------
     Share
     ------------------------------------------------------------------------ */

  function initShare() {
    var button = $("#share-btn");
    var label = $("#share-btn-label");
    if (!button) return;

    function showCopied() {
      if (label) label.textContent = "لینک کپی شد";
      toast("لینک این آگهی کپی شد", "check");
      global.setTimeout(function () {
        if (label) label.textContent = "اشتراک‌گذاری";
      }, 2000);
    }

    function copyFallback() {
      var url = global.location.href.split("#")[0];
      var helper = document.createElement("textarea");
      helper.value = url;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      try {
        document.execCommand("copy");
      } catch (error) {
        /* ignore — the toast still confirms the intent */
      }
      document.body.removeChild(helper);
      showCopied();
    }

    button.addEventListener("click", function () {
      var url = global.location.href.split("#")[0];
      if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
        global.navigator.clipboard.writeText(url).then(showCopied, copyFallback);
      } else {
        copyFallback();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Favourite button label (state lives in shared.js)
     ------------------------------------------------------------------------ */

  function initFavouriteLabel() {
    var button = $("#main-fav-btn");
    var label = $("#main-fav-label");
    if (!button || !label) return;

    function sync() {
      var active = button.getAttribute("aria-pressed") === "true";
      label.textContent = active ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها";
    }

    sync();

    /* shared.js toggles the button on the same click; mirror the new state
       straight away so the label never lags behind the icon. */
    button.addEventListener("click", function () {
      var active = !button.classList.contains("is-active");
      label.textContent = active ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها";
      global.setTimeout(sync, 0);
    });

    if (global.MutationObserver) {
      new global.MutationObserver(sync).observe(button, {
        attributes: true,
        attributeFilter: ["aria-pressed"]
      });
    }
  }

  /* ------------------------------------------------------------------------
     Advertiser panel — demo interactions only
     ------------------------------------------------------------------------ */

  function revealPhone() {
    var button = $("#show-phone-btn");
    var link = $("#phone-link");
    var text = $("#show-phone-text");
    if (!button || !link) return;
    if (link.hidden) {
      link.hidden = false;
      button.setAttribute("aria-expanded", "true");
      if (text) text.textContent = "شماره تماس (نمونه)";
      toast("شماره تماس نمونه نمایش داده شد", "call");
    }
  }

  function initContact() {
    var phoneButton = $("#show-phone-btn");
    if (phoneButton) {
      phoneButton.addEventListener("click", function () {
        revealPhone();
        var link = $("#phone-link");
        if (link && typeof link.focus === "function") link.focus();
      });
    }

    var msgButton = $("#toggle-msg-btn");
    var form = $("#agent-msg-form");
    if (msgButton && form) {
      msgButton.addEventListener("click", function () {
        var open = msgButton.getAttribute("aria-expanded") === "true";
        msgButton.setAttribute("aria-expanded", String(!open));
        form.hidden = open;
        if (!open) {
          var field = form.querySelector("textarea, input");
          if (field && typeof field.focus === "function") field.focus();
        }
      });

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var note = $("#msg-sent-note");
        if (note) note.hidden = false;
        toast("پیام شما ثبت شد", "check");
        form.reset();
      });
    }

    var visitButton = $("#visit-btn");
    if (visitButton) {
      visitButton.addEventListener("click", function () {
        var label = $("#visit-btn-text");
        if (label) label.textContent = "درخواست ثبت شد";
        toast("درخواست بازدید ثبت شد (نسخه نمایشی)", "check");
      });
    }

    /* Fixed mobile bar → the same sidebar panel */
    var mobileCall = $("#mobile-call-btn");
    if (mobileCall) {
      mobileCall.addEventListener("click", function () {
        scrollToElement($("#contact-sidebar"));
        revealPhone();
      });
    }

    var mobileMessage = $("#mobile-msg-btn");
    if (mobileMessage) {
      mobileMessage.addEventListener("click", function () {
        scrollToElement($("#contact-sidebar"));
        var button = $("#toggle-msg-btn");
        if (button && button.getAttribute("aria-expanded") !== "true") button.click();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Report dialog
     ------------------------------------------------------------------------ */

  function initReport() {
    var dialog = $("#report-modal");
    if (!dialog) return;

    $$(".open-report-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        if (typeof UI.openDialog === "function") UI.openDialog(dialog);
        else dialog.setAttribute("open", "");
      });
    });

    var form = $("#report-form");
    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var note = $("#report-success-note");
        if (note) note.hidden = false;
        toast("گزارش شما ثبت شد", "check");
      });
    }

    var cancel = $("#cancel-report-btn");
    if (cancel) {
      cancel.addEventListener("click", function () {
        if (typeof UI.closeDialog === "function") UI.closeDialog(dialog);
        else dialog.removeAttribute("open");
      });
    }
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  function init() {
    initGallery();
    initDescription();
    initShare();
    initFavouriteLabel();
    initContact();
    initReport();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);