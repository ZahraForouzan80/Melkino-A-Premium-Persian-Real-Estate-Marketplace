/* ==========================================================================
   MELKINO — auth.js
   Behaviour of the account pages: /accounts/login/, /accounts/register/
   and /accounts/forgot-password/.
   --------------------------------------------------------------------------
   Everything here runs in the browser. There is no backend yet, so each
   step that would talk to a server is a *labelled demo* (DEMO below):
   a short loading state, then a simulated result. No request is ever made
   and no credential is stored — only MelkinoSession (display-only marker).

   Panel states: login · register · otp · success · forgot · forgot-sent
   ========================================================================== */
(function (global) {
  "use strict";

  var document = global.document;
  var body = document.body;
  var MODE_ATTR = body.getAttribute("data-auth-mode") || "login";
  var MODE = MODE_ATTR.indexOf("forgot") === 0 ? "forgot" : MODE_ATTR;

  var DEMO_DELAY = 650; /* ms — simulated network latency */
  var NEXT_REDIRECT_DELAY = 900; /* ms — pause on the success panel before returning */
  var OTP_TTL = 120; /* seconds — resend countdown */
  var OTP_DEMO_CODE_LENGTH = 6;

  var PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  /* ---------------------------------------------------------------- utils */

  function $(selector, context) {
    return (context || document).querySelector(selector);
  }

  function $$(selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  }

  function toLatinDigits(value) {
    return String(value == null ? "" : value).replace(/[۰-۹٠-٩]/g, function (character) {
      var code = character.charCodeAt(0);
      if (code >= 0x06f0) return String(code - 0x06f0);
      return String(code - 0x0660);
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

  function isValidIranPhone(value) {
    return /^09\d{9}$/.test(normalizePhone(value));
  }

  /* ---------------------------------------------------------- panel state */

  var PANELS = {
    login: $("#panel-login"),
    register: $("#panel-register"),
    otp: $("#panel-otp"),
    success: $("#panel-success"),
    forgot: $("#panel-forgot"),
    "forgot-sent": $("#panel-forgot-sent")
  };

  var tabsWrapper = $("#auth-tabs");
  var currentPanel = null;
  var countdownTimer = null;
  var countdownLeft = 0;

  var state = {
    source: MODE === "register" ? "register" : "login",
    name: "",
    phone: "",
    remember: false,
    demoCode: "",
    next: ""
  };

  /* ------------------------------------------------------ intended route */

  /* DEMO: a logged-out visitor who was sent here from /properties/create/
     (or any other guarded route) carries ?next=. A real deployment would let
     the Django login view redirect after a successful POST; here the same
     behaviour is simulated in the browser. Only same-origin http(s) targets
     are honoured. */
  function readNext() {
    var raw = "";
    try {
      raw = new URLSearchParams(global.location.search || "").get("next") || "";
    } catch (error) {
      raw = "";
    }
    if (!raw) return "";
    if (/^\s*(javascript|data|vbscript):/i.test(raw)) return "";
    var resolved;
    try {
      resolved = new URL(raw, global.location.href);
    } catch (error) {
      return "";
    }
    if (resolved.origin !== global.location.origin) return "";
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return "";
    if (
      resolved.pathname === global.location.pathname &&
      resolved.search === global.location.search
    ) {
      return ""; /* never bounce back to the login page itself */
    }
    return resolved.href;
  }

  state.next = readNext();
  var nextTimer = null;

  function redirectToNext() {
    if (!state.next) return false;
    try {
      document.documentElement.setAttribute("data-auth-redirect", state.next);
      global.location.assign(state.next);
    } catch (error) {
      return false;
    }
    return true;
  }

  function scheduleNextRedirect() {
    if (!state.next || nextTimer) return;
    nextTimer = global.setTimeout(function () {
      nextTimer = null;
      redirectToNext();
    }, NEXT_REDIRECT_DELAY);
  }

  function cancelNextRedirect() {
    if (nextTimer) {
      global.clearTimeout(nextTimer);
      nextTimer = null;
    }
    document.documentElement.removeAttribute("data-auth-redirect");
  }

  /* Keep ?next on the in-app account links (login ⇄ register ⇄ forgot) so the
     destination survives the whole round trip. */
  function propagateNext() {
    if (!state.next) return;
    $$("a[href]").forEach(function (link) {
      var href = link.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || /^[a-z][a-z0-9+.-]*:/i.test(href)) return;
      var resolved;
      try {
        resolved = new URL(href, global.location.href);
      } catch (error) {
        return;
      }
      if (resolved.origin !== global.location.origin) return;
      if (resolved.pathname.indexOf("/accounts/") === -1) return;
      if (resolved.searchParams.get("next")) return;
      resolved.searchParams.set("next", state.next);
      link.setAttribute("href", resolved.pathname + resolved.search);
    });
  }

  function hidePanels(except) {
    Object.keys(PANELS).forEach(function (key) {
      var panel = PANELS[key];
      if (!panel) return;
      if (key === except) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
    });
  }

  function focusHeading(panel) {
    if (!panel) return;
    var heading = panel.querySelector("h1");
    if (!heading) return;
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }

  function showPanel(name) {
    if (!PANELS[name]) return;
    hidePanels(name);
    currentPanel = name;
    if (tabsWrapper) {
      if (name === "otp" || name === "success" || name === "forgot-sent") tabsWrapper.setAttribute("hidden", "");
      else tabsWrapper.removeAttribute("hidden");
    }
    if (name === "otp") {
      var firstBox = $(".auth-otp-box", PANELS.otp);
      if (firstBox) firstBox.focus();
    } else if (name === "success") {
      focusHeading(PANELS.success);
    } else if (name === "forgot-sent") {
      focusHeading(PANELS["forgot-sent"]);
    } else if (name === "login") {
      var phone = $("#login-phone");
      if (phone && !phone.value) phone.focus();
    } else if (name === "register") {
      var nameInput = $("#reg-name");
      if (nameInput && !nameInput.value) nameInput.focus();
    } else if (name === "forgot") {
      var forgotPhone = $("#forgot-phone");
      if (forgotPhone && !forgotPhone.value) forgotPhone.focus();
    }
  }

  /* ------------------------------------------------------- field messages */

  function setFieldError(input, errorEl, message) {
    if (!input || !errorEl) return;
    if (message) {
      errorEl.textContent = message;
      errorEl.removeAttribute("hidden");
      input.setAttribute("aria-invalid", "true");
    } else {
      errorEl.textContent = "";
      errorEl.setAttribute("hidden", "");
      input.removeAttribute("aria-invalid");
    }
  }

  function clearFormErrors(form) {
    if (!form) return;
    $$(".auth-error", form).forEach(function (errorEl) {
      errorEl.textContent = "";
      errorEl.setAttribute("hidden", "");
    });
    $$("[aria-invalid]", form).forEach(function (input) {
      input.removeAttribute("aria-invalid");
    });
  }

  function setAlert(alertEl, textEl, message) {
    if (!alertEl || !textEl) return;
    if (message) {
      textEl.textContent = message;
      alertEl.removeAttribute("hidden");
    } else {
      textEl.textContent = "";
      alertEl.setAttribute("hidden", "");
    }
  }

  function setLoading(button, loading, defaultLabel) {
    if (!button) return;
    var spinner = $(".auth-spinner", button);
    var label = $(".auth-submit-label", button);
    if (loading) {
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      if (spinner) spinner.removeAttribute("hidden");
      if (label) label.textContent = "در حال بررسی...";
    } else {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (spinner) spinner.setAttribute("hidden", "");
      if (label) label.textContent = defaultLabel;
    }
  }

  /* ------------------------------------------------- session / success UI */

  function emitSessionChange() {
    try {
      document.dispatchEvent(new CustomEvent("melkino:session", { detail: global.MelkinoSession ? global.MelkinoSession.get() : null }));
    } catch (error) {
      /* very old browsers — header state simply stays as rendered */
    }
  }

  function renderSuccess(title, subtitle) {
    var titleEl = $("#success-title");
    var subtitleEl = $("#success-subtitle");
    if (titleEl && title) titleEl.textContent = title;
    if (subtitleEl && subtitle) subtitleEl.textContent = subtitle;
    var homeBtn = $("#success-home");
    if (homeBtn) {
      if (state.next) {
        homeBtn.textContent = "ادامه به صفحه درخواستی";
        homeBtn.setAttribute("href", state.next);
      } else if (!homeBtn.getAttribute("data-default-href")) {
        homeBtn.setAttribute("data-default-href", homeBtn.getAttribute("href"));
      }
    }
    showPanel("success");
  }

  function signedInView() {
    var user = global.MelkinoSession ? global.MelkinoSession.get() : null;
    if (!user) return false;
    var name = user.name ? "، " + user.name : "";
    renderSuccess(
      "خوش آمدید" + name + "!",
      "شما با شماره " + toPersianDigits(user.phone) + " وارد شده‌اید. این نشست نمایشی است و فقط در همین مرورگر ذخیره شده است."
    );
    return true;
  }

  /* --------------------------------------------------------------- login */

  function initLogin() {
    var form = $("#login-form");
    if (!form) return;

    var phone = $("#login-phone");
    var password = $("#login-password");
    var remember = $("#login-remember");
    var submit = $("#login-submit");
    var alertEl = $("#login-alert");
    var alertText = $("#login-alert-text");

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearFormErrors(form);
      setAlert(alertEl, alertText, "");

      var firstInvalid = null;
      if (!isValidIranPhone(phone.value)) {
        setFieldError(phone, $("#login-phone-error"), "شماره موبایل واردشده معتبر نیست. شماره باید ۱۱ رقم و با ۰۹ شروع شود.");
        firstInvalid = firstInvalid || phone;
      }
      if (!password.value || toLatinDigits(password.value).length < 6) {
        setFieldError(password, $("#login-password-error"), "رمز عبور باید حداقل ۶ کاراکتر باشد.");
        firstInvalid = firstInvalid || password;
      }
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      setLoading(submit, true, "ورود به ملکینو");
      global.setTimeout(function () {
        setLoading(submit, false, "ورود به ملکینو");
        var latin = toLatinDigits(password.value).trim();

        /* DEMO: a real backend would answer 401 here. Two demo passwords are
           rejected on purpose so the error banner can be exercised. */
        if (latin === "123456" || latin === "000000") {
          setAlert(alertEl, alertText, "شماره موبایل یا رمز عبور نادرست است. لطفاً دوباره بررسی کنید.");
          return;
        }

        state.name = "";
        state.phone = normalizePhone(phone.value);
        state.remember = !!(remember && remember.checked);
        if (global.MelkinoSession) global.MelkinoSession.set({ name: state.name, phone: state.phone }, state.remember);
        emitSessionChange();
        renderSuccess("خوش آمدید!", "ورود شما به حساب کاربری ملکینو با موفقیت انجام شد.");
        scheduleNextRedirect();
      }, DEMO_DELAY);
    });
  }

  /* ------------------------------------------------------------ register */

  function initStrength() {
    var input = $("#reg-password");
    var meter = $("#auth-strength");
    var label = $("#str-label");
    if (!input || !meter || !label) return;
    var bars = $$(".auth-strength-bar", meter);
    var labels = ["وارد نشده", "ضعیف", "متوسط", "قوی", "بسیار قوی"];

    function scoreOf(value) {
      var score = 0;
      if (value.length >= 6) score += 1;
      if (value.length >= 8 && /[A-Za-zآ-ی]/.test(value)) score += 1;
      if (/\d/.test(value)) score += 1;
      if (/[^A-Za-z0-9آ-ی\s]/.test(value) || value.length >= 11) score += 1;
      return score;
    }

    function render() {
      var value = input.value;
      var score = value ? scoreOf(value) : 0;
      meter.setAttribute("data-level", String(score));
      label.textContent = labels[score];
      bars.forEach(function (bar, index) {
        if (value && index < score) bar.classList.add("is-on");
        else bar.classList.remove("is-on");
      });
    }

    input.addEventListener("input", render);
    render();
  }

  function initRegister() {
    var form = $("#register-form");
    if (!form) return;

    var nameInput = $("#reg-name");
    var phone = $("#reg-phone");
    var password = $("#reg-password");
    var confirm = $("#reg-password-confirm");
    var terms = $("#reg-terms");
    var submit = $("#register-submit");

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearFormErrors(form);

      var firstInvalid = null;
      var name = nameInput.value.trim();
      var latinPassword = toLatinDigits(password.value);

      if (name.length < 3 || !/[A-Za-zآ-ی]/.test(name)) {
        setFieldError(nameInput, $("#reg-name-error"), "لطفاً نام و نام خانوادگی خود را کامل وارد کنید.");
        firstInvalid = firstInvalid || nameInput;
      }
      if (!isValidIranPhone(phone.value)) {
        setFieldError(phone, $("#reg-phone-error"), "شماره موبایل معتبر نیست. مثال: ۰۹۱۲۳۴۵۶۷۸۹");
        firstInvalid = firstInvalid || phone;
      }
      if (latinPassword.length < 8) {
        setFieldError(password, $("#reg-password-error"), "رمز عبور باید حداقل ۸ کاراکتر باشد.");
        firstInvalid = firstInvalid || password;
      } else if (!/[A-Za-zآ-ی]/.test(latinPassword) || !/\d/.test(latinPassword)) {
        setFieldError(password, $("#reg-password-error"), "رمز عبور باید شامل حروف و عدد باشد.");
        firstInvalid = firstInvalid || password;
      }
      if (!confirm.value || confirm.value !== password.value) {
        setFieldError(confirm, $("#reg-confirm-error"), "رمز عبور و تکرار آن با یکدیگر مطابقت ندارند.");
        firstInvalid = firstInvalid || confirm;
      }
      if (!terms.checked) {
        var termsError = $("#reg-terms-error");
        termsError.textContent = "برای ایجاد حساب کاربری، پذیرش قوانین و شرایط ملکینو الزامی است.";
        termsError.removeAttribute("hidden");
        firstInvalid = firstInvalid || terms;
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      setLoading(submit, true, "ایجاد حساب کاربری");
      global.setTimeout(function () {
        setLoading(submit, false, "ایجاد حساب کاربری");
        state.name = name;
        state.phone = normalizePhone(phone.value);
        state.source = "register";
        state.remember = true;
        /* DEMO: a real backend would create the account here and return the
           pending phone number; the OTP step would be sent by the server. */
        openOtpPanel();
      }, DEMO_DELAY);
    });
  }

  /* ----------------------------------------------------------------- OTP */

  function otpBoxes() {
    return $$(".auth-otp-box", PANELS.otp);
  }

  function randomCode() {
    var code = "";
    for (var index = 0; index < OTP_DEMO_CODE_LENGTH; index += 1) {
      code += String(Math.floor(Math.random() * 10));
    }
    return code;
  }

  function renderDemoCode() {
    var el = $("#otp-demo-code");
    if (el) el.textContent = toPersianDigits(state.demoCode);
  }

  function renderCountdown() {
    var el = $("#otp-countdown-text");
    var resend = $("#btn-resend-otp");
    if (!el) return;
    if (countdownLeft > 0) {
      var minutes = String(Math.floor(countdownLeft / 60)).padStart(2, "0");
      var seconds = String(countdownLeft % 60).padStart(2, "0");
      el.textContent = "ارسال مجدد کد تا " + toPersianDigits(minutes + ":" + seconds);
      if (resend) resend.disabled = true;
    } else {
      el.textContent = "کد تأیید را دریافت نکردید؟";
      if (resend) resend.disabled = false;
    }
  }

  function stopCountdown() {
    if (countdownTimer) {
      global.clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function startCountdown() {
    stopCountdown();
    countdownLeft = OTP_TTL - 1; /* first render matches the design: ۰۱:۵۹ */
    renderCountdown();
    countdownTimer = global.setInterval(function () {
      countdownLeft -= 1;
      if (countdownLeft <= 0) {
        countdownLeft = 0;
        stopCountdown();
      }
      renderCountdown();
    }, 1000);
  }

  function clearOtpError() {
    var errorEl = $("#otp-error");
    if (!errorEl) return;
    errorEl.textContent = "";
    errorEl.setAttribute("hidden", "");
  }

  function clearOtpBoxes() {
    otpBoxes().forEach(function (box) {
      box.value = "";
    });
  }

  function otpValue() {
    return toLatinDigits(
      otpBoxes()
        .map(function (box) {
          return box.value;
        })
        .join("")
    );
  }

  function openOtpPanel() {
    var display = $("#otp-phone-display");
    if (display) display.textContent = toPersianDigits(state.phone);
    clearOtpBoxes();
    clearOtpError();
    /* DEMO: no SMS gateway — the code is generated locally and shown on the
       page so the flow can be tested. A real backend sends it by SMS. */
    state.demoCode = randomCode();
    renderDemoCode();
    showPanel("otp");
    startCountdown();
  }

  function initOtp() {
    var form = $("#otp-form");
    if (!form) return;

    var boxes = otpBoxes();
    var errorEl = $("#otp-error");
    var submit = $("#otp-submit");
    var resend = $("#btn-resend-otp");
    var editPhone = $("#btn-edit-phone");

    boxes.forEach(function (box, index) {
      box.addEventListener("input", function () {
        var latin = toLatinDigits(box.value).replace(/\D/g, "");
        box.value = latin ? toPersianDigits(latin.slice(-1)) : "";
        if (box.value && index < boxes.length - 1) boxes[index + 1].focus();
        clearOtpError();
      });

      box.addEventListener("keydown", function (event) {
        if (event.key === "Backspace" && !box.value && index > 0) {
          boxes[index - 1].focus();
          event.preventDefault();
        } else if (event.key === "ArrowRight" && index < boxes.length - 1) {
          /* the box row is laid out left-to-right (dir="ltr") */
          boxes[index + 1].focus();
          event.preventDefault();
        } else if (event.key === "ArrowLeft" && index > 0) {
          boxes[index - 1].focus();
          event.preventDefault();
        }
      });

      box.addEventListener("paste", function (event) {
        var text = (event.clipboardData || global.clipboardData).getData("text") || "";
        var digits = toLatinDigits(text).replace(/\D/g, "");
        if (!digits) return;
        event.preventDefault();
        for (var offset = 0; offset < boxes.length; offset += 1) {
          boxes[offset].value = digits[offset] ? toPersianDigits(digits[offset]) : "";
        }
        var next = boxes[Math.min(digits.length, boxes.length - 1)];
        if (next) next.focus();
      });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var code = otpValue();
      if (code.length < OTP_DEMO_CODE_LENGTH) {
        errorEl.textContent = "لطفاً هر ۶ رقم کد تأیید را وارد کنید.";
        errorEl.removeAttribute("hidden");
        return;
      }
      errorEl.textContent = "";
      errorEl.setAttribute("hidden", "");

      setLoading(submit, true, "تأیید و ادامه");
      global.setTimeout(function () {
        setLoading(submit, false, "تأیید و ادامه");
        /* DEMO: the real check happens on the server (POST /accounts/otp/verify/). */
        if (code !== state.demoCode) {
          errorEl.textContent = "کد واردشده صحیح نیست. کد نمایش‌داده‌شده در کادر بالا را وارد کنید.";
          errorEl.removeAttribute("hidden");
          var first = boxes[0];
          if (first) first.focus();
          return;
        }
        stopCountdown();
        if (global.MelkinoSession) global.MelkinoSession.set({ name: state.name, phone: state.phone }, state.remember);
        emitSessionChange();
        renderSuccess(
          "ثبت‌نام با موفقیت انجام شد",
          "شماره موبایل شما تأیید شد و حساب کاربری شما در ملکینو آماده استفاده است."
        );
        scheduleNextRedirect();
      }, DEMO_DELAY);
    });

    if (resend) {
      resend.addEventListener("click", function () {
        if (resend.disabled) return;
        state.demoCode = randomCode();
        renderDemoCode();
        clearOtpBoxes();
        clearOtpError();
        startCountdown();
        var first = boxes[0];
        if (first) first.focus();
      });
    }

    if (editPhone) {
      editPhone.addEventListener("click", function () {
        stopCountdown();
        showPanel(state.source === "register" ? "register" : "login");
      });
    }
  }

  /* ------------------------------------------------------ forgot password */

  function initForgot() {
    var form = $("#forgot-form");
    if (!form) return;

    var phone = $("#forgot-phone");
    var submit = $("#forgot-submit");

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!isValidIranPhone(phone.value)) {
        setFieldError(phone, $("#forgot-phone-error"), "شماره موبایل معتبر نیست. مثال: ۰۹۱۲۳۴۵۶۷۸۹");
        phone.focus();
        return;
      }
      setFieldError(phone, $("#forgot-phone-error"), "");

      setLoading(submit, true, "ادامه");
      global.setTimeout(function () {
        setLoading(submit, false, "ادامه");
        var display = $("#forgot-phone-display");
        if (display) display.textContent = toPersianDigits(normalizePhone(phone.value));
        /* DEMO: a real backend would email/SMS a reset code here. Nothing is
           sent in this frontend-only build. */
        showPanel("forgot-sent");
      }, DEMO_DELAY);
    });
  }

  /* ----------------------------------------------------- shared controls */

  function initPasswordToggles() {
    $$("[data-toggle-password]").forEach(function (button) {
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("data-toggle-password"));
        if (!input) return;
        var showing = input.type === "text";
        input.type = showing ? "password" : "text";
        var use = button.querySelector("use");
        if (use) use.setAttribute("href", showing ? "#i-visibility" : "#i-visibility-off");
        button.setAttribute("aria-pressed", showing ? "false" : "true");
        var label = showing ? "نمایش رمز عبور" : "پنهان کردن رمز عبور";
        if (input.id === "reg-password-confirm") label = showing ? "نمایش تکرار رمز عبور" : "پنهان کردن تکرار رمز عبور";
        button.setAttribute("aria-label", label);
      });
    });
  }

  function initLogout() {
    var logout = $("#success-logout");
    if (!logout) return;
    logout.addEventListener("click", function () {
      cancelNextRedirect();
      if (global.MelkinoSession) global.MelkinoSession.clear();
      stopCountdown();
      state.name = "";
      state.phone = "";
      state.remember = false;
      state.source = MODE === "register" ? "register" : "login";
      emitSessionChange();
      showPanel(MODE === "register" ? "register" : "login");
    });
  }

  function init() {
    propagateNext();
    if (MODE === "forgot") {
      initForgot();
      initPasswordToggles();
      initLogout();
      showPanel("forgot");
      return;
    }

    initLogin();
    initRegister();
    initStrength();
    initOtp();
    initPasswordToggles();
    initLogout();

    if (!signedInView()) showPanel(MODE === "register" ? "register" : "login");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  global.MelkinoAuth = {
    MODE: MODE,
    next: state.next,
    redirectToNext: redirectToNext,
    normalizePhone: normalizePhone,
    isValidIranPhone: isValidIranPhone,
    toPersianDigits: toPersianDigits,
    toLatinDigits: toLatinDigits
  };
})(window);