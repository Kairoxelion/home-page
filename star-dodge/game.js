// =====================================================
//  별똥별 피하기 3D - 게임 규칙
//  숫자를 바꾸고 싶으면 settings.js
//  아이템 규칙은 items.js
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
let 물건들 = [];   // 날아오는 운석, 별, 아이템, 포탈
let 잔상들 = [];   // 잔상 소행성이 지나간 자국
let 상태 = "대기"; // "대기", "게임중", "이동중"(포탈 안), "끝"
let 점수 = 0;
let 목숨 = 설정.목숨;
let 스테이지 = 1;
let 스테이지점수 = 0; // 이번 스테이지에서 얻은 점수
let 스테이지시간 = 0; // 이번 스테이지에서 버틴 시간
let 생존시간 = 0;     // 이번 게임에서 지금까지 버틴 시간. 난이도를 정한다
let 폭풍 = null;      // 운석 폭풍이 오는 동안의 정보
let 연속 = 0;         // 아슬아슬 회피를 연속으로 몇 번 했는지
let 연속시간 = 0;     // 이 시간 안에 또 스치면 연속이 이어진다
let 포탈대기 = 0;     // 포탈을 놓치면 이만큼 기다렸다 다시 나온다
let 이동시간 = 0;     // 포탈 안을 지나는 시간
let 성운남은시간 = 0;
let 성운농도 = 0;     // 0은 맑음, 1은 가득
let 무적시간 = 0;
let 흔들림 = 0;
let 타이머 = { 운석: 0, 별: 0, 아이템: 0, 점수: 0, 성운: 0, 패턴: 0, 폭풍: 0, 길: 0 };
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
function 소리(시작음, 끝음, 길이, 모양 = "sine", 크기값 = 0.12, 늦게 = 0) {
  if (!소리켜짐 || !오디오) return;
  const 지금 = 오디오.currentTime + 늦게;
  const 음 = 오디오.createOscillator();
  const 크기 = 오디오.createGain();
  음.type = 모양;
  음.frequency.setValueAtTime(시작음, 지금);
  음.frequency.exponentialRampToValueAtTime(끝음, 지금 + 길이);
  크기.gain.setValueAtTime(크기값, 지금);
  크기.gain.exponentialRampToValueAtTime(0.001, 지금 + 길이);
  음.connect(크기).connect(오디오.destination);
  음.start(지금);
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
  점수 = 0;
  생존시간 = 0;
  습관.x = 습관.y = 0;
  타이머.폭풍 = 0;
  목숨 = 설정.목숨;
  아이템초기화();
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
  타이머 = { 운석: 0, 별: 0, 아이템: 0, 점수: 0, 성운: 설정.성운간격 - 4, 패턴: 0, 폭풍: 타이머.폭풍, 길: 0 };
  폭풍끝내기();
  연속 = 0;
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
  if (효과남은("점수 증폭기")) 얼마 *= 아이템들["점수 증폭기"].점수배수;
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
  폭풍끝내기();
  점수판그리기();
  반짝이튀기기(우주선.x, 우주선.y, 우주선.z, 색.보라, 60, 1.5);
  충격주기(우주선.x, 우주선.y, 우주선.z, 60, 1);
  소리(200, 1600, 1.4, "triangle");
}

