import { memo, useEffect, useRef, useState } from 'react';
import { MOMENT_MS, NEW_YEAR, TEXT } from '../config/content';

const form = (n: number, f: string[]) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b > 1 && b < 5 ? f[1] : f[2]; };
/** ?now=2026-12-31T23:59:50+02:00 — подивитися, що буде опівночі */
const shift = (() => { const v = new URLSearchParams(location.search).get('now'); const t = v ? Date.parse(v.replace(' ', '+')) : NaN; return Number.isNaN(t) ? 0 : t - Date.now(); })();
export const nowMs = () => Date.now() + shift;

/** Цифра, що перегортається: стара йде вгору, нова виїжджає знизу */
const Digit = memo(function Digit({ v }: { v: string }) { return <span className="digit"><span key={v}>{v}</span></span>; });

export function Countdown({ onMoment }: { onMoment: () => void }) {
  const [now, setNow] = useState(nowMs);
  useEffect(() => { let t = 0; const tick = () => { setNow(nowMs()); t = window.setTimeout(tick, 1000 - (nowMs() % 1000) + 8); }; tick(); return () => clearTimeout(t); }, []);
  const left = NEW_YEAR - now, come = left <= 0;
  const early = useRef(!come);
  useEffect(() => { if (come && early.current) onMoment(); }, [come, onMoment]);
  if (come) { const fresh = -left < MOMENT_MS; return <div className="wish"><h2>{fresh ? TEXT.momentTitle : TEXT.afterTitle}</h2><p>{fresh ? TEXT.moment : TEXT.after}</p></div>; }
  const s = Math.ceil(left / 1000), parts: [keyof typeof TEXT.units, number][] = [['d', Math.floor(s / 86400)], ['h', Math.floor(s / 3600) % 24], ['m', Math.floor(s / 60) % 60], ['s', s % 60]];
  return (
    <>
      <h2>{TEXT.left}</h2>
      <div className="clock" role="timer" aria-label={(left < 60_000 ? parts.slice(3) : parts.slice(0, 3)).map(([k, n]) => `${n} ${form(n, TEXT.units[k])}`).join(', ')}>
        {parts.map(([k, n]) => <div key={k} aria-hidden><b>{String(n).padStart(2, '0').split('').map((c, i) => <Digit key={i} v={c} />)}</b><small>{form(n, TEXT.units[k])}</small></div>)}
      </div>
    </>
  );
}
