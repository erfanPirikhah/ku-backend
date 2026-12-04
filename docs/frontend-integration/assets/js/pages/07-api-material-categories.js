KD.page({
  id: 'api-material-categories',
  title: 'دسته‌بندی مواد',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'دسته‌بندی، ریشه سلسله‌مراتب مواد اولیه است. هر ماده باید به یک دسته‌بندی فعال تعلق داشته باشد. این گروه پنج عملیات CRUD دارد و حذف در آن فقط غیرفعال‌سازی است.',
  html: `
    <h2 id="category-intro">معرفی گروه</h2>
    <p>
      دسته‌بندی یک برچسب قابل مدیریت برای گروه‌بندی مواد اولیه است (مثلاً قراضه، آهن اسفنجی، فروآلیاژ).
      Backend هیچ دسته‌بندی پیش‌فرضی نمی‌سازد و هیچ فهرست ثابتی از دسته‌ها ندارد؛ کارخانه خودش آن‌ها را
      تعریف می‌کند. کد دسته‌بندی یکتا و به حروف بزرگ نرمال‌سازی می‌شود.
    </p>
    <p>
      این گروه در Frontend معمولاً یک صفحه «تنظیمات / دسته‌بندی مواد» است. بدون حداقل یک دسته‌بندی فعال،
      نمی‌توان ماده اولیه ساخت.
    </p>

    <h2 id="category-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/material-categories', purpose: 'ساخت دسته‌بندی', input: 'Body: name, code, description?, isActive?', output: 'دسته‌بندی ساخته‌شده' },
      { method: 'GET', path: '/api/material-categories', purpose: 'فهرست صفحه‌بندی‌شده دسته‌بندی‌ها', input: 'Query: page, limit, isActive, search', output: '<code dir="ltr">{ items, meta }</code>' },
      { method: 'GET', path: '/api/material-categories/:id', purpose: 'دریافت یک دسته‌بندی', input: 'Path: id', output: 'دسته‌بندی' },
      { method: 'PATCH', path: '/api/material-categories/:id', purpose: 'ویرایش جزئی دسته‌بندی', input: 'Path: id، Body جزئی', output: 'دسته‌بندی ویرایش‌شده' },
      { method: 'DELETE', path: '/api/material-categories/:id', purpose: 'غیرفعال‌سازی دسته‌بندی', input: 'Path: id', output: 'دسته‌بندی با <code dir="ltr">isActive: false</code>' },
    ])}

    <h2 id="category-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-category',
      method: 'POST',
      path: '/api/material-categories',
      title: 'ساخت دسته‌بندی',
      purpose:
        'یک دسته‌بندی جدید با کد یکتا می‌سازد. کد ورودی trim و به حروف بزرگ تبدیل می‌شود؛ نام نیز trim می‌شود. توضیح خالی به null تبدیل می‌شود.',
      when: 'در فرم «افزودن دسته‌بندی»، معمولاً پیش از ساخت ماده اولیه.',
      returns: 'شیء دسته‌بندی ساخته‌شده با شناسه، کد نرمال‌شده و زمان‌های ایجاد/ویرایش.',
      body: [
        { name: 'name', type: 'string', status: 'اجباری', notes: 'پس از trim باید ۱ تا ۱۲۰ کاراکتر باشد.' },
        { name: 'code', type: 'string', status: 'اجباری', notes: 'پس از trim و uppercase باید ۱ تا ۴۰ کاراکتر و مطابق <code dir="ltr">^[A-Z0-9][A-Z0-9_-]*$</code> باشد.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی یا null به null تبدیل می‌شود.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'پیش‌فرض <code dir="ltr">true</code>.' },
      ],
      request: `POST /api/material-categories HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Foundry scrap",
  "code": "scrap",
  "description": "Clean foundry scrap"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "name": "Foundry scrap",
    "code": "SCRAP",
    "description": "Clean foundry scrap",
    "isActive": true,
    "createdAt": "2026-12-04T08:15:00.000Z",
    "updatedAt": "2026-12-04T08:15:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'فیلد اجباری خالی، طول نامعتبر، قالب کد نامعتبر یا فیلد ناشناخته' },
        { status: '409', code: 'MATERIAL_CATEGORY_CODE_TAKEN', when: 'کد پس از uppercase تکراری است' },
      ],
      notes: [
        'کد را در UI به حروف بزرگ نمایش دهید؛ کاربر می‌تواند <code dir="ltr">scrap</code> وارد کند و پاسخ <code dir="ltr">SCRAP</code> است.',
        'کد یکتا در کل جدول است، نه فقط در میان دسته‌بندی‌های فعال.',
        'برای پیام موفقیت، از پاسخ سرور استفاده کنید و کد را دوباره uppercase نکنید؛ همین مقدار در بقیه سیستم استفاده می‌شود.',
        'اگر <code dir="ltr">isActive=false</code> بفرستید، دسته‌بندی غیرفعال ساخته می‌شود و بلافاصله برای ساخت ماده قابل استفاده نیست.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-categories',
      method: 'GET',
      path: '/api/material-categories',
      title: 'فهرست دسته‌بندی‌ها',
      purpose:
        'دسته‌بندی‌ها را به‌صورت صفحه‌بندی‌شده برمی‌گرداند. ترتیب ثابت بر اساس نام (<code dir="ltr">name ASC</code>) است.',
      when: 'صفحه مدیریت دسته‌بندی‌ها و همچنین ساخت Combobox انتخاب دسته‌بندی در فرم ماده اولیه.',
      returns:
        'شیء <code dir="ltr">{ items, meta }</code>؛ هر آیتم همان ساختار دسته‌بندی است.',
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'isActive', type: 'boolean', required: false, notes: 'فقط <code dir="ltr">true</code> یا <code dir="ltr">false</code>؛ خالی یعنی بدون فیلتر.' },
        { name: 'search', type: 'string', required: false, notes: 'جستجوی جزئی در <code dir="ltr">name</code> یا <code dir="ltr">code</code>؛ حداکثر ۱۲۰ کاراکتر.' },
      ],
      request: `GET /api/material-categories?page=1&limit=20&isActive=true&search=scrap HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
        "name": "Foundry scrap",
        "code": "SCRAP",
        "description": "Clean foundry scrap",
        "isActive": true,
        "createdAt": "2026-12-04T08:15:00.000Z",
        "updatedAt": "2026-12-04T08:15:00.000Z"
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'page/limit نامعتبر، isActive غیر از true/false، search بیش از حد طولانی یا Query ناشناخته' },
      ],
      notes: [
        'بدون <code dir="ltr">isActive=true</code>، دسته‌بندی‌های غیرفعال هم در فهرست می‌آیند. برای Combobox انتخاب دسته‌بندی ماده، همیشه <code dir="ltr">isActive=true</code> بفرستید.',
        'برای Combobox بهتر است <code dir="ltr">limit=100</code> و در صورت نیاز صفحه‌بندی تدریجی استفاده شود؛ Backend پارامتر «همه» ندارد.',
        'جستجو روی نام و کد انجام می‌شود، نه توضیح.',
        'پاسخ خالی با <code dir="ltr">totalPages: 0</code> برمی‌گردد؛ این خطا نیست.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-category',
      method: 'GET',
      path: '/api/material-categories/:id',
      title: 'دریافت دسته‌بندی',
      purpose: 'یک دسته‌بندی را با شناسه UUID برمی‌گرداند.',
      when: 'صفحه جزئیات یا ویرایش، و بازبینی داده پیش از ارسال PATCH.',
      returns: 'شیء دسته‌بندی، شامل دسته‌بندی غیرفعال.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه دسته‌بندی.' }],
      request: `GET /api/material-categories/7c9e6679-7425-40de-944b-e07fc1f90ae7 HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "name": "Foundry scrap",
    "code": "SCRAP",
    "description": "Clean foundry scrap",
    "isActive": true,
    "createdAt": "2026-12-04T08:15:00.000Z",
    "updatedAt": "2026-12-04T08:15:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'MATERIAL_CATEGORY_NOT_FOUND', when: 'دسته‌بندی با این شناسه وجود ندارد' },
      ],
      notes: [
        'این Endpoint فیلتر فعال/غیرفعال ندارد؛ دسته‌بندی غیرفعال هم با ۲۰۰ برمی‌گردد.',
        'برای نمایش «قابل استفاده در ساخت ماده»، مقدار <code dir="ltr">isActive</code> را بررسی کنید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-patch-category',
      method: 'PATCH',
      path: '/api/material-categories/:id',
      title: 'ویرایش دسته‌بندی',
      purpose:
        'ویرایش جزئی نام، کد، توضیح یا وضعیت فعال. فیلدهای ارسال‌نشده تغییر نمی‌کنند. توضیح با null یا رشته خالی پاک می‌شود.',
      when: 'فرم ویرایش دسته‌بندی؛ برای تغییر وضعیت نیز می‌توان از همین Endpoint استفاده کرد.',
      returns: 'دسته‌بندی به‌روزشده با <code dir="ltr">updatedAt</code> جدید.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه دسته‌بندی.' }],
      body: [
        { name: 'name', type: 'string', status: 'اختیاری', notes: '۱ تا ۱۲۰ کاراکتر؛ null مجاز نیست (۴۰۰).' },
        { name: 'code', type: 'string', status: 'اختیاری', notes: '۱ تا ۴۰ کاراکتر، uppercase و یکتا؛ null مجاز نیست (۴۰۰).' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ null یا رشته خالی مقدار را پاک می‌کند.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'null مجاز نیست (۴۰۰).' },
      ],
      request: `PATCH /api/material-categories/7c9e6679-7425-40de-944b-e07fc1f90ae7 HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Foundry scrap (clean)",
  "description": null
}`,
      response: `{
  "success": true,
  "data": {
    "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "name": "Foundry scrap (clean)",
    "code": "SCRAP",
    "description": null,
    "isActive": true,
    "createdAt": "2026-12-04T08:15:00.000Z",
    "updatedAt": "2026-12-04T08:30:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Body نامعتبر، null برای فیلد غیرNullable، UUID نامعتبر یا فیلد ناشناخته' },
        { status: '404', code: 'MATERIAL_CATEGORY_NOT_FOUND', when: 'دسته‌بندی وجود ندارد' },
        { status: '409', code: 'MATERIAL_CATEGORY_CODE_TAKEN', when: 'کد جدید با دسته‌بندی دیگری تعارض دارد' },
      ],
      notes: [
        'فقط فیلدهای تغییرکرده را بفرستید؛ ارسال کل شیء باعث بازنویسی ناخواسته نمی‌شود، اما ریسک ارسال فیلد ناشناخته را دارد.',
        'برای غیرفعال‌سازی، هم می‌توانید <code dir="ltr">isActive: false</code> بفرستید و هم از DELETE استفاده کنید؛ نتیجه یکسان است.',
        'تغییر کد روی مواد موجود اثر ندارد؛ ماده فقط شناسه دسته‌بندی را نگه می‌دارد و کد جدید در پاسخ‌های بعدی دیده می‌شود.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-delete-category',
      method: 'DELETE',
      path: '/api/material-categories/:id',
      title: 'غیرفعال‌سازی دسته‌بندی',
      purpose:
        'دسته‌بندی را غیرفعال می‌کند. رکورد حذف فیزیکی نمی‌شود تا مواد موجود همچنان به آن ارجاع دهند.',
      when: 'زمانی که دسته‌بندی دیگر نباید برای ساخت ماده جدید انتخاب شود.',
      returns: 'همان دسته‌بندی با <code dir="ltr">isActive: false</code>.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه دسته‌بندی.' }],
      request: `DELETE /api/material-categories/7c9e6679-7425-40de-944b-e07fc1f90ae7 HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "name": "Foundry scrap",
    "code": "SCRAP",
    "description": null,
    "isActive": false,
    "createdAt": "2026-12-04T08:15:00.000Z",
    "updatedAt": "2026-12-04T08:40:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'MATERIAL_CATEGORY_NOT_FOUND', when: 'دسته‌بندی وجود ندارد' },
      ],
      notes: [
        'این عملیات تکرارپذیر است؛ DELETE دوباره همان ۲۰۰ و <code dir="ltr">isActive: false</code> را می‌دهد.',
        'ساخت ماده جدید با دسته‌بندی غیرفعال ۴۰۹ <code dir="ltr">MATERIAL_CATEGORY_INACTIVE</code> می‌دهد، اما مواد موجود همچنان معتبرند.',
        'هیچ Endpointای برای حذف دائمی یا بازیابی دسته‌بندی وجود ندارد.',
        'در UI، به‌جای «حذف» عبارت «غیرفعال‌سازی» را نشان دهید تا رفتار واقعی API روشن باشد.',
      ],
    })}

    <h2 id="category-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>ساخت <a href="#/api-materials">ماده اولیه</a> به <code dir="ltr">categoryId</code> یک دسته‌بندی <strong>فعال</strong> نیاز دارد.</li>
      <li>تغییر دسته‌بندی یک ماده نیز فقط به دسته‌بندی فعال مجاز است.</li>
      <li>حذف (غیرفعال‌سازی) دسته‌بندی، مواد و بچ‌های موجود را حذف نمی‌کند.</li>
      <li>این گروه به هیچ API دیگری وابسته نیست و اولین گروه قابل پیاده‌سازی است.</li>
    </ul>

    <h2 id="category-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>دریافت فهرست با صفحه‌بندی و نمایش جدول.</li>
      <li>ساخت دسته‌بندی با فرم Validation هم‌سو با DTO.</li>
      <li>نمایش جزئیات و فرم ویرایش.</li>
      <li>غیرفعال‌سازی با تأیید کاربر.</li>
      <li>اتصال Combobox انتخاب دسته‌بندی در فرم ماده اولیه.</li>
    </ol>
  `,
});
