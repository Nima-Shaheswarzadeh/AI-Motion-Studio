import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  Wand2,
  Upload,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  LayerKind,
  PaletteName,
  SceneFxType,
  StudioLayer,
  StudioProject,
  StudioScene,
  TextAnimType,
  TransitionType,
} from '../types/studio';
import { PALETTES } from '../data/presets';

interface SceneInspectorProps {
  project: StudioProject;
  sceneIndex: number;
  onUpdateScene: (scene: StudioScene) => void;
  onUpdateProject: (patch: Partial<StudioProject>) => void;
  onUploadMedia: (file: File) => void;
  onAiPatchScene: (instruction: string) => Promise<void>;
  aiBusy: boolean;
}

const TRANSITIONS: TransitionType[] = [
  'auto',
  'cut',
  'fade',
  'slide',
  'wipe',
  'flash',
  'burn',
  'zoom',
  'rgb',
  'glitch',
  'whip',
  'portal',
  'liquid',
  'dissolve',
  'ink',
  'smoke',
  'shatter',
  'scan',
  'sweep',
];

const FX_LIST: SceneFxType[] = [
  'glow',
  'vignette',
  'rgb',
  'scan',
  'grain',
  'grade',
  'shake',
  'night',
  'thermal',
  'crt',
  'hologram',
  'anamorphic',
];

const TEXT_TYPES: TextAnimType[] = [
  'words',
  'type',
  'kinetic',
  'neon',
  'extrude',
  'glass',
  'metal',
  'shatter',
  'static',
];

const VISUAL_KINDS: LayerKind[] = [
  'particles',
  'hud',
  '3d',
  'spectrum',
  'bars',
  'route',
  'bot',
  'flare',
  'god_rays',
  'light_trails',
  'rain',
  'snow',
  'sparks',
  'fire',
  'smoke',
  'bokeh',
  'counter',
];

