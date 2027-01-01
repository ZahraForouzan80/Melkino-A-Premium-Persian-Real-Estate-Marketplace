/* ==========================================================================
   MELKINO — AI assistant widget (دستیار هوشمند ملکینو)
   --------------------------------------------------------------------------
   * Floating launcher + RTL chat window injected into every page.
   * Talks to the isolated FastAPI service (`POST /api/chat`). The API key lives
     on the server only — this file never contains, reads or sends a secret.
   * The backend URL is configurable: set data-ai-base-url on <html>, or define
     window.MELKINO_AI_BASE_URL before this script loads. By default the widget
     calls the API on the same origin (`/api/chat`), and falls back to the
     documented local port http://127.0.0.1:8001 when the site is served by a
     plain static file server.
   * Session-only history: nothing is stored in localStorage or sent anywhere
     except the chat endpoint itself.
   ========================================================================== */
(function () {
  'use strict';

  /* -- icons (inline, 24px, same filled style as the site's icon sprite) -- */
  var ICONS = {
    sparkle: {
      viewBox: '0 -960 960 960',
      body: '<path d="M760 -600 710 -710 600 -760 710 -810 760 -920 810 -810 920 -760 810 -710ZM760 -40 710 -150 600 -200 710 -250 760 -360 810 -250 920 -200 810 -150ZM360 -160 260 -380 40 -480 260 -580 360 -800 460 -580 680 -480 460 -380ZM360 -354 400 -440 486 -480 400 -520 360 -606 320 -520 234 -480 320 -440Z"/>'
    },
    plus: { viewBox: '0 0 24 24', body: '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>' },
    minus: { viewBox: '0 0 24 24', body: '<path d="M5 11h14v2H5z"/>' },
    close: {
      viewBox: '0 -960 960 960',
      body: '<path d="M256 -200 200 -256 424 -480 200 -704 256 -760 480 -536 704 -760 760 -704 536 -480 760 -256 704 -200 480 -424Z"/>'
    },
    send: {
      viewBox: '0 -960 960 960',
      body: '<path d="M120 -160V-800L880 -480ZM200 -280 674 -480 200 -680V-540L440 -480L200 -420Z"/>'
    },
    stop: { viewBox: '0 0 24 24', body: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2.2 6.2h4.4v7.6H9.8z"/>' },
    copy: {
      viewBox: '0 0 24 24',
      body: '<path d="M9 3h9a2 2 0 0 1 2 2v9h-2V5H9V3Zm-4 4h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/>'
    },
    check: {
      viewBox: '0 -960 960 960',
      body: '<path d="M382 -240 154 -468 211 -525 382 -354 749 -721 806 -664Z"/>'
    },
    retry: {
      viewBox: '0 0 24 24',
      body: '<path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    searchOff: {
      viewBox: '0 0 24 24',
      body: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.6 15.6 21 21M4 4l16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    },
    wifiOff: {
      viewBox: '0 0 24 24',
      body: '<path d="M3 4l18 18M8.6 16.4a5 5 0 0 1 6.8 0M5.2 12.9a10 10 0 0 1 4.4-2.5M18.8 12.9a10 10 0 0 0-8.2-2.8M12 20h.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    arrowLeft: {
      viewBox: '0 0 24 24',
      body: '<path d="M11 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    }
  };

  function icon(name) {
    var entry = ICONS[name];
    if (!entry) return '';
    return '<svg class="icon" viewBox="' + entry.viewBox + '" aria-hidden="true" focusable="false">' + entry.body + '</svg>';
  }

  /* -- copy (all user-facing strings in Persian) ---------------------------- */
  var WELCOME_TITLE = 'سلام! من دستیار هوشمند ملکینو هستم.';
  var WELCOME_BODY =
    'می‌تونم برای پیدا کردن ملک مناسب، جستجوی آگهی‌ها و راهنمایی درباره امکانات ملکینو بهت کمک کنم.';
  var SUGGESTIONS = ['آپارتمان در تهران می‌خوام', 'چطور آگهی ثبت کنم؟', 'ملک‌های مناسب بودجه من', 'راهنمای خرید ملک'];
  var STATUS_READY = 'آماده پاسخگویی';
  var STATUS_BUSY = 'در حال پاسخگویی...';
  var PLACEHOLDER = 'سؤالت رو درباره ملک یا ملکینو بپرس...';
  var NETWORK_ERROR = 'ارتباط با سرور دستیار هوشمند برقرار نشد. لطفاً دوباره تلاش کنید.';
  var GENERIC_ERROR = 'پاسخ دستیار دریافت نشد. لطفاً دوباره تلاش کنید.';
  var DEMO_NOTICE = 'حالت آزمایشی: کلید سرویس هوش مصنوعی روی سرور تنظیم نشده است، برای همین پاسخ‌ها نمونه هستند.';
  var SERVER_MESSAGES = {
    not_configured: 'دستیار هوشمند هنوز راه‌اندازی نشده است. تنظیمات سرویس هوش مصنوعی روی سرور کامل نیست.',
    auth_error: 'دسترسی سرویس هوش مصنوعی تأیید نشد. لطفاً بعداً دوباره تلاش کنید.',
    rate_limited: 'تعداد پیام‌هایت زیاد شده. چند لحظه صبر کن و دوباره بفرست.',
    provider_rate_limit: 'سرویس هوش مصنوعی در حال حاضر شلوغ است. چند لحظه بعد دوباره تلاش کن.',
    timeout: 'پاسخ دستیار بیش از حد طول کشید. لطفاً دوباره تلاش کن.',
    bad_response: 'پاسخ نامعتبر از دستیار دریافت شد. لطفاً دوباره تلاش کن.',
    unavailable: 'سرویس هوش مصنوعی در حال حاضر در دسترس نیست. کمی بعد دوباره تلاش کن.',
    bad_request: 'پیام قابل پردازش نبود. لطفاً کوتاه‌تر یا واضح‌تر بنویس.'
  };

  /* -- configuration -------------------------------------------------------- */
  var scriptEl = document.currentScript;
  var SCRIPT_SRC = scriptEl && scriptEl.src ? scriptEl.src : '';
  var ROOT = (function () {
    var match = SCRIPT_SRC.match(/^(.*?)\/assets\/js\/[^/]+$/);
    if (match) return match[1] + '/';
    return location.origin + '/';
  })();

  function absoluteUrl(path) {
    if (!path) return '';
    if (/^(https?:)?\/\//.test(path) || path.charAt(0) === '/') return path;
    return ROOT + path.replace(/^\.\//, '');
  }

  function configuredBase() {
    var fromHtml = document.documentElement.getAttribute('data-ai-base-url');
    if (fromHtml && fromHtml.trim()) return fromHtml.trim().replace(/\/+$/, '');
    if (typeof window.MELKINO_AI_BASE_URL === 'string' && window.MELKINO_AI_BASE_URL.trim()) {
      return window.MELKINO_AI_BASE_URL.trim().replace(/\/+$/, '');
    }
    return '';
  }

  var CANDIDATE_BASES = (function () {
    var list = [];
    var configured = configuredBase();
    if (configured) {
      list.push(configured);
    } else {
      list.push(ROOT.replace(/\/+$/, ''));
      list.push('http://127.0.0.1:8001');
    }
    return list;
  })();

  var TIMEOUT_MS = 45000;
  var MAX_HISTORY = 8;
  var MAX_MESSAGE_CHARS = 1200;

  /* -- state ---------------------------------------------------------------- */
  var state = {
    open: false,
    busy: false,
    conversationId: '',
    history: [],
    controller: null,
    timer: null,
    lastFailedText: '',
    resolvedBase: CANDIDATE_BASES[0],
    baseResolved: false,
    runId: 0,
    mode: '',
    noticeShown: false
  };

  /* -- DOM helpers ---------------------------------------------------------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function scrollToBottom() {
    if (!els.messages) return;
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  /* -- markup --------------------------------------------------------------- */
  var TEMPLATE = [
    '<div class="chat-widget" data-chat-widget data-open="false">',
    '  <div class="chat-launcher">',
    '    <span class="chat-launcher__tooltip" role="tooltip">دستیار هوشمند ملکینو</span>',
    '    <button class="chat-launcher__btn" type="button" id="chat-launcher" aria-label="دستیار هوشمند ملکینو" aria-expanded="false" aria-controls="chat-window">',
    '      ' + icon('sparkle'),
    '      <span class="chat-launcher__dot" aria-hidden="true"></span>',
    '    </button>',
    '  </div>',
    '  <aside class="chat-window" id="chat-window" role="dialog" aria-modal="false" aria-labelledby="chat-title" hidden>',
    '    <header class="chat-window__header">',
    '      <div class="chat-window__identity">',
    '        <div class="chat-avatar" aria-hidden="true">',
    '          <svg viewBox="0 0 28 28" fill="none" focusable="false">',
    '            <path d="M4 23V11L14 4L24 11V23" stroke="#FAFAF7" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    '            <path d="M10 23V14H18V23" stroke="#B58A54" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    '          </svg>',
    '          <span class="chat-avatar__status"></span>',
    '        </div>',
    '        <div class="chat-window__titles">',
    '          <h2 class="chat-window__title" id="chat-title">دستیار هوشمند ملکینو</h2>',
    '          <p class="chat-window__status" id="chat-status" data-state="idle">' + STATUS_READY + '</p>',
    '        </div>',
    '      </div>',
    '      <div class="chat-window__actions">',
    '        <button class="chat-icon-btn" type="button" id="chat-new" title="گفتگوی جدید" aria-label="شروع گفتگوی جدید">' + icon('plus') + '</button>',
    '        <button class="chat-icon-btn" type="button" id="chat-minimize" title="کوچک‌کردن" aria-label="کوچک کردن پنجره چت">' + icon('minus') + '</button>',
    '        <button class="chat-icon-btn" type="button" id="chat-close" title="بستن" aria-label="بستن پنجره چت">' + icon('close') + '</button>',
    '      </div>',
    '    </header>',
    '    <div class="chat-messages" id="chat-messages" role="log" aria-live="polite" aria-relevant="additions" aria-label="پیام‌های گفتگو"></div>',
    '    <div class="chat-typing" id="chat-typing" hidden>',
    '      <div class="chat-typing__bubble">',
    '        <span class="chat-typing__dot" aria-hidden="true"></span>',
    '        <span class="chat-typing__dot" aria-hidden="true"></span>',
    '        <span class="chat-typing__dot" aria-hidden="true"></span>',
    '        <span class="chat-typing__label">در حال نوشتن...</span>',
    '      </div>',
    '    </div>',
    '    <footer class="chat-composer">',
    '      <form class="chat-form" id="chat-form" novalidate>',
    '        <div class="chat-field">',
    '          <textarea class="chat-input" id="chat-input" rows="1" maxlength="' + MAX_MESSAGE_CHARS + '" placeholder="' + PLACEHOLDER + '" aria-label="پیام شما"></textarea>',
    '        </div>',
    '        <button class="chat-btn chat-btn--stop" type="button" id="chat-stop" aria-label="توقف پاسخ‌گویی" hidden>' + icon('stop') + '</button>',
    '        <button class="chat-btn chat-btn--send" type="submit" id="chat-send" aria-label="ارسال پیام">' + icon('send') + '</button>',
    '      </form>',
    '      <p class="chat-hint">Enter برای ارسال · Shift+Enter برای خط جدید</p>',
    '    </footer>',
    '  </aside>',
    '</div>'
  ].join('\n');

  var els = {};

  function mount() {
    if (document.querySelector('[data-chat-widget]')) return;
    var host = document.createElement('div');
    host.innerHTML = TEMPLATE;
    var widget = host.firstElementChild;
    document.body.appendChild(widget);
    els.widget = widget;
    els.launcher = widget.querySelector('#chat-launcher');
    els.window = widget.querySelector('#chat-window');
    els.messages = widget.querySelector('#chat-messages');
    els.typing = widget.querySelector('#chat-typing');
    els.status = widget.querySelector('#chat-status');
    els.form = widget.querySelector('#chat-form');
    els.input = widget.querySelector('#chat-input');
    els.send = widget.querySelector('#chat-send');
    els.stop = widget.querySelector('#chat-stop');
    els.newChat = widget.querySelector('#chat-new');
    els.minimize = widget.querySelector('#chat-minimize');
    els.close = widget.querySelector('#chat-close');
    bind();
    renderWelcome();
  }

  /* -- rendering ------------------------------------------------------------ */
  function renderWelcome() {
    els.messages.innerHTML = '';
    var block = el('div', 'chat-msg chat-msg--assistant');
    block.setAttribute('data-chat-welcome', 'true');
    var bubble = el('div', 'chat-bubble', WELCOME_TITLE + '\n' + WELCOME_BODY);
    block.appendChild(bubble);
    var chips = el('div', 'chat-chips');
    SUGGESTIONS.forEach(function (text) {
      var chip = el('button', 'chat-chip', text);
      chip.type = 'button';
      chip.setAttribute('data-prompt', text);
      chip.addEventListener('click', function () {
        send(text);
      });
      chips.appendChild(chip);
    });
    block.appendChild(chips);
    els.messages.appendChild(block);
  }

  function addMessage(role, text) {
    var wrap = el('div', 'chat-msg chat-msg--' + role);
    wrap.setAttribute('data-role', role);
    var bubble = el('div', 'chat-bubble', text);
    wrap.appendChild(bubble);
    els.messages.appendChild(wrap);
    scrollToBottom();
    return { wrap: wrap, bubble: bubble };
  }

  function addActions(wrap, text) {
    var row = el('div', 'chat-msg__actions');
    var copy = el('button', 'chat-ghost-btn');
    copy.type = 'button';
    copy.setAttribute('data-copy', 'true');
    copy.innerHTML = icon('copy') + '<span>کپی</span>';
    copy.addEventListener('click', function () {
      copyText(text, copy);
    });
    row.appendChild(copy);
    wrap.appendChild(row);
  }

  function copyText(text, button) {
    var done = function () {
      var label = button.querySelector('span');
      if (label) label.textContent = 'کپی شد';
      button.setAttribute('data-copied', 'true');
      window.setTimeout(function () {
        if (label) label.textContent = 'کپی';
        button.removeAttribute('data-copied');
      }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', 'readonly');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      done();
    } catch (error) {
      /* clipboard unavailable — leave the label unchanged */
    }
  }

  function addSuggestions(list) {
    if (!list || !list.length) return null;
    var wrap = el('div', 'chat-msg chat-msg--assistant');
    wrap.setAttribute('data-suggestions', 'true');
    var chips = el('div', 'chat-chips');
    list.slice(0, 3).forEach(function (text) {
      var chip = el('button', 'chat-chip', text);
      chip.type = 'button';
      chip.addEventListener('click', function () {
        send(text);
      });
      chips.appendChild(chip);
    });
    wrap.appendChild(chips);
    els.messages.appendChild(wrap);
    scrollToBottom();
    return wrap;
  }

  function cardNode(card) {
    var article = el('article', 'chat-card');
    article.setAttribute('data-listing-id', card.id || '');

    var media = el('div', 'chat-card__media');
    if (card.image) {
      var img = document.createElement('img');
      img.src = absoluteUrl(card.image);
      img.alt = card.title || 'تصویر آگهی';
      img.loading = 'lazy';
      img.width = 96;
      img.height = 80;
      media.appendChild(img);
    }
    if (card.transaction) {
      media.appendChild(el('span', 'chat-card__badge', card.transaction));
    }
    article.appendChild(media);

    var body = el('div', 'chat-card__body');
    var link = absoluteUrl(card.url || 'properties/' + (card.id || '') + '/');
    var title = el('h3', 'chat-card__title', card.title || '');
    body.appendChild(title);
    body.appendChild(el('p', 'chat-card__location', card.location || ''));

    var facts = el('ul', 'chat-card__facts');
    [card.area, card.rooms, card.property_type].forEach(function (fact) {
      if (fact) facts.appendChild(el('li', null, fact));
    });
    if (facts.children.length) body.appendChild(facts);

    if (card.price) body.appendChild(el('p', 'chat-card__price', card.price));

    var anchor = document.createElement('a');
    anchor.className = 'chat-card__link';
    anchor.href = link;
    anchor.innerHTML = '<span>مشاهده جزئیات</span>' + icon('arrowLeft');
    body.appendChild(anchor);
    article.appendChild(body);
    return article;
  }

  function addCards(cards, total, searchUrl) {
    if (!cards || !cards.length) return;
    var wrap = el('div', 'chat-msg chat-msg--assistant');
    wrap.setAttribute('data-cards', 'true');
    var grid = el('div', 'chat-cards');
    cards.forEach(function (card) {
      grid.appendChild(cardNode(card));
    });
    wrap.appendChild(grid);
    if (typeof total === 'number' && total > cards.length && searchUrl) {
      var more = el('p', 'chat-more');
      var anchor = document.createElement('a');
      anchor.href = absoluteUrl(searchUrl);
      anchor.textContent = 'مشاهده همه ' + total.toLocaleString('fa-IR') + ' آگهی در صفحه جستجو';
      more.appendChild(anchor);
      wrap.appendChild(more);
    }
    els.messages.appendChild(wrap);
    scrollToBottom();
  }

  function addError(text, retryText) {
    var wrap = el('div', 'chat-msg chat-msg--assistant chat-msg--error');
    wrap.setAttribute('data-error', 'true');
    wrap.appendChild(el('div', 'chat-bubble', text));
    var actions = el('div', 'chat-msg__actions');
    var retry = el('button', 'chat-ghost-btn chat-ghost-btn--retry');
    retry.type = 'button';
    retry.innerHTML = icon('retry') + '<span>تلاش مجدد</span>';
    retry.addEventListener('click', function () {
      var target = retryText || state.lastFailedText;
      if (target) send(target);
    });
    actions.appendChild(retry);
    wrap.appendChild(actions);
    els.messages.appendChild(wrap);
    scrollToBottom();
    return wrap;
  }

  /* -- open / close --------------------------------------------------------- */
  function maybeShowNotice() {
    if (state.noticeShown) return;
    if (state.mode === 'live') return;
    state.noticeShown = true;
    var wrap = el('div', 'chat-msg chat-msg--notice');
    wrap.setAttribute('data-notice', 'true');
    wrap.appendChild(el('div', 'chat-bubble', DEMO_NOTICE));
    els.messages.appendChild(wrap);
    scrollToBottom();
  }

  function open() {
    if (state.open) return;
    state.open = true;
    resolveBase().then(maybeShowNotice, function () {});
    els.widget.setAttribute('data-open', 'true');
    els.window.hidden = false;
    els.launcher.setAttribute('aria-expanded', 'true');
    els.input.focus();
    scrollToBottom();
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    els.widget.setAttribute('data-open', 'false');
    els.window.hidden = true;
    els.launcher.setAttribute('aria-expanded', 'false');
    els.launcher.focus();
  }

  function toggle() {
    if (state.open) close();
    else open();
  }

  function reset() {
    if (state.busy) stopGeneration();
    state.conversationId = '';
    state.history = [];
    state.lastFailedText = '';
    renderWelcome();
  }

  function setBusy(busy) {
    state.busy = busy;
    els.typing.hidden = !busy;
    els.stop.hidden = !busy;
    els.send.disabled = busy;
    els.input.disabled = busy;
    els.status.setAttribute('data-state', busy ? 'busy' : 'idle');
    els.status.textContent = busy ? STATUS_BUSY : STATUS_READY;
    if (busy) scrollToBottom();
  }

  function stopGeneration() {
    state.runId += 1; // any in-flight request becomes stale and is ignored
    if (state.controller) {
      try {
        state.controller.abort();
      } catch (error) {
        /* already aborted */
      }
      state.controller = null;
    }
    if (state.timer) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
    setBusy(false);
  }

  /* -- API ------------------------------------------------------------------ */
  function resolveBase() {
    if (state.baseResolved) return Promise.resolve(state.resolvedBase);
    if (configuredBase()) {
      state.resolvedBase = configuredBase();
      state.baseResolved = true;
      return Promise.resolve(state.resolvedBase);
    }
    var index = 0;
    function attempt() {
      if (index >= CANDIDATE_BASES.length) {
        state.baseResolved = true;
        return Promise.resolve(CANDIDATE_BASES[0]);
      }
      var base = CANDIDATE_BASES[index];
      index += 1;
      var controller = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = controller ? window.setTimeout(function () { controller.abort(); }, 2500) : null;
      return fetch(base + '/api/health', { method: 'GET', signal: controller ? controller.signal : undefined })
        .then(function (response) {
          if (!response.ok) throw new Error('bad status');
          return response.json();
        })
        .then(function (body) {
          if (!body || typeof body.status !== 'string') throw new Error('not the melkino api');
          state.mode = body.mode || '';
          state.resolvedBase = base;
          state.baseResolved = true;
          return base;
        })
        .catch(function () {
          return attempt();
        })
        .then(function (value) {
          if (timer) window.clearTimeout(timer);
          return value;
        }, function (error) {
          if (timer) window.clearTimeout(timer);
          throw error;
        });
    }
    return attempt();
  }

  function requestChat(text, runId) {
    return resolveBase().then(function (base) {
      if (runId !== state.runId) throw cancelled();
      var controller = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = null;
      if (controller) {
        timer = window.setTimeout(function () {
          controller.abort();
        }, TIMEOUT_MS);
        state.controller = controller;
        state.timer = timer;
      }
      var payload = {
        message: text,
        history: state.history.slice(-MAX_HISTORY).map(function (item) {
          return { role: item.role, content: item.content };
        })
      };
      if (state.conversationId) payload.conversation_id = state.conversationId;
      return fetch(base + '/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      })
        .then(function (response) {
          return response
            .json()
            .catch(function () {
              return {};
            })
            .then(function (body) {
              if (!response.ok) {
                var info = (body && body.error) || {};
                var error = new Error(info.code || 'http_' + response.status);
                error.code = info.code || 'http_' + response.status;
                error.status = response.status;
                error.serverMessage = info.message || '';
                error.retryAfter = response.headers && response.headers.get ? response.headers.get('Retry-After') : '';
                throw error;
              }
              if (runId !== state.runId) throw cancelled();
              return body || {};
            });
        }, function (networkError) {
          var aborted = networkError && networkError.name === 'AbortError';
          if (aborted && runId !== state.runId) throw cancelled();
          var error = new Error(aborted ? 'timeout' : 'network');
          error.code = aborted ? 'timeout' : 'network';
          throw error;
        })
        .then(function (body) {
          clearRun(runId);
          return body;
        }, function (error) {
          clearRun(runId);
          throw error;
        });
    });
  }

  function clearRun(runId) {
    if (runId !== state.runId) return;
    if (state.timer) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
    state.controller = null;
  }

  function cancelled() {
    var error = new Error('cancelled');
    error.code = 'cancelled';
    return error;
  }

  function send(text) {
    var message = String(text || '').trim();
    if (!message || state.busy) return;
    if (message.length > MAX_MESSAGE_CHARS) message = message.slice(0, MAX_MESSAGE_CHARS);
    if (!state.open) open();

    state.runId += 1;
    var runId = state.runId;
    els.input.value = '';
    autoGrow(els.input);

    addMessage('user', message);
    setBusy(true);

    var attempt = function (retried) {
      requestChat(message, runId).then(
        function (body) {
          if (runId !== state.runId) return;
          setBusy(false);
          if (body.conversation_id) state.conversationId = body.conversation_id;
          state.history.push({ role: 'user', content: message });
          if (body.reply) {
            var node = addMessage('assistant', body.reply);
            addActions(node.wrap, body.reply);
            state.history.push({ role: 'assistant', content: body.reply });
          }
          if (body.search && body.search.results && body.search.results.length) {
            addCards(body.search.results, body.search.total, body.search.search_url);
          }
          if (body.property) addCards([body.property], 1, '');
          if (body.suggestions && body.suggestions.length) addSuggestions(body.suggestions);
          els.input.focus();
        },
        function (error) {
          if (runId !== state.runId) return;
          var code = error.code || '';
          if (code === 'cancelled') {
            setBusy(false);
            return;
          }
          var transient = code === 'network' || code === 'timeout' || code === 'unavailable' || code === 'bad_response';
          if (transient && !retried) {
            // one single retry for transient failures — never an infinite loop
            window.setTimeout(function () {
              if (runId !== state.runId) return;
              attempt(true);
            }, 800);
            return;
          }
          setBusy(false);
          state.lastFailedText = message;
          var shown = SERVER_MESSAGES[code] || error.serverMessage || (code === 'network' ? NETWORK_ERROR : GENERIC_ERROR);
          if (code === 'rate_limited' && error.retryAfter) {
            shown += ' (حدود ' + error.retryAfter + ' ثانیه)';
          }
          addError(shown, message);
          els.input.focus();
        }
      );
    };
    attempt(false);
  }

  function autoGrow(input) {
    input.style.height = 'auto';
    var next = Math.min(input.scrollHeight || 0, 112);
    input.style.height = next ? next + 'px' : '';
  }

  /* -- events --------------------------------------------------------------- */
  function bind() {
    els.launcher.addEventListener('click', toggle);
    els.minimize.addEventListener('click', close);
    els.close.addEventListener('click', close);
    els.newChat.addEventListener('click', reset);

    els.form.addEventListener('submit', function (event) {
      event.preventDefault();
      send(els.input.value);
    });

    els.input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        send(els.input.value);
      }
    });

    els.input.addEventListener('input', function () {
      autoGrow(els.input);
    });

    els.stop.addEventListener('click', stopGeneration);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state.open) close();
    });
  }

  /* -- public hooks (used by the automated tests, harmless in production) ---- */
  function boot() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mount);
    } else {
      mount();
    }
  }

  window.MelkinoChat = {
    open: open,
    close: close,
    toggle: toggle,
    send: send,
    reset: reset,
    state: state,
    elements: function () {
      return els;
    },
    root: ROOT
  };

  boot();
})();