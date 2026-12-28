import type { ReactNode } from 'react';
import { THEMES, type ThemeId } from '../config/themes';
import type { Scene } from '../config/scenes';

export const Icon = ({ d, fill }: { d: string; fill?: boolean }) => <svg viewBox="0 0 24 24" width="21" height="21" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
export const I = {
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z', waves: 'M15.5 9a4 4 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11', mute: 'M16 9.5l5 5M21 9.5l-5 5', tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4', menu: 'M4 7h16M4 12h16M4 17h10', salute: 'M12 9.500V3M12 21v-6.500M9.500 12H3M21 12h-6.500M10.200 10.200 5.800 5.800M18.200 18.200l-4.400-4.400M13.800 10.200l4.400-4.400M5.800 18.200l4.400-4.400', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  telegram: 'M21.4 4.1 2.9 11.3c-1 .4-1 1.7.1 2l4.5 1.4 1.8 5.4c.3.8 1.3 1 1.9.4l2.5-2.4 4.6 3.4c.7.5 1.6.1 1.8-.7L23 5.4c.2-1-.7-1.7-1.6-1.3zM9.3 14.2l8.6-6.1-7 7.2-.3 3.2-1.3-4.3z',
  viber: 'M12 2.5c-5.300 0-9 2.600-9 8.300 0 3 1.100 5.100 3 6.500v3.900c0 .4.5.6.8.3l2.800-2.900c.8.1 1.600.2 2.400.2 5.300 0 9-2.600 9-8s-3.700-8.300-9-8.300zM8.300 6.300c.4-.3.9-.2 1.200.2l1 1.500c.3.4.2.9-.2 1.200l-.5.4c.4 1.300 1.600 2.500 2.900 2.900l.4-.5c.3-.4.8-.5 1.200-.2l1.500 1c.4.3.5.8.2 1.200-.6.9-1.500 1.300-2.500 1C10.300 14 8 11.700 7.200 8.800c-.2-1 .2-1.900 1.100-2.500zM12.300 5.700c2.600.1 4.500 2 4.600 4.600h-1.100c-.1-2-1.500-3.400-3.500-3.500V5.700z',
  whatsapp: 'M12 2.500A9.400 9.400 0 0 0 3.900 16.700L2.700 21.300l4.700-1.200A9.400 9.400 0 1 0 12 2.500zM8.700 7c.3 0 .5 0 .7.500l.8 1.900c.1.2 0 .5-.1.7l-.6.7c.7 1.400 1.800 2.400 3.300 3l.8-.9c.2-.2.4-.3.7-.2l1.800.9c.3.1.4.3.4.600-.1 1.400-1.200 2.300-2.600 2.200C10.100 16 7.300 13.200 7 9.700 7 8.300 7.600 7 8.700 7z',
  facebook: 'M13.800 21.500v-8.200h2.800l.5-3.300h-3.300V7.900c0-1 .4-1.700 1.800-1.700h1.600V3.300c-.3 0-1.300-.2-2.400-.2-2.500 0-4.200 1.500-4.200 4.300V10H7.500v3.300h3.100v8.200h3.200z',
};
export function Scenery({ id, phase, kind, label, children }: { id: Scene; phase: string; kind: 'low' | 'side' | 'mid' | 'foot'; label?: string; children: ReactNode }) {
  return <section className={`scene ${kind}`} data-scene={id} data-on={phase === id || undefined} inert={phase !== id} aria-label={label}>{children}</section>;
}
export function ThemePick({ value, onPick, big }: { value: ThemeId; onPick: (t: ThemeId) => void; big?: boolean }) {
  return <div className={big ? 'moods big' : 'moods'} role="group">{THEMES.map((t) => <button key={t.id} type="button" aria-pressed={t.id === value} onClick={() => onPick(t.id)}><i style={{ background: `linear-gradient(150deg, ${t.swatch[0]} 38%, ${t.swatch[1]} 39% 66%, ${t.swatch[2]} 67%)` }} />{t.name}</button>)}</div>;
}
