import * as THREE from 'three';
import { rng } from './util';

/** Снігова куля: усередині хатинка й ялинки, сніжинки мають вагу й справді кружляють від струсу */
export function createGlobe(env: THREE.Texture, count: number, px: { value: number }) {
  const group = new THREE.Group(), ball = new THREE.Group(), R = 2.7, r = rng(8); group.add(ball); ball.position.y = 3.55;
  const wood = new THREE.MeshPhysicalMaterial({ color: '#4a1d12', roughness: 0.35, clearcoat: 0.9, envMap: env, envMapIntensity: 0.5 }), gold = new THREE.MeshStandardMaterial({ color: '#ffbf4a', metalness: 1, roughness: 0.22, envMap: env });
  const prof = [[0, 0], [2.35, 0], [2.4, 0.12], [2.25, 0.3], [2.1, 0.42], [1.98, 0.75], [1.9, 1.05], [1.98, 1.2], [1.86, 1.34], [0, 1.34]].map(([x, y]) => new THREE.Vector2(x, y));
  const base = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), wood); group.add(base);
  for (const [y, q, w] of [[0.36, 2.17, 0.045], [1.24, 1.96, 0.055]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(q, w, 10, 80), gold); t.rotation.x = Math.PI / 2; t.position.y = y; group.add(t); }
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(R, 56, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `varying vec3 n;varying vec3 v;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 n;varying vec3 v;void main(){float f=1.-max(dot(n,v),0.);vec3 r=reflect(-v,n);float w1=smoothstep(.10,.06,abs(r.x+.45))*smoothstep(.2,.3,r.y)*smoothstep(.86,.7,r.y);float w2=smoothstep(.05,.02,abs(r.x-.62))*smoothstep(-.1,.1,r.y)*smoothstep(.7,.5,r.y);
      vec3 c=vec3(.55,.75,1.)*(pow(f,3.2)*1.1+.015)+vec3(1.)*w1*.75+vec3(1.,.8,.5)*w2*.5;gl_FragColor=vec4(c,clamp(pow(f,2.6)*.75+w1*.5+w2*.3+.03,0.,1.));}` })));
  const snow = new THREE.MeshStandardMaterial({ color: '#e6eefc', roughness: 0.95 }), floor = -1.35;
  const mound = new THREE.Mesh(new THREE.SphereGeometry(R * 0.965, 48, 16, 0, 6.2832, Math.PI * 0.665, Math.PI * 0.335), snow); ball.add(mound);
  const top = new THREE.Mesh(new THREE.CircleGeometry(2.24, 48, 0), snow); const tp = top.geometry; tp.rotateX(-Math.PI / 2); top.position.y = floor + 0.04; ball.add(top);
  const hill = new THREE.Mesh(new THREE.SphereGeometry(2.6, 40, 12, 0, 6.2832, 0, 0.75), snow); hill.scale.y = 0.42; hill.position.y = floor - 0.72; ball.add(hill);
  // хатинка
  const h = new THREE.Group(); h.position.set(0.32, floor + 0.3, 0.1); h.rotation.y = -0.38; ball.add(h);
  const log = new THREE.MeshStandardMaterial({ color: '#7a3b20', roughness: 0.9 }), win = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.35, 0.42) }), dark = new THREE.MeshStandardMaterial({ color: '#3b1a10', roughness: 0.9 });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = h) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  for (let i = 0; i < 6; i++) add(new THREE.CapsuleGeometry(0.075, 1.12, 4, 10).rotateZ(Math.PI / 2), log, 0, 0.07 + i * 0.13, 0.44); add(new THREE.BoxGeometry(1.2, 0.8, 0.84), log, 0, 0.38, 0);
  const gab = new THREE.Shape([new THREE.Vector2(-0.6, 0), new THREE.Vector2(0.6, 0), new THREE.Vector2(0, 0.62)]); add(new THREE.ExtrudeGeometry(gab, { depth: 0.8, bevelEnabled: false }).translate(0, 0, -0.4), log, 0, 0.76, 0);
  for (const s of [-1, 1]) { const f = add(new THREE.BoxGeometry(1.05, 0.13, 1.16), snow, s * 0.36, 1.13, 0); f.rotation.z = -s * 0.8; }
  add(new THREE.BoxGeometry(0.17, 0.5, 0.17), dark, 0.36, 1.35, -0.12); add(new THREE.BoxGeometry(0.22, 0.07, 0.22), snow, 0.36, 1.62, -0.12); add(new THREE.PlaneGeometry(0.24, 0.26), win, -0.33, 0.46, 0.53); add(new THREE.PlaneGeometry(0.24, 0.26), win, 0.36, 0.46, 0.53); add(new THREE.PlaneGeometry(0.24, 0.5), dark, 0.02, 0.27, 0.53); add(new THREE.CircleGeometry(0.1, 20), win, 0, 0.98, 0.415);
  const glow = new THREE.PointLight('#ff9d45', 5, 4.5, 1.6); glow.position.set(0.05, 0.4, 1.0); h.add(glow);
  // ялинки
  const fir = new THREE.MeshStandardMaterial({ color: '#1f5a44', roughness: 0.85, flatShading: true });
  for (const [x, z, s] of [[-1.05, 0.2, 1.25], [-1.55, -0.45, 0.95], [-0.62, -0.75, 1.5], [1.42, -0.42, 1.12], [1.5, 0.55, 0.62], [-1.4, 0.85, 0.6]]) {
    const t = new THREE.Group(); t.position.set(x, floor + 0.26, z); t.scale.setScalar(s); ball.add(t);
    for (let i = 0; i < 4; i++) { const q = 0.42 - i * 0.092, y = 0.26 + i * 0.26; add(new THREE.ConeGeometry(q, 0.46, 9), fir, 0, y, 0, t).rotation.y = i; add(new THREE.ConeGeometry(q * 0.74, 0.27, 9), snow, 0, y + 0.1, 0, t).rotation.y = i; }
  }
  // сніжинки всередині
  const p = new Float32Array(count * 3), v = new Float32Array(count * 3), ground = (x: number, z: number) => floor + 0.36 - (x * x + z * z) * 0.055;
  for (let i = 0; i < count; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 2.1; p.set([Math.cos(a) * q, ground(Math.cos(a) * q, Math.sin(a) * q), Math.sin(a) * q], i * 3); }
  const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', at);
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: px }, vertexShader: `uniform float uPx;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=.085*uPx*projectionMatrix[1][1]*420./-m.z;}`, fragmentShader: `void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,1.,1.,smoothstep(1.,.3,r)*.95);}` })); pts.frustumCulled = false; ball.add(pts);

  const off = new THREE.Vector2(), vel = new THREE.Vector2(); let stir = 0, held = false; group.visible = false;
  return {
    group,
    /** Струс: сила 0–1 */
    shake(k: number) { vel.x += (Math.random() < 0.5 ? -1 : 1) * 16 * k; vel.y += 7 * k; stir = Math.min(1.6, stir + k * 1.2); for (let i = 0; i < count; i++) if (Math.random() < 0.85 * k + 0.15) { v[i * 3] += (Math.random() - 0.5) * 9 * k; v[i * 3 + 1] += Math.random() * 8.5 * k; v[i * 3 + 2] += (Math.random() - 0.5) * 9 * k; } },
    drag(dx: number, dy: number) { held = true; off.x = THREE.MathUtils.clamp(off.x + dx, -2, 2); off.y = THREE.MathUtils.clamp(off.y + dy, 0, 1.8); const k = Math.min(0.5, Math.hypot(dx, dy) * 1.1); if (k > 0.05) { stir = Math.min(1.6, stir + k * 0.35); for (let i = 0; i < count; i++) if (Math.random() < k) { v[i * 3] -= dx * 9 * Math.random(); v[i * 3 + 1] += Math.random() * 5 * k; v[i * 3 + 2] += (Math.random() - 0.5) * 6 * k; } } },
    release() { held = false; },
    get airborne() { let n = 0; for (let i = 0; i < count; i += 7) if (p[i * 3 + 1] > ground(p[i * 3], p[i * 3 + 2]) + 0.1) n++; return n / (count / 7); },
    step(dt: number, t: number) {
      if (!group.visible) return;
      if (!held) { vel.x += (-off.x * 120 - vel.x * 7) * dt; vel.y += (-off.y * 120 - vel.y * 9) * dt; off.x += vel.x * dt; off.y = Math.max(0, off.y + vel.y * dt); }
      group.position.x = off.x; group.position.y = off.y; group.rotation.z = -off.x * 0.1; stir *= Math.exp(-dt * 0.5);
      const R2 = (R - 0.14) * (R - 0.14);
      for (let i = 0; i < count; i++) {
        const j = i * 3; let x = p[j], y = p[j + 1], z = p[j + 2]; const gy = ground(x, z); if (y <= gy + 0.001 && v[j + 1] <= 0 && stir < 0.04 && Math.abs(v[j]) < 0.05) { v[j] = v[j + 1] = v[j + 2] = 0; continue; }
        const sw = stir * 2.2; v[j] += (-z * sw + Math.sin(t * 2.1 + i) * 0.5 * stir - v[j] * 1.5) * dt; v[j + 2] += (x * sw + Math.cos(t * 1.7 + i * 1.3) * 0.5 * stir - v[j + 2] * 1.5) * dt; v[j + 1] += (-0.9 - v[j + 1] * 1.9 + Math.sin(y * 2 + t * 1.3 + i * 0.7) * 1.5 * stir) * dt;
        x += v[j] * dt; y += v[j + 1] * dt; z += v[j + 2] * dt; const d = x * x + y * y + z * z; if (d > R2) { const k = Math.sqrt(R2 / d); x *= k; y *= k; z *= k; v[j] *= 0.4; v[j + 1] *= 0.4; v[j + 2] *= 0.4; }
        const g2 = ground(x, z); if (y < g2) { y = g2; v[j] *= 0.2; v[j + 2] *= 0.2; v[j + 1] = 0; } p[j] = x; p[j + 1] = y; p[j + 2] = z;
      }
      at.needsUpdate = true;
    },
  };
}
