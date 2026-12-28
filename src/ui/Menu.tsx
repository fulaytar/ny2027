import { TEXT } from '../config/content';
import { SCENES, type Phase, type Scene } from '../config/scenes';
import { usePop } from './usePop';

export function Menu({ now, onGo, onClose }: { now: Phase; onGo: (s: Scene) => void; onClose: () => void }) {
  const box = usePop(onClose);
  return <div className="pop menu" ref={box} role="dialog" aria-label={TEXT.menu}>{SCENES.map((s) => <button key={s} type="button" aria-current={s === now || undefined} onClick={() => onGo(s)}>{TEXT.scenes[s]}</button>)}</div>;
}

/** Рисочки праворуч на широкому екрані: де ти зараз і куди можна стрибнути */
export function Rail({ now, onGo }: { now: Phase; onGo: (s: Scene) => void }) {
  return <div className="rail" role="navigation" aria-label={TEXT.menu}>{SCENES.map((s) => <button key={s} type="button" aria-label={TEXT.scenes[s]} aria-current={s === now || undefined} onClick={() => onGo(s)}><span>{TEXT.scenes[s]}</span><i /></button>)}</div>;
}
