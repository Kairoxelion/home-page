// =====================================================
//  별똥별 피하기
//  아래 "게임 설정"의 숫자를 바꾸면 게임이 달라져요!
// =====================================================

const 설정 = {
  목숨: 3,             // 시작할 때 목숨 개수
  시작스테이지: 1,     // 몇 스테이지부터 시작할까 (연습할 때 2~5로 바꿔 보세요)
  우주선속도: 360,     // 키보드로 움직이는 빠르기
  우주선색: "#7fd4ff", // 우주선 색깔
  운석속도: 170,       // 운석이 떨어지는 빠르기
  운석간격: 0.75,      // 운석이 나오는 간격(초). 작을수록 많이 나와요
  별간격: 1.1,         // 별이 나오는 간격(초)
  방패간격: 14,        // 방패가 나오는 간격(초)
  별점수: 10,          // 별 하나의 점수
  초당점수: 3,         // 1초 버틸 때마다 얻는 점수
  난이도시간: 15,      // 몇 초마다 조금씩 어려워질까
  분열시작점수: 80,    // 1스테이지에서 이 점수부터 분열 운석이 나와요
  분열개수: 3,         // 분열 운석이 몇 조각으로 갈라질까
  성운확률: 0.6,       // 성운이 몰려올 확률 (0은 절대 안 옴, 1은 항상 옴)
  성운간격: 9,         // 몇 초마다 성운이 올지 정할까
  성운시간: 6,         // 성운이 머무는 시간(초)
  예고시간: 1.1,       // 잔상 소행성이 길을 미리 보여 주는 시간(초)
};

// 스테이지 목록. 목표 = 이 스테이지에서 이만큼 점수를 얻으면 포탈이 나온다
// 운석 = 어떤 운석이 얼마나 자주 나올까 (숫자가 클수록 자주)
const 스테이지들 = [
  { 이름: "평범한 우주", 목표: 200, 안내: "점수를 모으면 포탈이 열려요",
    운석: { 일반: 6, 분열: 3 } },
  { 이름: "성운 지대", 목표: 220, 안내: "빠른 별똥별과 시야를 가리는 성운 조심!",
    운석: { 일반: 4, 광물: 3, 별똥별: 2 } },
  { 이름: "소행성 지대", 목표: 240, 안내: "빨간 길이 보이면 바로 피하세요",
    운석: { 일반: 4, 광물: 3, 잔상: 3 } },
  { 이름: "항성 지대", 목표: 260, 안내: "화염 운석이 남긴 불길도 뜨거워요",
    운석: { 일반: 4, 별똥별: 2, 화염: 3 } },
  { 이름: "우주선 무덤", 목표: Infinity, 안내: "마지막 스테이지! 끝까지 버텨 보세요",
    운석: { 일반: 3, 분열: 1, 잔상: 1, 잔해: 4 } },
];

// ---------- 화면 준비 ----------
const 너비 = 400;
const 높이 = 600;
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);

// 화면 크기에 맞춰 그림을 선명하게 만든다
function 화면맞추기() {
  const 배율 = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * 배율);
  canvas.height = Math.round(canvas.clientHeight * 배율);
  ctx.setTransform(canvas.width / 너비, 0, 0, canvas.height / 높이, 0, 0);
}
window.addEventListener("resize", 화면맞추기);

// ---------- 게임에서 기억할 것들 ----------
const 우주선 = { x: 너비 / 2, y: 높이 - 70, r: 15 };
let 물건들 = [];   // 떨어지는 운석, 별, 방패, 포탈
let 잔상들 = [];   // 잔상 소행성이 지나간 자국
let 조각들 = [];   // 부딪혔을 때 튀는 조각
let 배경별 = [];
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

for (let i = 0; i < 70; i++) {
  배경별.push({ x: Math.random() * 너비, y: Math.random() * 높이, 크기: Math.random() * 1.6 + 0.4 });
}

