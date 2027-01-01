// =====================================================
//  별똥별 피하기 3D - 게임 규칙
//  숫자를 바꾸고 싶으면 settings.js
//  3D 그림을 바꾸고 싶으면 graphics.js
// =====================================================

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");

// 우주선의 충돌 판정: 몸통 앞, 몸통 뒤, 양쪽 날개에 공을 하나씩 둔다 [x, y, z, 반지름]
const 충돌공들 = [[0, 0, -1, 0.35], [0, 0, 0.5, 0.55], [-1.2, 0, 0.8, 0.3], [1.2, 0, 0.8, 0.3]];

// ---------- 게임에서 기억할 것들 ----------
const 우주선 = 새우주선();
function 새우주선() {
  return {
    x: 0, y: 0, z: 0,            // 우주에서의 위치
    vx: 0, vy: 0, vz: 0,         // 실제로 움직이는 방향과 빠르기
    방위: 0, 고도: 0,            // 기체가 보는 방향 (좌우 각도, 위아래 각도)
    방위속도: 0, 고도속도: 0,    // 방향이 바뀌는 빠르기
    옆: 0, 위: 0,                // 부드럽게 만든 조종 입력 (-1 ~ 1)
    빠르기: 설정.우주선속도,
    기울기: 0, 들림: 0, 틀기: 0, // 보이는 기체 각도
  };
}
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
const 부스트키 = new Set(["Space", "ShiftLeft", "ShiftRight"]);
const 눌린키 = new Set();
const 조이 = { x: 0, y: 0 };  // 마우스나 손가락이 정한 방향 (-1 ~ 1)
let 터치시작 = null;
let 부스트누름 = false;       // 마우스나 화면 버튼으로 누른 부스트

window.addEventListener("keydown", (e) => {
  if (!방향키[e.code] && !부스트키.has(e.code)) return;
  if (상태 !== "게임중" && 상태 !== "이동중") return; // 시작 버튼은 평소처럼 눌리게
  눌린키.add(e.code);
  if (방향키[e.code]) 조이.x = 조이.y = 0;
  e.preventDefault();
});
window.addEventListener("keyup", (e) => 눌린키.delete(e.code));
function 손떼기() {
  눌린키.clear();
  조이.x = 조이.y = 0;
  터치시작 = null;
  부스트누름 = false;
}
window.addEventListener("blur", 손떼기);

const 가두기 = (값, 최대) => Math.max(-최대, Math.min(최대, 값));
// 가운데 근처는 무시하고, 멀어질수록 점점 세게
const 조이세기 = (값) => Math.sign(값) * Math.pow(Math.min(1, Math.max(0, Math.abs(값) - 0.07) / 0.6), 1.3);

canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse") {
    if (e.button === 0) 부스트누름 = true;
    return;
  }
  if (터치시작) return;
  canvas.setPointerCapture(e.pointerId);
  터치시작 = { id: e.pointerId, px: e.clientX, py: e.clientY };
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") {
    // 마우스: 화면 가운데에서 멀수록 그쪽으로 크게 튼다
    const 칸 = canvas.getBoundingClientRect();
    const 반 = Math.min(칸.width, 칸.height) / 2;
    조이.x = 조이세기((e.clientX - 칸.left - 칸.width / 2) / 반 * 0.8);
    조이.y = 조이세기(-(e.clientY - 칸.top - 칸.height / 2) / 반 * 0.8);
  } else if (터치시작 && e.pointerId === 터치시작.id) {
    // 손가락: 처음 누른 곳이 조종간의 가운데가 된다
    조이.x = 조이세기((e.clientX - 터치시작.px) / 95);
    조이.y = 조이세기(-(e.clientY - 터치시작.py) / 95);
  }
});
canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") 조이.x = 조이.y = 0; });
for (const 이름 of ["pointerup", "pointercancel"]) {
  window.addEventListener(이름, (e) => {
    if (e.pointerType === "mouse") 부스트누름 = false;
    else if (터치시작 && e.pointerId === 터치시작.id) {
      터치시작 = null;
      조이.x = 조이.y = 0;
    }
  });
}
// 휴대폰용 부스트 버튼
$("boost").addEventListener("pointerdown", (e) => { 부스트누름 = true; e.preventDefault(); });
for (const 이름 of ["pointerup", "pointercancel", "pointerleave"]) $("boost").addEventListener(이름, () => { 부스트누름 = false; });
$("boost").addEventListener("contextmenu", (e) => e.preventDefault());

