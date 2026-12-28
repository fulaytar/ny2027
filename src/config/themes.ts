import type { BurstKind } from '../engine/particles';

export type ThemeId = 'gold' | 'winter' | 'cyber' | 'tale' | 'fest';
type RGB = [number, number, number];
/** Колір із hex у лінійному просторі, k — яскравість */
const x = (hex: string, k = 1): RGB => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return k * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); }) as RGB;

/** Усе, що плавно перетікає між темами: кольори й числа однаковими масивами */
export interface Mood {
  zenith: RGB; horizon: RGB; band: RGB; glow: RGB; moon: RGB; cloud: [number];
  aurora: number[]; auroraPower: [number];
  fog: RGB; key: RGB; hemi: RGB; ground: RGB; grid: RGB; ice: RGB;
  face: RGB; rim: RGB; metal: [number, number, number]; rough: [number, number]; neon: RGB; dustA: RGB; dustB: RGB;
  needle: RGB; needleGlow: RGB; bulbs: number[]; balls: number[]; star: RGB; warm: RGB;
  flake: RGB; flakes: [number, number, number];
  props: [number, number, number, number, number, number]; bloom: [number];
}
export interface Theme { id: ThemeId; name: string; swatch: [string, string, string]; css: { accent: string; top: string; low: string; ink: string; number: string }; mood: Mood; fire: { hues: RGB[]; kinds: BurstKind[]; rate: number }; pitch: number }

const GOLD: Mood = {
  zenith: [0.0035, 0.005, 0.018], horizon: [0.03, 0.04, 0.115], band: [0.078, 0.037, 0.051], glow: [0.012, 0.03, 0.085], moon: [1, 1, 1], cloud: [0.62],
  aurora: [...x('#2fe6a4'), ...x('#7a4dff'), ...x('#39d7ff'), ...x('#9b7bff'), ...x('#4dffb8'), ...x('#ff6fb1')], auroraPower: [1],
  fog: x('#0d1533'), key: x('#9ab8ff', 1.15), hemi: x('#2a3a80', 0.42), ground: [1, 1, 1], grid: [0, 0, 0], ice: [1, 1, 1],
  face: x('#ffb638'), rim: x('#ffc65a'), metal: [1, 1, 1.15], rough: [0.2, 0.2], neon: [0, 0, 0], dustA: [1, 0.55, 0.16], dustB: [1, 0.86, 0.55],
  needle: [1, 1, 1], needleGlow: [0, 0, 0], bulbs: [1, 0.62, 0.22, 1, 0.5, 0.16, 1, 0.3, 0.18, 0.45, 0.75, 1, 1, 0.8, 0.42],
  balls: [...x('#ffb23a'), ...x('#c8102e'), ...x('#ffd27a'), ...x('#7fc7ff'), ...x('#e63a4b')], star: x('#ff9a1e', 0.9), warm: x('#ff9a3c', 34),
  flake: [0.84, 0.9, 1], flakes: [1, 0, 0], props: [1, 0, 0, 0, 0, 1], bloom: [0.42],
};

