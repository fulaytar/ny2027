import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputShader } from 'three/examples/jsm/shaders/OutputShader.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { THEMES, themeOf, type Theme, type ThemeId } from '../config/themes';
import { SCENES, type Phase, type Scene } from '../config/scenes';
import { createSky } from './sky';
import { createForest, createLand, heightAt, snowMaterial } from './land';
import { createDigits, studioEnv } from './digits';
import { createLake } from './lake';
import { createTree } from './tree';
import { createSnow, Fireworks } from './particles';
import { createBeams, createCity, createCrystals, createFloaters } from './props';
import { createGlobe } from './globe';
import { createGifts } from './gifts';
import { createGoat } from './goat';
import { flat, mix, type Flat } from './mood';
import { Sound } from './sound';
import { clamp, smooth } from './util';

export type Quality = 1 | 2;
export type Hit = { kind: 'ball'; i: number } | { kind: 'gift'; i: number } | { kind: 'globe' | 'digits' | 'sky' | 'goat' };
interface Pose { p: THREE.Vector3; l: THREE.Vector3 }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const WITH_DIGITS: Phase[] = ['intro', 'hero', 'themes', 'finale', 'show'];
const SKY: Phase[] = ['count', 'letter', 'greet'];

export class World {
  readonly sound = new Sound(); phase: Phase = 'intro'; onPhase?: (p: Phase) => void; onTheme?: (t: Theme) => void; onLost?: () => void;
  /** Де починається напис сцени: предмети завжди стоять над ним, хоч який екран */
  textTop: ((s: Scene) => number) | null = null;
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(34, 1, 0.1, 900);
  private composer!: EffectComposer; private bloom!: UnrealBloomPass; private grade!: ShaderPass;
  private time = { value: 0 }; private px = { value: 1 }; private flash = { value: new THREE.Color(0, 0, 0) }; private grid = { value: new THREE.Color(0, 0, 0) }; private ice = { value: new THREE.Color(1, 1, 1) };
  private sky; private land; private forest; private digits; private lake; private tree; private snow; private fw: Fireworks; private boomLight = new THREE.PointLight('#fff', 0, 260, 1.4);
  private city; private crystals; private lanterns; private bokeh; private beams; private globe; private gifts; private goat; private seat: 'perch' | 'stage' | null = null; private spin = { a: 0, v: 0 }; private dirty = false;
  private ground: THREE.MeshStandardMaterial; private key = new THREE.DirectionalLight(); private hemi = new THREE.HemisphereLight('#fff', '#0a0c1e', 1); private warm = new THREE.PointLight('#fff', 1, 30, 1.7); private spot2 = new THREE.PointLight('#ffa45c', 0, 14, 1.6);
  private pose: Pose = { p: V(0, 26, 60), l: V(0, 78, -120) }; private ptr = new THREE.Vector2(); private sway = new THREE.Vector2(); private ray = new THREE.Raycaster();
  private raf = 0; private last = 0; private tl: gsap.core.Timeline | null = null; private party: gsap.core.Timeline | null = null; private moodTw: gsap.core.Tween | null = null; private nextAuto = 3;
  private slow = 0; private odd = false; private eco = false; private known = false; private mobile = false; private scale = 1; private auto = true; private calm = false; private fireLevel = 1; private snowLevel = 0.7; quality: Quality = 2;
  private w = 1; private h = 1; private ro: ResizeObserver; private stopped = false; private t0 = 0; private target: Scene = 'hero';
  private lift: Partial<Record<Scene, number>> = {}; private back: Partial<Record<Scene, number>> = {}; private liftNow = 0; private orbit = { a: 0, v: 0, tilt: 0.12, zoom: 1, z: 1, y: 0 }; private garland: number[] | null = null; private lit = 1;
  theme: Theme = THEMES[0]; private mood: Flat = flat(THEMES[0].mood);

