// =====================================================
//  슬라임 디펜스
//  아래 "게임 설정"의 숫자를 바꾸면 게임이 달라져요!
//  바꾼 뒤 저장하고 브라우저를 새로고침하세요.
// =====================================================

const 설정 = {
  목숨: 20,            // 슬라임이 성에 들어오면 줄어들어요
  웨이브보너스: 25,    // 웨이브를 막을 때마다 받는 돈
  체력증가: 1.17,      // 웨이브마다 슬라임 체력이 몇 배가 될까
  최고단계: 3,         // 타워를 몇 단계까지 강화할 수 있을까
  강화공격: 1.7,       // 강화하면 공격력이 몇 배가 될까
  강화사거리: 0.3,     // 강화하면 늘어나는 사거리(칸)
  팔때비율: 0.7,       // 팔면 쓴 돈의 얼마를 돌려받을까 (0.7 = 70%)
};

// 난이도: 적체력이 클수록 어려워요
const 난이도들 = {
  쉬움:   { 시작돈: 200, 적체력: 0.7 },
  보통:   { 시작돈: 160, 적체력: 1.0 },
  어려움: { 시작돈: 140, 적체력: 1.2 },
};

// 사거리는 칸 수, 간격은 몇 초마다 쏘는지 (작을수록 빨라요)
const 타워종류 = {
  활:   { 가격: 50,  공격력: 10, 사거리: 2.6, 간격: 0.6, 색: "#e8b45a", 설명: "싸고 빨라요" },
  대포: { 가격: 90,  공격력: 20, 사거리: 2.3, 간격: 1.5, 색: "#5b6472", 설명: "여럿을 한꺼번에", 폭발: 1.0 },
  얼음: { 가격: 70,  공격력: 4,  사거리: 2.2, 간격: 1.0, 색: "#8fdcff", 설명: "느리게 만들어요", 느려짐: 0.5, 느린시간: 1.6 },
  번개: { 가격: 140, 공격력: 26, 사거리: 3.0, 간격: 1.2, 색: "#b48cff", 설명: "옆으로 번져요", 연결: 3 },
};

// 속도는 1초에 몇 칸 가는지, 피해는 성에 들어왔을 때 줄어드는 목숨
const 적종류 = {
  초록: { 체력: 32,  속도: 1.2, 돈: 6,  피해: 1, 크기: 12, 색: "#6fd65a" },
  노랑: { 체력: 22,  속도: 2.1, 돈: 6,  피해: 1, 크기: 10, 색: "#ffd23f" },
  보라: { 체력: 120, 속도: 0.8, 돈: 15, 피해: 2, 크기: 15, 색: "#a56be0" },
  대장: { 체력: 650, 속도: 0.6, 돈: 80, 피해: 8, 크기: 20, 색: "#e0524d" },
};

// 웨이브마다 나오는 슬라임. 한 줄이 한 웨이브예요. 줄을 더하면 웨이브가 늘어나요
const 웨이브들 = [
  { 초록: 6 },
  { 초록: 10 },
  { 초록: 6, 노랑: 5 },
  { 노랑: 12 },
  { 초록: 10, 보라: 2 },
  { 초록: 10, 노랑: 10 },
  { 보라: 6 },
  { 초록: 12, 대장: 1 },
  { 노랑: 24 },
  { 초록: 14, 보라: 6 },
  { 노랑: 16, 보라: 6 },
  { 초록: 30 },
  { 보라: 14 },
  { 노랑: 20, 보라: 10 },
  { 초록: 15, 보라: 8, 대장: 2 },
];

// 지도: S = 슬라임이 나오는 곳, # = 길, E = 성, . = 타워를 지을 수 있는 풀밭
// 한 줄에 10글자, 모두 13줄이어야 해요. 길은 S에서 E까지 이어져야 해요
const 지도 = [
  ".S........",
  ".#........",
  ".#######..",
  ".......#..",
  ".......#..",
  ".#######..",
  ".#........",
  ".#........",
  ".#######..",
  ".......#..",
  ".......#..",
  "...#####..",
  "...E......",
];

// ---------- 화면 준비 ----------
const 칸 = 40; // 한 칸의 크기
const 가로칸 = 10;
const 세로칸 = 13;
const 너비 = 칸 * 가로칸;
const 높이 = 칸 * 세로칸;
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

