/* Kureban frontend-integration docs — shared rendering helpers (vanilla JS). */
window.KD = window.KD || { pages: {}, order: [] };

(function (KD) {
  'use strict';

  var ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ESCAPE_MAP[ch];
    });
  }

  KD.esc = esc;

  KD.icons = {
    copy:
      '<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    check:
      '<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>',
    search:
      '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    menu:
      '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close:
      '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    chevron:
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clip-rule="evenodd"/></svg>',
    arrowLeft:
      '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
    arrowRight:
      '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    info:
      '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    warn:
      '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5M12 17h.01"/></svg>',
    danger:
      '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/></svg>',
    success:
      '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
  };

  KD.methodClass = {
    GET: 'method-get',
    POST: 'method-post',
    PATCH: 'method-patch',
    DELETE: 'method-delete',
  };

  KD.method = function (method) {
    var m = String(method || '').toUpperCase();
    return '<span class="method ' + (KD.methodClass[m] || '') + '">' + esc(m) + '</span>';
  };

  KD.json = function (value) {
    return JSON.stringify(value, null, 2);
  };

  /* ---------------- Syntax highlighting ---------------- */

  function highlightJson(source) {
    var token = /("(?:\\.|[^"\\])*")(\s*:)?|(\btrue\b|\bfalse\b|\bnull\b)|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g;
    var out = '';
    var last = 0;
    var match;

    while ((match = token.exec(source)) !== null) {
      out += esc(source.slice(last, match.index));
      if (match[1] !== undefined) {
        if (match[2] !== undefined) {
          out +=
            '<span class="tok-key">' +
            esc(match[1]) +
            '</span><span class="tok-punc">' +
            esc(match[2]) +
            '</span>';
        } else {
          out += '<span class="tok-str">' + esc(match[1]) + '</span>';
        }
      } else if (match[3] !== undefined) {
        out += '<span class="tok-bool">' + esc(match[3]) + '</span>';
      } else {
        out += '<span class="tok-num">' + esc(match[4]) + '</span>';
      }
      last = token.lastIndex;
    }

    out += esc(source.slice(last));
    return out;
  }

  function highlightHttp(source) {
    var lines = source.split('\n');
    return lines
      .map(function (line) {
        var request = line.match(/^(GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)\s+(.+)$/);
        if (request) {
          return (
            '<span class="tok-method">' +
            esc(request[1]) +
            '</span> <span class="tok-url">' +
            esc(request[2]) +
            '</span>'
          );
        }
        if (/^\s*#/.test(line)) {
          return '<span class="tok-comment">' + esc(line) + '</span>';
        }
        var header = line.match(/^([A-Za-z-]+):\s*(.*)$/);
        if (header) {
          return '<span class="tok-key">' + esc(header[1]) + '</span>: ' + esc(header[2]);
        }
        return esc(line);
      })
      .join('\n');
  }

  KD.highlight = {
    json: highlightJson,
    http: highlightHttp,
  };

  /* ---------------- Code block ---------------- */

  KD.codeBlock = function (options) {
    var opts = options || {};
    var lang = (opts.lang || 'json').toLowerCase();
    var raw = typeof opts.code === 'string' ? opts.code : KD.json(opts.code);
    var label = opts.label || (lang === 'json' ? 'JSON' : lang.toUpperCase());
    if (label.indexOf('نمونه') === 0) label += ' · Example';
    var highlighted =
      lang === 'json' ? highlightJson(raw) : lang === 'http' ? highlightHttp(raw) : esc(raw);

    return (
      '<div class="code-shell">' +
      '<div class="code-head">' +
      '<span class="code-label">' +
      esc(label) +
      '</span>' +
      '<button type="button" class="copy-btn js-copy-code" aria-label="کپی این نمونه">' +
      KD.icons.copy +
      '<span>کپی</span>' +
      '</button>' +
      '</div>' +
      '<pre><code class="language-' +
      esc(lang) +
      '">' +
      highlighted +
      '</code></pre>' +
      '</div>'
    );
  };

  /* ---------------- Tables ---------------- */

  KD.table = function (headers, rows, options) {
    var opts = options || {};
    var head = headers
      .map(function (h) {
        return '<th scope="col">' + h + '</th>';
      })
      .join('');
    var body = rows
      .map(function (row) {
        return (
          '<tr>' +
          row
            .map(function (cell) {
              return '<td>' + cell + '</td>';
            })
            .join('') +
          '</tr>'
        );
      })
      .join('');

    return (
      '<div class="table-wrap' +
      (opts.className ? ' ' + opts.className : '') +
      '"><table><thead><tr>' +
      head +
      '</tr></thead><tbody>' +
      body +
      '</tbody></table></div>'
    );
  };

  KD.fieldsTable = function (fields) {
    var rows = fields.map(function (field) {
      return [
        '<code dir="ltr">' + esc(field.name) + '</code>',
        esc(field.type || '—'),
        esc(field.status || '—'),
        field.notes || '—',
      ];
    });
    return KD.table(
      ['فیلد', 'نوع داده', 'وضعیت', 'محدودیت‌ها و توضیح'],
      rows,
    );
  };

  KD.paramsTable = function (params) {
    var rows = params.map(function (param) {
      return [
        '<code dir="ltr">' + esc(param.name) + '</code>',
        esc(param.type || 'string'),
        esc(param.required ? 'اجباری' : 'اختیاری'),
        param.notes || '—',
      ];
    });
    return KD.table(['پارامتر', 'نوع', 'وضعیت', 'توضیح'], rows);
  };

  KD.endpointsTable = function (rows) {
    return KD.table(
      ['Method', 'Endpoint', 'کاربرد', 'ورودی', 'خروجی'],
      rows.map(function (row) {
        return [
          KD.method(row.method),
          '<code dir="ltr">' + esc(row.path) + '</code>',
          row.purpose,
          row.input || '—',
          row.output || '—',
        ];
      }),
    );
  };

  /* ---------------- Callouts ---------------- */

  var CALLOUT_ICON = {
    info: 'info',
    warn: 'warn',
    danger: 'danger',
    success: 'success',
  };

  KD.callout = function (kind, title, html) {
    var k = CALLOUT_ICON[kind] ? kind : 'info';
    return (
      '<div class="callout callout-' +
      k +
      '">' +
      '<div class="callout-title">' +
      KD.icons[CALLOUT_ICON[k]] +
      '<span>' +
      esc(title) +
      '</span></div>' +
      '<div>' +
      html +
      '</div></div>'
    );
  };

  /* ---------------- Endpoint card ---------------- */

  KD.endpoint = function (options) {
    var op = options || {};
    if (!op.id) throw new Error('endpoint() requires an id');
    if (!op.method || !op.path) throw new Error('endpoint() requires method and path');

    var html = [];
    html.push('<section class="endpoint-card" id="' + esc(op.id) + '">');
    html.push('<div class="endpoint-head">');
    html.push(KD.method(op.method));
    html.push('<code class="endpoint-path">' + esc(op.path) + '</code>');
    html.push(
      '<button type="button" class="copy-btn js-copy-text" data-copy="' +
        esc(op.method.toUpperCase() + ' ' + op.path) +
        '" aria-label="کپی مسیر Endpoint">' +
        KD.icons.copy +
        '<span>کپی</span></button>',
    );
    html.push('</div>');

    html.push(
      '<h3 class="!mt-0" id="' +
        esc(op.id) +
        '-title">' +
        esc(op.title || op.path) +
        '</h3>',
    );
    html.push('<p>' + (op.purpose || '') + '</p>');

    html.push('<dl class="endpoint-meta">');
    html.push('<div><dt>زمان استفاده در Frontend</dt><dd>' + (op.when || '—') + '</dd></div>');
    html.push('<div><dt>خروجی</dt><dd>' + (op.returns || '—') + '</dd></div>');
    html.push('</dl>');

    if (op.pathParams && op.pathParams.length) {
      html.push('<h4>Path Parameters</h4>');
      html.push(KD.paramsTable(op.pathParams));
    }

    if (op.query && op.query.length) {
      html.push('<h4>Query Parameters</h4>');
      html.push(KD.paramsTable(op.query));
    }

    if (op.body && op.body.length) {
      html.push('<h4>Request Body</h4>');
      html.push(KD.fieldsTable(op.body));
    } else if (op.bodyNote) {
      html.push('<h4>Request Body</h4>');
      html.push('<p>' + op.bodyNote + '</p>');
    }

    if (op.request) {
      html.push(
        KD.codeBlock({
          lang: op.requestLang || 'http',
          code: op.request,
          label: op.requestLabel || 'نمونه Request',
        }),
      );
    }

    if (op.response) {
      html.push(
        KD.codeBlock({
          lang: op.responseLang || 'json',
          code: op.response,
          label: op.responseLabel || 'نمونه Response',
        }),
      );
    }

    if (op.errors && op.errors.length) {
      html.push('<h4>خطاهای احتمالی</h4>');
      html.push(
        KD.table(
          ['Status', 'code', 'شرایط'],
          op.errors.map(function (error) {
            return [
              '<code dir="ltr">' + esc(error.status) + '</code>',
              error.code ? '<code dir="ltr">' + esc(error.code) + '</code>' : '—',
              error.when,
            ];
          }),
        ),
      );
    }

    if (op.notes && op.notes.length) {
      html.push('<h4>نکات پیاده‌سازی Frontend</h4>');
      html.push('<ul>' + op.notes.map(function (note) {
        return '<li>' + note + '</li>';
      }).join('') + '</ul>');
    }

    html.push('</section>');
    return html.join('');
  };

  /* ---------------- Page registration ---------------- */

  KD.page = function (definition) {
    if (!definition || !definition.id) throw new Error('page() requires an id');
    KD.pages[definition.id] = definition;
    if (KD.order.indexOf(definition.id) === -1) KD.order.push(definition.id);
  };
})(window.KD);
