import { StudioLayer, StudioProject, StudioScene } from '../types/studio';
import { resolveCanvasSize, resolvePalette } from '../data/presets';
import {
  clamp,
  eback,
  eio,
  eo3,
  eo5,
  evalKeyframe,
  fmtNum,
  getSceneStarts,
  isRtlText,
  resolveAutoTransition,
} from './timeline';
import { computeMouthLevel, computeProceduralBands } from './audioEngine';
import { StudioStage3D } from './stage3d';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgba(hex: string, alpha = 1): string {
  const clean = hex.replace('#', '');
  if (clean.length === 8) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = (parseInt(clean.slice(6, 8), 16) / 255) * alpha;
    return `rgba(${r},${g},${b},${a})`;
  }
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${alpha})`;
}

// Legacy vector icon coordinates ported from engine.py
function circlePts(cx: number, cy: number, r: number, n = 40): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    out.push([cx + r * Math.cos((Math.PI * 2 * i) / n), cy + r * Math.sin((Math.PI * 2 * i) / n)]);
  }
  return out;
}

function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, n = 22): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const rad = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    out.push([cx + r * Math.cos(rad), cy + r * Math.sin(rad)]);
  }
  return out;
}

export const LEGACY_ICONS: Record<string, Array<Array<[number, number]>>> = {
  spark: [[ [50, 6], [50, 94] ], [ [6, 50], [94, 50] ], [ [23, 23], [77, 77] ], [ [77, 23], [23, 77] ], circlePts(50, 50, 26)],
  camera: [[ [14, 32], [86, 32], [86, 73], [14, 73], [14, 32] ], circlePts(50, 52.5, 13), [ [37, 32], [37, 19], [63, 19], [63, 32] ], circlePts(26, 41, 2.5, 12)],
  video: [[ [12, 34], [60, 34], [60, 66], [12, 66], [12, 34] ], [ [66, 44], [88, 32], [88, 68], [66, 56] ], circlePts(36, 50, 8)],
  doc: [[ [24, 10], [76, 10], [76, 90], [24, 90], [24, 10] ], [ [35, 33], [65, 33] ], [ [35, 47], [65, 47] ], [ [35, 61], [54, 61] ]],
  route: [[ [16, 84], [24, 58], [54, 40], [86, 22] ], circlePts(16, 84, 6.5, 20), circlePts(54, 40, 5, 20), circlePts(86, 22, 7.5, 20)],
  dumbbell: [[ [36, 50], [64, 50] ], [ [29, 33], [29, 67] ], [ [21, 39], [21, 61] ], [ [71, 33], [71, 67] ], [ [79, 39], [79, 61] ], [ [13, 45], [13, 55] ], [ [87, 45], [87, 55] ]],
  plate: [circlePts(44, 58, 26, 40), [ [44, 32], [44, 21], [52, 14], [63, 14], [63, 25], [52, 27], [52, 14] ], [ [78, 26], [78, 78] ], [ [84, 26], [84, 78] ]],
  pulse: [circlePts(50, 50, 38, 44), [ [14, 52], [32, 52], [40, 30], [50, 72], [58, 44], [64, 52], [86, 52] ]],
  chart: [[ [18, 16], [18, 84], [90, 84] ], [ [33, 84], [33, 62] ], [ [48, 84], [48, 50] ], [ [63, 84], [63, 56] ], [ [78, 84], [78, 38] ], [ [28, 44], [46, 30], [60, 36], [82, 16] ], [ [70, 16], [82, 16], [82, 28] ]],
  arrow: [[ [22, 78], [74, 26] ], [ [52, 26], [74, 26], [74, 48] ], [ [22, 78], [22, 30] ], [ [22, 78], [70, 78] ]],
  trophy: [[ [32, 16], [68, 16], [68, 46], [32, 46], [32, 16] ], arcPts(26, 30, 10, 90, 270), arcPts(74, 30, 10, -90, 90), [ [50, 46], [50, 70] ], [ [36, 82], [64, 82] ]],
  target: [circlePts(50, 50, 40, 40), circlePts(50, 50, 24, 32), circlePts(50, 50, 7, 16)],
  clock: [circlePts(50, 50, 40, 40), [ [50, 26], [50, 52], [68, 62] ]],
  shield: [[ [50, 10], [84, 24], [84, 52], [50, 90], [16, 52], [16, 24], [50, 10] ], [ [36, 50], [46, 62], [66, 38] ]],
  check: [circlePts(50, 50, 40, 40), [ [30, 52], [44, 66], [70, 34] ]],
  globe: [circlePts(50, 50, 40, 40), [ [10, 50], [90, 50] ], [ [50, 10], [36, 50], [50, 90] ], [ [50, 10], [64, 50], [50, 90] ]],
  star: [[ [50, 8], [61, 38], [92, 38], [67, 57], [76, 88], [50, 70], [24, 88], [33, 57], [8, 38], [39, 38], [50, 8] ]],
  bolt: [[ [56, 8], [28, 54], [48, 54], [42, 92], [72, 44], [52, 44], [56, 8] ]],
};

export interface RenderOptions {
  liveSpectrum?: Uint8Array | null;
  mediaMap?: Record<string, HTMLImageElement | HTMLVideoElement>;
  stage3d?: StudioStage3D | null;
}

export class StudioRenderer2D {
  private bufA: HTMLCanvasElement;
  private bufB: HTMLCanvasElement;
  private bufFx: HTMLCanvasElement;
  private ctxA: CanvasRenderingContext2D;
  private ctxB: CanvasRenderingContext2D;
  private ctxFx: CanvasRenderingContext2D;
  private stage3d: StudioStage3D;

  constructor() {
    this.bufA = document.createElement('canvas');
    this.bufB = document.createElement('canvas');
    this.bufFx = document.createElement('canvas');
    this.ctxA = this.bufA.getContext('2d')!;
    this.ctxB = this.bufB.getContext('2d')!;
    this.ctxFx = this.bufFx.getContext('2d')!;
    this.stage3d = new StudioStage3D();
  }

  public dispose(): void {
    this.stage3d.dispose();
  }

  private ensureBuffers(w: number, h: number): void {
    if (this.bufA.width !== w || this.bufA.height !== h) {
      this.bufA.width = this.bufB.width = this.bufFx.width = w;
      this.bufA.height = this.bufB.height = this.bufFx.height = h;
    }
  }

  private drawLegacyScene(
    ctx: CanvasRenderingContext2D,
    project: StudioProject,
    sc: StudioScene,
    index: number,
    tl: number,
    tAbs: number,
    w: number,
    h: number
  ): void {
    const pal = resolvePalette(project);
    const L = Math.min(w, h);
    const m = L * 0.096;
    const right = w - m;
    const left = m;
    const rtl =
      project.lang !== 'en' &&
      isRtlText(
        `${Array.isArray(sc.head) ? sc.head.join(' ') : sc.head || ''} ${
          sc.body || ''
        } ${sc.eyebrow || ''}`
      );

    // Background gradient + glow blobs
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, pal.bg_top);
    bgGrad.addColorStop(1, pal.bg_bot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const g1 = ctx.createRadialGradient(
      w * (0.72 + 0.08 * Math.sin(tAbs * 0.5)),
      h * (0.12 + 0.04 * Math.cos(tAbs * 0.4)),
      0,
      w * 0.72,
      h * 0.12,
      L * 0.7
    );
    g1.addColorStop(0, hexToRgba(pal.accent, 0.14));
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    // Subtle moving grid
    const step = Math.max(32, Math.round(L * 0.089));
    const ox = (tAbs * 9) % step;
    const oy = (tAbs * 6) % step;
    ctx.strokeStyle =
      pal.bg_top.toLowerCase().startsWith('#f') || pal.bg_top.toLowerCase() === '#ffffff'
        ? 'rgba(0,0,0,0.045)'
        : 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -step; x < w + step; x += step) {
      ctx.moveTo(x + ox, 0);
      ctx.lineTo(x + ox, h);
    }
    for (let y = -step; y < h + step; y += step) {
      ctx.moveTo(0, y + oy);
      ctx.lineTo(w, y + oy);
    }
    ctx.stroke();

    const iconCy = h * 0.39;
    const iconSize = L * 0.3;

    // Rotating dotted rings
    if (project.show_ring !== false) {
      const rp = clamp(tl / 0.9);
      ctx.save();
      ctx.translate(w / 2, iconCy);
      for (let k = 0; k < 3; k++) {
        const r = iconSize * (0.7 + k * 0.085);
        ctx.strokeStyle = hexToRgba(pal.accent, (k === 0 ? 0.22 : 0.12) * rp);
        ctx.lineWidth = k === 0 ? Math.max(1.5, L * 0.003) : Math.max(1, L * 0.002);
        const seg = 18 + k * 5;
        const rot = tAbs * 0.45 * (k % 2 === 0 ? 1 : -1);
        for (let a = 0; a < 360; a += seg) {
          ctx.beginPath();
          ctx.arc(0, 0, r, (a * Math.PI) / 180 + rot, ((a + seg * 0.45) * Math.PI) / 180 + rot);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Animated stroke icon
    const iconName = sc.icon && LEGACY_ICONS[sc.icon] ? sc.icon : 'spark';
    const paths = LEGACY_ICONS[iconName];
    if (paths) {
      const prog = eo5(clamp((tl - 0.06) / 0.95));
      const scFactor = iconSize / 100;
      ctx.save();
      ctx.translate(w / 2 - iconSize / 2, iconCy - iconSize / 2);
      ctx.strokeStyle = pal.accent;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, iconSize * 0.03);
      ctx.shadowColor = pal.accent;
      ctx.shadowBlur = iconSize * 0.08;
      let budget = prog * paths.length;
      for (const path of paths) {
        if (budget <= 0) break;
        const frac = Math.min(1, budget);
        budget -= frac;
        const count = Math.max(2, Math.round(path.length * frac));
        ctx.beginPath();
        for (let k = 0; k < count; k++) {
          const px = path[k][0] * scFactor;
          const py = path[k][1] * scFactor;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Number badge
    const eyebrowY = iconCy - iconSize * 0.93;
    if (project.show_numbers !== false && sc.num !== false) {
      const bp = eback(clamp((tl - 0.05) / 0.6), 1.1);
      if (bp > 0) {
        const label = fmtNum(index + 1, rtl);
        const fSize = L * 0.03;
        ctx.font = `700 ${fSize}px Vazirmatn, sans-serif`;
        const tw = ctx.measureText(label).width;
        const bw = tw + L * 0.045 * clamp(bp);
        const bh = L * 0.052 * clamp(bp);
        const bx = rtl ? right - bw : left;
        const by = eyebrowY - L * 0.1 - bh / 2;
        ctx.strokeStyle = hexToRgba(pal.accent, 0.55 * clamp(bp));
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, bh / 2);
        ctx.stroke();
        ctx.fillStyle = hexToRgba(pal.accent, clamp(bp));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + bw / 2, by + bh / 2 + 1);
      }
    }

    // Eyebrow
    if (sc.eyebrow) {
      const pe = eo3(clamp((tl - 0.12) / 0.55));
      ctx.save();
      ctx.globalAlpha = pe;
      ctx.font = `700 ${L * 0.031}px Vazirmatn, sans-serif`;
      ctx.fillStyle = pal.accent;
      ctx.textAlign = rtl ? 'right' : 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.fillText(sc.eyebrow, rtl ? right : left, eyebrowY + (1 - pe) * 16);
      ctx.restore();
    }

    // Headline lines with *accent* words
    const headLines = Array.isArray(sc.head) ? sc.head : sc.head ? [sc.head] : [];
    const headSize = L * 0.078;
    const lh = headSize * 1.3;
    const headY = h * 0.555;
    ctx.font = `900 ${headSize}px Vazirmatn, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    ctx.direction = rtl ? 'rtl' : 'ltr';

    for (let li = 0; li < headLines.length; li++) {
      const tokens = headLines[li].split(' ');
      let cursor = rtl ? right : left;
      const spaceW = ctx.measureText(' ').width;
      for (let ti = 0; ti < tokens.length; ti++) {
        const raw = tokens[ti];
        const isAccent = raw.startsWith('*') && raw.endsWith('*') && raw.length > 2;
        const word = isAccent ? raw.slice(1, -1) : raw;
        const p = eo3(clamp((tl - 0.25 - li * 0.14 - ti * 0.07) / 0.52));
        if (p > 0) {
          ctx.save();
          ctx.globalAlpha = clamp(p * 1.1);
          ctx.fillStyle = isAccent ? pal.accent : pal.text;
          ctx.textAlign = rtl ? 'right' : 'left';
          ctx.fillText(word, cursor, headY + li * lh + (1 - p) * 28);
          ctx.restore();
        }
        const ww = ctx.measureText(word).width;
        cursor += rtl ? -(ww + spaceW) : ww + spaceW;
      }
    }

    // Accent bar
    const headBottom = headY + Math.max(0, headLines.length - 1) * lh;
    const pu = eo5(clamp((tl - 0.65) / 0.5));
    if (pu > 0) {
      const bw = L * 0.15 * pu;
      const by = headBottom + headSize * 0.42;
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.roundRect(rtl ? right - bw : left, by, bw, Math.max(4, L * 0.008), 4);
      ctx.fill();
    }

    // Body copy
    const bodyTop = headBottom + headSize * 1.35;
    if (sc.body) {
      const pb = eo3(clamp((tl - 0.72) / 0.6));
      ctx.save();
      ctx.globalAlpha = pb;
      ctx.font = `400 ${L * 0.04}px Vazirmatn, sans-serif`;
      ctx.fillStyle = pal.muted;
      ctx.textAlign = rtl ? 'right' : 'left';
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.fillText(sc.body, rtl ? right : left, bodyTop + (1 - pb) * 18, right - left);
      ctx.restore();
    }

    // CTA capsule
    if (sc.cta) {
      const pc = eback(clamp((tl - 0.85) / 0.6), 1.15);
      if (pc > 0) {
        const fSize = L * 0.044;
        ctx.font = `800 ${fSize}px Vazirmatn, sans-serif`;
        const tw = ctx.measureText(sc.cta).width;
        const padX = L * 0.05;
        const padY = L * 0.025;
        const cw = (tw + padX * 2) * clamp(pc);
        const ch = fSize + padY * 2;
        const cx = rtl ? right - cw : left;
        const cy = bodyTop + L * 0.065;
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cw, ch, ch / 2);
        ctx.fill();
        if (pc > 0.45) {
          ctx.fillStyle = pal.bg_bot;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sc.cta, cx + cw / 2, cy + ch / 2 + 1);
        }
      }
    }

    // Top brand header & bottom progress line
    const brandText = project.brand?.text || project.style?.brand?.text;
    if (brandText) {
      ctx.save();
      ctx.font = `700 ${L * 0.028}px Vazirmatn, sans-serif`;
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'right';
      ctx.fillText(brandText, right - 22, h * 0.052);
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(right - 7, h * 0.045, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (project.show_progress !== false) {
      const { total } = getSceneStarts(project);
      const yBar = h * 0.957;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(left, yBar);
      ctx.lineTo(right, yBar);
      ctx.stroke();

      const progX = left + (right - left) * clamp(tAbs / total);
      ctx.strokeStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(left, yBar);
      ctx.lineTo(progX, yBar);
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(progX, yBar, 5, 0, Math.PI * 2);
      ctx.fill();

      if (project.show_counter !== false) {
        ctx.font = `600 ${L * 0.026}px Vazirmatn, sans-serif`;
        ctx.fillStyle = pal.muted;
        ctx.textAlign = rtl ? 'right' : 'left';
        const lab = rtl
          ? `${fmtNum(index + 1, true)} از ${fmtNum(project.scenes.length, true)}`
          : `${fmtNum(index + 1, false)} / ${fmtNum(project.scenes.length, false)}`;
        ctx.fillText(lab, rtl ? right : left, yBar - h * 0.02);
      }
    }
  }

  private drawSpecialLayer(
    ctx: CanvasRenderingContext2D,
    project: StudioProject,
    d: StudioLayer,
    u: number,
    tAbs: number,
    w: number,
    h: number,
    options: RenderOptions
  ): void {
    const pal = resolvePalette(project);
    const L = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;
    const r = L * 0.31;
    const c = d.color || pal.accent;
    const n = d.count ?? 64;
    const rng = seededRand(d.seed ?? 84);
    const kind = d.kind;

    if (kind === 'hud') {
      ctx.save();
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(1.2, L / 340);
      for (let i = 0; i < 60; i++) {
        const a = (Math.PI * 2 * i) / 60 + u * 0.16;
        const inner = r * (i % 5 === 0 ? 0.87 : 0.95);
        ctx.beginPath();
        ctx.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
        ctx.lineTo(cx + inner * Math.cos(a), cy + inner * Math.sin(a));
        ctx.stroke();
      }
      ctx.lineWidth = Math.max(2, L / 155);
      for (let i = 0; i < 4; i++) {
        const z = r * (0.54 + i * 0.105);
        const startDeg = u * (i % 2 === 0 ? -44 : 56) + i * 92;
        for (const offset of [0, 180]) {
          ctx.beginPath();
          ctx.arc(
            cx,
            cy,
            z,
            ((startDeg + offset) * Math.PI) / 180,
            ((startDeg + offset + 65) * Math.PI) / 180
          );
          ctx.stroke();
        }
      }
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy);
      ctx.lineTo(cx + 10, cy);
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx, cy + 10);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (
      kind === 'particles' ||
      kind === 'rain' ||
      kind === 'snow' ||
      kind === 'sparks' ||
      kind === 'fire' ||
      kind === 'smoke' ||
      kind === 'bokeh'
    ) {
      ctx.save();
      if (kind === 'smoke' || kind === 'bokeh' || kind === 'fire') {
        ctx.filter = `blur(${Math.max(4, Math.round(L * 0.024))}px)`;
      }
      for (let i = 0; i < n; i++) {
        const v = 0.05 + rng() * 0.16;
        let a = rng() * w;
        const f = (rng() + u * v * (kind === 'rain' ? 5 : 1)) % 1;
        let b = h * (kind === 'rain' || kind === 'snow' ? f : 1 - f);
        a += Math.sin(i + u) * w * 0.025;
        let rad = 1.5 + v * L * 0.018;

        if (kind === 'rain') {
          ctx.strokeStyle = 'rgba(167,195,236,0.65)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(a, b);
          ctx.lineTo(a - 4, b + L * 0.055);
          ctx.stroke();
          continue;
        }
        if (kind === 'fire' || kind === 'smoke' || kind === 'sparks') {
          a = cx + (a - cx) * (0.22 + f * 0.42);
          b = h * (0.96 - f * 0.75);
          rad =
            kind === 'fire'
              ? Math.max(2, L * 0.042 * (1 - f))
              : kind === 'smoke'
              ? L * 0.085
              : rad;
          ctx.fillStyle =
            kind === 'smoke'
              ? `rgba(172,190,210,${0.42 * (1 - f)})`
              : `rgba(255,${Math.round(75 + 160 * f)},36,${0.9 * (1 - f)})`;
        } else {
          if (kind === 'bokeh') rad *= 5.5;
          ctx.fillStyle = c;
        }
        ctx.beginPath();
        ctx.arc(a, b, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === 'route') {
      const pts = (d.points || [
        [0.12, 0.72],
        [0.34, 0.34],
        [0.62, 0.62],
        [0.88, 0.22],
      ]).map(([px, py]) => [w * px, h * py] as [number, number]);
      const p = Math.min(1, u / (d.reveal ?? 2)) * (pts.length - 1);
      const idx = Math.min(Math.floor(p), pts.length - 2);
      const frac = p - idx;
      const hx = pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * frac;
      const hy = pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * frac;
      ctx.save();
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(2.5, L / 130);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= idx; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      // waypoints
      for (let i = 0; i < pts.length; i++) {
        ctx.fillStyle = i <= idx ? c : hexToRgba(c, 0.3);
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], Math.max(4, L * 0.011), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(6, L * 0.015), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (kind === 'bars' || kind === 'spectrum') {
      const vals =
        kind === 'bars'
          ? d.values || [0.28, 0.56, 0.38, 0.92, 0.72, 1.0]
          : computeProceduralBands(project, tAbs, 20, options.liveSpectrum);
      const grow = Math.min(1, u * 2.2);
      ctx.save();
      ctx.fillStyle = c;
      const barSpan = (w * 0.76) / vals.length;
      const barW = (w * 0.54) / vals.length;
      for (let i = 0; i < vals.length; i++) {
        const bx = w * 0.12 + i * barSpan;
        const bh = Math.max(4, L * 0.38 * vals[i] * grow);
        const by = h * 0.72 - bh;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, bh, 3);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === 'bot') {
      const op = computeMouthLevel(project, tAbs);
      const by = cy + Math.sin(4 * u) * L * 0.015;
      ctx.save();
      ctx.fillStyle = '#143244';
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(2.5, L * 0.006);
      ctx.beginPath();
      ctx.roundRect(cx - r, by - 0.68 * r, r * 2, 1.36 * r, r * 0.4);
      ctx.fill();
      ctx.stroke();

      const blink = u % 2.2 < 0.11;
      for (const ex of [cx - r * 0.4, cx + r * 0.4]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        if (blink) {
          ctx.roundRect(ex - r * 0.12, by - r * 0.18, r * 0.24, r * 0.04, 4);
        } else {
          ctx.arc(ex, by - r * 0.16, r * 0.12, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      const mh = r * (0.04 + 0.26 * op);
      ctx.beginPath();
      ctx.roundRect(cx - 0.2 * r, by + 0.27 * r - mh / 2, 0.4 * r, mh, mh / 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (kind === 'flare') {
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.15);
      grad.addColorStop(0, 'rgba(255,244,214,0.95)');
      grad.addColorStop(0.28, 'rgba(255,190,98,0.52)');
      grad.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      const beam = ctx.createLinearGradient(0, cy, w, cy);
      beam.addColorStop(0, 'rgba(255,230,180,0)');
      beam.addColorStop(0.5, 'rgba(255,230,180,0.75)');
      beam.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, cy - 2, w, 4);
      ctx.restore();
      return;
    }

    if (kind === 'god_rays') {
      ctx.save();
      ctx.translate(cx, -h * 0.1);
      for (let i = 0; i < 8; i++) {
        const ang = -0.75 + i * 0.21 + Math.sin(tAbs * 0.5 + i) * 0.04;
        ctx.save();
        ctx.rotate(ang);
        const grad = ctx.createLinearGradient(0, 0, 0, h * 1.4);
        grad.addColorStop(0, hexToRgba(c, 0.24));
        grad.addColorStop(1, hexToRgba(c, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(20, 0);
        ctx.lineTo(140, h * 1.4);
        ctx.lineTo(-140, h * 1.4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (kind === 'light_trails') {
      ctx.save();
      for (let i = 0; i < 12; i++) {
        const yPos = ((i + 0.5) / 12) * h;
        const speed = 180 + (i % 4) * 110;
        const xPos = ((tAbs * speed + i * 190) % (w + 300)) - 150;
        const len = 110 + (i % 3) * 60;
        const grad = ctx.createLinearGradient(xPos - len, yPos, xPos, yPos);
        grad.addColorStop(0, hexToRgba(c, 0));
        grad.addColorStop(1, hexToRgba(c, 0.85));
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(2, L * 0.005);
        ctx.beginPath();
        ctx.moveTo(xPos - len, yPos);
        ctx.lineTo(xPos, yPos);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (kind === 'counter') {
      const val = evalKeyframe(d.value, u, 100, d.ease || 'out');
      const display = `${d.prefix || ''}${Math.round(val).toLocaleString('en-US')}${d.suffix || ''}`;
      ctx.save();
      ctx.font = `900 ${L * 0.16}px JetBrains Mono, Vazirmatn, sans-serif`;
      ctx.fillStyle = c;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(display, cx, cy);
      if (d.label) {
        ctx.font = `600 ${L * 0.04}px Vazirmatn, sans-serif`;
        ctx.fillStyle = pal.text;
        ctx.fillText(d.label, cx, cy + L * 0.12);
      }
      ctx.restore();
      return;
    }

    if (kind === 'icon' && d.icon && LEGACY_ICONS[d.icon]) {
      const paths = LEGACY_ICONS[d.icon];
      const scFactor = (L * 0.34) / 100;
      const off = (L * 0.34) / 2;
      ctx.save();
      ctx.translate(cx - off, cy - off);
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(3, L * 0.01);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const path of paths) {
        ctx.beginPath();
        path.forEach(([px, py], i) =>
          i === 0
            ? ctx.moveTo(px * scFactor, py * scFactor)
            : ctx.lineTo(px * scFactor, py * scFactor)
        );
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (kind === '3d') {
      const st = options.stage3d || this.stage3d;
      const sceneDur = Math.max(0.2, d.end ?? 3.2);
      const uNorm = clamp(u / sceneDur);
      const webglCanvas = st.renderLayer(d, uNorm, w, h);
      if (webglCanvas) {
        const drawSize = Math.min(w, h) * 0.96;
        ctx.drawImage(
          webglCanvas,
          (w - drawSize) / 2,
          (h - drawSize) / 2,
          drawSize,
          drawSize
        );
      }
    }
  }

  private drawTextLayer(
    ctx: CanvasRenderingContext2D,
    d: StudioLayer,
    u: number,
    w: number,
    h: number
  ): void {
    let text = d.text || '';
    if (!text) return;
    const mode = d.type || 'static';
    const rtl =
      d.direction ? d.direction === 'rtl' : isRtlText(text);
    const L = Math.min(w, h);
    let fontSize = Math.max(10, L * (d.size ?? 0.085));
    const weightMap = { reg: '400', bold: '700', black: '900' };
    const weight = weightMap[d.weight || 'black'];

    ctx.save();
    ctx.font = `${weight} ${fontSize}px Vazirmatn, sans-serif`;
    const fullW = ctx.measureText(text).width;
    if (fullW > w * 0.92) {
      fontSize = Math.max(10, (fontSize * w * 0.92) / fullW);
      ctx.font = `${weight} ${fontSize}px Vazirmatn, sans-serif`;
    }

    const revealDur = Math.max(0.1, d.reveal ?? 0.85);
    const p = clamp(u / revealDur);

    if (mode === 'type') {
      text = text.slice(0, Math.ceil(text.length * p));
    } else if (mode === 'words') {
      const words = text.split(/\s+/);
      text = words.slice(0, Math.ceil(words.length * p)).join(' ');
    }

    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const color = d.color || '#ffffff';

    if (mode === 'kinetic') {
      const scalePop = eback(p, 1.35);
      ctx.scale(scalePop, scalePop);
      ctx.globalAlpha *= clamp(p * 1.3);
    } else if (mode === 'shatter') {
      const scatter = (1 - eo3(p)) * 18;
      ctx.translate(Math.sin(p * 24) * scatter, -scatter * 0.4);
      ctx.globalAlpha *= clamp(p * 1.4);
    }

    if (mode === 'extrude') {
      ctx.fillStyle = '#435367';
      const depth = Math.max(2, Math.round(fontSize / 10));
      for (let n = depth; n > 0; n--) {
        ctx.fillText(text, n, n);
      }
    }

    if (mode === 'neon') {
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(10, fontSize * 0.32);
    } else if (mode === 'glass') {
      const grad = ctx.createLinearGradient(0, -fontSize / 2, 0, fontSize / 2);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.5, hexToRgba(color, 0.45));
      grad.addColorStop(1, 'rgba(255,255,255,0.85)');
      ctx.fillStyle = grad;
      ctx.fillText(text, 0, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeText(text, 0, 0);
      ctx.restore();
      return;
    } else if (mode === 'metal') {
      const grad = ctx.createLinearGradient(0, -fontSize / 2, 0, fontSize / 2);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.45, '#94a3b8');
      grad.addColorStop(0.55, '#334155');
      grad.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = grad;
      ctx.fillText(text, 0, 0);
      ctx.restore();
      return;
    }

    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  private renderScene(
    ctx: CanvasRenderingContext2D,
    project: StudioProject,
    sc: StudioScene,
    index: number,
    tl: number,
    tAbs: number,
    w: number,
    h: number,
    options: RenderOptions
  ): void {
    ctx.save();
    ctx.clearRect(0, 0, w, h);

    if (!sc.clean) {
      this.drawLegacyScene(ctx, project, sc, index, tl, tAbs, w, h);
    } else {
      const pal = resolvePalette(project);
      ctx.fillStyle = sc.bg || pal.bg_top;
      ctx.fillRect(0, 0, w, h);
    }

    for (const d of sc.layers || []) {
      const start = d.start ?? 0;
      const end = d.end ?? 1e9;
      if (tl < start || tl >= end) continue;
      const u = tl - start;
      const ease = d.ease || 'smooth';

      const opacity = clamp(evalKeyframe(d.opacity, u, 1, ease));
      const scale = evalKeyframe(d.scale, u, 1, ease);
      const angle = evalKeyframe(d.angle, u, 0, ease);
      const x = w * evalKeyframe(d.x, u, 0.5, ease);
      const y = h * evalKeyframe(d.y, u, 0.5, ease);
      if (scale <= 0 || opacity <= 0) continue;

      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(x, y);
      if (angle) ctx.rotate((angle * Math.PI) / 180);
      if (scale !== 1) ctx.scale(scale, scale);

      if (d.text !== undefined) {
        this.drawTextLayer(ctx, d, u, w, h);
      } else if (d.shape) {
        const pal = resolvePalette(project);
        const bw = Math.max(2, w * evalKeyframe(d.w, u, 0.2, ease));
        const bh = Math.max(2, h * evalKeyframe(d.h, u, 0.2, ease));
        ctx.fillStyle = d.color || pal.accent;
        ctx.beginPath();
        if (d.shape === 'circle') {
          ctx.ellipse(0, 0, bw / 2, bh / 2, 0, 0, Math.PI * 2);
        } else {
          ctx.roundRect(-bw / 2, -bh / 2, bw, bh, Math.min(bw, bh) * 0.25);
        }
        ctx.fill();
      } else if (d.src && options.mediaMap?.[d.src]) {
        const media = options.mediaMap[d.src];
        const mw =
          media instanceof HTMLVideoElement
            ? media.videoWidth || w
            : media.naturalWidth || w;
        const mh =
          media instanceof HTMLVideoElement
            ? media.videoHeight || h
            : media.naturalHeight || h;
        if (mw > 0 && mh > 0) {
          const isCover = d.fit !== 'contain';
          const ratio = isCover
            ? Math.max(w / mw, h / mh)
            : Math.min(w / mw, h / mh);
          const dw = mw * ratio;
          const dh = mh * ratio;
          const fx = evalKeyframe(d.focus_x, u, 0.5, ease);
          const fy = evalKeyframe(d.focus_y, u, 0.5, ease);
          const drawX = -w / 2 + (w - dw) * fx;
          const drawY = -h / 2 + (h - dh) * fy;
          ctx.drawImage(media, drawX, drawY, dw, dh);
        }
      } else if (d.kind) {
        // draw special layer centered at local 0,0
        ctx.translate(-w / 2, -h / 2);
        this.drawSpecialLayer(
          ctx,
          project,
          { ...d, end: sc.dur },
          u,
          tAbs,
          w,
          h,
          options
        );
      }

      ctx.restore();
    }

    // Scene FX chain
    const fxList = sc.fx ?? project.style?.fx ?? [];
    this.applySceneFx(ctx, sc, fxList, tl, w, h);

    // Burn-in dual-language subtitles
    if (sc.subtitle) {
      const L = Math.min(w, h);
      const lines = sc.subtitle.split('\n').filter(Boolean);
      const subY = h * (sc.subtitle_y ?? 0.84);
      const fSize = Math.max(12, L * 0.042);
      ctx.font = `700 ${fSize}px Vazirmatn, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const dir =
          sc.directions?.[i] || (isRtlText(line) ? 'rtl' : 'ltr');
        ctx.direction = dir;
        const tw = ctx.measureText(line).width;
        const padX = fSize * 0.55;
        const boxH = fSize * 1.48;
        const yPos = subY + i * (L * 0.064) + Math.max(0, 0.22 - tl) * 28;
        ctx.fillStyle = 'rgba(8,16,26,0.82)';
        ctx.beginPath();
        ctx.roundRect(w / 2 - tw / 2 - padX, yPos - boxH / 2, tw + padX * 2, boxH, 6);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(line, w / 2, yPos + 1);
      }
    }

    ctx.restore();
  }

  private applySceneFx(
    ctx: CanvasRenderingContext2D,
    sc: StudioScene,
    fxList: string[],
    tl: number,
    w: number,
    h: number
  ): void {
    const L = Math.min(w, h);
    for (const fx of fxList) {
      if (fx === 'glow') {
        this.ctxFx.clearRect(0, 0, w, h);
        this.ctxFx.filter = `blur(${Math.max(4, Math.round(L * 0.02))}px)`;
        this.ctxFx.drawImage(ctx.canvas, 0, 0);
        this.ctxFx.filter = 'none';
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.28;
        ctx.drawImage(this.bufFx, 0, 0);
        ctx.restore();
      } else if (fx === 'vignette') {
        const grad = ctx.createRadialGradient(w / 2, h / 2, L * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.48)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else if (fx === 'scan' || fx === 'crt') {
        ctx.fillStyle = 'rgba(6,16,24,0.34)';
        for (let y = (Math.floor(tl * 30) % 5); y < h; y += 5) {
          ctx.fillRect(0, y, w, 1.5);
        }
      } else if (fx === 'grain') {
        const rng = seededRand(Math.floor(tl * 24) + 11);
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        for (let i = 0; i < 160; i++) {
          ctx.fillRect(rng() * w, rng() * h, 2, 2);
        }
      } else if (fx === 'rgb') {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.16;
        ctx.drawImage(ctx.canvas, 4, 0);
        ctx.drawImage(ctx.canvas, -4, 0);
        ctx.restore();
      } else if (fx === 'night') {
        ctx.save();
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = '#278339';
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      } else if (fx === 'thermal') {
        ctx.save();
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = '#d51841';
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      } else if (fx === 'hologram') {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(64,224,255,0.12)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(120,245,255,0.18)';
        for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1.2);
        ctx.restore();
      } else if (fx === 'anamorphic') {
        const barH = h * 0.1;
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, barH);
        ctx.fillRect(0, h - barH, w, barH);
      } else if (fx === 'blur') {
        const br = evalKeyframe(sc.blur, tl, 3);
        this.ctxFx.clearRect(0, 0, w, h);
        this.ctxFx.filter = `blur(${br}px)`;
        this.ctxFx.drawImage(ctx.canvas, 0, 0);
        this.ctxFx.filter = 'none';
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(this.bufFx, 0, 0);
      } else if (fx === 'grade') {
        const sat = evalKeyframe(sc.saturation, tl, 1.08);
        const con = evalKeyframe(sc.contrast, tl, 1.06);
        const bri = evalKeyframe(sc.brightness, tl, 1.02);
        this.ctxFx.clearRect(0, 0, w, h);
        this.ctxFx.filter = `saturate(${sat}) contrast(${con}) brightness(${bri})`;
        this.ctxFx.drawImage(ctx.canvas, 0, 0);
        this.ctxFx.filter = 'none';
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(this.bufFx, 0, 0);
      } else if (fx === 'shake') {
        const dx = Math.sin(44 * tl) * 4;
        const dy = Math.cos(37 * tl) * 4;
        this.ctxFx.clearRect(0, 0, w, h);
        this.ctxFx.drawImage(ctx.canvas, dx, dy);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(this.bufFx, 0, 0);
      }
    }
  }

  private drawTransition(
    ctx: CanvasRenderingContext2D,
    a: HTMLCanvasElement,
    b: HTMLCanvasElement,
    uRaw: number,
    kind: string,
    w: number,
    h: number
  ): void {
    const u = clamp(uRaw);
    const v = Math.sin(Math.PI * u);

    if (kind === 'cut') {
      ctx.drawImage(b, 0, 0);
      return;
    }
    if (kind === 'fade') {
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.globalAlpha = u;
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      return;
    }
    if (kind === 'slide') {
      const x = Math.round(w * eio(u));
      ctx.drawImage(a, -x, 0);
      ctx.drawImage(b, w - x, 0);
      return;
    }
    if (kind === 'wipe') {
      const x = Math.round(w * eio(u));
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, x, h);
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      return;
    }
    if (kind === 'flash' || kind === 'burn') {
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.globalAlpha = u;
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      ctx.fillStyle = kind === 'flash' ? `rgba(255,255,255,${v ** 3})` : `rgba(255,107,32,${v ** 2.4})`;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    if (kind === 'zoom') {
      const sc = 1 + 0.24 * v;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(sc, sc);
      ctx.drawImage(a, -w / 2, -h / 2);
      ctx.globalAlpha = u;
      ctx.drawImage(b, -w / 2, -h / 2);
      ctx.restore();
      return;
    }
    if (kind === 'whip') {
      const shift = Math.round(w * eio(u));
      ctx.save();
      ctx.filter = `blur(${Math.round(v * 10)}px)`;
      ctx.drawImage(a, -shift, 0);
      ctx.drawImage(b, w - shift, 0);
      ctx.restore();
      return;
    }
    if (kind === 'glitch' || kind === 'rgb') {
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.globalAlpha = u;
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      if (kind === 'glitch') {
        const rng = seededRand(Math.floor(u * 89) + 1);
        for (let i = 0; i < 14; i++) {
          const sy = Math.floor(rng() * h);
          const sh = 10 + Math.floor(rng() * 14);
          const dx = (rng() * 2 - 1) * v * w * 0.14;
          ctx.drawImage(b, 0, sy, w, sh, dx, sy, w, sh);
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = v * 0.28;
      ctx.drawImage(b, v * 12, 0);
      ctx.drawImage(a, -v * 12, 0);
      ctx.restore();
      return;
    }
    if (kind === 'portal' || kind === 'ink') {
      ctx.drawImage(a, 0, 0);
      ctx.save();
      const maxR = Math.hypot(w / 2, h / 2) * 1.15;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, maxR * eio(u), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      return;
    }
    if (kind === 'liquid') {
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const base = w * eio(u) * 1.15;
      for (let y = 0; y <= h; y += 20) {
        ctx.lineTo(base + Math.sin((y / h) * 12 + u * 8) * w * 0.08 * v, y);
      }
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      return;
    }
    if (kind === 'scan') {
      const yLine = h * eio(u);
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, yLine);
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      ctx.fillStyle = '#77FFE2';
      ctx.fillRect(0, yLine - 2, w, 4);
      return;
    }
    if (kind === 'sweep') {
      ctx.drawImage(a, 0, 0);
      ctx.save();
      const cut = (w + h * 0.45) * eio(u);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cut, 0);
      ctx.lineTo(cut - h * 0.35, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      return;
    }
    if (kind === 'shatter' || kind === 'dissolve' || kind === 'smoke') {
      const cols = kind === 'shatter' ? 8 : 14;
      const rows = kind === 'shatter' ? 6 : 10;
      const cw = w / cols;
      const ch = h / rows;
      const rng = seededRand(42);
      ctx.drawImage(a, 0, 0);
      for (let ry = 0; ry < rows; ry++) {
        for (let cx = 0; cx < cols; cx++) {
          const threshold = rng() * 0.85;
          if (u > threshold) {
            ctx.drawImage(b, cx * cw, ry * ch, cw, ch, cx * cw, ry * ch, cw, ch);
          }
        }
      }
      return;
    }

    // fallback crossfade
    ctx.drawImage(a, 0, 0);
    ctx.save();
    ctx.globalAlpha = u;
    ctx.drawImage(b, 0, 0);
    ctx.restore();
  }

  public renderFrame(
    targetCanvas: HTMLCanvasElement,
    project: StudioProject,
    tAbs: number,
    options: RenderOptions = {}
  ): { sceneIndex: number; localTime: number } {
    const [rawW, rawH] = resolveCanvasSize(project.format);
    // Keep preview canvas sharp yet fast
    const maxEdge = 960;
    const scale = Math.min(1, maxEdge / Math.max(rawW, rawH));
    const w = Math.max(120, Math.round((rawW * scale) / 2) * 2);
    const h = Math.max(120, Math.round((rawH * scale) / 2) * 2);

    if (targetCanvas.width !== w || targetCanvas.height !== h) {
      targetCanvas.width = w;
      targetCanvas.height = h;
    }
    this.ensureBuffers(w, h);

    const ctx = targetCanvas.getContext('2d')!;
    const { starts } = getSceneStarts(project);
    let idx = 0;
    for (let i = 0; i < starts.length; i++) {
      if (tAbs >= starts[i]) idx = i;
    }
    const curr = project.scenes[idx];
    const tl = Math.max(0, tAbs - starts[idx]);

    // Determine incoming transition
    let lastKind = '';
    for (let i = 0; i <= idx; i++) {
      lastKind = resolveAutoTransition(project.scenes, i, lastKind);
    }
    const crossDur = curr.cross ?? (curr.clean ? 0.35 : project.crossfade ?? 0.34);

    if (idx > 0 && tl < crossDur) {
      const prev = project.scenes[idx - 1];
      this.renderScene(this.ctxA, project, prev, idx - 1, prev.dur, starts[idx], w, h, options);
      this.renderScene(this.ctxB, project, curr, idx, tl, tAbs, w, h, options);
      this.drawTransition(ctx, this.bufA, this.bufB, tl / Math.max(0.05, crossDur), lastKind, w, h);
    } else {
      this.renderScene(ctx, project, curr, idx, tl, tAbs, w, h, options);
    }

    return { sceneIndex: idx, localTime: tl };
  }

  public renderStoryboardDataUrl(
    project: StudioProject,
    options: RenderOptions = {}
  ): string {
    const [rawW, rawH] = resolveCanvasSize(project.format);
    const n = project.scenes.length;
    const cols = Math.min(3, Math.max(1, n));
    const rows = Math.ceil(n / cols);
    const thumbW = 300;
    const thumbH = Math.round((thumbW * rawH) / rawW);

    const sheet = document.createElement('canvas');
    sheet.width = cols * thumbW;
    sheet.height = rows * thumbH;
    const sCtx = sheet.getContext('2d')!;
    sCtx.fillStyle = '#0b0d12';
    sCtx.fillRect(0, 0, sheet.width, sheet.height);

    const tmp = document.createElement('canvas');
    const { starts } = getSceneStarts(project);

    for (let i = 0; i < n; i++) {
      const sc = project.scenes[i];
      const t = starts[i] + Math.min(sc.dur * 0.74, sc.dur);
      this.renderFrame(tmp, project, t, options);
      const col = i % cols;
      const row = Math.floor(i / cols);
      sCtx.drawImage(tmp, col * thumbW, row * thumbH, thumbW, thumbH);
      sCtx.fillStyle = 'rgba(0,0,0,0.65)';
      sCtx.fillRect(col * thumbW + 8, row * thumbH + 8, 52, 22);
      sCtx.fillStyle = '#77FFE2';
      sCtx.font = '600 12px JetBrains Mono, monospace';
      sCtx.fillText(`SC ${String(i + 1).padStart(2, '0')}`, col * thumbW + 14, row * thumbH + 23);
    }

    return sheet.toDataURL('image/png');
  }
}
