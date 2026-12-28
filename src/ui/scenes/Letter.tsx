import { useEffect, useRef, useState } from 'react';
import { LIMITS, letterUrl, shareTo, type Letter } from '../../lib/link';
import { makeCard } from '../../lib/card';
import { TEXT, TONES } from '../../config/content';
import type { ThemeId } from '../../config/themes';
import type { World } from '../../engine/World';
import { I, Icon, ThemePick } from '../bits';

const T = TEXT.greet;
/** З якого номера починаються тексти для колективу */
const MANY = TONES.findIndex((t) => t.to);
/** Чернетка переживає випадкове оновлення сторінки */
function draft() { const e = { to: '', from: '', text: TONES[0].texts[0], many: false }; try { const v = JSON.parse(sessionStorage.getItem('ny2027-d') ?? '{}') as Record<string, unknown>; return { to: typeof v.to === 'string' ? v.to : '', from: typeof v.from === 'string' ? v.from : '', text: typeof v.text === 'string' && v.text ? v.text : e.text, many: v.many === true }; } catch { return e; } }
/** Конструктор привітання: усе вміщується в посилання, нічого нікуди не надсилається */
export function Greet({ theme, onTheme, onLook, onClose, onNext, world }: { onClose: () => void; onNext: () => void; theme: ThemeId; onTheme: (t: ThemeId) => void; onLook: (l: Letter) => void; world: () => World | null }) {
  const [d0] = useState(draft), [many, setMany] = useState(d0.many), [to, setTo] = useState(d0.to), [from, setFrom] = useState(d0.from), [tone, setTone] = useState(d0.many ? MANY : 0), [n, setN] = useState(0), [text, setText] = useState(d0.text), [note, setNote] = useState(''), [img, setImg] = useState<{ url: string; file: File } | null>(null), [busy, setBusy] = useState(false);
  const auto = (v: string) => !v.trim() || TONES.some((t) => t.to === v), pick = (t: number, k: number) => { setTone(t); setN(k); setText(TONES[t].texts[k]); if (auto(to)) setTo(TONES[t].to ?? ''); }, whom = (m: boolean) => { if (m === many) return; setMany(m); if (TONES.some((t) => t.texts.includes(text.trim()))) pick(m ? MANY : 0, 0); else { setTone(m ? MANY : 0); setN(0); if (auto(to)) setTo(m ? TONES[MANY].to ?? '' : ''); } }, invite = many ? T.inviteMany : T.invite, letter: Letter = { to, from, text: text.trim() || TONES[tone].texts[n], theme, many }, url = letterUrl(letter);
  useEffect(() => { try { sessionStorage.setItem('ny2027-d', JSON.stringify({ to, from, text, many })); } catch { /* приватний режим */ } }, [to, from, text, many]);
  useEffect(() => () => { if (img) URL.revokeObjectURL(img.url); }, [img]);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setNote(T.copied); setTimeout(() => setNote(''), 2200); } catch { setNote('link'); } };
  const card = async () => { const w = world(); if (!w || busy) return; setBusy(true); await new Promise((r) => setTimeout(r, 60)); try { const b = await makeCard(w, letter); setImg({ url: URL.createObjectURL(b), file: new File([b], 'novyi-rik-2027.jpg', { type: 'image/jpeg' }) }); } finally { setBusy(false); } };
  return (
    <form className="maker" onSubmit={(e) => { e.preventDefault(); onLook(letter); }}>
      <div className="bar"><h2>{many ? T.titleMany : T.title}</h2><button type="button" className="x" aria-label={T.close} onClick={onClose}><Icon d={I.close} /></button></div>
      <div className="body">
      <div className="side-a">
      <p>{many ? T.leadMany : T.lead}</p>
      <div className="whom" role="group" aria-label={T.who}><button type="button" aria-pressed={!many} onClick={() => whom(false)}>{T.one}</button><button type="button" aria-pressed={many} onClick={() => whom(true)}>{T.many}</button></div>
      <div className="two">
        <label>{many ? T.toMany : T.to}<input id="to" value={to} maxLength={LIMITS.to} placeholder={many ? T.toHintMany : T.toHint} autoComplete="off" onChange={(e) => setTo(e.target.value)} /></label>
        <label>{T.from}<input id="from" value={from} maxLength={LIMITS.from} placeholder={many ? T.fromHintMany : T.fromHint} autoComplete="off" onChange={(e) => setFrom(e.target.value)} /></label>
      </div>
      <div className="chips" role="group" aria-label={T.tone}>{TONES.map((t, i) => (i >= MANY) === many && <button key={i} type="button" aria-pressed={tone === i} onClick={() => pick(i, 0)}>{t.name}</button>)}</div>
      <label className="text"><span>{T.text}<button type="button" onClick={() => pick(tone, (n + 1) % TONES[tone].texts.length)}>{T.other}</button></span><textarea id="text" rows={4} value={text} maxLength={LIMITS.text} onChange={(e) => setText(e.target.value)} /></label>
      </div>
      <div className="side-b">
      <ThemePick value={theme} onPick={onTheme} />
      <div className="row more">
        <button type="button" onClick={copy}>{note === T.copied ? note : T.copy}</button>
        <button type="button" onClick={card} disabled={busy}>{busy ? T.making : T.card}</button>
        <span className="icons"><a href={shareTo.viber(url, invite)} aria-label="Viber"><Icon d={I.viber} fill /></a>
        <a href={shareTo.whatsapp(url, invite)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><Icon d={I.whatsapp} fill /></a>
        <a href={shareTo.facebook(url)} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Icon d={I.facebook} fill /></a></span>
      </div>
      {note === 'link' && <label className="text">{T.copyFail}<input readOnly value={url} onFocus={(e) => e.target.select()} /></label>}
      <button type="button" className="second onward" onClick={onNext}>{TEXT.next}: {TEXT.scenes.finale.toLowerCase()}</button>
      </div>
      </div>
      <div className="row send">
        <a className="main" aria-label={`${T.send} ${T.via}`} href={shareTo.telegram(url, invite)} target="_blank" rel="noopener noreferrer"><Icon d={I.telegram} fill /><span>{T.send}<span className="wide"> {T.via}</span></span></a>
        <button type="submit" className="second">{T.look}</button>
      </div>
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
  const len = letter.text.length + letter.to.length;
  return (
    <div className="sheet" data-long={len > 220 ? 2 : len > 120 ? 1 : 0}>
      <h2 className="to">{letter.to ? <><span>{letter.to},</span> <span>з Новим роком!</span></> : L.wish}</h2>
      <p className="words" aria-label={letter.text}>{letter.text.split(/(\s+)/).map((w, i) => (/\s/.test(w) ? w : <span key={i} aria-hidden style={{ animationDelay: `${0.5 + i * 0.05}s` }}>{w}</span>))}</p>
      {letter.from && <p className="sign">{letter.from}</p>}
      <div className="row">{own ? <button type="button" className="main" onClick={onAnswer}>{L.edit}</button> : <><button type="button" className="main" onClick={onWorld}>{L.world}</button><button type="button" className="second" onClick={onAnswer}>{L.answer}</button></>}</div>
    </div>
  );
}
