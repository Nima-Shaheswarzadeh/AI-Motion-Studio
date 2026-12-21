import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ROLE_INSTRUCTIONS: Record<string, string> = {
  director:
    'You are the AI Director. Strengthen story arc, opening hook, emotional pacing, and audience clarity. Keep every scene purposeful.',
  animator:
    'You are the AI Animator. Upgrade layer keyframes ([[t, value], ...]), easing, motion paths, reveal durations, and kinetic typography modes (words, type, neon, extrude, kinetic, glass, metal, shatter).',
  camera:
    'You are the AI Cinematographer. Refine framing, scale, y/x parallax, orbit, dolly, pan, tilt, lens, and camera_note metadata for each scene.',
  artist3d:
    'You are the AI 3D Artist. When appropriate, add or refine a kind:"3d" exploded assembly layer with balanced materials (metal, black, copper, glass, plastic, wood, cloth), orbit, spin, explode, distance, and elevation.',
  voice:
    'You are the AI Voice Director. Align voiceover text (tracks with role:"voice", say, speaker, rate, at) and burn-in subtitle timing so speech fits comfortably inside each scene duration without clipping.',
  sound:
    'You are the AI Sound Designer. Add balanced music bed (role:"music", sfx:"pulse", gain:0.18-0.24) and well-timed SFX cues (sweep before transitions, hit on reveals, ui on accents) with smooth fades and ducking.',
  editor:
    'You are the AI Editor. Tighten pacing, ensure varied non-repeating transitions (auto, fade, slide, wipe, flash, burn, zoom, rgb, glitch, whip, portal, liquid, dissolve, ink, smoke, shatter, scan, sweep), and trim overly long scenes.',
  color:
    'You are the AI Colorist. Unify style.palette, style.colors (bg_top, bg_bot, accent, text, muted, glow), and restrained style.fx chains across the entire project.',
  translator:
    'You are the AI Translator. Localize visible text and subtitles naturally into the requested language while preserving brand names and technical terms exactly.',
  inspector:
    'You are the AI Quality Inspector. Check readability, text length (<= 7 words per layer), valid numeric coordinates (x,y in 0..1), increasing keyframe timestamps, no invented factual claims, and smooth durations.',
};

const STUDIO_SCHEMA_HINT = `
Return valid JSON only. The AI Motion Studio 3.0 project schema:
{
  "title": "short title",
  "format": "9:16" | "16:9" | "1:1" | "4:5" | "4:3" | [width, height],
  "fps": 30,
  "duck": 0.7,
  "style": {
    "palette": "teal_obsidian" | "lime_dark" | "orange_dark" | "blue_dark" | "red_dark" | "violet_dark" | "gold_dark" | "paper_light" | "clean_light",
    "colors": { "bg_top": "#hex", "bg_bot": "#hex", "accent": "#hex", "text": "#hex", "muted": "#hex", "glow": "#hex" },
    "fx": ["glow" | "vignette" | "rgb" | "scan" | "grain" | "grade" | "shake" | "hologram" | "anamorphic" | "crt"],
    "lang": "fa" | "en" | "ar",
    "motion_style": "calm" | "crisp" | "cinematic" | "kinetic"
  },
  "tracks": [{ "role": "music" | "fx" | "voice", "sfx": "pulse" | "hit" | "sweep" | "ui" | "ambient", "at": 0, "dur": 1.2, "gain": 0.22, "fade_out": 0.4 }],
  "scenes": [
    {
      "dur": 2.8,
      "clean": true,
      "transition": "auto" | "fade" | "slide" | "wipe" | "flash" | "burn" | "zoom" | "rgb" | "glitch" | "whip" | "portal" | "liquid" | "dissolve" | "ink" | "smoke" | "shatter" | "scan" | "sweep",
      "cross": 0.35,
      "goal": "short note",
      "emotion": "short note",
      "camera_note": "short note",
      "subtitle": "optional caption (max 2 lines separated by \\n)",
      "layers": [
        { "kind": "particles" | "hud" | "route" | "bars" | "spectrum" | "bot" | "flare" | "rain" | "snow" | "sparks" | "fire" | "smoke" | "bokeh" | "3d" | "god_rays" | "light_trails" | "counter" | "icon", "x": 0.5, "y": 0.35, "scale": 0.5, "opacity": 0.9, "count": 32 },
        { "text": "short headline (one line, <= 7 words)", "x": 0.5, "y": [[0, 0.72], [0.8, 0.64]], "size": 0.095, "weight": "black", "type": "words" | "type" | "kinetic" | "neon" | "extrude" | "glass" | "metal" | "shatter" | "static", "reveal": 0.9, "direction": "rtl" | "ltr", "color": "#FFFFFF" },
        { "shape": "box" | "circle", "x": 0.5, "y": 0.78, "w": [[0, 0.01], [1.0, 0.32]], "h": 0.006, "color": "#accent" }
      ],
      "tracks": [{ "role": "voice", "say": "optional short voiceover", "speaker": "A", "at": 0.2 }]
    }
  ]
}
Keep keyframe timestamps strictly increasing within each layer. Never invent brand specs or unverified claims. Every scene should have clean: true and a concrete visual centerpiece + concise readable text.
`;

