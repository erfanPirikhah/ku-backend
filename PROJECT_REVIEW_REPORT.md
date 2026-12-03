# گزارش تست و بازبینی فنی پروژه Kureban (پایان Stage 2)

- **تاریخ بررسی:** ۲۰۲۶-۱۱-۳۰
- **محیط:** Docker Compose روی ویندوز (Git Bash) — کانتینرهای `kureban-api` و `kureban-db`
- **نسخه‌ها:** Node 22 (ایمیج)، NestJS 11، TypeORM 0.3.31، PostgreSQL 16.16، npm
- **دامنه بررسی:** API، منطق دامنه، لایه داده، اعتبارسنجی، خطاها، مهاجرت‌ها و تست‌ها
- **دامنه خارج از بررسی:** رابط کاربری (وجود ندارد)، احراز هویت (طبق نیازمندی وجود ندارد)، تست بار/کارایی، بیلد کامل ایمیج (قبلاً به‌دلیل 403 رجیستری ممکن نبود؛ این بار دوباره اجرا نشد)

---

## ۱) خلاصه اجرایی

زیرساخت پروژه سالم است: برنامه بالا می‌آید، `/api/health` و Swagger کار می‌کنند، پاسخ‌ها پاکت استاندارد دارند، اعتبارسنجی‌ها دقیق‌اند، منطق دفتر انبار درست پیاده‌سازی شده و سازگاری موجودی در سطح SQL نیز تأیید شد.

اما **پروژه در وضعیت فعلی برای استفاده عملی آماده نیست**، به‌دلیل ۳ باگ عملکردی قطعی و ۱ ناسازگاری مستند/کد:

| # | شدت | یافته | وضعیت |
|---|-----|-------|-------|
| ۱ | **P0 (استقرار)** | مهاجرت‌ها در محیط Docker اجرا نشده بودند؛ **همه‌ی مسیرهای دامنه ۵۰۰** می‌دادند در حالی که health=200 بود | در این بررسی اجرا و رفع شد؛ ولی رفتار پیش‌فرض Compose هنوز این خطا را می‌سازد |
| ۲ | **P1** | `GET /api/materials/:materialId/batches` **همیشه ۵۰۰** می‌دهد (حتی بدون فیلتر) | اصلاح نشده — نیاز به تغییر کد |
| ۳ | **P2** | ارسال `null` در فیلدهای اجباری PATCH (مثل `name`, `status`, `batchNumber`) باعث **۵۰۰** می‌شود نه ۴۰۰ | اصلاح نشده |
| ۴ | **P2** | `batchNumber` بین ۶۵ تا ۸۰ کاراکتر باعث **۵۰۰** و rollback می‌شود (`reference_code varchar(64)`) | اصلاح نشده |
| ۵ | **P2** | `ADJUSTMENT` مثبت روی بچ غیر `APPROVED` با ۴۰۹ رد می‌شود، ولی مستند پروژه می‌گوید مجاز است | نیاز به تصمیم/هم‌ترازی |
| ۶ | P3 | `occurredAt` در آینده (مثلاً ۲۰۳۰) بدون هیچ محدودیتی پذیرفته می‌شود | تصمیم محصولی |

**نتیجه تست‌ها:** بیلد ✅، تست واحد ۱۵/۱۵ ✅، e2e پروژه ۱۳/۱۳ ✅، بررسی زنده API ۱۸۰ ادعا (۱۷۳ تأیید، ۷ خطا مربوط به ۶ یافته بالا) ✅/⚠️، بررسی SQL سازگاری دفتر انبار ۱۰۰٪ ✅.

> نکته کلیدی: مجموعه e2e پروژه ۱۳/۱۳ پاس می‌شود، در حالی که مسیر «لیست بچ‌ها» کاملاً خراب است؛ یعنی **پوشش تست این مسیر خالی است**.

---

## ۲) روش انجام تست

