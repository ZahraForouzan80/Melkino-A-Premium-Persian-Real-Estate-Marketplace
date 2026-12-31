/* ==========================================================================
   MELKINO — session.js
   Session helper shared by the header (shared.js) and the account pages
   (/accounts/login/, /accounts/register/, /accounts/forgot-password/).
   --------------------------------------------------------------------------
   The project is frontend-only today, so a successful demo login stores a
   *display-only* marker in the browser:

     sessionStorage → "melkino:session" → { demo, name, phone, createdAt }
     localStorage   → "melkino:session" → same object, only when the user
                      ticked «مرا به خاطر بسپار» (otherwise the browser tab
                      session is used)

   It never contains a password, a token, an OTP or any credential, and
   nothing is sent over the network.

   Moving to a real Django backend later:
     1. POST /accounts/login/ (or /accounts/register/otp/…) with the session
        cookie handled by Django — never by JavaScript.
     2. Replace the body of MelkinoSession.set() / clear() with those calls
        and set MelkinoSession.MODE = "server"; the header and the auth
        pages read the user through MelkinoSession.get() only.
     3. Remove the demo-only branches in auth.js (marked DEMO below).
   ========================================================================== */
(function (global) {
  "use strict";

  var KEY = "melkino:session";
  var MODE = "demo"; /* "demo" → browser only, "server" → Django session */

  function store(kind) {
    try {
      return kind === "local" ? global.localStorage : global.sessionStorage;
    } catch (error) {
      return null;
    }
  }

  function readFrom(kind) {
    var storage = store(kind);
    if (!storage) return null;
    var raw;
    try {
      raw = storage.getItem(KEY);
    } catch (error) {
      return null;
    }
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      if (!parsed.phone || typeof parsed.phone !== "string") return null;
      return {
        demo: parsed.demo !== false,
        name: typeof parsed.name === "string" ? parsed.name : "",
        phone: parsed.phone,
        createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : ""
      };
    } catch (error) {
      return null;
    }
  }

  /* Logged-in user or null. Nothing else is ever stored. */
  function get() {
    return readFrom("session") || readFrom("local");
  }

  /* Save the demo user. `remember` keeps it in localStorage for the next visit. */
  function set(user, remember) {
    if (!user || typeof user.phone !== "string" || !user.phone) return null;
    var record = {
      demo: MODE === "demo",
      name: typeof user.name === "string" ? user.name : "",
      phone: user.phone,
      createdAt: new Date().toISOString()
    };
    var payload = JSON.stringify(record);
    var sessionStore = store("session");
    var localStore = store("local");
    try {
      if (sessionStore) sessionStore.setItem(KEY, payload);
    } catch (error) {
      /* quota / private mode — the in-memory header state still works */
    }
    try {
      if (!localStore) return record;
      if (remember) localStore.setItem(KEY, payload);
      else localStore.removeItem(KEY);
    } catch (error) {
      /* ignore */
    }
    return record;
  }

  function clear() {
    var sessionStore = store("session");
    var localStore = store("local");
    try {
      if (sessionStore) sessionStore.removeItem(KEY);
    } catch (error) {
      /* ignore */
    }
    try {
      if (localStore) localStore.removeItem(KEY);
    } catch (error) {
      /* ignore */
    }
  }

  global.MelkinoSession = {
    KEY: KEY,
    MODE: MODE,
    get: get,
    set: set,
    clear: clear,
    isSignedIn: function () {
      return !!get();
    }
  };
})(window);