function 게임끝() {
  상태 = "끝";
  폭풍끝내기();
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
// 오래 살아남을수록, 스테이지가 오를수록 커지는 숫자
function 난이도() {
  return (스테이지 - 1) * 0.3 + 생존시간 / 설정.난이도시간;
}
// 난이도가 오르면 처음 값에서 마지막 값으로 천천히 옮겨 간다
const 난이도따라 = (처음, 마지막) => 마지막 + (처음 - 마지막) * Math.exp(-난이도() / 5);

const 사이값 = (작은, 큰) => 작은 + Math.random() * (큰 - 작은);
const 크기표 = {
  일반: [1, 2.8], 광물: [1.1, 2.4], 분열: [2.5, 3.2], 별똥별: [0.6, 0.8], 잔상: [1.6, 2.1],
  화염: [1.4, 2.1], 잔해: [1.8, 2.8], 별: [1.1, 1.1], 아이템: [1.7, 1.7], 포탈: [6, 6], 불길: [0.9, 0.9],
  큰바위: [4, 11], 큰잔해: [5, 11],
};
const 좋은것 = new Set(["별", "아이템", "포탈"]);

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
    sx: 사이값(0.75, 1.3), sy: 사이값(0.7, 1.1), sz: 사이값(0.75, 1.3),
    모델: Math.floor(Math.random() * 3),
    색: 바위색들[Math.floor(Math.random() * 바위색들.length)],
  };
  if (좋은것.has(종류)) {
    // 별, 아이템, 포탈은 제자리에 떠 있다. 우주선이 찾아가서 먹는다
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

// ---------- 예상 경로 ----------
// "지금처럼 조종하면 t초 뒤에 어디에 있을까?"를 미리 날아 보고 알아낸다.
// 습관 = 최근 몇 초 동안의 평균 조종. 한쪽으로 계속 돌기만 하면 그 길도 예상한다
const 습관 = { x: 0, y: 0 };
function 예상경로(t) {
  const s = { ...우주선 };
  const 지금입력 = 입력읽기();
  const 나중입력 = { x: 습관.x, y: 습관.y, 부스트: 지금입력.부스트 };
  const 칸 = 0.1;
  for (let 지남 = 0; 지남 < t; 지남 += 칸) {
    비행(s, 지남 < 0.5 ? 지금입력 : 나중입력, Math.min(칸, t - 지남));
  }
  const 자리 = new THREE.Vector3(s.x, s.y, s.z);
  const 앞쪽 = new THREE.Vector3(s.vx, s.vy, s.vz).normalize();
  const 옆쪽 = new THREE.Vector3(-앞쪽.z, 0, 앞쪽.x).normalize();
  const 위로 = new THREE.Vector3().crossVectors(옆쪽, 앞쪽);
  return { t, 자리, 앞쪽, 옆쪽, 위로 };
}

// 운석의 빠르기에 맞춰 "언제, 어디서 만날지" 계획을 세운다
function 만남계획(빠르기, 예고 = 0) {
  const 우주선빠르기 = Math.hypot(우주선.vx, 우주선.vy, 우주선.vz);
  // 보고 나서 피할 시간이 부족하면 더 멀리서 출발시킨다
  const 거리 = Math.max(시야거리, 2.6 * (우주선빠르기 + 빠르기));
  const t = (거리 - 우주선빠르기 * 예고) / (우주선빠르기 + 빠르기);
  return { ...예상경로(t + 예고), 걸릴시간: t, 거리 };
}

// 계획한 자리(옆, 위로 떨어진 만큼)에 도착하도록 운석을 출발시킨다.
// 기울임 = 어느 쪽에서 날아올까. [0, 0]은 정면, [1, 0]은 오른쪽 앞, [0, 1]은 위쪽 앞
function 출발시키기(m, 계획, 옆, 위, 기울임 = [0, 0], 늦게 = 0) {
  const 표적 = 계획.자리.clone().addScaledVector(계획.옆쪽, 옆).addScaledVector(계획.위로, 위)
    .addScaledVector(계획.앞쪽, 늦게 * Math.hypot(우주선.vx, 우주선.vy, 우주선.vz));
  const t = 계획.걸릴시간 + 늦게;
  const 방향 = 계획.앞쪽.clone().negate().addScaledVector(계획.옆쪽, -기울임[0]).addScaledVector(계획.위로, -기울임[1]).normalize();
  // 출발점이 우주선에서 충분히 멀도록 뒤로 물린다
  const P = 표적.clone().sub(임시벡터.set(우주선.x, 우주선.y, 우주선.z));
  const 겹침 = P.dot(방향);
  const 길이 = Math.max(20, 겹침 + Math.sqrt(Math.max(0, 겹침 * 겹침 + 계획.거리 * 계획.거리 - P.lengthSq())));
  const 출발 = 표적.clone().addScaledVector(방향, -길이);
  m.x = 출발.x; m.y = 출발.y; m.z = 출발.z;
  m.vx = 방향.x * 길이 / t; m.vy = 방향.y * 길이 / t; m.vz = 방향.z * 길이 / t;
  m.표적 = 표적;
  m.만날시간 = t + 1.5;
}

const 운석빠르기 = () => 설정.운석속도 * 난이도따라(1, 2.7);

// 혼자 다니는 운석: 일부는 예상 경로로, 나머지는 그 주변으로
function 날아오게하기(m) {
  const 배수 = { 별똥별: 4, 잔상: 6, 잔해: 0.8 }[m.종류] || 1;
  // 운석마다 빠르기가 다르다. 아무리 빨라도 반응할 수 있는 만큼만
  const 빠르기 = Math.min(125, 운석빠르기() * 사이값(0.6, 1.5) * 배수);
  const 계획 = 만남계획(빠르기, m.종류 === "잔상" ? 설정.예고시간 : 0);
  const 조준 = Math.random() < (m.종류 === "잔상" ? 0.7 : 설정.조준확률);
  const 옆 = 조준 ? 사이값(-3, 3) : 사이값(-42, 42), 위 = 조준 ? 사이값(-3, 3) : 사이값(-28, 28);
  출발시키기(m, 계획, 옆, 위, [사이값(-0.35, 0.35), 사이값(-0.25, 0.25)]);
  if (m.종류 === "분열") m.분열거리 = 사이값(95, 130);
  if (m.종류 === "화염") m.불길 = 0;
  if (m.종류 === "잔상") { m.예고 = 설정.예고시간; m.자국 = 0; }
  if (m.종류 === "잔해") {
    // 잔해는 이리저리 흔들리며 온다
    const 방향 = Math.random() * 6;
    m.흔들방향 = new THREE.Vector3().addScaledVector(계획.옆쪽, Math.cos(방향)).addScaledVector(계획.위로, Math.sin(방향)).multiplyScalar(사이값(7, 14));
  }
}

// ---------- 운석 패턴 ----------
// 여러 운석이 짝을 이뤄 온다. 패턴마다 빠져나갈 길이 처음부터 들어 있다.
// 줄을 맞추면 가짜처럼 보이므로, 자리와 크기와 빠르기를 모두 조금씩 흐트러뜨린다

// 가운데에 많이 모이고 바깥으로 갈수록 드문드문해지는 뽑기 (정규분포)
const 흩어짐 = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * Math.PI * 2);
// 진짜 우주처럼 작은 돌은 많고 큰 바위는 드물게
const 자연크기 = (최대 = 4.2) => 0.7 + (최대 - 0.7) * Math.pow(Math.random(), 2.6);

