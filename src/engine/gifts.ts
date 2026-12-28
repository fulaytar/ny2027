import * as THREE from 'three';
import gsap from 'gsap';
import { bake } from './bake';

const WRAPS: [string, string][] = [['#a50f27', '#ffc64f'], ['#0f5a48', '#f3e3c0'], ['#1c3f8f', '#dfe9ff'], ['#e8dcc6', '#a50f27']];
/** Чотири подарунки: кришка злітає, зсередини б'є світло */
export function createGifts(env: THREE.Texture) {
  const group = new THREE.Group(); group.visible = false;
  const boxes = WRAPS.map(([a, b], i) => {
    const g = new THREE.Group(), lid = new THREE.Group(), W = 2.3, H = i % 2 ? 2.1 : 1.75;
    const paper = new THREE.MeshPhysicalMaterial({ color: a, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.55 }), rib = new THREE.MeshPhysicalMaterial({ color: b, roughness: 0.24, metalness: 0.65, envMap: env, side: THREE.DoubleSide });
    const add = (p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
    // стінки окремо — всередині справді порожньо
    for (const s of [-1, 1]) { add(g, new THREE.BoxGeometry(W, H, 0.08), paper, 0, H / 2, s * (W / 2 - 0.04)); add(g, new THREE.BoxGeometry(0.08, H, W), paper, s * (W / 2 - 0.04), H / 2, 0); add(g, new THREE.BoxGeometry(0.34, H, 0.03), rib, 0, H / 2, s * (W / 2 + 0.01)); add(g, new THREE.BoxGeometry(0.03, H, 0.34), rib, s * (W / 2 + 0.01), H / 2, 0); }
    add(g, new THREE.BoxGeometry(W, 0.08, W), paper, 0, 0.04, 0);
    const L = W + 0.16; add(lid, new THREE.BoxGeometry(L, 0.42, L), paper, 0, 0.12, 0); add(lid, new THREE.BoxGeometry(0.36, 0.44, L + 0.03), rib, 0, 0.125, 0); add(lid, new THREE.BoxGeometry(L + 0.03, 0.44, 0.36), rib, 0, 0.125, 0);
    // бант: шість пелюсток зі стрічки
    for (let k = 0; k < 6; k++) { const c = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.5, 0.75, 0), new THREE.Vector3(1.25, 0.5, 0), new THREE.Vector3(0.04, 0.02, 0)), P = c.getPoints(22), pos: number[] = [], idx: number[] = []; P.forEach((q, n) => { const w = 0.06 + 0.13 * Math.sin((n / 22) * Math.PI); pos.push(q.x, q.y, -w, q.x, q.y, w); if (n < 22) idx.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2); }); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); add(lid, geo, rib, 0, 0.33, 0).rotation.y = (k / 6) * 6.283; }
    add(lid, new THREE.SphereGeometry(0.17, 18, 12), rib, 0, 0.42, 0);
    bake(g); bake(lid); lid.position.y = H; g.add(lid);
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 0.95, 5.5, 32, 1, true).translate(0, 2.75, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: `varying float y;varying vec3 n;varying vec3 v;void main(){y=position.y/5.5;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`, fragmentShader: `uniform float k;varying float y;varying vec3 n;varying vec3 v;void main(){gl_FragColor=vec4(vec3(1.,.66,.26)*pow(abs(dot(n,v)),1.6)*pow(max(0.,1.-y),1.8)*k*.8,1.);}` })); ray.position.y = H * 0.7; ray.visible = false; g.add(ray);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, W - 0.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) })); inner.position.y = 0.3; g.add(inner);
    g.rotation.y = [0.32, -0.2, 0.18, -0.34][i]; g.userData.i = i; group.add(g);
    return { g, lid, ray, inner, H, open: false };
  });
  const k = (b: (typeof boxes)[number]) => (b.ray.material as THREE.ShaderMaterial).uniforms.k as { value: number };
  return {
    group, boxes,
    layout(tall: boolean) { boxes.forEach((b, i) => (tall ? b.g.position.set((i % 2 ? 1 : -1) * 1.75, 0, i < 2 ? -2.2 : 1.8) : b.g.position.set(-5.4 + i * 3.6, 0, i % 2 ? -0.8 : 0.6))); },
    open(i: number) {
      const b = boxes[i]; if (!b) return; gsap.fromTo(b.g.scale, { y: 0.86 }, { y: 1, duration: 0.7, ease: 'elastic.out(1,.4)' }); if (b.open) return; b.open = true; b.ray.visible = true; const s = i % 2 ? 1 : -1;
      gsap.timeline().to(b.lid.position, { y: b.H + 2.6, x: s * 0.6, duration: 0.55, ease: 'power2.out' }).to(b.lid.rotation, { z: -s * 0.9, x: 0.5, duration: 0.55 }, 0).to(b.lid.position, { y: 0.35, x: s * 0.35, z: -2.3, duration: 0.6, ease: 'power2.in' }).to(b.lid.rotation, { x: -0.95, z: s * 0.1, duration: 0.6, ease: 'power2.in' }, '<');
      gsap.fromTo(k(b), { value: 0 }, { value: 1, duration: 0.6 }); gsap.to(k(b), { value: 0.35, duration: 1.6, delay: 0.9 }); gsap.to((b.inner.material as THREE.MeshBasicMaterial).color, { r: 3, g: 1.9, b: 0.8, duration: 0.5 });
    },
    reset() { for (const b of boxes) { gsap.killTweensOf([b.lid.position, b.lid.rotation, k(b), (b.inner.material as THREE.MeshBasicMaterial).color]); b.open = false; b.lid.position.set(0, b.H, 0); b.lid.rotation.set(0, 0, 0); b.ray.visible = false; k(b).value = 0; (b.inner.material as THREE.MeshBasicMaterial).color.setRGB(0, 0, 0); } },
  };
}
