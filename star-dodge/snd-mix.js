// =====================================================
//  소리 2/3 - 소리 섞기
//  음량 조절, 덕킹, 우주선 엔진, 운석의 입체 음향, 환경음
//
//  소리가 지나가는 길:
//   음악 ─ 비켜 주기 ─ 음악 음량 ┐
//   환경 ─ 비켜 주기 ─ 환경 음량 ┼ 물속 느낌 거르개 ─ 전체 음량 ─ 너무 큰 소리 막기 ─ 스피커
//   효과 ─ 비켜 주기 ┬ 효과 음량 ┘
//   경고 ────────────┘ (경고는 비켜 주지 않는다. 그래서 묻히지 않는다)
// =====================================================

let 오디오 = null, 길 = null, 엔진 = null, 우주 = null;
let 음량 = { ...소리설정.기본음량 };
try { Object.assign(음량, JSON.parse(localStorage.getItem("star-dodge-3d-volume")) || {}); } catch { /* 처음이면 기본 음량 */ }

const 천천히 = (값, 목표, 걸림) => 값.setTargetAtTime(목표, 오디오.currentTime, 걸림);
function 소리크기칸(다음, 처음 = 1) { const g = 오디오.createGain(); g.gain.value = 처음; g.connect(다음); return g; }
function 거르는칸(다음, 종류, 높이, 울림 = 0.7) { const f = 오디오.createBiquadFilter(); f.type = 종류; f.frequency.value = 높이; f.Q.value = 울림; f.connect(다음); return f; }
function 반복재생(이름, 다음, 빠르기 = 1) {
  const s = 오디오.createBufferSource();
  s.buffer = 소리만들기(이름); s.loop = true; s.playbackRate.value = 빠르기;
  s.connect(다음); s.start(0, Math.random() * s.buffer.duration);
  return s;
}
function 음틀기(모양, 높이, 다음) { const o = 오디오.createOscillator(); o.type = 모양; o.frequency.value = 높이; o.connect(다음); o.start(); return o; }

// 브라우저는 사람이 무언가를 누른 뒤에만 소리를 허락한다. 그래서 처음 누를 때 준비한다
function 소리준비() {
  if (오디오) { if (오디오.state !== "running" && !document.hidden) 오디오.resume(); return; }
  if (!window.AudioContext || !window.AudioBuffer) return;
  오디오 = new AudioContext({ latencyHint: "interactive" });
  const 막기 = 오디오.createDynamicsCompressor();
  막기.threshold.value = -9; 막기.knee.value = 8; 막기.ratio.value = 14; 막기.attack.value = 0.003; 막기.release.value = 0.22;
  막기.connect(오디오.destination);
  const 전체 = 소리크기칸(막기, 0), 물속 = 거르는칸(전체, "lowpass", 20000, 0.5);
  const 효과음량 = 소리크기칸(물속), 음악음량 = 소리크기칸(물속), 환경음량 = 소리크기칸(물속);
  길 = { 전체, 물속, 효과음량, 음악음량, 환경음량, 경고: 효과음량, 효과: 소리크기칸(효과음량), 음악: 소리크기칸(음악음량), 환경: 소리크기칸(환경음량) };

  // 넓은 공간의 울림 (잔향). 점점 사라지는 잡음에 소리를 비춰 만든다
  const 길이 = 품질이름 === "낮음" ? 1.4 : 3.2, n = Math.floor(길이 * 오디오.sampleRate), 그릇 = 오디오.createBuffer(2, n, 오디오.sampleRate);
  for (const 쪽 of [0, 1]) {
    const d = 그릇.getChannelData(쪽);
    let 낮 = 0;
    for (let i = 0; i < n; i++) { const t = i / n; 낮 += (흰잡음() - 낮) * 섞기(0.55, 0.06, t); d[i] = 낮 * (1 - t) ** 3 * Math.min(1, i / 900); }
  }
  for (const 이름 of ["효과", "음악", "환경"]) {
    const 울림 = 오디오.createConvolver();
    울림.buffer = 그릇;
    울림.connect(길[이름]);
    길[이름 + "울림"] = 울림;
  }
  엔진만들기();
  우주소리만들기();
  음악준비();
  음량맞추기(0.3);
  if (오디오.state !== "running") 오디오.resume();
}
function 음량맞추기(걸림 = 0.05) {
  if (!오디오) return;
  const 귀 = (이름) => (음량[이름] / 100) ** 1.7; // 사람 귀에는 이렇게 해야 고르게 커진다
  천천히(길.전체.gain, 소리켜짐 ? 귀("전체") * 1.25 : 0, 걸림);
  천천히(길.음악음량.gain, 귀("음악") * 1.7, 걸림);
  천천히(길.효과음량.gain, 귀("효과"), 걸림);
  천천히(길.환경음량.gain, 귀("환경"), 걸림);
}
// 다른 탭으로 가면 조용히 쉰다
document.addEventListener("visibilitychange", () => { if (오디오) document.hidden ? 오디오.suspend() : 오디오.resume(); });