1. **بازبینی ایستا:** خواندن کامل ۵۷ فایل TypeScript (~۳٬۰۰۰ خط)، مهاجرت، Dockerfile/Compose و تست‌ها.
2. **تست زنده API:** اسکریپت موقت (خارج از پروژه) با ۱۸۰ ادعا روی کانتینر در حال اجرا: مسیرها، پاکت پاسخ، کدهای خطا، اعتبارسنجی، مرزها، رفتار هم‌زمانی.
3. **تست‌های خود پروژه:** `npm test` (۱۵ تست، ۳ سوئیت)، `npm run build`، و `npm run test:e2e` روی یک دیتابیس مجزای `kureban_test` (ساخته و بعد حذف شد) — تا داده‌های محیط فعلی دست‌نخورده بماند.
4. **بررسی سطح داده:** کوئری‌های SQL برای تطبیق `current_quantity_kg` با جمع دفتر، موجودی منفی، بچ بدون تراکنش افتتاحیه و تحلیل یتیم.
5. **بازتولید هدفمند** هر باگ با curl و استخراج پیام دقیق از لاگ کانتینر.

---

## ۳) یافته‌ها با جزئیات

### ۳-۱) P0 — مهاجرت اجرا نشده و health گمراه‌کننده

**مشاهده:** در محیطی که کاربر اجرا کرده بود، دیتابیس `kureban` **هیچ جدولی نداشت** و جدول `migrations` هم وجود نداشت. در نتیجه:

```
GET /api/health        -> 200 {"database":"up"}
GET /api/docs          -> 200
GET /api/docs-json     -> 200
GET /api/materials     -> 500 {"code":"INTERNAL_ERROR"}
GET /api/inventory/summary -> 500
```

لاگ کانتینر:

```
QueryFailedError: relation "raw_materials" does not exist
```

**علت:** طبق مستند خود پروژه، مهاجرت در Compose به‌صورت دستی اجرا می‌شود:

```bash
docker compose run --rm api npm run migration:run
```

اما `docker compose up` این کار را انجام نمی‌دهد و بررسی سلامت هم فقط `SELECT 1` می‌زند، پس نبودِ schema را تشخیص نمی‌دهد. این یک تله عملیاتی واقعی است: سرویس «سبز» به نظر می‌رسد ولی کل دامنه ۵۰۰ می‌دهد.

**اقدام در این بررسی:** مهاجرت با همان دستور مستند اجرا شد و هر ۵ جدول + `migrations` ساخته شد. سپس همه تست‌ها روی schema موجود اجرا شدند.

**پیشنهاد:**
- اجرای خودکار مهاجرت در entrypoint (مثلاً `node ./node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js && node dist/main`) یا یک سرویس `migrate` در Compose با `depends_on`.
- افزودن readiness که وجود جدول `migrations` و نبود مهاجرت معلق را بررسی کند (نه فقط `SELECT 1`).
- در README/`PROJECT_PROGRESS.md` صریح‌تر شود که بدون این دستور API عملاً کار نمی‌کند.

---

### ۳-۲) P1 — مسیر «لیست بچ‌های یک ماده» همیشه ۵۰۰ می‌دهد

**بازتولید:**

```bash
curl -i http://localhost:3000/api/materials/<materialId>/batches
# HTTP/1.1 500
```

بدون فیلتر، با `?status=...` و با `?search=...` هر سه ۵۰۰.

**شواهد لاگ:**

```
TypeError: Cannot read properties of undefined (reading 'databaseName')
  at SelectQueryBuilder.createOrderByCombinedWithSelectExpression
  at SelectQueryBuilder.executeEntitiesAndRawResults
  at BatchesService.findAll (src/modules/batches/batches.service.ts:130)
```

**علت دقیق:** در `src/modules/batches/batches.service.ts` خطوط ۱۲۶–۱۲۷:

```ts
.orderBy('batch.received_at', 'DESC')
.addOrderBy('batch.batch_number', 'ASC')
```

این کوئری `innerJoinAndSelect` دارد؛ TypeORM برای مرتب‌سازی در کوئری join‌دار نام **property** را انتظار دارد، نه نام ستون دیتابیس. `received_at`/`batch_number` property نیستند و در نتیجه metadata ستون `undefined` می‌شود و کرش رخ می‌دهد.
(در کوئری‌های بدون join مثل تاریخچه انبار و لیست تحلیل‌ها، رشته‌ی snake_case به‌صورت خام عبور می‌کند و خطا نمی‌دهد — به همین دلیل این باگ فقط در همین مسیر دیده می‌شود.)