export const SceneInspector: React.FC<SceneInspectorProps> = ({
  project,
  sceneIndex,
  onUpdateScene,
  onUpdateProject,
  onUploadMedia,
  onAiPatchScene,
  aiBusy,
}) => {
  const scene = project.scenes[sceneIndex];
  const [tab, setTab] = useState<'scene' | 'style' | 'json'>('scene');
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');

  useEffect(() => {
    if (scene) {
      setJsonText(JSON.stringify(scene, null, 2));
      setJsonError('');
    }
  }, [scene, sceneIndex]);

  if (!scene) return null;

  const activeFx = scene.fx ?? project.style?.fx ?? [];
  const activePalette =
    project.style?.palette || project.palette || 'teal_obsidian';

  const toggleFx = (fx: SceneFxType) => {
    const next = activeFx.includes(fx)
      ? activeFx.filter((x) => x !== fx)
      : [...activeFx, fx];
    onUpdateScene({ ...scene, fx: next });
  };

  const updateLayer = (idx: number, patch: Partial<StudioLayer>) => {
    const layers = [...(scene.layers || [])];
    layers[idx] = { ...layers[idx], ...patch };
    onUpdateScene({ ...scene, layers });
  };

  const removeLayer = (idx: number) => {
    const layers = (scene.layers || []).filter((_, i) => i !== idx);
    onUpdateScene({ ...scene, layers });
  };

  const addLayer = (type: 'text' | 'visual' | '3d' | 'shape') => {
    const layers = [...(scene.layers || [])];
    if (type === 'text') {
      layers.push({
        id: `tx-${Date.now()}`,
        text: 'تیتر جدید',
        size: 0.09,
        y: 0.68,
        type: 'kinetic',
        reveal: 0.8,
      });
    } else if (type === '3d') {
      layers.push({
        id: `d3-${Date.now()}`,
        kind: '3d',
        orbit: 160,
        explode: 0.9,
        spin: 45,
        distance: 6.2,
        elevation: 2.8,
        y: 0.45,
      });
    } else if (type === 'shape') {
      layers.push({
        id: `sh-${Date.now()}`,
        shape: 'box',
        w: [
          [0, 0.01],
          [1, 0.3],
        ],
        h: 0.006,
        y: 0.78,
      });
    } else {
      layers.push({
        id: `vx-${Date.now()}`,
        kind: 'hud',
        scale: 0.46,
        y: 0.34,
      });
    }
    onUpdateScene({ ...scene, clean: true, layers });
  };

  const applyJson = () => {
    try {
      const parsed = JSON.parse(jsonText) as StudioScene;
      if (!parsed || typeof parsed !== 'object' || Number(parsed.dur) <= 0) {
        throw new Error('فیلد dur باید عدد مثبت باشد.');
      }
      setJsonError('');
      onUpdateScene(parsed);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : 'JSON نامعتبر است');
    }
  };

  return (
    <aside className="flex flex-col h-full bg-[#10131a] border-r border-[#232834]">
      {/* Mode Switch */}
      <div className="flex border-b border-[#232834] px-3 pt-2.5 gap-1">
        {(
          [
            ['scene', 'سکانس'],
            ['style', 'حافظه سبک'],
            ['json', 'JSON'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-2 text-xs font-medium rounded-t-md transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-[#171b25] text-[#77ffe2] border-b-2 border-[#16b8a6]'
                : 'text-[#8c96aa] hover:text-[#f2f4f8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {tab === 'scene' && (
          <>
            {/* AI Single-Scene Rewrite */}
            <div className="space-y-2 pb-4 border-b border-[#232834]">
              <label className="text-xs font-medium text-[#cfd6e3] flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-[#16b8a6]" />
                <span>ویرایش هوشمند فقط همین سکانس</span>
              </label>
              <div className="flex gap-2">
                <input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="مثلاً: انیمیشن سه‌بعدی اضافه کن و تیتر را کوبنده‌تر کن"
                  className="flex-1 min-w-0 bg-[#171b25] border border-[#282f3f] rounded-md px-3 py-2 text-xs text-[#f2f4f8] placeholder:text-[#667085] focus:outline-none focus:border-[#16b8a6]"
                />
                <button
                  type="button"
                  disabled={aiBusy || !aiPrompt.trim()}
                  onClick={async () => {
                    await onAiPatchScene(aiPrompt.trim());
                    setAiPrompt('');
                  }}
                  className="px-3 py-2 rounded-md bg-[#16b8a6] text-[#061210] text-xs font-semibold hover:bg-[#23cbb8] disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  {aiBusy ? '...' : 'اعمال'}
                </button>
              </div>
            </div>

            {/* Duration & Transition */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-[#9ba3b4]">مدت (ثانیه)</label>
                <input
                  type="number"
                  min={0.3}
                  max={60}
                  step={0.1}
                  value={scene.dur}
                  onChange={(e) =>
                    onUpdateScene({
                      ...scene,
                      dur: Math.max(0.3, Number(e.target.value) || 2.5),
                    })
                  }
                  className="w-full bg-[#171b25] border border-[#282f3f] rounded-md px-3 py-1.5 text-xs font-mono tabular-nums text-[#f2f4f8]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#9ba3b4]">ترنزیشن ورودی</label>
                <select
                  value={scene.transition || 'auto'}
                  onChange={(e) =>
                    onUpdateScene({
                      ...scene,
                      transition: e.target.value as TransitionType,
                    })
                  }
                  className="w-full bg-[#171b25] border border-[#282f3f] rounded-md px-2.5 py-1.5 text-xs text-[#f2f4f8]"
                >
                  {TRANSITIONS.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Subtitle */}
            <div className="space-y-1.5">
              <label className="text-xs text-[#9ba3b4]">
                زیرنویس روی تصویر (هر خط یک زبان)
              </label>
              <textarea
                rows={2}
                value={scene.subtitle || ''}
                onChange={(e) =>
                  onUpdateScene({ ...scene, subtitle: e.target.value })
                }
                placeholder="متن زیرنویس فارسی یا دوزبانه..."
                className="w-full bg-[#171b25] border border-[#282f3f] rounded-md px-3 py-2 text-xs text-[#f2f4f8] placeholder:text-[#667085] resize-none"
              />
            </div>

            {/* FX Chain */}
            <div className="space-y-2">
              <div className="text-xs text-[#9ba3b4]">افکت‌های صحنه (FX)</div>
              <div className="flex flex-wrap gap-1.5">
                {FX_LIST.map((fx) => {
                  const on = activeFx.includes(fx);
                  return (
                    <button
                      key={fx}
                      type="button"
                      onClick={() => toggleFx(fx)}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                        on
                          ? 'bg-[#16b8a6]/20 text-[#77ffe2] border border-[#16b8a6]'
                          : 'bg-[#171b25] text-[#8c96aa] border border-[#252b3a] hover:text-[#f2f4f8]'
                      }`}
                    >
                      {fx}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Layers */}
            {scene.clean ? (
              <div className="space-y-3 pt-2 border-t border-[#232834]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#cfd6e3]">
                    لایه‌ها ({(scene.layers || []).length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => addLayer('text')}
                      className="px-2 py-1 text-[11px] bg-[#181d28] hover:bg-[#222938] text-[#cfd6e3] rounded flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      متن
                    </button>
                    <button
                      type="button"
                      onClick={() => addLayer('visual')}
                      className="px-2 py-1 text-[11px] bg-[#181d28] hover:bg-[#222938] text-[#cfd6e3] rounded"
                    >
                      + افکت
                    </button>
                    <button
                      type="button"
                      onClick={() => addLayer('3d')}
                      className="px-2 py-1 text-[11px] bg-[#181d28] hover:bg-[#222938] text-[#77ffe2] rounded"
                    >
                      + سه‌بعدی
                    </button>
                    <label className="px-2 py-1 text-[11px] bg-[#181d28] hover:bg-[#222938] text-[#cfd6e3] rounded cursor-pointer flex items-center gap-1">
                      <Upload className="w-3 h-3" />
                      مدیا
                      <input
                        type="file"
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) onUploadMedia(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {(scene.layers || []).map((layer, idx) => (
                    <div
                      key={layer.id || idx}
                      className="p-3 rounded-lg bg-[#161a24] border border-[#242a38] space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#e2e7f0]">
                          {layer.text !== undefined
                            ? 'لایه متن'
                            : layer.kind === '3d'
                            ? 'استیج سه‌بعدی PBR'
                            : layer.src
                            ? `مدیا (${layer.src.slice(0, 18)})`
                            : layer.shape
                            ? `شکل (${layer.shape})`
                            : `افکت (${layer.kind})`}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeLayer(idx)}
                          className="text-[#788296] hover:text-[#f87171]"
                          title="حذف لایه"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {layer.text !== undefined && (
                        <div className="space-y-2">
                          <input
                            value={layer.text}
                            onChange={(e) =>
                              updateLayer(idx, { text: e.target.value })
                            }
                            className="w-full bg-[#0f1219] border border-[#282f3f] rounded px-2.5 py-1.5 text-xs text-[#f2f4f8]"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={layer.type || 'words'}
                              onChange={(e) =>
                                updateLayer(idx, {
                                  type: e.target.value as TextAnimType,
                                })
                              }
                              className="bg-[#0f1219] border border-[#282f3f] rounded px-2 py-1 text-xs text-[#cfd6e3]"
                            >
                              {TEXT_TYPES.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                            <input
                              type="color"
                              value={layer.color || '#ffffff'}
                              onChange={(e) =>
                                updateLayer(idx, { color: e.target.value })
                              }
                              className="w-full h-7 rounded bg-transparent border border-[#282f3f] cursor-pointer"
                            />
                          </div>
                        </div>
                      )}

                      {layer.kind && layer.kind !== '3d' && (
                        <select
                          value={layer.kind}
                          onChange={(e) =>
                            updateLayer(idx, {
                              kind: e.target.value as LayerKind,
                            })
                          }
                          className="w-full bg-[#0f1219] border border-[#282f3f] rounded px-2 py-1 text-xs text-[#cfd6e3]"
                        >
                          {VISUAL_KINDS.map((k) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                      )}

                      {layer.kind === '3d' && (
                        <div className="grid grid-cols-2 gap-2 text-[11px] text-[#9ba3b4]">
                          <label className="space-y-1">
                            <span>انفجار ({(layer.explode ?? 0.9).toFixed(2)})</span>
                            <input
                              type="range"
                              min={0}
                              max={2}
                              step={0.05}
                              value={layer.explode ?? 0.9}
                              onChange={(e) =>
                                updateLayer(idx, {
                                  explode: Number(e.target.value),
                                })
                              }
                              className="w-full"
                            />
                          </label>
                          <label className="space-y-1">
                            <span>مدار ({Math.round(layer.orbit ?? 148)}°)</span>
                            <input
                              type="range"
                              min={0}
                              max={360}
                              step={5}
                              value={layer.orbit ?? 148}
                              onChange={(e) =>
                                updateLayer(idx, {
                                  orbit: Number(e.target.value),
                                })
                              }
                              className="w-full"
                            />
                          </label>
                          <label className="space-y-1">
                            <span>چرخش ({Math.round(layer.spin ?? 40)}°)</span>
                            <input
                              type="range"
                              min={-180}
                              max={180}
                              step={5}
                              value={layer.spin ?? 40}
                              onChange={(e) =>
                                updateLayer(idx, { spin: Number(e.target.value) })
                              }
                              className="w-full"
                            />
                          </label>
                          <label className="space-y-1">
                            <span>فاصله دوربین ({(layer.distance ?? 6.2).toFixed(1)})</span>
                            <input
                              type="range"
                              min={3.5}
                              max={11}
                              step={0.2}
                              value={layer.distance ?? 6.2}
                              onChange={(e) =>
                                updateLayer(idx, {
                                  distance: Number(e.target.value),
                                })
                              }
                              className="w-full"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 pt-2 border-t border-[#232834]">
                <div className="text-xs text-[#9ba3b4]">
                  این سکانس با قالب کلاسیک engine.py رندر می‌شود.
                </div>
                <input
                  value={scene.eyebrow || ''}
                  onChange={(e) =>
                    onUpdateScene({ ...scene, eyebrow: e.target.value })
                  }
                  placeholder="روتیتر (Eyebrow)"
                  className="w-full bg-[#171b25] border border-[#282f3f] rounded px-3 py-1.5 text-xs text-[#f2f4f8]"
                />
                <input
                  value={
                    Array.isArray(scene.head)
                      ? scene.head.join(' | ')
                      : scene.head || ''
                  }
                  onChange={(e) =>
                    onUpdateScene({
                      ...scene,
                      head: e.target.value.split('|').map((s) => s.trim()),
                    })
                  }
                  placeholder="تیتر (با | خط‌بندی کنید)"
                  className="w-full bg-[#171b25] border border-[#282f3f] rounded px-3 py-1.5 text-xs text-[#f2f4f8]"
                />
                <textarea
                  rows={2}
                  value={scene.body || ''}
                  onChange={(e) =>
                    onUpdateScene({ ...scene, body: e.target.value })
                  }
                  placeholder="متن توضیح"
                  className="w-full bg-[#171b25] border border-[#282f3f] rounded px-3 py-1.5 text-xs text-[#f2f4f8]"
                />
              </div>
            )}
          </>
        )}

        {tab === 'style' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="text-xs text-[#9ba3b4]">
                حافظه سبک (Style Memory) — پالت رنگ پروژه
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(PALETTES) as PaletteName[]).map((name) => {
                  const p = PALETTES[name];
                  const selected = activePalette === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() =>
                        onUpdateProject({
                          palette: name,
                          style: {
                            ...(project.style || {}),
                            palette: name,
                            colors: {
                              bg_top: p.bg_top,
                              bg_bot: p.bg_bot,
                              accent: p.accent,
                              text: p.text,
                              muted: p.muted,
                              glow: p.glow,
                            },
                          },
                        })
                      }
                      className={`p-2 rounded-md border text-right transition-colors ${
                        selected
                          ? 'border-[#16b8a6] bg-[#16b8a6]/10'
                          : 'border-[#262d3d] bg-[#151923] hover:border-[#3c465d]'
                      }`}
                    >
                      <div className="flex items-center gap-1 mb-1.5">
                        <span
                          className="w-3 h-3 rounded-sm"
                          style={{ backgroundColor: p.bg_top }}
                        />
                        <span
                          className="w-3 h-3 rounded-sm"
                          style={{ backgroundColor: p.accent }}
                        />
                        <span
                          className="w-3 h-3 rounded-sm"
                          style={{ backgroundColor: p.text }}
                        />
                      </div>
                      <div className="text-[10px] font-mono text-[#cfd6e3] truncate">
                        {name.replace('_', ' ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-[#9ba3b4]">نسبت تصویر</label>
                <select
                  value={
                    Array.isArray(project.format) ? 'custom' : project.format
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      onUpdateProject({
                        format: e.target.value as StudioProject['format'],
                      });
                    }
                  }}
                  className="w-full bg-[#171b25] border border-[#282f3f] rounded-md px-2.5 py-2 text-xs text-[#f2f4f8]"
                >
                  <option value="9:16">9:16 · عمودی (Reels)</option>
                  <option value="16:9">16:9 · افقی (YouTube)</option>
                  <option value="1:1">1:1 · مربع</option>
                  <option value="4:5">4:5 · پست اینستاگرام</option>
                  <option value="4:3">4:3 · ارائه</option>
                  <option value="custom">ابعاد سفارشی</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#9ba3b4]">نرخ فریم (FPS)</label>
                <select
                  value={project.fps}
                  onChange={(e) =>
                    onUpdateProject({ fps: Number(e.target.value) })
                  }
                  className="w-full bg-[#171b25] border border-[#282f3f] rounded-md px-2.5 py-2 text-xs font-mono text-[#f2f4f8]"
                >
                  <option value={24}>24 FPS</option>
                  <option value={25}>25 FPS</option>
                  <option value={30}>30 FPS</option>
                  <option value={50}>50 FPS</option>
                  <option value={60}>60 FPS</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#9ba3b4]">
                کاهش خودکار موسیقی هنگام صحبت (Ducking:{' '}
                {Math.round((project.duck ?? 0.65) * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={0.95}
                step={0.05}
                value={project.duck ?? 0.65}
                onChange={(e) =>
                  onUpdateProject({ duck: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#9ba3b4]">
                رنگ تاکیدی (Accent)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    project.style?.colors?.accent ||
                    PALETTES[activePalette].accent
                  }
                  onChange={(e) =>
                    onUpdateProject({
                      style: {
                        ...(project.style || {}),
                        colors: {
                          ...(project.style?.colors || {}),
                          accent: e.target.value,
                        },
                      },
                    })
                  }
                  className="w-10 h-9 rounded border border-[#282f3f] bg-transparent cursor-pointer"
                />
                <input
                  value={
                    project.style?.colors?.accent ||
                    PALETTES[activePalette].accent
                  }
                  onChange={(e) =>
                    onUpdateProject({
                      style: {
                        ...(project.style || {}),
                        colors: {
                          ...(project.style?.colors || {}),
                          accent: e.target.value,
                        },
                      },
                    })
                  }
                  className="flex-1 bg-[#171b25] border border-[#282f3f] rounded-md px-3 py-2 text-xs font-mono text-[#f2f4f8]"
                  dir="ltr"
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'json' && (
          <div className="space-y-3 h-full flex flex-col">
            <textarea
              dir="ltr"
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
              className="flex-1 min-h-[300px] w-full bg-[#0b0d12] border border-[#252b3b] rounded-md p-3 text-xs font-mono text-[#d8e1f0] focus:outline-none focus:border-[#16b8a6]"
            />
            {jsonError && (
              <div className="flex items-start gap-2 text-xs text-[#f87171]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{jsonError}</span>
              </div>
            )}
            <button
              type="button"
              onClick={applyJson}
              className="w-full py-2 rounded-md bg-[#16b8a6] text-[#061210] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#23cbb8]"
            >
              <Check className="w-3.5 h-3.5" />
              <span>اعمال تغییرات JSON سکانس</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
