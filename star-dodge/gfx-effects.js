// =====================================================
//  그래픽 4/6 - 효과
//  불꽃과 연기(GPU 파티클), 바위 파편, 폭발, 엔진 분사
// =====================================================

// ---------- GPU 파티클 ----------
// 파티클마다 태어난 자리, 속도, 수명만 한 번 적어 두면 움직임은 그래픽카드가 계산한다.
// 정해진 칸을 돌려 쓰므로(오브젝트 풀링) 아무리 터져도 메모리가 늘지 않는다
const 파티클수 = 품질.파티클, 파티클칸 = 16;
const 파티클자료 = new Float32Array(파티클수 * 파티클칸);
const 파티클버퍼 = new THREE.InstancedInterleavedBuffer(파티클자료, 파티클칸, 1).setUsage(THREE.DynamicDrawUsage);
const 파티클종류 = { 빛: 0, 불: 1, 연기: 2, 불티: 3 };
let 파티클다음 = 0, 파티클처음 = -1, 파티클끝 = -1, 파티클넘침 = false;
const 파티클재질 = new THREE.ShaderMaterial({
  uniforms: { uNoise: { value: 잡음그림 }, uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uSunCol: { value: 색깔("#fff") } },
  vertexShader: `attribute vec4 aPos, aVel, aCol, aInfo; uniform float uTime; uniform vec3 uOrigin;
    varying vec2 vP; varying vec3 vCol; varying float vT, vKind, vSeed, vNear;
    void main() {
      float age = uTime - aPos.w, life = aVel.w; vT = age / life; vKind = aInfo.y; vSeed = aInfo.z; vCol = aCol.rgb; vP = position.xy;
      if (life <= 0.0 || age < 0.0 || vT >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      float drag = aInfo.w, k = drag > 0.001 ? (1.0 - exp(-drag * age)) / drag : age;
      // aCol.w만큼은 우주선 속도를 그대로 따라간다 (멈추지 않는 움직임)
      vec3 p = aPos.xyz - uOrigin + aVel.xyz * k; vec3 now = aVel.xyz * exp(-drag * age);
      vec4 v = viewMatrix * vec4(p, 1.0); float size = aInfo.x;
      if (vKind < 0.5) size *= 1.0 - vT * 0.6; else if (vKind < 2.5) size *= 0.35 + 1.0 * sqrt(vT) * (vKind > 1.5 ? 1.6 : 1.0); else size *= 1.0 - vT * 0.5;
      vNear = smoothstep(1.0, 5.0, -v.z);
      if (vKind > 2.5) { // 불티: 날아가는 쪽으로 길게 늘어난다
        vec3 s = mat3(viewMatrix) * now; float l = length(s.xy); vec2 d = l > 0.01 ? s.xy / l : vec2(0.0, 1.0);
        v.xy += d * vP.y * size * (1.0 + min(9.0, l * 0.14)) + vec2(-d.y, d.x) * vP.x * size;
      } else {
        float a = vSeed * 6.3 + (vSeed - 0.5) * age * 1.6; v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * vP * size;
      }
      gl_Position = projectionMatrix * v;
    }`,
  fragmentShader: 잡음코드 + `varying vec2 vP; varying vec3 vCol; varying float vT, vKind, vSeed, vNear; uniform vec3 uSunCol;
    void main() {
      float r = length(vP); if (r > 1.0) discard; float fade = 1.0 - vT; vec4 c;
      if (vKind < 0.5) c = vec4(vCol * (exp(-r * r * 5.0) * 1.0 + exp(-r * r * 40.0) * 2.0) * fade, 0.0);
      else if (vKind < 1.5) { // 불덩이: 하얗게 뜨겁다가 주황, 검붉은 색으로 식는다
        float n = fbm(vec3(vP * 1.7, vSeed * 40.0 + vT * 1.3), 5), ball = smoothstep(1.0, 0.25, r + (n - 0.5) * 1.3) * smoothstep(1.0, 0.6, r);
        float heat = ball * (1.25 - vT * 1.1) * (0.55 + n * 0.9), a = ball * smoothstep(1.0, 0.55, vT);
        vec3 f = mix(vCol * 0.12, vCol * 1.4, smoothstep(0.1, 0.55, heat)); f = mix(f, vec3(1.0, 0.82, 0.55) * 5.0, smoothstep(0.55, 1.0, heat));
        c = vec4(f * a * (0.25 + heat), a * 0.35);
      } else if (vKind < 2.5) {
        float n = fbm(vec3(vP * 1.5, vSeed * 40.0 + vT * 0.5), 5), a = smoothstep(1.0, 0.2, r + (n - 0.5) * 1.5) * smoothstep(1.0, 0.6, r) * fade * smoothstep(0.0, 0.15, vT) * 0.5;
        c = vec4(vCol * (0.35 + 0.9 * n) * a, a);
      } else c = vec4(vCol * exp(-vP.x * vP.x * 7.0) * smoothstep(1.0, 0.0, abs(vP.y)) * (0.3 + fade) * 1.6, 0.0);
      gl_FragColor = c * vNear;
    }`,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
{
  const g = new THREE.InstancedBufferGeometry(), 판 = new THREE.PlaneGeometry(2, 2);
  g.index = 판.index;
  g.setAttribute("position", 판.attributes.position);
  ["aPos", "aVel", "aCol", "aInfo"].forEach((이름, i) => g.setAttribute(이름, new THREE.InterleavedBufferAttribute(파티클버퍼, 4, i * 4)));
  g.instanceCount = 파티클수;
  const m = new THREE.Mesh(g, 파티클재질);
  m.frustumCulled = false;
  m.renderOrder = 7;
  세상.add(m);
}
// 자리는 "지금 우주" 기준으로 받고, 안에서는 옮겨진 원점까지 더해서 기억한다
function 파티클(종류, x, y, z, vx, vy, vz, 수명, 크기, 색값, 밝기 = 1, 저항 = 0, 늦게 = 0) {
  const i = 파티클다음 * 파티클칸, a = 파티클자료;
  a[i] = x + 온거리.x - 파티클기준.x; a[i + 1] = y + 온거리.y - 파티클기준.y; a[i + 2] = z + 온거리.z - 파티클기준.z; a[i + 3] = 보이는시간 + 늦게;
  a[i + 4] = vx; a[i + 5] = vy; a[i + 6] = vz; a[i + 7] = 수명;
  a[i + 8] = 색값.r * 밝기; a[i + 9] = 색값.g * 밝기; a[i + 10] = 색값.b * 밝기; a[i + 11] = 0;
  a[i + 12] = 크기; a[i + 13] = 파티클종류[종류]; a[i + 14] = Math.random(); a[i + 15] = 저항;
  if (파티클처음 < 0) 파티클처음 = 파티클다음;
  파티클끝 = 파티클다음;
  파티클다음 = (파티클다음 + 1) % 파티클수;
  if (파티클다음 === 0) 파티클넘침 = true;
}
const 파티클기준 = new THREE.Vector3(); // 아주 멀리 날아가면 기준점을 옮겨 숫자가 커지지 않게 한다
function 파티클보내기() {
  if (온거리.distanceToSquared(파티클기준) > 9e8) { 파티클기준.copy(온거리); 파티클자료.fill(0); 파티클처음 = 0; 파티클넘침 = true; }
  파티클재질.uniforms.uTime.value = 보이는시간;
  파티클재질.uniforms.uOrigin.value.copy(온거리).sub(파티클기준);
  if (파티클처음 < 0) return;
  // 새로 적은 부분만 그래픽카드로 보낸다
  파티클버퍼.updateRange = 파티클넘침 ? { offset: 0, count: -1 } : { offset: 파티클처음 * 파티클칸, count: (파티클끝 - 파티클처음 + 1) * 파티클칸 };
  파티클버퍼.needsUpdate = true;
  파티클처음 = -1;
  파티클넘침 = false;
}

const 아무값 = (작은, 큰) => 작은 + Math.random() * (큰 - 작은);
const 아무방향 = new THREE.Vector3();
const 방향뽑기 = () => {
  const y = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - y * y);
  return 아무방향.set(Math.cos(a) * r, y, Math.sin(a) * r);
};

// 작은 반짝임과 불티를 사방으로 튀긴다
function 반짝이튀기기(x, y, z, 색값, 개수, 세기 = 1) {
  const { vx, vy, vz } = 그릴우주선;
  for (let i = 0; i < 개수; i++) {
    const d = 방향뽑기(), 힘 = 아무값(4, 20) * 세기;
    // 우주선 빠르기를 나눠 줘서 눈앞에서 터지는 모습이 보이게 한다
    파티클(i % 3 ? "불티" : "빛", x, y, z, d.x * 힘 + vx * 0.9, d.y * 힘 + vy * 0.9, d.z * 힘 + vz * 0.9,
      아무값(0.35, 1.0), 아무값(0.06, 0.16) * (i % 3 ? 1 : 3) * 세기, 색값, 2.5, 0.6);
  }
}

// ---------- 바위 파편 ----------
// 부서진 바위 조각은 진짜 3D 모델이다. 미리 만들어 둔 칸을 돌려 쓴다
const 파편들 = Array.from({ length: 품질.파티클 > 5000 ? 160 : 60 }, () => ({
  수명: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, 축: new THREE.Vector3(), 각도: 0, 회전: 0, sx: 1, sy: 1, sz: 1, 모델: 0, 색: new THREE.Color(), 열: 0,
}));
let 파편다음 = 0;
function 파편튀기기(x, y, z, 크기, 개수, 색값, vx, vy, vz, 열 = 1) {
  for (let i = 0; i < 개수; i++) {
    const p = 파편들[파편다음], d = 방향뽑기(), 힘 = 아무값(5, 24);
    파편다음 = (파편다음 + 1) % 파편들.length;
    p.x = x + d.x * 크기 * 0.5 + 온거리.x; p.y = y + d.y * 크기 * 0.5 + 온거리.y; p.z = z + d.z * 크기 * 0.5 + 온거리.z;
    p.vx = vx + d.x * 힘; p.vy = vy + d.y * 힘; p.vz = vz + d.z * 힘;
    p.축.copy(방향뽑기()); p.각도 = Math.random() * 6; p.회전 = 아무값(-9, 9);
    const r = 크기 * 아무값(0.05, 0.24); // 진짜 운석으로 착각하지 않게 작게
    p.sx = r * 아무값(0.6, 1.4); p.sy = r * 아무값(0.5, 1.1); p.sz = r * 아무값(0.6, 1.4);
    p.모델 = Math.floor(Math.random() * 바위가짓수); p.색.copy(색값); p.수명 = p.처음수명 = 아무값(1.2, 2.6); p.열 = 열;
  }
}
const 파편회전 = new THREE.Quaternion(), 파편열색 = new THREE.Color();
function 파편그리기(dt) {
  for (const p of 파편들) {
    if (p.수명 <= 0) continue;
    p.수명 -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.각도 += p.회전 * dt;
    const 남음 = Math.max(0, p.수명 / p.처음수명), 작게 = Math.min(1, 남음 * 4);
    파편회전.setFromAxisAngle(p.축, p.각도);
    바위놓기(p.모델, p.x - 온거리.x, p.y - 온거리.y, p.z - 온거리.z, 파편회전, p.sx * 작게, p.sy * 작게, p.sz * 작게, p.색,
      파편열색.setRGB(4, 1.1, 0.2).multiplyScalar(p.열 * 남음 * 남음 * 1.5));
  }
}

// ---------- 폭발 ----------
// 번쩍임 → 불덩이 → 불티와 파편 → 연기. 화면의 빛도 잠깐 밝아지고 둘레가 일그러진다
const 번쩍 = { 세기: 0, 색: 색깔("#ffb070") };
const 충격들 = []; // 화면을 일그러뜨리는 충격파 (gfx-post.js가 그린다)
function 충격주기(x, y, z, 크기, 시간 = 0.6) {
  충격들.push({ x: x + 온거리.x, y: y + 온거리.y, z: z + 온거리.z, 크기, 시간, 나이: 0 });
  if (충격들.length > 3) 충격들.shift();
}
function 폭발효과(x, y, z, 크기, 색값, { vx = 0, vy = 0, vz = 0, 바위색 = null, 연기 = true, 충격 = true } = {}) {
  const 양 = Math.min(1, 품질.파티클 / 12000);
  파티클("빛", x, y, z, vx, vy, vz, 0.18, 크기 * 5, 색값, 2.2);
  파티클("빛", x, y, z, vx, vy, vz, 0.1, 크기 * 2.4, 색.흰, 5);
  for (let i = 0; i < 6 + 12 * 양; i++) {
    const d = 방향뽑기(), 힘 = 아무값(1, 9) * Math.sqrt(크기);
    파티클("불", x + d.x * 크기 * 0.3, y + d.y * 크기 * 0.3, z + d.z * 크기 * 0.3, vx + d.x * 힘, vy + d.y * 힘, vz + d.z * 힘, 아무값(0.35, 0.95), 크기 * 아무값(0.5, 1.15), 색값, 1.5, 0, Math.random() * 0.08);
  }
  if (연기) for (let i = 0; i < 3 + 9 * 양; i++) {
    const d = 방향뽑기(), 힘 = 아무값(1, 6);
    파티클("연기", x, y, z, vx * 0.96 + d.x * 힘, vy * 0.96 + d.y * 힘, vz * 0.96 + d.z * 힘, 아무값(1, 2.2), 크기 * 아무값(0.7, 1.5), 바위색 || 색.연기, 0.35, 0, 0.1);
  }
  for (let i = 0; i < 12 + 40 * 양; i++) {
    const d = 방향뽑기(), 힘 = 아무값(8, 46) * Math.sqrt(크기 / 2 + 0.3);
    파티클("불티", x, y, z, vx + d.x * 힘, vy + d.y * 힘, vz + d.z * 힘, 아무값(0.3, 1.3), 아무값(0.05, 0.12), 색값, 5, 0);
  }
  if (바위색) 파편튀기기(x, y, z, 크기, Math.round(6 + 10 * 양), 바위색, vx, vy, vz);
  번쩍.세기 = Math.min(40, 번쩍.세기 + 9 * 크기);
  번쩍.색.copy(색값);
  폭발빛.position.set(x, y, z);
  if (충격) 충격주기(x, y, z, 크기 * 9);
}

// ---------- 엔진 분사 ----------
// 안쪽의 하얀 불줄기와 바깥쪽의 푸른 불꽃. 부스트를 쓰면 길어지고 마름모 무늬가 또렷해진다
const 분사들 = [];
for (const [x, y, z] of 분사구) for (const 속 of [true, false]) {
  const g = new THREE.CylinderGeometry(속 ? 0.14 : 0.2, 속 ? 0.015 : 0.06, 1, 28, 24, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uNoise: { value: 잡음그림 }, uTime: { value: 0 }, uPow: { value: 1 }, uCol: { value: 색깔("#2f9bff") }, uSeed: { value: x * 9 } },
    vertexShader: "varying float vZ; varying vec2 vN, vV; varying vec3 vO; void main() { vZ = position.z; vO = position; vN = normal.xy; vV = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xy - position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: 잡음코드 + `varying float vZ; varying vec2 vN, vV; varying vec3 vO; uniform float uTime, uPow, uSeed; uniform vec3 uCol;
      void main() {
        float f = pow(abs(dot(normalize(vN), normalize(vV))), ${속 ? "1.2" : "1.7"});
        float n = fbm(vec3(vO.xy * 7.0, vZ * 5.0 - uTime * 16.0 + uSeed), 3), a = f * pow(clamp(1.0 - vZ, 0.0, 1.0), ${속 ? "1.3" : "1.8"});
        float mach = pow(0.5 + 0.5 * cos(vZ * (26.0 - uPow * 5.0)), 6.0) * (uPow - 0.6);
        vec3 c = ${속 ? "mix(uCol, vec3(0.85, 0.95, 1.0), 0.55) * (2.6 + mach * 3.5)" : "uCol * (0.9 + n * 1.3)"};
        gl_FragColor = vec4(c * a * (0.55 + n * 0.9) * (0.75 + uPow * 0.45), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  m.position.set(x, y, z - 0.06);
  m.속 = 속;
  m.renderOrder = 6;
  우주선모델.add(m);
  분사들.push(m);
}
const 기본엔진색 = 색깔(낀부품("불꽃").색), 질주엔진색 = 색깔("#ff8a2a"), 차원엔진색 = 색깔("#9a5bff"), 지금엔진색 = 색깔("#2f9bff");
let 분사남음 = 0;
function 엔진그리기(장면, dt) {
  const 힘 = 0.75 + 가속감 * 1.15 + 속도감 * 1.5, { vx, vy, vz } = 장면.우주선;
  지금엔진색.lerp(장면.초공간 ? 질주엔진색 : 장면.차원이동 ? 차원엔진색 : 기본엔진색, 1 - Math.exp(-6 * dt));
  for (const m of 분사들) {
    const 떨림 = 1 + (Math.random() - 0.5) * 0.1;
    m.scale.set(1 + 가속감 * 0.12, 1 + 가속감 * 0.12, (m.속 ? 1.5 : 2.5) * 힘 * 떨림);
    const u = m.material.uniforms;
    u.uTime.value = 보이는시간; u.uPow.value = 힘; u.uCol.value.copy(지금엔진색);
  }
  노즐재질.color.copy(지금엔진색).lerp(색.흰, 0.5).multiplyScalar(3 + 힘 * 3);
  엔진빛.color.copy(지금엔진색);
  엔진빛.intensity = 우주선모델.visible ? 3 * 힘 : 0;
  엔진빛.position.set(0, 0.4, 2.6).applyMatrix4(우주선모델.matrixWorld);
  if (!우주선모델.visible) return;
  // 뒤로 흩날리는 불티
  분사남음 += dt * (25 + 힘 * 50) * Math.min(1, 품질.파티클 / 10000);
  while (분사남음 > 1) {
    분사남음 -= 1;
    const [x, y, z] = 분사구[Math.random() < 0.5 ? 0 : 1];
    임시축.set(x + 아무값(-0.1, 0.1), y + 아무값(-0.1, 0.1), z + 아무값(0.1, 1.2) * 힘).applyMatrix4(우주선모델.matrixWorld);
    const d = 방향뽑기(), 남김 = 아무값(0.35, 0.75);
    파티클(Math.random() < 0.5 ? "불티" : "빛", 임시축.x, 임시축.y, 임시축.z, vx * 남김 + d.x * 1.6, vy * 남김 + d.y * 1.6, vz * 남김 + d.z * 1.6, 아무값(0.15, 0.5), 아무값(0.03, 0.08), 지금엔진색, 2.5, 0);
  }
}

// 반물질 폭탄이 터질 때 퍼지는 빛의 막
const 폭발막 = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), 테두리빛("#ff3fb4", 2.5, 1.6));
폭발막.material.side = THREE.DoubleSide; // 막 안에서도 보이게
폭발막.visible = false;
폭발막.frustumCulled = false;
폭발막.renderOrder = 5;
세상.add(폭발막);

// ---------- 아이템을 얻었을 때 (아이템마다 다르다) ----------
function 아이템효과(이름, x, y, z) {
  const c = 아이템색[이름], { vx, vy, vz } = 그릴우주선, s = 그릴우주선;
  const 양 = Math.min(1, 품질.파티클 / 12000);
  반짝이튀기기(x, y, z, c, Math.round(20 + 30 * 양), 1.1);
  const 둘레 = (개수, 만들기) => { for (let i = 0; i < 개수; i++) 만들기((i / 개수) * Math.PI * 2, i); };
  임시회전.copy(카메라.quaternion);
  const 오른 = new THREE.Vector3(1, 0, 0).applyQuaternion(임시회전), 위로 = new THREE.Vector3(0, 1, 0).applyQuaternion(임시회전);
  const 점 = (각, r, 종류, 밖, 돌기, 수명, 크기, 색값, 밝기, 늦게 = 0) => {
    const a = Math.cos(각), b = Math.sin(각);
    파티클(종류, s.x + (오른.x * a + 위로.x * b) * r, s.y + (오른.y * a + 위로.y * b) * r, s.z + (오른.z * a + 위로.z * b) * r,
      vx + (오른.x * (a * 밖 - b * 돌기) + 위로.x * (b * 밖 + a * 돌기)), vy + (오른.y * (a * 밖 - b * 돌기) + 위로.y * (b * 밖 + a * 돌기)),
      vz + (오른.z * (a * 밖 - b * 돌기) + 위로.z * (b * 밖 + a * 돌기)), 수명, 크기, 색값, 밝기, 0, 늦게);
  };
  if (이름 === "보호막") 둘레(48, (각) => 점(각, 7, "불티", -11, 0, 0.45, 0.09, c, 4));           // 모여들어 막이 된다
  else if (이름 === "중력 자석") 둘레(60, (각, i) => 점(각, 9, "불티", -9, 14, 0.8, 0.08, c, 4, (i % 6) * 0.06)); // 소용돌이치며 빨려 든다
  else if (이름 === "점수 증폭기") 둘레(40, (각, i) => 점(각, 2.5, "빛", 1, 9, 1.1, 0.3, i % 2 ? c : 색.노랑, 3, (i % 8) * 0.05));
  else if (이름 === "시간 왜곡") { 둘레(72, (각) => 점(각, 3, "빛", 9, 0, 1.0, 0.24, c, 3)); 둘레(12, (각) => 점(각, 5, "불티", 0.5, -2, 1.3, 0.2, 색.흰, 4)); 충격주기(x, y, z, 60, 1.1); }
  else if (이름 === "초공간 부스트") { 둘레(60, (각) => 점(각, 1.5, "불티", 32, 0, 0.6, 0.12, c, 6)); 폭발효과(x, y, z, 1.4, c, { vx, vy, vz, 연기: false }); }
  else if (이름 === "차원 이동") { 둘레(90, (각, i) => 점(각 * 3, 1 + i * 0.05, "빛", 4, -12, 0.9, 0.22, i % 3 ? c : 색.별똥, 3)); 충격주기(x, y, z, 40, 0.9); }
  else if (이름 === "반물질 폭탄") {
    폭발효과(x, y, z, 1.8, c, { vx, vy, vz, 연기: false, 충격: false });
    둘레(120, (각) => 점(각, 2, "불티", 아무값(40, 75), 0, 1.0, 0.16, c, 6));
    충격주기(x, y, z, 190, 0.8);
    번쩍.세기 = 40;
  }
}