**تأثیر:** عملاً **هیچ راهی برای فهرست‌کردن بچ‌ها** وجود ندارد (مسیر `GET /api/batches` هم طبق طراحی وجود ندارد). این مسیر یکی از پرکاربردترین‌ها برای انبارداری است.

**پیشنهاد اصلاح:**

```ts
.orderBy('batch.receivedAt', 'DESC')
.addOrderBy('batch.batchNumber', 'ASC')
```

و افزودن یک تست e2e برای `GET /api/materials/:id/batches` (با و بدون فیلتر) — دقیقاً همان چیزی که الان پوشش ندارد.

---

### ۳-۳) P2 — `null` در PATCH باعث ۵۰۰ می‌شود (به‌جای ۴۰۰)

**بازتولید:**

```bash
curl -X PATCH .../api/material-categories/<id> -d '{"name":null}'   # 500
curl -X PATCH .../api/materials/<id>          -d '{"name":null}'   # 500
curl -X PATCH .../api/batches/<id>            -d '{"status":null}' # 500
```

**شواهد لاگ (تکرارشونده):**

```
QueryFailedError: null value in column "name" of relation "material_categories" violates not-null constraint
QueryFailedError: null value in column "name" of relation "raw_materials" violates not-null constraint
QueryFailedError: null value in column "status" of relation "material_batches" violates not-null constraint
```

**علت:** `PartialType(...)` و `@IsOptional()` در class-validator مقدار `null` را «رد نمی‌کنند» بلکه از اعتبارسنجی رد می‌کنند. سپس در سرویس شرط `if (dto.x !== undefined)` مقدار `null` را می‌پذیرد و به دیتابیس می‌نویسد.

مسیرهای درگیر (همه با همان الگو):
- `src/modules/materials/material-categories.service.ts:95` (`name`؛ و به همین شکل `code`/`isActive`)
- `src/modules/materials/materials.service.ts:105` (`name`؛ و `code`/`isActive`)
- `src/modules/batches/batches.service.ts:166-171` (`batchNumber`، `status`، `receivedAt`؛ متن/توضیحات امن هستند چون `?.trim() || null` دارند)

**پیشنهاد:** یا در سرویس‌ها برای فیلدهای غیرقابل‌null صریحاً `null` را با ۴۰۰ رد کنید، یا یک دکوراتور `IsOptionalButNotNull` بسازید (جای `@IsOptional` که `null` را skip می‌کند) تا `@IsString`/`@IsEnum` مقدار `null` را بگیرد. در هر دو حالت، تست e2e برای این حالت اضافه شود.

---

### ۳-۴) P2 — شماره بچ ۶۵ تا ۸۰ کاراکتری → ۵۰۰

**بازتولید:** ایجاد بچ با `batchNumber` به طول ۸۰ کاراکتر (که DTO و ستون `varchar(80)` مجاز می‌دانند).

**شواهد:**

```
QueryFailedError: value too long for type character varying(64)
```

**علت:** در `src/modules/batches/batches.service.ts:97` تراکنش افتتاحیه `referenceCode: batch.batchNumber` می‌گیرد، اما ستون `inventory_transactions.reference_code` در مهاجرت `varchar(64)` است. کل تراکنش batch rollback می‌شود و کاربر ۵۰۰ می‌بیند (نه ۴۰۰).

**پیشنهاد:** هم‌ترازی طول‌ها — یا ستون `reference_code` به ۸۰ افزایش یابد (مهاجرت جدید)، یا `referenceCode` برای افتتاحیه کوتاه/تولیدشده باشد، یا `batchNumber` حداکثر ۶۴ کاراکتر شود (اما spec می‌گوید ۸۰). پیشنهاد اول با spec سازگارتر است.

---

### ۳-۵) P2 — ناسازگاری مستند و کد در ADJUSTMENT مثبت روی بچ غیر APPROVED

مستند (`PROJECT_PROGRESS.md`، قانون ۱۱) می‌گوید:

> `IN` و `ADJUSTMENT` مثبت در هر وضعیتی مجاز هستند تا کالای قرنطینه دریافت و اصلاح شود.

