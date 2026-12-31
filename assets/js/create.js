/* ==========================================================================
   MELKINO — create.js
   Listing submission page (/properties/create/)
   --------------------------------------------------------------------------
   Six-step form: transaction type → property information → specifications →
   photos & location → contact → preview & publish.

   Frontend only (no backend yet):
     • DEMO AUTH GUARD — the page is readable only with a session marker from
       /accounts/login/ (assets/js/session.js). Without it the visitor is sent
       to the login page and comes back to /properties/create/ afterwards.
     • DEMO PHOTOS   — files are previewed with browser object URLs; nothing is
       uploaded anywhere.
     • DEMO DRAFT    — «ذخیره پیش‌نویس» writes the form values to localStorage
       (and an autosave to sessionStorage); photos are never persisted.
     • DEMO SUBMIT   — the final step only shows a labelled confirmation, it
       never claims the listing was published.
   Every demo branch is marked DEMO and is the place to plug a Django view.
   ========================================================================== */
(function (global) {
  "use strict";

  var doc = global.document;
  var form = doc.getElementById("create-form");
  if (!form) return;

  var STEPS = 6;
  var MAX_PHOTOS = 12;
  var MAX_PHOTO_SIZE = 5 * 1024 * 1024;
  var ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  var AUTOSAVE_KEY = "melkino:create:autosave";
  var DRAFT_KEY = "melkino:create:draft";
  var LOGIN_URL = "../../accounts/login/?next=../../properties/create/";

  var STEP_TITLES = [
    "نوع معامله",
    "اطلاعات ملک",
    "مشخصات و امکانات",
    "تصاویر و موقعیت",
    "اطلاعات تماس",
    "پیش‌نمایش و انتشار"
  ];

  var TX_LABELS = {
    sale: "فروش ملک",
    rent: "رهن و اجاره",
    presale: "پیش‌فروش",
    partnership: "مشارکت در ساخت",
    commercial: "املاک تجاری و اداری"
  };

  var TX_HEADINGS = {
    sale: "شرایط مالی فروش ملک",
    rent: "شرایط رهن و اجاره",
    presale: "شرایط پیش‌فروش پروژه",
    partnership: "مشخصات و شرایط مشارکت در ساخت",
    commercial: "مشخصات ملک تجاری و اداری"
  };

  var PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  /* --------------------------------------------------------------- utils */

  function $(selector, context) {
    return (context || doc).querySelector(selector);
  }

  function $$(selector, context) {
    return Array.prototype.slice.call((context || doc).querySelectorAll(selector));
  }

  function toLatinDigits(value) {
    return String(value == null ? "" : value).replace(/[۰-۹٠-٩]/g, function (character) {
      var code = character.charCodeAt(0);
      return code >= 0x06f0 ? String(code - 0x06f0) : String(code - 0x0660);
    });
  }

  function toPersianDigits(value) {
    return String(value == null ? "" : value).replace(/\d/g, function (digit) {
      return PERSIAN_DIGITS[Number(digit)];
    });
  }

  function normalizePhone(value) {
    return toLatinDigits(value).replace(/[\s\-()]/g, "");
  }

  function isValidIranMobile(value) {
    return /^09\d{9}$/.test(normalizePhone(value));
  }

  function isValidPhone(value) {
    var normalized = normalizePhone(value).replace(/^\+/, "");
    return /^09\d{9}$/.test(normalized) || /^0\d{10}$/.test(normalized);
  }

  function parseNumber(value) {
    var normalized = toLatinDigits(value).replace(/[^\d.]/g, "");
    var parsed = parseFloat(normalized);
    return isNaN(parsed) ? NaN : parsed;
  }

  function isRentAmount(value) {
    var raw = String(value == null ? "" : value).trim();
    if (/رهن\s*[کك]امل/.test(raw)) return true;
    return isPositiveAmount(raw);
  }

  function isPositiveAmount(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return false;
    if (/[-−]/.test(raw)) return false;
    var parsed = parseNumber(raw);
    return !isNaN(parsed) && parsed > 0;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function debounce(fn, wait) {
    var timer = null;
    return function () {
      var args = arguments;
      global.clearTimeout(timer);
      timer = global.setTimeout(function () {
        fn.apply(null, args);
      }, wait);
    };
  }

  /* ------------------------------------------------------------ elements */

  var el = {
    panels: $$(".step-panel", form),
    success: doc.getElementById("step-success"),
    stepPills: $$(".step-pill"),
    prevDesktop: doc.getElementById("btn-prev-desktop"),
    nextDesktop: doc.getElementById("btn-next-desktop"),
    prevMobile: doc.getElementById("btn-prev-mobile"),
    nextMobile: doc.getElementById("btn-next-mobile"),
    controls: doc.getElementById("step-controls-wrapper"),
    mobileControls: doc.getElementById("mobile-step-controls"),
    mobileTitle: doc.getElementById("mobile-step-title"),
    mobileCounter: doc.getElementById("mobile-step-counter"),
    mobileBar: doc.getElementById("mobile-progress-bar"),
    errorBanner: doc.getElementById("form-error-banner"),
    errorText: doc.getElementById("form-error-text"),
    draftBanner: doc.getElementById("draft-saved-banner"),
    photoGrid: doc.getElementById("photo-grid"),
    photoInput: doc.getElementById("photo-file-input"),
    dropzone: doc.getElementById("dropzone"),
    uploadProgress: doc.getElementById("upload-progress-banner"),
    uploadError: doc.getElementById("upload-error-banner"),
    uploadErrorText: doc.getElementById("upload-error-text"),
    txCards: $$(".tx-card"),
    advCards: $$(".adv-card"),
    txGroups: $$("[data-tx-fields]"),
    txHeading: doc.getElementById("tx-fields-heading"),
    map: doc.getElementById("create-map"),
    mapSvg: $("#create-map svg"),
    mapPin: doc.getElementById("map-pin"),
    mapPinArea: doc.getElementById("map-pin-area"),
    mapPinLabel: doc.getElementById("map-pin-label"),
    mapNote: doc.getElementById("map-note"),
    contactAdv: doc.getElementById("contact-adv-display"),
    agentFields: doc.getElementById("agent-extra-fields"),
    submitBtn: doc.getElementById("btn-final-submit"),
    saveDraftBtn: doc.getElementById("btn-save-draft")
  };

  var state = {
    step: 1,
    tx: "",
    adv: "owner",
    photos: [],
    cover: 0,
    pin: { x: 360, y: 110 }
  };

  var photoId = 0;

  /* --------------------------------------------------- demo auth guard */

  function readSession() {
    return global.MelkinoSession ? global.MelkinoSession.get() : null;
  }

  if (!readSession()) {
    /* DEMO AUTH GUARD — a real deployment would let Django protect the route
       (login_required) and redirect with ?next= itself. */
    doc.documentElement.setAttribute("data-auth-redirect", LOGIN_URL);
    global.location.replace(LOGIN_URL);
    return;
  }

  /* ------------------------------------------------------------ helpers */

  function fieldValue(id) {
    var input = doc.getElementById(id);
    return input ? String(input.value || "").trim() : "";
  }

  function setValue(id, value) {
    var input = doc.getElementById(id);
    if (input) input.value = value == null ? "" : value;
  }

  function clearFieldError(input) {
    if (!input) return;
    var error = doc.getElementById(input.id + "-error");
    if (error) {
      error.textContent = "";
      error.setAttribute("hidden", "");
    }
    input.removeAttribute("aria-invalid");
  }

  function clearErrors() {
    $$(".field-error", form).forEach(function (error) {
      error.textContent = "";
      error.setAttribute("hidden", "");
    });
    $$("[aria-invalid]", form).forEach(function (input) {
      input.removeAttribute("aria-invalid");
    });
  }

  function fail(input, message) {
    var error = input ? doc.getElementById(input.id + "-error") : null;
    if (error) {
      error.textContent = message;
      error.removeAttribute("hidden");
    }
    if (input) {
      input.setAttribute("aria-invalid", "true");
      input.focus();
    }
    return { ok: false, message: message, focus: input };
  }

  function pass() {
    return { ok: true, message: "", focus: null };
  }

  /* --------------------------------------------------------- validation */

  function validateTxStep() {
    if (!state.tx) {
      var groupError = doc.getElementById("tx-error");
      groupError.textContent = "نوع معامله را انتخاب کنید.";
      groupError.removeAttribute("hidden");
      return { ok: false, message: "نوع معامله را انتخاب کنید.", focus: $(".tx-input", form) };
    }
    return pass();
  }

  function validateInfoStep() {
    if (fieldValue("prop-title").length < 5) {
      return fail(doc.getElementById("prop-title"), "عنوان آگهی را وارد کنید (حداقل ۵ کاراکتر).");
    }
    if (!fieldValue("prop-type")) {
      return fail(doc.getElementById("prop-type"), "نوع ملک را انتخاب کنید.");
    }
    if (!fieldValue("prop-province")) {
      return fail(doc.getElementById("prop-province"), "استان را انتخاب کنید.");
    }
    if (!fieldValue("prop-city")) {
      return fail(doc.getElementById("prop-city"), "نام شهر را وارد کنید.");
    }
    if (!fieldValue("prop-neighborhood")) {
      return fail(doc.getElementById("prop-neighborhood"), "نام محله یا منطقه را وارد کنید.");
    }

    var tx = state.tx;
    if (tx === "sale") {
      if (!isPositiveAmount(fieldValue("sale-total-price"))) {
        return fail(doc.getElementById("sale-total-price"), "قیمت کل ملک را به عدد و به تومان وارد کنید.");
      }
    } else if (tx === "rent") {
      if (!isPositiveAmount(fieldValue("rent-deposit"))) {
        return fail(doc.getElementById("rent-deposit"), "مبلغ ودیعه را به عدد و به تومان وارد کنید.");
      }
      if (!isRentAmount(fieldValue("rent-monthly"))) {
        return fail(doc.getElementById("rent-monthly"), "مبلغ اجاره ماهانه را وارد کنید (یا «رهن کامل»).");
      }
    } else if (tx === "presale") {
      if (!isPositiveAmount(fieldValue("presale-price"))) {
        return fail(doc.getElementById("presale-price"), "قیمت کل یا توافقی را وارد کنید.");
      }
      if (!fieldValue("presale-delivery")) {
        return fail(doc.getElementById("presale-delivery"), "زمان تحویل را وارد کنید.");
      }
      var progress = fieldValue("presale-progress");
      if (progress) {
        var percent = parseNumber(progress);
        if (isNaN(percent) || percent < 0 || percent > 100) {
          return fail(doc.getElementById("presale-progress"), "درصد پیشرفت باید عددی بین ۰ تا ۱۰۰ باشد.");
        }
      }
    } else if (tx === "partnership") {
      if (!fieldValue("part-land-type")) {
        return fail(doc.getElementById("part-land-type"), "نوع زمین را وارد کنید.");
      }
      if (!isPositiveAmount(fieldValue("part-area"))) {
        return fail(doc.getElementById("part-area"), "متراژ زمین را به عدد (متر مربع) وارد کنید.");
      }
      if (!isPositiveAmount(fieldValue("part-street"))) {
        return fail(doc.getElementById("part-street"), "عرض گذر را به عدد (متر) وارد کنید.");
      }
    } else if (tx === "commercial") {
      if (!fieldValue("comm-usage")) {
        return fail(doc.getElementById("comm-usage"), "نوع کاربری ملک را وارد کنید.");
      }
      if (!isPositiveAmount(fieldValue("comm-area"))) {
        return fail(doc.getElementById("comm-area"), "متراژ ملک را به عدد (متر مربع) وارد کنید.");
      }
      if (!isPositiveAmount(fieldValue("comm-price"))) {
        return fail(doc.getElementById("comm-price"), "قیمت یا شرایط اجاره را وارد کنید.");
      }
    }
    return pass();
  }

  function validateSpecStep() {
    var areaRaw = fieldValue("spec-area");
    var area = parseNumber(areaRaw);
    if (!areaRaw || /[-−]/.test(areaRaw) || isNaN(area) || area <= 0) {
      return fail(doc.getElementById("spec-area"), "متراژ را به عدد (متر مربع) وارد کنید؛ مقدار صفر یا منفی مجاز نیست.");
    }
    if (area > 100000) {
      return fail(doc.getElementById("spec-area"), "متراژ واردشده بیش از حد بزرگ است.");
    }
    var yearRaw = fieldValue("spec-year");
    if (yearRaw) {
      var year = parseNumber(yearRaw);
      if (/[-−]/.test(yearRaw) || isNaN(year) || year < 1300 || year > 1405) {
        return fail(doc.getElementById("spec-year"), "سال ساخت را به عدد چهار رقمی شمسی وارد کنید (مثلاً ۱۴۰۳).");
      }
    }
    return pass();
  }

  function validateContactStep() {
    var name = fieldValue("contact-name");
    if (name.length < 3) {
      return fail(doc.getElementById("contact-name"), "نام و نام خانوادگی آگهی‌دهنده را وارد کنید.");
    }
    if (!isValidIranMobile(fieldValue("contact-phone"))) {
      return fail(doc.getElementById("contact-phone"), "شماره موبایل معتبر نیست. مثال: ۰۹۱۲۳۴۵۶۷۸۹");
    }
    var second = fieldValue("contact-phone-2");
    if (second && !isValidPhone(second)) {
      return fail(doc.getElementById("contact-phone-2"), "شماره تماس دوم معتبر نیست. مثال: ۰۲۱-۰۰۰۰۰۰۰۰");
    }
    if (state.adv === "agent" && !fieldValue("agent-agency")) {
      return fail(doc.getElementById("agent-agency"), "نام بنگاه املاک را وارد کنید.");
    }
    return pass();
  }

  function validatePublishStep() {
    var confirmBox = doc.getElementById("confirm-accuracy");
    if (confirmBox && !confirmBox.checked) {
      var message = "لطفاً پیش از ثبت نهایی، تأیید صحت اطلاعات را علامت بزنید.";
      var error = doc.getElementById("confirm-accuracy-error");
      error.textContent = message;
      error.removeAttribute("hidden");
      confirmBox.focus();
      return { ok: false, message: message, focus: confirmBox };
    }
    return pass();
  }

  function validateStep(step) {
    clearErrors();
    if (step === 1) return validateTxStep();
    if (step === 2) return validateInfoStep();
    if (step === 3) return validateSpecStep();
    if (step === 4) return pass(); /* photos are optional */
    if (step === 5) return validateContactStep();
    if (step === 6) return validatePublishStep();
    return pass();
  }

  /* ------------------------------------------------------ step navigation */

  function showBanner(node) {
    if (node) node.removeAttribute("hidden");
  }

  function hideBanner(node) {
    if (node) node.setAttribute("hidden", "");
  }

  function goToStep(step, options) {
    var opts = options || {};
    var target = Math.min(STEPS, Math.max(1, step));

    if (!opts.force && target > state.step) {
      var result = validateStep(state.step);
      if (!result.ok) {
        if (el.errorText) el.errorText.textContent = result.message;
        showBanner(el.errorBanner);
        return false;
      }
    }

    hideBanner(el.errorBanner);
    state.step = target;

    el.panels.forEach(function (panel) {
      if (panel === el.success) return;
      if (Number(panel.getAttribute("data-step")) === target) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
    });
    if (el.success) el.success.setAttribute("hidden", "");

    el.stepPills.forEach(function (pill) {
      var pillStep = Number(pill.getAttribute("data-step-btn"));
      pill.classList.toggle("is-active", pillStep === target);
      pill.classList.toggle("is-done", pillStep < target);
      pill.setAttribute("aria-current", pillStep === target ? "step" : "false");
    });

    if (el.mobileTitle) el.mobileTitle.textContent = STEP_TITLES[target - 1];
    if (el.mobileCounter) el.mobileCounter.textContent = "مرحله " + toPersianDigits(target) + " از " + toPersianDigits(STEPS);
    if (el.mobileBar) el.mobileBar.style.width = (target / STEPS) * 100 + "%";

    [el.prevDesktop, el.prevMobile].forEach(function (button) {
      if (button) button.disabled = target === 1;
    });
    [el.nextDesktop, el.nextMobile].forEach(function (button) {
      if (button) button.hidden = target === STEPS;
    });

    if (target === 6) updatePreview();
    if (!opts.silent) {
      var top = doc.getElementById("create-listing-top");
      if (top && typeof top.scrollIntoView === "function") {
        top.scrollIntoView({ block: "start" });
      }
    }
    return true;
  }

  function nextStep() {
    if (state.step < STEPS) return goToStep(state.step + 1);
    return false;
  }

  function prevStep() {
    if (state.step > 1) return goToStep(state.step - 1, { force: true });
    return false;
  }

  /* ------------------------------------------- transaction type fields */

  function currentTx() {
    var checked = form.querySelector('input[name="tx"]:checked');
    return checked ? checked.value : "";
  }

  function currentAdv() {
    var checked = form.querySelector('input[name="adv"]:checked');
    return checked ? checked.value : "owner";
  }

  function clearTxFields(tx) {
    /* Switching transaction type drops the values that no longer apply, so an
       irrelevant price can never leak into the final listing. */
    $$("[data-tx-fields]", form).forEach(function (group) {
      if (group.getAttribute("data-tx-fields") === tx) return;
      $$("input, textarea", group).forEach(function (input) {
        input.value = "";
      });
    });
  }

  function applyTxFields(options) {
    var opts = options || {};
    state.tx = currentTx();
    el.txCards.forEach(function (card) {
      var input = $("input[name=\"tx\"]", card);
      card.classList.toggle("is-active", !!input && input.checked);
    });
    el.txGroups.forEach(function (group) {
      if (group.getAttribute("data-tx-fields") === state.tx) group.removeAttribute("hidden");
      else group.setAttribute("hidden", "");
    });
    if (el.txHeading) el.txHeading.textContent = TX_HEADINGS[state.tx] || "شرایط معامله";
    if (!opts.keepValues) clearTxFields(state.tx);
    var groupError = doc.getElementById("tx-error");
    if (groupError && state.tx) groupError.setAttribute("hidden", "");
    updateSidebar();
    if (state.step === 6) updatePreview();
  }

  function applyAdv() {
    state.adv = currentAdv();
    var isAgent = state.adv === "agent";
    el.advCards.forEach(function (card) {
      var input = $("input[name=\"adv\"]", card);
      card.classList.toggle("is-active", !!input && input.checked);
    });
    if (el.agentFields) {
      if (isAgent) el.agentFields.removeAttribute("hidden");
      else el.agentFields.setAttribute("hidden", "");
    }
    if (el.contactAdv) el.contactAdv.textContent = isAgent ? "مشاور املاک" : "مالک";
    updateSidebar();
    if (state.step === 6) updatePreview();
  }

  /* ------------------------------------------------------------- photos */

  function objectUrl(file) {
    /* DEMO PHOTOS — a real backend would POST the file to the media endpoint
       and use the returned URL instead. */
    try {
      if (global.URL && typeof global.URL.createObjectURL === "function") {
        return global.URL.createObjectURL(file);
      }
    } catch (error) {
      /* jsdom / very old browsers — fall through to the inline placeholder */
    }
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#F1EEE7"/></svg>'
    );
  }

  function photoCountLabel() {
    return toPersianDigits(state.photos.length) + " تصویر";
  }

  function renderPhotos() {
    if (!el.photoGrid) return;
    el.photoGrid.innerHTML = "";

    state.photos.forEach(function (photo, index) {
      var isCover = index === state.cover;
      var item = doc.createElement("li");
      item.className = "photo-card" + (isCover ? " is-cover" : "");
      item.setAttribute("data-photo-id", String(photo.id));
      item.innerHTML =
        '<div class="photo-frame">' +
        '<img src="' + escapeHtml(photo.url) + '" alt="تصویر ' + toPersianDigits(index + 1) + " — " + escapeHtml(photo.name) + '">' +
        (isCover ? '<span class="photo-badge">تصویر اصلی</span>' : "") +
        '<button type="button" class="photo-remove" data-photo-remove="' + photo.id + '" aria-label="حذف تصویر ' + toPersianDigits(index + 1) + '">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-delete"></use></svg></button>' +
        "</div>" +
        '<div class="photo-bar">' +
        '<button type="button" class="photo-btn' + (isCover ? " is-cover" : "") + '" data-photo-cover="' + photo.id + '">' +
        (isCover ? "کاور انتخاب‌شده" : "انتخاب کاور") + "</button>" +
        '<span class="photo-move-group">' +
        '<button type="button" class="photo-move" data-photo-move="' + photo.id + ',-1" aria-label="انتقال به قبل"' + (index === 0 ? " disabled" : "") + ">" +
        '<svg class="icon" aria-hidden="true"><use href="#i-chevron-right"></use></svg></button>' +
        '<button type="button" class="photo-move" data-photo-move="' + photo.id + ',1" aria-label="انتقال به بعد"' + (index === state.photos.length - 1 ? " disabled" : "") + ">" +
        '<svg class="icon" aria-hidden="true"><use href="#i-chevron-left"></use></svg></button>' +
        "</span></div>";
      el.photoGrid.appendChild(item);
    });

    updateSidebar();
  }

  function showUploadError(message) {
    if (el.uploadErrorText) el.uploadErrorText.textContent = message;
    showBanner(el.uploadError);
  }

  function addFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;

    hideBanner(el.uploadError);
    var accepted = [];
    var problems = [];

    files.forEach(function (file) {
      if (ALLOWED_TYPES.indexOf(file.type) === -1) {
        problems.push("فرمت «" + file.name + "» مجاز نیست");
        return;
      }
      if (file.size > MAX_PHOTO_SIZE) {
        problems.push("حجم «" + file.name + "» بیش از ۵ مگابایت است");
        return;
      }
      accepted.push(file);
    });

    if (problems.length) showUploadError(problems.join(" — ") + ".");
    if (!accepted.length) return;

    var room = MAX_PHOTOS - state.photos.length;
    if (room <= 0) {
      showUploadError("حداکثر ۱۲ تصویر می‌توانید انتخاب کنید.");
      return;
    }
    if (accepted.length > room) {
      accepted = accepted.slice(0, room);
      showUploadError("حداکثر ۱۲ تصویر می‌توانید انتخاب کنید؛ تعداد اضافی حذف شد.");
    }

    showBanner(el.uploadProgress);
    global.setTimeout(function () {
      hideBanner(el.uploadProgress);
      accepted.forEach(function (file) {
        photoId += 1;
        state.photos.push({ id: photoId, name: file.name, url: objectUrl(file) });
      });
      if (state.cover >= state.photos.length) state.cover = 0;
      renderPhotos();
      if (state.step === 6) updatePreview();
    }, 500);
  }

  function onPhotoGridClick(event) {
    var removeBtn = event.target.closest("[data-photo-remove]");
    var coverBtn = event.target.closest("[data-photo-cover]");
    var moveBtn = event.target.closest("[data-photo-move]");

    if (removeBtn) {
      var removeId = Number(removeBtn.getAttribute("data-photo-remove"));
      var removeIndex = state.photos.findIndex(function (photo) {
        return photo.id === removeId;
      });
      if (removeIndex === -1) return;
      var removed = state.photos.splice(removeIndex, 1)[0];
      if (removed && /^blob:/.test(removed.url)) {
        try {
          global.URL.revokeObjectURL(removed.url);
        } catch (error) {
          /* ignore */
        }
      }
      if (state.cover >= state.photos.length) state.cover = 0;
      else if (state.cover > removeIndex) state.cover -= 1;
      renderPhotos();
      if (state.step === 6) updatePreview();
      return;
    }

    if (coverBtn) {
      var coverId = Number(coverBtn.getAttribute("data-photo-cover"));
      var coverIndex = state.photos.findIndex(function (photo) {
        return photo.id === coverId;
      });
      if (coverIndex === -1) return;
      state.cover = coverIndex;
      renderPhotos();
      if (state.step === 6) updatePreview();
      return;
    }

    if (moveBtn) {
      var parts = moveBtn.getAttribute("data-photo-move").split(",");
      var moveId = Number(parts[0]);
      var delta = Number(parts[1]);
      var from = state.photos.findIndex(function (photo) {
        return photo.id === moveId;
      });
      var to = from + delta;
      if (from === -1 || to < 0 || to >= state.photos.length) return;
      var tmp = state.photos[from];
      state.photos[from] = state.photos[to];
      state.photos[to] = tmp;
      if (state.cover === from) state.cover = to;
      else if (state.cover === to) state.cover = from;
      renderPhotos();
      if (state.step === 6) updatePreview();
    }
  }

  /* --------------------------------------------------------------- map */

  function renderPin() {
    if (!el.mapPin) return;
    var x = Math.round(state.pin.x);
    var y = Math.round(state.pin.y);
    el.mapPin.setAttribute("cx", String(x));
    el.mapPin.setAttribute("cy", String(y));
    if (el.mapPinArea) {
      el.mapPinArea.setAttribute("cx", String(x));
      el.mapPinArea.setAttribute("cy", String(y + 8));
    }
    if (el.mapPinLabel) {
      el.mapPinLabel.setAttribute("x", String(x));
      el.mapPinLabel.setAttribute("y", String(y + 30));
      var hood = fieldValue("prop-neighborhood");
      el.mapPinLabel.textContent = hood ? "محدوده " + hood : "محدوده ملک";
    }
  }

  function onMapClick(event) {
    if (!el.mapSvg) return;
    var rect = el.mapSvg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var x = ((event.clientX - rect.left) / rect.width) * 720;
    var y = ((event.clientY - rect.top) / rect.height) * 240;
    state.pin = {
      x: Math.max(60, Math.min(660, x)),
      y: Math.max(40, Math.min(200, y))
    };
    renderPin();
    if (el.mapNote) {
      el.mapNote.textContent =
        "محدوده تقریبی روی نقشه نمونه مشخص شد. این موقعیت فقط در همین صفحه نمایش داده می‌شود و روی هیچ سروری ذخیره نمی‌شود.";
    }
  }

  function pickMapCenter() {
    var hood = fieldValue("prop-neighborhood");
    state.pin = { x: 360, y: 118 };
    renderPin();
    if (el.mapNote) {
      el.mapNote.textContent =
        "نقشه نمونه است و به سرویس نقشه‌ای متصل نیست؛ محدوده «" + (hood || "ملک") + "» فقط به صورت تقریبی در همین صفحه نمایش داده می‌شود.";
    }
  }

  /* ------------------------------------------------------------ preview */

  function priceText() {
    if (state.tx === "sale") return fieldValue("sale-total-price") || "—";
    if (state.tx === "rent") {
      var deposit = fieldValue("rent-deposit") || "—";
      var monthly = fieldValue("rent-monthly") || "—";
      return "ودیعه " + deposit + " • اجاره " + monthly;
    }
    if (state.tx === "presale") return fieldValue("presale-price") || "—";
    if (state.tx === "partnership") return "مشارکت در ساخت";
    if (state.tx === "commercial") return fieldValue("comm-price") || "—";
    return "—";
  }

  function checkedAmenities() {
    return $$(".amenity-cb:checked", form).map(function (input) {
      return input.value;
    });
  }

  function specItems() {
    var items = [];
    var area = fieldValue("spec-area");
    if (area) items.push(area + " متر");
    var rooms = fieldValue("spec-rooms");
    if (rooms) items.push(rooms);
    var year = fieldValue("spec-year");
    if (year) items.push("ساخت " + year);
    var floor = fieldValue("spec-floor");
    if (floor) items.push("طبقه " + floor);
    return items;
  }

  function updatePreview() {
    var title = fieldValue("prop-title") || "عنوان آگهی";
    var city = fieldValue("prop-city");
    var hood = fieldValue("prop-neighborhood");
    var location = [city, hood].filter(Boolean).join("، ") || "—";

    var titleEl = doc.getElementById("preview-title");
    if (titleEl) titleEl.textContent = title;
    var locationEl = doc.getElementById("preview-location");
    if (locationEl) locationEl.textContent = location;
    var badgeEl = doc.getElementById("preview-tx-badge");
    if (badgeEl) badgeEl.textContent = TX_LABELS[state.tx] || "—";
    var priceEl = doc.getElementById("preview-price");
    if (priceEl) priceEl.textContent = priceText();
    var countEl = doc.getElementById("preview-photo-count");
    if (countEl) countEl.textContent = photoCountLabel();

    var specsEl = doc.getElementById("preview-specs");
    if (specsEl) {
      specsEl.innerHTML = specItems()
        .map(function (item) {
          return "<li>" + escapeHtml(item) + "</li>";
        })
        .join('<li aria-hidden="true">•</li>');
    }

    var coverImg = doc.getElementById("preview-cover-img");
    var placeholder = doc.getElementById("preview-placeholder");
    var coverPhoto = state.photos[state.cover];
    if (coverImg && placeholder) {
      if (coverPhoto) {
        coverImg.src = coverPhoto.url;
        coverImg.alt = "تصویر کاور آگهی";
        coverImg.removeAttribute("hidden");
        placeholder.setAttribute("hidden", "");
      } else {
        coverImg.setAttribute("hidden", "");
        placeholder.removeAttribute("hidden");
      }
    }

    var typeEl = doc.getElementById("preview-type");
    if (typeEl) typeEl.textContent = fieldValue("prop-type") || "—";
    var amenitiesEl = doc.getElementById("preview-amenities");
    if (amenitiesEl) {
      var amenities = checkedAmenities();
      amenitiesEl.textContent = amenities.length ? amenities.join("، ") : "—";
    }
    var descriptionEl = doc.getElementById("preview-description");
    if (descriptionEl) descriptionEl.textContent = fieldValue("prop-description") || "—";

    /* Privacy: the phone number is only shown when the owner allowed it. */
    var name = fieldValue("contact-name");
    var role = state.adv === "agent" ? "مشاور املاک" : "مالک";
    var advertiser = name ? name + " (" + role + ")" : "—";
    var showPhone = doc.getElementById("pref-show-phone");
    if (showPhone && showPhone.checked) {
      var phone = fieldValue("contact-phone");
      if (phone) advertiser += " • " + phone;
    }
    if (state.adv === "agent" && fieldValue("agent-agency")) {
      advertiser += " • " + fieldValue("agent-agency");
    }
    var advertiserEl = doc.getElementById("preview-advertiser");
    if (advertiserEl) advertiserEl.textContent = advertiser;

    var summaryTx = doc.getElementById("edit-summary-tx");
    if (summaryTx) summaryTx.textContent = (TX_LABELS[state.tx] || "—") + " • " + (fieldValue("prop-type") || "—");
    var summaryAmenities = doc.getElementById("edit-summary-amenities");
    if (summaryAmenities) {
      var list = checkedAmenities();
      summaryAmenities.textContent = list.length ? list.join("، ") : "انتخاب نشده";
    }
    var summaryMedia = doc.getElementById("edit-summary-media");
    if (summaryMedia) summaryMedia.textContent = photoCountLabel() + " • " + location;
    var summaryContact = doc.getElementById("edit-summary-contact");
    if (summaryContact) summaryContact.textContent = advertiser;
  }

  function updateSidebar() {
    var txEl = doc.getElementById("sidebar-tx");
    if (txEl) txEl.textContent = TX_LABELS[state.tx] || "انتخاب نشده";
    var advEl = doc.getElementById("sidebar-adv");
    if (advEl) advEl.textContent = state.adv === "agent" ? "مشاور املاک" : "مالک";
    var locEl = doc.getElementById("sidebar-loc");
    if (locEl) {
      var city = fieldValue("prop-city");
      var hood = fieldValue("prop-neighborhood");
      locEl.textContent = [city, hood].filter(Boolean).join("، ") || "—";
    }
    var photosEl = doc.getElementById("sidebar-photos");
    if (photosEl) photosEl.textContent = photoCountLabel();
  }

  /* ------------------------------------------------- draft + autosave */

  function collect() {
    var data = { tx: state.tx, adv: state.adv, step: state.step, fields: {}, checks: {}, photoNames: [] };
    Array.prototype.forEach.call(form.elements, function (input) {
      if (!input.name) return;
      var group = input.closest ? input.closest("[data-tx-fields]") : null;
      if (group && group.getAttribute("data-tx-fields") !== state.tx) return;
      if (input.type === "radio") {
        if (input.checked) data.fields[input.name] = input.value;
        return;
      }
      if (input.type === "checkbox") {
        /* the accuracy confirmation is never part of a draft: it has to be
           given again before the final submission */
        if (input.name === "confirmAccuracy" || input.name === "amenity") return;
        data.checks[input.name] = !!input.checked;
        return;
      }
      if (input.value !== "") data.fields[input.name] = input.value;
    });
    data.amenities = checkedAmenities();
    data.photoNames = state.photos.map(function (photo) {
      return photo.name;
    });
    return data;
  }

  function apply(data) {
    if (!data) return;
    Object.keys(data.fields || {}).forEach(function (name) {
      var input = form.elements[name];
      if (!input) return;
      if (input.type === "radio") {
        var value = data.fields[name];
        $$('input[name="' + name + '"]', form).forEach(function (radio) {
          radio.checked = radio.value === value;
        });
      } else {
        input.value = data.fields[name];
      }
    });
    Object.keys(data.checks || {}).forEach(function (name) {
      if (name === "confirmAccuracy") return;
      var input = form.elements[name];
      if (input && input.type === "checkbox") input.checked = !!data.checks[name];
    });
    if (Array.isArray(data.amenities)) {
      $$('input[name="amenity"]', form).forEach(function (input) {
        input.checked = data.amenities.indexOf(input.value) !== -1;
      });
    }
    state.tx = data.tx || currentTx();
    state.adv = data.adv || currentAdv();
    applyTxFields({ keepValues: true });
    applyAdv();
    updateSidebar();
    if (typeof data.step === "number") goToStep(data.step, { force: true, silent: true });
  }

  function writeStorage(store, payload) {
    try {
      store.setItem(store === global.localStorage ? DRAFT_KEY : AUTOSAVE_KEY, JSON.stringify(payload));
      return true;
    } catch (error) {
      return false;
    }
  }

  function readStorage(key, store) {
    try {
      var raw = store.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function clearStorage() {
    try {
      global.localStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      /* ignore */
    }
    try {
      global.sessionStorage.removeItem(AUTOSAVE_KEY);
    } catch (error) {
      /* ignore */
    }
  }

  /* DEMO DRAFT — browser-local only, never synced, never contains photos. */
  function saveDraft() {
    var payload = collect();
    payload.savedAt = new Date().toISOString();
    payload.demo = true;
    var stored = writeStorage(global.localStorage, payload);
    var bannerText = stored
      ? "پیش‌نویس آگهی ذخیره شد. پیش‌نویس فقط در همین مرورگر نگهداری می‌شود و با دستگاه‌های دیگر همگام نمی‌شود."
      : "ذخیره پیش‌نویس در این مرورگر ممکن نشد (حافظه مرورگر در دسترس نیست).";
    var textEl = el.draftBanner ? el.draftBanner.querySelector("span") : null;
    if (textEl) textEl.textContent = bannerText;
    showBanner(el.draftBanner);
    if (global.MelkinoUI) global.MelkinoUI.showToast(stored ? "پیش‌نویس ذخیره شد" : "ذخیره پیش‌نویس ممکن نشد", "bookmark-added");
    return stored;
  }

  var autosave = debounce(function () {
    writeStorage(global.sessionStorage, collect());
  }, 300);

  /* ---------------------------------------------------------- submission */

  function setLoading(button, loading, label) {
    if (!button) return;
    var spinner = $(".auth-spinner", button);
    var labelEl = $(".btn-label", button);
    if (loading) {
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      if (spinner) spinner.removeAttribute("hidden");
      if (labelEl) labelEl.textContent = "در حال ثبت آگهی...";
    } else {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (spinner) spinner.setAttribute("hidden", "");
      if (labelEl) labelEl.textContent = label;
    }
  }

  function firstInvalidStep() {
    for (var step = 1; step <= STEPS; step += 1) {
      clearErrors();
      var result = validateStep(step);
      if (!result.ok) return { step: step, result: result };
    }
    return null;
  }

  function submitDemo() {
    /* DEMO SUBMIT — a real backend would POST the listing here and return the
       moderation status. Nothing is sent from this page. */
    setLoading(el.submitBtn, true, "ثبت نهایی آگهی");
    global.setTimeout(function () {
      setLoading(el.submitBtn, false, "ثبت نهایی آگهی");
      var code = "MLK-" + toPersianDigits(String(Math.floor(100000 + Math.random() * 900000)));
      var codeEl = doc.getElementById("success-code");
      if (codeEl) codeEl.textContent = code;
      var successText = doc.getElementById("success-text");
      if (successText) {
        successText.textContent =
          "اطلاعات آگهی شما در حالت آزمایشی ثبت شد. برای انتشار واقعی، اتصال به سامانه ثبت آگهی موردنیاز است.";
      }
      el.panels.forEach(function (panel) {
        panel.setAttribute("hidden", "");
      });
      if (el.success) el.success.removeAttribute("hidden");
      if (el.controls) el.controls.setAttribute("hidden", "");
      if (el.mobileControls) el.mobileControls.setAttribute("hidden", "");
      clearStorage();
      if (global.MelkinoUI) global.MelkinoUI.showToast("درخواست ثبت آگهی در حالت آزمایشی دریافت شد", "verified");
      var top = doc.getElementById("create-listing-top");
      if (top && typeof top.scrollIntoView === "function") top.scrollIntoView({ block: "start" });
    }, 700);
  }

  function resetAll() {
    form.reset();
    state.photos.forEach(function (photo) {
      if (/^blob:/.test(photo.url)) {
        try {
          global.URL.revokeObjectURL(photo.url);
        } catch (error) {
          /* ignore */
        }
      }
    });
    state.photos = [];
    state.cover = 0;
    state.tx = "";
    state.adv = "owner";
    state.pin = { x: 360, y: 110 };
    clearStorage();
    clearErrors();
    if (el.success) el.success.setAttribute("hidden", "");
    if (el.controls) el.controls.removeAttribute("hidden");
    if (el.mobileControls) el.mobileControls.removeAttribute("hidden");
    hideBanner(el.draftBanner);
    hideBanner(el.errorBanner);
    renderPhotos();
    renderPin();
    applyTxFields();
    applyAdv();
    updateSidebar();
    updatePreview();
    goToStep(1, { force: true });
  }

  /* ------------------------------------------------------------- wiring */

  el.stepPills.forEach(function (pill) {
    pill.addEventListener("click", function () {
      goToStep(Number(pill.getAttribute("data-step-btn")));
    });
  });

  $$("[data-jump-step]", form).forEach(function (button) {
    button.addEventListener("click", function () {
      goToStep(Number(button.getAttribute("data-jump-step")), { force: true });
    });
  });

  [el.nextDesktop, el.nextMobile].forEach(function (button) {
    if (button) button.addEventListener("click", nextStep);
  });

  [el.prevDesktop, el.prevMobile].forEach(function (button) {
    if (button) button.addEventListener("click", prevStep);
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (state.step < STEPS) {
      nextStep();
      return;
    }
    var invalid = firstInvalidStep();
    if (invalid) {
      goToStep(invalid.step, { force: true });
      if (el.errorText) el.errorText.textContent = invalid.result.message;
      showBanner(el.errorBanner);
      if (invalid.result.focus) invalid.result.focus.focus();
      return;
    }
    submitDemo();
  });

  $$('input[name="tx"]', form).forEach(function (input) {
    input.addEventListener("change", function () {
      clearTxFields(input.value);
      applyTxFields({ keepValues: true });
      autosave();
    });
  });

  $$('input[name="adv"]', form).forEach(function (input) {
    input.addEventListener("change", function () {
      applyAdv();
      autosave();
    });
  });

  /* the transaction-specific values of the previously selected type are
     dropped when the type changes (see clearTxFields above) */
  el.txGroups.forEach(function (group) {
    group.addEventListener("input", function () {
      autosave();
    });
  });

  if (el.photoInput) {
    el.photoInput.addEventListener("change", function (event) {
      addFiles(event.target.files);
      event.target.value = "";
    });
  }

  if (el.photoGrid) el.photoGrid.addEventListener("click", onPhotoGridClick);

  if (el.dropzone) {
    ["dragenter", "dragover"].forEach(function (type) {
      el.dropzone.addEventListener(type, function (event) {
        event.preventDefault();
        el.dropzone.classList.add("is-dragover");
      });
    });
    ["dragleave", "dragend"].forEach(function (type) {
      el.dropzone.addEventListener(type, function () {
        el.dropzone.classList.remove("is-dragover");
      });
    });
    el.dropzone.addEventListener("drop", function (event) {
      event.preventDefault();
      el.dropzone.classList.remove("is-dragover");
      addFiles(event.dataTransfer ? event.dataTransfer.files : null);
    });
  }

  if (el.mapSvg) el.mapSvg.addEventListener("click", onMapClick);
  var pickBtn = doc.getElementById("btn-pick-map");
  if (pickBtn) pickBtn.addEventListener("click", pickMapCenter);

  var saveBtn = doc.getElementById("btn-save-draft");
  if (saveBtn) {
    saveBtn.addEventListener("click", function () {
      saveDraft();
      autosave();
    });
  }

  var closeDraft = doc.getElementById("close-draft-banner");
  if (closeDraft) {
    closeDraft.addEventListener("click", function () {
      hideBanner(el.draftBanner);
    });
  }

  var newListing = doc.getElementById("btn-new-listing");
  if (newListing) newListing.addEventListener("click", resetAll);

  form.addEventListener("input", function (event) {
    if (event.target && event.target.id) {
      var error = doc.getElementById(event.target.id + "-error");
      if (error && !error.hasAttribute("hidden")) clearFieldError(event.target);
    }
    autosave();
    if (state.step === 6) updatePreview();
    updateSidebar();
    if (el.mapPinLabel) renderPin();
  });

  form.addEventListener("change", function () {
    autosave();
    if (state.step === 6) updatePreview();
    updateSidebar();
  });

  /* ---------------------------------------------------------- start up */

  var restored = readStorage(AUTOSAVE_KEY, global.sessionStorage) || readStorage(DRAFT_KEY, global.localStorage);
  applyTxFields({ keepValues: true });
  applyAdv();
  renderPin();
  renderPhotos();
  if (restored) apply(restored);
  updateSidebar();
  goToStep(state.step || 1, { force: true, silent: true });

  global.MelkinoCreate = {
    state: state,
    collect: collect,
    goToStep: goToStep,
    saveDraft: saveDraft,
    addFiles: addFiles
  };
})(window);