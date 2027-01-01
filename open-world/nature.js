// 땅, 나무, 바위, 풀의 모양과 재질을 만드는 곳
import * as THREE from "three";
import { 공용, 화면재질, 화면그리기, 노이즈GLSL } from "./gfx.js";
import { 조각, 칸, 물체 } from "./world.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const 층 = { 풀밭: 0, 숲바닥: 1, 바위: 2, 모래: 3, 눈: 4, 흙: 5, 나무껍질: 6, 나무판자: 7 };

// ── 재질 그림 여덟 장 만들기 (코드로 그린 무늬) ──
// 아래 목록에 있는 층은 Poly Haven의 사진(CC0)으로 바꾼다: [파일 이름, 색 곱하기, 색의 진하기]
// 사진을 불러오지 못하면 코드로 그린 무늬가 그대로 쓰인다
export const 사진재질 = {
  0: ["leafy_grass", [0.4, 0.72, 0.34], 0.9], 1: ["forest_leaves_03", [1.5, 1.35, 1.15], 1.0], 2: ["rock_face_03", [0.92, 0.97, 1.05], 0.45], 3: ["coast_sand_01", [1.95, 1.85, 1.75], 0.9],
  4: ["snow_02", [1.75, 1.8, 1.9], 0.3], 6: ["pine_bark", [1.0, 0.95, 0.9], 0.55], 7: ["brown_planks_09", [1.15, 0.92, 0.7], 1.1],
};
const 모델 = {};
const 그림열기 = async (이름) => { const i = new Image(); i.src = "assets/" + 이름 + ".webp"; await i.decode(); return i; };
async function 모델열기() { // 바위의 굴곡 지도와 고사리, 덤불 모양
  const 파일 = async (f) => { const q = await fetch("assets/" + f); if (!q.ok) throw new Error(f); return q.arrayBuffer(); };
  const 풀 = async (이름) => { const [b, 색, 투] = await Promise.all([파일(이름 + ".bin"), 그림열기(이름 + "_d"), 그림열기(이름 + "_a")]), 머리 = new Uint32Array(b, 0, 4), 모양 = []; let o = 16;
    for (const k of [0, 2]) { const n = 머리[k], m = 머리[k + 1], g = new THREE.BufferGeometry(), 읽 = (c) => { const a = new Float32Array(b, o, n * c); o += n * c * 4; return a; }; const P = 읽(3), L = 읽(3), U = 읽(2); let 키 = 0; for (let i = 1; i < P.length; i += 3) 키 = Math.max(키, P[i]); for (let i = 0; i < L.length; i += 3) { L[i + 1] = Math.abs(L[i + 1]) + 0.8; const l = Math.hypot(L[i], L[i + 1], L[i + 2]); L[i] /= l; L[i + 1] /= l; L[i + 2] /= l; }
      g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(L, 3)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2)); g.setAttribute("shade", new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => 0.4 + 0.7 * Math.max(0, P[i * 3 + 1] / 키)), 1)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, o, m), 1)); o += m * 4; 모양.push(g); }
    const c = document.createElement("canvas"), w = (c.width = 색.width), h = (c.height = 색.height), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(투, 0, 0, w, h); const a = x.getImageData(0, 0, w, h).data; x.drawImage(색, 0, 0); const d = x.getImageData(0, 0, w, h).data; for (let i = 0; i < d.length; i += 4) d[i + 3] = a[i];
    const t = new THREE.DataTexture(new Uint8Array(d.buffer), w, h); Object.assign(t, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, needsUpdate: true }); return { 모양, 그림: t }; };
  const [바위, 고사리, 들풀] = await Promise.all([파일("rocks.bin"), 풀("fern_02"), 풀("shrub_03")]); Object.assign(모델, { 바위: new Uint16Array(바위), 고사리, 들풀 });
}
const 무늬GLSL = 노이즈GLSL + `
uniform int uL;
vec3 vor(vec2 p,float per){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); vec2 o=h22(c+.7); float d=length(g+o-f); if(d<a){ b=a; a=d; id=h21(c+3.3);} else if(d<b) b=d; } return vec3(a,b-a,id); }
float leaf(vec2 p,float per,out float id){ vec2 i=floor(p),f=fract(p); float m=0.; id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); vec2 o=h22(c+.7); float a=h21(c+5.1)*6.283; vec2 q=g+o-f; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; float w=.26*(1.-pow(abs(q.x)/.62,2.)); float d=w-abs(q.y); float h=h21(c+8.8); if(d>0.&&abs(q.x)<.62){ float v=h+.25*smoothstep(0.,.1,d)-.18*smoothstep(.025,0.,abs(q.y)); if(v>m){ m=v; id=h; } } } return m; }
float blades(vec2 u,float per){ float m=0.; for(int k=0;k<5;k++){ vec2 s=k==0?vec2(1,0):k==1?vec2(1,1):k==2?vec2(0,1):k==3?vec2(1,-1):vec2(2,1); vec2 t=vec2(-s.y,s.x); vec2 p=vec2(dot(u,s)*per*.35,dot(u,t)*per*2.4); p.y+=pf(u*6.+float(k)*3.,6.,2)*3.; vec2 i=floor(p); float h=h21(mod(i,vec2(per*.35,per*2.4)*1.)+float(k)*17.); float b=(1.-abs(fract(p.y)*2.-1.))*smoothstep(0.,.35,fract(p.x))*smoothstep(1.,.6,fract(p.x)); m=max(m,b*(.45+.55*h)); } return m; }
// 반환: rgb = 색, a = 높이
vec4 tex(vec2 u){ u=fract(u); float n=pf(u*5.,5.,6),n2=pf(u*23.+3.,23.,4),n3=pf(u*90.,90.,3); float id;
  if(uL==0){ float b=max(blades(u,40.),blades(u+.37,40.)*.85); vec3 c=mix(vec3(.05,.075,.02),vec3(.19,.25,.065),b); c=mix(c,vec3(.25,.22,.09),smoothstep(.52,.75,n)*.55*b); return vec4(c*(.75+.5*n2),b*.8+.2*n); }
  if(uL==1){ float a=leaf(u*13.,13.,id),i2; float b=leaf(u*19.+.5,19.,i2); float h=max(a,b*.75); if(b*.75>a) id=i2; vec3 c=mix(vec3(.07,.045,.025),mix(vec3(.24,.13,.05),vec3(.33,.22,.1),id),smoothstep(0.,.35,h)); c=mix(c,vec3(.1,.13,.035),smoothstep(.55,.7,n)*.7); return vec4(c*(.6+.6*n2)*(.7+.5*n3),h*.7+.3*n2); }
  if(uL==2){ float w=pf(u*4.+20.,4.,3); vec2 q=u+vec2(w,pf(u*4.+60.,4.,3))*.16; float r=1.-abs(pf(q*6.,6.,6)*2.-1.); vec3 v=vor(u*7.+vec2(n,w)*3.5,7.); float cr=mix(1.,smoothstep(0.,.05,v.y),smoothstep(.42,.62,n2)); float str=pf(vec2(q.x*3.,q.y*24.),3.,1)*.0+pf(q*vec2(4.,4.)+9.,4.,5); float h=r*.45+str*.35+cr*.2; vec3 c=mix(vec3(.16,.145,.13),vec3(.36,.335,.3),h*.9+n3*.25-.05); c=mix(c,vec3(.27,.2,.13),smoothstep(.5,.72,n)*.5); c*=mix(.62,1.,cr)*mix(.7,1.15,smoothstep(.2,.8,r)); c=mix(c,vec3(.33,.35,.26),smoothstep(.62,.75,n2)*.35); return vec4(c*(.75+.5*n3),h+.12*n2+.06*n3); }
  if(uL==3){ float r=sin((u.y*14.+pf(u*3.,3.,4)*1.6)*6.28318)*.5+.5; vec3 v=vor(u*60.,60.); float pb=smoothstep(.22,.1,v.x)*step(.93,v.z); vec3 c=mix(vec3(.44,.35,.235),vec3(.58,.48,.34),r*.5+n3*.5); c=mix(c,vec3(.3,.27,.23),pb); return vec4(c*(.82+.36*n2),r*.35+.15*n+.12*n3+pb*.3); }
  if(uL==4){ return vec4(vec3(.82,.86,.92)*(.93+.1*n),n*.7+n2*.25+n3*.05); }
  if(uL==5){ vec3 v=vor(u*26.,26.),w=vor(u*9.+.4,9.); float pb=smoothstep(.42,.2,v.x)*step(.72,v.z), p2=smoothstep(.34,.22,w.x)*step(.8,w.z); vec3 c=mix(vec3(.10,.065,.04),vec3(.23,.155,.095),n*.6+n2*.5); c=mix(c,vec3(.28,.25,.21)*(.6+.6*v.z),max(pb*.7,p2)); return vec4(c*(.7+.6*n3),n*.3+n2*.4+max(pb*.25,p2*.5)+.1*n3); }
  if(uL==6){ vec2 q=vec2(u.x*9.,u.y*3.); q.x+=pf(u*5.,5.,4)*1.6; vec2 pp=vec2(9.,3.); vec2 i=floor(q),f=fract(q); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h22(mod(i+g,pp)+.7); vec2 z=(g+o-f); float d=length(z*vec2(1.,.55)); if(d<a){b=a;a=d;} else if(d<b) b=d; } float cr=smoothstep(.0,.28,b-a); float h=cr*.7+.2*n2+.1*n3; vec3 c=mix(vec3(.045,.032,.024),vec3(.24,.185,.14),h*.85+n3*.2); c=mix(c,vec3(.16,.18,.09),smoothstep(.6,.75,n)*.4); return vec4(c,h); }
  float g=pf(vec2(u.x*3.+pf(u*3.,3.,3)*.5,u.y*60.),3.,1)*0.+pf(vec2(u.x*4.,u.y*64.),64.,2)*.5+pf(vec2(u.x*8.,u.y*128.)+5.,128.,2)*.5; float kn=vor(u*vec2(4.,4.),4.).x; float ring=sin(kn*60.)*.5+.5; float k=smoothstep(.16,.03,kn); vec3 c=mix(vec3(.20,.125,.07),vec3(.42,.29,.175),g); c=mix(c,vec3(.13,.075,.04)*(.7+.5*ring),k*.8); return vec4(c*(.75+.45*n),g*.5+.2*n-.2*k); }
void main(){ gl_FragColor=tex(vUv); }`;
const 굴곡GLSL = `uniform sampler2D tA; uniform int uL; uniform float uE; void main(){ vec4 c=texture2D(tA,vUv); if(uE<.5){ gl_FragColor=vec4(sqrt(clamp(c.rgb,0.,1.)),clamp(c.a,0.,1.)); return; }
  float e=1./1024.,s=uL==4?6.:uL==3?9.:uL==2?26.:uL==6?22.:uL==7?7.:15.; float dx=texture2D(tA,vUv-vec2(e,0.)).a-texture2D(tA,vUv+vec2(e,0.)).a, dy=texture2D(tA,vUv-vec2(0.,e)).a-texture2D(tA,vUv+vec2(0.,e)).a; vec3 n=normalize(vec3(dx*s,dy*s,1.)); gl_FragColor=vec4(n.xy*.5+.5,clamp(.45+c.a*.9,0.,1.),1.); }`;