// ---------- 덕킹: 중요한 소리가 날 때 나머지가 잠깐 비켜 준다 ----------
let 비킴 = 0, 비킴끝 = 0;
function 비켜주기(세기, 시간) {
  if (!오디오) return;
  const 끝 = 오디오.currentTime + 시간;
  비킴 = 오디오.currentTime < 비킴끝 ? Math.max(비킴, 세기) : 세기;
  비킴끝 = Math.max(비킴끝, 끝);
}

// ---------- 효과음 한 번 내기 ----------
// [크기, 울림, 한꺼번에 몇 개까지, 다시 나기까지 쉬는 시간(초), 높이가 달라지는 정도]
const 효과음표 = {
  큰폭발: [1, 0.35, 2, 0.15, 0.06], 작은폭발: [0.7, 0.25, 4, 0.07, 0.14], 충돌: [1, 0.2, 2, 0.1, 0.06], 파편: [0.5, 0.25, 3, 0.1, 0.18], 천둥: [0.7, 0.5, 2, 0.5, 0.2],
  휙: [0.85, 0.12, 4, 0.07, 0.12], 스침: [0.24, 0.3, 2, 0.08, 0.02],
  점화: [0.8, 0.2, 1, 0.3, 0.05], 분사끝: [0.4, 0.15, 1, 0.3, 0.06], 추진기: [0.3, 0.08, 3, 0.09, 0.12], 기동: [0.2, 0.08, 2, 0.25, 0.1],
  보호막: [0.5, 0.4, 2, 0.1, 0.01], 방패깨짐: [0.85, 0.4, 2, 0.1, 0.04], 자석: [0.45, 0.3, 2, 0.1, 0.02], 증폭: [0.3, 0.3, 2, 0.1, 0], 주사위: [0.4, 0.2, 2, 0.1, 0.02],
  시간: [0.5, 0.45, 2, 0.1, 0], 초공간: [0.75, 0.35, 2, 0.1, 0.02], 폭탄: [0.6, 0.3, 2, 0.1, 0], 차원: [0.5, 0.5, 2, 0.1, 0.01], 효과끝: [0.2, 0.2, 2, 0.1, 0.03],
  별: [0.26, 0.25, 4, 0.05, 0.005], 틱: [0.1, 0, 2, 0.06, 0.03], 백점: [0.26, 0.35, 1, 0.5, 0], 딸깍: [0.4, 0.1, 2, 0.04, 0.04], 올림: [0.1, 0.05, 2, 0.05, 0.04], 시작: [0.55, 0.35, 1, 0.3, 0],
  경보: [0.5, 0.15, 2, 0.4, 0], 조준: [0.34, 0.1, 2, 0.35, 0.02], 위험: [0.5, 0.15, 1, 0.8, 0], 폭풍접근: [0.8, 0.3, 1, 2, 0], 통과: [0.4, 0.4, 1, 1, 0],
  포탈열림: [0.5, 0.5, 1, 1, 0], 포탈이동: [0.75, 0.4, 1, 0.5, 0], 게임오버: [0.75, 0.4, 1, 1, 0], 울음: [0.4, 1, 1, 3, 0.25], 반짝: [0.3, 1, 1, 3, 0.2], 삐걱: [0.5, 0.9, 1, 3, 0.25],
  종: [0.22, 0.45, 12, 0, 0],
};
const 울리는중 = {}, 마지막으로 = {};
// 더: { 곳: {x, y, z} 우주에서의 자리, 치우침: 왼쪽 -1 ~ 오른쪽 1, 크기, 높이, 늦게, 길: "효과" | "경고" | "환경" }
function 효과음(이름, { 곳 = null, 치우침 = 0, 크기 = 1, 높이 = 1, 늦게 = 0, 길: 길이름 = "효과" } = {}) {
  if (!오디오 || !소리켜짐 || 오디오.state !== "running") return;
  const [기본, 울림, 최대, 쉼, 달라짐] = 효과음표[이름], 지금 = 오디오.currentTime, 때 = 지금 + 늦게;
  // 같은 소리가 너무 많이 겹치면 건너뛴다
  if (쉼 && Math.abs(때 - (마지막으로[이름] ?? -9)) < 쉼 || (울리는중[이름] || 0) >= 최대) return;
  let 멀어짐 = 1, 어두움 = 20000;
  if (곳) {
    const 거리 = Math.hypot(곳.x - 우주선.x, 곳.y - 우주선.y, 곳.z - 우주선.z);
    멀어짐 = 1 / (1 + (거리 / 32) ** 1.6);
    어두움 = Math.max(350, 15000 * Math.exp(-거리 / 55)); // 멀수록 높은 소리가 먼저 사라진다
    if (멀어짐 * 크기 < 0.02) return;
  }
  마지막으로[이름] = 때;
  울리는중[이름] = (울리는중[이름] || 0) + 1;
  const s = 오디오.createBufferSource(), 도착 = 길[길이름];
  s.buffer = 소리만들기(이름);
  s.playbackRate.value = 높이 * (1 + (Math.random() * 2 - 1) * 달라짐); // 매번 조금씩 다르게
  const g = 오디오.createGain();
  g.gain.value = 기본 * 크기 * 멀어짐 * (1 - Math.random() * 달라짐);
  const 쓴것 = [s, g];
  let 끝칸 = s;
  const 잇기 = (칸) => { 끝칸.connect(칸); 끝칸 = 칸; 쓴것.push(칸); };
  if (어두움 < 14000) { const f = 오디오.createBiquadFilter(); f.frequency.value = 어두움; 잇기(f); }
  if (곳) { const p = 입체칸(); 입체자리(p, 곳, 0); 잇기(p); }
  else if (치우침) { const p = 오디오.createStereoPanner(); p.pan.value = 치우침; 잇기(p); }
  잇기(g);
  g.connect(도착);
  if (울림) { const w = 오디오.createGain(); w.gain.value = 울림 * (곳 ? 1.4 : 1); g.connect(w); w.connect(길[(길이름 === "환경" ? "환경" : "효과") + "울림"]); 쓴것.push(w); }
  s.start(때);
  s.onended = () => { 울리는중[이름]--; for (const 칸 of 쓴것) 칸.disconnect(); };
}
// 음을 차례로 들려준다. 아이템마다 다른 짧은 멜로디가 있다 (settings.js의 소리)
function 음계(음들, 간격 = 0.08, 크기 = 1) {
  음들.forEach((높이, i) => 효과음("종", { 높이: 높이 / 악기높이.종, 늦게: i * 간격, 크기, 치우침: (i % 2 ? 0.3 : -0.3) }));
}

