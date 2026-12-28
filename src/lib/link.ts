import { TONES } from '../config/content';
import { THEMES, type ThemeId } from '../config/themes';

export interface Letter { to: string; from: string; text: string; theme: ThemeId }
export const LIMITS = { to: 40, from: 40, text: 300 };
const SEP = '\u001f';

/** Кирилиця займає один байт замість двох, тож посилання виходить удвічі коротшим */
function pack(s: string): string {
  const out: number[] = [];
  for (const ch of s) { const c = ch.codePointAt(0)!; if (c > 1 && c < 128) out.push(c); else if (c >= 0x400 && c < 0x480) out.push(c - 0x400 + 128); else out.push(1, (c >> 16) & 255, (c >> 8) & 255, c & 255); }
  return btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unpack(s: string): string {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); let out = '';
  for (let i = 0; i < b.length; i++) { const c = b.charCodeAt(i); if (c === 1) { out += String.fromCodePoint((b.charCodeAt(i + 1) << 16) | (b.charCodeAt(i + 2) << 8) | b.charCodeAt(i + 3)); i += 3; } else out += c < 128 ? String.fromCharCode(c) : String.fromCharCode(c - 128 + 0x400); }
  return out;
}
/** Привітання живе в самому посиланні після «#»: сервер його не бачить і ніде не зберігає */
export function encode(l: Letter): string {
  let text = l.text.trim(), ref = '';
  TONES.forEach((t, i) => t.texts.forEach((x, j) => { if (x === text) ref = `${i}.${j}`; }));
  if (ref) text = '';
  return 'v1-' + pack([THEMES.findIndex((t) => t.id === l.theme), ref, l.to.trim(), l.from.trim(), text].join(SEP));
}
export function decode(hash: string): Letter | null {
  const m = /^#?v1-([\w-]+)$/.exec(hash); if (!m) return null;
  try {
    const [th, ref, to, from, own] = unpack(m[1]).split(SEP); if (own === undefined) return null; const [i, j] = ref.split('.').map(Number), text = ref ? TONES[i]?.texts[j] : own; if (!text) return null;
    return { theme: THEMES[Number(th)]?.id ?? 'gold', to: to.slice(0, LIMITS.to), from: from.slice(0, LIMITS.from), text: text.slice(0, LIMITS.text) };
  } catch { return null; }
}
export const siteUrl = () => location.origin.startsWith('http') ? location.origin + location.pathname : location.href.split('#')[0];
export const letterUrl = (l: Letter) => `${siteUrl()}#${encode(l)}`;
export const shareTo = {
  telegram: (u: string, t: string) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
  viber: (u: string, t: string) => `viber://forward?text=${encodeURIComponent(`${t} ${u}`)}`,
  whatsapp: (u: string, t: string) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}`,
  facebook: (u: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`,
};
