<div dir="rtl" align="right">

# AI Motion Studio · 3.0

**یک ایده، یک پروژهٔ قابل ویرایش.**

[![TypeScript](https://img.shields.io/badge/TypeScript-React%2019-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Three.js](https://img.shields.io/badge/3D-Three.js%20PBR-000000?style=flat-square&logo=three.js&logoColor=white)](https://threejs.org/)
[![Express](https://img.shields.io/badge/Server-Express-111827?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/UI-Tailwind%20v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

نسخهٔ وب و بازسازی‌شدهٔ **AI Motion Studio**؛ یک استودیوی موشن‌گرافیک برای ساخت و ویرایش ویدیوهای فارسی (RTL)، عربی (RTL) و انگلیسی (LTR) با تایپوگرافی کینتیک، صحنهٔ سه‌بعدی زنده، میکسر صدا، زیرنویس خودکار و کارگردان هوش مصنوعی چندنقشی. خروجی هر پروژه هم به‌صورت ویدیو/تصویر/زیرنویس در دسترس است و هم به‌عنوان **بستهٔ بازسازی‌شدهٔ اسکیل (ZIP)** دانلود می‌شود.

---

## قابلیت‌ها

| بخش | توضیح کوتاه | حالت اجرا |
|---|---|---|
| **استودیوی دوبعدی زنده** | کامپوزیتور چندلایه، تایم‌لاین، کی‌فریم، ۱۸ ترنزیشن، HUD، ذرات، `god_rays`، `light_trails`، `counter` و تایپوگرافی (`words`, `type`, `neon`, `extrude`, `kinetic`, `glass`, `metal`, `shatter`) | آفلاین |
| **استیج سه‌بعدی PBR** | رندر زندهٔ قطعات و اسمبلی منفجرشده با `Three.js` و نورپردازی سه‌نقطه‌ای، بدون نیاز به Blender برای پیش‌نمایش | آفلاین |
| **صدا و زیرنویس** | سنتز صوتی Web Audio (`pulse`, `hit`, `sweep`, `ui`, `ambient`)، Ducking خودکار، تحلیل طیف و خروجی `SRT` / `VTT` / `WAV` | آفلاین |
| **کارگردان هوش مصنوعی** | تولید پروژه از بریف، ساخت نسخه‌های متفاوت **A/B Hook**، اجرای ترتیبی تیم ۱۰نقشی، بازنویسی تک‌سکانس، ترجمهٔ دوزبانه و نقد پروژه | نیازمند `GEMINI_API_KEY` |
| **قالب‌ها و حافظه سبک** | ۱۲ قالب آماده، ۴ پروژهٔ مرجع، آرشیو نمونه‌های اولیه و بخش **Style Memory** برای هماهنگی پالت و ریتم | آفلاین |
| **بسته اسکیل 3.0** | ساخت و دانلود ZIP شامل `SKILL.md`، `API.md`، `ARCHITECTURE.md`، `README-fa.md`، `settings.json`، `render_intelligence.py`، `style_memory.py` و `project.json` فعلی | آفلاین |

---

## شروع سریع

پیش‌نیاز: **Node.js 20+**

<div dir="ltr" align="left">

```bash
npm install
cp .env.example .env
# در فایل .env مقدار GEMINI_API_KEY را وارد کن (اختیاری؛ فقط برای کارگردان هوش مصنوعی)
npm run dev
```

</div>

سپس آدرس `http://localhost:3000` را در مرورگر باز کن.  
بدون `GEMINI_API_KEY` هم تمام ابزارهای طراحی، پیش‌نمایش دوبعدی/سه‌بعدی، صدا، قالب‌ها، آرشیو و خروجی فایل کار می‌کنند.

### اسکریپت‌های پروژه

| دستور | کاربرد |
|---|---|
| `npm run dev` | اجرای سرور Express و رابط Vite روی پورت `3000` |
| `npm run build` | ساخت خروجی تولیدی داخل پوشه `dist/` |
| `npm run lint` | بررسی تایپ‌های TypeScript (`tsc --noEmit`) |
| `npm run start` | اجرای نسخه سرور با `node server.ts` |

---

## مسیرهای API سرور

تمام درخواست‌های هوش مصنوعی از سمت سرور در `server.ts` عبور می‌کنند تا کلید API هرگز در کلاینت قرار نگیرد:

<div dir="ltr" align="left">

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | بررسی وضعیت سرور |
| `POST` | `/api/ai/generate` | ساخت پروژه جدید از متن بریف |
| `POST` | `/api/ai/ab-hooks` | تولید نسخه‌های شروع متفاوت (A/B Hook) |
| `POST` | `/api/ai/team-step` | اجرای یک نقش از تیم ۱۰نقشی روی پروژه |
| `POST` | `/api/ai/patch-scene` | ویرایش هدفمند فقط یک سکانس |
| `POST` | `/api/ai/translate` | ترجمه طبیعی و زیرنویس دوزبانه |
| `POST` | `/api/ai/critique` | بررسی و نقد کیفی پروژه |

</div>

---

## ساختار پروژه

<div dir="ltr" align="left">

```text
.
├── server.ts                  # سرور Express و روت‌های امن /api/ai/*
├── index.html                 # ورودی HTML (RTL + فونت Vazirmatn)
├── metadata.json              # متادیتای اپلیکیشن
├── src/
│   ├── App.tsx                # پوسته اصلی استودیو و ناوبری
│   ├── index.css              # استایل‌های Tailwind v4 و تم تیره
│   ├── types/studio.ts        # تایپ‌های پروژه، سکانس، لایه و گزارش QC
│   ├── data/presets.ts        # پالت‌ها، نقش‌های AI، قالب‌ها و پروژه‌های مرجع
│   ├── lib/
│   │   ├── timeline.ts        # منحنی‌ها، تایم‌کد، SRT/VTT و QC
│   │   ├── audioEngine.ts     # موتور صوتی Web Audio و خروجی WAV
│   │   ├── stage3d.ts         # صحنه سه‌بعدی Three.js PBR
│   │   ├── renderer2d.ts      # کامپوزیتور دوبعدی و ترنزیشن‌ها
│   │   └── skillPack.ts       # تولید و دانلود بسته AI Motion Studio 3.0 Skill
│   └── components/
│       ├── StudioCanvas.tsx   # پیش‌نمایش زنده و ضبط WebM
│       ├── SceneInspector.tsx # تنظیمات سکانس، لایه‌ها، Style Memory و JSON
│       ├── AiDirectorView.tsx # رابط کارگردان هوش مصنوعی و A/B Hook
│       ├── TemplatesView.tsx  # گالری قالب‌ها و پروژه‌های مرجع
│       ├── SkillPackView.tsx  # مشاهده و دانلود بسته اسکیل 3.0
│       ├── ArchiveView.tsx    # آرشیو خروجی‌های نسخه اولیه
│       └── ExportModal.tsx    # پنجره خروجی‌ها و گزارش QC
└── public/assets/aistudio/    # فایل‌های مرجع و خروجی‌های آپلودشده نسخه اولیه
```

</div>

---

## خروجی‌ها و سازگاری

- **ویدیو و تصویر:** خروجی `WebM` همراه صدا، کاور `PNG` و استوری‌بورد `PNG` مستقیم از مرورگر.
- **صدا و زیرنویس:** خروجی `WAV`، `SRT` و `VTT`.
- **پروژه و اسکیل:** خروجی `JSON` قابل ویرایش و بسته کامل `ai-motion-studio-3.0-skill.zip` برای استفاده کنار نسخه لوکال پایتون یا دستیارهای هوش مصنوعی.
- **نکته صادقانه درباره امکانات:** کلیدهای سرویس هوش مصنوعی از متغیر محیطی خوانده می‌شوند و هیچ داده ساختگی به‌جای پاسخ واقعی API برگردانده نمی‌شود. فایل‌های مدیا نیز به‌صورت لوکال در مرورگر پردازش می‌شوند.

---

## سازنده

طراحی و توسعه توسط **نیما شهسوارزاده** · [GitHub](https://github.com/Nima-Shaheswarzadeh) · [Portfolio](https://nima-shaheswarzadeh.github.io)

</div>