function 패턴운석(계획, 옆, 위, 더 = {}) {
  const 종류 = 스테이지들[스테이지 - 1].운석.광물 && Math.random() < 0.3 ? "광물" : "일반";
  물건만들기(종류, { x: 0 }); // 자리는 바로 아래에서 정한다
  const m = 물건들[물건들.length - 1];
  m.r = 더.r || 자연크기();
  // 같은 무리라도 날아오는 방향이 조금씩 다르다
  const [가로, 세로] = 더.기울임 || [0, 0];
  출발시키기(m, 계획, 옆, 위, [가로 + 흩어짐() * 0.1, 세로 + 흩어짐() * 0.08], 더.늦게);
  return m;
}

// 바위를 불규칙하게 흩뿌린다.
//  자리뽑기(늦게) = 바위 하나의 [옆, 위], 빈길(늦게) = 비워 둘 길의 [옆, 위, 반지름]
function 흩뿌리기(계획, { 개수, 길이, 자리뽑기, 빈길, 기울임, 최대크기 }) {
  개수 = Math.round(개수 * 설정.운석양);
  const 놓은것 = [];
  for (let 시도 = 0; 놓은것.length < 개수 && 시도 < 개수 * 6; 시도++) {
    const 늦게 = Math.random() * 길이, r = 자연크기(최대크기);
    const [x, y] = 자리뽑기(늦게), z = 늦게 * 55;
    if (빈길) {
      const [길x, 길y, 반지름] = 빈길(늦게);
      if (Math.hypot(x - 길x, y - 길y) < 반지름 + r) continue;
    }
    // 바위끼리 겹치지 않게
    if (놓은것.some((o) => Math.hypot(x - o.x, y - o.y, z - o.z) < r + o.r + 0.6)) continue;
    놓은것.push({ x, y, z, r });
    패턴운석(계획, x, y, { r, 늦게, 기울임 });
  }
}
// 몇 군데에 뭉치고 그 사이는 성긴 자리 뽑기
function 뭉친자리(폭, 높이, 뭉치수) {
  const 뭉치 = Array.from({ length: 뭉치수 }, () => [사이값(-폭, 폭), 사이값(-높이, 높이), 사이값(3, 9)]);
  return () => {
    if (Math.random() < 0.3) return [사이값(-폭, 폭) * 1.3, 사이값(-높이, 높이) * 1.3]; // 무리에서 떨어진 돌
    const [x, y, 퍼짐] = 뭉치[Math.floor(Math.random() * 뭉치수)];
    return [x + 흩어짐() * 퍼짐, y + 흩어짐() * 퍼짐 * 0.8];
  };
}

// 안전한 길 한가운데에 별을 놓아 "저기로 가면 된다"고 알려 준다
function 길잡이별(계획, 옆, 위, 늦게 = 0) {
  물건만들기("별");
  제자리에놓기(물건들[물건들.length - 1], 계획, 옆, 위, 늦게);
}
// 계획한 자리에 가만히 떠 있게 놓는다
function 제자리에놓기(m, 계획, 옆, 위, 늦게) {
  const p = 계획.자리.clone().addScaledVector(계획.옆쪽, 옆).addScaledVector(계획.위로, 위)
    .addScaledVector(계획.앞쪽, 늦게 * Math.hypot(우주선.vx, 우주선.vy, 우주선.vz));
  m.x = p.x; m.y = p.y; m.z = p.z;
}

