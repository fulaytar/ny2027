/** Звук без файлів: усе синтезується в браузері, тож чужої музики тут немає */
export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private rev!: ConvolverNode; private timer = 0; private vol = 0.7; private noise!: AudioBuffer;
  on = false; private pitch = 1;
  setPitch(semi: number) { this.pitch = Math.pow(2, semi / 12); }
  async enable(on: boolean) {
    this.on = on;
    if (on && !this.c) this.build();
    if (!this.c) return;
    if (on) await this.c.resume().catch(() => undefined);
    this.out.gain.setTargetAtTime(on ? this.vol : 0, this.c.currentTime, 0.5);
    clearInterval(this.timer);
    if (on) { this.phrase(); this.timer = window.setInterval(() => this.phrase(), 7200); }
  }
  private build() {
    const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 3.2, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const w = c.createGain(); w.gain.value = 0.5; this.rev.connect(w).connect(this.out);
    // вітер
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.7; const g = c.createGain(); g.gain.value = 0.035;
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.07; lg.gain.value = 190; l.connect(lg).connect(f.frequency); l.start(); n.connect(f).connect(g).connect(this.out); n.start();
  }
  private bell(freq: number, t: number, v: number) {
    const c = this.c!; for (const [m, a, len] of [[1, 1, 2.8], [2.01, 0.42, 1.7], [3.9, 0.16, 0.9], [5.4, 0.07, 0.5]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = freq * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(this.out); g.connect(this.rev); o.start(t); o.stop(t + len + 0.1); }
  }
  private step = 0;
  /** Тиха колискова: акорд і кілька дзвіночків з його нот, щоразу трохи інакше */
  private phrase() {
    const c = this.c; if (!c || !this.on || document.hidden) return; const t = c.currentTime + 0.1, ch = [[220, 277.18, 329.63, 415.3], [185, 220, 277.18, 329.63], [146.83, 220, 277.18, 369.99], [164.81, 246.94, 329.63, 415.3]][this.step++ % 4].map((f) => f * this.pitch);
    for (const f of ch) { const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = f / 2; o.detune.value = Math.random() * 8 - 4; lp.frequency.value = 700; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 2.4); g.gain.linearRampToValueAtTime(0, t + 8.4); o.connect(lp).connect(g); g.connect(this.out); g.connect(this.rev); o.start(t); o.stop(t + 8.6); }
    for (let i = 0; i < 6; i++) if (Math.random() < 0.72) this.bell(ch[Math.floor(Math.random() * 4)] * (Math.random() < 0.4 ? 4 : 2), t + i * 1.2 + Math.random() * 0.05, 0.035 + Math.random() * 0.025);
  }
  chime() { if (!this.c || !this.on) return; const t = this.c.currentTime; [659.26, 830.61, 987.77, 1318.5].forEach((f, i) => this.bell(f, t + i * 0.09, 0.07)); }
  boom(power: number, dist: number) {
    const c = this.c; if (!c || !this.on) return; const t = c.currentTime + Math.min(0.5, dist / 170), v = Math.min(0.5, (0.32 * power * 40) / Math.max(30, dist));
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.4); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75); o.connect(g); g.connect(this.out); g.connect(this.rev); o.start(t); o.stop(t + 0.8);
    const n = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createGain(); n.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.6); h.gain.setValueAtTime(v * 0.55, t); h.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); n.connect(f).connect(h); h.connect(this.out); h.connect(this.rev); n.start(t, Math.random()); n.stop(t + 1.2);
  }
  dispose() { clearInterval(this.timer); void this.c?.close(); this.c = null; }
}
