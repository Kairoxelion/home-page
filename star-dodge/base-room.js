// =====================================================
//  격납고 2/4 - 공간
//  우주와는 따로 만든 장면(Scene)이다. 벽, 바닥, 시설, 기계, 빛을 만든다
//  좌표(미터): x = 왼쪽(-) 오른쪽(+), y = 위, z = 출격 게이트(-) 뒷벽(+)
//   왼쪽: 정비 구역, 부품 상점   가운데: 우주선, 임무 단말기   오른쪽: 전망대   뒤: 전시 구역
// =====================================================

const 격납고 = new THREE.Scene();
const 방벽 = { 왼: -36, 오른: 36, 앞: -54, 뒤: 44, 높이: 20 };
const 배자리 = { x: 0, y: 2.55, z: -8 }, 배크기 = 3.2; // 우주선을 사람 크기에 맞게 키운다
const 전시자리 = [[4, 34], [17, 34], [30, 34]];
const 자세히 = 품질이름 === "높음" || 품질이름 === "울트라";

// ---------- 재질 ----------
// 격납고 벽과 바닥의 무늬: 가로 12m짜리 한 장에 크고 반듯한 판, 깊은 이음매, 환기 틈, 나사를 그린다
const 방무늬 = 무늬굽기(Math.max(1024, 품질.무늬), Math.max(1024, 품질.무늬), `
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  vec3 H(vec2 u) { // 높이, 밝기, 거칠기
    vec2 m = fract(u) * 12.0, s = vec2(3.0, 2.0); float row = floor(m.y / s.y); m.x = mod(m.x + mod(row, 2.0) * 1.5, 12.0);
    vec2 i = floor(m / s), f = m - (i + 0.5) * s; float k = h13(vec3(i, 3.0)), k2 = h13(vec3(i, 8.0));
    vec2 b = s * 0.5; if (k > 0.72) { f.x = abs(f.x) - 0.75; b.x = 0.75; } else if (k < 0.16) { f.y = abs(f.y) - 0.5; b.y = 0.5; }
    float d = -box(f, b - 0.012, 0.05), h = smoothstep(0.0, 0.035, d), t = 0.92 + (k2 - 0.5) * 0.13, r = 0.5 + (k2 - 0.5) * 0.22;
    float in_ = -box(f, b - 0.17, 0.07); h -= 0.3 * smoothstep(0.0, 0.02, in_) * step(0.45, k2);
    if (k > 0.34 && k < 0.44) { float v = -box(f - vec2(0.75, 0.0), vec2(0.45, 0.3), 0.04); h -= smoothstep(0.0, 0.02, v) * (0.25 + 0.6 * smoothstep(0.3, 0.5, abs(fract(f.y * 11.0) - 0.5))); t -= smoothstep(0.0, 0.02, v) * 0.28; }
    vec2 c = abs(f) - b + 0.1; float q = smoothstep(0.022, 0.012, length(c)); h += q * 0.35; t -= q * 0.1;
    t *= mix(0.5, 1.0, smoothstep(0.0, 0.03, d)); r += (1.0 - smoothstep(0.0, 0.1, d)) * 0.25;
    return vec3(h, t, r);
  }
  float ph(vec2 i, float m) { return h13(vec3(mod(i, m), m * 1.7)); }
  float pn(vec2 p, float m) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ph(i, m), ph(i + vec2(1, 0), m), f.x), mix(ph(i + vec2(0, 1), m), ph(i + 1.0, m), f.x), f.y); }
  void main() { float e = 1.0 / 2048.0; vec3 h = H(vUv); vec2 g = vec2(H(vUv + vec2(e, 0.0)).x - H(vUv - vec2(e, 0.0)).x, H(vUv + vec2(0.0, e)).x - H(vUv - vec2(0.0, e)).x);
    float w = pn(vUv * 6.0, 6.0) * 0.55 + pn(vUv * 23.0, 23.0) * 0.3 + pn(vUv * 90.0, 90.0) * 0.15, x = pn(vUv * vec2(40.0, 200.0), 200.0);
    vec3 n = normalize(vec3(-g * 0.9, 1.0));
    gl_FragColor = vec4(n.xy * 0.5 + 0.5, h.y * (0.86 + 0.24 * w), clamp(h.z + (w - 0.5) * 0.55 + (x - 0.5) * 0.06, 0.05, 1.0)); }`);
const 방재질 = {
  벽: 금속재질({ roughness: 0.66, metalness: 0.2, envMapIntensity: 0.7 }, { 크기: 1 / 12, 깊이: 1, 사라짐: false }),
  틀: 금속재질({ roughness: 0.5, metalness: 0.6, envMapIntensity: 0.9 }, { 크기: 0.21, 깊이: 0.6, 사라짐: false }),
  겉: 금속재질({ roughness: 0.6, metalness: 0.3, envMapIntensity: 0.25 }, { 크기: 1 / 34, 깊이: 1, 사라짐: false }), // 기지 바깥벽
  등: 등재질,
};
const 바닥재질 = 금속재질({ roughness: 0.5, metalness: 0.35, envMapIntensity: 0.55 }, { 크기: 1 / 12, 깊이: 0.8, 사라짐: false });
방재질.벽.변수.uTri.value = 방재질.겉.변수.uTri.value = 방재질.틀.변수.uTri.value = 바닥재질.변수.uTri.value = 방무늬;

