import * as THREE from 'three';
import { rng } from './util';

/** Сніг навколо камери: простір повторюється, тож сніжинки не закінчуються */
export function createSnow(max: number, time: { value: number }, px: { value: number }) {
  const r = rng(9), p = new Float32Array(max * 3), s = new Float32Array(max * 3), B = 44;
  for (let i = 0; i < max; i++) { p.set([r() * B, r() * B, r() * B], i * 3); s.set([r(), r(), r()], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time, uPx: px, uCol: { value: new THREE.Color() }, uStretch: { value: 0 }, uConf: { value: 0 } },
    vertexShader: `attribute vec3 s;uniform float uTime,uPx,uStretch,uConf;uniform vec3 uCol;varying float a;varying float f;varying vec3 vC;varying float vA;void main(){float B=${B.toFixed(1)};vec3 q=position;float t=uTime;
      q.y-=t*(.9+s.x*1.1)*(1.+uStretch*1.6);q.x+=sin(t*(.3+s.y*.5)+s.z*6.28)*.9+t*.35;q.z+=cos(t*.35+s.x*6.28)*.7;
      vec3 c=cameraPosition;q=mod(q-c+B*.5,B)-B*.5+c;vec4 m=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;float d=-m.z;
      float sz=(.028+s.z*s.z*.055)*uPx*projectionMatrix[1][1]*420./max(d,.1);sz*=1.+uStretch*2.2+uConf*.9;gl_PointSize=min(sz,(11.+uStretch*26.+uConf*6.)*uPx);vA=t*(2.+s.x*3.)+s.y*6.28;vC=mix(uCol,.5+.5*cos(6.283*(s.x+vec3(0.,.33,.67))),uConf);f=smoothstep(6.*uPx,13.*uPx,sz);
      a=smoothstep(1.6,4.5,d)*(1.-smoothstep(B*.32,B*.5,d))*smoothstep(-.4,.6,q.y)*mix(.9,.12,f);}`,
    fragmentShader: `uniform float uStretch,uConf;varying float a;varying float f;varying vec3 vC;varying float vA;void main(){vec2 g=gl_PointCoord-.5;if(uStretch>.5){float w=exp(-g.x*g.x*900.)*smoothstep(.5,.0,abs(g.y));gl_FragColor=vec4(vC*1.6,w*a*.8);return;}if(uConf>.5){vec2 q=mat2(cos(vA),-sin(vA),sin(vA),cos(vA))*g;q.y/=max(.15,abs(sin(vA*1.3)));if(max(abs(q.x)*1.6,abs(q.y))>.34)discard;gl_FragColor=vec4(vC*(.55+.45*abs(sin(vA*1.3))),a);return;}float r=length(gl_PointCoord-.5)*2.;float k=mix(smoothstep(1.,.15,r),smoothstep(1.,.78,r)*(.7+.3*r),f);if(k<.01)discard;gl_FragColor=vec4(vC,k*a);}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.layers.set(1); o.renderOrder = 5;
  return { points: o, u: m.uniforms, set: (k: number) => g.setDrawRange(0, Math.round(max * Math.min(1, k))) };
}

export type BurstKind = 'peony' | 'ring' | 'willow' | 'palm' | 'double' | 'heart' | 'crackle';
export interface Boom { t: number; pos: THREE.Vector3; color: THREE.Color; power: number }

/**
 * Салюти. Кожна іскра рахується у відеокарті формулою польоту з опором повітря й вагою:
 * процесор лише один раз записує початок і швидкість. Слід — та сама іскра з запізненням.
 */
export class Fireworks {
  readonly points: THREE.Points; readonly booms: Boom[] = []; private i = 0; private g = new THREE.BufferGeometry(); private r = rng(Date.now() & 0xffff); 
  density = 1; hues: [number, number, number][] = [[1, 0.42, 0.07]]; kinds: BurstKind[] = ['peony'];
  private o: THREE.BufferAttribute; private v: THREE.BufferAttribute; private d: THREE.BufferAttribute; private c: THREE.BufferAttribute;
  constructor(readonly max: number, private time: { value: number }, px: { value: number }) {
    const at = (k: number) => { const a = new THREE.BufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.o = at(3); this.v = at(4); this.d = at(4); this.c = at(4); (this.d.array as Float32Array).fill(-99);
    this.g.setAttribute('position', this.o); this.g.setAttribute('v', this.v); this.g.setAttribute('d', this.d); this.g.setAttribute('c', this.c);
    this.points = new THREE.Points(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uPx: px },
      // d: народження, тривалість, розмір, опір; v.w — вага; c.w — запізнення сліду
      vertexShader: `attribute vec4 v;attribute vec4 d;attribute vec4 c;uniform float uTime,uPx;varying vec3 col;void main(){float t=uTime-d.x-c.w;float k=t/d.y;
        if(t<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;col=vec3(0.);return;}
        float e=(1.-exp(-d.w*t))/d.w;vec3 p=position+v.xyz*e;p.y-=v.w*(t-e)/d.w;
        vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float lag=1.-c.w*2.2;
        float fl=mix(1.,.45+.55*sin(t*46.+v.x*90.),smoothstep(.45,.9,k));float f=pow(1.-k,1.35)*fl*max(lag,.12);
        col=mix(c.rgb,vec3(1.,.97,.9),exp(-t*9.))*f*(2.1+3.*exp(-t*5.));gl_PointSize=max(1.4,d.z*max(lag,.35)*uPx*projectionMatrix[1][1]*420./-m.z);}`,
      fragmentShader: `varying vec3 col;void main(){float k=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(col*(k*k*.8+pow(k,5.)*3.4),1.);}` }));
    this.points.frustumCulled = false;
  }
  private put(p: THREE.Vector3, vx: number, vy: number, vz: number, g: number, born: number, life: number, size: number, drag: number, c: [number, number, number], trail: number, step: number) {
    for (let k = 0; k <= trail; k++) { const i = this.i; this.o.setXYZ(i, p.x, p.y, p.z); this.v.setXYZW(i, vx, vy, vz, g); this.d.setXYZW(i, born, life, size, drag); this.c.setXYZW(i, c[0], c[1], c[2], k * step); this.i = (i + 1) % this.max; this.fresh++; }
  }
  launch(target: THREE.Vector3, delay = 0, power = 1, kind: BurstKind = this.kinds[Math.floor(this.r() * this.kinds.length)], hue?: number, rise = 1) {
    const HUES = this.hues, r = this.r, t0 = this.time.value + delay, T = (1.05 + r() * 0.35) * rise, c = HUES[(hue ?? Math.floor(r() * HUES.length)) % HUES.length], c2 = HUES[Math.floor(r() * HUES.length)];
    const from = new THREE.Vector3(target.x + (r() - 0.5) * 6, 1, target.z + 1), P = new THREE.Vector3();
    for (let i = 0; i < 70; i++) { const k = i / 70, e = 1 - Math.pow(1 - k, 1.8); P.lerpVectors(from, target, e); P.x += Math.sin(k * 14) * 0.12; this.put(P, (r() - 0.5) * 0.7, -0.6 - r(), (r() - 0.5) * 0.7, 2, t0 + T * k, 0.35 + r() * 0.45, 0.1 + 0.06 * k, 1.4, [1, 0.66, 0.3], 0, 0); }
    const at = t0 + T, n = Math.round((kind === 'willow' ? 120 : kind === 'palm' ? 26 : 150) * this.density * (0.7 + power * 0.3)), S = 15 * power;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + r() * 0.2, q = Math.sqrt(1 - y * y); let [x, yy, z] = [Math.cos(a) * q, y, Math.sin(a) * q], sp = S * (0.86 + r() * 0.18), life = 2.1 + r() * 0.8, g = 4.6, drag = 1.55, tr = 10, st = 0.022, size = 0.3; let col = c;
      if (kind === 'willow') { sp *= 0.78; life = 3.1 + r() * 0.9; g = 5.4; drag = 1.05; tr = 15; st = 0.036; size = 0.24; col = r() < 0.75 ? c : HUES[0]; }
      else if (kind === 'ring') { const b = (i / n) * 6.2832; [x, yy, z] = [Math.cos(b), Math.sin(b) * 0.38 + (i % 3 ? 0 : 0.02), Math.sin(b) * 0.9]; if (i % 4 === 0) { x *= 0.45; yy = y * 0.45; z *= 0.45; col = c2; } }
      else if (kind === 'palm') { yy = 0.25 + Math.abs(yy) * 0.75; sp *= 1.05; life = 2.4; tr = 26; st = 0.024; size = 0.42; g = 7; drag = 1.2; }
      else if (kind === 'double') { if (i % 2) { sp *= 0.52; col = c2; } }
      else if (kind === 'crackle') { sp *= 0.95; tr = 3; life = 1.3; }
      else if (kind === 'heart') { const b = (i / n) * 6.2832; x = Math.pow(Math.sin(b), 3); yy = (13 * Math.cos(b) - 5 * Math.cos(2 * b) - 2 * Math.cos(3 * b) - Math.cos(4 * b)) / 16; z = (r() - 0.5) * 0.1; sp = S; }
      this.put(target, x * sp, yy * sp, z * sp, g, at, life, size * (0.8 + 0.3 * power), drag, col, Math.max(1, Math.round(tr * Math.min(1, this.density + 0.25))), st);
      if (kind === 'crackle' && i % 2 === 0) { const e = (1 - Math.exp(-drag * 1.1)) / drag; P.set(target.x + x * sp * e, target.y + yy * sp * e - (g * (1.1 - e)) / drag, target.z + z * sp * e); for (let j = 0; j < 3; j++) this.put(P, (r() - 0.5) * 7, (r() - 0.5) * 7, (r() - 0.5) * 7, 3, at + 1.05 + r() * 0.35, 0.3 + r() * 0.35, 0.16, 3, [1, 0.9, 0.7], 1, 0.03); }
    }
    this.booms.push({ t: at, pos: target.clone(), color: new THREE.Color(...c), power });
  }
  /** Іскри з точки — коли торкнулися цифр чи ялинки */
  sparkle(p: THREE.Vector3, n = 60) { const r = this.r, t = this.time.value; for (let i = 0; i < n; i++) this.put(p, (r() - 0.5) * 9, r() * 7, (r() - 0.5) * 7 + 2, 9, t, 0.5 + r() * 0.8, 0.075, 2.2, this.hues[r() < 0.7 ? 0 : 1], 2, 0.03); }
  /** Раз на кадр: у відеокарту йдуть тільки нові іскри, а не весь буфер */
  flush() {
    if (!this.fresh) return; const n = Math.min(this.fresh, this.max), from = (this.i - n + this.max) % this.max, parts: [number, number][] = from + n <= this.max ? [[from, n]] : [[from, this.max - from], [0, n - this.max + from]];
    for (const a of [this.o, this.v, this.d, this.c]) { for (const [s, k] of parts) a.addUpdateRange(s * a.itemSize, k * a.itemSize); a.needsUpdate = true; } this.fresh = 0;
  }
  private fresh = 0;
}
