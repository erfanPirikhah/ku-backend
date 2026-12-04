KD.page({
  id: 'api-elements',
  title: 'عناصر شیمیایی',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'کاتالوگ عناصری که گریدها به آن‌ها محدوده ترکیب می‌دهند. هیچ فهرست ثابتی از عناصر وجود ندارد و Backend هیچ عنصری را از پیش تعریف نکرده است.',
  html: `
    <h2 id="element-intro">معرفی گروه</h2>
    <p>
      این گروه یک کاتالوگ ساده است: نام، نماد یکتا و توضیح. عناصر توسط کارخانه تعریف می‌شوند و Backend
      هیچ فهرست استانداردی از C، Si، Mn و... ندارد. نماد پس از trim به uppercase تبدیل می‌شود و فقط قالب
      ۱ تا ۳ حرف دارد؛ بنابراین عنصری مثل <code dir="ltr">XYZ</code> هم از نظر قالب پذیرفته می‌شود.
    </p>
    <p>
      کاربرد اصلی این کاتالوگ در <a href="#/api-grade-limits">محدوده عناصر گرید</a> است. آنالیزهای شیمیایی
      به این کاتالوگ Foreign Key ندارند و نماد عنصر را مستقل ثبت می‌کنند.
    </p>

    <h2 id="element-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/chemical-elements', purpose: 'تعریف عنصر جدید', input: 'Body: name, symbol, description?, isActive?', output: 'عنصر ساخته‌شده' },
      { method: 'GET', path: '/api/chemical-elements', purpose: 'فهرست صفحه‌بندی‌شده عناصر', input: 'Query: page, limit, isActive, search', output: '<code dir="ltr">{ items, meta }</code>' },
      { method: 'GET', path: '/api/chemical-elements/:id', purpose: 'دریافت یک عنصر', input: 'Path: id', output: 'عنصر' },
      { method: 'PATCH', path: '/api/chemical-elements/:id', purpose: 'ویرایش جزئی عنصر', input: 'Path: id، Body جزئی', output: 'عنصر ویرایش‌شده' },
      { method: 'DELETE', path: '/api/chemical-elements/:id', purpose: 'غیرفعال‌سازی عنصر', input: 'Path: id', output: 'عنصر با <code dir="ltr">isActive: false</code>' },
    ])}

    <h2 id="element-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-element',
      method: 'POST',
      path: '/api/chemical-elements',
      title: 'تعریف عنصر شیمیایی',
      purpose: 'یک عنصر با نماد یکتا می‌سازد. نماد به uppercase نرمال می‌شود.',
      when: 'پیش از تعریف محدوده ترکیب برای یک گرید، در صفحه تنظیمات عناصر.',
      returns: 'عنصر ساخته‌شده با نام و نماد نرمال‌شده.',
      body: [
        { name: 'name', type: 'string', status: 'اجباری', notes: 'پس از trim باید ۱ تا ۱۲۰ کاراکتر باشد.' },
        { name: 'symbol', type: 'string', status: 'اجباری', notes: 'پس از trim و uppercase باید ۱ تا ۳ حرف باشد (<code dir="ltr">^[A-Z]{1,3}$</code>)؛ یکتا.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی یا null به null تبدیل می‌شود.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'پیش‌فرض <code dir="ltr">true</code>.' },
      ],
      request: `POST /api/chemical-elements HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Carbon",
  "symbol": "c"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
    "name": "Carbon",
    "symbol": "C",
    "description": null,
    "isActive": true,
    "createdAt": "2026-12-04T08:40:00.000Z",
    "updatedAt": "2026-12-04T08:40:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'نماد غیر ۱ تا ۳ حرف، نام خالی، طول نامعتبر یا فیلد ناشناخته' },
        { status: '409', code: 'CHEMICAL_ELEMENT_SYMBOL_TAKEN', when: 'نماد پس از uppercase تکراری است' },
      ],
      notes: [
        'نماد را در UI به uppercase نمایش دهید؛ کاربر می‌تواند <code dir="ltr">si</code> وارد کند و پاسخ <code dir="ltr">SI</code> است.',
        'عنصر غیرفعال هم یکتا باقی می‌ماند؛ نمی‌توان نماد عنصر غیرفعال را دوباره ساخت.',
        'برای آنالیز نیازی به تعریف عنصر در این کاتالوگ نیست؛ این دو مستقل‌اند.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-elements',
      method: 'GET',
      path: '/api/chemical-elements',
      title: 'فهرست عناصر',
      purpose: 'عناصر را با فیلتر وضعیت و جستجوی نام/نماد برمی‌گرداند. ترتیب: نماد صعودی.',
      when: 'صفحه تنظیمات عناصر و Combobox انتخاب عنصر در فرم محدوده گرید.',
      returns: 'شیء <code dir="ltr">{ items, meta }</code> با عناصر.',
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'isActive', type: 'boolean', required: false, notes: 'فقط true/false؛ خالی یعنی بدون فیلتر.' },
        { name: 'search', type: 'string', required: false, notes: 'جستجوی جزئی در name یا symbol؛ حداکثر ۱۲۰ کاراکتر.' },
      ],
      request: `GET /api/chemical-elements?page=1&limit=20&isActive=true&search=c HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
        "name": "Carbon",
        "symbol": "C",
        "description": null,
        "isActive": true,
        "createdAt": "2026-12-04T08:40:00.000Z",
        "updatedAt": "2026-12-04T08:40:00.000Z"
      },
      {
        "id": "f2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c",
        "name": "Silicon",
        "symbol": "SI",
        "description": null,
        "isActive": true,
        "createdAt": "2026-12-04T08:41:00.000Z",
        "updatedAt": "2026-12-04T08:41:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 2, "totalPages": 1 }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'page/limit نامعتبر، isActive نامعتبر یا Query ناشناخته' },
      ],
      notes: [
        'برای Combobox محدوده گرید، فقط عناصر فعال را نشان دهید: <code dir="ltr">isActive=true</code>.',
        'ترتیب بر اساس نماد است، نه نام؛ <code dir="ltr">C</code> قبل از <code dir="ltr">SI</code> می‌آید.',
        'جستجو روی نماد هم انجام می‌شود؛ <code dir="ltr">?search=si</code> ممکن است Silicon را پیدا کند.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-element',
      method: 'GET',
      path: '/api/chemical-elements/:id',
      title: 'دریافت عنصر',
      purpose: 'یک عنصر را با شناسه برمی‌گرداند.',
      when: 'صفحه جزئیات یا ویرایش عنصر.',
      returns: 'شیء عنصر، شامل عنصر غیرفعال.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه عنصر.' }],
      request: `GET /api/chemical-elements/e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
    "name": "Carbon",
    "symbol": "C",
    "description": null,
    "isActive": true,
    "createdAt": "2026-12-04T08:40:00.000Z",
    "updatedAt": "2026-12-04T08:40:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'CHEMICAL_ELEMENT_NOT_FOUND', when: 'عنصر وجود ندارد' },
      ],
      notes: [
        'این پاسخ محدوده‌های گرید مرتبط با عنصر را برنمی‌گرداند؛ برای دیدن آن‌ها باید گریدها را فراخوانی کنید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-patch-element',
      method: 'PATCH',
      path: '/api/chemical-elements/:id',
      title: 'ویرایش عنصر',
      purpose: 'نام، نماد، توضیح یا وضعیت فعال عنصر را ویرایش می‌کند. نماد دوباره نرمال و یکتایی بررسی می‌شود.',
      when: 'اصلاح نام یا نماد، یا غیرفعال‌سازی از طریق فرم.',
      returns: 'عنصر به‌روزشده.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه عنصر.' }],
      body: [
        { name: 'name', type: 'string', status: 'اختیاری', notes: '۱ تا ۱۲۰ کاراکتر؛ null مجاز نیست.' },
        { name: 'symbol', type: 'string', status: 'اختیاری', notes: '۱ تا ۳ حرف، uppercase و یکتا؛ null مجاز نیست.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'null مجاز نیست.' },
      ],
      request: `PATCH /api/chemical-elements/e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Carbon (C)",
  "description": "Primary alloying element"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
    "name": "Carbon (C)",
    "symbol": "C",
    "description": "Primary alloying element",
    "isActive": true,
    "createdAt": "2026-12-04T08:40:00.000Z",
    "updatedAt": "2026-12-04T08:55:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Body نامعتبر، null برای فیلد غیرNullable یا UUID نامعتبر' },
        { status: '404', code: 'CHEMICAL_ELEMENT_NOT_FOUND', when: 'عنصر وجود ندارد' },
        { status: '409', code: 'CHEMICAL_ELEMENT_SYMBOL_TAKEN', when: 'نماد جدید با عنصر دیگری تعارض دارد' },
      ],
      notes: [
        'تغییر نماد عنصر، محدوده‌های گرید موجود را حذف نمی‌کند؛ پاسخ محدوده‌ها نماد جدید را نشان می‌دهد.',
        'اگر عنصر در محدوده‌های گرید استفاده شده، غیرفعال‌سازی آن محدوده‌ها را حذف نمی‌کند و فقط وضعیت عنصر را تغییر می‌دهد.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-delete-element',
      method: 'DELETE',
      path: '/api/chemical-elements/:id',
      title: 'غیرفعال‌سازی عنصر',
      purpose: 'عنصر را غیرفعال می‌کند بدون حذف رکورد یا محدوده‌های گرید مرتبط.',
      when: 'زمانی که عنصر دیگر در پیکربندی جدید استفاده نمی‌شود.',
      returns: 'همان عنصر با <code dir="ltr">isActive: false</code>.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه عنصر.' }],
      request: `DELETE /api/chemical-elements/e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
    "name": "Carbon",
    "symbol": "C",
    "description": "Primary alloying element",
    "isActive": false,
    "createdAt": "2026-12-04T08:40:00.000Z",
    "updatedAt": "2026-12-04T09:00:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'CHEMICAL_ELEMENT_NOT_FOUND', when: 'عنصر وجود ندارد' },
      ],
      notes: [
        'این عملیات تکرارپذیر است و رکورد را حذف نمی‌کند.',
        'محدوده‌های گرید متعلق به این عنصر همچنان وجود دارند و در پاسخ گرید با عنصر غیرفعال دیده می‌شوند.',
        'در UI، عنصر غیرفعال را از Combobox ساخت محدوده جدید حذف کنید، اما برای نمایش محدوده‌های موجود نگه دارید.',
      ],
    })}

    <h2 id="element-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>پیش‌نیاز <a href="#/api-grade-limits">محدوده عناصر گرید</a> است؛ ساخت محدوده به <code dir="ltr">chemicalElementId</code> نیاز دارد.</li>
      <li>به <a href="#/api-grades">گریدها</a> وابسته نیست؛ عنصر قبل از گرید یا هم‌زمان با آن قابل تعریف است.</li>
      <li>به <a href="#/api-analyses">آنالیزها</a> وابسته نیست و توسط آن‌ها ارجاع داده نمی‌شود.</li>
    </ul>

    <h2 id="element-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>فهرست عناصر با فیلتر فعال و جستجو.</li>
      <li>فرم ساخت عنصر با نرمال‌سازی نماد.</li>
      <li>ویرایش نام/نماد و غیرفعال‌سازی.</li>
      <li>اتصال Combobox عنصر به فرم محدوده گرید.</li>
    </ol>
  `,
});