const 패턴들 = {
  // 군집: 뭉쳐서 오는 운석 떼. 통째로 돌아가거나 사이로 빠져나간다
  군집: { 필요난이도: 0, 만들기(계획) {
    const 옆 = 사이값(-7, 7), 위 = 사이값(-5, 5), 납작 = 사이값(0.5, 1), 퍼짐 = 사이값(5, 9);
    흩뿌리기(계획, {
      개수: Math.round(난이도따라(7, 18)), 길이: 사이값(0.4, 0.9), 최대크기: 3.6,
      기울임: [사이값(-0.7, 0.7), 사이값(-0.4, 0.4)],
      자리뽑기: () => [옆 + 흩어짐() * 퍼짐, 위 + 흩어짐() * 퍼짐 * 납작],
    });
  } },

  // 협공: 여러 방향에서 예상 경로로 모여든다. 경로를 바꾸면 피할 수 있다
  협공: { 필요난이도: 0.6, 만들기(계획) {
    const 개수 = Math.round(난이도따라(2, 6) * 설정.운석양);
    let 각 = Math.random() * 6.3, 늦게 = 0;
    for (let i = 0; i < 개수; i++) {
      패턴운석(계획, 흩어짐() * 2.2, 흩어짐() * 2.2, {
        기울임: [Math.cos(각) * 사이값(0.8, 1.6), Math.sin(각) * 사이값(0.6, 1.2)], 늦게, r: 사이값(1.3, 3),
      });
      각 += 사이값(1.3, 3.2);
      늦게 += 사이값(0.1, 0.5);
    }
  } },

  // 바위숲: 앞을 막는 넓은 바위 지대. 별이 있는 빈틈으로 빠져나간다
  바위숲: { 필요난이도: 1.5, 만들기(계획) {
    const 각 = Math.random() * 6.3, 벗어남 = 사이값(6, 난이도따라(9, 15));
    const 길x = Math.cos(각) * 벗어남, 길y = Math.sin(각) * 벗어남 * 0.7, 길이 = 사이값(1, 1.7);
    흩뿌리기(계획, {
      개수: Math.round(난이도따라(18, 46)), 길이, 최대크기: 5,
      자리뽑기: 뭉친자리(난이도따라(18, 30), 난이도따라(12, 20), 5), 빈길: () => [길x, 길y, 5.5],
    });
    길잡이별(계획, 길x, 길y, 길이 * 0.5);
  } },

  // 굴: 바위 사이로 구불구불한 길이 나 있다. 별을 따라가면 된다
  굴: { 필요난이도: 2.2, 만들기(계획) {
    const 길이 = 난이도따라(1.4, 3.2), 옆 = 사이값(-7, 7), 위 = 사이값(-5, 5), 시작각 = Math.random() * 6.3;
    const 휨 = 사이값(3, 6), 반지름 = 난이도따라(7, 5.2);
    const 길 = (늦게) => [옆 + Math.sin(늦게 * 1.3 + 시작각) * 휨, 위 + Math.cos(늦게 * 1.1 + 시작각) * 휨 * 0.7, 반지름];
    흩뿌리기(계획, {
      개수: Math.round(난이도따라(16, 48)), 길이, 최대크기: 4.2, 빈길: 길,
      자리뽑기: (늦게) => {
        const [x, y] = 길(늦게), 각 = Math.random() * 6.3, 거리 = 반지름 + 1 + Math.abs(흩어짐()) * 7;
        return [x + Math.cos(각) * 거리, y + Math.sin(각) * 거리];
      },
    });
    for (let 늦게 = 0.3; 늦게 < 길이; 늦게 += 1.1) { const [x, y] = 길(늦게); 길잡이별(계획, x, y, 늦게); }
  } },

  // 흐름: 바위의 강이 한쪽에서 반대쪽으로 비스듬히 흘러간다. 먼저 지나간 쪽으로 빠지면 안전하다
  흐름: { 필요난이도: 3, 만들기(계획) {
    const 쪽 = Math.random() < 0.5 ? 1 : -1, 길이 = 사이값(1.8, 2.6), 오르막 = 사이값(-12, 12), 물결 = Math.random() * 6.3;
    흩뿌리기(계획, {
      개수: Math.round(난이도따라(12, 32)), 길이, 최대크기: 4, 기울임: [쪽 * 0.5, 0],
      자리뽑기: (늦게) => {
        const t = 늦게 / 길이 - 0.5;
        return [쪽 * t * 54 + 흩어짐() * 5, 오르막 * t + Math.sin(t * 5 + 물결) * 4 + 흩어짐() * 5];
      },
    });
  } },
};
let 지난패턴 = "";
function 패턴보내기() {
  const 지금 = 난이도();
  const 후보 = Object.keys(패턴들).filter((이름) => 패턴들[이름].필요난이도 <= 지금 && 이름 !== 지난패턴);
  지난패턴 = 후보.length ? 후보[Math.floor(Math.random() * 후보.length)] : "군집";
  패턴들[지난패턴].만들기(만남계획(운석빠르기() * 사이값(0.8, 1.3)));
}

