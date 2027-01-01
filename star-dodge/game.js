// =====================================================
//  별똥별 피하기 3D - 게임 규칙
//  숫자를 바꾸고 싶으면 settings.js
//  3D 그림을 바꾸고 싶으면 graphics.js
// =====================================================

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");

// 우주선이 움직일 수 있는 범위 (가운데에서 좌우 x, 위아래 y)
const 범위 = { x: 8, y: 4.8 };

// 우주선의 충돌 판정: 몸통 앞, 몸통 뒤, 양쪽 날개에 공을 하나씩 둔다 [x, y, z, 반지름]
const 충돌공들 = [[0, 0, -1, 0.35], [0, 0, 0.5, 0.55], [-1.2, 0, 0.8, 0.3], [1.2, 0, 0.8, 0.3]];

// ---------- 게임에서 기억할 것들 ----------
const 우주선 = { x: 0, y: 0, vx: 0, vy: 0, 기울기: 0, 들림: 0, 틀기: 0 };
let 물건들 = [];   // 날아오는 운석, 별, 방패, 포탈
let 잔상들 = [];   // 잔상 소행성이 지나간 자국
let 조각들 = [];   // 부딪혔을 때 튀는 조각
let 상태 = "대기"; // "대기", "게임중", "이동중"(포탈 안), "끝"
let 점수 = 0;
let 목숨 = 설정.목숨;
let 스테이지 = 1;
let 스테이지점수 = 0; // 이번 스테이지에서 얻은 점수
let 스테이지시간 = 0; // 이번 스테이지에서 버틴 시간
let 포탈대기 = 0;     // 포탈을 놓치면 이만큼 기다렸다 다시 나온다
let 이동시간 = 0;     // 포탈 안을 지나는 시간
let 성운남은시간 = 0;
let 성운농도 = 0;     // 0은 맑음, 1은 가득
let 무적시간 = 0;
let 방패있음 = false;
let 흔들림 = 0;
let 타이머 = { 운석: 0, 별: 0, 방패: 0, 점수: 0, 성운: 0 };
let 최고점수 = Number(읽기("best")) || 0;
let 소리켜짐 = 읽기("sound") !== "off";

// 브라우저에 저장하고 읽기 (막혀 있어도 게임은 계속된다)
function 읽기(이름) {
  try { return localStorage.getItem("star-dodge-3d-" + 이름); } catch { return null; }
}
function 저장(이름, 값) {
  try { localStorage.setItem("star-dodge-3d-" + 이름, 값); } catch { /* 저장이 안 되면 넘어간다 */ }
}

// ---------- 조작: 키보드, 마우스, 터치 ----------
const 방향키 = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1],
};
const 눌린키 = new Set();
let 목표 = null;       // 마우스나 손가락이 정한 자리 { x, y }
let 터치시작 = null;

window.addEventListener("keydown", (e) => {
  if (!방향키[e.code]) return;
  눌린키.add(e.code);
  목표 = null;
  e.preventDefault();
});
window.addEventListener("keyup", (e) => 눌린키.delete(e.code));
window.addEventListener("blur", () => 눌린키.clear());

const 가두기 = (값, 최대) => Math.max(-최대, Math.min(최대, 값));

canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse") return;
  canvas.setPointerCapture(e.pointerId);
  터치시작 = { id: e.pointerId, px: e.clientX, py: e.clientY, x: 우주선.x, y: 우주선.y };
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") {
    // 마우스: 가리키는 곳으로 간다. 화면 끝까지 가지 않아도 되게 1.5배
    const 칸 = canvas.getBoundingClientRect();
    목표 = {
      x: 가두기(((e.clientX - 칸.left) / 칸.width * 2 - 1) * 1.5 * 범위.x, 범위.x),
      y: 가두기(-((e.clientY - 칸.top) / 칸.height * 2 - 1) * 1.5 * 범위.y, 범위.y),
    };
  } else if (터치시작 && e.pointerId === 터치시작.id) {
    // 손가락: 민 만큼 움직인다. 손가락이 우주선을 가리지 않는다
    const 감도 = 22 / Math.min(canvas.clientWidth, canvas.clientHeight);
    목표 = {
      x: 가두기(터치시작.x + (e.clientX - 터치시작.px) * 감도, 범위.x),
      y: 가두기(터치시작.y - (e.clientY - 터치시작.py) * 감도, 범위.y),
    };
  }
});
for (const 이름 of ["pointerup", "pointercancel"]) canvas.addEventListener(이름, () => { 터치시작 = null; });

