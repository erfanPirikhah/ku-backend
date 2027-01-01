# مستندات اتصال Frontend به Kureban

وب‌سایت مستندات فارسی برای تیم Frontend پروژه **Kureban**.

- نسخه مستند **۱.۱.۰**
- نسخه OpenAPI **0.4.0**، نسخه بسته **0.3.0**
- بازبینی **۱ ژانویه ۲۰۲۷** روی کامیت **60f199b**

در سایت به بخش «عملیات ذوب و دسترسی» و «تطبیق با سند ذوب‌یار» مراجعه کنید.
[گزارش تطبیق ده ماژول](../EDE-FOUNDRY-AI-01.md) · [گزارش فنی](../../KUREBAN_BACKEND_IMPLEMENTATION_REPORT.md)

## مشاهده مستند

مستند یک سایت کاملاً Static است و برای مطالعه به Backend نیاز ندارد.

### روش ۱: باز کردن مستقیم فایل

فایل `index.html` را در مرورگر باز کنید. همه صفحه‌ها، جستجو، کپی نمونه‌ها و چک‌لیست بدون سرور کار می‌کنند.
(فونت فارسی از CDN بارگذاری می‌شود؛ در حالت آفلاین به فونت جایگزین Tahoma برمی‌گردد.)

### روش ۲: اجرای Static Server (پیشنهادی)

داخل همین پوشه (`docs/frontend-integration`) یکی از دستورهای زیر را اجرا کنید:

```bash
# اگر Python دارید
python -m http.server 4173

# یا با Node.js
npx --yes serve . -l 4173
```

سپس `http://localhost:4173` را باز کنید.

> لینک **Swagger UI** در هدر به `http://localhost:3000/api/docs` اشاره می‌کند و فقط زمانی کار می‌کند که
> Backend روی همان پورت اجرا شده باشد. بقیه مستند به Backend وابسته نیست.

## ساختار پروژه

```text
docs/frontend-integration/
├── index.html                  # پوسته سایت: Header، Sidebar، Search، TOC، Footer
├── tailwind.config.js          # تنظیم Tailwind و فونت/رنگ
├── README.md
└── assets/
    ├── css/
    │   ├── tailwind.css        # منبع Tailwind (قابل ویرایش)
    │   └── style.css           # خروجی کامپایل‌شده (در سایت استفاده می‌شود)
    ├── images/
    │   └── favicon.svg
    └── js/
        ├── components.js       # اجزای مشترک: Endpoint Card، جدول فیلد، Code Block، Badge
        ├── navigation.js       # مسیریابی Hash، Sidebar، TOC، صفحه قبل/بعد
        ├── search.js           # ایندکس و جستجوی سمت کلاینت
        ├── app.js              # کپی، منوی موبایل، چک‌لیست ماندگار
        └── pages/
            ├── 01-overview.js
            ├── 02-getting-started.js
            ├── 03-docker.js
            ├── 04-database.js
            ├── 05-conventions.js
            ├── 06-api-system.js
            ├── 07-api-material-categories.js
            ├── 08-api-materials.js
            ├── 09-api-batches.js
            ├── 10-api-analyses.js
            ├── 11-api-inventory.js
            ├── 12-api-elements.js
            ├── 13-api-grades.js
            ├── 14-api-grade-limits.js
            ├── 15-api-furnaces.js
            ├── 16-api-parameters.js
            ├── 17-roadmap.js
            └── 18-errors.js
```

هر فایل داخل `pages/` یک صفحه را با `KD.page({...})` ثبت می‌کند. صفحه‌ها با `<script>` معمولی (بدون
Module، بدون Build زمان اجرا) بارگذاری می‌شوند تا باز کردن مستقیم `index.html` هم کار کند.

## امکانات سایت

