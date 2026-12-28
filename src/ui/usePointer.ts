import { useMemo, useRef, type PointerEvent as E, type RefObject } from 'react';
import type { Hit, World } from '../engine/World';

/** Дотик, перетягування, щипок двома пальцями й гортання між сценами */
export function usePointer(world: RefObject<World | null>, onHit: (h: Hit) => void, step: (n: number) => void) {
  const st = useRef({ pts: new Map<number, { x: number; y: number }>(), moved: 0, x: 0, y: 0, pinch: 0, multi: false });
  return useMemo(() => {
    const s = st.current, span = () => { const [a, b] = [...s.pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, end = (e: E<HTMLCanvasElement>) => { s.pts.delete(e.pointerId); if (!s.pts.size) world.current?.release(); };
    return {
      onPointerDown: (e: E<HTMLCanvasElement>) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* вказівник уже зник */ } if (!s.pts.size) { s.moved = 0; s.multi = false; s.x = e.clientX; s.y = e.clientY; } s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (s.pts.size === 2) { s.multi = true; s.pinch = span(); } },
      onPointerMove: (e: E<HTMLCanvasElement>) => {
        const w = world.current, p = s.pts.get(e.pointerId); if (!w) return; if (!p) { if (e.pointerType === 'mouse') e.currentTarget.style.cursor = w.hover(e.clientX, e.clientY) ? 'pointer' : ''; return; }
        const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; s.moved += Math.hypot(dx, dy);
        if (s.pts.size === 2) { const d = span(); w.zoom(d / s.pinch); s.pinch = d; } else if (!s.multi && s.moved > 6) w.drag(dx, dy);
      },
      onPointerUp: (e: E<HTMLCanvasElement>) => {
        const w = world.current, had = s.pts.has(e.pointerId); end(e); if (!w || !had || s.multi) return; const dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (s.moved < 12) onHit(w.tap(e.clientX, e.clientY)); else if (w.phase !== 'tree' && w.phase !== 'globe' && w.phase !== 'goat' && e.pointerType !== 'mouse' && Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.4) step(dy < 0 ? 1 : -1);
      },
      onPointerCancel: end,
    };
  }, [world, onHit, step]);
}
