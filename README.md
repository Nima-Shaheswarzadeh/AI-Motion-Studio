<div align="center" dir="rtl">

# 🎬 AI Motion Studio

### از ایده تا پروژهٔ موشن‌گرافیکِ قابل ویرایش

استودیوی وب برای ساخت و ویرایش ویدیوهای فارسی، عربی و انگلیسی با تایپوگرافی کینتیک، صحنهٔ سه‌بعدی، صدا و ابزارهای هوش مصنوعی.

<p>
  <img src="https://img.shields.io/badge/نسخه-3.0-8B5CF6?style=for-the-badge" alt="نسخه ۳.۰">
  <img src="https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/Three.js-3D-111111?style=for-the-badge&logo=three.js&logoColor=white" alt="Three.js">
  <img src="https://img.shields.io/badge/زبان-فارسی%20·%20عربی%20·%20English-14B8A6?style=for-the-badge" alt="فارسی، عربی و انگلیسی">
</p>

<p>
  <a href="#شروع-سریع"><strong>🚀 راه‌اندازی</strong></a>
  ·
  <a href="#امکانات"><strong>✨ امکانات</strong></a>
  ·
  <a href="#خروجی-گرفتن"><strong>📦 خروجی‌ها</strong></a>
</p>

</div>

---

## معرفی

**AI Motion Studio** یک استودیوی موشن‌گرافیک تحت وب است. پروژه را با قالب آماده شروع کن، سکانس‌ها و لایه‌ها را ویرایش کن، نتیجه را در پیش‌نمایش دوبعدی یا صحنهٔ سه‌بعدی ببین و فایل‌های موردنیازت را خروجی بگیر.

رابط از فارسی و عربی راست‌به‌چپ و انگلیسی چپ‌به‌راست پشتیبانی می‌کند. ابزارهای طراحی، صدا، قالب‌ها و خروجی‌های محلی بدون کلید هوش مصنوعی هم در دسترس‌اند.

## امکانات

| بخش | امکانات |
|---|---|
| 🎞️ تدوین دوبعدی | کامپوزیتور چندلایه، تایم‌لاین، کی‌فریم، ۱۸ ترنزیشن، HUD، ذرات و جلوه‌هایی مثل نور حجمی و رد نور |
| 🔤 تایپوگرافی | سبک‌های کلمه‌ای، تایپ‌شونده، نئون، سه‌بعدی، کینتیک، شیشه‌ای، فلزی و خردشونده |
| 🧊 صحنهٔ سه‌بعدی | پیش‌نمایش زندهٔ قطعات و اسمبلی انفجاری با Three.js و نورپردازی PBR |
| 🎚️ صدا | موتور Web Audio، افکت‌های صوتی، Ducking، تحلیل طیف و خروجی WAV |
| 🌐 زیرنویس | ترجمه و زیرنویس دوزبانه با خروجی SRT و VTT |
| 🤖 کارگردان هوش مصنوعی | ساخت پروژه از بریف، پیشنهاد A/B Hook، ویرایش سکانس، ترجمه و نقد پروژه؛ نیازمند `GEMINI_API_KEY` |
| 🎨 قالب و Style Memory | ۱۲ قالب آماده، ۴ پروژهٔ مرجع و نگه‌داری هماهنگی رنگ و ریتم |
| 🧰 بستهٔ Skill | ساخت و دریافت بستهٔ ZIP برای استفاده از مهارت کنار پروژه یا در ابزارهای هوش مصنوعی |

## شروع سریع

### پیش‌نیاز

- Node.js نسخهٔ ۲۰ یا بالاتر
- npm

### نصب و اجرا

<div dir="ltr" align="left">

```bash
git clone https://github.com/Nima-Shaheswarzadeh/AI-Motion-Studio.git
cd AI-Motion-Studio
npm install
```

</div>

برای فعال‌کردن قابلیت‌های هوش مصنوعی، فایل محیطی نمونه را کپی و کلید را فقط در سمت سرور وارد کن.

<div dir="ltr" align="left">

```powershell
Copy-Item .env.example .env
```

</div>

در فایل `.env` مقدار `GEMINI_API_KEY` را تنظیم کن. این مرحله اختیاری است. بدون کلید هم ابزارهای تدوین، پیش‌نمایش، قالب‌ها، صدا و خروجی فایل قابل استفاده‌اند.

<div dir="ltr" align="left">

```bash
npm run dev
```

</div>

سپس مرورگر را روی [http://localhost:3000](http://localhost:3000) باز کن.

### فرمان‌های پروژه

| فرمان | کاربرد |
|---|---|
| `npm run dev` | اجرای سرور توسعه و رابط کاربری |
| `npm run build` | ساخت خروجی رابط در پوشهٔ `dist/` |
| `npm run lint` | بررسی TypeScript |
| `npm run start` | اجرای سرور پروژه |

## خروجی گرفتن

- **ویدیو:** WebM همراه صدا
- **تصویر:** کاور و استوری‌بورد PNG
- **صدا و زیرنویس:** WAV، SRT و VTT
- **پروژه:** JSON قابل ویرایش
- **بستهٔ Skill:** فایل ZIP شامل مستندات و فایل‌های لازم برای استفادهٔ مجدد

فایل‌های رسانه در مرورگر پردازش می‌شوند. درخواست‌های هوش مصنوعی از سرور عبور می‌کنند تا کلید API در کد سمت کاربر قرار نگیرد.

## مسیرهای API

| روش | مسیر | کاربرد |
|---|---|---|
| `GET` | `/api/health` | بررسی وضعیت سرور |
| `POST` | `/api/ai/generate` | ساخت پروژه از بریف |
| `POST` | `/api/ai/ab-hooks` | ساخت نسخه‌های شروع A/B |
| `POST` | `/api/ai/team-step` | اجرای یک مرحله از کارگردان چندنقشی |
| `POST` | `/api/ai/patch-scene` | ویرایش یک سکانس |
| `POST` | `/api/ai/translate` | ترجمه و زیرنویس دوزبانه |
| `POST` | `/api/ai/critique` | دریافت نقد پروژه |

## ساختار اصلی پروژه

```text
.
├── server.ts
├── index.html
├── package.json
├── public/
└── src/
    ├── App.tsx
    ├── index.css
    ├── types/
    ├── data/
    ├── lib/
    │   ├── timeline.ts
    │   ├── audioEngine.ts
    │   ├── stage3d.ts
    │   ├── renderer2d.ts
    │   └── skillPack.ts
    └── components/
        ├── StudioCanvas.tsx
        ├── SceneInspector.tsx
        ├── AiDirectorView.tsx
        ├── TemplatesView.tsx
        ├── SkillPackView.tsx
        ├── ArchiveView.tsx
        └── ExportModal.tsx
```

## فناوری‌ها

React 19 · TypeScript · Vite · Express · Three.js · Tailwind CSS · Web Audio API · JSZip · Google Gemini

---

<div align="center" dir="rtl">

ساخته‌شده با 🎬 توسط **نیما شهسوارزاده**

[پروفایل GitHub](https://github.com/Nima-Shaheswarzadeh) · [گزارش مشکل یا پیشنهاد](https://github.com/Nima-Shaheswarzadeh/AI-Motion-Studio/issues)

</div>