// ---------- 소리 ----------
let 오디오 = null;
function 소리(시작음, 끝음, 길이, 모양 = "sine", 크기값 = 0.12) {
  if (!소리켜짐 || !오디오) return;
  const 지금 = 오디오.currentTime;
  const 음 = 오디오.createOscillator();
  const 크기 = 오디오.createGain();
  음.type = 모양;
  음.frequency.setValueAtTime(시작음, 지금);
  음.frequency.exponentialRampToValueAtTime(끝음, 지금 + 길이);
  크기.gain.setValueAtTime(크기값, 지금);
  크기.gain.exponentialRampToValueAtTime(0.001, 지금 + 길이);
  음.connect(크기).connect(오디오.destination);
  음.start();
  음.stop(지금 + 길이);
}
function 소리버튼그리기() { $("sound").textContent = 소리켜짐 ? "🔊" : "🔇"; }
$("sound").addEventListener("click", () => {
  소리켜짐 = !소리켜짐;
  저장("sound", 소리켜짐 ? "on" : "off");
  소리버튼그리기();
  $("sound").blur();
});

// ---------- 시작과 끝 ----------
function 게임시작() {
  if (!오디오 && window.AudioContext) 오디오 = new AudioContext();
  if (오디오) 오디오.resume();
  조각들 = [];
  점수 = 0;
  목숨 = 설정.목숨;
  방패있음 = false;
  Object.assign(우주선, { x: 0, y: 0, vx: 0, vy: 0 });
  목표 = null;
  터치시작 = null;
  $("panel").hidden = true;
  스테이지시작(설정.시작스테이지);
}

function 스테이지시작(번호) {
  스테이지 = 번호;
  스테이지점수 = 0;
  스테이지시간 = 0;
  포탈대기 = 0;
  무적시간 = 1.5;
  성운남은시간 = 0;
  성운농도 = 0;
  물건들 = [];
  잔상들 = [];
  타이머 = { 운석: 0, 별: 0, 방패: 0, 점수: 0, 성운: 설정.성운간격 - 4 };
  상태 = "게임중";
  분위기바꾸기(스테이지);
  const 정보 = 스테이지들[스테이지 - 1];
  알리기(`스테이지 ${스테이지}<br><b>${정보.이름}</b><small>${정보.안내}</small>`);
  점수판그리기();
}

// 화면 가운데에 잠깐 글씨를 보여 준다
let 알림타이머 = 0;
function 알리기(글) {
  $("banner").innerHTML = 글;
  $("banner").classList.add("show");
  clearTimeout(알림타이머);
  알림타이머 = setTimeout(() => $("banner").classList.remove("show"), 2200);
}

function 점수얻기(얼마) {
  점수 += 얼마;
  스테이지점수 += 얼마;
  점수판그리기();
}

function 포탈들어가기() {
  상태 = "이동중";
  이동시간 = 1.5;
  목숨 = Math.min(설정.목숨, 목숨 + 1); // 포탈을 지나면 목숨 하나 회복
  물건들 = [];
  잔상들 = [];
  성운남은시간 = 0;
  점수판그리기();
  조각튀기기(우주선.x, 우주선.y, 0, 색.보라, 40);
  소리(200, 1600, 1.4, "triangle");
}

function 게임끝() {
  상태 = "끝";
  $("banner").classList.remove("show");
  const 신기록 = 점수 > 최고점수;
  if (신기록) {
    최고점수 = 점수;
    저장("best", 최고점수);
  }
  $("title").textContent = 신기록 ? "신기록!" : "게임 오버";
  $("message").textContent = `${점수}점, 스테이지 ${스테이지} "${스테이지들[스테이지 - 1].이름}"까지 갔어요.`;
  $("best").textContent = `최고 점수 ${최고점수}점`;
  $("start").textContent = "다시 하기";
  $("panel").hidden = false;
  $("start").focus();
}
$("start").addEventListener("click", 게임시작);

function 점수판그리기() {
  $("score").textContent = 점수;
  $("level").textContent = `${스테이지}. ${스테이지들[스테이지 - 1].이름}`;
  $("progress").style.width = Math.min(100, (스테이지점수 / 스테이지들[스테이지 - 1].목표) * 100) + "%";
  $("lives").textContent = "❤️".repeat(목숨);
}