اما کد در `src/modules/inventory/inventory.service.ts:112-120`:

```ts
if (dto.type !== InventoryTransactionType.IN && !CONSUMABLE_BATCH_STATUSES.includes(batch.status)) {
  throw new ConflictException({ code: 'BATCH_NOT_APPROVED', ... });
}
```

یعنی **هر** `ADJUSTMENT` (مثبت و منفی) روی بچ غیر APPROVED رد می‌شود. تست زنده: `ADJUSTMENT +1` روی بچ `QUARANTINE` → `409 BATCH_NOT_APPROVED`، در حالی که `IN +10` همان بچ → `201`.

**پیشنهاد:** تصمیم بگیرید کدام سیاست درست است و کد یا مستند را هم‌تراز کنید. اگر مستند مرجع است:

```ts
const isConsumption =
  dto.type === InventoryTransactionType.OUT ||
  (dto.type === InventoryTransactionType.ADJUSTMENT && dto.quantityKg < 0);
if (isConsumption && !CONSUMABLE_BATCH_STATUSES.includes(batch.status)) { ... }
```

---

### ۳-۶) P3 — تاریخ تراکنش در آینده پذیرفته می‌شود

`POST /api/batches/:id/inventory-transactions` با `occurredAt: "2030-01-01T00:00:00.000Z"` → **201**. هیچ قاعده‌ای برای آینده/گذشته بودن تاریخ وجود ندارد؛ در حالی که این تاریخ روی مرتب‌سازی تاریخچه و بازه‌های گزارش اثر می‌گذارد. اگر این رفتار عمدی است، مستند شود؛ در غیر این صورت یک محدودیت (مثلاً حداکثر «اکنون + چند دقیقه») اضافه شود.

---

## ۴) ماتریس مسیرهای API

| # | متد و مسیر | نتیجه | توضیح |
|---|------------|-------|-------|
| ۱ | `GET /api/health` | ✅ | ۲۰۰، بررسی واقعی DB |
| ۲ | `GET /api/docs` | ✅ | ۲۰۰، HTML سواگر |
| ۳ | `GET /api/docs-json` | ✅ | سند OpenAPI خام (عمداً بدون پاکت) |
| ۴ | `POST /api/material-categories` | ✅ | ساخت، trim، uppercase، کد تکراری ۴۰۹ |
| ۵ | `GET /api/material-categories` | ✅ | فیلتر/search/صفحه‌بندی |
| ۶ | `GET /api/material-categories/:id` | ✅ | ۲۰۰/۴۰۴ |
| ۷ | `PATCH /api/material-categories/:id` | ⚠️ | حالت معتبر ۲۰۰؛ `null` → ۵۰۰ |
| ۸ | `DELETE /api/material-categories/:id` | ✅ | غیرفعال‌سازی idempotent |
| ۹ | `POST /api/materials` | ✅ | دسته غیرفعال ۴۰۹، دسته ناموجود ۴۰۴ |
| ۱۰ | `GET /api/materials` | ✅ | فیلترها و متای صفحه‌بندی |
| ۱۱ | `GET /api/materials/:id` | ✅ | ۲۰۰/۴۰۴ |
| ۱۲ | `PATCH /api/materials/:id` | ⚠️ | تغییر دسته اعتبارسنجی می‌شود؛ `null` → ۵۰۰ |
| ۱۳ | `DELETE /api/materials/:id` | ✅ | غیرفعال‌سازی؛ ساخت بچ ۴۰۹ |
| ۱۴ | `POST /api/materials/:materialId/batches` | ✅ | تراکنش افتتاحیه، کد تکراری ۴۰۹، تاریخ نامعتبر ۴۰۰، quantity صفر |
| ۱۵ | **`GET /api/materials/:materialId/batches`** | ❌ | **همیشه ۵۰۰** (با و بدون فیلتر) |
| ۱۶ | `GET /api/batches/:id` | ✅ | ۲۰۰/۴۰۴ |
| ۱۷ | `PATCH /api/batches/:id` | ⚠️ | متادیتا/وضعیت ۲۰۰؛ quantity تغییرناپذیر ۴۰۰؛ `null` → ۵۰۰ |
| ۱۸ | `POST /api/batches/:batchId/analyses` | ✅ | validity اجباری، نماد آزاد، درصد ۰–۱۰۰ |
| ۱۹ | `GET /api/batches/:batchId/analyses` | ✅ | فیلتر عنصر/اعتبار/منبع، تاریخچه حفظ می‌شود |
| ۲۰ | `GET /api/analyses/:id` | ✅ | ۲۰۰/۴۰۴ |
| ۲۱ | `GET /api/batches/:batchId/inventory` | ✅ | موجودی + `ledgerQuantityKg` + `consistent` |
| ۲۲ | `GET /api/batches/:batchId/inventory-transactions` | ✅ | فیلتر نوع و بازه تاریخ، صفحه‌بندی |
| ۲۳ | `POST /api/batches/:batchId/inventory-transactions` | ⚠️ | IN/OUT/ADJUSTMENT درست؛ فقط ناسازگاری ۳-۵ |
| ۲۴ | `GET /api/inventory/summary` | ✅ | گروه‌بندی بر اساس ماده و وضعیت، شامل مواد بدون بچ |

