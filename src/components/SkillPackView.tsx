import React, { useMemo, useState } from 'react';
import { Download, Copy, Check, FileCode } from 'lucide-react';
import { StudioProject } from '../types/studio';
import { buildRebuiltSkillFiles, downloadSkillPackZip } from '../lib/skillPack';

interface SkillPackViewProps {
  project: StudioProject;
}

export const SkillPackView: React.FC<SkillPackViewProps> = ({ project }) => {
  const files = useMemo(() => buildRebuiltSkillFiles(project), [project]);
  const [selectedPath, setSelectedPath] = useState(files[0]?.path || 'SKILL.md');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const active = files.find((f) => f.path === selectedPath) || files[0];

  const handleCopy = async () => {
    if (!active) return;
    await navigator.clipboard.writeText(active.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadSkillPackZip(project);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f2f4f8]">
            پکیج بازسازی‌شده AI Motion Studio 3.0 Skill
          </h1>
          <p className="text-sm text-[#8e98ad] mt-1">
            شامل SKILL.md ارتقایافته، مستندات معماری ۱۷ ماژوله، API جدید، Style Memory، Render Intelligence و فایل پروژه فعلی شما.
          </p>
        </div>
        <button
          type="button"
          disabled={downloading}
          onClick={handleDownload}
          className="px-5 py-2.5 rounded-md bg-[#16b8a6] text-[#051210] text-xs font-bold flex items-center gap-2 hover:bg-[#23cbb8] shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'در حال ساخت ZIP...' : 'دانلود کامل اسکیل (ZIP)'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[540px]">
        <div className="lg:col-span-3 space-y-1 bg-[#12151d] border border-[#232834] rounded-xl p-2.5">
          {files.map((f) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setSelectedPath(f.path)}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-md text-xs font-mono text-left transition-colors ${
                f.path === active?.path
                  ? 'bg-[#16b8a6]/20 text-[#77ffe2]'
                  : 'text-[#9ba3b4] hover:bg-[#1a1f2b] hover:text-[#f2f4f8]'
              }`}
              dir="ltr"
            >
              <FileCode className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{f.label}</span>
            </button>
          ))}
        </div>

        <div className="lg:col-span-9 flex flex-col bg-[#12151d] border border-[#232834] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#232834]">
            <span className="text-xs font-mono text-[#77ffe2]" dir="ltr">
              ai-motion-studio-3.0/{active?.path}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-md bg-[#1a202e] text-xs text-[#cfd6e3] hover:text-[#f2f4f8] flex items-center gap-1.5"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#77ffe2]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'کپی شد' : 'کپی متن'}</span>
            </button>
          </div>
          <pre
            dir="ltr"
            className="flex-1 p-5 overflow-auto text-xs font-mono leading-relaxed text-[#d7dfed] bg-[#0b0d12] whitespace-pre-wrap"
          >
            {active?.content}
          </pre>
        </div>
      </div>
    </div>
  );
};