// ---------- 날아오는 물건 만들기 ----------
// 시간이 지나고 스테이지가 오를수록 커지는 숫자
function 난이도() {
  return (스테이지 - 1) * 0.4 + 스테이지시간 / 설정.난이도시간;
}

const 사이값 = (작은, 큰) => 작은 + Math.random() * (큰 - 작은);
const 크기표 = {
  일반: [0.9, 2.6], 광물: [1, 2.2], 분열: [2.3, 2.9], 별똥별: [0.55, 0.7], 잔상: [1.5, 1.9],
  화염: [1.3, 1.9], 잔해: [1.6, 2.5], 별: [0.8, 0.8], 방패: [1, 1], 포탈: [3.6, 3.6], 불길: [0.8, 0.8],
};
const 좋은것 = new Set(["별", "방패", "포탈"]);

function 물건만들기(종류, 더바꿀것 = {}) {
  const 빠르기 = 설정.운석속도 * (1 + 난이도() * 0.08);
  const m = {
    종류,
    r: 사이값(...크기표[종류]),
    x: 0, y: 0, z: -시야거리,
    vx: 0, vy: 0,
    vz: 빠르기 * 사이값(0.75, 1.4), // 운석마다 빠르기가 다르다
    // 아무 방향이나 축으로 삼아 제각각 돈다
    축: new THREE.Vector3(사이값(-1, 1), 사이값(-1, 1), 사이값(-1, 1)).normalize(),
    각도: Math.random() * 6,
    회전: 사이값(0.4, 2.6) * (Math.random() < 0.5 ? -1 : 1),
    나이: 0,
    // 길쭉하거나 납작하게, 모델과 색도 다르게
    sx: 사이값(0.85, 1.15), sy: 사이값(0.8, 1.1), sz: 사이값(0.85, 1.15),
    모델: Math.floor(Math.random() * 3),
    색: 바위색들[Math.floor(Math.random() * 바위색들.length)],
  };
  if (종류 === "별" || 종류 === "방패") {
    m.vz = 50;
    m.축 = 위쪽;
    m.회전 = 2.5;
  }
  if (종류 === "포탈") { m.vz = 48; m.회전 = 0; }
  if (종류 === "분열") m.분열z = 사이값(-125, -85);
  if (종류 === "별똥별") m.vz *= 2;
  if (종류 === "화염") m.불길 = 0;
  if (종류 === "잔상") { m.vz = 빠르기 * 2; m.예고 = 설정.예고시간; m.자국 = 0; }

  // 우주선이 있는 깊이(z = 0)에 왔을 때 지나갈 자리를 정하고 그쪽으로 날아오게 한다
  let 도착x, 도착y;
  const 조준 = !좋은것.has(종류) && Math.random() < 설정.조준확률;
  if (조준) {
    도착x = 우주선.x + 사이값(-1.5, 1.5);
    도착y = 우주선.y + 사이값(-1.5, 1.5);
  } else {
    const 안쪽 = 종류 === "포탈" ? 0.5 : 좋은것.has(종류) ? 0.85 : 1.15;
    도착x = 사이값(-1, 1) * 범위.x * 안쪽;
    도착y = 사이값(-1, 1) * 범위.y * 안쪽;
  }
  const 걸릴시간 = 시야거리 / m.vz;
  m.x = 도착x * (좋은것.has(종류) ? 1 : 1.5) + (좋은것.has(종류) ? 0 : 사이값(-12, 12));
  m.y = 도착y * (좋은것.has(종류) ? 1 : 1.5) + (좋은것.has(종류) ? 0 : 사이값(-8, 8));
  m.vx = (도착x - m.x) / 걸릴시간;
  m.vy = (도착y - m.y) / 걸릴시간;
  if (종류 === "잔해") {
    // 잔해는 옆으로 떠다니다가 길 끝에서 튕긴다
    m.x = 도착x; m.y = 도착y;
    m.vx = 사이값(4, 8) * (Math.random() < 0.5 ? -1 : 1);
    m.vy = 사이값(-3, 3);
    m.vz = 빠르기 * 사이값(0.7, 0.95);
  }
  물건들.push(Object.assign(m, 더바꿀것));
}
const 바위색들 = ["#a58a78", "#8f8378", "#b08062", "#7f7c84", "#9a7464"].map(색깔);

