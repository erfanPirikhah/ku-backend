KD.page({
  id: 'errors',
  title: 'مدیریت خطا',
  eyebrow: 'راهنمای پیاده‌سازی',
  group: 'راهنمای پیاده‌سازی',
  summary:
    'همه خطاهای Backend یک پوشش ثابت دارند. این صفحه فهرست کامل کدهای خطای قابل دریافت، معنای آن‌ها، نحوه نمایش در UI و قواعد Retry را مشخص می‌کند.',
  html: `
    <h2 id="error-envelope">پوشش خطا</h2>
    <p>
      هر پاسخ ناموفق، مستقل از نوع خطا، ساختار زیر را دارد. برای منطق UI از
      <code dir="ltr">error.code</code> و <code dir="ltr">error.statusCode</code> استفاده کنید؛
      <code dir="ltr">message</code> انگلیسی است و ممکن است در آینده تغییر کند.
    </p>
    ${KD.codeBlock({
      lang: 'json',
      label: 'ساختار کامل خطا',
      code: `{
  "success": false,
  "error": {
    "statusCode": 409,
    "code": "BATCH_NOT_APPROVED",
    "message": "Batch B-2026-001 has status QUARANTINE; only APPROVED batches can be consumed"
  },
  "timestamp": "2026-12-04T09:30:00.000Z",
  "path": "/api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d/inventory-transactions"
}`,
    })}
    <ul>
      <li><code dir="ltr">timestamp</code> زمان تولید خطا در سرور و به UTC است.</li>
      <li><code dir="ltr">path</code> مسیر درخواست است و در صورت وجود Query، شامل آن هم می‌شود.</li>
      <li><code dir="ltr">details</code> فقط در خطاهای اعتبارسنجی class-validator حاضر است و آرایه‌ای از <code dir="ltr">{ message }</code> است.</li>
      <li>هیچ فیلد <code dir="ltr">field</code> قابل اتکایی در <code dir="ltr">details</code> وجود ندارد؛ برای نگاشت به فرم، اعتبارسنجی سمت کلاینت را متناظر با DTO پیاده کنید.</li>
    </ul>

    <h2 id="status-handling">نگاشت Status Code به رفتار UI</h2>
    ${KD.table(
      ['Status', 'معنا', 'رفتار پیشنهادی Frontend'],
      [
        ['<code dir="ltr">400</code>', 'ورودی نامعتبر یا نقض قانون ورودی', 'فرم را باز نگه دارید، پیام را کنار فیلد/فرم نشان دهید و مقدار را اصلاح کنید'],
        ['<code dir="ltr">404</code>', 'منبع یا مسیر وجود ندارد', 'صفحه «یافت نشد» یا بازگشت به فهرست؛ پس از حذف هم‌زمان، فهرست را تازه کنید'],
        ['<code dir="ltr">409</code>', 'تعارض با وضعیت فعلی داده', 'پیام دقیق تعارض را نشان دهید و داده را دوباره بارگذاری کنید؛ Retry خودکار نکنید'],
        ['<code dir="ltr">500</code>', 'خطای پیش‌بینی‌نشده سرور', 'پیام عمومی + امکان تلاش دوباره دستی؛ جزئیات فنی را به کاربر نشان ندهید'],
        ['<code dir="ltr">503</code>', 'دیتابیس در دسترس نیست (فقط Health)', 'صفحه وضعیت سرویس و تلاش دوباره با فاصله'],
      ],
    )}
    <p>
      ۴۰۱ یعنی توکن معتبر نیست یا ارسال نشده است. برای ۴۰۳ مجوز کاربر را بررسی کنید. در ۴۰۹ ابتدا پرونده و موجودی را دوباره بخوانید. برای فایل بزرگ‌تر از ۱ MiB خطای ۴۱۳ و برای فایل نامعتبر خطای ۴۰۰ را مدیریت کنید.
    </p>

    <h2 id="validation-errors">خطاهای اعتبارسنجی</h2>
    <p>
      خطای اعتبارسنجی همیشه ۴۰۰ با code <code dir="ltr">BAD_REQUEST</code> و
      <code dir="ltr">message: "Validation failed"</code> است. جزئیات در <code dir="ltr">details</code> می‌آید و
      ممکن است چند پیام داشته باشد:
    </p>
    ${KD.codeBlock({
      lang: 'json',
      label: 'چند خطای هم‌زمان',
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
  "timestamp": "2026-12-04T09:30:00.000Z",
  "path": "/api/grades"
}`,
    })}
    <ul>
      <li>پیام‌ها به ترتیب اعتبارسنجی برمی‌گردند و لزوماً یکتا نیستند.</li>
      <li>خطای UUID نامعتبر در Path معمولاً یک <code dir="ltr">message</code> ساده دارد، نه <code dir="ltr">details</code>؛ نمونه: <code dir="ltr">"Validation failed (uuid is expected)"</code>.</li>
      <li>فیلد ناشناخته هم ۴۰۰ است: <code dir="ltr">"property unknownField should not exist"</code>. این رفتار برای Body و Query اعمال می‌شود.</li>
      <li>خطای Null در فیلد غیرNullable در برخی مسیرها code <code dir="ltr">BAD_REQUEST</code> با پیام صریح دارد، نه <code dir="ltr">details</code>.</li>
    </ul>
    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>اعتبارسنجی سمت کلاینت را جایگزین نکنید</span></div>
      <div>
        قواعد DTO (طول، الگو، بازه، اعشار، تاریخ تقویمی، enum) را در فرم هم پیاده کنید تا کاربر سریع‌تر
        بازخورد بگیرد، اما همیشه پاسخ ۴۰۰ سرور را هم مدیریت کنید. قواعد رابطه‌ای مانند
        <code dir="ltr">INVALID_COMPOSITION_LIMIT</code> فقط در سرور قابل تشخیص‌اند.
      </div>
    </div>

    <h2 id="code-catalogue">فهرست کامل کدهای خطا</h2>
    <h3 id="codes-general">عمومی</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">400</code>', '<code dir="ltr">BAD_REQUEST</code>', 'خطای Validation، UUID نامعتبر، فیلد ناشناخته یا null غیرمجاز', 'پیام فرم و اصلاح ورودی'],
        ['<code dir="ltr">404</code>', '<code dir="ltr">NOT_FOUND</code>', 'مسیر ناشناخته', 'صفحه ۴۰۴ یا بررسی Base URL'],
        ['<code dir="ltr">500</code>', '<code dir="ltr">INTERNAL_ERROR</code>', 'خطای پیش‌بینی‌نشده سرور، از جمله Query به جدول ناموجود', 'پیام عمومی، بررسی Migration و لاگ سرور'],
        ['<code dir="ltr">503</code>', '<code dir="ltr">DATABASE_UNAVAILABLE</code>', 'Health نمی‌تواند به دیتابیس وصل شود', 'صفحه وضعیت سرویس و تلاش دوباره'],
      ],
    )}

    <h3 id="codes-materials">دسته‌بندی و ماده اولیه</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">404</code>', '<code dir="ltr">MATERIAL_CATEGORY_NOT_FOUND</code>', 'دسته‌بندی وجود ندارد', 'فهرست را تازه کنید و انتخاب را پاک کنید'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">MATERIAL_CATEGORY_CODE_TAKEN</code>', 'کد دسته‌بندی تکراری', 'خطای فیلد کد و پیشنهاد کد دیگر'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">MATERIAL_CATEGORY_INACTIVE</code>', 'دسته‌بندی غیرفعال است', 'پیشنهاد فعال‌سازی یا انتخاب دسته فعال دیگر'],
        ['<code dir="ltr">404</code>', '<code dir="ltr">RAW_MATERIAL_NOT_FOUND</code>', 'ماده وجود ندارد', 'بازگشت به فهرست و تازه‌سازی'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">RAW_MATERIAL_CODE_TAKEN</code>', 'کد ماده تکراری', 'خطای فیلد کد'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">RAW_MATERIAL_INACTIVE</code>', 'ماده غیرفعال است', 'جلوگیری از ساخت بچ و پیشنهاد ماده فعال'],
      ],
    )}

    <h3 id="codes-batches">بچ</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">404</code>', '<code dir="ltr">MATERIAL_BATCH_NOT_FOUND</code>', 'بچ وجود ندارد', 'بازگشت به فهرست بچ‌ها'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">BATCH_NUMBER_TAKEN</code>', 'شماره بچ برای همان ماده تکراری است', 'خطای فیلد شماره بچ'],
        ['<code dir="ltr">400</code>', '<code dir="ltr">IMMUTABLE_QUANTITY</code>', 'ارسال initialQuantityKg در PATCH', 'فیلد را از فرم ویرایش حذف/قفل کنید و به انبار ارجاع دهید'],
        ['<code dir="ltr">404</code>', '<code dir="ltr">RAW_MATERIAL_NOT_FOUND</code>', 'ماده مسیر ساخت بچ وجود ندارد', 'بازگشت به فهرست مواد'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">RAW_MATERIAL_INACTIVE</code>', 'ماده غیرفعال است', 'غیرفعال‌کردن دکمه ساخت بچ'],
      ],
    )}

    <h3 id="codes-analyses">آنالیز</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">404</code>', '<code dir="ltr">CHEMICAL_ANALYSIS_NOT_FOUND</code>', 'رکورد آنالیز وجود ندارد', 'بازگشت به تاریخچه'],
        ['<code dir="ltr">404</code>', '<code dir="ltr">MATERIAL_BATCH_NOT_FOUND</code>', 'بچ مسیر وجود ندارد', 'بازگشت به فهرست بچ‌ها'],
      ],
    )}

    <h3 id="codes-inventory">انبار</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">400</code>', '<code dir="ltr">INVALID_QUANTITY</code>', 'IN/OUT غیرمثبت یا ADJUSTMENT صفر', 'راهنمای علامت و مقدار را نشان دهید'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">INSUFFICIENT_INVENTORY</code>', 'موجودی برای خروج/اصلاح منفی کافی نیست', 'نمایش موجودی فعلی و پیشنهاد کاهش مقدار'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">BATCH_NOT_APPROVED</code>', 'خروج یا اصلاح منفی روی بچ غیر APPROVED', 'نمایش وضعیت و پیشنهاد تغییر وضعیت توسط کاربر مجاز'],
        ['<code dir="ltr">404</code>', '<code dir="ltr">MATERIAL_BATCH_NOT_FOUND</code>', 'بچ وجود ندارد', 'بازگشت به فهرست'],
      ],
    )}
    <p>
      کد <code dir="ltr">INVENTORY_TRANSACTION_NOT_FOUND</code> در سرویس تعریف شده اما هیچ Route برای
      دریافت تراکنش با شناسه وجود ندارد؛ بنابراین از مسیرهای عمومی API قابل دریافت نیست.
    </p>

    <h3 id="codes-elements">عناصر شیمیایی</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">404</code>', '<code dir="ltr">CHEMICAL_ELEMENT_NOT_FOUND</code>', 'عنصر وجود ندارد', 'فهرست عناصر را تازه کنید'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">CHEMICAL_ELEMENT_SYMBOL_TAKEN</code>', 'نماد عنصر تکراری', 'خطای فیلد نماد'],
      ],
    )}

    <h3 id="codes-grades">گرید و محدوده</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">404</code>', '<code dir="ltr">GRADE_NOT_FOUND</code>', 'گرید وجود ندارد', 'بازگشت به فهرست گریدها'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">GRADE_CODE_TAKEN</code>', 'کد گرید تکراری', 'خطای فیلد کد'],
        ['<code dir="ltr">400</code>', '<code dir="ltr">INVALID_COMPOSITION_LIMIT</code>', 'نبود حد، حداقل بزرگ‌تر از حداکثر، یا هدف خارج بازه', 'نمایش رابطه‌های مجاز در فرم'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">GRADE_ELEMENT_LIMIT_EXISTS</code>', 'برای گرید و عنصر قبلاً محدوده ثبت شده', 'پیشنهاد ویرایش رکورد موجود'],
        ['<code dir="ltr">404</code>', '<code dir="ltr">GRADE_ELEMENT_LIMIT_NOT_FOUND</code>', 'محدوده برای آن گرید وجود ندارد', 'فهرست محدوده‌ها را تازه کنید'],
      ],
    )}

    <h3 id="codes-furnaces">کوره</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">404</code>', '<code dir="ltr">FURNACE_NOT_FOUND</code>', 'کوره وجود ندارد', 'فهرست کوره‌ها را تازه کنید'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">FURNACE_CODE_TAKEN</code>', 'کد کوره تکراری', 'خطای فیلد کد'],
      ],
    )}

    <h3 id="codes-parameters">پارامتر محاسبه</h3>
    ${KD.table(
      ['Status', 'code', 'شرایط', 'رفتار UI'],
      [
        ['<code dir="ltr">404</code>', '<code dir="ltr">CALCULATION_PARAMETER_NOT_FOUND</code>', 'پارامتر وجود ندارد', 'بازگشت به فهرست'],
        ['<code dir="ltr">409</code>', '<code dir="ltr">CALCULATION_PARAMETER_CODE_TAKEN</code>', 'کد در همان محدوده (گرید/کوره) تکراری است', 'نمایش scope فعلی و پیشنهاد کد/محدوده دیگر'],
        ['<code dir="ltr">404</code>', '<code dir="ltr">GRADE_NOT_FOUND</code>', 'گرید محدوده وجود ندارد', 'پاک‌کردن محدوده یا انتخاب گرید معتبر'],
        ['<code dir="ltr">404</code>', '<code dir="ltr">FURNACE_NOT_FOUND</code>', 'کوره محدوده وجود ندارد', 'پاک‌کردن محدوده یا انتخاب کوره معتبر'],
      ],
    )}

    <h2 id="http-500">خطای ۵۰۰ و Migration</h2>
    <p>
      خطای ۵۰۰ با <code dir="ltr">INTERNAL_ERROR</code> معمولاً یعنی خطای پیش‌بینی‌نشده سرور. در محیط
      توسعه، رایج‌ترین علت «relation does not exist» است؛ یعنی Migrationها اجرا نشده‌اند. ابتدا لاگ API را
      ببینید و در صورت نیاز <code dir="ltr">npm run migration:run</code> را اجرا کنید. هرگز خطای ۵۰۰ را با
      Retry خودکار زیاد تکرار نکنید تا علت بررسی شود.
    </p>
    <p>
      خطای ۵۰۳ فقط از <code dir="ltr">/api/health</code> می‌آید و به‌معنای در دسترس نبودن دیتابیس است. این
      خطا را با خطای شبکه Frontend (قطع ارتباط با API) اشتباه نگیرید.
    </p>

    <h2 id="retry-policy">قواعد Retry و Idempotency</h2>
    ${KD.table(
      ['نوع عملیات', 'Retry خودکار؟', 'توضیح'],
      [
        ['GET', 'بله، با محدودیت', 'در خطای شبکه یا ۵۰۰/۵۰۳ می‌توان با Backoff دوباره تلاش کرد؛ ۴۰۰/۴۰۴/۴۰۹ را تکرار نکنید.'],
        ['POST', 'خیر', 'ساخت رکورد Idempotent نیست. در Timeout ممکن است رکورد ساخته شده باشد؛ ابتدا فهرست/جزئیات را بررسی کنید.'],
        ['PATCH', 'با احتیاط', 'مقادیر یکسان دوباره اعمال می‌شوند، اما قفل خوش‌بینانه وجود ندارد و آخرین نوشتن برنده است. پس از Timeout ابتدا داده را دوباره بخوانید.'],
        ['DELETE (غیرفعال‌سازی)', 'بله', 'تکرارپذیر است و همان ۲۰۰ با <code dir="ltr">isActive: false</code> را می‌دهد.'],
        ['DELETE محدوده عنصر', 'خیر', 'بار دوم ۴۰۴ می‌دهد، چون رکورد واقعاً حذف شده است.'],
      ],
    )}

    <h2 id="error-flow">جریان پیشنهادی نمایش خطا</h2>
    <ol>
      <li>خطای شبکه یا Timeout را جدا از خطای HTTP تشخیص دهید و پیام «ارتباط با سرور برقرار نشد» بدهید.</li>
      <li>پاسخ JSON را باز کنید و <code dir="ltr">error.code</code> را بخوانید؛ اگر ساختار ناشناخته بود، پیام عمومی نمایش دهید.</li>
      <li>برای ۴۰۰ اعتبارسنجی، همه <code dir="ltr">details</code> را در فرم نشان دهید و اولین فیلد مرتبط را فوکوس کنید (در صورت امکان).</li>
      <li>برای ۴۰۹، پیام تعارض و راه‌حل را نشان دهید (کد دیگر، تغییر وضعیت، کاهش مقدار، ویرایش رکورد موجود).</li>
      <li>برای ۴۰۴، صفحه/فهرست را تازه کنید و امکان بازگشت بدهید.</li>
      <li>برای ۵۰۰/۵۰۳، پیام عمومی + دکمه تلاش دوباره دستی و در صورت نیاز راهنمای بررسی سرور.</li>
      <li>هیچ‌گاه متن انگلیسی <code dir="ltr">message</code> را مستقیماً به کاربر نهایی نشان ندهید؛ از code برای انتخاب پیام فارسی استفاده کنید.</li>
    </ol>

    <h2 id="error-checklist">چک‌لیست مدیریت خطا</h2>
    <ul>
      <li>همه کدهای این صفحه در یک Map مرکزی نگاشت شده‌اند.</li>
      <li>حالت ۴۰۰ چندخطی (details) در فرم پشتیبانی می‌شود.</li>
      <li>دکمه‌های ساخت در حین ارسال غیرفعال می‌شوند تا POST تکراری رخ ندهد.</li>
      <li>پس از خطای ۴۰۹ مربوط به تخصیص کد، مقدار فرم حفظ می‌شود تا کاربر فقط کد را اصلاح کند.</li>
      <li>خطای ۵۰۳ فقط در Health/صفحه وضعیت استفاده می‌شود و باعث خروج کاربر نمی‌شود.</li>
      <li>هیچ Retry خودکاری برای POST یا حذف محدوده وجود ندارد.</li>
    </ul>
  `,
});
