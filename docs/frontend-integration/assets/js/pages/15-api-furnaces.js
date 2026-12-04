KD.page({
  id: 'api-furnaces',
  title: 'کوره‌ها',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'کوره فقط هویت و ظرفیت اسمی دارد و هیچ پارامتر فنی دیگری در آن ذخیره نمی‌شود. کوره‌ها حذف فیزیکی نمی‌شوند و می‌توانند محدوده اختیاری پارامترهای محاسبه باشند.',
  html: `
    <h2 id="furnace-intro">معرفی گروه</h2>
    <p>
      این گروه برای تعریف کوره‌های ذوب است: نام، کد یکتا، ظرفیت اسمی به کیلوگرم و توضیح. هیچ دمای کاری،
      نوع سوخت، راندمان، تعداد فاز یا مشخصه فنی دیگری در Entity یا DTO وجود ندارد. ظرفیت اسمی باید
      بزرگ‌تر از صفر باشد و به مقیاس ۳ رقم اعشار گرد می‌شود.
    </p>
    <p>
      کوره در نسخه فعلی به هیچ «ذوب» یا «شارژ» متصل نیست، چون چنین موجودیتی وجود ندارد. تنها ارتباط آن،
      محدوده اختیاری <a href="#/api-parameters">پارامترهای محاسبه</a> است.
    </p>

    <h2 id="furnace-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/furnaces', purpose: 'تعریف کوره جدید', input: 'Body: name, code, nominalCapacityKg, description?, isActive?', output: 'کوره ساخته‌شده' },
      { method: 'GET', path: '/api/furnaces', purpose: 'فهرست صفحه‌بندی‌شده کوره‌ها', input: 'Query: page, limit, isActive, search', output: '<code dir="ltr">{ items, meta }</code>' },
      { method: 'GET', path: '/api/furnaces/:id', purpose: 'دریافت یک کوره', input: 'Path: id', output: 'کوره' },
      { method: 'PATCH', path: '/api/furnaces/:id', purpose: 'ویرایش جزئی کوره', input: 'Path: id، Body جزئی', output: 'کوره ویرایش‌شده' },
      { method: 'DELETE', path: '/api/furnaces/:id', purpose: 'غیرفعال‌سازی کوره', input: 'Path: id', output: 'کوره با <code dir="ltr">isActive: false</code>' },
    ])}

    <h2 id="furnace-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-furnace',
      method: 'POST',
      path: '/api/furnaces',
      title: 'تعریف کوره',
      purpose:
        'کوره جدیدی با کد یکتا و ظرفیت اسمی مثبت می‌سازد. کد به uppercase نرمال می‌شود.',
      when: 'در صفحه تنظیمات کوره‌ها، پیش از استفاده از کوره در محدوده پارامترهای محاسبه.',
      returns: 'کوره ساخته‌شده با ظرفیت گردشده.',
      body: [
        { name: 'name', type: 'string', status: 'اجباری', notes: 'پس از trim باید ۱ تا ۱۶۰ کاراکتر باشد.' },
        { name: 'code', type: 'string', status: 'اجباری', notes: 'پس از trim و uppercase باید ۱ تا ۴۰ کاراکتر و مطابق <code dir="ltr">^[A-Z0-9][A-Z0-9_-]*$</code> باشد؛ یکتا.' },
        { name: 'nominalCapacityKg', type: 'number', status: 'اجباری', notes: 'حداقل ۰٫۰۰۱ و حداکثر ۱٬۰۰۰٬۰۰۰٬۰۰۰؛ حداکثر ۳ رقم اعشار؛ باید بزرگ‌تر از صفر باشد.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی یا null به null تبدیل می‌شود.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'پیش‌فرض <code dir="ltr">true</code>.' },
      ],
      request: `POST /api/furnaces HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Induction furnace 1",
  "code": "fur-01",
  "nominalCapacityKg": 500.5,
  "description": "Main melting furnace"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
    "name": "Induction furnace 1",
    "code": "FUR-01",
    "nominalCapacityKg": 500.5,
    "description": "Main melting furnace",
    "isActive": true,
    "createdAt": "2026-12-04T08:55:00.000Z",
    "updatedAt": "2026-12-04T08:55:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'ظرفیت صفر یا منفی، ظرفیت بیش از حد، نام/کد نامعتبر یا فیلد ناشناخته' },
        { status: '409', code: 'FURNACE_CODE_TAKEN', when: 'کد کوره پس از uppercase تکراری است' },
      ],
      notes: [
        'ظرفیت صفر یا منفی هم در DTO و هم در Check Constraint دیتابیس رد می‌شود؛ Frontend باید حداقل ۰٫۰۰۱ را اعتبارسنجی کند.',
        'واحد ظرفیت کیلوگرم است و در نام فیلد (<code dir="ltr">nominalCapacityKg</code>) صریح آمده؛ واحد دیگری ارسال نکنید.',
        'هیچ فیلد وضعیت عملیاتی، دما یا راندمان وجود ندارد؛ آن‌ها را در UI به‌عنوان داده این API نشان ندهید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-furnaces',
      method: 'GET',
      path: '/api/furnaces',
      title: 'فهرست کوره‌ها',
      purpose: 'کوره‌ها را با فیلتر وضعیت و جستجوی نام/کد برمی‌گرداند. ترتیب: نام صعودی، سپس کد صعودی.',
      when: 'صفحه مدیریت کوره‌ها و Combobox انتخاب کوره در فرم پارامتر.',
      returns: 'شیء <code dir="ltr">{ items, meta }</code> با کوره‌ها.',
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'isActive', type: 'boolean', required: false, notes: 'فقط true/false؛ خالی یعنی بدون فیلتر.' },
        { name: 'search', type: 'string', required: false, notes: 'جستجوی جزئی در name یا code؛ حداکثر ۱۶۰ کاراکتر.' },
      ],
      request: `GET /api/furnaces?page=1&limit=20&isActive=true&search=FUR HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
        "name": "Induction furnace 1",
        "code": "FUR-01",
        "nominalCapacityKg": 500.5,
        "description": "Main melting furnace",
        "isActive": true,
        "createdAt": "2026-12-04T08:55:00.000Z",
        "updatedAt": "2026-12-04T08:55:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'page/limit نامعتبر، isActive نامعتبر یا Query ناشناخته' },
      ],
      notes: [
        'برای Combobox پارامتر، فقط کوره فعال را پیشنهاد دهید: <code dir="ltr">isActive=true</code>.',
        'ترتیب بر اساس نام است؛ اگر UI مرتب‌سازی دیگری می‌خواهد، آن را فقط روی صفحه فعلی اعمال نکند یا صفحه‌بندی را دوباره طراحی کند.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-furnace',
      method: 'GET',
      path: '/api/furnaces/:id',
      title: 'دریافت کوره',
      purpose: 'یک کوره را با شناسه برمی‌گرداند.',
      when: 'صفحه جزئیات یا ویرایش کوره.',
      returns: 'شیء کوره، شامل کوره غیرفعال.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه کوره.' }],
      request: `GET /api/furnaces/9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
    "name": "Induction furnace 1",
    "code": "FUR-01",
    "nominalCapacityKg": 500.5,
    "description": "Main melting furnace",
    "isActive": true,
    "createdAt": "2026-12-04T08:55:00.000Z",
    "updatedAt": "2026-12-04T08:55:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'FURNACE_NOT_FOUND', when: 'کوره وجود ندارد' },
      ],
      notes: [
        'این پاسخ پارامترهای محاسبه مرتبط با کوره را برنمی‌گرداند؛ برای آن‌ها از فیلتر <code dir="ltr">furnaceId</code> در گروه پارامترها استفاده کنید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-patch-furnace',
      method: 'PATCH',
      path: '/api/furnaces/:id',
      title: 'ویرایش کوره',
      purpose: 'نام، کد، ظرفیت اسمی، توضیح یا وضعیت کوره را ویرایش می‌کند.',
      when: 'اصلاح مشخصات کوره یا تغییر وضعیت آن.',
      returns: 'کوره به‌روزشده.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه کوره.' }],
      body: [
        { name: 'name', type: 'string', status: 'اختیاری', notes: '۱ تا ۱۶۰ کاراکتر؛ null مجاز نیست.' },
        { name: 'code', type: 'string', status: 'اختیاری', notes: '۱ تا ۴۰ کاراکتر، uppercase و یکتا؛ null مجاز نیست.' },
        { name: 'nominalCapacityKg', type: 'number', status: 'اختیاری', notes: 'بزرگ‌تر از صفر، حداکثر ۳ اعشار؛ null مجاز نیست.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'null مجاز نیست.' },
      ],
      request: `PATCH /api/furnaces/9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Furnace A",
  "nominalCapacityKg": 750
}`,
      response: `{
  "success": true,
  "data": {
    "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
    "name": "Furnace A",
    "code": "FUR-01",
    "nominalCapacityKg": 750,
    "description": "Main melting furnace",
    "isActive": true,
    "createdAt": "2026-12-04T08:55:00.000Z",
    "updatedAt": "2026-12-04T09:15:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'ظرفیت غیرمثبت، Body نامعتبر، null برای فیلد غیرNullable یا UUID نامعتبر' },
        { status: '404', code: 'FURNACE_NOT_FOUND', when: 'کوره وجود ندارد' },
        { status: '409', code: 'FURNACE_CODE_TAKEN', when: 'کد جدید تکراری است' },
      ],
      notes: [
        'تغییر ظرفیت اسمی روی پارامترهای محاسبه یا داده تاریخی اثر ندارد؛ فقط مقدار مشخصه کوره تغییر می‌کند.',
        'کاهش ظرفیت به مقداری کمتر از موجودی یا مصرف قبلی توسط Backend بررسی نمی‌شود؛ این یک محدودیت دامنه است و Frontend نباید آن را به‌عنوان اعتبارسنجی سرور فرض کند.',
        'برای غیرفعال‌سازی می‌توان از <code dir="ltr">isActive: false</code> یا DELETE استفاده کرد.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-delete-furnace',
      method: 'DELETE',
      path: '/api/furnaces/:id',
      title: 'غیرفعال‌سازی کوره',
      purpose: 'کوره را غیرفعال می‌کند بدون حذف رکورد یا پارامترهای مرتبط.',
      when: 'زمانی که کوره از سرویس خارج می‌شود.',
      returns: 'همان کوره با <code dir="ltr">isActive: false</code>.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه کوره.' }],
      request: `DELETE /api/furnaces/9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
    "name": "Furnace A",
    "code": "FUR-01",
    "nominalCapacityKg": 750,
    "description": "Main melting furnace",
    "isActive": false,
    "createdAt": "2026-12-04T08:55:00.000Z",
    "updatedAt": "2026-12-04T09:20:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'FURNACE_NOT_FOUND', when: 'کوره وجود ندارد' },
      ],
      notes: [
        'این عملیات تکرارپذیر است و رکورد را حذف نمی‌کند.',
        'پارامترهای محاسبه‌ای که به این کوره محدود شده‌اند حذف نمی‌شوند و همچنان با <code dir="ltr">furnaceId</code> قابل بازیابی‌اند.',
        'در Combobox ساخت پارامتر جدید، کوره غیرفعال را نمایش ندهید.',
      ],
    })}

    <h2 id="furnace-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>هیچ وابستگی اجباری ندارد و مستقل از مواد، بچ و گرید است.</li>
      <li><a href="#/api-parameters">پارامترهای محاسبه</a> می‌توانند به‌صورت اختیاری به یک کوره محدود شوند.</li>
      <li>هیچ موجودیت ذوب یا شارژی در Backend وجود ندارد که به کوره وصل شود.</li>
    </ul>

    <h2 id="furnace-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>فهرست کوره‌ها با فیلتر وضعیت و جستجو.</li>
      <li>فرم تعریف کوره با اعتبارسنجی ظرفیت.</li>
      <li>ویرایش مشخصات و تغییر وضعیت.</li>
      <li>اتصال Combobox کوره به فرم پارامتر محاسبه (در صورت نیاز).</li>
    </ol>
  `,
});