// 브라우저에 저장하고 읽기 (막혀 있어도 게임은 계속된다)
function 읽기(이름) {
  try { return localStorage.getItem("star-dodge-" + 이름); } catch { return null; }
}
function 저장(이름, 값) {
  try { localStorage.setItem("star-dodge-" + 이름, 값); } catch { /* 저장이 안 되면 넘어간다 */ }
}

// ---------- 조작: 키보드, 마우스, 터치 ----------
const 눌린키 = new Set();
let 목표X = null; // 마우스나 손가락이 가리키는 곳

window.addEventListener("keydown", (e) => {
  if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code)) {
    눌린키.add(e.code);
    목표X = null;
    e.preventDefault();
  }
});
window.addEventListener("keyup", (e) => 눌린키.delete(e.code));
window.addEventListener("blur", () => 눌린키.clear());

function 가리키기(e) {
  const 칸 = canvas.getBoundingClientRect();
  목표X = ((e.clientX - 칸.left) / 칸.width) * 너비;
}
canvas.addEventListener("pointerdown", 가리키기);
canvas.addEventListener("pointermove", 가리키기);

// ---------- 소리 ----------
let 오디오 = null;
function 소리(시작음, 끝음, 길이, 모양 = "sine") {
  if (!소리켜짐 || !오디오) return;
  const 지금 = 오디오.currentTime;
  const 음 = 오디오.createOscillator();
  const 크기 = 오디오.createGain();
  음.type = 모양;
  음.frequency.setValueAtTime(시작음, 지금);
  음.frequency.exponentialRampToValueAtTime(끝음, 지금 + 길이);
  크기.gain.setValueAtTime(0.12, 지금);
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
  물건들 = [];
  조각들 = [];
  점수 = 0;
  목숨 = 설정.목숨;
  방패있음 = false;
  우주선.x = 너비 / 2;
  목표X = null;
  상태 = "게임중";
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
  이동시간 = 1.2;
  목숨 = Math.min(설정.목숨, 목숨 + 1); // 포탈을 지나면 목숨 하나 회복
  물건들 = [];
  잔상들 = [];
  점수판그리기();
  조각튀기기(우주선.x, 우주선.y, "#c58bff", 30);
  소리(200, 1600, 1.1, "triangle");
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

// ---------- 떨어지는 물건 만들기 ----------
// 시간이 지나고 스테이지가 오를수록 커지는 숫자
function 난이도() {
  return (스테이지 - 1) * 0.4 + 스테이지시간 / 설정.난이도시간;
}

const 크기표 = { 별: 12, 방패: 14, 포탈: 32, 별똥별: 7, 잔상: 17, 화염: 15, 잔해: 24, 분열: 24 };

function 물건만들기(종류, 더바꿀것 = {}) {
  const r = 크기표[종류] || 12 + Math.random() * 16; // 일반, 광물 운석은 크기가 제각각
  const 빠르기 = 설정.운석속도 * (1 + 난이도() * 0.09) * (0.8 + Math.random() * 0.5);
  const m = {
    종류, r,
    x: r + Math.random() * (너비 - r * 2),
    y: -r,
    vx: (Math.random() - 0.5) * 50,
    vy: 빠르기,
    각도: Math.random() * 6,
    회전: (Math.random() - 0.5) * 4,
    나이: 0,
    // 운석마다 울퉁불퉁한 모양이 다르다
    모양: Array.from({ length: 9 }, () => 0.78 + Math.random() * 0.3),
  };
  if (종류 === "별" || 종류 === "방패") { m.vx = 0; m.vy = 150; }
  if (종류 === "포탈") { m.vx = 0; m.vy = 95; m.x = 70 + Math.random() * (너비 - 140); }
  if (종류 === "분열") m.분열높이 = 150 + Math.random() * 130;
  if (종류 === "별똥별") m.vy = 빠르기 * 2.4;
  if (종류 === "화염") m.불길 = 0;
  if (종류 === "잔해") { m.vy = 빠르기 * 0.75; m.vx = (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 80); }
  if (종류 === "잔상") {
    // 어디로 지나갈지 미리 정한다. 절반은 우주선 쪽을 노린다
    m.예고 = 설정.예고시간;
    m.vy = 빠르기 * 2.2;
    const 도착 = Math.random() < 0.5 ? 우주선.x : 20 + Math.random() * (너비 - 40);
    m.vx = ((도착 - m.x) / (우주선.y + r)) * m.vy;
    m.자국 = 0;
  }
  물건들.push(Object.assign(m, 더바꿀것));
}

// 스테이지 목록의 숫자를 보고 어떤 운석을 떨어뜨릴지 뽑는다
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
  if (m.종류 === "분열" && m.y > m.분열높이) {
    m.사라짐 = true;
    조각튀기기(m.x, m.y, "#ffb05c", 12);
    소리(300, 120, 0.15, "square");
    for (let i = 0; i < 설정.분열개수; i++) {
      const 자리 = 설정.분열개수 > 1 ? i / (설정.분열개수 - 1) - 0.5 : 0; // 왼쪽 -0.5 ~ 오른쪽 0.5
      물건만들기("일반", { r: 9, x: m.x + 자리 * 24, y: m.y, vx: 자리 * 190, vy: m.vy * 1.05 });
    }
  }
  if (m.종류 === "화염") {
    m.불길 -= dt;
    if (m.불길 <= 0) {
      m.불길 = 0.07;
      물건만들기("불길", { r: 9, x: m.x, y: m.y, vx: 0, vy: 0, 수명: 0.8 });
    }
  }
  if (m.종류 === "불길") {
    m.수명 -= dt;
    if (m.수명 <= 0) m.사라짐 = true;
  }
  if (m.종류 === "잔해" && ((m.x < m.r && m.vx < 0) || (m.x > 너비 - m.r && m.vx > 0))) m.vx *= -1;
  if (m.종류 === "잔상") {
    m.자국 -= dt;
    if (m.자국 <= 0) {
      m.자국 = 0.045;
      잔상들.push({ x: m.x, y: m.y, r: m.r, 각도: m.각도, 모양: m.모양, 수명: 0.55 });
    }
  }
}