// 지금 조종을 어떻게 하고 있는지 하나로 모은다
function 입력읽기() {
  let x = 0, y = 0, 부스트 = 부스트누름;
  for (const 키 of 눌린키) {
    if (부스트키.has(키)) { 부스트 = true; continue; }
    x += 방향키[키][0];
    y += 방향키[키][1];
  }
  if (!x && !y) { x = 조이.x; y = 조이.y; }
  return { x: 가두기(x, 1), y: 가두기(y, 1), 부스트 };
}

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
  Object.assign(우주선, 새우주선(), { vz: -설정.우주선속도 });
  손떼기();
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
  떠돌이채우기();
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
  조각튀기기(우주선.x, 우주선.y, 우주선.z, 색.보라, 40);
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
  일반: [1, 2.8], 광물: [1.1, 2.4], 분열: [2.5, 3.2], 별똥별: [0.6, 0.8], 잔상: [1.6, 2.1],
  화염: [1.4, 2.1], 잔해: [1.8, 2.8], 별: [1.1, 1.1], 방패: [1.3, 1.3], 포탈: [6, 6], 불길: [0.9, 0.9],
  큰바위: [4, 11], 큰잔해: [5, 11],
};
const 좋은것 = new Set(["별", "방패", "포탈"]);

// 우주선이 나아가는 방향을 기준으로 한 앞, 오른쪽, 위쪽
const 앞 = new THREE.Vector3(), 오른쪽 = new THREE.Vector3(), 윗쪽 = new THREE.Vector3();
function 진행방향구하기() {
  const c = Math.cos(우주선.고도);
  앞.set(-Math.sin(우주선.방위) * c, Math.sin(우주선.고도), -Math.cos(우주선.방위) * c);
  // 보는 방향과 실제로 미끄러지는 방향을 섞는다
  임시벡터.set(우주선.vx, 우주선.vy, 우주선.vz);
  if (임시벡터.lengthSq() > 1) 앞.lerp(임시벡터.normalize(), 0.4).normalize();
  오른쪽.set(-앞.z, 0, 앞.x).normalize();
  윗쪽.copy(오른쪽).cross(앞);
}
const 임시벡터 = new THREE.Vector3();
// 우주선 앞쪽으로 얼마, 옆으로 얼마, 위로 얼마 떨어진 자리
const 앞자리 = (거리, 옆, 위) => new THREE.Vector3(우주선.x, 우주선.y, 우주선.z)
  .addScaledVector(앞, 거리).addScaledVector(오른쪽, 옆).addScaledVector(윗쪽, 위);

function 물건만들기(종류, 더바꿀것 = {}) {
  진행방향구하기();
  const m = {
    종류,
    r: 사이값(...크기표[종류]),
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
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
  if (좋은것.has(종류)) {
    // 별, 방패, 포탈은 제자리에 떠 있다. 우주선이 찾아가서 먹는다
    const 자리 = 종류 === "포탈" ? 앞자리(190, 사이값(-25, 25), 사이값(-15, 15)) : 앞자리(190, 사이값(-26, 26), 사이값(-16, 16));
    m.x = 자리.x; m.y = 자리.y; m.z = 자리.z;
    m.축 = 위쪽;
    m.회전 = 2.5;
    if (종류 === "포탈") m.향함 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), 앞);
  } else if (더바꿀것.x === undefined) {
    날아오게하기(m);
  }
  물건들.push(Object.assign(m, 더바꿀것));
}

