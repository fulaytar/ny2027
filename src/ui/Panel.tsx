import { TEXT } from '../config/content';
import { themeOf, type ThemeId } from '../config/themes';
import { ThemePick } from './bits';
import { usePop } from './usePop';

export interface Settings { snow: number; fire: number; sound: boolean; quality: 1 | 2 | null; calm: boolean; theme: ThemeId }
export const DEFAULTS: Settings = { snow: 0.7, fire: 1, sound: true, quality: null, theme: 'gold', calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
const KEY = 'ny2027';
export function load(): Settings { try { const v = { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> & { music?: boolean }) }; const num = (x: unknown, d: number, max: number) => (typeof x === 'number' && x >= 0 && x <= max ? x : d); return { theme: themeOf(v.theme).id, sound: v.music !== false, snow: num(v.snow, DEFAULTS.snow, 1), fire: num(v.fire, DEFAULTS.fire, 2), quality: v.quality === 1 || v.quality === 2 ? v.quality : null, calm: typeof v.calm === 'boolean' ? v.calm : DEFAULTS.calm }; } catch { return DEFAULTS; } }
export function save(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify({ ...s, sound: undefined, music: s.sound })); } catch { /* приватний режим */ } }

export function Panel({ s, set, onTheme, onClose }: { s: Settings; set: (p: Partial<Settings>) => void; onTheme: (t: ThemeId) => void; onClose: () => void }) {
  const t = TEXT.panel, box = usePop(onClose);
  return (
    <div className="pop panel" ref={box} role="dialog" aria-label={t.title}>
      <h2>{t.title}</h2>
      <ThemePick value={s.theme} onPick={onTheme} />
      <label>{t.snow}<input type="range" min="0" max="1" step="0.05" value={s.snow} onChange={(e) => set({ snow: +e.target.value })} /></label>
      <label>{t.fire}<input type="range" min="0" max="2" step="0.1" value={s.fire} onChange={(e) => set({ fire: +e.target.value })} /></label>
      <label className="check" data-sound>{t.sound}<input type="checkbox" checked={s.sound} onChange={(e) => set({ sound: e.target.checked })} /></label>
      <label className="check">{t.calm}<input type="checkbox" checked={s.calm} onChange={(e) => set({ calm: e.target.checked })} /></label>
      <fieldset><legend>{t.quality}</legend>{([null, 1, 2] as const).map((q) => <button key={String(q)} type="button" aria-pressed={s.quality === q} onClick={() => set({ quality: q })}>{q === null ? t.auto : t.levels[q]}</button>)}</fieldset>
      <button type="button" className="reset" onClick={() => { set(DEFAULTS); onTheme(DEFAULTS.theme); }}>{t.reset}</button>
    </div>
  );
}
