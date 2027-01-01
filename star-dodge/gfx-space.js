// =====================================================
//  그래픽 2/6 - 우주
//  하늘(성운, 은하수, 은하), 행성, 항성, 구름, 먼지, 빛
//  먼 것부터: 하늘 → 별 → 행성 → 먼 소행성 띠 → 구름 → 먼지
//  가까울수록 많이 움직여서 깊이가 느껴진다 (패럴랙스)
// =====================================================

// 스테이지마다 다른 분위기
// 해 = 항성이 있는 방향, 폭풍 = 운석 폭풍이 올 때의 색과 번개 세기
const 분위기들 = [
  { 바탕: "#02040c", 안개: "#0a1530", 구름색: "#4a78c8", 구름세기: 0.5, 먼지: "#9fbcff", 먼바위: 220,
    성운: ["#0d3b8c", "#3a6fd8", "#7a4fc0"], 먼지띠: "#120a08", 씨앗: 3.1, 짙기: 0.62, 해: [-0.62, 0.3, -0.72], 해색: "#fff1dc", 해세기: 2.5,
    폭풍: { 색: "#4f8dff", 번개: 0.25 },
    행성: { 종류: 0, 색들: ["#061a3c", "#1f5a35", "#8a7548", "#eef4f8"], 대기: "#4f9dff", 반지름: 300, 자리: [430, -210, -900], 씨앗: 3.7 } },
  { 바탕: "#0a0418", 안개: "#2a1248", 구름색: "#c070e0", 구름세기: 1, 먼지: "#e6b0ff", 먼바위: 200,
    성운: ["#8a1f78", "#2f6fc8", "#ff8a6a"], 먼지띠: "#1a0712", 씨앗: 11.4, 짙기: 0.95, 해: [0.75, 0.32, -0.55], 해색: "#ffe2f2", 해세기: 2.4,
    폭풍: { 색: "#e04fff", 번개: 0.9 },
    행성: { 종류: 1, 색들: ["#4a2038", "#b8646a", "#f0c09a", "#7a3a58"], 대기: "#ff9ad8", 반지름: 210, 자리: [-430, 130, -880], 씨앗: 8.3, 고리색: [0.95, 0.78, 0.82] } },
  { 바탕: "#080605", 안개: "#2a2018", 구름색: "#a88860", 구름세기: 0.75, 먼지: "#e0c298", 먼바위: 1000,
    성운: ["#5a3418", "#a8763c", "#3a5a78"], 먼지띠: "#0c0805", 씨앗: 21.7, 짙기: 0.6, 해: [0.55, 0.5, 0.35], 해색: "#ffe6c0", 해세기: 2.5,
    폭풍: { 색: "#ffb050", 번개: 0.1 },
    행성: { 종류: 2, 색들: ["#2c211a", "#6e5340", "#a89070", "#d8c8b0"], 대기: "#c8a070", 반지름: 330, 자리: [460, 190, -950], 씨앗: 14.9 } },
  { 바탕: "#170503", 안개: "#3a1006", 구름색: "#ff8040", 구름세기: 0.6, 먼지: "#ffb070", 먼바위: 260,
    성운: ["#8a1c08", "#ff6a20", "#ffc060"], 먼지띠: "#140302", 씨앗: 33.2, 짙기: 0.7, 해: [-0.4, 0.2, -0.9], 해색: "#ffc27a", 해세기: 2.8,
    폭풍: { 색: "#ff5a10", 번개: 0.3 },
    행성: { 종류: 3, 대기: "#ff7a20", 반지름: 230, 자리: [-430, 210, -930], 씨앗: 21.3 } },
  { 바탕: "#020a08", 안개: "#0c2a22", 구름색: "#4ab090", 구름세기: 0.9, 먼지: "#9ae8c8", 먼바위: 320,
    성운: ["#0a5a48", "#2aa88a", "#4a5ac0"], 먼지띠: "#020806", 씨앗: 47.6, 짙기: 0.8, 해: [-0.8, 0.25, 0.1], 해색: "#d8fff0", 해세기: 2.3,
    폭풍: { 색: "#30ffb0", 번개: 1 },
    행성: { 종류: 4, 색들: ["#0c1412", "#24403a", "#5a7466", "#a0b0a0"], 대기: "#3ae0a8", 반지름: 270, 자리: [400, 170, -900], 씨앗: 30.8 } },
];
let 분위기 = 분위기들[0];
const 해방향 = new THREE.Vector3(...분위기.해).normalize();

