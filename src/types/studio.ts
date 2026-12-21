export type EaseType = 'smooth' | 'linear' | 'out' | 'hold' | 'back';

export type KeyframeList = Array<[number, number]>;
export type AnimatableNumber = number | KeyframeList;

export type PaletteName =
  | 'lime_dark'
  | 'orange_dark'
  | 'blue_dark'
  | 'red_dark'
  | 'violet_dark'
  | 'gold_dark'
  | 'paper_light'
  | 'clean_light'
  | 'teal_obsidian';

export type TransitionType =
  | 'auto'
  | 'cut'
  | 'fade'
  | 'slide'
  | 'wipe'
  | 'flash'
  | 'burn'
  | 'zoom'
  | 'rgb'
  | 'glitch'
  | 'whip'
  | 'portal'
  | 'liquid'
  | 'dissolve'
  | 'ink'
  | 'smoke'
  | 'shatter'
  | 'scan'
  | 'sweep';

export type SceneFxType =
  | 'glow'
  | 'rgb'
  | 'night'
  | 'thermal'
  | 'scan'
  | 'grain'
  | 'vignette'
  | 'blur'
  | 'grade'
  | 'shake'
  | 'crt'
  | 'hologram'
  | 'anamorphic';

export type LayerKind =
  | 'hud'
  | 'route'
  | 'bars'
  | 'spectrum'
  | 'bot'
  | 'flare'
  | 'particles'
  | 'rain'
  | 'snow'
  | 'sparks'
  | 'fire'
  | 'smoke'
  | 'bokeh'
  | '3d'
  | 'god_rays'
  | 'light_trails'
  | 'counter'
  | 'icon';

export type TextAnimType =
  | 'static'
  | 'words'
  | 'type'
  | 'neon'
  | 'extrude'
  | 'kinetic'
  | 'glass'
  | 'metal'
  | 'shatter';

export type PartShape = 'disc' | 'box' | 'ring' | 'ball' | 'text';
export type MaterialName =
  | 'metal'
  | 'black'
  | 'copper'
  | 'glass'
  | 'plastic'
  | 'wood'
  | 'cloth';

export interface StagePart {
  shape: PartShape;
  r?: number;
  z?: number;
  height?: number;
  xyz?: [number, number, number];
  material?: MaterialName;
  offset?: [number, number, number];
  text?: string;
}

export interface StudioLayer {
  id?: string;
  start?: number;
  end?: number;
  x?: AnimatableNumber;
  y?: AnimatableNumber;
  opacity?: AnimatableNumber;
  scale?: AnimatableNumber;
  angle?: AnimatableNumber;
  ease?: EaseType;
  color?: string;
  count?: number;
  seed?: number;

  // Text layer
  text?: string;
  size?: number;
  weight?: 'reg' | 'bold' | 'black';
  direction?: 'rtl' | 'ltr';
  type?: TextAnimType;
  reveal?: number;

  // Shape layer
  shape?: 'box' | 'circle';
  w?: AnimatableNumber;
  h?: AnimatableNumber;

  // Media layer (image or video URL / uploaded object URL)
  src?: string;
  fit?: 'cover' | 'contain';
  focus_x?: AnimatableNumber;
  focus_y?: AnimatableNumber;
  trim?: number;
  loop?: boolean;
  reverse?: boolean;
  speed?: number;
  key?: [number, number, number];
  threshold?: number;

  // Procedural / 3D / special layer
  kind?: LayerKind;
  points?: Array<[number, number]>;
  values?: number[];
  icon?: string;
  value?: AnimatableNumber;
  suffix?: string;
  prefix?: string;
  label?: string;

  // 3D Stage options (Three.js PBR procedural engine & Blender export spec)
  parts?: StagePart[];
  orbit?: number;
  azimuth?: number;
  spin?: number;
  explode?: number;
  distance?: number;
  elevation?: number;
  dolly?: number;
  pan?: number;
  tilt?: number;
  lens?: number;
  zoom?: number;
  fstop?: number;
  samples?: number;
  denoise?: boolean;
  motion_blur?: boolean;
}

