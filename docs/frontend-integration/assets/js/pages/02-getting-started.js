KD.page({
  id: 'getting-started',
  title: 'شروع سریع',
  eyebrow: 'شروع',
  group: 'شروع',
  summary:
    'مسیر کوتاه اجرای Backend روی سیستم توسعه‌دهنده Frontend: پیش‌نیازها، متغیرهای Environment، اجرای Docker، اجرای Migration و بررسی آماده‌بودن سرویس.',
  html: `
    <h2 id="prerequisites">پیش‌نیازها</h2>
    <p>برای اجرای Backend به موارد زیر نیاز دارید. هیچ ابزار دیگری برای شروع لازم نیست.</p>
    ${KD.table(
      ['ابزار', 'نسخه / وضعیت', 'کاربرد'],
      [
        ['Node.js', 'نسخه مرجع پروژه: <strong>22</strong> (پایه Image رسمی <code dir="ltr">node:22-alpine</code>). اجرا روی Node 24.15.0 نیز آزموده شده است.', 'اجرای مستقیم پروژه، build و دستورهای TypeORM CLI'],
        ['npm', 'همراه Node نصب می‌شود', 'نصب وابستگی‌ها و اجرای اسکریپت‌های <code dir="ltr">package.json</code>'],
        ['Docker Engine', 'آزموده‌شده با Docker 29.7.2', 'اجرای PostgreSQL و API داخل Container'],
        ['Docker Compose', 'آزموده‌شده با Compose v5.3.1 (سازگار با v2)', 'مدیریت سرویس‌های <code dir="ltr">db</code> و <code dir="ltr">api</code>'],
        ['PostgreSQL', 'نیازی به نصب محلی نیست؛ Image پروژه <code dir="ltr">postgres:16-alpine</code> است', 'دیتابیس برنامه'],
        ['Git', 'اختیاری', 'دریافت سورس از مخزن'],
        ['curl', 'اختیاری', 'بررسی سریع Health و OpenAPI از خط فرمان'],
      ],
    )}

    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>فایل <code dir="ltr">.env</code> را Commit نکنید</span></div>
      <div>
        تمام مقادیر حساس (به‌ویژه <code dir="ltr">DATABASE_PASSWORD</code>) باید فقط در فایل محلی
        <code dir="ltr">.env</code> یا Secret Store محیط اجرا نگهداری شوند. در این مستند هیچ رمز واقعی
        نوشته نشده و نمونه‌ها با مقدار جایگزین نشان داده می‌شوند.
      </div>
    </div>

    <h2 id="environment">تنظیم Environment</h2>
    <p>
      پروژه فایل نمونه <code dir="ltr">.env.example</code> دارد. با کپی آن به <code dir="ltr">.env</code>
      شروع کنید و مقادیر را متناسب با محیط تغییر دهید. اعتبارسنجی Environment در زمان Bootstrap انجام
      می‌شود؛ اگر یکی از متغیرهای اجباری خالی باشد، برنامه با خطای صریح بالا نمی‌آید.
    </p>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'ساخت فایل Environment (Git Bash / macOS / Linux)',
      code: 'cp .env.example .env',
    })}
    ${KD.table(
      ['متغیر', 'اجباری؟', 'پیش‌فرض', 'کاربرد و مقدار موردنیاز'],
      [
        ['<code dir="ltr">NODE_ENV</code>', 'خیر', '<code dir="ltr">development</code>', 'حالت اجرا؛ در Runtime Image برابر <code dir="ltr">production</code> تنظیم می‌شود.'],
        ['<code dir="ltr">PORT</code>', 'خیر', '<code dir="ltr">3000</code>', 'پورت شنود API. بازه مجاز ۰ تا ۶۵۵۳۵؛ مقدار ۰ یعنی سیستم‌عامل پورت آزاد انتخاب کند.'],
        ['<code dir="ltr">API_PREFIX</code>', 'خیر', '<code dir="ltr">api</code>', 'پیشوند سراسری همه مسیرها. اسلش ابتدا و انتها حذف می‌شود و مقدار خالی مجاز نیست. Swagger از <code dir="ltr">/&lt;prefix&gt;/docs</code> سرو می‌شود.'],
        ['<code dir="ltr">CORS_ORIGIN</code>', 'خیر', '<code dir="ltr">*</code>', 'منبع مجاز CORS: <code dir="ltr">*</code> یا فهرست جدا‌شده با کاما از Originهای دقیق.'],
        ['<code dir="ltr">DATABASE_HOST</code>', 'بله', '—', 'هاست PostgreSQL. در Docker Compose مقدار <code dir="ltr">db</code> و برای اجرای محلی <code dir="ltr">localhost</code> است.'],
        ['<code dir="ltr">DATABASE_PORT</code>', 'بله', '—', 'پورت PostgreSQL؛ عدد صحیح بین ۱ تا ۶۵۵۳۵. داخل Container همیشه <code dir="ltr">5432</code> است.'],
        ['<code dir="ltr">DATABASE_USER</code>', 'بله', '—', 'نام کاربری دیتابیس.'],
        ['<code dir="ltr">DATABASE_PASSWORD</code>', 'بله', '—', 'رمز دیتابیس؛ مقدار واقعی را در مستند یا مخزن قرار ندهید.'],
        ['<code dir="ltr">DATABASE_NAME</code>', 'بله', '—', 'نام دیتابیس برنامه.'],
        ['<code dir="ltr">DATABASE_SSL</code>', 'خیر', '<code dir="ltr">false</code>', 'فعال‌سازی SSL اتصال دیتابیس. مقادیر قابل قبول: <code dir="ltr">true/false/1/0</code>.'],
        ['<code dir="ltr">DATABASE_LOGGING</code>', 'خیر', '<code dir="ltr">false</code>', 'ثبت Queryهای TypeORM در لاگ؛ برای عیب‌یابی مفید و در Production معمولاً خاموش.'],
        ['<code dir="ltr">POSTGRES_PORT</code>', 'خیر', '<code dir="ltr">5432</code>', 'فقط برای Docker Compose: پورت میزبان که به پورت ۵۴۳۲ سرویس <code dir="ltr">db</code> متصل می‌شود.'],
      ],
    )}

    <div class="callout callout-warn">
      <div class="callout-title">${KD.icons.warn}<span>تفاوت Environment میزبان و Container</span></div>
      <div>
        سرویس <code dir="ltr">api</code> در Compose متغیرهای دیتابیس را خودش تنظیم می‌کند
        (<code dir="ltr">DATABASE_HOST=db</code> و <code dir="ltr">DATABASE_PORT=5432</code>). اگر API را
        بیرون Docker اجرا می‌کنید، باید <code dir="ltr">DATABASE_HOST=localhost</code> و
        <code dir="ltr">DATABASE_PORT</code> برابر <code dir="ltr">POSTGRES_PORT</code> (پیش‌فرض ۵۴۳۲) باشد.
      </div>
    </div>

    <h2 id="quick-start-docker">اجرای سریع با Docker</h2>
    <p>در ریشه پروژه، جایی که <code dir="ltr">docker-compose.yml</code> قرار دارد:</p>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'راه‌اندازی کامل Backend با Docker',
      code: `# 1) ساخت فایل Environment از نمونه
cp .env.example .env

# 2) ساخت Image و اجرای دیتابیس + API
docker compose up -d --build

# 3) اعمال Migrationها روی دیتابیس (خودکار اجرا نمی‌شود)
docker compose exec api npm run migration:run

# 4) بررسی وضعیت سرویس‌ها
docker compose ps

# 5) بررسی Health
curl http://localhost:3000/api/health`,
    })}
    <p>
      ترتیب بالا مهم است: API بدون جدول‌ها هم بالا می‌آید، اما درخواست به Endpointهای دامنه تا قبل از
      اجرای Migration با خطای «relation does not exist» (پاسخ ۵۰۰) مواجه می‌شود. در ادامه این صفحه و در
      صفحه <a href="#/database">دیتابیس و Migration</a> جزئیات بیشتری آمده است.
    </p>

    <h3 id="start-step-by-step">اجرای گام‌به‌گام</h3>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'اجرای جداگانه دیتابیس و API',
      code: `# فقط دیتابیس
docker compose up -d db

# ساخت و اجرای API
docker compose up -d --build api

# مشاهده لاگ‌های API
docker compose logs -f api`,
    })}

    <h2 id="local-run">اجرای محلی بدون Container برای API</h2>
    <p>
      اگر می‌خواهید API را با watch محلی اجرا کنید، PostgreSQL را با Docker بالا بیاورید و بقیه مراحل را
      روی سیستم خود انجام دهید:
    </p>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'اجرای محلی',
      code: `# نصب دقیق وابستگی‌ها بر اساس lockfile
npm ci

# فقط دیتابیس در Docker
docker compose up -d db

# در .env: DATABASE_HOST=localhost و DATABASE_PORT=5432
npm run migration:run

# اجرای API با watch
npm run start:dev`,
    })}
    <p>
      در این حالت پورت پیش‌فرض API همان <code dir="ltr">PORT=3000</code> است و مسیرها با پیشوند
      <code dir="ltr">/api</code> سرو می‌شوند. برای ساخت نسخه Production به‌صورت محلی:
      <code dir="ltr">npm run build</code> و سپس <code dir="ltr">npm run start:prod</code>.
    </p>

    <h2 id="verify">بررسی اجرای Backend</h2>
    <p>پس از اجرا، این سه نشانی را بررسی کنید:</p>
    ${KD.table(
      ['مورد', 'نشانی پیش‌فرض', 'پاسخ مورد انتظار'],
      [
        ['Health API', '<code dir="ltr">http://localhost:3000/api/health</code>', 'پاسخ ۲۰۰ با <code dir="ltr">data.status = "ok"</code> و <code dir="ltr">data.database = "up"</code>'],
        ['Swagger UI', '<code dir="ltr">http://localhost:3000/api/docs</code>', 'صفحه تعاملی OpenAPI'],
        ['OpenAPI JSON', '<code dir="ltr">http://localhost:3000/api/docs-json</code>', 'سند JSON با <code dir="ltr">info.title = "Kureban API"</code>'],
        ['Base URL', '<code dir="ltr">http://localhost:3000/api</code>', 'ریشه همه Endpointها'],
        ['API Prefix', '<code dir="ltr">api</code>', 'از متغیر <code dir="ltr">API_PREFIX</code>؛ قابل تغییر است'],
      ],
    )}
    ${KD.codeBlock({
      lang: 'json',
      label: 'نمونه پاسخ واقعی GET /api/health',
      code: `{
  "success": true,
  "data": {
    "status": "ok",
    "database": "up",
    "timestamp": "2026-12-04T08:15:00.000Z",
    "uptimeSeconds": 1842
  }
}`,
    })}

    <h2 id="cors">اتصال Frontend و CORS</h2>
    <p>
      Backend به‌صورت پیش‌فرض همه Originها را می‌پذیرد (<code dir="ltr">CORS_ORIGIN=*</code>). در محیط
      توسعه بهتر است مقدار را به Origin دقیق Frontend محدود کنید:
    </p>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'تنظیم CORS برای دو Origin',
      code: `CORS_ORIGIN=http://localhost:5173,http://localhost:3001`,
    })}
    <p>
      پس از تغییر مقدارهای Environment در Docker، Container را بازسازی کنید تا مقدار جدید اعمال شود:
      <code dir="ltr">docker compose up -d --force-recreate api</code>. تغییر فایل <code dir="ltr">.env</code>
      به‌تنهایی Container در حال اجرا را تغییر نمی‌دهد.
    </p>
    <ul>
      <li>در مسیرهای کسب‌وکار هدر <code dir="ltr">Authorization: Bearer &lt;token&gt;</code> لازم است. Health و Swagger عمومی‌اند. برای راه‌اندازی اولیه، KUREBAN_ADMIN_TOKEN را با یک مقدار تصادفی ۶۴ کاراکتری هگز در محیط سرور تنظیم کنید. این کلید را به مرورگر نفرستید.</li>
      <li>نوع محتوا در درخواست‌های دارای Body باید <code dir="ltr">application/json</code> باشد.</li>
      <li>پاسخ‌ها JSON هستند و ساختار یکسان <code dir="ltr">{ success, data }</code> یا <code dir="ltr">{ success, error, timestamp, path }</code> دارند.</li>
    </ul>

    <h2 id="troubleshooting">مشکلات رایج راه‌اندازی</h2>
    ${KD.table(
      ['نشانه', 'علت محتمل', 'راه‌حل'],
      [
        ['API مدام Restart می‌شود', 'دیتابیس هنوز Healthy نیست یا رمز/نام دیتابیس اشتباه است', 'ابتدا <code dir="ltr">docker compose ps</code> و سپس <code dir="ltr">docker compose logs api</code> را بررسی کنید'],
        ['خطای Missing required environment variables', 'یکی از پنج متغیر اجباری دیتابیس خالی است', 'فایل <code dir="ltr">.env</code> را کامل کنید'],
        ['خطای relation does not exist', 'Migrationها اجرا نشده‌اند', '<code dir="ltr">docker compose exec api npm run migration:run</code>'],
        ['Swagger باز نمی‌شود (۴۰۴)', 'مسیر با پیشوند تنظیم‌شده نمی‌خواند', 'مقدار <code dir="ltr">API_PREFIX</code> را بررسی کنید؛ پیش‌فرض <code dir="ltr">api</code> است'],
        ['port is already allocated', 'پورت ۳۰۰۰ یا ۵۴۳۲ اشغال است', 'مقدار <code dir="ltr">PORT</code> یا <code dir="ltr">POSTGRES_PORT</code> را در <code dir="ltr">.env</code> تغییر دهید'],
        ['خطای CORS در مرورگر', 'Origin Frontend در فهرست مجاز نیست', '<code dir="ltr">CORS_ORIGIN</code> را تنظیم و Container را recreate کنید'],
        ['تغییر کد در Container دیده نمی‌شود', 'حجم سورس یا watch متوقف شده است', 'لاگ <code dir="ltr">start:dev</code> را ببینید و در صورت نیاز Container را restart کنید'],
      ],
    )}

    <div class="callout callout-danger">
      <div class="callout-title">${KD.icons.danger}<span>هرگز تست‌های E2E را روی دیتابیس واقعی اجرا نکنید</span></div>
      <div>
        تست‌های E2E پروژه جدول‌های دامنه را <code dir="ltr">TRUNCATE</code> می‌کنند و فقط زمانی اجرا
        می‌شوند که نام دیتابیس به <code dir="ltr">_test</code> ختم شود. برای اجرای تست‌ها یک دیتابیس جدا
        با نام مثلاً <code dir="ltr">kureban_test</code> بسازید؛ هرگز نام دیتابیس اصلی را تغییر ندهید تا
        این محافظ دور زده شود.
      </div>
    </div>
  `,
});
