// =====================================================
//  그래픽 1/6 - 바탕
//  화면 장치, 품질 고르기, 그래픽카드로 무늬 굽기
//  Three.js라는 무료 3D 도구(THREE)를 사용합니다.
// =====================================================

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const 시야거리 = 260; // 운석이 나타나는 먼 거리

// ---------- 그래픽 품질 ----------
// 시작 화면에서 고른 품질을 기억한다. 고르지 않았으면 기기를 보고 정한다
const 손가락기기 = matchMedia("(pointer: coarse)").matches;
function 저장된품질() {
  try { return localStorage.getItem("star-dodge-3d-quality"); } catch { return null; }
}
const 품질이름 = 그래픽품질들[저장된품질()] ? 저장된품질() : 손가락기기 ? "낮음" : "높음";
const 품질 = 그래픽품질들[품질이름];

THREE.ColorManagement.legacyMode = false;
const 화면 = new THREE.WebGLRenderer({
  canvas,
  antialias: false, // 계단 현상은 gfx-post.js에서 없앤다
  powerPreference: "high-performance",
});
화면.outputEncoding = THREE.LinearEncoding;   // 색 변환은 마지막에 한 번만 한다
화면.toneMapping = THREE.NoToneMapping;
화면.shadowMap.enabled = 품질.그림자 > 0;
화면.shadowMap.type = THREE.PCFSoftShadowMap;
화면.info.autoReset = false;

const 세상 = new THREE.Scene();
세상.fog = new THREE.Fog(0x000000, 120, 520);
const 카메라 = new THREE.PerspectiveCamera(62, 1, 0.3, 2400);
카메라.position.set(0, 2.8, 11.5);
세상.add(카메라);

// ---------- 도우미 ----------
const 색깔 = (값) => new THREE.Color(값);
// 1보다 밝은 색 (HDR). 아주 밝은 것은 화면에서 빛이 번져 보인다
const 밝은색 = (값, 배) => 색깔(값).multiplyScalar(배);

// 씨앗이 같으면 항상 같은 숫자가 나오는 뽑기 (모델 모양이 매번 같게)
function 뽑기기계(씨앗) {
  return () => {
    씨앗 = (씨앗 * 16807) % 2147483647;
    return 씨앗 / 2147483647;
  };
}

// 구름이나 바위처럼 자연스러운 무늬를 만드는 잡음 (0~1)
function 잡음(x, y, z) {
  const 섞기 = (a, b, c) => {
    let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const 완만 = (t) => t * t * (3 - 2 * t);
  const u = 완만(x - X), v = 완만(y - Y), w = 완만(z - Z);
  const 사이 = (a, b, t) => a + (b - a) * t;
  const 층 = (k) => 사이(
    사이(섞기(X, Y, k), 섞기(X + 1, Y, k), u),
    사이(섞기(X, Y + 1, k), 섞기(X + 1, Y + 1, k), u), v);
  return 사이(층(Z), 층(Z + 1), w);
}
function 겹친잡음(x, y, z, 겹) {
  let 합 = 0, 크기 = 0.5;
  for (let i = 0; i < 겹; i++) {
    합 += 잡음(x, y, z) * 크기;
    x = x * 2.03 + 7; y = y * 2.03 + 3; z = z * 2.03 + 5;
    크기 /= 2;
  }
  return 합 / (1 - 크기 * 2);
}

// 여러 모양을 하나로 합친다. 한 번에 그릴 수 있어 훨씬 빠르다
function 합치기(조각목록) {
  const 자리 = [], 방향 = [], 색 = [];
  for (const [모양, 바꾸기, 색값] of 조각목록) {
    const g = (모양.index ? 모양.toNonIndexed() : 모양.clone());
    g.applyMatrix4(바꾸기);
    const c = 색깔(색값), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      자리.push(p.getX(i), p.getY(i), p.getZ(i));
      방향.push(n.getX(i), n.getY(i), n.getZ(i));
      색.push(c.r, c.g, c.b);
    }
  }
  const 결과 = new THREE.BufferGeometry();
  결과.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
  결과.setAttribute("normal", new THREE.Float32BufferAttribute(방향, 3));
  결과.setAttribute("color", new THREE.Float32BufferAttribute(색, 3));
  return 결과;
}
function 놓는법(x, y, z, 회전x = 0, 회전y = 0, 회전z = 0, 크기x = 1, 크기y = 크기x, 크기z = 크기x) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(회전x, 회전y, 회전z)),
    new THREE.Vector3(크기x, 크기y, 크기z));
}

