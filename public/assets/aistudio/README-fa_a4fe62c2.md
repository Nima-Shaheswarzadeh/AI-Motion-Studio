# AI Motion Studio · 2.0 beta 1

**یک ایده، یک پروژهٔ قابل ویرایش.** برای دیدن نتیجه، ویدیوی Motion-Studio.mp4 را باز کن. برای تغییر همان نمونه، showcase.json را ویرایش کن. بخش سه‌بعدی این نمونه از assembly.mp4 خوانده می‌شود و بدون Blender هم رندر می‌شود.

## شروع در ویندوز
پوشه را در یک مسیر قابل نوشتن باز کن. Python 3.11 یا 3.12 و نسخه‌ای از FFmpeg با FFprobe و انکودرهای لازم را در PATH داشته باش. در ترمینال همان پوشه اجرا کن.

    py -3.12 -m venv .venv
    .venv\Scripts\python.exe -m pip install -r requirements.txt
    .venv\Scripts\python.exe doctor.py
    .venv\Scripts\python.exe studio.py showcase.json build\demo.mp4 --preview

در دستورهای بعدی منظور از python همان مفسر محیط مجازی است. در لینوکس با python3 -m venv .venv و سپس source .venv/bin/activate محیط را فعال کن. برای نصب وابستگی‌های اختیاری از فایل optional.txt استفاده کن. اجرای عادی پس از نصب وابستگی‌ها آفلاین است.

    python -m pip install -r optional.txt
    python -m pip check
    python gui.py showcase.json

در رابط دسکتاپ یک صحنه انتخاب کن. وسط صفحه JSON همان صحنه را تغییر بده. برای مثال y را از 0.62 به 0.55 تغییر بده تا نوشته بالاتر برود. پیش‌نمایش یک MP4 می‌سازد و یک فریم آن را در سمت راست نشان می‌دهد. دکمهٔ رندر کل ویدیو را ذخیره می‌کند. مسیر پایین پنجره است. پیش از بازنویسی JSON، نسخهٔ قبلی در .history ذخیره می‌شود. بازیابی با باز کردن فایل .autosave.json یا نسخهٔ تاریخی است. بعد از بازیابی فایل تاریخی را کنار مدیاهای اصلی کپی کن تا مسیرهای نسبی درست بمانند.

## اولین پروژه

    python director.py list
    python director.py new "مهندسی در حرکت" my.json --style auto --accent "#77FFE2"
    python core.py my.json
    python studio.py my.json build/shot.mp4 --scene 2 --preview
    python studio.py my.json build/final.mp4 --fps 30 --size 1080x1920

auto نام قالب خودرویی است. برای تشخیص بر پایهٔ واژه‌ها گزینهٔ style را حذف کن. مولد محلی متن را قسمت‌بندی می‌کند و پیش‌نویس ساده می‌سازد. برای سناریوی خلاقانه از دستیار میزبان یا اتصال مدل در API.md استفاده کن. برای یک نمونهٔ مرحله‌به‌مرحله، متن زیر را همراه پوشه به دستیار دارای اجرای پایتون بده.

> طبق SKILL.md برای یک تیزر ۱۲ ثانیه‌ای فارسی از ایدهٔ «معرفی چراغ مطالعه» دو شروع متفاوت بنویس. ادعای فنی نساز. ابتدا یک استوری‌بورد و پیش‌نمایش کم‌حجم بده. بعد از تأیید من خروجی عمودی همراه JSON و کاور را بساز.

## نمونه‌های اجرایی

| فایل | کاربرد |
|---|---|
| demo.json | حرکت، تایپ، کی‌فریم و متن فارسی |
| pulse.json | طیف موسیقی، ذرات و HUD |
| dialogue.json | دو گوینده، موسیقی و زیرنویس با espeakng-loader |
| mechanical.json | رندر تازه با Blender 4.3 در PATH و Cycles روی CPU |
| showcase.json | نمونهٔ نهایی با بخش سه‌بعدی آماده |
| queue.json | سه خروجی آزمایشی، شامل گفتار اختیاری |
| project.example.json و project.template.json | پروژه‌های اصلی با engine.py |

    python engine.py project.example.json --check
    python engine.py project.example.json --stills
    python studio.py dialogue.json build/fa-en.mp4
    python studio.py mechanical.json build/parts.mp4
    python studio.py queue.json --queue

برای P2000 با ۴ گیگابایت حافظه، ابتدا با پیش‌نمایش یک سکانس شروع کن. تنظیم پیش‌فرض سه رشته برای انکودر و Blender، اجرای ترتیبی و پردازندهٔ مرکزی است. انتخاب nvenc فقط انکود MP4 را تغییر می‌دهد. رندر سه‌بعدی و هوش مصنوعی روی کارت کاربر آزمایش نشده‌اند. هنگام کمبود فضا فایل‌های موقت .motion-cache را پس از توقف رندر می‌توان کنار گذاشت. اولین رندر بعدی دوباره ساخته می‌شود.

## آزمون و عیب‌یابی

    python tests.py
    python gui_test.py
    python extra_tests.py

دومی به Qt و سومی به espeakng-loader نیاز دارد. تست‌های خودکار به سرویس پولی وصل نمی‌شوند. اگر فارسی درست نبود خروجی RTL ابزار doctor را کنترل کن. خطای Missing or outside project یعنی مدیا باید داخل پوشهٔ پروژه یا زیرپوشهٔ آن باشد. برای هر خروجی یک نام پایهٔ متفاوت بده تا گزارش و کاور قبلی جایگزین نشوند. فایل motion-error.log آخرین خطای CLI را نگه می‌دارد. مسیر پروژه و متن خطا را قبل از اشتراک‌گذاری بررسی کن.

مستندات فیلدها و اتصال مدل‌ها در API.md، مرزبندی امکانات و نقشهٔ راه در STATUS-fa.md و تغییرات مراحل در BUILD.md است. فایل‌های legacy برای مراجعه به دستورهای نسخهٔ اولیه نگه داشته شده‌اند. دستور فعال SKILL.md در ریشه است.