---

## ۵) بررسی منطق انبار (نتیجه تست)

| قاعده | نتیجه |
|-------|-------|
| بچ با مقدار اولیه > ۰ یک تراکنش `IN` افتتاحیه در همان DB transaction می‌سازد | ✅ (reason و referenceCode درست) |
| بچ با مقدار اولیه ۰ هیچ ردیفی نمی‌سازد و ledger=۰ سازگار است | ✅ |
| `IN`/`OUT` باید مثبت باشند؛ `ADJUSTMENT` باید غیرصفر و علامت‌دار باشد | ✅ صفر → ۴۰۰ `INVALID_QUANTITY` |
| موجودی منفی ممکن نیست | ✅ ۴۰۹ `INSUFFICIENT_INVENTORY` و هیچ ردیفی نوشته نمی‌شود |
| `OUT` و `ADJUSTMENT` منفی فقط روی بچ `APPROVED` | ✅ ۴۰۹ `BATCH_NOT_APPROVED` |
| `IN` روی بچ قرنطینه مجاز است | ✅ |
| `ADJUSTMENT` مثبت روی بچ غیر APPROVED | ⚠️ ۴۰۹ (خلاف مستند — یافته ۳-۵) |
| به‌روزرسانی موجودی تحت قفل ردیف و در همان تراکنش | ✅ در ۳ بار اجرای هم‌زمان تست شد |
| دو `OUT` هم‌زمان ۶۰+۶۰ از ۱۰۰ → دقیقاً یکی ۲۰۱ و یکی ۴۰۹، مانده ۴۰ | ✅ (`consistent: true`) |
| `current_quantity_kg` با جمع علامت‌دار دفتر برابر است (روی همه بچ‌ها) | ✅ ۰ اختلاف |
| دفتر انبار و تحلیل‌ها append-only در سطح API | ✅ مسیر PATCH/DELETE وجود ندارد (۴۰۴) |
| `initialQuantityKg` پس از ساخت تغییرناپذیر | ✅ ۴۰۰ `IMMUTABLE_QUANTITY` |
| material/category حذف فیزیکی نمی‌شوند | ✅ فقط غیرفعال‌سازی |
| `PATCH` وضعیت هم‌زمان با `OUT` موجودی را خراب نمی‌کند | ✅ در ۳ اجرا سازگار ماند |

**نتیجه SQL:**

```
negative_balances=0
batches_without_opening=0
orphan_analyses=0
(هیچ بچی با اختلاف current_quantity_kg و جمع دفتر یافت نشد)
```

---

## ۶) کیفیت داده و اعتبارسنجی (تأییدشده)