// ---------- 그래픽카드가 쓰는 잡음 ----------
// 64×64×64칸의 입체 그림에 무작위 숫자를 넣어 두고, 그래픽카드가 꺼내 섞어 쓴다
const 잡음그림 = (() => {
  const 뽑기 = 뽑기기계(20270101), n = 64;
  const 자료 = new Uint16Array(n * n * n);
  for (let i = 0; i < 자료.length; i++) 자료[i] = THREE.DataUtils.toHalfFloat(뽑기());
  const t = new THREE.Data3DTexture(자료, n, n, n);
  t.format = THREE.RedFormat;
  t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 2;
  t.needsUpdate = true;
  return t;
})();
const 잡음코드 = `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  float n3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return textureLod(uNoise, (i + f + 0.5) / 64.0, 0.0).r;
  }
  // 겹마다 방향을 돌려서 같은 무늬가 되풀이되어 보이지 않게 한다
  const mat3 TURN = mat3(0.00, 1.62, 1.21, -1.62, 0.73, -0.97, -1.21, -0.97, 1.30);
  float fbm(vec3 p, int n) {
    float a = 0.5, s = 0.0, w = 0.0;
    for (int i = 0; i < n; i++) { s += a * n3(p); w += a; p = TURN * p + 3.7; a *= 0.5; }
    return s / w;
  }
  float ridge(vec3 p, int n) {
    float a = 0.5, s = 0.0, w = 0.0;
    for (int i = 0; i < n; i++) { float r = 1.0 - abs(n3(p) * 2.0 - 1.0); s += a * r * r; w += a; p = TURN * p + 1.9; a *= 0.5; }
    return s / w;
  }
  float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
`;

// ---------- 화면 전체에 셰이더 한 번 칠하기 ----------
const 칠판 = new THREE.Scene(), 칠카메라 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const 칠판면 = new THREE.Mesh(new THREE.BufferGeometry());
칠판면.geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
칠판면.frustumCulled = false;
칠판.add(칠판면);
function 칠하기재질(코드, 변수 = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uNoise: { value: 잡음그림 }, ...변수 },
    vertexShader: "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "varying vec2 vUv;\n" + 코드,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
}
function 칠하기(재질, 어디, 면 = 0) {
  칠판면.material = 재질;
  화면.setRenderTarget(어디, 면);
  화면.render(칠판, 칠카메라);
}
function 새판(w, h, 더 = {}) {
  return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, ...더 });
}
// 무늬를 그래픽카드로 한 번 구워서 계속 쓴다
function 무늬굽기(w, h, 코드, 변수 = {}, 반복 = true) {
  const 판 = new THREE.WebGLRenderTarget(w, h, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: 반복 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping,
    anisotropy: Math.min(품질.선명도, 화면.capabilities.getMaxAnisotropy()),
  });
  const 재질 = 칠하기재질(잡음코드 + 코드, 변수);
  칠하기(재질, 판);
  화면.setRenderTarget(null);
  재질.dispose();
  return 판.texture;
}

const 빛그림 = 무늬굽기(128, 128, `
  void main() {
    float d = length(vUv * 2.0 - 1.0);
    float a = max(0.0, 1.0 - d);
    gl_FragColor = vec4(vec3(1.0), a * a * (0.35 + 0.65 * a * a));
  }`, {}, false);

// 바위 무늬: 빨강·초록 = 표면이 기운 방향(노멀), 파랑 = 높이, 투명도 = 갈라진 틈
const 바위무늬 = 무늬굽기(품질.무늬, 품질.무늬, `
  float ph(vec2 i, float m) { return h13(vec3(mod(i, m), m * 1.7)); }
  float pn(vec2 p, float m) {
    vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(ph(i, m), ph(i + vec2(1, 0), m), f.x), mix(ph(i + vec2(0, 1), m), ph(i + 1.0, m), f.x), f.y);
  }
  float pf(vec2 u, float m, int n) { float a = 0.5, s = 0.0, w = 0.0; for (int i = 0; i < n; i++) { s += a * pn(u * m, m); w += a; m *= 2.0; a *= 0.52; } return s / w; }
  // 가장 가까운 돌 조각까지의 거리와, 조각과 조각 사이 틈까지의 거리
  vec2 cell(vec2 u, float m) {
    vec2 p = u * m, i = floor(p), f = fract(p); float a = 9.0, b = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), c = g + vec2(ph(i + g, m), ph(i + g + 57.0, m)) - f; float d = length(c);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return vec2(a, b - a);
  }
  float crack(vec2 u) {
    vec2 w = vec2(pf(u, 6.0, 4), pf(u + 0.37, 6.0, 4)) * 0.16;
    return (1.0 - smoothstep(0.0, 0.035, cell(u + w, 3.0).y)) * smoothstep(0.42, 0.62, pf(u + 0.13, 3.0, 3)); // 금이 간 곳과 멀쩡한 곳이 섞여 있다
  }
  float H(vec2 u) {
    vec2 w = vec2(pf(u, 8.0, 4), pf(u + 0.61, 8.0, 4)) * 0.06;
    float big = pf(u + w, 4.0, 7);
    float chip = smoothstep(0.0, 0.5, cell(u + w, 14.0).y);           // 깨진 면
    vec2 pit = cell(u, 34.0); float hole = smoothstep(0.34, 0.1, pit.x); // 작은 구멍
    float grit = pf(u, 96.0, 3);
    return big * 0.9 + chip * 0.16 - hole * 0.13 + grit * 0.14 - crack(u) * 0.3;
  }
  void main() {
    float e = 1.0 / ${품질.무늬}.0, h = H(vUv);
    vec2 g = vec2(H(vUv + vec2(e, 0.0)) - h, H(vUv + vec2(0.0, e)) - h) / e;
    vec3 n = normalize(vec3(-g * 0.085, 1.0));
    gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(h, 0.0, 1.0), crack(vUv));
  }`);