// ---------- 바닥에 비치는 모습 (높음, 울트라) ----------
// 거울 속 카메라로 방을 한 번 더 그려 두고, 바닥이 그 그림을 흐릿하게 비춘다
const 거울판 = 자세히 ? 새판(4, 4, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
const 거울카메라 = new THREE.PerspectiveCamera(), 거울변수 = { uMirror: { value: 거울판 ? 거울판.texture : null }, uMirrorM: { value: new THREE.Matrix4() } };
if (거울판) {
  const 원래 = 바닥재질.onBeforeCompile;
  바닥재질.onBeforeCompile = (s) => {
    원래(s);
    Object.assign(s.uniforms, 거울변수);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec4 vMir; uniform mat4 uMirrorM;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvMir = uMirrorM * modelMatrix * vec4(position, 1.0);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vMir; uniform sampler2D uMirror;")
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
        vec2 mu = vMir.xy / vMir.w + (normal - normalize(vTurn * vObjN)).xy * 0.05; vec3 mc = vec3(0.0); float mb = 1.2 + tt.a * 2.6;
        for (int i = 0; i < 5; i++) { float a = float(i) * 2.4 + ign(gl_FragCoord.xy) * 6.28; mc += min(texture2D(uMirror, mu + vec2(cos(a), sin(a) * 1.6) * 0.0022 * mb * float(i), mb).rgb, vec3(9.0)); }
        float fr = 0.07 + 0.55 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.2);
        reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mc / 5.0, fr * (1.15 - tt.a * 0.7));`);
  };
  바닥재질.customProgramCacheKey = () => "무늬-거울바닥";
}

// ---------- 충돌 상자 ----------
// [x 작은쪽, x 큰쪽, y 작은쪽, y 큰쪽, z 작은쪽, z 큰쪽]. 걷는 사람과 카메라가 통과하지 못한다
const 방상자들 = [];
const 막기 = (x, y, z, w, h, d) => { const 상자 = [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2]; 방상자들.push(상자); return 상자; };

// ---------- 조각을 모아 한 번에 그리기 ----------
const 네모모양 = new THREE.BoxGeometry(1, 1, 1);
const 새통 = () => ({ 벽: [], 틀: [], 등: [] });
const 네모 = (통, 색값, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => 통.push([네모모양, 놓는법(x, y, z, rx, ry, rz, w, h, d), 색값]);
const 원통 = (통, 색값, x, y, z, r1, r2, h, 눕힘 = "y", 칸 = 20) => 통.push([new THREE.CylinderGeometry(r1, r2, h, 칸), 놓는법(x, y, z, 눕힘 === "z" ? Math.PI / 2 : 0, 0, 눕힘 === "x" ? Math.PI / 2 : 0), 색값]);
function 통그리기(통, 어디, 그림자 = true) {
  for (const 이름 of Object.keys(통)) {
    if (!통[이름].length) continue;
    const m = new THREE.Mesh(합치기(통[이름]), 방재질[이름]);
    m.receiveShadow = 이름 !== "등" && 품질.그림자 > 0;
    m.castShadow = 그림자 && m.receiveShadow;
    어디.add(m);
  }
}
const 방색 = { 벽: "#77808f", 밝은벽: "#aab3c2", 어두움: "#343a46", 깊은: "#1d212a", 쇠: "#8b93a2", 주황: "#e8742a", 노랑: "#e6b422", 흰: "#d5dbe6" };
const 흰등 = 밝은색("#cfe4ff", 5), 파란등 = 밝은색("#3fa8ff", 4), 주황등 = 밝은색("#ff8a30", 4), 청록등 = 밝은색("#38f0e0", 3.5);

// ---------- 글씨 간판, 모니터, 홀로그램, 빛기둥 ----------
function 글판(글, 작은글, 글색, 폭, 밝기 = 2.2) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 1024; c.height = 256;
  g.fillStyle = 글색; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `bold 118px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
  g.fillText(글, 512, 작은글 ? 98 : 128, 980);
  if (작은글) { g.globalAlpha = 0.75; g.font = `44px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`; g.fillText(작은글, 512, 204, 980); }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(폭, 폭 / 4), new THREE.MeshBasicMaterial({ map: t, color: 밝은색("#fff", 밝기), transparent: true, depthWrite: false }));
  m.renderOrder = 2;
  return m;
}
const 방시간 = { value: 0 };
const 모니터재질 = (색값, 씨앗) => new THREE.ShaderMaterial({
  uniforms: { uTime: 방시간, uCol: { value: 색깔(색값) }, uSeed: { value: 씨앗 } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying vec2 vUv; uniform float uTime, uSeed; uniform vec3 uCol;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
    void main() {
      vec2 u = vUv; float v = 0.05, e = min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y));
      if (u.x < 0.48) { vec2 q = vec2(u.x / 0.48, u.y) * vec2(1.0, 13.0); float r = floor(q.y + floor(uTime * 1.5)); v += step(0.25, fract(q.y)) * step(0.1, q.x) * step(q.x, 0.2 + 0.7 * h(vec2(r, 1.0))) * (0.35 + 0.4 * h(vec2(r, 3.0))); } // 글줄
      else if (u.y > 0.5) { float x = (u.x - 0.48) / 0.52, y = (u.y - 0.5) * 2.0; v += smoothstep(0.05, 0.0, abs(y - 0.5 - 0.28 * sin(x * 14.0 + uTime * 3.0 + uSeed) * sin(x * 5.0 - uTime))) ; }   // 물결
      else { float x = (u.x - 0.5) / 0.5 * 9.0, b = 0.2 + 0.75 * h(vec2(floor(x), floor(uTime * 2.0 + h(vec2(floor(x), 9.0))))); v += step(0.25, fract(x)) * step(u.y * 2.0, b) * 0.7; }              // 막대
      v += smoothstep(0.02, 0.008, e) * 0.8; v *= 0.85 + 0.15 * sin(u.y * 420.0);
      gl_FragColor = vec4(uCol * v * 2.4, 1.0);
    }`,
});
const 홀로재질 = (색값, 더 = {}) => new THREE.ShaderMaterial({
  uniforms: { uTime: 방시간, uCol: { value: 색깔(색값) }, uOn: { value: 1 } },
  vertexShader: "varying vec3 vN, vV; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0), p = viewMatrix * w; vY = w.y; vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: `varying vec3 vN, vV; varying float vY; uniform float uTime, uOn; uniform vec3 uCol;
    void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6), s = 0.55 + 0.45 * sin(vY * 90.0 - uTime * 7.0), b = smoothstep(0.1, 0.0, abs(fract(vY * 0.5 - uTime * 0.3) - 0.5)) * 0.6;
      gl_FragColor = vec4(uCol * (0.14 + f * 1.5 + b) * s * (0.93 + 0.07 * sin(uTime * 37.0)) * uOn, 1.0); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...더,
});
const 빛기둥재질 = new THREE.ShaderMaterial({
  uniforms: { uTime: 방시간, uNoise: { value: 잡음그림 }, uCol: { value: 색깔("#bcd6ff") } },
  vertexShader: "varying vec3 vN, vV, vW; varying float vH; void main() { vH = uv.y; vec4 w = modelMatrix * vec4(position, 1.0), p = viewMatrix * w; vW = w.xyz; vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: 잡음코드 + `varying vec3 vN, vV, vW; varying float vH; uniform float uTime; uniform vec3 uCol;
    void main() { float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2), n = fbm(vW * 0.35 + vec3(0.0, uTime * 0.08, uTime * 0.05), 3); gl_FragColor = vec4(uCol * f * pow(clamp(vH, 0.0, 1.0), 1.7) * (0.35 + n) * 0.13, 1.0); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});

