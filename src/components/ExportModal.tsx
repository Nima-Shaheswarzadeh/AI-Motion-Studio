import React, { useState } from 'react';
import {
  X,
  Download,
  Film,
  Image as ImageIcon,
  FileText,
  Music,
  Package,
  AlertTriangle,
  CheckCircle2,
  LayoutGrid,
} from 'lucide-react';
import { QcReport, StudioProject } from '../types/studio';
import { buildSrt, buildVtt, collectSubtitleCues } from '../lib/timeline';
import { renderProjectWavBlob } from '../lib/audioEngine';
import { downloadSkillPackZip } from '../lib/skillPack';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: StudioProject;
  report: QcReport;
  onRecordWebm: (onProgress: (pct: number) => void) => Promise<Blob>;
  onCaptureCover: () => string | null;
  onCaptureStoryboard: () => string | null;
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  project,
  report,
  onRecordWebm,
  onCaptureCover,
  onCaptureStoryboard,
}) => {
  const [busy, setBusy] = useState<string>('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  if (!open) return null;

  const slug = (project.title || 'motion-project')
    .replace(/[^\w\u0600-\u06FF-]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

  const handleVideo = async () => {
    setError('');
    setBusy('video');
    setProgress(0);
    try {
      const blob = await onRecordWebm(setProgress);
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${slug || 'motion'}.webm`);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در ضبط ویدیو');
    } finally {
      setBusy('');
    }
  };

  const handleCover = () => {
    const url = onCaptureCover();
    if (url) triggerDownload(url, `${slug || 'motion'}.cover.png`);
  };

  const handleBoard = () => {
    const url = onCaptureStoryboard();
    if (url) triggerDownload(url, `${slug || 'motion'}.storyboard.png`);
  };

  const handleJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${slug || 'motion'}.json`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSubs = (ext: 'srt' | 'vtt') => {
    const cues = collectSubtitleCues(project);
    if (!cues.length) {
      setError('این پروژه زیرنویس یا گفتار ثبت‌شده ندارد.');
      return;
    }
    const txt = ext === 'srt' ? buildSrt(cues) : buildVtt(cues);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${slug || 'motion'}.${ext}`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleWav = () => {
    const blob = renderProjectWavBlob(project);
    if (!blob) {
      setError('این پروژه ترک صوتی سنتز‌شده (pulse / sweep / hit / ui) ندارد.');
      return;
    }
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${slug || 'motion'}.wav`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSkillZip = async () => {
    setBusy('zip');
    try {
      await downloadSkillPackZip(project);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl bg-[#11141c] border border-[#252c3b] rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#232834]">
          <div>
            <h2 className="text-base font-bold text-[#f2f4f8]">
              مرکز خروجی و کنترل کیفیت (QC)
            </h2>
            <p className="text-xs text-[#8d97ab] mt-0.5 tabular-nums">
              {report.width}×{report.height} · {report.fps} FPS ·{' '}
              {report.totalDuration.toFixed(1)}s · {report.totalFrames} فریم ·
              تخمین حجم ~{report.estimatedH264MB} MB
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md text-[#8c96aa] hover:text-[#f2f4f8] hover:bg-[#1a1f2a]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* QC Check */}
          {report.warnings.length > 0 ? (
            <div className="p-3.5 rounded-lg bg-[#2a1f12] border border-[#593c1d] space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#fbbf24]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>هشدارهای کنترل کیفیت ({report.warnings.length})</span>
              </div>
              <ul className="text-xs text-[#f3d3a1] space-y-1 list-disc list-inside">
                {report.warnings.slice(0, 4).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="p-3.5 rounded-lg bg-[#0f2421] border border-[#1a4942] flex items-center gap-2 text-xs text-[#77ffe2]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>کنترل فنی ساختار، زمان‌بندی و خوانایی با موفقیت گذرانده شد.</span>
            </div>
          )}

          {error && (
            <div className="text-xs text-[#f87171] bg-[#2a1316] border border-[#522026] rounded-md px-3 py-2">
              {error}
            </div>
          )}

          {busy === 'video' && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#cfd6e3] tabular-nums">
                <span>در حال ضبط و انکود ویدیو با صدا در مرورگر...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 bg-[#1c2230] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#16b8a6] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={handleVideo}
              className="flex items-center gap-3 p-3.5 rounded-lg bg-[#16b8a6] text-[#051210] hover:bg-[#23cbb8] text-right transition-colors disabled:opacity-50"
            >
              <Film className="w-5 h-5 shrink-0" />
              <div>
                <div className="text-sm font-bold">ویدیو WebM + صدا</div>
                <div className="text-[11px] opacity-80">
                  ضبط زنده تمام لایه‌ها و افکت‌ها
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={handleSkillZip}
              className="flex items-center gap-3 p-3.5 rounded-lg bg-[#191f2c] border border-[#2c3548] text-[#f2f4f8] hover:border-[#16b8a6] text-right transition-colors"
            >
              <Package className="w-5 h-5 text-[#77ffe2] shrink-0" />
              <div>
                <div className="text-sm font-semibold">
                  {busy === 'zip' ? 'در حال ساخت ZIP...' : 'پکیج کامل اسکیل ۳.۰ (ZIP)'}
                </div>
                <div className="text-[11px] text-[#8d97ab]">
                  SKILL.md + ماژول‌های پایتون + پروژه
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleCover}
              className="flex items-center gap-3 p-3 rounded-lg bg-[#161a24] border border-[#262d3d] hover:border-[#3c465d] text-right transition-colors"
            >
              <ImageIcon className="w-4 h-4 text-[#9ba3b4] shrink-0" />
              <div>
                <div className="text-xs font-semibold text-[#e6ebf5]">کاور PNG</div>
                <div className="text-[11px] text-[#808aa0]">فریم منتخب سکانس اول</div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleBoard}
              className="flex items-center gap-3 p-3 rounded-lg bg-[#161a24] border border-[#262d3d] hover:border-[#3c465d] text-right transition-colors"
            >
              <LayoutGrid className="w-4 h-4 text-[#9ba3b4] shrink-0" />
              <div>
                <div className="text-xs font-semibold text-[#e6ebf5]">
                  استوری‌بورد (Contact Sheet)
                </div>
                <div className="text-[11px] text-[#808aa0]">
                  شبکه تصویری همه سکانس‌ها
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleWav}
              className="flex items-center gap-3 p-3 rounded-lg bg-[#161a24] border border-[#262d3d] hover:border-[#3c465d] text-right transition-colors"
            >
              <Music className="w-4 h-4 text-[#9ba3b4] shrink-0" />
              <div>
                <div className="text-xs font-semibold text-[#e6ebf5]">فایل صوتی WAV</div>
                <div className="text-[11px] text-[#808aa0]">
                  میکس موسیقی و افکت‌های سنتز‌شده
                </div>
              </div>
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleSubs('srt')}
                className="flex-1 flex items-center justify-center gap-1.5 p-3 rounded-lg bg-[#161a24] border border-[#262d3d] hover:border-[#3c465d] text-xs font-medium text-[#e6ebf5]"
              >
                <FileText className="w-3.5 h-3.5" />
                SRT
              </button>
              <button
                type="button"
                onClick={() => handleSubs('vtt')}
                className="flex-1 flex items-center justify-center gap-1.5 p-3 rounded-lg bg-[#161a24] border border-[#262d3d] hover:border-[#3c465d] text-xs font-medium text-[#e6ebf5]"
              >
                <FileText className="w-3.5 h-3.5" />
                VTT
              </button>
              <button
                type="button"
                onClick={handleJson}
                className="flex-1 flex items-center justify-center gap-1.5 p-3 rounded-lg bg-[#161a24] border border-[#262d3d] hover:border-[#3c465d] text-xs font-medium text-[#77ffe2]"
              >
                <Download className="w-3.5 h-3.5" />
                JSON
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
