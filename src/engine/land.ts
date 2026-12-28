import * as THREE from 'three';
import { bake } from './bake';
import { fbm, noise, ridge, rng, smooth } from './util';

/** Озеро — овал навколо цифр; далі береги, пагорби й гори */
export function heightAt(x: number, z: number): number {
  const e = Math.hypot(x / 27, (z - 2) / (z > 2 ? 40 : 19));
  const shore = smooth(0.86, 1.5, e);
  let h = -0.7 + shore * (1.25 + fbm(x * 0.09, z * 0.09, 4) * 2.1);
  h += fbm(x * 0.8, z * 0.8, 2) * 0.12 * shore;
  h += smooth(1.5, 3.4, e) * fbm(x * 0.035 + 4, z * 0.035, 4) * 7;
  if (z < -34) {
    const k = smooth(-34, -120, z), far = smooth(-120, -230, z);
    const side = 0.75 + 0.5 * smooth(8, 90, Math.abs(x + 10));
    h += k * (ridge(x * 0.0105 + 2.3, z * 0.012 + 1.1, 7) * (24 + far * 44) + fbm(x * 0.11, z * 0.11, 3) * 3) * side;
  }
  return h;
}

export function snowMaterial(flash: { value: THREE.Color }, time: { value: number }, grid = { value: new THREE.Color(0, 0, 0) }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlash = flash; s.uniforms.uT = time; s.uniforms.uGrid = grid;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform vec3 uFlash,uGrid;uniform float uT;float hh(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}`)
      .replace('#include <opaque_fragment>', `
        vec2 g=floor(vW.xz*26.);float gl=hh(g);vec2 f=fract(vW.xz*26.)-.5;
        float tw=pow(max(0.,sin(gl*400.+cameraPosition.x*3.+uT*.7*(gl-.5))),22.);
        float near=smoothstep(46.,8.,distance(cameraPosition,vW));
        outgoingLight+=vec3(.8,.9,1.)*step(.965,gl)*tw*near*smoothstep(.32,.05,length(f))*1.6;
        {vec2 gg=abs(fract(vW.xz*.25)-.5);vec2 aa=fwidth(vW.xz*.25)*1.4;float ln=max(smoothstep(aa.x+.012,.0,.5-gg.x),smoothstep(aa.y+.012,.0,.5-gg.y));outgoingLight+=uGrid*ln*.55*exp(-distance(cameraPosition,vW)*.022);}
        outgoingLight+=uFlash*diffuseColor.rgb*max(0.,normal.y*.4+.6)*.55;
        #include <opaque_fragment>`);
  };
  return m;
}

export function createLand(mat: THREE.Material, detail: number) {
  const group = new THREE.Group();
  const snow = new THREE.Color('#dfe7fb'), rock = new THREE.Color('#1c2038'), c = new THREE.Color();
  const make = (w: number, d: number, cx: number, cz: number, sx: number, sz: number, sink = 0) => {
    const g = new THREE.PlaneGeometry(w, d, sx, sz); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
    const p = g.attributes.position as THREE.BufferAttribute; const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) - sink);
    g.computeVertexNormals(); const n = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const steep = 1 - n.getY(i), far = smooth(-45, -90, p.getZ(i));
      const k = smooth(0.5, 0.78, steep + (noise(p.getX(i) * 0.5, p.getZ(i) * 0.5) - 0.5) * 0.34) * far;
      c.copy(snow).lerp(rock, k * 0.9); col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, mat); group.add(m); return m;
  };
  make(170, 112, 0, 14, Math.round(170 * detail), Math.round(110 * detail));
  make(460, 210, 0, -147, Math.round(420 * detail), Math.round(200 * detail), 0.05).frustumCulled = false;
  return group;
}

