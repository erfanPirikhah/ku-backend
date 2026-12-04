KD.page({
  id: 'api-grade-limits',
  title: 'محدوده عناصر گرید',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'برای هر گرید و هر عنصر حداکثر یک محدوده ترکیب وجود دارد. حداقل، حداکثر و هدف همگی اختیاری‌اند، اما حداقل یکی باید مقدار داشته باشد؛ null یعنی «حد پیکربندی‌نشده»، نه صفر.',
  html: `
    <h2 id="limit-intro">معرفی گروه</h2>
    <p>
      این گروه پیکربندی ترکیب یک گرید را نگه می‌دارد. هر رکورد به یک گرید و یک عنصر کاتالوگ وصل است و
      سه مقدار اختیاری دارد: <code dir="ltr">minimumPercentage</code>،
      <code dir="ltr">maximumPercentage</code> و <code dir="ltr">targetPercentage</code>.
      یک محدوده یک‌طرفه (فقط حداقل یا فقط حداکثر) معتبر است. رکوردی که هیچ حدی ندارد معتبر نیست، چون
      «پیکربندی‌شده» به نظر می‌رسد اما چیزی مشخص نمی‌کند.
    </p>
    <p>
      عنصر هر محدوده پس از ساخت قابل تغییر نیست. برای تغییر عنصر باید رکورد حذف و رکورد جدید ساخته شود.
      برخلاف بقیه ماژول‌ها، DELETE در این گروه رکورد را <strong>واقعاً حذف</strong> می‌کند و عنصر دوباره
      «پیکربندی‌نشده» می‌شود.
    </p>
    ${KD.callout(
      'warn',
      'null با صفر یکی نیست',
      'نبود یک حد با مقدار صفر متفاوت است. اگر <code dir="ltr">maximumPercentage: null</code> باشد، هیچ سقفی تعریف نشده؛ اگر <code dir="ltr">0</code> باشد، سقف واقعاً صفر است. برای نمایش، این دو را با برچسب‌های متفاوت نشان دهید.',
    )}

    <h2 id="limit-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/grades/:gradeId/element-limits', purpose: 'پیکربندی محدوده یک عنصر برای گرید', input: 'Path: gradeId، Body محدوده', output: 'محدوده ساخته‌شده' },
      { method: 'GET', path: '/api/grades/:gradeId/element-limits', purpose: 'فهرست محدوده‌های گرید', input: 'Path: gradeId', output: 'آرایه محدوده‌ها (بدون صفحه‌بندی)' },
      { method: 'GET', path: '/api/grades/:gradeId/element-limits/:id', purpose: 'دریافت یک محدوده', input: 'Path: gradeId و id', output: 'محدوده' },
      { method: 'PATCH', path: '/api/grades/:gradeId/element-limits/:id', purpose: 'ویرایش حدود یا توضیح', input: 'Path: gradeId و id، Body جزئی', output: 'محدوده ویرایش‌شده' },
      { method: 'DELETE', path: '/api/grades/:gradeId/element-limits/:id', purpose: 'حذف فیزیکی محدوده', input: 'Path: gradeId و id', output: '<code dir="ltr">{ id, deleted: true }</code>' },
    ])}

    <h2 id="limit-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-limit',
      method: 'POST',
      path: '/api/grades/:gradeId/element-limits',
      title: 'پیکربندی محدوده عنصر',
      purpose:
        'برای یک عنصر در یک گرید، حداقل/حداکثر/هدف را ثبت می‌کند. حداقل یکی از سه مقدار باید ارسال شود و روابط آن‌ها اعتبارسنجی می‌شود.',
      when: 'در صفحه پیکربندی ترکیب گرید، پس از انتخاب عنصر از کاتالوگ.',
      returns:
        'محدوده ساخته‌شده همراه با شیء خلاصه عنصر و مقادیر null برای حدود ارسال‌نشده.',
      pathParams: [{ name: 'gradeId', type: 'uuid', required: true, notes: 'شناسه گرید موجود.' }],
      body: [
        { name: 'chemicalElementId', type: 'uuid', status: 'اجباری', notes: 'شناسه عنصر موجود در کاتالوگ؛ برای هر گرید فقط یک محدوده برای این عنصر مجاز است.' },
        { name: 'minimumPercentage', type: 'number | null', status: 'اختیاری', notes: 'بین ۰ و ۱۰۰؛ حداکثر ۴ رقم اعشار؛ قابل پاک‌شدن با null.' },
        { name: 'maximumPercentage', type: 'number | null', status: 'اختیاری', notes: 'بین ۰ و ۱۰۰؛ حداکثر ۴ رقم اعشار؛ باید از حداقل کمتر نباشد.' },
        { name: 'targetPercentage', type: 'number | null', status: 'اختیاری', notes: 'بین ۰ و ۱۰۰؛ حداکثر ۴ رقم اعشار؛ باید بین حداقل و حداکثر (در صورت وجود) باشد.' },
        { name: 'notes', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی یا null به null تبدیل می‌شود.' },
      ],
      request: `POST /api/grades/c81ee5ae-486a-4625-ba73-23fefdd18020/element-limits HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "chemicalElementId": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
  "minimumPercentage": 3.1,
  "maximumPercentage": 3.5,
  "targetPercentage": 3.3,
  "notes": "Foundry-approved range"
}`,
      response: `{
  "success": true,
  "data": {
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
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'درصد خارج بازه ۰ تا ۱۰۰، بیش از ۴ رقم اعشار، UUID نامعتبر یا فیلد ناشناخته' },
        { status: '400', code: 'INVALID_COMPOSITION_LIMIT', when: 'هیچ حدی ارسال نشده، حداقل بزرگ‌تر از حداکثر است، یا هدف خارج از بازه است' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'گرید وجود ندارد' },
        { status: '404', code: 'CHEMICAL_ELEMENT_NOT_FOUND', when: 'عنصر وجود ندارد' },
        { status: '409', code: 'GRADE_ELEMENT_LIMIT_EXISTS', when: 'برای همین گرید و عنصر قبلاً محدوده ثبت شده است' },
      ],
      notes: [
        'قواعد رابطه‌ای: <code dir="ltr">minimum &lt;= maximum</code>، <code dir="ltr">target &gt;= minimum</code> و <code dir="ltr">target &lt;= maximum</code> (در صورت وجود هر حد).',
        'پاسخ مقادیر ارسال‌نشده را <code dir="ltr">null</code> نشان می‌دهد؛ در فرم، فیلد خالی را null نگه دارید و آن را صفر نکنید.',
        'برای ساخت محدوده جدید با عنصری که قبلاً محدوده دارد، ابتدا رکورد قبلی را حذف یا ویرایش کنید؛ POST دوباره ۴۰۹ می‌دهد.',
        'عنصر باید در کاتالوگ وجود داشته باشد؛ اما فعال بودن آن برای ساخت محدوده الزامی نیست. در UI فقط عناصر فعال را پیشنهاد دهید.',
        'برای گرید غیرفعال هم می‌توان محدوده ساخت؛ Backend وضعیت گرید را در این مسیر بررسی نمی‌کند.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-limits',
      method: 'GET',
      path: '/api/grades/:gradeId/element-limits',
      title: 'فهرست محدوده‌های گرید',
      purpose:
        'تمام محدوده‌های پیکربندی‌شده یک گرید را به‌صورت آرایه، مرتب بر اساس نماد عنصر، برمی‌گرداند.',
      when: 'صفحه پیکربندی ترکیب گرید و محاسبه تفاوت‌های نمایشی با آنالیزها.',
      returns:
        'آرایه‌ای خالص در <code dir="ltr">data</code> (بدون <code dir="ltr">items</code> و <code dir="ltr">meta</code>).',
      pathParams: [{ name: 'gradeId', type: 'uuid', required: true, notes: 'شناسه گرید.' }],
      request: `GET /api/grades/c81ee5ae-486a-4625-ba73-23fefdd18020/element-limits HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": [
    {
      "id": "f0e1d2c3-b4a5-4968-8776-655443322110",
      "gradeId": "c81ee5ae-486a-4625-ba73-23fefdd18020",
      "element": {
        "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
        "name": "Carbon",
        "symbol": "C",
        "isActive": true
      },
      "minimumPercentage": null,
      "maximumPercentage": 3.5,
      "targetPercentage": 3.3,
      "notes": "Foundry-approved range",
      "createdAt": "2026-12-04T08:50:00.000Z",
      "updatedAt": "2026-12-04T09:05:00.000Z"
    }
  ]
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'گرید وجود ندارد' },
      ],
      notes: [
        'این فهرست صفحه‌بندی ندارد؛ برای گریدی با عناصر زیاد، کل آرایه یک‌جا برمی‌گردد.',
        'عناصر بدون محدوده در آرایه نیستند؛ برای نمایش «همه عناصر و وضعیت پیکربندی»، فهرست عناصر فعال را جداگانه بگیرید و با این آرایه ادغام کنید.',
        'ترتیب بر اساس <code dir="ltr">element.symbol</code> است.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-limit',
      method: 'GET',
      path: '/api/grades/:gradeId/element-limits/:id',
      title: 'دریافت یک محدوده',
      purpose: 'یک محدوده مشخص از گرید را برمی‌گرداند و بررسی می‌کند که واقعاً به همان گرید تعلق دارد.',
      when: 'باز کردن فرم ویرایش یک ردیف محدوده.',
      returns: 'شیء محدوده با عنصر تودرتو.',
      pathParams: [
        { name: 'gradeId', type: 'uuid', required: true, notes: 'شناسه گرید.' },
        { name: 'id', type: 'uuid', required: true, notes: 'شناسه محدوده.' },
      ],
      request: `GET /api/grades/c81ee5ae-486a-4625-ba73-23fefdd18020/element-limits/f0e1d2c3-b4a5-4968-8776-655443322110 HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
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
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'گرید وجود ندارد' },
        { status: '404', code: 'GRADE_ELEMENT_LIMIT_NOT_FOUND', when: 'محدوده با این شناسه برای این گرید وجود ندارد' },
      ],
      notes: [
        'اگر محدوده متعلق به گرید دیگری باشد، پاسخ ۴۰۴ می‌دهد؛ شناسه محدوده به‌تنهایی کافی نیست.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-patch-limit',
      method: 'PATCH',
      path: '/api/grades/:gradeId/element-limits/:id',
      title: 'ویرایش محدوده',
      purpose:
        'حداقل، حداکثر، هدف یا توضیح را ویرایش می‌کند. null یک حد را پاک می‌کند و فیلد حذف‌شده تغییر نمی‌کند. اعتبارسنجی روی مقادیر ادغام‌شده انجام می‌شود.',
      when: 'اصلاح محدوده موجود یا حذف یک سمت محدوده (مثلاً حذف حداقل).',
      returns: 'محدوده به‌روزشده با مقادیر null برای حدود پاک‌شده.',
      pathParams: [
        { name: 'gradeId', type: 'uuid', required: true, notes: 'شناسه گرید.' },
        { name: 'id', type: 'uuid', required: true, notes: 'شناسه محدوده.' },
      ],
      body: [
        { name: 'minimumPercentage', type: 'number | null', status: 'اختیاری', notes: '۰ تا ۱۰۰ با حداکثر ۴ اعشار؛ null این حد را پاک می‌کند.' },
        { name: 'maximumPercentage', type: 'number | null', status: 'اختیاری', notes: '۰ تا ۱۰۰ با حداکثر ۴ اعشار؛ null این حد را پاک می‌کند.' },
        { name: 'targetPercentage', type: 'number | null', status: 'اختیاری', notes: '۰ تا ۱۰۰ با حداکثر ۴ اعشار؛ null این حد را پاک می‌کند.' },
        { name: 'notes', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
      ],
      request: `PATCH /api/grades/c81ee5ae-486a-4625-ba73-23fefdd18020/element-limits/f0e1d2c3-b4a5-4968-8776-655443322110 HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "minimumPercentage": null,
  "targetPercentage": 3.4
}`,
      response: `{
  "success": true,
  "data": {
    "id": "f0e1d2c3-b4a5-4968-8776-655443322110",
    "gradeId": "c81ee5ae-486a-4625-ba73-23fefdd18020",
    "element": {
      "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
      "name": "Carbon",
      "symbol": "C",
      "isActive": true
    },
    "minimumPercentage": null,
    "maximumPercentage": 3.5,
    "targetPercentage": 3.4,
    "notes": "Foundry-approved range",
    "createdAt": "2026-12-04T08:50:00.000Z",
    "updatedAt": "2026-12-04T09:05:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Body نامعتبر، عنصر در Body (فیلد ناشناخته) یا UUID نامعتبر' },
        { status: '400', code: 'INVALID_COMPOSITION_LIMIT', when: 'پس از ادغام، هیچ حدی باقی نماند یا روابط حداقل/حداکثر/هدف نقض شود' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'گرید وجود ندارد' },
        { status: '404', code: 'GRADE_ELEMENT_LIMIT_NOT_FOUND', when: 'محدوده برای این گرید وجود ندارد' },
      ],
      notes: [
        'اعتبارسنجی روی مقدار نهایی (ذخیره‌شده + تغییرات) انجام می‌شود؛ بنابراین پاک‌کردن حداقل ممکن است باعث شود هدف کمتر از حداقل جدید شود و ۴۰۰ بگیرد.',
        'پاک‌کردن هر سه حد با هم (مثلاً null برای همه) مجاز نیست؛ حداقل یکی باید باقی بماند.',
        'فیلد <code dir="ltr">chemicalElementId</code> در این Endpoint پذیرفته نمی‌شود؛ تغییر عنصر فقط با حذف و ساخت مجدد ممکن است.',
        'ترتیب ارسال nullها مهم نیست؛ Backend ابتدا همه را اعمال و سپس یک‌بار اعتبارسنجی می‌کند.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-delete-limit',
      method: 'DELETE',
      path: '/api/grades/:gradeId/element-limits/:id',
      title: 'حذف محدوده',
      purpose:
        'ردیف محدوده را از دیتابیس حذف می‌کند؛ عنصر برای آن گرید دوباره «پیکربندی‌نشده» می‌شود.',
      when: 'زمانی که یک عنصر دیگر نباید در ترکیب این گرید محدود شود.',
      returns: 'شیء کوتاه <code dir="ltr">{ id, deleted: true }</code> (نه خود محدوده).',
      pathParams: [
        { name: 'gradeId', type: 'uuid', required: true, notes: 'شناسه گرید.' },
        { name: 'id', type: 'uuid', required: true, notes: 'شناسه محدوده.' },
      ],
      request: `DELETE /api/grades/c81ee5ae-486a-4625-ba73-23fefdd18020/element-limits/f0e1d2c3-b4a5-4968-8776-655443322110 HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "f0e1d2c3-b4a5-4968-8776-655443322110",
    "deleted": true
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'گرید وجود ندارد' },
        { status: '404', code: 'GRADE_ELEMENT_LIMIT_NOT_FOUND', when: 'محدوده برای این گرید وجود ندارد' },
      ],
      notes: [
        'این تنها حذف فیزیکی در API است؛ رکورد قابل بازیابی نیست.',
        'حذف محدوده، عنصر یا گرید را حذف نمی‌کند و روی آنالیزها اثری ندارد.',
        'پس از حذف، <code dir="ltr">compositionLimits</code> گرید دیگر این عنصر را نشان نمی‌دهد؛ مقدار صفر جایگزین نمی‌شود.',
        'DELETE دوباره ۴۰۴ می‌دهد؛ این عملیات برخلاف غیرفعال‌سازی، تکرارپذیر نیست.',
      ],
    })}

    <h2 id="limit-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>وابسته به <a href="#/api-grades">گرید</a> و <a href="#/api-elements">عنصر شیمیایی</a>؛ هر دو باید وجود داشته باشند.</li>
      <li>محدوده‌ها در پاسخ جزئیات گرید (<code dir="ltr">compositionLimits</code>) نیز دیده می‌شوند.</li>
      <li>آنالیزهای بچ به محدوده‌ها متصل نیستند؛ Backend هیچ مقایسه‌ای بین آنالیز و محدوده انجام نمی‌دهد.</li>
      <li>پارامترهای محاسبه از محدوده‌ها استفاده نمی‌کنند؛ این دو پیکربندی مستقل‌اند.</li>
    </ul>

    <h2 id="limit-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>نمایش فهرست محدوده‌های گرید (آرایه بدون صفحه‌بندی).</li>
      <li>فرم ساخت محدوده با انتخاب عنصر و اعتبارسنجی حداقل/حداکثر/هدف.</li>
      <li>فرم ویرایش با پشتیبانی از null برای پاک‌کردن یک حد.</li>
      <li>حذف محدوده با تأیید صریح (چون حذف دائمی است).</li>
      <li>ادغام نمایشی با فهرست عناصر، برای نشان دادن عناصر پیکربندی‌نشده.</li>
    </ol>
  `,
});
