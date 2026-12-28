import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import raw from '../config/digits.json';
import { GLSL_NOISE, rng } from './util';

type Cmd = [string, ...number[]];
const GLYPHS = raw as unknown as Record<string, { w: number; c: Cmd[] }>;
const HEIGHT = 4.6;

/** Студійне світло для металу: теплі софтбокси, холодний контур, темні щілини між ними */
export function studioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.018, 0.02, 0.055), side: THREE.BackSide })));
  const box = (w: number, h: number, x: number, y: number, z: number, c: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(16, 4, 0, 15, 6, [13, 9.4, 5.2]); box(3, 14, -14, 3, 9, [7, 5.2, 3]); box(2, 16, 13, 4, 10, [4.4, 5.6, 9]);
  box(0.8, 12, 7, 2, 15, [3.4, 2.6, 1.7]); box(26, 1.6, 0, 5.4, 16, [2.2, 1.6, 1.0]); box(26, 0.7, 0, -1.6, 16, [0.9, 0.7, 0.6]); box(10, 6, -9, 7, -14, [2, 3.4, 7]); box(10, 6, 12, 6, -13, [5, 2.6, 4.4]); box(30, 6, 0, -12, 10, [0.32, 0.4, 0.8]);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.012).texture; p.dispose(); return t;
}

