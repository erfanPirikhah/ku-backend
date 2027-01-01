KD.page({
  id: 'operations',
  title: 'عملیات ذوب و دسترسی',
  eyebrow: 'راهنمای پیاده‌سازی',
  group: 'راهنمای پیاده‌سازی',
  summary: 'راهنمای ۲۵ عملیات از ایجاد نقش و تعریف هدف محصول تا صدور دستور، تأیید نمونه، مصرف مواد و بستن پرونده.',
  html: `
    <h2 id="access">دسترسی و قرارداد داده</h2>
    <p>پیشوند پیش‌فرض <code dir="ltr">/api/operations/</code> است. در همه درخواست‌های کسب‌وکار، حتی نمونه‌های قدیمی، هدر <code dir="ltr">Authorization: Bearer &lt;token&gt;</code> بفرستید. کلید اولیه مدیر در محیط سرور می‌ماند. ثبت دوباره نام کاربری توکن قبلی را باطل می‌کند. توکن تازه فقط در پاسخ همان درخواست برمی‌گردد.</p>
    <p>خواندن داده‌های پایه به <code>catalog.read</code>، تغییر آن‌ها به <code>catalog.manage</code>، ثبت گردش انبار به <code>inventory.manage</code> و تعیین وضعیت بچ علاوه بر مجوز تغییر به <code>batch.approve</code> نیاز دارد.</p>
    <p>در مسیرهای جدید وزن کیلوگرم را به شکل رشته اعشاری با حداکثر سه رقم اعشار بفرستید. درصدها رشته بین صفر و صد، افت و بازیابی کسر بین صفر و یک، نمادها حروف بزرگ انگلیسی و زمان‌ها ISO 8601 با منطقه زمانی هستند. کلیدهای پاسخ دیتابیس مانند <code>trip_id</code> را با ورودی <code>tripId</code> اشتباه نگیرید.</p>
    <h2 id="sequence">از آماده‌سازی تا آرشیو</h2>
    <ol>
      <li>محصول را به گرید وصل کنید و نسخه هدف، تنظیمات کوره، سیاست ماده، تأیید QC و مدل تأییدشده را ثبت کنید. مبنا آخرین نسخه مؤثر است. محموله مشروط به تأیید QC و سقف مصرف مشروط نیاز دارد.</li>
      <li>سفر را باز کنید و با شناسه سفر و محصول ذوب بسازید. شماره با هر سفر از یک شروع می‌شود. برای تمام مسیرهای بعدی از شناسه UUID ذوب استفاده کنید.</li>
      <li>در DRAFT به مسیر calculation بدنه <code dir="ltr">{"kind":"CHARGE"}</code> بفرستید. حتی با پاسخ ۲۰۱ ممکن است <code>data.body.status</code> برابر BLOCKED باشد. در این حالت <code>issues</code> را نشان دهید. فقط شناسه رویداد INSTRUCTION را به عنوان instructionId به مرحله بعد ببرید.</li>
      <li>در decision ابتدا APPROVE و بعد ISSUE را با علت ثبت کنید. REJECT و CANCEL نیز از همین مسیرند. هنگام صدور، موجودی رزرو می‌شود. مجوز تکمیلی <code>charge.approve</code> یا <code>correction.approve</code> لازم است. پیش از صدور، مقام مجاز با override و شماره گزینه جایگزین از صفر، دستور تازه‌ای برای تأیید می‌سازد.</li>
      <li>برای شارژ به ترتیب READY و IN_PROGRESS را ثبت کنید. در execute، مقدار actual یک شیء با کلید شناسه بچ و مقدار وزن واقعی است. مجوز تکمیلی <code>charge.execute</code> یا <code>correction.execute</code> لازم است. مقادیر بالاتر از رزرو رد می‌شوند. خروج انبار را دوباره ثبت نکنید.</li>
      <li>پس از اجرا در WAITING_FOR_ANALYSIS، نتیجه و وزن را ثبت کنید. برای اصلاح در WAITING_FOR_CORRECTION، نوع CORRECTION و analysisId آخرین نمونه قطعی را بفرستید. وزن ACTUAL بعد از اجرای اخیر لازم است. با صدور دستور اصلاح، وضعیت CORRECTION_IN_PROGRESS می‌شود.</li>
      <li>بعد از آخرین اجرا نمونه قطعی بدون مانع و وزن ACTUAL یا FINAL لازم است. تکمیل با COMPLETED به مجوز اضافی production.approve نیاز دارد. سپس ARCHIVED را ثبت کنید. سفر تا بسته‌شدن همه ذوب‌ها باز می‌ماند.</li>
    </ol>
    <h2 id="samples">آنالیز و وزن</h2>
    <p>دریافت HTTP به معنای اتصال فیزیکی دستگاه نیست. دستگاه آنالیز باید به کوره مرتبط باشد. برای ورود Excel، فایل XLSX تا ۱ MiB را با multipart/form-data به preview بفرستید. پیش‌فرض اولین شیت و ستون‌های symbol و value است. پس از نمایش مقادیر، شناسه رویداد را در previewId به confirm بفرستید. شناسه نمونه در ذوب تکرارپذیر نیست.</p>
    <p>برای کوره بدون لودسل، scale را در نسخه تجهیزات برابر null بگذارید و deviceId را از درخواست وزن حذف کنید. برای لودسل، شناسه تنظیم‌شده و مجوز device.ingest لازم است. وزن ESTIMATED برای اصلاح پذیرفته نمی‌شود.</p>
    <h2 id="routes">مسیرها و فیلدهای درخواست</h2>
    <p>علامت سؤال کنار نام فیلد یعنی اختیاری. برای ساختار تو در تو و مقادیر مجاز، بخش operations در Swagger را ببینید. درخواست‌های POST موفق ۲۰۱ و GET موفق ۲۰۰ برمی‌گردانند.</p>
    ${KD.table(['کاربرد','مسیر نسبی','فیلدها','مجوز پایه'],[
  [
    "تعریف یا به‌روزرسانی نقش",
    "<code dir=\"ltr\">POST roles</code>",
    "<code dir=\"ltr\">name, permissions</code>",
    "<code dir=\"ltr\">access.manage</code>"
  ],
  [
    "ثبت کاربر و چرخش توکن",
    "<code dir=\"ltr\">POST users</code>",
    "<code dir=\"ltr\">username, displayName, role, active</code>",
    "<code dir=\"ltr\">access.manage</code>"
  ],
  [
    "تعریف محصول",
    "<code dir=\"ltr\">POST products</code>",
    "<code dir=\"ltr\">gradeId, name, code, description?, notes?</code>",
    "<code dir=\"ltr\">product.manage</code>"
  ],
  [
    "ثبت تجهیز",
    "<code dir=\"ltr\">POST devices</code>",
    "<code dir=\"ltr\">furnaceId, kind, name, serial, model, manufacturer, protocol, station?, notes?</code>",
    "<code dir=\"ltr\">furnace.configure</code>"
  ],
  [
    "استاندارد مرجع",
    "<code dir=\"ltr\">POST revisions/standard</code>",
    "<code dir=\"ltr\">source, effective, notes?, gradeId, name, code, edition, active</code>",
    "<code dir=\"ltr\">grade.configure</code>"
  ],
  [
    "هدف محصول",
    "<code dir=\"ltr\">POST revisions/target</code>",
    "<code dir=\"ltr\">source, effective, notes?, productId, limits</code>",
    "<code dir=\"ltr\">product.approve</code>"
  ],
  [
    "محدودیت ماده",
    "<code dir=\"ltr\">POST revisions/policy</code>",
    "<code dir=\"ltr\">source, effective, notes?, materialId, allowed, variable, min?, max?, daily?, perMelt?, furnaces?, products?, warning?, composition?</code>",
    "<code dir=\"ltr\">material.configure</code>"
  ],
  [
    "تنظیمات کوره",
    "<code dir=\"ltr\">POST revisions/equipment</code>",
    "<code dir=\"ltr\">source, effective, notes?, furnaceId, operational, scale, spectrometer?, manufacturer?, model?, type?, power?, specs?</code>",
    "<code dir=\"ltr\">furnace.configure</code>"
  ],
  [
    "مدل محاسبه",
    "<code dir=\"ltr\">POST revisions/model</code>",
    "<code dir=\"ltr\">source, effective, notes?, productId, furnaceId, status, algorithm, charge, correction, rules, deviation</code>",
    "<code dir=\"ltr\">model.approve</code>"
  ],
  [
    "تعریف قاعده",
    "<code dir=\"ltr\">POST revisions/rule</code>",
    "<code dir=\"ltr\">source, effective, notes?, productId, code, name, type, parameters, active</code>",
    "<code dir=\"ltr\">model.approve</code>"
  ],
  [
    "تصمیم کنترل کیفیت",
    "<code dir=\"ltr\">POST revisions/qc</code>",
    "<code dir=\"ltr\">source, effective, notes?, batchId, sample, certificate, approved, conditionalMax?, documents?</code>",
    "<code dir=\"ltr\">batch.approve</code>"
  ],
  [
    "شروع سفر",
    "<code dir=\"ltr\">POST trips</code>",
    "<code dir=\"ltr\">furnaceId, code, capacity, ramming?, state, notes?</code>",
    "<code dir=\"ltr\">trip.manage</code>"
  ],
  [
    "پایان سفر",
    "<code dir=\"ltr\">POST trips/close</code>",
    "<code dir=\"ltr\">tripId</code>",
    "<code dir=\"ltr\">trip.manage</code>"
  ],
  [
    "ایجاد ذوب",
    "<code dir=\"ltr\">POST melts</code>",
    "<code dir=\"ltr\">tripId, productId, expected, shift, order?, notes?</code>",
    "<code dir=\"ltr\">melt.create</code>"
  ],
  [
    "تغییر وضعیت",
    "<code dir=\"ltr\">POST melts/:id/transition</code>",
    "<code dir=\"ltr\">status, reason</code>",
    "<code dir=\"ltr\">melt.manage</code>"
  ],
  [
    "محاسبه",
    "<code dir=\"ltr\">POST melts/:id/calculation</code>",
    "<code dir=\"ltr\">kind, analysisId?</code>",
    "<code dir=\"ltr\">melt.calculate</code>"
  ],
  [
    "دستور جایگزین",
    "<code dir=\"ltr\">POST melts/:id/override</code>",
    "<code dir=\"ltr\">instructionId, reason, document, alternative</code>",
    "<code dir=\"ltr\">production.override</code>"
  ],
  [
    "تصمیم درباره دستور",
    "<code dir=\"ltr\">POST melts/:id/decision</code>",
    "<code dir=\"ltr\">instructionId, action, reason</code>",
    "<code dir=\"ltr\">instruction.manage</code>"
  ],
  [
    "ثبت مصرف واقعی",
    "<code dir=\"ltr\">POST melts/:id/execute</code>",
    "<code dir=\"ltr\">instructionId, actual, reason</code>",
    "<code dir=\"ltr\">inventory.consume</code>"
  ],
  [
    "ثبت وزن",
    "<code dir=\"ltr\">POST melts/:id/weight</code>",
    "<code dir=\"ltr\">reading, kg, measured, deviceId?, kind</code>",
    "<code dir=\"ltr\">weight.record</code>"
  ],
  [
    "دریافت آنالیز دستگاه",
    "<code dir=\"ltr\">POST melts/:id/analysis</code>",
    "<code dir=\"ltr\">sample, stage, sampled, measured, definitive, notes?, values, deviceId</code>",
    "<code dir=\"ltr\">device.ingest</code>"
  ],
  [
    "تأیید Excel",
    "<code dir=\"ltr\">POST melts/:id/confirm</code>",
    "<code dir=\"ltr\">sample, stage, sampled, measured, definitive, notes?, previewId</code>",
    "<code dir=\"ltr\">analysis.import</code>"
  ],
  [
    "پیش‌نمایش Excel",
    "<code dir=\"ltr\">POST melts/:id/preview</code>",
    "<code dir=\"ltr\">file, sheet?, symbolHeader?, valueHeader?</code>",
    "<code dir=\"ltr\">analysis.import</code>"
  ],
  [
    "پرونده ذوب",
    "<code dir=\"ltr\">GET melts/:id</code>",
    "<code dir=\"ltr\">UUID</code>",
    "<code dir=\"ltr\">report.read</code>"
  ],
  [
    "فهرست و گزارش",
    "<code dir=\"ltr\">GET :resource</code>",
    "<code dir=\"ltr\">page?, limit?, sort?</code>",
    "<code dir=\"ltr\">report.read</code>"
  ]
])}
    <h2 id="reports">گزارش و پیگیری</h2>
    <p>پرونده شامل melt و timeline به ترتیب seq است. پس از خطای ۴۰۹، وضعیت فعلی را بخوانید. برای محاسبه مجدد، ابتدا دستور باز را لغو کنید. تغییر هدف به ایجاد ذوب تازه نیاز دارد.</p>
    <p>به جای :resource یکی از مقادیر زیر را بگذارید. نتیجه شامل items و meta است. page از ۱ شروع می‌شود، limit حداکثر ۱۰۰ و sort برابر asc یا desc است. فقط فیلترهایی را بفرستید که ستون متناظر در گزارش دارند.</p>
    <ul><li>products، trips، devices و revisions برای مشخصات و نسخه‌ها</li>
    <li>melts با فیلترهای status، productId، furnaceId، tripId، from و to</li>
    <li>availability برای مانده پس از کسر رزرو، pendingQc برای محموله‌های منتظر تأیید و consumption برای اختلاف مصرف واقعی و برنامه با فیلتر meltId</li>
    <li>quality برای وضعیت هر ذوب و compliance برای درصد انطباق ذوب‌های تکمیل و آرشیوشده به تفکیک محصول. مخرج درصد فقط موارد قابل ارزیابی است.</li>
    <li>alerts و notifications برای رویدادها، users و roles و audit با مجوز اضافی access.manage</li></ul>
    <p><a href="#/alignment">محدودیت‌های شناخته‌شده در مقایسه با سند ذوب‌یار</a></p>
  `,
});
