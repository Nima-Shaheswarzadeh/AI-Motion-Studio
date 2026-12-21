import {
  AiRoleMeta,
  FormatSpec,
  PaletteColors,
  PaletteName,
  StudioProject,
  StudioTemplateMeta,
  TemplateId,
} from '../types/studio';

export const PALETTES: Record<PaletteName, PaletteColors> = {
  teal_obsidian: {
    bg_top: '#091827',
    bg_bot: '#040910',
    accent: '#77FFE2',
    text: '#F2F6FA',
    muted: '#8DA4B8',
    glow: '#0C2D36',
  },
  lime_dark: {
    bg_top: '#10141A',
    bg_bot: '#040508',
    accent: '#C8FF3C',
    text: '#F4F8FA',
    muted: '#9AA8B6',
    glow: '#12220A',
  },
  orange_dark: {
    bg_top: '#18110E',
    bg_bot: '#060404',
    accent: '#FF7A28',
    text: '#FAF6F2',
    muted: '#BAA89E',
    glow: '#281204',
  },
  blue_dark: {
    bg_top: '#0C121E',
    bg_bot: '#03050A',
    accent: '#56B2FF',
    text: '#F0F6FC',
    muted: '#96A6B8',
    glow: '#061626',
  },
  red_dark: {
    bg_top: '#1A0C0E',
    bg_bot: '#060304',
    accent: '#FF3E4E',
    text: '#FAF4F4',
    muted: '#BCA4A6',
    glow: '#26060A',
  },
  violet_dark: {
    bg_top: '#120E1C',
    bg_bot: '#050409',
    accent: '#A682FF',
    text: '#F6F4FC',
    muted: '#A8A2BA',
    glow: '#180C2C',
  },
  gold_dark: {
    bg_top: '#16130C',
    bg_bot: '#060503',
    accent: '#EEC454',
    text: '#FAF8F2',
    muted: '#B8B09C',
    glow: '#281E08',
  },
  paper_light: {
    bg_top: '#F8F8F5',
    bg_bot: '#E0E5E8',
    accent: '#181A1E',
    text: '#121418',
    muted: '#687078',
    glow: '#FFFFFF',
  },
  clean_light: {
    bg_top: '#FFFFFF',
    bg_bot: '#E6EDF4',
    accent: '#1478FF',
    text: '#0E1218',
    muted: '#6E7884',
    glow: '#FFFFFF',
  },
};

export const FORMAT_SIZES: Record<string, [number, number]> = {
  '9:16': [1080, 1920],
  '16:9': [1920, 1080],
  '1:1': [1080, 1080],
  '4:5': [1080, 1350],
  '4:3': [1440, 1080],
};

export function resolveCanvasSize(format: FormatSpec): [number, number] {
  if (Array.isArray(format)) {
    return [
      Math.max(120, Math.round(format[0] / 2) * 2),
      Math.max(120, Math.round(format[1] / 2) * 2),
    ];
  }
  return FORMAT_SIZES[format] ?? [1080, 1920];
}

export function resolvePalette(project: StudioProject): PaletteColors {
  const name =
    project.style?.palette || project.palette || 'teal_obsidian';
  const base = PALETTES[name] || PALETTES.teal_obsidian;
  return {
    ...base,
    ...(project.colors || {}),
    ...(project.style?.colors || {}),
  };
}