// ---------- 방 짓기 ----------
const 움직이는것 = {};   // 매 순간 움직일 것들
const 거울에없음 = [];   // 바닥에 비추지 않을 것들
const 안쪽 = new THREE.Group(), 바깥 = new THREE.Group();
격납고.add(안쪽, 바깥);
{
  const 큰 = 새통(), 통 = 새통(), { 왼, 오른, 앞, 뒤, 높이 } = 방벽, 가운데z = (앞 + 뒤) / 2, 길이 = 뒤 - 앞;
  // 바닥
  const 바닥조각 = [[네모모양, 놓는법(0, -0.25, 가운데z, 0, 0, 0, 72, 0.5, 길이), "#6a7078"]];
  움직이는것.바닥 = new THREE.Mesh(합치기(바닥조각), 바닥재질);
  움직이는것.바닥.receiveShadow = 품질.그림자 > 0;
  안쪽.add(움직이는것.바닥);
  // 천장: 어두운 판, 가로 들보와 대각선 뼈대, 긴 등
  네모(큰.벽, 방색.깊은, 0, 높이 + 0.5, 가운데z, 72, 1, 길이);
  for (let z = -49; z <= 41; z += 10) {
    네모(큰.틀, 방색.어두움, 0, 높이 - 0.7, z, 72, 0.5, 0.7); 네모(큰.틀, 방색.어두움, 0, 높이 - 2.3, z, 60, 0.35, 0.5);
    for (let x = -28; x <= 28; x += 7) 네모(큰.틀, 방색.쇠, x, 높이 - 1.5, z, 0.2, 2.4, 0.2, 0, 0, (x / 7) % 2 ? 0.95 : -0.95);
    for (const 쪽 of [-1, 1]) 네모(큰.틀, 방색.벽, 쪽 * 33, 높이 - 3.2, 쪽 > 0 ? z + 7 : z, 1.1, 8.6, 1.3, 0, 0, 쪽 * 0.78); // 벽에서 천장으로 이어지는 갈비뼈
  }
  for (const x of [-20, 0, 20]) for (let z = -44; z <= 36; z += 10) {
    네모(큰.틀, 방색.쇠, x, 높이 - 2.75, z, 3.6, 0.35, 1.5);
    네모(큰.등, 흰등, x, 높이 - 2.95, z, 3.2, 0.06, 1.1);
  }
  for (const x of [-10, 10]) 원통(큰.틀, 방색.벽, x, 높이 - 1.2, 가운데z, 0.6, 0.6, 길이, "z", 14); // 환기관
  // 왼쪽 벽과 기둥
  네모(큰.벽, 방색.벽, 왼 - 0.5, 높이 / 2, 가운데z, 1, 높이, 길이);
  네모(큰.벽, 방색.어두움, 왼 + 0.15, 1.1, 가운데z, 0.3, 2.2, 길이);
  네모(큰.벽, 방색.주황, 왼 + 0.2, 2.35, 가운데z, 0.24, 0.16, 길이);
  for (let z = -49; z <= 41; z += 10) {
    네모(큰.벽, 방색.밝은벽, 왼 + 0.6, 6.5, z, 1.2, 13, 1.5); 막기(왼 + 0.6, 6.5, z, 1.2, 13, 1.5);
    네모(큰.등, 파란등, 왼 + 1.22, 6, z, 0.05, 7, 0.12);
    네모(큰.벽, 방색.어두움, 왼 + 0.75, 0.5, z, 1.6, 1, 2);
  }
  for (const [y, r, c] of [[8.6, 0.28, 방색.쇠], [9.4, 0.18, "#b07a50"], [9.9, 0.18, 방색.쇠]]) 원통(큰.틀, c, 왼 + 1.5, y, 가운데z, r, r, 길이, "z", 12);
  // 왼쪽 벽 위의 관제실: 창문 뒤에 불이 켜져 있다
  네모(큰.벽, 방색.어두움, 왼 + 1.6, 13, -1, 3.2, 3.6, 16); 네모(큰.틀, 방색.쇠, 왼 + 3.25, 11.3, -1, 0.3, 0.3, 16.4); 네모(큰.틀, 방색.쇠, 왼 + 3.25, 14.7, -1, 0.3, 0.3, 16.4);
  for (let i = 0; i < 6; i++) 네모(큰.등, 밝은색(i % 3 === 1 ? "#ffcf90" : "#7fb8ff", i % 3 === 1 ? 1.6 : 0.9), 왼 + 3.24, 13, -7.6 + i * 2.64, 0.04, 2.4, 2.2);

  // 오른쪽 벽: 거대한 전망창 (z -42 ~ 8)
  네모(큰.벽, 방색.벽, 오른 + 0.5, 2, 가운데z, 1, 4, 길이); 네모(큰.벽, 방색.벽, 오른 + 0.5, 18.2, 가운데z, 1, 3.6, 길이);
  네모(큰.벽, 방색.벽, 오른 + 0.5, 10.2, -48, 1, 12.4, 12); 네모(큰.벽, 방색.벽, 오른 + 0.5, 10.2, 26, 1, 12.4, 36);
  for (let z = -42; z <= 8.1; z += 10) { 네모(큰.벽, 방색.밝은벽, 오른 - 0.1, 10.2, z, 1.4, 12.8, 0.8); 네모(큰.등, 파란등, 오른 - 0.82, 10.2, z, 0.05, 9, 0.1); }
  네모(큰.틀, 방색.흰, 오른 - 0.1, 4.1, -17, 1.2, 0.4, 51); 네모(큰.틀, 방색.흰, 오른 - 0.1, 16.3, -17, 1.2, 0.4, 51); 네모(큰.틀, 방색.쇠, 오른 + 0.2, 10.2, -17, 0.25, 0.25, 50);
  for (const z of [18, 28, 38]) { 네모(큰.벽, 방색.밝은벽, 오른 - 0.6, 6.5, z, 1.2, 13, 1.5); 막기(오른 - 0.6, 6.5, z, 1.2, 13, 1.5); 네모(큰.등, 파란등, 오른 - 1.22, 6, z, 0.05, 7, 0.12); }
  const 창유리 = new THREE.Mesh(new THREE.PlaneGeometry(50, 12), new THREE.MeshStandardMaterial({ color: 0x0a1420, roughness: 0.04, metalness: 0.9, transparent: true, opacity: 0.1, envMapIntensity: 2, depthWrite: false }));
  창유리.position.set(오른 + 0.3, 10.2, -17); 창유리.rotation.y = -Math.PI / 2;
  안쪽.add(창유리);

  // 전망대와 계단
  네모(통.벽, 방색.벽, 30.5, 1.4, -17, 11, 2.8, 50); 네모(통.벽, 방색.쇠, 30.5, 2.9, -17, 11.2, 0.2, 50.2); 막기(30.5, 1.5, -17, 11.2, 3, 50.2);
  네모(통.등, 파란등, 24.88, 2.72, -17, 0.05, 0.08, 50);
  for (let z = -40; z <= 6; z += 4) 네모(통.벽, 방색.어두움, 24.94, 1.35, z, 0.16, 2.1, 2.6);
  for (let i = 0; i < 12; i++) { // 계단 한 칸 = 높이 0.25m, 깊이 0.5m
    const 높 = 3 - 0.25 * i, z = 8.35 + i * 0.5;
    if (높 <= 0) continue;
    네모(통.틀, 방색.쇠, 30, 높 / 2, z, 6, 높, 0.5); 막기(30, 높 / 2, z, 6, 높, 0.5); 네모(통.등, 밝은색("#3fa8ff", 1.6), 30, 높 - 0.05, z + 0.255, 5.6, 0.03, 0.01);
  }
  const 난간 = (x1, z1, x2, z2, y) => {
    const 길 = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(길 / 2)), 각 = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i <= n; i++) 네모(통.틀, 방색.흰, x1 + ((x2 - x1) * i) / n, y + 0.55, z1 + ((z2 - z1) * i) / n, 0.08, 1.1, 0.08);
    for (const h of [0.55, 1.1]) 네모(통.틀, h > 1 ? 방색.주황 : 방색.흰, (x1 + x2) / 2, y + h, (z1 + z2) / 2, 0.07, 0.07, 길, 0, 각);
    막기((x1 + x2) / 2, y + 0.6, (z1 + z2) / 2, Math.max(0.15, Math.abs(x2 - x1)), 1.2, Math.max(0.15, Math.abs(z2 - z1)));
  };
  난간(25.1, -42, 25.1, 8, 3); 난간(25.1, -42, 36, -42, 3); 난간(25.1, 8, 27, 8, 3); 난간(33, 8, 36, 8, 3);
  for (const x of [26.95, 33.05]) { 네모(통.틀, 방색.주황, x, 2.6, 11.1, 0.07, 0.07, 6.5, 0.463); 막기(x, 1.9, 11.1, 0.1, 3.8, 5.9); for (const z of [8.6, 11.1, 13.6]) 네모(통.틀, 방색.흰, x, 2.6 - (z - 11.1) * 0.5 - 0.55, z, 0.07, 1.1, 0.07); }
  for (const z of [-32, -18, -4]) { // 창밖을 보는 의자와 망원경
    네모(통.틀, 방색.어두움, 32.5, 3.25, z, 0.9, 0.5, 3); 네모(통.벽, 방색.주황, 32.5, 3.53, z, 0.94, 0.08, 3.04); 막기(32.5, 3.3, z, 0.94, 0.6, 3.04);
  }
  원통(통.틀, 방색.쇠, 34.4, 3.7, -25, 0.06, 0.14, 1.4); 원통(통.벽, 방색.흰, 34.6, 4.5, -25, 0.1, 0.16, 0.9, "x"); 막기(34.4, 3.8, -25, 0.5, 1.6, 0.5);

  // 뒷벽과 숙소로 가는 문
  네모(큰.벽, 방색.벽, 0, 높이 / 2, 뒤 + 0.5, 72, 높이, 1); 네모(큰.벽, 방색.주황, 0, 2.35, 뒤 - 0.05, 72, 0.16, 0.2);
  for (const x of [-30, -19, -5, 10.5, 23.5]) { 네모(큰.벽, 방색.밝은벽, x, 7, 뒤 - 0.5, 1.4, 14, 1); 막기(x, 7, 뒤 - 0.5, 1.4, 14, 1); 네모(큰.등, 파란등, x, 6, 뒤 - 1.02, 0.12, 7, 0.05); }
  네모(통.틀, 방색.어두움, -12, 2, 뒤 - 0.1, 5, 4, 0.5); 네모(통.벽, 방색.흰, -13.05, 1.75, 뒤 - 0.3, 2, 3.4, 0.3); 네모(통.벽, 방색.흰, -10.95, 1.75, 뒤 - 0.3, 2, 3.4, 0.3); 네모(통.등, 청록등, -12, 3.75, 뒤 - 0.4, 3.6, 0.1, 0.05);

  // 출격 게이트 (가로 34, 높이 15)
  네모(큰.벽, 방색.벽, -26.8, 높이 / 2, 앞 - 2, 18.6, 높이, 1.4); 네모(큰.벽, 방색.벽, 26.8, 높이 / 2, 앞 - 2, 18.6, 높이, 1.4); 네모(큰.벽, 방색.벽, 0, 17.6, 앞 - 2, 36, 5, 1.4);
  for (const 쪽 of [-1, 1]) {
    네모(큰.벽, 방색.밝은벽, 쪽 * 18.3, 7.5, 앞 - 0.9, 2.4, 15, 1.6); 막기(쪽 * 18.3, 7.5, 앞 - 0.9, 2.4, 15, 1.6);
    for (let y = 1; y < 15; y += 1.6) 네모(큰.벽, Math.round(y / 1.6) % 2 ? 방색.노랑 : 방색.깊은, 쪽 * 17.15, y, 앞 - 0.05, 0.14, 1.6, 0.2);
  }
  네모(큰.벽, 방색.밝은벽, 0, 15.9, 앞 - 0.9, 39, 1.8, 1.6);
  // 게이트 문 두 짝: 바깥쪽으로 미끄러져 열린다
  움직이는것.문들 = [-1, 1].map((쪽) => {
    const 문 = new THREE.Group(), t = 새통(), 폭 = 17.2;
    네모(t.벽, "#8d96a6", 쪽 * 폭 / 2, 7.5, 앞 - 1.9, 폭, 15.2, 0.9);
    for (let y = 1.6; y < 15; y += 2.9) 네모(t.틀, 방색.어두움, 쪽 * 폭 / 2, y, 앞 - 1.4, 폭, 0.5, 0.35);
    for (const x of [4, 8.6, 13.2]) 네모(t.틀, 방색.쇠, 쪽 * x, 7.5, 앞 - 1.35, 0.6, 15, 0.3);
    for (let y = 0.5; y < 15; y += 1) 네모(t.벽, Math.floor(y) % 2 ? 방색.노랑 : 방색.깊은, 쪽 * 0.45, y, 앞 - 1.38, 0.9, 1, 0.12);
    네모(t.등, 밝은색("#ff4030", 4), 쪽 * 1.1, 7.5, 앞 - 1.3, 0.1, 13, 0.06);
    통그리기(t, 문);
    안쪽.add(문);
    return 문;
  });

  // 이착륙장: 빛나는 고리와 활주로 표시
  const 고리 = (r1, r2, 색값) => { const m = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 96), new THREE.MeshBasicMaterial({ color: 색값 })); m.rotation.x = -Math.PI / 2; m.position.set(배자리.x, 0.012, 배자리.z); 안쪽.add(m); };
  고리(10.6, 10.75, 밝은색("#ffb040", 1.6)); 고리(9.9, 10.5, 색깔("#14181f")); 고리(5.9, 6.0, 밝은색("#ffb040", 0.9));
  for (let z = -24; z >= -50; z -= 4) for (const 쪽 of [-1, 1]) 네모(통.틀, "#c9a12a", 쪽 * 1.2, 0.006, z, 0.35, 0.014, 2.6, 0, 쪽 * 0.6);
  움직이는것.활주로등 = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 12), new THREE.MeshBasicMaterial(), 24);
  for (let i = 0; i < 24; i++) 움직이는것.활주로등.setMatrixAt(i, 놓는법(i % 2 ? 7 : -7, 0.03, -20 - Math.floor(i / 2) * 2.8));
  움직이는것.활주로등.frustumCulled = false;
  안쪽.add(움직이는것.활주로등);

  // ---- 정비 구역 (왼쪽 앞) ----
  const 정z = -22;
  for (const [x, z, w, d] of [[-27, 정z - 9, 14, 0.25], [-27, 정z + 9, 14, 0.25], [-20, 정z, 0.25, 18.25]]) 네모(통.틀, "#d8a820", x, 0.008, z, w, 0.016, d);
  원통(통.틀, 방색.어두움, -28, 0.35, 정z, 2.3, 2.6, 0.7, "y", 32); 막기(-28, 1.3, 정z, 3.8, 2.6, 4.4); // 점검 중인 커다란 엔진
  원통(통.벽, 방색.흰, -28, 2, 정z, 1.15, 1.15, 2.4, "z", 32); 원통(통.틀, 방색.어두움, -28, 2, 정z + 1.6, 0.75, 1.05, 0.9, "z", 28); 원통(통.틀, "#b07a50", -28, 2, 정z - 1.45, 1.0, 1.18, 0.5, "z", 28);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; 원통(통.틀, i % 2 ? 방색.쇠 : "#b07a50", -28 + Math.cos(a) * 1.22, 2 + Math.sin(a) * 1.22, 정z, 0.07, 0.07, 2.2, "z", 8); }
  for (const z of [-0.8, 0.8]) 네모(통.틀, 방색.쇠, -28, 0.95, 정z + z, 1.9, 0.5, 0.3);
  // 작업대와 공구
  네모(통.틀, 방색.쇠, -34, 0.95, 정z - 5, 1.6, 0.12, 5); 네모(통.벽, 방색.어두움, -34.2, 0.45, 정z - 5, 1.1, 0.9, 4.6); 막기(-34, 0.5, 정z - 5, 1.6, 1.05, 5);
  네모(통.벽, 방색.어두움, -35.6, 2.6, 정z - 5, 0.15, 2.2, 5);
  for (let i = 0; i < 9; i++) 네모(통.틀, [방색.쇠, 방색.주황, "#b07a50"][i % 3], -35.45, 2.1 + (i % 2) * 0.7, 정z - 7 + i * 0.5, 0.08, 0.5 + (i % 3) * 0.15, 0.1);
  for (let i = 0; i < 4; i++) 네모(통.틀, [방색.주황, 방색.쇠][i % 2], -34 + (i % 2) * 0.3, 1.12, 정z - 6.6 + i, 0.35, 0.2, 0.3, 0, i);
  // 부품 선반과 상자
  const 상자더미 = (x, z, 목록) => 목록.forEach(([dx, y, dz, s, c, 돌림 = 0]) => {
    네모(통.벽, c, x + dx, y + s / 2, z + dz, s, s, s, 0, 돌림); 네모(통.틀, 방색.어두움, x + dx, y + s / 2, z + dz, s * 1.02, s * 0.1, s * 1.02, 0, 돌림);
    막기(x + dx, y + s / 2, z + dz, s, s, s);
  });
  상자더미(-33.5, 정z + 6, [[0, 0, 0, 1.5, "#4a6a8a"], [0, 0, 1.7, 1.3, "#8a5a3a", 0.2], [0, 1.5, 0.2, 1.1, "#6a7480", 0.3]]);
  상자더미(-31, -46, [[0, 0, 0, 2, "#8a5a3a"], [2.3, 0, 0.3, 1.7, "#4a6a8a", 0.15], [0.9, 2, 0, 1.5, "#6a7480", 0.5], [0, 0, 2.4, 1.6, "#4a6a8a", 0.3]]);
  상자더미(21, -47, [[0, 0, 0, 1.9, "#4a6a8a", 0.1], [-2.2, 0, 0.4, 1.5, "#6a7480", 0.4], [0, 1.9, 0, 1.3, "#8a5a3a", 0.3]]);
  상자더미(-24, 34, [[0, 0, 0, 1.6, "#6a7480", 0.1], [1.8, 0, 0.6, 1.3, "#8a5a3a", 0.5], [0.2, 1.6, 0.1, 1.1, "#4a6a8a", 0.7]]);
  for (const [x, z] of [[-22.5, 36.8], [-21.4, 37.3], [-34.2, 30.5], [-33.2, 31.2], [22.5, -44], [-27.5, -47]]) { 원통(통.벽, "#a03028", x, 0.6, z, 0.42, 0.42, 1.2); 원통(통.틀, 방색.쇠, x, 0.6, z, 0.44, 0.44, 0.1); 막기(x, 0.6, z, 0.84, 1.2, 0.84); }
  // 시설을 쓰는 기둥 (정비, 상점)
  const 조작대 = (x, z, 돌림, 색값) => {
    네모(통.틀, 방색.어두움, x, 0.5, z, 0.5, 1, 0.4, 0, 돌림); 막기(x, 0.6, z, 0.9, 1.2, 0.9);
    const 판 = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.62), 모니터재질(색값, x));
    판.position.set(x, 1.25, z); 판.rotation.set(-0.55, 돌림, 0, "YXZ"); 안쪽.add(판);
    통.틀.push([네모모양, new THREE.Matrix4().compose(new THREE.Vector3(x, 1.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 돌림, 0, "YXZ")), new THREE.Vector3(1.1, 0.72, 0.06)).multiply(놓는법(0, 0, -0.7)), 방색.어두움]);
  };
  조작대(-21.3, 정z, Math.PI / 2, "#ff9a40");

  // ---- 부품 상점 (왼쪽 뒤) ----
  const 상z = 14;
  네모(통.벽, 방색.어두움, -32.5, 0.06, 상z, 7, 0.12, 15); 네모(통.벽, 방색.벽, -27, 0.55, 상z, 1.2, 1.1, 10); 네모(통.틀, 방색.흰, -27, 1.13, 상z, 1.5, 0.08, 10.3); 네모(통.등, 청록등, -26.38, 0.9, 상z, 0.04, 0.06, 9.6); 막기(-27, 0.6, 상z, 1.5, 1.25, 10.3);
  네모(통.벽, 방색.벽, -30.5, 0.55, 상z - 5.2, 6, 1.1, 1); 막기(-30.5, 0.6, 상z - 5.2, 6, 1.25, 1.1); 네모(통.벽, 방색.벽, -30.5, 0.55, 상z + 5.2, 6, 1.1, 1); 막기(-30.5, 0.6, 상z + 5.2, 6, 1.25, 1.1);
  네모(통.벽, 방색.어두움, -31, 5.2, 상z, 9.6, 0.35, 15); 네모(통.벽, 방색.주황, -26.2, 5.2, 상z, 0.12, 0.5, 15); 네모(통.등, 청록등, -26.1, 4.95, 상z, 0.05, 0.08, 14.8); // 지붕
  for (const z of [-7.2, 7.2]) { 네모(통.틀, 방색.쇠, -26.5, 2.6, 상z + z, 0.3, 5, 0.3); 막기(-26.5, 2.6, 상z + z, 0.3, 5, 0.3); }
  for (const y of [1.1, 2.2, 3.3]) {
    네모(통.틀, 방색.쇠, -34.8, y, 상z, 1.2, 0.08, 12); 네모(통.등, 밝은색("#9fe8ff", 1.6), -35.3, y + 0.95, 상z, 0.05, 0.05, 12);
    for (let i = 0; i < 8; i++) { const z = 상z - 5.3 + i * 1.5, k = (i * 7 + y * 10) % 4; if (k < 2) 네모(통.벽, ["#4a6a8a", "#8a5a3a"][k | 0], -34.8, y + 0.34, z, 0.7, 0.6, 0.9); else 원통(통.틀, k < 3 ? "#b07a50" : 방색.쇠, -34.8, y + 0.36, z, 0.28, 0.3, 0.62, k < 3 ? "y" : "x"); }
  }
  조작대(-25.3, 상z, Math.PI / 2, "#38f0e0");

  // ---- 임무 단말기 (가운데) ----
  const 임z = 20;
  원통(통.틀, 방색.어두움, 0, 0.45, 임z, 1.5, 1.9, 0.9, "y", 8); 원통(통.벽, 방색.흰, 0, 0.98, 임z, 2.0, 1.8, 0.16, "y", 32); 원통(통.등, 밝은색("#4fb8ff", 2.4), 0, 1.07, 임z, 1.5, 1.5, 0.02, "y", 32); 막기(0, 0.55, 임z, 3.4, 1.1, 3.4);
  원통(통.틀, 방색.쇠, 0, 0.02, 임z, 4.1, 4.2, 0.05, "y", 48);
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; 네모(통.틀, 방색.어두움, Math.cos(a) * 3.7, 0.5, 임z + Math.sin(a) * 3.7, 0.35, 1, 0.35, 0, -a); 네모(통.등, 파란등, Math.cos(a) * 3.7, 1.02, 임z + Math.sin(a) * 3.7, 0.3, 0.04, 0.3, 0, -a); 막기(Math.cos(a) * 3.7, 0.5, 임z + Math.sin(a) * 3.7, 0.4, 1, 0.4); }

  // ---- 전시 구역 (뒤) ----
  for (const [x, z] of 전시자리) {
    원통(통.벽, 방색.어두움, x, 0.12, z, 5, 5.3, 0.24, "y", 48); 막기(x, 0.12, z, 9, 0.24, 7); 막기(x, 0.12, z, 7, 0.24, 9);
    네모(통.틀, 방색.어두움, x, 0.5, z - 6.2, 0.9, 1, 0.4); 막기(x, 0.5, z - 6.2, 0.9, 1, 0.5);
  }

  // ---- 벽의 큰 화면들 ----
  for (const [x, y, z, w, h, 돌림, c, 씨] of [[왼 + 0.35, 5.4, 정z - 5, 5, 2.4, 1, "#ff9a40", 2], [왼 + 0.35, 5.2, -36, 5, 3, 1, "#4fb8ff", 5], [-12, 6.2, 뒤 - 0.2, 7, 3.2, 2, "#4fb8ff", 8], [-25, 7, 앞 - 1.25, 8, 4, 0, "#ff6a50", 3], [25, 7, 앞 - 1.25, 8, 4, 0, "#4fb8ff", 6]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), 모니터재질(c, 씨));
    m.position.set(x, y, z); m.rotation.y = (돌림 * Math.PI) / 2; 안쪽.add(m);
  }

  통그리기(큰, 안쪽, false);
  통그리기(통, 안쪽);

  // 간판
  const 간판 = (글, 작은글, c, x, y, z, 돌림, 폭) => { const m = 글판(글, 작은글, c, 폭); m.position.set(x, y, z); m.rotation.y = 돌림; 안쪽.add(m); return m; };
  간판("정비 구역", "강화 · 부품 교체", "#ffb060", 왼 + 1.35, 7.6, 정z + 0.5, Math.PI / 2, 9);
  간판("부품 상점", "우주선 · 부품", "#60f5e8", -26.1, 6.5, 상z, Math.PI / 2, 9);
  간판("전시 구역", "별을 나는 배들", "#a8d0ff", 17, 9.5, 뒤 - 0.4, Math.PI, 13);
  간판("출격 게이트", "", "#ffcf60", 0, 16, 앞 - 0.05, 0, 11);
  간판("숙소", "", "#60f5e8", -12, 4.5, 뒤 - 0.4, Math.PI, 3);
  간판("전망대", "", "#a8d0ff", 24.8, 1.5, 4.4, -Math.PI / 2, 4);

  // 천장 등에서 내려오는 빛기둥
  if (품질.빛줄기) {
    for (const [x, z] of [[0, -4], [0, -14], [-20, -24], [-20, 16], [20, 36], [0, 26]]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 5.5, 17, 28, 1, true), 빛기둥재질);
      m.position.set(x, 8.6, z); 안쪽.add(m); 거울에없음.push(m);
    }
  }

  // ---- 바깥 모습: 출격할 때 보이는 우주 기지의 앞면 ----
  const 밖 = { 겉: [], 등: [] }, 밖z = 앞 - 3.2;
  네모(밖.겉, "#5c6474", -48, 5, 밖z, 62, 90, 1); 네모(밖.겉, "#5c6474", 48, 5, 밖z, 62, 90, 1); 네모(밖.겉, "#5c6474", 0, 32.5, 밖z, 34.2, 35, 1); 네모(밖.겉, "#5c6474", 0, -20, 밖z, 34.2, 40, 1);
  const 뽑기 = 뽑기기계(77);
  for (let i = 0; i < 230; i++) { // 크고 작은 장치들
    const x = (뽑기() - 0.5) * 150, y = -36 + 뽑기() * 82;
    if (Math.abs(x) < 22 && y > -4 && y < 20) continue;
    const w = 1 + 뽑기() ** 2 * 12, h = 1 + 뽑기() ** 2 * 8, d = 0.6 + 뽑기() * 3;
    네모(밖.겉, [방색.벽, "#8c95a6", 방색.어두움][i % 3], x, y, 밖z - 0.5 - d / 2, w, h, d);
    if (i % 2 === 0) for (let k = 0; k < 4; k++) 네모(밖.등, 밝은색(i % 8 ? "#ffd8a0" : "#8fd0ff", 2), x - w * 0.35 + k * w * 0.23, y, 밖z - 0.52 - d, w * 0.1, 0.3, 0.05);
  }
  for (const 쪽 of [-1, 1]) { 네모(밖.겉, "#8c95a6", 쪽 * 19.5, 7.5, 밖z - 1.5, 4, 20, 3); 네모(밖.등, 주황등, 쪽 * 17.45, 7.5, 밖z - 1.5, 0.1, 15, 0.3); 네모(밖.겉, "#8c95a6", 쪽 * 62, 4, 밖z - 7, 14, 50, 14); }
  네모(밖.겉, "#8c95a6", 0, 17.8, 밖z - 1.5, 43, 4, 3); 네모(밖.겉, "#8c95a6", 0, -2, 밖z - 1.5, 43, 4, 3); 네모(밖.등, 흰등, 0, 15.75, 밖z - 1.5, 30, 0.1, 0.4);
  네모(밖.겉, 방색.어두움, 0, 높이 + 6, -20, 80, 10, 80); 네모(밖.겉, 방색.어두움, 0, -6, -10, 80, 10, 88);
  통그리기(밖, 바깥, false);
  const 이름판 = 글판("별빛 기지", "STARLIGHT BASE", "#dff0ff", 26, 2); 이름판.position.set(0, 23.4, 밖z - 0.7); 이름판.rotation.y = Math.PI; 바깥.add(이름판);
  바깥.visible = false;
}