export function createDigits(env: THREE.Texture, time: { value: number }, dustCount: number, px: { value: number }, lite = false) {
  const group = new THREE.Group(), geos: THREE.BufferGeometry[] = [];
  let x = 0, zeroX = 0, sevenX = 0;
  for (const ch of '2027') {
    const g = GLYPHS[ch], path = new THREE.ShapePath();
    for (const [op, ...a] of g.c) {
      if (op === 'M') path.moveTo(a[0], a[1]);
      else if (op === 'L') path.lineTo(a[0], a[1]);
      else if (op === 'Q') path.quadraticCurveTo(a[0], a[1], a[2], a[3]);
      else if (op === 'C') path.bezierCurveTo(a[0], a[1], a[2], a[3], a[4], a[5]);
    }
    // найбільший контур — тіло цифри, менший усередині — отвір нуля
    const subs = path.subPaths.map((s) => ({ s, a: Math.abs(THREE.ShapeUtils.area(s.getPoints(8))) })).sort((p, q) => q.a - p.a);
    const shape = new THREE.Shape(subs[0].s.getPoints(lite ? 14 : 26)); for (const h of subs.slice(1)) shape.holes.push(new THREE.Path(h.s.getPoints(lite ? 14 : 26)));
    const e = new THREE.ExtrudeGeometry(shape, { depth: 0.17, bevelEnabled: true, bevelThickness: 0.034, bevelSize: 0.019, bevelOffset: -0.012, bevelSegments: lite ? 4 : 6, curveSegments: 26 });
    e.translate(x, 0, -0.085); if (ch === '0') zeroX = x + g.w / 2; if (ch === '7') sevenX = x + g.w / 2; geos.push(e); x += g.w * 0.985;
  }
  const geo = mergeGeometries(geos)!; geo.computeBoundingBox();
  const b = geo.boundingBox!.clone(), k = HEIGHT / (b.max.y - b.min.y), cx = (b.min.x + b.max.x) / 2;
  geo.translate(-cx, -b.min.y, 0); geo.scale(k, k, k);
  const width = (b.max.x - b.min.x) * k; zeroX = (zeroX - cx) * k; sevenX = (sevenX - cx) * k;

  const u = { uForm: { value: 0 }, uSweep: { value: -1 }, uBurst: { value: 0 }, uTime: time,
    uFace: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uNeon: { value: new THREE.Color() }, uMR: { value: new THREE.Vector4(1, 1, 0.2, 0.2) }, uDA: { value: new THREE.Color() }, uDB: { value: new THREE.Color() } };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffb638', metalness: 1, roughness: 0.2, envMap: env, envMapIntensity: 1.15, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vO=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL;varying vec3 vO;uniform float uForm,uSweep,uTime;uniform vec3 uDA,uFace,uRim,uNeon,uDB;uniform vec4 uMR;float gRim;${GLSL_NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float edge=1.;if(uForm<.999){float dn=vn3(vL*3.4)*.8+vL.y/${HEIGHT.toFixed(1)}*.2;edge=uForm*1.12-dn;if(edge<0.)discard;}gRim=1.-smoothstep(.93,.985,abs(vO.z));`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb=mix(uFace,uRim,gRim);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor=mix(uMR.x,uMR.y,gRim);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(mix(uMR.z,uMR.w,gRim)+sin(vL.x*2.3+sin(vL.y*3.1))*.03+(h21(floor(vL.xy*46.))-.5)*.03,.1,.6);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {vec3 q=vL*vec3(2.1,1.6,2.);vec2 dq=vec2(cos(q.x+1.3*sin(q.y*.9+.4))+.5*cos(q.x*2.3-q.y*1.7+1.),cos(q.y*1.2+1.1*sin(q.x*.8))+.5*cos(q.y*2.6+q.x*1.4))*.055;normal=normalize(normal-vec3(dq,0.)*1.15);}`)
      .replace('#include <opaque_fragment>', `
        outgoingLight=min(outgoingLight,2.5*mix(vec3(1.),diffuseColor.rgb,.62));
        outgoingLight+=uNeon*gRim*smoothstep(.05,.3,abs(vO.z))*(.86+.14*sin(uTime*2.+vL.x));
        outgoingLight+=uDA*4.4*smoothstep(.07,0.,edge)*step(uForm,.999);
        float sw=vL.x+vL.y*.45;float d=sw-uSweep;outgoingLight+=uDB*exp(-d*d*7.)*(.3+.7*max(0.,normal.z));
        #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(geo, mat); group.add(mesh);

  // золотий пил: сідає на поверхню цифр, потім потроху здіймається з них
  const smp = new MeshSurfaceSampler(new THREE.Mesh(geo)).build(), r = rng(5), P = new THREE.Vector3(), N = new THREE.Vector3();
  const tgt = new Float32Array(dustCount * 3), nor = new Float32Array(dustCount * 3), sd = new Float32Array(dustCount * 4);
  for (let i = 0; i < dustCount; i++) { smp.sample(P, N); tgt.set([P.x, P.y, P.z], i * 3); nor.set([N.x, N.y, N.z], i * 3); sd.set([r(), r(), r(), r()], i * 4); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(tgt, 3)); dg.setAttribute('nrm', new THREE.BufferAttribute(nor, 3)); dg.setAttribute('s', new THREE.BufferAttribute(sd, 4));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...u, uGather: { value: 0 }, uPx: px },
    vertexShader: `attribute vec3 nrm;attribute vec4 s;uniform float uGather,uForm,uBurst,uTime,uPx;uniform vec3 uDA,uDB;varying float a;varying vec3 c;
      void main(){float d=clamp(uGather*1.6-s.x*.6,0.,1.);d=1.-pow(1.-d,3.);
        float an=s.y*6.283+(1.-d)*(5.+s.z*4.)+uTime*.05;float R=6.+s.z*20.;
        vec3 far=vec3(cos(an)*R,1.+s.w*15.,sin(an)*R*.7-2.);
        vec3 p=mix(far,position,d);p+=vec3(sin(an*2.),cos(an*3.),sin(an))*(1.-d)*d*3.;
        float life=fract(uTime*(.05+s.z*.07)+s.y);float loose=step(s.w,.22)*smoothstep(.9,1.,uForm);
        p+=loose*(nrm*life*.5+vec3(sin(uTime*.6+s.x*9.)*.35+life*.7,life*2.6,cos(uTime*.5+s.y*9.)*.3)*life);
        p+=uBurst*(normalize(position-vec3(0.,2.,-1.5)+nrm*1.5+(s.xyz-.5)*2.)*(4.+s.w*22.)+vec3(0.,uBurst*-3.,0.));
        vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
        float set=smoothstep(.75,1.,uForm)*(1.-smoothstep(0.,.05,uBurst));
        a=mix(.25+.75*d,loose*sin(life*3.1416)*.95,set)*smoothstep(0.,.12,uGather)*(1.-smoothstep(.35,1.,uBurst));
        a*=.65+.35*sin(uTime*6.*(.4+s.z)+s.x*40.);
        gl_PointSize=(.045+s.w*s.w*.085)*uPx*projectionMatrix[1][1]*420./-m.z;c=mix(uDA,uDB,s.z);}`,
    fragmentShader: `varying float a;varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;float k=max(0.,1.-r);gl_FragColor=vec4(c*(k*k*1.2+pow(k,6.)*3.)*a,1.);}`,
  }));
  dust.frustumCulled = false; dust.layers.set(1); group.add(dust);
  return { group, mesh, mat, u, gather: (dust.material as THREE.ShaderMaterial).uniforms.uGather as { value: number }, width, zeroX, sevenX, height: HEIGHT };
}