// ---------- 입체 음향 ----------
// 듣는 사람은 늘 가운데에 있고, 카메라가 보는 방향을 기준으로 소리를 둘레에 놓는다
function 입체칸() {
  const p = 오디오.createPanner();
  p.panningModel = 품질이름 === "낮음" ? "equalpower" : "HRTF"; // HRTF: 귀의 모양까지 흉내 내서 앞뒤, 위아래도 느껴진다
  p.rolloffFactor = 0; // 거리에 따른 크기는 직접 계산한다
  return p;
}
const 소리자리 = new THREE.Vector3(), 소리회전 = new THREE.Quaternion();
function 입체자리(p, 곳, 걸림 = 0.03) {
  소리자리.set(곳.x - 우주선.x, 곳.y - 우주선.y, 곳.z - 우주선.z).applyQuaternion(소리회전.copy(카메라.quaternion).invert());
  const { x, y, z } = 소리자리;
  if (!p.positionX) p.setPosition(x, y, z);
  else if (!걸림) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
  else { 천천히(p.positionX, x, 걸림); 천천히(p.positionY, y, 걸림); 천천히(p.positionZ, z, 걸림); }
}

// 가까운 운석 몇 개에만 소리를 붙인다. 지나가면 다음 운석이 그 자리를 이어받는다
const 운석소리들 = new Map();
const 운석소리종류 = (m) => (m.종류 === "화염" ? ["불꽃이어짐", 1.1] : m.종류 === "별똥별" ? ["별빛이어짐", 0.7] : m.종류 === "포탈" ? ["포탈이어짐", 1.5] : ["바위이어짐", 1]);
function 운석듣기() {
  const 듣는중 = 상태 === "게임중", 최대 = 품질이름 === "낮음" ? Math.min(5, 소리설정.운석소리수) : 소리설정.운석소리수, 후보 = [];
  if (듣는중) for (const m of 물건들) {
    if (m.예고 > 0) {
      if (!m.예고소리) { m.예고소리 = true; 효과음("조준", { 길: "경고" }); 비켜주기(0.3, 0.4); }
      continue;
    }
    if (m.종류 === "불길" || (좋은것.has(m.종류) && m.종류 !== "포탈")) continue;
    const 틈 = Math.hypot(m.x - 우주선.x, m.y - 우주선.y, m.z - 우주선.z) - m.r;
    if (틈 < 130) 후보.push([m.종류 === "포탈" ? -1 : 틈 - m.r * 4, 틈, m]);
  }
  후보.sort((a, b) => a[0] - b[0]);
  후보.length = Math.min(후보.length, 최대);
  const 고른것 = new Set(후보.map((h) => h[2]));
  for (const [m, v] of 운석소리들) {
    if (고른것.has(m)) continue;
    천천히(v.g.gain, 0, 0.06);
    v.s.stop(오디오.currentTime + 0.4);
    v.s.onended = () => { for (const 칸 of [v.s, v.f, v.g, v.p]) 칸.disconnect(); };
    운석소리들.delete(m);
  }
  const 느림 = 운석배수();
  for (const [, 틈, m] of 후보) {
    const dx = m.x - 우주선.x, dy = m.y - 우주선.y, dz = m.z - 우주선.z, 거리 = Math.hypot(dx, dy, dz) || 1;
    const wx = m.vx * 느림 - 우주선.vx, wy = m.vy * 느림 - 우주선.vy, wz = m.vz * 느림 - 우주선.vz;
    const 멀어지는빠르기 = (wx * dx + wy * dy + wz * dz) / 거리, [이름, 세기] = 운석소리종류(m);
    // 도플러 효과: 다가올 때는 높게, 멀어질 때는 낮게 들린다. 큰 운석은 원래 더 낮다
    const 도플러 = m.종류 === "포탈" ? 1 : Math.max(0.45, Math.min(2.2, 소리설정.소리빠르기 / Math.max(60, 소리설정.소리빠르기 + 멀어지는빠르기)));
    const 높이 = 도플러 * (m.종류 === "포탈" ? 1 : 1.35 / Math.max(0.8, Math.sqrt(m.r) * 0.8)) * (느림 < 1 ? 0.6 : 1);
    const 크기 = 세기 * Math.min(1.3, 0.45 + m.r * 0.18) / (1 + (Math.max(0, 틈) / 15) ** 1.7), 밝기 = Math.max(160, 7000 * Math.exp(-Math.max(0, 틈) / 34));
    let v = 운석소리들.get(m);
    if (!v) {
      const g = 소리크기칸(길.효과, 0), p = 입체칸();
      p.connect(g);
      const f = 거르는칸(p, "lowpass", 밝기);
      입체자리(p, m, 0);
      운석소리들.set(m, v = { g, p, f, s: 반복재생(이름, f, 높이), 전: 멀어지는빠르기 });
    }
    천천히(v.g.gain, 크기 * 0.9, 0.05);
    천천히(v.f.frequency, 밝기, 0.05);
    천천히(v.s.playbackRate, 높이, 0.04);
    입체자리(v.p, m);
    // 가장 가까운 순간을 막 지났다면 바람을 가르는 소리
    if (v.전 < 0 && 멀어지는빠르기 >= 0 && 틈 < 20 && m.종류 !== "포탈") {
      const 빠르기 = Math.hypot(wx, wy, wz);
      if (빠르기 > 22) 효과음("휙", { 곳: m, 크기: (1 - Math.max(0, 틈) / 20) ** 1.4 * Math.min(1.5, 빠르기 / 62), 높이: Math.max(0.55, Math.min(1.7, 빠르기 / 62)) / Math.max(0.85, Math.sqrt(m.r) * 0.7) });
    }
    v.전 = 멀어지는빠르기;
  }
}