// ---------- 지도에서 길 찾기 ----------
// S에서 시작해 E까지 가는 칸들을 순서대로 돌려준다. 길이 잘못되면 null
function 길찾기() {
  if (지도.length !== 세로칸 || 지도.some((줄) => 줄.length !== 가로칸)) return null;
  const y = 지도.findIndex((줄) => 줄.includes("S"));
  if (y < 0) return null;
  const 시작 = { x: 지도[y].indexOf("S"), y, 이전: null };
  const 갈곳 = [시작];
  const 가본곳 = new Set([시작.x + "," + 시작.y]);
  while (갈곳.length > 0) {
    let 지금 = 갈곳.shift();
    if (지도[지금.y][지금.x] === "E") {
      const 길 = [];
      for (; 지금; 지금 = 지금.이전) 길.unshift({ x: (지금.x + 0.5) * 칸, y: (지금.y + 0.5) * 칸 });
      return 길;
    }
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const x2 = 지금.x + dx;
      const y2 = 지금.y + dy;
      const 글자 = 지도[y2]?.[x2];
      if ((글자 === "#" || 글자 === "E") && !가본곳.has(x2 + "," + y2)) {
        가본곳.add(x2 + "," + y2);
        갈곳.push({ x: x2, y: y2, 이전: 지금 });
      }
    }
  }
  return null;
}
const 길 = 길찾기();

// 길을 따라 몇 칸 갔는지 알려 주면 화면 위치를 돌려준다
function 길위치(거리) {
  const i = Math.min(Math.floor(거리), 길.length - 2);
  const 나머지 = Math.min(거리 - i, 1);
  return {
    x: 길[i].x + (길[i + 1].x - 길[i].x) * 나머지,
    y: 길[i].y + (길[i + 1].y - 길[i].y) * 나머지,
  };
}

// ---------- 게임에서 기억할 것들 ----------
let 상태 = "대기"; // "대기", "준비"(타워 짓는 시간), "웨이브", "끝"
let 난이도 = "보통";
let 돈 = 0;
let 목숨 = 설정.목숨;
let 웨이브 = 0;       // 지금까지 시작한 웨이브 수
let 나올적 = [];      // 아직 안 나온 슬라임 순서
let 나올시간 = 0;
let 적들 = [];
let 타워들 = [];
let 총알들 = [];
let 효과들 = [];      // 폭발, 번개, 튀는 조각
let 시간 = 0;
let 배속 = 1;
let 들고있는것 = null; // 아래에서 고른 타워 종류
let 고른칸 = null;     // 먼저 누른 빈 풀밭
let 고른타워 = null;   // 눌러서 살펴보는 타워
let 마우스칸 = null;
let 소리켜짐 = 읽기("sound") !== "off";

// 브라우저에 저장하고 읽기 (막혀 있어도 게임은 계속된다)
function 읽기(이름) {
  try { return localStorage.getItem("tower-defense-" + 이름); } catch { return null; }
}
function 저장(이름, 값) {
  try { localStorage.setItem("tower-defense-" + 이름, 값); } catch { /* 저장이 안 되면 넘어간다 */ }
}

