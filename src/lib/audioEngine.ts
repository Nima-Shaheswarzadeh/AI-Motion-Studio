import { AudioTrack, SfxKind, StudioProject } from '../types/studio';
import { getSceneStarts } from './timeline';

const PULSE_NOTES = [
  330, 494, 660, 494, 294, 440, 587, 880, 262, 392, 523, 659, 294, 440, 494, 370,
];

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function synthesizeSfxData(
  kind: SfxKind,
  dur: number,
  sampleRate = 44100
): Float32Array {
  const n = Math.max(1, Math.round(dur * sampleRate));
  const out = new Float32Array(n);
  const rand = seededRandom(42);

  if (kind === 'hit') {
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      const noise = rand() * 2 - 1;
      out[i] =
        Math.sin(6.28318 * (53 * t - 2 * Math.exp(-42 * t))) * Math.exp(-7 * t) +
        0.18 * noise * Math.exp(-36 * t);
    }
    return out;
  }

  if (kind === 'ui') {
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      out[i] = Math.sin(6.28318 * 880 * t) * Math.exp(-14 * t);
    }
    return out;
  }

  if (kind === 'sweep') {
    const win = 10;
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) buf[i] = rand() * 2 - 1;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += buf[i];
      if (i >= win) sum -= buf[i - win];
      const t = i / sampleRate;
      const env = Math.pow(Math.sin((Math.PI * t) / Math.max(0.05, dur)), 3);
      out[i] = (sum / 5) * env;
    }
    return out;
  }

  if (kind === 'ambient') {
    const win = 120;
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) buf[i] = rand() * 2 - 1;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += buf[i];
      if (i >= win) sum -= buf[i - win];
      out[i] = sum / 20;
    }
    return out;
  }

  // pulse synth (ported from audio.py)
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const x = t % 0.5;
    const beat = t % 0.25;
    const note = PULSE_NOTES[Math.floor(t * 4) % PULSE_NOTES.length];
    const phase = 2 * Math.PI * note * beat;
    const bell =
      (Math.sin(phase) +
        0.23 * Math.sin(phase * 2) +
        0.09 * Math.sin(phase * 3)) *
      Math.exp(-14 * beat) *
      Math.min(beat * 350, 1);
    const kick =
      Math.sin(6.28318 * (55 * x - 2 * Math.exp(-55 * x))) * Math.exp(-13 * x);
    const noise = rand() * 2 - 1;
    const hat = noise * 0.07 * Math.exp(-38 * beat);
    out[i] =
      0.27 * Math.sin(6.28318 * 110 * t) +
      0.43 * bell +
      0.2 * Math.sin(6.28318 * 165 * t) +
      kick * 0.55 +
      hat;
  }
  return out;
}

export interface FlattenedCue {
  track: AudioTrack;
  start: number;
  dur: number;
  role: 'music' | 'voice' | 'fx';
}

export function flattenAudioTracks(project: StudioProject): FlattenedCue[] {
  const { starts, total } = getSceneStarts(project);
  const fps = project.fps || 30;
  const bpm = project.bpm || 120;
  const list: FlattenedCue[] = [];

  for (const t of project.tracks || []) {
    const a =
      t.frame !== undefined
        ? t.frame / fps
        : t.beat !== undefined
        ? (t.beat * 60) / bpm
        : t.at || 0;
    const dur = Math.min(total - a, t.dur ?? total - a);
    if (a < total && dur > 0.02) {
      list.push({
        track: t,
        start: Math.max(0, a),
        dur,
        role: t.role || (t.say ? 'voice' : 'fx'),
      });
    }
  }

  for (let i = 0; i < project.scenes.length; i++) {
    const s = project.scenes[i];
    const sceneStart = starts[i];
    const sceneEnd = sceneStart + Math.max(0.2, s.dur);
    for (const t of s.tracks || []) {
      const offset =
        t.frame !== undefined
          ? t.frame / fps
          : t.beat !== undefined
          ? (t.beat * 60) / bpm
          : t.at || 0;
      const a = sceneStart + offset;
      const dur = Math.min(total - a, t.dur ?? sceneEnd - a);
      if (a < total && dur > 0.02) {
        list.push({
          track: t,
          start: Math.max(0, a),
          dur,
          role: t.role || (t.say ? 'voice' : 'fx'),
        });
      }
    }
  }

  return list.sort((a, b) => a.start - b.start);
}

