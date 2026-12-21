import React from 'react';
import { ARCHIVE_ITEMS } from '../data/presets';

export const ArchiveView: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f2f4f8]">
          آرشیو مراحل و خروجی‌های آپلودشده
        </h1>
        <p className="text-sm text-[#8e98ad] mt-1">
          سیر تکامل واقعی پروژه از نسخه اولیه engine.py تا نسخه ۲٫۰ بتا ۱ (همراه با ویدیوها، کاور و شیت استوری‌بورد آپلودشده).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {ARCHIVE_ITEMS.map((item) => (
          <article
            key={item.id}
            className="rounded-xl bg-[#12151d] border border-[#232834] overflow-hidden flex flex-col"
          >
            <div className="aspect-video bg-[#07090d] flex items-center justify-center overflow-hidden">
              {item.type === 'video' ? (
                <video
                  src={item.src}
                  poster={item.poster}
                  controls
                  preload="metadata"
                  className="w-full h-full object-contain"
                />
              ) : (
                <img
                  src={item.src}
                  alt={item.title}
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <div className="p-4 space-y-1.5">
              <div className="text-[11px] font-mono text-[#77ffe2]">
                {item.stage}
              </div>
              <h3 className="text-sm font-bold text-[#f2f4f8]">{item.title}</h3>
              <p className="text-xs text-[#9ba3b4] leading-relaxed">
                {item.note}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