// 스테이지 목록의 숫자를 보고 어떤 운석을 보낼지 뽑는다
function 운석뽑기() {
  const 후보 = Object.entries(스테이지들[스테이지 - 1].운석)
    .filter(([종류]) => !(종류 === "분열" && 스테이지 === 1 && 스테이지점수 < 설정.분열시작점수));
  let 뽑기 = Math.random() * 후보.reduce((합, [, 비율]) => 합 + 비율, 0);
  for (const [종류, 비율] of 후보) {
    뽑기 -= 비율;
    if (뽑기 < 0) return 종류;
  }
  return "일반";
}

// 운석마다 다른 특별한 행동
function 특별행동(m, dt) {
  if (m.종류 === "분열" && m.z > m.분열z) {
    m.사라짐 = true;
    조각튀기기(m.x, m.y, m.z, 색.불, 16, 2);
    소리(300, 120, 0.15, "square", 0.05);
    const 첫방향 = Math.random() * 6;
    for (let i = 0; i < 설정.분열개수; i++) {
      // 사방으로 퍼지면서 계속 다가온다
      const 방향 = 첫방향 + (i / 설정.분열개수) * Math.PI * 2;
      const c = Math.cos(방향), s = Math.sin(방향);
      물건만들기("일반", {
        r: 사이값(0.7, 1), x: m.x + c * 1.2, y: m.y + s * 1.2, z: m.z,
        vx: m.vx + c * 사이값(2, 5), vy: m.vy + s * 사이값(1.5, 3.5), vz: m.vz * 사이값(0.95, 1.1),
      });
    }
  }
  if (m.종류 === "화염") {
    m.불길 -= dt;
    if (m.불길 <= 0) {
      m.불길 = 0.06;
      // 불길은 운석보다 느려서 뒤로 길게 남는다
      const 수명 = 사이값(0.7, 1);
      물건만들기("불길", { x: m.x, y: m.y, z: m.z - m.r, vx: m.vx * 0.6, vy: m.vy * 0.6, vz: m.vz * 0.6, 수명, 처음수명: 수명 });
    }
  }
  if (m.종류 === "불길") {
    m.수명 -= dt;
    if (m.수명 <= 0) m.사라짐 = true;
  }
  if (m.종류 === "잔해") {
    if (Math.abs(m.x) > 범위.x && m.x * m.vx > 0) m.vx *= -1;
    if (Math.abs(m.y) > 범위.y && m.y * m.vy > 0) m.vy *= -1;
  }
  if (m.종류 === "잔상") {
    m.자국 -= dt;
    if (m.자국 <= 0) {
      m.자국 = 0.035;
      잔상들.push({ x: m.x, y: m.y, z: m.z, r: m.r, 축: m.축, 각도: m.각도, 수명: 0.45, 처음수명: 0.45 });
    }
  }
}

function 조각튀기기(x, y, z, 조각색, 개수, 세기 = 1) {
  for (let i = 0; i < 개수; i++) {
    const 방향 = new THREE.Vector3(사이값(-1, 1), 사이값(-1, 1), 사이값(-1, 1)).normalize().multiplyScalar(사이값(3, 13) * 세기);
    조각들.push({ x, y, z, vx: 방향.x, vy: 방향.y, vz: 방향.z + 8, 크기: 사이값(0.15, 0.5) * 세기, 색: 조각색, 수명: 사이값(0.4, 0.9) });
  }
}

// ---------- 3D 충돌 판정 ----------
// 빠른 운석이 한 순간에 우주선을 뛰어넘지 않도록,
// "점"이 아니라 이번에 지나온 "선"이 우주선에 얼마나 가까웠는지 잰다
const 공자리 = 충돌공들.map(() => new THREE.Vector3());
const 우주선회전 = new THREE.Quaternion(), 우주선각 = new THREE.Euler();

function 충돌공옮기기() {
  우주선회전.setFromEuler(우주선각.set(우주선.들림, 우주선.틀기, 우주선.기울기));
  충돌공들.forEach(([x, y, z], i) => {
    공자리[i].set(x, y, z).applyQuaternion(우주선회전);
    공자리[i].x += 우주선.x;
    공자리[i].y += 우주선.y;
  });
}

