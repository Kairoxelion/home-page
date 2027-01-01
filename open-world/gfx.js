// 빛, 하늘, 구름, 물, 카메라 효과를 담당하는 곳
import * as THREE from "three";
import { 설정 } from "./settings.js";

const { HalfFloatType, LinearFilter, NearestFilter, RepeatWrapping, ClampToEdgeWrapping } = THREE;

// ── 모든 셰이더가 함께 쓰는 값 ──
export const 공용 = {
  uTime: { value: 0 },
  uCam: { value: new THREE.Vector3() },
  uSun: { value: new THREE.Vector3(0, 1, 0) },      // 해의 방향
  uMoon: { value: new THREE.Vector3(0, -1, 0) },
  uLight: { value: new THREE.Vector3(0, 1, 0) },    // 지금 세상을 비추는 빛(해 또는 달)의 방향
  uLightCol: { value: new THREE.Color() },
  uSunE: { value: 10 }, uMoonE: { value: 0.05 },
  uSky: { value: null }, uCloudA: { value: null }, uCloudB: { value: null }, uCloudMix: { value: 0 },
  uNoise: { value: null },
  uAurora: { value: 0 }, uNight: { value: 0 },
};

// ── 그림자: 가까운 곳은 선명하게, 먼 곳은 넓게 (단계별 그림자) ──
const C = THREE.ShaderChunk;
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/#endif\s*$/, `
  #if NUM_DIR_LIGHT_SHADOWS > 0
  float edge_( vec3 c ) { vec2 e = abs( c.xy * 2. - 1. ); return max( e.x, e.y ); }
  #define SHADOW_( I ) getShadow( directionalShadowMap[ I ], directionalLightShadows[ I ].shadowMapSize, 1., directionalLightShadows[ I ].shadowBias, 1., vDirectionalShadowCoord[ I ] )
  float sunShadow() {
    float s = 1., w;
    #if NUM_DIR_LIGHT_SHADOWS > 2
      w = smoothstep( 1., .85, edge_( vDirectionalShadowCoord[ 2 ].xyz ) );
      s = mix( 1., SHADOW_( 2 ), w );
    #endif
    #if NUM_DIR_LIGHT_SHADOWS > 1
      w = smoothstep( 1., .88, edge_( vDirectionalShadowCoord[ 1 ].xyz ) );
      if ( w > 0. ) s = mix( s, SHADOW_( 1 ), w );
    #endif
    w = smoothstep( 1., .88, edge_( vDirectionalShadowCoord[ 0 ].xyz ) );
    if ( w > 0. ) s = mix( s, SHADOW_( 0 ), w );
    return s;
  }
  #endif
#endif
`);
{
  const s = C.lights_fragment_begin, a = s.indexOf("#if ( NUM_DIR_LIGHTS > 0 )"), b = s.indexOf("#if ( NUM_RECT_AREA_LIGHTS > 0 )");
  C.lights_fragment_begin = s.slice(0, a) + `
float gSun = 1.; vec3 gSunCol = vec3( 0. ); vec3 gSunDir = vec3( 0., 1., 0. );
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if ( receiveShadow ) gSun = sunShadow();
  #endif
  directLight.color *= gSun; gSunCol = directLight.color; gSunDir = directLight.direction;
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` + s.slice(b);
}

// ── 화면 전체에 셰이더를 그리는 도구 ──
const 평면 = new THREE.BufferGeometry();
평면.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const 빈카메라 = new THREE.Camera(), 판 = new THREE.Mesh(평면); 판.frustumCulled = false;
const 판장면 = new THREE.Scene(); 판장면.add(판);
export function 화면재질(fragmentShader, uniforms, 더 = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader: "precision highp sampler3D; precision highp sampler2DArray; varying vec2 vUv;\n" + fragmentShader,
    uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...더,
  });
}
export function 화면그리기(r, 재질, 대상, 층) {
  판.material = 재질; r.setRenderTarget(대상, 층 || 0); r.render(판장면, 빈카메라);
}
const 그림판 = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, ...o });

// ── 반복해서 이어 붙일 수 있는 노이즈 (셰이더용) ──
export const 노이즈GLSL = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n=h21(p); return vec2(n,h21(p+n+17.1)); }
float pn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  #define H_(o) h21(mod(i+o,per)+.37)
  return mix(mix(H_(vec2(0,0)),H_(vec2(1,0)),f.x),mix(H_(vec2(0,1)),H_(vec2(1,1)),f.x),f.y); }
float pf(vec2 p,float per,int n){ float a=0.,b=.5,t=0.; for(int i=0;i<n;i++){ a+=b*pn(p+float(i)*7.,per); t+=b; b*=.5; p*=2.; per*=2.; } return a/t; }
`;