- طراحی کاملاً RTL با فونت Vazirmatn و Fallback محلی.
- Sidebar قابل باز/بسته شدن برای هر گروه؛ وضعیت گروه‌ها در `localStorage` ذخیره می‌شود.
- مسیریابی Hash بدون نیاز به سرور: `#/overview`، `#/api-grades` و لینک به بخش‌ها با `@`.
- فهرست مطالب (TOC) برای هر صفحه و هایلایت بخش جاری.
- جستجوی فارسی در عنوان و متن همه صفحه‌ها با نرمال‌سازی ی/ك و حذف نیم‌فاصله؛ میان‌بر `Ctrl+K` یا `/`.
- Syntax Highlighting سمت کلاینت برای JSON و HTTP.
- دکمه کپی برای همه Code Blockها و مسیر هر Endpoint.
- Badge رنگی برای Methodها و کارت جداگانه برای Request/Response/Error.
- چک‌لیست نقشه راه با ذخیره وضعیت در مرورگر.
- Responsive برای موبایل و دسکتاپ؛ منوی کشویی در موبایل.
- نمونه‌های JSON/HTTP با برچسب «نمونه / Example» مشخص شده‌اند.

## ویرایش محتوا

1. صفحه مربوطه را در `assets/js/pages/` ویرایش کنید یا فایل جدید بسازید.
2. اگر فایل جدید است، آن را در انتهای `index.html` (قبل از `navigation.js`) اضافه کنید.
3. شناسه صفحه را در آرایه `NAV` داخل `assets/js/navigation.js` قرار دهید.
4. برای اجزای تکراری از توابع `KD.endpoint`، `KD.table`، `KD.codeBlock`، `KD.callout` و
   `KD.endpointsTable` استفاده کنید تا ظاهر و ساختار یکسان بماند.
5. پس از تغییر کلاس‌های Tailwind در HTML/JS، CSS را دوباره بسازید (بخش بعد).

## ساخت مجدد CSS

فایل `assets/css/style.css` خروجی کامپایل‌شده Tailwind است. برای بازسازی آن، در همین پوشه اجرا کنید:

```bash
npx --yes tailwindcss@3.4.17 \
  -c tailwind.config.js \
  -i assets/css/tailwind.css \
  -o assets/css/style.css \
  --minify
```

این دستور فقط در زمان توسعه اجرا می‌شود و برای مشاهده سایت لازم نیست. اگر کلاس جدیدی اضافه کردید و
`style.css` را بازسازی نکردید، آن کلاس در سایت دیده نمی‌شود.

## منابع خارجی

تنها منبع خارجی، فونت **Vazirmatn** از Google Fonts است که در `index.html` لینک شده است. هیچ فریم‌ورک
JavaScript، کتابخانه Syntax Highlighting، سرویس جستجو یا CDN دیگری استفاده نمی‌شود.

## صحت اطلاعات و روش اعتبارسنجی

محتوا بر پایه موارد زیر تدوین و بررسی شده است:

- سورس کد Controllerها، DTOها، Entityها، سرویس‌ها، Migrationها، فایل‌های Docker و `package.json`.
- ۷۲ عملیات در ۱۲ گروه شامل ۲۵ مسیر جدید عملیات ذوب.
- اجرای پنج Migration و آزمون با دیتابیس ایزوله برای دسته‌بندی، ماده، بچ، آنالیز،
  تراکنش انبار، عنصر، گرید، محدوده، کوره و پارامتر و مقایسه ساختار پاسخ‌ها.

نمونه‌های JSON و HTTP برای خوانایی با شناسه‌ها و زمان‌های نمونه نوشته شده‌اند و با برچسب «نمونه / Example»
مشخص شده‌اند. ساختار فیلدها، انواع، قواعد اعتبارسنجی، ترتیب لیست‌ها و کدهای خطا با پیاده‌سازی واقعی تطبیق
داده شده‌اند.

### محدودیت‌های شناخته‌شده

- پاسخ‌های Stage 2 (دسته‌بندی، ماده، بچ، آنالیز، انبار، Health) در Swagger فقط `type: object` دارند و
  Schema تفصیلی ندارند؛ مستند برای این بخش‌ها از سورس سرویس و پاسخ واقعی استفاده می‌کند.
- برای مسیرهای کسب‌وکار توکن Bearer الزامی است. نمونه‌های کوتاه بدون هدر را با توکن کاربر اجرا کنید.
- پیاده‌سازی عملیات ذوب جزئی است. پذیرش کارخانه و اتصال مستقیم تجهیزات همچنان باز است.
- این مستند جایگزین OpenAPI یا سورس کد نیست؛ در صورت تغییر Backend باید هم‌زمان به‌روزرسانی شود.
