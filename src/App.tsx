import { useCallback, useEffect, useRef, useState } from 'react';
import { GIFTS, GOAT, TEXT, WISHES } from './config/content';
import { GARLANDS, themeOf, type ThemeId } from './config/themes';
import { SCENES, type Phase, type Scene, type Tab } from './config/scenes';
import type { Hit, World } from './engine/World';
import { decode, isBroken, shareTo, siteUrl, type Letter } from './lib/link';
import { I, Icon, Scenery, ThemePick } from './ui/bits';
import { Countdown } from './ui/Countdown';
import { Menu, Rail } from './ui/Menu';
import { load, Panel, save, type Settings } from './ui/Panel';
import { Greet, Reading } from './ui/scenes/Letter';
import { useMotion } from './ui/useMotion';
import { usePointer } from './ui/usePointer';

const paintUi = (id: ThemeId) => { const c = themeOf(id).css, r = document.documentElement.style; for (const [k, v] of Object.entries(c)) r.setProperty(`--${k}`, v); };

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), root = useRef<HTMLElement>(null), world = useRef<World | null>(null);
  const [phase, setPhase] = useState<Phase>('intro'), [open, setOpen] = useState<'panel' | 'menu' | null>(null), [s, setS] = useState<Settings>(load), [gl, setGl] = useState(true), [ready, setReady] = useState(false), [fail, setFail] = useState(false), [said, setSaid] = useState<number | null>(null), [notice, setNotice] = useState(() => isBroken(location.hash)), [hinted, setHinted] = useState(false);
  const [letter, setLetter] = useState<Letter | null>(() => decode(location.hash)), [guest, setGuest] = useState(letter !== null), [theme, setTheme] = useState<ThemeId>(letter?.theme ?? s.theme);
  const [wish, setWish] = useState<string | null>(null), [gift, setGift] = useState<number | null>(null), [seen, setSeen] = useState<number[]>([]), [garland, setGarland] = useState(0), [lit, setLit] = useState(true), [shown, setShown] = useState(false), [music, setMusic] = useState(false);
  const first = useRef({ s, theme }), at = useRef<Tab>('hero'), before = useRef<Tab>('hero');

  useEffect(() => {
    paintUi(first.current.theme); let w: World | null = null, ro: ResizeObserver | null = null, gone = false; const f = first.current;
    // відновлюємося перезавантаженням, але не по колу
    const revive = () => { const again = () => { document.removeEventListener('visibilitychange', again); let last = 0; try { last = Number(sessionStorage.getItem('ny2027-r')); sessionStorage.setItem('ny2027-r', String(Date.now())); } catch { last = Date.now(); } if (Date.now() - last > 30_000) location.reload(); else { setGl(false); setFail(true); setPhase('hero'); } }; if (document.hidden) document.addEventListener('visibilitychange', again); else again(); };
    const boot = async () => {
    const { World } = await import('./engine/World'); if (gone) return; w = new World(canvas.current!, { calm: f.s.calm, mobile: matchMedia('(max-width: 820px), (pointer: coarse)').matches, theme: f.theme });
    world.current = w; const el = (n: Scene) => root.current!.querySelector<HTMLElement>(`[data-scene=${n}]`)!;
    w.textTop = (n) => el(n).offsetTop; w.onPhase = setPhase; w.onTheme = (t) => paintUi(t.id); w.onShowEnd = () => setShown(true); w.onLost = revive; w.setSnow(f.s.snow); w.setFire(f.s.fire); w.setQuality(f.s.quality);
    if (import.meta.env.DEV || location.search.includes('qa')) (window as unknown as { world: World }).world = w;
    const W = w; ro = new ResizeObserver(() => W.refit()); root.current!.querySelectorAll('.scene').forEach((x) => ro!.observe(x));
    await Promise.all([document.fonts.ready, W.prepare()]); if (gone) return; setReady(true); W.start();
    };
    boot().catch((e: unknown) => { console.warn(e); setFail(/import|fetch|load|\d{3} /i.test(String(e))); setGl(false); setReady(true); setPhase('hero'); });
    return () => { gone = true; ro?.disconnect(); w?.dispose(); world.current = null; };
  }, []);
  useEffect(() => { if ((SCENES as readonly string[]).includes(phase)) { at.current = phase as Tab; if (phase !== 'greet') before.current = phase as Tab;
      // фокус не губиться: після переходу він на заголовку нової сцени
      setTimeout(() => { const h = root.current?.querySelector<HTMLElement>(`[data-on] :is(h1, h2)`), now = document.activeElement; if (h && (now === document.body || now?.closest('[inert]'))) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }, 80); } if (phase === 'gifts') return; setGift(null); setSeen([]); }, [phase]);

  const set = useCallback((p: Partial<Settings>) => setS((c) => {
    const n = { ...c, ...p }, w = world.current; save(n); if (!w) return n;
    if (p.snow !== undefined) w.setSnow(n.snow); if (p.fire !== undefined) w.setFire(n.fire); if (p.calm !== undefined) w.setCalm(n.calm); if ('quality' in p) w.setQuality(n.quality); if (p.sound !== undefined) { void w.sound.enable(n.sound); setMusic(n.sound); }
    return n;
  }), []);
  const mood = useCallback((t: ThemeId) => { setTheme(t); set({ theme: t }); world.current?.setTheme(t); }, [set]);
  const go = useCallback((n: Scene) => { setOpen(null); setWish(null); setSaid(null); setNotice(false); if (n === 'finale') setShown(false); if (n !== 'letter') { setGuest(false); if (location.hash) history.replaceState(null, '', location.pathname + location.search); } world.current?.go(n); }, []);
  const step = useCallback((d: number) => { const p = world.current?.phase; if (p === 'intro' || p === 'flight' || p === 'show' || p === 'letter') return; const n = SCENES[SCENES.indexOf(at.current) + d]; if (n) go(n); }, [go]);
  const close = useCallback(() => setOpen(null), []), moment = useCallback(() => { const w = world.current; if (!w) return; if (['hero', 'goat', 'themes', 'tree', 'globe', 'gifts', 'finale'].includes(w.phase)) go('count'); w.celebrate(); }, [go]), sensors = useMotion(world);
  const openGift = useCallback((i: number) => { setGift(i); setSeen((x) => (x.includes(i) ? x : [...x, i])); }, []);
  const ask = useCallback(() => setSaid((c) => { let n = Math.floor(Math.random() * GOAT.length); if (n === c) n = (n + 1) % GOAT.length; return n; }), []);
  const hit = useCallback((h: Hit) => { setHinted(true); if (h.kind === 'goat') { if (world.current?.phase === 'goat') ask(); else if (world.current?.phase === 'hero') setTimeout(() => { if (world.current?.phase === 'hero') go('goat'); }, 850); } if (h.kind === 'ball') setWish(WISHES[h.i % WISHES.length]); if (h.kind === 'gift') openGift(h.i); }, [openGift, ask, go]);
  const pointer = usePointer(world, hit, step);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { const w = world.current; w?.cancelShow(); if (w?.phase === 'greet' && !document.querySelector('.pop,dialog')) go(before.current); } if ((e.target as HTMLElement).closest('.pop,.maker,dialog')) return; if (e.key === 'ArrowDown' || e.key === 'PageDown') step(1); else if (e.key === 'ArrowUp' || e.key === 'PageUp') step(-1); else return; e.preventDefault(); };
    let sum = 0, last = 0; const wheel = (e: WheelEvent) => { const w = world.current; if (!w || (e.target as HTMLElement).closest('.maker,.pop,dialog')) return; if (w.phase === 'tree') { w.zoom(Math.exp(-e.deltaY * 0.0012)); return; } if (e.timeStamp - last > 260) sum = 0; last = e.timeStamp; sum += e.deltaY; if (Math.abs(sum) > 90) { step(Math.sign(sum)); sum = 0; } };
    addEventListener('keydown', key); addEventListener('wheel', wheel, { passive: true }); return () => { removeEventListener('keydown', key); removeEventListener('wheel', wheel); };
  }, [step, go]);

  // браузер дозволяє звук лише після дотику — тож музика починається з першого ж
  const wants = useRef(s.sound); wants.current = s.sound;
  useEffect(() => {
    const kinds = ['pointerup', 'click', 'keydown'] as const, stop = () => kinds.forEach((k) => removeEventListener(k, wake));
    const wake = (e: Event) => { const w = world.current; if (!w || (e.target as HTMLElement).closest?.('[data-sound]')) return; if (!wants.current) { stop(); return; } if (w.sound.live) { setMusic(true); stop(); return; } void w.sound.enable(true).then(() => { if (w.sound.live) { setMusic(true); stop(); } }); };
    kinds.forEach((k) => addEventListener(k, wake)); return stop;
  }, []);

  // відкрили інше привітання в тій самій вкладці
  useEffect(() => { const f = () => { if (/^#v1-/.test(location.hash)) location.reload(); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);

  const calling = letter?.many ? TEXT.letter.headingMany : TEXT.letter.heading;
  const next = (n: Tab) => <button type="button" className="second" onClick={() => go(n)}>{TEXT.next}: {TEXT.scenes[n].toLowerCase()}</button>;
  return (
    <main ref={root} data-phase={phase}>
      <div className="stage"><canvas ref={canvas} aria-hidden {...pointer} /></div>
      <header>
        <button type="button" className="brand" onClick={() => go('hero')}>{TEXT.brand}</button>
        {gl && <nav>
          <button type="button" data-sound aria-pressed={music} aria-label={TEXT.panel.sound} onClick={() => set({ sound: !music })}><Icon d={I.sound + (music ? I.waves : I.mute)} /></button>
          <button type="button" data-pop aria-expanded={open === 'panel'} aria-label={TEXT.panel.title} onClick={() => setOpen(open === 'panel' ? null : 'panel')}><Icon d={I.tune} /></button>
          <button type="button" className="burger" data-pop aria-expanded={open === 'menu'} aria-label={TEXT.menu} onClick={() => setOpen(open === 'menu' ? null : 'menu')}><Icon d={open === 'menu' ? I.close : I.menu} /></button>
        </nav>}
      </header>
      {open === 'panel' && <Panel s={{ ...s, theme, sound: music }} set={set} onTheme={mood} onClose={close} />}
      {open === 'menu' && <Menu now={phase} onGo={go} onClose={close} />}
      {!ready && <div className="wait" role="status" aria-label={TEXT.wait}><b>2027</b></div>}
      {gl && ready && phase !== 'intro' && phase !== 'show' && <Rail now={phase} onGo={go} />}
      {phase === 'intro' && gl && ready && <button type="button" className="second skip" onClick={() => world.current?.settle()}>{TEXT.skip}</button>}
      {phase === 'show' && <button type="button" className="second skip" onClick={() => world.current?.cancelShow()}>{TEXT.show.stop}</button>}

      <Scenery id="hero" phase={phase} kind="low">
        {guest && letter ? <><h1>{letter.to ? <><span>{letter.to},</span><span>{calling}</span></> : calling[0].toUpperCase() + calling.slice(1)}</h1><p>{letter.from ? `${TEXT.letter.by}: ${letter.from}` : letter.many ? TEXT.letter.leadMany : TEXT.letter.lead}</p></>
          : <><h1>{TEXT.title.map((x) => <span key={x}>{x}</span>)}</h1><p role={notice ? 'alert' : undefined}>{notice ? TEXT.badLink : gl ? TEXT.lead : fail ? TEXT.broken : TEXT.noGl}</p></>}
        {fail && <div className="row"><button type="button" className="main" onClick={() => location.reload()}>{TEXT.reload}</button></div>}
        {gl && <div className="row">{guest && letter ? <button type="button" className="main" onClick={() => go('letter')}>{TEXT.letter.read}</button> : <button type="button" className="main" onClick={() => go('count')}>{TEXT.open}</button>}<button type="button" className="second round" aria-label={TEXT.salute} title={TEXT.salute} onClick={() => world.current?.salute()}><Icon d={I.salute} /></button></div>}
        {!gl && guest && letter && <p>{letter.text} {letter.from}</p>}
      </Scenery>

      <Scenery id="count" phase={phase} kind="mid"><Countdown onMoment={moment} /><div className="row"><button type="button" className="main" onClick={() => world.current?.salute()}>{TEXT.salute}</button>{next('goat')}</div></Scenery>

      <Scenery id="goat" phase={phase} kind="side"><h2>{TEXT.goat.title}</h2><p aria-live="polite" className={said === null ? undefined : 'wish-line'} key={said}>{said === null ? TEXT.goat.lead : GOAT[said]}</p><div className="row"><button type="button" className="main" onClick={() => { world.current?.poke(); ask(); }}>{said === null ? TEXT.goat.ask : TEXT.goat.more}</button>{next('themes')}</div></Scenery>

      <Scenery id="themes" phase={phase} kind="low"><h2>{TEXT.themes.title}</h2><p>{TEXT.themes.lead}</p><ThemePick big value={theme} onPick={mood} /><div className="row">{next('tree')}</div></Scenery>

      <Scenery id="tree" phase={phase} kind="side">
        <h2>{TEXT.tree.title}</h2><p aria-live="polite" className={wish ? 'wish-line' : undefined} key={wish}>{wish ?? TEXT.tree.lead}</p>
        <div className="tools">
          <button type="button" className="toggle" role="switch" aria-checked={lit} onClick={() => { setLit(!lit); world.current?.setLit(!lit); }}>{TEXT.tree.lights}<i /></button>
          <div className="dots" role="group" aria-label={TEXT.tree.color}>{GARLANDS.map((g, i) => <button key={g.name} type="button" aria-label={g.name} title={g.name} aria-pressed={garland === i} onClick={() => { setGarland(i); world.current?.setGarland(g.c); if (!lit) { setLit(true); world.current?.setLit(true); } }}><i style={{ background: g.css }} /></button>)}</div>
          <div className="zoom"><button type="button" aria-label={TEXT.tree.farther} onClick={() => world.current?.zoom(1 / 1.35)}><Icon d={I.minus} /></button><button type="button" aria-label={TEXT.tree.closer} onClick={() => world.current?.zoom(1.35)}><Icon d={I.plus} /></button></div>
        </div>
        <div className="row">{next('globe')}</div>
      </Scenery>

      <Scenery id="globe" phase={phase} kind="side"><h2>{TEXT.globe.title}</h2><p>{TEXT.globe.lead}</p><div className="row"><button type="button" className="main" onClick={() => { sensors(); world.current?.shake(); }}>{TEXT.globe.shake}</button>{next('gifts')}</div></Scenery>

      <Scenery id="gifts" phase={phase} kind="foot">
        <div aria-live="polite" className="gift" key={gift}><h2>{gift === null ? TEXT.gifts.title : GIFTS[gift].title}</h2><p>{gift === null ? TEXT.gifts.lead : GIFTS[gift].text}</p></div>
        <div className="row"><div className="chips" role="group" aria-label={TEXT.gifts.open}>{GIFTS.map((g, i) => <button key={g.title} type="button" aria-label={`${TEXT.gifts.open} ${i + 1}`} aria-pressed={seen.includes(i)} onClick={() => { world.current?.openGift(i); openGift(i); }}>{i + 1}</button>)}</div>{next('greet')}</div>
      </Scenery>

      <Scenery id="greet" phase={phase} kind="mid"><Greet theme={theme} onTheme={mood} world={() => world.current} onClose={() => go(before.current)} onNext={() => go('finale')} onLook={(l) => { setLetter(l); go('letter'); }} /></Scenery>

      <Scenery id="letter" phase={phase} kind="mid">{letter && phase === 'letter' && <Reading letter={letter} own={!guest} onWorld={() => go('count')} onAnswer={() => go('greet')} />}</Scenery>

      <Scenery id="finale" phase={phase} kind="low">
        <h2>{shown ? TEXT.show.doneTitle : TEXT.show.title}</h2><p>{shown ? TEXT.show.done : TEXT.show.lead}</p>
        <div className="row"><button type="button" className="main" onClick={() => { setOpen(null); world.current?.show(); }}>{shown ? TEXT.show.again : TEXT.show.start}</button>{shown ? <a className="second" href={shareTo.telegram(siteUrl(), TEXT.show.invite)} target="_blank" rel="noopener noreferrer">{TEXT.show.send}</a> : <button type="button" className="second" onClick={() => go('greet')}>{TEXT.scenes.greet}</button>}</div>
      </Scenery>
      {gl && phase === 'hero' && !hinted && <p className="hint">{TEXT.hint}</p>}
    </main>
  );
}