// ---------- 하늘 ----------
// 성운 속을 한 걸음씩 나아가며 빛과 먼지를 쌓는다 (볼류메트릭 레이마칭).
// 매 순간 하기에는 무거워서, 주사위 모양 그림 6장에 미리 구워 둔다
const 하늘변수 = {
  uFace: { value: 0 }, uSize: { value: 품질.하늘 }, uSeed: { value: 0 }, uDense: { value: 1 }, uBase: { value: 색깔("#000") },
  uA: { value: 색깔("#000") }, uB: { value: 색깔("#000") }, uC: { value: 색깔("#000") }, uDust: { value: 색깔("#000") }, uSun: { value: new THREE.Vector3() },
};
const 하늘재질 = 칠하기재질(잡음코드 + `
  uniform float uSize, uSeed, uDense; uniform int uFace; uniform vec3 uBase, uA, uB, uC, uDust, uSun;
  float field(vec3 p) {
    vec3 w = vec3(fbm(p * 1.3 + 5.0, 3), fbm(p * 1.3 + 17.0, 3), fbm(p * 1.3 + 31.0, 3)) - 0.5;
    return fbm(p * 2.1 + w * 1.9, 5) * 0.72 + ridge(p * 3.1 + w * 1.2, 4) * 0.28;
  }
  float stars(vec3 d, float scale, float amount) {
    vec3 p = d * scale, i = floor(p), r = h33(i + uSeed);
    float s = h13(i * 1.31 + 7.0);
    return s < amount ? exp(-dot(p - i - 0.2 - r * 0.6, p - i - 0.2 - r * 0.6) * 26.0) * (0.3 + r.x) : 0.0;
  }
  void main() {
    vec2 q = gl_FragCoord.xy / uSize * 2.0 - 1.0; vec3 d;
    if (uFace == 0) d = vec3(1.0, -q.y, -q.x); else if (uFace == 1) d = vec3(-1.0, -q.y, q.x);
    else if (uFace == 2) d = vec3(q.x, 1.0, q.y); else if (uFace == 3) d = vec3(q.x, -1.0, -q.y);
    else if (uFace == 4) d = vec3(q.x, -q.y, 1.0); else d = vec3(-q.x, -q.y, -1.0);
    d = normalize(d);
    vec3 S = vec3(uSeed, uSeed * 1.7, -uSeed * 0.6);

    // 은하수: 비스듬한 띠. 가운데에는 어두운 먼지 길이 있다
    vec3 axis = normalize(vec3(0.42, 0.86, 0.28 + sin(uSeed) * 0.3));
    float b = dot(d, axis) + (fbm(d * 2.2 + S, 3) - 0.5) * 0.16;
    float band = exp(-b * b * 22.0), core = pow(max(0.0, dot(d, normalize(cross(axis, vec3(0.3, 0.2, 1.0))))), 6.0);
    float lane = smoothstep(0.42, 0.7, ridge(d * 4.2 + S, 5)) * exp(-b * b * 120.0);
    vec3 far = uBase + mix(vec3(0.55, 0.62, 0.85), vec3(1.0, 0.82, 0.6), core) * band * (0.07 + 0.2 * core) * (0.5 + fbm(d * 9.0 + S, 5)) * (1.0 - lane * 0.85);
    far += vec3(0.85, 0.9, 1.0) * (stars(d, 210.0, 0.05 + band * 0.22) * 0.35 + stars(d, 120.0, 0.03 + band * 0.05) * 0.5);

    // 먼 은하 몇 개: 기울어진 소용돌이
    for (int i = 0; i < 7; i++) {
      vec3 r = h33(vec3(float(i) * 7.3, uSeed, 2.0)) * 2.0 - 1.0; vec3 g = normalize(r);
      vec3 u = normalize(cross(g, vec3(0.3, 1.0, 0.2))), v = cross(g, u);
      float an = float(i) * 1.7, size = 0.02 + 0.05 * h13(vec3(float(i), uSeed, 9.0));
      vec2 p = vec2(dot(d, u), dot(d, v)) / size; p = mat2(cos(an), sin(an), -sin(an), cos(an)) * p; p.y *= 1.5 + 2.2 * h13(vec3(uSeed, float(i), 1.0));
      float l = length(p); if (dot(d, g) < 0.0 || l > 3.0) continue;
      float arm = 0.5 + 0.5 * sin(atan(p.y, p.x) * 2.0 - log(l + 0.05) * 4.5 + n3(vec3(p * 3.0, float(i))) * 1.5);
      far += mix(vec3(0.45, 0.6, 1.0), vec3(1.0, 0.8, 0.55), exp(-l * 2.0)) * (exp(-l * l * 9.0) * 0.5 + exp(-l * 1.9) * arm * 0.16) * smoothstep(3.0, 1.5, l);
    }

    // 성운: 앞에서 뒤로 나아가며 쌓는다
    float region = fbm(d * 1.25 + S * 1.3, 3);
    vec3 col = vec3(0.0); float T = 1.0;
    for (int i = 0; i < 30; i++) {
      float t = 0.7 + float(i) * 0.05; vec3 p = d * t + S;
      float f = field(p), den = smoothstep(0.46, 0.74, f + (region - 0.53) * 1.0) * uDense;
      if (den > 0.004) {
        float shade = exp(-4.5 * max(0.0, field(p + uSun * 0.09) - f + 0.05)); // 항성 쪽이 비어 있을수록 밝다
        float k = fbm(p * 1.5 + 40.0, 3), edge = 1.0 - smoothstep(0.1, 0.9, den);
        vec3 c = mix(uA, uB, smoothstep(0.36, 0.62, k)); c = mix(c, uC, smoothstep(0.55, 0.72, fbm(p * 2.3 + 80.0, 3)) * 0.8);
        float soot = smoothstep(0.5, 0.68, ridge(p * 2.6 + 23.0, 4)); // 빛을 가리는 검은 먼지
        vec3 e = mix(c * (0.3 + 1.5 * shade + edge * 0.8), uDust, soot * 0.85);
        float a = den * (0.07 + soot * 0.11);
        col += T * a * e; T *= 1.0 - a;
      }
    }
    vec3 haze = mix(uA, uB, fbm(d * 1.6 + S * 2.0, 4)) * (0.02 + 0.10 * fbm(d * 2.4 + S, 4) * region);
    gl_FragColor = vec4((far + haze) * T + col * 0.8, 1.0);
  }`, 하늘변수);