// ---------- 우주선 엔진 ----------
// 낮게 깔리는 톱니파 두 개와 더 낮은 음, 웅웅거리는 잡음, 미래적인 터빈 소리를 겹친다
function 엔진만들기() {
  const 크기 = 소리크기칸(길.효과, 0), 거름 = 거르는칸(크기, "lowpass", 300, 1.6);
  const 톱1 = 음틀기("sawtooth", 44, 소리크기칸(거름, 0.44)), 톱2 = 음틀기("sawtooth", 44.5, 소리크기칸(거름, 0.44)), 낮음 = 음틀기("sine", 33, 소리크기칸(크기, 0.42));
  const 웅 = 소리크기칸(크기, 0.5);
  반복재생("울림이어짐", 웅);
  // 터빈: 한 음이 다른 음을 아주 빠르게 흔들면 차가운 기계 소리가 난다
  const 터빈크기 = 소리크기칸(크기, 0.03), 터빈 = 음틀기("sine", 300, 터빈크기), 흔듦 = 소리크기칸(터빈.frequency, 90), 흔드는음 = 음틀기("sine", 88, 흔듦);
  // 천천히 일렁이는 떨림
  음틀기("sine", 5.3, 소리크기칸(거름.frequency, 28));
  // 부스트: 세찬 분사음과 에너지 소리
  const 분사 = 소리크기칸(길.효과, 0), 분사거름 = 거르는칸(분사, "bandpass", 700, 0.55);
  반복재생("바람이어짐", 분사거름);
  const 분사낮음 = 소리크기칸(분사, 1.1);
  반복재생("울림이어짐", 분사낮음, 1.5);
  const 에너지거름 = 거르는칸(소리크기칸(분사, 0.16), "bandpass", 900, 2.5), 에너지 = 음틀기("sawtooth", 132, 에너지거름), 에너지2 = 음틀기("sawtooth", 133.4, 에너지거름);
  // 보조 추진기: 방향을 트는 동안 반대쪽에서 쉭 하고 뿜는다
  const 쪽 = 오디오.createStereoPanner(), 쉭 = 소리크기칸(쪽, 0);
  쪽.connect(길.효과);
  반복재생("바람이어짐", 거르는칸(쉭, "bandpass", 2600, 0.9));
  엔진 = { 크기, 거름, 톱1, 톱2, 낮음, 터빈, 터빈크기, 흔드는음, 분사, 분사거름, 에너지, 에너지2, 쪽, 쉭, 가속: 0, 전빠르기: 우주선.빠르기, 부스트: false, 기동쉬기: 0 };
}
function 엔진듣기(dt) {
  const 켜짐 = 상태 === "게임중" || 상태 === "이동중", e = 엔진, s = 우주선, 입력 = 켜짐 ? 입력읽기() : { x: 0, y: 0, 부스트: false };
  const 빠름 = Math.max(-0.3, Math.min(1.7, (s.빠르기 - 설정.우주선속도) / Math.max(1, 설정.부스트속도 - 설정.우주선속도)));
  e.가속 += (Math.max(-1, Math.min(1, (s.빠르기 - e.전빠르기) / dt / 70)) - e.가속) * (1 - Math.exp(-9 * dt));
  e.전빠르기 = s.빠르기;
  const 돌기 = Math.min(1, Math.hypot(s.옆, s.위)), 높이 = 1 + 빠름 * 0.55 + e.가속 * 0.2 + 돌기 * 0.07;
  천천히(e.크기.gain, 켜짐 ? 0.3 * (0.72 + 빠름 * 0.34 + Math.abs(e.가속) * 0.3 + 돌기 * 0.08) : 0, 켜짐 ? 0.08 : 1.1);
  천천히(e.거름.frequency, 430 + 빠름 * 820 + Math.max(0, e.가속) * 620 + 돌기 * 130, 0.08);
  천천히(e.톱1.frequency, 44 * 높이, 0.05); 천천히(e.톱2.frequency, 44.5 * 높이 * (1 + 돌기 * 0.01), 0.05); 천천히(e.낮음.frequency, 33 * 높이, 0.05);
  천천히(e.터빈.frequency, 300 * 높이 ** 1.5, 0.07); 천천히(e.흔드는음.frequency, 88 * 높이, 0.07);
  천천히(e.터빈크기.gain, 0.022 + 빠름 * 0.03 + 돌기 * 0.014, 0.1);

  const 부스트 = 켜짐 && (입력.부스트 || 효과남은("초공간 부스트") > 0);
  if (부스트 !== e.부스트 && 켜짐) 효과음(부스트 ? "점화" : "분사끝");
  e.부스트 = 부스트;
  천천히(e.분사.gain, 부스트 ? 0.2 + Math.max(0, 빠름) * 0.14 : 0, 부스트 ? 0.07 : 켜짐 ? 0.2 : 0.7);
  천천히(e.분사거름.frequency, 620 + Math.max(0, 빠름) * 900, 0.12);
  천천히(e.에너지.frequency, 132 * 높이, 0.06); 천천히(e.에너지2.frequency, 133.4 * 높이, 0.06);

  // 손이 가리키는 방향과 기체의 방향이 많이 다르면 = 급하게 트는 중
  const 차x = 입력.x - s.옆, 차y = 입력.y - s.위, 급함 = Math.hypot(차x, 차y);
  천천히(e.쉭.gain, 켜짐 ? Math.min(0.11, Math.max(0, 급함 - 0.15) * 0.1) : 0, 0.04);
  천천히(e.쪽.pan, Math.max(-0.8, Math.min(0.8, -차x)), 0.05);
  e.기동쉬기 -= dt;
  if (켜짐 && 급함 > 0.75 && e.기동쉬기 < 0) {
    e.기동쉬기 = 0.32;
    효과음("추진기", { 치우침: Math.max(-0.8, Math.min(0.8, -차x)), 크기: Math.min(1.3, 급함) });
    효과음("기동", { 치우침: Math.max(-0.4, Math.min(0.4, 차x * 0.5)), 크기: Math.min(1.3, 급함) });
  }
}