// 선(ax,ay,az → m의 지금 자리)과 점 p 사이의 가장 짧은 거리
function 선과의거리(ax, ay, az, m, p) {
  const dx = m.x - ax, dy = m.y - ay, dz = m.z - az;
  const 길이 = dx * dx + dy * dy + dz * dz;
  let t = 길이 > 0 ? ((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / 길이 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + dx * t - p.x, ay + dy * t - p.y, az + dz * t - p.z);
}

function 닿았나(ax, ay, az, m) {
  if (m.z < -12 || az > 12) return false; // 멀리 있으면 계산하지 않는다
  // 별과 방패와 포탈은 넉넉하게 먹는다
  if (좋은것.has(m.종류)) return 선과의거리(ax, ay, az, m, 공자리[1]) < m.r + (m.종류 === "포탈" ? 0.6 : 1.5);
  // 운석 모델은 울퉁불퉁해서 반지름을 조금 줄여 판정한다
  for (let i = 0; i < 공자리.length; i++) {
    if (선과의거리(ax, ay, az, m, 공자리[i]) < m.r * 0.88 + 충돌공들[i][3]) return true;
  }
  return false;
}

// ---------- 매 순간 움직이기 (dt = 지난 시간, 초) ----------
function 우주선움직이기(dt) {
  let 가려는x = 0, 가려는y = 0;
  const 최고 = 설정.우주선속도;
  if (상태 === "게임중" || 상태 === "이동중") {
    for (const 키 of 눌린키) { 가려는x += 방향키[키][0]; 가려는y += 방향키[키][1]; }
    가려는x = 가두기(가려는x, 1) * 최고;
    가려는y = 가두기(가려는y, 1) * 최고;
    if (목표) {
      // 목표에 가까워질수록 천천히
      가려는x = 가두기((목표.x - 우주선.x) * 9, 최고 * 1.6);
      가려는y = 가두기((목표.y - 우주선.y) * 9, 최고 * 1.6);
    }
  }
  const 반응 = 1 - Math.exp(-11 * dt);
  우주선.vx += (가려는x - 우주선.vx) * 반응;
  우주선.vy += (가려는y - 우주선.vy) * 반응;
  const 전x = 우주선.x, 전y = 우주선.y;
  우주선.x = 가두기(우주선.x + 우주선.vx * dt, 범위.x);
  우주선.y = 가두기(우주선.y + 우주선.vy * dt, 범위.y);
  // 끝에 닿으면 더 기울지 않게 실제로 움직인 빠르기를 쓴다
  if (dt > 0) { 우주선.vx = (우주선.x - 전x) / dt; 우주선.vy = (우주선.y - 전y) / dt; }

  // 움직이는 쪽으로 자연스럽게 기울인다
  const 기울임 = 1 - Math.exp(-8 * dt);
  우주선.기울기 += (가두기(-우주선.vx * 0.045, 0.85) - 우주선.기울기) * 기울임;
  우주선.틀기 += (가두기(-우주선.vx * 0.014, 0.3) - 우주선.틀기) * 기울임;
  우주선.들림 += (가두기(우주선.vy * 0.025, 0.4) - 우주선.들림) * 기울임;
}

function 움직이기(dt) {
  우주선움직이기(dt);
  for (const p of 조각들) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.수명 -= dt; }
  조각들 = 조각들.filter((p) => p.수명 > 0);
  for (const g of 잔상들) g.수명 -= dt;
  잔상들 = 잔상들.filter((g) => g.수명 > 0);
  흔들림 = Math.max(0, 흔들림 - dt);
  const 성운방향 = 성운남은시간 > 0 ? 1 : -1;
  성운농도 = Math.max(0, Math.min(1, 성운농도 + 성운방향 * dt * 0.8));

  if (상태 === "이동중") {
    이동시간 -= dt;
    if (이동시간 <= 0) 스테이지시작(스테이지 + 1);
    return;
  }
  if (상태 !== "게임중") return;

  스테이지시간 += dt;
  무적시간 = Math.max(0, 무적시간 - dt);

  // 버틴 만큼 점수 얻기
  타이머.점수 += dt;
  if (타이머.점수 > 1) { 타이머.점수 -= 1; 점수얻기(설정.초당점수); }

  // 목표 점수를 넘으면 포탈이 나온다. 놓치면 잠시 뒤 또 나온다
  포탈대기 -= dt;
  const 포탈있음 = 물건들.some((m) => m.종류 === "포탈");
  if (포탈있음) 포탈대기 = 3;
  else if (스테이지점수 >= 스테이지들[스테이지 - 1].목표 && 포탈대기 <= 0) {
    물건만들기("포탈");
    알리기("포탈이 열렸어요!<small>포탈로 들어가면 다음 스테이지</small>");
    소리(500, 1000, 0.4, "triangle");
  }

  // 2스테이지에서는 가끔 성운이 몰려온다
  if (스테이지 === 2) {
    타이머.성운 += dt;
    if (타이머.성운 > 설정.성운간격 && 성운남은시간 <= 0) {
      타이머.성운 = 0;
      if (Math.random() < 설정.성운확률) 성운남은시간 = 설정.성운시간;
    }
  }
  성운남은시간 = Math.max(0, 성운남은시간 - dt);

  // 시간이 되면 새 물건 만들기. 어려워질수록 운석이 더 자주 나온다
  타이머.운석 += dt;
  타이머.별 += dt;
  타이머.방패 += dt;
  if (타이머.운석 > Math.max(0.16, 설정.운석간격 * Math.pow(0.9, 난이도()))) { 타이머.운석 = 0; 물건만들기(운석뽑기()); }
  if (타이머.별 > 설정.별간격) { 타이머.별 = 0; 물건만들기("별"); }
  if (타이머.방패 > 설정.방패간격) { 타이머.방패 = 0; 물건만들기("방패"); }

  // 물건이 다가오고, 우주선에 닿았는지 확인하기
  충돌공옮기기();
  for (const m of 물건들) {
    m.나이 += dt;
    if (m.예고 > 0) { m.예고 -= dt; continue; } // 길을 예고하는 동안은 기다린다
    const ax = m.x, ay = m.y, az = m.z;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.z += m.vz * dt;
    m.각도 += m.회전 * dt;
    특별행동(m, dt);
    if (m.사라짐) continue;
    if (닿았나(ax, ay, az, m)) 부딪힘(m);
    else if (az < 0 && m.z >= 0 && !좋은것.has(m.종류) && m.종류 !== "불길") 스쳐감(m);
    if (상태 !== "게임중") return;
  }
  물건들 = 물건들.filter((m) => !m.사라짐 && m.z < 14);
}