// 운석을 먼 앞쪽에 놓고, 우주선이 지나갈 자리로 날아오게 한다
function 날아오게하기(m) {
  const 배수 = { 별똥별: 4, 잔상: 6, 잔해: 0.8 }[m.종류] || 1;
  // 운석마다 빠르기가 다르다
  const 빠르기 = 설정.운석속도 * (1 + 난이도() * 0.08) * 사이값(0.6, 1.5) * 배수;
  const 우주선빠르기 = Math.hypot(우주선.vx, 우주선.vy, 우주선.vz);
  const 예고 = m.종류 === "잔상" ? 설정.예고시간 : 0;
  const 시작 = 앞자리(시야거리, 사이값(-65, 65), 사이값(-45, 45));
  const 걸릴시간 = (시야거리 - 우주선빠르기 * 예고) / (우주선빠르기 + 빠르기);
  // 그때 우주선이 있을 자리. 조준한 운석은 바로 그곳으로, 아니면 그 주변으로 간다
  const 조준 = Math.random() < (m.종류 === "잔상" ? 0.7 : 설정.조준확률);
  const 표적 = 앞자리(0, 조준 ? 사이값(-3, 3) : 사이값(-42, 42), 조준 ? 사이값(-3, 3) : 사이값(-28, 28));
  표적.x += 우주선.vx * (걸릴시간 + 예고);
  표적.y += 우주선.vy * (걸릴시간 + 예고);
  표적.z += 우주선.vz * (걸릴시간 + 예고);
  m.x = 시작.x; m.y = 시작.y; m.z = 시작.z;
  m.vx = (표적.x - 시작.x) / 걸릴시간;
  m.vy = (표적.y - 시작.y) / 걸릴시간;
  m.vz = (표적.z - 시작.z) / 걸릴시간;
  if (m.종류 === "분열") m.분열거리 = 사이값(95, 130);
  if (m.종류 === "화염") m.불길 = 0;
  if (m.종류 === "잔상") { m.예고 = 예고; m.자국 = 0; m.표적 = 표적; }
  if (m.종류 === "잔해") {
    // 잔해는 이리저리 흔들리며 온다
    const 방향 = Math.random() * 6;
    m.흔들방향 = new THREE.Vector3().addScaledVector(오른쪽, Math.cos(방향)).addScaledVector(윗쪽, Math.sin(방향)).multiplyScalar(사이값(7, 14));
  }
}