// ---------- 우주의 환경음 ----------
// 스테이지마다 다르다: [바탕음 높이, 바람 밝기, 바람 크기, 가끔 들리는 소리들]
const 우주소리표 = [
  [55, 260, 0.34, ["울음", "반짝"]], [65.4, 420, 0.42, ["반짝", "울음"]], [49, 200, 0.42, ["삐걱", "울음"]],
  [43.7, 480, 0.75, ["울음", "천둥"]], [46.2, 230, 0.4, ["삐걱", "삐걱", "울음"]],
];
function 우주소리만들기() {
  const 크기 = 소리크기칸(길.환경, 0), 울림 = 소리크기칸(길.환경울림, 0.5);
  크기.connect(울림);
  const 음들 = [1, 1.5, 2, 3.003].map((배, i) => {
    const g = 소리크기칸(크기, [0.3, 0.15, 0.1, 0.035][i]);
    음틀기("sine", 0.05 + i * 0.033, 소리크기칸(g.gain, [0.12, 0.08, 0.06, 0.03][i])); // 숨 쉬듯 커졌다 작아진다
    return [배, 음틀기(i < 2 ? "triangle" : "sine", 55 * 배, g)];
  });
  const 바람크기 = 소리크기칸(크기, 0.3), 바람 = 거르는칸(바람크기, "lowpass", 260, 1.2);
  음틀기("sine", 0.07, 소리크기칸(바람.frequency, 90));
  반복재생("울림이어짐", 바람, 1.6);
  const 폭풍크기 = 소리크기칸(길.환경, 0), 폭풍거름 = 거르는칸(폭풍크기, "bandpass", 380, 0.8);
  음틀기("sine", 0.43, 소리크기칸(폭풍거름.frequency, 190));
  반복재생("바람이어짐", 폭풍거름, 0.8);
  반복재생("울림이어짐", 소리크기칸(폭풍크기, 0.8), 1.2);
  우주 = { 크기, 음들, 바람, 바람크기, 폭풍크기, 다음: 6, 전번개: 0 };
}
function 우주듣기(dt) {
  const [바탕, 밝기, 세기, 소리들] = 우주소리표[스테이지 - 1], 놀이중 = 상태 === "게임중" || 상태 === "이동중";
  천천히(우주.크기.gain, 놀이중 ? 0.62 : 0.4, 1.5);
  for (const [배, 음] of 우주.음들) 천천히(음.frequency, 바탕 * 배, 1.5);
  천천히(우주.바람.frequency, 밝기 + 성운농도 * 500, 1);
  천천히(우주.바람크기.gain, 세기 + 성운농도 * 0.5, 1);
  천천히(우주.폭풍크기.gain, 폭풍 ? 0.55 : 0, 폭풍 ? 0.9 : 1.2);
  우주.다음 -= dt;
  if (우주.다음 < 0) {
    우주.다음 = 9 + Math.random() * 12;
    효과음(소리들[Math.floor(Math.random() * 소리들.length)], { 길: "환경", 치우침: Math.random() * 1.6 - 0.8, 높이: 0.8 + Math.random() * 0.4 });
  }
  // 그림에서 번개가 치면 조금 뒤 천둥이 울린다
  if (번개 > 0.35 && 우주.전번개 < 0.2) 효과음("천둥", { 길: "환경", 크기: 번개, 늦게: 0.1 + Math.random() * 0.3, 치우침: Math.random() - 0.5 });
  우주.전번개 = 번개;
}

