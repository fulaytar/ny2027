import { useEffect, useRef, useState } from 'react';
import { LIMITS, letterUrl, shareTo, type Letter } from '../../lib/link';
import { makeCard } from '../../lib/card';
import { TEXT, TONES } from '../../config/content';
import type { ThemeId } from '../../config/themes';
import type { World } from '../../engine/World';
import { I, Icon, ThemePick } from '../bits';

const T = TEXT.greet;
/** Конструктор привітання: усе вміщується в посилання, нічого нікуди не надсилається */
export function Greet({ theme, onTheme, onLook, onClose, onNext, world }: { onClose: () => void; onNext: () => void; theme: ThemeId; onTheme: (t: ThemeId) => void; onLook: (l: Letter) => void; world: () => World | null }) {
  const [to, setTo] = useState(''), [from, setFrom] = useState(''), [tone, setTone] = useState(0), [n, setN] = useState(0), [text, setText] = useState(TONES[0].texts[0]), [note, setNote] = useState(''), [img, setImg] = useState<{ url: string; file: File } | null>(null), [busy, setBusy] = useState(false);
  const pick = (t: number, k: number) => { setTone(t); setN(k); setText(TONES[t].texts[k]); }, letter: Letter = { to, from, text: text.trim() || TONES[tone].texts[n], theme }, url = letterUrl(letter);
  useEffect(() => () => { if (img) URL.revokeObjectURL(img.url); }, [img]);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setNote(T.copied); setTimeout(() => setNote(''), 2200); } catch { setNote('link'); } };
  const card = async () => { const w = world(); if (!w || busy) return; setBusy(true); await new Promise((r) => setTimeout(r, 60)); try { const b = await makeCard(w, letter); setImg({ url: URL.createObjectURL(b), file: new File([b], 'novyi-rik-2027.jpg', { type: 'image/jpeg' }) }); } finally { setBusy(false); } };
  return (
    <form className="maker" onSubmit={(e) => { e.preventDefault(); onLook(letter); }}>
      <button type="button" className="x" aria-label={T.close} onClick={onClose}><Icon d={I.close} /></button>
      <h2>{T.title}</h2>
      <p>{T.lead}</p>
      <div className="two">
        <label>{T.to}<input id="to" value={to} maxLength={LIMITS.to} placeholder={T.toHint} autoComplete="off" onChange={(e) => setTo(e.target.value)} /></label>
        <label>{T.from}<input id="from" value={from} maxLength={LIMITS.from} placeholder={T.fromHint} autoComplete="off" onChange={(e) => setFrom(e.target.value)} /></label>
      </div>
      <div className="chips" role="group" aria-label={T.tone}>{TONES.map((t, i) => <button key={t.name} type="button" aria-pressed={tone === i} onClick={() => pick(i, 0)}>{t.name}</button>)}</div>
      <label className="text"><span>{T.text}<button type="button" onClick={() => pick(tone, (n + 1) % TONES[tone].texts.length)}>{T.other}</button></span><textarea id="text" rows={4} value={text} maxLength={LIMITS.text} onChange={(e) => setText(e.target.value)} /></label>
      <ThemePick value={theme} onPick={onTheme} />
      <div className="row">
        <a className="main" href={shareTo.telegram(url, T.invite)} target="_blank" rel="noopener noreferrer"><Icon d={I.telegram} fill />{T.telegram}</a>
        <button type="submit" className="second">{T.look}</button>
      </div>
      <div className="row more">
        <button type="button" onClick={copy}>{note === T.copied ? note : T.copy}</button>
        <button type="button" onClick={card} disabled={busy}>{busy ? T.making : T.card}</button>
        <a href={shareTo.viber(url, T.invite)} aria-label="Viber"><Icon d={I.viber} fill /></a>
        <a href={shareTo.whatsapp(url, T.invite)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><Icon d={I.whatsapp} fill /></a>
        <a href={shareTo.facebook(url)} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Icon d={I.facebook} fill /></a>
      </div>
      <button type="button" className="onward" onClick={onNext}>{TEXT.next}: {TEXT.scenes.finale.toLowerCase()}</button>
      {note === 'link' && <label className="text">{T.copyFail}<input readOnly value={url} onFocus={(e) => e.target.select()} /></label>}
      <span className="sr" role="status">{note === T.copied ? note : ''}</span>
      {img && <Card img={img} onClose={() => setImg(null)} />}
    </form>
  );
}

function Card({ img, onClose }: { img: { url: string; file: File }; onClose: () => void }) {
  const d = useRef<HTMLDialogElement>(null), can = typeof navigator.canShare === 'function' && navigator.canShare({ files: [img.file] });
  useEffect(() => { d.current?.showModal(); }, []);
  return (
    <dialog ref={d} className="card" onClose={onClose} onClick={(e) => { if (e.target === d.current) d.current?.close(); }}>
      <img src={img.url} alt={T.card} width={1080} height={1350} />
      <p>{T.saveHint}</p>
      <div className="row"><a className="main" href={img.url} download={img.file.name}>{T.save}</a>{can && <button type="button" className="second" onClick={() => void navigator.share({ files: [img.file] }).catch(() => undefined)}>{T.share}</button>}<button type="button" className="second" onClick={() => d.current?.close()}>{T.close}</button></div>
    </dialog>
  );
}

/** Саме привітання: слова з'являються одне за одним */
export function Reading({ letter, own, onWorld, onAnswer }: { letter: Letter; own: boolean; onWorld: () => void; onAnswer: () => void }) {
  const L = TEXT.letter;
  return (
    <>
      <h2 className="to">{letter.to ? <><span>{letter.to},</span> <span>з Новим роком!</span></> : L.wish}</h2>
      <p className="words" aria-label={letter.text}>{letter.text.split(/(\s+)/).map((w, i) => (/\s/.test(w) ? w : <span key={i} aria-hidden style={{ animationDelay: `${0.5 + i * 0.05}s` }}>{w}</span>))}</p>
      {letter.from && <p className="sign">{letter.from}</p>}
      <div className="row">{own ? <button type="button" className="main" onClick={onAnswer}>{L.edit}</button> : <><button type="button" className="main" onClick={onWorld}>{L.world}</button><button type="button" className="second" onClick={onAnswer}>{L.answer}</button></>}</div>
    </>
  );
}
