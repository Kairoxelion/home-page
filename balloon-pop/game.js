// =====================================================
//  손짓 풍선 팡팡
//  아래 "게임 설정"의 숫자를 바꾸면 게임이 달라져요!
// =====================================================

const 설정 = {
  게임시간: 60,       // 한 판의 길이(초)
  풍선크기: 36,       // 풍선 크기. 크면 터뜨리기 쉬워요
  풍선간격: 0.9,      // 풍선이 나오는 간격(초). 작을수록 많이 나와요
  풍선시간: 7,        // 풍선이 바닥에서 꼭대기까지 가는 시간(초). 작을수록 빨라요
  풍선점수: 10,       // 풍선 하나의 점수
  황금점수: 50,       // 황금 풍선의 점수
  황금확률: 0.08,     // 황금 풍선이 나올 확률 (0.08 = 100번 중 8번)
  폭탄확률: 0.18,     // 폭탄이 나올 확률
  폭탄벌점: 30,       // 폭탄을 건드리면 깎이는 점수
  콤보시간: 1.5,      // 이 시간(초) 안에 또 터뜨리면 콤보가 이어져요
  민감도기준: 22,     // 작을수록 작은 움직임도 알아채요 (10 ~ 50)
  풍선색: ["#ff5c7a", "#4cc3ff", "#7be06b", "#ff9d3c", "#b98cff"],
};

// ---------- 화면 준비 ----------
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);
let 너비 = 400; // 화면의 짧은 쪽을 언제나 400으로 생각한다
let 높이 = 400;

function 화면맞추기() {
  const w = window.innerWidth, h = window.innerHeight;
  const 선명도 = Math.min(window.devicePixelRatio || 1, 2);
  const 배율 = Math.max(1, Math.min(w, h)) / 400;
  const 옛너비 = 너비, 옛높이 = 높이;
  너비 = w / 배율;
  높이 = h / 배율;
  canvas.width = Math.round(w * 선명도);
  canvas.height = Math.round(h * 선명도);
  ctx.setTransform(배율 * 선명도, 0, 0, 배율 * 선명도, 0, 0);
  움직임.크기맞추기(너비, 높이);
  // 휴대폰을 돌려도 풍선이 화면 밖으로 나가지 않게 자리를 옮긴다
  for (const m of 물건들) { m.x *= 너비 / 옛너비; m.y *= 높이 / 옛높이; }
}
window.addEventListener("resize", 화면맞추기);

// ---------- 게임에서 기억할 것들 ----------
let 상태 = "대기"; // "대기" → "연습" → "카운트" → "게임중" → "끝"
let 방법 = "카메라"; // "카메라" 또는 "손가락"
let 물건들 = []; // 풍선, 황금 풍선, 폭탄
let 조각들 = []; // 터질 때 튀는 조각
let 글자들 = []; // "+10" 같은 글자
let 점수 = 0;
let 터뜨린수 = 0;
let 남은시간 = 설정.게임시간;
let 콤보 = 0;
let 최고콤보 = 0;
let 콤보남은 = 0;
let 만들타이머 = 0;
let 찾기타이머 = 0;
let 카운트 = 3;
let 연습채움 = 0; // 연습 풍선을 얼마나 흔들었는지 (1이 되면 시작)
let 빨간화면 = 0;
let 켜는중 = false;
let 소리켜짐 = 읽기("sound") !== "off";

// 브라우저에 저장하고 읽기 (막혀 있어도 게임은 계속된다)
function 읽기(이름) {
  try { return localStorage.getItem("balloon-pop-" + 이름); } catch { return null; }
}
function 저장(이름, 값) {
  try { localStorage.setItem("balloon-pop-" + 이름, 값); } catch { /* 저장이 안 되면 넘어간다 */ }
}

// ---------- 카메라 없이 할 때: 마우스와 손가락 ----------
const 손가락들 = new Map();
function 위치(e) {
  return { x: (e.clientX / window.innerWidth) * 너비, y: (e.clientY / window.innerHeight) * 높이 };
}
canvas.addEventListener("pointerdown", (e) => {
  const p = 위치(e);
  손가락들.set(e.pointerId, p);
  움직임.길칠하기(p.x, p.y, p.x, p.y, 28);
});
canvas.addEventListener("pointermove", (e) => {
  const p = 위치(e);
  const 전 = 손가락들.get(e.pointerId) || p;
  손가락들.set(e.pointerId, p);
  움직임.길칠하기(전.x, 전.y, p.x, p.y, 28);
});
for (const 이름 of ["pointerup", "pointercancel", "pointerleave"]) {
  canvas.addEventListener(이름, (e) => 손가락들.delete(e.pointerId));
}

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
  크기.gain.setValueAtTime(0.15, 지금);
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
});

