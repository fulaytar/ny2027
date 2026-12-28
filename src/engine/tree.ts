import * as THREE from 'three';
import { bake } from './bake';
import { clamp, rng } from './util';

/** Одна гілка: вісь, бічні пагони й голки з трикутників; зверху на ній лежить сніг */
function branchGeometry(q: number, thick = 1) {
  const r = rng(3), pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color();
  const deep = new THREE.Color('#06231c'), tip = new THREE.Color('#1d5a40'), snow = new THREE.Color('#eaf1ff');
  const at = (t: number) => new THREE.Vector3(t, -0.17 * t * t + 0.05 * t, 0), needle = new THREE.Vector3();
  const needles = (base: (t: number) => THREE.Vector3, dir: THREE.Vector3, n: number, len: number, k: number) => {
    for (let i = 0; i < n; i++) {
      const t = (i + r() * 0.8) / n, p = base(t), a = r() * Math.PI * 2, up = Math.sin(a), side = Math.cos(a);
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      needle.copy(dir).multiplyScalar(0.75).addScaledVector(perp, side * 0.8).add(new THREE.Vector3(0, up * 0.62, 0)).normalize().multiplyScalar(len * (0.7 + r() * 0.5));
      const w = new THREE.Vector3(needle.z, needle.x * 0.4, -needle.x).normalize().multiplyScalar(0.0062 * thick), e = p.clone().add(needle);
      pos.push(p.x - w.x, p.y - w.y, p.z - w.z, p.x + w.x, p.y + w.y, p.z + w.z, e.x, e.y, e.z);
      const nn = new THREE.Vector3(needle.x * 0.6, Math.abs(needle.y) + 0.045, needle.z).normalize();
      const s = up > 0.35 && r() < 0.62 ? 0.55 + r() * 0.45 : 0;
      for (let j = 0; j < 3; j++) { nor.push(nn.x, nn.y, nn.z); c.copy(deep).lerp(tip, (j === 2 ? 0.95 : 0.25) * (0.5 + k * 0.5)).lerp(snow, s * (j === 2 ? 0.95 : 0.6)); col.push(c.r, c.g, c.b); }
    }
  };
  needles(at, new THREE.Vector3(1, -0.1, 0), Math.round(84 * q), 0.12, 1);
  for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) {
    const t0 = 0.16 + i * 0.092, L = 0.36 * (1 - t0 * 0.72), o = at(t0), dir = new THREE.Vector3(0.72, -0.1, sd * 0.7).normalize();
    needles((t) => o.clone().addScaledVector(dir, t * L).add(new THREE.Vector3(0, -0.05 * t * t, 0)), dir, Math.round(40 * q), 0.085, t0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function createTree(env: THREE.Texture, time: { value: number }, q: number, px: { value: number }, lite = false) {
  const H = 12.5, R = 4.3, group = new THREE.Group(), r = rng(11);
  const needleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const levels = 27, list: THREE.Matrix4[] = [], m = new THREE.Matrix4(), rad = (t: number) => R * Math.pow(1 - t, 0.86) + 0.16;
  for (let l = 0; l < levels; l++) {
    const t = l / levels, n = Math.round(17 - 11 * t), y = 0.95 + t * (H - 1.5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + l * 2.4 + (r() - 0.5) * 0.28, s = rad(t) * (0.84 + r() * 0.26);
      const e = new THREE.Euler((r() - 0.5) * 0.5, -a, THREE.MathUtils.lerp(-0.2, 0.62, Math.pow(t, 1.5)) + (r() - 0.5) * 0.12, 'YXZ');
      list.push(m.clone().compose(new THREE.Vector3(0, y + (r() - 0.5) * 0.22, 0), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s * 1.05, s)));
    }
  }
  const br = new THREE.InstancedMesh(branchGeometry(q, lite ? 1.35 : 1), needleMat, list.length); list.forEach((x, i) => br.setMatrixAt(i, x)); br.frustumCulled = false; if (lite) br.layers.set(1); group.add(br);
  const core = new THREE.Mesh(new THREE.ConeGeometry(R * 0.6, H - 1.4, 14), new THREE.MeshBasicMaterial({ color: lite ? '#06140f' : '#030b0a' })); core.position.y = 0.9 + (H - 1.4) / 2; group.add(core);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 1.6, 10), new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 1 })); trunk.position.y = 0.6; group.add(trunk);

  // гірлянда спіраллю
  const N = 300, bp: number[] = [], bs: number[] = [], bc: number[] = [];
  for (let i = 0; i < N; i++) {
    const t = Math.pow(i / N, 1.12) * 0.96, a = i * 0.36, R2 = rad(t) * 0.96 + 0.05;
    bp.push(Math.cos(a) * R2, 0.85 + t * (H - 1.35) - R2 * 0.13, Math.sin(a) * R2); bs.push(r(), 0.75 + r() * 0.5); bc.push(i % 5);
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('s', new THREE.Float32BufferAttribute(bs, 2)); bg.setAttribute('k', new THREE.Float32BufferAttribute(bc, 1));
  const uOn = { value: 1 }, uPal = { value: Array.from({ length: 5 }, () => new THREE.Color()) };
  const bulbs = new THREE.Points(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uPx: px, uOn, uPal },
    vertexShader: `attribute vec2 s;attribute float k;uniform vec3 uPal[5];uniform float uTime,uPx,uOn;varying vec3 c;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
      float tw=.62+.38*sin(uTime*1.7+s.x*6.283);float on=smoothstep(0.,.12,uOn*1.12-position.y/${H.toFixed(1)});c=uPal[int(k+.5)]*tw*s.y*on;gl_PointSize=.62*min(1.,length(modelMatrix[0].xyz)*1.06)*uPx*projectionMatrix[1][1]*420./-m.z;}`,
    fragmentShader: `varying vec3 c;void main(){float k=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(c*(k*k*k*.55+pow(k,14.)*9.)+vec3(1.,.9,.75)*pow(k,26.)*4.*c.r,1.);}` }));
  bulbs.frustumCulled = false; group.add(bulbs);

  // скляні кулі
  const balls: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>[] = [], cols = [0, 1, 2, 3, 4], sph = new THREE.SphereGeometry(1, lite ? 14 : 20, lite ? 10 : 14);
  cols.forEach((k) => {
    const im = new THREE.InstancedMesh(sph, new THREE.MeshPhysicalMaterial({ metalness: 0.9, roughness: 0.14, envMap: env, envMapIntensity: 1.2, clearcoat: lite ? 0 : 1 }), 17);
    for (let i = 0; i < 17; i++) { const t = clamp(((i * 5 + k) / 85) * 0.93), a = (i * 5 + k) * 2.399, R2 = rad(t) * 0.99, s = 0.13 + r() * 0.09 * (1.2 - t); im.setMatrixAt(i, m.makeScale(s, s, s).setPosition(Math.cos(a) * R2, 0.75 + t * (H - 1.7) - R2 * 0.17, Math.sin(a) * R2)); }
    im.frustumCulled = false; group.add(im); balls.push(im);
  });

  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, d = i % 2 ? 0.3 : 0.74; if (i) st.lineTo(Math.cos(a) * d, Math.sin(a) * d); else st.moveTo(Math.cos(a) * d, Math.sin(a) * d); } st.closePath();
  const sg = new THREE.ExtrudeGeometry(st, { depth: 0.06, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.13, bevelSegments: 1 }); sg.center();
  const star = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#ffcf6a', metalness: 1, roughness: 0.22, envMap: env, emissive: '#ff9a1e', emissiveIntensity: 0.9, flatShading: true })); star.position.y = H + 0.25; group.add(star);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(1.1, 0.6, 0.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(6.4); halo.position.copy(star.position); group.add(halo);

  // подарунки під ялинкою
  const wraps = [['#8c1024', '#ffc64f'], ['#e9eefb', '#b3132b'], ['#123a63', '#e8f1ff'], ['#d99a24', '#5c0d1b'], ['#145244', '#ffd98a'], ['#5b2a86', '#ffe0a0']];
  wraps.forEach(([a, b], i) => {
    const g = new THREE.Group(), w = 0.75 + r() * 0.5, h = 0.55 + r() * 0.55, d = 0.75 + r() * 0.4;
    const rib = new THREE.MeshPhysicalMaterial({ color: b, roughness: 0.3, metalness: 0.5, envMap: env });
    const bx = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshPhysicalMaterial({ color: a, roughness: 0.42, clearcoat: 0.5, envMap: env, envMapIntensity: 0.6 })); bx.position.y = h / 2;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 1.02, 0.13), rib), r2 = new THREE.Mesh(new THREE.BoxGeometry(0.13, h * 1.02, d * 1.02), rib); r1.position.y = r2.position.y = h / 2; g.add(bx, r1, r2);
    for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.042, 8, 20), rib); o.position.set(s * 0.14, h + 0.1, 0); o.rotation.set(0.5, 0, s * 0.7); o.scale.y = 0.7; g.add(o); }
    const an = -0.35 + i * 0.62, dist = 3 + (i % 2) * 1.1; g.position.set(Math.sin(an - 1.2) * dist, 0, Math.cos(an - 1.2) * dist); g.rotation.y = r() * 2; bake(g); group.add(g);
  });
  return { group, star, halo, on: uOn, H, pal: uPal.value, balls, needleMat };
}

let glowT: THREE.Texture | null = null;
export function glowTexture() {
  if (glowT) return glowT;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,.5)'); g.addColorStop(0.4, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return (glowT = new THREE.CanvasTexture(c));
}
