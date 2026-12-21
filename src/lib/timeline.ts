import {
  AnimatableNumber,
  EaseType,
  QcReport,
  StudioProject,
  StudioScene,
  SubtitleCue,
} from '../types/studio';
import { resolveCanvasSize } from '../data/presets';

export function clamp(v: number, a = 0, b = 1): number {
  return v < a ? a : v > b ? b : v;
}

export function eo3(p: number): number {
  const x = clamp(p);
  return 1 - (1 - x) ** 3;
}

export function eo5(p: number): number {
  const x = clamp(p);
  return 1 - (1 - x) ** 5;
}

export function eio(p: number): number {
  const x = clamp(p);
  return 3 * x * x - 2 * x ** 3;
}

export function eback(p: number, s = 1.4): number {
  const x = clamp(p);
  return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
}

export function applyEase(u: number, ease: EaseType = 'smooth'): number {
  const x = clamp(u);
  switch (ease) {
    case 'linear':
      return x;
    case 'hold':
      return 0;
    case 'out':
      return 1 - (1 - x) ** 3;
    case 'back':
      return eback(x);
    case 'smooth':
    default:
      return x * x * (3 - 2 * x);
  }
}

export function evalKeyframe(
  raw: AnimatableNumber | undefined,
  t: number,
  fallback: number,
  ease: EaseType = 'smooth'
): number {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === 'number') return raw;
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  if (t <= raw[0][0]) return raw[0][1];
  for (let i = 0; i < raw.length - 1; i++) {
    const [x, y] = raw[i];
    const [z, w] = raw[i + 1];
    if (t <= z) {
      const span = z - x;
      const u = span > 0 ? (t - x) / span : 1;
      return y + (w - y) * applyEase(u, ease);
    }
  }
  return raw[raw.length - 1][1];
}

