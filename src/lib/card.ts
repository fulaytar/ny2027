import { TEXT } from '../config/content';
import { themeOf } from '../config/themes';
import type { World } from '../engine/World';
import type { Letter } from './link';

const lines = (x: CanvasRenderingContext2D, s: string, w: number) => { const out: string[] = []; for (const p of s.split('\n')) { let l = ''; for (const word of p.split(/\s+/)) { const n = l ? `${l} ${word}` : word; if (x.measureText(n).width > w && l) { out.push(l); l = word; } else l = n; } out.push(l); } return out; };
/** Листівка 1080×1350: кадр зимового світу й текст привітання */
export async function makeCard(world: World, l: Letter): Promise<Blob> {
  const W = 1080, H = 1350, serif = (n: number) => `600 ${n}px "Playfair Display Variable", serif`, sans = (n: number) => `500 ${n}px "Manrope Variable", sans-serif`, sample = l.to + l.text + l.from;
  await Promise.all([document.fonts.load(serif(60), sample), document.fonts.load(sans(30), sample)]);
  const c = world.snapshot(W, H), x = c.getContext('2d')!, css = themeOf(l.theme).css; const g = x.createLinearGradient(0, H * 0.52, 0, H); g.addColorStop(0, 'rgba(5,7,20,0)'); g.addColorStop(0.3, 'rgba(5,7,20,.74)'); g.addColorStop(1, 'rgba(5,7,20,.93)'); x.fillStyle = g; x.fillRect(0, H * 0.52, W, H * 0.48);
  x.textAlign = 'center'; const max = W - 150; let size = 40, body: string[] = []; for (; size > 24; size -= 2) { x.font = sans(size); body = lines(x, l.text, max); if (body.length * size * 1.42 < 330) break; }
  let hs = 66; const head = l.to ? `${l.to}, з Новим роком!` : TEXT.momentTitle; for (; hs > 34; hs -= 2) { x.font = serif(hs); if (x.measureText(head).width < max) break; }
  const from = l.from ? 58 : 0; let y = H - 66 - from - body.length * size * 1.42; x.fillStyle = css.number; x.font = serif(hs); x.fillText(head, W / 2, y - 30); y += size * 1.12; x.fillStyle = '#f5f8ff'; x.font = sans(size); for (const s of body) { x.fillText(s, W / 2, y); y += size * 1.42; }
  if (l.from) { x.fillStyle = css.number; x.font = serif(38); x.fillText(l.from, W / 2, H - 58); }
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', 0.93));
}