export const AI_ROLES: AiRoleMeta[] = [
  {
    id: 'director',
    labelFa: 'کارگردان هوشمند',
    labelEn: 'AI Director',
    focusFa: 'قوس داستانی، قلاب آغازین، ریتم کل ویدیو و پیام اصلی',
    focusEn: 'Story arc, opening hook, audience clarity, and pacing',
  },
  {
    id: 'animator',
    labelFa: 'انیماتور',
    labelEn: 'AI Animator',
    focusFa: 'کی‌فریم‌ها، منحنی‌های حرکتی (Ease)، ورود متن و پارالاکس',
    focusEn: 'Layer keyframes, easing curves, typography motion, and parallax',
  },
  {
    id: 'camera',
    labelFa: 'فیلم‌بردار',
    labelEn: 'AI Cinematographer',
    focusFa: 'زاویه دوربین، زوم، دالی، مدار چرخش و ترکیب‌بندی قاب',
    focusEn: 'Composition, dolly, pan/tilt, orbit angles, and focal cues',
  },
  {
    id: 'artist3d',
    labelFa: 'طراح سه‌بعدی',
    labelEn: 'AI 3D Artist',
    focusFa: 'قطعات سه‌بعدی، متریال PBR، نمای انفجاری و نورپردازی استودیویی',
    focusEn: '3D assembly geometry, PBR materials, exploded view, and lighting',
  },
  {
    id: 'voice',
    labelFa: 'کارگردان صدا و گویندگی',
    labelEn: 'AI Voice Director',
    focusFa: 'گوینده‌ها، لحن، زمان‌بندی خواندن و فرهنگ تلفظ نام‌های خاص',
    focusEn: 'Speaker assignment, pacing, reading duration, and pronunciation',
  },
  {
    id: 'sound',
    labelFa: 'طراح صدا',
    labelEn: 'AI Sound Designer',
    focusFa: 'موسیقی، سطح صدا، Ducking و افکت‌های ضربه و سوئیپ روی کات‌ها',
    focusEn: 'Music bed, gain levels, audio ducking, and transition SFX timing',
  },
  {
    id: 'editor',
    labelFa: 'تدوین‌گر',
    labelEn: 'AI Editor',
    focusFa: 'طول شات‌ها، انتخاب ترنزیشن غیرتکراری و حذف مکث‌های اضافه',
    focusEn: 'Shot durations, varied transitions, cut rhythm, and continuity',
  },
  {
    id: 'color',
    labelFa: 'اصلاح‌گر رنگ',
    labelEn: 'AI Colorist',
    focusFa: 'پالت رنگ یکدست، کنتراست، Glow و زنجیره افکت‌های سینمایی',
    focusEn: 'Consistent palette, contrast, glow, vignette, and FX chain',
  },
  {
    id: 'translator',
    labelFa: 'مترجم و بومی‌ساز',
    labelEn: 'AI Translator',
    focusFa: 'بومی‌سازی طبیعی متن و زیرنویس با حفظ نام برند و اصطلاحات فنی',
    focusEn: 'Natural localization preserving brand names and technical terms',
  },
  {
    id: 'inspector',
    labelFa: 'بازرس کنترل کیفیت',
    labelEn: 'AI Quality Inspector',
    focusFa: 'بررسی خوانایی، تداخل لایه‌ها، خطای زمان‌بندی و ادعاهای تاییدنشده',
    focusEn: 'Continuity, readability, clipping risks, and timing accuracy',
  },
];

