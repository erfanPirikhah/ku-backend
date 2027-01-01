KD.page({
  id: 'api-inventory',
  title: 'موجودی انبار',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'موجودی از یک دفتر افزایش‌ناپذیر می‌آید: تراکنش IN، OUT و ADJUSTMENT. موجودی جاری هر بچ از جمع تراکنش‌ها قابل توضیح است و تراکنش ویرایش یا حذف نمی‌شود.',
  html: `
    <p>مانده دفتر انبار ممکن است شامل موجودی رزروشده باشد. مقدار آزاد را از <code>GET /api/operations/availability</code> بخوانید. برداشت از سهم رزرو با ۴۰۹ رد می‌شود. ثبت اجرای دستور، خروج انبار را نیز انجام می‌دهد.</p>
    <h2 id="inventory-intro">معرفی گروه</h2>
    <p>
      این گروه سه دیدگاه دارد: موجودی و سازگاری یک بچ، تاریخچه تراکنش‌های همان بچ، و خلاصه موجودی همه مواد.
      موجودی جاری هر بچ در ستون <code dir="ltr">currentQuantityKg</code> نگه داشته می‌شود، اما مقدار معتبر
      همان مجموع دفتر است: <code dir="ltr">ledgerQuantityKg</code>. فیلد
      <code dir="ltr">consistent</code> نشان می‌دهد این دو برابرند.
    </p>
    <p>
      دفتر انبار <strong>افزودنی</strong> است: هیچ Endpointای برای PATCH یا DELETE تراکنش وجود ندارد. برای
      اصلاح اشتباه، تراکنش <code dir="ltr">ADJUSTMENT</code> با مقدار علامت‌دار ثبت کنید.
    </p>

    <h2 id="inventory-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'GET', path: '/api/batches/:batchId/inventory', purpose: 'موجودی جاری و سازگاری دفتر یک بچ', input: 'Path: batchId', output: 'شیء موجودی بچ' },
      { method: 'GET', path: '/api/batches/:batchId/inventory-transactions', purpose: 'تاریخچه تراکنش‌های بچ', input: 'Path: batchId، Query: page, limit, type, from, to', output: '<code dir="ltr">{ items, meta }</code>' },
      { method: 'POST', path: '/api/batches/:batchId/inventory-transactions', purpose: 'ثبت تراکنش IN/OUT/ADJUSTMENT', input: 'Path: batchId، Body تراکنش', output: 'تراکنش ثبت‌شده' },
      { method: 'GET', path: '/api/inventory/summary', purpose: 'خلاصه موجودی همه مواد', input: 'ندارد', output: 'شیء <code dir="ltr">{ unit, generatedAt, materials }</code>' },
    ])}

    <h2 id="inventory-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-get-balance',
      method: 'GET',
      path: '/api/batches/:batchId/inventory',
      title: 'موجودی و سازگاری بچ',
      purpose:
        'موجودی اولیه، موجودی جاری، مجموع دفتر و وضعیت سازگاری یک بچ را برمی‌گرداند. هیچ صفحه‌بندی یا فیلتری ندارد.',
      when: 'هدر صفحه بچ، کارت موجودی، و بررسی سلامت داده پیش از خروج یا اصلاح.',
      returns:
        'شیء موجودی بچ شامل وضعیت تأیید، دو مقدار موجودی، مجموع دفتر و <code dir="ltr">consistent</code>.',
      pathParams: [{ name: 'batchId', type: 'uuid', required: true, notes: 'شناسه بچ.' }],
      request: `GET /api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d/inventory HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "batchId": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    "material": {
      "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
      "name": "Steel scrap",
      "code": "RM-SCRAP-01"
    },
    "status": "APPROVED",
    "isApprovedInventory": true,
    "initialQuantityKg": 1000.5,
    "currentQuantityKg": 1210.25,
    "ledgerQuantityKg": 1210.25,
    "consistent": true,
    "checkedAt": "2026-12-04T08:35:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'MATERIAL_BATCH_NOT_FOUND', when: 'بچ وجود ندارد' },
      ],
      notes: [
        '<code dir="ltr">isApprovedInventory</code> فقط وقتی true است که وضعیت بچ <code dir="ltr">APPROVED</code> باشد؛ به‌معنای مجاز بودن خروج است.',
        '<code dir="ltr">consistent: false</code> یعنی موجودی ذخیره‌شده با مجموع دفتر برابر نیست. این وضعیت باید به‌عنوان هشدار داده نمایش داده شود، نه اصلاح خودکار.',
        '<code dir="ltr">checkedAt</code> زمان محاسبه پاسخ است و ذخیره نمی‌شود.',
        'این Endpoint هیچ موجودی «قابل استفاده» جدا از کل موجودی برنمی‌گرداند؛ اگر بچ APPROVED نباشد، کل موجودی آن غیرقابل مصرف است.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-transactions',
      method: 'GET',
      path: '/api/batches/:batchId/inventory-transactions',
      title: 'تاریخچه تراکنش‌های بچ',
      purpose:
        'دفتر انبار بچ را با فیلتر نوع و بازه زمانی برمی‌گرداند. ترتیب: زمان رخداد نزولی، سپس زمان ایجاد نزولی.',
      when: 'صفحه تاریخچه انبار یا بازبینی سازگاری موجودی.',
      returns: 'شیء <code dir="ltr">{ items, meta }</code> با تراکنش‌ها.',
      pathParams: [{ name: 'batchId', type: 'uuid', required: true, notes: 'شناسه بچ.' }],
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'type', type: 'enum', required: false, notes: '<code dir="ltr">IN</code>، <code dir="ltr">OUT</code> یا <code dir="ltr">ADJUSTMENT</code>.' },
        { name: 'from', type: 'ISO 8601 string', required: false, notes: 'فقط تراکنش‌های با <code dir="ltr">occurredAt</code> بزرگ‌تر یا مساوی این زمان.' },
        { name: 'to', type: 'ISO 8601 string', required: false, notes: 'فقط تراکنش‌های با <code dir="ltr">occurredAt</code> کوچک‌تر یا مساوی این زمان.' },
      ],
      request: `GET /api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d/inventory-transactions?page=1&limit=20&type=OUT&from=2026-12-01T00:00:00.000Z HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "d4e5f6a7-b8c9-4d0e-8f1a-2b3c4d5e6f70",
        "batchId": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        "type": "OUT",
        "quantityKg": 40.25,
        "signedQuantityKg": -40.25,
        "occurredAt": "2026-12-04T08:34:00.000Z",
        "reason": "Charged to furnace",
        "referenceCode": null,
        "createdAt": "2026-12-04T08:34:00.050Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر، type نامعتبر، from/to نامعتبر یا Query ناشناخته' },
        { status: '404', code: 'MATERIAL_BATCH_NOT_FOUND', when: 'بچ وجود ندارد' },
      ],
      notes: [
        '<code dir="ltr">quantityKg</code> برای IN و OUT همیشه مثبت است؛ جهت را از <code dir="ltr">type</code> یا <code dir="ltr">signedQuantityKg</code> بگیرید.',
        '<code dir="ltr">from</code> و <code dir="ltr">to</code> هر دو شامل مرز بازه هستند (<code dir="ltr">&gt;=</code> و <code dir="ltr">&lt;=</code>).',
        'تراکنش افتتاحیه بچ با <code dir="ltr">referenceCode</code> برابر شماره بچ و دلیل «Opening inventory for batch ...» در همین فهرست دیده می‌شود.',
        'هیچ Endpointی برای دریافت یک تراکنش با شناسه وجود ندارد؛ فقط فهرست تاریخچه.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-create-transaction',
      method: 'POST',
      path: '/api/batches/:batchId/inventory-transactions',
      title: 'ثبت تراکنش انبار',
      purpose:
        'یک رکورد IN، OUT یا ADJUSTMENT ثبت می‌کند، موجودی بچ را در همان تراکنش دیتابیس به‌روز می‌کند و از منفی شدن موجودی جلوگیری می‌کند.',
      when: 'دریافت تکمیلی، خروج برای مصرف، یا اصلاح موجودی به‌دلیل خطای توزین/ثبت.',
      returns:
        'تراکنش ثبت‌شده به‌همراه <code dir="ltr">signedQuantityKg</code> محاسبه‌شده.',
      pathParams: [{ name: 'batchId', type: 'uuid', required: true, notes: 'شناسه بچ.' }],
      body: [
        { name: 'type', type: 'enum', status: 'اجباری', notes: '<code dir="ltr">IN</code>، <code dir="ltr">OUT</code> یا <code dir="ltr">ADJUSTMENT</code>.' },
        { name: 'quantityKg', type: 'number', status: 'اجباری', notes: 'بین ۱- میلیارد و ۱ میلیارد؛ حداکثر ۳ رقم اعشار. IN/OUT باید مثبت باشند؛ ADJUSTMENT باید غیرصفر و علامت‌دار باشد.' },
        { name: 'occurredAt', type: 'ISO 8601 string', status: 'اختیاری', notes: 'پیش‌فرض زمان سرور؛ می‌تواند گذشته باشد اما آینده نه.' },
        { name: 'reason', type: 'string', status: 'اجباری', notes: 'پس از trim باید ۱ تا ۵۰۰ کاراکتر باشد.' },
        { name: 'referenceCode', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۶۴ کاراکتر؛ رشته خالی به null تبدیل می‌شود.' },
      ],
      request: `POST /api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d/inventory-transactions HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "type": "OUT",
  "quantityKg": 40.25,
  "reason": "Charged to furnace",
  "referenceCode": "MELT-1042"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "d4e5f6a7-b8c9-4d0e-8f1a-2b3c4d5e6f70",
    "batchId": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    "type": "OUT",
    "quantityKg": 40.25,
    "signedQuantityKg": -40.25,
    "occurredAt": "2026-12-04T08:34:00.000Z",
    "reason": "Charged to furnace",
    "referenceCode": "MELT-1042",
    "createdAt": "2026-12-04T08:34:00.050Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Validation نامعتبر یا فیلد ناشناخته' },
        { status: '400', code: 'INVALID_QUANTITY', when: 'IN/OUT با مقدار صفر یا منفی، یا ADJUSTMENT با مقدار صفر' },
        { status: '404', code: 'MATERIAL_BATCH_NOT_FOUND', when: 'بچ وجود ندارد' },
        { status: '409', code: 'BATCH_NOT_APPROVED', when: 'OUT یا ADJUSTMENT منفی روی بچی که وضعیت آن APPROVED نیست' },
        { status: '409', code: 'INSUFFICIENT_INVENTORY', when: 'موجودی کافی نیست و موجودی بعد از تراکنش منفی می‌شود' },
      ],
      notes: [
        'برای OUT مقدار مثبت بفرستید؛ Backend خودش آن را منفی ثبت می‌کند. ارسال مقدار منفی برای OUT خطای ۴۰۰ می‌دهد.',
        'برای ADJUSTMENT علامت را خودتان تعیین می‌کنید: مقدار مثبت افزایش و مقدار منفی کاهش است. مقدار صفر پذیرفته نمی‌شود.',
        'قانون مصرف: OUT و ADJUSTMENT منفی فقط روی بچ <code dir="ltr">APPROVED</code> مجازند. IN و ADJUSTMENT مثبت روی همه وضعیت‌ها مجازند.',
        'موجودی بعد از تراکنش نمی‌تواند منفی شود؛ در این حالت ۴۰۹ <code dir="ltr">INSUFFICIENT_INVENTORY</code> برمی‌گردد و هیچ رکوردی ثبت نمی‌شود.',
        '<code dir="ltr">occurredAt</code> آینده رد می‌شود؛ برای ثبت گذشته، زمان واقعی رخداد را بفرستید.',
        'این عملیات قفل نوشتن روی ردیف بچ می‌گیرد؛ دو خروج هم‌زمان نمی‌توانند موجودی یکسان را دوبار مصرف کنند.',
        'پس از ثبت، فهرست تاریخچه و موجودی را دوباره بخوانید؛ پاسخ تراکنش موجودی جدید را برنمی‌گرداند.',
        'هیچ راهی برای ویرایش یا حذف این تراکنش وجود ندارد؛ اصلاح فقط با تراکنش معکوس/ADJUSTMENT ممکن است.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-inventory-summary',
      method: 'GET',
      path: '/api/inventory/summary',
      title: 'خلاصه موجودی همه مواد',
      purpose:
        'موجودی جاری را بر اساس ماده اولیه تجمیع می‌کند و برای هر ماده، جمع کل و جمع به‌تفکیک وضعیت بچ را برمی‌گرداند.',
      when: 'داشبورد انبار، نمای کلی موجودی کارخانه، یا فهرست موادی که بچ دارند.',
      returns:
        'شیء دارای واحد <code dir="ltr">kg</code>، زمان تولید و آرایه <code dir="ltr">materials</code>؛ بدون صفحه‌بندی.',
      request: `GET /api/inventory/summary HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "unit": "kg",
    "generatedAt": "2026-12-04T08:36:00.000Z",
    "materials": [
      {
        "materialId": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
        "code": "RM-SCRAP-01",
        "name": "Steel scrap",
        "isActive": true,
        "batchCount": 1,
        "totalQuantityKg": 1210.25,
        "approvedQuantityKg": 1210.25,
        "quantitiesByStatus": {
          "APPROVED": 1210.25,
          "CONDITIONAL": 0,
          "QUARANTINE": 0,
          "NO_VALID_INFORMATION": 0
        }
      }
    ]
  }
}`,
      errors: [
        { status: '500', code: 'INTERNAL_ERROR', when: 'خطای پیش‌بینی‌نشده دیتابیس یا پردازش' },
      ],
      notes: [
        'همه مواد، حتی مواد بدون بچ و مواد غیرفعال، در این آرایه می‌آیند؛ مقدارهایشان صفر است. برای فیلتر، از <code dir="ltr">isActive</code> یا <code dir="ltr">batchCount</code> استفاده کنید.',
        'ترتیب آرایه بر اساس نام ماده صعودی است.',
        'چهار کلید <code dir="ltr">quantitiesByStatus</code> همیشه حاضرند، حتی اگر مقدارشان صفر باشد.',
        '<code dir="ltr">totalQuantityKg</code> جمع موجودی همه بچ‌هاست؛ <code dir="ltr">approvedQuantityKg</code> فقط جمع بچ‌های APPROVED است.',
        'این Endpoint تاریخچه یا نمودار نمی‌سازد؛ فقط یک Snapshot لحظه‌ای است.',
      ],
    })}

    <h2 id="inventory-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>وابسته به <a href="#/api-batches">بچ</a>؛ همه مسیرها به <code dir="ltr">batchId</code> نیاز دارند.</li>
      <li>وضعیت بچ تعیین می‌کند آیا خروج مجاز است یا نه؛ برای تغییر وضعیت از PATCH بچ استفاده کنید.</li>
      <li>ساخت بچ با مقدار اولیه، یک تراکنش <code dir="ltr">IN</code> ایجاد می‌کند؛ بنابراین دفتر و موجودی از ابتدا هم‌خوان‌اند.</li>
      <li>خلاصه موجودی به بچ‌های همه مواد نگاه می‌کند و برای داشبورد سطح بالا مناسب است.</li>
    </ul>

    <h2 id="inventory-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>نمایش موجودی یک بچ و وضعیت سازگاری.</li>
      <li>نمایش تاریخچه تراکنش‌ها با فیلتر نوع و بازه.</li>
      <li>فرم ثبت IN/OUT/ADJUSTMENT با قواعد علامت و وضعیت بچ.</li>
      <li>مدیریت خطاهای ۴۰۹ (نبود موجودی/عدم تأیید) و بازخوانی موجودی پس از ثبت.</li>
      <li>داشبورد خلاصه موجودی بر اساس مواد.</li>
    </ol>
  `,
});