const 하늘GLSL = `
uniform sampler2D uSky,uCloudA,uCloudB,uNoise; uniform float uCloudMix,uTime,uAurora,uNight,uSunE,uMoonE; uniform vec3 uSun,uMoon;
vec2 skyUv(vec3 d){ float e=asin(clamp(d.y,-1.,1.)); return vec2(atan(d.z,d.x)/6.2831853+.5, .5+.5*sign(e)*sqrt(abs(e)/1.5707963)); }
vec3 air(vec3 d){ return texture2D(uSky,skyUv(d)).rgb; }
vec4 clouds(vec3 d){ if(d.y<=.002) return vec4(0.,0.,0.,1.); vec2 u=vec2(atan(d.z,d.x)/6.2831853+.5, sqrt(asin(min(d.y,1.))/1.5707963));
  vec2 e=.75/vec2(textureSize(uCloudA,0)); vec4 c=vec4(0.); for(int i=0;i<4;i++){ vec2 q=u+e*(i==0?vec2(-1.,-.4):i==1?vec2(.4,-1.):i==2?vec2(1.,.4):vec2(-.4,1.)); c+=mix(texture2D(uCloudA,q),texture2D(uCloudB,q),uCloudMix)*.25; } return mix(vec4(0.,0.,0.,1.),c,smoothstep(.002,.03,d.y)); }
vec3 aurora(vec3 d){ if(uAurora*uNight<.01||d.y<.05) return vec3(0.); vec3 c=vec3(0.);
  for(int i=0;i<12;i++){ float h=1.+float(i)*.09; vec2 p=d.xz/(d.y+.12)*h; float n=texture2D(uNoise,p*.035+vec2(uTime*.0012,0.)).r, m=texture2D(uNoise,p*.11+vec2(0.,uTime*.003)).g;
    float b=exp(-abs(n-.5)*46.)*(.35+m); c+=b*mix(vec3(.05,.9,.35),vec3(.55,.15,.9),float(i)/11.)*(1.-float(i)/13.); }
  return c*.02*uAurora*uNight*smoothstep(.05,.3,d.y); }
vec3 sky(vec3 d){ vec4 c=clouds(d); return (air(d)+aurora(d))*c.a+c.rgb; }
`;

// 대기 산란: 햇빛이 공기에 부딪혀 하늘이 파랗고 노을이 붉어지는 것을 실제처럼 계산한다
const 대기GLSL = `
uniform vec3 uSun,uMoon; uniform float uSunE,uMoonE,uNight;
const float RE=6371e3, RA=6451e3; const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6), BO=vec3(.65e-6,1.881e-6,.085e-6); const float BM=6e-6;
float hit(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,q=b*b-c; return q<0.?-1.:-b+sqrt(q); }
vec3 dens(float h){ return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.)); }
vec3 tr(vec3 od){ return exp(-(BR*od.x+BM*1.1*od.y+BO*od.z)); }
vec3 sunOd(vec3 p,vec3 l){ float b=dot(p,l),c=dot(p,p)-RE*RE,q=b*b-c; if(q>0.&&b<0.) return vec3(1e9); float s=hit(p,l,RA)/8.; vec3 od=vec3(0.); for(int i=0;i<8;i++) od+=dens(length(p+l*s*(float(i)+.5))-RE)*s; return od; }
vec3 scatter(vec3 d,vec3 l){ vec3 o=vec3(0.,RE+60.,0.); float b=dot(o,d),c=dot(o,o)-RE*RE,q=b*b-c; float tm=hit(o,d,RA); if(q>0.&&b<0.) tm=min(tm,-b-sqrt(q));
  float mu=dot(d,l), pr=.0596831*(1.+mu*mu), g=.78, pm=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  vec3 od=vec3(0.),L=vec3(0.); float t0=0.; for(int i=0;i<28;i++){ float f=(float(i)+1.)/28.,t1=tm*f*f,ds=t1-t0; vec3 p=o+d*(t0+ds*.5); t0=t1; vec3 dn=dens(length(p)-RE)*ds; od+=dn;
    vec3 T=tr(od-dn*.5), S=tr(sunOd(p,l)); L+=T*S*(BR*dn.x*pr+BM*dn.y*pm); L+=T*(.35*S+.65*tr(sunOd(p,normalize(l+vec3(0.,.35,0.)))))*(BR*dn.x+BM*dn.y)*.035; }
  return L; }
void main(){ float v=vUv.y*2.-1., e=sign(v)*v*v*1.5707963, a=(vUv.x-.5)*6.2831853; vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));
  if(d.y<-.02) d=normalize(vec3(d.x,-.02,d.z));
  vec3 c=scatter(d,uSun)*uSunE+scatter(d,uMoon)*uMoonE+vec3(.0030,.0042,.0068)*uNight; gl_FragColor=vec4(max(c,0.),1.); }`;