function extractJson(raw: string | undefined): unknown {
  if (!raw) throw new Error('Empty model response');
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function sendGeminiError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  const status = /429|RESOURCE_EXHAUSTED/i.test(message)
    ? 429
    : /403|401|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)
    ? 401
    : 500;
  res.status(status).json({ error: message });
}

function ensureApiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'کلید GEMINI_API_KEY تنظیم نشده است. لطفاً در تنظیمات Secrets آن را بررسی کنید.',
    });
    return false;
  }
  return true;
}

const app = express();
app.use(express.json({ limit: '4mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: MODEL_NAME, hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

// 1. Generate complete project from a brief
app.post('/api/ai/generate', async (req, res) => {
  if (!ensureApiKey(res)) return;
  try {
    const { brief, format = '9:16', lang = 'fa', sceneCount = 4, palette, include3d = false } =
      req.body || {};
    if (!brief || typeof brief !== 'string') {
      res.status(400).json({ error: 'متن ایده (brief) الزامی است.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: `You are AI Motion Studio 3.0 Director. Turn the user's brief into a cohesive, production-ready motion graphics project JSON. Respond ONLY with JSON containing {"note": string, "project": StudioProject}. Use ${lang === 'en' ? 'English (ltr)' : lang === 'ar' ? 'Arabic (rtl)' : 'Persian (rtl)'} for visible copy and notes. ${STUDIO_SCHEMA_HINT}`,
      input: JSON.stringify({
        brief,
        requestedFormat: format,
        requestedLanguage: lang,
        sceneCount: Math.max(2, Math.min(8, Number(sceneCount) || 4)),
        preferredPalette: palette || 'auto',
        include3dStage: Boolean(include3d),
      }),
      response_format: { type: 'text', mime_type: 'application/json' },
      store: false,
    });

    const parsed = extractJson(interaction.output_text) as {
      note?: string;
      project?: { scenes?: unknown[] };
    };
    if (!parsed?.project?.scenes || !Array.isArray(parsed.project.scenes)) {
      throw new Error('پاسخ مدل ساختار معتبر سکانس‌ها را نداشت.');
    }
    res.json({ project: parsed.project, note: parsed.note || '' });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// 2. Generate two materially distinct A/B hook variants
app.post('/api/ai/ab-hooks', async (req, res) => {
  if (!ensureApiKey(res)) return;
  try {
    const { brief, format = '9:16', lang = 'fa' } = req.body || {};
    if (!brief || typeof brief !== 'string') {
      res.status(400).json({ error: 'متن ایده الزامی است.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: `Generate 2 materially distinct A/B teaser projects for the same brief (different hooks, palettes, opening visual kind, and transitions). Never invent technical specs. Return JSON ONLY: {"summary": string, "variants": [{"label": string, "hookAngle": string, "project": StudioProject}, {"label": string, "hookAngle": string, "project": StudioProject}]}. Each variant should have 3 crisp scenes. ${STUDIO_SCHEMA_HINT}`,
      input: JSON.stringify({ brief, format, lang }),
      response_format: { type: 'text', mime_type: 'application/json' },
      store: false,
    });

    const parsed = extractJson(interaction.output_text);
    res.json(parsed);
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// 3. Run single AI Studio team role pass (called sequentially from client for live progress!)
app.post('/api/ai/team-step', async (req, res) => {
  if (!ensureApiKey(res)) return;
  try {
    const { role, brief = '', project, notes = {} } = req.body || {};
    if (!role || !ROLE_INSTRUCTIONS[role]) {
      res.status(400).json({ error: 'نقش هوش مصنوعی نامعتبر است.' });
      return;
    }
    if (!project?.scenes?.length) {
      res.status(400).json({ error: 'پروژه معتبر ارسال نشده است.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: `${ROLE_INSTRUCTIONS[role]} Write your review note in Persian (concise, concrete, 1-2 sentences). Preserve existing media src URLs and valid structure. Return JSON ONLY: {"note": string, "project": StudioProject}. ${STUDIO_SCHEMA_HINT}`,
      input: JSON.stringify({ brief, project, priorNotes: notes }),
      response_format: { type: 'text', mime_type: 'application/json' },
      store: false,
    });

    const parsed = extractJson(interaction.output_text) as {
      note?: string;
      project?: { scenes?: unknown[] };
    };
    if (!parsed?.project?.scenes || !Array.isArray(parsed.project.scenes)) {
      throw new Error(`خروجی نقش ${role} فاقد لیست سکانس‌ها بود.`);
    }
    res.json({ role, note: parsed.note || '', project: parsed.project });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// 4. Patch ONLY one scene without touching the rest
app.post('/api/ai/patch-scene', async (req, res) => {
  if (!ensureApiKey(res)) return;
  try {
    const { scene, instruction, style, sceneIndex } = req.body || {};
    if (!scene || !instruction) {
      res.status(400).json({ error: 'سکانس و دستور ویرایش الزامی است.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: `You are editing ONLY scene #${(Number(sceneIndex) || 0) + 1} of an AI Motion Studio project. Respect the locked project style and do not remove existing uploaded media src values unless asked. Return JSON ONLY: {"note": string, "scene": StudioScene}. ${STUDIO_SCHEMA_HINT}`,
      input: JSON.stringify({ scene, instruction, lockedStyle: style || {} }),
      response_format: { type: 'text', mime_type: 'application/json' },
      store: false,
    });

    const parsed = extractJson(interaction.output_text) as {
      note?: string;
      scene?: Record<string, unknown>;
    };
    if (!parsed?.scene || typeof parsed.scene !== 'object') {
      throw new Error('پاسخ مدل فاقد سکانس اصلاح‌شده بود.');
    }
    res.json({ scene: parsed.scene, note: parsed.note || '' });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// 5. Translate / localize project preserving brand terms & optional dual captions
app.post('/api/ai/translate', async (req, res) => {
  if (!ensureApiKey(res)) return;
  try {
    const { project, targetLang = 'en', keepTerms = '', dualSubtitle = false } =
      req.body || {};
    if (!project?.scenes?.length) {
      res.status(400).json({ error: 'پروژه نامعتبر است.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction: `Localize all visible text, headlines, subtitles, and voiceover say fields in the project into "${targetLang}". Preserve proper names and technical terms listed in keepTerms exactly. Update layer direction ("rtl" for fa/ar, "ltr" for en/other) and style.lang. ${
        dualSubtitle
          ? 'Keep dual-language subtitle lines separated by \\n (original line + localized line).'
          : ''
      } Return JSON ONLY: {"note": string, "project": StudioProject}.`,
      input: JSON.stringify({ project, targetLang, keepTerms }),
      response_format: { type: 'text', mime_type: 'application/json' },
      store: false,
    });

    const parsed = extractJson(interaction.output_text) as {
      note?: string;
      project?: { scenes?: unknown[] };
    };
    if (!parsed?.project?.scenes) {
      throw new Error('پاسخ ترجمه نامعتبر بود.');
    }
    res.json({ project: parsed.project, note: parsed.note || '' });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// 6. Critique project & suggest improvements
app.post('/api/ai/critique', async (req, res) => {
  if (!ensureApiKey(res)) return;
  try {
    const { project } = req.body || {};
    if (!project?.scenes?.length) {
      res.status(400).json({ error: 'پروژه نامعتبر است.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction:
        'Analyze this AI Motion Studio project for hook strength, pacing, readability, RTL layout, visual variety, transition repetition, and sound cues. Return concise, practical Persian suggestions as JSON ONLY: {"summary": string, "items": [{"scene": number, "area": string, "suggestion": string}]}.',
      input: JSON.stringify(project),
      response_format: { type: 'text', mime_type: 'application/json' },
      store: false,
    });

    const parsed = extractJson(interaction.output_text);
    res.json(parsed);
  } catch (err) {
    sendGeminiError(res, err);
  }
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.join(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Motion Studio server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