// 하늘은 두 장: 지금 것과, 다음 스테이지를 위해 조금씩 미리 구워 두는 것
const 하늘판들 = [0, 1].map(() => {
  const 판 = new THREE.WebGLCubeRenderTarget(품질.하늘, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  return { 판, 스테이지: 0, 칸: 0, 주변빛: null };
});
const 하늘나눔 = 4, 하늘칸수 = 6 * 하늘나눔 * 하늘나눔; // 한 번에 조금씩만 구워서 게임이 멈칫하지 않게 한다
function 하늘한칸굽기(하늘) {
  const 정보 = 분위기들[하늘.스테이지 - 1], u = 하늘변수, n = 품질.하늘 / 하늘나눔;
  const 면 = Math.floor(하늘.칸 / (하늘나눔 * 하늘나눔)), 칸 = 하늘.칸 % (하늘나눔 * 하늘나눔);
  u.uFace.value = 면; u.uSeed.value = 정보.씨앗; u.uDense.value = 정보.짙기;
  u.uBase.value.set(정보.바탕).multiplyScalar(0.6);
  u.uA.value.set(정보.성운[0]); u.uB.value.set(정보.성운[1]); u.uC.value.set(정보.성운[2]); u.uDust.value.set(정보.먼지띠);
  u.uSun.value.set(...정보.해).normalize();
  하늘.판.scissorTest = true;
  하늘.판.scissor.set((칸 % 하늘나눔) * n, Math.floor(칸 / 하늘나눔) * n, n, n);
  칠하기(하늘재질, 하늘.판, 면);
  화면.setRenderTarget(null);
  하늘.칸++;
}
let 지금하늘 = 하늘판들[0];
function 하늘바꾸기(스테이지) {
  지금하늘 = 하늘판들.find((h) => h.스테이지 === 스테이지) || 하늘판들.find((h) => h !== 지금하늘);
  if (지금하늘.스테이지 !== 스테이지) Object.assign(지금하늘, { 스테이지, 칸: 0 });
  while (지금하늘.칸 < 하늘칸수) 하늘한칸굽기(지금하늘); // 아직 덜 구웠으면 마저 굽는다
}
// 게임을 하는 동안 다음 스테이지의 하늘을 한 칸씩 굽는다
let 하늘쉬기 = 0;
function 다음하늘굽기(스테이지) {
  if (++하늘쉬기 % 4) return;
  const 다음 = 스테이지 < 분위기들.length ? 스테이지 + 1 : 1;
  const h = 하늘판들.find((h) => h !== 지금하늘);
  if (h.스테이지 !== 다음) Object.assign(h, { 스테이지: 다음, 칸: 0 });
  if (h.칸 < 하늘칸수) 하늘한칸굽기(h);
}

const 하늘공 = new THREE.Mesh(new THREE.IcosahedronGeometry(1500, 3), new THREE.ShaderMaterial({
  uniforms: { uSky: { value: null }, uGain: { value: 1 }, uTint: { value: 색깔("#fff") }, uFlash: { value: 색깔("#000") }, uNoise: { value: 잡음그림 }, uTime: { value: 0 } },
  vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: 잡음코드 + `uniform samplerCube uSky; uniform float uGain, uTime; uniform vec3 uTint, uFlash; varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir), c = textureCube(uSky, d).rgb * uGain;
      // 번개: 성운의 짙은 곳이 속에서 번쩍인다
      c += uFlash * (dot(c, vec3(1.2)) + 0.05) * smoothstep(0.45, 0.75, fbm(d * 3.0 + floor(uTime * 3.0), 3));
      gl_FragColor = vec4(c * uTint, 1.0);
    }`,
  side: THREE.BackSide, depthWrite: false, depthTest: false,
}));
하늘공.frustumCulled = false;
하늘공.renderOrder = -20;
세상.add(하늘공);

// 또렷한 별: 밝기와 색이 제각각이고, 밝은 별은 살짝 빛이 번진다
const 별층 = new THREE.Group();
{
  const 뽑기 = 뽑기기계(99), 자리 = [], 색 = [], 크기 = [];
  for (let i = 0; i < 4200; i++) {
    const 높낮이 = 뽑기() * 2 - 1, 각 = 뽑기() * Math.PI * 2, 옆 = Math.sqrt(1 - 높낮이 * 높낮이);
    자리.push(Math.cos(각) * 옆 * 1400, 높낮이 * 1400, Math.sin(각) * 옆 * 1400);
    const 밝기 = 0.1 + Math.pow(뽑기(), 14) * 6, 온도 = 뽑기(); // 어두운 별은 많고 밝은 별은 드물다
    색.push(밝기 * (온도 < 0.25 ? 1.1 : 0.75 + 온도 * 0.2), 밝기 * 0.86, 밝기 * (온도 < 0.25 ? 0.6 : 1.1));
    크기.push(1.3 + Math.min(2.6, 밝기 * 0.8));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(색, 3));
  g.setAttribute("aSize", new THREE.Float32BufferAttribute(크기, 1));
  const 별점 = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 1 } },
    vertexShader: "attribute float aSize; attribute vec3 color; uniform float uScale; varying vec3 vC; void main() { vC = color; gl_PointSize = aSize * uScale * 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * exp(-d * d * 5.0) * smoothstep(1.0, 0.7, d), 1.0); }",
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, // 투명 목록에 넣지 않아서 바위 뒤에 가려진다
  }));
  별점.frustumCulled = false;
  별점.renderOrder = -19;
  별층.add(별점);
  별층.점 = 별점;
  세상.add(별층);
}

