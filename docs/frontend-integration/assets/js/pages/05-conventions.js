KD.page({
  id: 'conventions',
  title: 'قراردادهای API',
  eyebrow: 'شروع',
  group: 'شروع',
  summary:
    'قبل از ساخت لایه ارتباطی، این قراردادها را ثابت در نظر بگیرید: پیشوند مسیر، ساختار پاسخ موفق و خطا، صفحه‌بندی، فرمت UUID و تاریخ، اعداد اعشاری، تفاوت null و حذف‌نشده، و رفتار واقعی PATCH.',
  html: `
    <h2 id="base-url">Base URL و API Prefix</h2>
    <p>
      همه مسیرها یک پیشوند سراسری دارند که از متغیر <code dir="ltr">API_PREFIX</code> می‌آید. مقدار پیش‌فرض
      <code dir="ltr">api</code> است. اگر این مقدار تغییر کند، همه مسیرها و مسیر Swagger هم تغییر می‌کنند.
    </p>
    ${KD.codeBlock({
      lang: 'http',
      label: 'نمونه درخواست با Base URL پیش‌فرض',
      code: `GET /api/materials?page=1&limit=20 HTTP/1.1
Host: localhost:3000
Accept: application/json`,
    })}
    <ul>
      <li>Base URL توسعه: <code dir="ltr">http://localhost:3000/api</code></li>
      <li>Swagger UI: <code dir="ltr">http://localhost:3000/api/docs</code></li>
      <li>OpenAPI JSON: <code dir="ltr">http://localhost:3000/api/docs-json</code></li>
      <li>هیچ نسخه‌بندی مسیر مانند <code dir="ltr">/v1</code> وجود ندارد؛ نسخه API فقط در <code dir="ltr">info.version</code> سند OpenAPI و <code dir="ltr">package.json</code> آمده است.</li>
    </ul>

    <h2 id="methods">HTTP Methodها</h2>
    ${KD.table(
      ['Method', 'کاربرد در این API', 'کد موفق', 'Body درخواست'],
      [
        ['<span class="method method-get">GET</span>', 'خواندن یک منبع یا فهرست', '<code dir="ltr">200</code>', 'ندارد'],
        ['<span class="method method-post">POST</span>', 'ساخت منبع یا ثبت رکورد جدید', '<code dir="ltr">201</code>', 'دارد'],
        ['<span class="method method-patch">PATCH</span>', 'ویرایش جزئی منبع موجود', '<code dir="ltr">200</code>', 'دارد'],
        ['<span class="method method-delete">DELETE</span>', 'غیرفعال‌سازی منبع یا حذف محدوده عنصر', '<code dir="ltr">200</code>', 'ندارد'],
      ],
    )}
    <div class="callout callout-warn">
      <div class="callout-title">${KD.icons.warn}<span>هیچ Endpointای با PUT وجود ندارد</span></div>
      <div>
        تمام ویرایش‌ها با <code dir="ltr">PATCH</code> انجام می‌شوند. فراخوانی <code dir="ltr">PUT</code> روی
        مسیرهای موجود به ۴۰۴ می‌رسد، نه به یک عملیات جایگزینی کامل. همچنین هیچ Endpointای
        <code dir="ltr">204 No Content</code> برنمی‌گرداند.
      </div>
    </div>

    <h2 id="request-format">فرمت ارسال Request</h2>
    <ul>
      <li>Body درخواست‌های <code dir="ltr">POST</code> و <code dir="ltr">PATCH</code> باید JSON باشد و Header <code dir="ltr">Content-Type: application/json</code> داشته باشد.</li>
      <li>Body باید یک شیء JSON باشد؛ آرایه، رشته یا مقدار خالی به‌عنوان Body معتبر نیست.</li>
      <li>هیچ Header احراز هویت، API Key یا Cookie لازم نیست؛ در نسخه فعلی احراز هویت پیاده‌سازی نشده است.</li>
      <li>ارسال فیلد ناشناخته در Body با خطای ۴۰۰ رد می‌شود (نه اینکه نادیده گرفته شود).</li>
      <li>نام فیلدها حساس به حروف است و باید دقیقاً مطابق مستند باشد (camelCase).</li>
    </ul>
    ${KD.codeBlock({
      lang: 'http',
      label: 'ساختار یک درخواست نوشتنی',
      code: `POST /api/material-categories HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Foundry scrap",
  "code": "SCRAP",
  "description": "Clean foundry scrap"
}`,
    })}

    <h2 id="success-response">ساختار پاسخ موفق</h2>
    <p>
      همه پاسخ‌های موفق، از جمله پاسخ Health، داخل پوشش یکسان زیر برمی‌گردند. مقدار
      <code dir="ltr">success</code> همیشه <code dir="ltr">true</code> است و نتیجه واقعی در
      <code dir="ltr">data</code> قرار دارد.
    </p>
    ${KD.codeBlock({
      lang: 'json',
      label: 'پاسخ موفق تک‌منبعی',
      code: `{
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
    })}
    <p>
      پاسخ‌های فهرست، یک شیء <code dir="ltr">{ items, meta }</code> در <code dir="ltr">data</code> دارند؛
      به‌جز فهرست محدوده‌های گرید که <code dir="ltr">data</code> آن یک آرایه خالص است.
    </p>
    ${KD.codeBlock({
      lang: 'json',
      label: 'پاسخ موفق فهرست صفحه‌بندی‌شده',
      code: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
        "name": "Steel scrap",
        "code": "RM-SCRAP-01",
        "isActive": true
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
    })}

    <h2 id="error-response">ساختار پاسخ خطا</h2>
    <p>
      همه خطاها، حتی ۴۰۴ مسیر ناشناخته، ساختار ثابت زیر را دارند. برای نمایش به کاربر بهتر است بر اساس
      <code dir="ltr">error.code</code> تصمیم بگیرید، نه متن انگلیسی <code dir="ltr">message</code>.
    </p>
    ${KD.codeBlock({
      lang: 'json',
      label: 'پاسخ خطای دامنه (۴۰۹)',
      code: `{
  "success": false,
  "error": {
    "statusCode": 409,
    "code": "MATERIAL_CATEGORY_CODE_TAKEN",
    "message": "Material category code 'SCRAP' is already in use"
  },
  "timestamp": "2026-12-04T08:15:00.000Z",
  "path": "/api/material-categories"
}`,
    })}
    <p>
      در خطاهای اعتبارسنجی درخواست، <code dir="ltr">error.message</code> برابر
      <code dir="ltr">"Validation failed"</code> است و جزئیات در آرایه <code dir="ltr">details</code> می‌آید:
    </p>
    ${KD.codeBlock({
      lang: 'json',
      label: 'پاسخ خطای اعتبارسنجی (۴۰۰)',
      code: `{
  "success": false,
  "error": {
    "statusCode": 400,
    "code": "BAD_REQUEST",
    "message": "Validation failed",
    "details": [
      { "message": "name must be longer than or equal to 1 characters" },
      { "message": "code may contain upper-case letters, digits, hyphen and underscore only" }
    ]
  },
  "timestamp": "2026-12-04T08:15:00.000Z",
  "path": "/api/grades"
}`,
    })}
    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>فیلد <code dir="ltr">field</code> در details پر نمی‌شود</span></div>
      <div>
        قرارداد <code dir="ltr">ApiErrorDetail</code> یک فیلد اختیاری <code dir="ltr">field</code> دارد، اما
        فیلتر خطای فعلی فقط <code dir="ltr">{ message }</code> تولید می‌کند. برای نگاشت خطا به فیلد فرم، از
        متن پیام یا اعتبارسنجی سمت Frontend استفاده کنید و به وجود <code dir="ltr">field</code> وابسته نشوید.
      </div>
    </div>

    <h2 id="status-codes">HTTP Status Codeهای مهم</h2>
    ${KD.table(
      ['Status', 'معنا در این API', 'نمونه code'],
      [
        ['<code dir="ltr">200</code>', 'خواندن موفق، ویرایش موفق یا غیرفعال‌سازی موفق', '—'],
        ['<code dir="ltr">201</code>', 'ساخت منبع یا ثبت رکورد جدید', '—'],
        ['<code dir="ltr">400</code>', 'خطای اعتبارسنجی، UUID نامعتبر، Body نامعتبر یا نقض قانون ورودی', '<code dir="ltr">BAD_REQUEST</code>، <code dir="ltr">INVALID_QUANTITY</code>، <code dir="ltr">IMMUTABLE_QUANTITY</code>، <code dir="ltr">INVALID_COMPOSITION_LIMIT</code>'],
        ['<code dir="ltr">404</code>', 'منبع وجود ندارد یا مسیر اشتباه است', 'مثل <code dir="ltr">GRADE_NOT_FOUND</code> یا <code dir="ltr">NOT_FOUND</code> برای مسیر ناشناخته'],
        ['<code dir="ltr">409</code>', 'تعارض با وضعیت فعلی داده', 'مثل <code dir="ltr">GRADE_CODE_TAKEN</code>، <code dir="ltr">BATCH_NOT_APPROVED</code>، <code dir="ltr">INSUFFICIENT_INVENTORY</code>'],
        ['<code dir="ltr">500</code>', 'خطای پیش‌بینی‌نشده سرور', '<code dir="ltr">INTERNAL_ERROR</code>'],
        ['<code dir="ltr">503</code>', 'دیتابیس در Health در دسترس نیست', '<code dir="ltr">DATABASE_UNAVAILABLE</code>'],
      ],
    )}
    <p>
      ۴۰۱ و ۴۰۳ در این نسخه استفاده نمی‌شوند، چون احراز هویت و سطح دسترسی وجود ندارد. ۴۲۲ نیز هرچند در
      نقشه کدهای فیلتر تعریف شده، هیچ Endpointی آن را برنمی‌گرداند.
    </p>

    <h2 id="validation">Validationها و رفتار ورودی</h2>
    <p>
      <code dir="ltr">ValidationPipe</code> به‌صورت سراسری با گزینه‌های <code dir="ltr">whitelist</code>،
      <code dir="ltr">forbidNonWhitelisted</code> و <code dir="ltr">transform</code> فعال است. نتیجه عملی:
    </p>
    <ul>
      <li>فیلد ناشناخته در Body یا Query باعث ۴۰۰ می‌شود؛ فیلدها بی‌صدا حذف نمی‌شوند.</li>
      <li>رشته‌ها در بسیاری از DTOها trim می‌شوند؛ کدها (مانند <code dir="ltr">code</code> و <code dir="ltr">symbol</code>) به حروف بزرگ تبدیل می‌شوند.</li>
      <li>اعداد Body باید JSON number باشند؛ ارسال <code dir="ltr">"100"</code> به‌جای <code dir="ltr">100</code> برای فیلد عددی معتبر نیست.</li>
      <li>اعتبارسنجی تاریخ تقویمی مستقل انجام می‌شود؛ مثلاً <code dir="ltr">2026-02-31</code> رد می‌شود.</li>
      <li>همه پیام‌های اعتبارسنجی انگلیسی هستند؛ رابط کاربری باید بر اساس فیلد و code، پیام فارسی خودش را بسازد.</li>
    </ul>

    <h2 id="query-params">ارسال Query Parameterها</h2>
    <ul>
      <li>پارامترها در URL و به‌صورت <code dir="ltr">?key=value</code> ارسال می‌شوند؛ هیچ Endpointای Query را در Body نمی‌پذیرد.</li>
      <li><code dir="ltr">isActive</code> فقط مقادیر رشته‌ای <code dir="ltr">true</code> یا <code dir="ltr">false</code> را می‌پذیرد. مقدار خالی (<code dir="ltr">?isActive=</code>) به‌معنای «بدون فیلتر» است.</li>
      <li><code dir="ltr">search</code> جستجوی جزئی و غیرحساس به بزرگی/کوچکی حروف است (در سرویس از <code dir="ltr">ILIKE</code> استفاده می‌شود) و حداکثر طول آن به همان فیلد DTO محدود است.</li>
      <li>هیچ پارامتر <code dir="ltr">sort</code>، <code dir="ltr">order</code> یا <code dir="ltr">fields</code> وجود ندارد؛ ترتیب هر فهرست در Backend ثابت است.</li>
      <li>هیچ پارامتر جستجوی سراسری یا فیلتر بازه عددی وجود ندارد؛ فقط فیلترهای مستندشده در هر گروه.</li>
    </ul>

    <h2 id="pagination">Pagination</h2>
    <p>
      همه فهرست‌ها به‌جز «محدوده عناصر گرید» و «خلاصه موجودی» صفحه‌بندی می‌شوند. شکل پارامترها:
    </p>
    ${KD.table(
      ['پارامتر', 'نوع', 'پیش‌فرض', 'محدودیت'],
      [
        ['<code dir="ltr">page</code>', 'عدد صحیح', '<code dir="ltr">1</code>', 'حداقل ۱ و مبنای یک'],
        ['<code dir="ltr">limit</code>', 'عدد صحیح', '<code dir="ltr">20</code>', 'حداقل ۱ و حداکثر ۱۰۰'],
      ],
    )}
    ${KD.codeBlock({
      lang: 'http',
      label: 'درخواست صفحه دوم',
      code: `GET /api/grades?page=2&limit=10&isActive=true HTTP/1.1
Host: localhost:3000`,
    })}
    ${KD.codeBlock({
      lang: 'json',
      label: 'ساختار meta',
      code: `{
  "success": true,
  "data": {
    "items": [],
    "meta": {
      "page": 2,
      "limit": 10,
      "total": 3,
      "totalPages": 1
    }
  }
}`,
    })}
    <ul>
      <li><code dir="ltr">total</code> تعداد کل رکوردهای منطبق با فیلتر است، نه تعداد آیتم‌های این صفحه.</li>
      <li>اگر هیچ رکوردی نباشد، <code dir="ltr">totalPages</code> برابر <code dir="ltr">0</code> است.</li>
      <li>صفحه‌ای بعد از آخرین صفحه، آرایه خالی برمی‌گرداند؛ خطا نمی‌دهد.</li>
      <li>هیچ لینک <code dir="ltr">next</code>/<code dir="ltr">previous</code> در پاسخ نیست؛ Frontend باید خودش صفحه بعد را با <code dir="ltr">page + 1</code> بسازد.</li>
    </ul>

    <h2 id="uuid">UUIDها</h2>
    <ul>
      <li>شناسه‌ها UUID هستند و در Path با <code dir="ltr">ParseUUIDPipe</code> اعتبارسنجی می‌شوند؛ UUID نامعتبر پاسخ ۴۰۰ می‌دهد.</li>
      <li>UUID نامعتبر در Path پیام <code dir="ltr">"Validation failed (uuid is expected)"</code> و code <code dir="ltr">BAD_REQUEST</code> دارد.</li>
      <li>UUIDهای Body (مثل <code dir="ltr">categoryId</code> یا <code dir="ltr">chemicalElementId</code>) با <code dir="ltr">@IsUUID()</code> بررسی می‌شوند.</li>
      <li>UUID را به‌صورت متنی کامل و بدون تغییر ارسال کنید. نمونه‌های این مستند از UUID نسخه ۴ استفاده می‌کنند.</li>
    </ul>
    ${KD.codeBlock({
      lang: 'http',
      label: 'UUID در Path',
      code: `GET /api/materials/2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d HTTP/1.1
Host: localhost:3000`,
    })}

    <h2 id="dates">تاریخ و زمان</h2>
    <p>در این API دو نوع تاریخ وجود دارد و نباید با هم اشتباه شوند:</p>
    ${KD.table(
      ['نوع', 'فیلدها', 'قالب', 'قاعده'],
      [
        [
          'تاریخ بدون زمان (date-only)',
          '<code dir="ltr">receivedAt</code>، <code dir="ltr">analysisDate</code>',
          '<code dir="ltr">YYYY-MM-DD</code>',
          'تاریخ تقویمی واقعی؛ مقدارهایی مثل <code dir="ltr">2026-02-31</code> رد می‌شوند. منطقه زمانی ندارد و همان رشته در پاسخ برمی‌گردد.',
        ],
        [
          'زمان کامل (ISO 8601)',
          'ورودی <code dir="ltr">occurredAt</code> و Queryهای <code dir="ltr">from/to</code>',
          'مثلاً <code dir="ltr">2026-12-04T08:15:00.000Z</code> یا همراه Offset',
          '<code dir="ltr">occurredAt</code> می‌تواند گذشته باشد اما آینده نه؛ اگر ارسال نشود، زمان سرور استفاده می‌شود.',
        ],
        [
          'زمان‌های پاسخ',
          '<code dir="ltr">createdAt</code>، <code dir="ltr">updatedAt</code>، <code dir="ltr">occurredAt</code>، <code dir="ltr">checkedAt</code>، <code dir="ltr">generatedAt</code>، <code dir="ltr">timestamp</code>',
          'ISO 8601 با <code dir="ltr">Z</code>',
          'خروجی استاندارد UTC است؛ برای نمایش محلی در Frontend تبدیل کنید.',
        ],
      ],
    )}
    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>تاریخ بچ و تراکنش افتتاحیه</span></div>
      <div>
        هنگام ساخت بچ، <code dir="ltr">receivedAt</code> به‌صورت تاریخ بدون زمان ذخیره می‌شود، اما تراکنش
        افتتاحیه انبار با زمان <code dir="ltr">receivedAt + "T00:00:00.000Z"</code> ثبت می‌شود. این یعنی در
        تاریخچه انبار، تراکنش افتتاحیه ساعت ۰۰:۰۰ UTC دارد.
      </div>
    </div>

    <h2 id="numbers">مقادیر عددی و Decimal</h2>
    <ul>
      <li>همه مقادیر اعشاری در Body به‌صورت JSON number ارسال می‌شوند؛ رشته عددی پذیرفته نمی‌شود.</li>
      <li>مقیاس ذخیره‌سازی: کیلوگرم <strong>۳ رقم اعشار</strong>، درصدها <strong>۴ رقم اعشار</strong>، <code dir="ltr">numericValue</code> پارامتر <strong>۶ رقم اعشار</strong>.</li>
      <li>Backend مقدار را قبل از ذخیره به همان مقیاس گرد می‌کند (نیمه‌دور از صفر) و در پاسخ نیز عدد گردشده برمی‌گردد.</li>
      <li>مقادیر در پاسخ JSON number هستند، نه رشته؛ نیازی به <code dir="ltr">parseFloat</code> نیست، اما برای نمایش قیمت/وزن از فرمت‌دهی خودتان استفاده کنید.</li>
      <li>محدوده‌ها در هر Endpoint مستند شده‌اند؛ مثلاً درصد ترکیب بین ۰ و ۱۰۰ و ظرفیت کوره بزرگ‌تر از صفر است.</li>
    </ul>
    ${KD.codeBlock({
      lang: 'json',
      label: 'نمونه اعداد در پاسخ',
      code: `{
  "initialQuantityKg": 1000.5,
  "currentQuantityKg": 1210.25,
  "percentage": 3.4567,
  "numericValue": 2.5
}`,
    })}

    <h2 id="nullability">تفاوت فیلد Nullable و Optional</h2>
    <p>
      «اختیاری» یعنی می‌توانید فیلد را نفرستید. «Nullable» یعنی می‌توانید صریحاً
      <code dir="ltr">null</code> بفرستید تا مقدار پاک شود. این دو یکی نیستند.
    </p>
    ${KD.table(
      ['فیلد', 'در Create', 'در PATCH', 'رفتار null'],
      [
        ['<code dir="ltr">description</code> (دسته، ماده، عنصر، گرید، کوره، پارامتر)', 'اختیاری', 'اختیاری', 'مقدار پاک می‌شود (مثل رشته خالی)'],
        ['<code dir="ltr">supplierName</code> و <code dir="ltr">notes</code> بچ', 'اختیاری', 'اختیاری', 'مقدار پاک می‌شود'],
        ['<code dir="ltr">notes</code> آنالیز و محدوده', 'اختیاری', 'اختیاری', 'مقدار پاک می‌شود'],
        ['<code dir="ltr">referenceCode</code> تراکنش', 'اختیاری', '— (تراکنش ویرایش ندارد)', 'در ثبت، رشته خالی به null تبدیل می‌شود'],
        ['<code dir="ltr">unit</code> پارامتر', 'اختیاری', 'اختیاری', 'مقدار پاک می‌شود'],
        ['<code dir="ltr">gradeId</code> و <code dir="ltr">furnaceId</code> پارامتر', 'اختیاری', 'اختیاری', 'محدوده پاک می‌شود'],
        ['درصدهای محدوده عنصر', 'اختیاری (حداقل یکی لازم)', 'اختیاری', 'همان حد پاک می‌شود؛ پاک‌کردن همه حدود ممنوع است'],
        ['<code dir="ltr">name</code>، <code dir="ltr">code</code>، <code dir="ltr">isActive</code>، <code dir="ltr">symbol</code>، <code dir="ltr">batchNumber</code>، <code dir="ltr">status</code>', 'اجباری یا دارای پیش‌فرض', 'اختیاری', 'صریحاً null باعث ۴۰۰ می‌شود'],
      ],
    )}

    <h2 id="patch-vs-put">رفتار PATCH در مقایسه با PUT</h2>
    <p>
      در این API هیچ <code dir="ltr">PUT</code>ای وجود ندارد. <code dir="ltr">PATCH</code> یک ادغام جزئی
      است: فقط فیلدهای ارسال‌شده تغییر می‌کنند و بقیه دست‌نخورده می‌مانند.
    </p>
    ${KD.codeBlock({
      lang: 'http',
      label: 'PATCH فقط وضعیت بچ را تغییر می‌دهد',
      code: `PATCH /api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "status": "APPROVED"
}`,
    })}
    ${KD.codeBlock({
      lang: 'json',
      label: 'پاک‌کردن توضیح با null',
      code: `{
  "description": null
}`,
    })}
    <ul>
      <li>فیلد حذف‌شده تغییر نمی‌کند؛ فیلد <code dir="ltr">null</code> فقط در فیلدهای Nullable مقدار را پاک می‌کند.</li>
      <li>در فیلدهای غیرNullable، <code dir="ltr">null</code> باعث ۴۰۰ با code <code dir="ltr">BAD_REQUEST</code> می‌شود، نه خطای ۵۰۰ دیتابیس.</li>
      <li><code dir="ltr">PATCH /api/batches/:id</code> اگر <code dir="ltr">initialQuantityKg</code> داشته باشد، حتی با مقدار درست، ۴۰۰ با code <code dir="ltr">IMMUTABLE_QUANTITY</code> می‌دهد. موجودی فقط با تراکنش انبار تغییر می‌کند.</li>
      <li>محدوده عنصر گرید، فیلد <code dir="ltr">chemicalElementId</code> را در PATCH نمی‌پذیرد؛ برای تغییر عنصر باید رکورد حذف و رکورد جدید ساخته شود.</li>
      <li>هیچ فیلد <code dir="ltr">version</code> یا مکانیزم قفل خوش‌بینانه وجود ندارد؛ در ویرایش هم‌زمان، آخرین نوشتن اعمال می‌شود.</li>
    </ul>

    <h2 id="delete">معنای DELETE</h2>
    <p>
      در این API، حذف فیزیکی تقریباً وجود ندارد. رفتار دقیق:
    </p>
    ${KD.table(
      ['منبع', 'رفتار DELETE', 'پاسخ'],
      [
        ['دسته‌بندی، ماده، عنصر، گرید، کوره، پارامتر', 'غیرفعال‌سازی (<code dir="ltr">isActive: false</code>)', '۲۰۰ با خود منبع غیرفعال'],
        ['محدوده عنصر گرید', 'حذف فیزیکی ردیف', '<code dir="ltr">{ "id": "...", "deleted": true }</code>'],
        ['بچ، آنالیز، تراکنش انبار', 'هیچ Endpoint حذفی وجود ندارد', '۴۰۴ برای مسیر حذف'],
      ],
    )}
    <ul>
      <li>غیرفعال‌سازی تکرارپذیر است؛ DELETE دوباره همان ۲۰۰ و <code dir="ltr">isActive: false</code> را برمی‌گرداند.</li>
      <li>حذف محدوده عنصر تکرارپذیر نیست؛ بار دوم ۴۰۴ <code dir="ltr">GRADE_ELEMENT_LIMIT_NOT_FOUND</code> می‌دهد.</li>
      <li>رکورد غیرفعال همچنان در GETها دیده می‌شود، مگر اینکه فیلتر <code dir="ltr">isActive=true</code> اعمال شود.</li>
    </ul>

    <h2 id="headers-cors">Headerها و CORS</h2>
    <ul>
      <li>Header اجباری سفارشی وجود ندارد؛ فقط <code dir="ltr">Content-Type: application/json</code> برای درخواست نوشتنی لازم است.</li>
      <li>پاسخ‌ها با <code dir="ltr">Content-Type: application/json; charset=utf-8</code> برمی‌گردند.</li>
      <li>CORS از متغیر <code dir="ltr">CORS_ORIGIN</code> خوانده می‌شود؛ مقدار <code dir="ltr">*</code> همه Originها را می‌پذیرد و مقدار دارای کاما فقط Originهای فهرست‌شده را.</li>
      <li>Cookie یا Credential در قرارداد API وجود ندارد؛ تنظیمات CORS هم برای Credential پیکربندی نشده است.</li>
    </ul>

    <h2 id="frontend-checklist">چک‌لیست لایه ارتباطی Frontend</h2>
    <ul>
      <li>یک Client واحد بسازید که Base URL را از Environment بخواند و پیشوند <code dir="ltr">/api</code> را دوبار اضافه نکند.</li>
      <li>پاسخ موفق را از <code dir="ltr">data</code> باز کنید و برای فهرست‌ها <code dir="ltr">items</code> و <code dir="ltr">meta</code> را جدا نگه دارید.</li>
      <li>خطاها را بر اساس <code dir="ltr">error.code</code> و <code dir="ltr">statusCode</code> نگاشت کنید؛ متن پیام را برای منطق استفاده نکنید.</li>
      <li>برای PATCH فقط فیلدهای تغییرکرده را بفرستید و Nullableها را آگاهانه <code dir="ltr">null</code> کنید.</li>
      <li>تاریخ‌های date-only را بدون تبدیل منطقه زمانی نمایش دهید و زمان‌های ISO را به زمان محلی تبدیل کنید.</li>
      <li>صفحه‌بندی، جستجو و فیلترهای هر فهرست را با همان پارامترهای مستند پیاده کنید؛ مرتب‌سازی سمت کلاینت را به‌عنوان جایگزین ترتیب Backend در نظر نگیرید.</li>
    </ul>
  `,
});