export const 배열 = { uAlb: { value: null }, uNor: { value: null } };
export async function 재질그림만들기(r) {
  const n = 1024, 만들기 = () => { const t = new THREE.WebGLArrayRenderTarget(n, n, 8, { depthBuffer: false }); Object.assign(t.texture, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false, anisotropy: 8 }); return t; };
  const A = 만들기(), N = 만들기(), 밑그림 = 화면재질(무늬GLSL, { uL: { value: 0 } }), 임시 = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), 재질 = 화면재질(굴곡GLSL, { tA: { value: 임시.texture }, uL: { value: 0 }, uE: { value: 0 } });
  const 사진 = 화면재질(`uniform sampler2D tA,tB; uniform float uE,uSat; uniform vec3 uGain; void main(){ vec3 c=texture2D(tA,vec2(vUv.x,1.-vUv.y)).rgb; float l=dot(c,vec3(.33)); c=clamp(mix(vec3(l),c,uSat)*uGain,0.,1.); if(uE<.5) gl_FragColor=vec4(sqrt(c),clamp(sqrt(l)*1.3,0.,1.)); else { vec3 m=texture2D(tB,vec2(vUv.x,1.-vUv.y)).rgb; gl_FragColor=vec4(m.r,1.-m.g,clamp(.55+sqrt(l),0.,1.),1.); } }`, { tA: { value: null }, tB: { value: null }, uE: { value: 0 }, uSat: { value: 1 }, uGain: { value: V(1, 1, 1) } });
  const 읽기 = new THREE.TextureLoader(), 사진들 = {};
  await Promise.all([...Object.entries(사진재질).map(async ([l, [이름]]) => { try { 사진들[l] = await Promise.all(["_d", "_n"].map((k) => 읽기.loadAsync(`assets/${이름}${k}.webp`))); } catch { /* 코드로 그린 무늬를 쓴다 */ } }), 모델열기().catch(() => {})]);
  for (let l = 0; l < 8; l++) {
    let m = 재질;
    if (사진들[l]) { const [a, b] = 사진들[l]; a.colorSpace = THREE.SRGBColorSpace; 사진.uniforms.uGain.value.set(...사진재질[l][1]); 사진.uniforms.uSat.value = 사진재질[l][2]; m = 사진; m.uniforms.tA.value = a; m.uniforms.tB.value = b; }
    else { 밑그림.uniforms.uL.value = m.uniforms.uL.value = l; 화면그리기(r, 밑그림, 임시); }
    for (const e of [0, 1]) { m.uniforms.uE.value = e; 화면그리기(r, m, e ? N : A, l); } 사진들[l]?.forEach((t) => t.dispose());
  }
  const gl = r.getContext(); // 멀리서도 깨끗하게 보이도록 작은 그림들도 만든다
  for (const t of [A, N]) { r.state.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(t.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); r.state.unbindTexture(); }
  임시.dispose(); 배열.uAlb.value = A.texture; 배열.uNor.value = N.texture; r.setRenderTarget(null);
}

// ── 자연 재질: 땅, 바위, 나무껍질, 판자가 같은 그림 묶음을 나눠 쓴다 ──
const 정점앞 = `varying vec3 vW, vWN; `, 정점뒤 = `#include <worldpos_vertex>
  { vec4 w_=vec4(transformed,1.); 
  #ifdef USE_INSTANCING
    w_=instanceMatrix*w_;
  #endif
  vW=(modelMatrix*w_).xyz; vWN=inverseTransformDirection(transformedNormal,viewMatrix); }`;
const 조각앞 = `varying vec3 vW, vWN; uniform highp sampler2DArray uAlb,uNor; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uCam; float gRough=1.; vec3 gN;
vec4 A_(vec2 u,float l){ vec4 c=texture(uAlb,vec3(u,l)); c.rgb*=c.rgb; return c; }
vec3 N_(vec2 u,float l){ vec4 n=texture(uNor,vec3(u,l)); return vec3(n.xy*2.-1.,n.z); }
void tri(vec3 p,vec3 n,float l,out vec4 c,out vec3 t,out float ao){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; c=vec4(0.); t=vec3(0.); ao=0.;
  if(w.x>.02){ vec2 u=vec2(p.z,-p.y); c+=A_(u,l)*w.x; vec3 m=N_(u,l); t+=vec3(0.,-m.y,m.x)*w.x; ao+=m.z*w.x; }
  if(w.y>.02){ vec2 u=p.xz; c+=A_(u,l)*w.y; vec3 m=N_(u,l); t+=vec3(m.x,0.,m.y)*w.y; ao+=m.z*w.y; }
  if(w.z>.02){ vec2 u=vec2(p.x,-p.y); c+=A_(u,l)*w.z; vec3 m=N_(u,l); t+=vec3(m.x,-m.y,0.)*w.z; ao+=m.z*w.z; } }
vec3 uvN(vec3 N,vec2 uv,vec2 m){ vec3 a=dFdx(vW),b=dFdy(vW); vec2 s=dFdx(uv),t=dFdy(uv); vec3 p=cross(b,N),q=cross(N,a); vec3 T=p*s.x+q*t.x,B=p*s.y+q*t.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return normalize(N+(T*m.x+B*m.y)*k); }
`;
function 심기(재질, { 정점 = "", 시작 = null, 법선 = null, 앞 = "", 색, 끝 = "", uniforms = {}, defines = {} }) {
  재질.defines = { ...재질.defines, ...defines }; const 열쇠 = JSON.stringify([정점, 시작, 법선, 앞, 색, 끝, defines]); 재질.customProgramCacheKey = () => 열쇠;
  재질.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, 공용, 배열, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + 정점앞 + "uniform float uTime; uniform vec3 uCam; uniform sampler2D uNoise;\n" + 정점).replace("#include <worldpos_vertex>", 정점뒤);
    if (법선) s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", 법선);
    if (시작) s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", 시작);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + 조각앞 + 앞)
      .replace("#include <map_fragment>", "#include <map_fragment>\n gN=normalize(vWN)*(gl_FrontFacing?1.:-1.);\n" + 색)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=gRough;")
      .replace("#include <normal_fragment_begin>", "float faceDirection=1.; vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + 끝);
  };
  return 재질;
}
const 기본 = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });
// 햇빛이 잎을 뚫고 비치는 느낌
const 투과 = (k) => `{ vec3 vd_=normalize(vViewPosition); float b_=pow(max(dot(-vd_,gSunDir),0.),3.)*1.4+.35*max(dot(-normal,gSunDir),0.); reflectedLight.directDiffuse+=gSunCol*diffuseColor.rgb*vec3(1.15,1.25,.45)*b_*${k}; }`;