// ---------- 행성 ----------
// 땅의 높이, 구름, 바다를 그래픽카드로 굽는다. 종류: 0 지구형, 1 가스, 2 바위, 3 항성, 4 얼어붙은 죽은 별
const 행성굽기코드 = `
  uniform int uKind; uniform float uSeed; uniform vec3 uCol[4];
  vec3 dirOf(vec2 uv) { float a = uv.x * 6.2831853, b = (1.0 - uv.y) * 3.14159265; return vec3(-cos(a) * sin(b), cos(b), sin(a) * sin(b)); }
  float crater(vec3 p) {
    vec3 i = floor(p), f = fract(p); float h = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(x, y, z), r = h33(i + g + uSeed); float R = 0.18 + 0.34 * r.z, d = length(g + r - f) / R;
      if (d < 1.6) h += (d < 1.0 ? (d * d - 1.0) * 0.8 + 0.25 : 0.25 * exp(-(d - 1.0) * 6.0)) * R * step(0.35, r.x);
    }
    return h;
  }
  float height(vec3 d) {
    vec3 S = vec3(uSeed, uSeed * 0.7, uSeed * 1.9), p = d * 1.5 + S;
    if (uKind == 0) {
      vec3 w = vec3(fbm(p * 1.4, 4), fbm(p * 1.4 + 9.0, 4), fbm(p * 1.4 + 21.0, 4)) - 0.5;
      float land = fbm(p * 1.3 + w * 1.5, 8);
      return land + smoothstep(0.5, 0.62, land) * (ridge(d * 7.0 + S + w, 7) - 0.3) * 0.26;
    }
    if (uKind == 1) {
      float warp = fbm(vec3(d.x * 2.0, d.y * 7.0, d.z * 2.0) + S, 5) - 0.5;
      float curl = fbm(vec3(d.x * 5.0, d.y * 22.0, d.z * 5.0) + S + warp * 3.0, 5) - 0.5;
      return 0.5 + 0.32 * sin(d.y * 17.0 + warp * 5.5) + 0.12 * sin(d.y * 43.0 + curl * 6.0) + curl * 0.32;
    }
    float base = fbm(p * 2.0, 7) * 0.8 + ridge(d * 4.0 + S, 6) * 0.25;
    return base + (crater(d * 3.0 + S) + crater(d * 7.0 + S) * 0.6 + crater(d * 17.0 + S) * 0.3) * (uKind == 2 ? 0.34 : 0.2);
  }`;
const 행성색코드 = 행성굽기코드 + `
  void main() {
    vec3 d = dirOf(vUv), S = vec3(uSeed); float h = height(d), lat = abs(d.y), cloud = 0.0; vec3 c;
    float n = fbm(d * 11.0 + S, 5);
    if (uKind == 0) {
      float land = smoothstep(0.515, 0.525, h);
      vec3 sea = mix(uCol[0], uCol[0] * 3.2 + vec3(0.0, 0.05, 0.06), smoothstep(0.42, 0.522, h));
      float dry = smoothstep(0.4, 0.62, fbm(d * 3.0 + S + 30.0, 5) + (0.35 - abs(lat - 0.35)) * 0.35);
      vec3 ground = mix(uCol[1] * (0.6 + n * 0.8), uCol[2] * (0.7 + n * 0.6), dry);
      ground = mix(ground, vec3(0.28, 0.25, 0.23), smoothstep(0.6, 0.72, h));
      ground = mix(ground, uCol[3], max(smoothstep(0.70, 0.78, h + n * 0.05), smoothstep(0.80, 0.86, lat + n * 0.12)));
      c = mix(mix(sea, uCol[3], smoothstep(0.86, 0.9, lat + n * 0.12)), ground, land);
      // 소용돌이치는 구름
      vec3 w = vec3(fbm(d * 2.2 + S, 4), fbm(d * 2.2 + S + 7.0, 4), fbm(d * 2.2 + S + 13.0, 4)) - 0.5;
      cloud = smoothstep(0.5, 0.72, fbm(vec3(d.x, d.y * 1.7, d.z) * 3.4 + S * 2.0 + w * 3.4, 8) + 0.05 * sin(lat * 14.0));
    } else if (uKind == 1) {
      c = mix(uCol[0], uCol[1], smoothstep(0.1, 0.42, h)); c = mix(c, uCol[2], smoothstep(0.4, 0.66, h)); c = mix(c, uCol[3], smoothstep(0.72, 0.98, h));
      c *= 0.85 + 0.3 * n;
    } else {
      c = mix(uCol[0], uCol[1], smoothstep(0.3, 0.5, h)); c = mix(c, uCol[2], smoothstep(0.48, 0.66, h + (n - 0.5) * 0.2)); c = mix(c, uCol[3], smoothstep(0.66, 0.85, h));
      if (uKind == 4) cloud = smoothstep(0.55, 0.85, fbm(d * 3.0 + S * 3.0 + fbm(d * 2.0, 4) * 2.0, 6)) * 0.7;
      else cloud = smoothstep(0.62, 0.9, fbm(vec3(d.x, d.y * 3.0, d.z) * 2.5 + S, 6)) * 0.35;
    }
    gl_FragColor = vec4(sqrt(clamp(c, 0.0, 1.0)), cloud);
  }`;
const 행성결코드 = 행성굽기코드 + `
  uniform float uW;
  void main() {
    vec3 d = dirOf(vUv); float e = 6.2831853 / uW, h = height(d);
    vec3 east = normalize(vec3(d.z, 0.0, -d.x) + 1e-5), north = cross(d, east);
    float k = uKind == 1 ? 0.0 : 1.0;
    float hx = height(normalize(d + east * e)) - h, hy = height(normalize(d + north * e)) - h;
    float sea = uKind == 0 ? 1.0 - smoothstep(0.515, 0.525, h) : 0.0;
    vec2 g = vec2(hx, hy) / e * 0.075 * k * (1.0 - sea);
    float glow = uKind == 4 ? smoothstep(0.93, 0.99, ridge(d * 3.2 + uSeed, 5) + 0.12 * fbm(d * 9.0, 3)) : 0.0;
    gl_FragColor = vec4(clamp(-g * 0.5 + 0.5, 0.0, 1.0), sea, glow);
  }`;

