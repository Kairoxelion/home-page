// =====================================================
//  그래픽 5/6 - 마지막 손질 (후처리)
//  밝기를 넓게 담은 그림(HDR)을 먼저 그린 뒤 차례로 손질한다:
//  구석 그늘(AO) → 빛 번짐(Bloom) → 빛줄기 → 열기와 충격 일그러짐 → 모션 블러
//  → 렌즈 플레어 → 필름 느낌의 색(ACES) → 계단 현상 없애기(FXAA)
// =====================================================

const 큰그림 = 새판(4, 4, { depthBuffer: true, samples: 품질.표본 });
큰그림.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
const 그늘판 = 새판(4, 4, { type: THREE.UnsignedByteType }), 그늘판2 = 새판(4, 4, { type: THREE.UnsignedByteType });
const 번짐판들 = Array.from({ length: 품질.번짐 }, () => 새판(4, 4));
const 번짐판들2 = Array.from({ length: 품질.번짐 }, () => 새판(4, 4));
const 빛줄기판 = 새판(4, 4), 빛줄기판2 = 새판(4, 4);
const 마무리판 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });

const 깊이코드 = `
  uniform sampler2D uDepth; uniform mat4 uInvProj; uniform vec2 uNearFar;
  float dist(vec2 uv) { float z = texture2D(uDepth, uv).r * 2.0 - 1.0; return 2.0 * uNearFar.x * uNearFar.y / (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x)); }
  vec3 viewPos(vec2 uv, float d) { vec4 r = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0); return r.xyz / r.z * -d; }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const 깊이변수 = { uDepth: { value: 큰그림.depthTexture }, uInvProj: { value: 카메라.projectionMatrixInverse }, uNearFar: { value: new THREE.Vector2(카메라.near, 카메라.far) } };

const 그늘재질 = 품질.구석그늘 && 칠하기재질(깊이코드 + `
  uniform vec2 uPix; uniform float uProjY;
  void main() {
    float d = dist(vUv); if (d > 240.0) { gl_FragColor = vec4(1.0); return; }
    vec3 p = viewPos(vUv, d);
    vec3 l = viewPos(vUv - vec2(uPix.x, 0.0), dist(vUv - vec2(uPix.x, 0.0))), r = viewPos(vUv + vec2(uPix.x, 0.0), dist(vUv + vec2(uPix.x, 0.0)));
    vec3 b = viewPos(vUv - vec2(0.0, uPix.y), dist(vUv - vec2(0.0, uPix.y))), t = viewPos(vUv + vec2(0.0, uPix.y), dist(vUv + vec2(0.0, uPix.y)));
    vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p;
    vec3 n = normalize(cross(dx, dy)); float R = clamp(d * 0.045, 0.35, 3.0), a = 0.0, rot = ign(gl_FragCoord.xy) * 6.283;
    float scr = min(0.12, R / d * uProjY * 0.5);
    for (int i = 0; i < ${품질.구석그늘}; i++) {
      float k = (float(i) + 0.5) / ${품질.구석그늘}.0, an = rot + float(i) * 2.39996; vec2 uv = vUv + vec2(cos(an) * uPix.y / uPix.x * 0.0 + cos(an) * uPix.x / uPix.y, sin(an)) * sqrt(k) * scr;
      vec3 v = viewPos(uv, dist(uv)) - p; float q = length(v) + 1e-4;
      a += max(0.0, dot(n, v / q) - 0.12) * smoothstep(R * 1.6, R * 0.3, q);
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - a / ${품질.구석그늘}.0 * 2.4, 0.0, 1.0)), 1.0);
  }`, { ...깊이변수, uPix: { value: new THREE.Vector2() }, uProjY: { value: 1 } });
const 그늘흐림 = 품질.구석그늘 && 칠하기재질(깊이코드 + `
  uniform sampler2D uTex; uniform vec2 uStep;
  void main() {
    float d = dist(vUv), s = 0.0, w = 0.0;
    for (int i = -3; i <= 3; i++) { vec2 u = vUv + uStep * float(i); float k = exp(-float(i * i) * 0.15) * max(0.001, 1.0 - abs(dist(u) - d) / (0.03 * d + 0.05)); s += texture2D(uTex, u).r * k; w += k; }
    gl_FragColor = vec4(vec3(s / w), 1.0);
  }`, { ...깊이변수, uTex: { value: null }, uStep: { value: new THREE.Vector2() } });

// 빛 번짐: 밝은 부분만 골라 점점 작은 그림으로 줄였다가 다시 키우며 더한다
const 줄이기재질 = 칠하기재질(`
  uniform sampler2D uTex; uniform vec2 uPix; uniform float uFirst;
  vec3 s(vec2 o) { vec3 c = texture2D(uTex, vUv + o * uPix).rgb; if (uFirst > 0.5) { c = min(c, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.75, 2.0, l); c /= 1.0 + l * 0.06; } return c; }
  void main() {
    vec3 c = s(vec2(0.0)) * 0.125;
    c += (s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * 0.125;
    c += (s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, -2)) + s(vec2(0, 2))) * 0.0625;
    c += (s(vec2(-2, -2)) + s(vec2(2, -2)) + s(vec2(-2, 2)) + s(vec2(2, 2))) * 0.03125;
    gl_FragColor = vec4(max(c, 0.0), 1.0);
  }`, { uTex: { value: null }, uPix: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
const 키우기재질 = 칠하기재질(`
  uniform sampler2D uTex, uAdd; uniform vec2 uPix; uniform float uMix;
  void main() {
    vec3 c = texture2D(uTex, vUv).rgb * 4.0;
    for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; vec2 o = vec2(cos(a), sin(a)), q = vec2(o.x - o.y, o.x + o.y); c += texture2D(uTex, vUv + o * uPix).rgb * 2.0 + texture2D(uTex, vUv + q * uPix).rgb; }
    gl_FragColor = vec4(texture2D(uAdd, vUv).rgb + c / 16.0 * uMix, 1.0);
  }`, { uTex: { value: null }, uAdd: { value: null }, uPix: { value: new THREE.Vector2() }, uMix: { value: 1 } });

// 빛줄기: 해에서 뻗어 나오는 빛이 바위와 행성에 가려지며 갈라진다
const 해가림재질 = 품질.빛줄기 && 칠하기재질(`
  uniform sampler2D uTex, uDepth; uniform vec2 uSunUv; uniform float uAspect;
  void main() { float r = length((vUv - uSunUv) * vec2(uAspect, 1.0)); vec3 c = min(texture2D(uTex, vUv).rgb, vec3(12.0)); float sky = step(0.9997, texture2D(uDepth, vUv).r);
    gl_FragColor = vec4(c * sky * smoothstep(0.55, 0.0, r), 1.0); }`,
  { uTex: { value: 큰그림.texture }, uDepth: { value: 큰그림.depthTexture }, uSunUv: { value: new THREE.Vector2() }, uAspect: { value: 1 } });
const 빛줄기재질 = 품질.빛줄기 && 칠하기재질(`
  uniform sampler2D uTex; uniform vec2 uSunUv;
  void main() { vec2 d = (uSunUv - vUv) * 0.92 / ${품질.빛줄기}.0, u = vUv + d * 0.6 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))); vec3 c = vec3(0.0); float w = 1.0;
    for (int i = 0; i < ${품질.빛줄기}; i++) { c += texture2D(uTex, u).rgb * w; w *= ${(0.94 ** (28 / 품질.빛줄기)).toFixed(4)}; u += d; } gl_FragColor = vec4(c / ${품질.빛줄기}.0, 1.0); }`,
  { uTex: { value: 빛줄기판.texture }, uSunUv: 해가림재질.uniforms.uSunUv });

const 섞기재질 = 칠하기재질(깊이코드 + `
  uniform sampler2D uTex, uAo, uBloom, uRays; uniform mat4 uPrev; uniform vec2 uSunUv, uHeat[2]; uniform vec4 uShock[3];
  uniform vec2 uRayPix; uniform float uMist; uniform vec3 uMistCol; uniform float uAspect, uBlur, uRaysOn, uSunOn, uHeatSize, uHeatPow, uTime, uSat, uAber, uVig, uExpose, uFlash, uSpeed; uniform vec3 uSunCol, uTint, uLift, uFlashCol;
  float vis(vec2 o) { return step(0.9997, texture2D(uDepth, uSunUv + o / vec2(uAspect, 1.0)).r); }
  float disc(vec2 p, vec2 c, float r, float soft) { return smoothstep(r, r * soft, length(p - c)); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
  vec3 aces(vec3 c) { // ACES 필름 톤매핑: 밝은 곳은 부드럽게, 어두운 곳은 깊게
    c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
    return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
  }
  void main() {
    vec2 uv = vUv, asp = vec2(uAspect, 1.0);
    // 엔진 뒤의 아지랑이
    for (int i = 0; i < 2; i++) {
      vec2 d = (uv - uHeat[i]) * asp / max(uHeatSize, 1e-3); float k = exp(-dot(d, d) * 1.3) * uHeatPow;
      if (k > 0.01) uv += (vec2(vn(vUv * asp * 70.0 + vec2(0.0, uTime * 9.0)), vn(vUv * asp * 70.0 + vec2(31.0, uTime * 8.0))) - 0.5) * k * 0.055 * uHeatSize;
    }
    // 충격파: 고리 모양으로 화면이 밀린다
    for (int i = 0; i < 3; i++) if (uShock[i].w > 0.0) { vec2 d = (uv - uShock[i].xy) * asp; float r = length(d), q = (r - uShock[i].z) / 0.05; uv -= d / max(r, 1e-3) / asp * exp(-q * q) * 0.035 * uShock[i].w; }
    uv = clamp(uv, 0.001, 0.999);

    float z = dist(uv); vec3 c;
    #if ${품질.모션블러} > 0
      // 모션 블러: 이 점이 조금 전 화면 어디에 있었는지 찾아 그 길을 따라 섞는다. 우주선은 또렷하게 둔다
      vec4 pv = uPrev * vec4(viewPos(uv, min(z, 1500.0)), 1.0); vec2 v = (uv - (pv.xy / pv.w * 0.5 + 0.5)) * uBlur * smoothstep(15.0, 32.0, z);
      float vl = length(v * asp); if (vl > 0.045) v *= 0.045 / vl;
      c = texture2D(uTex, uv).rgb;
      if (vl > 0.0008) { float w = 1.0, j = ign(gl_FragCoord.xy) - 0.5;
        for (int i = 0; i < ${품질.모션블러 || 1}; i++) { vec2 u = uv + v * ((float(i) + 0.5 + j) / ${품질.모션블러 || 1}.0 - 0.5); float k = smoothstep(13.0, 26.0, dist(u)); c += min(texture2D(uTex, u).rgb, vec3(30.0)) * k; w += k; } c /= w; }
    #else
      c = texture2D(uTex, uv).rgb;
    #endif
    vec2 away = (vUv - 0.5); // 가장자리의 색 번짐 (렌즈 느낌)
    if (uAber > 0.0001) { vec2 o = away * dot(away, away) * uAber; float k = smoothstep(13.0, 26.0, z); c.r = mix(c.r, texture2D(uTex, clamp(uv + o, 0.001, 0.999)).r, k); c.b = mix(c.b, texture2D(uTex, clamp(uv - o, 0.001, 0.999)).b, k); }
    #if ${품질.구석그늘} > 0
      c *= mix(1.0, texture2D(uAo, uv).r, 1.0 - smoothstep(1.0, 3.0, max(c.r, c.g))); // 스스로 빛나는 것은 어두워지지 않는다
    #endif
    // 짙은 성운 속: 먼 것은 하늘까지 모두 안개에 잠긴다
    if (uMist > 0.0) { vec2 q = vUv * asp * 3.0 + vec2(uTime * 0.25, uTime * 0.1); float n = vn(q) * 0.6 + vn(q * 2.3 + 7.0) * 0.4; c = mix(c, uMistCol * mix(1.0, 0.55 + n * 1.1, smoothstep(90.0, 400.0, z)), uMist * smoothstep(60.0, 130.0, z) * 0.9); }
    c += texture2D(uBloom, vUv).rgb * 0.16;
    if (uRaysOn > 0.0) { vec2 o = uRayPix; c += (texture2D(uRays, vUv + o).rgb + texture2D(uRays, vUv - o).rgb + texture2D(uRays, vUv + vec2(o.x, -o.y)).rgb + texture2D(uRays, vUv + vec2(-o.x, o.y)).rgb) * 0.25 * uRaysOn; }

    // 렌즈 플레어: 강한 빛이 렌즈 안에서 되비친 자국. 해가 가려지면 함께 사라진다
    if (uSunOn > 0.0) {
      float s = (vis(vec2(0.0)) + vis(vec2(0.014, 0.0)) + vis(vec2(-0.014, 0.0)) + vis(vec2(0.0, 0.014)) + vis(vec2(0.0, -0.014))) * 0.2 * uSunOn;
      if (s > 0.0) {
        vec2 p = (vUv - 0.5) * asp, sp = (uSunUv - 0.5) * asp, q = p - sp; vec3 f = vec3(0.0);
        f += uSunCol * exp(-abs(q.y) * 190.0) * exp(-abs(q.x) * 3.2) * 0.30;                        // 가로로 긴 빛
        float an = atan(q.y, q.x); f += uSunCol * pow(abs(cos(an * 3.0 + 0.4)), 60.0) * exp(-length(q) * 9.0) * 0.45; // 별 모양 빛살
        f += vec3(0.20, 0.55, 1.0) * disc(p, -sp * 0.38, 0.050, 0.75) * 0.045 + vec3(0.9, 0.5, 0.25) * disc(p, -sp * 0.75, 0.095, 0.9) * 0.022;
        f += vec3(0.35, 1.0, 0.65) * disc(p, sp * 0.45, 0.028, 0.6) * 0.045 + vec3(0.6, 0.4, 1.0) * disc(p, -sp * 1.25, 0.16, 0.93) * 0.016;
        float ring = length(p + sp * 0.9); f += vec3(smoothstep(0.02, 0.0, abs(ring - 0.34)), smoothstep(0.02, 0.0, abs(ring - 0.35)), smoothstep(0.02, 0.0, abs(ring - 0.36))) * 0.014;
        c += f * s;
      }
    }
    c += uFlashCol * uFlash;
    c = aces(c * uExpose * uTint);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uSat); c = c + uLift * (1.0 - l) * (1.0 - l);
    c *= 1.0 - uVig * smoothstep(0.25, 1.1, length(away * vec2(1.25, 1.15)) * 1.25);
    c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    c += (ign(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.014; // 아주 약한 필름 입자 (어두운 곳의 색 띠도 없애 준다)
    gl_FragColor = vec4(c, dot(c, vec3(0.299, 0.587, 0.114)));
  }`, {
  ...깊이변수, uTex: { value: 큰그림.texture }, uAo: { value: 그늘판.texture }, uBloom: { value: 번짐판들2[0].texture }, uRays: { value: 빛줄기판2.texture },
  uPrev: { value: new THREE.Matrix4() }, uSunUv: { value: new THREE.Vector2() }, uHeat: { value: [new THREE.Vector2(), new THREE.Vector2()] },
  uShock: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uAspect: { value: 1 }, uBlur: { value: 0 }, uRaysOn: { value: 0 }, uRayPix: { value: new THREE.Vector2() }, uMist: { value: 0 }, uMistCol: { value: 색깔("#000") }, uSunOn: { value: 0 },
  uHeatSize: { value: 0.1 }, uHeatPow: { value: 0 }, uTime: { value: 0 }, uSat: { value: 1 }, uAber: { value: 0 }, uVig: { value: 0.32 }, uExpose: { value: 1 },
  uFlash: { value: 0 }, uFlashCol: { value: 색깔("#fff") }, uSpeed: { value: 0 }, uSunCol: { value: 색깔("#fff") }, uTint: { value: 색깔("#fff") }, uLift: { value: 색깔("#000") },
});

const 매끈재질 = 칠하기재질(`
  uniform sampler2D uTex; uniform vec2 uPix;
  void main() {
    vec4 m = texture2D(uTex, vUv); float a = texture2D(uTex, vUv + vec2(-1, -1) * uPix).a, b = texture2D(uTex, vUv + vec2(1, -1) * uPix).a, c = texture2D(uTex, vUv + vec2(-1, 1) * uPix).a, d = texture2D(uTex, vUv + vec2(1, 1) * uPix).a;
    float lo = min(m.a, min(min(a, b), min(c, d))), hi = max(m.a, max(max(a, b), max(c, d)));
    if (hi - lo < max(0.035, hi * 0.1)) { gl_FragColor = vec4(m.rgb, 1.0); return; }
    vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); g = clamp(g / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * 0.03125, 0.0078)), -8.0, 8.0) * uPix;
    vec3 p = 0.5 * (texture2D(uTex, vUv + g * (1.0 / 3.0 - 0.5)).rgb + texture2D(uTex, vUv + g * (2.0 / 3.0 - 0.5)).rgb);
    vec3 q = p * 0.5 + 0.25 * (texture2D(uTex, vUv - g * 0.5).rgb + texture2D(uTex, vUv + g * 0.5).rgb); float l = dot(q, vec3(0.299, 0.587, 0.114));
    gl_FragColor = vec4(l < lo || l > hi ? p : q, 1.0);
  }`, { uTex: { value: 마무리판.texture }, uPix: { value: new THREE.Vector2() } });

let 판너비 = 0, 판높이 = 0;
function 판크기맞추기(w, h) {
  판너비 = w; 판높이 = h;
  큰그림.setSize(w, h);
  마무리판.setSize(w, h);
  const 반 = [Math.max(1, w >> 1), Math.max(1, h >> 1)], 사분 = [Math.max(1, w >> 2), Math.max(1, h >> 2)];
  if (품질.구석그늘) { 그늘판.setSize(...반); 그늘판2.setSize(...반); 그늘재질.uniforms.uPix.value.set(1 / 반[0], 1 / 반[1]); }
  if (품질.빛줄기) { 빛줄기판.setSize(...사분); 빛줄기판2.setSize(...사분); }
  번짐판들.forEach((판, i) => { const a = Math.max(1, w >> (i + 1)), b = Math.max(1, h >> (i + 1)); 판.setSize(a, b); 번짐판들2[i].setSize(a, b); });
  매끈재질.uniforms.uPix.value.set(1 / w, 1 / h);
  섞기재질.uniforms.uAspect.value = w / h;
  섞기재질.uniforms.uRayPix.value.set(1.4 / 사분[0], 1.4 / 사분[1]);
  if (해가림재질) 해가림재질.uniforms.uAspect.value = w / h;
}

const 앞장 = { 회전: new THREE.Quaternion(), 자리: new THREE.Vector3(), 있음: false }, 지금자리 = new THREE.Vector3(), 옛카메라 = new THREE.Matrix4(), 화면점 = new THREE.Vector3();
// 우주의 한 점이 화면 어디에 보이는지 (0~1)
function 화면자리(x, y, z, 결과) { 화면점.set(x, y, z).project(카메라); 결과.set(화면점.x * 0.5 + 0.5, 화면점.y * 0.5 + 0.5); return 화면점.z < 1; }

// 방 = 그릴 장면. 우주(세상)나 격납고
function 마지막손질(dt, 방 = 세상) {
  화면.info.reset();
  화면.setRenderTarget(큰그림);
  화면.render(방, 카메라);

  if (품질.구석그늘) {
    그늘재질.uniforms.uProjY.value = 카메라.projectionMatrix.elements[5];
    칠하기(그늘재질, 그늘판);
    const u = 그늘흐림.uniforms;
    u.uTex.value = 그늘판.texture; u.uStep.value.set(1 / 그늘판.width, 0); 칠하기(그늘흐림, 그늘판2);
    u.uTex.value = 그늘판2.texture; u.uStep.value.set(0, 1 / 그늘판.height); 칠하기(그늘흐림, 그늘판);
  }

  let 앞것 = 큰그림;
  번짐판들.forEach((판, i) => {
    const u = 줄이기재질.uniforms;
    u.uTex.value = 앞것.texture; u.uPix.value.set(1 / 앞것.width, 1 / 앞것.height); u.uFirst.value = i ? 0 : 1;
    칠하기(줄이기재질, 판);
    앞것 = 판;
  });
  for (let i = 번짐판들.length - 2; i >= 0; i--) {
    const u = 키우기재질.uniforms;
    u.uTex.value = 앞것.texture; u.uAdd.value = 번짐판들[i].texture; u.uPix.value.set(1 / 앞것.width, 1 / 앞것.height);
    칠하기(키우기재질, 번짐판들2[i]);
    앞것 = 번짐판들2[i];
  }

  // 해가 화면 안이나 바로 근처에 있을 때만 빛줄기와 플레어를 계산한다
  const u = 섞기재질.uniforms, c = 카메라.position;
  const 앞에있음 = 화면자리(c.x + 해방향.x * 1000, c.y + 해방향.y * 1000, c.z + 해방향.z * 1000, u.uSunUv.value);
  const 벗어남 = Math.max(Math.abs(u.uSunUv.value.x - 0.5), Math.abs(u.uSunUv.value.y - 0.5));
  const 해보임 = 앞에있음 && 방 === 세상 ? Math.max(0, Math.min(1, (0.72 - 벗어남) / 0.2)) : 0;
  u.uSunOn.value = 품질.빛줄기 && 벗어남 < 0.5 && 해원반.visible ? 해보임 : 0;
  u.uRaysOn.value = 품질.빛줄기 ? 해보임 * 0.55 : 0;
  u.uSunCol.value.copy(햇빛.color);
  if (u.uRaysOn.value > 0) {
    해가림재질.uniforms.uSunUv.value.copy(u.uSunUv.value);
    칠하기(해가림재질, 빛줄기판);
    칠하기(빛줄기재질, 빛줄기판2);
  }

  // 조금 전 카메라가 있던 자리로 모션 블러의 방향을 구한다 (프레임 수와 상관없이 같은 길이로)
  지금자리.copy(c).add(온거리);
  if (품질.모션블러 && 앞장.있음 && dt > 0 && 방 === 세상) {
    const 자리차 = 앞장.자리.sub(지금자리);
    if (자리차.length() > 40) 자리차.set(0, 0, 0);
    옛카메라.compose(자리차.add(c), 앞장.회전, 임시크기.set(1, 1, 1)).invert();
    u.uPrev.value.multiplyMatrices(카메라.projectionMatrix, 옛카메라).multiply(카메라.matrixWorld);
    u.uBlur.value = Math.min(3, 0.011 / dt) * (1 + 속도감);
  } else u.uBlur.value = 0;
  앞장.회전.copy(카메라.quaternion);
  앞장.자리.copy(지금자리);
  앞장.있음 = true;
  u.uTime.value = 보이는시간 % 1000;

  칠하기(섞기재질, 마무리판);
  칠하기(매끈재질, null);
}
