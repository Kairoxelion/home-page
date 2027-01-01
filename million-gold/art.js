// 로우 폴리 모형과 재질을 만드는 곳. 모든 모형은 이 코드로 직접 만든다. (가져온 그림이나 모델 없음)
import * as THREE from "three";

export const 사이 = (v, a, b) => Math.max(a, Math.min(b, v));
export const 섞기 = (a, b, t) => a + (b - a) * t;
export const 부드럽게 = (a, b, v) => { const t = 사이((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 씨앗이 같으면 늘 같은 순서로 나오는 난수. 그래서 맵이 매번 똑같이 만들어진다
export function 난수기(s) {
  const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.사이 = (a, b) => a + (b - a) * f(); f.고르기 = (a) => a[Math.floor(f() * a.length)];
  return f;
}
const 해시 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function 노이즈(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k);
  const 면 = (q) => 섞기(섞기(해시(i, j, q), 해시(i + 1, j, q), u), 섞기(해시(i, j + 1, q), 해시(i + 1, j + 1, q), u), v);
  return 섞기(면(k), 면(k + 1), w);
}

// ── 재질 ──
// 층마다 "빛지도" 한 장을 만들어 모든 물건이 함께 쓴다. 등불이나 수정이 수백 개여도, 몬스터가 수천 마리여도 느려지지 않는다.
export const 공용 = {
  uTime: { value: 0 }, uGM: { value: null }, uGR: { value: new THREE.Vector3(0, 0, 1) }, uGB: { value: 0 }, uGA: { value: 1 },
};
export function 빛지도입히기(m, 흔들림 = 0, 더 = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, 공용, 더.uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vWP; uniform float uTime;\n${더.정점앞 || ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${더.정점 || ""}
        ${흔들림 ? `{ vec3 o = vec3(0.);
          #ifdef USE_INSTANCING
            o = instanceMatrix[3].xyz;
          #endif
          float k = ${흔들림.toFixed(3)} * transformed.y; transformed.x += sin(uTime*1.7 + o.x*.35 + o.z*.2)*k; transformed.z += cos(uTime*1.3 + o.z*.4)*k*.6; }` : ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 wp_ = vec4( transformed, 1. );
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix * wp_;
        #endif
        vWP = ( modelMatrix * wp_ ).xyz;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; uniform sampler2D uGM; uniform vec3 uGR; uniform float uGB, uGA;")
      .replace("#include <emissivemap_fragment>", `{ vec2 gu = ( vWP.xz - uGR.xy ) / uGR.z + .5;
        vec3 g = texture2D( uGM, gu ).rgb * exp( -max( vWP.y - uGB, 0. ) * .13 ) * uGA;
        totalEmissiveRadiance += diffuseColor.rgb * g * ( .8 + .2 * dot( normal, ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz ) ); }`);
  };
  m.customProgramCacheKey = () => "빛지도" + 흔들림 + (더.이름 || "");
  return m;
}
const 무광 = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...o });
export const 재질 = {
  몸: 빛지도입히기(무광()),
  양면: 빛지도입히기(무광({ side: THREE.DoubleSide })),
  나무: 빛지도입히기(무광(), 0.012),
  풀: 빛지도입히기(무광({ side: THREE.DoubleSide }), 0.14),
  빛: new THREE.MeshBasicMaterial({ vertexColors: true }),
  물: 빛지도입히기(무광({ transparent: true, opacity: 0.78 })),
  얼음: 빛지도입히기(new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 90, specular: 0x8fb4c8, transparent: true, opacity: 0.86 })),
  용암: new THREE.MeshBasicMaterial({ vertexColors: true }),
};
재질.용암.onBeforeCompile = (s) => {
  s.uniforms.uTime = 공용.uTime;
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <project_vertex>", "#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
    varying vec3 vWP; uniform float uTime;
    vec2 hh(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
    float cell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),o=.5+.4*sin(uTime*.35+6.28*hh(i+g)); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return b-a; }`)
    .replace("#include <color_fragment>", `#include <color_fragment>
      { vec2 p=vec2(vWP.x+vWP.y*.35, vWP.z-vWP.y*.8+uTime*(vWP.y>.4?1.6:.12)); float e=cell(p*.27); diffuseColor.rgb=mix(vec3(2.1,.72,.13),vec3(.62,.13,.045),smoothstep(.03,.34,e)); }`);
};

// ── 모형 만들기 도구 ──
export const 공 = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
export const 네모 = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const 통 = (위, 아래, h, n = 7) => new THREE.CylinderGeometry(위, 아래, h, n);
export const 지붕 = (w, h, d) => {
  const g = new THREE.BufferGeometry(), a = w / 2, b = d / 2, P = [[-a, 0, b], [a, 0, b], [0, h, b], [-a, 0, -b], [a, 0, -b], [0, h, -b]];
  const F = [0, 1, 2, 4, 3, 5, 1, 4, 5, 1, 5, 2, 3, 0, 2, 3, 2, 5, 3, 4, 1, 3, 1, 0];
  g.setAttribute("position", new THREE.Float32BufferAttribute(F.flatMap((i) => P[i]), 3)); return g;
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

export class 조형 {
  constructor(씨앗 = 1) { this.난 = 난수기(씨앗); this.몸 = { p: [], c: [] }; this.빛 = { p: [], c: [] }; }
  // 도형 하나를 붙인다. 흔들: 울퉁불퉁함, 빛: 스스로 빛나는 밝기, 그늘: 아래쪽을 어둡게
  넣기(g, 색, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = 1, sy = 1, sz = 1, 흔들 = 0, 빛 = 0, 그늘 = 0.16, 얼룩 = 0.07, 윗색 = null } = {}) {
    if (g.index) g = g.toNonIndexed();
    const a = g.attributes.position, n = a.count, 통로 = 빛 ? this.빛 : this.몸, 시작 = 통로.p.length, 밀림 = new Map();
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(s * sx, s * sy, s * sz));
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(a, i);
      if (흔들) { const k = `${_v.x.toFixed(3)},${_v.y.toFixed(3)},${_v.z.toFixed(3)}`; let o = 밀림.get(k); if (!o) 밀림.set(k, o = [this.난() - 0.5, this.난() - 0.5, this.난() - 0.5]); _v.x += o[0] * 흔들; _v.y += o[1] * 흔들; _v.z += o[2] * 흔들; }
      _v.applyMatrix4(_m); 통로.p.push(_v.x, _v.y, _v.z); lo = Math.min(lo, _v.y); hi = Math.max(hi, _v.y);
    }
    const 기본 = new THREE.Color(색), 위 = 윗색 && new THREE.Color(윗색), P = 통로.p, A = new THREE.Vector3(), B = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      const o = 시작 + i * 3, 밝 = 1 + (this.난() - 0.5) * 2 * 얼룩; let c = 기본;
      if (위) { A.set(P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]); B.set(P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]); if (A.cross(B).normalize().y > 0.55) c = 위; }
      for (let j = 0; j < 3; j++) { const k = 밝 * (빛 || 1 - 그늘 * (1 - (P[o + j * 3 + 1] - lo) / (hi - lo || 1))); 통로.c.push(c.r * k, c.g * k, c.b * k); }
    }
    return this;
  }
  완성() {
    const 만들기 = (o) => { if (!o.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(o.c, 3)); g.computeVertexNormals(); return g; };
    return { 몸: 만들기(this.몸), 빛: 만들기(this.빛) };
  }
}
// 모형 하나를 그대로 놓기
export function 놓기(곳, 모형, { x = 0, y = 0, z = 0, ry = 0, 그림자 = true, 재질: m = 재질.몸 } = {}) {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry;
  if (모형.몸) { const k = new THREE.Mesh(모형.몸, m); k.castShadow = 그림자; k.receiveShadow = true; o.add(k); }
  if (모형.빛) o.add(new THREE.Mesh(모형.빛, 재질.빛));
  곳.add(o); return o;
}
// 같은 모형 수백 개를 한 번에 그리기 (인스턴싱). 나무, 바위, 나중에는 몬스터와 떨어진 골드도 같은 방법
export function 심기(곳, 모형, 자리들, { 그림자 = true, 재질: m = 재질.몸 } = {}) {
  if (!자리들.length) return;
  for (const [g, 재] of [[모형.몸, m], [모형.빛, 재질.빛]]) {
    if (!g) continue;
    const k = new THREE.InstancedMesh(g, 재, 자리들.length);
    자리들.forEach((t, i) => {
      const s = t.s ?? 1;
      _m.compose(_v.set(t.x, t.y ?? 0, t.z), _q.setFromEuler(_e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0)), _s.set(s, s * (t.sy ?? 1), s)); k.setMatrixAt(i, _m);
      k.setColorAt(i, _c.setScalar(t.밝기 ?? 1));
    });
    k.castShadow = 그림자 && 재 !== 재질.빛; k.receiveShadow = true; 곳.add(k);
  }
}

// ── 글씨 판 ──
export function 글씨판(글, { w = 256, h = 128, 글꼴 = 72, 색 = "#fff6df", 바탕 = null } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.쓰기 = (글, 색2 = 색) => { g.clearRect(0, 0, w, h); if (바탕) { g.fillStyle = 바탕; g.fillRect(0, 0, w, h); } g.fillStyle = 색2; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `900 ${글꼴}px "Malgun Gothic","Apple SD Gothic Neo",sans-serif`; g.fillText(글, w / 2, h / 2 + 글꼴 * 0.05); t.needsUpdate = true; };
  t.쓰기(글); return t;
}

// ── 자연물 모형 ──
export const 모형 = {
  바위(씨, 색, 윗색) { const k = new 조형(씨); k.넣기(공(1, 1), 색, { 흔들: 0.42, sy: 0.78, y: 0.35, 그늘: 0.3, 윗색 }); if (k.난() > 0.4) k.넣기(공(0.5, 1), 색, { 흔들: 0.24, x: 0.85, y: 0.15, z: 0.35, 그늘: 0.3, 윗색 }); return k.완성(); },
  광석(씨, 돌색, 색, 빛) {
    const k = new 조형(씨), r = k.난; k.넣기(공(1, 1), 돌색, { 흔들: 0.4, sy: 0.85, y: 0.4, 그늘: 0.3 });
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(), h = r.사이(0.1, 1.15), q = Math.sqrt(Math.max(0.1, 1 - ((h - 0.4) / 0.95) ** 2)) * 0.98; k.넣기(new THREE.OctahedronGeometry(r.사이(0.17, 0.3)), 색, { x: Math.cos(a) * q, y: h, z: Math.sin(a) * q, rx: r() * 3, ry: r() * 3, 빛, 얼룩: 0.25 }); }
    return k.완성();
  },
  수정(씨, 색, 빛, n = 6) {
    const k = new 조형(씨), r = k.난;
    for (let i = 0; i < n; i++) { const a = i * 2.4, h = i ? r.사이(0.8, 1.7) : 2.6, w = h * 0.16, d = i ? r.사이(0.3, 0.6) : 0, t = i ? r.사이(0.2, 0.55) : 0.05; const o = { x: Math.cos(a) * d, z: Math.sin(a) * d, rz: -Math.cos(a) * t, rx: Math.sin(a) * t, 빛, 얼룩: 0.22 };
      const g = new THREE.LatheGeometry([new THREE.Vector2(w * 0.7, -0.3), new THREE.Vector2(w, h * 0.66), new THREE.Vector2(0.001, h)], 6); k.넣기(g, 색, o); }
    return k.완성();
  },
  버섯(씨, 갓색, 대색, 점색) {
    const k = new 조형(씨); k.넣기(통(0.13, 0.2, 1, 7), 대색, { y: 0.5, 그늘: 0.3 });
    k.넣기(new THREE.LatheGeometry([[0.001, 0.52], [0.25, 0.48], [0.5, 0.33], [0.62, 0.1], [0.56, 0], [0.16, 0.07]].reverse().map((p) => new THREE.Vector2(...p)), 9), 갓색, { y: 0.9, 얼룩: 0.06, 그늘: 0.25 });
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; k.넣기(공(0.07, 0), 점색, { x: Math.cos(a) * 0.4, y: 1.3, z: Math.sin(a) * 0.4, sy: 0.6, 빛: 0.95 }); }
    return k.완성();
  },
  종유석(씨, 색) { const k = new 조형(씨); k.넣기(new THREE.ConeGeometry(0.6, 3, 6, 3), 색, { 흔들: 0.22, y: 1.3, 그늘: 0.25 }); k.넣기(new THREE.ConeGeometry(0.35, 1.5, 6, 2), 색, { 흔들: 0.16, x: 0.6, y: 0.6, z: 0.15, 그늘: 0.25 }); return k.완성(); },
  주상절리(씨, 색, 윗색) { const k = new 조형(씨), r = k.난; [[0, 0], [1.02, 0], [0.51, 0.88], [-0.51, 0.88], [-1.02, 0], [-0.51, -0.88], [0.51, -0.88]].forEach(([x, z], i) => { const h = i ? r.사이(0.8, 2.6) : 3.1; k.넣기(통(0.57, 0.6, h, 6), 색, { x, z, y: h / 2 - 0.2, ry: Math.PI / 6, 윗색, 그늘: 0.3 }); }); return k.완성(); },
  풀(색) { const k = new 조형(5), r = k.난; for (let i = 0; i < 6; i++) { const a = r() * 6.3, w = 0.05, h = r.사이(0.3, 0.55), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, r.사이(-0.12, 0.12), h, r.사이(0.02, 0.16)], 3)); k.넣기(g, 색, { x: Math.cos(a) * 0.14, z: Math.sin(a) * 0.14, ry: a, 그늘: 0.35, 얼룩: 0.14 }); } return k.완성(); },
  꽃(색) { const k = new 조형(8); for (let i = 0; i < 4; i++) { const x = [-0.2, 0.15, 0.25, -0.05][i], z = [0.1, 0.22, -0.15, -0.2][i], h = 0.28 + i * 0.05; k.넣기(통(0.015, 0.02, h, 3), "#6f8c4c", { x, z, y: h / 2 }); k.넣기(공(0.075, 0), 색, { x, z, y: h, sy: 0.7 }); } return k.완성(); },
  둥근나무(씨, 잎, 줄기 = "#7a5f48") { const k = new 조형(씨), r = k.난; k.넣기(통(0.16, 0.27, 1.9, 6), 줄기, { y: 0.9, 흔들: 0.06 }); k.넣기(공(1.15, 1), 잎, { y: 2.7, 흔들: 0.3, 그늘: 0.32 }); k.넣기(공(0.78, 1), 잎, { x: 0.75, y: 2.25, z: 0.3, 흔들: 0.22, 그늘: 0.32 }); k.넣기(공(0.7, 1), 잎, { x: -0.62, y: 2.4, z: -0.42 + r() * 0.3, 흔들: 0.22, 그늘: 0.32 }); return k.완성(); },
  뾰족나무(씨, 잎) { const k = new 조형(씨); k.넣기(통(0.14, 0.22, 1, 6), "#6f5744", { y: 0.5 }); [[1.25, 1.5, 1.45], [0.98, 1.35, 2.35], [0.66, 1.2, 3.2]].forEach(([r, h, y], i) => k.넣기(new THREE.ConeGeometry(r, h, 8), 잎, { y, ry: i * 0.5, 흔들: 0.13, 그늘: 0.34 })); return k.완성(); },
  등불기둥(빛색 = "#ffcf7a") { const k = new 조형(3); k.넣기(통(0.05, 0.08, 2.3, 6), "#5d5148", { y: 1.15 }); k.넣기(네모(0.62, 0.07, 0.07), "#5d5148", { x: 0.24, y: 2.25 }); k.넣기(통(0.1, 0.15, 0.3, 6), 빛색, { x: 0.46, y: 1.93, 빛: 1.9 }); k.넣기(new THREE.ConeGeometry(0.2, 0.15, 6), "#4b4440", { x: 0.46, y: 2.15 }); k.넣기(통(0.15, 0.15, 0.04, 6), "#4b4440", { x: 0.46, y: 1.76 }); return k.완성(); },
  나무상자() { const k = new 조형(4); k.넣기(네모(0.94, 0.94, 0.94), "#a5835a", { y: 0.5 }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.넣기(네모(0.14, 1, 0.14), "#7e6144", { x: x * 0.44, z: z * 0.44, y: 0.5 }); for (const y of [0.07, 0.93]) for (const t of [-1, 1]) { k.넣기(네모(0.9, 0.13, 0.1), "#8c6c4a", { y, z: t * 0.46 }); k.넣기(네모(0.1, 0.13, 0.9), "#8c6c4a", { y, x: t * 0.46 }); } return k.완성(); },
  나무통() { const k = new 조형(6); k.넣기(new THREE.LatheGeometry([[0.001, 0], [0.33, 0], [0.41, 0.5], [0.33, 1], [0.001, 1]].map((p) => new THREE.Vector2(...p)), 10), "#97724d", { 얼룩: 0.1 }); for (const y of [0.22, 0.78]) k.넣기(통(0.405, 0.405, 0.07, 10), "#6b6a6c", { y }); return k.완성(); },
};
