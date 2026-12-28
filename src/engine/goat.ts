import * as THREE from 'three';
import gsap from 'gsap';
import url from '../assets/goat.bin?url';
import size from '../config/goat.json';
import { bytes } from '../lib/file';
import { rng, smooth } from './util';

const PIVOT = new THREE.Vector3(0.7, 1.78, 0);
/** Наскільки точка належить голові: шия згинається плавно */
const headness = (x: number, y: number) => smooth(0.05, 1, ((x - 0.66) * 0.52 + (y - 1.72) * 0.85) / 0.78);

/** Вогняна коза — символ 2027. Тіло виліплене заздалегідь (goat.bin), грива й хвіст горять частинками */
export function createGoat(env: THREE.Texture, time: { value: number }, px: { value: number }, mobile: boolean) {
  const group = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); group.add(body); body.add(head); head.position.copy(PIVOT); group.visible = false;
  const u = { uYaw: { value: 0 }, uPitch: { value: 0 }, uTime: time };
  const coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMap: env, envMapIntensity: 0.22 });
  const BEND = `float hw=aHead;float cy=cos(uYaw*hw),sy=sin(uYaw*hw),cp=cos(uPitch*hw),sp=sin(uPitch*hw);mat3 hb=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(cp,sp,0.,-sp,cp,0.,0.,0.,1.);`;
  coat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHead;uniform float uYaw,uPitch,uTime;varying vec3 vP;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${BEND}objectNormal=hb*objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 pv=vec3(${PIVOT.x},${PIVOT.y},0.);float br=sin(uTime*2.1)*.012*smoothstep(.8,1.4,position.y)*(1.-hw);transformed+=normal*br;transformed=hb*(transformed-pv)+pv;vP=position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;varying vec3 vP;')
      .replace('#include <opaque_fragment>', `float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.6);float up=smoothstep(.9,2.3,vP.y);outgoingLight+=vec3(1.,.34,.07)*rim*(.12+.34*up)*(.85+.15*sin(uTime*5.+vP.x*4.));outgoingLight+=vec3(1.,.26,.03)*smoothstep(.10,.0,vP.y)*.34;\n#include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), coat); mesh.frustumCulled = false; body.add(mesh);
  // шерсть: кілька прозорих шарів, у кожному видно кінчики волосинок
  const LAYERS = mobile ? 10 : 18, furU = { uLen: { value: 1 } }, pelt = coat.clone(), fur = new THREE.Mesh(new THREE.InstancedBufferGeometry(), pelt); pelt.side = THREE.FrontSide; fur.frustumCulled = false; fur.renderOrder = 1; fur.layers.set(1); // у віддзеркаленні шерсть не потрібна
  pelt.onBeforeCompile = (s, rr) => {
    coat.onBeforeCompile(s, rr); Object.assign(s.uniforms, furU);
    s.vertexShader = s.vertexShader.replace('attribute float aHead;', 'attribute float aHead;attribute float aFur;attribute float aL;uniform float uLen;varying float vL;varying float vF;')
      .replace('transformed+=normal*br;', 'float fl=aFur*uLen;transformed+=normal*(br+fl*aL*(1.-.35*aL));transformed+=vec3(-.30,-.62,0.)*fl*aL*aL*(1.-abs(normal.y)*.45);transformed.x+=sin(uTime*1.6+position.y*4.+position.x*3.)*.05*fl*aL*aL;vL=aL;vF=aFur;');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vP;', 'varying vec3 vP;varying float vL;varying float vF;float fh(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(vF<.004)discard;vec3 fq=vP*vec3(84.,62.,84.);vec3 fi=floor(fq);float len=fh(fi),clump=fh(floor(vP*vec3(17.,11.,17.))+3.);vec3 fo=fract(fq)-.5-(vec3(fh(fi+7.),fh(fi+13.),fh(fi+19.))-.5)*.5;
        if(vL>.3+.7*len*(.72+.28*clump)||length(fo)>.62*(1.-vL*.62))discard;diffuseColor.rgb*=(.62+.62*vL)*(.86+.28*fh(fi+31.));`);
  };
  pelt.customProgramCacheKey = () => 'pelt'; body.add(fur);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = head) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z).sub(p === head ? PIVOT : new THREE.Vector3()); p.add(o); return o; };

  // роги: загнуті назад, з кільцями
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.08, roughness: 0.46, envMap: env, envMapIntensity: 0.7 });
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[1.06, 2.74, 0.085], [1.0, 3.0, 0.12], [0.82, 3.22, 0.185], [0.55, 3.27, 0.26], [0.36, 3.12, 0.33]].map(([x, y, z]) => new THREE.Vector3(x, y, z * s).sub(PIVOT))), g = new THREE.TubeGeometry(c, 90, 1, 14, false), p = g.attributes.position as THREE.BufferAttribute, q = new THREE.Vector3(), o = new THREE.Vector3(), hcol = new Float32Array(p.count * 3), hc = new THREE.Color(), horn2 = new THREE.Color('#c79a5e'), horn3 = new THREE.Color('#2b1a12');
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 15) / 90; c.getPointAt(t, o); q.fromBufferAttribute(p, i).sub(o); const ring = Math.pow(Math.abs(Math.sin(t * 46 + Math.sin(t * 19) * 0.8)), 2.2), w = (0.094 * Math.pow(1 - t, 0.68) + 0.006) * (1 + 0.15 * ring * (1 - t)); q.multiplyScalar(w); q.z *= 0.78; q.add(o); p.setXYZ(i, q.x, q.y, q.z); hc.set('#5b3a22').lerp(horn2, 0.25 + 0.6 * ring).lerp(horn3, smooth(0.55, 1, t)); hcol.set([hc.r, hc.g, hc.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(hcol, 3)); g.computeVertexNormals(); head.add(new THREE.Mesh(g, gold));
  }
  // очі: бурштинова райдужка з горизонтальною зіницею, як у справжніх кіз; повіки кліпають
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const ctx = cv.getContext('2d')!; ctx.fillStyle = '#1a0c06'; ctx.fillRect(0, 0, 512, 256);
  for (const cx of [128, 384]) { const g = ctx.createRadialGradient(cx, 128, 6, cx, 128, 74); g.addColorStop(0, '#ffcf6a'); g.addColorStop(0.55, '#d98a22'); g.addColorStop(0.9, '#7a3c0c'); g.addColorStop(1, '#1a0c06'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, 128, 74, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(90,40,8,.35)'; for (let a = 0; a < 44; a++) { ctx.beginPath(); ctx.moveTo(cx + Math.cos(a / 7) * 20, 128 + Math.sin(a / 7) * 20); ctx.lineTo(cx + Math.cos(a / 7) * 56, 128 + Math.sin(a / 7) * 56); ctx.stroke(); } ctx.fillStyle = '#0a0403'; ctx.beginPath(); ctx.roundRect(cx - 34, 116, 68, 24, 12); ctx.fill(); }
  const iris = new THREE.CanvasTexture(cv); iris.colorSpace = THREE.SRGBColorSpace; iris.anisotropy = 4;
  const ball = new THREE.MeshPhysicalMaterial({ map: iris, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env, envMapIntensity: 0.55 }), skin = new THREE.MeshStandardMaterial({ color: '#a87852', roughness: 0.85 }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), dark = new THREE.MeshStandardMaterial({ color: '#2a1412', roughness: 0.38, envMap: env, envMapIntensity: 0.4 });
  const lids: { o: THREE.Object3D; s: number }[] = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(1.265, 2.598, 0.143 * s).sub(PIVOT); e.rotation.y = 0.5 * s; e.scale.set(1.12, 1, 1); head.add(e); e.add(new THREE.Mesh(new THREE.SphereGeometry(0.066, 28, 20), ball));
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 6), white); w.position.set(-0.012, 0.024, 0.0605 * s); e.add(w);
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.0735, 26, 12, 0, 6.2832, 0, 1.12), skin), low = new THREE.Mesh(new THREE.SphereGeometry(0.0725, 26, 10, 0, 6.2832, 2.12, 1.02), skin); e.add(up, low); lids.push({ o: up, s });
  }
  const nose = add(new THREE.SphereGeometry(0.06, 20, 14), dark, 1.742, 2.232, 0); nose.scale.set(0.62, 0.6, 1.12);
  for (const s of [-1, 1]) head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[1.785, 2.16, 0.0], [1.765, 2.135, 0.04 * s], [1.69, 2.135, 0.086 * s], [1.58, 2.18, 0.108 * s]].map(([x, y, z]) => new THREE.Vector3(x, y, z).sub(PIVOT))), 16, 0.0065, 6), dark));
  // борідка: тонкі пасма
  { const r = rng(5), n = mobile ? 70 : 130, P: number[] = [], C: number[] = [], a = new THREE.Color('#efe0cc'), b = new THREE.Color('#c4541a'), c = new THREE.Color(); for (let i = 0; i < n; i++) { const x = 1.42 + r() * 0.15, z = (r() - 0.5) * 0.1, L = 0.26 + r() * 0.2, an = r() * 6.28, dx = (1.47 - x) * 0.5 - 0.05 + (r() - 0.5) * 0.05, dz = -z * 0.6 + (r() - 0.5) * 0.04, w = 0.009; let q = [x, 2.13, z]; for (let k = 0; k < 4; k++) { const t = (k + 1) / 4, e = [x + dx * t, 2.13 - L * t, z + dz * t], w0 = w * (1 - k / 4.4), w1 = w * (1 - t), cs = Math.cos(an), sn = Math.sin(an), v = (p: number[], d: number, tt: number) => { P.push(p[0] - PIVOT.x + cs * d, p[1] - PIVOT.y, p[2] + sn * d); c.copy(a).lerp(b, tt * tt).multiplyScalar(0.7 + 0.3 * tt); C.push(c.r, c.g, c.b); }; v(q, -w0, k / 4); v(q, w0, k / 4); v(e, w1, t); v(q, -w0, k / 4); v(e, w1, t); v(e, -w1, t); q = e; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); head.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }))); }
  // червона стрічка з дзвіночком
  const rib = add(new THREE.CylinderGeometry(1, 1.06, 0.085, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#a50f27', roughness: 0.55, envMap: env, envMapIntensity: 0.5, side: THREE.DoubleSide }), 0.765, 2.005, 0, body); rib.rotation.z = -0.5; rib.scale.set(0.298, 1, 0.252);
  const bell = add(new THREE.SphereGeometry(0.072, 20, 14), new THREE.MeshStandardMaterial({ color: '#e9b64a', metalness: 1, roughness: 0.26, envMap: env, envMapIntensity: 0.8 }), 1.045, 1.8, 0, body);

  // полум'я гриви й хвоста
  const n = mobile ? 340 : 620, r = rng(41), pos = new Float32Array(n * 3), d = new Float32Array(n * 4);
  const spine = new THREE.CatmullRomCurve3([[1.0, 2.8, 0], [0.8, 2.62, 0], [0.62, 2.3, 0], [0.42, 1.98, 0], [0.1, 1.86, 0], [-0.35, 1.88, 0], [-0.76, 1.9, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const tail = i % 4 === 0; if (tail) q.set(-1.04 - r() * 0.1, 1.84 + r() * 0.12, 0); else spine.getPoint(Math.pow(r(), 1.35), q); q.z += (r() - 0.5) * 0.11; pos.set([q.x, q.y, q.z], i * 3); d.set([r(), r(), tail ? 1.35 : 1.15 - smooth(0.5, -0.8, q.x) * 0.55, tail ? 0 : headness(q.x, q.y)], i * 4); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('d', new THREE.BufferAttribute(d, 4));
  const uK = { value: 1 }, fire = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...u, uPx: px, uK },
    vertexShader: `attribute vec4 d;uniform float uYaw,uPitch,uTime,uPx,uK;varying float l;varying float s;void main(){float aHead=d.w;${BEND}vec3 pv=vec3(${PIVOT.x},${PIVOT.y},0.);vec3 p=hb*(position-pv)+pv;
      l=fract(uTime*(.75+d.x*.6)+d.y);s=d.x;float h=d.z;p.y+=l*(.48+.42*d.x)*h;p.x-=l*l*.5*h+.03;p.x+=sin(uTime*7.+d.y*30.+l*5.)*.045*l;p.z+=cos(uTime*6.+d.x*30.+l*4.)*.05*l;
      vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float sc=length(modelMatrix[0].xyz);gl_PointSize=(.25*h*(1.-l*.72)*smoothstep(0.,.12,l)+.015)*sc*uK*uPx*projectionMatrix[1][1]*420./-m.z;}`,
    fragmentShader: `varying float l;varying float s;void main(){float k=max(0.,1.-length(gl_PointCoord-.5)*2.);vec3 c=mix(vec3(1.,.62,.16),vec3(1.,.2,.03),smoothstep(.05,.55,l));c=mix(c,vec3(.62,.04,.02),smoothstep(.5,1.,l));gl_FragColor=vec4(c*k*k*(1.-l)*.40,1.);}` })); fire.frustumCulled = false; body.add(fire);
  const light = new THREE.PointLight('#ffa45c', 0, 12, 1.6); light.position.set(1.9, 2.9, 1.7); group.add(light);

  const look = new THREE.Vector2(); let blink = 2, busy: gsap.core.Timeline | null = null;
  return {
    group, mesh, k: { v: 0 }, quality: 2,
    async load() {
      const b = await bytes(url), n = size.v, p = new Int16Array(b, 0, n * 3), m = new Int8Array(b, n * 6, n * 3), ix = new Uint16Array(b.slice(n * 9)), P = new Float32Array(n * 3), C = new Float32Array(n * 3), H = new Float32Array(n), c = new THREE.Color();
      const F = new Float32Array(n), cream = new THREE.Color('#f1e4d0'), tan = new THREE.Color('#c9772f'), rust = new THREE.Color('#8f3b14'), coal = new THREE.Color('#1d100d'), pink = new THREE.Color('#c98a78'), gauss = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
      for (let i = 0; i < n; i++) {
        const x = (p[i * 3] / 32767) * 3.5, y = (p[i * 3 + 1] / 32767) * 3.5, z = (p[i * 3 + 2] / 32767) * 3.5, az = Math.abs(z), h = headness(x, y), wob = Math.sin(x * 7 + Math.sin(z * 9) * 1.4) * 0.06 + Math.sin(y * 13 + x * 5) * 0.03; P.set([x, y, z], i * 3); H[i] = h;
        // спина руда, живіт світлий, ноги й смужки від очей до носа темні
        c.copy(cream).lerp(tan, smooth(1.22, 1.74, y + wob) * (1 - h * 0.75) * 0.9).lerp(rust, smooth(1.72, 1.92, y + wob * 0.5) * (1 - h) * gauss(z, 0.2) * 0.8).lerp(rust, smooth(-0.55, -1, x + wob) * smooth(1, 1.6, y) * 0.45).lerp(tan, h * smooth(1.05, 0.8, x + wob) * 0.8);
        const face = Math.abs((y - 2.6) * 0.81 + (x - 1.27) * 0.585); if (h > 0.8 && x > 1.12) c.lerp(rust, gauss(face, 0.055) * smooth(0.05, 0.1, az) * smooth(1.75, 1.6, x) * 0.85); if (y < 1) c.lerp(rust, smooth(0.95, 0.6, y + wob) * 0.7).lerp(coal, smooth(0.5, 0.22, y + wob)); const ear = az > 0.24 && y > 2.4 && x < 1.2; if (ear) c.lerp(m[i * 3] > 10 ? pink : tan, 0.65); c.lerp(coal, smooth(1.66, 1.76, x) * 0.55); C.set([c.r, c.g, c.b], i * 3);
        let f = 0.075 + 0.07 * smooth(1.5, 1.1, y) * smooth(0.85, 1.05, y) + 0.075 * gauss(x - 0.78, 0.3) * gauss(y - 1.7, 0.42) + 0.03 * smooth(1.7, 1.95, y) * (1 - h); f *= 1 - 0.72 * h; f *= 1 - 0.8 * smooth(1.3, 1.62, x); if (y < 1) f *= 0.3 + 0.7 * smooth(0.62, 1, y); if (ear) f *= 0.45; f *= smooth(0.1, 0.2, y); f *= 1 - gauss(x - 1.27, 0.09) * gauss(y - 2.6, 0.085) * smooth(0.08, 0.13, az); F[i] = f;
      }
      const g = mesh.geometry; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aHead', new THREE.BufferAttribute(H, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere();
      // порядок шарів такий, щоб і частина з них рівномірно вкривала всю довжину волосини
      const f = fur.geometry, step = new THREE.InstancedBufferAttribute(Float32Array.from({ length: LAYERS }, (_, i) => ((i * 0.618034) % 1) * (1 - 1 / LAYERS) + 1 / LAYERS), 1); for (const k of ['position', 'normal', 'color', 'aHead']) f.setAttribute(k, g.getAttribute(k)); f.setAttribute('aFur', new THREE.BufferAttribute(F, 1)); f.setAttribute('aL', step); f.setIndex(g.getIndex()); f.instanceCount = LAYERS;
    },
    /** Стрибок із поворотом голови */
    hop(high = 1) { if (busy?.isActive()) return; busy = gsap.timeline().to(body.scale, { y: 0.86, x: 1.05, z: 1.05, duration: 0.13 }).to(body.scale, { y: 1.07, x: 0.97, z: 0.97, duration: 0.16 }).to(body.position, { y: 0.95 * high, duration: 0.3, ease: 'power2.out' }, 0.13).to(body.rotation, { z: 0.22, duration: 0.26 }, 0.13).to(body.rotation, { z: -0.1, duration: 0.22 }).to(body.position, { y: 0, duration: 0.27, ease: 'power2.in' }, 0.45).to(body.scale, { y: 0.88, x: 1.05, z: 1.05, duration: 0.09 }, 0.72).to(body.rotation, { z: 0, duration: 0.2 }, 0.72).to(body.scale, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'elastic.out(1.1,.45)' }, 0.81); },
    still() { busy?.kill(); body.position.y = 0; body.rotation.z = 0; body.scale.setScalar(1); },
    step(dt: number, t: number, lx: number, ly: number, calm: boolean) {
      if (!group.visible) return; const wx = calm ? 0 : Math.sin(t * 0.37) * 0.22 + Math.sin(t * 0.83) * 0.08, wy = calm ? 0 : Math.sin(t * 0.51) * 0.07; look.lerp(new THREE.Vector2(lx * 0.5 + wx, ly * 0.28 + wy), 1 - Math.exp(-dt * 4));
      u.uYaw.value = -look.x + 0.12; u.uPitch.value = -look.y; head.rotation.set(0, u.uYaw.value, u.uPitch.value, 'YXZ'); blink -= dt; if (blink < -0.13) blink = 1.8 + Math.random() * 3.6; const shut = blink < 0 ? Math.sin((-blink / 0.13) * Math.PI) : 0; for (const l of lids) l.o.rotation.x = l.s * (0.12 + shut * 1.2);
      fur.visible = group.scale.x > 1.1 || !mobile; fur.geometry.instanceCount = group.scale.x > 1.1 ? Math.round(LAYERS * [0.5, 0.75, 1][this.quality]) : 6; 
      bell.position.y = 1.8 + body.position.y * 0.12; light.intensity = 11 * this.k.v * group.scale.x * (calm ? 1 : 0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.3));
    },
  };
}
