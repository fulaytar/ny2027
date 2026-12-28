import * as THREE from 'three';
import { heightAt } from './land';
import { GLSL_NOISE, rng } from './util';

type T = { value: number };
/** Неонове місто на місці гір: вікна й світлові ребра малює шейдер */
export function createCity(time: T) {
  const r = rng(31), n = 150, grow = { value: 0 }, fog = { value: new THREE.Color() }, m = new THREE.Matrix4(), s = new Float32Array(n * 4);
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({ uniforms: { uTime: time, uGrow: grow, uFog: fog },
    vertexShader: `attribute vec4 s;uniform float uGrow;varying vec3 vP;varying vec3 vN;varying vec4 vS;varying float vD;void main(){float k=clamp(uGrow*1.7-s.w*.7,0.,1.);k=1.-pow(1.-k,3.);vec3 p=position*s.xyz;p.y*=k;vP=p;vN=normal;vS=s;vec4 w=instanceMatrix*vec4(p,1.);w.y-=(1.-k)*2.;vD=distance(cameraPosition,w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uTime;uniform vec3 uFog;varying vec3 vP;varying vec3 vN;varying vec4 vS;varying float vD;${GLSL_NOISE}
      void main(){float side=abs(vN.x)>.5?vP.z+vS.z*.5:vP.x+vS.x*.5;float W=abs(vN.x)>.5?vS.z:vS.x;vec2 q=vec2(side*1.15,vP.y*.85);vec2 id=floor(q),f=fract(q);
        float h=h21(id+vS.w*91.);float on=step(.5,h)*step(.15,fract(h*7.3+uTime*.015*step(.93,h)));
        float w=smoothstep(.12,.2,f.x)*smoothstep(.88,.8,f.x)*smoothstep(.2,.3,f.y)*smoothstep(.85,.75,f.y);
        vec3 pal=h>.86?vec3(1.,.12,.55):h>.7?vec3(.1,.8,1.):vec3(1.,.62,.3);vec3 c=vec3(.010,.006,.03);if(abs(vN.y)<.5)c+=pal*w*on*(.35+.9*fract(h*13.));
        vec3 neon=fract(vS.w*5.3)>.5?vec3(1.,.08,.5):vec3(.06,.75,1.);float e=min(side,W-side);float top=vS.y-vP.y;
        float strip=smoothstep(.16,.04,e)*step(.45,fract(vS.w*9.7))+smoothstep(.34,.1,top)*step(.25,fract(vS.w*3.1));
        c+=neon*strip*2.6*(.8+.2*sin(uTime*2.+vS.w*40.));
        gl_FragColor=vec4(mix(uFog*1.5,c,exp(-vD*.0085)),1.);}` });
  const im = new THREE.InstancedMesh(g, mat, n);
  for (let i = 0; i < n; i++) {
    const z = -58 - Math.pow(r(), 0.8) * 100, x = (r() - 0.5) * (120 + -z * 1.1), c = Math.exp(-Math.pow((x + 14) / 34, 2)), h = 5 + Math.pow(r(), 1.6) * 19 + c * r() * 22 + (-z - 58) * 0.1;
    s.set([3.2 + r() * 3.6, h, 3.2 + r() * 3.6, r()], i * 4); m.makeRotationY((r() - 0.5) * 0.3).setPosition(x, heightAt(x, Math.max(z, -40)) - 3, z); im.setMatrixAt(i, m);
  }
  g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); im.frustumCulled = false; im.visible = false;
  return { mesh: im, grow, fog };
}

/** Крижані кристали, що проростають на березі */
export function createCrystals(env: THREE.Texture) {
  const r = rng(77), g = new THREE.CylinderGeometry(0.0, 0.5, 0.35, 6, 1).translate(0, 1.175, 0), b = new THREE.CylinderGeometry(0.5, 0.36, 1, 6, 1).translate(0, 0.5, 0);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#8fd3f5', metalness: 0.25, roughness: 0.08, envMap: env, envMapIntensity: 1.7, clearcoat: 1, flatShading: true, emissive: '#0d5c8c', emissiveIntensity: 0.55 });
  const list: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; k: number }[] = [];
  for (let c = 0; c < 26; c++) {
    const a = -0.35 + (c / 25) * 3.85, R = 0.97 + r() * 0.12, x = Math.cos(a) * 27 * R, z = 2 - Math.sin(a) * 19 * R; if (Math.hypot(x - 8.7, z + 7.2) < 6 || Math.abs(x) < 4) continue;
    for (let i = 0; i < 6; i++) { const h = (i ? 0.8 + r() * 1.9 : 2.6 + r() * 2.6), w = 0.35 + h * 0.17; list.push({ p: new THREE.Vector3(x + (r() - 0.5) * 2.4, heightAt(x, z) - 0.3, z + (r() - 0.5) * 2), q: new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.8, r() * 6, (r() - 0.5) * 0.8)), s: new THREE.Vector3(w, h, w), k: r() }); }
  }
  const group = new THREE.Group(), A = new THREE.InstancedMesh(g, mat, list.length), B = new THREE.InstancedMesh(b, mat, list.length), m = new THREE.Matrix4(), v = new THREE.Vector3(); A.frustumCulled = B.frustumCulled = false; group.add(A, B); group.visible = false;
  let last = -1;
  return { group, set: (k: number) => { if (k === last) return; last = k; group.visible = k > 0.001; list.forEach((o, i) => { const e = Math.max(0.0001, Math.min(1, k * 1.7 - o.k * 0.7)); m.compose(o.p, o.q, v.copy(o.s).multiplyScalar(1 - Math.pow(1 - e, 3))); A.setMatrixAt(i, m); B.setMatrixAt(i, m); }); A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true; } };
}