const 행성공 = new THREE.SphereGeometry(1, 96, 64), 대기공 = new THREE.SphereGeometry(1, 64, 40);
const 행성정점 = `varying vec2 vUv; varying vec3 vN, vW, vC; varying float vR; varying vec3 vE, vT;
  void main() {
    vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.0)).xyz;
    vC = modelMatrix[3].xyz; vR = length(modelMatrix[0].xyz);
    vec3 e = vec3(normal.z, 0.0, -normal.x); vE = normalize(mat3(modelMatrix) * (length(e) < 1e-3 ? vec3(1, 0, 0) : e)); vT = cross(vN, vE);
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;
function 행성만들기(정보) {
  const 묶음 = new THREE.Group();
  묶음.반지름 = 정보.반지름;
  묶음.주인자리 = new THREE.Vector3(...정보.자리);
  묶음.제자리 = new THREE.Vector3();
  묶음.visible = false;
  const 대기색 = 색깔(정보.대기);
  let 공;
  if (정보.종류 === 3) {
    // 항성: 끓는 불바다. 아주 밝아서 둘레로 빛이 번진다
    공 = new THREE.Mesh(행성공, new THREE.ShaderMaterial({
      uniforms: { uNoise: { value: 잡음그림 }, uTime: { value: 0 }, uPower: { value: 1 } },
      vertexShader: "varying vec3 vP, vN, vW; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }",
      fragmentShader: 잡음코드 + `varying vec3 vP, vN, vW; uniform float uTime, uPower;
        void main() {
          vec3 p = normalize(vP), w = vec3(fbm(p * 3.0 + uTime * 0.03, 4), fbm(p * 3.0 + 9.0 - uTime * 0.02, 4), fbm(p * 3.0 + 21.0, 4)) - 0.5;
          float cell = ridge(p * 9.0 + w * 3.0 + uTime * 0.02, 5), big = fbm(p * 2.4 + w * 2.0, 5), nv = max(0.0, dot(normalize(vN), normalize(cameraPosition - vW)));
          float spot = smoothstep(0.34, 0.25, fbm(p * 2.0 + 40.0 + w, 4));
          float heat = clamp(cell * 0.75 + big * 0.55 - spot * 0.7, 0.0, 1.3);
          vec3 c = mix(vec3(0.5, 0.03, 0.0), vec3(1.0, 0.25, 0.03), smoothstep(0.1, 0.55, heat)); c = mix(c, vec3(1.0, 0.72, 0.28), smoothstep(0.5, 1.05, heat));
          gl_FragColor = vec4(c * (1.1 + 2.2 * heat) * (0.45 + 0.75 * nv) * uPower + vec3(1.0, 0.3, 0.05) * pow(1.0 - nv, 3.0) * 1.6, 1.0);
        }`,
    }));
  } else {
    const W = 품질.행성, 변수 = () => ({ uKind: { value: 정보.종류 }, uSeed: { value: 정보.씨앗 }, uCol: { value: 정보.색들.map(색깔) }, uW: { value: W } });
    공 = new THREE.Mesh(행성공, new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: 무늬굽기(W, W / 2, 행성색코드, 변수(), false) }, uBump: { value: 무늬굽기(W, W / 2, 행성결코드, 변수(), false) },
        uSunDir: { value: 해방향 }, uSun: { value: 색깔("#fff") }, uAir: { value: 대기색 }, uTime: { value: 0 }, uRing: { value: 정보.고리색 ? 1 : 0 },
        uRingN: { value: new THREE.Vector3(0, 1, 0) },
      },
      vertexShader: 행성정점,
      fragmentShader: `varying vec2 vUv; varying vec3 vN, vW, vC, vE, vT; varying float vR;
        uniform sampler2D uMap, uBump; uniform vec3 uSunDir, uSun, uAir, uRingN; uniform float uTime, uRing;
        void main() {
          vec3 N = normalize(vN), V = normalize(cameraPosition - vW), E = normalize(vE), T = normalize(vT);
          vec4 m = texture2D(uMap, vUv), b = texture2D(uBump, vUv);
          vec2 g = b.xy * 2.0 - 1.0; vec3 n = normalize(N + E * g.x * 2.0 + T * g.y * 2.0);
          float flat_ = dot(N, uSunDir), nl = max(0.0, dot(n, uSunDir)) * smoothstep(-0.12, 0.1, flat_);
          vec2 cu = vUv + vec2(uTime * 0.0006, 0.0);
          float cloud = texture2D(uMap, cu).a, shade = texture2D(uMap, cu + vec2(dot(uSunDir, E), dot(uSunDir, T)) * 0.0035).a;
          vec3 alb = m.rgb * m.rgb, c = alb * nl * (1.0 - shade * 0.6);
          vec3 H = normalize(uSunDir + V); // 바다에 비친 햇빛
          c += b.z * (1.0 - cloud) * (pow(max(0.0, dot(N, H)), 260.0) * 1.6 + pow(max(0.0, dot(N, H)), 30.0) * 0.12) * nl;
          c = mix(c, vec3(0.95) * (smoothstep(-0.16, 0.55, flat_) * 0.9 + max(0.0, cloud - shade) * 0.5 * nl), cloud);
          c *= mix(vec3(1.0, 0.45, 0.22), vec3(1.0), smoothstep(-0.05, 0.32, flat_)); // 해 질 녘은 붉다
          if (uRing > 0.5) { // 고리가 드리우는 그림자
            float k = dot(vC - vW, uRingN) / dot(uSunDir, uRingN); float r = length(vW + uSunDir * k - vC) / vR;
            if (k > 0.0) c *= 1.0 - 0.6 * smoothstep(1.35, 1.45, r) * smoothstep(2.25, 2.1, r);
          }
          c = c * uSun + alb * 0.03 + vec3(0.25, 1.0, 0.7) * b.w * 1.2;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
  }
  공.scale.setScalar(정보.반지름);
  공.rotation.z = 0.35;
  묶음.공 = 공;

  // 대기: 시선이 지나는 공기층을 따라가며 햇빛이 흩어지는 양을 더한다 (대기 산란)
  const 항성 = 정보.종류 === 3, 두께 = 항성 ? 1.5 : 정보.종류 === 2 ? 1.03 : 1.065;
  const 대기 = new THREE.Mesh(대기공, new THREE.ShaderMaterial({
    uniforms: { uSunDir: { value: 해방향 }, uSun: { value: 색깔("#fff") }, uAir: { value: 대기색 }, uIn: { value: 1 / 두께 }, uNoise: { value: 잡음그림 }, uTime: { value: 0 } },
    vertexShader: "varying vec3 vW, vC; varying float vR; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vC = modelMatrix[3].xyz; vR = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }",
    fragmentShader: 잡음코드 + `varying vec3 vW, vC; varying float vR; uniform vec3 uSunDir, uSun, uAir; uniform float uIn, uTime;
      void main() {
        vec3 o = (cameraPosition - vC) / vR, d = normalize(vW - cameraPosition);
        float b = dot(o, d), c = dot(o, o), h = b * b - c + 1.0; if (h < 0.0) discard;
        float t0 = -b - sqrt(h), t1 = -b + sqrt(h), h2 = b * b - c + uIn * uIn;
        if (h2 > 0.0) t1 = -b - sqrt(h2);
        float s = (t1 - t0) / 12.0; vec3 sum = vec3(0.0);
        for (int i = 0; i < 12; i++) {
          vec3 p = o + d * (t0 + s * (float(i) + 0.5)); float r = length(p), a = clamp((r - uIn) / (1.0 - uIn), 0.0, 1.0);
          ${항성 ? `
          // 코로나: 항성 둘레에서 일렁이는 빛
          float ray = fbm(p / r * 4.0 + uTime * 0.05, 4);
          sum += uAir * exp(-a * (5.0 + ray * 9.0)) * (1.0 - a) * s * 2.6;` : `
          float sunUp = dot(p / r, uSunDir), lit = smoothstep(-0.22, 0.28, sunUp);
          vec3 tint = mix(vec3(1.0, 0.38, 0.16), uAir, smoothstep(-0.1, 0.35, sunUp));
          sum += tint * lit * exp(-a * 4.5) * (1.0 - a) * s * 7.0;`}
        }
        float mu = dot(d, uSunDir);
        gl_FragColor = vec4(sum * uSun * ${항성 ? "1.0" : "(0.55 + 0.45 * mu * mu + 0.6 * pow(max(0.0, mu), 12.0))"}, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  대기.scale.setScalar(정보.반지름 * 두께);
  묶음.대기 = 대기;
  묶음.add(공, 대기);

  if (정보.고리색) {
    const 고리 = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.25, 160, 1), new THREE.ShaderMaterial({
      uniforms: { uNoise: { value: 잡음그림 }, uCol: { value: new THREE.Vector3(...정보.고리색) }, uSunDir: { value: 해방향 }, uSun: { value: 색깔("#fff") } },
      vertexShader: "varying float vD; varying vec3 vW, vC; varying float vR; void main() { vD = length(position.xy); vW = (modelMatrix * vec4(position, 1.0)).xyz; vC = modelMatrix[3].xyz; vR = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }",
      fragmentShader: 잡음코드 + `varying float vD, vR; varying vec3 vW, vC; uniform vec3 uCol, uSunDir, uSun;
        void main() {
          float a = fbm(vec3(vD * 26.0, 3.0, 1.0), 6), gap = smoothstep(0.02, 0.035, abs(vD - 1.86));
          a = smoothstep(0.3, 0.75, a) * smoothstep(1.35, 1.45, vD) * smoothstep(2.25, 2.1, vD) * gap;
          vec3 p = (vW - vC) / vR; float k = dot(p, uSunDir); // 행성의 그림자가 고리에 드리운다
          float dark = k < 0.0 ? smoothstep(0.97, 1.03, length(p - uSunDir * k)) : 1.0;
          float fwd = pow(max(0.0, dot(normalize(vW - cameraPosition), uSunDir)), 4.0);
          gl_FragColor = vec4(uCol * uSun * (0.28 + fwd * 0.8) * (0.06 + 0.94 * dark) * (0.6 + 0.6 * n3(vec3(vD * 60.0, 1.0, 1.0))), a * 0.85);
        }`,
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
    }));
    고리.rotation.set(1.28, 0.32, 0);
    고리.scale.setScalar(정보.반지름);
    고리.updateMatrixWorld();
    공.material.uniforms.uRingN.value.set(0, 0, 1).applyEuler(고리.rotation);
    묶음.add(고리);
    묶음.고리 = 고리;
  }
  for (const o of 묶음.children) o.renderOrder = -15;
  대기.renderOrder = -14;
  if (묶음.고리) 묶음.고리.renderOrder = -13;
  세상.add(묶음);
  return 묶음;
}
for (const 하나 of 분위기들) 하나.행성 = 행성만들기(하나.행성);
let 보이는행성들 = [];

// ---------- 항성과 빛 ----------
const 하늘빛 = new THREE.HemisphereLight(0xffffff, 0x223355, 0.12);
const 햇빛 = new THREE.DirectionalLight(0xffffff, 3);
const 뒷빛 = new THREE.DirectionalLight(0x88aaff, 0.35); // 카메라 쪽에서 비추는 약한 빛. 그늘이 새까매지지 않게 한다
const 폭발빛 = new THREE.PointLight(0xffaa60, 0, 120, 2);
const 엔진빛 = new THREE.PointLight(0x4aa8ff, 0, 9, 2);
if (품질.그림자) {
  햇빛.castShadow = true;
  햇빛.shadow.mapSize.setScalar(품질.그림자);
  Object.assign(햇빛.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 220 });
  햇빛.shadow.bias = -0.0006;
  햇빛.shadow.normalBias = 0.05;
}
세상.add(하늘빛, 햇빛, 햇빛.target, 뒷빛, 뒷빛.target, 폭발빛, 엔진빛);

const 해원반 = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { uSun: { value: 색깔("#fff") } },
  vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying vec2 vP; uniform vec3 uSun;
    void main() { float d = length(vP); vec3 c = uSun * (smoothstep(0.105, 0.085, d) * 14.0 + exp(-d * 9.0) * 1.1 + pow(max(0.0, 1.0 - d), 4.0) * 0.16); gl_FragColor = vec4(c, 1.0); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
}));
해원반.scale.setScalar(300);
해원반.renderOrder = -18;
해원반.frustumCulled = false;
세상.add(해원반);

// 금속과 바위에 비칠 주변 풍경: 그 스테이지의 하늘과 항성을 비춰서 굽는다 (간접광과 반사광)
const 비침방 = new THREE.Scene(), 비침기계 = new THREE.PMREMGenerator(화면);
const 비침하늘 = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
  uniforms: { uSky: { value: null }, uSunDir: { value: 해방향 }, uSun: { value: 색깔("#fff") }, uAmb: { value: 색깔("#fff") } },
  vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform samplerCube uSky; uniform vec3 uSunDir, uSun, uAmb; varying vec3 vD;
    void main() { vec3 d = normalize(vD); float s = dot(d, uSunDir);
      vec3 c = textureCube(uSky, d).rgb * 2.6 + uAmb * (0.10 + 0.09 * d.y) + uSun * (smoothstep(0.965, 0.985, s) * 7.0 + pow(max(0.0, s), 6.0) * 0.22);
      c += vec3(0.55, 0.65, 0.9) * smoothstep(0.8, 0.95, dot(d, normalize(vec3(-uSunDir.x, 0.9, -uSunDir.z)))) * 0.9; // 위쪽의 부드러운 반사판
      gl_FragColor = vec4(c, 1.0); }`,
  side: THREE.BackSide,
}));
비침방.add(비침하늘);