export const 땅재질 = 심기(기본(), {
  정점: `attribute vec3 cover; varying vec3 vC;`, 시작: `vec3 transformed=position; vC=cover;`, 앞: `varying vec3 vC;
  void lay(float l,float s,float w,float d,inout vec3 c,inout vec3 t,inout float h,inout float ao){ if(w<.01) return; vec2 u=vW.xz*s; vec4 a=A_(u,l); vec3 n=N_(u,l);
    #ifdef FAR2
      vec2 v=mat2(.83,.56,-.56,.83)*vW.xz*s*.23+.37; vec4 a2=A_(v,l); vec3 n2=N_(v,l); float f=mix(.3,.78,smoothstep(5.,55.,d)); a=mix(a,a2,f); n=mix(n,n2,f);
    #endif
    float k=clamp((w*1.9-1.)+ (w*(1.-w)*4.)*(a.a-h)*1.3+.5*(1.-abs(w*2.-1.)),0.,1.); k=w>.985?1.:k; c=mix(c,a.rgb,k); t=mix(t,vec3(n.x,0.,n.y),k); h=mix(h,a.a,k); ao=mix(ao,n.z,k); }`,
  색: `{ float d=length(vW-uCam); vec4 m1=texture2D(uNoise,vW.xz*.0071),m2=texture2D(uNoise,vW.xz*.043); float nz=m2.r*.6+m2.g*.4-.5, sl=1.-gN.y, y=vW.y;
    vec3 c=vec3(0.),t=vec3(0.); float h=0.,ao=1.;
    lay(${층.풀밭}.,.42,1.,d,c,t,h,ao); c*=mix(vec3(.72,.82,.7),vec3(1.35,1.18,.95),smoothstep(.3,.7,m1.r)); 
    lay(${층.숲바닥}.,.36,smoothstep(.25,.8,vC.y+nz*.7),d,c,t,h,ao);
    lay(${층.흙}.,.4,clamp(max(vC.z*1.3,smoothstep(.16,.30,sl+nz*.22)*.9*(1.-vC.x*.5)+smoothstep(.62,.8,m2.b)*.5*(1.-vC.y)),0.,1.),d,c,t,h,ao);
    lay(${층.모래}.,.3,smoothstep(2.5,1.3,y+nz*1.8)*(1.-vC.z*.6),d,c,t,h,ao);
    float rk=max(smoothstep(.27,.42,sl+nz*.2),smoothstep(70.,98.,y+nz*40.)*.96)*(1.-vC.z*.7); if(rk>.01){ vec4 a,b; vec3 n,n2; float o,o2; tri(vW*.14,gN,${층.바위}.,a,n,o); tri(vW*.031+.3,gN,${층.바위}.,b,n2,o2); float f=mix(.4,.7,smoothstep(10.,80.,d)); a=mix(a,b,f); n=n*(1.-f*.6)+n2*.9; float k=smoothstep(.3,.7,rk+(a.a-h)*.5*(1.-abs(rk*2.-1.))); c=mix(c,a.rgb*(.8+.45*m1.g),k); t=mix(t,n,k); ao=mix(ao,mix(o,o2,f),k); }
    float sn=smoothstep(98.,122.,y+nz*46.)*smoothstep(.46,.3,sl+nz*.15); if(sn>.01){ vec3 b=c; lay(${층.눈}.,.2,sn,d,c,t,h,ao); }
    float wet=smoothstep(.75,.1,y+nz*.5); c*=mix(1.,.5,wet); gRough=mix(mix(.96,.82,rk),.38,wet*(1.-smoothstep(-.2,-1.,y))); gRough=mix(gRough,.7,sn);
    c*=mix(.82,1.16,m2.r)*mix(1.,ao,.75); diffuseColor.rgb=c; gN=normalize(gN+(t-gN*dot(t,gN))*mix(1.05,.55,smoothstep(20.,120.,d))); }`,
  defines: { FAR2: 1 },
});
땅재질.side = THREE.FrontSide;
export const 바위재질 = 심기(기본(), { 색: `{ vec4 a,b; vec3 n,n2; float o,o2; float d=length(vW-uCam); tri(vW*.33,gN,${층.바위}.,a,n,o); tri(vW*.09,gN,${층.바위}.,b,n2,o2); vec4 m=texture2D(uNoise,vW.xz*.021); vec3 c=mix(a.rgb,b.rgb,.45)*(.75+.6*m.r); vec3 t=n+n2*.7;
  float ms=smoothstep(.75,1.15,gN.y+(a.a-.5)*.7+(m.g-.5)*1.4)*smoothstep(1.5,3.,vW.y)*smoothstep(100.,70.,vW.y); if(ms>.01){ vec4 g=A_(vW.xz*.6,${층.풀밭}.); c=mix(c,g.rgb*vec3(.75,.9,.6),ms*.85); t*=1.-ms*.5; } 
  float sn=smoothstep(98.,112.,vW.y)*smoothstep(.35,.7,gN.y); c=mix(c,vec3(.8,.85,.92),sn); float wet=smoothstep(.7,.1,vW.y); c*=mix(1.,.5,wet)*mix(1.,o,.8); gRough=mix(.9,.35,wet); diffuseColor.rgb=c; gN=normalize(gN+(t-gN*dot(t,gN))*1.1); }` });
const 흔들림 = `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { vec3 o_=instanceMatrix[3].xyz; float h_=max(position.y,0.); float g_=texture2D(uNoise,o_.xz*.006+uTime*.014).r; float a_=(g_-.28)*SWAY*h_*h_; transformed.x+=a_*(.8+.3*sin(uTime*1.7+o_.x)); transformed.z+=a_*.4*sin(uTime*1.3+o_.z);
    #ifdef LEAF
      float f_=uTime*3.1+dot(position,vec3(2.1,1.3,1.7)); transformed+=normal*sin(f_)*.022*(.4+g_*1.6); transformed.y+=cos(f_*.8)*.02*g_;
    #endif
  }
  #endif`;
export const 껍질재질 = 심기(기본({ vertexColors: false }), { 정점: "varying vec2 vU;", 시작: 흔들림 + "\n vU=uv;", 앞: "varying vec2 vU;", 색: `{ vec4 a=A_(vU,${층.나무껍질}.); vec3 m=N_(vU,${층.나무껍질}.); float n=texture2D(uNoise,vW.xz*.09+vW.y*.05).r; diffuseColor.rgb=a.rgb*mix(.75,1.3,n)*mix(1.,m.z,.7); gRough=.93; gN=uvN(gN,vU,m.xy*1.2); }`, defines: { SWAY: "0.0016" } });
export const 판자재질 = 심기(기본({ vertexColors: true }), { 정점: "varying vec2 vU;", 시작: "vec3 transformed=position; vU=uv;", 앞: "varying vec2 vU;", 색: `{ vec4 a=A_(vU,${층.나무판자}.); vec3 m=N_(vU,${층.나무판자}.); diffuseColor.rgb=a.rgb*vColor*mix(1.,m.z,.6); gRough=.78; gN=uvN(gN,vU,m.xy*.9); }` });
export const 돌재질 = 심기(기본(), { 정점: "varying vec3 vP;", 시작: "vec3 transformed=position; vP=position;", 앞: "varying vec3 vP;", 색: `{ vec4 a; vec3 n; float o; tri(vP*.6,gN,${층.바위}.,a,n,o); diffuseColor.rgb*=a.rgb*o*1.3; gRough=.85; gN=normalize(gN+n-gN*dot(n,gN)); }` });