export const TEMPLATES: StudioTemplateMeta[] = [
  {
    id: 'ad',
    nameFa: 'تبلیغاتی و محصول',
    categoryFa: 'تبلیغاتی',
    palette: 'gold_dark',
    fx: ['glow'],
    transition: 'zoom',
    kind: 'particles',
    format: '1:1',
    dur: 3,
    descriptionFa: 'معرفی لوکس محصول و برند با ذرات معلق و زوم سینمایی',
  },
  {
    id: 'cinema',
    nameFa: 'تیزر سینمایی',
    categoryFa: 'سینمایی',
    palette: 'gold_dark',
    fx: ['vignette'],
    transition: 'burn',
    kind: 'flare',
    format: '16:9',
    dur: 3.5,
    descriptionFa: 'شروع دراماتیک با فلر نوری، وینیت و ترنزیشن Film Burn',
  },
  {
    id: 'tech',
    nameFa: 'تکنولوژی و HUD',
    categoryFa: 'تکنولوژی',
    palette: 'teal_obsidian',
    fx: ['glow'],
    transition: 'scan',
    kind: 'hud',
    format: '9:16',
    dur: 3,
    descriptionFa: 'نمایشگر هولوگرافیک و رادار علمی‌تخیلی برای اپلیکیشن و گجت',
  },
  {
    id: 'sport',
    nameFa: 'ورزشی پرانرژی',
    categoryFa: 'ورزشی',
    palette: 'lime_dark',
    fx: ['grain'],
    transition: 'whip',
    kind: 'bars',
    format: '9:16',
    dur: 2.6,
    descriptionFa: 'ریتم سریع با نمودار عملکرد و کات شلاقی (Whip Pan)',
  },
  {
    id: 'auto',
    nameFa: 'خودرو و مکانیک سه‌بعدی',
    categoryFa: 'خودرویی',
    palette: 'orange_dark',
    fx: ['vignette'],
    transition: 'sweep',
    kind: '3d',
    format: '16:9',
    dur: 3.2,
    descriptionFa: 'نمای انفجاری سه‌بعدی قطعات با نور استودیویی گرم و سرد',
  },
  {
    id: 'learn',
    nameFa: 'آموزش مرحله‌ای',
    categoryFa: 'آموزشی',
    palette: 'blue_dark',
    fx: ['grade'],
    transition: 'slide',
    kind: 'bars',
    format: '16:9',
    dur: 3.8,
    descriptionFa: 'ساختار تمیز با آمار متحرک و زمان کافی برای مطالعه مخاطب',
  },
  {
    id: 'news',
    nameFa: 'خبری و نقشه مسیر',
    categoryFa: 'خبری',
    palette: 'red_dark',
    fx: ['grade'],
    transition: 'wipe',
    kind: 'route',
    format: '16:9',
    dur: 3,
    descriptionFa: 'نمایش مسیر جغرافیایی و گزارش سریع با تیترهای دقیق',
  },
  {
    id: 'social',
    nameFa: 'ریلز و شورتس',
    categoryFa: 'شبکه اجتماعی',
    palette: 'violet_dark',
    fx: ['glow'],
    transition: 'liquid',
    kind: 'particles',
    format: '9:16',
    dur: 2.5,
    descriptionFa: 'قالب عمودی چشمگیر با ترنزیشن مایع برای اینستاگرام و یوتیوب',
  },
  {
    id: 'gaming',
    nameFa: 'گیمینگ و گلیچ',
    categoryFa: 'گیمینگ',
    palette: 'lime_dark',
    fx: ['rgb'],
    transition: 'glitch',
    kind: 'hud',
    format: '16:9',
    dur: 2.8,
    descriptionFa: 'افکت جداشدن رنگ RGB و ترنزیشن گلیچ برای معرفی بازی',
  },
  {
    id: 'company',
    nameFa: 'معرفی شرکتی',
    categoryFa: 'شرکتی',
    palette: 'blue_dark',
    fx: ['grade'],
    transition: 'fade',
    kind: 'particles',
    format: '4:5',
    dur: 3.4,
    descriptionFa: 'ریتم متین و حرفه‌ای برای معرفی خدمات و گزارش سازمان',
  },
  {
    id: 'doc',
    nameFa: 'مستند و روایت',
    categoryFa: 'مستند',
    palette: 'gold_dark',
    fx: ['grain'],
    transition: 'ink',
    kind: 'route',
    format: '16:9',
    dur: 4,
    descriptionFa: 'بافت فیلم آنالوگ با ترنزیشن جوهر (Ink Reveal) و مسیر داستانی',
  },
  {
    id: 'music',
    nameFa: 'ویژوالایزر موسیقی',
    categoryFa: 'موزیک',
    palette: 'violet_dark',
    fx: ['glow'],
    transition: 'portal',
    kind: 'spectrum',
    format: '1:1',
    dur: 3,
    descriptionFa: 'طیف فرکانسی زنده هماهنگ با ضرب موسیقی سینت‌شده',
  },
];