// 멀리서 놀 때 휴대폰 화면이 저절로 꺼지지 않게 한다 (안 되는 기기는 넘어간다)
let 화면켜두기 = null;
async function 화면켜두기시작() {
  if (화면켜두기 && !화면켜두기.released) return;
  try { 화면켜두기 = await navigator.wakeLock.request("screen"); } catch { /* 넘어간다 */ }
}
function 화면켜두기끝() {
  화면켜두기?.release().catch(() => {});
  화면켜두기 = null;
}

// ---------- 시작과 끝 ----------
function 처음화면(안내 = "몸이나 손을 흔들어 풍선을 터뜨리세요!\n폭탄 근처에서는 가만히 멈추기.") {
  상태 = "대기";
  물건들 = [];
  카메라.끄기();
  화면켜두기끝();
  $("title").textContent = "손짓 풍선 팡팡";
  $("message").innerText = 안내;
  $("best").textContent = 최고점수글();
  $("start").textContent = "📷 카메라로 시작하기";
  $("other").textContent = "카메라 없이 해 보기";
  $("help").hidden = false;
  $("hud").hidden = true;
  $("panel").hidden = false;
}

function 최고점수글() {
  const 카메라최고 = Number(읽기("best-카메라")) || 0;
  const 손가락최고 = Number(읽기("best-손가락")) || 0;
  const 글 = [];
  if (카메라최고) 글.push(`카메라 최고 ${카메라최고}점`);
  if (손가락최고) 글.push(`카메라 없이 최고 ${손가락최고}점`);
  return 글.join(" · ");
}

async function 게임준비(고른방법) {
  if (켜는중) return;
  if (!오디오 && window.AudioContext) 오디오 = new AudioContext();
  오디오?.resume();

  if (고른방법 === "카메라") {
    켜는중 = true;
    $("start").disabled = $("other").disabled = true;
    $("message").textContent = "카메라를 켜는 중이에요. 물어보면 \"허용\"을 눌러 주세요.";
    try {
      await 카메라.켜기();
    } catch (오류) {
      처음화면(카메라오류글(오류));
      return;
    } finally {
      켜는중 = false;
      $("start").disabled = $("other").disabled = false;
    }
    // 카메라를 켜는 사이에 다른 앱으로 갔다면 시작하지 않는다
    if (document.hidden) { 처음화면(); return; }
  }

  방법 = 고른방법;
  움직임.잊기();
  물건들 = [];
  조각들 = [];
  글자들 = [];
  점수 = 터뜨린수 = 콤보 = 최고콤보 = 콤보남은 = 0;
  남은시간 = 설정.게임시간;
  만들타이머 = 0;
  연습채움 = 0;
  카운트 = 3;
  상태 = "연습";
  $("panel").hidden = true;
  $("hud").hidden = false;
  점수판그리기();
  화면켜두기시작();
}

function 카메라오류글(오류) {
  if (오류.name === "NotAllowedError") return "카메라가 막혀 있어요. 주소창 옆 설정에서 카메라를 \"허용\"으로 바꾸고 다시 눌러 주세요.";
  if (오류.name === "NotFoundError") return "이 기기에서 카메라를 찾지 못했어요. 휴대폰으로 열거나 아래 버튼으로 카메라 없이 해 보세요.";
  if (오류.name === "NotReadableError") return "다른 앱이 카메라를 쓰고 있어요. 그 앱을 끄고 다시 눌러 주세요.";
  return "여기서는 카메라를 쓸 수 없어요. 크롬이나 사파리에서 주소를 직접 열어 주세요.";
}

function 게임끝() {
  상태 = "끝";
  물건들 = [];
  const 최고 = Number(읽기("best-" + 방법)) || 0;
  const 신기록 = 점수 > 최고;
  if (신기록) 저장("best-" + 방법, 점수);
  소리(500, 1200, 0.5, "triangle");
  화면켜두기끝();
  $("title").textContent = 신기록 ? `신기록! ${점수}점` : `${점수}점`;
  $("message").textContent = `풍선 ${터뜨린수}개를 터뜨렸어요. 최고 콤보는 ${최고콤보}!`;
  $("best").textContent = 최고점수글();
  $("start").textContent = "다시 하기";
  $("other").textContent = 방법 === "카메라" ? "카메라 끄고 처음으로" : "처음으로";
  $("help").hidden = true;
  $("hud").hidden = true;
  $("panel").hidden = false;
}