export type AudioRole = 'music' | 'voice' | 'fx';
export type SfxKind = 'hit' | 'sweep' | 'ambient' | 'ui' | 'pulse';

export interface AudioTrack {
  id?: string;
  role?: AudioRole;
  speaker?: string;
  src?: string;
  sfx?: SfxKind;
  say?: string;
  caption?: string;
  voice?: string;
  rate?: number;
  pitch?: number;
  at?: number;
  frame?: number;
  beat?: number;
  dur?: number;
  gain?: number;
  fade_in?: number;
  fade_out?: number;
  loop?: boolean;
  normalize?: boolean;
  denoise?: boolean;
  lexicon?: Record<string, string>;
}

export interface StudioScene {
  id?: string;
  dur: number;
  clean?: boolean;
  bg?: string;
  transition?: TransitionType;
  cross?: number;
  fx?: SceneFxType[];
  brightness?: AnimatableNumber;
  contrast?: AnimatableNumber;
  saturation?: AnimatableNumber;
  blur?: AnimatableNumber;
  subtitle?: string;
  directions?: Array<'rtl' | 'ltr'>;
  subtitle_y?: number;
  camera_note?: string;
  emotion?: string;
  goal?: string;
  layers?: StudioLayer[];
  tracks?: AudioTrack[];

  // Legacy engine.py compatibility fields
  eyebrow?: string;
  head?: string[] | string;
  body?: string;
  cta?: string;
  icon?: string;
  num?: boolean;
}

export interface PaletteColors {
  bg_top: string;
  bg_bot: string;
  accent: string;
  text: string;
  muted: string;
  glow: string;
}

export interface StudioStyle {
  palette?: PaletteName;
  colors?: Partial<PaletteColors>;
  fx?: SceneFxType[];
  lang?: 'auto' | 'fa' | 'ar' | 'en';
  brand?: {
    text?: string;
    side_text?: string;
    logo?: string;
  };
  head_size?: number;
  body_size?: number;
  motion_style?: 'calm' | 'crisp' | 'cinematic' | 'kinetic';
}

export type FormatSpec = '9:16' | '16:9' | '1:1' | '4:5' | '4:3' | [number, number];

export interface StudioProject {
  title?: string;
  format: FormatSpec;
  fps: number;
  bpm?: number;
  duck?: number;
  palette?: PaletteName;
  colors?: Partial<PaletteColors>;
  lang?: 'auto' | 'fa' | 'ar' | 'en';
  brand?: {
    text?: string;
    side_text?: string;
    logo?: string;
  };
  show_ring?: boolean;
  show_numbers?: boolean;
  show_progress?: boolean;
  show_counter?: boolean;
  crossfade?: number;
  style?: StudioStyle;
  speakers?: Record<string, { voice?: string; rate?: number; pitch?: number }>;
  tracks?: AudioTrack[];
  scenes: StudioScene[];
}

export type AiRoleId =
  | 'director'
  | 'animator'
  | 'camera'
  | 'artist3d'
  | 'voice'
  | 'sound'
  | 'editor'
  | 'color'
  | 'translator'
  | 'inspector';

export interface AiRoleMeta {
  id: AiRoleId;
  labelFa: string;
  labelEn: string;
  focusFa: string;
  focusEn: string;
}

export type TemplateId =
  | 'ad'
  | 'cinema'
  | 'tech'
  | 'sport'
  | 'auto'
  | 'learn'
  | 'news'
  | 'social'
  | 'gaming'
  | 'company'
  | 'doc'
  | 'music';

export interface StudioTemplateMeta {
  id: TemplateId;
  nameFa: string;
  categoryFa: string;
  palette: PaletteName;
  fx: SceneFxType[];
  transition: TransitionType;
  kind: LayerKind;
  format: FormatSpec;
  dur: number;
  descriptionFa: string;
}

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  label: string;
  snapshot: StudioProject;
}

export interface QcReport {
  width: number;
  height: number;
  fps: number;
  totalDuration: number;
  totalFrames: number;
  sceneCount: number;
  cuts: number[];
  transitions: string[];
  estimatedH264MB: number;
  estimated2dSeconds: number;
  warnings: string[];
  subtitleCount: number;
}