  constructor(private canvas: HTMLCanvasElement, opts: { calm: boolean; mobile: boolean; theme: ThemeId }) {
    this.calm = opts.calm; const mob = (this.mobile = opts.mobile), tablet = mob && Math.min(screen.width, screen.height) >= 700, detail = tablet ? 0.7 : mob ? 0.54 : 1;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.setClearColor('#070914');
    const env = studioEnv(r); this.scene.fog = new THREE.FogExp2('#0d1533', 0.005);
    this.sky = createSky(this.time); this.ground = snowMaterial(this.flash, this.time, this.grid);
    this.land = createLand(this.ground, detail); this.forest = createForest(tablet ? 240 : mob ? 170 : 330, this.flash, this.time);
    this.digits = createDigits(env, this.time, mob ? 6000 : 13000, this.px, mob); this.lake = createLake(tablet ? 768 : mob ? 512 : 1024, this.time, this.flash, this.grid, this.ice, r);
    this.tree = createTree(env, this.time, tablet ? 0.6 : mob ? 0.42 : 1, this.px, mob); if (mob) for (const o of [this.land.children[0], ...this.forest.children]) o.traverse((x) => x.layers.set(1)); /* ліс у віддзеркаленні непомітний, а коштує вдвічі */; this.snow = createSnow(mob ? 3200 : 9500, this.time, this.px);
    this.fw = new Fireworks(mob ? 14000 : 40000, this.time, this.px); this.fw.density = mob ? 0.6 : 1;
    this.city = createCity(this.time); this.crystals = createCrystals(env); this.beams = createBeams(this.time);
    this.lanterns = createFloaters('lantern', mob ? 50 : 90, this.time, this.px); this.bokeh = createFloaters('bokeh', mob ? 26 : 54, this.time, this.px);
    this.globe = createGlobe(env, mob ? 700 : 1300, this.px); this.gifts = createGifts(env); this.goat = createGoat(env, this.time, this.px, mob); this.globe.group.position.z = 0;
    this.scene.add(this.sky.group, this.land, this.forest, this.city.mesh, this.crystals.group, this.beams.group, this.digits.group, this.lake, this.tree.group, this.globe.group, this.gifts.group, this.goat.group, this.lanterns.points, this.bokeh.points, this.snow.points, this.fw.points);
    // коли пристрою важко, віддзеркалення оновлюється через кадр: на розмитому льоду цього не видно
    const mirror = this.lake.onBeforeRender; this.lake.onBeforeRender = (...a) => { this.odd = !this.odd; if (this.eco && !this.odd) return; this.cam.layers.disable(1); mirror.apply(this.lake, a); this.cam.layers.enable(1); };
    this.key.position.set(-70, 46, 22); const front = new THREE.DirectionalLight('#6f7fd0', 0.1); front.position.set(20, 26, 40);
    this.scene.add(this.key, front, this.hemi, this.boomLight); this.scene.add(this.warm, this.spot2); this.cam.layers.enable(1);
    this.setTheme(opts.theme, 0); this.build(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement!); this.resize();
    // телефон може відібрати відеопам'ять, поки вкладка у фоні
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.stopped = true; this.onLost?.(); }, { once: true });
    addEventListener('pointermove', this.onMove, { passive: true }); document.addEventListener('visibilitychange', this.onHide);
  }

  private build() {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt); this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.62, 0.92); this.composer.addPass(this.bloom);
    // тон, колір, віньєтка й зерно — одним проходом: на телефонах кожен зайвий прохід дорогий
    const out = OutputShader.fragmentShader, cut = out.lastIndexOf('}');
    this.grade = new ShaderPass(new THREE.RawShaderMaterial({ defines: { ACES_FILMIC_TONE_MAPPING: '', SRGB_TRANSFER: '' }, uniforms: { ...THREE.UniformsUtils.clone(OutputShader.uniforms), uT: { value: 0 }, uFade: { value: 1 } }, vertexShader: OutputShader.vertexShader,
      fragmentShader: out.slice(0, cut).replace('void main()', 'uniform float uT;uniform float uFade;float hs(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}\nvoid main()') + `
        vec3 c=gl_FragColor.rgb;vec2 q=vUv-.5;c=mix(c,c*c*(3.-2.*c),.42);float lu=dot(c,vec3(.3,.59,.11));c=mix(vec3(lu),c,1.08);c*=1.-dot(q,q)*.62;c+=(hs(floor(gl_FragCoord.xy)*.731+fract(uT)*61.)-.5)*.022;gl_FragColor=vec4(c*(1.-uFade),1.);}` })); this.grade.uniforms.toneMappingExposure.value = this.renderer.toneMappingExposure;
    this.composer.addPass(this.grade);
  }

  // ---------- теми: увесь світ перетікає в інший
  setTheme(id: ThemeId, sec = 2.2) {
    const t = (this.theme = themeOf(id)), from = flat(this.mood as unknown as Theme['mood']), to = flat(t.mood), k = { v: 0 };
    this.fw.hues = t.fire.hues; this.fw.kinds = t.fire.kinds; this.onTheme?.(t); this.moodTw?.kill();
    if (!sec || this.calm) { mix(to, to, 1, this.mood); this.paint(); return; }
    this.moodTw = gsap.to(k, { v: 1, duration: sec, ease: 'power2.inOut', onUpdate: () => { mix(from, to, k.v, this.mood); this.paint(); } });
    if (WITH_DIGITS.includes(this.phase)) this.sweep();
  }
  private paint() {
    const m = this.mood, c = (o: THREE.Color, a: number[], i = 0) => o.setRGB(a[i], a[i + 1], a[i + 2]), s = this.sky.u, d = this.digits.u;
    c(s.uZen.value, m.zenith); c(s.uHor.value, m.horizon); c(s.uBand.value, m.band); c(s.uGlow.value, m.glow); c(s.uMoonC.value, m.moon); s.uCloud.value = m.cloud[0];
    this.sky.curtains.forEach((o, i) => c(o, m.aurora, i * 3)); this.sky.aurora.value = m.auroraPower[0];
    c((this.scene.fog as THREE.FogExp2).color, m.fog); c(this.city.fog.value, m.fog); c(this.key.color, m.key); c(this.hemi.color, m.hemi); c(this.ground.color, m.ground); c(this.grid.value, m.grid); c(this.ice.value, m.ice);
    c(d.uFace.value, m.face); c(d.uRim.value, m.rim); c(d.uNeon.value, m.neon); c(d.uDA.value, m.dustA); c(d.uDB.value, m.dustB); d.uMR.value.set(m.metal[0], m.metal[1], m.rough[0], m.rough[1]); this.digits.mat.envMapIntensity = m.metal[2];
    const tr = this.tree; c(tr.needleMat.color, m.needle); c(tr.needleMat.emissive, m.needleGlow); tr.pal.forEach((o, i) => c(o, this.garland ?? m.bulbs, i * 3)); tr.balls.forEach((b, i) => c(b.material.color, m.balls, i * 3));
    c(tr.star.material.emissive, m.star); c(tr.halo.material.color, m.star).multiplyScalar(1.25); c(this.warm.color, m.warm);
    const f = this.snow.u; c(f.uCol.value, m.flake); f.uStretch.value = m.flakes[1]; f.uConf.value = m.flakes[2]; this.snow.set(this.snowLevel * m.flakes[0]);
    const [nature, city, ice, lan, beam, bok] = m.props;
    this.land.children[1].position.y = -70 * (1 - nature); this.land.children[1].visible = nature > 0.01; this.forest.visible = nature > 0.01; this.forest.children.forEach((o) => { o.scale.y = Math.max(0.001, nature); o.position.y = -3 * (1 - nature); });
    this.city.grow.value = city; this.city.mesh.visible = city > 0.01; this.crystals.set(ice); this.lanterns.k.value = lan; this.lanterns.points.visible = lan > 0.01; this.beams.k.value = beam; this.beams.group.visible = beam > 0.01; this.bokeh.k.value = bok; this.bokeh.points.visible = bok > 0.01;
    if (this.bloom) this.bloom.strength = m.bloom[0];
  }
  setGarland(c: number[] | null) { this.garland = c; this.paint(); }
  setLit(on: boolean) { gsap.to(this.tree.on, { value: on ? 1 : 0, duration: this.calm ? 0.01 : 1.3, ease: 'power1.inOut' }); this.lit = on ? 1 : 0; }

  // ---------- кадр і камера
  private get tall() { return this.w / this.h < 0.95; }
  private layout() {
    const t = this.tall; this.digits.group.position.set(t ? 0 : -1.4, 0.02, 0); this.digits.group.rotation.y = t ? 0 : 0.1;
    const x = t ? 0.4 : 8.7, z = t ? -8.5 : -7.2; this.tree.group.position.set(x, Math.max(0, heightAt(x, z)) - 0.05, z); if (this.target !== 'goat') this.tree.group.scale.setScalar(t ? 0.98 : 0.94); this.gifts.layout(t); this.sit(this.seat);
  }
  /** Коза: гірські кози люблять вершини, тож на головній вона стоїть на сімці, а у своїй сцені — на льоду */
  private sit(seat: 'perch' | 'stage' | null) {
    this.seat = seat; const g = this.goat.group, d = this.digits; if (seat === 'perch') { g.position.set(d.sevenX + (this.tall ? 0 : -0.3), d.height + 0.03, 0.05).applyAxisAngle(V(0, 1, 0), d.group.rotation.y).add(d.group.position); g.userData.s = this.tall ? 0.88 : 0.82; g.userData.a = Math.PI + 0.62; } else { g.position.set(0, 0, 0); g.userData.s = 1.5; g.userData.a = Math.PI + 0.75; }
  }
  private seatFor(p: Phase) { return p === 'goat' ? 'stage' : WITH_DIGITS.includes(p) ? 'perch' : null; }
  /** Зникає на старому місці й вистрибує на новому */
  private herd(tl: gsap.core.Timeline, seat: 'perch' | 'stage' | null, at: number) {
    const k = this.goat.k; if (seat === this.seat && k.v > 0.9) return; if (k.v > 0) tl.to(k, { v: 0, duration: 0.35, ease: 'power2.in' }, 0);
    if (seat) tl.add(() => { this.sit(seat); this.spin.a = this.spin.v = 0; }, at).to(k, { v: 1, duration: 0.5, ease: 'back.out(1.6)' }, at + 0.02).add(() => this.goat.hop(0.8), at + 0.1); else tl.add(() => { this.seat = null; }, 0.36);
  }
  /** На якій відстані предмет завширшки w займе частку k ширини кадру */
  private far(w: number, k: number) { return (w * 0.5) / (k * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * (this.w / this.h)); }
  /** Відстань, з якої предмет заввишки hgt вміщується між шапкою й написом (вузький екран) */
  private clear(s: Scene, hgt: number) { return (hgt * this.h) / (Math.max(110, (this.textTop?.(s) ?? this.h * 0.65) - 74) * 2 * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2))); }
  private at(s: Scene): Pose {
    const t = this.tall, low = this.h < 520, W = this.digits.width;
    if (s === 'count' || s === 'letter') return t ? { p: V(-6.4, 7, -14), l: V(-4, 27, -66) } : { p: V(0, 7, -9), l: V(0, 23, -60) };
    if (s === 'greet') return t ? { p: V(-6.4, 8, -14), l: V(-22, 40, -70) } : { p: V(-2, 8, -10), l: V(-14, 27, -60) };
    if (s === 'tree') {
      const g = this.tree.group.position, o = this.orbit, room = Math.max(120, (this.textTop?.('tree') ?? this.h * 0.65) - 78), d = (t ? Math.max(this.far(9.4, 0.92), (14.2 * this.h) / (room * 2 * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)))) : low ? 30 : 25.5) / o.z, a = t ? 0 : 0.46, y = 5.6 + o.y * clamp((o.z - 1) / 0.4), p = V(g.x + Math.sin(a) * d, Math.max(1, y + Math.sin(o.tilt) * d * 0.5), g.z + Math.cos(a) * d), side = t ? 0 : (5.4 / o.z) * Math.min(1.25, this.w / this.h / 1.6);
      return { p, l: V(g.x - Math.cos(a) * side, y + (t ? 0.8 : 0.6), g.z + Math.sin(a) * side) };
    }
    if (s === 'goat') { const d = t ? Math.max(15.5, this.far(5.2, 0.8), this.clear(s, 6)) : low ? 14.5 : 13.5; return { p: V(t ? 0 : -0.5, 3.3, d), l: V(t ? 0 : -2.7 * Math.min(1.2, this.w / this.h / 1.6), t ? 2.9 : 2.75, 0) }; }
    if (s === 'globe') { const d = t ? Math.max(17.5, this.far(5.6, 0.74), this.clear(s, 6.9)) : low ? 17 : 15.5; return { p: V(0, 4, d), l: V(t ? 0 : -3.1 * Math.min(1.2, this.w / this.h / 1.6), t ? 3.4 : 3.1, 0) }; }
    if (s === 'gifts') { const d = t ? this.far(6.4, 0.86) : Math.max(19, this.far(13.6, 0.66)); return t ? { p: V(0, 8.5, d), l: V(0, 2.2, 0) } : { p: V(0, 5.6, d), l: V(0, 1.4, 0) }; }
    if (t) { const d = this.far(W, 1 / 1.1) * (s === 'themes' ? 1.06 : 1) * (this.back[s] ?? 1); return { p: V(0, (s === 'themes' ? 4.6 : 3.1) + d * 0.035, d), l: V(0, 3.1 + d * 0.012, 0) }; }
    const d = Math.max(17.5, this.far(W, 1 / (low ? 2.5 : s === 'themes' ? 2.15 : 1.8))) * (this.back[s] ?? 1);
    return s === 'themes' ? { p: V(-7, 6.4, d), l: V(1.4, 4.2, -2) } : s === 'finale' ? { p: V(2.4, 2.7, d * 1.04), l: V(2, 3.2, 0) } : { p: V(-0.4, 2.7, d), l: V(0.9, 2.95, 0) };
  }
  private fit() {
    // місце для сцени рахуємо за звичайним виглядом, а не за тим, як зараз наблизили чи нахилили ялинку
    const near = { ...this.orbit }; Object.assign(this.orbit, { tilt: 0.12, z: 1, y: 0 });
    this.cam.clearViewOffset(); 
    for (const s of [...SCENES, 'letter'] as Scene[]) {
      if (SKY.includes(s) || (!this.tall && (s === 'tree' || s === 'globe' || s === 'goat'))) { this.lift[s] = 0; continue; }
      const g = this.tree.group.position, roomy = WITH_DIGITS.includes(s); this.back[s] = 1;
      for (let i = 0; i < (this.tall ? 7 : 18); i++) {
      const h = this.at(s); this.cam.position.copy(h.p); this.cam.lookAt(h.l); this.cam.updateMatrixWorld();
      const foot = V(s === 'tree' ? this.tree.group.position.x : 0, -0.15, s === 'gifts' ? (this.tall ? 3.2 : 1.8) : s === 'tree' ? this.tree.group.position.z + 2 : 0).project(this.cam).y;
      this.lift[s] = Math.max(0, (0.5 - foot / 2) * this.h + 12 - (this.textTop?.(s) ?? this.h));
      // зірка на верхівці має лишатися в кадрі — у низькому вікні камера трохи відступає
      if (!roomy || (0.5 - V(g.x, g.y + (this.tree.H + 1.15) * this.tree.group.scale.y, g.z).project(this.cam).y / 2) * this.h - this.lift[s]! > 10) break; this.back[s]! *= 1.05;
      }
    }
    Object.assign(this.orbit, near);
  }
  private set(p: Phase) {
    this.phase = p; this.onPhase?.(p);
    // екран повернули під час польоту — м'яко стати на місце
    if (this.dirty && p !== 'flight' && p !== 'show' && p !== 'intro') { this.dirty = false; const h = this.at(p); gsap.to(this.pose.p, { ...h.p, duration: 0.7 }); gsap.to(this.pose.l, { ...h.l, duration: 0.7 }); }
  }
  private fly(tl: gsap.core.Timeline, pts: THREE.Vector3[], look: THREE.Vector3, dur: number, at: number) {
    const c = new THREE.CatmullRomCurve3([this.pose.p.clone(), ...pts], false, 'centripetal'), k = { v: 0 }, l0 = this.pose.l.clone();
    tl.to(k, { v: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => { c.getPoint(k.v, this.pose.p); this.pose.l.lerpVectors(l0, look, smooth(0, 1, k.v)); } }, at);
  }
  /** Цифри збираються з пилу або розсипаються ним */
  private form(tl: gsap.core.Timeline, on: boolean, at: number) {
    const u = this.digits.u, g = this.digits.gather;
    if (on) { if (u.uForm.value > 0.99 && !u.uBurst.value) return; tl.add(() => { u.uBurst.value = 0; g.value = 0; }, at).fromTo(g, { value: 0 }, { value: 1, duration: 2.1, ease: 'power1.inOut', immediateRender: false }, at).to(u.uForm, { value: 1, duration: 1.3, ease: 'power1.in' }, at + 1.2).add(() => this.sweep(), at + 2.4); }
    else if (u.uForm.value > 0.01) tl.to(u.uForm, { value: 0, duration: 1.1, ease: 'power1.in' }, at).fromTo(u.uBurst, { value: 0 }, { value: 1, duration: 2, ease: 'power2.out', immediateRender: false }, at + 0.2);
  }
  /** Предмети на льоду: куля й подарунки з'являються лише у своїй сцені */
  private stage(tl: gsap.core.Timeline | null, s: Scene, at: number) {
    for (const [o, on] of [[this.globe.group, s === 'globe'], [this.gifts.group, s === 'gifts']] as const) {
      if (!tl) { o.visible = on; o.scale.setScalar(1); continue; }
      if (on) { tl.add(() => { o.visible = true; }, at + 0.7).fromTo(o.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'back.out(1.3)', immediateRender: false }, at + 0.7); if (o === this.globe.group) tl.add(() => this.globe.shake(0.7), at + 1.7); }
      else if (o.visible) tl.to(o.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.55, ease: 'power2.in' }, at).add(() => { o.visible = false; }, at + 0.56);
    }
  }

  /** Усі шейдери готуються до заставки, тож перші польоти не смикаються */
  async prepare() { await this.goat.load(); this.renderer.setRenderTarget(this.composer.renderTarget1); const p = this.renderer.compileAsync(this.scene, this.cam); this.renderer.setRenderTarget(null); await Promise.race([p.catch(() => undefined), new Promise((r) => setTimeout(r, 6000))]); this.resize(); this.gauge(); }
  /** Міряємо справжню швидкість пристрою ще до заставки й одразу беремо відповідну чіткість — без стрибків посеред показу */
  private gauge() {
    if (!this.auto || this.known) return; const g = this.renderer.getContext(), px = new Uint8Array(4), done = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px), fade = this.grade.uniforms.uFade.value as number; this.jump('hero', true); this.grade.uniforms.uFade.value = 1;