// ---------- 지금 얼마나 위험한가 (0 ~ 1) ----------
let 위험도 = 0;
function 위험재기(dt) {
  let 합 = 0;
  if (상태 === "게임중") {
    for (const m of 물건들) {
      if (좋은것.has(m.종류)) continue;
      if (m.예고 > 0) { 합 += 0.25; continue; }
      const dx = m.x - 우주선.x, dy = m.y - 우주선.y, dz = m.z - 우주선.z, 거리 = Math.hypot(dx, dy, dz);
      if (거리 > 75) continue;
      const 다가옴 = (m.vx - 우주선.vx) * dx + (m.vy - 우주선.vy) * dy + (m.vz - 우주선.vz) * dz < 0;
      합 += (1 - 거리 / 75) ** 2 * (다가옴 ? 0.34 : 0.08);
    }
    합 += (목숨 === 1 ? 0.35 : 0) + Math.min(0.5, 생존시간 / 260) + (폭풍 ? 1 : 0);
  }
  const 목표 = 1 - Math.exp(-합 * 0.8);
  위험도 += (목표 - 위험도) * (1 - Math.exp(-(목표 > 위험도 ? 1.6 : 0.35) * dt)); // 빨리 긴장하고 천천히 풀린다
}

// ---------- 매 장면 불리는 곳 ----------
let 소리쉬기 = 0;
function 소리그리기(dt) {
  소리쉬기 += dt;
  if (!오디오 || 오디오.state !== "running" || 소리쉬기 < 0.024) return; // 1초에 약 40번이면 충분하다
  const t = 소리쉬기;
  소리쉬기 = 0;
  const 줄임 = 오디오.currentTime < 비킴끝 ? 비킴 * 소리설정.덕킹 : 0, 걸림 = 줄임 ? 0.035 : 0.35;
  천천히(길.음악.gain, 1 - 줄임, 걸림); 천천히(길.환경.gain, 1 - 줄임, 걸림); 천천히(길.효과.gain, 1 - 줄임 * 0.7, 걸림);
  // 차원 이동과 시간 왜곡 중에는 물속처럼 먹먹해진다
  천천히(길.물속.frequency, 상태 === "게임중" && 효과남은("차원 이동") ? 1100 : 상태 === "게임중" && 효과남은("시간 왜곡") ? 1900 : 20000, 0.25);
  엔진듣기(t);
  운석듣기();
  우주듣기(t);
  위험재기(t);
  음악듣기();
}

