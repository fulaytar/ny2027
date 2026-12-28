import * as THREE from 'three';
import gsap from 'gsap';
import url from '../assets/goat.bin?url';
import size from '../config/goat.json';
import { bytes } from '../lib/file';
import { rng, smooth } from './util';

const PIVOT = new THREE.Vector3(0.74, 1.78, 0);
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
      .replace('#include <opaque_fragment>', `float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),2.6);float up=smoothstep(.9,2.3,vP.y);outgoingLight+=vec3(1.,.36,.07)*rim*(.35+.75*up)*(.85+.15*sin(uTime*5.+vP.x*4.));outgoingLight+=vec3(1.,.28,.03)*smoothstep(.16,.0,vP.y)*.8;\n#include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), coat); mesh.frustumCulled = false; body.add(mesh);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = head) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z).sub(p === head ? PIVOT : new THREE.Vector3()); p.add(o); return o; };

  // роги: загнуті назад, з кільцями
  const gold = new THREE.MeshStandardMaterial({ color: '#ffb84a', metalness: 0.85, roughness: 0.3, envMap: env, emissive: '#7a2c00', emissiveIntensity: 0.5 });
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[1.1, 2.8, 0.12], [1.02, 3.08, 0.17], [0.8, 3.28, 0.25], [0.52, 3.27, 0.34], [0.36, 3.08, 0.42]].map(([x, y, z]) => new THREE.Vector3(x, y, z * s).sub(PIVOT))), g = new THREE.TubeGeometry(c, 90, 1, 14, false), p = g.attributes.position as THREE.BufferAttribute, q = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 15) / 90; c.getPointAt(t, o); q.fromBufferAttribute(p, i).sub(o); const r = (0.112 * Math.pow(1 - t, 0.72) + 0.006) * (1 + 0.13 * Math.pow(Math.abs(Math.sin(t * 34)), 3) * (1 - t)); q.multiplyScalar(r).add(o); p.setXYZ(i, q.x, q.y, q.z); }
    g.computeVertexNormals(); head.add(new THREE.Mesh(g, gold));
  }
  const black = new THREE.MeshPhysicalMaterial({ color: '#0c0508', roughness: 0.08, clearcoat: 1, envMap: env, envMapIntensity: 0.9 }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), dark = new THREE.MeshStandardMaterial({ color: '#4a1c18', roughness: 0.5 });
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(0.088, 24, 18), black, 1.345, 2.6, 0.222 * s); e.scale.set(0.9, 1.12, 0.8); eyes.push(e); for (const [r, x, y, z] of [[0.026, 0.055, 0.045, 0.045], [0.013, 0.03, -0.04, 0.066]]) { const w = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), white); w.position.set(x, y, z * s); e.add(w); } }
  const nose = add(new THREE.SphereGeometry(0.075, 18, 12), dark, 1.815, 2.285, 0); nose.scale.set(0.7, 0.62, 1.15);
  for (const s of [-1, 1]) head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[1.835, 2.2, 0.0], [1.815, 2.155, 0.05 * s], [1.745, 2.15, 0.112 * s], [1.67, 2.2, 0.15 * s]].map(([x, y, z]) => new THREE.Vector3(x, y, z).sub(PIVOT))), 16, 0.011, 6), dark));
  // борідка
  const beard = new THREE.LatheGeometry([[0, -0.46], [0.03, -0.4], [0.075, -0.24], [0.105, -0.08], [0.085, 0.04], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 14), bc = new Float32Array(beard.attributes.position.count * 3), cc = new THREE.Color();
  for (let i = 0; i < bc.length / 3; i++) { cc.set('#fff0dc').lerp(new THREE.Color('#ff7a1c'), smooth(0.02, -0.42, beard.attributes.position.getY(i))); bc.set([cc.r, cc.g, cc.b], i * 3); } beard.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const bd = add(beard, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#5a1a00', emissiveIntensity: 0.35 }), 1.6, 2.11, 0); bd.rotation.z = -0.12;
  // червона стрічка з дзвіночком
  const rib = add(new THREE.TorusGeometry(0.315, 0.05, 12, 40), new THREE.MeshStandardMaterial({ color: '#c4132f', roughness: 0.4, envMap: env }), 0.84, 1.98, 0, body); rib.rotation.set(Math.PI / 2, -0.5, 0, 'YXZ'); rib.rotation.set(1.571, 0.52, 0); rib.scale.set(1.02, 0.94, 1.3);
  const bell = add(new THREE.SphereGeometry(0.105, 20, 14), new THREE.MeshStandardMaterial({ color: '#ffd05a', metalness: 1, roughness: 0.18, envMap: env }), 1.17, 1.76, 0, body);

  // полум'я гриви й хвоста
  const n = mobile ? 340 : 620, r = rng(41), pos = new Float32Array(n * 3), d = new Float32Array(n * 4);
  const spine = new THREE.CatmullRomCurve3([[1.16, 2.86, 0], [0.86, 2.72, 0], [0.62, 2.3, 0], [0.42, 2.02, 0], [0.1, 1.95, 0], [-0.35, 1.97, 0], [-0.8, 1.95, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const tail = i % 4 === 0; if (tail) q.set(-1.08 - r() * 0.14, 1.9 + r() * 0.16, 0); else spine.getPoint(Math.pow(r(), 1.35), q); q.z += (r() - 0.5) * 0.17; pos.set([q.x, q.y, q.z], i * 3); d.set([r(), r(), tail ? 1.35 : 1.15 - smooth(0.5, -0.8, q.x) * 0.55, tail ? 0 : headness(q.x, q.y)], i * 4); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('d', new THREE.BufferAttribute(d, 4));
  const uK = { value: 1 }, fire = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...u, uPx: px, uK },
    vertexShader: `attribute vec4 d;uniform float uYaw,uPitch,uTime,uPx,uK;varying float l;varying float s;void main(){float aHead=d.w;${BEND}vec3 pv=vec3(${PIVOT.x},${PIVOT.y},0.);vec3 p=hb*(position-pv)+pv;
      l=fract(uTime*(.75+d.x*.6)+d.y);s=d.x;float h=d.z;p.y+=l*(.48+.42*d.x)*h;p.x-=l*l*.5*h+.03;p.x+=sin(uTime*7.+d.y*30.+l*5.)*.045*l;p.z+=cos(uTime*6.+d.x*30.+l*4.)*.05*l;
      vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float sc=length(modelMatrix[0].xyz);gl_PointSize=(.36*h*(1.-l*.72)*smoothstep(0.,.12,l)+.015)*sc*uK*uPx*projectionMatrix[1][1]*420./-m.z;}`,
    fragmentShader: `varying float l;varying float s;void main(){float k=max(0.,1.-length(gl_PointCoord-.5)*2.);vec3 c=mix(vec3(1.,.62,.16),vec3(1.,.2,.03),smoothstep(.05,.55,l));c=mix(c,vec3(.7,.05,.03),smoothstep(.5,1.,l));gl_FragColor=vec4(c*k*k*(1.-l)*.72,1.);}` })); fire.frustumCulled = false; body.add(fire);
  const light = new THREE.PointLight('#ff7a22', 0, 11, 1.7); light.position.set(0.2, 2.5, 0.9); group.add(light);

  const look = new THREE.Vector2(); let blink = 2, busy: gsap.core.Timeline | null = null;
  return {
    group, mesh, k: { v: 0 },
    async load() {
      const b = await bytes(url), n = size.v, p = new Int16Array(b, 0, n * 3), m = new Int8Array(b, n * 6, n * 3), ix = new Uint16Array(b.slice(n * 9)), P = new Float32Array(n * 3), C = new Float32Array(n * 3), H = new Float32Array(n), c = new THREE.Color();
      const cream = new THREE.Color('#fff1de'), flame = new THREE.Color('#ff7d1f'), ember = new THREE.Color('#d8390f'), coal = new THREE.Color('#2a0d0b'), pink = new THREE.Color('#f7a58c');
      for (let i = 0; i < n; i++) {
        const x = (p[i * 3] / 32767) * 3.5, y = (p[i * 3 + 1] / 32767) * 3.5, z = (p[i * 3 + 2] / 32767) * 3.5, h = headness(x, y), wob = Math.sin(x * 9 + Math.sin(z * 11)) * 0.07; P.set([x, y, z], i * 3); H[i] = h;
        c.copy(cream).lerp(flame, smooth(1.12, 1.86, y + wob - Math.abs(z) * 0.35) * (1 - h) * 0.95); c.lerp(ember, smooth(-0.35, -1.1, x + wob) * smooth(1.1, 1.7, y) * 0.7); c.lerp(flame, h * smooth(1.12, 0.86, x + wob * 0.6) * 0.8); c.lerp(coal, smooth(0.62, 0.3, y + wob * 0.6)); if (y > 2.4 && Math.abs(z) > 0.36 && m[i * 3] > 20) c.lerp(pink, 0.75); c.lerp(pink, smooth(1.62, 1.8, x) * 0.45); C.set([c.r, c.g, c.b], i * 3);
      }
      const g = mesh.geometry; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aHead', new THREE.BufferAttribute(H, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere();
    },
    /** Стрибок із поворотом голови */
    hop(high = 1) { if (busy?.isActive()) return; busy = gsap.timeline().to(body.scale, { y: 0.86, x: 1.05, z: 1.05, duration: 0.13 }).to(body.scale, { y: 1.07, x: 0.97, z: 0.97, duration: 0.16 }).to(body.position, { y: 0.95 * high, duration: 0.3, ease: 'power2.out' }, 0.13).to(body.rotation, { z: 0.22, duration: 0.26 }, 0.13).to(body.rotation, { z: -0.1, duration: 0.22 }).to(body.position, { y: 0, duration: 0.27, ease: 'power2.in' }, 0.45).to(body.scale, { y: 0.88, x: 1.05, z: 1.05, duration: 0.09 }, 0.72).to(body.rotation, { z: 0, duration: 0.2 }, 0.72).to(body.scale, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'elastic.out(1.1,.45)' }, 0.81); },
    still() { busy?.kill(); body.position.y = 0; body.rotation.z = 0; body.scale.setScalar(1); },
    step(dt: number, t: number, lx: number, ly: number, calm: boolean) {
      if (!group.visible) return; const wx = calm ? 0 : Math.sin(t * 0.37) * 0.22 + Math.sin(t * 0.83) * 0.08, wy = calm ? 0 : Math.sin(t * 0.51) * 0.07; look.lerp(new THREE.Vector2(lx * 0.5 + wx, ly * 0.28 + wy), 1 - Math.exp(-dt * 4));
      u.uYaw.value = -look.x + 0.12; u.uPitch.value = -look.y; head.rotation.set(0, u.uYaw.value, u.uPitch.value, 'YXZ'); blink -= dt; if (blink < -0.13) blink = 1.8 + Math.random() * 3.6; const lid = blink < 0 ? 0.1 : 1.12; for (const e of eyes) e.scale.y = lid;
      bell.position.y = 1.76 + body.position.y * 0.12; light.intensity = 13 * this.k.v * group.scale.x * (calm ? 1 : 0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.3));
    },
  };
}