- پاکت یکسان موفق/خطا؛ خطاها شامل `timestamp` و `path`؛ پیام ۵۰۰ عمومی است و stack فقط در لاگ سرور می‌ماند (خوب).
- کدهای خطای دامنه دقیق‌اند: `MATERIAL_CATEGORY_CODE_TAKEN`، `RAW_MATERIAL_CODE_TAKEN`، `BATCH_NUMBER_TAKEN`، `IMMUTABLE_QUANTITY`، `INSUFFICIENT_INVENTORY`، `BATCH_NOT_APPROVED`، `MATERIAL_CATEGORY_INACTIVE`، `RAW_MATERIAL_INACTIVE`، `*_NOT_FOUND`.
- `whitelist` + `forbidNonWhitelisted`: ویژگی ناشناخته در body/query → ۴۰۰.
- تاریخ فقط `YYYY-MM-DD` واقعی؛ `2026-02-31` رد می‌شود.
- کدها trim و uppercase می‌شوند؛ نام‌ها trim؛ توضیح خالی → `null`.
- عنصر شیمیایی محدود به لیست ثابت نیست (فقط `^[A-Z]{1,3}$`) و عناصر ثبت‌نشده صفر گزارش نمی‌شوند.
- `validityStatus` هرگز پیش‌فرض نمی‌شود؛ نبودش ۴۰۰ است.
- اعداد با `numeric(14,3)` و `numeric(8,4)` ذخیره می‌شوند (بدون float).
- صفحه‌بندی: پیش‌فرض ۲۰، سقف ۱۰۰، `page=0`/`limit=101` → ۴۰۰؛ متای `total/totalPages` درست.
- `isActive` در summary یک boolean واقعی است (نه رشته)؛ مواد بدون بچ با صفر برمی‌گردند.

---

## ۷) شکاف‌های تست پروژه

| شکاف | توضیح |
|------|-------|
| لیست بچ‌ها | هیچ تست e2e برای `GET /api/materials/:id/batches` وجود ندارد — به همین دلیل باگ P1 دیده نشد |
| `null` در PATCH | تست‌ها فقط ورودی معتبر و ویژگی ناشناخته را پوشش می‌دهند، نه `null` |
| شماره بچ بلند | طول‌های مرزی (۶۴/۶۵/۸۰) تست نشده |
| `ADJUSTMENT` مثبت روی بچ غیر APPROVED | فقط OUT و IN تست شده‌اند |
| توالی کامل دریافت→تحلیل→مصرف با چند ماده | تست‌ها هر کدام جداگانه‌اند؛ یک سناریوی یکپارچه وجود ندارد |
| رقابت PATCH وضعیت با مصرف | تست هم‌زمانی فقط OUT/OUT را پوشش می‌دهد |
| ۵۰۳ سلامت | در این بررسی دیتابیس را پایین نیاوردم (قبلاً تأیید شده بود) |

---

## ۸) بدهی فنی و ریسک‌های شناخته‌شده (تأیید مجدد)

1. **بدون احراز هویت/مجوز** — همه مسیرها عمومی‌اند (طبق نیازمندی فعلی، ولی قبل از هر استفاده واقعی لازم است).
2. **append-only فقط در سطح API** — کاربر SQL می‌تواند ردیف دفتر را تغییر/حذف کند؛ trigger یا نقش محدود وجود ندارد.
3. **موجودی denormalized** — `current_quantity_kg` بدون trigger تضمین‌کننده؛ فقط `consistent` گزارش می‌شود.
4. **بدون workflow وضعیت** — هر وضعیتی به هر وضعیتی می‌رود و تاریخچه وضعیت ندارد؛ `APPROVED` بدون هیچ تحلیل شیمیایی قابل تنظیم است.
5. **بدون حذف/آرشیو بچ** و بدون امکان اصلاح تحلیل‌ها (فقط رکورد جدید).
6. **بدون `GET /api/batches`** برای فهرست سراسری بچ‌ها؛ با خرابی مسیر per-material، الان هیچ لیستی وجود ندارد.
7. **طرح پاسخ در Swagger عمومی است** — DTOهای ورودی کامل مستندند ولی بدنه پاسخ‌ها schema اختصاصی ندارند؛ ضمناً `initialQuantityKg` در DTO ویرایش دیده می‌شود هرچند ۴۰۰ می‌دهد.
8. **بدون rate limit / request-id / لاگ ساخت‌یافته**؛ خطاها فقط در لاگ Nest دیده می‌شوند.
9. **صفحه‌بندی offset** — صفحات عمیق کند می‌شوند.
10. **`DATABASE_SSL=true`** گواهی self-signed را می‌پذیرد (`rejectUnauthorized: false`).
11. **نماد عنصر به حروف بزرگ تبدیل می‌شود** (`Si` → `SI`)؛ برای محاسبات بعدی مهم نیست ولی در نمایش/گزارش باید به آن توجه شود.
12. **`occurredAt` بدون کران** (یافته ۳-۶).

