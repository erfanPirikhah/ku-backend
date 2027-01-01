KD.page({
  id: 'api-parameters',
  title: 'پارامترهای محاسبه',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'این گروه فقط مقادیر پیکربندی را ذخیره می‌کند: کد، نام، مقدار عددی اجباری، واحد و محدوده اختیاری گرید/کوره. موتور ذوب نسخه تأییدشده مدل را از operations/revisions/model می‌خواند.',
  html: `
    <h2 id="parameter-intro">معرفی گروه</h2>
    <p>
      پارامتر محاسبه یک رکورد پیکربندی است برای سرویس‌های محاسبه آینده. در نسخه فعلی هیچ کدی این پارامترها
      را نمی‌خواند و هیچ فرمولی اجرا نمی‌شود. مقدار <code dir="ltr">numericValue</code> اجباری است و هرگز
      پیش‌فرض نمی‌شود؛ یعنی «پارامتر بدون مقدار» وجود ندارد و مقدار صفر هم باید صریحاً ثبت شود.
    </p>
    <p>
      کد پارامتر در محدوده <code dir="ltr">(code, gradeId, furnaceId)</code> یکتاست. این یعنی یک کد می‌تواند
      یک‌بار به‌صورت سراسری، یک‌بار برای گرید A و یک‌بار برای کوره B تعریف شود. NULL در این محدوده یک مقدار
      مستقل حساب می‌شود، نه «همه مقادیر».
    </p>
    ${KD.callout(
      'warn',
      'این API محاسبه انجام نمی‌دهد',
      'Frontend نباید پارامترها را به‌عنوان نتیجه محاسبه، ضریب قطعی یا فرمول رسمی نمایش دهد. تنها کاری که Backend انجام می‌دهد ذخیره و برگرداندن همان مقدار است.',
    )}

    <h2 id="parameter-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      { method: 'POST', path: '/api/calculation-parameters', purpose: 'ذخیره پارامتر پیکربندی', input: 'Body: code, name, numericValue, unit?, description?, isActive?, gradeId?, furnaceId?', output: 'پارامتر با محدوده‌های تودرتو' },
      { method: 'GET', path: '/api/calculation-parameters', purpose: 'فهرست صفحه‌بندی‌شده پارامترها', input: 'Query: page, limit, isActive, code, gradeId, furnaceId, search', output: '<code dir="ltr">{ items, meta }</code>' },
      { method: 'GET', path: '/api/calculation-parameters/:id', purpose: 'دریافت یک پارامتر', input: 'Path: id', output: 'پارامتر' },
      { method: 'PATCH', path: '/api/calculation-parameters/:id', purpose: 'ویرایش جزئی پارامتر', input: 'Path: id، Body جزئی', output: 'پارامتر ویرایش‌شده' },
      { method: 'DELETE', path: '/api/calculation-parameters/:id', purpose: 'غیرفعال‌سازی پارامتر', input: 'Path: id', output: 'پارامتر با <code dir="ltr">isActive: false</code>' },
    ])}

    <h2 id="parameter-details">توضیح کامل Endpointها</h2>
    ${KD.endpoint({
      id: 'ep-create-parameter',
      method: 'POST',
      path: '/api/calculation-parameters',
      title: 'ذخیره پارامتر محاسبه',
      purpose:
        'یک مقدار پیکربندی با کد یکتا در محدوده مشخص‌شده ذخیره می‌کند. گرید و کوره اختیاری‌اند اما اگر ارسال شوند باید وجود داشته باشند.',
      when: 'صفحه تنظیمات پارامترها؛ فقط اگر محصول واقعاً به این پیکربندی نیاز دارد.',
      returns:
        'پارامتر ذخیره‌شده با شیء خلاصه گرید/کوره یا null برای محدوده‌های خالی.',
      body: [
        { name: 'code', type: 'string', status: 'اجباری', notes: 'پس از trim و uppercase باید ۱ تا ۸۰ کاراکتر و مطابق <code dir="ltr">^[A-Z0-9][A-Z0-9_.-]*$</code> باشد؛ یکتا در محدوده گرید/کوره.' },
        { name: 'name', type: 'string', status: 'اجباری', notes: 'پس از trim باید ۱ تا ۱۶۰ کاراکتر باشد.' },
        { name: 'numericValue', type: 'number', status: 'اجباری', notes: 'بین ۱- میلیارد و ۱ میلیارد؛ حداکثر ۶ رقم اعشار؛ مقدار پیش‌فرض ندارد.' },
        { name: 'unit', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۳۲ کاراکتر؛ رشته خالی به null تبدیل می‌شود. متن آزاد است.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ رشته خالی یا null به null تبدیل می‌شود.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'پیش‌فرض <code dir="ltr">true</code>.' },
        { name: 'gradeId', type: 'uuid | null', status: 'اختیاری', notes: 'محدوده گرید؛ null یا حذف فیلد یعنی پارامتر مستقل از گرید.' },
        { name: 'furnaceId', type: 'uuid | null', status: 'اختیاری', notes: 'محدوده کوره؛ null یا حذف فیلد یعنی پارامتر مستقل از کوره.' },
      ],
      request: `POST /api/calculation-parameters HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "code": "melt_loss_factor",
  "name": "Melt loss factor",
  "numericValue": 2.5,
  "unit": "%",
  "description": "Configured value only",
  "gradeId": "c81ee5ae-486a-4625-ba73-23fefdd18020",
  "furnaceId": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d"
}`,
      response: `{
  "success": true,
  "data": {
    "id": "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a",
    "code": "MELT_LOSS_FACTOR",
    "name": "Melt loss factor",
    "numericValue": 2.5,
    "unit": "%",
    "description": "Configured value only",
    "isActive": true,
    "gradeId": "c81ee5ae-486a-4625-ba73-23fefdd18020",
    "grade": {
      "id": "c81ee5ae-486a-4625-ba73-23fefdd18020",
      "name": "Grey cast iron GG25",
      "code": "GG25"
    },
    "furnaceId": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
    "furnace": {
      "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
      "name": "Furnace A",
      "code": "FUR-01"
    },
    "createdAt": "2026-12-04T09:00:00.000Z",
    "updatedAt": "2026-12-04T09:00:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Validation نامعتبر، نبود numericValue، مقدار خارج بازه یا فیلد ناشناخته' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'gradeId ارسال شده اما گرید وجود ندارد' },
        { status: '404', code: 'FURNACE_NOT_FOUND', when: 'furnaceId ارسال شده اما کوره وجود ندارد' },
        { status: '409', code: 'CALCULATION_PARAMETER_CODE_TAKEN', when: 'کد در همان محدوده (گرید/کوره) قبلاً تعریف شده است' },
      ],
      notes: [
        'کد به uppercase نرمال می‌شود؛ <code dir="ltr">melt_loss_factor</code> به <code dir="ltr">MELT_LOSS_FACTOR</code> تبدیل می‌شود.',
        'ارسال <code dir="ltr">gradeId: null</code> یا حذف آن، پارامتر را سراسری می‌کند. همین قاعده برای <code dir="ltr">furnaceId</code> هم برقرار است.',
        'یکتایی فقط در همان محدوده است؛ همان کد برای گرید دیگر مجاز است. برای جلوگیری از تعارض، scope را در UI صریح نشان دهید.',
        'اگر گرید یا کوره غیرفعال باشد، ساخت پارامتر با آن‌ها مجاز است؛ Backend فقط وجود را بررسی می‌کند. در UI فقط موارد فعال را پیشنهاد دهید.',
        'مقدار صفر معتبر است و به‌معنای «پیکربندی‌نشده» نیست؛ Backend هیچ مقدار پیش‌فرضی جایگزین نمی‌کند.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-list-parameters',
      method: 'GET',
      path: '/api/calculation-parameters',
      title: 'فهرست پارامترها',
      purpose:
        'پارامترها را با فیلتر وضعیت، کد دقیق، محدوده گرید/کوره و جستجو برمی‌گرداند. ترتیب: کد صعودی، سپس شناسه صعودی.',
      when: 'صفحه تنظیمات پارامترها و بررسی پیکربندی موجود.',
      returns: 'شیء <code dir="ltr">{ items, meta }</code> با پارامترها و محدوده‌های تودرتو.',
      query: [
        { name: 'page', type: 'integer', required: false, notes: 'پیش‌فرض ۱؛ حداقل ۱.' },
        { name: 'limit', type: 'integer', required: false, notes: 'پیش‌فرض ۲۰؛ بین ۱ و ۱۰۰.' },
        { name: 'isActive', type: 'boolean', required: false, notes: 'فقط true/false؛ خالی یعنی بدون فیلتر.' },
        { name: 'code', type: 'string', required: false, notes: 'کد دقیق؛ پس از uppercase با مقدار ذخیره‌شده مقایسه می‌شود؛ حداکثر ۸۰ کاراکتر.' },
        { name: 'gradeId', type: 'uuid', required: false, notes: 'فقط پارامترهای محدود به این گرید.' },
        { name: 'furnaceId', type: 'uuid', required: false, notes: 'فقط پارامترهای محدود به این کوره.' },
        { name: 'search', type: 'string', required: false, notes: 'جستجوی جزئی در code یا name؛ حداکثر ۱۶۰ کاراکتر.' },
      ],
      request: `GET /api/calculation-parameters?page=1&limit=20&isActive=true&gradeId=c81ee5ae-486a-4625-ba73-23fefdd18020&search=melt HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "items": [
      {
        "id": "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a",
        "code": "MELT_LOSS_FACTOR",
        "name": "Melt loss factor",
        "numericValue": 2.5,
        "unit": "%",
        "description": "Configured value only",
        "isActive": true,
        "gradeId": "c81ee5ae-486a-4625-ba73-23fefdd18020",
        "grade": { "id": "c81ee5ae-486a-4625-ba73-23fefdd18020", "name": "Grey cast iron GG25", "code": "GG25" },
        "furnaceId": null,
        "furnace": null,
        "createdAt": "2026-12-04T09:00:00.000Z",
        "updatedAt": "2026-12-04T09:00:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'page/limit نامعتبر، UUID نامعتبر، isActive نامعتبر یا Query ناشناخته' },
      ],
      notes: [
        'فیلتر <code dir="ltr">code</code> دقیق است، نه جستجوی جزئی؛ برای جستجوی جزئی از <code dir="ltr">search</code> استفاده کنید.',
        'فیلتر <code dir="ltr">gradeId</code> فقط پارامترهای محدود به آن گرید را برمی‌گرداند و پارامترهای سراسری را شامل نمی‌شود.',
        'فیلتر هم‌زمان <code dir="ltr">gradeId</code> و <code dir="ltr">furnaceId</code> هر دو را اعمال می‌کند (AND).',
        'پاسخ هر آیتم شامل گرید و کوره کامل نیست؛ فقط <code dir="ltr">id/name/code</code> دارد.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-get-parameter',
      method: 'GET',
      path: '/api/calculation-parameters/:id',
      title: 'دریافت پارامتر',
      purpose: 'یک پارامتر را با محدوده گرید/کوره آن برمی‌گرداند.',
      when: 'صفحه جزئیات یا ویرایش پارامتر.',
      returns: 'شیء پارامتر با <code dir="ltr">grade</code> و <code dir="ltr">furnace</code> یا null.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه پارامتر.' }],
      request: `GET /api/calculation-parameters/5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a",
    "code": "MELT_LOSS_FACTOR",
    "name": "Melt loss factor",
    "numericValue": 2.5,
    "unit": "%",
    "description": "Configured value only",
    "isActive": true,
    "gradeId": null,
    "grade": null,
    "furnaceId": null,
    "furnace": null,
    "createdAt": "2026-12-04T09:00:00.000Z",
    "updatedAt": "2026-12-04T09:00:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'CALCULATION_PARAMETER_NOT_FOUND', when: 'پارامتر وجود ندارد' },
      ],
      notes: [
        'پارامتر سراسری دارای <code dir="ltr">gradeId: null</code>، <code dir="ltr">grade: null</code> و همین‌طور برای کوره است.',
        'این Endpoint هیچ محاسبه یا تفسیری از مقدار انجام نمی‌دهد.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-patch-parameter',
      method: 'PATCH',
      path: '/api/calculation-parameters/:id',
      title: 'ویرایش پارامتر',
      purpose:
        'کد، نام، مقدار، واحد، توضیح، وضعیت یا محدوده گرید/کوره را ویرایش می‌کند. null محدوده یا فیلد Nullable را پاک می‌کند.',
      when: 'اصلاح پیکربندی یا تغییر محدوده پارامتر.',
      returns: 'پارامتر به‌روزشده با محدوده‌های تودرتو.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه پارامتر.' }],
      body: [
        { name: 'code', type: 'string', status: 'اختیاری', notes: '۱ تا ۸۰ کاراکتر، uppercase و یکتا در محدوده؛ null مجاز نیست.' },
        { name: 'name', type: 'string', status: 'اختیاری', notes: '۱ تا ۱۶۰ کاراکتر؛ null مجاز نیست.' },
        { name: 'numericValue', type: 'number', status: 'اختیاری', notes: 'حداکثر ۶ اعشار؛ null مجاز نیست.' },
        { name: 'unit', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۳۲ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
        { name: 'description', type: 'string | null', status: 'اختیاری', notes: 'حداکثر ۲۰۰۰ کاراکتر؛ null یا رشته خالی پاک می‌کند.' },
        { name: 'isActive', type: 'boolean', status: 'اختیاری', notes: 'null مجاز نیست.' },
        { name: 'gradeId', type: 'uuid | null', status: 'اختیاری', notes: 'null محدوده گرید را پاک می‌کند؛ UUID باید به گرید موجود اشاره کند.' },
        { name: 'furnaceId', type: 'uuid | null', status: 'اختیاری', notes: 'null محدوده کوره را پاک می‌کند؛ UUID باید به کوره موجود اشاره کند.' },
      ],
      request: `PATCH /api/calculation-parameters/5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "numericValue": 2.75,
  "gradeId": null
}`,
      response: `{
  "success": true,
  "data": {
    "id": "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a",
    "code": "MELT_LOSS_FACTOR",
    "name": "Melt loss factor",
    "numericValue": 2.75,
    "unit": "%",
    "description": "Configured value only",
    "isActive": true,
    "gradeId": null,
    "grade": null,
    "furnaceId": null,
    "furnace": null,
    "createdAt": "2026-12-04T09:00:00.000Z",
    "updatedAt": "2026-12-04T09:20:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'Body نامعتبر، null برای code/name/numericValue/isActive یا UUID نامعتبر' },
        { status: '404', code: 'CALCULATION_PARAMETER_NOT_FOUND', when: 'پارامتر وجود ندارد' },
        { status: '404', code: 'GRADE_NOT_FOUND', when: 'گرید جدید وجود ندارد' },
        { status: '404', code: 'FURNACE_NOT_FOUND', when: 'کوره جدید وجود ندارد' },
        { status: '409', code: 'CALCULATION_PARAMETER_CODE_TAKEN', when: 'تغییر محدوده باعث تعارض کد در محدوده جدید می‌شود' },
      ],
      notes: [
        'تغییر scope می‌تواند باعث تعارض یکتایی شود؛ قبل از ذخیره، پارامترهای محدوده مقصد را بررسی کنید.',
        'برای پاک‌کردن محدوده، صریحاً <code dir="ltr">null</code> بفرستید. حذف فیلد، محدوده فعلی را دست‌نخورده نگه می‌دارد.',
        'مقدار <code dir="ltr">numericValue</code> با null پاک نمی‌شود؛ اگر پارامتر باید بی‌مقدار شود، باید حذف (غیرفعال) شود، چون ستون NOT NULL است.',
        'این Endpoint فرمول یا واحد را تفسیر نمی‌کند؛ <code dir="ltr">unit</code> فقط متن است.',
      ],
    })}

    ${KD.endpoint({
      id: 'ep-delete-parameter',
      method: 'DELETE',
      path: '/api/calculation-parameters/:id',
      title: 'غیرفعال‌سازی پارامتر',
      purpose: 'پارامتر را غیرفعال می‌کند بدون حذف رکورد؛ مقدار و محدوده‌ها حفظ می‌شوند.',
      when: 'زمانی که پارامتر دیگر در پیکربندی فعال استفاده نمی‌شود.',
      returns: 'همان پارامتر با <code dir="ltr">isActive: false</code>.',
      pathParams: [{ name: 'id', type: 'uuid', required: true, notes: 'شناسه پارامتر.' }],
      request: `DELETE /api/calculation-parameters/5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a HTTP/1.1
Host: localhost:3000`,
      response: `{
  "success": true,
  "data": {
    "id": "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a",
    "code": "MELT_LOSS_FACTOR",
    "name": "Melt loss factor",
    "numericValue": 2.75,
    "unit": "%",
    "description": "Configured value only",
    "isActive": false,
    "gradeId": null,
    "grade": null,
    "furnaceId": null,
    "furnace": null,
    "createdAt": "2026-12-04T09:00:00.000Z",
    "updatedAt": "2026-12-04T09:25:00.000Z"
  }
}`,
      errors: [
        { status: '400', code: 'BAD_REQUEST', when: 'UUID نامعتبر است' },
        { status: '404', code: 'CALCULATION_PARAMETER_NOT_FOUND', when: 'پارامتر وجود ندارد' },
      ],
      notes: [
        'این عملیات تکرارپذیر است و رکورد را حذف نمی‌کند.',
        'کد غیرفعال همچنان یکتایی محدوده خود را اشغال می‌کند؛ برای استفاده مجدد از همان کد و همان محدوده، همان رکورد را دوباره فعال کنید یا کد/محدوده دیگری انتخاب کنید.',
        'هیچ بازیابی یا حذف دائمی برای پارامتر وجود ندارد؛ فقط تغییر <code dir="ltr">isActive</code>.',
      ],
    })}

    <h2 id="parameter-relations">ارتباط با سایر APIها</h2>
    <ul>
      <li>به‌صورت اختیاری به <a href="#/api-grades">گرید</a> و <a href="#/api-furnaces">کوره</a> وابسته است؛ بدون آن‌ها پارامتر سراسری است.</li>
      <li>هیچ ارتباطی با بچ، آنالیز یا موجودی ندارد.</li>
      <li>هیچ سرویس محاسبه‌ای این پارامترها را مصرف نمی‌کند؛ آن‌ها فقط داده پیکربندی برای آینده‌اند.</li>
      <li>محدوده‌های ترکیب گرید و پارامترهای محاسبه دو پیکربندی مستقل‌اند و بر هم اثر نمی‌گذارند.</li>
    </ul>

    <h2 id="parameter-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>تصمیم محصولی: آیا UI واقعاً به پارامترهای محاسبه نیاز دارد؟ اگر نه، این گروه را پیاده نکنید.</li>
      <li>فهرست پارامترها با فیلتر code/scope.</li>
      <li>فرم ساخت با مقدار اجباری و انتخاب اختیاری گرید/کوره.</li>
      <li>فرم ویرایش با پشتیبانی از null برای پاک‌کردن محدوده.</li>
      <li>غیرفعال‌سازی و نمایش شفاف محدوده هر پارامتر.</li>
    </ol>
  `,
});