export const SHOWCASE_PROJECT: StudioProject = {
  title: 'Showcase · نمونه نهایی',
  format: [720, 720],
  fps: 30,
  style: {
    palette: 'teal_obsidian',
    colors: { accent: '#77FFE2', bg_top: '#091827', bg_bot: '#040910' },
    fx: ['glow', 'vignette'],
    motion_style: 'cinematic',
  },
  scenes: [
    {
      id: 'sc-1',
      clean: true,
      dur: 2.5,
      goal: 'قلاب آغازین و معرفی هویت بصری',
      emotion: 'دقیق و مدرن',
      camera_note: 'قفل مرکزی با چرخش HUD',
      layers: [
        { id: 'l-1', kind: 'particles', opacity: 0.32, count: 42 },
        {
          id: 'l-2',
          kind: 'hud',
          scale: 0.44,
          y: 0.29,
          angle: [
            [0, -40],
            [2.4, 38],
          ],
        },
        {
          id: 'l-3',
          text: 'M O T I O N   /   0 1',
          size: 0.028,
          y: 0.1,
          color: '#77FFE2',
          direction: 'ltr',
        },
        {
          id: 'l-4',
          text: 'از یک ایده',
          size: 0.145,
          y: [
            [0, 0.65],
            [0.8, 0.55],
          ],
          opacity: [
            [0, 0],
            [0.6, 1],
          ],
          type: 'kinetic',
          reveal: 0.9,
        },
        {
          id: 'l-5',
          shape: 'box',
          w: [
            [0, 0.004],
            [1, 0.36],
          ],
          h: 0.006,
          y: 0.7,
        },
        {
          id: 'l-6',
          text: 'ONE IDEA',
          size: 0.04,
          y: 0.79,
          type: 'type',
          reveal: 1.3,
          direction: 'ltr',
        },
      ],
    },
    {
      id: 'sc-2',
      clean: true,
      dur: 2.8,
      transition: 'sweep',
      fx: ['vignette'],
      goal: 'نمایش انفجاری سه‌بعدی واقعی در مرورگر',
      emotion: 'مهندسی و باشکوه',
      camera_note: 'مدار ۱۵۰ درجه با انفجار قطعات PBR',
      layers: [
        { id: 'l-20', kind: 'particles', count: 32, opacity: 0.2 },
        {
          id: 'l-21',
          kind: '3d',
          orbit: 148,
          azimuth: -25,
          spin: 42,
          explode: 0.9,
          distance: 6.4,
          elevation: 2.8,
          scale: 0.95,
          y: 0.45,
        },
        {
          id: 'l-22',
          text: 'M O T I O N   /   3 D',
          size: 0.028,
          y: 0.08,
          color: '#73E4EA',
          direction: 'ltr',
        },
        {
          id: 'l-23',
          text: 'مهندسی در حرکت',
          size: 0.082,
          y: 0.84,
          type: 'words',
          reveal: 1.0,
        },
        {
          id: 'l-24',
          shape: 'box',
          color: '#73E4EA',
          w: [
            [0, 0.01],
            [1.2, 0.36],
            [2.6, 0.14],
          ],
          h: 0.006,
          y: 0.92,
        },
      ],
    },
    {
      id: 'sc-3',
      clean: true,
      dur: 2.6,
      transition: 'liquid',
      goal: 'اوج موسیقایی با طیف زنده FFT',
      emotion: 'پرانرژی و الهام‌بخش',
      camera_note: 'قاب متقارن با واکنش به فرکانس',
      layers: [
        { id: 'l-31', kind: 'particles', opacity: 0.32, count: 40 },
        { id: 'l-32', kind: 'spectrum', scale: 0.78, y: 0.28 },
        {
          id: 'l-33',
          text: 'تا یک جهان',
          size: 0.132,
          y: 0.62,
          type: 'words',
          reveal: 0.9,
        },
        {
          id: 'l-34',
          text: 'INFINITE POSSIBILITIES',
          size: 0.036,
          y: 0.78,
          color: '#77FFE2',
          direction: 'ltr',
        },
      ],
    },
  ],
  tracks: [
    { id: 't-1', sfx: 'pulse', role: 'music', gain: 0.22, fade_out: 0.45 },
    { id: 't-2', at: 2.25, sfx: 'sweep', dur: 0.65, gain: 0.28, role: 'fx' },
    { id: 't-3', at: 2.75, sfx: 'hit', dur: 0.65, gain: 0.42, role: 'fx' },
    { id: 't-4', at: 5.05, sfx: 'sweep', dur: 0.68, gain: 0.26, role: 'fx' },
    { id: 't-5', at: 5.55, sfx: 'ui', dur: 0.45, gain: 0.16, role: 'fx' },
  ],
};