// ---------- 창밖과 게이트 밖의 우주 ----------
// 우주 장면의 하늘과 별을 그대로 빌려 온다. 그래서 출격하면 자연스럽게 이어진다
const 방하늘 = new THREE.Mesh(하늘공.geometry, 하늘공.material), 방별 = new THREE.Points(별층.점.geometry, 별층.점.material);
방하늘.renderOrder = -20; 방별.renderOrder = -19;
방하늘.frustumCulled = 방별.frustumCulled = false;
const 앞행성 = 분위기들[0].행성.clone(), 창행성 = 분위기들[1].행성.clone(), 방해 = new THREE.Mesh(해원반.geometry, 해원반.material);
방해.scale.setScalar(300); 방해.renderOrder = -18; 방해.frustumCulled = false;
앞행성.visible = 창행성.visible = true;
창행성.scale.setScalar(1.5);
격납고.add(방하늘, 방별, 앞행성, 창행성, 방해);
function 방하늘옮기기() {
  const c = 카메라.position;
  방하늘.position.copy(c); 방별.position.copy(c);
  앞행성.position.copy(분위기들[0].행성.주인자리).add(c);
  창행성.position.set(c.x + 820, c.y + 40, c.z - 330);
  방해.position.copy(c).addScaledVector(해방향, 1380); 방해.quaternion.copy(카메라.quaternion);
}