// 부피가 있는 구름: 하늘 지도를 조금씩 나눠 그려서 가볍게 만든다
const 구름GLSL = `
uniform sampler3D uN3; uniform sampler2D uNoise,uSky; uniform vec3 uLight,uLightCol; uniform float uT,uCover;
const float RE=6371e3; const float H0=900.,H1=2100.;
float shell(float s,float h){ float q=2.*RE*h+h*h; return q/(RE*s+sqrt(RE*RE*s*s+q)); }
float den(vec3 p,bool fine){ float h=(p.y-H0)/(H1-H0); if(h<0.||h>1.) return 0.; vec2 w=p.xz+vec2(uT*9.,uT*3.);
  float c=texture2D(uNoise,w/15000.).r*.62+texture2D(uNoise,w/4300.+.3).g*.38; c=smoothstep(.0,.32,c-(1.-uCover*.95)*.62-.12);
  float top=mix(.35,1.,c); float pr=smoothstep(0.,.12,h)*smoothstep(top,top*.35,h); float d=c*pr; if(d<.01) return 0.;
  vec3 q=vec3(w.x,p.y,w.y); float n=texture(uN3,q/1100.).r; if(fine) n=n*.68+texture(uN3,q/310.).g*.32; d=clamp((d-(1.-n)*.62)/.5,0.,1.); return d*.032; }
float hg(float m,float g){ return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5); }
void main(){ float e=vUv.y*vUv.y*1.5707963,a=(vUv.x-.5)*6.2831853; vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));
  float t0=shell(d.y,H0),t1=min(shell(d.y,H1),t0+9000.); if(t0>60000.){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
  float ds=(t1-t0)/float(STEPS), t=t0+ds*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float T=1.,w=0.,wt=0.; vec3 L=vec3(0.);
  float mu=dot(d,uLight), ph=mix(hg(mu,-.2),hg(mu,.72),.6)+.05;
  vec3 amb=texture2D(uSky,vec2(.5,.97)).rgb*1.1+texture2D(uSky,vec2(.25,.6)).rgb*.35;
  for(int i=0;i<STEPS;i++){ vec3 p=d*t; p.y+=dot(p.xz,p.xz)/(2.*RE); float k=den(p,true); if(k>0.){ float od=0.; float s=45.; vec3 q=p; for(int j=0;j<5;j++){ q+=uLight*s; od+=den(q,false)*s; s*=1.7; }
      float h=(p.y-H0)/(H1-H0); vec3 S=uLightCol*(exp(-od)*ph+.45*exp(-od*.25)*.0796+.5*exp(-od*.08)*.03)*(1.-.6*exp(-k*90.)) + amb*(.35+.65*h)*.5;
      float x=exp(-k*ds); L+=T*(1.-x)*S; w+=T*(1.-x)*t; wt+=T*(1.-x); T*=x; if(T<.01) break; } t+=ds; }
  float f=exp(-(wt>0.?w/wt:0.)/22000.); gl_FragColor=vec4(L*f,1.-(1.-T)*f); }`;

