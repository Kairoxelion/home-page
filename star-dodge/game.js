// =====================================================
//  별똥별 피하기
//  아래 "게임 설정"의 숫자를 바꾸면 게임이 달라져요!
// =====================================================

const 설정 = {
  목숨: 3,             // 시작할 때 목숨 개수
  우주선속도: 360,     // 키보드로 움직이는 빠르기
  우주선색: "#7fd4ff", // 우주선 색깔
  운석속도: 170,       // 1단계 운석이 떨어지는 빠르기
  운석간격: 0.75,      // 운석이 나오는 간격(초). 작을수록 많이 나와요
  별간격: 1.1,         // 별이 나오는 간격(초)
  방패간격: 14,        // 방패가 나오는 간격(초)
  별점수: 10,          // 별 하나의 점수
  단계시간: 12,        // 몇 초마다 다음 단계로 올라갈까
};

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
let 물건들 = [];   // 떨어지는 운석, 별, 방패
let 조각들 = [];   // 부딪혔을 때 튀는 조각
let 배경별 = [];
let 상태 = "대기"; // "대기", "게임중", "끝"
let 점수 = 0;
let 목숨 = 설정.목숨;
let 지난시간 = 0;
let 단계 = 1;
let 무적시간 = 0;
let 방패있음 = false;
let 흔들림 = 0;
let 타이머 = { 운석: 0, 별: 0, 방패: 0 };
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
  지난시간 = 0;
  단계 = 1;
  무적시간 = 0;
  방패있음 = false;
  타이머 = { 운석: 0, 별: 0, 방패: 0 };
  우주선.x = 너비 / 2;
  목표X = null;
  상태 = "게임중";
  $("panel").hidden = true;
  점수판그리기();
}

function 게임끝() {
  상태 = "끝";
  const 신기록 = 점수 > 최고점수;
  if (신기록) {
    최고점수 = 점수;
    저장("best", 최고점수);
  }
  $("title").textContent = 신기록 ? "신기록!" : "게임 오버";
  $("message").textContent = `${점수}점, ${단계}단계까지 갔어요.`;
  $("best").textContent = `최고 점수 ${최고점수}점`;
  $("start").textContent = "다시 하기";
  $("panel").hidden = false;
  $("start").focus();
}
$("start").addEventListener("click", 게임시작);

function 점수판그리기() {
  $("score").textContent = 점수;
  $("level").textContent = `${단계}단계`;
  $("lives").textContent = "❤️".repeat(목숨);
}

// ---------- 떨어지는 물건 만들기 ----------
function 물건만들기(종류) {
  const r = 종류 === "운석" ? 12 + Math.random() * 16 : 종류 === "별" ? 12 : 14;
  const 빠르기 = 설정.운석속도 * (1 + (단계 - 1) * 0.12) * (0.8 + Math.random() * 0.5);
  물건들.push({
    종류, r,
    x: r + Math.random() * (너비 - r * 2),
    y: -r,
    vx: 종류 === "운석" ? (Math.random() - 0.5) * 50 : 0,
    vy: 종류 === "운석" ? 빠르기 : 150,
    각도: Math.random() * 6,
    회전: (Math.random() - 0.5) * 4,
    // 운석마다 울퉁불퉁한 모양이 다르다
    모양: Array.from({ length: 9 }, () => 0.78 + Math.random() * 0.3),
  });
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
  for (const s of 배경별) {
    s.y += s.크기 * 30 * dt;
    if (s.y > 높이) { s.y = 0; s.x = Math.random() * 너비; }
  }
  for (const p of 조각들) { p.x += p.vx * dt; p.y += p.vy * dt; p.수명 -= dt; }
  조각들 = 조각들.filter((p) => p.수명 > 0);
  흔들림 = Math.max(0, 흔들림 - dt);

  if (상태 !== "게임중") return;

  // 단계 올리기
  지난시간 += dt;
  무적시간 = Math.max(0, 무적시간 - dt);
  const 새단계 = 1 + Math.floor(지난시간 / 설정.단계시간);
  if (새단계 !== 단계) {
    단계 = 새단계;
    소리(500, 1000, 0.25, "triangle");
    점수판그리기();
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

  // 시간이 되면 새 물건 만들기. 단계가 오르면 운석이 더 자주 나온다
  타이머.운석 += dt;
  타이머.별 += dt;
  타이머.방패 += dt;
  if (타이머.운석 > Math.max(0.22, 설정.운석간격 * Math.pow(0.9, 단계 - 1))) { 타이머.운석 = 0; 물건만들기("운석"); }
  if (타이머.별 > 설정.별간격) { 타이머.별 = 0; 물건만들기("별"); }
  if (타이머.방패 > 설정.방패간격) { 타이머.방패 = 0; 물건만들기("방패"); }

  // 물건이 떨어지고, 우주선에 닿았는지 확인하기
  for (const m of 물건들) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.각도 += m.회전 * dt;
    // 운석은 조금 봐주고, 별과 방패는 넉넉하게 먹는다
    const 여유 = m.종류 === "운석" ? -4 : 10;
    const 닿음 = Math.hypot(m.x - 우주선.x, m.y - 우주선.y) < m.r + 우주선.r + 여유;
    if (닿음) 부딪힘(m);
    if (상태 !== "게임중") return;
  }
  물건들 = 물건들.filter((m) => !m.사라짐 && m.y < 높이 + 40);
}

function 부딪힘(m) {
  if (m.종류 === "별") {
    m.사라짐 = true;
    점수 += 설정.별점수;
    조각튀기기(m.x, m.y, "#ffd84d", 8);
    소리(700, 1300, 0.12);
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

// ---------- 그리기 ----------
function 그리기() {
  ctx.fillStyle = "#0b0f2a";
  ctx.fillRect(0, 0, 너비, 높이);
  ctx.save();
  if (흔들림 > 0) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);

  ctx.fillStyle = "#cfd8ff";
  for (const s of 배경별) ctx.fillRect(s.x, s.y, s.크기, s.크기);
  for (const m of 물건들) 물건그리기(m);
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

function 물건그리기(m) {
  ctx.save();
  ctx.translate(m.x, m.y);
  if (m.종류 === "방패") {
    ctx.strokeStyle = "#5cc8ff";
    ctx.fillStyle = "rgba(92, 200, 255, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, m.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.rotate(m.각도);
    const 운석임 = m.종류 === "운석";
    const 점개수 = 운석임 ? 9 : 10;
    ctx.fillStyle = 운석임 ? "#a0705a" : "#ffd84d";
    ctx.beginPath();
    for (let i = 0; i < 점개수; i++) {
      const 방향 = (i / 점개수) * Math.PI * 2;
      const 길이 = m.r * (운석임 ? m.모양[i] : i % 2 ? 0.45 : 1);
      ctx.lineTo(Math.cos(방향) * 길이, Math.sin(방향) * 길이);
    }
    ctx.closePath();
    ctx.fill();
    if (운석임) {
      ctx.fillStyle = "#7a5040";
      ctx.beginPath();
      ctx.arc(m.r * 0.25, -m.r * 0.2, m.r * 0.22, 0, Math.PI * 2);
      ctx.arc(-m.r * 0.3, m.r * 0.25, m.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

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
