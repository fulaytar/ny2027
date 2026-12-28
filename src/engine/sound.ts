import fxUrl from '../assets/fx.mp3?url';
import musicUrl from '../assets/music.mp3?url';
import { bytes } from '../lib/file';

/** У fx.mp3 підряд: чотири вибухи й дзвіночок, кожен на три секунди */
const SLOT = 3, CHIME = 4;

/**
 * Звук — два готові файли, завантажуються лише тоді, коли звук увімкнули.
 * music.mp3: «Щедрик» М. Леонтовича, потім Jingle Bells Дж. Пірпонта, далі по колу. Музика тече потоком і не займає пам'ять.
 */
export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private fx: AudioBuffer | null = null; private song: HTMLAudioElement | null = null; private playing = 0; private idle = 0; on = false;
  /** Чи справді зараз грає */
  get live() { return this.on && this.c?.state === 'running' && this.song?.paused === false; }
  async enable(on: boolean) {
    this.on = on; clearTimeout(this.idle);
    if (on && !this.c) {
      const c = (this.c = new AudioContext()), a = (this.song = new Audio(musicUrl)), g = c.createGain(); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination);
      a.loop = true; g.gain.value = 0.8; c.createMediaElementSource(a).connect(g).connect(this.out); void this.load(c);
    }
    const c = this.c; if (!c) return;
    this.out.gain.setTargetAtTime(on ? 0.75 : 0, c.currentTime, on ? 0.5 : 0.15);
    if (on) { await c.resume().catch(() => undefined); await this.song?.play().catch(() => undefined); } else this.idle = window.setTimeout(() => { this.song?.pause(); void c.suspend(); }, 900);
  }
  private async load(c: AudioContext) {
    try { this.fx = await c.decodeAudioData(await bytes(fxUrl)); } catch { /* без ефектів — музика однаково грає */ }
  }
  private play(slot: number, volume: number, rate = 1, delay = 0) {
    const c = this.c; if (!c || !this.on || !this.fx || c.state !== 'running' || this.playing > 9) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.fx; s.playbackRate.value = rate; g.gain.value = volume; s.connect(g).connect(this.out); this.playing++; s.onended = () => { this.playing--; g.disconnect(); }; s.start(c.currentTime + delay, slot * SLOT, SLOT - 0.05);
  }
  chime() { this.play(CHIME, 0.4); }
  /** Далекий вибух тихіший, нижчий і долітає пізніше за спалах */
  boom(power: number, dist: number) { this.play(Math.floor(Math.random() * 4), Math.min(0.5, (13 * power) / Math.max(30, dist)), (0.86 + Math.random() * 0.3) / Math.sqrt(power), Math.min(0.5, dist / 170)); }
  /** Вкладку сховали — тиша, повернулися — грає далі */
  hush(hidden: boolean) { const c = this.c; if (!c || !this.on) return; if (hidden) { this.song?.pause(); void c.suspend(); } else { void c.resume(); void this.song?.play().catch(() => undefined); } }
  dispose() { clearTimeout(this.idle); this.song?.pause(); this.song = null; void this.c?.close(); this.c = null; }
}