$("start").addEventListener("click", () => 게임준비(상태 === "끝" ? 방법 : "카메라"));
$("other").addEventListener("click", () => (상태 === "끝" ? 처음화면() : 게임준비("손가락")));

// 다른 앱이나 탭으로 가면 카메라를 끈다
document.addEventListener("visibilitychange", () => {
  if (document.hidden && 상태 !== "대기") 처음화면("다른 곳에 다녀와서 게임을 멈췄어요. 다시 시작해 주세요.");
});
카메라.꺼졌을때 = () => 처음화면("카메라 연결이 끊겼어요. 다시 시작해 주세요.");

function 점수판그리기() {
  $("score").textContent = 점수;
  $("time").textContent = Math.ceil(남은시간);
}

// ---------- 풍선과 폭탄 ----------
function 물건만들기() {
  const 진행 = 1 - 남은시간 / 설정.게임시간; // 0(시작) ~ 1(끝)
  const 뽑기 = Math.random();
  let 종류 = "풍선";
  if (뽑기 < 설정.황금확률) 종류 = "황금";
  else if (뽑기 < 설정.황금확률 + 설정.폭탄확률 && 진행 > 0.08) 종류 = "폭탄";
  const r = 설정.풍선크기 * (종류 === "황금" ? 0.85 : 0.9 + Math.random() * 0.3);
  물건들.push({
    종류, r,
    x: r + Math.random() * Math.max(0, 너비 - r * 2),
    y: 높이 + r,
    // 뒤로 갈수록 조금씩 빨라진다. 1초에 화면의 몇 배를 올라가는지
    빠르기: ((1 + 진행 * 0.7) * (종류 === "황금" ? 1.4 : 0.85 + Math.random() * 0.3)) / 설정.풍선시간,
    흔들: Math.random() * 6,
    맞음: 0,
    색: 종류 === "황금" ? "#ffd84d" : 설정.풍선색[Math.floor(Math.random() * 설정.풍선색.length)],
  });
}

function 조각튀기기(x, y, 색, 개수) {
  for (let i = 0; i < 개수; i++) {
    const 방향 = Math.random() * Math.PI * 2;
    const 힘 = 60 + Math.random() * 220;
    조각들.push({ x, y, 색, vx: Math.cos(방향) * 힘, vy: Math.sin(방향) * 힘, 수명: 0.6 });
  }
}

function 터뜨리기(m) {
  m.사라짐 = true;
  if (m.종류 === "폭탄") {
    점수 = Math.max(0, 점수 - 설정.폭탄벌점);
    콤보 = 0;
    빨간화면 = 0.4;
    조각튀기기(m.x, m.y, "#ff6a3c", 30);
    글자들.push({ x: m.x, y: m.y, 글: `-${설정.폭탄벌점}`, 색: "#ff8a7a", 수명: 1 });
    소리(200, 40, 0.5, "sawtooth");
  } else {
    터뜨린수++;
    콤보++;
    콤보남은 = 설정.콤보시간;
    최고콤보 = Math.max(최고콤보, 콤보);
    // 콤보가 5, 10, 15... 가 될 때마다 점수가 한 배씩 커진다 (최대 4배)
    const 곱하기 = Math.min(4, 1 + Math.floor(콤보 / 5));
    const 얻은점수 = (m.종류 === "황금" ? 설정.황금점수 : 설정.풍선점수) * 곱하기;
    점수 += 얻은점수;
    조각튀기기(m.x, m.y, m.색, 16);
    글자들.push({ x: m.x, y: m.y, 글: `+${얻은점수}`, 색: "#fff", 수명: 0.8 });
    소리(500 + Math.min(콤보, 15) * 50, 1200, 0.1, m.종류 === "황금" ? "square" : "triangle");
  }
  점수판그리기();
}

// 연습 풍선은 오른쪽 위에 있다
function 연습풍선() { return { x: 너비 * 0.76, y: 높이 * 0.32, r: 48 }; }

