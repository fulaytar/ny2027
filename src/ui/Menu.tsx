import { TEXT } from '../config/content';
import { SCENES, type Phase, type Scene } from '../engine/World';
import { usePop } from './usePop';

export function Menu({ now, onGo, onClose }: { now: Phase; onGo: (s: Scene) => void; onClose: () => void }) {
  const box = usePop(onClose);
  return <div className="pop menu" ref={box} role="dialog" aria-label={TEXT.menu}>{SCENES.map((s) => <button key={s} type="button" aria-current={s === now || undefined} onClick={() => onGo(s)}>{TEXT.scenes[s]}</button>)}</div>;
}
