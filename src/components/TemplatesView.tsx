import React, { useState } from 'react';
import { Play, Layers } from 'lucide-react';
import {
  DIALOGUE_PROJECT,
  generateFromTemplate,
  LEGACY_ATHLETE_PROJECT,
  MECHANICAL_3D_PROJECT,
  PALETTES,
  SHOWCASE_PROJECT,
  TEMPLATES,
} from '../data/presets';
import { StudioProject, TemplateId } from '../types/studio';

interface TemplatesViewProps {
  onLoadProject: (project: StudioProject, label: string) => void;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  onLoadProject,
}) => {
  const [search, setSearch] = useState('');
  const [quickBrief, setQuickBrief] = useState('معرفی نسل جدید سیستم صوتی و مهندسی');
  const [variant, setVariant] = useState(0);

  const featured: Array<{ project: StudioProject; badge: string; desc: string }> = [
    {
      project: SHOWCASE_PROJECT,
      badge: 'Showcase · ۳ سکانس',
      desc: 'نسخه کامل و تعاملی شامل HUD، صحنه سه‌بعدی Three.js واقعی و ویژوالایزر FFT زنده.',
    },
    {
      project: MECHANICAL_3D_PROJECT,
      badge: 'Three.js PBR · سه‌بعدی',
      desc: 'مونتاژ انفجاری قطعات فلزی، مسی و شیشه‌ای با نورپردازی سه‌نقطه‌ای استودیو.',
    },
    {
      project: DIALOGUE_PROJECT,
      badge: 'Dialogue · دوزبانه',
      desc: 'دو گوینده فارسی و انگلیسی، ربات متحرک هماهنگ با گفتار، Ducking و زیرنویس SRT/VTT.',
    },
    {
      project: LEGACY_ATHLETE_PROJECT,
      badge: 'Legacy engine.py · ۹:۱۶',
      desc: 'سازگاری کامل با پروژه‌های اولیه (همراه حرفه‌ای ورزشکاران) با آیکون‌های برداری و تایم‌لاین کلاسیک.',
    },
  ];

  const filtered = TEMPLATES.filter((t) =>
    `${t.nameFa} ${t.categoryFa} ${t.descriptionFa} ${t.id}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const handleUseTemplate = (id: TemplateId, name: string) => {
    const p = generateFromTemplate(quickBrief, id, variant);
    setVariant((v) => v + 1);
    onLoadProject(p, `قالب: ${name}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-10">
      <section className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f2f4f8]">
            پروژه‌های مرجع آماده
          </h1>
          <p className="text-sm text-[#8e98ad] mt-1">
            تمام نمونه‌های اصلی آپلودشده (Showcase، مکانیک سه‌بعدی، گفتار دوزبانه و پروژه کلاسیک) مستقیماً در مرورگر اجرا می‌شوند.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {featured.map((item) => {
            const pal = PALETTES[item.project.style?.palette || item.project.palette || 'teal_obsidian'];
            return (
              <div
                key={item.project.title}
                className="p-5 rounded-xl bg-[#12151d] border border-[#232834] hover:border-[#39455d] transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-mono text-[#77ffe2]">
                      {item.badge}
                    </span>
                    <div className="flex gap-1">
                      <span
                        className="w-3 h-3 rounded-sm"
                        style={{ backgroundColor: pal.bg_top }}
                      />
                      <span
                        className="w-3 h-3 rounded-sm"
                        style={{ backgroundColor: pal.accent }}
                      />
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-[#f2f4f8]">
                    {item.project.title}
                  </h3>
                  <p className="text-xs text-[#9ba3b4] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onLoadProject(item.project, item.project.title || 'پروژه مرجع')
                  }
                  className="self-start px-4 py-2 rounded-md bg-[#16b8a6] text-[#051210] text-xs font-bold flex items-center gap-1.5 hover:bg-[#23cbb8]"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>باز کردن در استودیو</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#f2f4f8]">
              کتابخانه ۱۲ قالب آفلاین
            </h2>
            <p className="text-xs text-[#8e98ad] mt-1">
              یک جمله وارد کنید و هر قالب را فوراً با پالت، ترنزیشن و لایه اختصاصی بسازید.
            </p>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جست‌وجوی قالب..."
            className="sm:w-56 bg-[#12151d] border border-[#283042] rounded-md px-3 py-2 text-xs text-[#f2f4f8] placeholder:text-[#667085]"
          />
        </div>

        <input
          value={quickBrief}
          onChange={(e) => setQuickBrief(e.target.value)}
          placeholder="متن یا ایده کوتاه برای جایگزینی در قالب..."
          className="w-full bg-[#12151d] border border-[#283042] rounded-lg px-4 py-3 text-sm text-[#f2f4f8] focus:outline-none focus:border-[#16b8a6]"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((tpl) => {
            const pal = PALETTES[tpl.palette];
            return (
              <div
                key={tpl.id}
                className="p-4 rounded-xl bg-[#12151d] border border-[#232834] flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[#8d97ab]">
                    <span>
                      {tpl.categoryFa} · {String(tpl.format)} · {tpl.dur}s
                    </span>
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: pal.accent }}
                    />
                  </div>
                  <h3 className="text-sm font-bold text-[#f2f4f8]">
                    {tpl.nameFa}
                  </h3>
                  <p className="text-xs text-[#9ba3b4] leading-relaxed">
                    {tpl.descriptionFa}
                  </p>
                  <div className="text-[11px] font-mono text-[#707b92]" dir="ltr">
                    {tpl.kind} · {tpl.transition} · {tpl.fx.join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleUseTemplate(tpl.id, tpl.nameFa)}
                  className="w-full py-2 rounded-md bg-[#1a202e] border border-[#2a3347] hover:border-[#16b8a6] hover:text-[#77ffe2] text-xs font-medium text-[#e2e7f0] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>ساخت با این قالب</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
