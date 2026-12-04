/* UI interactions: copy, mobile drawer, persistent checklist. */
(function (KD) {
  'use strict';

  var CHECKLIST_KEY = 'kd.checklist.v1';

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* Ignore unavailable storage (private mode / file restrictions). */
    }
  }

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return fallbackCopy(text);
        },
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function flashButton(button) {
    var label = button.querySelector('span:last-child');
    var previous = label ? label.textContent : '';
    button.classList.add('is-copied');
    if (label) label.textContent = 'کپی شد';
    window.setTimeout(function () {
      button.classList.remove('is-copied');
      if (label) label.textContent = previous || 'کپی';
    }, 1600);
  }

  function initCopy() {
    document.addEventListener('click', function (event) {
      var textButton = event.target.closest('.js-copy-text');
      if (textButton) {
        copyText(textButton.dataset.copy || '').then(function () {
          flashButton(textButton);
        });
        return;
      }

      var codeButton = event.target.closest('.js-copy-code');
      if (codeButton) {
        var shell = codeButton.closest('.code-shell');
        var code = shell ? shell.querySelector('pre code') : null;
        if (!code) return;
        copyText(code.textContent).then(function () {
          flashButton(codeButton);
        });
      }
    });
  }

  function initMenu() {
    var toggle = document.getElementById('menu-toggle');
    var sidebar = document.getElementById('sidebar');
    var overlay = document.getElementById('mobile-overlay');
    if (!toggle || !sidebar || !overlay) return;

    var iconHost = toggle.querySelector('[data-menu-icon]');
    if (iconHost) iconHost.innerHTML = KD.icons.menu;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'بستن فهرست مستندات' : 'باز کردن فهرست مستندات');
      if (iconHost) iconHost.innerHTML = open ? KD.icons.close : KD.icons.menu;
      sidebar.classList.toggle('translate-x-full', !open);
      overlay.classList.toggle('hidden', !open);
      document.body.classList.toggle('overflow-hidden', open);
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    overlay.addEventListener('click', function () {
      setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
      }
    });

    KD.onNavigate = function () {
      if (window.innerWidth < 1024) setOpen(false);
    };

    KD.closeMenu = function () {
      setOpen(false);
    };
  }

  function readChecklist() {
    var raw = storageGet(CHECKLIST_KEY);
    if (!raw) return {};
    try {
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function saveChecklist(state) {
    storageSet(CHECKLIST_KEY, JSON.stringify(state));
  }

  function updateChecklistProgress() {
    var boxes = Array.prototype.slice.call(document.querySelectorAll('[data-check]'));
    if (!boxes.length) return;
    var checked = boxes.filter(function (box) {
      return box.checked;
    }).length;

    var label = document.getElementById('check-progress');
    if (label) {
      label.textContent =
        checked.toLocaleString('fa-IR') + ' از ' + boxes.length.toLocaleString('fa-IR') + ' مورد';
    }

    var bar = document.getElementById('check-bar');
    if (bar) bar.style.width = boxes.length ? (checked / boxes.length) * 100 + '%' : '0%';

    var done = document.getElementById('check-done');
    if (done) done.classList.toggle('hidden', checked !== boxes.length);
  }

  function initChecklist() {
    var state = readChecklist();
    document.querySelectorAll('[data-check]').forEach(function (box) {
      box.checked = Boolean(state[box.dataset.check]);
    });
    updateChecklistProgress();
  }

  function initChecklistEvents() {
    document.addEventListener('click', function (event) {
      var label = event.target.closest('.check-item');
      if (!label) return;
      if (event.target.matches('input[data-check]')) return;
      var box = label.querySelector('input[data-check]');
      if (!box) return;
      event.preventDefault();
      box.checked = !box.checked;
      box.dispatchEvent(new Event('change', { bubbles: true }));
    });

    document.addEventListener('change', function (event) {
      var box = event.target.closest('[data-check]');
      if (!box) return;
      var state = readChecklist();
      state[box.dataset.check] = box.checked;
      saveChecklist(state);
      updateChecklistProgress();
    });
  }

  function init() {
    KD.initNavigation();
    KD.initSearch();
    initCopy();
    initMenu();
    initChecklistEvents();

    KD.afterRender = function () {
      initChecklist();
    };
    initChecklist();

    var year = document.getElementById('doc-year');
    if (year) year.textContent = String(new Date().getFullYear());

    var searchIcon = document.querySelector('[data-search-icon]');
    if (searchIcon) searchIcon.innerHTML = KD.icons.search;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.KD);