// ---------- 빛 ----------
const 방빛 = { 하늘: new THREE.HemisphereLight(0xbcd0f0, 0x3a3f4c, 0.3), 천장: new THREE.DirectionalLight(0xfff2e0, 1.9), 밖: new THREE.DirectionalLight(0xfff1dc, 0), 점들: [] };
방빛.천장.position.set(13, 46, 14); 방빛.천장.target.position.set(0, 0, -6);
방빛.밖.position.set(-62, 30, -72);
if (품질.그림자) {
  방빛.천장.castShadow = true;
  방빛.천장.shadow.mapSize.setScalar(품질.그림자);
  Object.assign(방빛.천장.shadow.camera, { left: -40, right: 40, top: 54, bottom: -52, near: 5, far: 90 });
  방빛.천장.shadow.bias = -0.0008; 방빛.천장.shadow.normalBias = 0.06;
}
격납고.add(방빛.하늘, 방빛.천장, 방빛.천장.target, 방빛.밖);
// [색, 밝기, 닿는 거리, x, y, z]
for (const [c, 세기, 거리, x, y, z] of [["#ff9a50", 2.2, 24, -26, 7, -20], ["#50e8e0", 1.8, 20, -30, 4.2, 14], ["#4fa8ff", 2, 14, 0, 3, 20], ["#a8d0ff", 2.2, 30, 17, 9, 30], ["#8fb8ff", 1.6, 34, 31, 10, -17], ["#ff5030", 1.4, 30, 0, 9, -48]].slice(0, 품질이름 === "낮음" ? 3 : 6)) {
  const 빛 = new THREE.PointLight(c, 세기, 거리, 1.6);
  빛.position.set(x, y, z); 빛.원래 = 세기; 격납고.add(빛); 방빛.점들.push(빛);
}
방빛.엔진 = new THREE.PointLight(0x4aa8ff, 0, 34, 1.4);
격납고.add(방빛.엔진);