// 움직임을 새로 찾을 때마다 풍선에 닿았는지 확인한다
function 닿았는지보기() {
  if (상태 === "연습") {
    const p = 연습풍선();
    if (움직임.얼마나(p.x, p.y, p.r) > 0.2) 연습채움 += 0.13;
    else 연습채움 = Math.max(0, 연습채움 - 0.02);
    if (연습채움 >= 1) {
      조각튀기기(p.x, p.y, "#ff5c7a", 24);
      소리(600, 1200, 0.15, "triangle");
      상태 = "카운트";
    }
  } else if (상태 === "게임중") {
    for (const m of 물건들) {
      if (m.y > 높이 - m.r * 0.3) continue; // 아직 화면에 다 안 나왔다
      const 움직인만큼 = 움직임.얼마나(m.x, m.y, m.r);
      // 풍선은 살짝만 스쳐도 터지고, 폭탄은 크게 두 번 이어서 움직여야 터진다
      if (m.종류 !== "폭탄") {
        if (움직인만큼 > 0.22) 터뜨리기(m);
      } else if (움직인만큼 > 0.4) {
        m.맞음++;
        if (m.맞음 >= 2) 터뜨리기(m);
      } else {
        m.맞음 = 0;
      }
    }
    물건들 = 물건들.filter((m) => !m.사라짐);
  }
}

// ---------- 매 순간 움직이기 (dt = 지난 시간, 초) ----------
function 움직이기(dt) {
  for (const p of 조각들) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.수명 -= dt; }
  조각들 = 조각들.filter((p) => p.수명 > 0);
  for (const g of 글자들) { g.y -= 50 * dt; g.수명 -= dt; }
  글자들 = 글자들.filter((g) => g.수명 > 0);
  빨간화면 = Math.max(0, 빨간화면 - dt);

  if (상태 === "대기" || 상태 === "끝") return;

  // 1초에 약 16번 움직임을 찾는다
  찾기타이머 += dt;
  if (찾기타이머 > 0.06) {
    const 찾음 = 방법 === "카메라" ? 움직임.카메라로찾기(설정.민감도기준) : 움직임.손댄칸으로찾기();
    if (찾음) { 찾기타이머 = 0; 닿았는지보기(); }
  }

  if (상태 === "카운트") {
    const 전 = Math.ceil(카운트);
    카운트 -= dt;
    if (Math.ceil(카운트) < 전) 소리(카운트 > 0 ? 500 : 900, 카운트 > 0 ? 500.1 : 900.1, 0.15);
    if (카운트 <= 0) 상태 = "게임중";
  }
  if (상태 !== "게임중") return;

  남은시간 = Math.max(0, 남은시간 - dt);
  점수판그리기();
  if (남은시간 === 0) { 게임끝(); return; }

  콤보남은 -= dt;
  if (콤보남은 <= 0) 콤보 = 0;

  만들타이머 -= dt;
  if (만들타이머 <= 0) {
    const 진행 = 1 - 남은시간 / 설정.게임시간;
    만들타이머 = 설정.풍선간격 * (1 - 진행 * 0.5); // 뒤로 갈수록 많이 나온다
    물건만들기();
  }
  for (const m of 물건들) {
    m.y -= m.빠르기 * (높이 + m.r * 2) * dt;
    m.흔들 += dt * 2;
    m.x = Math.max(m.r, Math.min(너비 - m.r, m.x + Math.sin(m.흔들) * 12 * dt));
  }
  물건들 = 물건들.filter((m) => m.y > -m.r * 1.5);
}