export const MECHANICAL_3D_PROJECT: StudioProject = {
  title: 'Mechanical 3D · مونتاژ انفجاری',
  format: [720, 720],
  fps: 30,
  style: {
    palette: 'teal_obsidian',
    colors: { accent: '#73E4EA', bg_top: '#08131E', bg_bot: '#03080F' },
    fx: ['vignette'],
  },
  tracks: [
    { id: 'm-1', role: 'music', sfx: 'pulse', gain: 0.18, fade_out: 0.5 },
    { id: 'm-2', sfx: 'sweep', at: 0.35, dur: 0.85, gain: 0.26, role: 'fx' },
    { id: 'm-3', sfx: 'hit', at: 2.3, dur: 0.5, gain: 0.48, role: 'fx' },
  ],
  scenes: [
    {
      id: 'mech-1',
      dur: 4.0,
      clean: true,
      bg: '#08131E',
      goal: 'نمایش دقیق مونتاژ و انفجار قطعات مکانیکی',
      layers: [
        { kind: 'particles', count: 28, opacity: 0.18 },
        {
          kind: '3d',
          orbit: 185,
          azimuth: -30,
          spin: 60,
          explode: 1.05,
          elevation: 2.9,
          distance: 6.1,
          scale: 0.96,
          y: 0.46,
        },
        {
          text: 'MECHANICAL   /   EXPLODED VIEW',
          size: 0.028,
          y: 0.075,
          color: '#73E4EA',
          direction: 'ltr',
        },
        {
          text: 'مهندسی دقیق در فضا',
          size: 0.075,
          y: 0.85,
          type: 'words',
          reveal: 1.1,
        },
        {
          shape: 'box',
          color: '#73E4EA',
          w: [
            [0, 0.005],
            [1.4, 0.38],
            [3.8, 0.14],
          ],
          h: 0.006,
          y: 0.925,
        },
      ],
    },
  ],
};