function 조각튀기기(x, y, 색, 개수) {
  for (let i = 0; i < 개수; i++) {
    const 방향 = Math.random() * Math.PI * 2;
    const 힘 = 40 + Math.random() * 160;
    조각들.push({ x, y, 색, vx: Math.cos(방향) * 힘, vy: Math.sin(방향) * 힘, 수명: 0.6 });
  }
}

// ---------- 매 순간 움직이기 (dt = 지난 시간, 초) ----------
function 움직이기(dt) {
  const 배경빠르기 = 상태 === "이동중" ? 900 : 30;
  for (const s of 배경별) {
    s.y += s.크기 * 배경빠르기 * dt;
    if (s.y > 높이) { s.y = 0; s.x = Math.random() * 너비; }
  }
  for (const p of 조각들) { p.x += p.vx * dt; p.y += p.vy * dt; p.수명 -= dt; }
  조각들 = 조각들.filter((p) => p.수명 > 0);
  for (const g of 잔상들) g.수명 -= dt;
  잔상들 = 잔상들.filter((g) => g.수명 > 0);
  흔들림 = Math.max(0, 흔들림 - dt);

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
    성운남은시간 = Math.max(0, 성운남은시간 - dt);
    const 방향 = 성운남은시간 > 0 ? 1 : -1;
    성운농도 = Math.max(0, Math.min(1, 성운농도 + 방향 * dt * 0.8));
  }

  // 우주선 움직이기
  const 한걸음 = 설정.우주선속도 * dt;
  if (눌린키.has("ArrowLeft") || 눌린키.has("KeyA")) 우주선.x -= 한걸음;
  if (눌린키.has("ArrowRight") || 눌린키.has("KeyD")) 우주선.x += 한걸음;
  if (목표X !== null) {
    const 거리 = 목표X - 우주선.x;
    우주선.x += Math.sign(거리) * Math.min(Math.abs(거리), 한걸음 * 1.8);
  }
  우주선.x = Math.max(20, Math.min(너비 - 20, 우주선.x));

  // 시간이 되면 새 물건 만들기. 어려워질수록 운석이 더 자주 나온다
  타이머.운석 += dt;
  타이머.별 += dt;
  타이머.방패 += dt;
  if (타이머.운석 > Math.max(0.25, 설정.운석간격 * Math.pow(0.9, 난이도()))) { 타이머.운석 = 0; 물건만들기(운석뽑기()); }
  if (타이머.별 > 설정.별간격) { 타이머.별 = 0; 물건만들기("별"); }
  if (타이머.방패 > 설정.방패간격) { 타이머.방패 = 0; 물건만들기("방패"); }

  // 물건이 떨어지고, 우주선에 닿았는지 확인하기
  for (const m of 물건들) {
    m.나이 += dt;
    if (m.예고 > 0) { m.예고 -= dt; continue; } // 길을 예고하는 동안은 기다린다
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.각도 += m.회전 * dt;
    특별행동(m, dt);
    if (m.사라짐) continue;
    // 운석은 조금 봐주고, 별과 방패와 포탈은 넉넉하게 먹는다
    const 좋은것 = ["별", "방패", "포탈"].includes(m.종류);
    const 닿음 = Math.hypot(m.x - 우주선.x, m.y - 우주선.y) < m.r + 우주선.r + (좋은것 ? 10 : -4);
    if (닿음) 부딪힘(m);
    if (상태 !== "게임중") return;
  }
  물건들 = 물건들.filter((m) => !m.사라짐 && m.y < 높이 + 40);
}

