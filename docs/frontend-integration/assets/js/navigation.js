/* Sidebar navigation, hash routing, table of contents. */
(function (KD) {
  'use strict';

  var NAV = [
    {
      id: 'start',
      title: 'شروع',
      items: [
        { id: 'overview', label: 'معرفی پروژه' },
        { id: 'getting-started', label: 'شروع سریع' },
        { id: 'docker', label: 'راه‌اندازی با Docker' },
        { id: 'database', label: 'دیتابیس و Migration' },
        { id: 'conventions', label: 'قراردادهای API' },
      ],
    },
    {
      id: 'api',
      title: 'مرجع API',
      items: [
        { id: 'api-system', label: 'Health و System' },
        { id: 'api-material-categories', label: 'دسته‌بندی مواد' },
        { id: 'api-materials', label: 'مواد اولیه' },
        { id: 'api-batches', label: 'بچ‌های مواد' },
        { id: 'api-analyses', label: 'آنالیزهای شیمیایی' },
        { id: 'api-inventory', label: 'موجودی انبار' },
        { id: 'api-elements', label: 'عناصر شیمیایی' },
        { id: 'api-grades', label: 'گریدها' },
        { id: 'api-grade-limits', label: 'محدوده عناصر گرید' },
        { id: 'api-furnaces', label: 'کوره‌ها' },
        { id: 'api-parameters', label: 'پارامترهای محاسبه' },
      ],
    },
    {
      id: 'guides',
      title: 'راهنمای پیاده‌سازی',
      items: [
        { id: 'operations', label: 'عملیات ذوب و دسترسی' },
        { id: 'alignment', label: 'تطبیق با سند ذوب‌یار' },
        { id: 'roadmap', label: 'نقشه راه Frontend' },
        { id: 'errors', label: 'مدیریت خطا' },
      ],
    },
  ];

  var FLAT = [];
  NAV.forEach(function (group) {
    group.items.forEach(function (item) {
      FLAT.push({ id: item.id, label: item.label, group: group.title });
    });
  });

  KD.nav = NAV;
  KD.flatNav = FLAT;

  var GROUPS_KEY = 'kd.nav.groups.v1';
  var content = null;
  var tocLinks = null;
  var tocHeadings = [];
  var scrollFrame = null;

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* Storage can be unavailable on file:// in some browsers; navigation still works. */
    }
  }

  function readGroupState() {
    var raw = safeStorageGet(GROUPS_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function saveGroupState() {
    var state = {};
    document.querySelectorAll('#sidebar-nav details[data-group]').forEach(function (details) {
      state[details.dataset.group] = details.open;
    });
    safeStorageSet(GROUPS_KEY, JSON.stringify(state));
  }

  function renderSidebar() {
    var host = document.getElementById('sidebar-nav');
    if (!host) return;

    host.innerHTML = NAV.map(function (group) {
      var links = group.items
        .map(function (item) {
          return (
            '<a class="nav-link" data-page="' +
            KD.esc(item.id) +
            '" href="#/' +
            KD.esc(item.id) +
            '">' +
            '<span class="dot" aria-hidden="true"></span>' +
            '<span>' +
            KD.esc(item.label) +
            '</span>' +
            '</a>'
          );
        })
        .join('');

      return (
        '<details class="nav-group" data-group="' +
        KD.esc(group.id) +
        '" open>' +
        '<summary>' +
        '<span>' +
        KD.esc(group.title) +
        '</span>' +
        KD.icons.chevron +
        '</summary>' +
        '<div class="mt-0.5 space-y-0.5 pr-1">' +
        links +
        '</div>' +
        '</details>'
      );
    }).join('');

    var saved = readGroupState();
    if (saved) {
      host.querySelectorAll('details[data-group]').forEach(function (details) {
        if (typeof saved[details.dataset.group] === 'boolean') {
          details.open = saved[details.dataset.group];
        }
        details.addEventListener('toggle', saveGroupState);
      });
    } else {
      host.querySelectorAll('details[data-group]').forEach(function (details) {
        details.addEventListener('toggle', saveGroupState);
      });
    }
  }

  function parseRoute() {
    var raw = window.location.hash.replace(/^#\/?/, '');
    if (!raw) return { page: 'overview', section: '' };
    var parts = raw.split('@');
    return {
      page: decodeURIComponent(parts[0] || 'overview'),
      section: parts[1] ? decodeURIComponent(parts[1]) : '',
    };
  }

  function setActiveNav(pageId) {
    document.querySelectorAll('#sidebar-nav .nav-link').forEach(function (link) {
      var active = link.dataset.page === pageId;
      link.classList.toggle('active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
        var details = link.closest('details');
        if (details) details.open = true;
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function buildToc(pageId) {
    var toc = document.getElementById('toc');
    var host = document.getElementById('toc-links');
    if (!toc || !host) return;

    var body = document.getElementById('page-body');
    if (!body) {
      toc.classList.add('toc-off');
      return;
    }

    var headings = Array.prototype.slice.call(
      body.querySelectorAll('h2[id], h3[id]'),
    );

    tocHeadings = headings;

    if (headings.length < 2) {
      toc.classList.add('toc-off');
      host.innerHTML = '';
      return;
    }

    toc.classList.remove('toc-off');
    host.innerHTML = headings
      .map(function (heading) {
        var level = heading.tagName === 'H2' ? 2 : 3;
        return (
          '<a class="toc-link' +
          (level === 3 ? ' is-sub' : '') +
          '" href="#/' +
          KD.esc(pageId) +
          '@' +
          KD.esc(heading.id) +
          '" data-toc-id="' +
          KD.esc(heading.id) +
          '">' +
          KD.esc(heading.textContent.trim()) +
          '</a>'
        );
      })
      .join('');

    tocLinks = host.querySelectorAll('.toc-link');
    tocLinks.forEach(function (link) {
      link.addEventListener('click', function (event) {
        if (window.location.hash !== link.getAttribute('href')) return;
        event.preventDefault();
        var raw = link.getAttribute('href').slice(2).split('@');
        showPage(decodeURIComponent(raw[0]), raw[1] ? decodeURIComponent(raw[1]) : '');
      });
    });
    updateTocActive();
  }

  function setActiveToc(id) {
    if (!tocLinks) return;
    tocLinks.forEach(function (link) {
      link.classList.toggle('active', link.dataset.tocId === id);
    });
  }

  function updateTocActive() {
    if (!tocHeadings.length) return;
    var current = tocHeadings[0];
    for (var i = 0; i < tocHeadings.length; i += 1) {
      if (tocHeadings[i].getBoundingClientRect().top <= 130) current = tocHeadings[i];
    }
    if (current) setActiveToc(current.id);
  }

  function onScroll() {
    if (scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(function () {
      scrollFrame = null;
      updateTocActive();
    });
  }

  function renderPager(pageId) {
    var index = FLAT.findIndex(function (item) {
      return item.id === pageId;
    });
    if (index === -1) return '';

    var prev = index > 0 ? FLAT[index - 1] : null;
    var next = index < FLAT.length - 1 ? FLAT[index + 1] : null;

    function card(item, direction) {
      if (!item) return '<span class="hidden sm:block"></span>';
      var isNext = direction === 'next';
      return (
        '<a href="#/' +
        KD.esc(item.id) +
        '" class="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition hover:border-brand-300 hover:bg-brand-50/40">' +
        '<span class="min-w-0">' +
        '<span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">' +
        (isNext ? 'بعدی' : 'قبلی') +
        '</span>' +
        '<span class="mt-0.5 block truncate font-bold text-slate-700 group-hover:text-brand-800">' +
        KD.esc(item.label) +
        '</span>' +
        '</span>' +
        '<span class="text-slate-400 group-hover:text-brand-700">' +
        (isNext ? KD.icons.arrowLeft : KD.icons.arrowRight) +
        '</span>' +
        '</a>'
      );
    }

    return (
      '<nav class="mt-12 grid gap-3 border-t border-slate-200 pt-6 sm:grid-cols-2" aria-label="صفحه قبل و بعد">' +
      card(next, 'next') +
      card(prev, 'prev') +
      '</nav>'
    );
  }

  function showNotFound(pageId) {
    if (!content) return;
    content.innerHTML =
      '<div class="py-16 text-center">' +
      '<p class="text-6xl font-black text-slate-200">۴۰۴</p>' +
      '<h1 class="mt-4 text-2xl font-bold text-slate-900">صفحه پیدا نشد</h1>' +
      '<p class="mt-2 text-sm text-slate-500">مسیر «' +
      KD.esc(pageId) +
      '» در این مستند وجود ندارد.</p>' +
      '<a href="#/overview" class="mt-6 inline-flex rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800">بازگشت به معرفی پروژه</a>' +
      '</div>';
    document.title = 'صفحه پیدا نشد | مستندات Kureban';
    var toc = document.getElementById('toc');
    if (toc) toc.classList.add('toc-off');
    setActiveNav('');
  }

  function showPage(pageId, section) {
    if (!content) return;
    var page = KD.pages[pageId];

    if (!page) {
      showNotFound(pageId);
      return;
    }

    var meta = FLAT.find(function (item) {
      return item.id === pageId;
    });

    content.innerHTML =
      '<div class="page-enter">' +
      '<nav class="mb-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400" aria-label="مسیر صفحه">' +
      '<a href="#/overview" class="hover:text-brand-700">مستندات</a>' +
      '<span aria-hidden="true">/</span>' +
      '<span>' +
      KD.esc(meta ? meta.group : page.group || '') +
      '</span>' +
      '<span aria-hidden="true">/</span>' +
      '<span class="text-slate-600">' +
      KD.esc(page.title) +
      '</span>' +
      '</nav>' +
      '<header class="mb-8 border-b border-slate-200 pb-6">' +
      (page.eyebrow
        ? '<span class="chip">' + KD.esc(page.eyebrow) + '</span>'
        : '') +
      '<h1 class="mt-3 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">' +
      KD.esc(page.title) +
      '</h1>' +
      (page.summary
        ? '<p class="mt-3 max-w-3xl text-sm leading-7 text-slate-600 sm:text-[15px]">' +
          page.summary +
          '</p>'
        : '') +
      '</header>' +
      '<div class="doc-prose" id="page-body">' +
      page.html +
      '</div>' +
      renderPager(pageId) +
      '</div>';

    document.title = page.title + ' | مستندات Kureban';
    setActiveNav(pageId);
    buildToc(pageId);

    if (KD.afterRender) KD.afterRender(pageId);
    if (KD.onNavigate) KD.onNavigate();

    if (section) {
      var target = document.getElementById(section);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        target.classList.add('flash');
        window.setTimeout(function () {
          target.classList.remove('flash');
        }, 1900);
        return;
      }
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleRoute() {
    var route = parseRoute();
    showPage(route.page, route.section);
  }

  function initNavigation() {
    content = document.getElementById('content');
    renderSidebar();
    window.addEventListener('hashchange', handleRoute);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateTocActive);

    if (!window.location.hash) {
      try {
        window.history.replaceState(null, '', '#/overview');
      } catch (error) {
        window.location.hash = '#/overview';
      }
    }

    handleRoute();
  }

  KD.initNavigation = initNavigation;
  KD.showPage = showPage;
  KD.parseRoute = parseRoute;
})(window.KD);