// ---------- 그리기 ----------
function 그리기() {
  // 배경: 카메라 화면 또는 하늘
  ctx.fillStyle = "#1c4a7d";
  ctx.fillRect(0, 0, 너비, 높이);
  if (카메라.켜짐 && 카메라.그리기(ctx, 너비, 높이)) {
    ctx.fillStyle = "rgba(8, 20, 38, 0.3)"; // 풍선이 잘 보이게 조금 어둡게
    ctx.fillRect(0, 0, 너비, 높이);
  }

  if (상태 !== "대기" && 상태 !== "끝") 움직임그리기();
  for (const m of 물건들) (m.종류 === "폭탄" ? 폭탄그리기 : 풍선그리기)(m);

  for (const p of 조각들) {
    ctx.globalAlpha = p.수명 / 0.6;
    ctx.fillStyle = p.색;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  for (const g of 글자들) {
    ctx.globalAlpha = Math.min(1, g.수명 * 2);
    글쓰기(g.글, g.x, g.y, 28, g.색);
  }
  ctx.globalAlpha = 1;

  if (빨간화면 > 0) {
    ctx.fillStyle = `rgba(255, 50, 30, ${빨간화면})`;
    ctx.fillRect(0, 0, 너비, 높이);
  }
  if (상태 === "연습") 연습그리기();
  if (상태 === "카운트") 글쓰기(String(Math.ceil(카운트)), 너비 / 2, 높이 / 2, 130, "#ffd84d");
  if (상태 === "게임중" && 콤보 >= 3) 글쓰기(`${콤보} 콤보!`, 너비 / 2, 84, 26, "#ffd84d");
  if (움직임.카메라흔들림 && (상태 === "연습" || 상태 === "게임중")) {
    글쓰기("휴대폰이 움직이고 있어요. 세워 두세요!", 너비 / 2, 높이 - 60, 18, "#ffb3a8");
  }
}

// 게임이 알아챈 움직임을 하늘색 점으로 보여 준다
function 움직임그리기() {
  const { 가로, 칸, 빛 } = 움직임;
  ctx.fillStyle = "#8ff0ff";
  for (let i = 0; i < 빛.length; i++) {
    if (빛[i] < 0.1) continue;
    ctx.globalAlpha = 빛[i] * 0.55;
    ctx.fillRect((i % 가로) * 칸 + 칸 * 0.25, Math.floor(i / 가로) * 칸 + 칸 * 0.25, 칸 * 0.5, 칸 * 0.5);
  }
  ctx.globalAlpha = 1;
}

function 연습그리기() {
  const p = 연습풍선();
  풍선그리기({ ...p, 색: "#ff5c7a", 흔들: performance.now() / 500 });
  // 흔든 만큼 노란 테두리가 찬다
  ctx.strokeStyle = "#ffd84d";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, 연습채움));
  ctx.stroke();
  const 글 = 방법 === "카메라"
    ? ["한두 걸음 뒤로 가서", "풍선에 손을 대고 흔들면 시작!"]
    : ["풍선 위에서 마우스나", "손가락을 문지르면 시작!"];
  글쓰기(글[0], 너비 / 2, 높이 * 0.62, 22, "#fff");
  글쓰기(글[1], 너비 / 2, 높이 * 0.62 + 32, 22, "#fff");
}

function 글쓰기(글, x, y, 크기, 색) {
  ctx.font = `bold ${크기}px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(4, 크기 / 7);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
  ctx.strokeText(글, x, y);
  ctx.fillStyle = 색;
  ctx.fillText(글, x, y);
}

function 풍선그리기(m) {
  const r = m.r;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(Math.sin(m.흔들) * 0.08);
  // 줄
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, r * 1.1);
  ctx.quadraticCurveTo(r * 0.25, r * 1.5, 0, r * 1.9);
  ctx.stroke();
  // 몸통과 매듭
  ctx.fillStyle = m.색;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.92, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, r);
  ctx.lineTo(r * 0.16, r * 1.2);
  ctx.lineTo(-r * 0.16, r * 1.2);
  ctx.fill();
  // 반짝이는 빛
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.16, r * 0.28, 0.5, 0, Math.PI * 2);
  ctx.fill();
  if (m.종류 === "황금") 글쓰기("★", 0, 2, r, "#fff");
  ctx.restore();
}

function 폭탄그리기(m) {
  const r = m.r;
  ctx.save();
  ctx.translate(m.x, m.y);
  // 심지와 불꽃
  ctx.strokeStyle = "#d9b38c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(r * 0.45, -r * 0.7);
  ctx.quadraticCurveTo(r * 0.7, -r * 1.2, r, -r);
  ctx.stroke();
  ctx.fillStyle = Math.sin(m.흔들 * 12) > 0 ? "#ffd84d" : "#ff7a3c";
  ctx.beginPath();
  ctx.arc(r, -r, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  // 몸통. 빨간 테두리는 위험하다는 표시
  ctx.fillStyle = "#1b1b24";
  ctx.strokeStyle = "#ff4a3c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  글쓰기("✕", 0, 1, r, "#ff4a3c");
  ctx.restore();
}

// ---------- 1초에 약 60번 반복 ----------
let 이전시각 = 0;
function 반복(시각) {
  // 잠깐 멈췄다 와도 한꺼번에 움직이지 않게 최대 0.1초로 제한
  const dt = Math.max(0, Math.min((시각 - 이전시각) / 1000, 0.1));
  이전시각 = 시각;
  움직이기(dt);
  그리기();
  requestAnimationFrame(반복);
}

화면맞추기();
소리버튼그리기();
처음화면();
requestAnimationFrame(반복);