function 부딪힘(m) {
  if (m.종류 === "별") {
    m.사라짐 = true;
    점수얻기(설정.별점수);
    조각튀기기(m.x, m.y, "#ffd84d", 8);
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
    흔들림 = 0.3;
    조각튀기기(m.x, m.y, "#ff8a5c", 20);
    소리(220, 50, 0.35, "sawtooth");
    if (방패있음) 방패있음 = false;
    else 목숨 -= 1;
  }
  점수판그리기();
  if (목숨 <= 0) 게임끝();
}

// ---------- 배경 그리기 ----------
// 스테이지마다 배경 그림을 한 번만 그려 두고 계속 쓴다
function 도화지(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function 빛무리(g, x, y, r, 색) { // 색은 "255, 0, 0"처럼 쓴다
  const 번짐 = g.createRadialGradient(x, y, 0, x, y, r);
  번짐.addColorStop(0, `rgba(${색}, 0.55)`);
  번짐.addColorStop(1, `rgba(${색}, 0)`);
  g.fillStyle = 번짐;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
function 바탕(g, 위, 아래) {
  const 색 = g.createLinearGradient(0, 0, 0, 높이);
  색.addColorStop(0, 위);
  색.addColorStop(1, 아래);
  g.fillStyle = 색;
  g.fillRect(0, 0, 너비, 높이);
}
function 동그라미(g, x, y, r, 색) {
  g.fillStyle = 색;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

const 배경화가 = [
  (g) => { // 1. 평범한 우주: 멀리 보이는 행성
    바탕(g, "#0b0f2a", "#0d1434");
    빛무리(g, 320, 150, 110, "70, 100, 190");
    동그라미(g, 320, 150, 42, "#26356e");
    동그라미(g, 308, 140, 30, "#2d3f80");
  },
  (g) => { // 2. 성운 지대: 보랏빛과 청록빛 구름
    바탕(g, "#170a2e", "#0a1530");
    빛무리(g, 90, 120, 210, "170, 50, 160");
    빛무리(g, 330, 260, 220, "40, 110, 170");
    빛무리(g, 130, 440, 230, "110, 40, 170");
    빛무리(g, 340, 560, 160, "180, 60, 120");
  },
  (g) => { // 3. 소행성 지대: 멀리 떠 있는 바위 띠
    바탕(g, "#14120f", "#221b16");
    빛무리(g, 200, 300, 300, "90, 70, 50");
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * 너비;
      const y = 420 - x * 0.6 + (Math.random() - 0.5) * 190;
      동그라미(g, x, y, 1 + Math.random() * 6, Math.random() < 0.5 ? "#3a2f27" : "#2e2620");
    }
  },
  (g) => { // 4. 항성 지대: 커다란 별
    바탕(g, "#3a0d0a", "#1a0608");
    빛무리(g, 60, 20, 360, "255, 110, 30");
    빛무리(g, 60, 20, 200, "255, 190, 70");
    동그라미(g, 60, 20, 95, "#c9641f");
    동그라미(g, 60, 20, 80, "#de8a30");
  },
  (g) => { // 5. 우주선 무덤: 버려진 우주선 그림자
    바탕(g, "#08130f", "#0e1d1b");
    빛무리(g, 280, 200, 260, "40, 100, 80");
    for (const [x, y, 크기, 각도] of [[90, 130, 3, 0.7], [310, 260, 4, -1.1], [110, 430, 3.4, 2.3], [330, 520, 2.4, 0.2]]) {
      g.save();
      g.translate(x, y);
      g.rotate(각도);
      g.scale(크기, 크기);
      g.fillStyle = "#16302b";
      잔해모양(g);
      g.fill();
      g.restore();
    }
  },
];
const 배경그림들 = [];
function 배경그리기() {
  if (!배경그림들[스테이지]) {
    const 그림 = 도화지(너비 * 2, 높이 * 2);
    const g = 그림.getContext("2d");
    g.scale(2, 2);
    배경화가[스테이지 - 1](g);
    배경그림들[스테이지] = 그림;
  }
  ctx.drawImage(배경그림들[스테이지], 0, 0, 너비, 높이);
}

// 성운: 구름 그림을 만들어 두고, 우주선 둘레만 동그랗게 뚫어서 덮는다
const 성운그림 = 도화지(너비, 높이 + 200);
const 성운판 = 도화지(너비, 높이);
{
  const g = 성운그림.getContext("2d");
  const 색들 = ["120, 50, 150", "60, 60, 150", "150, 60, 130", "70, 40, 120"];
  for (let i = 0; i < 260; i++) {
    빛무리(g, Math.random() * 너비, 90 + Math.random() * (높이 + 20), 60 + Math.random() * 40, 색들[i % 4]);
  }
}
function 성운그리기() {
  if (성운농도 <= 0) return;
  const g = 성운판.getContext("2d");
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, 너비, 높이);
  // 올 때는 위에서 내려오고, 갈 때는 아래로 빠져나간다
  const 밀림 = (1 - 성운농도) * (높이 + 200) * (성운남은시간 > 0 ? -1 : 1);
  g.drawImage(성운그림, 0, 밀림 - 100);
  const 구멍 = g.createRadialGradient(우주선.x, 우주선.y - 40, 90, 우주선.x, 우주선.y - 40, 250);
  구멍.addColorStop(0, "rgba(0, 0, 0, 1)");
  구멍.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = 구멍;
  g.fillRect(0, 0, 너비, 높이);
  ctx.globalAlpha = 0.96;
  ctx.drawImage(성운판, 0, 0);
  ctx.globalAlpha = 1;
}

// ---------- 그리기 ----------
function 그리기() {
  배경그리기();
  ctx.save();
  if (흔들림 > 0) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);

  ctx.fillStyle = "#cfd8ff";
  const 꼬리 = 상태 === "이동중" ? 40 : 1; // 포탈 안에서는 별이 길게 늘어난다
  for (const s of 배경별) ctx.fillRect(s.x, s.y, s.크기, s.크기 * 꼬리);
  for (const g of 잔상들) {
    ctx.globalAlpha = (g.수명 / 0.55) * 0.6;
    바위그리기(g, "#b9a4ff", "#8d78d8");
  }
  ctx.globalAlpha = 1;
  // 별똥별과 포탈은 밝아서 성운을 뚫고 보인다
  const 밝은것 = (m) => m.종류 === "별똥별" || m.종류 === "포탈";
  for (const m of 물건들) if (!밝은것(m)) 물건그리기(m);
  성운그리기();
  for (const m of 물건들) if (밝은것(m)) 물건그리기(m);
  for (const p of 조각들) {
    ctx.globalAlpha = p.수명 / 0.6;
    ctx.fillStyle = p.색;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  // 무적일 때는 깜빡인다
  if (상태 !== "끝" && Math.floor(무적시간 * 10) % 2 === 0) 우주선그리기();
  ctx.restore();
}

// 울퉁불퉁한 바위 (운석 종류마다 색만 다르게)
function 바위그리기(m, 색, 구멍색) {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.각도);
  ctx.fillStyle = 색;
  ctx.beginPath();
  m.모양.forEach((길이, i) => {
    const 방향 = (i / m.모양.length) * Math.PI * 2;
    ctx.lineTo(Math.cos(방향) * 길이 * m.r, Math.sin(방향) * 길이 * m.r);
  });
  ctx.closePath();
  ctx.fill();
  동그라미(ctx, m.r * 0.25, -m.r * 0.2, m.r * 0.22, 구멍색);
  동그라미(ctx, -m.r * 0.3, m.r * 0.25, m.r * 0.16, 구멍색);
  ctx.restore();
}

