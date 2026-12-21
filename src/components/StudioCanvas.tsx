import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  RotateCcw,
} from 'lucide-react';
import { StudioProject } from '../types/studio';
import { StudioRenderer2D } from '../lib/renderer2d';
import { StudioAudioPlayer } from '../lib/audioEngine';
import { formatTimecode, getSceneStarts } from '../lib/timeline';

export interface StudioCanvasHandle {
  captureCoverDataUrl: () => string | null;
  captureStoryboardDataUrl: () => string | null;
  recordWebm: (onProgress: (pct: number) => void) => Promise<Blob>;
  seekToScene: (index: number) => void;
}

interface StudioCanvasProps {
  project: StudioProject;
  selectedSceneIndex: number;
  onSceneChange: (index: number) => void;
  uploadedMedia: Record<string, string>;
}

export const StudioCanvas = React.forwardRef<StudioCanvasHandle, StudioCanvasProps>(
  ({ project, selectedSceneIndex, onSceneChange, uploadedMedia }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const rendererRef = useRef<StudioRenderer2D | null>(null);
    const audioRef = useRef<StudioAudioPlayer | null>(null);
    const mediaCacheRef = useRef<Record<string, HTMLImageElement | HTMLVideoElement>>({});
    const playStartWallRef = useRef(0);
    const playStartTimeRef = useRef(0);
    const rafRef = useRef(0);

    const [playing, setPlaying] = useState(false);
    const [muted, setMuted] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [loop, setLoop] = useState(true);

    const { starts, total } = getSceneStarts(project);

    // Preload media references (uploaded blob URLs or /assets paths)
    useEffect(() => {
      const urls = new Set<string>();
      for (const s of project.scenes) {
        for (const l of s.layers || []) {
          if (l.src) urls.add(uploadedMedia[l.src] || l.src);
        }
      }
      urls.forEach((url) => {
        if (mediaCacheRef.current[url]) return;
        const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(url) || url.startsWith('blob:');
        if (isVideo) {
          const v = document.createElement('video');
          v.src = url;
          v.muted = true;
          v.loop = true;
          v.playsInline = true;
          v.crossOrigin = 'anonymous';
          v.load();
          mediaCacheRef.current[url] = v;
        } else {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = url;
          mediaCacheRef.current[url] = img;
        }
      });
    }, [project, uploadedMedia]);

    // Initialize renderer & audio once
    useEffect(() => {
      rendererRef.current = new StudioRenderer2D();
      audioRef.current = new StudioAudioPlayer();
      return () => {
        cancelAnimationFrame(rafRef.current);
        audioRef.current?.dispose();
        rendererRef.current?.dispose();
      };
    }, []);

    useEffect(() => {
      if (audioRef.current) {
        audioRef.current.muted = muted;
        if (muted) audioRef.current.stop();
      }
    }, [muted]);

    // Build media lookup mapped by layer.src
    const getMediaMap = () => {
      const map: Record<string, HTMLImageElement | HTMLVideoElement> = {};
      for (const s of project.scenes) {
        for (const l of s.layers || []) {
          if (!l.src) continue;
          const resolved = uploadedMedia[l.src] || l.src;
          const el = mediaCacheRef.current[resolved];
          if (el) map[l.src] = el;
        }
      }
      return map;
    };

    const drawAt = (t: number, liveSpectrum?: Uint8Array | null) => {
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      if (!canvas || !renderer) return;
      const safeT = Math.max(0, Math.min(total - 0.001, t));
      const { sceneIndex } = renderer.renderFrame(canvas, project, safeT, {
        liveSpectrum,
        mediaMap: getMediaMap(),
      });
      if (sceneIndex !== selectedSceneIndex && playing) {
        onSceneChange(sceneIndex);
      }
    };

    // Draw paused frame whenever project or currentTime changes
    useEffect(() => {
      if (!playing) {
        drawAt(currentTime);
      }
    }, [project, currentTime, playing, uploadedMedia]);

    // Playback loop
    useEffect(() => {
      if (!playing) {
        cancelAnimationFrame(rafRef.current);
        audioRef.current?.stop();
        return;
      }

      playStartWallRef.current = performance.now();
      playStartTimeRef.current = currentTime >= total - 0.05 ? 0 : currentTime;
      audioRef.current?.start(project, playStartTimeRef.current, !muted);

      const tick = (now: number) => {
        const elapsed = (now - playStartWallRef.current) / 1000;
        let t = playStartTimeRef.current + elapsed;

        if (t >= total) {
          if (loop) {
            playStartWallRef.current = now;
            playStartTimeRef.current = 0;
            t = 0;
            audioRef.current?.start(project, 0, !muted);
          } else {
            setCurrentTime(total - 0.01);
            setPlaying(false);
            return;
          }
        }

        if (!muted) {
          audioRef.current?.triggerSpeechAt(project, t);
        }
        setCurrentTime(t);
        drawAt(t, audioRef.current?.getSpectrum());
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(rafRef.current);
        audioRef.current?.stop();
      };
    }, [playing, project, total, loop, muted]);

    useImperativeHandle(ref, () => ({
      captureCoverDataUrl: () => {
        const canvas = canvasRef.current;
        if (!canvas || !rendererRef.current) return null;
        const firstDur = project.scenes[0]?.dur || 2.5;
        rendererRef.current.renderFrame(
          canvas,
          project,
          Math.min(firstDur * 0.74, total),
          { mediaMap: getMediaMap() }
        );
        const url = canvas.toDataURL('image/png');
        drawAt(currentTime);
        return url;
      },
      captureStoryboardDataUrl: () => {
        if (!rendererRef.current) return null;
        return rendererRef.current.renderStoryboardDataUrl(project, {
          mediaMap: getMediaMap(),
        });
      },
      seekToScene: (index: number) => {
        const clamped = Math.max(0, Math.min(project.scenes.length - 1, index));
        const t = starts[clamped] ?? 0;
        setPlaying(false);
        setCurrentTime(t + Math.min(0.6, (project.scenes[clamped]?.dur || 1) * 0.35));
      },
      recordWebm: async (onProgress) => {
        const canvas = canvasRef.current;
        const renderer = rendererRef.current;
        const audio = audioRef.current;
        if (!canvas || !renderer) throw new Error('بوم رندر آماده نیست.');

        setPlaying(false);
        const fps = Math.min(30, project.fps || 30);
        const videoStream = canvas.captureStream(fps);
        const audioStream = audio?.getMediaStream();
        const tracks = [...videoStream.getVideoTracks()];
        if (audioStream) {
          tracks.push(...audioStream.getAudioTracks());
        }
        const combined = new MediaStream(tracks);
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : 'video/webm';
        const recorder = new MediaRecorder(combined, { mimeType });
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        const done = new Promise<Blob>((resolve, reject) => {
          recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
          recorder.onerror = () => reject(new Error('خطا در ضبط ویدیو'));
        });

        recorder.start();
        audio?.start(project, 0, false);
        const startWall = performance.now();

        await new Promise<void>((resolve) => {
          const step = () => {
            const t = (performance.now() - startWall) / 1000;
            if (t >= total) {
              onProgress(100);
              resolve();
              return;
            }
            renderer.renderFrame(canvas, project, t, {
              liveSpectrum: audio?.getSpectrum(),
              mediaMap: getMediaMap(),
            });
            onProgress(Math.min(99, Math.round((t / total) * 100)));
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });

        audio?.stop();
        recorder.stop();
        const blob = await done;
        drawAt(currentTime);
        return blob;
      },
    }));

    const handleScrub = (val: number) => {
      setPlaying(false);
      setCurrentTime(val);
      let idx = 0;
      for (let i = 0; i < starts.length; i++) {
        if (val >= starts[i]) idx = i;
      }
      if (idx !== selectedSceneIndex) onSceneChange(idx);
    };

    const jumpScene = (delta: number) => {
      const next = Math.max(
        0,
        Math.min(project.scenes.length - 1, selectedSceneIndex + delta)
      );
      onSceneChange(next);
      setPlaying(false);
      setCurrentTime((starts[next] ?? 0) + 0.05);
    };

    return (
      <div className="flex flex-col h-full bg-[#0b0d12]">
        {/* Stage */}
        <div className="flex-1 flex items-center justify-center p-4 lg:p-6 min-h-[340px] relative overflow-hidden">
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-[56vh] w-auto h-auto rounded-lg border border-[#232834] shadow-2xl bg-[#06080c]"
          />
        </div>

        {/* Transport & Timeline Scrubber */}
        <div className="border-t border-[#232834] bg-[#10131a] px-4 py-3 space-y-3" dir="ltr">
          {/* Scene proportional strip */}
          <div className="relative flex gap-1 h-7">
            {project.scenes.map((sc, i) => {
              const widthPct = Math.max(6, (sc.dur / total) * 100);
              const isSelected = i === selectedSceneIndex;
              return (
                <button
                  key={sc.id || i}
                  type="button"
                  onClick={() => {
                    onSceneChange(i);
                    setPlaying(false);
                    setCurrentTime((starts[i] ?? 0) + Math.min(0.6, sc.dur * 0.3));
                  }}
                  style={{ width: `${widthPct}%` }}
                  className={`h-full rounded px-2 text-xs font-mono tabular-nums truncate text-left transition-colors ${
                    isSelected
                      ? 'bg-[#16b8a6]/20 text-[#77ffe2] border border-[#16b8a6]'
                      : 'bg-[#181c25] text-[#9ba3b4] border border-[#232834] hover:border-[#394154]'
                  }`}
                >
                  {String(i + 1).padStart(2, '0')} · {sc.dur.toFixed(1)}s
                </button>
              );
            })}
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(0.1, total - 0.01)}
            step={0.02}
            value={Math.min(total - 0.01, currentTime)}
            onChange={(e) => handleScrub(Number(e.target.value))}
            aria-label="Timeline scrubber"
            className="w-full h-1.5 cursor-pointer"
          />

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => jumpScene(-1)}
                title="سکانس قبلی"
                className="p-2 rounded-md text-[#9ba3b4] hover:text-[#f2f4f8] hover:bg-[#1a1f2a] transition-colors"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                title={playing ? 'توقف' : 'پخش'}
                className="px-3.5 py-2 rounded-md bg-[#16b8a6] text-[#071211] font-medium text-xs flex items-center gap-1.5 hover:bg-[#23cbb8] transition-colors whitespace-nowrap shrink-0"
              >
                {playing ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{playing ? 'توقف' : 'پخش'}</span>
              </button>
              <button
                type="button"
                onClick={() => jumpScene(1)}
                title="سکانس بعدی"
                className="p-2 rounded-md text-[#9ba3b4] hover:text-[#f2f4f8] hover:bg-[#1a1f2a] transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setCurrentTime(0);
                  onSceneChange(0);
                }}
                title="شروع از ابتدا"
                className="p-2 rounded-md text-[#9ba3b4] hover:text-[#f2f4f8] hover:bg-[#1a1f2a] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="font-mono text-xs tabular-nums text-[#cfd6e3] whitespace-nowrap">
              {formatTimecode(currentTime)}{' '}
              <span className="text-[#697386]">/ {formatTimecode(total)}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLoop((l) => !l)}
                className={`px-2.5 py-1.5 rounded text-xs transition-colors whitespace-nowrap ${
                  loop
                    ? 'text-[#77ffe2] bg-[#16b8a6]/15'
                    : 'text-[#818ba0] hover:text-[#cfd6e3]'
                }`}
              >
                تکرار
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                title={muted ? 'فعال کردن صدا' : 'بی‌صدا'}
                className="p-2 rounded-md text-[#9ba3b4] hover:text-[#f2f4f8] hover:bg-[#1a1f2a] transition-colors"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

StudioCanvas.displayName = 'StudioCanvas';