// ── 잎 그림: 캔버스에 바늘잎, 넓은잎, 고사리를 그린다 ──
function 난수(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function 잎그림(종류) {
  const n = 1024, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), r = 난수(5); g.lineCap = "round";
  const 색 = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;
  if (종류 === "전나무") {
    const 가지 = (x, y, a, L, 깊이) => { const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L; const 잔 = 깊이 < 2 ? Math.floor(L / (깊이 ? 26 : 30)) : 0;
      for (let i = 1; i <= 잔; i++) { const t = i / (잔 + 0.6), px = x + (ex - x) * t, py = y + (ey - y) * t; for (const s of [-1, 1]) 가지(px, py, a + s * (0.75 + r() * 0.25), (깊이 ? 60 : 300) * (1 - t * 0.8) * (0.75 + r() * 0.35), 깊이 + 1); }
      g.strokeStyle = 색(24, 28, 17); g.lineWidth = [9, 4, 2.5][깊이]; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
      const m = Math.floor(L / 2.1); for (let i = 0; i < m; i++) { const t = i / m, px = x + (ex - x) * t, py = y + (ey - y) * t; for (const s of [-1, 1]) { const b = a + s * (0.55 + r() * 0.6), q = 15 + r() * 11; g.strokeStyle = 색(92 + r() * 26, 26 + r() * 16, 12 + r() * 17 + t * 5); g.lineWidth = 1.7; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * q, py + Math.sin(b) * q); g.stroke(); } } };
    가지(n / 2, n - 6, -Math.PI / 2, n * 0.93, 0);
  } else if (종류 === "참나무") {
    const 잎 = (x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); const l = 15 + r() * 15, h = 74 + r() * 26; const q = g.createLinearGradient(0, 0, s, 0); q.addColorStop(0, 색(h, 42, l * 0.8)); q.addColorStop(1, 색(h, 46, l * 1.15)); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 10; i++) { const t = i / 10; g.lineTo(s * t, -Math.sin(Math.PI * Math.pow(t, 0.8)) * s * 0.27 * (1 + 0.16 * Math.sin(i * 2.6))); } for (let i = 10; i >= 0; i--) { const t = i / 10; g.lineTo(s * t, Math.sin(Math.PI * Math.pow(t, 0.8)) * s * 0.27 * (1 + 0.16 * Math.sin(i * 2.6))); } g.fill(); g.strokeStyle = 색(h - 8, 38, l * 1.6); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 0.95, 0); g.stroke(); g.restore(); };
    for (let k = 0; k < 15; k++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.9, L = n * (0.3 + r() * 0.3), x0 = n / 2, y0 = n * 0.62; const ex = x0 + Math.cos(a) * L * 0.95, ey = y0 + Math.sin(a) * L; g.strokeStyle = 색(28, 25, 20); g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.stroke();
      for (let i = 0; i < 20; i++) { const t = 0.12 + r() * 0.9; 잎(x0 + (ex - x0) * t, y0 + (ey - y0) * t, a + (r() - 0.5) * 2.7, 66 + r() * 40); } }
  } else { // 고사리
    for (let i = 0; i < 46; i++) { const t = i / 46, y = n - 20 - t * (n - 50), w = Math.sin(Math.PI * Math.pow(t * 0.94 + 0.05, 0.62)) * n * 0.46; for (const s of [-1, 1]) { const m = 15; for (let j = 0; j < m; j++) { const u = j / m, px = n / 2 + s * w * u, py = y - w * u * 0.3, q = 30 * (1 - u * 0.72) * (0.4 + w / n * 1.5); g.fillStyle = 색(84 + r() * 18, 42, 15 + r() * 10 + u * 5); for (const e of [-1, 1]) { g.beginPath(); g.ellipse(px + s * 4, py + e * q * 0.5, 6.5, q * 0.6, s * 0.35 * e, 0, 7); g.fill(); } } g.strokeStyle = 색(70, 35, 22); g.lineWidth = 2.5; g.beginPath(); g.moveTo(n / 2, y); g.lineTo(n / 2 + s * w, y - w * 0.3); g.stroke(); } }
    g.strokeStyle = 색(52, 35, 22); g.lineWidth = 9; g.beginPath(); g.moveTo(n / 2, n); g.lineTo(n / 2, 30); g.stroke();
  }
  // 투명한 곳에도 잎 색을 깔아 두면 가장자리가 하얗게 뜨지 않는다
  const d = g.getImageData(0, 0, n, n), p = d.data; let R = 0, G = 0, B = 0, k = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200) { R += p[i]; G += p[i + 1]; B += p[i + 2]; k++; } R /= k; G /= k; B /= k;
  for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; p[i] = p[i] * a + R * (1 - a); p[i + 1] = p[i + 1] * a + G * (1 - a); p[i + 2] = p[i + 2] * a + B * (1 - a); }
  const t = new THREE.DataTexture(new Uint8Array(p.buffer), n, n); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.flipY = true; t.needsUpdate = true; t.평균 = [R / 255, G / 255, B / 255].map((v) => Math.pow(v, 2.2)); return t;
}
const 잎재질 = (map, k, sway, a2c) => 심기(기본({ map, alphaTest: 0.42, side: THREE.DoubleSide, alphaToCoverage: a2c }), {
  정점: "attribute float shade; varying float vS;", 시작: 흔들림 + "\n vS=shade;", 앞: "varying float vS;",
  색: `{ gN=normalize(vWN); vec2 tx_=vMapUv*1024.; float mp_=max(0.,.5*log2(max(dot(dFdx(tx_),dFdx(tx_)),dot(dFdy(tx_),dFdy(tx_))))); diffuseColor.a*=1.+mp_*.28; float n=texture2D(uNoise,vW.xz*.017).g; diffuseColor.rgb*=vS*mix(vec3(.8,.9,.75),vec3(1.35,1.15,.85),n)*1.25; gRough=.62; }`,
  끝: 투과(k), defines: { LEAF: 1, SWAY: sway },
});