// ---------- 소리 ----------
let 오디오 = null;
let 지난소리 = {};
function 소리(시작음, 끝음, 길이, 모양 = "sine", 세기 = 0.1) {
  if (!소리켜짐 || !오디오) return;
  const 지금 = 오디오.currentTime;
  // 타워가 많아도 같은 소리가 너무 겹치지 않게
  if (지금 - (지난소리[시작음] ?? -1) < 0.07) return;
  지난소리[시작음] = 지금;
  const 음 = 오디오.createOscillator();
  const 크기 = 오디오.createGain();
  음.type = 모양;
  음.frequency.setValueAtTime(시작음, 지금);
  음.frequency.exponentialRampToValueAtTime(끝음, 지금 + 길이);
  크기.gain.setValueAtTime(세기, 지금);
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

// ---------- 글자와 버튼 ----------
let 알림타이머 = 0;
function 알림(글) {
  $("notice").textContent = 글;
  $("notice").classList.add("show");
  clearTimeout(알림타이머);
  알림타이머 = setTimeout(() => $("notice").classList.remove("show"), 1800);
}

// 아래쪽 타워 버튼 만들기
const 타워버튼 = {};
for (const 종류 in 타워종류) {
  const 버튼 = document.createElement("button");
  버튼.type = "button";
  const 그림 = document.createElement("canvas");
  그림.width = 그림.height = 80;
  const g = 그림.getContext("2d");
  g.scale(2, 2);
  타워그리기(g, { 종류, 단계: 1, x: 20, y: 20, 각도: -Math.PI / 2 });
  const 글 = document.createElement("span");
  글.innerHTML = `${종류}<br><small>💰${타워종류[종류].가격}</small>`;
  버튼.append(그림, 글);
  버튼.addEventListener("click", () => 타워고르기(종류));
  $("shop").append(버튼);
  타워버튼[종류] = 버튼;
}

// 시작 화면의 난이도 버튼 만들기
function 난이도버튼그리기() {
  $("levels").replaceChildren(...Object.keys(난이도들).map((이름) => {
    const 버튼 = document.createElement("button");
    버튼.type = "button";
    const 기록 = Number(읽기("best-" + 이름)) || 0;
    버튼.innerHTML = 이름 + (기록 ? `<small>최고 기록: ${기록 >= 웨이브들.length ? "성공! 🏆" : `웨이브 ${기록}까지 막음`}</small>` : "");
    버튼.addEventListener("click", () => 게임시작(이름));
    return 버튼;
  }));
}

function 강화비용(타워) { return Math.round(타워종류[타워.종류].가격 * 0.9 * 타워.단계); }
function 파는값(타워) { return Math.round(타워.쓴돈 * 설정.팔때비율); }

function 글자고치기() {
  $("lives").textContent = 목숨;
  $("money").textContent = 돈;
  $("wave").textContent = `${웨이브} / ${웨이브들.length}`;
  for (const 종류 in 타워버튼) {
    타워버튼[종류].classList.toggle("poor", 돈 < 타워종류[종류].가격);
    타워버튼[종류].classList.toggle("on", 들고있는것 === 종류);
    타워버튼[종류].setAttribute("aria-pressed", 들고있는것 === 종류);
  }
  $("next").disabled = 상태 !== "준비";
  $("next").textContent = 상태 === "웨이브" ? `웨이브 ${웨이브} 막는 중!` : `웨이브 ${웨이브 + 1} 시작`;
  $("speed").textContent = 배속 === 1 ? "▶ 1배" : "⏩ 2배";

  $("shop").hidden = 고른타워 !== null;
  $("info").hidden = 고른타워 === null;
  if (고른타워) {
    const 끝단계 = 고른타워.단계 >= 설정.최고단계;
    $("infoText").innerHTML = `${고른타워.종류} ${고른타워.단계}단계<br>공격력 ${Math.round(공격력(고른타워))}`;
    $("upgrade").innerHTML = 끝단계 ? "최고<br>단계" : `강화<br>💰${강화비용(고른타워)}`;
    $("upgrade").disabled = 끝단계 || 돈 < 강화비용(고른타워);
    $("sell").innerHTML = `팔기<br>+${파는값(고른타워)}`;
  }
}

// ---------- 시작과 끝 ----------
function 게임시작(이름) {
  if (!오디오 && window.AudioContext) 오디오 = new AudioContext();
  if (오디오) 오디오.resume();
  난이도 = 이름;
  돈 = 난이도들[이름].시작돈;
  목숨 = 설정.목숨;
  웨이브 = 0;
  나올적 = [];
  적들 = [];
  타워들 = [];
  총알들 = [];
  효과들 = [];
  들고있는것 = 고른칸 = 고른타워 = null;
  상태 = "준비";
  $("panel").hidden = true;
  글자고치기();
  알림("타워를 고르고 풀밭을 눌러 지어요");
}

function 게임끝(이겼다) {
  상태 = "끝";
  const 막은웨이브 = 이겼다 ? 웨이브 : 웨이브 - 1;
  if (막은웨이브 > (Number(읽기("best-" + 난이도)) || 0)) 저장("best-" + 난이도, 막은웨이브);
  $("title").textContent = 이겼다 ? "성을 지켰어요! 🏆" : "성이 무너졌어요";
  $("message").textContent = 이겼다
    ? `${난이도} 난이도 성공! 남은 목숨은 ${목숨}개예요.`
    : `${난이도} 난이도에서 웨이브 ${막은웨이브}까지 막았어요.`;
  난이도버튼그리기();
  $("panel").hidden = false;
  if (이겼다) 소리(520, 1040, 0.6, "triangle");
  else 소리(300, 60, 0.7, "sawtooth");
  글자고치기();
}

function 웨이브시작() {
  if (상태 !== "준비") return;
  // 여러 종류가 골고루 섞여 나오게 순서를 정한다
  나올적 = [];
  for (const [종류, 수] of Object.entries(웨이브들[웨이브])) {
    for (let i = 0; i < 수; i++) 나올적.push({ 종류, 순서: 종류 === "대장" ? 2 + i : (i + 0.5) / 수 });
  }
  나올적.sort((a, b) => a.순서 - b.순서);
  웨이브 += 1;
  나올시간 = 0;
  상태 = "웨이브";
  소리(330, 660, 0.25, "triangle");
  글자고치기();
}
$("next").addEventListener("click", 웨이브시작);
$("speed").addEventListener("click", () => { 배속 = 배속 === 1 ? 2 : 1; 글자고치기(); });

// ---------- 타워 짓기, 강화, 팔기 ----------
function 타워찾기(cx, cy) { return 타워들.find((t) => t.cx === cx && t.cy === cy) || null; }
function 지을수있나(cx, cy) { return 지도[cy]?.[cx] === "." && !타워찾기(cx, cy); }

function 타워고르기(종류) {
  if (상태 !== "준비" && 상태 !== "웨이브") return;
  // 풀밭을 먼저 눌러 두었으면 바로 짓는다
  if (고른칸) { 타워짓기(종류, 고른칸.cx, 고른칸.cy); return; }
  if (돈 < 타워종류[종류].가격) { 들고있는것 = null; 알림("돈이 부족해요"); }
  else if (들고있는것 === 종류) 들고있는것 = null;
  else { 들고있는것 = 종류; 알림(`${종류}: ${타워종류[종류].설명}`); }
  글자고치기();
}

function 타워짓기(종류, cx, cy) {
  const 가격 = 타워종류[종류].가격;
  if (돈 < 가격) { 알림("돈이 부족해요"); return; }
  돈 -= 가격;
  타워들.push({ 종류, cx, cy, x: (cx + 0.5) * 칸, y: (cy + 0.5) * 칸, 단계: 1, 쓴돈: 가격, 쉬는시간: 0, 각도: -Math.PI / 2 });
  고른칸 = null;
  if (돈 < 가격) 들고있는것 = null;
  소리(260, 420, 0.12, "square", 0.05);
  글자고치기();
}

$("upgrade").addEventListener("click", () => {
  const 비용 = 강화비용(고른타워);
  if (고른타워.단계 >= 설정.최고단계 || 돈 < 비용) return;
  돈 -= 비용;
  고른타워.쓴돈 += 비용;
  고른타워.단계 += 1;
  소리(440, 880, 0.2, "triangle");
  글자고치기();
});
$("sell").addEventListener("click", () => {
  돈 += 파는값(고른타워);
  타워들 = 타워들.filter((t) => t !== 고른타워);
  고른타워 = null;
  소리(420, 260, 0.12, "square", 0.05);
  글자고치기();
});
function 고르기취소() { 들고있는것 = 고른칸 = 고른타워 = null; 글자고치기(); }
$("close").addEventListener("click", 고르기취소);

// ---------- 조작: 마우스, 터치, 키보드 ----------
function 누른칸(e) {
  const 틀 = canvas.getBoundingClientRect();
  return {
    cx: Math.floor(((e.clientX - 틀.left) / 틀.width) * 가로칸),
    cy: Math.floor(((e.clientY - 틀.top) / 틀.height) * 세로칸),
  };
}
canvas.addEventListener("click", (e) => {
  if (상태 !== "준비" && 상태 !== "웨이브") return;
  const { cx, cy } = 누른칸(e);
  const 타워 = 타워찾기(cx, cy);
  if (타워) {
    const 같은타워 = 고른타워 === 타워;
    고르기취소();
    고른타워 = 같은타워 ? null : 타워;
  } else if (!지을수있나(cx, cy)) {
    if (들고있는것) 알림("풀밭에만 지을 수 있어요");
    고른타워 = 고른칸 = null;
  } else if (들고있는것) {
    타워짓기(들고있는것, cx, cy);
  } else if (고른타워) {
    고른타워 = null;
  } else {
    고른칸 = 고른칸?.cx === cx && 고른칸.cy === cy ? null : { cx, cy };
    if (고른칸) 알림("여기에 지을 타워를 고르세요");
  }
  글자고치기();
});
canvas.addEventListener("pointermove", (e) => { 마우스칸 = e.pointerType === "mouse" ? 누른칸(e) : null; });
canvas.addEventListener("pointerleave", () => { 마우스칸 = null; });

window.addEventListener("keydown", (e) => {
  if (e.repeat || 상태 === "대기" || 상태 === "끝") return;
  const 번호 = Number(e.key) - 1;
  const 종류 = Object.keys(타워종류)[번호];
  if (종류) { 고른타워 = null; 타워고르기(종류); }
  else if (e.key === "Escape") 고르기취소();
  // 버튼에 초점이 있을 때의 스페이스는 그 버튼이 처리한다
  else if (e.code === "Space" && e.target.tagName !== "BUTTON") { e.preventDefault(); 웨이브시작(); }
});

// ---------- 매 순간 움직이기 (dt = 지난 시간, 초) ----------
function 공격력(t) { return 타워종류[t.종류].공격력 * Math.pow(설정.강화공격, t.단계 - 1); }
function 사거리(t) { return (타워종류[t.종류].사거리 + 설정.강화사거리 * (t.단계 - 1)) * 칸; }
function 떨어진거리(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function 적만들기(종류) {
  const 체력 = 적종류[종류].체력 * 난이도들[난이도].적체력 * Math.pow(설정.체력증가, 웨이브 - 1);
  적들.push({ 종류, 체력, 최대체력: 체력, 거리: 0, 느린시간: 0, 느려짐: 1, 맞은시간: 0, ...길위치(0) });
}

function 때리기(적, 피해) {
  if (적.체력 <= 0) return;
  적.체력 -= 피해;
  적.맞은시간 = 0.1;
  if (적.체력 > 0) return;
  돈 += 적종류[적.종류].돈;
  조각튀기기(적.x, 적.y, 적종류[적.종류].색, 적.종류 === "대장" ? 30 : 8);
  소리(300, 140, 0.1, "sine", 0.08);
  글자고치기();
}

function 조각튀기기(x, y, 색, 개수) {
  for (let i = 0; i < 개수; i++) {
    const 방향 = Math.random() * Math.PI * 2;
    const 힘 = 30 + Math.random() * 90;
    효과들.push({ 모양: "조각", x, y, 색, vx: Math.cos(방향) * 힘, vy: Math.sin(방향) * 힘, 수명: 0.45, 처음수명: 0.45 });
  }
}

function 움직이기(dt) {
  시간 += dt;
  for (const p of 효과들) {
    p.수명 -= dt;
    if (p.모양 === "조각") { p.x += p.vx * dt; p.y += p.vy * dt; }
  }
  효과들 = 효과들.filter((p) => p.수명 > 0);
  if (상태 !== "웨이브") return;

  // 슬라임이 차례대로 나온다
  나올시간 -= dt;
  if (나올적.length > 0 && 나올시간 <= 0) {
    적만들기(나올적.shift().종류);
    나올시간 = Math.max(0.35, 0.85 - 웨이브 * 0.03);
  }

  // 슬라임이 길을 따라간다
  for (const m of 적들) {
    m.맞은시간 -= dt;
    m.느린시간 -= dt;
    m.거리 += 적종류[m.종류].속도 * (m.느린시간 > 0 ? m.느려짐 : 1) * dt;
    Object.assign(m, 길위치(m.거리));
    if (m.거리 >= 길.length - 1) {
      m.들어감 = true;
      목숨 = Math.max(0, 목숨 - 적종류[m.종류].피해);
      조각튀기기(m.x, m.y, "#ff5c5c", 12);
      소리(200, 80, 0.3, "sawtooth");
      글자고치기();
    }
  }
  적들 = 적들.filter((m) => !m.들어감);
  if (목숨 <= 0) { 게임끝(false); return; }

  // 타워는 사거리 안에서 가장 앞서가는 슬라임을 쏜다
  for (const t of 타워들) {
    t.쉬는시간 -= dt;
    let 목표 = null;
    for (const m of 적들) {
      if (m.체력 > 0 && 떨어진거리(t, m) <= 사거리(t) && (!목표 || m.거리 > 목표.거리)) 목표 = m;
    }
    if (!목표) continue;
    t.각도 = Math.atan2(목표.y - t.y, 목표.x - t.x);
    if (t.쉬는시간 <= 0) {
      t.쉬는시간 = 타워종류[t.종류].간격;
      쏘기(t, 목표);
    }
  }

  // 총알은 목표를 따라간다
  for (const b of 총알들) {
    if (b.목표.체력 > 0 && !b.목표.들어감) { b.tx = b.목표.x; b.ty = b.목표.y; }
    const 남은거리 = Math.hypot(b.tx - b.x, b.ty - b.y);
    const 한걸음 = 360 * dt;
    b.각도 = Math.atan2(b.ty - b.y, b.tx - b.x);
    if (남은거리 <= 한걸음) { b.도착 = true; 맞히기(b); }
    else { b.x += Math.cos(b.각도) * 한걸음; b.y += Math.sin(b.각도) * 한걸음; }
  }
  총알들 = 총알들.filter((b) => !b.도착);
  적들 = 적들.filter((m) => m.체력 > 0);

  // 모두 막았으면 다음 웨이브 준비
  if (나올적.length === 0 && 적들.length === 0) {
    총알들 = [];
    if (웨이브 >= 웨이브들.length) { 게임끝(true); return; }
    상태 = "준비";
    돈 += 설정.웨이브보너스;
    알림(`웨이브 ${웨이브} 성공! 💰 +${설정.웨이브보너스}`);
    소리(600, 900, 0.25, "triangle");
    글자고치기();
  }
}

function 쏘기(t, 목표) {
  const 정보 = 타워종류[t.종류];
  if (!정보.연결) {
    총알들.push({ 종류: t.종류, x: t.x, y: t.y, 목표, tx: 목표.x, ty: 목표.y, 피해: 공격력(t), 각도: t.각도 });
    소리(t.종류 === "대포" ? 150 : t.종류 === "얼음" ? 1100 : 700, t.종류 === "대포" ? 70 : 500, 0.08, "triangle", 0.04);
    return;
  }
  // 번개는 바로 맞고, 가까운 슬라임에게 옮겨 간다
  const 점들 = [{ x: t.x, y: t.y }];
  const 맞은적 = new Set();
  let 다음 = 목표;
  let 피해 = 공격력(t);
  while (다음 && 맞은적.size < 정보.연결) {
    맞은적.add(다음);
    점들.push({ x: 다음.x, y: 다음.y });
    때리기(다음, 피해);
    피해 *= 0.7;
    const 여기 = 다음;
    다음 = 적들.find((m) => m.체력 > 0 && !맞은적.has(m) && 떨어진거리(m, 여기) < 칸 * 1.6);
  }
  효과들.push({ 모양: "번개", 점들, 수명: 0.15, 처음수명: 0.15 });
  소리(1400, 200, 0.12, "sawtooth", 0.03);
}

function 맞히기(b) {
  const 정보 = 타워종류[b.종류];
  if (정보.폭발) {
    const 반지름 = 정보.폭발 * 칸;
    for (const m of 적들) if (Math.hypot(m.x - b.tx, m.y - b.ty) <= 반지름) 때리기(m, b.피해);
    효과들.push({ 모양: "폭발", x: b.tx, y: b.ty, r: 반지름, 수명: 0.25, 처음수명: 0.25 });
    return;
  }
  if (정보.느려짐) { b.목표.느려짐 = 정보.느려짐; b.목표.느린시간 = 정보.느린시간; }
  때리기(b.목표, b.피해);
}

// ---------- 그리기 ----------
function 원(g, x, y, r, 색) {
  g.fillStyle = 색;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function 그리기() {
  지도그리기();

  // 고른 칸이나 마우스가 있는 칸 보여 주기
  const 볼칸 = 고른칸 || (들고있는것 && 마우스칸);
  if (볼칸) {
    const 가능 = 지을수있나(볼칸.cx, 볼칸.cy);
    ctx.fillStyle = 가능 ? "rgba(255, 255, 255, 0.45)" : "rgba(255, 60, 60, 0.4)";
    ctx.fillRect(볼칸.cx * 칸, 볼칸.cy * 칸, 칸, 칸);
    if (들고있는것 && 가능) {
      const 미리보기 = { 종류: 들고있는것, 단계: 1, x: (볼칸.cx + 0.5) * 칸, y: (볼칸.cy + 0.5) * 칸, 각도: -Math.PI / 2 };
      사거리그리기(미리보기);
      ctx.globalAlpha = 0.6;
      타워그리기(ctx, 미리보기);
      ctx.globalAlpha = 1;
    }
  }
  if (고른타워) 사거리그리기(고른타워);

  for (const t of 타워들) 타워그리기(ctx, t);
  for (const m of 적들) 적그리기(m);
  for (const b of 총알들) 총알그리기(b);
  for (const p of 효과들) 효과그리기(p);
  ctx.globalAlpha = 1;
}

function 지도그리기() {
  for (let y = 0; y < 세로칸; y++) {
    for (let x = 0; x < 가로칸; x++) {
      const 글자 = 지도[y]?.[x] ?? ".";
      const 짝수 = (x + y) % 2 === 0;
      ctx.fillStyle = 글자 === "." ? (짝수 ? "#5da35a" : "#579b54") : (짝수 ? "#d9b77e" : "#d3b077");
      ctx.fillRect(x * 칸, y * 칸, 칸, 칸);
      // 풀밭에 작은 풀잎
      if (글자 === "." && (x * 7 + y * 5) % 4 === 0) {
        ctx.strokeStyle = "#77bd70";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x * 칸 + 14, y * 칸 + 28);
        ctx.lineTo(x * 칸 + 11, y * 칸 + 21);
        ctx.moveTo(x * 칸 + 16, y * 칸 + 28);
        ctx.lineTo(x * 칸 + 19, y * 칸 + 20);
        ctx.stroke();
      }
    }
  }
  if (!길) return;
  // 슬라임이 나오는 동굴
  원(ctx, 길[0].x, 길[0].y, 18, "#5b4a3a");
  원(ctx, 길[0].x, 길[0].y + 2, 13, "#1f1812");
  // 성
  const { x, y } = 길[길.length - 1];
  ctx.fillStyle = "#dfe3ea";
  ctx.fillRect(x - 15, y - 6, 30, 22);
  ctx.fillRect(x - 19, y - 14, 10, 30);
  ctx.fillRect(x + 9, y - 14, 10, 30);
  ctx.fillStyle = "#d9534f";
  for (const dx of [-14, 14]) {
    ctx.beginPath();
    ctx.moveTo(x + dx - 7, y - 13);
    ctx.lineTo(x + dx, y - 24);
    ctx.lineTo(x + dx + 7, y - 13);
    ctx.fill();
  }
  ctx.fillStyle = "#6b4a2f";
  ctx.beginPath();
  ctx.arc(x, y + 7, 6, Math.PI, 0);
  ctx.lineTo(x + 6, y + 16);
  ctx.lineTo(x - 6, y + 16);
  ctx.fill();
}

function 사거리그리기(t) {
  원(ctx, t.x, t.y, 사거리(t), "rgba(255, 255, 255, 0.18)");
  ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function 타워그리기(g, t) {
  const 색 = 타워종류[t.종류].색;
  g.save();
  g.translate(t.x, t.y);
  // 돌 받침
  원(g, 0, 2, 17, "rgba(0, 0, 0, 0.25)");
  원(g, 0, 0, 16, "#8d8577");
  원(g, 0, 0, 13, "#b5ac9b");
  if (t.종류 === "얼음") {
    g.fillStyle = 색;
    g.strokeStyle = "#3d9ccc";
    g.lineWidth = 2;
    g.beginPath();
    for (const [x, y] of [[0, -14], [8, -2], [0, 10], [-8, -2]]) g.lineTo(x, y);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (t.종류 === "번개") {
    원(g, 0, 0, 10, "#5a3d99");
    g.fillStyle = "#ffe45c";
    g.beginPath();
    for (const [x, y] of [[3, -11], [-6, 2], [-1, 2], [-3, 11], [6, -2], [1, -2]]) g.lineTo(x, y);
    g.closePath();
    g.fill();
  } else {
    g.rotate(t.각도);
    if (t.종류 === "대포") {
      g.fillStyle = "#2e343d";
      g.fillRect(0, -6, 19, 12);
      원(g, 0, 0, 10, 색);
    } else {
      // 활
      g.strokeStyle = "#7a4a1e";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(-2, 0, 12, -1.2, 1.2);
      g.stroke();
      g.fillStyle = "#fff";
      g.fillRect(-8, -1.5, 22, 3);
      원(g, -4, 0, 5, 색);
    }
  }
  g.restore();
  // 강화 단계만큼 점 찍기
  for (let i = 1; i < t.단계; i++) {
    원(g, t.x - 10 + i * 8, t.y + 15, 4, "#1a1400");
    원(g, t.x - 10 + i * 8, t.y + 15, 2.8, "#ffd84d");
  }
}

function 적그리기(m) {
  const { 크기: r, 색 } = 적종류[m.종류];
  const 통통 = Math.sin(시간 * 9 + m.거리) * 0.08; // 통통 튀는 모양
  ctx.save();
  ctx.translate(m.x, m.y + r * 0.6);
  ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.1, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(1 + 통통, 1 - 통통);
  ctx.fillStyle = m.맞은시간 > 0 ? "#ffffff" : 색;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.bezierCurveTo(-r * 1.1, -r * 2.2, r * 1.1, -r * 2.2, r, 0);
  ctx.closePath();
  ctx.fill();
  if (m.느린시간 > 0) { ctx.strokeStyle = "#bdeeff"; ctx.lineWidth = 3; ctx.stroke(); }
  // 눈
  for (const dx of [-0.35, 0.35]) {
    원(ctx, dx * r, -r * 0.75, r * 0.24, "#fff");
    원(ctx, dx * r, -r * 0.7, r * 0.12, "#1b1b1b");
  }
  // 대장은 왕관을 쓴다
  if (m.종류 === "대장") {
    ctx.fillStyle = "#ffd84d";
    ctx.beginPath();
    for (const [x, y] of [[-10, -30], [-12, -43], [-5, -37], [0, -46], [5, -37], [12, -43], [10, -30]]) ctx.lineTo(x, y);
    ctx.fill();
  }
  ctx.restore();
  // 체력 막대
  if (m.체력 < m.최대체력) {
    const 위 = m.y - r * 1.3 - (m.종류 === "대장" ? 14 : 4);
    ctx.fillStyle = "#33201f";
    ctx.fillRect(m.x - 13, 위, 26, 4);
    ctx.fillStyle = "#ff5c5c";
    ctx.fillRect(m.x - 13, 위, 26 * Math.max(0, m.체력 / m.최대체력), 4);
  }
}

function 총알그리기(b) {
  if (b.종류 === "활") {
    ctx.strokeStyle = "#5a3413";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - Math.cos(b.각도) * 11, b.y - Math.sin(b.각도) * 11);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  } else {
    원(ctx, b.x, b.y, b.종류 === "대포" ? 5 : 4, b.종류 === "대포" ? "#23272e" : "#d8f5ff");
  }
}

function 효과그리기(p) {
  ctx.globalAlpha = p.수명 / p.처음수명;
  if (p.모양 === "폭발") {
    원(ctx, p.x, p.y, p.r * (1.1 - 0.5 * ctx.globalAlpha), "#ffae42");
  } else if (p.모양 === "번개") {
    ctx.strokeStyle = "#fff27a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    p.점들.forEach((점, i) => {
      if (i > 0) {
        const 앞 = p.점들[i - 1];
        ctx.lineTo((앞.x + 점.x) / 2 + (Math.random() - 0.5) * 16, (앞.y + 점.y) / 2 + (Math.random() - 0.5) * 16);
      }
      ctx.lineTo(점.x, 점.y);
    });
    ctx.stroke();
  } else {
    ctx.fillStyle = p.색;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
}

// ---------- 1초에 약 60번 반복 ----------
let 이전시각 = 0;
function 반복(시각) {
  // 다른 탭에 다녀와도 한꺼번에 움직이지 않게 최대 0.05초로 제한
  const dt = Math.min((시각 - 이전시각) / 1000, 0.05);
  이전시각 = 시각;
  for (let i = 0; i < 배속; i++) 움직이기(dt);
  그리기();
  requestAnimationFrame(반복);
}

화면맞추기();
소리버튼그리기();
글자고치기();
if (길) {
  난이도버튼그리기();
} else {
  $("title").textContent = "지도를 확인해 주세요";
  $("message").textContent = "game.js의 지도는 한 줄에 10글자씩 13줄이고, S에서 E까지 #으로 이어져야 해요.";
}
requestAnimationFrame(반복);
