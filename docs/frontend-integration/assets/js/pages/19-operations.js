(function () {
const routes = [
  [
    "تعریف یا به‌روزرسانی نقش",
    "POST roles",
    "name, permissions",
    "access.manage"
  ],
  [
    "ثبت کاربر و چرخش توکن",
    "POST users",
    "username, displayName, role, active, additionalRoles?, expiresAt?",
    "access.manage"
  ],
  [
    "تعریف محصول",
    "POST products",
    "gradeId, name, code, description?, notes?",
    "product.manage"
  ],
  [
    "ثبت تجهیز",
    "POST devices",
    "furnaceId, kind, name, serial, model, manufacturer, protocol, station?, notes?",
    "furnace.configure"
  ],
  [
    "استاندارد مرجع",
    "POST revisions/standard",
    "source, effective, notes?, gradeId, name, code, edition, active",
    "grade.configure"
  ],
  [
    "هدف محصول",
    "POST revisions/target",
    "source, effective, notes?, productId, limits",
    "product.approve"
  ],
  [
    "محدودیت ماده",
    "POST revisions/policy",
    "source, effective, notes?, materialId, allowed, variable, min?, max?, daily?, perMelt?, furnaces?, products?, warning?, composition?",
    "material.configure"
  ],
  [
    "تنظیمات کوره",
    "POST revisions/equipment",
    "source, effective, notes?, furnaceId, operational, requireOrder?, scale, spectrometer?, manufacturer?, model?, type?, power?, specs?",
    "furnace.configure"
  ],
  [
    "مدل محاسبه",
    "POST revisions/model",
    "source, effective, notes?, productId, furnaceId, status, algorithm, chargePool?, correctionPool?, approvalRoles?, notificationRoles?, charge, correction, rules, deviation",
    "model.approve"
  ],
  [
    "تعریف قاعده",
    "POST revisions/rule",
    "source, effective, notes?, productId, code, name, type, parameters, active",
    "model.approve"
  ],
  [
    "تصمیم کنترل کیفیت",
    "POST revisions/qc",
    "source, effective, notes?, batchId, sample, certificate, approved, conditionalMax?, documents?",
    "batch.approve"
  ],
  [
    "شروع سفر",
    "POST trips",
    "furnaceId, code, capacity, ramming?, state, notes?",
    "trip.manage"
  ],
  [
    "پایان سفر",
    "POST trips/close",
    "tripId",
    "trip.manage"
  ],
  [
    "ایجاد ذوب",
    "POST melts",
    "tripId, productId, expected, shift, order?, notes?",
    "melt.create"
  ],
  [
    "تغییر وضعیت",
    "POST melts/:id/transition",
    "status, reason",
    "melt.manage"
  ],
  [
    "محاسبه",
    "POST melts/:id/calculation",
    "kind, analysisId?",
    "melt.calculate"
  ],
  [
    "دستور جایگزین",
    "POST melts/:id/override",
    "instructionId, reason, document, alternative",
    "production.override"
  ],
  [
    "تصمیم درباره دستور",
    "POST melts/:id/decision",
    "instructionId, action, reason",
    "instruction.manage"
  ],
  [
    "ثبت مصرف واقعی",
    "POST melts/:id/execute",
    "instructionId, actual, reason",
    "inventory.consume"
  ],
  [
    "ثبت وزن",
    "POST melts/:id/weight",
    "reading, kg, measured, deviceId?, kind",
    "weight.record"
  ],
  [
    "دریافت آنالیز دستگاه",
    "POST melts/:id/analysis",
    "sample, stage, sampled, measured, definitive, notes?, values, deviceId",
    "device.ingest"
  ],
  [
    "تأیید Excel",
    "POST melts/:id/confirm",
    "sample, stage, sampled, measured, definitive, notes?, previewId",
    "analysis.import"
  ],
  [
    "پیش‌نمایش Excel",
    "POST melts/:id/preview",
    "file, sheet?, symbolHeader?, valueHeader?",
    "analysis.import"
  ],
  [
    "پرونده ذوب",
    "GET melts/:id",
    "UUID",
    "report.read"
  ],
  [
    "فهرست و گزارش",
    "GET :resource",
    "page?, limit?, sort?",
    "report.read"
  ],
  [
    "نمونه آزمایشگاه بچ",
    "POST batches/sample",
    "sample, stage, sampled, measured, definitive, notes?, batchId, certificate, values",
    "batch.approve"
  ],
  [
    "ویرایش محصول",
    "POST products/amend",
    "productId, name, active, notes?",
    "product.manage"
  ],
  [
    "بازرسی سفر",
    "POST trips/inspection",
    "tripId, capacity, wear, reason",
    "furnace.configure"
  ],
  [
    "ثبت رسیدگی به هشدار",
    "POST melts/:id/resolve",
    "alertId, reason",
    "production.approve"
  ],
  [
    "تأیید دریافت اعلان",
    "POST melts/:id/acknowledge",
    "notificationId",
    "report.read"
  ],
  [
    "پذیرش هدف جدید",
    "POST melts/:id/rebase",
    "reason",
    "product.approve"
  ]
];
const glossary={
 gradeId:'شناسه گرید پایه از فهرست گریدها', productId:'شناسه محصول از فهرست محصولات',tripId:'شناسه سفر باز کوره از پاسخ شروع سفر',furnaceId:'شناسه کوره فعال از فهرست کوره‌ها',materialId:'شناسه ماده اولیه از فهرست مواد',batchId:'شناسه محموله از پاسخ ثبت بچ',instructionId:'شناسه رویداد INSTRUCTION در پرونده ذوب',analysisId:'برای اصلاح، شناسه آخرین آنالیز قطعی پس از اجرا را بفرستید',previewId:'شناسه رویداد PREVIEW از پاسخ بارگذاری فایل',deviceId:'شناسه تجهیز مرتبط با کوره. برای وزن دستی حذف کنید و برای وزن دستگاه حتماً بفرستید',alertId:'شناسه هشدار باز همین ذوب',notificationId:'شناسه اعلان دریافتی این نقش',
 name:'نامی که برای این مورد نمایش داده می‌شود',permissions:'مجوزهای این نقش را در یک آرایه بفرستید',username:'نام کاربری یکتا. ارسال دوباره آن توکن قبلی را باطل می‌کند',displayName:'نام نمایشی کاربر',role:'نام دقیق نقش اصلی ثبت‌شده',active:'برای فعال کردن مقدار true و برای غیرفعال کردن false بفرستید',additionalRoles:'نام نقش‌های دیگر کاربر',expiresAt:'زمان پایان اعتبار توکن با منطقه زمانی',code:'کد شناسایی این رکورد',description:'شرح محصول',notes:'یادداشت تکمیلی',serial:'شماره سریال یکتای تجهیز',model:'مدل دستگاه یا کوره',manufacturer:'نام سازنده',protocol:'نام پروتکل ارتباطی تجهیز',station:'نام ایستگاه دستگاه',
 source:'نام یا شماره مرجع تأیید اطلاعات',effective:'زمان آغاز اعتبار این نسخه',edition:'ویرایش استاندارد مرجع',limits:'به ازای هر نماد حداقل یکی از min، max یا target را به درصد بنویسید',allowed:'آیا استفاده از این ماده مجاز است؟',variable:'آیا ترکیب ماده بین محموله‌ها تغییر می‌کند؟',min:'کمترین مقدار مجاز ماده در هر ردیف، به کیلوگرم',max:'بیشترین مقدار مجاز ماده در هر ردیف، به کیلوگرم',daily:'سقف روزانه مصرف ماده، به کیلوگرم',perMelt:'سقف مصرف ماده در یک ذوب، به کیلوگرم',furnaces:'شناسه کوره‌های مجاز برای این ماده',products:'شناسه محصولات مجاز برای این ماده',warning:'هشداری که کنار ماده نمایش داده می‌شود',composition:'حدود مجاز ترکیب ماده به تفکیک نماد عنصر',operational:'آیا کوره آماده بهره‌برداری است؟',requireOrder:'آیا شماره سفارش تولید هنگام ساخت ذوب اجباری است؟',scale:'شناسه دستگاه توزین را بفرستید. برای کوره بدون لودسل مقدار null الزامی است',spectrometer:'شناسه کوانتومتر ثبت‌شده برای همین کوره',power:'توان کوره همراه با واحد',specs:'مشخصات فنی با کلید و مقدار متنی',type:'نوع کوره',
 status:'وضعیت بعدی ذوب. برای هر مرحله فقط انتقال مجاز را بفرستید',algorithm:'نام ثابت روش محاسبه را دقیقاً مثل نمونه وارد کنید',chargePool:'مواد مجاز برای ساخت ترکیب شارژ. هر عضو یک ردیف ماده است',correctionPool:'مواد مجاز برای ساخت ترکیب اصلاح',approvalRoles:'نام نقش‌های تأییدکننده به ترتیب مراحل',notificationRoles:'حداقل دو نقش برای دریافت اعلان تغییر دستور',charge:'فهرست ترکیب‌های شارژ. هر ترکیب آرایه‌ای از ردیف‌های ماده است',correction:'فهرست ترکیب‌های اصلاح با همان ساختار شارژ',rules:'کد قواعد فعال محصول. اگر قاعده‌ای ندارید آرایه خالی بفرستید',deviation:'برای توقف از BLOCKING و برای اطلاع از INFORMATIONAL استفاده کنید',parameters:'کلید هر ضریب نماد عنصر است. حد پایین یا بالا را مشخص کنید. برای نسبت، denominator نیز لازم است',
 sample:'کد نمونه آزمایشگاه. در همان ذوب یا محموله تکراری نباشد',certificate:'شماره گواهی آزمایشگاه',approved:'نتیجه تأیید کنترل کیفیت',conditionalMax:'برای بچ مشروط، سقف مجاز مصرف به کیلوگرم',documents:'شماره یا مرجع مدارک پشتیبان',capacity:'ظرفیت مؤثر به کیلوگرم، حداکثر برابر ظرفیت اسمی کوره',ramming:'زمان خاک‌کوبی کوره',state:'وضعیت فنی در ابتدای سفر',expected:'وزن مورد انتظار مذاب به کیلوگرم',shift:'نام یا کد شیفت کاری',order:'شماره سفارش تولید. اگر کوره آن را الزامی کرده باشد باید ارسال شود',reason:'علت اقدام برای ثبت در پرونده',document:'مرجع دستور مقام مجاز',alternative:'شماره گزینه جایگزین از صفر تا ۹۹۹',action:'یکی از APPROVE، REJECT، ISSUE یا CANCEL',actual:'کلید هر ردیف شناسه بچ و مقدار آن وزن واقعی مصرف‌شده به کیلوگرم است',reading:'کد یکتای قرائت وزن در این ذوب',kg:'وزن به کیلوگرم به شکل رشته مثبت با حداکثر سه رقم اعشار',measured:'زمان اندازه‌گیری با منطقه زمانی',stage:'نام مرحله نمونه‌برداری',sampled:'زمان برداشت نمونه، حداکثر برابر زمان اندازه‌گیری',definitive:'برای نتیجه قطعی true و برای نتیجه تقریبی false بفرستید',values:'درصد اندازه‌گیری‌شده برای هر نماد فعال. مجموع نباید از ۱۰۰ بیشتر شود',file:'فایل واقعی XLSX تا یک مگابایت',sheet:'نام کاربرگ. اگر حذف شود کاربرگ اول خوانده می‌شود',symbolHeader:'نام ستون نماد عنصر',valueHeader:'نام ستون درصد عنصر',wear:'شرح وضعیت فرسایش جداره',page:'شماره صفحه از یک',limit:'تعداد ردیف در صفحه، حداکثر ۱۰۰',sort:'ترتیب صعودی asc یا نزولی desc',
 productFilter:'شناسه محصول',from:'ابتدای بازه زمانی',to:'انتهای بازه زمانی',targetId:'شناسه نسخه هدف',meltId:'شناسه ذوب برای فیلتر رویدادها'
};
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const time='2026-01-01T08:00:00Z';
const line={materialId:uuid(4),kg:'1',loss:'0',recovery:{X:'1'}};
const examples={
 name:'نمونه آزمایشی',permissions:['report.read'],username:'reader01',displayName:'کاربر گزارش',role:'reader',active:true,additionalRoles:['reviewer'],expiresAt:'2030-01-01T00:00:00Z',code:'TEST-01',description:'محصول آزمایشی',notes:'آزمون ثبت',serial:'DEV-01',manufacturer:'سازنده',model:'TEST',protocol:'HTTP',station:'A',source:'QC-01',effective:time,edition:'A',limits:{X:{min:'1',max:'2'}},allowed:true,variable:false,min:'1',max:'2',daily:'5',perMelt:'2',furnaces:[uuid(2)],products:[uuid(3)],warning:'مجوز را بررسی کنید',composition:{X:{max:'2'}},operational:true,requireOrder:false,scale:null,spectrometer:uuid(5),power:'مقدار و واحد',specs:{station:'A'},type:'القایی',
 status:'READY',algorithm:'NET_MASS_AND_ABSOLUTE_ELEMENT_RECOVERY',chargePool:[line],correctionPool:[line],approvalRoles:['reviewer'],notificationRoles:['manager','qc'],charge:[[line]],correction:[],rules:[],deviation:'BLOCKING',parameters:{X:'1',max:'2'},sample:'S-01',certificate:'QC-01',approved:true,conditionalMax:'1',documents:['QC-01'],capacity:'10',ramming:time,state:'آماده',expected:'1',shift:'صبح',order:'PO-01',reason:'بررسی انجام شد',document:'REF-01',alternative:1,action:'APPROVE',actual:{[uuid(6)]:'1'},reading:'W-01',kg:'1',measured:time,stage:'پس از شارژ',sampled:time,definitive:true,values:{X:'1'},file:'sample.xlsx',sheet:'Sheet1',symbolHeader:'symbol',valueHeader:'value',wear:'بازرسی انجام شد',page:1,limit:20,sort:'desc',from:time,to:time};
const special={
 'devices':{kind:['SPECTROMETER','برای کوانتومتر SPECTROMETER و برای ترازو SCALE']},
 'revisions/model':{status:['INITIAL_DATA','وضعیت اعتبار مدل. فقط APPROVED برای محاسبه فعال است']},
 'revisions/rule':{type:['LINEAR','برای جمع وزنی LINEAR و برای نسبت RATIO']},
 'melts/:id/calculation':{kind:['CHARGE','برای شارژ CHARGE و برای اصلاح CORRECTION همراه analysisId']},
 'melts/:id/weight':{kind:['ACTUAL','وزن واقعی ACTUAL، تخمینی ESTIMATED یا نهایی FINAL']},
 ':resource':{kind:['ALERT','نوع رویداد یا نسخه'],status:['DRAFT','وضعیت مورد جست‌وجو']}
};
const code=v=>'<code dir="ltr">'+KD.esc(v)+'</code>';
const ids=['gradeId','furnaceId','productId','materialId','deviceId','batchId','tripId','instructionId','analysisId','previewId','alertId','notificationId','targetId','meltId'];
function render(index){
 const [title,route,keys,permission]=routes[index];
 const [method,path]=route.split(' ');
 const get=method==='GET',upload=path.endsWith('/preview');
 const fields=keys==='UUID'?[]:keys.split(', ');
 if(path===':resource')fields.push('status?','productId?','furnaceId?','tripId?','gradeId?','targetId?','meltId?','kind?','from?','to?');
 const payload={};
 const rows=fields.map(raw=>{
 const optional=raw.endsWith('?'),key=raw.replace('?','');
 const override=special[path]?.[key];
 const value=override?override[0]:ids.includes(key)?uuid(ids.indexOf(key)+1):examples[key];
 if(value===undefined||!(override||glossary[key]))throw Error(route+' '+key);
 if(!optional)payload[key]=value;
 const type=key==='file'?'فایل':ids.includes(key)?'UUID':value===null?'UUID یا null':Array.isArray(value)?'آرایه':({object:'شیء',string:'رشته',boolean:'منطقی',number:'عدد'})[typeof value];
 return {name:key,type,status:optional?'اختیاری':'اجباری',notes:(override?override[1]:glossary[key])+'<div class="value-line">مثال '+code(JSON.stringify(value))+'</div>'}
 });
 const full='/api/operations/'+path;
 let hint=path.includes(':id')?'<p>در مسیر، '+code(':id')+' را با شناسه ذوب جایگزین کنید. این شناسه از '+code('data.id')+' در پاسخ ایجاد ذوب می‌آید.</p>':'';
 if(get)hint+='<p>این درخواست بدنه ندارد. '+(path===':resource'?'نام گزارش را به جای '+code(':resource')+' بگذارید. فقط فیلترهای مرتبط با همان گزارش را در نشانی بفرستید.':'پاسخ شامل مشخصات ذوب و رویدادهای مرتب آن است.')+'</p>';
 if(upload)hint+='<p>فایل را در فرم '+code('multipart/form-data')+' ارسال کنید. پس از بازبینی نتیجه، شناسه پاسخ را در مرحله تأیید به عنوان '+code('previewId')+' بفرستید.</p>';
 if(path==='revisions/model')hint+='<p>هر ردیف ماده شامل شناسه ماده، وزن به کیلوگرم، کسر افت و کسر بازیابی هر عنصر است. در صورت تعریف گام وزنی، '+code('increments.step')+' اندازه گام و '+code('increments.ceiling')+' سقف جست‌وجوست.</p>';
 const sample=get?KD.codeBlock({lang:'http',code:'GET '+(path===':resource'?'/api/operations/melts?page=1&limit=20':full.replace(':id',uuid(14)))}):upload?KD.codeBlock({lang:'text',label:'فیلدهای فرم',code:'file = sample.xlsx\nsymbolHeader = symbol\nvalueHeader = value'}):KD.codeBlock({label:'نمونه بدنه با فیلدهای اجباری',code:payload});
 const correction=path==='melts/:id/calculation'?KD.codeBlock({label:'نمونه درخواست اصلاح',code:{kind:'CORRECTION',analysisId:uuid(9)}}):'';
 return '<details class="request-guide" '+(path==='melts'?'open':'')+'><summary>'+title+'<span dir="ltr">'+method+' '+full+'</span></summary><div class="request-content"><p>مجوز پایه '+code(permission)+'</p>'+hint+(rows.length?KD.fieldsTable(rows):'')+sample+correction+'</div></details>'
}
const groups=[
 ['شروع و اجرای ذوب',[13,14,15,17,18,16,19,20,21,22,23,30]],
 ['مواد، محصول و کوره',[2,26,25,3,11,27,12]],
 ['تنظیمات و کنترل کیفیت',[4,5,6,7,8,9,10]],
 ['کاربران، گزارش‌ها و پیگیری',[0,1,24,28,29]]
];
const reference=groups.map(([title,items])=>'<h3>'+title+'</h3>'+items.map(render).join('')).join('');

KD.page({
  id: 'operations',
  title: 'عملیات ذوب و دسترسی',
  eyebrow: 'راهنمای پیاده‌سازی',
  group: 'راهنمای پیاده‌سازی',
  summary: 'راهنمای ۳۱ عملیات از ایجاد نقش و تعریف هدف محصول تا صدور دستور، تأیید نمونه، مصرف مواد و بستن پرونده.',
  html: `
    <h2 id="access">دسترسی و قرارداد داده</h2>
    <p>پیشوند پیش‌فرض <code dir="ltr">/api/operations/</code> است. در همه درخواست‌های کسب‌وکار، حتی نمونه‌های قدیمی، هدر <code dir="ltr">Authorization: Bearer &lt;token&gt;</code> بفرستید. کلید اولیه مدیر در محیط سرور می‌ماند. ثبت دوباره نام کاربری توکن قبلی را باطل می‌کند. توکن تازه فقط در پاسخ همان درخواست برمی‌گردد.</p>
    <p>خواندن داده‌های پایه به <code>catalog.read</code>، تغییر آن‌ها به <code>catalog.manage</code>، ثبت گردش انبار به <code>inventory.manage</code> و تعیین وضعیت بچ علاوه بر مجوز تغییر به <code>batch.approve</code> نیاز دارد.</p>
    <p>در مسیرهای جدید وزن کیلوگرم را به شکل رشته اعشاری با حداکثر سه رقم اعشار بفرستید. درصدها رشته بین صفر و صد، افت و بازیابی کسر بین صفر و یک، نمادها حروف بزرگ انگلیسی و زمان‌ها ISO 8601 با منطقه زمانی هستند. کلیدهای پاسخ دیتابیس مانند <code>trip_id</code> را با ورودی <code>tripId</code> اشتباه نگیرید.</p>
    <h2 id="routes">راهنمای ورودی هر درخواست</h2>
    <p>روی نام عملیات بزنید تا فیلدها و نمونه درخواست را ببینید. برای ساخت ذوب، ابتدا شناسه سفر باز و محصول را از فهرست‌های مربوط بگیرید. وزن مورد انتظار را به کیلوگرم و داخل گیومه بنویسید.</p>
    <p><strong>نمونه‌ها فقط برای شناخت قالب داده‌اند.</strong> شناسه‌ها، زمان‌ها و مقادیر آزمایشی عنصر X را با داده‌های معتبر خودتان عوض کنید. اعداد نمونه برای استفاده در تولید نیستند.</p>
    ${reference}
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
    <h2 id="refresh">بازمحاسبه و تأیید</h2>
    <p>سرور در اجرای عادی هر پنج ثانیه محاسبات باز و مسدود را بررسی می‌کند. این فاصله تضمین زمان پاسخ نیست. با نامعتبر شدن دستور، رزرو آزاد می‌شود و نسخه قبلی در تاریخچه می‌ماند. وضعیت تازه را از پرونده بخوانید. دستور جایگزین باید دوباره تأیید و صادر شود. تغییر مقدار مصرف در اجرا هم با رویداد ACTUAL_BALANCE ثبت می‌شود.</p>
    <p>پیش از اجرای شارژ، نسخه تازه هدف در بازمحاسبه پذیرفته می‌شود. پس از اجرا، برای پذیرش هدف جدید باید دستور باز را لغو کنید، با rebase علت را ثبت کنید و نمونه تازه بگیرید. اگر هدف قبلی مبنای تولید بوده، سوابق آن را در timeline ببینید.</p>
    <p>در مدل، chargePool و correctionPool آرایه‌هایی از ردیف‌های مجاز به همان شکل یک recipe هستند. ابتدا گزینه‌های صریح سپس زیرمجموعه‌های مخزن به ترتیب تعداد مواد بررسی می‌شوند. سقف هر یک از تعداد الگوها، حالت‌های وزنی و آزمون‌های بچ ۱۰۰۰ است. SEARCH_LIMIT یعنی جست‌وجو کامل نشده است. هر ردیف از یک بچ تأمین می‌شود.</p>
    <p>برای ردیابی جداگانه، provenance را با کلید loss و نمادهای recovery بفرستید. هر مقدار شامل source، version و status است. در صورت ارسال فقط وضعیت APPROVED برای همه آن‌ها پذیرفته می‌شود. اگر این بخش ارسال نشود، تأیید در سطح مدل اعمال می‌شود.</p>
    <p>در revisions/rule نوع LINEAR جمع وزنی مقادیر عناصر و RATIO همان جمع تقسیم بر عنصر denominator است. parameters شامل ضرایب رشته‌ای با کلید نماد عنصر و حداقل یکی از min یا max است. کدهای قواعد را در rules مدل قرار دهید. تمام عناصر مورد استفاده باید در هدف محصول تعریف شده باشند. هیچ فرمول تخصصی پیش‌فرضی وجود ندارد.</p>
    <p>در مدل، approvalRoles ترتیب نقش‌های تأییدکننده را تعیین می‌کند. هر تأییدکننده باید حسابی مستقل از صادرکننده دستور و مراحل قبلی داشته باشد. تا آخرین مرحله، پاسخ SIGNOFF است. notificationRoles برای اعلان جایگزینی به کار می‌رود. پیش‌فرض نقش‌های SENIOR_MANAGER و QUALITY_CONTROL_MANAGER است. نقش گیرنده باید report.read داشته باشد. اعلان درون سامانه است.</p>
    <p>برای کاربران، additionalRoles آرایه نقش‌های تکمیلی و expiresAt زمان اختیاری انقضاست. در ثبت مجدد، نقش‌ها و انقضا را دوباره ارسال کنید. دسترسی report.technical علاوه بر report.read برای جزئیات فنی پرونده و فهرست‌های quality، revisions، predictions، samples و calibration لازم است.</p>
    <p>در revisions/equipment با requireOrder می‌توان ثبت شناسه سفارش را الزامی کرد. در batches/sample مقادیر آزمایشگاه تا چهار رقم اعشار پذیرفته می‌شود. نمونه قطعی جای تأیید QC را نمی‌گیرد. برای بچ دارای سیاست ماده یا سابقه QC مؤثر، OUT دستی مجاز نیست. ADJUSTMENT برای اصلاح دفتر انبار باقی مانده است.</p>
    <p>گزارش inspections تاریخچه ظرفیت و فرسایش سفر است. predictions اختلاف آنالیز با پیش‌بینی مصرف واقعی را نشان می‌دهد. calibration تعداد نمونه‌های قطعی، میانگین اختلاف و میانگین قدر مطلق خطا را به تفکیک عنصر، محصول، کوره و نسخه مدل می‌دهد. برای melts و compliance فیلترهای gradeId، targetId، furnaceId، productId، tripId، from و to در دسترس‌اند. در compliance تاریخ، زمان ایجاد ذوب است.</p>
    <h2 id="reports">گزارش و پیگیری</h2>
    <p>پرونده شامل melt و timeline به ترتیب seq است. پس از خطای ۴۰۹، وضعیت فعلی را بخوانید. برای محاسبه مجدد، ابتدا دستور باز را لغو کنید. برای تغییر هدف، گردش پذیرش نسخه تازه را دنبال کنید.</p>
    <p>به جای :resource یکی از مقادیر زیر را بگذارید. نتیجه شامل items و meta است. page از ۱ شروع می‌شود، limit حداکثر ۱۰۰ و sort برابر asc یا desc است. فقط فیلترهایی را بفرستید که ستون متناظر در گزارش دارند.</p>
    <ul><li>products، trips، devices و revisions برای مشخصات و نسخه‌ها</li>
    <li>melts با فیلترهای status، productId، furnaceId، tripId، from و to</li>
    <li>availability برای مانده پس از کسر رزرو، pendingQc برای محموله‌های منتظر تأیید و consumption برای اختلاف مصرف واقعی و برنامه با فیلتر meltId</li>
    <li>quality برای وضعیت هر ذوب و compliance برای درصد انطباق ذوب‌های تکمیل و آرشیوشده به تفکیک محصول و کوره. مخرج درصد فقط موارد قابل ارزیابی است.</li>
    <li>alerts و notifications برای رویدادها، users و roles و audit با مجوز اضافی access.manage</li></ul>
    <p><a href="#/alignment">محدودیت‌های شناخته‌شده در مقایسه با سند ذوب‌یار</a></p>
  `,
});

})();
