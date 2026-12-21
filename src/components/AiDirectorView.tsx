import React, { useState } from 'react';
import {
  Sparkles,
  Users,
  SplitSquareHorizontal,
  Languages,
  ClipboardCheck,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { AI_ROLES } from '../data/presets';
import { AiRoleId, StudioProject } from '../types/studio';

interface AiDirectorViewProps {
  project: StudioProject;
  onApplyProject: (next: StudioProject, label: string) => void;
}

interface AbVariant {
  label: string;
  hookAngle: string;
  project: StudioProject;
}

interface CritiqueResult {
  summary: string;
  items: Array<{ scene: number; area: string; suggestion: string }>;
}

export const AiDirectorView: React.FC<AiDirectorViewProps> = ({
  project,
  onApplyProject,
}) => {
  const [brief, setBrief] = useState(
    'تیزر ۱۲ ثانیه‌ای فارسی برای معرفی یک چراغ مطالعه مدرن با نور گرم و طراحی مینیمال'
  );
  const [format, setFormat] = useState<'9:16' | '16:9' | '1:1' | '4:5'>('9:16');
  const [lang, setLang] = useState<'fa' | 'en' | 'ar'>('fa');
  const [sceneCount, setSceneCount] = useState(4);
  const [include3d, setInclude3d] = useState(true);

  const [selectedRoles, setSelectedRoles] = useState<AiRoleId[]>([
    'director',
    'animator',
    'sound',
    'editor',
    'inspector',
  ]);
  const [roleNotes, setRoleNotes] = useState<Record<string, string>>({});
  const [activeRole, setActiveRole] = useState<string>('');

  const [abVariants, setAbVariants] = useState<AbVariant[]>([]);
  const [critique, setCritique] = useState<CritiqueResult | null>(null);

  const [targetLang, setTargetLang] = useState('en');
  const [keepTerms, setKeepTerms] = useState('AI Motion Studio');
  const [dualSub, setDualSub] = useState(true);

  const [busy, setBusy] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const toggleRole = (id: AiRoleId) => {
    setSelectedRoles((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    );
  };

  const callApi = async <T,>(url: string, body: unknown): Promise<T> => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'خطا در ارتباط با سرور هوش مصنوعی');
    return data as T;
  };

  const handleGenerate = async () => {
    setError('');
    setStatusMsg('');
    setBusy('generate');
    try {
      const data = await callApi<{ project: StudioProject; note: string }>(
        '/api/ai/generate',
        { brief, format, lang, sceneCount, include3d }
      );
      onApplyProject(data.project, `تولید AI: ${brief.slice(0, 22)}`);
      setStatusMsg(data.note || 'پروژه جدید ساخته شد و در استودیو بارگذاری شد.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا');
    } finally {
      setBusy('');
    }
  };

  const handleAbHooks = async () => {
    setError('');
    setStatusMsg('');
    setBusy('ab');
    try {
      const data = await callApi<{ summary?: string; variants: AbVariant[] }>(
        '/api/ai/ab-hooks',
        { brief, format, lang }
      );
      setAbVariants(data.variants || []);
      setStatusMsg(data.summary || 'دو نسخه A/B با قلاب‌های متفاوت آماده شد.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا');
    } finally {
      setBusy('');
    }
  };

  const handleRunTeam = async () => {
    if (selectedRoles.length === 0) return;
    setError('');
    setStatusMsg('');
    setRoleNotes({});
    setBusy('team');
    let current = project;
    const accumulated: Record<string, string> = {};
    try {
      for (const role of selectedRoles) {
        setActiveRole(role);
        const res = await callApi<{
          role: string;
          note: string;
          project: StudioProject;
        }>('/api/ai/team-step', {
          role,
          brief,
          project: current,
          notes: accumulated,
        });
        current = res.project;
        accumulated[role] = res.note;
        setRoleNotes({ ...accumulated });
      }
      onApplyProject(current, `تیم AI (${selectedRoles.length} نقش)`);
      setStatusMsg('همکاری ترتیبی تیم هوش مصنوعی با موفقیت کامل شد.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا');
    } finally {
      setActiveRole('');
      setBusy('');
    }
  };

  const handleTranslate = async () => {
    setError('');
    setStatusMsg('');
    setBusy('translate');
    try {
      const data = await callApi<{ project: StudioProject; note: string }>(
        '/api/ai/translate',
        { project, targetLang, keepTerms, dualSubtitle: dualSub }
      );
      onApplyProject(data.project, `ترجمه به ${targetLang}`);
      setStatusMsg(data.note || `پروژه با حفظ اصطلاحات به ${targetLang} بومی‌سازی شد.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا');
    } finally {
      setBusy('');
    }
  };

  const handleCritique = async () => {
    setError('');
    setStatusMsg('');
    setBusy('critique');
    try {
      const data = await callApi<CritiqueResult>('/api/ai/critique', { project });
      setCritique(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#f2f4f8]">
          کارگردان هوشمند و تیم ۱۰ نقشه AI
        </h1>
        <p className="text-sm text-[#8e98ad] mt-1">
          تبدیل یک جمله به پروژه کامل، ساخت دو شروع متفاوت (A/B)، بررسی ترتیبی توسط ۱۰ نقش تخصصی، ترجمه و کنترل کیفیت هوشمند.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-[#2a1316] border border-[#5a2229] flex items-start gap-2.5 text-xs text-[#fca5a5]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-lg bg-[#0f2421] border border-[#1a4942] flex items-center gap-2 text-xs text-[#77ffe2]">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Brief Generator */}
      <section className="p-6 rounded-xl bg-[#12151d] border border-[#232834] space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#f2f4f8]">
          <Sparkles className="w-4 h-4 text-[#16b8a6]" />
          <span>۱. ساخت پروژه کامل از ایده خام</span>
        </div>

        <textarea
          rows={3}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder="ایده، مخاطب، هدف و حس ویدیو را به فارسی، عربی یا انگلیسی بنویس..."
          className="w-full bg-[#0b0d12] border border-[#283042] rounded-lg px-4 py-3 text-sm text-[#f2f4f8] placeholder:text-[#636e82] focus:outline-none focus:border-[#16b8a6]"
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as typeof format)}
            className="bg-[#0b0d12] border border-[#283042] rounded-md px-3 py-2 text-[#f2f4f8]"
          >
            <option value="9:16">9:16 عمودی</option>
            <option value="16:9">16:9 افقی</option>
            <option value="1:1">1:1 مربع</option>
            <option value="4:5">4:5 پست</option>
          </select>

          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as typeof lang)}
            className="bg-[#0b0d12] border border-[#283042] rounded-md px-3 py-2 text-[#f2f4f8]"
          >
            <option value="fa">فارسی (RTL)</option>
            <option value="en">English (LTR)</option>
            <option value="ar">العربية (RTL)</option>
          </select>

          <select
            value={sceneCount}
            onChange={(e) => setSceneCount(Number(e.target.value))}
            className="bg-[#0b0d12] border border-[#283042] rounded-md px-3 py-2 text-[#f2f4f8] font-mono"
          >
            {[3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} سکانس
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 px-3 py-2 bg-[#0b0d12] border border-[#283042] rounded-md cursor-pointer text-[#cfd6e3]">
            <input
              type="checkbox"
              checked={include3d}
              onChange={(e) => setInclude3d(e.target.checked)}
            />
            <span>شامل صحنه سه‌بعدی</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={Boolean(busy) || !brief.trim()}
            onClick={handleGenerate}
            className="px-5 py-2.5 rounded-md bg-[#16b8a6] text-[#051210] text-xs font-bold flex items-center gap-2 hover:bg-[#23cbb8] disabled:opacity-50"
          >
            {busy === 'generate' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>ساخت و بارگذاری در استودیو</span>
          </button>

          <button
            type="button"
            disabled={Boolean(busy) || !brief.trim()}
            onClick={handleAbHooks}
            className="px-4 py-2.5 rounded-md bg-[#1a202e] border border-[#2c3548] text-[#e4eaf5] text-xs font-medium flex items-center gap-2 hover:border-[#16b8a6] disabled:opacity-50"
          >
            {busy === 'ab' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <SplitSquareHorizontal className="w-4 h-4" />
            )}
            <span>ساخت دو شروع متفاوت (A/B Hook)</span>
          </button>
        </div>

        {abVariants.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#232834]">
            {abVariants.map((v, i) => (
              <div
                key={i}
                className="p-4 rounded-lg bg-[#0d1017] border border-[#273042] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-[#77ffe2]">{v.label}</div>
                  <div className="text-xs text-[#9ba3b4] mt-1">{v.hookAngle}</div>
                  <div className="text-[11px] font-mono text-[#6e798f] mt-2">
                    {v.project.scenes.length} scenes · {v.project.style?.palette || 'custom'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyProject(v.project, `نسخه ${v.label}`)}
                  className="px-3 py-2 rounded-md bg-[#1a2232] hover:bg-[#16b8a6] hover:text-[#061210] text-xs font-semibold transition-colors"
                >
                  بارگذاری این نسخه
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 10-Role AI Studio Team */}
      <section className="p-6 rounded-xl bg-[#12151d] border border-[#232834] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#f2f4f8]">
            <Users className="w-4 h-4 text-[#16b8a6]" />
            <span>۲. تیم تخصصی ۱۰ نقشه (روی پروژه فعلی)</span>
          </div>
          <button
            type="button"
            disabled={Boolean(busy) || selectedRoles.length === 0}
            onClick={handleRunTeam}
            className="px-4 py-2 rounded-md bg-[#16b8a6] text-[#051210] text-xs font-bold flex items-center gap-2 hover:bg-[#23cbb8] disabled:opacity-50"
          >
            {busy === 'team' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>اجرای ترتیبی ({selectedRoles.length} نقش)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {AI_ROLES.map((role) => {
            const checked = selectedRoles.includes(role.id);
            const running = activeRole === role.id;
            const note = roleNotes[role.id];
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => toggleRole(role.id)}
                className={`p-3 rounded-lg border text-right transition-colors flex flex-col gap-1.5 ${
                  running
                    ? 'border-[#16b8a6] bg-[#16b8a6]/15'
                    : checked
                    ? 'border-[#2f6f68] bg-[#131d21]'
                    : 'border-[#232834] bg-[#0d1017] hover:border-[#394256]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f2f4f8]">
                    {role.labelFa}
                  </span>
                  {running ? (
                    <Loader2 className="w-3 h-3 animate-spin text-[#77ffe2]" />
                  ) : note ? (
                    <Check className="w-3.5 h-3.5 text-[#77ffe2]" />
                  ) : null}
                </div>
                <span className="text-[11px] text-[#838da2] leading-snug">
                  {role.focusFa}
                </span>
              </button>
            );
          })}
        </div>

        {Object.keys(roleNotes).length > 0 && (
          <div className="space-y-2 pt-3 border-t border-[#232834]">
            <div className="text-xs font-medium text-[#9ba3b4]">
              یادداشت‌های بازبینی تیم
            </div>
            {Object.entries(roleNotes).map(([roleId, note]) => {
              const meta = AI_ROLES.find((r) => r.id === roleId);
              return (
                <div
                  key={roleId}
                  className="px-3.5 py-2.5 rounded-md bg-[#0d1017] border border-[#232834] text-xs text-[#d6deec]"
                >
                  <span className="font-semibold text-[#77ffe2] ml-2">
                    {meta?.labelFa || roleId}:
                  </span>
                  <span>{note}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Translator + Critique Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-6 rounded-xl bg-[#12151d] border border-[#232834] space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#f2f4f8]">
            <Languages className="w-4 h-4 text-[#16b8a6]" />
            <span>۳. ترجمه و بومی‌سازی چندزبانه</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="bg-[#0b0d12] border border-[#283042] rounded-md px-3 py-2 text-[#f2f4f8]"
            >
              <option value="en">English (LTR)</option>
              <option value="ar">العربية (RTL)</option>
              <option value="fa">فارسی (RTL)</option>
              <option value="tr">Türkçe (LTR)</option>
              <option value="de">Deutsch (LTR)</option>
            </select>
            <input
              value={keepTerms}
              onChange={(e) => setKeepTerms(e.target.value)}
              placeholder="نام برند / اصطلاحات ثابت"
              className="bg-[#0b0d12] border border-[#283042] rounded-md px-3 py-2 text-[#f2f4f8]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#cfd6e3] cursor-pointer">
            <input
              type="checkbox"
              checked={dualSub}
              onChange={(e) => setDualSub(e.target.checked)}
            />
            <span>زیرنویس دوزبانه هم‌زمان (خط اول اصلی، خط دوم ترجمه)</span>
          </label>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={handleTranslate}
            className="px-4 py-2 rounded-md bg-[#1a202e] border border-[#2d364a] hover:border-[#16b8a6] text-xs font-semibold text-[#f2f4f8] flex items-center gap-2 disabled:opacity-50"
          >
            {busy === 'translate' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>بومی‌سازی پروژه فعلی</span>
          </button>
        </section>

        <section className="p-6 rounded-xl bg-[#12151d] border border-[#232834] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#f2f4f8]">
              <ClipboardCheck className="w-4 h-4 text-[#16b8a6]" />
              <span>۴. نقد و پیشنهاد اصلاح خروجی</span>
            </div>
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={handleCritique}
              className="px-3.5 py-1.5 rounded-md bg-[#1a202e] border border-[#2d364a] hover:border-[#16b8a6] text-xs font-medium text-[#f2f4f8] flex items-center gap-1.5 disabled:opacity-50"
            >
              {busy === 'critique' && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>تحلیل پروژه</span>
            </button>
          </div>
          {critique ? (
            <div className="space-y-2.5 text-xs">
              <p className="text-[#cfd6e3] leading-relaxed">{critique.summary}</p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {critique.items?.map((item, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded bg-[#0d1017] border border-[#232834] text-[#b4bfd3]"
                  >
                    <span className="font-mono text-[#77ffe2] ml-2">
                      SC {String(item.scene).padStart(2, '0')} · {item.area}
                    </span>
                    {item.suggestion}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#7e889c]">
              پروژه فعلی را برای بررسی ریتم، خوانایی فارسی/انگلیسی، تنوع ترنزیشن‌ها و صداگذاری تحلیل کنید.
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