// 아슬아슬하게 피하면 "휙" 소리와 함께 살짝 흔들린다
function 스쳐감(m) {
  if (Math.hypot(m.x - 우주선.x, m.y - 우주선.y) > m.r + 2.6) return;
  흔들림 = Math.max(흔들림, 0.12);
  소리(260, 70, 0.22, "triangle", 0.09);
}

function 부딪힘(m) {
  if (m.종류 === "별") {
    m.사라짐 = true;
    점수얻기(설정.별점수);
    조각튀기기(m.x, m.y, m.z, 색.노랑, 10, 0.7);
    소리(700, 1300, 0.12);
  } else if (m.종류 === "포탈") {
    포탈들어가기();
    return;
  } else if (m.종류 === "방패") {
    m.사라짐 = true;
    방패있음 = true;
    소리(400, 900, 0.3);
  } else if (무적시간 === 0) {
    m.사라짐 = true;
    무적시간 = 1.5;
    흔들림 = 0.5;
    조각튀기기(우주선.x, 우주선.y, -1, 색.불, 30);
    소리(220, 50, 0.35, "sawtooth");
    if (방패있음) 방패있음 = false;
    else 목숨 -= 1;
  }
  점수판그리기();
  if (목숨 <= 0) 게임끝();
}

// ---------- 그리기 (진짜 그림은 graphics.js가 그린다) ----------
function 그리기(dt) {
  장면그리기({
    우주선, 물건들, 잔상들, 조각들, 상태, 무적시간, 방패있음, 흔들림, 성운농도,
    전진속도: 설정.운석속도 * (1 + 난이도() * 0.08),
  }, dt);
}

// ---------- 1초에 약 60번 반복 ----------
let 이전시각 = 0;
function 반복(시각) {
  const 걸린시간 = (시각 - 이전시각) / 1000;
  이전시각 = 시각;
  // 다른 탭에 다녀와도 한꺼번에 움직이지 않게 최대 0.05초로 제한
  const dt = Math.max(0, Math.min(걸린시간, 0.05));
  움직이기(dt);
  그리기(dt);
  화질조절(걸린시간);
  requestAnimationFrame(반복);
}

화면맞추기();
분위기바꾸기(1);
점수판그리기();
소리버튼그리기();
if (최고점수 > 0) $("best").textContent = `최고 점수 ${최고점수}점`;
그리기(0);
$("start").disabled = false;
$("start").textContent = "시작하기";
requestAnimationFrame(반복);