// ---------- 홀로그램 ----------
움직이는것.홀로 = [];
function 홀로놓기(모양, 색값, x, y, z, 크기, 도는빠르기, 더) {
  const m = new THREE.Mesh(모양, 홀로재질(색값, 더));
  m.position.set(x, y, z); m.scale.setScalar(크기); m.renderOrder = 3;
  m.돌기 = 도는빠르기; m.높이 = y;
  안쪽.add(m); 움직이는것.홀로.push(m);
  return m;
}
홀로놓기(new THREE.IcosahedronGeometry(1, 3), "#3fa8ff", 0, 2.7, 20, 1.05, 0.3, { wireframe: true });
홀로놓기(new THREE.SphereGeometry(1, 40, 24), "#2f7fe0", 0, 2.7, 20, 1, 0.3);
for (const [r, 기움, 빠르기] of [[1.5, 0.4, 0.8], [1.8, -0.5, -0.6]]) { const m = 홀로놓기(new THREE.TorusGeometry(r, 0.012, 6, 90).rotateX(Math.PI / 2), "#9fe0ff", 0, 2.7, 20, 1, 빠르기); m.rotation.z = 기움; const 점 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 밝은색("#ffd060", 4) })); 점.position.x = r; m.add(점); }
홀로놓기(new THREE.CylinderGeometry(1.5, 0.9, 1.6, 40, 1, true), "#2f7fe0", 0, 1.9, 20, 1, 0);
{ // 상점 위에서 도는 부품 홀로그램
  const 부품모양 = [new THREE.TorusKnotGeometry(0.34, 0.1, 80, 10), new THREE.IcosahedronGeometry(0.45, 1), new THREE.CylinderGeometry(0.2, 0.42, 0.8, 20)];
  부품모양.forEach((g, i) => 홀로놓기(g, ["#38f0e0", "#60a8ff", "#ffb050"][i], -27, 1.95, 11 + i * 3, 1, 0.9));
}