export const DIALOGUE_PROJECT: StudioProject = {
  title: 'Dialogue · گفتار دوزبانه و زیرنویس',
  format: [960, 540],
  fps: 30,
  duck: 0.72,
  style: {
    palette: 'blue_dark',
    colors: { accent: '#77FFE2', bg_top: '#0D1724', bg_bot: '#060A11' },
    fx: ['glow', 'vignette'],
  },
  speakers: {
    A: { voice: 'fa', rate: 0.98 },
    B: { voice: 'en-US', rate: 1.0 },
  },
  tracks: [
    { id: 'd-1', role: 'music', sfx: 'pulse', gain: 0.18, fade_out: 0.45 },
    { id: 'd-2', frame: 89, sfx: 'sweep', dur: 0.45, gain: 0.3, role: 'fx' },
  ],
  scenes: [
    {
      id: 'dlg-1',
      clean: true,
      dur: 3.2,
      subtitle: 'سلام نیما، به استودیوی هوشمند خوش آمدی\nWelcome to AI Motion Studio',
      subtitle_y: 0.84,
      layers: [
        { kind: 'particles', count: 26, opacity: 0.2 },
        { kind: 'bot', scale: 0.65, y: 0.37 },
        { text: 'سلام نیما', size: 0.11, y: 0.67, type: 'words', reveal: 0.8 },
      ],
      tracks: [
        {
          id: 'dt-1',
          speaker: 'A',
          role: 'voice',
          say: 'سلام نیما، به استودیوی هوشمند خوش آمدی',
          at: 0.25,
        },
      ],
    },
    {
      id: 'dlg-2',
      clean: true,
      dur: 3.2,
      transition: 'scan',
      subtitle: 'از یک ایده ساده تا یک اثر کامل\nOne Idea, Infinite Possibilities',
      subtitle_y: 0.84,
      layers: [
        { kind: 'particles', count: 26, opacity: 0.2 },
        { kind: 'spectrum', scale: 0.7, y: 0.36 },
        {
          text: 'Welcome to Motion Studio',
          size: 0.082,
          y: 0.66,
          direction: 'ltr',
          type: 'type',
          reveal: 1.2,
        },
      ],
      tracks: [
        {
          id: 'dt-2',
          speaker: 'B',
          role: 'voice',
          say: 'Welcome to Motion Studio',
          at: 0.2,
        },
      ],
    },
  ],
};

export const LEGACY_ATHLETE_PROJECT: StudioProject = {
  title: 'Classic · همراه حرفه‌ای ورزشکاران',
  format: '9:16',
  fps: 30,
  palette: 'lime_dark',
  lang: 'fa',
  show_ring: true,
  show_numbers: true,
  show_progress: true,
  show_counter: true,
  brand: { text: 'همراه حرفه‌ای ورزشکاران' },
  scenes: [
    {
      id: 'ath-1',
      head: ['از امروز،', '*حرفه‌ای* پیش برو'],
      body: 'هر چیزی که برای دیده‌شدن لازم داری، یکجا',
      eyebrow: 'پکیج کامل همراهی',
      icon: 'spark',
      dur: 3.2,
    },
    {
      id: 'ath-2',
      head: ['برات رسانه', '*محیا* میکنه'],
      body: 'از تمریناتت و بازی‌هات فیلمبرداری می‌شود',
      eyebrow: 'رسانه و محتوا',
      icon: 'camera',
      dur: 3.6,
    },
    {
      id: 'ath-3',
      head: ['برنامه تمرینی', '*اختصاصی* تو'],
      body: 'چه بدنسازی، چه فنی — دقیق و هدفمند',
      eyebrow: 'تمرین',
      icon: 'dumbbell',
      dur: 3.6,
    },
    {
      id: 'ath-4',
      head: ['لایف‌استایلت را', '*کنترل* میکنه'],
      body: 'خواب، ریکاوری و روتین روزانه زیر نظر',
      eyebrow: 'لایف‌استایل',
      icon: 'pulse',
      dur: 3.6,
    },
    {
      id: 'ath-5',
      head: ['حرفه‌ای شدن', 'یک *انتخاب* است'],
      eyebrow: '',
      body: 'تیم همراهی حرفه‌ای ورزشکاران',
      cta: 'همین حالا شروع کن',
      icon: 'arrow',
      num: false,
      dur: 4.0,
    },
  ],
};