// ── 모양 만들기 ──
export function 합치기(목록) { // 여러 모양을 하나로 합쳐 그리기 횟수를 줄인다
  const 이름들 = Object.keys(목록[0].attributes), g = new THREE.BufferGeometry(); let 수 = 0, 색인 = [];
  for (const q of 목록) { const n = q.attributes.position.count; if (q.index) for (const i of q.index.array) 색인.push(i + 수); else for (let i = 0; i < n; i++) 색인.push(i + 수); 수 += n; }
  for (const k of 이름들) { const s = 목록[0].attributes[k].itemSize, a = new Float32Array(수 * s); let o = 0; for (const q of 목록) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, s)); }
  g.setIndex(색인); return g;
}
function 관(점들, 굵기들, 면, uv배) { // 점들을 따라 휘어지는 나무줄기
  const P = [], N = [], U = [], I = []; let 길이 = 0;
  for (let i = 0; i < 점들.length; i++) { const d = 점들[Math.min(i + 1, 점들.length - 1)].clone().sub(점들[Math.max(0, i - 1)]).normalize(), a = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), s = a.cross(d).normalize(), t = d.clone().cross(s); if (i) 길이 += 점들[i].distanceTo(점들[i - 1]);
    const 감 = Math.max(1, Math.round(굵기들[0] * 6.28 / uv배)); for (let k = 0; k <= 면; k++) { const q = k / 면 * 6.2832, n = s.clone().multiplyScalar(Math.cos(q)).addScaledVector(t, Math.sin(q)); const p = 점들[i].clone().addScaledVector(n, 굵기들[i]); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(k / 면 * 감, 길이 / uv배); }
    if (i) for (let k = 0; k < 면; k++) { const a0 = (i - 1) * (면 + 1) + k, b0 = a0 + 면 + 1; I.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
class 잎모음 { // 잎 그림이 붙은 얇은 판들을 모은다
  constructor() { this.P = []; this.N = []; this.U = []; this.S = []; this.I = []; }
  판(o, 위, 옆, 길이, 폭, 처짐, 단, 법선함수, 그늘) { const b = this.P.length / 3; for (let i = 0; i <= 단; i++) { const t = i / 단, c = o.clone().addScaledVector(위, 길이 * t); c.y -= 처짐 * t * t; for (const s of [-0.5, 0.5]) { const p = c.clone().addScaledVector(옆, s * 폭), n = 법선함수(p); this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(s + 0.5, t); this.S.push(그늘(p)); } if (i) { const k = b + i * 2; this.I.push(k - 2, k - 1, k, k, k - 1, k + 1); } } }
  모양() { const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute("position", new F(this.P, 3)); g.setAttribute("normal", new F(this.N, 3)); g.setAttribute("uv", new F(this.U, 2)); g.setAttribute("shade", new F(this.S, 1)); g.setIndex(this.I); return g; }
}
function 전나무만들기(씨) {
  const r = 난수(씨), H = 16.5, 점 = [], 굵 = [], 기울 = (r() - 0.5) * 0.5; for (let i = 0; i <= 8; i++) { const t = i / 8; 점.push(V(기울 * t * t + Math.sin(t * 5 + 씨) * 0.06, H * t - (i ? 0 : 0.7), Math.cos(t * 4) * 0.05)); 굵.push(0.27 * (1 - t * 0.96) + (i ? 0 : 0.14)); }
  const 줄 = [관(점, 굵, 9, 1.1)], 잎 = new 잎모음(); let y = 1.5 + r() * 1.2;
  while (y < H - 0.2) { const t = y / H, L = (Math.pow(1 - t, 0.82) * 3.9 + 0.28) * (0.85 + r() * 0.25), n = t > 0.85 ? 4 : 6, a0 = r() * 6.28; const cx = 기울 * t * t;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.2832 + (r() - 0.5) * 0.5, l = L * (0.75 + r() * 0.4), 들 = THREE.MathUtils.lerp(-0.16, 0.65, t) + (r() - 0.5) * 0.15; const d = V(Math.cos(a) * Math.cos(들), Math.sin(들), Math.sin(a) * Math.cos(들)), 옆 = V(-Math.sin(a), 0, Math.cos(a)), o = V(cx, y + (r() - 0.5) * 0.3, 0);
      const 법 = (p) => V(p.x - cx, (p.y - y) * 0.6 + 1.5 - t, p.z).normalize(), 그 = (p) => 0.42 + 0.62 * Math.min(1, Math.hypot(p.x - cx, p.z) / (L * 0.9));
      const 비 = (r() - 0.5) * 0.7, 옆2 = 옆.clone().multiplyScalar(Math.cos(비)).addScaledVector(V(0, 1, 0), Math.sin(비)); 잎.판(o, d, 옆2, l, l * 0.72, l * 0.14, 3, 법, 그); 잎.판(o, d, 옆2.clone().cross(d).normalize().lerp(옆2, 0.35).normalize(), l * 0.94, l * 0.5, l * 0.16, 2, 법, 그); }
    y += 0.34 + (1 - t) * 0.28; }
  return { 줄기: 합치기(줄), 잎: 잎.모양() };
}
function 참나무만들기(씨) {
  const r = 난수(씨 * 31), 줄 = [], 끝 = [], 잎 = new 잎모음(), 중심 = V(0, 6.6, 0);
  const 가지 = (p, d, L, R, 깊) => { const 점 = [p.clone()], 굵 = [R * (깊 ? 1 : 1.5)], n = 깊 ? 4 : 5; let q = p.clone(), e = d.clone(); for (let i = 1; i <= n; i++) { e.add(V((r() - 0.5) * 0.42, 깊 ? 0.1 : 0.05, (r() - 0.5) * 0.42)).normalize(); q = q.clone().addScaledVector(e, L / n); 점.push(q); 굵.push(R * (1 - i / n * 0.5)); if (깊 >= 2) 끝.push(q.clone()); } 줄.push(관(점, 굵, [10, 7, 5, 4][깊], 1.1));
    if (깊 < 3) { const m = [5, 3, 3][깊], a0 = r() * 6.28; for (let i = 0; i < m; i++) { const a = a0 + i / m * 6.2832 + (r() - 0.5) * 0.7, 벌 = 깊 ? 0.55 + r() * 0.45 : 0.5 + r() * 0.5; const s = V(Math.cos(a), 0, Math.sin(a)); const nd = e.clone().multiplyScalar(Math.cos(벌)).addScaledVector(s, Math.sin(벌)).normalize(); 가지(점[n - (i % 2 && 깊 ? 1 : 0)], nd, L * (0.62 + r() * 0.2), R * 0.52, 깊 + 1); } } };
  가지(V(0, -0.6, 0), V((r() - 0.5) * 0.15, 1, (r() - 0.5) * 0.15), 3.7, 0.3, 0);
  for (const q of 끝) for (let k = 0; k < 2; k++) { const a = r() * 6.28, b = (r() - 0.35) * 1.6, 위 = V(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), 옆 = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(위).normalize(), s = 1.5 + r() * 0.8; const 법 = (p) => p.clone().sub(중심).add(V(0, 1.6, 0)).normalize(), 그 = (p) => { const d = p.clone().sub(중심); return THREE.MathUtils.clamp(0.34 + d.length() * 0.13 + d.y * 0.05, 0.35, 1.12); }; 잎.판(q.clone().addScaledVector(위, -s * 0.42), 위, 옆, s, s, 0.1, 1, 법, 그); }
  return { 줄기: 합치기(줄), 잎: 잎.모양() };
}
function 덤불만들기(씨) { const r = 난수(씨 * 77), 잎 = new 잎모음(); for (let i = 0; i < 34; i++) { const a = r() * 6.28, b = 0.25 + r() * 1.2, 위 = V(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), 옆 = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(위).normalize(), s = 0.75 + r() * 0.35; 잎.판(위.clone().multiplyScalar(0.12 + r() * 0.42).setY(r() * 0.35), 위, 옆, s, s, 0.08, 1, (p) => p.clone().add(V(0, 0.3, 0)).normalize(), (p) => 0.35 + Math.max(0, p.y) * 0.62); } return 잎.모양(); }
function 고사리만들기(씨) { const r = 난수(씨 * 57), 잎 = new 잎모음(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + r() * 0.5, b = 0.65 + r() * 0.5, L = 0.75 + r() * 0.35; 잎.판(V(0, -0.03, 0), V(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), V(-Math.sin(a), 0, Math.cos(a)), L, L * 0.5, L * 0.62, 5, () => V(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(), (p) => 0.45 + Math.hypot(p.x, p.z) * 0.75); } return 잎.모양(); }
function 굴곡(d, k) { // 진짜 바위를 본뜬 지도에서 그 방향의 튀어나온 정도를 읽는다
  const u = ((Math.atan2(d.z, d.x) + Math.PI) / 6.28319) * 128 - 0.5, v = (Math.acos(Math.max(-1, Math.min(1, d.y))) / Math.PI) * 64 - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, R = (x, y) => 모델.바위[k * 8192 + Math.max(0, Math.min(63, y)) * 128 + ((x + 128) % 128)] / 65535;
  return (R(i, j) * (1 - a) + R(i + 1, j) * a) * (1 - b) + (R(i, j + 1) * (1 - a) + R(i + 1, j + 1) * a) * b;
}
function 바위만들기(씨, 세밀) {
  const g = new THREE.IcosahedronGeometry(1, 세밀), p = g.attributes.position, r = 난수(씨 * 13), 면 = []; for (let i = 0; i < 11; i++) 면.push([V(r() - 0.5, r() - 0.35, r() - 0.5).normalize(), 0.58 + r() * 0.3]);
  const 늘 = V(1 + r() * 0.5, 0.65 + r() * 0.3, 0.85 + r() * 0.3), q = V(0, 0, 0), 모음 = new Map();
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).normalize(); const o = q.clone(); let d = 1; if (모델.바위) d = 굴곡(q, 씨 > 2 ? 1 : 0); else for (const [n, k] of 면) { const e = q.dot(n); if (e > 0.01) d = Math.min(d, THREE.MathUtils.lerp(k / e, d, 0.1)); } d += (Math.sin(o.x * 7 + 씨) * Math.sin(o.y * 8 + 1) * Math.sin(o.z * 6 + 2)) * 0.045 + Math.sin(o.x * 19 + o.y * 13) * Math.sin(o.z * 17 + o.y * 7) * 0.014; q.multiplyScalar(d).multiply(늘); p.setXYZ(i, q.x, q.y, q.z); }
  if (모델.바위) { g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(V(0, 0, 0)), s = b.getSize(V(0, 0, 0)); g.translate(-c.x, -c.y, -c.z); g.scale(2.1 / s.x, (1.35 + r() * 0.25) / s.y, 2.0 / s.z); }
  g.computeVertexNormals(); const n = g.attributes.normal, 열 = (i) => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
  for (let i = 0; i < p.count; i++) { const k = 열(i); if (!모음.has(k)) 모음.set(k, V(0, 0, 0)); 모음.get(k).add(q.fromBufferAttribute(n, i)); } for (let i = 0; i < p.count; i++) { q.copy(모음.get(열(i))).normalize(); n.setXYZ(i, q.x, q.y, q.z); } return g;
}