// ---------- 움직이는 기계 ----------
// 로봇 팔: 마디마다 부모에 붙어 있어서 어깨를 돌리면 손까지 따라 움직인다
function 로봇팔만들기(x, z, 처음각) {
  const 마디 = (그리기) => { const g = new THREE.Group(), t = 새통(); 그리기(t); 통그리기(t, g); return g; };
  const 밑 = 마디((t) => { 원통(t.틀, 방색.어두움, 0, 0.3, 0, 0.8, 1, 0.6, "y", 24); 원통(t.벽, 방색.주황, 0, 0.9, 0, 0.55, 0.65, 0.7, "y", 24); });
  const 어깨 = 마디((t) => { 원통(t.틀, 방색.쇠, 0, 0, 0, 0.45, 0.45, 0.9, "x", 20); 네모(t.벽, 방색.주황, 0, 1.3, 0, 0.45, 2.4, 0.55); 네모(t.틀, 방색.어두움, 0.28, 1.3, 0, 0.1, 1.8, 0.25); });
  const 팔꿈치 = 마디((t) => { 원통(t.틀, 방색.쇠, 0, 0, 0, 0.36, 0.36, 0.75, "x", 20); 네모(t.벽, 방색.흰, 0, 1, 0, 0.34, 1.9, 0.4); 원통(t.틀, 방색.쇠, 0, 1, 0.28, 0.06, 0.06, 1.6); });
  const 손 = 마디((t) => { 원통(t.틀, 방색.어두움, 0, 0.15, 0, 0.22, 0.28, 0.5); 원통(t.틀, 방색.쇠, 0, 0.55, 0, 0.05, 0.1, 0.5); });
  밑.position.set(x, 0, z); 밑.rotation.y = 처음각;
  어깨.position.y = 1.5; 팔꿈치.position.y = 2.5; 손.position.y = 2;
  밑.add(어깨); 어깨.add(팔꿈치); 팔꿈치.add(손); 안쪽.add(밑);
  막기(x, 1, z, 1.8, 2, 1.8);
  return { 밑, 어깨, 팔꿈치, 손, 처음각, 씨앗: z };
}
움직이는것.팔들 = [로봇팔만들기(-25, -25.5, -0.7), 로봇팔만들기(-25, -18.5, -2.4)];
{ // 천장 크레인
  const 다리 = new THREE.Group(), t = 새통();
  네모(t.벽, 방색.노랑, 0, 16.6, 0, 62, 0.9, 1.2); 네모(t.틀, 방색.어두움, 0, 16, 0, 62, 0.3, 0.6);
  for (let x = -28; x <= 28; x += 4) 네모(t.벽, 방색.깊은, x, 16.6, 0.61, 1.2, 0.9, 0.02, 0, 0, 0);
  통그리기(t, 다리, false);
  const 짐 = new THREE.Group(), u = 새통();
  네모(u.틀, 방색.어두움, 0, 15.5, 0, 2, 0.8, 1.8); for (const x of [-0.6, 0.6]) 원통(u.틀, 방색.쇠, x, 12.6, 0, 0.04, 0.04, 5.4, "y", 6);
  네모(u.벽, 방색.주황, 0, 9.9, 0, 2, 0.3, 0.6); 네모(u.벽, "#4a6a8a", 0, 8.6, 0, 4.4, 2.2, 2.2); for (const x of [-1.5, 0, 1.5]) 네모(u.틀, 방색.어두움, x, 8.6, 0, 0.16, 2.3, 2.3);
  통그리기(u, 짐); 다리.add(짐); 안쪽.add(다리);
  움직이는것.크레인 = { 다리, 짐 };
}
움직이는것.환풍기들 = [[방벽.왼 + 0.4, 6, -42], [방벽.왼 + 0.4, 6, 26], [방벽.왼 + 0.4, 12.6, 20]].map(([x, y, z]) => { // 벽의 커다란 환풍기
  const 날개들 = new THREE.Group(), t = 새통(), 테 = 새통();
  for (let i = 0; i < 6; i++) t.틀.push([네모모양, 놓는법(0, 0, 0, (i / 6) * 6.283).multiply(놓는법(0, 0.95, 0, 0, 0.6, 0, 0.06, 1.6, 0.55)), 방색.쇠]);
  원통(t.틀, 방색.어두움, 0, 0, 0, 0.3, 0.3, 0.3, "x");
  테.틀.push([new THREE.TorusGeometry(1.9, 0.18, 10, 40), 놓는법(x, y, z, 0, Math.PI / 2), 방색.어두움]); 네모(테.틀, 방색.쇠, x + 0.25, y, z, 0.08, 3.8, 0.12); 네모(테.틀, 방색.쇠, x + 0.25, y, z, 0.08, 0.12, 3.8);
  통그리기(t, 날개들); 통그리기(테, 안쪽); 날개들.position.set(x, y, z); 안쪽.add(날개들);
  return 날개들;
});
움직이는것.피스톤들 = [0, 1, 2, 3].map((i) => { // 벽에서 오르내리는 압력 장치
  const g = new THREE.Group(), t = 새통(), 통2 = 새통(), z = -38 + i * 1.3 + 4;
  원통(t.틀, 방색.쇠, 0, 0, 0, 0.14, 0.14, 1.6); 원통(t.벽, 방색.주황, 0, 0.85, 0, 0.3, 0.3, 0.2);
  원통(통2.벽, 방색.어두움, -34.6, 0.9, z, 0.34, 0.4, 1.8); 막기(-34.6, 1.4, z, 0.8, 2.8, 1.3);
  통그리기(t, g); 통그리기(통2, 안쪽); g.position.set(-34.6, 2, z); 안쪽.add(g);
  return g;
});

