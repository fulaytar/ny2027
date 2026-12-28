import { useCallback, useEffect, type RefObject } from 'react';
import type { World } from '../engine/World';

type Ask = { requestPermission?: () => Promise<string> };
/** Телефон у руках: нахил рухає глибину сцени, струс — снігову кулю */
export function useMotion(world: RefObject<World | null>) {
  useEffect(() => {
    if (!matchMedia('(pointer: coarse)').matches) return;
    let base: number | null = null, last = 0;
    const tilt = (e: DeviceOrientationEvent) => { if (e.gamma === null || e.beta === null) return; const side = innerWidth > innerHeight, x = side ? e.beta : e.gamma, y = side ? e.gamma : e.beta; base = base === null ? y : base + (y - base) * 0.02; world.current?.tilt(x / 24, (y - base) / 24); };
    const move = (e: DeviceMotionEvent) => { const a = e.acceleration; if (!a || world.current?.phase !== 'globe') return; if (Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) > 13 && e.timeStamp - last > 700) { last = e.timeStamp; world.current.shake(); } };
    addEventListener('deviceorientation', tilt); addEventListener('devicemotion', move);
    return () => { removeEventListener('deviceorientation', tilt); removeEventListener('devicemotion', move); };
  }, [world]);
  // iPhone дає датчики лише після дозволу, який питає сам браузер у відповідь на дотик
  return useCallback(() => { for (const k of ['DeviceMotionEvent', 'DeviceOrientationEvent'] as const) (window[k] as unknown as Ask | undefined)?.requestPermission?.().catch(() => undefined); }, []);
}