// ---------- 떠다니는 구름 ----------
// 빛을 받은 연기 덩어리를 입체로 계산해 한 장에 구워 두고, 여러 장을 겹쳐 놓는다
const 연기그림 = 무늬굽기(512, 512, `
  float den(vec3 p) { float r = length(p); return smoothstep(0.42, 0.75, fbm(p * 2.6 + 11.0 + (fbm(p * 3.0, 4) - 0.5) * 1.4, 6) + 0.34 - r * 0.62) * smoothstep(1.0, 0.7, r); }
  void main() {
    vec2 q = vUv * 2.0 - 1.0; float T = 1.0, c = 0.0;
    for (int i = 0; i < 36; i++) {
      vec3 p = vec3(q, 1.0 - float(i) / 18.0); float d = den(p); if (d < 0.01) continue;
      float l = exp(-(den(p + vec3(0.1, 0.14, 0.05)) + den(p + vec3(0.2, 0.28, 0.1))) * 1.5), a = d * 0.13;
      c += T * a * (0.18 + l); T *= 1.0 - a;
    }
    float a = 1.0 - T; gl_FragColor = vec4(vec3(clamp(c / max(a, 0.001), 0.0, 1.0)), a);
  }`, {}, false);

// 멀리 떠 있는 커다란 구름 (하늘보다 앞이라서 더 많이 움직인다)
const 성운들 = Array.from({ length: 14 }, (_, i) => {
  const 뽑기 = 뽑기기계(700 + i * 37);
  뽑기();
  const 판 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: 연기그림, transparent: true, depthWrite: false, fog: false, opacity: 0.3 }));
  const 높낮이 = 1 - ((i + 0.5) / 14) * 2, 옆 = Math.sqrt(1 - 높낮이 * 높낮이), 각 = i * 2.4 + 뽑기();
  판.제자리 = new THREE.Vector3(Math.cos(각) * 옆, 높낮이, Math.sin(각) * 옆).multiplyScalar(560 + 뽑기() * 160);
  판.돌림 = 뽑기() * 6;
  판.밝기 = 0.35 + 뽑기() * 0.65;
  판.scale.set(420 + 뽑기() * 500, 300 + 뽑기() * 320, 1);
  판.renderOrder = -6;
  세상.add(판);
  return 판;
});

