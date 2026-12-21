import JSZip from 'jszip';
import { StudioProject } from '../types/studio';
import { buildSrt, buildVtt, collectSubtitleCues } from './timeline';

export interface SkillPackFile {
  path: string;
  label: string;
  language: 'markdown' | 'python' | 'json' | 'text';
  content: string;
}

export function buildRebuiltSkillFiles(activeProject?: StudioProject): SkillPackFile[] {
  const skillMd = `---
name: ai-motion-studio
description: Comprehensive AI Motion Studio 3.0 skill for creating and editing Persian (RTL), Arabic (RTL), and English (LTR) motion graphics, kinetic typography, real-time 3D product/mechanical exploded assemblies, audio-reactive visualizers, multi-speaker narrated shorts, and multi-agent storyboarded productions.
---

# AI Motion Studio 3.0

**ONE IDEA. INFINITE POSSIBILITIES.**

Turn a single brief, JSON spec, image, or source clip into an editable, reproducible, multi-layer audiovisual production — with offline-first local rendering, Style Memory, Render Intelligence, smart 480px preview, and optional AI Director collaboration.

## Core Principles

1. **Preserve legacy compatibility**: Projects using the classic \`engine.py\` layout remain supported without modification.
2. **Modular 17-block architecture**: Core, Project Manager, Scene Manager, Timeline, Animation, Audio, Text, VFX, 3D Engine, AI Integration Layer, Asset Manager, Template Manager, Compositing, Render, Export, Quality Control, and Plugin Manager.
3. **Truthful capability matrix**: Never claim an external model, GPU path, or paid cloud feature is active unless explicitly configured. Local defaults stay offline and CPU-safe (tested baseline: Quadro P2000 4 GB VRAM / 3 encoder threads).
4. **Style Memory**: Lock palette, accent color, font weights, FX chain, and motion easing across every scene inside a reusable \`style\` block.
5. **Render Intelligence**: Inspect resolution, FPS, free RAM, disk space, and GPU before rendering; automatically recommend preview scale, thread cap, and codec profile.
6. **Non-destructive versioning**: Atomic writes with \`.history/<project>/<ns>.json\` snapshots and \`.autosave.json\` recovery.

## Workflow

### 1. Brief & Plan
- Respond in the user's language (Persian, Arabic, or English).
- Capture subject, audience, platform/aspect ratio, duration, CTA, tone, references, rights, and language.
- Never invent product specifications or brand claims.
- Produce a structured shot list: \`goal\`, \`emotion\`, \`duration\`, \`camera_note\`, \`action\`, \`narration\`, \`sound cue\`.
- When A/B testing is requested, generate **materially distinct** hooks (opening beat, visual centerpiece, palette, and transition).

### 2. Multi-Agent Studio Team (10 Roles)
Pass the same \`project.json\` sequentially through relevant specialist passes, recording a short review note per pass:
- \`director\`: story arc, hook strength, emotional beats, audience clarity
- \`animator\`: keyframes, easing curves, motion paths, parallax, kinetic text reveals
- \`camera\`: dolly, zoom, pan, tilt, orbit, azimuth, focus pull, composition
- \`artist3d\`: composite geometry, PBR materials, exploded view offsets, studio 3-point lighting
- \`voice\`: speakers, reading duration, lexicon pronunciation rules, pause spacing
- \`sound\`: music bed, SFX timing on cuts, gain balance, fade-in/out, ducking
- \`editor\`: shot duration rhythm, varied non-repeating transitions (\`auto\`), jump/silence cleanup
- \`color\`: unified Style Memory palette, contrast, restrained glow/vignette/grade
- \`translator\`: natural localization keeping brand names & technical terms intact; dual captions
- \`inspector\`: RTL shaping, word count fit, clipping warnings, valid timestamps, no invented claims

### 3. Build & Preview
- Validate first: \`python core.py project.json\`
- Run resource profiler: \`python render_intelligence.py project.json\`
- Lock or reuse style: \`python style_memory.py apply project.json styles/brand.json\`
- Preview single changed shot at 480 px: \`python studio.py project.json build/s1.mp4 --preview --scene 1\`
- Patch a single scene without rewriting the rest: \`python core.py project.json patch 2 patch.json\`
- Undo using numeric history stem: \`python core.py project.json restore <timestamp>\`

### 4. Local-First Safety & Media Rules
- Keep all media references relative to the project folder; reject path escapes.
- Keep API keys strictly in environment variables (\`GEMINI_API_KEY\`, \`MOTION_KEY\`) — never inside JSON or client bundles.
- External network calls (\`edge-tts\`, remote HTTPS model APIs) require explicit opt-in (\`MOTION_ALLOW_NETWORK=1\`).
- Never imitate or clone a person's voice without verified speaker permission.
- Never load unreviewed Python plugins or untrusted ComfyUI workflow graphs.

### 5. Review & Deliver
- Inspect contact sheet (\`.board.png\`), cover (\`.cover.png\`), QC report (\`.report.json\`), and subtitle sidecars (\`.srt\`, \`.vtt\`).
- Verify: RTL shaping, safe margins, readable captions, audio clipping warnings, ducking balance, transition variety, and actual decoded frame count.
- Export approved containers: MP4 (H.264/H.265/NVENC), MOV (ProRes 4444 alpha), WebM (VP9 alpha), GIF, WebP, PNG/JPEG sequences, WAV, MP3.
`;

  const apiMd = `# AI Motion Studio 3.0 · Project Schema & API

## Upgrades from 2.0 beta 1 → 3.0
- Added **Style Memory** (\`style.motion_style\`: \`calm | crisp | cinematic | kinetic\`)
- Added **Render Intelligence** (\`render_intelligence.py\`) tailored for CPU/4GB-VRAM laptops (e.g. ZBook / Quadro P2000)
- Added **New Kinetic Typography modes**: \`kinetic\`, \`glass\`, \`metal\`, \`shatter\` (alongside \`static\`, \`words\`, \`type\`, \`neon\`, \`extrude\`)
- Added **New Visual Layers**: \`god_rays\`, \`light_trails\`, \`counter\` (animated numeric data viz), \`icon\`
- Added **New Scene FX**: \`crt\`, \`hologram\`, \`anamorphic\` (letterbox cinema bars)
- Added **Real-time Browser 3D Engine (Three.js PBR)** matching \`blender_stage.py\` exploded assembly schema
- Added **10-Role Sequential AI Director** with live per-role notes and A/B hook variant generation

## CLI Commands
\`\`\`bash
python core.py my.json
python core.py my.json patch 2 changes.json
python core.py my.json restore 123456789
python render_intelligence.py my.json
python style_memory.py save my.json styles/brand.json
python style_memory.py apply other.json styles/brand.json
python studio.py my.json build/check.mp4 --preview --scene 2
python studio.py my.json build/master.mp4 --size 1920x1080 --fps 30 --codec h264
python studio.py my.json build/alpha.mov --mute music
python studio.py queue.json --queue
\`\`\`
`;

  const architectureMd = `# معماری ماژولار AI Motion Studio 3.0

| # | ماژول | مسئولیت | وضعیت محلی |
|---|---|---|---|
| 1 | Core Engine | اعتبارسنجی JSON، هش دارایی‌ها و زمان‌بندی | آفلاین |
| 2 | Project Manager | ذخیره اتمی، تاریخچه و autosave | آفلاین |
| 3 | Scene Manager | بازنویسی تک‌سکانس، کپی و جابه‌جایی | آفلاین |
| 4 | Timeline Engine | منحنی‌ها و کی‌فریم‌های افزایشی | آفلاین |
| 5 | Animation Engine | حرکت مسیر، پارالاکس و دوربین | آفلاین |
| 6 | Audio Engine | سنتز، میکس، Ducking و تحلیل FFT | آفلاین |
| 7 | Text Engine | فارسی/عربی RTL، انگلیسی LTR و تایپوگرافی کینتیک | آفلاین |
| 8 | Visual Effects Engine | ذرات، باران، آتش، هولوگرام، God Rays و ۱۸ ترنزیشن | آفلاین |
| 9 | 3D Engine | استیج زنده Three.js PBR + اسکریپت Blender Cycles | آفلاین |
| 10 | AI Integration Layer | کارگردان ۱۰ نقشه، A/B، ترجمه و بازنویسی سکانس | API سرور / مدل محلی |
| 11 | Asset Manager | مسیرهای نسبی امن و مدیریت ویدیو/تصویر | آفلاین |
| 12 | Template Manager | ۱۲ قالب آماده + حافظه سبک (Style Memory) | آفلاین |
| 13 | Compositing Engine | ترکیب چندلایه دوبعدی، سه‌بعدی و کروماکی | آفلاین |
| 14 | Render Engine | رندر هوشمند (Render Intelligence) و کش FFV1 | آفلاین |
| 15 | Export Manager | WebM/MP4/MOV/GIF/WebP/PNG/WAV/MP3/SRT/VTT | آفلاین |
| 16 | Quality Control | بررسی فریم، متن، هشدار کلیپ صوتی و استوری‌بورد | آفلاین |
| 17 | Plugin Manager | افزونه‌های امن پایتون با \`run(project)\` | آفلاین |
`;

  const renderIntelPy = `"""Render Intelligence 3.0 — Resource-aware profile selector (safe for 4GB VRAM laptops)."""
import json, os, shutil, sys
from pathlib import Path
from core import prepare, system


def recommend(path: str):
    P, report = prepare(path)
    hw = report["system"]
    ram = hw.get("ram_free_mb") or 4096
    has_3d = any(
        layer.get("kind") == "3d"
        for s in P.spec.get("scenes", [])
        for layer in s.get("layers", [])
    )
    w, h = report["size"]
    px = w * h
    threads = max(1, min(hw.get("threads", 3), 3 if ram < 6000 else 6))
    profile = "balanced"
    preview_size = 480
    samples = 8

    if ram < 3072 or (has_3d and px > 1280 * 720):
        profile = "safe_low_vram"
        preview_size = 360
        samples = 6
    elif ram >= 12000 and not has_3d:
        profile = "fast_hq"
        preview_size = 640
        samples = 12

    return {
        "profile": profile,
        "hardware": hw,
        "has_3d": has_3d,
        "recommended_threads": threads,
        "recommended_preview_px": preview_size,
        "recommended_blender_samples": samples,
        "estimated_h264_mb": report["estimated_h264_MB"],
        "estimated_2d_seconds": report["estimated_2d_seconds"],
        "codec": "h264_nvenc" if "NVIDIA" in (hw.get("nvidia") or "") and px <= 1920 * 1080 else "libx264",
        "advice": [
            "ابتدا فقط سکانس تغییرکرده را با --preview رندر کن.",
            "در حضور لایه سه‌بعدی، نمونه‌برداری CPU را بین 6 تا 10 نگه دار.",
            "کش FFV1 بین سکانس‌ها مشترک است؛ پس از تغییر سبک فقط شات‌های متاثر بازسازی می‌شوند.",
        ],
    }


if __name__ == "__main__":
    print(json.dumps(recommend(sys.argv[1]), ensure_ascii=False, indent=2))
`;

  const styleMemoryPy = `"""Style Memory 3.0 — Save and apply reusable visual DNA across projects."""
import sys
from pathlib import Path
from core import read, save, commit

KEYS = ("palette", "colors", "fx", "brand", "lang", "head_size", "body_size", "motion_style")


def save_style(project_path: str, style_path: str):
    q = read(project_path)
    style = {k: v for k, v in q.get("style", {}).items() if k in KEYS}
    for k in KEYS:
        if k in q and k not in style:
            style[k] = q[k]
    save(style_path, style)
    return style


def apply_style(project_path: str, style_path: str):
    q = read(project_path)
    style = read(style_path)
    q.setdefault("style", {}).update({k: v for k, v in style.items() if k in KEYS})
    commit(project_path, q)
    return q


if __name__ == "__main__":
    action, proj, style_file = sys.argv[1], sys.argv[2], sys.argv[3]
    if action == "save":
        save_style(proj, style_file)
    elif action == "apply":
        apply_style(proj, style_file)
    else:
        raise ValueError("use: save|apply project.json style.json")
`;

  const settingsJson = JSON.stringify(
    {
      version: '3.0.0',
      preview: 480,
      threads: 3,
      crf: 18,
      samples: 8,
      codec: 'h264',
      reserve_mb: 256,
      render_intelligence: true,
      style_memory_enabled: true,
      default_transition: 'auto',
      safe_vram_gb: 4,
    },
    null,
    2
  );

  const readmeFa = `# AI Motion Studio · 3.0

**یک ایده، یک پروژهٔ قابل ویرایش.**

نسخهٔ بازسازی‌شده و ارتقایافتهٔ **AI Motion Studio 2.0 beta 1** که سازگاری با پروژه‌های قبلی را حفظ می‌کند و ابزارهای مدرن تایپوگرافی، سه‌بعدی زنده، مدیریت سبک و کارگردان هوش مصنوعی را اضافه می‌کند.

## تغییرات کلیدی ۳٫۰

| بخش | قابلیت‌های جدید | وضعیت |
|---|---|---|
| **استیج سه‌بعدی زنده** | پیش‌نمایش و خروجی Three.js PBR بدون نیاز به Blender | آفلاین |
| **تایپوگرافی کینتیک** | \`kinetic\`، \`glass\`، \`metal\`، \`shatter\` در کنار \`words\`، \`type\`، \`neon\`، \`extrude\` | آفلاین |
| **افکت‌ها و لایه‌ها** | \`god_rays\`، \`light_trails\`، \`counter\`، \`crt\`، \`hologram\`، \`anamorphic\` | آفلاین |
| **Style Memory** | قفل کردن پالت، افکت‌ها و ریتم حرکت بین همهٔ سکانس‌ها | آفلاین |
| **Render Intelligence** | پیشنهاد پروفایل رندر متناسب با سخت‌افزار (مثلاً Quadro P2000 4GB) | آفلاین |
| **کارگردان ۱۰نقشی و A/B** | تولید، بازنویسی تک‌سکانس، ترجمهٔ دوزبانه و نقد پروژه | نیازمند API سرور |

## شروع سریع در محیط لوکال پایتون

\`\`\`bash
python doctor.py
python render_intelligence.py project.json
python style_memory.py apply project.json styles/brand.json
\`\`\`

1. فایل‌های این بسته را کنار نسخهٔ \`2.0 beta 1\` کپی کن.
2. قبل از رندر نهایی، ابتدا سکانس تغییرکرده را با \`--preview\` بررسی کن.
3. فایل \`SKILL.md\` جدید را به‌عنوان دستور اصلی اسکیل به دستیار هوش مصنوعی بده.

## سازنده
نیما شهسوارزاده · https://github.com/Nima-Shaheswarzadeh
`;

  const files: SkillPackFile[] = [
    { path: 'SKILL.md', label: 'SKILL.md', language: 'markdown', content: skillMd },
    { path: 'API.md', label: 'API.md', language: 'markdown', content: apiMd },
    { path: 'README-fa.md', label: 'README-fa.md', language: 'markdown', content: readmeFa },
    { path: 'ARCHITECTURE.md', label: 'ARCHITECTURE.md', language: 'markdown', content: architectureMd },
    { path: 'settings.json', label: 'settings.json', language: 'json', content: settingsJson },
    {
      path: 'render_intelligence.py',
      label: 'render_intelligence.py',
      language: 'python',
      content: renderIntelPy,
    },
    {
      path: 'style_memory.py',
      label: 'style_memory.py',
      language: 'python',
      content: styleMemoryPy,
    },
  ];

  if (activeProject) {
    files.push({
      path: 'project.json',
      label: 'project.json (فعلی)',
      language: 'json',
      content: JSON.stringify(activeProject, null, 2),
    });
    const cues = collectSubtitleCues(activeProject);
    if (cues.length > 0) {
      files.push({
        path: 'subtitles.srt',
        label: 'subtitles.srt',
        language: 'text',
        content: buildSrt(cues),
      });
      files.push({
        path: 'subtitles.vtt',
        label: 'subtitles.vtt',
        language: 'text',
        content: buildVtt(cues),
      });
    }
  }

  return files;
}

export async function downloadSkillPackZip(activeProject?: StudioProject): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder('ai-motion-studio-3.0');
  if (!folder) return;
  for (const f of buildRebuiltSkillFiles(activeProject)) {
    folder.file(f.path, f.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ai-motion-studio-3.0-skill.zip';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