// ── 먼 나무는 미리 찍어 둔 사진(여덟 방향)으로 바꿔서 빠르게 그린다 ──
const 폭높이 = [[9.6, 17.4], [13, 13]];
function 나무사진찍기(r, 변형들, 그림들) {
  const w = 256, h = 384, 줄수 = 변형들.length, 옵션 = { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 };
  const 색판 = new THREE.WebGLRenderTarget(w * 8, h * 줄수, 옵션), 법판 = new THREE.WebGLRenderTarget(w * 8, h * 줄수, 옵션), 장면 = new THREE.Scene(), 카 = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 60), 옛색 = r.getClearColor(new THREE.Color()).clone(), 옛a = r.getClearAlpha();
  const 만들기 = (map, 법) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, ...배열, ...공용 }, side: THREE.DoubleSide, vertexShader: `${map ? "attribute float shade;" : ""} varying vec2 vU; varying vec3 vN; varying float vS; void main(){ vU=uv; vN=normal; vS=${map ? "shade" : "1."}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `precision highp sampler2DArray; uniform sampler2D map; uniform sampler2DArray uAlb; varying vec2 vU; varying vec3 vN; varying float vS; void main(){ vec3 c; ${map ? "vec4 t=texture2D(map,vU); if(t.a<.35) discard; c=t.rgb*vS*1.25;" : `c=texture(uAlb,vec3(vU,${층.나무껍질}.)).rgb; c*=c;`} gl_FragColor=vec4(${법 ? "normalize(vN)*.5+.5" : "sqrt(c)"},1.); }` });
  r.autoClear = false;
  for (const 법 of [false, true]) { const 판 = 법 ? 법판 : 색판; 변형들.forEach((v, j) => { const 평 = 그림들[v.종].평균; if (!j) { r.setClearColor(법 ? new THREE.Color(0.5, 0.8, 0.5) : new THREE.Color().setRGB(...평.map(Math.sqrt)), 0); 판.scissorTest = false; r.setRenderTarget(판); r.clear(); }
    장면.clear(); 장면.add(new THREE.Mesh(v.줄기, 만들기(null, 법)), new THREE.Mesh(v.잎, 만들기(그림들[v.종], 법))); const [W, H] = 폭높이[v.종]; 카.left = -W / 2; 카.right = W / 2; 카.top = H; 카.bottom = 0; 카.updateProjectionMatrix();
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832; 카.position.set(Math.sin(a) * 30, 0, Math.cos(a) * 30); 카.rotation.set(0, a, 0); 판.viewport.set(k * w, j * h, w, h); r.setRenderTarget(판); r.render(장면, 카); } }); 판.viewport.set(0, 0, w * 8, h * 줄수); }
  r.autoClear = true; r.setRenderTarget(null); r.setClearColor(옛색, 옛a); return { 색: 색판.texture, 법: 법판.texture, 줄수 };
}
function 사진나무재질(사진, a2c) {
  const u = { tC: { value: 사진.색 }, tN: { value: 사진.법 } }, 정점 = `attribute vec4 aP; attribute vec2 aI; varying vec2 vT; varying float vY;`;
  const 자리 = (깊이) => `vec3 dir=${깊이 ? "vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])" : "uCam-aP.xyz"}; dir.y=0.; dir=normalize(dir); vec2 wh=aI.y<${전변형}.?vec2(${폭높이[0].map((v) => v.toFixed(2))}):vec2(${폭높이[1].map((v) => v.toFixed(2))}); vec3 transformed=aP.xyz+(vec3(dir.z,0.,-dir.x)*position.x*wh.x+vec3(0.,position.y*wh.y,0.))*aP.w; float k_=mod(floor((atan(dir.x,dir.z)-aI.x)/6.2831853*8.+.5),8.); vT=vec2((k_+position.x+.5)/8.,(aI.y+clamp(position.y,.004,.996))/${사진.줄수}.); vY=aI.x;`;
  const m = 심기(기본({ alphaTest: 0.5, alphaToCoverage: a2c, side: THREE.DoubleSide }), { 정점, 법선: "vec3 objectNormal=vec3(0.,1.,0.);", 시작: 자리(false), 앞: "uniform sampler2D tC,tN; varying vec2 vT; varying float vY;", uniforms: u,
    색: `{ vec4 c=texture2D(tC,vT); vec2 s_=vT*vec2(2048.,${사진.줄수 * 384}.); float mp_=max(0.,.5*log2(max(dot(dFdx(s_),dFdx(s_)),dot(dFdy(s_),dFdy(s_))))); diffuseColor.a=c.a*(1.+mp_*.3); float n=texture2D(uNoise,vW.xz*.017).g; diffuseColor.rgb=c.rgb*c.rgb*mix(vec3(.8,.9,.75),vec3(1.35,1.15,.85),n); vec3 q=texture2D(tN,vT).rgb*2.-1.; float a=cos(vY),b=sin(vY); gN=normalize(vec3(q.x*a+q.z*b,q.y,-q.x*b+q.z*a)); gRough=.75; }`, 끝: 투과("0.5") });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, 공용); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uCam;" + 정점).replace("#include <begin_vertex>", 자리(true)); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tC; varying vec2 vT;").replace("#include <map_fragment>", "if(texture2D(tC,vT).a<.45) discard;"); };
  return [m, d];
}
const 전변형 = 3, 참변형 = 3;

// ── 나무와 바위를 한꺼번에 관리 ──
export class 숲 {
  constructor(r, 장면, 품질) {
    this.품질 = 품질; this.장면 = 장면; const a2c = 품질.계단줄이기 > 0; const 그림 = [잎그림("전나무"), 잎그림("참나무"), 잎그림("고사리")];
    this.변형 = []; for (let i = 0; i < 전변형; i++) this.변형.push({ 종: 0, ...전나무만들기(i + 3) }); for (let i = 0; i < 참변형; i++) this.변형.push({ 종: 1, ...참나무만들기(i + 5) });
    const 잎M = [잎재질(그림[0], "0.55", "0.0016", a2c), 잎재질(그림[1], "0.8", "0.0016", a2c), 잎재질(그림[2], "0.9", "0.03", a2c), 잎재질(그림[1], "0.8", "0.02", a2c)]; this.잎M = 잎M;
    const 묶음 = (g, m, n, 그림자 = true) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.castShadow = 그림자; q.receiveShadow = true; q.count = 0; 장면.add(q); return q; };
    for (const v of this.변형) { v.a = 묶음(v.줄기, 껍질재질, 700); v.b = 묶음(v.잎, 잎M[v.종], 700); v.b.instanceMatrix = v.a.instanceMatrix; }
    this.바위들 = [1, 2, 3, 4].map((s) => [묶음(바위만들기(s, 15), 바위재질, 400), 묶음(바위만들기(s, 4), 바위재질, 2500)]);
    this.덤불들 = [1, 2].map((s) => 묶음(덤불만들기(s), 잎M[3], 900)); const 풀잎 = (m, 배) => { const t = 잎재질(m.그림, "0.9", "0.03", a2c); return m.모양.map((g) => 묶음(g.scale(배, 배, 배), t, 400, false)); };
    this.고사리들 = 모델.고사리 ? [...풀잎(모델.고사리, 1.9), ...풀잎(모델.들풀, 1.5)] : [1, 2].map((s) => 묶음(고사리만들기(s), 잎M[2], 900, false));
    const 사진 = 나무사진찍기(r, this.변형, 그림), [m, d] = 사진나무재질(사진, a2c), g = new THREE.InstancedBufferGeometry(), 최대 = 30000; this.최대 = 최대;
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(최대 * 4), 4); this.aI = new THREE.InstancedBufferAttribute(new Float32Array(최대 * 2), 2); g.setAttribute("aP", this.aP); g.setAttribute("aI", this.aI); g.instanceCount = 0;
    this.먼 = new THREE.Mesh(g, m); this.먼.customDepthMaterial = d; this.먼.frustumCulled = false; this.먼.castShadow = true; this.먼.receiveShadow = true; 장면.add(this.먼); this.행렬 = new THREE.Matrix4(); this.회전 = new THREE.Quaternion();
  }
  변형번호(종류, 모양) { return 종류 === 물체.전나무 ? 모양 % 전변형 : 전변형 + 모양 % 참변형; }
  행렬만들기(o, 넣을) { return 넣을.compose(V(o.x, o.종류 === 물체.바위 ? o.y - o.크기 * 0.12 : o.y, o.z), this.회전.setFromAxisAngle(V(0, 1, 0), o.각도), V(o.크기, o.크기, o.크기)); }
  다시심기(조각들, 카) { // 가까운 나무는 진짜 모양, 먼 나무는 사진으로 나눈다
    const D = this.품질.나무거리, D2 = D * D, 넣기 = (m, o) => { if (m.count < m.instanceMatrix.count) { this.행렬만들기(o, this.행렬).toArray(m.instanceMatrix.array, m.count * 16); m.count++; } }; const 모두 = [...this.변형.map((v) => v.a), ...this.바위들.flat(), ...this.덤불들, ...this.고사리들]; for (const m of 모두) m.count = 0; let n = 0;
    for (const c of 조각들) for (const o of c.물체) { const d = (o.x - 카.x) ** 2 + (o.z - 카.z) ** 2;
      if (o.종류 <= 1) { const v = this.변형번호(o.종류, o.모양); if (d < D2) 넣기(this.변형[v].a, o); else if (n < this.최대) { this.aP.setXYZW(n, o.x, o.y, o.z, o.크기); this.aI.setXY(n, o.각도, v); n++; } }
      else if (o.종류 === 물체.바위) { if (d < D2 * 0.5) 넣기(this.바위들[o.모양 % 4][0], o); else if (d < (o.크기 * 400) ** 2) 넣기(this.바위들[o.모양 % 4][1], o); }
      else if (o.종류 === 물체.덤불) { if (d < D2 * 1.3) 넣기(this.덤불들[o.모양 % 2], o); } else if (d < D2 * 0.6) 넣기(this.고사리들[o.모양 % this.고사리들.length], o); }
    for (const m of 모두) m.instanceMatrix.needsUpdate = true; for (const v of this.변형) v.b.count = v.a.count; this.먼.geometry.instanceCount = n; this.aP.needsUpdate = this.aI.needsUpdate = true;
  }
  쓰러질나무(o) { // 베어진 나무 한 그루를 따로 꺼내 넘어뜨릴 수 있게 한다
    const v = this.변형[this.변형번호(o.종류, o.모양)], g = new THREE.Group(); for (const [q, m] of [[v.줄기, 껍질재질], [v.잎, this.잎M[v.종]]]) { const k = new THREE.InstancedMesh(q, m, 1); k.setMatrixAt(0, new THREE.Matrix4().compose(V(0, 0, 0), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), o.각도), V(o.크기, o.크기, o.크기))); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; g.add(k); } g.position.set(o.x, o.y, o.z); return g;
  }
}

// ── 풀과 들꽃: 카메라 둘레에만 심고, 걸어가면 따라온다 ──
export class 풀밭 {
  constructor(장면, 품질) {
    this.지도값 = new Float32Array(256 * 256 * 4); this.지도 = new THREE.DataTexture(this.지도값, 256, 256, THREE.RGBAFormat, THREE.FloatType); this.지도.needsUpdate = true; this.행렬 = { value: new THREE.Matrix4() }; const r = 난수(9);
    const 포기 = (잎수, 마디, 높이, 폭, 퍼짐) => { const P = [], U = [], N = [], I = []; for (let b = 0; b < 잎수; b++) { const a = r() * 6.28, q = Math.sqrt(r()) * 퍼짐, x = Math.cos(a) * q, z = Math.sin(a) * q, f = r() * 6.28, h = 높이 * (0.55 + r() * 0.65), 휨 = (0.25 + r() * 0.75) * h * 0.75, k = P.length / 3, id = r(); for (let i = 0; i <= 마디; i++) { const t = i / 마디, w = 폭 * (1 - Math.pow(t, 1.7)) * 0.5 + 0.0006, y = h * t * (1 - 0.22 * t), o = 휨 * t * t; for (const s of i === 마디 ? [0] : [-1, 1]) { P.push(x + Math.cos(f) * o - Math.sin(f) * w * s, y, z + Math.sin(f) * o + Math.cos(f) * w * s); N.push(Math.cos(f) * -0.6 - Math.sin(f) * s * 0.6, 0.7, Math.sin(f) * -0.6 + Math.cos(f) * s * 0.6); U.push(id, t); } if (i) { const c = k + (i - 1) * 2; if (i === 마디) I.push(c, c + 1, c + 2); else I.push(c, c + 1, c + 2, c + 2, c + 1, c + 3); } } } return [P, N, U, I]; };
    const 꽃 = () => { const P = [], N = [], U = [], I = []; for (let b = 0; b < 3; b++) { const x = (r() - 0.5) * 0.35, z = (r() - 0.5) * 0.35, h = 0.3 + r() * 0.2, k = P.length / 3; P.push(x - 0.004, 0, z, x + 0.004, 0, z, x, h, z); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); U.push(0.5, 0, 0.5, 0, 0.5, 0.6); I.push(k, k + 1, k + 2); for (let p = 0; p < 7; p++) { const a = p / 7 * 6.2832, c = P.length / 3, R = 0.038 + r() * 0.01; P.push(x, h, z, x + Math.cos(a - 0.36) * R, h + 0.012, z + Math.sin(a - 0.36) * R, x + Math.cos(a) * R * 1.3, h + 0.008, z + Math.sin(a) * R * 1.3, x + Math.cos(a + 0.36) * R, h + 0.012, z + Math.sin(a + 0.36) * R); for (let j = 0; j < 4; j++) { N.push(0, 1, 0); U.push(0.5, j ? 2 : 1.5); } I.push(c, c + 1, c + 2, c, c + 2, c + 3); } } return [P, N, U, I]; };
    const 심 = (모양, 수, 거리, 꽃인가) => { const g = new THREE.InstancedBufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute("position", new F(모양[0], 3)); g.setAttribute("normal", new F(모양[1], 3)); g.setAttribute("uv", new F(모양[2], 2)); g.setIndex(모양[3]); const d = new Float32Array(수 * 4); for (let i = 0; i < d.length; i++) d[i] = r(); g.setAttribute("inst", new THREE.InstancedBufferAttribute(d, 4)); g.instanceCount = 수;
      const m = 심기(기본({ side: THREE.DoubleSide }), { 정점: `attribute vec4 inst; uniform sampler2D uMap; uniform mat4 uVP; varying vec4 vG; vec4 G_(vec2 p){ return texelFetch(uMap,ivec2(mod(floor(p+.5),256.)),0); }`, 법선: `float S_=${(거리 * 2).toFixed(1)}; vec2 p_=uCam.xz+mod(inst.xy*S_-uCam.xz+S_*.5,S_)-S_*.5; float d_=length(p_-uCam.xz)/(S_*.5);
          vec2 b_=floor(p_),f_=p_-b_; vec4 g00=G_(b_),g10=G_(b_+vec2(1.,0.)),g01=G_(b_+vec2(0.,1.)),g11=G_(b_+vec2(1.,1.)); vec4 g_=mix(mix(g00,g10,f_.x),mix(g01,g11,f_.x),f_.y); vec3 n_=normalize(vec3(g00.x-g10.x,1.,g00.x-g01.x)); vec3 nz_=texture2D(uNoise,p_*.021).rgb;
          float a_=inst.w*6.2832,c_=cos(a_),s_=sin(a_); mat2 m_=mat2(c_,s_,-s_,c_); vec3 objectNormal=normal; objectNormal.xz=m_*normal.xz; objectNormal=normalize(n_+objectNormal*${꽃인가 ? ".1" : ".45"});
          float want_=g_.y*(1.-smoothstep(.55,1.,d_))${꽃인가 ? "*smoothstep(.55,.72,nz_.r)*.6" : "*mix(.55,1.,smoothstep(.3,.5,nz_.g))"}; float sc_=smoothstep(0.,.18,want_-inst.z*.98)*(.5+.75*nz_.r+.3*inst.w);
          vec4 cp_=uVP*vec4(p_.x,g_.x+.3,p_.y,1.); if(sc_<.01||cp_.w<-1.||abs(cp_.x)>cp_.w*1.15+1.5) sc_=0.;`,
        시작: `vec3 transformed=position; transformed.xz=m_*position.xz*(1.+d_*${꽃인가 ? "0." : "1.6"}); { float w_=texture2D(uNoise,p_*.012+uTime*vec2(.035,.02)).r-.3, q_=texture2D(uNoise,p_*.09+uTime*.05).g-.5; float h_=position.y*position.y; transformed.xz+=vec2(.95,.5)*(w_*1.5+q_*.5)*h_*1.5; transformed.y-=abs(w_)*h_*.35; }
          transformed*=sc_; vec2 away_=p_-uCam.xz; float near_=smoothstep(.7,.1,length(away_)); transformed.y*=1.-near_*.6; transformed+=vec3(p_.x,sc_>0.?g_.x-.02:-9999.,p_.y); vG=vec4(uv,inst.z,nz_.b); `,
        앞: "varying vec4 vG;", 색: 꽃인가 ? `{ gN=normalize(vWN); float k=fract(vG.z*91.7+floor(vG.w*9.)*.37); vec3 p=k<.45?vec3(.85,.83,.78):k<.75?vec3(.85,.6,.06):vec3(.4,.2,.65); diffuseColor.rgb=vG.y<1.?vec3(.07,.13,.03):vG.y<1.7?vec3(.75,.5,.05):p; gRough=.7; }`
          : `{ gN=normalize(vWN); vec3 g=textureLod(uAlb,vec3(.5,.5,0.),10.).rgb; g*=g; float m1=texture2D(uNoise,vW.xz*.0071).r; vec3 b=g*mix(vec3(.72,.82,.7),vec3(1.35,1.18,.95),smoothstep(.3,.7,m1)); vec3 tip=b*mix(vec3(1.5,1.9,1.15),vec3(2.6,2.2,1.3),smoothstep(.55,.95,vG.x)); diffuseColor.rgb=mix(b*.5,tip,vG.y)*mix(.85,1.2,vG.w); gRough=mix(.95,.55,vG.y); }`,
        끝: `reflectedLight.indirectDiffuse*=mix(.45,1.,clamp(vG.y,0.,1.));` + 투과("1.0"), uniforms: { uMap: { value: this.지도 }, uVP: this.행렬 } });
      const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; 장면.add(q); return q; };
    const 수 = 품질.풀, 거 = 품질.풀거리; 심(포기(9, 4, 0.34, 0.011, 0.2), Math.round(수 * 0.45), 거 * 0.3, false); 심(포기(8, 2, 0.36, 0.02, 0.34), Math.round(수 * 0.55), 거, false); 심(꽃(), Math.round(수 * 0.06), 거 * 0.5, true);
  }
  지도고치기(값, cx, cz) { // 카메라 둘레 땅의 높이와 풀의 양을 적어 둔다
    const d = this.지도값, x0 = Math.floor(cx) - 127, z0 = Math.floor(cz) - 127; for (let j = 0; j < 255; j++) { const z = z0 + j, r = ((z % 256) + 256) % 256; for (let i = 0; i < 255; i++) { const x = x0 + i, k = (r * 256 + ((x % 256) + 256) % 256) * 4; 값(x, z, d, k); } } this.지도.needsUpdate = true;
  }
}

// ── 땅 조각 하나를 그릴 수 있는 모양으로 ──
const m1 = 조각 + 1, 색인들 = {};
function 땅색인(s) { // s칸씩 건너뛴 삼각형. 가장자리 아래로 치마를 달아 틈이 보이지 않게 한다
  if (색인들[s]) return 색인들[s]; const I = [], v = (i, j) => j * m1 + i, 치 = m1 * m1; for (let j = 0; j < 조각; j += s) for (let i = 0; i < 조각; i += s) { const a = v(i, j), b = v(i + s, j), c = v(i, j + s), d = v(i + s, j + s); if ((i / s + j / s) % 2) I.push(a, c, b, b, c, d); else I.push(a, c, d, a, d, b); }
  for (let k = 0; k < 조각; k += s) { const 변 = [[v(k + s, 0), v(k, 0), 0, k + s, k], [v(k, 조각), v(k + s, 조각), 1, k, k + s], [v(0, k), v(0, k + s), 2, k, k + s], [v(조각, k + s), v(조각, k), 3, k + s, k]]; for (const [a, b, e, p, q] of 변) { const c = 치 + e * m1 + p, d = 치 + e * m1 + q; I.push(a, c, b, b, c, d); } }
  return (색인들[s] = new THREE.BufferAttribute(new Uint16Array(I), 1));
}
export class 땅조각 {
  constructor(c, 장면) {
    Object.assign(this, c); this.ox = c.cx * 조각; this.oz = c.cz * 조각; const n = m1 * m1 + 4 * m1, g = (this.g = new THREE.BufferGeometry()); this.흙 = new Uint8Array(칸 * 칸);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("cover", new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); this.메시 = new THREE.Mesh(g, 땅재질); this.메시.position.set(this.ox, 0, this.oz); this.메시.castShadow = this.메시.receiveShadow = true; this.메시.matrixAutoUpdate = false; this.메시.updateMatrix(); this.장면 = 장면; this.s = 0;
    this.물체 = []; for (let i = 0, k = 0; i < c.물체들.length; i += 7, k++) { const [종류, x, y, z, 각도, 크기, 모양] = c.물체들.subarray(i, i + 7); this.물체.push({ 종류, x, y, z, 각도, 크기, 모양, id: k, 조각: this }); }
  }
  높(i, j) { return this.높이[(j + 1) * 칸 + i + 1]; }
  모양고치기() {
    const P = this.g.attributes.position.array, N = this.g.attributes.normal.array, D = this.g.attributes.cover.array; let lo = 1e9, hi = -1e9;
    const 쓰기 = (k, i, j, 내림) => { const h = this.높(i, j), q = (j + 1) * 칸 + i + 1, nx = this.높(i - 1, j) - this.높(i + 1, j), nz = this.높(i, j - 1) - this.높(i, j + 1), l = Math.hypot(nx, 2, nz); P[k * 3] = i; P[k * 3 + 1] = h - 내림; P[k * 3 + 2] = j; N[k * 3] = nx / l; N[k * 3 + 1] = 2 / l; N[k * 3 + 2] = nz / l; D[k * 4] = this.덮개[q * 2]; D[k * 4 + 1] = this.덮개[q * 2 + 1]; D[k * 4 + 2] = this.흙[q]; if (h < lo) lo = h; if (h > hi) hi = h; };
    for (let j = 0; j < m1; j++) for (let i = 0; i < m1; i++) 쓰기(j * m1 + i, i, j, 0); for (let k = 0; k < m1; k++) { const b = m1 * m1; 쓰기(b + k, k, 0, 3); 쓰기(b + m1 + k, k, 조각, 3); 쓰기(b + 2 * m1 + k, 0, k, 3); 쓰기(b + 3 * m1 + k, 조각, k, 3); }
    for (const a of ["position", "normal", "cover"]) this.g.attributes[a].needsUpdate = true; this.g.boundingSphere = new THREE.Sphere(V(조각 / 2, (lo + hi) / 2, 조각 / 2), Math.hypot(조각 * 0.71, (hi - lo) / 2 + 3)); if (!this.메시.parent) this.장면.add(this.메시);
  }
  자세히(d) { const s = d < 100 ? 1 : d < 210 ? 2 : d < 420 ? 4 : 8; if (s !== this.s) { this.s = s; this.g.setIndex(땅색인(s)); } }
  치우기() { this.장면.remove(this.메시); this.g.dispose(); }
}