// ---------- 운석 폭풍 ----------
function 폭풍진행(dt) {
  타이머.폭풍 += dt;
  if (!폭풍) {
    const 포탈열림 = 물건들.some((m) => m.종류 === "포탈");
    if (타이머.폭풍 > 설정.폭풍간격 && !포탈열림) {
      const 각 = Math.random() * 6.3;
      폭풍 = { 지남: -2, 다음: 0, 기울임: [Math.cos(각) * 0.8, Math.sin(각) * 0.5], 길각: Math.random() * 6.3 };
      알리기("⚠ 운석 폭풍 접근!<small>빈틈을 따라 끝까지 버티세요</small>");
      $("storm").classList.add("show");
      소리(160, 420, 0.8, "sawtooth", 0.07);
    }
    return;
  }
  폭풍.지남 += dt;
  if (폭풍.지남 > 0 && 폭풍.지남 < 설정.폭풍시간) {
    폭풍.다음 -= dt;
    while (폭풍.다음 <= 0) {
      폭풍.다음 += 난이도따라(0.15, 0.07) / 설정.운석양 * 사이값(0.2, 1.8); // 후두둑 불규칙하게
      const 계획 = 만남계획(운석빠르기() * 사이값(1.2, 1.6));
      // 폭풍 속에는 구불구불 움직이는 안전한 길이 있다. 그 길에는 운석을 보내지 않는다
      const 길x = Math.sin(폭풍.지남 * 0.8 + 폭풍.길각) * 10, 길y = Math.cos(폭풍.지남 * 0.6 + 폭풍.길각) * 6;
      const x = 흩어짐() * 19, y = 흩어짐() * 13, r = 자연크기(3);
      if (Math.hypot(x - 길x, y - 길y) > r + 6) 패턴운석(계획, x, y, { r, 기울임: 폭풍.기울임 });
    }
  }
  // 마지막 운석까지 지나가면 통과!
  if (폭풍.지남 > 설정.폭풍시간 + 4) {
    폭풍끝내기();
    점수얻기(설정.폭풍점수);
    알리기(`폭풍 통과! +${설정.폭풍점수}<small>잘 버텼어요</small>`);
    소리(600, 1400, 0.4, "triangle");
  }
}
function 폭풍끝내기() {
  if (폭풍) 타이머.폭풍 = 0;
  폭풍 = null;
  $("storm").classList.remove("show");
}

// ---------- 피할 길 지키기 ----------
// 지금 자리에서 여러 방향으로 미리 날아 본다. 어느 길로도 피할 수 없다면
// 아직 멀리 있는 운석을 살짝 비켜 가게 해서 반드시 길이 하나는 있게 한다
const 시험조종 = [[0, 0]];
for (let i = 0; i < 8; i++) 시험조종.push([Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)]);
const 길여유 = 1;     // 운석 표면과 우주선 사이에 남아야 하는 틈
const 우주선크기 = 1.6;