// 네 갈래로 반짝이는 빛
function 반짝임(x, y, 크기) {
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const 길이 = i % 2 ? 크기 * 0.2 : 크기;
    ctx.lineTo(x + Math.cos((i * Math.PI) / 4) * 길이, y + Math.sin((i * Math.PI) / 4) * 길이);
  }
  ctx.fill();
}

// 부서진 우주선 모양 (배경 그림자와 떨어지는 잔해가 같이 쓴다)
function 잔해모양(g) {
  g.beginPath();
  for (const [x, y] of [[0, -24], [9, -12], [10, 6], [21, 17], [8, 15], [4, 22], [0, 13], [-5, 20], [-9, 12], [-12, 1], [-5, -3], [-9, -13]]) g.lineTo(x, y);
  g.closePath();
}

const 물건화가 = {
  일반(m) { 바위그리기(m, "#a0705a", "#7a5040"); },

  광물(m) {
    바위그리기(m, "#5f8fa8", "#9fe8ff");
    for (let i = 0; i < 3; i++) {
      const 빛 = Math.sin(m.나이 * 7 + i * 2.1);
      const 방향 = m.각도 + i * 2.1;
      if (빛 > 0) 반짝임(m.x + Math.cos(방향) * m.r * 0.55, m.y + Math.sin(방향) * m.r * 0.55, 빛 * 8);
    }
  },

  분열(m) {
    // 갈라지기 직전에는 금이 밝게 빛난다
    const 곧갈라짐 = m.분열높이 - m.y < 70;
    바위그리기(m, "#8a5a48", "#6b4335");
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.각도);
    ctx.strokeStyle = 곧갈라짐 ? "#ffe08a" : "#ff8a3c";
    ctx.lineWidth = 곧갈라짐 ? 4 : 2.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const 방향 = (i / 3) * Math.PI * 2;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(방향 + 0.35) * m.r * 0.45, Math.sin(방향 + 0.35) * m.r * 0.45);
      ctx.lineTo(Math.cos(방향) * m.r * 0.85, Math.sin(방향) * m.r * 0.85);
    }
    ctx.stroke();
    ctx.restore();
  },

  별똥별(m) {
    const 꼬리X = m.x - m.vx * 0.2;
    const 꼬리Y = m.y - m.vy * 0.2;
    const 색 = ctx.createLinearGradient(m.x, m.y, 꼬리X, 꼬리Y);
    색.addColorStop(0, "rgba(190, 240, 255, 0.95)");
    색.addColorStop(1, "rgba(120, 200, 255, 0)");
    ctx.strokeStyle = 색;
    ctx.lineWidth = m.r * 1.5;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(꼬리X, 꼬리Y);
    ctx.stroke();
    동그라미(ctx, m.x, m.y, m.r, "#eaffff");
  },

  잔상(m) {
    if (m.예고 <= 0) return; // 몸은 보이지 않는다
    const 끝X = m.x + (m.vx / m.vy) * (높이 + m.r);
    ctx.save();
    ctx.globalAlpha = 0.18 + 0.14 * Math.sin(m.나이 * 18);
    ctx.strokeStyle = "#ff5470";
    ctx.lineWidth = m.r * 2;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(끝X, 높이);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.restore();
  },

  화염(m) {
    빛무리(ctx, m.x, m.y, m.r * 2.4, "255, 150, 40");
    바위그리기(m, "#ff7a2e", "#ffd76a");
  },

  불길(m) {
    const 남음 = m.수명 / 0.8;
    ctx.globalAlpha = 남음 * 0.9;
    동그라미(ctx, m.x, m.y, m.r * (0.6 + 남음 * 0.5), "#ff6a1f");
    동그라미(ctx, m.x, m.y, m.r * 남음 * 0.6, "#ffe27a");
    ctx.globalAlpha = 1;
  },

  잔해(m) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.각도);
    ctx.fillStyle = "#93a5a8";
    ctx.strokeStyle = "#d3e2e2";
    ctx.lineWidth = 1.5;
    잔해모양(ctx);
    ctx.fill();
    ctx.stroke();
    동그라미(ctx, 1, -8, 4, "#22383a");
    if (Math.random() < 0.3) 반짝임(-5, 8, 7); // 끊어진 전선의 불꽃
    ctx.restore();
  },

  별(m) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.각도);
    ctx.fillStyle = "#ffd84d";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const 방향 = (i / 10) * Math.PI * 2;
      const 길이 = m.r * (i % 2 ? 0.45 : 1);
      ctx.lineTo(Math.cos(방향) * 길이, Math.sin(방향) * 길이);
    }
    ctx.fill();
    ctx.restore();
  },

  방패(m) {
    동그라미(ctx, m.x, m.y, m.r, "rgba(92, 200, 255, 0.35)");
    ctx.strokeStyle = "#5cc8ff";
    ctx.lineWidth = 3;
    ctx.stroke();
  },

  포탈(m) {
    빛무리(ctx, m.x, m.y, m.r * 2, "190, 110, 255");
    동그라미(ctx, m.x, m.y, m.r, "#1b0836");
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = ["#e2b8ff", "#a65cff", "#6fd8ff"][i];
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r - i * 9, m.나이 * (4 + i) + i * 2, m.나이 * (4 + i) + i * 2 + 4.4);
      ctx.stroke();
    }
  },
};
function 물건그리기(m) { 물건화가[m.종류](m); }