// ---------- 증기와 불꽃 ----------
// 숫자로 움직임을 계산하는 작은 점들. 증기는 부드럽게 퍼지고, 용접 불꽃은 튀어 떨어진다
const 김최대 = 품질이름 === "낮음" ? 90 : 320, 김들 = [];
const 김모양 = new THREE.BufferGeometry();
김모양.setAttribute("position", new THREE.BufferAttribute(new Float32Array(김최대 * 3), 3));
김모양.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(김최대 * 4), 4)); // 투명도가 0이면 빛나는 불꽃, 크면 뿌연 김
김모양.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(김최대), 1));
const 김점 = new THREE.Points(김모양, new THREE.ShaderMaterial({
  uniforms: { uH: { value: 800 }, uSmoke: { value: 연기그림 } },
  vertexShader: "attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uH; void main() { vC = aCol; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(420.0, aSize * uH / max(0.3, -p.z)); }",
  fragmentShader: "varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = smoothstep(1.0, 0.1, d); gl_FragColor = vec4(vC.rgb * a * a, vC.a * a * a); }",
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
}));
김점.frustumCulled = false; 김점.renderOrder = 4;
격납고.add(김점);
function 김내기(종류, x, y, z, vx, vy, vz, 수명, 크기, c = null) { if (김들.length < 김최대) 김들.push({ 종류, x, y, z, vx, vy, vz, 수명, 나이: 0, 크기, c }); }
const 불꽃색 = 밝은색("#ffb060", 9), 김색 = 색깔("#9fb0c8");
function 김그리기(dt) {
  const p = 김모양.attributes.position, c = 김모양.attributes.aCol, s = 김모양.attributes.aSize;
  for (let i = 김들.length - 1; i >= 0; i--) {
    const k = 김들[i];
    k.나이 += dt;
    if (k.나이 >= k.수명) { 김들[i] = 김들[김들.length - 1]; 김들.pop(); continue; }
    if (k.종류 === "불꽃") { k.vy -= 9 * dt; if (k.y < 0.04 && k.vy < 0) { k.y = 0.04; k.vy *= -0.35; k.vx *= 0.6; k.vz *= 0.6; } }
    else { const 줄 = Math.exp(-1.6 * dt); k.vx *= 줄; k.vz *= 줄; k.vy = k.vy * 줄 + 0.25 * dt; }
    k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
  }
  김들.forEach((k, i) => {
    const t = k.나이 / k.수명, 불 = k.종류 === "불꽃", 색값 = k.c || (불 ? 불꽃색 : 김색), a = 불 ? 1 - t : Math.min(1, t * 6) * (1 - t) ** 1.5 * 0.16;
    p.setXYZ(i, k.x, k.y, k.z);
    c.setXYZW(i, 색값.r * a, 색값.g * a, 색값.b * a, 불 ? 0 : a * 0.9);
    s.setX(i, 불 ? k.크기 : k.크기 * (0.4 + t * 1.9));
  });
  김모양.setDrawRange(0, 김들.length);
  for (const 자료 of [p, c, s]) 자료.needsUpdate = true;
  김점.material.uniforms.uH.value = 판높이 * 0.5 * 카메라.projectionMatrix.elements[5];
}
const 증기구멍들 = [[-34.4, 0.3, -12, 1, 0.3, 0], [34, 0.2, 18, -1, 0.5, 0], [-9.6, 0.05, -12, 0, 1, 0], [9.6, 0.05, -3, 0, 1, 0], [-34.6, 8.5, -30, 1, -0.2, 0], [-18, 0.05, 41, 0, 1, -0.4]].map((v) => ({ v, 쉼: Math.random() * 5, 뿜: 0 }));