// 가까운 옅은 구름: 우주선이 헤치고 지나간다. 카메라 둘레 상자를 벗어나면 반대쪽에서 다시 나온다
const 구름칸 = 230;
const 구름재질 = new THREE.ShaderMaterial({
  uniforms: { uCam: { value: new THREE.Vector3() }, uMap: { value: 연기그림 }, uCol: { value: 색깔("#fff") }, uGain: { value: 1 }, uSunDir: { value: 해방향 } },
  vertexShader: `attribute vec4 aPos; attribute vec2 aSpin; uniform vec3 uCam, uSunDir; varying vec2 vUv; varying float vFade, vSun;
    void main() {
      vec3 p = mod(aPos.xyz - uCam + ${구름칸}.0, ${구름칸 * 2}.0) - ${구름칸}.0; float d = length(p);
      vFade = smoothstep(${구름칸}.0, 130.0, d) * smoothstep(12.0, 75.0, d);
      vSun = pow(max(0.0, dot(normalize(p), uSunDir)), 5.0);
      vUv = uv; vec2 q = position.xy; q = mat2(cos(aSpin.x), sin(aSpin.x), -sin(aSpin.x), cos(aSpin.x)) * q * aPos.w * vec2(1.0, aSpin.y);
      vec4 v = viewMatrix * vec4(p + cameraPosition, 1.0); v.xy += q; gl_Position = vFade > 0.002 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
    }`,
  fragmentShader: `varying vec2 vUv; varying float vFade, vSun; uniform sampler2D uMap; uniform vec3 uCol; uniform float uGain;
    void main() { vec4 t = texture2D(uMap, vUv); float a = t.a * vFade * uGain; gl_FragColor = vec4(uCol * t.r * (0.5 + vSun * 2.5) * a, a * 0.75); }`,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
if (품질.구름) {
  const g = new THREE.InstancedBufferGeometry(), 판 = new THREE.PlaneGeometry(2, 2), 뽑기 = 뽑기기계(77), 자리 = [], 돌림 = [];
  g.index = 판.index; g.setAttribute("position", 판.attributes.position); g.setAttribute("uv", 판.attributes.uv);
  for (let i = 0; i < 품질.구름; i++) {
    자리.push(뽑기() * 구름칸 * 2, 뽑기() * 구름칸 * 2, 뽑기() * 구름칸 * 2, 38 + 뽑기() * 62);
    돌림.push(뽑기() * 6.3, 0.5 + 뽑기() * 0.5);
  }
  g.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(자리), 4));
  g.setAttribute("aSpin", new THREE.InstancedBufferAttribute(new Float32Array(돌림), 2));
  const 구름들 = new THREE.Mesh(g, 구름재질);
  구름들.frustumCulled = false;
  구름들.renderOrder = 3;
  세상.add(구름들);
}

