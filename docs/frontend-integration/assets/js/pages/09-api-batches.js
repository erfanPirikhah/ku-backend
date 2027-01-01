KD.page({
  id: 'api-batches',
  title: 'بچ‌های مواد',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'بچ یک دریافت مشخص از یک ماده اولیه است. ساخت بچ، موجودی اولیه را به‌صورت تراکنش افتتاحیه در دفتر انبار ثبت می‌کند و مقدار اولیه از طریق API قابل ویرایش نیست.',
  html: `
    <p>شرایط خروج دستی با انتخاب برای ذوب متفاوت است. موتور برای هر بچ تأیید QC و برای بچ مشروط سقف مجاز را بررسی می‌کند. تغییر وضعیت بچ به مجوز batch.approve نیاز دارد.</p>
    <h2 id="batch-intro">معرفی گروه</h2>
    <p>
      هر بچ به یک ماده اولیه تعلق دارد و شماره بچ آن در محدوده همان ماده یکتاست. دو عدد موجودی در بچ وجود
      دارد: <code dir="ltr">initialQuantityKg</code> (مقدار دریافتی اولیه) و
      <code dir="ltr">currentQuantityKg</code> (موجودی جاری). هیچ‌کدام از طریق PATCH قابل تغییر نیستند؛
      موجودی جاری فقط با تراکنش‌های دفتر انبار تغییر می‌کند.
    </p>
    <p>
      هنگام ساخت بچ با مقدار اولیه بزرگ‌تر از صفر، Backend در همان تراکنش دیتابیس یک رکورد
      <code dir="ltr">IN</code> با دلیل <code dir="ltr">"Opening inventory for batch ..."</code> و
      <code dir="ltr">referenceCode</code> برابر شماره بچ ایجاد می‌کند. اگر مقدار اولیه صفر باشد، هیچ
      تراکنش افتتاحیه‌ای ساخته نمی‌شود.
    </p>
    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>فهرست بچ سراسری وجود ندارد</span></div>
      <div>
        بچ‌ها فقط زیر مسیر یک ماده فهرست می‌شوند: <code dir="ltr">GET /api/materials/:materialId/batches</code>.
        اگر UI به «همه بچ‌ها» نیاز دارد، باید برای هر ماده فراخوانی کند یا از خلاصه انبار
        (<code dir="ltr">/api/inventory/summary</code>) به‌عنوان نمای تجمیعی استفاده کند.
      </div>
    </div>

    <h2 id="batch-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/materials/:materialId/batches', purpose: 'ساخت بچ و تراکنش افتتاحیه', input: 'Path: materialId، Body بچ', output: 'بچ ساخته‌شده' },
      { method: 'GET', path: '/api/materials/:materialId/batches', purpose: 'فهرست بچ‌های یک ماده', input: 'Path: materialId، Query: page, limit, status, search', output: '<code dir="ltr">{ items, meta }</code>' },
      { method: 'GET', path: '/api/batches/:id', purpose: 'دریافت یک بچ', input: 'Path: id', output: 'بچ' },
      { method: 'PATCH', path: '/api/batches/:id', purpose: 'ویرایش متادیتا یا وضعیت', input: 'Path: id، Body جزئی', output: 'بچ ویرایش‌شده' },
    ])}

    <h2 id="batch-status">وضعیت‌های بچ</h2>
    ${KD.table(
      ['مقدار status', 'مصرف مجاز است؟', 'توضیح'],
      [
        ['<code dir="ltr">APPROVED</code>', 'بله', 'تنها وضعیتی که تراکنش <code dir="ltr">OUT</code> یا <code dir="ltr">ADJUSTMENT</code> منفی روی آن مجاز است.'],
        ['<code dir="ltr">CONDITIONAL</code>', 'خیر', 'مصرف (خروج یا اصلاح منفی) مسدود است؛ دریافت و اصلاح مثبت مجاز است.'],
        ['<code dir="ltr">QUARANTINE</code>', 'خیر', 'مصرف مسدود است؛ دریافت و اصلاح مثبت مجاز است.'],
        ['<code dir="ltr">NO_VALID_INFORMATION</code>', 'خیر', 'وضعیت پیش‌فرض ساخت؛ مصرف مسدود است تا وضعیت صریحاً تغییر کند.'],
      ],
    )}
    <p>
      این جدول از قانون سرویس انبار می‌آید: فقط <code dir="ltr">APPROVED</code> در فهرست وضعیت‌های قابل
      مصرف قرار دارد. تغییر وضعیت با PATCH آزاد است، اما اثر آن روی مصرف فقط از طریق تراکنش انبار اعمال
      می‌شود.
    </p>

    <h2 id="batch-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-batch',
      method: 'POST',
      path: '/api/materials/:materialId/batches',
      title: 'ساخت بچ و تراکنش افتتاحیه',
      purpose:
        'بچ جدیدی برای ماده مشخص می‌سازد. اگر مقدار اولیه بزرگ‌تر از صفر باشد، تراکنش <code dir="ltr">IN</code> افتتاحیه در همان تراکنش دیتابیس ثبت می‌شود.',
      when: 'هنگام ثبت محموله دریافتی جدید در انبار.',
      returns:
        'بچ ساخته‌شده با موجودی اولیه و جاری برابر مقدار ورودی و شیء خلاصه ماده.',
      pathParams: [{ name: 'materialId', type: 'uuid', required: true, notes: 'شناسه ماده اولیه موجود و فعال.' }],
      body: [
        { name: 'batchNumber', type: 'string', status: 'اجباری', notes: 'پس از trim باید ۱ تا ۸۰ کاراکتر باشد. یکتا در محدوده همان ماده؛ حروف کوچک و بزرگ متفاوت‌اند.' },
        { name: 'supplierName', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۱۶۰ کاراکتر؛ رشته خالی به null تبدیل می‌شود.' },
        { name: 'initialQuantityKg', type: 'number', status: 'اجباری', notes: 'بین ۰ و ۱٬۰۰۰٬۰۰۰٬۰۰۰؛ حداکثر ۳ رقم اعشار؛ به مقیاس ۳ گرد می‌شود.' },
        { name: 'receivedAt', type: 'string (date)', status: 'اجباری', notes: 'تاریخ تقویمی معتبر با قالب <code dir="ltr">YYYY-MM-DD</code>.' },
        { name: 'notes', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی به null تبدیل می‌شود.' },
        { name: 'status', type: 'enum', status: 'اختیاری', notes: 'یکی از چهار وضعیت جدول بالا؛ پیش‌فرض <code dir="ltr">NO_VALID_INFORMATION</code>.' },
      ],
      request: `POST /api/materials/2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d/batches HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "batchNumber": "B-2026-001",
  "supplierName": "Supplier A",
  "initialQuantityKg": 1000.5,
  "receivedAt": "2026-12-01",
  "notes": "First delivery",
  "status": "APPROVED"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    "batchNumber": "B-2026-001",
    "materialId": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
    "material": {
      "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
      "name": "Steel scrap",
      "code": "RM-SCRAP-01"
    },
    "supplierName": "Supplier A",
    "initialQuantityKg": 1000.5,
    "currentQuantityKg": 1000.5,
    "receivedAt": "2026-12-01",
    "notes": "First delivery",
    "status": "APPROVED",
    "createdAt": "2026-12-04T08:25:00.000Z",
    "updatedAt": "2026-12-04T08:25:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Validation نامعتبر (شماره بچ، مقدار، تاریخ، وضعیت یا فیلد ناشناخته)' },
        { status: '404', code: 'RAW_MATERIAL_NOT_FOUND', when: 'ماده با materialId وجود ندارد' },
        { status: '409', code: 'RAW_MATERIAL_INACTIVE', when: 'ماده وجود دارد اما غیرفعال است' },
        { status: '409', code: 'BATCH_NUMBER_TAKEN', when: 'شماره بچ برای همین ماده قبلاً استفاده شده است' },
      ],
      notes: [
        'این عملیات دو نوشتن دارد (بچ و تراکنش افتتاحیه) اما اتمیک است؛ اگر یکی شکست بخورد، هیچ‌کدام باقی نمی‌ماند.',
        'اگر <code dir="ltr">initialQuantityKg = 0</code> بفرستید، بچ ساخته می‌شود اما تاریخچه تراکنش‌های آن خالی است. برای ورود موجودی بعدی از تراکنش <code dir="ltr">IN</code> استفاده کنید.',
        'شماره بچ به uppercase تبدیل نمی‌شود. یکتایی در محدوده هر ماده است؛ دو ماده مختلف می‌توانند شماره یکسان داشته باشند.',
        'تراکنش افتتاحیه با <code dir="ltr">occurredAt = receivedAt + T00:00:00.000Z</code> ثبت می‌شود؛ در تاریخچه انبار همین زمان را می‌بینید.',
        'وضعیت پیش‌فرض <code dir="ltr">NO_VALID_INFORMATION</code> است؛ اگر می‌خواهید بچ بلافاصله قابل مصرف باشد، باید صریحاً <code dir="ltr">APPROVED</code> بفرستید.',
        'پس از ساخت، برای ثبت خروج یا اصلاح موجودی به <a href="#/api-inventory">گروه موجودی انبار</a> بروید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-batches',
      method: 'GET',
      path: '/api/materials/:materialId/batches',
      title: 'فهرست بچ‌های یک ماده',
      purpose:
        'بچ‌های ماده را با فیلتر وضعیت و جستجوی شماره بچ/تأمین‌کننده برمی‌گرداند. ترتیب: تاریخ دریافت نزولی، سپس شماره بچ صعودی.',
      when: 'صفحه بچ‌های ماده، انتخاب بچ برای ثبت آنالیز یا تراکنش انبار.',
      returns: 'شیء <code dir="ltr">{ items, meta }</code> با آیتم‌های بچ.',
      pathParams: [{ name: 'materialId', type: 'uuid', required: true, notes: 'شناسه ماده اولیه.' }],
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'status', type: 'enum', required: false, notes: 'یکی از <code dir="ltr">APPROVED/CONDITIONAL/QUARANTINE/NO_VALID_INFORMATION</code>.' },
        { name: 'search', type: 'string', required: false, notes: 'جستجوی جزئی در batchNumber یا supplierName؛ حداکثر ۱۶۰ کاراکتر.' },
      ],
      request: `GET /api/materials/2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d/batches?page=1&limit=20&status=APPROVED&search=B-2026 HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        "batchNumber": "B-2026-001",
        "materialId": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
        "material": { "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d", "name": "Steel scrap", "code": "RM-SCRAP-01" },
        "supplierName": "Supplier A",
        "initialQuantityKg": 1000.5,
        "currentQuantityKg": 1210.25,
        "receivedAt": "2026-12-01",
        "notes": "First delivery",
        "status": "APPROVED",
        "createdAt": "2026-12-04T08:25:00.000Z",
        "updatedAt": "2026-12-04T08:26:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر، status نامعتبر، page/limit نامعتبر یا Query ناشناخته' },
        { status: '404', code: 'RAW_MATERIAL_NOT_FOUND', when: 'ماده وجود ندارد' },
      ],
      notes: [
        'وجود ماده بررسی می‌شود، حتی اگر هیچ بچی نداشته باشد؛ ماده ناموجود ۴۰۴ می‌دهد.',
        'برای نمایش «موجودی جاری» از همین <code dir="ltr">currentQuantityKg</code> استفاده کنید، اما برای اطمینان از سازگاری دفتر، Endpoint موجودی بچ را جدا بخوانید.',
        'فیلتر وضعیت فقط یک مقدار می‌پذیرد؛ فیلتر چندوضعیتی در API وجود ندارد.',
        'تغییر وضعیت بچ در این فهرست بلافاصله دیده می‌شود؛ کش سمت کلاینت را پس از PATCH باطل کنید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-batch',
      method: 'GET',
      path: '/api/batches/:id',
      title: 'دریافت بچ',
      purpose: 'یک بچ را با اطلاعات خلاصه ماده آن برمی‌گرداند.',
      when: 'صفحه جزئیات بچ، هدر صفحه آنالیز یا انبار.',
      returns: 'شیء بچ با موجودی اولیه و جاری.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه بچ.' }],
      request: `GET /api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    "batchNumber": "B-2026-001",
    "materialId": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
    "material": { "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d", "name": "Steel scrap", "code": "RM-SCRAP-01" },
    "supplierName": "Supplier A",
    "initialQuantityKg": 1000.5,
    "currentQuantityKg": 1210.25,
    "receivedAt": "2026-12-01",
    "notes": "First delivery",
    "status": "APPROVED",
    "createdAt": "2026-12-04T08:25:00.000Z",
    "updatedAt": "2026-12-04T08:26:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'MATERIAL_BATCH_NOT_FOUND', when: 'بچ وجود ندارد' },
      ],
      notes: [
        'شیء <code dir="ltr">material</code> فقط <code dir="ltr">id/name/code</code> دارد؛ برای دسته‌بندی یا وضعیت ماده، Endpoint ماده را فراخوانی کنید.',
        'برای نمایش، <code dir="ltr">initialQuantityKg</code> را «مقدار اولیه» و <code dir="ltr">currentQuantityKg</code> را «موجودی فعلی» برچسب بزنید؛ این دو را با هم اشتباه نگیرید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-patch-batch',
      method: 'PATCH',
      path: '/api/batches/:id',
      title: 'ویرایش متادیتا یا وضعیت بچ',
      purpose:
        'شماره بچ، تأمین‌کننده، تاریخ دریافت، توضیح یا وضعیت را ویرایش می‌کند. مقدار اولیه و موجودی جاری از این مسیر قابل تغییر نیستند.',
      when: 'اصلاح اطلاعات دریافت یا تغییر وضعیت تأیید بچ.',
      returns: 'بچ به‌روزشده.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه بچ.' }],
      body: [
        { name: 'batchNumber', type: 'string', status: 'اختیاری', notes: '۱ تا ۸۰ کاراکتر؛ یکتا در محدوده ماده؛ null مجاز نیست.' },
        { name: 'supplierName', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۱۶۰ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
        { name: 'initialQuantityKg', type: 'number', status: 'ممنوع', notes: 'حتی با مقدار معتبر، ۴۰۰ <code dir="ltr">IMMUTABLE_QUANTITY</code> می‌دهد.' },
        { name: 'receivedAt', type: 'string (date)', status: 'اختیاری', notes: 'تاریخ تقویمی معتبر؛ null مجاز نیست.' },
        { name: 'notes', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
        { name: 'status', type: 'enum', status: 'اختیاری', notes: 'یکی از چهار وضعیت؛ null مجاز نیست.' },
      ],
      request: `PATCH /api/batches/b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "supplierName": "Supplier B",
  "status": "APPROVED"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "b3d1c2a4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    "batchNumber": "B-2026-001",
    "materialId": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d",
    "material": { "id": "2f0c1a3b-5d4e-4c8a-9b1d-6e7f8a9b0c1d", "name": "Steel scrap", "code": "RM-SCRAP-01" },
    "supplierName": "Supplier B",
    "initialQuantityKg": 1000.5,
    "currentQuantityKg": 1210.25,
    "receivedAt": "2026-12-01",
    "notes": "First delivery",
    "status": "APPROVED",
    "createdAt": "2026-12-04T08:25:00.000Z",
    "updatedAt": "2026-12-04T08:50:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Body نامعتبر، null برای فیلد غیرNullable یا فیلد ناشناخته (از جمله currentQuantityKg)' },
        { status: '400', code: 'IMMUTABLE_QUANTITY', when: 'فیلد initialQuantityKg در Body حاضر باشد' },
        { status: '404', code: 'MATERIAL_BATCH_NOT_FOUND', when: 'بچ وجود ندارد' },
        { status: '409', code: 'BATCH_NUMBER_TAKEN', when: 'شماره بچ جدید برای همان ماده تکراری است' },
      ],
      notes: [
        'هرگز <code dir="ltr">initialQuantityKg</code> یا <code dir="ltr">currentQuantityKg</code> را در فرم ویرایش نفرستید؛ Backend هر دو را رد می‌کند (اولی صریح، دومی به‌عنوان فیلد ناشناخته).',
        'برای اصلاح موجودی از <a href="#/api-inventory">تراکنش <code dir="ltr">ADJUSTMENT</code></a> استفاده کنید، نه از ویرایش بچ.',
        'تغییر <code dir="ltr">status</code> به <code dir="ltr">APPROVED</code> بلافاصله امکان خروج از موجودی را فراهم می‌کند؛ تغییر به وضعیت دیگر، خروج را مسدود می‌کند.',
        'تغییر شماره بچ، تراکنش افتتاحیه قبلی را بازنویسی نمی‌کند؛ <code dir="ltr">referenceCode</code> آن تراکنش همان شماره قبلی باقی می‌ماند.',
      ],
    })}

    <h2 id="batch-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>وابسته به <a href="#/api-materials">ماده اولیه</a> فعال؛ بدون آن ساخت بچ ممکن نیست.</li>
      <li>پس از ساخت، بچ مرجع <a href="#/api-analyses">آنالیزهای شیمیایی</a> و <a href="#/api-inventory">تراکنش‌های انبار</a> است.</li>
      <li>ثبت خروج یا اصلاح منفی موجودی، به وضعیت <code dir="ltr">APPROVED</code> نیاز دارد.</li>
      <li>ساخت بچ با مقدار اولیه بزرگ‌تر از صفر، یک تراکنش <code dir="ltr">IN</code> ایجاد می‌کند؛ بنابراین تاریخچه انبار بلافاصله یک رکورد دارد.</li>
    </ul>

    <h2 id="batch-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>فهرست بچ‌های ماده با فیلتر وضعیت و جستجو.</li>
      <li>فرم ساخت بچ با اعتبارسنجی مقدار و تاریخ.</li>
      <li>صفحه جزئیات بچ و نمایش وضعیت موجودی.</li>
      <li>فرم ویرایش متادیتا و تغییر وضعیت (بدون فیلدهای موجودی).</li>
      <li>اتصال به تاریخچه انبار و فهرست آنالیزها.</li>
    </ol>
  `,
});