// 기체 무늬: 크기가 제각각인 금속 판, 이음매, 못, 긁힌 자국
// 빨강·초록 = 노멀, 파랑 = 밝기(때와 이음매), 투명도 = 거칠기
const 금속무늬 = 무늬굽기(품질.무늬, 품질.무늬, `
  float ph(vec2 i, float m) { return h13(vec3(mod(i, m), m * 1.7)); }
  float pn(vec2 p, float m) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(ph(i, m), ph(i + vec2(1, 0), m), f.x), mix(ph(i + vec2(0, 1), m), ph(i + 1.0, m), f.x), f.y);
  }
  float pf(vec2 u, float m) { return pn(u * m, m) * 0.5 + pn(u * m * 2.0, m * 2.0) * 0.3 + pn(u * m * 4.0, m * 4.0) * 0.2; }
  // 네모를 몇 번씩 무작위로 쪼개서 크기가 다른 판을 만든다: (이음매까지 거리, 판 번호, 못)
  vec3 panel(vec2 u) {
    vec2 p = u * 3.0, id = mod(floor(p), 3.0), lo = vec2(0.0), hi = vec2(1.0), f = fract(p);
    float s = h13(vec3(id, 3.0));
    for (int i = 0; i < 4; i++) {
      if (i > 1 && h13(vec3(s * 91.0, float(i), 5.0)) < 0.35) break;
      vec2 z = hi - lo; float c = 0.3 + 0.4 * h13(vec3(s * 71.0, float(i), 1.0));
      if (z.x > z.y * (0.7 + h13(vec3(s * 13.0, 2.0, float(i))) * 0.7)) { float m = mix(lo.x, hi.x, c); if (f.x < m) { hi.x = m; s = fract(s * 7.13 + 0.17); } else { lo.x = m; s = fract(s * 5.37 + 0.61); } }
      else { float m = mix(lo.y, hi.y, c); if (f.y < m) { hi.y = m; s = fract(s * 9.71 + 0.29); } else { lo.y = m; s = fract(s * 3.91 + 0.83); } }
    }
    vec2 a = f - lo, b = hi - f; float d = min(min(a.x, a.y), min(b.x, b.y));
    vec2 q = min(a, b); float along = q.x < q.y ? f.y : f.x;
    float riv = smoothstep(0.011, 0.007, length(vec2(d - 0.035, (fract(along * 18.0) - 0.5) / 18.0)));
    return vec3(d, s, riv);
  }
  float scratch(vec2 u) {
    float s = 0.0;
    s += smoothstep(0.80, 0.9, pn(u * vec2(7.0, 210.0), 210.0)) * smoothstep(0.55, 0.75, pf(u, 5.0));
    s += smoothstep(0.84, 0.92, pn(u.yx * vec2(5.0, 170.0), 170.0)) * smoothstep(0.58, 0.75, pf(u + 0.4, 6.0));
    return min(1.0, s);
  }
  float H(vec2 u) { vec3 p = panel(u); return smoothstep(0.0, 0.016, p.x) * 0.55 + p.y * 0.12 * smoothstep(0.0, 0.016, p.x) + p.z * 0.25 - scratch(u) * 0.05 + pf(u, 24.0) * 0.03; }
  void main() {
    float e = 1.0 / ${품질.무늬}.0; float h = H(vUv);
    vec2 g = vec2(H(vUv + vec2(e, 0.0)) - h, H(vUv + vec2(0.0, e)) - h) / e;
    vec3 n = normalize(vec3(-g * 0.012, 1.0)), p = panel(vUv);
    float seam = smoothstep(0.0, 0.014, p.x), dirt = pf(vUv, 4.0), s = scratch(vUv);
    float edge = smoothstep(0.05, 0.016, p.x) * smoothstep(0.5, 0.75, pf(vUv + 0.2, 16.0)); // 모서리가 닳은 자국
    float tone = mix(0.22, 1.0, seam) * (0.82 + 0.18 * p.y) * (0.78 + 0.3 * dirt) + edge * 0.3 + s * 0.2;
    gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(tone, 0.0, 1.0), clamp(0.35 + dirt * 0.4 + p.y * 0.12 - s * 0.2 - edge * 0.2, 0.0, 1.0));
  }`);