// ---------- 음량 조절 창과 버튼 소리 ----------
function 소리버튼그리기() {
  $("sound").textContent = 소리켜짐 ? "🔊" : "🔇";
  $("sound").setAttribute("aria-pressed", !소리켜짐);
}
function 음량창만들기() {
  const 창 = $("mixer");
  for (const [이름, 글] of [["전체", "전체"], ["음악", "배경음악"], ["효과", "효과음"], ["환경", "환경음"]]) {
    const 줄 = document.createElement("label");
    줄.innerHTML = `<span>${글}</span><input type="range" min="0" max="100" step="5"><output></output>`;
    const [, 막대, 숫자] = 줄.children;
    막대.value = 숫자.value = 음량[이름];
    막대.addEventListener("input", () => {
      음량[이름] = Number(막대.value);
      숫자.value = 막대.value;
      소리준비();
      음량맞추기();
      저장("volume", JSON.stringify(음량));
    });
    막대.addEventListener("change", () => { 효과음("딸깍"); 막대.blur(); });
    창.append(줄);
  }
  $("volume").addEventListener("click", () => {
    창.hidden = !창.hidden;
    $("volume").setAttribute("aria-expanded", !창.hidden);
    $("volume").blur();
  });
  $("sound").addEventListener("click", () => {
    소리켜짐 = !소리켜짐;
    저장("sound", 소리켜짐 ? "on" : "off");
    소리버튼그리기();
    음량맞추기();
    $("sound").blur();
  });
  // 모든 버튼에 같은 느낌의 소리를 붙인다
  document.addEventListener("pointerdown", 소리준비, true);
  document.addEventListener("keydown", 소리준비, true);
  document.addEventListener("click", (e) => { if (e.target.closest("button") && e.target.id !== "start" && e.target.id !== "boost") 효과음("딸깍"); });
  document.addEventListener("pointerover", (e) => { const b = e.target.closest?.("button"); if (b && e.pointerType === "mouse" && !b.contains(e.relatedTarget)) 효과음("올림"); });
}