export function isRtlText(txt: string): boolean {
  return /[\u0590-\u08FF]/.test(txt || '');
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function fmtNum(n: number, rtl = true): string {
  const s = String(n).padStart(2, '0');
  if (!rtl) return s;
  return s.replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export function formatTimecode(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const hundredths = Math.floor((clamped - Math.floor(clamped)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )}.${String(hundredths).padStart(2, '0')}`;
}

export function getSceneStarts(project: StudioProject): {
  starts: number[];
  total: number;
} {
  const starts: number[] = [];
  let acc = 0;
  for (const sc of project.scenes) {
    starts.push(acc);
    acc += Math.max(0.2, Number(sc.dur) || 3);
  }
  return { starts, total: Math.max(0.2, acc) };
}

export function resolveAutoTransition(
  scenes: StudioScene[],
  index: number,
  lastKind: string
): string {
  const curr = scenes[index];
  const explicit = curr.transition || (curr.clean ? 'auto' : 'cut');
  if (explicit !== 'auto') return explicit;
  if (index === 0) return 'cut';
  const prev = scenes[index - 1];
  const tags = new Set<string>();
  for (const l of [...(curr.layers || []), ...(prev.layers || [])]) {
    if (l.kind) tags.add(l.kind);
  }
  let chosen = 'fade';
  if (tags.has('hud')) chosen = 'scan';
  else if (tags.has('3d')) chosen = 'zoom';
  else if (tags.has('spectrum')) chosen = 'sweep';
  else if (tags.has('route')) chosen = 'ink';
  if (chosen === lastKind) chosen = 'slide';
  return chosen;
}

export function collectSubtitleCues(project: StudioProject): SubtitleCue[] {
  const { starts } = getSceneStarts(project);
  const bpm = project.bpm || 120;
  const cues: SubtitleCue[] = [];

  for (let i = 0; i < project.scenes.length; i++) {
    const s = project.scenes[i];
    const start = starts[i];
    const end = start + Math.max(0.2, s.dur);
    if (s.subtitle?.trim()) {
      cues.push({ start, end, text: s.subtitle.trim() });
    }
    for (const t of s.tracks || []) {
      const offset =
        t.frame !== undefined
          ? t.frame / (project.fps || 30)
          : t.beat !== undefined
          ? (t.beat * 60) / bpm
          : t.at || 0;
      const line = (t.caption || t.say || '').trim();
      if (line) {
        const dur = t.dur ?? Math.min(end - (start + offset), Math.max(1.2, line.length * 0.08));
        cues.push({ start: start + offset, end: start + offset + dur, text: line });
      }
    }
  }

  for (const t of project.tracks || []) {
    const line = (t.caption || t.say || '').trim();
    if (!line) continue;
    const start =
      t.frame !== undefined
        ? t.frame / (project.fps || 30)
        : t.beat !== undefined
        ? (t.beat * 60) / bpm
        : t.at || 0;
    const dur = t.dur ?? Math.max(1.4, line.length * 0.08);
    cues.push({ start, end: start + dur, text: line });
  }

  return cues.sort((a, b) => a.start - b.start);
}

function formatStamp(x: number, sep: ',' | '.'): string {
  const msTotal = Math.max(0, Math.round(x * 1000));
  const ms = msTotal % 1000;
  const sTotal = Math.floor(msTotal / 1000);
  const s = sTotal % 60;
  const mTotal = Math.floor(sTotal / 60);
  const m = mTotal % 60;
  const h = Math.floor(mTotal / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(
    s
  ).padStart(2, '0')}${sep}${String(ms).padStart(3, '0')}`;
}

export function buildSrt(cues: SubtitleCue[]): string {
  return cues
    .map(
      (c, i) =>
        `${i + 1}\n${formatStamp(c.start, ',')} --> ${formatStamp(
          c.end,
          ','
        )}\n${c.text}\n`
    )
    .join('\n');
}

export function buildVtt(cues: SubtitleCue[]): string {
  const body = cues
    .map(
      (c, i) =>
        `${i + 1}\n${formatStamp(c.start, '.')} --> ${formatStamp(
          c.end,
          '.'
        )}\n${c.text}\n`
    )
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

export function computeQcReport(project: StudioProject): QcReport {
  const [width, height] = resolveCanvasSize(project.format);
  const fps = Math.max(1, Math.min(120, Math.round(project.fps || 30)));
  const { starts, total } = getSceneStarts(project);
  const totalFrames = Math.round(total * fps);
  const cuts = [...starts.map((s) => Math.round(s * fps)), totalFrames];
  const transitions: string[] = [];
  const warnings: string[] = [];

  let last = '';
  for (let i = 0; i < project.scenes.length; i++) {
    const tr = resolveAutoTransition(project.scenes, i, last);
    last = tr;
    transitions.push(i === 0 ? 'start' : tr);
    const sc = project.scenes[i];
    if (sc.dur < 1.8) {
      warnings.push(`سکانس ${i + 1}: زمان ${sc.dur.toFixed(1)} ثانیه ممکن است برای خواندن کوتاه باشد.`);
    }
    if (sc.dur > 6) {
      warnings.push(`سکانس ${i + 1}: زمان ${sc.dur.toFixed(1)} ثانیه طولانی است.`);
    }
    for (const l of sc.layers || []) {
      if (l.text && l.text.split(/\s+/).length > 9) {
        warnings.push(`سکانس ${i + 1}: متن لایه بیش از ۹ کلمه است؛ بهتر است خلاصه‌تر شود.`);
      }
      if (l.kind === '3d' && Math.max(width, height) > 1920) {
        warnings.push(`سکانس ${i + 1}: رندر سه‌بعدی در رزولوشن بالاتر از 1080p فشار حافظه را بالا می‌برد.`);
      }
    }
    if (sc.head) {
      const lines = Array.isArray(sc.head) ? sc.head : [sc.head];
      for (const line of lines) {
        if (line.split(/\s+/).length > 5) {
          warnings.push(`سکانس ${i + 1}: تیتر کلاسیک بیش از ۵ کلمه دارد.`);
        }
      }
    }
  }

  if (project.scenes.length > 12) {
    warnings.push(`تعداد سکانس‌ها (${project.scenes.length}) برای ریلز زیاد است.`);
  }
  if (total > 60) {
    warnings.push(`مدت کل (${total.toFixed(1)} ثانیه) بیش از ۶۰ ثانیه است.`);
  }

  const px = width * height;
  const cues = collectSubtitleCues(project);

  return {
    width,
    height,
    fps,
    totalDuration: total,
    totalFrames,
    sceneCount: project.scenes.length,
    cuts,
    transitions,
    estimatedH264MB: Number(((px * totalFrames * 0.09) / 8e6).toFixed(2)),
    estimated2dSeconds: Number(((px * totalFrames) / 15e6).toFixed(1)),
    warnings,
    subtitleCount: cues.length,
  };
}