---

## ۹) اقدامات پیشنهادی به ترتیب اولویت

1. **P0:** اجرای خودکار مهاجرت در استقرار + readiness واقعی (بررسی schema/مهاجرت‌های معلق). تا این اصلاح نشود، هر `docker compose up` تازه همین خطا را می‌سازد.
2. **P1:** اصلاح `orderBy` در `batches.service.ts` به نام property + افزودن تست e2e برای لیست بچ‌ها (با status و search).
3. **P2:** رد کردن `null` برای فیلدهای اجباری در PATCH (دکوراتور یا بررسی سرویس) + تست.
4. **P2:** هم‌تراز کردن طول `batchNumber`/`reference_code` (پیشنهاد: افزایش ستون به ۸۰ با مهاجرت جدید) + تست مرز ۶۵ و ۸۰.
5. **P2:** تصمیم و هم‌ترازی سیاست `ADJUSTMENT` مثبت روی بچ غیر APPROVED (کد یا مستند).
6. **P3:** محدودیت تاریخ `occurredAt`، افزودن `GET /api/batches` با فیلترهای ماده/وضعیت، schema پاسخ در Swagger، و یک تست سناریوی سرتاسری (دریافت → تحلیل → تأیید → مصرف → گزارش).

---

## ۱۰) تغییراتی که در محیط شما انجام شد (شفاف‌سازی)

- **مهاجرت Stage 2 روی دیتابیس `kureban` اجرا شد** (قبل از آن هیچ جدولی وجود نداشت). جدول‌ها و رکورد مهاجرت اکنون موجودند.
- همه تست‌های زنده روی همین کانتینر اجرا شدند و **داده‌های تست در پایان با `TRUNCATE` پاک شدند**؛ اکنون هر پنج جدول دامنه خالی‌اند (`categories=0, materials=0, batches=0, analyses=0, ledger=0`) و `migrations=1` است.
- دیتابیس موقت `kureban_test` فقط برای اجرای e2e ساخته و سپس حذف شد؛ داده‌های `kureban` دست‌نخورده ماند.
- فایل‌های موقت تست در پوشه Temp سیستم بودند و پاک می‌شوند؛ **هیچ فایلی از سورس پروژه تغییر نکرد**.
- `/api/health` و `/api/materials` پس از پاک‌سازی: ۲۰۰.

---

## ۱۱) محدودیت‌های این بررسی

- تست ظرفیت/کارایی و load انجام نشد.
- سناریوی ۵۰۳ هنگام قطع دیتابیس دوباره اجرا نشد (قبلاً در Stage 1 تأیید شده بود) چون باعث اختلال در محیط در حال اجرا می‌شد.
- بیلد ایمیج Docker دوباره اجرا نشد (محدودیت رجیستری از قبل مستند است)؛ اما ایمیج فعلی در حال اجراست و همان کد را سرو می‌کند.
- هیچ رابط کاربری وجود ندارد؛ بررسی صرفاً API و داده است.
- احراز هویت وجود ندارد و بنابراین تست نشد.

---

## ۱۲) جمع‌بندی

پیاده‌سازی Stage 2 از نظر **مدل داده، تراکنش‌ها، قواعد موجودی، اعتبارسنجی و قرارداد پاسخ** کیفیت خوبی دارد و تست‌های واحد و e2e پروژه پاس می‌شوند. اما یک مسیر پرکاربرد (لیست بچ‌ها) کاملاً از کار افتاده، چند ورودی مرزی باعث ۵۰۰ می‌شوند و استقرار پیش‌فرض بدون اجرای دستی مهاجرت، API را عملاً بی‌استفاده می‌کند.

پیشنهاد: **قبل از شروع Stage 3**، پنج مورد P0/P1/P2 بخش ۹ اصلاح و تست‌های پوشش‌دهنده اضافه شوند تا بدهی فعلی به مراحل بعد منتقل نشود.
