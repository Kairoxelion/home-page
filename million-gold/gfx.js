// 화면 그리기: 번짐(빛나는 것 주변이 은은하게 퍼짐), 색 다듬기, 떠다니는 티끌
import * as THREE from "three";
import { 공용 } from "./art.js";

const 판 = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); 판.frustumCulled = false;
const 판장면 = new THREE.Scene(), 판카메라 = new THREE.Camera(); 판장면.add(판);
const 화면재질 = (fragmentShader, uniforms, 더) => new THREE.ShaderMaterial({ vertexShader: "varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: "varying vec2 v;\n" + fragmentShader, uniforms, depthTest: false, depthWrite: false, ...더 });
const 줄이기 = 화면재질(`uniform sampler2D t; uniform vec2 e; uniform float f;
  void main(){ vec3 c=texture2D(t,v).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1., i%2==0?-1.:1.); c+=texture2D(t,v+o*e).rgb; } c/=8.; c=min(c,vec3(8.));
  if(f>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.72,1.4,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, e: { value: new THREE.Vector2() }, f: { value: 0 } });
const 키우기 = 화면재질(`uniform sampler2D t; uniform vec2 e; void main(){ vec3 c=vec3(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++) c+=texture2D(t,v+vec2(x,y)*e).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(c/16.,1.); }`, { t: { value: null }, e: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
const 마무리 = 화면재질(`uniform sampler2D t,b; uniform float k;
  void main(){ vec3 c=texture2D(t,v).rgb+texture2D(b,v).rgb*k;
  vec2 q=v-.5; c*=1.-dot(q,q)*.42;
  c=mix(c,.58+.42*(1.-exp(-(c-.58)/.42)),step(.58,c));
  float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,.97),0.);
  c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, b: { value: null }, k: { value: 0.55 } });

export class 화면 {
  constructor(캔버스) {
    const r = this.그림꾼 = new THREE.WebGLRenderer({ canvas: 캔버스, antialias: false, powerPreference: "high-performance", stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false; this.번짐판 = [];
  }
  크기맞추기(w, h, 품질) {
    const 배 = Math.min(devicePixelRatio || 1, Math.sqrt(품질.최대화소 * 1e6 / (w * h))), W = Math.max(2, Math.round(w * 배)), H = Math.max(2, Math.round(h * 배));
    this.그림꾼.setPixelRatio(1); this.그림꾼.setSize(W, H, false);
    this.본판?.dispose(); this.번짐판.forEach((t) => t.dispose());
    this.본판 = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 품질.계단줄이기 });
    this.번짐판 = []; if (품질.번짐) for (let i = 1; i <= 5; i++) this.번짐판.push(new THREE.WebGLRenderTarget(Math.max(2, W >> i), Math.max(2, H >> i), { type: THREE.HalfFloatType, depthBuffer: false }));
  }
  #판그리기(m, 대상) { 판.material = m; this.그림꾼.setRenderTarget(대상); this.그림꾼.render(판장면, 판카메라); }
  그리기(장면, 카메라) {
    const r = this.그림꾼, B = this.번짐판; r.info.reset(); r.setRenderTarget(this.본판); r.render(장면, 카메라);
    r.autoClear = false; let 앞 = this.본판;
    B.forEach((t, i) => { const u = 줄이기.uniforms; u.t.value = 앞.texture; u.e.value.set(1 / 앞.width, 1 / 앞.height); u.f.value = i ? 0 : 1; this.#판그리기(줄이기, t); 앞 = t; });
    for (let i = B.length - 1; i > 0; i--) { const u = 키우기.uniforms; u.t.value = B[i].texture; u.e.value.set(1 / B[i].width, 1 / B[i].height); this.#판그리기(키우기, B[i - 1]); }
    const u = 마무리.uniforms; u.t.value = this.본판.texture; u.b.value = B[0]?.texture || null; u.k.value = B.length ? 0.2 : 0; this.#판그리기(마무리, null); r.autoClear = true;
  }
}

// 카메라 주변 상자 안을 떠다니는 티끌. 밖으로 나가면 반대쪽에서 다시 나온다 (계산은 그래픽카드가 한다)
export function 티끌만들기(n = 420) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 0, -1, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute("aS", new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: 공용.uTime, uC: { value: new THREE.Color() }, uV: { value: new THREE.Vector3() }, uS: { value: 0.05 }, uY: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aS; uniform float uTime,uS,uY; uniform vec3 uV; varying float a;
      void main(){ vec3 B=vec3(44.,20.,44.); vec3 p=aS.xyz*B+uV*uTime*(.6+aS.w)+vec3(sin(uTime*.5+aS.x*40.),sin(uTime*.7+aS.y*30.),cos(uTime*.4+aS.z*50.))*.5; p.y+=uY;
      p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition; vec4 q=viewMatrix*vec4(p,1.); float d=-q.z; a=smoothstep(.6,2.5,d)*smoothstep(22.,12.,d)*(.45+.55*sin(uTime*(1.+aS.w)+aS.w*60.)); 
      if( p.x*p.x<9. && p.z*p.z<9. ) a=0.;
      q.xy+=position.xy*uS*(.5+aS.w); gl_Position=projectionMatrix*q; }`,
    fragmentShader: "uniform vec3 uC; varying float a; void main(){ gl_FragColor=vec4(uC*max(a,0.),1.); }",
  });
  const k = new THREE.Mesh(g, m); k.frustumCulled = false; return k;
}
export function 빛기둥(r위, r아래, h, 색, 밝기) {
  const g = new THREE.CylinderGeometry(r위, r아래, h, 24, 1, true); g.translate(0, h / 2, 0);
  const m = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(색) }, k: { value: 밝기 }, h: { value: h }, uTime: 공용.uTime }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 n,w; varying float y; void main(){ y=position.y; n=normalize(mat3(modelMatrix)*normal); vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }",
    fragmentShader: "uniform vec3 c; uniform float k,h,uTime; varying vec3 n,w; varying float y; void main(){ float f=abs(dot(normalize(n.xz),normalize(cameraPosition.xz-w.xz))); gl_FragColor=vec4(c*k*f*f*smoothstep(0.,h*.35,y)*(.9+.1*sin(uTime*.6+w.x)),1.); }" });
  return new THREE.Mesh(g, m);
}