function 우주선그리기() {
  ctx.save();
  ctx.translate(우주선.x, 우주선.y);
  // 불꽃
  ctx.fillStyle = "#ff9d3c";
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.lineTo(0, 24 + Math.random() * 10);
  ctx.lineTo(6, 14);
  ctx.fill();
  // 몸통
  ctx.fillStyle = 설정.우주선색;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(18, 16);
  ctx.lineTo(0, 9);
  ctx.lineTo(-18, 16);
  ctx.closePath();
  ctx.fill();
  // 창문
  ctx.fillStyle = "#14315c";
  ctx.beginPath();
  ctx.arc(0, -3, 4, 0, Math.PI * 2);
  ctx.fill();
  if (방패있음) {
    ctx.strokeStyle = "#5cc8ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- 1초에 약 60번 반복 ----------
let 이전시각 = 0;
function 반복(시각) {
  // 다른 탭에 다녀와도 한꺼번에 움직이지 않게 최대 0.05초로 제한
  const dt = Math.min((시각 - 이전시각) / 1000, 0.05);
  이전시각 = 시각;
  움직이기(dt);
  그리기();
  requestAnimationFrame(반복);
}

화면맞추기();
점수판그리기();
소리버튼그리기();
if (최고점수 > 0) $("best").textContent = `최고 점수 ${최고점수}점`;
requestAnimationFrame(반복);
