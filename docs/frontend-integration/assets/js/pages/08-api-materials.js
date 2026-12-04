KD.page({
  id: 'api-materials',
  title: 'مواد اولیه',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'ماده اولیه، تعریف یک محصول ورودی است و به یک دسته‌بندی فعال تعلق دارد. ماده خودش ترکیب شیمیایی ندارد؛ آنالیزها به بچ‌های همان ماده متصل می‌شوند.',
  html: `
    <h2 id="material-intro">معرفی گروه</h2>
    <p>
      یک «ماده اولیه» هویت و طبقه‌بندی یک ورودی کارخانه را تعریف می‌کند (مثلاً قراضه فولادی یا آهن اسفنجی).
      این موجودیت هیچ ترکیب شیمیایی، درصد عنصر، چگالی یا ویژگی فیزیکی نگه نمی‌دارد؛ این داده‌ها به آنالیز
      بچ‌های همان ماده تعلق دارند. بنابراین تعریف ماده، جایگزین آنالیز نیست.
    </p>
    <p>
      Frontend در صفحه «مواد اولیه» این گروه را مصرف می‌کند و برای ساخت بچ، شناسه ماده را از همین گروه
      می‌گیرد. ماده غیرفعال همچنان قابل خواندن است، اما بچ جدید نمی‌پذیرد.
    </p>

    <h2 id="material-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/materials', purpose: 'ساخت تعریف ماده اولیه', input: 'Body: name, code, categoryId, description?, isActive?', output: 'ماده با دسته‌بندی تودرتو' },
      { method: 'GET', path: '/api/materials', purpose: 'فهرست صفحه‌بندی‌شده مواد', input: 'Query: page, limit, isActive, categoryId, search', output: '<code dir="ltr">{ items, meta }</code>' },
      { method: 'GET', path: '/api/materials/:id', purpose: 'دریافت یک ماده', input: 'Path: id', output: 'ماده با دسته‌بندی تودرتو' },
      { method: 'PATCH', path: '/api/materials/:id', purpose: 'ویرایش جزئی ماده', input: 'Path: id، Body جزئی', output: 'ماده ویرایش‌شده' },
      { method: 'DELETE', path: '/api/materials/:id', purpose: 'غیرفعال‌سازی ماده', input: 'Path: id', output: 'ماده با <code dir="ltr">isActive: false</code>' },
    ])}

    <h2 id="material-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-material',
      method: 'POST',
      path: '/api/materials',
      title: 'ساخت ماده اولیه',
      purpose:
        'ماده اولیه جدیدی می‌سازد و آن را به دسته‌بندی مشخص متصل می‌کند. دسته‌بندی باید وجود داشته و فعال باشد؛ در غیر این صورت درخواست رد می‌شود.',
      when: 'در فرم «افزودن ماده اولیه»، پس از انتخاب دسته‌بندی فعال.',
      returns:
        'ماده ساخته‌شده همراه با شیء خلاصه دسته‌بندی (<code dir="ltr">{ id, name, code, isActive }</code>).',
      body: [
        { name: 'name', type: 'string', status: 'اجباری', notes: 'پس از trim باید ۱ تا ۱۶۰ کاراکتر باشد.' },
        { name: 'code', type: 'string', status: 'اجباری', notes: 'پس از trim و uppercase باید ۱ تا ۴۰ کاراکتر و مطابق <code dir="ltr">^[A-Z0-9][A-Z0-9_-]*$</code> باشد؛ یکتا در کل جدول.' },
        { name: 'categoryId', type: 'uuid', status: 'اجباری', notes: 'شناسه دسته‌بندی موجود و فعال.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی یا null به null تبدیل می‌شود.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'پیش‌فرض <code dir="ltr">true</code>.' },
      ],
      request: `POST /api/materials HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Steel scrap",
  "code": "rm-scrap-01",
  "categoryId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "description": "Clean foundry scrap"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
    "name": "Steel scrap",
    "code": "RM-SCRAP-01",
    "category": {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Foundry scrap",
      "code": "SCRAP",
      "isActive": true
    },
    "description": "Clean foundry scrap",
    "isActive": true,
    "createdAt": "2026-12-04T08:20:00.000Z",
    "updatedAt": "2026-12-04T08:20:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Validation نامعتبر، categoryId غیر UUID یا فیلد ناشناخته' },
        { status: '404', code: 'MATERIAL_CATEGORY_NOT_FOUND', when: 'دسته‌بندی با categoryId وجود ندارد' },
        { status: '409', code: 'MATERIAL_CATEGORY_INACTIVE', when: 'دسته‌بندی وجود دارد اما غیرفعال است' },
        { status: '409', code: 'RAW_MATERIAL_CODE_TAKEN', when: 'کد ماده پس از uppercase تکراری است' },
      ],
      notes: [
        'پیش از ارسال، وجود و فعال‌بودن دسته‌بندی را از فهرست دسته‌بندی‌ها بررسی کنید؛ پیام خطای دقیق‌تر به کاربر بدهید.',
        'کد و نام هر دو trim می‌شوند؛ در UI مقدار نرمال‌شده پاسخ را نمایش دهید.',
        'ماده به‌صورت پیش‌فرض فعال ساخته می‌شود، مگر اینکه <code dir="ltr">isActive: false</code> بفرستید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-materials',
      method: 'GET',
      path: '/api/materials',
      title: 'فهرست مواد اولیه',
      purpose:
        'مواد را با فیلتر وضعیت، دسته‌بندی و جستجو برمی‌گرداند. ترتیب ثابت بر اساس نام (<code dir="ltr">name ASC</code>) است.',
      when: 'صفحه مدیریت مواد، ساخت Combobox انتخاب ماده در فرم بچ، و فیلتر داشبورد.',
      returns: 'شیء <code dir="ltr">{ items, meta }</code>؛ هر آیتم شامل دسته‌بندی تودرتو است.',
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'isActive', type: 'boolean', required: false, notes: 'فقط true/false؛ خالی یعنی بدون فیلتر.' },
        { name: 'categoryId', type: 'uuid', required: false, notes: 'فقط مواد یک دسته‌بندی مشخص.' },
        { name: 'search', type: 'string', required: false, notes: 'جستجوی جزئی در name یا code؛ حداکثر ۱۶۰ کاراکتر.' },
      ],
      request: `GET /api/materials?page=1&limit=20&isActive=true&categoryId=7c9e6679-7425-40de-944b-e07fc1f90ae7&search=scrap HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
        "name": "Steel scrap",
        "code": "RM-SCRAP-01",
        "category": {
          "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
          "name": "Foundry scrap",
          "code": "SCRAP",
          "isActive": true
        },
        "description": "Clean foundry scrap",
        "isActive": true,
        "createdAt": "2026-12-04T08:20:00.000Z",
        "updatedAt": "2026-12-04T08:20:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'page/limit نامعتبر، categoryId غیر UUID، isActive نامعتبر یا Query ناشناخته' },
      ],
      notes: [
        'برای Combobox بچ، فقط مواد فعال را نشان دهید: <code dir="ltr">isActive=true</code>. بچ روی ماده غیرفعال با ۴۰۹ رد می‌شود.',
        'دسته‌بندی تودرتو فقط چهار فیلد <code dir="ltr">id/name/code/isActive</code> دارد؛ توضیح دسته‌بندی در این پاسخ نیست.',
        'این فهرست برای انتخاب ماده کافی است، اما اگر به جزئیات کامل دسته‌بندی نیاز دارید، Endpoint دسته‌بندی را جدا فراخوانی کنید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-material',
      method: 'GET',
      path: '/api/materials/:id',
      title: 'دریافت ماده اولیه',
      purpose: 'یک ماده را با دسته‌بندی تودرتو برمی‌گرداند.',
      when: 'صفحه جزئیات یا ویرایش ماده، و نمایش اطلاعات ماده در هدر صفحه بچ‌ها.',
      returns: 'شیء ماده، شامل ماده غیرفعال.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه ماده اولیه.' }],
      request: `GET /api/materials/2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
    "name": "Steel scrap",
    "code": "RM-SCRAP-01",
    "category": {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Foundry scrap",
      "code": "SCRAP",
      "isActive": true
    },
    "description": "Clean foundry scrap",
    "isActive": true,
    "createdAt": "2026-12-04T08:20:00.000Z",
    "updatedAt": "2026-12-04T08:20:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'RAW_MATERIAL_NOT_FOUND', when: 'ماده وجود ندارد' },
      ],
      notes: [
        'برای نمایش هشدار «این ماده غیرفعال است» از <code dir="ltr">isActive</code> همین پاسخ استفاده کنید.',
        'این Endpoint بچ‌های ماده را برنمی‌گرداند؛ فهرست بچ‌ها Endpoint جداگانه دارد.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-patch-material',
      method: 'PATCH',
      path: '/api/materials/:id',
      title: 'ویرایش ماده اولیه',
      purpose:
        'ویرایش جزئی نام، کد، دسته‌بندی، توضیح یا وضعیت فعال. تغییر دسته‌بندی نیز باید به دسته‌بندی فعال باشد.',
      when: 'فرم ویرایش ماده یا تغییر وضعیت آن.',
      returns: 'ماده به‌روزشده با دسته‌بندی تودرتو.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه ماده.' }],
      body: [
        { name: 'name', type: 'string', status: 'اختیاری', notes: '۱ تا ۱۶۰ کاراکتر؛ null مجاز نیست.' },
        { name: 'code', type: 'string', status: 'اختیاری', notes: '۱ تا ۴۰ کاراکتر، uppercase و یکتا؛ null مجاز نیست.' },
        { name: 'categoryId', type: 'uuid', status: 'اختیاری', notes: 'دسته‌بندی موجود و فعال؛ null مجاز نیست.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'null مجاز نیست.' },
      ],
      request: `PATCH /api/materials/2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Steel scrap (sorted)",
  "description": null
}`,
      response: `{
  "success": true,
  "data": {
    "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
    "name": "Steel scrap (sorted)",
    "code": "RM-SCRAP-01",
    "category": {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Foundry scrap",
      "code": "SCRAP",
      "isActive": true
    },
    "description": null,
    "isActive": true,
    "createdAt": "2026-12-04T08:20:00.000Z",
    "updatedAt": "2026-12-04T08:35:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Body نامعتبر، null برای فیلد غیرNullable یا UUID نامعتبر' },
        { status: '404', code: 'RAW_MATERIAL_NOT_FOUND', when: 'ماده وجود ندارد' },
        { status: '404', code: 'MATERIAL_CATEGORY_NOT_FOUND', when: 'دسته‌بندی جدید وجود ندارد' },
        { status: '409', code: 'MATERIAL_CATEGORY_INACTIVE', when: 'دسته‌بندی جدید غیرفعال است' },
        { status: '409', code: 'RAW_MATERIAL_CODE_TAKEN', when: 'کد جدید تکراری است' },
      ],
      notes: [
        'اگر مقدار <code dir="ltr">categoryId</code> تغییر نکند، Backend دسته‌بندی را دوباره اعتبارسنجی نمی‌کند؛ فقط تغییر واقعی بررسی می‌شود.',
        'تغییر نام یا کد ماده روی بچ‌های موجود اثر مخرب ندارد؛ بچ فقط شناسه ماده را نگه می‌دارد و پاسخ‌های بعدی نام جدید را نشان می‌دهند.',
        'برای غیرفعال‌سازی می‌توان از <code dir="ltr">isActive: false</code> یا DELETE استفاده کرد.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-delete-material',
      method: 'DELETE',
      path: '/api/materials/:id',
      title: 'غیرفعال‌سازی ماده اولیه',
      purpose:
        'ماده را غیرفعال می‌کند تا بچ جدید نپذیرد، بدون حذف رکورد یا از بین بردن بچ‌های موجود.',
      when: 'زمانی که ماده دیگر خریداری یا دریافت نمی‌شود.',
      returns: 'همان ماده با <code dir="ltr">isActive: false</code>.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه ماده.' }],
      request: `DELETE /api/materials/2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
    "name": "Steel scrap",
    "code": "RM-SCRAP-01",
    "category": {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Foundry scrap",
      "code": "SCRAP",
      "isActive": true
    },
    "description": null,
    "isActive": false,
    "createdAt": "2026-12-04T08:20:00.000Z",
    "updatedAt": "2026-12-04T08:45:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'RAW_MATERIAL_NOT_FOUND', when: 'ماده وجود ندارد' },
      ],
      notes: [
        'پس از غیرفعال‌سازی، <code dir="ltr">POST /api/materials/:materialId/batches</code> با ۴۰۹ <code dir="ltr">RAW_MATERIAL_INACTIVE</code> رد می‌شود.',
        'بچ‌های قبلی، آنالیزها و تراکنش‌های انبار همچنان قابل خواندن و استفاده‌اند؛ فقط دریافت جدید بسته می‌شود.',
        'این عملیات تکرارپذیر است و رکورد را حذف نمی‌کند. هیچ بازیابی یا حذف دائمی وجود ندارد.',
      ],
    })}

    <h2 id="material-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>وابسته به <a href="#/api-material-categories">دسته‌بندی مواد</a>؛ بدون دسته‌بندی فعال، ساخت ماده ممکن نیست.</li>
      <li>پیش‌نیاز <a href="#/api-batches">بچ‌های مواد</a> است؛ مسیر ساخت بچ شامل <code dir="ltr">materialId</code> است.</li>
      <li>بچ‌ها به آنالیز و انبار وصل می‌شوند، اما خود ماده هیچ رکورد آنالیز یا موجودی مستقیمی ندارد.</li>
    </ul>

    <h2 id="material-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>فهرست مواد با فیلتر دسته‌بندی، وضعیت و جستجو.</li>
      <li>فرم ساخت ماده با Combobox دسته‌بندی فعال.</li>
      <li>صفحه جزئیات ماده و فرم ویرایش.</li>
      <li>غیرفعال‌سازی با نمایش هشدار درباره بچ‌های موجود.</li>
      <li>اتصال «مشاهده بچ‌ها» به فهرست بچ‌های همان ماده.</li>
    </ol>
  `,
});