// 커다란 바위와 잔해는 우주에 떠 있다. 멀어지면 앞쪽에 다시 놓아서 우주가 끝없이 이어진다
function 떠돌이채우기() {
  for (const [종류, 개수] of Object.entries(스테이지들[스테이지 - 1].떠돌이)) {
    for (let i = 0; i < 개수; i++) {
      물건만들기(종류, { x: 0, 떠돌이: true });
      const m = 물건들[물건들.length - 1];
      // 처음에는 사방에, 너무 가깝지 않게
      임시벡터.set(사이값(-1, 1), 사이값(-0.7, 0.7), 사이값(-1, 1)).normalize().multiplyScalar(사이값(110, 시야거리));
      떠돌이놓기(m, 우주선.x + 임시벡터.x, 우주선.y + 임시벡터.y, 우주선.z + 임시벡터.z);
    }
  }
}
function 떠돌이놓기(m, x, y, z) {
  Object.assign(m, { x, y, z, r: 사이값(...크기표[m.종류]), 회전: 사이값(-0.4, 0.4), 사라짐: false });
  m.vx = 사이값(-2, 2); m.vy = 사이값(-2, 2); m.vz = 사이값(-2, 2);
}
function 떠돌이다시놓기(m) {
  진행방향구하기();
  const 벌어짐 = Math.random() * 0.95, 둘레 = Math.random() * Math.PI * 2;
  const 옆 = Math.sin(벌어짐) * (시야거리 + 15);
  const p = 앞자리(Math.cos(벌어짐) * (시야거리 + 15), Math.cos(둘레) * 옆, Math.sin(둘레) * 옆 * 0.8);
  떠돌이놓기(m, p.x, p.y, p.z);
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
function 특별행동(m, dt, 거리) {
  if (m.종류 === "분열" && 거리 < m.분열거리) {
    m.사라짐 = true;
    조각튀기기(m.x, m.y, m.z, 색.불, 16, 2);
    소리(300, 120, 0.15, "square", 0.05);
    진행방향구하기();
    const 첫방향 = Math.random() * 6;
    for (let i = 0; i < 설정.분열개수; i++) {
      // 사방으로 퍼지면서 계속 다가온다
      const 방향 = 첫방향 + (i / 설정.분열개수) * Math.PI * 2;
      const 퍼짐 = new THREE.Vector3().addScaledVector(오른쪽, Math.cos(방향)).addScaledVector(윗쪽, Math.sin(방향));
      const 세기 = 사이값(2, 7);
      물건만들기("일반", {
        r: 사이값(0.8, 1.2), x: m.x + 퍼짐.x * 1.5, y: m.y + 퍼짐.y * 1.5, z: m.z + 퍼짐.z * 1.5,
        vx: m.vx + 퍼짐.x * 세기, vy: m.vy + 퍼짐.y * 세기, vz: m.vz + 퍼짐.z * 세기,
      });
    }
  }
  if (m.종류 === "화염") {
    m.불길 -= dt;
    if (m.불길 <= 0) {
      m.불길 = 0.09;
      // 불길은 거의 제자리에 남아서 운석 뒤로 길게 이어진다
      const 수명 = 사이값(1.2, 1.7);
      물건만들기("불길", { x: m.x, y: m.y, z: m.z, vx: m.vx * 0.2, vy: m.vy * 0.2, vz: m.vz * 0.2, 수명, 처음수명: 수명 });
    }
  }
  if (m.종류 === "불길") {
    m.수명 -= dt;
    if (m.수명 <= 0) m.사라짐 = true;
  }
  if (m.종류 === "잔해") {
    const 흔들 = Math.cos(m.나이 * 1.8) * dt;
    m.x += m.흔들방향.x * 흔들; m.y += m.흔들방향.y * 흔들; m.z += m.흔들방향.z * 흔들;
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
    // 우주선 빠르기를 조금 나눠 줘서 눈앞에서 터지는 모습이 보이게 한다
    조각들.push({ x, y, z, vx: 방향.x + 우주선.vx * 0.7, vy: 방향.y + 우주선.vy * 0.7, vz: 방향.z + 우주선.vz * 0.7, 크기: 사이값(0.15, 0.5) * 세기, 색: 조각색, 수명: 사이값(0.4, 0.9) });
  }
}

// ---------- 3D 충돌 판정 ----------
// 빠른 운석이 한 순간에 우주선을 뛰어넘지 않도록,
// "점"이 아니라 이번에 지나온 "선"이 우주선에 얼마나 가까웠는지 잰다
const 공자리 = 충돌공들.map(() => new THREE.Vector3());
const 기체회전 = new THREE.Quaternion(); // 기체가 보는 방향 + 기울기

function 충돌공옮기기() {
  기체회전구하기(우주선, 기체회전);
  충돌공들.forEach(([x, y, z], i) => 공자리[i].set(x, y, z).applyQuaternion(기체회전));
}

// 선 a→b와 점 p 사이의 가장 짧은 거리
function 선과의거리(ax, ay, az, bx, by, bz, p) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const 길이 = dx * dx + dy * dy + dz * dz;
  let t = 길이 > 0 ? ((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / 길이 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + dx * t - p.x, ay + dy * t - p.y, az + dz * t - p.z);
}

// a = 우주선에서 본 운석의 아까 자리, b = 지금 자리
function 닿았나(m, ax, ay, az, bx, by, bz, 거리) {
  if (거리 > m.r + 16) return false; // 멀리 있으면 계산하지 않는다
  // 별과 방패와 포탈은 넉넉하게 먹는다
  if (좋은것.has(m.종류)) return 선과의거리(ax, ay, az, bx, by, bz, 공자리[1]) < m.r + (m.종류 === "포탈" ? 0 : 2);
  // 모델이 울퉁불퉁해서 반지름을 조금 줄여 판정한다
  const 줄임 = m.종류 === "큰잔해" ? 0.65 : 0.88;
  for (let i = 0; i < 공자리.length; i++) {
    if (선과의거리(ax, ay, az, bx, by, bz, 공자리[i]) < m.r * 줄임 + 충돌공들[i][3]) return true;
  }
  return false;
}

// ---------- 매 순간 움직이기 (dt = 지난 시간, 초) ----------
// 값을 목표로 부드럽게 옮긴다 (보간). 빠르기가 클수록 금방 따라간다.
// 프레임이 60이든 240이든 똑같이 움직인다
const 부드럽게 = (지금, 목표값, 빠르기, dt) => 지금 + (목표값 - 지금) * (1 - Math.exp(-빠르기 * dt));

// 비행: 조종 입력 → 방향이 돌아감 → 그 방향으로 속도가 따라감(관성) → 위치가 바뀜
function 비행(s, 입력, dt) {
  // 1. 조종 입력을 부드럽게. 손을 떼면 조금 더 빨리 멈춰서 조종하기 쉽게
  s.옆 = 부드럽게(s.옆, 입력.x, 입력.x ? 설정.조종반응 : 설정.조종반응 * 1.3, dt);
  s.위 = 부드럽게(s.위, 입력.y, 입력.y ? 설정.조종반응 : 설정.조종반응 * 1.3, dt);

  // 2. 방향 돌리기. 수직에 가까워지면 천천히 막아서 뒤집히지 않게 한다
  s.방위속도 = 부드럽게(s.방위속도, -s.옆 * 설정.선회속도, 12, dt);
  const 남은각 = Math.max(0, 1.2 - s.고도 * Math.sign(s.위));
  s.고도속도 = 부드럽게(s.고도속도, s.위 * 설정.상하속도 * Math.min(1, 남은각 * 2.5), 12, dt);
  s.방위 += s.방위속도 * dt;
  s.고도 = 가두기(s.고도 + s.고도속도 * dt, 1.2);

  // 3. 가속과 감속
  const 부스트 = 입력.부스트;
  s.빠르기 = 부드럽게(s.빠르기, 부스트 ? 설정.부스트속도 : 설정.우주선속도, 부스트 ? 2.6 : 1.8, dt);

  // 4. 가고 싶은 속도 = 앞으로 + 옆으로 살짝 밀기(누르자마자 반응하는 느낌)
  const sy = Math.sin(s.방위), cy = Math.cos(s.방위), sp = Math.sin(s.고도), cp = Math.cos(s.고도);
  const 옆밀기 = s.옆 * 13, 위밀기 = s.위 * 11;
  const tx = -sy * cp * s.빠르기 + cy * 옆밀기 + sy * sp * 위밀기;
  const ty = sp * s.빠르기 + cp * 위밀기;
  const tz = -cy * cp * s.빠르기 - sy * 옆밀기 + cy * sp * 위밀기;
  // 5. 관성: 실제 속도는 조금 늦게 따라온다
  s.vx = 부드럽게(s.vx, tx, 설정.관성, dt);
  s.vy = 부드럽게(s.vy, ty, 설정.관성, dt);
  s.vz = 부드럽게(s.vz, tz, 설정.관성, dt);
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;

  // 6. 보이는 기체 각도: 도는 쪽으로 눕고(Banking), 오르내릴 때 코를 든다(Pitch)
  s.기울기 = 부드럽게(s.기울기, -s.옆 * 0.95, 6.5, dt);
  s.틀기 = 부드럽게(s.틀기, -s.옆 * 0.22, 6, dt);
  s.들림 = 부드럽게(s.들림, s.위 * 0.38, 6, dt);
}

// 아주 멀리 가면 숫자가 커져 계산이 흐려진다. 가끔 모두를 통째로 원점 근처로 옮긴다
function 원점으로옮기기() {
  if (Math.abs(우주선.x) + Math.abs(우주선.y) + Math.abs(우주선.z) < 3000) return;
  const { x, y, z } = 우주선;
  for (const 것 of [...물건들, ...잔상들, ...조각들, ...물건들.filter((m) => m.표적).map((m) => m.표적), 우주선]) {
    것.x -= x; 것.y -= y; 것.z -= z;
  }
  온거리.x += x; 온거리.y += y; 온거리.z += z;
}

function 움직이기(dt) {
  const 전 = { x: 우주선.x, y: 우주선.y, z: 우주선.z };
  const 조종중 = 상태 === "게임중" || 상태 === "이동중";
  비행(우주선, 조종중 ? 입력읽기() : { x: 0, y: 0, 부스트: false }, dt);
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
  if (타이머.운석 > Math.max(0.12, 설정.운석간격 * Math.pow(0.91, 난이도()))) { 타이머.운석 = 0; 물건만들기(운석뽑기()); }
  if (타이머.별 > 설정.별간격) { 타이머.별 = 0; 물건만들기("별"); }
  if (타이머.방패 > 설정.방패간격) { 타이머.방패 = 0; 물건만들기("방패"); }

  // 물건이 다가오고, 우주선에 닿았는지 확인하기
  충돌공옮기기();
  진행방향구하기();
  const 보는쪽 = 앞.clone();
  for (const m of 물건들) {
    m.나이 += dt;
    if (m.예고 > 0) { m.예고 -= dt; continue; } // 길을 예고하는 동안은 기다린다
    // 우주선에서 본 자리로 계산한다 (우주선도 운석도 움직이므로)
    const ax = m.x - 전.x, ay = m.y - 전.y, az = m.z - 전.z;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.z += m.vz * dt;
    m.각도 += m.회전 * dt;
    let bx = m.x - 우주선.x, by = m.y - 우주선.y, bz = m.z - 우주선.z;
    const 거리 = Math.hypot(bx, by, bz);
    특별행동(m, dt, 거리);
    if (m.사라짐) continue;
    const 앞뒤 = bx * 보는쪽.x + by * 보는쪽.y + bz * 보는쪽.z; // +면 앞, -면 뒤
    if (닿았나(m, ax, ay, az, bx, by, bz, 거리)) 부딪힘(m);
    else if (앞뒤 < 0 && ax * 보는쪽.x + ay * 보는쪽.y + az * 보는쪽.z >= 0) 스쳐감(m, 거리);
    if (상태 !== "게임중") return;
    // 너무 멀어지거나 뒤로 지나간 것은 치운다
    if (거리 > 시야거리 + 90 || (앞뒤 < 0 && 거리 > 130)) m.사라짐 = true;
  }
  for (const m of 물건들) if (m.떠돌이 && m.사라짐) 떠돌이다시놓기(m);
  물건들 = 물건들.filter((m) => !m.사라짐);
  원점으로옮기기();
}

// 아슬아슬하게 피하면 "휙" 소리와 함께 살짝 흔들린다
function 스쳐감(m, 거리) {
  if (좋은것.has(m.종류) || m.종류 === "불길" || 거리 > m.r + 4) return;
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
    조각튀기기(우주선.x, 우주선.y, 우주선.z, 색.불, 30);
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