/**
 * Deterministic procedural FFT-like spectrum bands at time t (seconds)
 * so preview scrubbing, paused frames, and live playback all look musical & reactive.
 */
export function computeProceduralBands(
  project: StudioProject,
  t: number,
  barCount = 20,
  liveAnalyser?: Uint8Array | null
): number[] {
  if (liveAnalyser && liveAnalyser.length > 0) {
    const hasSignal = liveAnalyser.some((v) => v > 4);
    if (hasSignal) {
      const out: number[] = [];
      for (let i = 0; i < barCount; i++) {
        const idx = Math.min(
          liveAnalyser.length - 1,
          Math.floor(Math.pow(i / barCount, 1.35) * (liveAnalyser.length * 0.72))
        );
        out.push(Math.min(1, liveAnalyser[idx] / 215));
      }
      return out;
    }
  }

  const hasMusic = flattenAudioTracks(project).some(
    (c) => c.role === 'music' || c.track.sfx === 'pulse'
  );
  const energy = hasMusic ? 1 : 0.45;
  const beatPhase = (t * 4) % 1;
  const kick = Math.exp(-beatPhase * 6.5);
  const out: number[] = [];
  for (let i = 0; i < barCount; i++) {
    const norm = i / Math.max(1, barCount - 1);
    const envelope = Math.exp(-Math.pow((norm - 0.28) * 2.1, 2));
    const wave1 = 0.5 + 0.5 * Math.sin(t * 7.5 + i * 0.55);
    const wave2 = 0.5 + 0.5 * Math.cos(t * 13.2 - i * 0.9);
    const val =
      (0.18 + envelope * 0.52 * wave1 + kick * (1 - norm * 0.65) * 0.48 + 0.16 * wave2) *
      energy;
    out.push(Math.max(0.06, Math.min(1, val)));
  }
  return out;
}

export function computeMouthLevel(project: StudioProject, t: number): number {
  const cues = flattenAudioTracks(project).filter(
    (c) => c.role === 'voice' || Boolean(c.track.say)
  );
  for (const cue of cues) {
    if (t >= cue.start && t <= cue.start + cue.dur) {
      const local = t - cue.start;
      const syllable =
        0.5 +
        0.35 * Math.sin(local * 18.5) +
        0.2 * Math.sin(local * 31.2 + 0.7);
      return Math.max(0.08, Math.min(1, syllable));
    }
  }
  return 0.04;
}