// 우주먼지: 빠르게 스쳐 지나가는 선. 위치 계산은 그래픽카드가 한다
const 먼지칸 = 75;
const 먼지재질 = new THREE.ShaderMaterial({
  uniforms: {
    uCam: { value: new THREE.Vector3() }, uStreak: { value: new THREE.Vector3() },
    uGain: { value: 1 }, uColor: { value: 색깔("#9fb8ff") },
  },
  vertexShader: `attribute float aEnd; attribute float aLight; uniform vec3 uCam, uStreak; varying float vFade;
    void main() {
      vec3 p = mod(position - uCam + ${먼지칸}.0, ${먼지칸 * 2}.0) - ${먼지칸}.0;
      float d = length(p);
      vFade = smoothstep(${먼지칸}.0, 40.0, d) * smoothstep(4.0, 9.0, d) * (1.0 - aEnd) * aLight;
      p += uStreak * aEnd;
      gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition, 1.0);
    }`,
  fragmentShader: `uniform vec3 uColor; uniform float uGain; varying float vFade;
    void main() { gl_FragColor = vec4(uColor * vFade * uGain, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
{
  const 뽑기 = 뽑기기계(5), 자리 = [], 끝 = [], 밝기 = [];
  for (let i = 0; i < 1400; i++) {
    const x = 뽑기() * 먼지칸 * 2, y = 뽑기() * 먼지칸 * 2, z = 뽑기() * 먼지칸 * 2, b = 0.25 + Math.pow(뽑기(), 4) * 1.6;
    자리.push(x, y, z, x, y, z);
    끝.push(0, 1);
    밝기.push(b, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
  g.setAttribute("aEnd", new THREE.Float32BufferAttribute(끝, 1));
  g.setAttribute("aLight", new THREE.Float32BufferAttribute(밝기, 1));
  const 먼지 = new THREE.LineSegments(g, 먼지재질);
  먼지.frustumCulled = false;
  먼지.renderOrder = 4;
  세상.add(먼지);
}

// ---------- 스테이지가 바뀔 때 ----------
function 분위기바꾸기(스테이지) {
  분위기 = 분위기들[스테이지 - 1];
  // 앞쪽에는 그 스테이지의 행성, 뒤쪽 멀리에는 다른 스테이지의 행성이 작게 보인다
  const 먼행성 = 분위기들[(스테이지 + 1) % 분위기들.length].행성;
  분위기.행성.제자리.copy(분위기.행성.주인자리);
  분위기.행성.scale.setScalar(1);
  먼행성.제자리.set(-520, -130, 640);
  먼행성.scale.setScalar(0.3);
  보이는행성들 = [분위기.행성, 먼행성];
  for (const { 행성 } of 분위기들) 행성.visible = 보이는행성들.includes(행성);

  해방향.set(...분위기.해).normalize();
  const 해색 = 색깔(분위기.해색);
  햇빛.color.copy(해색);
  해원반.visible = 스테이지 !== 4; // 4스테이지는 커다란 항성이 해를 대신한다
  해원반.material.uniforms.uSun.value.copy(해색);
  for (const 행성 of 보이는행성들) 행성.traverse((o) => { if (o.material?.uniforms.uSun) o.material.uniforms.uSun.value.copy(해색).multiplyScalar(분위기.해세기 * 0.62); });
  하늘빛.color.set(분위기.성운[1]).lerp(색깔("#ffffff"), 0.4);
  하늘빛.groundColor.set(분위기.성운[0]);
  뒷빛.color.set(분위기.성운[1]).lerp(색깔("#ffffff"), 0.5);
  먼지재질.uniforms.uColor.value.set(분위기.먼지);
  구름재질.uniforms.uCol.value.set(분위기.구름색);
  성운들.forEach((판, i) => { 판.material.color.set(분위기.성운[i % 3]).multiplyScalar(판.밝기 * 0.8); });

  하늘바꾸기(스테이지);
  하늘공.material.uniforms.uSky.value = 지금하늘.판.texture;
  const u = 비침하늘.material.uniforms;
  u.uSky.value = 지금하늘.판.texture;
  u.uSun.value.copy(해색).multiplyScalar(분위기.해세기 * 0.5);
  u.uAmb.value.set(분위기.성운[1]).lerp(색깔("#ffffff"), 0.35);
  const 옛것 = 세상.environment판;
  세상.environment판 = 비침기계.fromScene(비침방, 0.015);
  세상.environment = 세상.environment판.texture;
  if (옛것) 옛것.dispose();
}
