KD.page({
  id: 'api-analyses',
  title: 'آنالیزهای شیمیایی',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'هر آنالیز، یک مقدار عنصر برای یک بچ است و فقط افزودنی است: ویرایش و حذف ندارد. نماد عنصر در آنالیز به کاتالوگ عناصر Foreign Key ندارد و اعتبارسنجی آن فقط قالب ۱ تا ۳ حرف است.',
  html: `
    <h2 id="analysis-intro">معرفی گروه</h2>
    <p>
      آنالیز شیمیایی، درصد اندازه‌گیری‌شده یک عنصر در یک بچ مشخص را ثبت می‌کند. رکوردها
      <strong>افزودنی</strong> هستند: هیچ Endpointای برای PATCH یا DELETE آنالیز وجود ندارد. اگر اندازه‌گیری
      اشتباه بود یا آنالیز جدیدی انجام شد، باید رکورد جدید ثبت شود تا تاریخچه کامل باقی بماند.
    </p>
    <p>
      نکته مهم دامنه‌ای: <code dir="ltr">elementSymbol</code> یک رشته ۱ تا ۳ حرفی است که به uppercase
      نرمال می‌شود و به جدول <code dir="ltr">chemical_elements</code> وصل نیست. یعنی می‌توان آنالیز گوگرد
      (<code dir="ltr">S</code>) را ثبت کرد، حتی اگر عنصر <code dir="ltr">S</code> در کاتالوگ عناصر تعریف
      نشده باشد. عنصر تعریف‌نشده به‌معنای «صفر» نیست؛ فقط در آنالیز وجود ندارد.
    </p>
    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>هیچ محاسبه‌ای روی آنالیز انجام نمی‌شود</span></div>
      <div>
        Backend هیچ جمع‌بندی، مقایسه با محدوده گرید، تشخیص انحراف یا پیشنهاد اصلاحی انجام نمی‌دهد. Frontend
        می‌تواند برای نمایش، آنالیزها را کنار محدوده‌های گرید قرار دهد، اما نباید نتیجه‌گیری متالورژیکی را
        به Backend نسبت دهد.
      </div>
    </div>

    <h2 id="analysis-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/batches/:batchId/analyses', purpose: 'ثبت رکورد آنالیز برای یک بچ', input: 'Path: batchId، Body آنالیز', output: 'رکورد آنالیز' },
      { method: 'GET', path: '/api/batches/:batchId/analyses', purpose: 'تاریخچه آنالیزهای یک بچ', input: 'Path: batchId، Query: page, limit, elementSymbol, validityStatus, source', output: '<code dir="ltr">{ items, meta }</code>' },
      { method: 'GET', path: '/api/analyses/:id', purpose: 'دریافت یک رکورد آنالیز', input: 'Path: id', output: 'رکورد آنالیز' },
    ])}

    <h2 id="analysis-enums">مقادیر Enum</h2>
    ${KD.table(
      ['فیلد', 'مقادیر مجاز', 'توضیح'],
      [
        ['<code dir="ltr">source</code>', '<code dir="ltr">SUPPLIER_CERTIFICATE</code>، <code dir="ltr">LABORATORY</code>، <code dir="ltr">MANUAL_ENTRY</code>، <code dir="ltr">OTHER</code>', 'منبع آنالیز؛ اجباری.'],
        ['<code dir="ltr">validityStatus</code>', '<code dir="ltr">VALID</code>، <code dir="ltr">INVALID</code>، <code dir="ltr">PENDING</code>', 'اعتبار صریح؛ اجباری و بدون پیش‌فرض. PENDING یعنی «هنوز تأیید نشده».'],
      ],
    )}

    <h2 id="analysis-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-analysis',
      method: 'POST',
      path: '/api/batches/:batchId/analyses',
      title: 'ثبت آنالیز شیمیایی',
      purpose:
        'یک رکورد اندازه‌گیری عنصر برای بچ ثبت می‌کند. نماد عنصر uppercase و درصد به ۴ رقم اعشار گرد می‌شود.',
      when: 'پس از دریافت نتیجه آزمایشگاه، گواهی تأمین‌کننده یا ورود دستی.',
      returns: 'رکورد آنالیز ثبت‌شده با زمان ایجاد.',
      pathParams: [{ name: 'batchId', type: 'uuid', required: true, notes: 'شناسه بچ موجود.' }],
      body: [
        { name: 'elementSymbol', type: 'string', status: 'اجباری', notes: 'پس از trim و uppercase باید ۱ تا ۳ حرف باشد (<code dir="ltr">^[A-Z]{1,3}$</code>)؛ فهرست ثابت عناصر وجود ندارد.' },
        { name: 'percentage', type: 'number', status: 'اجباری', notes: 'بین ۰ و ۱۰۰؛ حداکثر ۴ رقم اعشار؛ به مقیاس ۴ گرد می‌شود.' },
        { name: 'analysisDate', type: 'string (date)', status: 'اجباری', notes: 'تاریخ تقویمی معتبر با قالب <code dir="ltr">YYYY-MM-DD</code>.' },
        { name: 'source', type: 'enum', status: 'اجباری', notes: 'یکی از چهار منبع جدول بالا.' },
        { name: 'validityStatus', type: 'enum', status: 'اجباری', notes: 'یکی از <code dir="ltr">VALID/INVALID/PENDING</code>؛ هیچ مقدار پیش‌فرضی ندارد.' },
        { name: 'notes', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی به null تبدیل می‌شود.' },
      ],
      request: `POST /api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d/analyses HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "elementSymbol": "si",
  "percentage": 2.15,
  "analysisDate": "2026-12-01",
  "source": "LABORATORY",
  "validityStatus": "VALID",
  "notes": "Sample from supplier"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "batchId": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    "elementSymbol": "SI",
    "percentage": 2.15,
    "analysisDate": "2026-12-01",
    "source": "LABORATORY",
    "validityStatus": "VALID",
    "notes": "Sample from supplier",
    "createdAt": "2026-12-04T08:30:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'نماد غیر ۱ تا ۳ حرف، درصد خارج بازه یا بیش از ۴ اعشار، تاریخ نامعتبر، enum نامعتبر، نبود validityStatus یا فیلد ناشناخته' },
        { status: '404', code: 'MATERIAL_BATCH_NOT_FOUND', when: 'بچ با batchId وجود ندارد' },
      ],
      notes: [
        'نمادهای یک و دو حرفی نیز معتبرند؛ پاسخ همیشه uppercase است. برای نمایش، همان مقدار پاسخ را ذخیره کنید.',
        'اعتبار <code dir="ltr">validityStatus</code> را هرگز از سمت Frontend پیش‌فرض نکنید؛ اگر کاربر انتخاب نکرده، فرم را ارسال نکنید.',
        '<code dir="ltr">analysisDate</code> فقط از نظر تاریخ تقویمی اعتبارسنجی می‌شود؛ Backend محدودیت «آینده نبودن» برای این فیلد اعمال نمی‌کند.',
        'درصد ۰ معتبر است و به‌معنای اندازه‌گیری صفر است؛ آن را با «عنصر ثبت‌نشده» اشتباه نگیرید.',
        'برای اصلاح، رکورد جدید ثبت کنید. رکورد قبلی با همان عنصر و تاریخ حذف نمی‌شود.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-analyses',
      method: 'GET',
      path: '/api/batches/:batchId/analyses',
      title: 'فهرست آنالیزهای بچ',
      purpose:
        'تاریخچه آنالیزهای بچ را با فیلتر عنصر، اعتبار و منبع برمی‌گرداند. ترتیب: تاریخ آنالیز نزولی، سپس زمان ایجاد نزولی.',
      when: 'صفحه تاریخچه آنالیز بچ یا نمودار روند عناصر.',
      returns: 'شیء <code dir="ltr">{ items, meta }</code> با رکوردهای آنالیز.',
      pathParams: [{ name: 'batchId', type: 'uuid', required: true, notes: 'شناسه بچ.' }],
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'elementSymbol', type: 'string', required: false, notes: 'پس از trim و uppercase باید ۱ تا ۳ حرف باشد؛ فیلتر دقیق روی نماد.' },
        { name: 'validityStatus', type: 'enum', required: false, notes: 'یکی از <code dir="ltr">VALID/INVALID/PENDING</code>.' },
        { name: 'source', type: 'enum', required: false, notes: 'یکی از چهار منبع آنالیز.' },
      ],
      request: `GET /api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d/analyses?page=1&limit=20&elementSymbol=si&validityStatus=VALID HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
        "batchId": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        "elementSymbol": "SI",
        "percentage": 2.15,
        "analysisDate": "2026-12-01",
        "source": "LABORATORY",
        "validityStatus": "VALID",
        "notes": "Sample from supplier",
        "createdAt": "2026-12-04T08:30:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر، نماد نامعتبر، enum نامعتبر یا Query ناشناخته' },
        { status: '404', code: 'MATERIAL_BATCH_NOT_FOUND', when: 'بچ وجود ندارد' },
      ],
      notes: [
        'فیلتر <code dir="ltr">elementSymbol</code> دقیق است، نه جستجوی جزئی؛ <code dir="ltr">si</code> به <code dir="ltr">SI</code> تبدیل و با همان نماد مقایسه می‌شود.',
        'چون رکوردها افزودنی هستند، ممکن است برای یک عنصر چند رکورد با تاریخ‌های مختلف وجود داشته باشد. برای نمایش «آخرین مقدار»، بر اساس <code dir="ltr">analysisDate</code> و سپس <code dir="ltr">createdAt</code> مرتب‌سازی سمت کلاینت انجام دهید.',
        'عنصرهایی که اصلاً رکورد ندارند در پاسخ نیستند؛ Backend آن‌ها را با مقدار صفر برنمی‌گرداند.',
        'برای نمایش «آنالیز معتبر»، فیلتر <code dir="ltr">validityStatus=VALID</code> را اعمال کنید؛ رکورد PENDING یا INVALID به‌طور خودکار حذف نمی‌شود.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-analysis',
      method: 'GET',
      path: '/api/analyses/:id',
      title: 'دریافت رکورد آنالیز',
      purpose: 'یک رکورد آنالیز را با شناسه آن برمی‌گرداند.',
      when: 'باز کردن جزئیات یک ردیف تاریخچه یا نمایش منبع و توضیح آن.',
      returns: 'رکورد آنالیز، مستقل از بچ والد.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه رکورد آنالیز.' }],
      request: `GET /api/analyses/a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "batchId": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    "elementSymbol": "SI",
    "percentage": 2.15,
    "analysisDate": "2026-12-01",
    "source": "LABORATORY",
    "validityStatus": "VALID",
    "notes": "Sample from supplier",
    "createdAt": "2026-12-04T08:30:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'CHEMICAL_ANALYSIS_NOT_FOUND', when: 'رکورد آنالیز وجود ندارد' },
      ],
      notes: [
        'این Endpoint فقط <code dir="ltr">batchId</code> را برمی‌گرداند، نه شیء بچ؛ برای نمایش شماره بچ، آن را از فهرست یا Endpoint بچ بگیرید.',
        'رکورد آنالیز فیلد <code dir="ltr">updatedAt</code> ندارد، چون هیچ ویرایشی مجاز نیست.',
      ],
    })}

    <h2 id="analysis-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>وابسته به <a href="#/api-batches">بچ</a>؛ ثبت آنالیز برای بچ ناموجود ۴۰۴ می‌دهد.</li>
      <li>به <a href="#/api-elements">کاتالوگ عناصر</a> وابسته نیست؛ نماد عنصر یک رشته آزاد با قالب محدود است.</li>
      <li>هیچ APIای برای اتصال آنالیز به محدوده گرید یا مقایسه آن‌ها وجود ندارد؛ این کار در صورت نیاز، سمت Frontend و فقط برای نمایش است.</li>
      <li>موجودی انبار و آنالیز، دو مسیر مستقل روی یک بچ هستند.</li>
    </ul>

    <h2 id="analysis-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>نمایش فهرست آنالیزهای بچ با فیلتر عنصر و اعتبار.</li>
      <li>فرم ثبت آنالیز با انتخاب اجباری منبع و اعتبار.</li>
      <li>صفحه جزئیات رکورد.</li>
      <li>نمای روند/گروه‌بندی عناصر بر اساس داده موجود (بدون ادعای محاسبه سمت Backend).</li>
      <li>نمایش هشدار «اصلاح با رکورد جدید» در UI، چون ویرایش وجود ندارد.</li>
    </ol>
  `,
});
