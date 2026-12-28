import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GLSL_NOISE } from './util';

const PATTERN = /* glsl */ `
  vec2 cell(vec2 p){vec2 n=floor(p),f=fract(p);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=vec2(h21(n+g),h21(n+g+7.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
  vec4 ice4(vec2 w){float frost=vn(w*.5)*.6+vn(w*1.9)*.4;float fine=vn(w*9.);vec2 c1=cell(w*.32+vn(w*.8)*.5),c2=cell(w*1.1+vn(w*2.)*.4+4.);
    float crack=smoothstep(.035,0.,c1.y-c1.x)*.5+smoothstep(.028,0.,c2.y-c2.x)*.16*step(.45,frost);return vec4(frost,crack*1.5,smoothstep(.55,.72,vn(w*vec2(.23,.6)+3.)+fine*.08),fine);}`;
/** Один раз малює візерунок льоду в текстуру: далі телефон лише читає її */
function bakeIce(r: THREE.WebGLRenderer) {
  const n = Math.min(2048, r.capabilities.maxTextureSize), t = new THREE.WebGLRenderTarget(n, n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }), s = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new THREE.PlaneGeometry(2, 2);
  const m = new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${GLSL_NOISE}${PATTERN}void main(){gl_FragColor=ice4((v-.5)*vec2(64.,72.)+vec2(0.,12.));}` });
  s.add(new THREE.Mesh(g, m)); r.setRenderTarget(t); r.render(s, c); r.setRenderTarget(null); g.dispose(); m.dispose(); t.texture.anisotropy = 4; return t.texture;
}
/** Лід: справжнє віддзеркалення сцени, розмите інеєм, з тріщинами й припорошеним снігом */
export function createLake(size: number, time: { value: number }, flash: { value: THREE.Color }, grid: { value: THREE.Color }, tint: { value: THREE.Color }, bake: THREE.WebGLRenderer | null) {
  const shape = new THREE.CircleGeometry(1, 72); shape.scale(36, 52, 1);
  const lake = new Reflector(shape, {
    textureWidth: size, textureHeight: size, clipBias: 0.002, multisample: 0,
    shader: {
      name: 'Ice',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uFlash: { value: new THREE.Color() }, uGrid: { value: new THREE.Color() }, uIce: { value: new THREE.Color() }, tIce: { value: null } },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;void main(){vUv=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 color;uniform sampler2D tDiffuse;uniform vec3 uFlash,uGrid,uIce;varying vec4 vUv;varying vec3 vW;${GLSL_NOISE}
        ${bake ? 'uniform sampler2D tIce;' : PATTERN}
        void main(){vec2 w=vW.xz;vec2 uv=vUv.xy/vUv.w;
          vec4 I=${bake ? 'texture2D(tIce,(w-vec2(0.,12.))/vec2(64.,72.)+.5)' : 'ice4(w)'};float frost=I.x,fine=I.w;
          vec2 wob=(vec2(vn(w*2.4),vn(w*2.4+31.))-.5)*.010+(vec2(vn(w*14.),vn(w*14.+9.))-.5)*.0035;
          float bl=.0012+.0065*frost;vec3 r=vec3(0.);float tw=0.;
          for(int i=0;i<${bake ? 5 : 9};i++){float k=(float(i)-${bake ? '2.' : '4.'})*${bake ? '2.' : '1.'};float g=exp(-k*k*.11);r+=texture2D(tDiffuse,uv+wob+vec2((h21(w*50.+k)-.5)*bl,k*bl)).rgb*g;tw+=g;}r=min(r/tw,vec3(1.5));
          vec3 v=normalize(cameraPosition-vW);float fr=pow(1.-max(v.y,0.),3.);
          vec3 ice=mix(vec3(.012,.022,.05),vec3(.035,.06,.12),frost)*uIce;
          float crack=I.y/1.5;
          vec3 c=ice+r*(.34+.56*fr)*(1.-.35*frost);
          c+=vec3(.42,.56,.8)*crack*(.05+dot(r,vec3(.33))*.5);
          float e=length(vec2(w.x/27.,(w.y-2.)/(w.y>2.?40.:19.)));float drift=I.z*.5+smoothstep(.78,1.02,e+frost*.12);
          vec3 sn=vec3(.105,.135,.225)*mix(uIce,vec3(1.),.5)*(1.-.6*min(1.,uGrid.b))+r*.22+uFlash*.25;c=mix(c,sn,clamp(drift,0.,1.)*.86);
          {vec2 gg=abs(fract(w*.25)-.5);vec2 aa=fwidth(w*.25)*1.4;float ln=max(smoothstep(aa.x+.012,0.,.5-gg.x),smoothstep(aa.y+.012,0.,.5-gg.y));float gl2=max(smoothstep(.16,0.,.5-gg.x),smoothstep(.16,0.,.5-gg.y));c+=uGrid*(ln*1.1+gl2*gl2*.16)*exp(-distance(cameraPosition,vW)*.02);}
          gl_FragColor=vec4(c,1.);}`,
    },
  });
  lake.rotation.x = -Math.PI / 2; lake.position.set(0, 0, 2);
  const m = lake.material as THREE.ShaderMaterial; m.uniforms.uTime = time; m.uniforms.uFlash = flash; m.uniforms.uGrid = grid; m.uniforms.uIce = tint; if (bake) m.uniforms.tIce.value = bakeIce(bake);
  return lake;
}