const from = performance.now(), spent = () => performance.now() - from; for (let i = 0; i < 6 && spent() < 300; i++) { this.step(0.016); done(); } // перші кадри довантажують текстури — їх не рахуємо
    let best = 1e9; for (let i = 0; i < 3 && (!i || spent() < 600); i++) { const n = spent() > 300 ? 1 : 3, t = performance.now(); for (let k = 0; k < n; k++) this.step(0.016); done(); best = Math.min(best, (performance.now() - t) / n); } this.grade.uniforms.uFade.value = fade;
    // 21 мс із примусовим очікуванням — це стабільні 60 кадрів у звичайному режимі
    if (best <= 21) return; this.eco = true; const k = Math.sqrt(21 / best); if (this.quality > 1 && best > 34) this.apply(1, Math.min(1, Math.max(0.68, k * 1.25))); else this.apply(this.quality, Math.max(0.68, k));
  }
  /** Заставка: зорі → сяйво → озеро; пил збирається в 2027 */
  start() {
    this.t0 = this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); this.resize(); const u = this.digits.u, g = this.grade.uniforms.uFade; this.tree.on.value = 0; if (this.calm) return this.settle();
    this.pose.p.set(0, 26, 60); this.pose.l.set(0, 78, -120); this.goat.k.v = 0; this.seat = null; this.digits.u.uForm.value = 0; this.digits.gather.value = 0; this.liftNow = 0; this.set('intro'); const tl = (this.tl = gsap.timeline()), h = this.at('hero');
    tl.fromTo(g, { value: 1 }, { value: 0, duration: 1.6, ease: 'power1.out' }, 0);
    tl.to(this.pose.p, { ...h.p, duration: 5.4, ease: 'power3.inOut' }, 0.3).to(this.pose.l, { ...h.l, duration: 5.4, ease: 'power3.inOut' }, 0.3);
    tl.fromTo(this.digits.gather, { value: 0 }, { value: 1, duration: 4, ease: 'power1.inOut' }, 1.5).fromTo(u.uForm, { value: 0 }, { value: 1, duration: 2.1, ease: 'power1.in' }, 4.3);
    tl.to(this.tree.on, { value: 1, duration: 2.2, ease: 'power1.inOut' }, 4.2).add(() => { this.sweep(); this.set('hero'); }, 6.3); this.herd(tl, 'perch', 6.2); tl.add(() => this.volley(3), 6.5);
  }
  settle() { this.jump('hero'); this.tree.on.value = 1; gsap.to(this.grade.uniforms.uFade, { value: 0, duration: 0.5 }); this.sweep(); if (!this.calm) this.volley(3); }
  /** Одразу в сцену, без польоту */
  jump(s: Scene, quiet = false) {
    this.tl?.kill(); this.party?.kill(); this.target = s; this.orbit.zoom = this.orbit.z = 1; this.orbit.y = 0; this.orbit.tilt = 0.12; const h = this.at(s), u = this.digits.u, on = WITH_DIGITS.includes(s); this.pose.p.copy(h.p); this.pose.l.copy(h.l);
    u.uForm.value = on ? 1 : 0; u.uBurst.value = on ? 0 : 1; this.digits.gather.value = 1; this.stage(null, s, 0); this.gifts.reset(); this.goat.still(); this.spin.a = 0; const seat = this.seatFor(s); if (seat) this.sit(seat); else this.seat = null; this.goat.k.v = seat ? 1 : 0; this.liftNow = this.lift[s] ?? 0; if (!quiet) this.set(s);
  }
  go(s: Scene) {
    if (s === this.target && this.phase !== 'intro' && this.phase !== 'show') return; if (this.phase === 'intro') { this.tree.on.value = 1; this.grade.uniforms.uFade.value = 0; }
    const from = this.phase === 'flight' || this.phase === 'intro' || this.phase === 'show' ? null : this.target; this.sound.chime(); if (this.phase === 'show') this.stopShow();
    if (this.calm) { const f = this.grade.uniforms.uFade; gsap.to(f, { value: 1, duration: 0.3, onComplete: () => { this.jump(s); gsap.to(f, { value: 0, duration: 0.5 }); } }); this.target = s; return; }
    this.tl?.kill(); this.target = s; this.set('flight'); if (s === 'tree') { this.orbit.zoom = this.orbit.z = 1; this.orbit.y = 0; this.orbit.tilt = 0.12; } if (s === 'gifts') this.gifts.reset();
    const h = this.at(s), tl = (this.tl = gsap.timeline()), P = this.pose.p, digits = WITH_DIGITS.includes(s);
    if (from === 'hero' && (s === 'count' || s === 'letter')) {
      // крізь нуль
      const z = this.digits.zeroX + this.digits.group.position.x; this.volley(7);
      tl.to(this.pose.p, { x: z, y: 2.35, z: 6.2, duration: 2.1, ease: 'power2.in' }, 0.25).to(this.pose.l, { x: z, y: 2.5, z: -8, duration: 2.1, ease: 'power2.in' }, 0.25);
      const m = this.tall ? { p: V(-6.6, 3.2, -5.5), l: V(-6, 9, -44) } : { p: V(z, 2.8, -3), l: V(z * 0.5, 8, -40) };
      tl.to(this.pose.p, { ...m.p, duration: 0.75, ease: 'none' }, 2.35).to(this.pose.l, { ...m.l, duration: 0.75, ease: 'none' }, 2.35).to(this.pose.p, { ...h.p, duration: 2.6, ease: 'power2.out' }, 3.1).to(this.pose.l, { ...h.l, duration: 2.6, ease: 'power2.out' }, 3.1);
      this.form(tl, false, 1.75); this.herd(tl, null, 0); this.stage(tl, s, 0); tl.add(() => this.volley(8), 2.7).add(() => this.set(s), 4.4); return;
    }
    const cross = P.z < 0 !== h.p.z < 0, mid = cross ? [V((P.x + h.p.x) / 2 - 3, 18, Math.max(3, (P.z + h.p.z) / 2))] : [], dur = cross ? 3.4 : P.distanceTo(h.p) < 2 ? 0.9 : 2.6; // відлік і привітання — в одному небі, летіти нікуди
    this.fly(tl, [...mid, h.p], h.l, dur, 0); this.herd(tl, this.seatFor(s), s === 'goat' ? dur - 1.1 : digits && this.digits.u.uForm.value < 0.9 ? 2.9 : 0.4); this.form(tl, digits, digits ? 0.5 : 0); this.stage(tl, s, digits ? 0 : dur - 1.9); tl.add(() => this.set(s), dur - 0.5);
  }
  private sweep() { gsap.fromTo(this.digits.u.uSweep, { value: -8 }, { value: 10, duration: 2.4, ease: 'power1.inOut' }); }

  // ---------- святкове шоу: 18 секунд, п'ять тем, салют наростає
  show() {
    if (this.phase === 'show') return; const own = this.theme.id, h = this.at('finale'), tl = (this.tl = gsap.timeline()), o = { a: 0 }; this.party?.kill(); this.set('show'); this.sound.chime();
    const done = () => { this.setTheme(own, 1.6); this.set('finale'); this.onShowEnd?.(); }; this.own = own;
    if (this.calm) { for (let i = 0; i < 4; i++) tl.add(() => this.volley(3), i * 1.2); tl.add(done, 5); return; }
    const R = h.p.distanceTo(V(0, h.p.y, 0)), place = () => { const a = o.a; this.pose.p.set(Math.sin(a) * R * 1.02, h.p.y + 1.6 * Math.sin(Math.abs(a) * 2.2), Math.cos(a) * R * 1.02); this.pose.l.set(h.l.x * (1 - Math.abs(a)), h.l.y + 0.6, 0); };
    tl.to(this.tree.on, { value: 0, duration: 0.7 }, 0).to(this.grade.uniforms.uFade, { value: 0.55, duration: 0.7 }, 0); this.form(tl, false, 0); this.herd(tl, null, 0); tl.add(() => this.sit('perch'), 4.2).to(this.goat.k, { v: 1, duration: 0.5, ease: 'back.out(1.6)' }, 4.25);
    tl.fromTo(o, { a: 0 }, { a: -0.62, duration: 3.4, ease: 'sine.inOut', onUpdate: place }, 0.2).to(o, { a: 0.6, duration: 9, ease: 'sine.inOut', onUpdate: place }, 3.6).to(o, { a: 0, duration: 4, ease: 'sine.inOut', onUpdate: place }, 12.6);
    tl.to(this.grade.uniforms.uFade, { value: 0, duration: 1 }, 1.6).to(this.tree.on, { value: 1, duration: 2 }, 2);
    tl.add(() => { this.digits.u.uBurst.value = 0; this.digits.gather.value = 0; }, 2.1).to(this.digits.gather, { value: 1, duration: 1.9, ease: 'power1.inOut' }, 2.12).to(this.digits.u.uForm, { value: 1, duration: 1.1, ease: 'power1.in' }, 3.2);
    (['winter', 'cyber', 'tale', 'fest'] as ThemeId[]).forEach((id, i) => tl.add(() => this.setTheme(id, 1.5), 4.4 + i * 2.9));
    for (let i = 0; i < 13; i++) tl.add(() => { this.volley(2 + Math.floor(i / 3)); this.sweep(); if (i % 2) this.goat.hop(); }, 4.2 + i * 0.95);
    tl.add(() => { this.volley(12); this.fw.launch(this.spot(), 0.4, 1.5, 'heart', 0); }, 16.4).add(done, 18.2);
  }
  onShowEnd?: () => void; private own: ThemeId = 'gold';
  private stopShow() { this.tl?.kill(); this.sit('perch'); this.goat.k.v = 1; const u = this.digits.u; u.uForm.value = 1; u.uBurst.value = 0; this.digits.gather.value = 1; gsap.to(this.tree.on, { value: this.lit, duration: 0.6 }); gsap.to(this.grade.uniforms.uFade, { value: 0, duration: 0.4 }); this.setTheme(this.own, 1); }
  cancelShow() { if (this.phase !== 'show') return; this.stopShow(); this.target = 'finale'; const h = this.at('finale'), tl = (this.tl = gsap.timeline()); this.fly(tl, [h.p], h.l, 1.2, 0); this.set('finale'); }

  // ---------- салюти
  private spot(): THREE.Vector3 {
    const r = Math.random, s = this.tall ? 0.42 : 1; if (this.pose.p.z < 0) return V((r() - 0.5) * 74 * s + (this.phase === 'greet' ? -12 : 0), 18 + r() * 24, -62 - r() * 26);
    const off = this.phase === 'tree' && !this.tall ? -14 : this.tall ? 0 : -4; return V((r() - 0.5) * 62 * s + off, (this.tall ? 20 : 15) + r() * (this.tall ? 18 : 8), -44 - r() * 24);
  }
  volley(n: number) { for (let i = 0; i < n; i++) this.fw.launch(this.spot(), i * 0.24 + Math.random() * 0.15, 0.8 + Math.random() * 0.5); }
  /** Кнопка «Запустити салют»: перший вибух майже одразу, далі хвиля зліва направо й велике серце */
  salute() {
    this.sound.chime(); if (WITH_DIGITS.includes(this.phase)) this.sweep();
    const sky = this.pose.p.z < 0, t = this.tall, W = t ? 11 : sky ? 34 : 27, cx = sky ? (this.phase === 'greet' ? -12 : t ? -5 : 0) : t ? 0 : -3, y = sky ? 30 : t ? 27 : 19, z = sky ? -66 : -50, n = 7;
    for (const s of [-0.5, 0.5]) this.fw.launch(V(cx + s * W, y, z), 0, 1.15, 'peony', undefined, 0.28);
    for (let i = 0; i < n; i++) this.fw.launch(V(cx + ((i / (n - 1)) * 2 - 1) * W, y - 2 + Math.sin((i / (n - 1)) * Math.PI) * 5, z - (i % 2) * 6), 0.35 + i * 0.13, 1.05, undefined, undefined, 0.6);
    this.fw.launch(V(cx, sky ? y + 2 : t ? y - 3.5 : y - 0.5, z + 4), 1.7, sky ? 1.7 : t ? 1 : 1.15, 'heart', undefined, 0.6);
  }
  /** Опівночі: двадцять секунд безперервного салюту */
  celebrate() { this.sound.chime(); this.goat.hop(1.2); this.salute(); this.party?.kill(); this.party = gsap.timeline(); for (let i = 1; i < (this.tall ? 7 : 18); i++) this.party.add(() => this.volley(this.calm ? 2 : 6), i * 1.7); }
  private aim(cx: number, cy: number) { const b = this.canvas.getBoundingClientRect(); this.ray.layers.enableAll(); this.ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), this.cam); return this.ray; }
  tap(cx: number, cy: number): Hit {
    const ray = this.aim(cx, cy), p = this.phase;
    if (this.goat.k.v > 0.5 && ray.intersectObject(this.goat.mesh)[0]) { this.poke(); return { kind: 'goat' }; }
    if (p === 'tree') { const hit = ray.intersectObjects(this.tree.balls)[0]; if (hit) { this.fw.sparkle(hit.point, 46); this.sound.chime(); const k = this.tree.balls.indexOf(hit.object as never), i = hit.instanceId ?? 0; this.swing(k, i); return { kind: 'ball', i: k * 17 + i }; } }
    if (p === 'gifts') { const hit = ray.intersectObject(this.gifts.group)[0]; if (hit) { let o: THREE.Object3D | null = hit.object; while (o && o.userData.i === undefined) o = o.parent; if (o) { this.openGift(o.userData.i as number); return { kind: 'gift', i: o.userData.i as number }; } } }
    if (p === 'globe' && ray.intersectObject(this.globe.group)[0]) { this.shake(); return { kind: 'globe' }; }
    if (WITH_DIGITS.includes(p)) { const hit = ray.intersectObject(this.digits.mesh)[0]; if (hit) { this.fw.sparkle(hit.point, 90); this.sweep(); this.sound.chime(); return { kind: 'digits' }; } }
    const o = ray.ray.origin, d = ray.ray.direction, z = this.pose.p.z < 0 ? -66 : -50, t = (z - o.z) / d.z; this.fw.launch(t > 0 ? V(o.x + d.x * t, clamp(o.y + d.y * t, 9, 58), z) : this.spot(), 0, 1.05); return { kind: 'sky' };
  }
  /** Коза стрибає, з-під копит сиплються іскри */
  poke() { const g = this.goat.group, at = g.position.clone(); at.y += 0.3; this.goat.hop(this.seat === 'perch' ? 0.8 : 1); this.fw.sparkle(at, 90); this.sound.chime(); }
  private swing(k: number, i: number) { const im = this.tree.balls[k], m = new THREE.Matrix4(), b = new THREE.Matrix4(); im.getMatrixAt(i, b); const o = { v: 1 }; gsap.to(o, { v: 0, duration: 1.5, ease: 'power1.out', onUpdate: () => { const s = 1 + 0.35 * o.v * Math.abs(Math.cos(o.v * 16)); m.copy(b).scale(V(s, s, s)); im.setMatrixAt(i, m); im.instanceMatrix.needsUpdate = true; } }); }
  openGift(i: number) { this.gifts.open(i); const g = this.gifts.boxes[i]; if (g) { this.fw.sparkle(g.g.getWorldPosition(V(0, 0, 0)).setY(2.4), 130); this.sound.chime(); } }
  shake() { this.globe.shake(1); this.sound.chime(); }
  drag(dx: number, dy: number) { if (this.phase === 'tree') { const o = this.orbit; o.v = dx * 0.0075 * 60; o.a += dx * 0.0075; if (o.z > 1.12) o.y = clamp(o.y + (dy * 0.045) / o.z, -4.2, 5.6); else o.tilt = clamp(o.tilt + dy * 0.002, -0.25, 0.7); } else if (this.phase === 'goat') { this.spin.v = dx * 0.5; this.spin.a += dx * 0.009; } else if (this.phase === 'globe') this.globe.drag(dx * 0.02, -dy * 0.02); }
  release() { this.globe.release(); }
  zoom(k: number) { if (this.phase === 'tree') this.orbit.zoom = clamp(this.orbit.zoom * k, 0.9, 2.4); }
  hover(cx: number, cy: number) { const r = this.aim(cx, cy); if (this.goat.k.v > 0.5 && r.intersectObject(this.goat.mesh).length) return true; if (this.phase !== 'tree' && this.phase !== 'gifts') return false; return (this.phase === 'tree' ? r.intersectObjects(this.tree.balls) : r.intersectObject(this.gifts.group)).length > 0; }

  // ---------- листівка: окремий кадр потрібного розміру
  snapshot(w: number, h: number): HTMLCanvasElement {
    this.moodTw?.progress(1); const fade = this.grade.uniforms.uFade.value as number; this.grade.uniforms.uFade.value = 0;
    const keep = { p: this.pose.p.clone(), l: this.pose.l.clone(), w: this.w, h: this.h, ph: this.phase, lift: this.liftNow, f: this.digits.u.uForm.value, b: this.digits.u.uBurst.value, g: this.digits.gather.value, on: this.tree.on.value, tg: this.target, seat: this.seat, gk: this.goat.k.v };
    this.w = w; this.h = h; this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(1); this.composer.setSize(w, h); this.cam.aspect = w / h; this.cam.fov = 38; this.cam.updateProjectionMatrix(); this.px.value = h / 840; this.layout(); this.cam.clearViewOffset();
    const s = this.at('hero'); this.pose.p.copy(s.p); this.pose.l.copy(s.l); this.phase = 'hero'; this.digits.u.uForm.value = 1; this.digits.u.uBurst.value = 0; this.digits.gather.value = 1; this.tree.on.value = 1; const gl = this.globe.group.visible, gi = this.gifts.group.visible; this.globe.group.visible = this.gifts.group.visible = false; this.target = 'hero'; this.goat.still(); this.sit('perch'); this.goat.k.v = 1;
    for (const [x, y, k] of [[-13, 33, 0], [12, 38, 1], [1, 44, 2]]) this.fw.launch(V(x, y, -52), k * 0.12, 1.05, k === 1 ? 'willow' : 'peony'); const lf = this.lift.hero; this.lift.hero = h * 0.03; this.liftNow = h * 0.03;
    for (let i = 0; i < 40; i++) this.step(0.05, false); this.nextAuto = this.time.value + 2; this.composer.render(0.01);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(this.canvas, 0, 0, w, h); this.grade.uniforms.uFade.value = fade;
    this.pose.p.copy(keep.p); this.pose.l.copy(keep.l); this.phase = keep.ph; this.target = keep.tg; this.goat.k.v = keep.gk; this.seat = keep.seat; this.liftNow = keep.lift; this.lift.hero = lf; this.digits.u.uForm.value = keep.f; this.digits.u.uBurst.value = keep.b; this.digits.gather.value = keep.g; this.tree.on.value = keep.on; this.globe.group.visible = gl; this.gifts.group.visible = gi; this.resize(); this.composer.render(0.01); return c;
  }

  // ---------- налаштування
  setSnow(k: number) { this.snowLevel = k; this.snow.set(k * this.mood.flakes[0]); }
  setFire(k: number) { this.fireLevel = k; }
  setCalm(on: boolean) { this.calm = on; }
  setQuality(q: Quality | null) {
    this.auto = q === null; this.eco = false; if (q !== null) return this.apply(q, 1);
    try { const [a, b, e] = JSON.parse(sessionStorage.getItem('ny2027-q') ?? 'null') as [Quality, number, boolean]; this.eco = e; this.known = true; this.apply(a === 2 ? 2 : 1, b); } catch { this.apply(this.mobile ? 1 : 2, 1); }
  }
  /** Що вже підібрали для цього пристрою — щоб після оновлення сторінки не підбирати знову */
  private remember() { try { sessionStorage.setItem('ny2027-q', JSON.stringify([this.quality, this.scale, this.eco])); } catch { /* приватний режим */ } }
  /** Нахил телефона замість миші */
  tilt(x: number, y: number) { this.ptr.set(clamp(x, -1, 1), clamp(y, -1, 1)); }
  private apply(q: Quality, scale: number) { this.quality = q; this.scale = scale; this.composer.renderTarget1.samples = this.composer.renderTarget2.samples = q > 1 ? 4 : 2; this.goat.rich = this.eco ? 0.6 : q > 1 ? 1 : 0.8; this.resize(); }
  resize() {
    const e = this.canvas.parentElement!; this.w = Math.max(1, e.clientWidth); this.h = Math.max(1, e.clientHeight);
    const pr = Math.min(devicePixelRatio || 1, this.quality > 1 ? 2 : 1.6) * this.scale; this.renderer.setPixelRatio(pr); this.renderer.setSize(this.w, this.h, false); this.composer.setPixelRatio(pr); this.composer.setSize(this.w, this.h); if (this.mobile) this.bloom.setSize(this.w * pr * 0.6, this.h * pr * 0.6); // сяйво й так розмите
    this.cam.aspect = this.w / this.h; this.cam.fov = this.tall ? 38 : 34; this.cam.updateProjectionMatrix(); this.px.value = (this.h * pr) / 840; this.sky.starPx.value = pr; this.layout(); this.fit();
    if (this.phase !== 'intro' && this.phase !== 'flight' && this.phase !== 'show') { const h = this.at(this.phase); this.pose.p.copy(h.p); this.pose.l.copy(h.l); } else this.dirty = true;
  }
  /** Напис змінив висоту — підсунути предмети */
  refit() { this.fit(); }
  private onMove = (e: PointerEvent) => { if (e.pointerType !== 'touch') this.ptr.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
  private onHide = () => { this.last = performance.now(); this.sound.hush(document.hidden); };

  private frame = (now: number) => {
    if (this.stopped) return; this.raf = requestAnimationFrame(this.frame); if (document.hidden) { this.last = now; return; } if (now - this.last < 9.5) return; // на екранах 120–144 Гц вистачає половини кадрів
    const raw = (now - this.last) / 1000; this.last = now; this.step(Math.min(raw, 0.05));
    // пристрій не встигає — потроху спрощуємо; у ручному режимі не чіпаємо
    if (this.auto && now - this.t0 > 3000) {
      if (raw > 0.2) { /* одинична пауза браузера — не ознака слабкого пристрою */ } else if (raw > 0.027) this.slow += Math.min(5, raw / 0.027); else this.slow = Math.max(0, this.slow - 0.5);
      if (this.slow > 45) { this.slow = 0; if (!this.eco) { this.eco = true; this.apply(this.quality, this.scale); } else if (this.scale > 0.8) this.apply(this.quality, this.scale - 0.12); else if (this.quality > 1) this.apply(1, 1); else if (this.scale > 0.62) this.apply(1, this.scale - 0.09); this.remember(); }
    }
  };
  /** Один крок світу; окремо від кадру — щоб сцену можна було перевірити в будь-яку мить */
  step(dt: number, draw = true) {
    const t = (this.time.value += dt), k = this.calm ? 0 : 1, ph = this.phase, still = ph !== 'intro' && ph !== 'flight' && ph !== 'show', o = this.orbit;
    if (ph === 'tree') { o.a += o.v * dt + 0.1 * dt * k; o.v *= Math.exp(-dt * 2.4); o.z += (o.zoom - o.z) * (1 - Math.exp(-dt * 6)); const h = this.at('tree'); this.pose.p.lerp(h.p, 1 - Math.exp(-dt * 7)); this.pose.l.lerp(h.l, 1 - Math.exp(-dt * 7)); }
    else { const near = Math.round(o.a / (Math.PI * 2)) * Math.PI * 2; o.a += (near - o.a) * (1 - Math.exp(-dt * 1.6)); }
    this.tree.group.rotation.y = o.a;
    // на вузькому екрані ялинка стоїть просто за козою й заважає її роздивитися
    const ts = this.tall ? 0.98 : 0.94, goal = this.tall && this.target === 'goat' ? 0.001 : ts; if (Math.abs(this.tree.group.scale.x - goal) > 0.002) this.tree.group.scale.setScalar(this.tree.group.scale.x + (goal - this.tree.group.scale.x) * (1 - Math.exp(-dt * 3.2)));
    this.sway.lerp(this.ptr, 1 - Math.exp(-dt * 2.6)); const { p, l } = this.pose, idle = k * (still ? 1 : 0.3), sw = ph === 'tree' ? 0.35 : 1;
    this.cam.position.set(p.x + this.sway.x * 1.25 * k * sw + Math.sin(t * 0.17) * 0.35 * idle * sw, Math.max(0.7, p.y - this.sway.y * 0.55 * k * sw + Math.sin(t * 0.23) * 0.12 * idle), p.z); this.cam.lookAt(l.x + this.sway.x * 0.35 * k, l.y, l.z);
    let lift = ph === 'flight' && this.target !== 'hero' && WITH_DIGITS.includes(this.target) === false && SKY.includes(this.target) ? 0 : (this.lift[ph === 'show' ? 'finale' : this.target] ?? 0) * (ph === 'show' ? 0.35 : 1);
    // наближену ялинку тримаємо посередині вільного місця між шапкою й написом
    if (ph === 'tree' && this.tall) lift += (this.h / 2 - ((this.textTop?.('tree') ?? this.h) + 64) / 2 - lift) * clamp((o.z - 1) / 0.5);
    this.liftNow += (lift - this.liftNow) * (1 - Math.exp(-dt * 3)); this.cam.setViewOffset(this.w, this.h, 0, this.liftNow, this.w, this.h);
    // чого не видно — того не малюємо
    const sky = still && SKY.includes(ph); this.lake.visible = !sky; this.tree.group.visible = !sky && this.tree.group.scale.x > 0.03; const u = this.digits.u; this.digits.group.visible = u.uForm.value > 0.001 || (u.uBurst.value < 0.999 && this.digits.gather.value > 0);
    this.tree.star.rotation.y = t * 0.5 * k; this.tree.halo.material.opacity = (0.8 + Math.sin(t * 1.6) * 0.14 * k) * smooth(0.9, 1, this.tree.on.value); const tg = this.tree.group; this.warm.position.set(tg.position.x , tg.position.y + 2.9, tg.position.z + 7.6); this.warm.intensity = (this.target === 'gifts' || this.target === 'globe' ? 0.25 : 1) * (this.tree.group.visible ? 1 : 0) * this.tree.on.value * (0.93 + 0.07 * Math.sin(t * 2.3)); this.tree.star.material.emissiveIntensity = 0.12 + 0.88 * smooth(0.85, 1, this.tree.on.value);
    if (this.beams.group.visible) this.beams.step(k ? t : 2); this.globe.step(dt, t);
    const gg = this.goat.group, gk = this.goat.k.v; gg.visible = gk > 0.01; if (gg.visible) { this.spin.a += this.spin.v * dt; this.spin.v *= Math.exp(-dt * 3); if (Math.abs(this.spin.v) < 0.05 && this.phase === 'goat') this.spin.a *= Math.exp(-dt * 0.35); gg.scale.setScalar(gk * (gg.userData.s as number)); gg.rotation.y = (gg.userData.a as number) + this.spin.a; }
    this.goat.step(dt, t, this.sway.x, this.sway.y, this.calm); this.fw.flush();
    // одна «сценічна» лампа на всіх: коза або хатинка в кулі
    const lamp = this.spot2; if (this.globe.group.visible) { lamp.position.copy(this.globe.group.position).add(V(0.7, 3.1, 1.3)); lamp.intensity = 5 * this.globe.group.scale.x; } else if (gg.visible) { gg.updateMatrixWorld(); lamp.position.set(1.9, 2.9, 1.7).applyMatrix4(gg.matrixWorld); lamp.intensity = 11 * gk * gg.scale.x * (this.calm ? 1 : 0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.3)); } else lamp.intensity = 0;
    // спалахи освітлюють сніг, хмари й лід
    const f = this.flash.value.multiplyScalar(Math.exp(-dt * 3.4)); this.boomLight.intensity *= Math.exp(-dt * 4.2);
    for (let i = this.fw.booms.length - 1; i >= 0; i--) { const b = this.fw.booms[i]; if (t < b.t) continue; this.fw.booms.splice(i, 1); const q = 0.13 * b.power; f.setRGB(Math.min(f.r + b.color.r * q, 0.2), Math.min(f.g + b.color.g * q, 0.2), Math.min(f.b + b.color.b * q, 0.2)); this.boomLight.position.copy(b.pos); this.boomLight.color.copy(b.color); this.boomLight.intensity = 130 * b.power; this.sound.boom(b.power, b.pos.distanceTo(this.cam.position)); }
    this.sky.flash.copy(f).multiplyScalar(0.16);
    if (still && this.fireLevel > 0 && k && t > this.nextAuto) { const rate = this.fireLevel * this.theme.fire.rate * (ph === 'count' || ph === 'letter' ? 1.6 : ph === 'greet' ? 0.6 : 1); this.fw.launch(this.spot(), 0, 0.75 + Math.random() * 0.5); if (Math.random() < 0.3) this.fw.launch(this.spot(), 0.35, 0.7); this.nextAuto = t + (2.9 / rate) * (0.6 + Math.random() * 0.8); }
    this.grade.uniforms.uT.value = t % 10; if (draw) this.composer.render(dt);
  }
  dispose() { this.stopped = true; cancelAnimationFrame(this.raf); this.tl?.kill(); this.party?.kill(); this.moodTw?.kill(); this.ro.disconnect(); removeEventListener('pointermove', this.onMove); document.removeEventListener('visibilitychange', this.onHide); this.sound.dispose(); this.composer.dispose(); this.renderer.dispose(); }
}
