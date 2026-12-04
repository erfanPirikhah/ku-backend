KD.page({
  id: 'api-grades',
  title: 'گریدها',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'گرید فقط هویت دارد (نام، کد، توضیح) و ترکیب آن در محدوده‌های عنصر تعریف می‌شود. فهرست گریدها محدوده‌ها را برنمی‌گرداند؛ فقط جزئیات گرید شامل compositionLimits است.',
  html: `
    <h2 id="grade-intro">معرفی گروه</h2>
    <p>
      گرید یک نوع چدن یا آلیاژ را شناسایی می‌کند و هیچ ترکیب شیمیایی ذاتی ندارد. Migration اولیه فقط هویت
      گرید <code dir="ltr">GG25</code> را درج می‌کند؛ هیچ محدوده عنصری برای آن ساخته نمی‌شود. پیکربندی
      ترکیب از طریق گروه <a href="#/api-grade-limits">محدوده عناصر گرید</a> انجام می‌شود.
    </p>
    <div class="callout callout-warn">
      <div class="callout-title">${KD.icons.warn}<span>تفاوت شکل فهرست و جزئیات</span></div>
      <div>
        آیتم‌های <code dir="ltr">GET /api/grades</code> فقط خلاصه هستند و فیلد
        <code dir="ltr">compositionLimits</code> ندارند. برای دیدن محدوده‌ها باید
        <code dir="ltr">GET /api/grades/:id</code> را فراخوانی کنید. این تفاوت در پیاده‌سازی جدول و صفحه
        جزئیات اهمیت دارد.
      </div>
    </div>

    <h2 id="grade-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/grades', purpose: 'ساخت گرید (فقط هویت)', input: 'Body: name, code, description?, isActive?', output: 'گرید با <code dir="ltr">compositionLimits</code> خالی' },
      { method: 'GET', path: '/api/grades', purpose: 'فهرست صفحه‌بندی‌شده گریدها', input: 'Query: page, limit, isActive, search', output: '<code dir="ltr">{ items, meta }</code> بدون محدوده‌ها' },
      { method: 'GET', path: '/api/grades/:id', purpose: 'دریافت گرید با محدوده‌ها', input: 'Path: id', output: 'گرید + <code dir="ltr">compositionLimits</code>' },
      { method: 'PATCH', path: '/api/grades/:id', purpose: 'ویرایش هویت گرید', input: 'Path: id، Body جزئی', output: 'گرید با محدوده‌ها' },
      { method: 'DELETE', path: '/api/grades/:id', purpose: 'غیرفعال‌سازی گرید', input: 'Path: id', output: 'گرید با <code dir="ltr">isActive: false</code> و محدوده‌ها' },
    ])}

    <h2 id="grade-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-grade',
      method: 'POST',
      path: '/api/grades',
      title: 'ساخت گرید',
      purpose:
        'هویت گرید را با کد یکتا می‌سازد. هیچ ترکیب یا محدوده‌ای به‌صورت خودکار ساخته نمی‌شود و پاسخ شامل آرایه خالی محدوده‌هاست.',
      when: 'در صفحه مدیریت گریدها، پیش از پیکربندی محدوده عناصر.',
      returns: 'گرید ساخته‌شده با <code dir="ltr">compositionLimits: []</code>.',
      body: [
        { name: 'name', type: 'string', status: 'اجباری', notes: 'پس از trim باید ۱ تا ۱۶۰ کاراکتر باشد.' },
        { name: 'code', type: 'string', status: 'اجباری', notes: 'پس از trim و uppercase باید ۱ تا ۴۰ کاراکتر و مطابق <code dir="ltr">^[A-Z0-9][A-Z0-9_-]*$</code> باشد؛ یکتا.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی یا null به null تبدیل می‌شود.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'پیش‌فرض <code dir="ltr">true</code>.' },
      ],
      request: `POST /api/grades HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Grey cast iron GG30",
  "code": "gg30",
  "description": "Grade identity only"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "a4b5c6d7-e8f9-4a0b-9c1d-2e3f4a5b6c7d",
    "name": "Grey cast iron GG30",
    "code": "GG30",
    "description": "Grade identity only",
    "isActive": true,
    "createdAt": "2026-12-04T08:45:00.000Z",
    "updatedAt": "2026-12-04T08:45:00.000Z",
    "compositionLimits": []
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Validation نامعتبر یا فیلد ناشناخته' },
        { status: '409', code: 'GRADE_CODE_TAKEN', when: 'کد گرید پس از uppercase تکراری است' },
      ],
      notes: [
        'هیچ ترکیب شیمیایی به‌صورت پیش‌فرض ساخته نمی‌شود؛ آرایه خالی یعنی «هیچ عنصری پیکربندی نشده»، نه «همه عناصر صفر».',
        'Migration دیتابیس گرید <code dir="ltr">GG25</code> را از قبل دارد؛ اگر دیتابیس را تازه Migration کرده‌اید، ساخت دوباره همان کد ۴۰۹ می‌دهد.',
        'کد یکتاست؛ تغییر حروف کوچک/بزرگ کد قبلی را دور نمی‌زند.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-grades',
      method: 'GET',
      path: '/api/grades',
      title: 'فهرست گریدها',
      purpose: 'گریدها را با فیلتر وضعیت و جستجو برمی‌گرداند. ترتیب: کد صعودی.',
      when: 'صفحه مدیریت گریدها، Combobox انتخاب گرید در پارامترهای محاسبه.',
      returns:
        'شیء <code dir="ltr">{ items, meta }</code>؛ آیتم‌ها خلاصه‌اند و <code dir="ltr">compositionLimits</code> ندارند.',
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'isActive', type: 'boolean', required: false, notes: 'فقط true/false؛ خالی یعنی بدون فیلتر.' },
        { name: 'search', type: 'string', required: false, notes: 'جستجوی جزئی در name یا code؛ حداکثر ۱۶۰ کاراکتر.' },
      ],
      request: `GET /api/grades?page=1&limit=20&isActive=true&search=GG25 HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "c81ee5ae-486a-4625-ba73-23fefdd18020",
        "name": "Grey cast iron GG25",
        "code": "GG25",
        "description": "Grade identity seeded by the Stage 3 migration...",
        "isActive": true,
        "createdAt": "2026-12-04T08:00:00.000Z",
        "updatedAt": "2026-12-04T08:00:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'page/limit نامعتبر، isActive نامعتبر یا Query ناشناخته' },
      ],
      notes: [
        'برای نمایش تعداد محدوده‌ها در جدول، این فهرست کافی نیست؛ باید برای هر گرید جزئیات را بخوانید یا از فهرست محدوده‌ها استفاده کنید.',
        'برای Combobox گرید، <code dir="ltr">isActive=true</code> بفرستید و برای پارامترهای محاسبه فقط گرید فعال را پیشنهاد دهید.',
        'ترتیب بر اساس کد است؛ در UI می‌توانید برای نمایش مرتب‌سازی دیگری انجام دهید، اما صفحه‌بندی باید با ترتیب Backend هماهنگ بماند.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-grade',
      method: 'GET',
      path: '/api/grades/:id',
      title: 'دریافت گرید با محدوده‌ها',
      purpose:
        'گرید را همراه با تمام محدوده‌های ترکیب پیکربندی‌شده برمی‌گرداند؛ محدوده‌ها بر اساس نماد عنصر مرتب‌اند.',
      when: 'صفحه جزئیات گرید، فرم پیکربندی ترکیب، و هرجا به محدوده‌ها نیاز است.',
      returns:
        'گرید کامل با آرایه <code dir="ltr">compositionLimits</code>؛ عنصر بدون رکورد در این آرایه نیست.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه گرید.' }],
      request: `GET /api/grades/c81ee5ae-486a-4625-ba73-23fefdd18020 HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "c81ee5ae-486a-4625-ba73-23fefdd18020",
    "name": "Grey cast iron GG25",
    "code": "GG25",
    "description": "Grade identity seeded by the Stage 3 migration...",
    "isActive": true,
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T08:00:00.000Z",
    "compositionLimits": [
      {
        "id": "f0e1d2c3-b4a5-4968-8776-655443322110",
        "gradeId": "c81ee5ae-486a-4625-ba73-23fefdd18020",
        "element": {
          "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
          "name": "Carbon",
          "symbol": "C",
          "isActive": true
        },
        "minimumPercentage": 3.1,
        "maximumPercentage": 3.5,
        "targetPercentage": 3.3,
        "notes": "Foundry-approved range",
        "createdAt": "2026-12-04T08:50:00.000Z",
        "updatedAt": "2026-12-04T08:50:00.000Z"
      }
    ]
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'گرید وجود ندارد' },
      ],
      notes: [
        'عناصر بدون محدوده در <code dir="ltr">compositionLimits</code> ظاهر نمی‌شوند؛ برای ساخت فرم باید فهرست کامل عناصر فعال را جداگانه بگیرید.',
        'مقدار <code dir="ltr">null</code> در یک درصد یعنی «آن حد پیکربندی نشده»، نه صفر.',
        'این پاسخ برای گرید غیرفعال هم ۲۰۰ برمی‌گردد؛ <code dir="ltr">isActive</code> را بررسی کنید.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-patch-grade',
      method: 'PATCH',
      path: '/api/grades/:id',
      title: 'ویرایش گرید',
      purpose:
        'نام، کد، توضیح یا وضعیت گرید را ویرایش می‌کند. پاسخ شامل محدوده‌های فعلی است.',
      when: 'فرم ویرایش هویت گرید یا تغییر وضعیت آن.',
      returns: 'گرید به‌روزشده با <code dir="ltr">compositionLimits</code>.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه گرید.' }],
      body: [
        { name: 'name', type: 'string', status: 'اختیاری', notes: '۱ تا ۱۶۰ کاراکتر؛ null مجاز نیست.' },
        { name: 'code', type: 'string', status: 'اختیاری', notes: '۱ تا ۴۰ کاراکتر، uppercase و یکتا؛ null مجاز نیست.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'null مجاز نیست.' },
      ],
      request: `PATCH /api/grades/c81ee5ae-486a-4625-ba73-23fefdd18020 HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "GG25 grey iron",
  "description": "Updated identity"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "c81ee5ae-486a-4625-ba73-23fefdd18020",
    "name": "GG25 grey iron",
    "code": "GG25",
    "description": "Updated identity",
    "isActive": true,
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T09:00:00.000Z",
    "compositionLimits": []
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Body نامعتبر، null برای فیلد غیرNullable یا UUID نامعتبر' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'گرید وجود ندارد' },
        { status: '409', code: 'GRADE_CODE_TAKEN', when: 'کد جدید تکراری است' },
      ],
      notes: [
        'این Endpoint محدوده‌ها را تغییر نمی‌دهد؛ برای پیکربندی ترکیب از گروه محدوده عناصر استفاده کنید.',
        'پاسخ PATCH می‌تواند محدوده‌های زیاد داشته باشد؛ در صورت نیاز به کارایی، فقط پیام موفقیت را نشان دهید و صفحه را دوباره از GET جزئیات بارگذاری کنید.',
        'کد گرید را با دقت تغییر دهید؛ پارامترهای محاسبه و محدوده‌ها به شناسه گرید وصل‌اند، نه کد.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-delete-grade',
      method: 'DELETE',
      path: '/api/grades/:id',
      title: 'غیرفعال‌سازی گرید',
      purpose:
        'گرید را غیرفعال می‌کند تا در پیکربندی جدید استفاده نشود؛ رکورد و محدوده‌های آن حذف نمی‌شوند.',
      when: 'زمانی که گرید از چرخه تولید خارج می‌شود.',
      returns: 'گرید با <code dir="ltr">isActive: false</code> و محدوده‌های فعلی.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه گرید.' }],
      request: `DELETE /api/grades/c81ee5ae-486a-4625-ba73-23fefdd18020 HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "c81ee5ae-486a-4625-ba73-23fefdd18020",
    "name": "Grey cast iron GG25",
    "code": "GG25",
    "description": "Grade identity only",
    "isActive": false,
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T09:10:00.000Z",
    "compositionLimits": []
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: 404, code: 'GRADE_NOT_FOUND', when: 'گرید وجود ندارد' },
      ],
      notes: [
        'این عملیات تکرارپذیر است و رکورد را حذف نمی‌کند.',
        'محدوده‌های عنصر گرید همچنان در دیتابیس باقی می‌مانند؛ در صورت نیاز باید جداگانه حذف شوند.',
        'پارامترهای محاسبه‌ای که به این گرید محدود شده‌اند حذف نمی‌شوند.',
        'در Comboboxهای ساخت رکورد جدید، گرید غیرفعال را نمایش ندهید؛ برای گزارش‌های تاریخی همچنان قابل خواندن است.',
      ],
    })}

    <h2 id="grade-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>پیش‌نیاز <a href="#/api-grade-limits">محدوده عناصر گرید</a> است؛ محدوده بدون گرید ساخته نمی‌شود.</li>
      <li>محدوده‌ها به <a href="#/api-elements">عناصر شیمیایی</a> نیز وابسته‌اند.</li>
      <li><a href="#/api-parameters">پارامترهای محاسبه</a> می‌توانند به‌صورت اختیاری به یک گرید محدود شوند.</li>
      <li>هیچ وابستگیای بین گرید و بچ/آنالیز وجود ندارد؛ گرید در این نسخه به بچ متصل نمی‌شود.</li>
    </ul>

    <h2 id="grade-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>فهرست گریدها با فیلتر و جستجو.</li>
      <li>فرم ساخت گرید (فقط هویت).</li>
      <li>صفحه جزئیات با نمایش <code dir="ltr">compositionLimits</code>.</li>
      <li>ویرایش هویت و تغییر وضعیت.</li>
      <li>اتصال به فرم محدوده عناصر گرید.</li>
    </ol>
  `,
});