/** Ліс на березі й далеке село з теплими вікнами */
export function createForest(count: number, flash: { value: THREE.Color }, time: { value: number }) {
  const group = new THREE.Group(), r = rng(21);
  const parts: number[] = [], col: number[] = [], nor: number[] = [];
  const dark = new THREE.Color('#0c1f1f'), white = new THREE.Color('#cfdcf5'), c = new THREE.Color();
  for (let l = 0; l < 6; l++) {
    const y0 = 0.1 + l * 0.15, y1 = y0 + 0.3, R = 0.3 * (1 - l / 6.6), S = 11;
    for (let i = 0; i < S; i++) {
      const a = (i / S) * 6.283 + l, b = ((i + 1) / S) * 6.283 + l, mid = (a + b) / 2;
      const jag = R * (0.86 + 0.28 * ((i * 7 + l * 3) % 5) / 5);
      const P = [[Math.cos(a) * R * 0.72, y0 + 0.05, Math.sin(a) * R * 0.72], [Math.cos(mid) * jag, y0 - 0.03, Math.sin(mid) * jag], [Math.cos(b) * R * 0.72, y0 + 0.05, Math.sin(b) * R * 0.72], [0, y1, 0]];
      for (const t of [[0, 3, 1], [1, 3, 2]]) for (const k of t) {
        parts.push(...P[k]); nor.push(Math.cos(mid) * 0.7, 0.7, Math.sin(mid) * 0.7);
        c.copy(dark).lerp(white, k === 1 ? 0.75 : k === 3 ? 0.12 : 0.4); col.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(parts, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = snowMaterial(flash, time); mat.side = THREE.DoubleSide;
  const im = new THREE.InstancedMesh(g, mat, count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  for (let tries = 0; n < count && tries < count * 40; tries++) {
    const x = (r() - 0.5) * 190, z = 6 - r() * 78, e = Math.hypot(x / 27, (z - 2) / 19);
    if (e < 1.42 || fbm(x * 0.07 + 9, z * 0.07, 3) < 0.42) continue;
    if (Math.abs(x) < 15 && z > -34) continue;
    const s = 3.2 + r() * 4.6;
    m.compose(new THREE.Vector3(x, heightAt(x, z) - 0.25, z), q.setFromAxisAngle(up, r() * 6.28), new THREE.Vector3(s * (0.85 + r() * 0.3), s, s * (0.85 + r() * 0.3))); im.setMatrixAt(n++, m);
  }
  im.count = n; im.frustumCulled = false; group.add(im);
  const village = new THREE.Group(); group.add(village);

  const wall = new THREE.MeshStandardMaterial({ color: '#2b2230', roughness: 1 }), roof = new THREE.MeshStandardMaterial({ color: '#dbe5fb', roughness: 0.9 });
  const win = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.75, 0.6) });
  const roofG = new THREE.CylinderGeometry(0.001, 0.92, 0.8, 4, 1); roofG.rotateY(Math.PI / 4);
  const glow: number[] = [];
  const spots: [number, number][] = [[-31, -21], [-35, -25], [-27.5, -26], [-39, -20], [-33, -30], [-24, -31], [33, -24], [38, -28], [29, -30], [42, -22], [35, -34], [-43, -27], [46, -31]];
  for (const [x, z] of spots) {
    const h = new THREE.Group(), s = 1.7 + r() * 0.8, y = heightAt(x, z) - 0.1;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.1), wall); b.position.y = 0.45;
    const t = new THREE.Mesh(roofG, roof); t.position.y = 1.28; t.scale.set(1.15, 1, 1); h.add(b, t);
    for (const wx of [-0.33, 0.33]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.3), win); w.position.set(wx, 0.45, 0.56); h.add(w); }
    h.scale.setScalar(s); h.position.set(x, y, z); h.rotation.y = -x * 0.012 + (r() - 0.5) * 0.5; village.add(h);
    glow.push(x, y + 0.8 * s, z + 1.2);
  }
  bake(village);
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glow, 3));
  village.add(new THREE.Points(gg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uPx: { value: 1 } },
    vertexShader: `uniform float uTime;varying float a;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(160.,projectionMatrix[1][1]*2600./-m.z);a=.85+.15*sin(uTime*3.+position.x);}`,
    fragmentShader: `varying float a;void main(){float k=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(vec3(1.,.55,.2)*k*k*k*.34*a,1.);}` })));
  return group;
}