export function generateFromTemplate(
  text: string,
  templateId?: TemplateId,
  variant = 0,
  accent?: string
): StudioProject {
  const chosenId: TemplateId =
    templateId ||
    (text.match(/موتور|خودرو|car/i)
      ? 'auto'
      : text.match(/موسیقی|موزیک|music/i)
      ? 'music'
      : text.match(/درس|آموزش|learn/i)
      ? 'learn'
      : text.match(/بازی|گیم|gaming/i)
      ? 'gaming'
      : text.match(/ورزش|sport/i)
      ? 'sport'
      : text.match(/فناوری|اپلیکیشن|هوش|app|tech/i)
      ? 'tech'
      : 'ad');

  const tpl = TEMPLATES.find((t) => t.id === chosenId) || TEMPLATES[0];
  const isArabicChars = /[\u0621-\u064A]/.test(text);
  const lang = /[\u067E\u0686\u0698\u06AF\u06A9\u06CC]/.test(text)
    ? 'fa'
    : isArabicChars
    ? 'ar'
    : 'en';

  const chunks = text
    .split(/[.!?؟؛\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  let lines: string[] = [];
  for (const chunk of chunks) {
    const words = chunk.split(/\s+/);
    for (let i = 0; i < words.length; i += 6) {
      lines.push(words.slice(i, i + 6).join(' '));
    }
  }
  if (!lines.length) lines = [text.trim() || 'از یک ایده تا یک جهان'];
  if (lines.length === 1) {
    const pair =
      lang === 'fa'
        ? ['از نزدیک ببین', 'همین امروز شروع کن']
        : lang === 'ar'
        ? ['نظرة عن قرب', 'ابدأ اليوم']
        : ['A closer look', 'Start today'];
    lines =
      variant % 2 === 0
        ? [pair[0], lines[0], pair[1]]
        : [lines[0], pair[0], pair[1]];
  }

  const project: StudioProject = {
    title: lines[0].slice(0, 32),
    format: tpl.format,
    fps: 30,
    lang,
    style: {
      palette: tpl.palette,
      fx: [...tpl.fx],
      ...(accent ? { colors: { accent } } : {}),
    },
    scenes: lines.map((line, i) => {
      const mainLayer: Record<string, unknown> = {
        id: `tpl-el-${i}`,
        kind: tpl.kind,
        scale: tpl.kind === 'particles' ? 1 : tpl.kind === '3d' ? 0.92 : 0.48,
        y: tpl.kind === 'particles' ? 0.5 : 0.34,
        ...(tpl.kind === 'particles' ? { opacity: 0.24, count: 40 } : {}),
        ...(tpl.kind === 'route'
          ? {
              points: [
                [0.1, 0.7],
                [0.3, 0.32],
                [0.55, 0.65],
                [0.9, 0.2],
              ],
            }
          : {}),
        ...(tpl.kind === 'bars'
          ? { values: [0.23, 0.54, 0.35, 0.92, 0.72, 1.0] }
          : {}),
        ...(tpl.kind === '3d'
          ? { orbit: 150, explode: 0.85, spin: 40, distance: 6.5 }
          : {}),
      };
      const cycle: Array<StudioProject['scenes'][number]['transition']> = [
        tpl.transition,
        'fade',
        'slide',
      ];
      return {
        id: `tpl-sc-${i + 1}`,
        clean: true,
        dur: tpl.dur,
        transition: i === 0 ? 'auto' : cycle[(i - 1 + variant) % 3],
        layers: [
          mainLayer,
          {
            id: `tpl-txt-${i}`,
            text: line,
            size: tpl.format === '16:9' ? 0.08 : 0.095,
            y: [
              [0, 0.74],
              [0.75, 0.67],
            ],
            type: variant % 2 === 0 ? 'words' : 'type',
            reveal: 1.0,
          },
          {
            id: `tpl-bar-${i}`,
            shape: 'box',
            w: [
              [0, 0.01],
              [1, 0.28],
            ],
            h: 0.006,
            y: 0.79,
          },
        ],
      };
    }),
    tracks:
      chosenId === 'music' || chosenId === 'auto'
        ? [{ id: 'tpl-music', sfx: 'pulse', role: 'music', gain: 0.2, fade_out: 0.4 }]
        : [{ id: 'tpl-sweep', sfx: 'sweep', role: 'fx', at: 0.2, dur: 0.5, gain: 0.22 }],
  };

  return project;
}

export const ARCHIVE_ITEMS = [
  {
    id: 'final-showcase',
    title: 'نمونه نهایی (Motion Studio 2.0)',
    stage: 'نسخه ۰۸',
    type: 'video' as const,
    src: '/assets/aistudio/Motion-Studio_b077d631.mp4',
    poster: '/assets/aistudio/motion_cover_0bb25749.png',
    note: 'ترکیب HUD، ذرات، بخش سه‌بعدی و طیف فرکانس موسیقی با صداگذاری کامل',
  },
  {
    id: 'assembly-3d',
    title: 'خروجی Blender Cycles سه‌بعدی',
    stage: 'نسخه ۰۵',
    type: 'video' as const,
    src: '/assets/aistudio/assembly_fe5c9d12.mp4',
    note: 'انیمیشن مونتاژ انفجاری قطعات مکانیکی (اکنون در نسخه ۳.۰ به صورت زنده با Three.js رندر می‌شود)',
  },
  {
    id: 'orig-motion',
    title: 'ویدیوی اولیه (۹ سکانسی کلاسیک)',
    stage: 'نسخه اولیه',
    type: 'video' as const,
    src: '/assets/aistudio/motion_df059abe.mp4',
    poster: '/assets/aistudio/motion_cover_0bb25749.png',
    note: 'خروجی موتور اولیه engine.py برای همراه حرفه‌ای ورزشکاران (۹۷۲ فریم در ۳۰ فریم)',
  },
  {
    id: 'ms-02',
    title: 'فاز ۰۲ · تایم‌لاین و کی‌فریم فارسی',
    stage: 'نسخه ۰۲',
    type: 'video' as const,
    src: '/assets/aistudio/02_1705a233.mp4',
    note: 'پیش‌نمایش ۱۴۴ فریم از demo.json با تایپوگرافی و ترنزیشن اسلاید',
  },
  {
    id: 'ms-03',
    title: 'فاز ۰۳ · گفتار دوزبانه و زیرنویس SRT',
    stage: 'نسخه ۰۳',
    type: 'video' as const,
    src: '/assets/aistudio/03_18f8a387.mp4',
    note: 'دو گوینده فارسی و انگلیسی با کاهش خودکار موسیقی (Audio Ducking)',
  },
  {
    id: 'ms-04',
    title: 'فاز ۰۴ · طیف موسیقی، HUD و ذرات',
    stage: 'نسخه ۰۴',
    type: 'video' as const,
    src: '/assets/aistudio/04_9e8af218.mp4',
    note: 'اولین نسخه کامپوزیتور افکت‌ها و ترنزیشن liquid روی pulse.json',
  },
  {
    id: 'ms-05',
    title: 'فاز ۰۵ · استیج مکانیکی Cycles',
    stage: 'نسخه ۰۵',
    type: 'video' as const,
    src: '/assets/aistudio/05_6534f77c.mp4',
    note: 'رندر قطعات با دیسکوهای فلزی و مسی و دوربین چرخان',
  },
  {
    id: 'ms-06',
    title: 'فاز ۰۶ · کارگردان محلی و قالب خودرویی',
    stage: 'نسخه ۰۶',
    type: 'video' as const,
    src: '/assets/aistudio/06_5f4ad9ec.mp4',
    note: 'تولید پروژه خودکار با director.py و تحلیل ویدیو',
  },
  {
    id: 'orig-cover',
    title: 'کاور نسخه اولیه',
    stage: 'نسخه اولیه',
    type: 'image' as const,
    src: '/assets/aistudio/motion_cover_0bb25749.png',
    note: 'خروجی کاور 1080x1920 موتور engine.py',
  },
  {
    id: 'orig-contact',
    title: 'استوری‌بورد (Contact Sheet) ۹ سکانسی',
    stage: 'نسخه اولیه',
    type: 'image' as const,
    src: '/assets/aistudio/motion_contact_61e1c34a.png',
    note: 'نمای کلی همه سکانس‌های پروژه همراه حرفه‌ای ورزشکاران',
  },
];
