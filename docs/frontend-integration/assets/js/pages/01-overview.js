KD.page({
  id: 'overview',
  title: 'معرفی پروژه',
  eyebrow: 'شروع',
  group: 'شروع',
  summary:
    'Kureban یک Backend برای مدیریت داده‌های پایه و عملیات ثبت‌شده در ریخته‌گری چدن خاکستری GG25 است. این صفحه دامنه فعلی، ماژول‌های پیاده‌سازی‌شده و مرز دقیق قابلیت‌هایی را که Frontend می‌تواند روی آن‌ها حساب کند مشخص می‌کند.',
  html: `
    <h2 id="what-is-kureban">Kureban چیست؟</h2>
    <p>
      Kureban در نسخه فعلی (<code dir="ltr">0.3.0</code>) یک REST API مبتنی بر NestJS و PostgreSQL برای
      «مدیریت ذوب چدن خاکستری GG25» در سطح <strong>ثبت و پیکربندی داده</strong> است. این سامانه هنوز یک
      موتور محاسبات متالورژیکی نیست: هیچ فرمول، ضریب پیش‌فرض، محاسبه شارژ یا بهینه‌سازی در Backend وجود ندارد.
      هر مقداری که در سیستم ذخیره می‌شود یا توسط کاربر ثبت شده است یا از Migration اولیه آمده است.
    </p>
    <p>
      بنابراین Frontend باید Kureban را به‌عنوان یک «منبع داده و ثبت رخداد» ببیند: تعریف دسته‌بندی و ماده اولیه،
      ثبت بچ دریافتی، ثبت آنالیز شیمیایی، ثبت گردش انبار، تعریف عنصر و گرید و محدوده مجاز، تعریف کوره و
      پارامترهای پیکربندی. هر نوع محاسبه، پیشنهاد شارژ یا نتیجه‌گیری متالورژیکی خارج از دامنه این نسخه است.
    </p>

    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>اصل حاکم بر این مستند</span></div>
      <div>
        هیچ Endpoint، فیلد، اعتبارسنجی یا رفتاری در این مستند از خود ساخته نشده است. همه موارد از سورس کد
        فعلی، فایل‌های Migration و پاسخ واقعی API استخراج شده‌اند. اگر قابلیتی در Backend نیست، در این مستند
        هم به‌عنوان قابلیت موجود معرفی نشده است.
      </div>
    </div>

    <h2 id="backend-responsibilities">Backend چه مسئولیت‌هایی دارد؟</h2>
    <ul>
      <li><strong>نگهداری داده‌های پایه:</strong> دسته‌بندی مواد، ماده اولیه، عنصر شیمیایی، گرید، کوره و پارامتر محاسبه.</li>
      <li><strong>ثبت بچ مواد:</strong> هر بچ متعلق به یک ماده اولیه است و در زمان ایجاد، موجودی اولیه را به‌صورت یک تراکنش <code dir="ltr">IN</code> افتتاحیه در دفتر انبار ثبت می‌کند.</li>
      <li><strong>ثبت آنالیز شیمیایی:</strong> رکوردهای آنالیز فقط افزودنی هستند؛ اصلاح یک آنالیز با رکورد جدید انجام می‌شود، نه ویرایش یا حذف.</li>
      <li><strong>دفتر انبار افزایش‌ناپذیر:</strong> موجودی هر بچ از مجموع تراکنش‌های <code dir="ltr">IN</code>، <code dir="ltr">OUT</code> و <code dir="ltr">ADJUSTMENT</code> به‌دست می‌آید و تراکنش قابل ویرایش یا حذف نیست.</li>
      <li><strong>پیکربندی ترکیب گرید:</strong> برای هر گرید و هر عنصر می‌توان یک محدوده ترکیب (حداقل، حداکثر، هدف) تعریف کرد؛ عنصر بدون رکورد، «پیکربندی‌نشده» است و صفر محسوب نمی‌شود.</li>
      <li><strong>قرارداد یکسان پاسخ و خطا:</strong> همه پاسخ‌های موفق داخل <code dir="ltr">{ success: true, data }</code> و همه خطاها داخل یک ساختار ثابت برمی‌گردند.</li>
      <li><strong>مستندسازی OpenAPI:</strong> سند OpenAPI در مسیر <code dir="ltr">/api/docs-json</code> و Swagger UI در <code dir="ltr">/api/docs</code> سرو می‌شود.</li>
    </ul>

    <h2 id="implemented-modules">ماژول‌های پیاده‌سازی‌شده</h2>
    <p>
      در نسخه فعلی ۹ ماژول (شامل Health) در <code dir="ltr">AppModule</code> بارگذاری می‌شوند.
      جدول زیر مسیر واقعی هر ماژول و تعداد عملیات HTTP آن را نشان می‌دهد.
    </p>
    ${KD.table(
      ['ماژول NestJS', 'پیشوند مسیر', 'مسئولیت', 'تعداد عملیات'],
      [
        ['<code dir="ltr">HealthModule</code>', '<code dir="ltr">/api/health</code>', 'وضعیت برنامه و اتصال زنده دیتابیس', '۱'],
        ['<code dir="ltr">MaterialsModule</code>', '<code dir="ltr">/api/material-categories</code> و <code dir="ltr">/api/materials</code>', 'دسته‌بندی مواد و تعریف ماده اولیه', '۱۰'],
        ['<code dir="ltr">BatchesModule</code>', '<code dir="ltr">/api/materials/:materialId/batches</code> و <code dir="ltr">/api/batches</code>', 'بچ‌های دریافتی مواد اولیه', '۴'],
        ['<code dir="ltr">AnalysesModule</code>', '<code dir="ltr">/api/batches/:batchId/analyses</code> و <code dir="ltr">/api/analyses</code>', 'آنالیز شیمیایی افزودنی برای هر بچ', '۳'],
        ['<code dir="ltr">InventoryModule</code>', '<code dir="ltr">/api/batches/:batchId/inventory*</code> و <code dir="ltr">/api/inventory/summary</code>', 'دفتر انبار، موجودی و خلاصه تجمیعی', '۴'],
        ['<code dir="ltr">ChemicalElementsModule</code>', '<code dir="ltr">/api/chemical-elements</code>', 'کاتالوگ عناصر شیمیایی بدون فهرست ثابت', '۵'],
        ['<code dir="ltr">GradesModule</code>', '<code dir="ltr">/api/grades</code> و <code dir="ltr">/api/grades/:gradeId/element-limits</code>', 'گریدها و محدوده ترکیب هر عنصر', '۱۰'],
        ['<code dir="ltr">FurnacesModule</code>', '<code dir="ltr">/api/furnaces</code>', 'کوره‌های ذوب و ظرفیت اسمی', '۵'],
        ['<code dir="ltr">CalculationParametersModule</code>', '<code dir="ltr">/api/calculation-parameters</code>', 'مقادیر پیکربندی برای سرویس‌های محاسبه آینده', '۵'],
      ],
    )}

    <h2 id="api-groups">Frontend از چه APIهایی استفاده می‌کند؟</h2>
    <p>
      تمام ۴۷ عملیات موجود در OpenAPI در ۱۱ گروه کاربردی زیر سازمان‌دهی شده‌اند. نام مسیرها دقیقاً همان چیزی است
      که Backend سرو می‌کند؛ هیچ مسیر جایگزین یا نسخه‌بندی‌شده دیگری وجود ندارد.
    </p>
    ${KD.table(
      ['گروه', 'تعداد عملیات', 'نقش در رابط کاربری'],
      [
        ['<a href="#/api-system">Health و System</a>', '۱', 'بررسی آماده‌بودن Backend پیش از نمایش صفحه'],
        ['<a href="#/api-material-categories">دسته‌بندی مواد</a>', '۵', 'مدیریت ریشه سلسله‌مراتب مواد'],
        ['<a href="#/api-materials">مواد اولیه</a>', '۵', 'تعریف موادی که بچ‌ها به آن‌ها تعلق دارند'],
        ['<a href="#/api-batches">بچ‌های مواد</a>', '۴', 'ثبت دریافت، موجودی اولیه و وضعیت بچ'],
        ['<a href="#/api-analyses">آنالیزهای شیمیایی</a>', '۳', 'ثبت و مشاهده تاریخچه آنالیز هر بچ'],
        ['<a href="#/api-inventory">موجودی انبار</a>', '۴', 'گردش انبار، موجودی جاری و خلاصه کل انبار'],
        ['<a href="#/api-elements">عناصر شیمیایی</a>', '۵', 'کاتالوگ عناصری که گرید به آن‌ها محدوده می‌دهد'],
        ['<a href="#/api-grades">گریدها</a>', '۵', 'هویت گرید و مشاهده محدوده‌های پیکربندی‌شده'],
        ['<a href="#/api-grade-limits">محدوده عناصر گرید</a>', '۵', 'پیکربندی حداقل/حداکثر/هدف برای هر عنصر'],
        ['<a href="#/api-furnaces">کوره‌ها</a>', '۵', 'تعریف کوره و ظرفیت اسمی'],
        ['<a href="#/api-parameters">پارامترهای محاسبه</a>', '۵', 'ذخیره مقادیر پیکربندی، بدون فرمول'],
      ],
    )}

    <h2 id="current-scope">محدوده فعلی و قابلیت‌های پیاده‌سازی‌نشده</h2>
    <p>
      پروژه تا پایان <strong>Stage 3</strong> پیش رفته است. Stage 4 شروع نشده و هیچ بخشی از آن در این مستند
      پوشش داده نمی‌شود. موارد زیر در Backend فعلی وجود ندارند و Frontend نباید برای آن‌ها صفحه، دکمه یا
      فراخوانی API در نظر بگیرد:
    </p>
    <ul>
      <li><strong>احراز هویت و مجوز:</strong> هیچ Guard، توکن، Session، کاربر یا نقشی پیاده‌سازی نشده است؛ همه Endpointها بدون احراز هویت در دسترس‌اند.</li>
      <li><strong>محاسبه شارژ ذوب:</strong> هیچ محاسبه‌ای برای ترکیب شارژ، وزن مواد، افت ذوب یا هزینه انجام نمی‌شود.</li>
      <li><strong>اجرای فرآیند ذوب:</strong> موجودیت «ذوب»، «شارژ»، «کوره‌کاری» یا «ثبت تولید» وجود ندارد.</li>
      <li><strong>کوانتومتر و دستگاه آزمایشگاه:</strong> هیچ اتصال یا ورودی دستگاهی وجود ندارد؛ آنالیز فقط دستی از طریق API ثبت می‌شود.</li>
      <li><strong>اصلاح خودکار ترکیب:</strong> پیشنهاد یا محاسبه Correction وجود ندارد.</li>
      <li><strong>ماژول اختصاصی فروآلیاژ:</strong> فروآلیاژ فقط می‌تواند یک «دسته‌بندی» آزاد باشد؛ ماژول یا موجودیت جداگانه‌ای ندارد.</li>
      <li><strong>گزارش‌گیری و داشبورد تاریخی:</strong> تنها خلاصه موجودی و تاریخچه تراکنش/آنالیز هر بچ وجود دارد؛ گزارش دوره‌ای، نمودار یا خروجی فایل نیست.</li>
      <li><strong>هوش مصنوعی و پیش‌بینی:</strong> هیچ سرویس AI یا مدل پیش‌بینی در پروژه نیست.</li>
      <li><strong>آپلود فایل و پیوست:</strong> هیچ Endpoint آپلود، فایل، تصویر یا سند وجود ندارد.</li>
      <li><strong>اعلان، ایمیل و WebSocket:</strong> هیچ مکانیزم Realtime یا اعلانی پیاده‌سازی نشده است.</li>
      <li><strong>Frontend:</strong> این مخزن فقط Backend است؛ این مستند کد Frontend ارائه نمی‌دهد.</li>
    </ul>

    <div class="callout callout-warn">
      <div class="callout-title">${KD.icons.warn}<span>حذف در این API وجود ندارد</span></div>
      <div>
        عمل <code dir="ltr">DELETE</code> در همه ماژول‌ها به‌جز محدوده عناصر گرید، «غیرفعال‌سازی»
        (<code dir="ltr">isActive: false</code>) است و رکورد فیزیکی را حذف نمی‌کند. محدوده عنصر گرید
        (<code dir="ltr">DELETE /api/grades/:gradeId/element-limits/:id</code>) تنها موردی است که رکورد را
        واقعاً حذف می‌کند. هیچ Endpoint بازیابی، Undo یا حذف دائمی برای سایر موجودیت‌ها وجود ندارد.
      </div>
    </div>

    <h2 id="data-model">مدل داده و ارتباط‌ها</h2>
    <p>وابستگی‌های زیر مستقیماً از Entityها و Foreign Keyهای Migration می‌آیند:</p>
    <ul>
      <li><code dir="ltr">MaterialCategory</code> ← یک دسته‌بندی می‌تواند چند <code dir="ltr">RawMaterial</code> داشته باشد؛ ساخت ماده به دسته‌بندی <strong>فعال</strong> نیاز دارد.</li>
      <li><code dir="ltr">RawMaterial</code> ← یک ماده می‌تواند چند <code dir="ltr">MaterialBatch</code> داشته باشد؛ ساخت بچ به ماده <strong>فعال</strong> نیاز دارد.</li>
      <li><code dir="ltr">MaterialBatch</code> ← چند <code dir="ltr">ChemicalAnalysis</code> و چند <code dir="ltr">InventoryTransaction</code> دارد.</li>
      <li><code dir="ltr">Grade</code> ← از طریق <code dir="ltr">GradeElementLimit</code> به <code dir="ltr">ChemicalElement</code> وصل می‌شود؛ برای هر گرید و عنصر حداکثر یک محدوده وجود دارد.</li>
      <li><code dir="ltr">CalculationParameter</code> ← می‌تواند به‌صورت اختیاری به یک <code dir="ltr">Grade</code> و/یا یک <code dir="ltr">Furnace</code> محدود شود.</li>
      <li><strong>استثنای مهم:</strong> <code dir="ltr">ChemicalAnalysis.elementSymbol</code> یک رشته ۱ تا ۳ حرفی است و به جدول <code dir="ltr">chemical_elements</code> Foreign Key ندارد؛ یعنی آنالیز می‌تواند عنصری را ثبت کند که در کاتالوگ عناصر تعریف نشده است.</li>
    </ul>

    <h2 id="how-verified">روش تدوین و اعتبارسنجی</h2>
    <p>
      این مستند در ۴ دسامبر ۲۰۲۶ بر پایه سورس کد موجود (Controllerها، DTOها، Entityها، سرویس‌ها،
      Migrationها و فایل‌های Docker) تدوین شده است. برای اطمینان از تطابق نمونه‌ها:
    </p>
    <ul>
      <li>سند OpenAPI در حال اجرا بررسی شد و <strong>۴۷ عملیات</strong> در ۱۱ گروه شناسایی شد.</li>
      <li>یک دیتابیس ایزوله با هر چهار Migration ساخته شد و سناریوی واقعی (دسته‌بندی ← ماده ← بچ ← آنالیز ← تراکنش انبار ← عنصر ← گرید ← محدوده ← کوره ← پارامتر) اجرا شد.</li>
      <li>ساختار پاسخ موفق، پاسخ خطا، صفحه‌بندی، ترتیب لیست‌ها و کدهای خطای دامنه با پاسخ واقعی مقایسه شد.</li>
    </ul>

    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>محدودیت شناخته‌شده Swagger</span></div>
      <div>
        پاسخ‌های ماژول‌های Stage 3 (گرید، عنصر، کوره، پارامتر) در OpenAPI دارای Schema صریح هستند. اما
        پاسخ‌های Stage 2 (دسته‌بندی، ماده، بچ، آنالیز، انبار و Health) در Swagger فقط با
        <code dir="ltr">type: object</code> توصیف شده‌اند و Schema تفصیلی ندارند. مستند حاضر برای این
        بخش‌ها از سورس سرویس‌ها و پاسخ واقعی API استفاده می‌کند، نه از Swagger.
      </div>
    </div>

    <h2 id="how-to-read">این مستند را چطور بخوانیم؟</h2>
    <ol>
      <li>اگر می‌خواهید Backend را اجرا کنید، از <a href="#/getting-started">شروع سریع</a> و سپس <a href="#/docker">راه‌اندازی با Docker</a> شروع کنید.</li>
      <li>پیش از نوشتن لایه ارتباطی، <a href="#/conventions">قراردادهای API</a> را کامل بخوانید؛ ساختار پاسخ، خطا، تاریخ، عدد و PATCH در آن مشخص شده است.</li>
      <li>در <a href="#/api-system">مرجع API</a>، هر گروه شامل جدول Endpointها، جزئیات فیلدها، نمونه Request/Response و ترتیب وابستگی است.</li>
      <li>برای برنامه‌ریزی اسپرینت‌ها از <a href="#/roadmap">نقشه راه Frontend</a> و برای رفتار خطاها از <a href="#/errors">مدیریت خطا</a> استفاده کنید.</li>
    </ol>
  `,
});
