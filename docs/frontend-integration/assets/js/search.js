/* Client-side full-text search across all documentation pages. */
(function (KD) {
  'use strict';

  var index = [];
  var input = null;
  var resultsHost = null;
  var root = null;
  var activeIndex = -1;
  var currentResults = [];
  var MAX_RESULTS = 12;

  function normalize(value) {
    return String(value || '')
      .replace(/\u064A/g, 'ی')
      .replace(/\u0649/g, 'ی')
      .replace(/\u0643/g, 'ک')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, ' ')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function countOccurrences(haystack, needle) {
    var count = 0;
    var at = 0;
    while ((at = haystack.indexOf(needle, at)) !== -1) {
      count += 1;
      at += needle.length;
    }
    return count;
  }

  function buildIndex() {
    index = [];

    KD.order.forEach(function (pageId, pageOrder) {
      var page = KD.pages[pageId];
      if (!page) return;

      var host = document.createElement('div');
      host.innerHTML = page.html;

      var headings = Array.prototype.slice.call(
        host.querySelectorAll('h2[id], h3[id]'),
      );

      if (!headings.length) {
        index.push({
          pageId: pageId,
          pageTitle: page.title,
          pageOrder: pageOrder,
          anchor: '',
          heading: page.title,
          text: host.textContent.replace(/\s+/g, ' ').trim().slice(0, 12000),
        });
        return;
      }

      headings.forEach(function (heading) {
        var chunks = [heading.textContent];
        var node = heading.nextElementSibling;
        while (node && !(node.matches && node.matches('h2[id], h3[id]'))) {
          chunks.push(node.textContent || '');
          node = node.nextElementSibling;
        }

        index.push({
          pageId: pageId,
          pageTitle: page.title,
          pageOrder: pageOrder,
          anchor: heading.id,
          heading: heading.textContent.replace(/\s+/g, ' ').trim(),
          text: chunks.join(' ').replace(/\s+/g, ' ').trim().slice(0, 12000),
        });
      });
    });

    index.forEach(function (entry) {
      entry.normHeading = normalize(entry.heading);
      entry.normText = normalize(entry.text);
      entry.normPage = normalize(entry.pageTitle);
    });
  }

  function snippetFor(entry, terms) {
    var text = entry.text;
    var lower = text.toLowerCase();
    var at = -1;

    for (var i = 0; i < terms.length; i += 1) {
      var found = lower.indexOf(terms[i]);
      if (found !== -1) {
        at = found;
        break;
      }
    }

    if (at === -1) {
      return text.slice(0, 150) + (text.length > 150 ? '…' : '');
    }

    var start = Math.max(0, at - 55);
    var end = Math.min(text.length, at + 110);
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  }

  function markTerms(snippet, terms) {
    var safe = KD.esc(snippet);
    terms.forEach(function (term) {
      if (!term) return;
      safe = safe.replace(new RegExp('(' + escapeRegExp(KD.esc(term)) + ')', 'gi'), '<mark>$1</mark>');
    });
    return safe;
  }

  function search(query) {
    var normalizedQuery = normalize(query);
    if (normalizedQuery.length < 2) return [];

    var terms = normalizedQuery.split(' ').filter(Boolean);
    var hits = [];

    index.forEach(function (entry) {
      var haystack = entry.normHeading + ' ' + entry.normText + ' ' + entry.normPage;
      var matchesAll = terms.every(function (term) {
        return haystack.indexOf(term) !== -1;
      });
      if (!matchesAll) return;

      var score = entry.normPage.indexOf(normalizedQuery) !== -1 ? 10 : 0;
      terms.forEach(function (term) {
        if (entry.normHeading.indexOf(term) !== -1) score += 9;
        if (entry.normPage.indexOf(term) !== -1) score += 3;
        score += Math.min(6, countOccurrences(entry.normText, term));
      });

      hits.push({
        entry: entry,
        score: score,
        snippet: snippetFor(entry, terms),
      });
    });

    hits.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.entry.pageOrder !== b.entry.pageOrder) {
        return a.entry.pageOrder - b.entry.pageOrder;
      }
      return a.entry.heading.length - b.entry.heading.length;
    });

    return hits.slice(0, MAX_RESULTS);
  }

  function close() {
    if (!resultsHost) return;
    resultsHost.classList.add('hidden');
    resultsHost.innerHTML = '';
    activeIndex = -1;
    currentResults = [];
    input.setAttribute('aria-expanded', 'false');
  }

  function setActive(indexValue) {
    var items = resultsHost.querySelectorAll('.search-hit');
    if (!items.length) return;
    activeIndex = (indexValue + items.length) % items.length;
    items.forEach(function (item, itemIndex) {
      item.classList.toggle('is-active', itemIndex === activeIndex);
      if (itemIndex === activeIndex) item.scrollIntoView({ block: 'nearest' });
    });
  }

  function openResult(button) {
    if (!button) return;
    var pageId = button.dataset.page;
    var anchor = button.dataset.anchor || '';
    close();
    input.value = '';
    input.blur();

    var hash = '#/' + pageId + (anchor ? '@' + anchor : '');
    if (window.location.hash === hash) {
      KD.showPage(pageId, anchor);
    } else {
      window.location.hash = hash;
    }
  }

  function renderResults(query) {
    var terms = normalize(query).split(' ').filter(Boolean);
    var hits = search(query);
    currentResults = hits;
    activeIndex = -1;
    resultsHost.innerHTML = '';
    input.setAttribute('aria-expanded', 'true');

    if (!hits.length) {
      resultsHost.innerHTML =
        '<div class="px-4 py-6 text-center text-[12.5px] text-slate-500">' +
        'نتیجه‌ای برای «' +
        KD.esc(query) +
        '» یافت نشد. املای عبارت یا نام فیلد را بررسی کنید.' +
        '</div>';
      resultsHost.classList.remove('hidden');
      return;
    }

    var rows = hits
      .map(function (hit, hitIndex) {
        return (
          '<button type="button" class="search-hit" role="option" aria-selected="false" data-index="' +
          hitIndex +
          '" data-page="' +
          KD.esc(hit.entry.pageId) +
          '" data-anchor="' +
          KD.esc(hit.entry.anchor) +
          '">' +
          '<span class="flex items-start justify-between gap-3">' +
          '<span class="text-[13px] font-bold leading-6 text-slate-800">' +
          KD.esc(hit.entry.heading) +
          '</span>' +
          '<span class="shrink-0 text-[10px] leading-6 text-slate-400">' +
          KD.esc(hit.entry.pageTitle) +
          '</span>' +
          '</span>' +
          '<span class="mt-0.5 block text-[11.5px] font-normal leading-6 text-slate-500">' +
          markTerms(hit.snippet, terms) +
          '</span>' +
          '</button>'
        );
      })
      .join('');

    resultsHost.innerHTML =
      rows +
      '<div class="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-3 py-2 text-[10px] text-slate-400">' +
      '<span>' +
      hits.length +
      ' نتیجه</span>' +
      '<span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> برای انتخاب · <kbd class="kbd">Enter</kbd> برای رفتن</span>' +
      '</div>';
    resultsHost.classList.remove('hidden');
  }

  function initSearch() {
    input = document.getElementById('doc-search');
    resultsHost = document.getElementById('search-results');
    root = document.getElementById('search-root');
    if (!input || !resultsHost || !root) return;

    buildIndex();

    var debounceTimer = null;
    input.addEventListener('input', function () {
      var value = input.value;
      window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(function () {
        if (value.trim().length < 2) {
          close();
          return;
        }
        renderResults(value);
      }, 120);
    });

    input.addEventListener('focus', function () {
      if (input.value.trim().length >= 2) renderResults(input.value);
    });

    input.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        close();
        input.blur();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (resultsHost.classList.contains('hidden')) {
          renderResults(input.value);
        }
        setActive(activeIndex + 1);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive(activeIndex - 1);
        return;
      }
      if (event.key === 'Enter') {
        var items = resultsHost.querySelectorAll('.search-hit');
        if (!items.length) return;
        event.preventDefault();
        openResult(items[activeIndex === -1 ? 0 : activeIndex]);
      }
    });

    resultsHost.addEventListener('click', function (event) {
      var button = event.target.closest('.search-hit');
      if (button) openResult(button);
    });

    resultsHost.addEventListener('mouseover', function (event) {
      var button = event.target.closest('.search-hit');
      if (!button) return;
      var items = Array.prototype.slice.call(resultsHost.querySelectorAll('.search-hit'));
      activeIndex = items.indexOf(button);
      items.forEach(function (item, index) {
        item.classList.toggle('is-active', index === activeIndex);
      });
    });

    document.addEventListener('click', function (event) {
      if (!root.contains(event.target)) close();
    });

    document.addEventListener('keydown', function (event) {
      var tag = (event.target && event.target.tagName) || '';
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        input.focus();
        input.select();
        return;
      }

      if (event.key === '/' && !typing) {
        event.preventDefault();
        input.focus();
        input.select();
        return;
      }

      if (event.key === 'Escape') close();
    });

    KD.search = search;
  }

  KD.initSearch = initSearch;
})(window.KD);