export const THEMES: Theme[] = [
  { id: 'gold', name: 'Золота ніч', swatch: ['#10183c', '#2fe6a4', '#f5c451'], css: { accent: '#f5c451', top: '#ffe09a', low: '#d9992b', ink: '#241503', number: '#ffe3a3' }, mood: GOLD, pitch: 0,
    fire: { rate: 1, kinds: ['peony', 'willow', 'ring', 'double', 'peony', 'palm', 'crackle', 'willow'], hues: [[1, 0.42, 0.07], [1, 0.58, 0.2], [0.12, 0.42, 1], [1, 0.1, 0.14], [0.42, 0.2, 1], [0.1, 0.95, 0.42], [1, 0.2, 0.55], [0.75, 0.85, 1]] } },
  { id: 'winter', name: 'Зимова магія', swatch: ['#0b3558', '#8edbff', '#f5f8ff'], css: { accent: '#9fe2ff', top: '#e6f8ff', low: '#6cbfe8', ink: '#04202f', number: '#dff5ff' }, pitch: 5,
    fire: { rate: 0.55, kinds: ['willow', 'ring', 'peony', 'willow'], hues: [[0.35, 0.75, 1], [0.8, 0.92, 1], [0.2, 0.5, 1], [0.55, 1, 0.95], [0.6, 0.5, 1]] },
    mood: { ...GOLD, zenith: [0.002, 0.012, 0.034], horizon: [0.03, 0.12, 0.2], band: [0.03, 0.12, 0.15], glow: [0.01, 0.07, 0.12], moon: [0.9, 1.15, 1.35], cloud: [0.35],
      aurora: [...x('#38f5e0'), ...x('#3c8bff'), ...x('#7df3ff'), ...x('#5b7bff'), ...x('#a8fff0'), ...x('#7fb8ff')], auroraPower: [1.45],
      fog: x('#123a5c'), key: x('#b9e4ff', 1.0), hemi: x('#2f6ea0', 0.36), ground: [0.86, 1, 1.08], ice: [0.9, 1.7, 2],
      face: x('#6fbfe8'), rim: x('#f4fcff'), metal: [0.85, 1, 1.25], rough: [0.16, 0.12], neon: [0.05, 0.22, 0.34], dustA: [0.4, 0.8, 1], dustB: [0.92, 0.98, 1],
      needle: [1.5, 1.9, 2.3], needleGlow: [0, 0.006, 0.012], bulbs: [0.5, 0.85, 1, 0.9, 0.96, 1, 0.3, 0.62, 1, 0.7, 0.92, 1, 0.95, 0.98, 1],
      balls: [...x('#d9f2ff'), ...x('#4aa3e0'), ...x('#ffffff'), ...x('#1f6fb8'), ...x('#bfe6ff')], star: x('#7fd4ff', 1.1), warm: x('#8fd0ff', 30),
      flakes: [1.6, 0, 0], props: [1, 0, 1, 0, 0, 0], bloom: [0.46] } },
  { id: 'cyber', name: 'Кіберніч', swatch: ['#140a3a', '#ff2fa0', '#19e3ff'], css: { accent: '#19e3ff', top: '#8ff4ff', low: '#0fb0dc', ink: '#02131c', number: '#a6f6ff' }, pitch: -4,
    fire: { rate: 0.9, kinds: ['ring', 'double', 'crackle', 'ring', 'peony'], hues: [[1, 0.06, 0.45], [0.03, 0.75, 1], [0.45, 0.1, 1], [0.1, 1, 0.65]] },
    mood: { ...GOLD, zenith: [0.006, 0.002, 0.026], horizon: [0.09, 0.012, 0.13], band: [0.36, 0.03, 0.22], glow: [0.05, 0.01, 0.13], moon: [1.3, 0.55, 1.2], cloud: [0.5],
      aurora: [...x('#ff2fa0'), ...x('#5a1dff'), ...x('#19e3ff'), ...x('#7a2bff'), ...x('#ff4fd8'), ...x('#19e3ff')], auroraPower: [0.5],
      fog: x('#220a48'), key: x('#7a5cff', 0.85), hemi: x('#4a1d9a', 0.5), ground: [0.32, 0.26, 0.6], grid: [0.05, 0.55, 0.9], ice: [1.1, 0.5, 1.7],
      face: x('#10133a'), rim: x('#39407a'), metal: [1, 1, 0.9], rough: [0.24, 0.2], neon: [0.12, 1.7, 2.5], dustA: [1, 0.12, 0.6], dustB: [0.2, 0.9, 1],
      needle: [0.55, 0.32, 1.5], needleGlow: [0.018, 0.002, 0.05], bulbs: [1, 0.1, 0.55, 0.05, 0.8, 1, 0.5, 0.15, 1, 1, 0.1, 0.55, 0.1, 1, 0.75],
      balls: [...x('#ff2fa0'), ...x('#19e3ff'), ...x('#7a2bff'), ...x('#19e3ff'), ...x('#ff6fd0')], star: x('#19e3ff', 1.8), warm: x('#ff3fb0', 26),
      flake: [0.35, 0.85, 1], flakes: [0.7, 1, 0.15], props: [0, 1, 0, 0, 0, 0], bloom: [0.55] } },
  { id: 'tale', name: 'Різдвяна казка', swatch: ['#3a1030', '#c4132f', '#ffd27a'], css: { accent: '#ffcf7a', top: '#ffe9bd', low: '#e0a040', ink: '#3a0c10', number: '#ffe6bb' }, pitch: 3,
    fire: { rate: 0.45, kinds: ['willow', 'heart', 'peony'], hues: [[1, 0.4, 0.08], [1, 0.12, 0.12], [1, 0.62, 0.25], [0.2, 0.9, 0.35]] },
    mood: { ...GOLD, zenith: [0.012, 0.006, 0.03], horizon: [0.11, 0.045, 0.12], band: [0.4, 0.15, 0.09], glow: [0.09, 0.03, 0.07], moon: [1.25, 1.05, 0.75], cloud: [0.85], auroraPower: [0.12],
      fog: x('#321a3f'), key: x('#c2b2ff', 1.2), hemi: x('#6a3f86', 0.55), ground: [1.05, 0.93, 1], ice: [1.5, 0.95, 1.3],
      face: x('#b3091f'), rim: x('#ffc456'), metal: [0.25, 1, 0.85], rough: [0.24, 0.18], neon: [0, 0, 0], dustA: [1, 0.5, 0.14], dustB: [1, 0.8, 0.5],
      needle: [1.05, 1.15, 0.9], bulbs: [1, 0.55, 0.16, 1, 0.16, 0.08, 1, 0.68, 0.3, 0.2, 0.9, 0.3, 1, 0.55, 0.16],
      balls: [...x('#c4132f'), ...x('#ffbf4a'), ...x('#c4132f'), ...x('#f3e7d2'), ...x('#1d7a46')], star: x('#ffa530', 1.3), warm: x('#ff8a30', 62),
      flakes: [1.35, 0, 0], props: [1, 0, 0, 1, 0, 0], bloom: [0.46] } },
  { id: 'fest', name: 'Фестиваль салютів', swatch: ['#24105a', '#ff5a3c', '#ffd23c'], css: { accent: '#ffc83a', top: '#ffe48a', low: '#ff9a2c', ink: '#2a0f02', number: '#fff0c0' }, pitch: 7,
    fire: { rate: 3.6, kinds: ['peony', 'double', 'palm', 'crackle', 'ring', 'willow', 'heart'], hues: [[1, 0.1, 0.12], [1, 0.45, 0.05], [1, 0.8, 0.15], [0.1, 0.95, 0.35], [0.1, 0.45, 1], [0.5, 0.15, 1], [1, 0.15, 0.6]] },
    mood: { ...GOLD, zenith: [0.006, 0.003, 0.022], horizon: [0.06, 0.02, 0.13], band: [0.17, 0.05, 0.1], glow: [0.04, 0.012, 0.1], cloud: [0.95], auroraPower: [0],
      fog: x('#1d1040'), key: x('#a596ff', 0.95), hemi: x('#4a2f96', 0.5), ice: [1.2, 0.9, 1.6],
      face: x('#ff8a2a'), rim: x('#ffe27a'), metal: [1, 1, 1.25], rough: [0.2, 0.16], neon: [0.06, 0.012, 0.04], dustA: [1, 0.3, 0.3], dustB: [1, 0.85, 0.4],
      bulbs: [1, 0.12, 0.12, 1, 0.65, 0.1, 0.15, 0.9, 0.35, 0.15, 0.45, 1, 0.9, 0.2, 0.9], star: x('#ffb020', 1.6), flakes: [0.55, 0, 1], props: [1, 0, 0, 0, 1, 0], bloom: [0.5] } },
];
export const themeOf = (id: string | null | undefined): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0];
/** Гірлянди для ялинки */
export const GARLANDS: { name: string; css: string; c: number[] | null }[] = [
  { name: 'Як у темі', css: 'conic-gradient(#ffb23a,#e63a4b,#7fc7ff,#ffb23a)', c: null },
  { name: 'Тепле світло', css: '#ffb45a', c: [1, 0.55, 0.16, 1, 0.62, 0.22, 1, 0.5, 0.14, 1, 0.7, 0.32, 1, 0.58, 0.2] },
  { name: 'Крижане', css: '#8edbff', c: [0.4, 0.8, 1, 0.8, 0.94, 1, 0.25, 0.6, 1, 0.6, 0.9, 1, 0.9, 0.97, 1] },
  { name: 'Рожеве', css: '#ff5fa8', c: [1, 0.15, 0.5, 1, 0.45, 0.7, 0.8, 0.15, 1, 1, 0.2, 0.4, 1, 0.6, 0.75] },
  { name: 'Різнобарвне', css: 'conic-gradient(#ff4040,#ffd23c,#3ce07a,#3c8cff,#c04cff,#ff4040)', c: [1, 0.12, 0.12, 1, 0.65, 0.1, 0.15, 0.9, 0.35, 0.15, 0.45, 1, 0.8, 0.2, 1] },
];
