KD.page({
  id: 'database',
  title: 'دیتابیس و Migration',
  eyebrow: 'شروع',
  group: 'شروع',
  summary:
    'ساختار Schema با Migration مدیریت می‌شود و synchronize همیشه خاموش است. این صفحه Migrationهای واقعی، دستورهای اجرا و بررسی وضعیت، Rollback، تفاوت Docker و Production و وضعیت Seed را توضیح می‌دهد.',
  html: `
    <p>Migration پنجم جداول <code>products, devices, revisions, trips, melts, melt_events, measurements, reservations, op_roles, op_users, op_audit</code> را می‌سازد. در هر کوره فقط یک سفر باز مجاز است.</p>
    <h2 id="why-migrations">Migration چیست و چرا لازم است؟</h2>
    <p>
      Migration یک فایل کد است که تغییرات Schema دیتابیس (ساخت جدول، Index، Constraint و تغییر ستون) را به
      ترتیب و یک‌بار اجرا می‌کند. در این پروژه گزینه <code dir="ltr">synchronize</code> در
      <code dir="ltr">buildDataSourceOptions</code> همیشه <code dir="ltr">false</code> است؛ یعنی TypeORM
      هرگز Schema را به‌صورت خودکار از Entityها نمی‌سازد یا تغییر نمی‌دهد. بنابراین تا زمانی که Migrationها
      اجرا نشوند، جدول‌های دامنه وجود ندارند.
    </p>
    <ul>
      <li><strong>چه زمانی اجرا شود؟</strong> پس از اولین راه‌اندازی دیتابیس، پس از دریافت Migration جدید از مخزن و پیش از اجرای نسخه جدید API در هر محیط.</li>
      <li><strong>چه کسی اجرا می‌کند؟</strong> Backend در زمان Boot هیچ Migrationای اجرا نمی‌کند؛ اجرا یک مرحله صریح و جداگانه است.</li>
      <li><strong>آیا اجرای دوباره امن است؟</strong> بله؛ TypeORM Migrationهایی را که در جدول <code dir="ltr">migrations</code> ثبت شده‌اند دوباره اجرا نمی‌کند.</li>
    </ul>

    <h2 id="existing-migrations">Migrationهای موجود</h2>
    <p>شش Migration به ترتیب زمان نام فایل اجرا می‌شوند. برگشت Migration پنجم تاریخچه عملیاتی را حذف می‌کند. فقط روی دیتابیس آزمایشی جداگانه امتحان کنید.</p>
    ${KD.table(
      ['#', 'نام Migration', 'تغییرات'],
      [
        [
          '۱',
          '<code dir="ltr">InitialMaterialsInventorySchema1764550000000</code>',
          'ساخت جدول‌های <code dir="ltr">material_categories</code>، <code dir="ltr">raw_materials</code>، <code dir="ltr">material_batches</code>، <code dir="ltr">chemical_analyses</code> و <code dir="ltr">inventory_transactions</code> همراه با Foreign Key، Check Constraint و Indexها',
        ],
        [
          '۲',
          '<code dir="ltr">WidenInventoryTransactionReferenceCode1764550000001</code>',
          'افزایش طول ستون <code dir="ltr">inventory_transactions.reference_code</code> از ۶۴ به ۸۰ کاراکتر تا شماره بچ حداکثر ۸۰ کاراکتری در تراکنش افتتاحیه جا شود',
        ],
        [
          '۳',
          '<code dir="ltr">GradeChemicalFurnaceConfiguration1764550000002</code>',
          'ساخت <code dir="ltr">grades</code>، <code dir="ltr">chemical_elements</code>، <code dir="ltr">furnaces</code>، <code dir="ltr">grade_element_limits</code> و <code dir="ltr">calculation_parameters</code>؛ ساخت Unique Index محدوده‌دار پارامتر و درج هویت گرید GG25',
        ],
        [
          '۴',
          '<code dir="ltr">AddCalculationParameterCodeConstraint1764550000003</code>',
          'افزودن Check Constraint برای uppercase بودن <code dir="ltr">calculation_parameters.code</code>',
        ],
        ['۵', 'Operations1764550000004', 'نقش‌ها، کاربران، محصولات، تجهیزات، نسخه‌ها، سفرها، ذوب‌ها، رویدادها، اندازه‌گیری، رزرو و ممیزی'],
        ['۶','PlantControls1764550000005','نمونه بچ، انقضای توکن، نقش‌های تکمیلی و شاخص‌های جست‌وجو'],
      ],
    )}

    <h2 id="commands">دستورهای Migration</h2>
    ${KD.table(
      ['عملیات', 'دستور توسعه (TS + ts-node)', 'دستور Production (dist)'],
      [
        [
          'اجرا',
          '<code dir="ltr">npm run migration:run</code>',
          '<code dir="ltr">npm run migration:run:prod</code>',
        ],
        [
          'بازگرداندن آخرین Migration',
          '<code dir="ltr">npm run migration:revert</code>',
          '<code dir="ltr">npm run migration:revert:prod</code>',
        ],
        [
          'مشاهده وضعیت',
          '<code dir="ltr">npm run typeorm -- migration:show -d src/database/data-source.ts</code>',
          '<code dir="ltr">node ./node_modules/typeorm/cli.js migration:show -d dist/database/data-source.js</code>',
        ],
      ],
    )}
    <p>
      دستورهای توسعه از <code dir="ltr">src/database/data-source.ts</code> و <code dir="ltr">ts-node</code>
      استفاده می‌کنند و به devDependencies نیاز دارند. دستورهای Production روی خروجی buildشده
      (<code dir="ltr">dist/database/data-source.js</code>) کار می‌کنند؛ برای همین ابتدا باید
      <code dir="ltr">npm run build</code> اجرا شده باشد.
    </p>

    <h3 id="docker-migrations">آیا اجرای Migration با Docker متفاوت است؟</h3>
    <p>
      خیر؛ همان اسکریپت‌ها اجرا می‌شوند، فقط محل اجرا و متغیرهای اتصال متفاوت است. داخل Container API،
      <code dir="ltr">DATABASE_HOST=db</code> و <code dir="ltr">DATABASE_PORT=5432</code> است. از روی میزبان،
      باید <code dir="ltr">DATABASE_HOST=localhost</code> و پورت نقشه‌شده (<code dir="ltr">POSTGRES_PORT</code>)
      استفاده شود.
    </p>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'Migration داخل Container',
      code: `# اجرا
docker compose exec api npm run migration:run

# وضعیت
docker compose exec api npm run typeorm -- migration:show -d src/database/data-source.ts

# بازگرداندن آخرین Migration
docker compose exec api npm run migration:revert`,
    })}
    ${KD.codeBlock({
      lang: 'bash',
      label: 'Migration از روی میزبان (API بیرون Docker)',
      code: `# در .env: DATABASE_HOST=localhost و DATABASE_PORT=5432
npm run migration:run
npm run typeorm -- migration:show -d src/database/data-source.ts`,
    })}

    <h2 id="verify-migrations">بررسی وضعیت دیتابیس</h2>
    <p>پس از اجرا می‌توانید جدول‌ها و Migrationهای ثبت‌شده را مستقیم بررسی کنید:</p>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'بررسی با psql (مقادیر پیش‌فرض .env.example)',
      code: `# فهرست جدول‌ها
docker compose exec db psql -U kureban -d kureban -c "\\dt"

# Migrationهای اجراشده
docker compose exec db psql -U kureban -d kureban -c "SELECT id, timestamp, name FROM migrations ORDER BY id;"

# بررسی هویت گرید Seedشده
docker compose exec db psql -U kureban -d kureban -c "SELECT code, name, is_active FROM grades;"`,
    })}
    <p>
      اگر نام کاربری یا دیتابیس را در <code dir="ltr">.env</code> تغییر داده‌اید، همان مقادیر را در دستور
      <code dir="ltr">psql</code> هم به‌کار ببرید.
    </p>

    <h2 id="seed">Seed و داده‌های اولیه</h2>
    <div class="callout callout-warn">
      <div class="callout-title">${KD.icons.warn}<span>پروژه Seed مجزا ندارد</span></div>
      <div>
        در <code dir="ltr">package.json</code> هیچ اسکریپت <code dir="ltr">seed</code> وجود ندارد و فایل
        Seed مستقلی در سورس نیست. هیچ دسته‌بندی، ماده اولیه، عنصر شیمیایی، کوره یا پارامتر محاسبه‌ای به‌صورت
        پیش‌فرض ساخته نمی‌شود.
      </div>
    </div>
    <p>
      تنها داده اولیه، درج <strong>هویت گرید GG25</strong> در Migration شماره ۳ است:
    </p>
    <ul>
      <li>کد: <code dir="ltr">GG25</code></li>
      <li>نام: <code dir="ltr">Grey cast iron GG25</code></li>
      <li>توضیح: بیان می‌کند که محدوده ترکیب پیکربندی نشده و باید مقدار تأییدشده کارخانه وارد شود.</li>
      <li>هیچ محدوده عنصری برای این گرید ساخته نمی‌شود؛ <code dir="ltr">compositionLimits</code> آن خالی است.</li>
    </ul>
    <p>
      این درج با <code dir="ltr">ON CONFLICT (code) DO NOTHING</code> انجام می‌شود، اما چون بخشی از Migration
      است فقط یک‌بار اجرا می‌شود. اجرای مجدد Migrationها داده را تکرار نمی‌کند. این مورد را با «Seed قابل
      اجرای مکرر» اشتباه نگیرید.
    </p>

    <h2 id="dev-vs-prod">ملاحظات توسعه و Production</h2>
    <h3 id="development">محیط توسعه</h3>
    <ul>
      <li>پس از هر <code dir="ltr">git pull</code> که Migration جدید دارد، <code dir="ltr">npm run migration:run</code> را اجرا کنید.</li>
      <li>برای تست‌های E2E یک دیتابیس جدا با نام مختوم به <code dir="ltr">_test</code> بسازید؛ تست‌ها جدول‌های دامنه را خالی می‌کنند.</li>
      <li>فایل‌های Migration را پس از اجرا ویرایش نکنید؛ برای تغییر جدید، Migration تازه بسازید.</li>
    </ul>
    <h3 id="production">محیط Production</h3>
    <ul>
      <li>Migration را به‌عنوان یک مرحله صریح Deploy و پیش از بالا آمدن نسخه جدید API اجرا کنید.</li>
      <li>پیش از اجرا از دیتابیس Backup بگیرید؛ <code dir="ltr">migration:revert</code> فقط یک Migration را برمی‌گرداند و جایگزین Backup نیست.</li>
      <li>در Runtime Image، دستور <code dir="ltr">migration:run:prod</code> را با متغیرهای دیتابیس محیط اجرا کنید.</li>
      <li>هرگز <code dir="ltr">synchronize</code> را روشن نکنید؛ این گزینه در کد ثابت و خاموش است و تغییر آن خارج از دامنه این مستند است.</li>
    </ul>

    <div class="callout callout-danger">
      <div class="callout-title">${KD.icons.danger}<span>Rollback داده را برنمی‌گرداند</span></div>
      <div>
        <code dir="ltr">migration:revert</code> ساختار Schema را برمی‌گرداند (مثلاً جدول را Drop می‌کند)، اما
        داده‌های ازدست‌رفته را بازیابی نمی‌کند. در محیط دارای داده واقعی، قبل از Rollback برنامه مشخص و
        Backup تأییدشده داشته باشید.
      </div>
    </div>

    <h2 id="tables">جدول‌های فعلی</h2>
    ${KD.table(
      ['جدول', 'نقش', 'روابط کلیدی'],
      [
        ['<code dir="ltr">material_categories</code>', 'دسته‌بندی مواد', 'کد یکتا؛ بدون حذف فیزیکی از API'],
        ['<code dir="ltr">raw_materials</code>', 'تعریف ماده اولیه', 'Foreign Key به دسته‌بندی با <code dir="ltr">RESTRICT</code>'],
        ['<code dir="ltr">material_batches</code>', 'بچ دریافتی', 'Foreign Key به ماده؛ یکتایی شماره بچ در هر ماده'],
        ['<code dir="ltr">chemical_analyses</code>', 'آنالیز افزودنی', 'Foreign Key به بچ؛ بدون Update و Delete در API'],
        ['<code dir="ltr">inventory_transactions</code>', 'دفتر انبار افزایش‌ناپذیر', 'Foreign Key به بچ؛ بدون Update و Delete در API'],
        ['<code dir="ltr">grades</code>', 'گرید مواد', 'کد یکتا؛ هویت GG25 در Migration درج می‌شود'],
        ['<code dir="ltr">chemical_elements</code>', 'کاتالوگ عناصر', 'نماد یکتا با الگوی ۱ تا ۳ حرف'],
        ['<code dir="ltr">grade_element_limits</code>', 'محدوده ترکیب گرید و عنصر', 'یکتا برای هر (گرید، عنصر)؛ Check برای حداقل/حداکثر/هدف'],
        ['<code dir="ltr">furnaces</code>', 'کوره ذوب', 'کد یکتا؛ ظرفیت اسمی بزرگ‌تر از صفر'],
        ['<code dir="ltr">calculation_parameters</code>', 'پیکربندی محاسبه', 'یکتایی کد در محدوده (گرید، کوره) با Sentinel برای NULL'],
      ],
    )}
  `,
});
