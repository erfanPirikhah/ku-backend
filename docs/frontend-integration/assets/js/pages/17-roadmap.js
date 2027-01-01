KD.page({
  id: 'roadmap',
  title: 'نقشه راه Frontend',
  eyebrow: 'راهنمای پیاده‌سازی',
  group: 'راهنمای پیاده‌سازی',
  summary:
    'ترتیب پیشنهادی پیاده‌سازی بر اساس وابستگی واقعی داده‌ها: ابتدا زیرساخت ارتباطی، سپس دسته‌بندی، ماده، بچ و انبار/آنالیز، و در ادامه پیکربندی عناصر، گرید، محدوده، کوره و پارامتر.',
  html: `
    <p>پیش از اتصال صفحات، هدر Bearer و خطاهای دسترسی را پیاده کنید. پس از داده‌های پایه، <a href="#/operations">جریان محصول، سفر، ذوب و گزارش</a> را طبق ترتیب عملیات اضافه کنید.</p>
    <h2 id="roadmap-principles">اصول ترتیب‌دهی</h2>
    <ul>
      <li><strong>وابستگی داده:</strong> هر صفحه فقط وقتی معنا دارد که داده پیش‌نیاز آن قابل ساخت باشد. دسته‌بندی قبل از ماده، ماده قبل از بچ، بچ قبل از آنالیز و انبار.</li>
      <li><strong>پیکربندی مستقل:</strong> عناصر، گریدها و کوره‌ها به بچ وابسته نیستند و می‌توانند موازی با جریان عملیاتی پیش بروند.</li>
      <li><strong>محدوده گرید آخر:</strong> محدوده عنصر به گرید و عنصر نیاز دارد؛ بنابراین بعد از هر دو پیاده می‌شود.</li>
      <li><strong>پارامترها اختیاری:</strong> پارامتر محاسبه فقط یک پیکربندی است و هیچ محاسبه‌ای روی آن انجام نمی‌شود؛ اگر محصول به آن نیاز ندارد، پیاده نکنید.</li>
    </ul>

    <h2 id="dependency-map">نقشه وابستگی</h2>
    ${KD.table(
      ['قابلیت', 'پیش‌نیاز اجباری', 'پیش‌نیاز اختیاری'],
      [
        ['دسته‌بندی مواد', '—', '—'],
        ['مواد اولیه', 'دسته‌بندی فعال', '—'],
        ['بچ‌های مواد', 'ماده فعال', '—'],
        ['آنالیزها', 'بچ', 'کاتالوگ عناصر (فقط برای انتخاب نماد، نه برای ثبت)'],
        ['موجودی انبار', 'بچ', 'وضعیت APPROVED برای خروج'],
        ['خلاصه موجودی', 'مواد (و بچ‌های موجود)', '—'],
        ['عناصر شیمیایی', '—', '—'],
        ['گریدها', '—', '—'],
        ['محدوده عناصر گرید', 'گرید + عنصر', '—'],
        ['کوره‌ها', '—', '—'],
        ['پارامترهای محاسبه', '—', 'گرید و/یا کوره'],
      ],
    )}

    <h2 id="phase-0">فاز ۰ — زیرساخت ارتباطی</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-system">GET /api/health</a>'],
        ['اطلاعات UI', 'پوسته اپلیکیشن، وضعیت اتصال، صفحه خطای سراسری، محیط Base URL'],
        ['عملیات', 'پیکربندی Base URL، باز کردن پوشش <code dir="ltr">{ success, data }</code>، نگاشت خطا بر اساس code، کمک‌کننده صفحه‌بندی، فرمت تاریخ و عدد'],
        ['داده از APIهای دیگر', 'ندارد'],
        ['خطاها', 'خطای شبکه/Timeout، ۵۰۳ دیتابیس، ۵۰۰ سرور'],
        ['وابستگی', 'ندارد؛ اولین فاز'],
      ],
    )}
    <p>
      در این فاز هیچ صفحه دامنه‌ای نسازید. هدف این است که همه فراخوانی‌های بعدی یک مسیر واحد برای خطا،
      بارگذاری و صفحه‌بندی داشته باشند.
    </p>

    <h2 id="phase-1">فاز ۱ — دسته‌بندی مواد</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-material-categories">همه پنج عملیات دسته‌بندی</a>'],
        ['اطلاعات UI', 'نام، کد، توضیح، وضعیت فعال، زمان ایجاد/ویرایش'],
        ['عملیات', 'لیست با صفحه‌بندی و جستجو، ساخت، مشاهده جزئیات، ویرایش، غیرفعال‌سازی'],
        ['داده از APIهای دیگر', 'ندارد'],
        ['خطاها', '۴۰۰ Validation، ۴۰۹ کد تکراری، ۴۰۴ دسته‌بندی ناموجود'],
        ['وابستگی', 'هیچ؛ ریشه سلسله‌مراتب'],
      ],
    )}

    <h2 id="phase-2">فاز ۲ — مواد اولیه</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-materials">همه پنج عملیات مواد</a>'],
        ['اطلاعات UI', 'نام، کد، دسته‌بندی (نام و کد)، توضیح، وضعیت'],
        ['عملیات', 'لیست، فیلتر دسته‌بندی/وضعیت، جستجو، ساخت، جزئیات، ویرایش، غیرفعال‌سازی'],
        ['داده از APIهای دیگر', 'فهرست دسته‌بندی‌های فعال برای انتخاب'],
        ['خطاها', '۴۰۹ کد تکراری، ۴۰۹ دسته‌بندی غیرفعال، ۴۰۴ دسته‌بندی/ماده'],
        ['وابستگی', 'فاز ۱'],
      ],
    )}

    <h2 id="phase-3">فاز ۳ — بچ‌های مواد</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-batches">ساخت/فهرست بچ ماده، دریافت و ویرایش بچ</a>'],
        ['اطلاعات UI', 'شماره بچ، ماده، تأمین‌کننده، مقدار اولیه، موجودی جاری، تاریخ دریافت، وضعیت، توضیح'],
        ['عملیات', 'فهرست بچ‌های ماده، ساخت بچ، جزئیات، ویرایش متادیتا، تغییر وضعیت'],
        ['داده از APIهای دیگر', 'ماده فعال از فاز ۲'],
        ['خطاها', '۴۰۹ شماره تکراری، ۴۰۹ ماده غیرفعال، ۴۰۰ مقدار اولیه در PATCH، ۴۰۴ ماده/بچ'],
        ['وابستگی', 'فاز ۲'],
      ],
    )}
    <p>
      در فرم ویرایش بچ، فیلدهای <code dir="ltr">initialQuantityKg</code> و
      <code dir="ltr">currentQuantityKg</code> را نمایش دهید اما غیرقابل ویرایش نگه دارید. هیچ‌کدام از
      طریق PATCH قابل تغییر نیستند.
    </p>

    <h2 id="phase-4">فاز ۴ — موجودی انبار</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-inventory">موجودی بچ، تاریخچه تراکنش، ثبت تراکنش، خلاصه موجودی</a>'],
        ['اطلاعات UI', 'موجودی اولیه/جاری/دفتر، سازگاری، وضعیت تأیید، نوع تراکنش، مقدار علامت‌دار، دلیل، زمان'],
        ['عملیات', 'نمایش موجودی، تاریخچه با فیلتر، ثبت IN/OUT/ADJUSTMENT، داشبورد خلاصه'],
        ['داده از APIهای دیگر', 'بچ از فاز ۳؛ وضعیت بچ برای مجاز بودن خروج'],
        ['خطاها', '۴۰۹ نبود موجودی، ۴۰۹ بچ غیر APPROVED، ۴۰۰ مقدار نامعتبر، ۴۰۴ بچ'],
        ['وابستگی', 'فاز ۳ (و تغییر وضعیت بچ)'],
      ],
    )}
    <p>
      پس از هر ثبت تراکنش، موجودی و تاریخچه را دوباره بخوانید. پاسخ تراکنش موجودی جدید را برنمی‌گرداند و
      تراکنش قابل ویرایش نیست.
    </p>

    <h2 id="phase-5">فاز ۵ — آنالیزهای شیمیایی</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-analyses">ثبت/فهرست آنالیز بچ، دریافت آنالیز</a>'],
        ['اطلاعات UI', 'نماد عنصر، درصد، تاریخ آنالیز، منبع، اعتبار، توضیح، زمان ثبت'],
        ['عملیات', 'تاریخچه آنالیز بچ، فیلتر عنصر/اعتبار/منبع، ثبت رکورد جدید، مشاهده جزئیات'],
        ['داده از APIهای دیگر', 'بچ از فاز ۳؛ در صورت تمایل فهرست عناصر برای انتخاب نماد'],
        ['خطاها', '۴۰۰ نماد/درصد/تاریخ/enum، ۴۰۴ بچ یا آنالیز'],
        ['وابستگی', 'فاز ۳؛ قابل اجرا موازی با فاز ۴'],
      ],
    )}
    <p>
      هیچ فرم ویرایش آنالیز نسازید. برای اصلاح، همیشه رکورد جدید ثبت شود و UI این قاعده را شفاف توضیح دهد.
    </p>

    <h2 id="phase-6">فاز ۶ — عناصر شیمیایی</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-elements">همه پنج عملیات عناصر</a>'],
        ['اطلاعات UI', 'نام، نماد، توضیح، وضعیت'],
        ['عملیات', 'لیست، جستجو، ساخت، ویرایش، غیرفعال‌سازی'],
        ['داده از APIهای دیگر', 'ندارد'],
        ['خطاها', '۴۰۹ نماد تکراری، ۴۰۰ قالب نماد، ۴۰۴ عنصر'],
        ['وابستگی', 'هیچ؛ قابل اجرا موازی با فازهای ۱ تا ۵'],
      ],
    )}

    <h2 id="phase-7">فاز ۷ — گریدها</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-grades">همه پنج عملیات گرید</a>'],
        ['اطلاعات UI', 'نام، کد، توضیح، وضعیت، و در جزئیات: محدوده‌های ترکیب'],
        ['عملیات', 'لیست، ساخت، جزئیات، ویرایش هویت، غیرفعال‌سازی'],
        ['داده از APIهای دیگر', 'ندارد (جزئیات شامل محدوده‌هاست)'],
        ['خطاها', '۴۰۹ کد تکراری، ۴۰۴ گرید، ۴۰۰ Validation'],
        ['وابستگی', 'هیچ؛ اما برای فاز ۸ لازم است'],
      ],
    )}
    <p>
      به تفاوت فهرست و جزئیات دقت کنید: فهرست <code dir="ltr">compositionLimits</code> ندارد. اگر تعداد
      محدوده‌ها را در جدول می‌خواهید، باید آن را از جزئیات یا فهرست محدوده‌ها بگیرید.
    </p>

    <h2 id="phase-8">فاز ۸ — محدوده عناصر گرید</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-grade-limits">همه پنج عملیات محدوده</a>'],
        ['اطلاعات UI', 'عنصر، حداقل، حداکثر، هدف، توضیح؛ وضعیت «پیکربندی‌نشده» برای عناصر بدون رکورد'],
        ['عملیات', 'فهرست محدوده‌ها، ساخت، ویرایش با null، حذف دائمی با تأیید'],
        ['داده از APIهای دیگر', 'گرید از فاز ۷ و عناصر از فاز ۶'],
        ['خطاها', '۴۰۰ رابطه حداقل/حداکثر/هدف، ۴۰۹ محدوده تکراری، ۴۰۴ گرید/عنصر/محدوده'],
        ['وابستگی', 'فازهای ۶ و ۷'],
      ],
    )}
    <p>
      چون فهرست محدوده‌ها صفحه‌بندی ندارد و عناصر بدون محدوده در آن نیستند، فرم پیکربندی باید فهرست کامل
      عناصر فعال را با محدوده‌های موجود ادغام کند و برای هر عنصر وضعیت «پیکربندی‌شده / نشده» را نشان دهد.
    </p>

    <h2 id="phase-9">فاز ۹ — کوره‌ها</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-furnaces">همه پنج عملیات کوره</a>'],
        ['اطلاعات UI', 'نام، کد، ظرفیت اسمی (kg)، توضیح، وضعیت'],
        ['عملیات', 'لیست، ساخت، ویرایش، غیرفعال‌سازی'],
        ['داده از APIهای دیگر', 'ندارد'],
        ['خطاها', '۴۰۹ کد تکراری، ۴۰۰ ظرفیت غیرمثبت، ۴۰۴ کوره'],
        ['وابستگی', 'هیچ؛ برای فاز ۱۰ اختیاری است'],
      ],
    )}

    <h2 id="phase-10">فاز ۱۰ — پارامترهای محاسبه (اختیاری)</h2>
    ${KD.table(
      ['بُعد', 'جزئیات'],
      [
        ['APIها', '<a href="#/api-parameters">همه پنج عملیات پارامتر</a>'],
        ['اطلاعات UI', 'کد، نام، مقدار عددی، واحد، توضیح، محدوده گرید/کوره، وضعیت'],
        ['عملیات', 'لیست با فیلتر scope، ساخت، ویرایش مقدار/scope، غیرفعال‌سازی'],
        ['داده از APIهای دیگر', 'گریدها و کوره‌ها برای انتخاب اختیاری محدوده'],
        ['خطاها', '۴۰۹ کد تکراری در scope، ۴۰۴ گرید/کوره، ۴۰۰ مقدار/Validation'],
        ['وابستگی', 'فازهای ۷ و ۹ (اختیاری)'],
      ],
    )}
    <div class="callout callout-info">
      <div class="callout-title">${KD.icons.info}<span>قبل از ساخت این صفحه تصمیم بگیرید</span></div>
      <div>
        پارامترهای محاسبه در نسخه فعلی هیچ مصرف‌کننده‌ای ندارند و Backend هیچ فرمولی اجرا نمی‌کند. اگر
        محصول به ذخیره پیکربندی برای آینده نیاز ندارد، این فاز را کنار بگذارید؛ ساخت آن هیچ قابلیت محاسباتی
        اضافه نمی‌کند.
      </div>
    </div>

    <h2 id="phase-11">فاز ۱۱ — یکپارچه‌سازی و کیفیت</h2>
    <ul>
      <li>اتصال متقابل صفحه‌ها: از ماده به بچ‌ها، از بچ به انبار و آنالیز، از گرید به محدوده‌ها.</li>
      <li>حالت‌های خالی، بارگذاری، خطا و دسترسی نداشتن به سرور.</li>
      <li>نمایش وضعیت‌ها با Badge و رنگ ثابت در کل اپلیکیشن.</li>
      <li>صفحه‌بندی و فیلترها را در URL نگه دارید تا لینک‌پذیر باشند (اختیاری اما مفید).</li>
      <li>بازبینی پیام‌های فارسی: پیام‌های Backend انگلیسی‌اند و باید بر اساس code به پیام کاربرپسند نگاشت شوند.</li>
      <li>بررسی CORS در محیط واقعی Frontend و تنظیم <code dir="ltr">CORS_ORIGIN</code>.</li>
    </ul>

    <h2 id="checklist">چک‌لیست پیشرفت</h2>
    <p>
      وضعیت این چک‌لیست در همین مرورگر ذخیره می‌شود و با بازکردن دوباره مستند باقی می‌ماند.
    </p>
    <div class="not-prose my-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm font-bold text-slate-700">پیشرفت پیاده‌سازی</span>
        <span id="check-progress" class="text-xs font-bold text-brand-700">۰ از ۰ مورد</span>
      </div>
      <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
        <div id="check-bar" class="h-full w-0 rounded-full bg-brand-600 transition-all duration-300"></div>
      </div>
      <p id="check-done" class="mt-2 hidden text-xs font-medium text-emerald-700">همه موارد چک‌لیست تکمیل شده است.</p>
    </div>

    <h3 id="check-infra">زیرساخت</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="infra-base-url" /><span>Base URL و پیشوند API از Environment خوانده می‌شود</span></label>
      <label class="check-item"><input type="checkbox" data-check="infra-envelope" /><span>پوشش <code dir="ltr">{ success, data }</code> در یک لایه واحد باز می‌شود</span></label>
      <label class="check-item"><input type="checkbox" data-check="infra-errors" /><span>نگاشت خطا بر اساس <code dir="ltr">error.code</code> پیاده شده است</span></label>
      <label class="check-item"><input type="checkbox" data-check="infra-pagination" /><span>کمک‌کننده صفحه‌بندی با <code dir="ltr">page/limit/meta</code> ساخته شده است</span></label>
      <label class="check-item"><input type="checkbox" data-check="infra-health" /><span>وضعیت Health و خطای ۵۰۳ در UI مدیریت می‌شود</span></label>
      <label class="check-item"><input type="checkbox" data-check="infra-format" /><span>فرمت تاریخ date-only و ISO و اعداد اعشاری مشخص شده است</span></label>
    </div>

    <h3 id="check-categories">دسته‌بندی مواد</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="cat-list" /><span>فهرست دسته‌بندی‌ها با صفحه‌بندی، فیلتر و جستجو</span></label>
      <label class="check-item"><input type="checkbox" data-check="cat-create" /><span>فرم ساخت با نرمال‌سازی کد و نمایش خطای ۴۰۹</span></label>
      <label class="check-item"><input type="checkbox" data-check="cat-edit" /><span>ویرایش و غیرفعال‌سازی با تأیید</span></label>
    </div>

    <h3 id="check-materials">مواد اولیه</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="mat-list" /><span>فهرست مواد با فیلتر دسته‌بندی و وضعیت</span></label>
      <label class="check-item"><input type="checkbox" data-check="mat-create" /><span>ساخت ماده با انتخاب دسته‌بندی فعال</span></label>
      <label class="check-item"><input type="checkbox" data-check="mat-edit" /><span>ویرایش ماده و مدیریت تغییر دسته‌بندی</span></label>
      <label class="check-item"><input type="checkbox" data-check="mat-deactivate" /><span>غیرفعال‌سازی ماده و هشدار اثر آن روی بچ جدید</span></label>
    </div>

    <h3 id="check-batches">بچ‌های مواد</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="batch-list" /><span>فهرست بچ‌های ماده با فیلتر وضعیت و جستجو</span></label>
      <label class="check-item"><input type="checkbox" data-check="batch-create" /><span>ساخت بچ با مقدار اولیه، تاریخ و وضعیت</span></label>
      <label class="check-item"><input type="checkbox" data-check="batch-detail" /><span>نمایش مقدار اولیه و موجودی جاری به‌صورت غیرقابل ویرایش</span></label>
      <label class="check-item"><input type="checkbox" data-check="batch-edit" /><span>ویرایش متادیتا/وضعیت بدون ارسال فیلدهای موجودی</span></label>
    </div>

    <h3 id="check-inventory">موجودی انبار</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="inv-balance" /><span>کارت موجودی بچ با وضعیت سازگاری</span></label>
      <label class="check-item"><input type="checkbox" data-check="inv-history" /><span>تاریخچه تراکنش با فیلتر نوع و بازه</span></label>
      <label class="check-item"><input type="checkbox" data-check="inv-in" /><span>ثبت IN با مقدار مثبت</span></label>
      <label class="check-item"><input type="checkbox" data-check="inv-out" /><span>ثبت OUT با بررسی APPROVED و موجودی</span></label>
      <label class="check-item"><input type="checkbox" data-check="inv-adj" /><span>ثبت ADJUSTMENT علامت‌دار و غیرصفر</span></label>
      <label class="check-item"><input type="checkbox" data-check="inv-summary" /><span>داشبورد خلاصه موجودی بر اساس مواد</span></label>
    </div>

    <h3 id="check-analyses">آنالیزها</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="ana-list" /><span>تاریخچه آنالیز بچ با فیلتر عنصر/اعتبار/منبع</span></label>
      <label class="check-item"><input type="checkbox" data-check="ana-create" /><span>ثبت آنالیز با منبع و اعتبار اجباری</span></label>
      <label class="check-item"><input type="checkbox" data-check="ana-detail" /><span>نمایش جزئیات رکورد آنالیز</span></label>
      <label class="check-item"><input type="checkbox" data-check="ana-no-edit" /><span>عدم ساخت فرم ویرایش و شفاف‌سازی اصلاح با رکورد جدید</span></label>
    </div>

    <h3 id="check-elements">عناصر شیمیایی</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="el-list" /><span>فهرست عناصر با فیلتر و جستجو</span></label>
      <label class="check-item"><input type="checkbox" data-check="el-create" /><span>ساخت عنصر با نماد نرمال‌شده و خطای تکراری</span></label>
      <label class="check-item"><input type="checkbox" data-check="el-edit" /><span>ویرایش و غیرفعال‌سازی عنصر</span></label>
    </div>

    <h3 id="check-grades">گریدها</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="gr-list" /><span>فهرست گریدها (خلاصه، بدون محدوده‌ها)</span></label>
      <label class="check-item"><input type="checkbox" data-check="gr-create" /><span>ساخت گرید و نمایش <code dir="ltr">compositionLimits: []</code></span></label>
      <label class="check-item"><input type="checkbox" data-check="gr-detail" /><span>جزئیات گرید با محدوده‌ها</span></label>
      <label class="check-item"><input type="checkbox" data-check="gr-edit" /><span>ویرایش هویت و غیرفعال‌سازی گرید</span></label>
    </div>

    <h3 id="check-limits">محدوده عناصر گرید</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="lim-list" /><span>نمایش محدوده‌ها و وضعیت عناصر پیکربندی‌نشده</span></label>
      <label class="check-item"><input type="checkbox" data-check="lim-create" /><span>ساخت محدوده با حداقل یکی از سه مقدار</span></label>
      <label class="check-item"><input type="checkbox" data-check="lim-edit" /><span>ویرایش با null برای پاک‌کردن یک حد</span></label>
      <label class="check-item"><input type="checkbox" data-check="lim-delete" /><span>حذف دائمی با تأیید صریح</span></label>
    </div>

    <h3 id="check-furnaces">کوره‌ها</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="fur-list" /><span>فهرست کوره‌ها با فیلتر و جستجو</span></label>
      <label class="check-item"><input type="checkbox" data-check="fur-create" /><span>ساخت کوره با ظرفیت مثبت</span></label>
      <label class="check-item"><input type="checkbox" data-check="fur-edit" /><span>ویرایش و غیرفعال‌سازی کوره</span></label>
    </div>

    <h3 id="check-parameters">پارامترهای محاسبه (اختیاری)</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="par-decision" /><span>نیاز محصولی به پارامترها تأیید شده است</span></label>
      <label class="check-item"><input type="checkbox" data-check="par-list" /><span>فهرست با فیلتر code و scope</span></label>
      <label class="check-item"><input type="checkbox" data-check="par-form" /><span>ساخت/ویرایش با مقدار اجباری و null برای پاک‌کردن scope</span></label>
    </div>

    <h3 id="check-qa">تحویل نهایی</h3>
    <div class="not-prose grid gap-2 sm:grid-cols-2">
      <label class="check-item"><input type="checkbox" data-check="qa-cors" /><span>CORS و Base URL در محیط واقعی بررسی شده است</span></label>
      <label class="check-item"><input type="checkbox" data-check="qa-errors" /><span>همه کدهای خطای مستندشده پیام فارسی و مسیر بازیابی دارند</span></label>
      <label class="check-item"><input type="checkbox" data-check="qa-empty" /><span>حالت خالی همه فهرست‌ها طراحی شده است</span></label>
      <label class="check-item"><input type="checkbox" data-check="qa-mobile" /><span>صفحه‌های اصلی در موبایل و دسکتاپ بررسی شده‌اند</span></label>
      <label class="check-item"><input type="checkbox" data-check="qa-bearer" /><span>توکن کاربر و خطاهای ۴۰۱ و ۴۰۳ تست شده‌اند.</span></label>
      <label class="check-item"><input type="checkbox" data-check="qa-melt" /><span>در وضعیت BLOCKED امکان صدور دستور وجود ندارد. جزئیات در <a href="#/operations">گردش ذوب</a> آمده است.</span></label>
    </div>
  `,
});