function 노이즈3D만들기() { // 구름 모양의 재료가 되는 뭉게뭉게한 3차원 무늬
  const n = 48, d = new Uint8Array(n * n * n * 4);
  const 점 = (g, s) => { const a = []; let q = s; const r = () => ((q = Math.imul(q ^ (q >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296; for (let i = 0; i < g * g * g; i++) a.push(r(), r(), r()); return a; };
  const 세포 = (g, P, x, y, z) => { x *= g; y *= g; z *= g; const ix = x | 0, iy = y | 0, iz = z | 0; let m = 9;
    for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = (((iz + c + g) % g) * g * g + ((iy + b + g) % g) * g + (ix + a + g) % g) * 3;
      const X = ix + a + P[k] - x, Y = iy + b + P[k + 1] - y, Z = iz + c + P[k + 2] - z; m = Math.min(m, X * X + Y * Y + Z * Z); } return Math.max(0, 1 - Math.sqrt(m)); };
  const A = 점(4, 11), B = 점(8, 23), D = 점(16, 37);
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const a = 세포(4, A, x / n, y / n, z / n), b = 세포(8, B, x / n, y / n, z / n), c = 세포(16, D, x / n, y / n, z / n);
    d[i] = (a * 0.6 + b * 0.28 + c * 0.12) * 330; d[i + 1] = (b * 0.55 + c * 0.45) * 330; }
  for (let i = 0; i < d.length; i++) d[i] = Math.min(255, d[i]);
  const t = new THREE.Data3DTexture(d, n, n, n); t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t;
}

export class 하늘 {
  constructor(r, 장면, 품질) {
    this.r = r; this.장면 = 장면;
    const n = 그림판(256, 256, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    화면그리기(r, 화면재질(노이즈GLSL + `void main(){ gl_FragColor=vec4(pf(vUv*6.,6.,6),pf(vUv*6.+40.,6.,6),pf(vUv*14.+9.,14.,5),pf(vUv*3.+70.,3.,7)); }`, {}), n); 공용.uNoise.value = n.texture;
    this.대기 = 그림판(256, 128, { wrapS: RepeatWrapping }); 공용.uSky.value = this.대기.texture;
    this.대기재질 = 화면재질(대기GLSL, { uSun: 공용.uSun, uMoon: 공용.uMoon, uSunE: 공용.uSunE, uMoonE: 공용.uMoonE, uNight: 공용.uNight });
    const W = 품질.구름; this.구름판 = [0, 1, 2].map(() => 그림판(W, W / 4, { wrapS: RepeatWrapping }));
    this.구름재질 = 화면재질(구름GLSL, { uN3: { value: 노이즈3D만들기() }, uNoise: 공용.uNoise, uSky: 공용.uSky, uLight: 공용.uLight, uLightCol: 공용.uLightCol, uT: { value: 0 }, uCover: { value: 설정.구름양 } }, { defines: { STEPS: W > 2000 ? 56 : 30 } });
    this.타일 = 0; this.칸수 = 64; this.차례 = 0;
    // 하늘을 직접 보여 주는 커다란 공
    const u = { ...공용 };
    this.공 = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      uniforms: u, side: THREE.BackSide, depthWrite: false, toneMapped: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*10.,1.); gl_Position=p.xyww; }`,
      fragmentShader: 하늘GLSL + 노이즈GLSL + `varying vec3 vD; void main(){ vec3 d=normalize(vD); vec4 c=clouds(d); vec3 a=air(d)+aurora(d);
        float m=dot(d,uSun); a+=vec3(1.,.86,.66)*uSunE*(smoothstep(.99996,.99999,m)*60.)*exp(-vec3(.1,.25,.6)*.7/max(d.y+.06,.03))*step(-.01,d.y);
        vec3 mr=normalize(cross(vec3(0.,1.,.01),uMoon)),mu=cross(uMoon,mr); vec2 q=vec2(dot(d,mr),dot(d,mu))/.022; float r2=dot(q,q);
        if(r2<1.&&dot(d,uMoon)>0.) a+=vec3(.9,.93,1.)*.35*uNight*(.55+.6*texture2D(uNoise,q*.16+.3).r)*smoothstep(1.,.9,r2);
        if(uNight>.01&&d.y>0.){ vec3 s=d*170.; vec3 b=abs(d); vec2 g=b.y>.6?s.xz/b.y:(b.x>b.z?s.yz/b.x:s.xy/b.z); vec2 i=floor(g); float h=h21(i+3.); vec2 o=h22(i+9.)-.5; float l=length(fract(g)-.5-o*.7);
          a+=uNight*smoothstep(.0,.25,d.y)*step(.965,h)*pow(h21(i+5.),4.)*.5*smoothstep(.13,.0,l)*mix(vec3(1.,.8,.6),vec3(.7,.85,1.),h21(i)); }
        gl_FragColor=vec4(a*c.a+c.rgb,1.); }`,
    })); this.공.frustumCulled = false; this.공.renderOrder = 1000; 장면.add(this.공);
    // 주변 빛(하늘에서 오는 은은한 빛)용 작은 장면
    this.환경장면 = new THREE.Scene();
    const 환경공 = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, toneMapped: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: 하늘GLSL + `uniform vec3 uLight,uLightCol; varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=d.y>0.?sky(d):vec3(.11,.12,.07)*(uLightCol*max(uLight.y,0.)*.25+air(vec3(0.,1.,0.))*1.6); gl_FragColor=vec4(min(c,vec3(30.)),1.); }` }));
    this.환경장면.add(환경공); this.pmrem = new THREE.PMREMGenerator(r); this.환경시각 = -99;
    // 해와 달의 빛 (그림자 단계마다 하나씩, 실제로 비추는 것은 첫 번째뿐)
    this.빛들 = []; const 반지름 = { 1: [45], 2: [20, 130], 3: [13, 52, 230] }[품질.그림자단계];
    for (const R of 반지름) { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.R = R; const s = l.shadow; s.mapSize.set(품질.그림자, 품질.그림자); s.autoUpdate = false;
      Object.assign(s.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 900 }); s.camera.updateProjectionMatrix(); const 점 = 2 * R / 품질.그림자; s.normalBias = Math.max(0.02, 점 * 1.6); s.bias = -0.00012 - 점 * 0.0006; 장면.add(l, l.target); this.빛들.push(l); }
  }
  구름조각(대상, k, T) { const u = this.구름재질.uniforms; u.uT.value = T; const w = 대상.width, h = 대상.height, n = 8, x = k % n, y = k / n | 0; 대상.scissorTest = true; 대상.scissor.set(x * w / n, y * h / n, w / n, h / n); this.r.autoClear = false; 화면그리기(this.r, this.구름재질, 대상); this.r.autoClear = true; }
  시각맞추기(시) { // 시각에 맞춰 해와 달의 위치와 빛 색을 정한다
    const a = (시 - 6) / 12 * Math.PI, s = 공용.uSun.value.set(Math.cos(a), Math.sin(a) * 0.82, Math.sin(a) * 0.57).normalize();
    const m = 공용.uMoon.value.set(-Math.cos(a), -Math.sin(a) * 0.75, Math.sin(a) * 0.66).normalize();
    const 밤 = THREE.MathUtils.smoothstep(-s.y, 0.02, 0.22); 공용.uNight.value = 밤; 공용.uMoonE.value = 0.11 * 밤;
    const 낮 = s.y > -0.05, d = 낮 ? s : m, 고도 = Math.max(0, Math.asin(Math.max(0, d.y))) * 180 / Math.PI;
    const am = 1 / (Math.sin(고도 * Math.PI / 180) + 0.15 * Math.pow(고도 + 3.885, -1.253));
    const T = (r, m2, o) => Math.exp(-(r * 8000 + m2 * 1200 + o * 15000) * 1e-6 * Math.min(am, 38));
    const E = 낮 ? 공용.uSunE.value * THREE.MathUtils.smoothstep(s.y, -0.03, 0.06) : 공용.uMoonE.value * THREE.MathUtils.smoothstep(m.y, 0.03, 0.2);
    공용.uLight.value.copy(d).setY(Math.max(d.y, 0.045)).normalize(); 공용.uLightCol.value.setRGB(T(5.8, 6.6, 0.65) * E, T(13.5, 6.6, 1.88) * E, T(33.1, 6.6, 0.085) * E);
    // 눈이 어둠에 적응하는 것처럼 밤에는 더 밝게 본다
    return THREE.MathUtils.lerp(1.2 + 2.3 * THREE.MathUtils.smoothstep(0.3 - s.y, 0, 0.36), 15, 밤);
  }
  갱신(시, 시간, 카메라, 처음) {
    const r = this.r, 노출 = this.시각맞추기(시);
    if (처음 || Math.abs(시 - this.하늘시각) > 0.012) { 화면그리기(r, this.대기재질, this.대기); this.하늘시각 = 시; }
    const G = this.구름판, n = this.칸수, 구름시간 = 시간 + 4000;
    if (처음) { for (let q = 0; q < 2; q++) for (let k = 0; k < n; k++) this.구름조각(G[q], k, 구름시간 + q * n / 60); this.차례 = 0; this.타일 = 0; }
    // G[a]→G[b]로 부드럽게 바뀌는 동안 G[c]를 64번에 나눠 그린다
    const a = this.차례 % 3, b = (a + 1) % 3, c = (a + 2) % 3; if (this.타일 === 0) this.구름시작 = 구름시간 + 2 * n / 60;
    this.구름조각(G[c], this.타일, this.구름시작); 공용.uCloudA.value = G[a].texture; 공용.uCloudB.value = G[b].texture; 공용.uCloudMix.value = this.타일 / n;
    if (++this.타일 >= n) { this.타일 = 0; this.차례++; }
    if (처음 || Math.abs(시 - this.환경시각) > 0.06) { const 옛 = this.환경; this.환경 = this.pmrem.fromScene(this.환경장면, 0, 0.1, 20); this.장면.environment = this.환경.texture; 옛?.dispose(); this.환경시각 = 시; }
    // 그림자는 카메라를 따라다니고, 먼 단계일수록 드물게 다시 그린다
    this.틀 = (this.틀 || 0) + 1; const L = 공용.uLight.value, 앞 = new THREE.Vector3(); 카메라.getWorldDirection(앞); 앞.y = 0;
    const 오른 = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), L).normalize(), 위 = new THREE.Vector3().crossVectors(L, 오른);
    this.빛들.forEach((l, i) => { l.color.copy(공용.uLightCol.value); if (!처음 && i && this.틀 % (i === 1 ? 3 : 11) !== i) return;
      const p = 카메라.position.clone().addScaledVector(앞, l.R * 0.62), t = 2 * l.R / l.shadow.mapSize.x; const x = Math.round(p.dot(오른) / t) * t, y = Math.round(p.dot(위) / t) * t, z = p.dot(L);
      l.target.position.set(0, 0, 0).addScaledVector(오른, x).addScaledVector(위, y).addScaledVector(L, z); l.position.copy(l.target.position).addScaledVector(L, 450); l.target.updateMatrixWorld(); l.updateMatrixWorld(); l.shadow.needsUpdate = true; });
    return 노출;
  }
}

// ── 그린 장면에 물, 안개, 빛 번짐, 색 보정을 더하는 곳 ──
const 깊이GLSL = `uniform sampler2D tDepth; uniform mat4 uInvP,uInvV,uP,uV; uniform vec2 uNF;
float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
vec3 vpos(vec2 uv){ float z=lin(texture2D(tDepth,uv).r); vec4 q=uInvP*vec4(uv*2.-1.,0.,1.); q.xyz/=q.w; return q.xyz*(z/-q.z); }`;

export class 화면효과 {
  constructor(r, 품질) {
    this.r = r; this.품질 = 품질; this.카 = { tDepth: { value: null }, uInvP: { value: new THREE.Matrix4() }, uInvV: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, uV: { value: new THREE.Matrix4() }, uNF: { value: new THREE.Vector2() } };
    const v = () => ({ value: null });
    this.물결 = 그림판(512, 512, { type: THREE.UnsignedByteType, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
    화면그리기(r, 화면재질(노이즈GLSL + `float f(vec2 u){ float a=0.; for(int i=0;i<5;i++){ float p=exp2(float(i)+2.); a+=pow(1.-abs(pn(u*p+float(i)*3.,p)*2.-1.),1.6)/p; } return a; } void main(){ float e=1./512.; gl_FragColor=vec4(.5+(f(vUv-vec2(e,0.))-f(vUv+vec2(e,0.)))*24.*.5, .5+(f(vUv-vec2(0.,e))-f(vUv+vec2(0.,e)))*24.*.5, f(vUv), 1.); }`, {}), this.물결);
    this.음영재질 = 화면재질(깊이GLSL + `void main(){ vec3 p=vpos(vUv); if(-p.z>160.){ gl_FragColor=vec4(1.); return; } vec2 e=1./vec2(textureSize(tDepth,0));
      vec3 r=vpos(vUv+vec2(e.x,0.))-p,l=p-vpos(vUv-vec2(e.x,0.)),u=vpos(vUv+vec2(0.,e.y))-p,d=p-vpos(vUv-vec2(0.,e.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
      float R=max(.9,-p.z*.02), rs=min(R*uP[1][1]*.5/-p.z,.22), a=6.2831*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), s=0.; float as=uP[0][0]/uP[1][1];
      for(int i=0;i<12;i++){ float q=(float(i)+.5)/12.,t=a+float(i)*2.39996; vec3 v=vpos(vUv+vec2(cos(t)*as,sin(t))*rs*q)-p; float vv=dot(v,v); s+=max(0.,dot(v,n)-.015*-p.z*.12-.02)/(vv+.03)*smoothstep(R*R,0.,vv)*sqrt(vv+.03); }
      gl_FragColor=vec4(pow(clamp(1.-s*.24,0.,1.),1.5)); }`, this.카);
    this.음영흐림 = 화면재질(깊이GLSL + `uniform sampler2D tA; void main(){ vec2 e=1./vec2(textureSize(tA,0)); float z=lin(texture2D(tDepth,vUv).r),s=0.,w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 u=vUv+(vec2(x,y)+.5)*e; float k=exp(-abs(lin(texture2D(tDepth,u).r)-z)/(z*.02+.05)); s+=texture2D(tA,u).r*k; w+=k; } gl_FragColor=vec4(s/max(w,.001)); }`, { ...this.카, tA: v() });
    this.합성 = 화면재질(하늘GLSL + 깊이GLSL + `uniform sampler2D tA,tAO,uWave; uniform vec3 uCam,uLight,uLightCol; uniform float uFog,uExp;
      vec3 sky2(vec3 d){ d.y=max(d.y,.012); return sky(normalize(d)); }
      vec3 fog(vec3 c,vec3 d,float t,float y){ if(t>30000.) t=30000.; float h=max(uCam.y,0.), k=.011, q=d.y*t; float av=exp(-h*k)*(abs(q)>.01?(1.-exp(-q*k))/(q*k):1.); float od=t*uFog*clamp(av,0.,4.);
        vec3 T=exp(-od*vec3(.75,.95,1.3)); vec3 f=air(normalize(vec3(d.x,max(d.y,.03),d.z))); return c*T+f*(1.-T); }
      vec3 wn(vec2 p,float t){ float f=exp(-t*.004); vec2 a=texture2D(uWave,p*.043+uTime*vec2(.011,.006)).xy-.5, b=texture2D(uWave,p.yx*.097-uTime*vec2(.013,.009)).xy-.5, c=texture2D(uWave,p*.29+uTime*vec2(-.02,.024)).xy-.5, g=texture2D(uWave,p*.009+uTime*.0012).xy-.5;
        return normalize(vec3((a*.9+b*.7+c*.4*f+g*.7)*.34,1.)).xzy; }
      void main(){ vec3 col=texture2D(tA,vUv).rgb; float raw=texture2D(tDepth,vUv).r; vec4 q=uInvP*vec4(vUv*2.-1.,0.,1.); vec3 vd=normalize(q.xyz/q.w), d=normalize(mat3(uInvV)*vd); bool isSky=raw>=1.; float t=isSky?1e6:lin(raw)/-vd.z;
        #ifdef AO
          if(!isSky){ float ao=texture2D(tAO,vUv).r; col*=mix(vec3(ao),vec3(1.),clamp(col*.4,0.,.5)); }
        #endif
        bool under=uCam.y<0.; float tw=d.y!=0.?-uCam.y/d.y:-1.;
        if(under){ float s=(tw>0.?min(t,tw):t); if(tw>0.&&tw<t){ vec3 n=wn(uCam.xz+d.xz*tw,tw); vec2 o=n.xz*.06; col=mix(texture2D(tA,clamp(vUv+o,.001,.999)).rgb,col,.3); }
          vec3 w=vec3(.02,.12,.13)*(uLightCol*.16*max(uLight.y,.1)+air(vec3(0.,1.,0.))*.8); vec3 T=exp(-min(s,200.)*vec3(.32,.1,.085)); col=col*T+w*(1.-T); gl_FragColor=vec4(col,1.); return; }
        if(tw>0.&&tw<t){ vec3 p=uCam+d*tw; vec3 n=wn(p.xz,tw); float cosv=max(-d.y,0.);
          n=normalize(mix(n,vec3(0.,1.,0.),clamp(1.-cosv*9.,0.,.72)));
          float dep=min((t-tw),60.); vec2 uv=vUv+(mat3(uV)*vec3(n.x,0.,n.z)).xy*.16*min(dep*.5,1.)/(1.+tw*.06); uv=clamp(uv,.001,.999); float r2=texture2D(tDepth,uv).r; float t2=r2>=1.?1e6:lin(r2)/-vd.z; if(t2<tw){ uv=vUv; t2=t; }
          float len=min(t2-tw,300.); float vert=len*cosv; vec3 bot=r2>=1.?vec3(0.):texture2D(tA,uv).rgb; vec3 bp=uCam+d*t2;
          float ca=min(texture2D(uWave,bp.xz*.16+uTime*.018).b,texture2D(uWave,bp.zx*.13-uTime*.015).b); bot*=1.+(smoothstep(.16,.42,ca)*2.2-.5)*smoothstep(0.,.6,vert)*exp(-vert*.35)*clamp(dot(uLightCol,vec3(.1)),0.,1.);
          vec3 T=exp(-(len*.55+vert*.9)*vec3(.5,.13,.1)); vec3 amb=air(vec3(0.,1.,0.)); vec3 deep=vec3(.010,.050,.055)*(uLightCol*max(uLight.y,0.)*.32+amb*2.6); vec3 body=bot*T+deep*(1.-T);
          vec3 R=reflect(d,n); R.y=abs(R.y); vec3 ref=sky2(R);
          #ifdef SSR
            vec3 o=(uV*vec4(p,1.)).xyz, rv=mat3(uV)*R; float st=.35+tw*.012, s=st*(.5+fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))); 
            for(int i=0;i<34;i++){ vec3 x=o+rv*s; if(x.z>-.2) break; vec4 k=uP*vec4(x,1.); vec2 h=k.xy/k.w*.5+.5; if(h.x<0.||h.x>1.||h.y>1.||h.y<0.) break; float z=lin(texture2D(tDepth,h).r), df=-x.z-z; 
              if(df>0.&&z>1.2&&z<uNF.y*.9){ if(df<st*2.+1.5){ float lo=s-st,hi=s; for(int j=0;j<5;j++){ float m=(lo+hi)*.5; vec3 y=o+rv*m; vec4 kk=uP*vec4(y,1.); h=kk.xy/kk.w*.5+.5; if(-y.z>lin(texture2D(tDepth,h).r)) hi=m; else lo=m; }
                vec3 wp=p+R*hi; if(wp.y>-.1){ vec2 ed=smoothstep(vec2(0.),vec2(.08),h)*smoothstep(vec2(1.),vec2(.92),h); ref=mix(ref,fog(texture2D(tA,h).rgb,R,hi,0.),ed.x*ed.y); } } break; } s+=st; st*=1.14; }
          #endif
          float F=.02+.98*pow(1.-max(dot(-d,n),0.),5.); vec3 hv=normalize(uLight-d); float nh=max(dot(n,hv),0.), rg=.035+min(tw*.00025,.09), a2=rg*rg; float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)); vec3 sp=uLightCol*D*.25*F*smoothstep(0.,.05,uLight.y);
          col=mix(body,ref,F)+min(sp,vec3(40.));
          float fn=texture2D(uNoise,p.xz*.35+uTime*.02).r*.6+texture2D(uNoise,p.xz*1.3-uTime*.03).g*.4; float band=sin(vert*7.-uTime*1.1+texture2D(uNoise,p.xz*.03).r*9.)*.5+.5; float fo=smoothstep(.4,.0,vert)*smoothstep(.56,.8,fn+band*.2*smoothstep(.4,.08,vert)+.1*smoothstep(.07,0.,vert));
          if(!isSky) col=mix(col,vec3(.8)*(uLightCol*.3*max(uLight.y,.1)+amb*1.2),fo*.75*(1.-smoothstep(40.,160.,tw)));
          t=tw; isSky=false; }
        if(!isSky) col=fog(col,d,t,0.);
        gl_FragColor=vec4(min(max(col,0.),vec3(600.)),1.); }`, { ...공용, ...this.카, tA: v(), tAO: v(), uWave: { value: this.물결.texture }, uFog: { value: 0.00042 }, uExp: { value: 1 } });
    if (품질.음영) this.합성.defines.AO = 1; if (품질.물반사) this.합성.defines.SSR = 1;
    this.줄이기 = 화면재질(`uniform sampler2D tA; uniform float uFirst; void main(){ vec2 e=1./vec2(textureSize(tA,0)); vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 c=texture2D(tA,vUv+vec2(x,y)*e*1.2).rgb; float k=(2.-abs(float(x)))*(2.-abs(float(y))); if(uFirst>.5) k/=1.+max(c.r,max(c.g,c.b))*.25; s+=c*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`, { tA: v(), uFirst: { value: 0 } });
    this.키우기 = 화면재질(`uniform sampler2D tA; void main(){ vec2 e=1./vec2(textureSize(tA,0)); vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture2D(tA,vUv+vec2(x,y)*e).rgb*(2.-abs(float(x)))*(2.-abs(float(y)))/16.; gl_FragColor=vec4(s*.85,1.); }`, { tA: v() }, { blending: THREE.AdditiveBlending, transparent: true });
    this.빛줄기 = 화면재질(`uniform sampler2D tA,tDepth; uniform vec3 uS; void main(){ vec2 d=(uS.xy-vUv)/26.; vec2 u=vUv+d*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 s=vec3(0.); float k=1.; for(int i=0;i<26;i++){ if(texture2D(tDepth,u).r>=1.) s+=min(texture2D(tA,u).rgb,vec3(6.))*k; k*=.95; u+=d; } gl_FragColor=vec4(s/26.*uS.z*exp(-length((uS.xy-vUv)*vec2(1.6,1.))*2.4),1.); }`, { tA: v(), tDepth: this.카.tDepth, uS: { value: new THREE.Vector3() } });
    this.마무리 = 화면재질(`uniform sampler2D tA,tB,tS,tE; uniform float uExp,uTime; 
      vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(B*c,0.,1.); }
      void main(){ vec3 c=mix(texture2D(tA,vUv).rgb,texture2D(tB,vUv).rgb,.055)+texture2D(tS,vUv).rgb*.22; vec2 q=vUv-.5; c*=1.-dot(q,q)*.55; c=aces(c*uExp*texture2D(tE,vec2(.5)).r); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.06);
      c=mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy+mod(uTime,1.)*60.,vec2(.06711056,.00583715))))-.5)/170.; gl_FragColor=vec4(c,1.); }`, { tA: v(), tB: v(), tS: v(), tE: v(), uExp: { value: 1 }, uTime: 공용.uTime });
    // 눈이 밝기에 적응하는 것처럼 어두운 숲에서는 천천히 밝아진다
    this.눈 = [0, 1].map(() => 그림판(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter })); this.적응 = 화면재질(`uniform sampler2D tA,tB; uniform float uE,uK; void main(){ float s=0.; for(int y=0;y<6;y++) for(int x=0;x<8;x++){ vec2 u=(vec2(x,y)+.5)/vec2(8.,6.); s+=log(max(dot(texture2D(tA,u).rgb,vec3(.2126,.7152,.0722))*uE,.002)); } float t=clamp(pow(.34/exp(s/48.),.55),.72,2.5); float o=texture2D(tB,vec2(.5)).r; gl_FragColor=vec4(vec3(mix(o,t,uK)),1.); }`, { tA: v(), tB: v(), uE: { value: 1 }, uK: { value: 1 } });
    this.계단 = 화면재질(`uniform sampler2D tA; float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      void main(){ vec2 e=1./vec2(textureSize(tA,0)); vec3 m=texture2D(tA,vUv).rgb; float a=L(texture2D(tA,vUv+vec2(-1,-1)*e).rgb),b=L(texture2D(tA,vUv+vec2(1,-1)*e).rgb),c=L(texture2D(tA,vUv+vec2(-1,1)*e).rgb),d=L(texture2D(tA,vUv+vec2(1,1)*e).rgb),l=L(m),mn=min(l,min(min(a,b),min(c,d))),mx=max(l,max(max(a,b),max(c,d)));
      vec2 r=vec2(-((a+b)-(c+d)),((a+c)-(b+d))); float k=1./(min(abs(r.x),abs(r.y))+max((a+b+c+d)*.03125,.0078)); r=clamp(r*k,-8.,8.)*e; vec3 A=.5*(texture2D(tA,vUv+r*(1./3.-.5)).rgb+texture2D(tA,vUv+r*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(tA,vUv-r*.5).rgb+texture2D(tA,vUv+r*.5).rgb); float lb=L(B); gl_FragColor=vec4(lb<mn||lb>mx?A:B,1.); }`, { tA: v() });
  }
  크기(w, h) {
    w = Math.max(64, Math.round(w)); h = Math.max(64, Math.round(h)); if (this.w === w && this.h === h) return; this.w = w; this.h = h;
    for (const t of this.판들 || []) { t.depthTexture?.dispose(); t.dispose(); }
    const 깊이 = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); 깊이.minFilter = 깊이.magFilter = NearestFilter;
    this.A = new THREE.WebGLRenderTarget(w, h, { type: HalfFloatType, samples: this.품질.계단줄이기, depthTexture: 깊이, minFilter: LinearFilter, generateMipmaps: false });
    this.B = 그림판(w, h); this.O1 = 그림판(w >> 1, h >> 1, { type: THREE.UnsignedByteType }); this.O2 = 그림판(w >> 1, h >> 1, { type: THREE.UnsignedByteType });
    this.번짐 = [1, 2, 3, 4, 5, 6].map((k) => 그림판(Math.max(2, w >> k), Math.max(2, h >> k))); this.S = 그림판(w >> 2, h >> 2); this.L = 그림판(w, h, { type: THREE.UnsignedByteType });
    this.판들 = [this.A, this.B, this.O1, this.O2, ...this.번짐, this.S, this.L];
  }
  미리준비() { // 셰이더를 한꺼번에 준비해서 시작 시간을 줄인다
    return Promise.all(Object.values(this).filter((m) => m?.isShaderMaterial).map((m) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(평면, m)); return this.r.compileAsync(s, 빈카메라); }));
  }
  그리기(장면, 카메라, 노출) {
    const r = this.r, k = this.카, 낮은 = !this.품질.음영;
    k.tDepth.value = this.A.depthTexture; k.uInvP.value.copy(카메라.projectionMatrixInverse); k.uInvV.value.copy(카메라.matrixWorld); k.uP.value.copy(카메라.projectionMatrix); k.uV.value.copy(카메라.matrixWorldInverse); k.uNF.value.set(카메라.near, 카메라.far);
    r.setRenderTarget(this.A); r.render(장면, 카메라);
    if (!낮은) { 화면그리기(r, this.음영재질, this.O1); this.음영흐림.uniforms.tA.value = this.O1.texture; 화면그리기(r, this.음영흐림, this.O2); this.합성.uniforms.tAO.value = this.O2.texture; }
    this.합성.uniforms.tA.value = this.A.texture; 화면그리기(r, this.합성, this.B);
    let 앞 = this.B; this.번짐.forEach((t, i) => { this.줄이기.uniforms.tA.value = 앞.texture; this.줄이기.uniforms.uFirst.value = i ? 0 : 1; 화면그리기(r, this.줄이기, t); 앞 = t; });
    r.autoClear = false; for (let i = this.번짐.length - 1; i > 0; i--) { this.키우기.uniforms.tA.value = this.번짐[i].texture; 화면그리기(r, this.키우기, this.번짐[i - 1]); } r.autoClear = true;
    const s = 공용.uSun.value.clone().multiplyScalar(1000).add(카메라.position).project(카메라), 앞쪽 = 카메라.getWorldDirection(new THREE.Vector3()).dot(공용.uSun.value), u = this.빛줄기.uniforms;
    u.uS.value.set(s.x / 2 + 0.5, s.y / 2 + 0.5, 카메라.position.y > 0 ? THREE.MathUtils.smoothstep(앞쪽, 0.2, 0.7) * THREE.MathUtils.smoothstep(공용.uSun.value.y, -0.05, 0.05) : 0); u.tA.value = this.B.texture; 화면그리기(r, this.빛줄기, this.S);
    const e = this.적응.uniforms; e.tA.value = this.번짐[4].texture; e.tB.value = this.눈[0].texture; e.uE.value = 노출; e.uK.value = this.켜짐 ? 0.03 : 1; this.켜짐 = true; 화면그리기(r, this.적응, this.눈[1]); this.눈.reverse();
    const m = this.마무리.uniforms; m.tE.value = this.눈[0].texture; m.tA.value = this.B.texture; m.tB.value = this.번짐[0].texture; m.tS.value = this.S.texture; m.uExp.value = 노출; 화면그리기(r, this.마무리, this.L);
    this.계단.uniforms.tA.value = this.L.texture; 화면그리기(r, this.계단, null);
  }
}
