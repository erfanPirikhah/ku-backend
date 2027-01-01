KD.page({
  id: 'docker',
  title: 'راه‌اندازی با Docker',
  eyebrow: 'شروع',
  group: 'شروع',
  summary:
    'جزئیات واقعی فایل‌های Docker و Docker Compose پروژه: سرویس‌ها، Volumeها، Healthcheck، دستورهای چرخه عمر، اجرای Migration داخل Container و ساخت Image تولیدی.',
  html: `
    <p>Compose مقدار <code>KUREBAN_ADMIN_TOKEN</code> را از محیط می‌خواند. در اجرای مستقل نیز آن را از محیط امن سرور منتقل کنید. در بررسی اخیر، ساخت آنلاین با مشکل شبکه مواجه شد و ایمیج‌ها با کش آفلاین ساخته شدند.</p>
    <h2 id="compose-services">سرویس‌های Docker Compose</h2>
    <p>
      فایل <code dir="ltr">docker-compose.yml</code> دو سرویس دارد. سرویس API فقط پس از Healthy شدن دیتابیس
      شروع می‌شود.
    </p>
    ${KD.table(
      ['سرویس', 'Image / Build', 'پورت میزبان', 'Volume و تنظیمات مهم'],
      [
        [
          '<code dir="ltr">db</code>',
          '<code dir="ltr">postgres:16-alpine</code>',
          'پورت میزبان از متغیر <code dir="ltr">POSTGRES_PORT</code> (پیش‌فرض ۵۴۳۲) به پورت ۵۴۳۲ Container',
          'Volume نام‌دار <code dir="ltr">kureban_pgdata</code>؛ Healthcheck با <code dir="ltr">pg_isready</code> هر ۵ ثانیه؛ <code dir="ltr">restart: unless-stopped</code>',
        ],
        [
          '<code dir="ltr">api</code>',
          'Build از <code dir="ltr">Dockerfile</code> با target <code dir="ltr">development</code>',
          'پورت میزبان از متغیر <code dir="ltr">PORT</code> (پیش‌فرض ۳۰۰۰) به پورت ۳۰۰۰ Container',
          'وابستگی به Healthy بودن <code dir="ltr">db</code>؛ mount مسیرهای <code dir="ltr">./src</code> و <code dir="ltr">./test</code>؛ Volume ناشناس برای <code dir="ltr">/app/node_modules</code>',
        ],
      ],
    )}
    <p>
      سرویس API داخل Container با <code dir="ltr">npm run start:dev</code> اجرا می‌شود؛ بنابراین تغییر فایل‌های
      <code dir="ltr">src</code> بدون rebuild اعمال می‌شود. تغییر <code dir="ltr">package.json</code> یا
      <code dir="ltr">package-lock.json</code> نیاز به rebuild دارد.
    </p>

    <h2 id="dockerfile-stages">مراحل Dockerfile</h2>
    ${KD.table(
      ['Stage', 'پایه', 'کار انجام‌شده', 'استفاده'],
      [
        ['<code dir="ltr">dependencies</code>', '<code dir="ltr">node:22-alpine</code>', 'کپی <code dir="ltr">package*.json</code> و اجرای <code dir="ltr">npm ci</code>', 'تأمین وابستگی برای Stageهای بعد'],
        ['<code dir="ltr">development</code>', '<code dir="ltr">node:22-alpine</code>', 'کپی node_modules و کل سورس؛ <code dir="ltr">CMD npm run start:dev</code>', 'همان چیزی که Docker Compose استفاده می‌کند'],
        ['<code dir="ltr">build</code>', '<code dir="ltr">node:22-alpine</code>', 'اجرای <code dir="ltr">npm run build</code> و تولید <code dir="ltr">dist</code>', 'آماده‌سازی خروجی کامپایل‌شده'],
        ['<code dir="ltr">runtime</code>', '<code dir="ltr">node:22-alpine</code>', 'نصب فقط وابستگی‌های Production و کپی <code dir="ltr">dist</code>؛ <code dir="ltr">CMD node dist/main</code>', 'اجرای Production'],
      ],
    )}

    <h2 id="commands">دستورهای چرخه عمر</h2>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'دستورهای پرکاربرد',
      code: `# اعتبارسنجی فایل Compose
docker compose config

# ساخت Image سرویس API
docker compose build api

# اجرا در پس‌زمینه (با build در صورت نیاز)
docker compose up -d --build

# وضعیت و سلامت سرویس‌ها
docker compose ps

# لاگ زنده API
docker compose logs -f api

# آخرین ۱۰۰ خط لاگ
docker compose logs --tail=100 api

# ورود به Shell داخل Container API (Alpine)
docker compose exec api sh

# اتصال به psql داخل Container دیتابیس
docker compose exec db psql -U kureban -d kureban

# توقف سرویس‌ها بدون حذف Container
docker compose stop

# حذف Containerها و شبکه (Volume دیتابیس حفظ می‌شود)
docker compose down

# حذف کامل همراه با داده دیتابیس (خطرناک)
docker compose down -v`,
    })}

    <div class="callout callout-danger">
      <div class="callout-title">${KD.icons.danger}<span><code dir="ltr">docker compose down -v</code> داده‌ها را حذف می‌کند</span></div>
      <div>
        گزینه <code dir="ltr">-v</code> Volume نام‌دار <code dir="ltr">kureban_pgdata</code> را حذف می‌کند و
        تمام دسته‌بندی‌ها، مواد، بچ‌ها، آنالیزها، تراکنش‌های انبار و پیکربندی‌ها از بین می‌رود. برای توقف
        معمولی از <code dir="ltr">docker compose down</code> بدون <code dir="ltr">-v</code> استفاده کنید.
      </div>
    </div>

    <h2 id="migrations-in-docker">اجرای Migration داخل Docker</h2>
    <p>
      API در زمان بالا آمدن، Migrationها را <strong>خودکار اجرا نمی‌کند</strong>
      (<code dir="ltr">synchronize: false</code> است و در <code dir="ltr">main.ts</code> هیچ اجرای Migration
      وجود ندارد). پس از اولین راه‌اندازی یا پس از دریافت Migration جدید، دستور زیر را یک‌بار اجرا کنید:
    </p>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'Migration از داخل Container API',
      code: `# اجرای Migrationها
docker compose exec api npm run migration:run

# مشاهده وضعیت Migrationها
docker compose exec api npm run typeorm -- migration:show -d src/database/data-source.ts

# بازگرداندن آخرین Migration (با احتیاط)
docker compose exec api npm run migration:revert`,
    })}
    <p>
      کانتینر API در Compose به‌صورت پیش‌فرض <code dir="ltr">DATABASE_HOST=db</code> و
      <code dir="ltr">DATABASE_PORT=5432</code> دارد؛ بنابراین همین دستور داخل Container به دیتابیس درست وصل
      می‌شود. جزئیات کامل Migration در صفحه <a href="#/database">دیتابیس و Migration</a> آمده است.
    </p>

    <h2 id="production-image">ساخت و اجرای Image تولیدی</h2>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'Build نسخه Production',
      code: `docker build --target runtime -t kureban-api:0.3.0 .

# بررسی Image
docker images kureban-api`,
    })}
    <p>
      Image نهایی فقط <code dir="ltr">dist</code> و وابستگی‌های Production را دارد و با
      <code dir="ltr">node dist/main</code> اجرا می‌شود. نمونه اجرای آن روی Docker Desktop:
    </p>
    ${KD.codeBlock({
      lang: 'bash',
      label: 'اجرای Container تولیدی (مقادیر نمونه)',
      code: `docker run -d --name kureban-api \\
  -e KUREBAN_ADMIN_TOKEN \\
  -p 3000:3000 \\
  -e NODE_ENV=production \\
  -e PORT=3000 \\
  -e API_PREFIX=api \\
  -e CORS_ORIGIN=https://frontend.example.com \\
  -e DATABASE_HOST=host.docker.internal \\
  -e DATABASE_PORT=5432 \\
  -e DATABASE_USER=kureban \\
  -e DATABASE_PASSWORD=change-me \\
  -e DATABASE_NAME=kureban \\
  kureban-api:0.3.0`,
    })}
    <div class="callout callout-warn">
      <div class="callout-title">${KD.icons.warn}<span>دسترسی Container به دیتابیس</span></div>
      <div>
        <code dir="ltr">host.docker.internal</code> روی Docker Desktop (Windows/macOS) کار می‌کند. روی Linux
        باید <code dir="ltr">--add-host=host.docker.internal:host-gateway</code> اضافه کنید یا Container را
        به همان شبکه دیتابیس وصل کنید. مقدار <code dir="ltr">DATABASE_PASSWORD</code> در مثال فقط جایگزین
        است؛ رمز واقعی را از Secret Store محیط تأمین کنید.
      </div>
    </div>
    <p>
      در محیط Production، Migration را پیش از شروع سرویس جدید و به‌صورت یک مرحله جداگانه Deploy اجرا کنید.
      اسکریپت آماده آن در <code dir="ltr">package.json</code> وجود دارد:
      <code dir="ltr">npm run migration:run:prod</code> (اجرای CLI روی <code dir="ltr">dist/database/data-source.js</code>).
    </p>

    <h2 id="dev-vs-prod">تفاوت محیط توسعه و Production</h2>
    ${KD.table(
      ['موضوع', 'توسعه (Compose)', 'Production (runtime)'],
      [
        ['اجرای کد', '<code dir="ltr">nest start --watch</code> روی سورس mount‌شده', '<code dir="ltr">node dist/main</code> روی خروجی build'],
        ['وابستگی‌ها', 'کل وابستگی‌ها شامل devDependencies', 'فقط <code dir="ltr">npm ci --omit=dev</code>'],
        ['تغییر کد', 'بدون rebuild و با watch', 'نیازمند build و استقرار Image جدید'],
        ['Migration', 'دستی داخل Container یا میزبان', 'دستی به‌عنوان مرحله Deploy؛ هرگز خودکار'],
        ['داده', 'Volume <code dir="ltr">kureban_pgdata</code>', 'بسته به زیرساخت دیتابیس خارجی'],
        ['CORS', 'معمولاً <code dir="ltr">*</code>', 'Origin دقیق Frontend'],
      ],
    )}

    <h2 id="docker-notes">نکات عملی</h2>
    <ul>
      <li>برای اعمال تغییر متغیرهای Environment روی Container در حال اجرا، از <code dir="ltr">docker compose up -d --force-recreate api</code> استفاده کنید؛ <code dir="ltr">restart</code> مقدار جدید <code dir="ltr">.env</code> را وارد Container نمی‌کند.</li>
      <li>اگر پورت ۳۰۰۰ یا ۵۴۳۲ اشغال است، در <code dir="ltr">.env</code> مقدار <code dir="ltr">PORT</code> یا <code dir="ltr">POSTGRES_PORT</code> را تغییر دهید.</li>
      <li>لاگ‌های API شامل مسیرهای Map‌شده NestJS و خطاهای دیتابیس است؛ اولین محل بررسی مشکلات اتصال، همین لاگ است.</li>
      <li>حذف Container با <code dir="ltr">docker compose down</code> داده دیتابیس را حذف نمی‌کند؛ حذف Volume فقط با <code dir="ltr">-v</code> انجام می‌شود.</li>
      <li>برای پاک‌سازی کامل محیط توسعه (شامل داده) آگاهانه از <code dir="ltr">docker compose down -v</code> استفاده کنید، نه به‌عنوان بخشی از چرخه عادی.</li>
    </ul>
  `,
});
