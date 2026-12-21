import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FileUp,
  Plus,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { SHOWCASE_PROJECT } from './data/presets';
import { computeQcReport } from './lib/timeline';
import { HistoryEntry, StudioProject, StudioScene } from './types/studio';
import { StudioCanvas, StudioCanvasHandle } from './components/StudioCanvas';
import { SceneInspector } from './components/SceneInspector';
import { AiDirectorView } from './components/AiDirectorView';
import { TemplatesView } from './components/TemplatesView';
import { SkillPackView } from './components/SkillPackView';
import { ArchiveView } from './components/ArchiveView';
import { ExportModal } from './components/ExportModal';

type ViewId = 'studio' | 'director' | 'templates' | 'skill' | 'archive';

const STORAGE_KEY = 'ai-motion-studio-autosave-v3';

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export default function App() {
  const [view, setView] = useState<ViewId>('studio');
  const [project, setProject] = useState<StudioProject>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StudioProject;
        if (parsed?.scenes?.length) return parsed;
      }
    } catch {
      // ignore corrupted autosave
    }
    return deepClone(SHOWCASE_PROJECT);
  });

  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [uploadedMedia, setUploadedMedia] = useState<Record<string, string>>({});
  const [exportOpen, setExportOpen] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [toast, setToast] = useState('');

  const canvasRef = useRef<StudioCanvasHandle | null>(null);

  // Autosave to localStorage
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      } catch {
        // storage full
      }
    }, 500);
    return () => window.clearTimeout(id);
  }, [project]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  };

  const pushHistory = (label: string, snapshot: StudioProject) => {
    setHistory((prev) => [
      {
        id: `${Date.now()}`,
        timestamp: Date.now(),
        label,
        snapshot: deepClone(snapshot),
      },
      ...prev.slice(0, 19),
    ]);
  };

  const commitProject = (next: StudioProject, label: string) => {
    pushHistory(label, project);
    setProject(deepClone(next));
    setSelectedSceneIndex(0);
    setView('studio');
    showToast(`${label} بارگذاری شد.`);
  };

  const updateProjectPatch = (patch: Partial<StudioProject>) => {
    pushHistory('تغییر تنظیمات پروژه', project);
    setProject((prev) => ({ ...prev, ...patch }));
  };

  const updateScene = (idx: number, scene: StudioScene) => {
    setProject((prev) => {
      const scenes = [...prev.scenes];
      scenes[idx] = scene;
      return { ...prev, scenes };
    });
  };

  const moveScene = (delta: number) => {
    const i = selectedSceneIndex;
    const j = i + delta;
    if (j < 0 || j >= project.scenes.length) return;
    pushHistory('جابه‌جایی سکانس', project);
    const scenes = [...project.scenes];
    [scenes[i], scenes[j]] = [scenes[j], scenes[i]];
    setProject({ ...project, scenes });
    setSelectedSceneIndex(j);
  };

  const duplicateScene = () => {
    pushHistory('تکثیر سکانس', project);
    const scenes = [...project.scenes];
    const copy = deepClone(scenes[selectedSceneIndex]);
    copy.id = `sc-${Date.now()}`;
    scenes.splice(selectedSceneIndex + 1, 0, copy);
    setProject({ ...project, scenes });
    setSelectedSceneIndex(selectedSceneIndex + 1);
  };

  const addScene = () => {
    pushHistory('افزودن سکانس جدید', project);
    const scenes = [...project.scenes];
    const newScene: StudioScene = {
      id: `sc-${Date.now()}`,
      clean: true,
      dur: 2.8,
      transition: 'auto',
      layers: [
        { id: `p-${Date.now()}`, kind: 'particles', count: 32, opacity: 0.24 },
        {
          id: `t-${Date.now()}`,
          text: 'سکانس جدید',
          size: 0.1,
          y: [
            [0, 0.58],
            [0.7, 0.5],
          ],
          type: 'kinetic',
          reveal: 0.8,
        },
      ],
    };
    scenes.splice(selectedSceneIndex + 1, 0, newScene);
    setProject({ ...project, scenes });
    setSelectedSceneIndex(selectedSceneIndex + 1);
  };

  const deleteScene = () => {
    if (project.scenes.length <= 1) return;
    pushHistory('حذف سکانس', project);
    const scenes = project.scenes.filter((_, i) => i !== selectedSceneIndex);
    setProject({ ...project, scenes });
    setSelectedSceneIndex(Math.max(0, selectedSceneIndex - 1));
  };

  const undo = () => {
    if (history.length === 0) return;
    const [latest, ...rest] = history;
    setHistory(rest);
    setProject(latest.snapshot);
    setSelectedSceneIndex((i) => Math.min(i, latest.snapshot.scenes.length - 1));
    showToast(`بازگشت به قبل از: ${latest.label}`);
  };

  const handleUploadMedia = (file: File) => {
    const url = URL.createObjectURL(file);
    const key = file.name;
    setUploadedMedia((prev) => ({ ...prev, [key]: url }));
    pushHistory('افزودن مدیا', project);
    const curr = project.scenes[selectedSceneIndex];
    const layers = [...(curr.layers || [])];
    layers.unshift({
      id: `media-${Date.now()}`,
      src: key,
      fit: 'cover',
      opacity: 1,
    });
    updateScene(selectedSceneIndex, { ...curr, clean: true, layers });
    showToast(`مدیا "${key}" به سکانس اضافه شد.`);
  };

  const handleImportJson = async (file: File) => {
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt) as StudioProject;
      if (!parsed?.scenes?.length) {
        throw new Error('فایل JSON باید حداقل یک سکانس داشته باشد.');
      }
      commitProject(parsed, `ورود فایل ${file.name}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'خطا در خواندن JSON');
    }
  };

  const handleAiPatchScene = async (instruction: string) => {
    setAiBusy(true);
    try {
      const res = await fetch('/api/ai/patch-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scene: project.scenes[selectedSceneIndex],
          sceneIndex: selectedSceneIndex,
          instruction,
          style: project.style || { palette: project.palette },
        }),
      });
      const data = (await res.json()) as {
        scene?: StudioScene;
        note?: string;
        error?: string;
      };
      if (!res.ok || !data.scene) {
        throw new Error(data.error || 'خطا در اصلاح سکانس');
      }
      pushHistory(`ویرایش AI سکانس ${selectedSceneIndex + 1}`, project);
      updateScene(selectedSceneIndex, data.scene);
      showToast(data.note || 'سکانس با هوش مصنوعی به‌روزرسانی شد.');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'خطای هوش مصنوعی');
    } finally {
      setAiBusy(false);
    }
  };

  const report = useMemo(() => computeQcReport(project), [project]);

  const navItems: Array<{ id: ViewId; label: string }> = [
    { id: 'studio', label: 'استودیو' },
    { id: 'director', label: 'کارگردان AI' },
    { id: 'templates', label: 'قالب‌ها' },
    { id: 'skill', label: 'اسکیل ۳.۰' },
    { id: 'archive', label: 'آرشیو' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0d12] text-[#f2f4f8]">
      {/* Strict 3-Zone Top Bar */}
      <header className="h-14 shrink-0 border-b border-[#232834] bg-[#0e1118] px-5 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setView('studio')}
          className="text-base font-extrabold tracking-tight text-[#f2f4f8] whitespace-nowrap shrink-0"
        >
          AI Motion Studio
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                view === item.id
                  ? 'text-[#77ffe2] border-b border-[#16b8a6]'
                  : 'text-[#8e98ad] hover:text-[#f2f4f8]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="px-4 py-1.5 rounded-md bg-[#16b8a6] text-[#051210] text-xs font-bold hover:bg-[#23cbb8] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>خروجی</span>
        </button>
      </header>

      {/* Mobile Navigation */}
      <nav className="md:hidden flex items-center gap-2 overflow-x-auto px-4 py-2 border-b border-[#232834] bg-[#0e1118]">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={`px-3 py-1.5 rounded text-xs whitespace-nowrap shrink-0 ${
              view === item.id
                ? 'bg-[#16b8a6]/20 text-[#77ffe2]'
                : 'text-[#8e98ad]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 min-h-0">
        {view === 'studio' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-3.5rem)] min-h-[620px]">
            {/* Scenes Sidebar (RTL right side) */}
            <aside className="lg:col-span-2 border-l border-[#232834] bg-[#10131a] flex flex-col min-h-[200px]">
              <div className="px-3.5 py-3 border-b border-[#232834] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#cfd6e3]">
                  سکانس‌ها ({project.scenes.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={history.length === 0}
                    onClick={undo}
                    title="بازگشت (Undo)"
                    className="p-1.5 rounded text-[#8d97ab] hover:text-[#f2f4f8] disabled:opacity-30"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <label
                    title="ورود فایل JSON"
                    className="p-1.5 rounded text-[#8d97ab] hover:text-[#f2f4f8] cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleImportJson(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                {project.scenes.map((sc, i) => {
                  const selected = i === selectedSceneIndex;
                  const title =
                    sc.layers?.find((l) => l.text)?.text ||
                    (Array.isArray(sc.head) ? sc.head.join(' ') : sc.head) ||
                    sc.goal ||
                    `سکانس ${i + 1}`;
                  return (
                    <button
                      key={sc.id || i}
                      type="button"
                      onClick={() => {
                        setSelectedSceneIndex(i);
                        canvasRef.current?.seekToScene(i);
                      }}
                      className={`w-full text-right p-2.5 rounded-lg border transition-colors ${
                        selected
                          ? 'bg-[#16b8a6]/14 border-[#16b8a6]'
                          : 'bg-[#151923] border-[#232834] hover:border-[#39455c]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8390a6]">
                        <span>{String(i + 1).padStart(2, '0')}</span>
                        <span>{sc.dur.toFixed(1)}s</span>
                      </div>
                      <div className="text-xs font-medium text-[#e6ebf5] truncate mt-1">
                        {title}
                      </div>
                      {sc.layers?.some((l) => l.kind === '3d') && (
                        <div className="text-[10px] font-mono text-[#77ffe2] mt-1">
                          3D PBR
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="p-2 border-t border-[#232834] grid grid-cols-5 gap-1">
                <button
                  type="button"
                  onClick={addScene}
                  title="افزودن سکانس"
                  className="p-2 rounded bg-[#181d28] hover:bg-[#222938] text-[#cfd6e3] flex justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={duplicateScene}
                  title="تکثیر سکانس"
                  className="p-2 rounded bg-[#181d28] hover:bg-[#222938] text-[#cfd6e3] flex justify-center"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveScene(-1)}
                  title="بالا"
                  className="p-2 rounded bg-[#181d28] hover:bg-[#222938] text-[#cfd6e3] flex justify-center"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveScene(1)}
                  title="پایین"
                  className="p-2 rounded bg-[#181d28] hover:bg-[#222938] text-[#cfd6e3] flex justify-center"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={deleteScene}
                  title="حذف"
                  className="p-2 rounded bg-[#181d28] hover:bg-[#3a1d22] text-[#f87171] flex justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </aside>

            {/* Live Canvas Preview */}
            <section className="lg:col-span-6 flex flex-col min-h-0">
              <div className="px-4 py-2 border-b border-[#232834] bg-[#0e1118] flex items-center justify-between gap-4 text-xs text-[#8e98ad]">
                <span className="truncate font-medium text-[#e2e7f0]">
                  {project.title || 'پروژه بدون نام'}
                </span>
                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-[11px]" dir="ltr">
                  <span>{report.width}×{report.height}</span>
                  <span>·</span>
                  <span>{report.fps} FPS</span>
                  <span>·</span>
                  <span>{report.totalDuration.toFixed(1)}s</span>
                  <label className="hidden sm:flex items-center gap-1 text-[#77ffe2] cursor-pointer hover:underline ml-2">
                    <Upload className="w-3 h-3" />
                    <span>آپلود ویدیو/عکس</span>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadMedia(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className="flex-1 min-h-0">
                <StudioCanvas
                  ref={canvasRef}
                  project={project}
                  selectedSceneIndex={selectedSceneIndex}
                  onSceneChange={setSelectedSceneIndex}
                  uploadedMedia={uploadedMedia}
                />
              </div>
            </section>

            {/* Scene & Style Inspector */}
            <div className="lg:col-span-4 min-h-0">
              <SceneInspector
                project={project}
                sceneIndex={selectedSceneIndex}
                onUpdateScene={(scene) => updateScene(selectedSceneIndex, scene)}
                onUpdateProject={updateProjectPatch}
                onUploadMedia={handleUploadMedia}
                onAiPatchScene={handleAiPatchScene}
                aiBusy={aiBusy}
              />
            </div>
          </div>
        )}

        {view === 'director' && (
          <AiDirectorView project={project} onApplyProject={commitProject} />
        )}

        {view === 'templates' && (
          <TemplatesView onLoadProject={commitProject} />
        )}

        {view === 'skill' && <SkillPackView project={project} />}

        {view === 'archive' && <ArchiveView />}
      </main>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={project}
        report={report}
        onRecordWebm={(onProgress) => {
          if (!canvasRef.current) {
            return Promise.reject(new Error('ابتدا به تب استودیو برگردید.'));
          }
          return canvasRef.current.recordWebm(onProgress);
        }}
        onCaptureCover={() => canvasRef.current?.captureCoverDataUrl() || null}
        onCaptureStoryboard={() =>
          canvasRef.current?.captureStoryboardDataUrl() || null
        }
      />

      {toast && (
        <div className="fixed bottom-5 left-5 z-50 px-4 py-2.5 rounded-lg bg-[#16202a] border border-[#1f6c64] text-xs text-[#77ffe2] shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