/** Те, що здіймається вгору: паперові ліхтарики (казка) й золоті бульки світла (золота ніч) */
export function createFloaters(kind: 'lantern' | 'bokeh', n: number, time: T, px: T) {
  const r = rng(kind === 'lantern' ? 51 : 52), p = new Float32Array(n * 3), s = new Float32Array(n * 3), k = { value: 0 }, L = kind === 'lantern';
  for (let i = 0; i < n; i++) { p.set(L ? [(r() - 0.5) * 110, r() * 46, -14 - r() * 70] : [(r() - 0.5) * 46, r() * 16, -14 + r() * 26], i * 3); s.set([r(), r(), r()], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 3));
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: L ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { uTime: time, uPx: px, uK: k },
    vertexShader: `attribute vec3 s;uniform float uTime,uPx,uK;varying float a;varying float t;void main(){vec3 q=position;float H=${L ? '46.' : '16.'};q.y=mod(q.y+uTime*(.35+s.x*.45),H);float y=q.y/H;q.x+=sin(uTime*.22+s.y*6.28)*1.6;q.y+=${L ? '3.' : '.3'};
      vec4 m=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(90.*uPx,${L ? '(1.5+s.z*.9)' : '(.22+s.z*.5)'}*uPx*projectionMatrix[1][1]*420./-m.z);a=smoothstep(0.,.1,y)*smoothstep(1.,.82,y)*uK;t=.86+.14*sin(uTime*(2.+s.x*3.)+s.y*20.);}`,
    fragmentShader: L ? `varying float a;varying float t;void main(){vec2 g=(gl_PointCoord-.5)*2.;float w=.40+.10*smoothstep(.6,-.5,g.y);float b=smoothstep(w,w-.05,abs(g.x))*smoothstep(.62,.56,g.y)*smoothstep(-.66,-.5,g.y+abs(g.x)*abs(g.x)*.5);
        float f=exp(-dot(g-vec2(0.,.42),g-vec2(0.,.42))*4.5);vec3 c=mix(vec3(.62,.13,.03),vec3(2.3,1.15,.36),f)*t;c*=.86+.14*step(.06,abs(abs(g.x)-w*.45));float gl=exp(-dot(g,g)*3.2)*.34;gl_FragColor=vec4(mix(vec3(1.,.45,.12),c,b),max(b*.96,gl)*a);}`
      : `varying float a;varying float t;void main(){float r=length(gl_PointCoord-.5)*2.;float d=smoothstep(1.,.92,r)*(.12+.3*smoothstep(.6,.95,r));gl_FragColor=vec4(vec3(1.,.66,.26)*d*a*t*.3,1.);}` }));
  o.frustumCulled = false; o.visible = false; if (!L) o.layers.set(1);
  return { points: o, k };
}

/** Прожектори фестивалю */
export function createBeams(time: T) {
  const group = new THREE.Group(), k = { value: 0 }, g = new THREE.CylinderGeometry(5.5, 0.25, 90, 28, 1, true).translate(0, 45, 0), cols = ['#ff3a5c', '#3c8cff', '#ffc83a', '#3ce0a0', '#c04cff', '#ff7a2c'];
  cols.forEach((c, i) => {
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: k, uTime: time, uC: { value: new THREE.Color(c) } },
      vertexShader: `varying float y;varying vec3 n;varying vec3 v;void main(){y=position.y/90.;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform float uK;uniform vec3 uC;varying float y;varying vec3 n;varying vec3 v;void main(){float f=pow(abs(dot(n,v)),2.2);gl_FragColor=vec4(uC*f*pow(max(0.,1.-y),1.6)*.42*uK,1.);}` }));
    const x = -40 + i * 16; m.position.set(x, heightAt(x, -30), -31 - (i % 2) * 6); m.frustumCulled = false; group.add(m);
  });
  group.visible = false;
  return { group, k, step: (t: number) => group.children.forEach((m, i) => { m.rotation.set(-0.12 + Math.sin(t * 0.33 + i) * 0.12, 0, Math.sin(t * 0.42 + i * 1.7) * 0.5); }) };
}
