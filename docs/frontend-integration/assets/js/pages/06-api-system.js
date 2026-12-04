KD.page({
  id: 'api-system',
  title: 'Health و System',
  eyebrow: 'مرجع API',
  group: 'مرجع API',
  summary:
    'تنها Endpoint سیستمی، وضعیت برنامه و اتصال زنده دیتابیس را برمی‌گرداند. این گروه داده دامنه‌ای ندارد و برای بررسی آماده‌بودن Backend پیش از بارگذاری صفحه استفاده می‌شود.',
  html: `
    <h2 id="system-intro">معرفی گروه</h2>
    <p>
      این گروه یک عملیات دارد: <code dir="ltr">GET /api/health</code>. سرویس هنگام فراخوانی، یک Query ساده
      <code dir="ltr">SELECT 1</code> روی دیتابیس اجرا می‌کند. اگر Query موفق شود، وضعیت
      <code dir="ltr">ok</code> و دیتابیس <code dir="ltr">up</code> برمی‌گردد؛ اگر دیتابیس در دسترس نباشد،
      پاسخ ۵۰۳ با code <code dir="ltr">DATABASE_UNAVAILABLE</code> است.
    </p>
    <p>
      این Endpoint هیچ اطلاعاتی درباره نسخه API، Migration، تعداد رکوردها یا وضعیت سرویس‌های دیگر نمی‌دهد.
      هیچ Endpoint دیگری برای Metrics، Version یا Readiness وجود ندارد.
    </p>

    <h2 id="system-endpoints">فهرست Endpointها</h2>
    ${KD.endpointsTable([
      {
        method: 'GET',
        path: '/api/health',
        purpose: 'بررسی زنده بودن برنامه و اتصال دیتابیس',
        input: 'ندارد',
        output: '<code dir="ltr">{ success, data: { status, database, timestamp, uptimeSeconds } }</code>',
      },
    ])}

    <h2 id="system-details">توضیح کامل Endpoint</h2>
    ${KD.endpoint({
      id: 'ep-health',
      method: 'GET',
      path: '/api/health',
      title: 'بررسی سلامت برنامه و دیتابیس',
      purpose:
        'این Endpoint یک بررسی واقعی از اتصال دیتابیس انجام می‌دهد و برای Gate کردن بارگذاری اولیه رابط کاربری یا نمایش وضعیت «سرویس در دسترس نیست» مناسب است.',
      when:
        'هنگام بالا آمدن اپلیکیشن، در صفحه وضعیت سرویس، یا پیش از عملیات‌های طولانی. برای Polling مداوم با فاصله کوتاه طراحی نشده است.',
      returns:
        'وضعیت <code dir="ltr">ok</code> همراه با زمان سرور و مدت اجرا؛ در خطای دیتابیس، پاسخ ۵۰۳ با ساختار خطای استاندارد.',
      response: `{
  "success": true,
  "data": {
    "status": "ok",
    "database": "up",
    "timestamp": "2026-12-04T08:15:00.000Z",
    "uptimeSeconds": 1842
  }
}`,
      errors: [
        { status: '503', code: 'DATABASE_UNAVAILABLE', when: 'برنامه بالا است اما Query ساده دیتابیس شکست می‌خورد' },
      ],
      notes: [
        'پاسخ ۲۰۰ به‌تنهایی یعنی برنامه و دیتابیس هر دو در دسترس‌اند؛ ۵۰۳ یعنی برنامه پاسخ می‌دهد اما دیتابیس نه.',
        '<code dir="ltr">uptimeSeconds</code> عدد صحیح ثانیه‌های اجرای Process است و بین نمونه‌های API یکسان نیست.',
        '<code dir="ltr">timestamp</code> زمان تولید پاسخ در سرور و به UTC است؛ برای نمایش، آن را به زمان محلی تبدیل کنید.',
        'این پاسخ هیچ نسخه API یا اطلاعات Build را برنمی‌گرداند؛ نسخه را از <code dir="ltr">/api/docs-json</code> یا تنظیمات استقرار بخوانید.',
        'در خطای ۵۰۳، پیام انگلیسی <code dir="ltr">"Database is not reachable"</code> است؛ UI باید پیام فارسی خودش را نشان دهد.',
        'اگر Frontend روی Origin دیگری است، CORS باید برای همان Origin فعال باشد؛ در غیر این صورت حتی Health هم در مرورگر خطا می‌دهد.',
      ],
    })}

    <h2 id="system-relations">ارتباط با سایر گروه‌ها</h2>
    <p>
      Health به هیچ ماژول دامنه‌ای وابسته نیست و هیچ داده‌ای نمی‌سازد. اما آماده‌بودن آن پیش‌نیاز عملی همه
      گروه‌های دیگر است: اگر Health پاسخ ۵۰۳ بدهد، فراخوانی سایر Endpointها هم با خطای دیتابیس مواجه
      می‌شود.
    </p>

    <h2 id="system-order">ترتیب پیشنهادی پیاده‌سازی</h2>
    <ol>
      <li>اتصال <code dir="ltr">GET /api/health</code> و نمایش وضعیت سرویس.</li>
      <li>تعریف رفتار Retry سبک برای خطای شبکه یا ۵۰۳ (مثلاً یک تلاش دوباره با فاصله).</li>
      <li>نمایش صفحه خطای سیستمی وقتی دیتابیس در دسترس نیست.</li>
      <li>پس از موفقیت، بارگذاری داده‌های پایه و صفحه اصلی.</li>
    </ol>
  `,
});