export class StudioAudioPlayer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;
  private activeSources: AudioBufferSourceNode[] = [];
  private spectrumBuf: Uint8Array | null = null;
  private spokenIds = new Set<string>();
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;
      const dest = this.ctx.createMediaStreamDestination();
      this.dest = dest;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.masterGain.connect(dest);
      this.spectrumBuf = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getMediaStream(): MediaStream | null {
    this.ensureContext();
    return this.dest ? this.dest.stream : null;
  }

  public getSpectrum(): Uint8Array | null {
    if (!this.analyser || !this.spectrumBuf) return null;
    this.analyser.getByteFrequencyData(this.spectrumBuf as Uint8Array<ArrayBuffer>);
    return this.spectrumBuf;
  }

  public start(
    project: StudioProject,
    offsetSeconds: number,
    speakTts = true
  ): void {
    this.stop();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + 0.02;
    const cues = flattenAudioTracks(project);
    const duckAmount = project.duck ?? 0.65;
    const voiceSpans = cues
      .filter((c) => c.role === 'voice' || Boolean(c.track.say))
      .map((c) => [c.start, c.start + c.dur] as const);

    for (const cue of cues) {
      const end = cue.start + cue.dur;
      if (end <= offsetSeconds) continue;
      if (!cue.track.sfx) continue;

      const sfxData = synthesizeSfxData(cue.track.sfx, cue.dur, ctx.sampleRate);
      const buffer = ctx.createBuffer(1, sfxData.length, ctx.sampleRate);
      buffer.copyToChannel(sfxData as Float32Array<ArrayBuffer>, 0);

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const gain = ctx.createGain();
      const baseGain = cue.track.gain ?? 0.35;
      const startAt = Math.max(0, cue.start - offsetSeconds);
      const bufOffset = Math.max(0, offsetSeconds - cue.start);
      const playDur = Math.max(0.01, cue.dur - bufOffset);

      gain.gain.setValueAtTime(0.0001, now + startAt);
      const fadeIn = Math.min(playDur * 0.4, cue.track.fade_in ?? 0.02);
      gain.gain.linearRampToValueAtTime(baseGain, now + startAt + fadeIn);

      // Apply ducking for music during voice cues
      if (cue.role === 'music') {
        for (const [va, vb] of voiceSpans) {
          if (vb <= offsetSeconds) continue;
          const ds = Math.max(0, va - offsetSeconds);
          const de = Math.max(ds, vb - offsetSeconds);
          gain.gain.setTargetAtTime(
            baseGain * (1 - duckAmount),
            now + ds,
            0.08
          );
          gain.gain.setTargetAtTime(baseGain, now + de, 0.14);
        }
      }

      const fadeOut = Math.min(playDur * 0.5, cue.track.fade_out ?? 0.06);
      gain.gain.setValueAtTime(
        baseGain,
        Math.max(now + startAt, now + startAt + playDur - fadeOut)
      );
      gain.gain.linearRampToValueAtTime(0.0001, now + startAt + playDur);

      src.connect(gain);
      gain.connect(this.masterGain);
      src.start(now + startAt, bufOffset, playDur);
      this.activeSources.push(src);
    }

    if (speakTts) {
      this.spokenIds.clear();
      this.triggerSpeechAt(project, offsetSeconds);
    }
  }

  public triggerSpeechAt(project: StudioProject, t: number): void {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const cues = flattenAudioTracks(project);
    for (let i = 0; i < cues.length; i++) {
      const cue = cues[i];
      if (!cue.track.say) continue;
      const id = `${i}-${cue.start.toFixed(2)}`;
      if (this.spokenIds.has(id)) continue;
      if (t >= cue.start && t <= cue.start + 0.35) {
        this.spokenIds.add(id);
        const speaker = cue.track.speaker
          ? project.speakers?.[cue.track.speaker]
          : undefined;
        let text = cue.track.say;
        if (cue.track.lexicon) {
          for (const [a, b] of Object.entries(cue.track.lexicon)) {
            text = text.replaceAll(a, b);
          }
        }
        const utt = new SpeechSynthesisUtterance(text);
        const voiceHint = cue.track.voice || speaker?.voice || '';
        if (voiceHint.startsWith('fa') || /[\u0600-\u06FF]/.test(text)) {
          utt.lang = 'fa-IR';
        } else if (voiceHint.startsWith('ar')) {
          utt.lang = 'ar-SA';
        } else {
          utt.lang = 'en-US';
        }
        utt.rate = cue.track.rate ?? speaker?.rate ?? 1;
        utt.volume = Math.min(1, cue.track.gain ?? 0.9);
        try {
          window.speechSynthesis.speak(utt);
        } catch {
          // ignore if browser blocks speech
        }
      }
    }
  }

  public stop(): void {
    for (const s of this.activeSources) {
      try {
        s.stop();
        s.disconnect();
      } catch {
        // already stopped
      }
    }
    this.activeSources = [];
    this.spokenIds.clear();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export function renderProjectWavBlob(project: StudioProject): Blob | null {
  const { total } = getSceneStarts(project);
  const sampleRate = 44100;
  const totalSamples = Math.max(1, Math.round(total * sampleRate));
  const cues = flattenAudioTracks(project).filter((c) => Boolean(c.track.sfx));
  if (cues.length === 0) return null;

  const mix = new Float32Array(totalSamples);
  for (const cue of cues) {
    if (!cue.track.sfx) continue;
    const data = synthesizeSfxData(cue.track.sfx, cue.dur, sampleRate);
    const startIdx = Math.round(cue.start * sampleRate);
    const g = cue.track.gain ?? 0.35;
    const fi = Math.round(Math.min(cue.dur * 0.4, cue.track.fade_in ?? 0.02) * sampleRate);
    const fo = Math.round(Math.min(cue.dur * 0.5, cue.track.fade_out ?? 0.06) * sampleRate);

    for (let i = 0; i < data.length; i++) {
      const idx = startIdx + i;
      if (idx >= totalSamples) break;
      let env = 1;
      if (fi > 0 && i < fi) env *= i / fi;
      if (fo > 0 && i > data.length - fo) env *= (data.length - i) / fo;
      mix[idx] += data[i] * g * Math.max(0, env);
    }
  }

  let peak = 1;
  for (let i = 0; i < mix.length; i++) {
    const a = Math.abs(mix[i]);
    if (a > peak) peak = a;
  }

  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  for (let i = 0; i < totalSamples; i++) {
    const s = Math.max(-1, Math.min(1, mix[i] / peak));
    view.setInt16(44 + i * 2, s * 32000, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
