import * as THREE from 'three';
import { GLSL_NOISE, rng } from './util';

export interface Clock { value: number }

const col = (k: string) => ({ [k]: { value: new THREE.Color() } });
/** Небо: глибина, місяць, живі хмари, зорі, що мерехтять, і завіси північного сяйва */
export function createSky(time: Clock) {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(420, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTime: time, uFlash: { value: new THREE.Color(0, 0, 0) }, uMoon: { value: new THREE.Vector3(-0.42, 0.42, -0.8).normalize() }, ...col('uZen'), ...col('uHor'), ...col('uBand'), ...col('uGlow'), ...col('uMoonC'), uCloud: { value: 0.62 } },
      vertexShader: `varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float uTime,uCloud;uniform vec3 uFlash,uMoon,uZen,uHor,uBand,uGlow,uMoonC;varying vec3 vD;${GLSL_NOISE}
      void main(){vec3 d=normalize(vD);float h=max(d.y,0.);
        vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,h),.62));
        c+=uBand*exp(-h*17.);                      // тепла смуга за горами
        c+=uGlow*exp(-h*5.);
        float m=dot(d,uMoon);
        c+=uMoonC*vec3(.55,.66,1.)*(pow(max(m,0.),900.)*.35+pow(max(m,0.),60.)*.05+pow(max(m,0.),9.)*.018);
        float disc=smoothstep(.99958,.99966,m);vec3 q=d-uMoon*m;
        float cr=vn(q.xy*170.+3.)*.6+vn(q.xy*420.)*.4;
        c=mix(c,uMoonC*vec3(1.35,1.32,1.2)*(.72+.42*cr),disc);
        vec2 p=d.xz/(h+.16);float t=uTime*.012;                      // хмари пливуть
        float n=vn(p*1.1+vec2(t,0.))*.55+vn(p*2.6+vec2(t*1.9,t))*.3+vn(p*6.+vec2(t*3.,-t))*.15;
        float cl=smoothstep(.52,.86,n)*smoothstep(.02,.16,h)*(1.-smoothstep(.5,.85,h));
        c=mix(c,uHor*.9+uGlow*.4+uMoonC*vec3(.35,.42,.62)*pow(max(m,0.),14.)*.5,cl*uCloud);
        c+=uFlash*(exp(-h*3.2)*.5+cl*.9);
        gl_FragColor=vec4(c,1.);}`,
    }),
  );
  group.add(dome);

  const r = rng(7), N = 4200;
  const pos = new Float32Array(N * 3), dat = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2; let y = Math.pow(r(), 0.8);
    const x = Math.cos(a) * Math.sqrt(1 - y * y), z = Math.sin(a) * Math.sqrt(1 - y * y);
    // молочна смуга: третина зір тягнеться до неї
    if (i % 3 === 0) y = Math.min(0.98, Math.abs(0.5 + x * 0.55 + (r() + r() - 1) * 0.16));
    pos.set([x * 400, y * 400, z * 400], i * 3);
    const big = r();
    dat.set([big > 0.985 ? 3.6 : big > 0.9 ? 2.1 : 0.9 + r() * 0.7, r() * 6.28, r()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('d', new THREE.BufferAttribute(dat, 3));
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uPx: { value: 1 } },
    vertexShader: `attribute vec3 d;uniform float uTime,uPx;varying float a;varying vec3 c;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
      float up=smoothstep(.02,.2,position.y/400.);a=up*(.45+.55*sin(uTime*(.6+d.z*2.)+d.y)*(.35+.65*d.z)+.25);gl_PointSize=d.x*uPx*2.1;c=mix(vec3(.72,.82,1.),vec3(1.,.88,.7),step(.8,d.z));}`,
    fragmentShader: `varying float a;varying vec3 c;void main(){float r=length(gl_PointCoord-.5);float k=smoothstep(.5,.0,r);gl_FragColor=vec4(c*k*k*a*2.1,1.);}`,
  }));
  group.add(stars);

  // сяйво: три завіси, промені йдуть угору від яскравого нижнього краю
  const curtains: THREE.Color[] = [];
  const auroraU = { uTime: time, uPower: { value: 1 } };
  const mk = (z: number, y: number, h: number, w: number, seed: number, a: string, b: string, k: number) => {
    const geo = new THREE.PlaneGeometry(w, 1, 260, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { ...auroraU, uS: { value: seed }, uH: { value: h }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uK: { value: k }, uW: { value: w } },
      vertexShader: `uniform float uTime,uS,uH;varying vec2 vU;varying float vX;void main(){vU=uv;vec3 p=position;float x=p.x*.02+uS;float t=uTime*.05;
        p.z+=sin(x*1.3+t)*26.+sin(x*3.1-t*1.7)*10.+sin(x*7.+t*2.3)*3.;p.y=uv.y*uH*(.75+.35*sin(x*2.1+t*1.3))+sin(x*1.1-t)*9.;vX=position.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float uTime,uS,uK,uW,uPower;uniform vec3 uA,uB;varying vec2 vU;varying float vX;${GLSL_NOISE}
        void main(){float t=uTime;float x=vX*.05+uS*9.;
          float rays=vn(vec2(x*5.+t*.16,t*.22))*.55+vn(vec2(x*17.-t*.3,t*.4))*.45;rays=pow(rays,1.7);
          float body=vn(vec2(x*.7-t*.05,uS+t*.06));
          float low=smoothstep(0.,.07,vU.y);float up=exp(-vU.y*(2.2+3.2*(1.-rays)));
          float e=smoothstep(.0,.2,vU.x)*smoothstep(1.,.8,vU.x);
          float a=low*up*(rays*1.35+.14)*smoothstep(.22,.75,body)*e;
          vec3 c=mix(uA,uB,smoothstep(.05,.6,vU.y));c+=vec3(.5,1.,.8)*exp(-vU.y*26.)*.35;
          gl_FragColor=vec4(c*a*uK*uPower,1.);}`,
    });
    curtains.push(mat.uniforms.uA.value as THREE.Color, mat.uniforms.uB.value as THREE.Color);
    const m = new THREE.Mesh(geo, mat); m.position.set(0, y, z); m.frustumCulled = false; group.add(m);
  };
  mk(-250, 56, 120, 620, 1.3, '#2fe6a4', '#7a4dff', 0.95);
  mk(-300, 92, 130, 700, 4.1, '#39d7ff', '#9b7bff', 0.7);
  mk(-215, 112, 90, 520, 7.7, '#4dffb8', '#ff6fb1', 0.5);

  return { group, curtains, u: (dome.material as THREE.ShaderMaterial).uniforms, flash: (dome.material as THREE.ShaderMaterial).uniforms.uFlash.value as THREE.Color, starPx: (stars.material as THREE.ShaderMaterial).uniforms.uPx, aurora: auroraU.uPower };
}