function 안전한길찾기() {
  const 칸 = 0.09, 걸음 = 29; // 약 2.6초 앞까지
  const 안다침 = 안다치는시간(), 시간비율 = 운석시간(칸 * 걸음) / (칸 * 걸음);
  // 2.6초 안에 우주선이 갈 수 있는 곳 근처로 오는 운석만 살펴본다 (계산 줄이기)
  const 위험 = 물건들.filter((m) => {
    if (좋은것.has(m.종류)) return false;
    const 간 = m.예고 > 0 ? 0 : 시간비율;
    const x = m.x - 우주선.x, y = m.y - 우주선.y, z = m.z - 우주선.z;
    const vx = m.vx * 간 - 우주선.vx, vy = m.vy * 간 - 우주선.vy, vz = m.vz * 간 - 우주선.vz;
    const t = Math.max(0, Math.min(칸 * 걸음, -(x * vx + y * vy + z * vz) / (vx * vx + vy * vy + vz * vz || 1)));
    return m.예고 > 0 || Math.hypot(x + vx * t, y + vy * t, z + vz * t) < m.r + 75;
  });
  let 최고 = null;
  for (const 누름 of [5, 11, 18]) for (const [x, y] of 시험조종) {
    if (누름 > 5 && !x && !y) continue;
    const s = { ...우주선 };
    const 길 = { 틈: 99, 막음: [], 첫입력: [x, y] };
    const 가까운 = new Map();
    for (let i = 1; i <= 걸음; i++) {
      비행(s, i <= 누름 ? { x, y } : { x: 0, y: 0 }, 칸);
      const t = i * 칸, 운석t = 운석시간(t);
      if (t < 안다침) continue; // 아이템 덕분에 다치지 않는 동안은 괜찮다
      for (const m of 위험) {
        if (m.수명 && m.수명 < 운석t) continue;
        const 간 = m.예고 > 0 ? Math.max(0, 운석t - m.예고) : 운석t;
        const dx = m.x + m.vx * 간 - s.x, dy = m.y + m.vy * 간 - s.y, dz = m.z + m.vz * 간 - s.z;
        const 거리제곱 = dx * dx + dy * dy + dz * dz, 반 = m.r * 0.88 + 우주선크기;
        if (거리제곱 > (반 + 길여유 + 1) ** 2) continue;
        const 틈 = Math.sqrt(거리제곱) - 반;
        길.틈 = Math.min(길.틈, 틈);
        if (틈 < 길여유 && 틈 < (가까운.get(m)?.틈 ?? 99)) 가까운.set(m, { 틈, t, dx, dy, dz, m });
      }
      if (최고 && 길.틈 <= 최고.틈) break; // 이미 더 나쁜 길이면 그만 본다
    }
    if (최고 && 길.틈 <= 최고.틈) continue;
    길.막음 = [...가까운.values()];
    최고 = 길;
    if (최고.틈 > 길여유) return 최고; // 피할 길이 있으면 더 찾지 않는다
  }
  return 최고;
}
let 길연횟수 = 0;
function 피할길지키기() {
  const 길 = 안전한길찾기();
  if (길.틈 > 길여유) return;
  for (const { 틈, t, dx, dy, dz, m } of 길.막음) {
    if (t < 0.7) continue; // 코앞의 운석은 건드리지 않는다
    const 길이 = Math.hypot(dx, dy, dz) || 1, 밀기 = Math.min(14, (길여유 + 0.5 - 틈) / t);
    m.vx += (dx / 길이) * 밀기; m.vy += (dy / 길이) * 밀기; m.vz += (dz / 길이) * 밀기;
    길연횟수++;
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
    폭발효과(m.x, m.y, m.z, m.r * 0.9, 색.불, { vx: m.vx, vy: m.vy, vz: m.vz, 바위색: 색.분열바위 });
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

// 우주선과 운석 표면 사이의 틈을 잰다. 0보다 작으면 부딪힌 것이다
// a = 우주선에서 본 운석의 아까 자리, b = 지금 자리
function 틈재기(m, ax, ay, az, bx, by, bz, 거리) {
  if (거리 > m.r + 16) return 99; // 멀리 있으면 계산하지 않는다
  // 별과 아이템과 포탈은 넉넉하게 먹는다
  if (좋은것.has(m.종류)) return 선과의거리(ax, ay, az, bx, by, bz, 공자리[1]) - m.r - (m.종류 === "포탈" ? 0 : 2);
  // 모델이 울퉁불퉁해서 반지름을 조금 줄여 판정한다
  const 줄임 = m.종류 === "큰잔해" ? 0.65 : 0.88;
  let 틈 = 99;
  for (let i = 0; i < 공자리.length; i++) {
    틈 = Math.min(틈, 선과의거리(ax, ay, az, bx, by, bz, 공자리[i]) - m.r * 줄임 - 충돌공들[i][3]);
  }
  return 틈;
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
  s.빠르기 = 부드럽게(s.빠르기, (부스트 ? 설정.부스트속도 : 설정.우주선속도) * 비행배수(), 부스트 ? 2.6 : 1.8, dt);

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
  for (const 것 of [...물건들, ...잔상들, ...new Set(물건들.filter((m) => m.표적).map((m) => m.표적)), 우주선]) {
    것.x -= x; 것.y -= y; 것.z -= z;
  }
  온거리.x += x; 온거리.y += y; 온거리.z += z;
}

function 움직이기(dt) {
  const 전 = { x: 우주선.x, y: 우주선.y, z: 우주선.z };
  const 조종중 = 상태 === "게임중" || 상태 === "이동중";
  const 입력 = 조종중 ? 입력읽기() : { x: 0, y: 0, 부스트: false };
  비행(우주선, 입력, dt);
  습관.x = 부드럽게(습관.x, 입력.x, 0.6, dt);
  습관.y = 부드럽게(습관.y, 입력.y, 0.6, dt);
  for (const g of 잔상들) g.수명 -= dt;
  잔상들 = 잔상들.filter((g) => g.수명 > 0);
  흔들림 = Math.max(0, 흔들림 - dt);
  for (const 파동 of 파동들) 파동.나이 += dt;
  파동들 = 파동들.filter((파동) => 파동.나이 < 0.7);
  const 성운방향 = 성운남은시간 > 0 ? 1 : -1;
  성운농도 = Math.max(0, Math.min(1, 성운농도 + 성운방향 * dt * 0.8));

  if (상태 === "이동중") {
    이동시간 -= dt;
    if (이동시간 <= 0) 스테이지시작(스테이지 + 1);
    return;
  }
  if (상태 !== "게임중") return;

  스테이지시간 += dt;
  생존시간 += dt;
  연속시간 = Math.max(0, 연속시간 - dt);
  무적시간 = Math.max(0, 무적시간 - dt);
  효과진행(dt);
  const 운석dt = dt * 운석배수(); // 시간 왜곡 중에는 운석의 시간만 느리게 흐른다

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
  타이머.운석 += 운석dt;
  타이머.별 += dt;
  if (!폭풍) 타이머.아이템 += dt;
  타이머.길 += dt;
  if (타이머.운석 > 설정.운석간격 / 설정.운석양 * 난이도따라(1, 0.4)) {
    타이머.운석 = 설정.운석간격 / 설정.운석양 * 사이값(-0.5, 0.5); // 나오는 때도 들쭉날쭉하게
    물건만들기(운석뽑기());
  }
  폭풍진행(운석dt);
  // 폭풍이 부는 동안에는 패턴을 쉬어서, 폭풍 하나에 집중하게 한다
  if (!폭풍) 타이머.패턴 += 운석dt;
  if (타이머.패턴 > 설정.패턴간격 * 난이도따라(1, 0.42)) {
    타이머.패턴 = 사이값(-0.8, 0.8);
    패턴보내기();
    // 난이도가 높으면 가끔 두 패턴이 겹쳐 온다
    if (Math.random() < 난이도따라(-0.35, 0.5)) 패턴보내기();
  }
  if (타이머.길 > 0.25) { 타이머.길 = 0; 피할길지키기(); }
  if (타이머.별 > 설정.별간격) { 타이머.별 = 0; 물건만들기("별"); }
  if (타이머.아이템 > 설정.아이템간격) { 타이머.아이템 = 0; 아이템내보내기(); }

  // 물건이 다가오고, 우주선에 닿았는지 확인하기
  충돌공옮기기();
  진행방향구하기();
  const 보는쪽 = 앞.clone();
  for (const m of 물건들) {
    const 흐른시간 = 좋은것.has(m.종류) ? dt : 운석dt;
    m.나이 += 흐른시간;
    if (m.예고 > 0) { m.예고 -= 흐른시간; continue; } // 길을 예고하는 동안은 기다린다
    // 우주선에서 본 자리로 계산한다 (우주선도 운석도 움직이므로)
    const ax = m.x - 전.x, ay = m.y - 전.y, az = m.z - 전.z;
    m.x += m.vx * 흐른시간;
    m.y += m.vy * 흐른시간;
    m.z += m.vz * 흐른시간;
    m.각도 += m.회전 * 흐른시간;
    끌어오기(m, dt);
    let bx = m.x - 우주선.x, by = m.y - 우주선.y, bz = m.z - 우주선.z;
    const 거리 = Math.hypot(bx, by, bz);
    if (폭발에닿음(m, 거리)) continue;
    특별행동(m, 흐른시간, 거리);
    if (m.사라짐) continue;
    const 앞뒤 = bx * 보는쪽.x + by * 보는쪽.y + bz * 보는쪽.z; // +면 앞, -면 뒤
    const 틈 = 틈재기(m, ax, ay, az, bx, by, bz, 거리);
    m.가장가까움 = Math.min(m.가장가까움 ?? 99, 틈);
    if (틈 < 0) 부딪힘(m);
    else if (앞뒤 < 0 && ax * 보는쪽.x + ay * 보는쪽.y + az * 보는쪽.z >= 0) 스쳐감(m);
    if (상태 !== "게임중") return;
    // 너무 멀어지거나 뒤로 지나간 것은 치운다
    // (아직 만날 시간이 안 된 운석은 우주선이 돌아서 뒤에 있어도 남겨 둔다)
    if (m.나이 > (m.만날시간 || 0) && (거리 > 시야거리 + 90 || (앞뒤 < 0 && 거리 > 130))) m.사라짐 = true;
  }
  for (const m of 물건들) if (m.떠돌이 && m.사라짐) 떠돌이다시놓기(m);
  물건들 = 물건들.filter((m) => !m.사라짐);
  원점으로옮기기();
}

// 아슬아슬하게 피하면 추가 점수! 연속으로 성공하면 최대 3배까지 커진다
function 스쳐감(m) {
  if (좋은것.has(m.종류) || m.종류 === "불길" || m.가장가까움 > 2.6 || 무적시간 > 0 || 안다치는시간() > 0) return;
  const 초근접 = m.가장가까움 < 1.1;
  연속 = 연속시간 > 0 ? 연속 + 1 : 1;
  연속시간 = 4;
  const 배 = Math.min(3, 연속);
  const 얻음 = 설정.스침점수 * (초근접 ? 2 : 1) * 배;
  점수얻기(얻음);
  보너스보이기(`${초근접 ? "초근접!" : "아슬아슬!"} +${얻음}${배 > 1 ? ` <small>연속 ×${배}</small>` : ""}`);
  흔들림 = Math.max(흔들림, 0.12);
  소리(260, 70, 0.22, "triangle", 0.09);
  소리(700 + 배 * 150, 1000 + 배 * 200, 0.12, "sine", 0.07);
}
function 보너스보이기(글) {
  const 칸 = $("bonus");
  칸.innerHTML = 글;
  // 애니메이션을 처음부터 다시 보여 준다
  칸.classList.remove("show");
  void 칸.offsetWidth;
  칸.classList.add("show");
}

function 부딪힘(m) {
  if (m.종류 === "별") {
    m.사라짐 = true;
    점수얻기(설정.별점수);
    반짝이튀기기(m.x, m.y, m.z, 색.노랑, 14, 0.7);
    소리(700, 1300, 0.12);
  } else if (m.종류 === "포탈") {
    포탈들어가기();
    return;
  } else if (m.종류 === "아이템") {
    m.사라짐 = true;
    아이템얻기(m);
  } else if (효과남은("차원 이동")) {
    return; // 다른 차원에 있어서 그냥 지나간다
  } else if (효과남은("초공간 부스트")) {
    if (m.종류 === "불길") return;
    m.사라짐 = true;
    점수얻기(아이템들["초공간 부스트"].파괴점수);
    흔들림 = Math.max(흔들림, 0.2);
    폭발효과(m.x, m.y, m.z, Math.min(5, m.r), 아이템색["초공간 부스트"], { vx: 우주선.vx * 0.5, vy: 우주선.vy * 0.5, vz: 우주선.vz * 0.5, 바위색: m.색 });
    소리(180, 60, 0.18, "square", 0.06);
  } else if (무적시간 === 0) {
    m.사라짐 = true;
    무적시간 = 1.5;
    연속 = 0;
    흔들림 = 0.5;
    폭발효과(m.x, m.y, m.z, Math.min(4, m.r), 색.불, { vx: 우주선.vx * 0.85, vy: 우주선.vy * 0.85, vz: 우주선.vz * 0.85, 바위색: m.색 });
    소리(220, 50, 0.35, "sawtooth");
    if (효과남은("보호막")) {
      delete 효과들["보호막"];
      반짝이튀기기(우주선.x, 우주선.y, 우주선.z, 아이템색["보호막"], 60, 1.6); // 막이 산산이 부서진다
      충격주기(우주선.x, 우주선.y, 우주선.z, 30, 0.5);
    } else 목숨 -= 1;
  }
  점수판그리기();
  if (목숨 <= 0) 게임끝();
}

// ---------- 그리기 (진짜 그림은 graphics.js가 그린다) ----------
function 그리기(dt) {
  장면그리기({
    우주선, 물건들, 잔상들, 상태, 스테이지, 무적시간, 흔들림, 성운농도,
    방패있음: 효과남은("보호막") > 0, 차원이동: 효과남은("차원 이동"), 초공간: 효과남은("초공간 부스트") > 0,
    자석: 효과남은("중력 자석") > 0, 폭발, 파동들,
    폭풍중: !!폭풍, 시간왜곡: 효과남은("시간 왜곡") > 0, 점수증폭: 효과남은("점수 증폭기") > 0,
  }, dt);
  효과판그리기();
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

// 그래픽 품질 고르기. 그림을 새로 구워야 해서 화면을 다시 연다
for (const 이름 of Object.keys(그래픽품질들)) {
  const 단추 = document.createElement("button");
  단추.type = "button";
  단추.textContent = 이름;
  단추.setAttribute("aria-pressed", 이름 === 품질이름);
  단추.addEventListener("click", () => {
    if (이름 === 품질이름) return;
    저장("quality", 이름);
    location.reload();
  });
  $("quality").append(단추);
}

화면맞추기();
분위기바꾸기(1);
점수판그리기();
미리그리기();
소리버튼그리기();
if (최고점수 > 0) $("best").textContent = `최고 점수 ${최고점수}점`;
그리기(0);
$("start").disabled = false;
$("start").textContent = "시작하기";
requestAnimationFrame(반복);
