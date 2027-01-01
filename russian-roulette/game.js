// =====================================================
//  물풍선 러시안 룰렛
//  아래 "게임 설정"을 바꾸면 게임이 달라져요!
// =====================================================

const 설정 = {
  칸수: 6,            // 돌림판의 칸 개수 (4 ~ 8)
  처음인원: 5,        // 처음에 보이는 참가자 수
  최대인원: 8,        // 참가자를 몇 명까지 넣을 수 있을까
  다시섞기횟수: 1,    // 한 라운드에 한 사람이 "다시 섞기"를 쓸 수 있는 횟수
  두근두근시간: 1.3,  // 칸을 열 때 긴장되는 시간(초)
  풍선색: "#ff6b61",  // 물풍선 색깔
  돌림판색: "#f2b544", // 돌림판 색깔
  얼굴: ["😀", "😎", "🤠", "🤓", "😺", "🐸", "🐼", "🦊"],
  벌칙: [             // "벌칙 뽑기"에서 나오는 것. 마음대로 바꿔 보세요
    "노래 한 소절 부르기",
    "동물 흉내 내기",
    "한 발로 10초 서 있기",
    "옆 사람 칭찬 세 가지 하기",
    "가장 웃긴 표정 짓기",
    "로봇처럼 자기소개 하기",
  ],
};

// ---------- 게임에서 기억할 것들 ----------
const $ = (id) => document.getElementById(id);
const 움직임줄이기 = matchMedia("(prefers-reduced-motion: reduce)").matches;

let 이름들 = [];
let 풍선개수 = 1;
let 방식 = "한명";   // "한명" 또는 "생존"
let 소리켜짐 = true;

let 사람들 = [];     // { 이름, 얼굴, 탈락, 남은섞기 }
let 차례 = 0;        // 지금 누구 차례인지 (사람들의 번호)
let 칸들 = [];       // { 풍선: 있으면 true, 열림: 열었으면 true }
let 위치 = 0;        // 지금 맨 위에 있는 칸 번호
let 지난벌칙 = "";

// 0부터 n-1까지의 수를 공평하게 하나 뽑는다
function 뽑기(n) {
  const 한계 = Math.floor(2 ** 32 / n) * n;
  const 상자 = new Uint32Array(1);
  do crypto.getRandomValues(상자); while (상자[0] >= 한계);
  return 상자[0] % n;
}
const 기다리기 = (초) => new Promise((끝) => setTimeout(끝, 초 * 1000));

// ---------- 준비 화면 ----------
function 불러오기() {
  이름들 = Array(설정.처음인원).fill("");
  try {
    const 저장 = JSON.parse(localStorage.getItem("roulette-names"));
    if (Array.isArray(저장) && 저장.length >= 2) {
      이름들 = 저장.slice(0, 설정.최대인원).map((이름) => String(이름).slice(0, 8));
    }
  } catch { /* 저장된 이름이 없으면 그냥 넘어간다 */ }
}
// 이름은 이 기기의 브라우저에만 저장되고 인터넷으로 보내지 않는다
function 저장하기() {
  try { localStorage.setItem("roulette-names", JSON.stringify(이름들)); } catch { /* 저장 못 해도 괜찮다 */ }
}

function 이름칸그리기() {
  $("names").replaceChildren(...이름들.map((이름, i) => {
    const 줄 = document.createElement("li");
    const 얼굴 = document.createElement("span");
    얼굴.textContent = 설정.얼굴[i % 설정.얼굴.length];
    const 입력 = document.createElement("input");
    입력.value = 이름;
    입력.maxLength = 8;
    입력.placeholder = `${i + 1}번 선수`;
    입력.setAttribute("aria-label", `${i + 1}번 참가자 이름`);
    입력.oninput = () => { 이름들[i] = 입력.value; };
    const 빼기 = document.createElement("button");
    빼기.type = "button";
    빼기.className = "plain";
    빼기.textContent = "빼기";
    빼기.setAttribute("aria-label", `${i + 1}번 참가자 빼기`);
    빼기.disabled = 이름들.length <= 2;
    빼기.onclick = () => { 이름들.splice(i, 1); 이름칸그리기(); };
    줄.append(얼굴, 입력, 빼기);
    return 줄;
  }));
  $("add").disabled = 이름들.length >= 설정.최대인원;
}

function 선택표시() {
  for (const 단추 of $("counts").children) 단추.setAttribute("aria-pressed", Number(단추.dataset.count) === 풍선개수);
  for (const 단추 of $("modes").children) 단추.setAttribute("aria-pressed", 단추.dataset.mode === 방식);
}

for (let n = 1; n <= 3; n++) {
  const 단추 = document.createElement("button");
  단추.type = "button";
  단추.dataset.count = n;
  단추.textContent = `${n}개`;
  단추.onclick = () => { 풍선개수 = n; 선택표시(); };
  $("counts").append(단추);
}
for (const 단추 of $("modes").children) 단추.onclick = () => { 방식 = 단추.dataset.mode; 선택표시(); };
$("add").onclick = () => {
  이름들.push("");
  이름칸그리기();
  $("names").lastElementChild.querySelector("input").focus();
};

// ---------- 게임 진행 ----------
function 새게임() {
  저장하기();
  사람들 = 이름들.map((이름, i) => ({
    이름: 이름.trim() || `${i + 1}번 선수`,
    얼굴: 설정.얼굴[i % 설정.얼굴.length],
    탈락: false,
    남은섞기: 0,
  }));
  차례 = 뽑기(사람들.length); // 시작하는 사람도 공평하게 뽑는다
  $("setup").hidden = true;
  $("play").hidden = false;
  scrollTo(0, 0);
  화면맞추기();
  새라운드();
}

// 물풍선을 아무 칸에나 넣는다
function 풍선넣기() {
  칸들 = Array.from({ length: 설정.칸수 }, (_, i) => ({ 풍선: i < 풍선개수, 열림: false }));
  for (let i = 칸들.length - 1; i > 0; i--) {
    const j = 뽑기(i + 1);
    [칸들[i], 칸들[j]] = [칸들[j], 칸들[i]];
  }
}

async function 새라운드() {
  for (const 사람 of 사람들) 사람.남은섞기 = 설정.다시섞기횟수;
  물방울들 = [];
  얼굴표정 = "";
  단추바꾸기("진행");
  잠그기(true);
  사람표시();
  풍선넣기();
  뚜껑투명 = true; // 풍선이 들어 있는 모습을 잠깐 보여 준다
  $("turn").textContent = `물풍선 ${풍선개수}개를 넣었어요`;
  $("info").textContent = "뚜껑을 닫고 섞을게요.";
  await 기다리기(1.4);
  뚜껑투명 = false;
  await 기다리기(0.3);
  await 섞기();
  차례시작();
}

// 뚜껑이 닫힌 뒤에 새로 섞어서 아무도 위치를 알 수 없다
async function 섞기() {
  풍선넣기();
  위치 = 뽑기(설정.칸수);
  소리("섞기");
  const 한바퀴 = Math.PI * 2;
  const 목표 = -위치 * (한바퀴 / 설정.칸수);
  const 바퀴 = Math.ceil((회전 - 목표) / 한바퀴) + (움직임줄이기 ? 0 : 4);
  await 돌리기(목표 + 바퀴 * 한바퀴, 움직임줄이기 ? 0.3 : 1.8);
}

function 차례시작() {
  const 사람 = 사람들[차례];
  const 닫힌칸 = 칸들.filter((칸) => !칸.열림).length;
  얼굴표정 = "";
  사람표시();
  $("turn").textContent = `${사람.이름} 차례`;
  $("info").textContent = 닫힌칸 === 풍선개수
    ? "남은 칸에는 모두 물풍선이 있어요!"
    : `남은 ${닫힌칸}칸 중 ${풍선개수}칸에 물풍선! 걸릴 확률 ${Math.round(풍선개수 / 닫힌칸 * 100)}%`;
  $("spin").textContent = `다시 섞기 (${사람.남은섞기})`;
  잠그기(false);
  $("open").focus({ preventScroll: true });
}

async function 칸열기() {
  잠그기(true);
  const 사람 = 사람들[차례];
  const 칸 = 칸들[위치];
  $("info").textContent = "두근두근…";
  얼굴표정 = "😬";
  떨림 = true;
  소리("두근");
  await 기다리기(설정.두근두근시간);
  떨림 = false;
  칸.열림 = true;
  if (칸.풍선) return 걸림(사람);

  소리("통과");
  얼굴표정 = "😌";
  $("turn").textContent = "휴, 빈 칸!";
  $("info").textContent = `${사람.이름} 통과`;
  await 기다리기(0.9);
  위치 = (위치 + 1) % 설정.칸수;
  차례 = 다음사람(차례);
  await 돌리기(회전 - Math.PI * 2 / 설정.칸수, 0.4);
  차례시작();
}

async function 다시섞기() {
  잠그기(true);
  사람들[차례].남은섞기--;
  $("info").textContent = "모든 칸을 닫고 다시 섞어요.";
  await 섞기();
  차례시작();
}

async function 걸림(사람) {
  풍선날기 = performance.now();
  소리("발사");
  await 기다리기(0.25);
  풍선날기 = 0;
  얼굴표정 = "🥶";
  물튀기기();
  소리("퐁");
  navigator.vibrate?.(200);
  for (const 칸 of 칸들) 칸.열림 = true; // 나머지 칸도 모두 보여 준다
  $("turn").textContent = `첨벙! ${사람.이름} 걸렸다!`;

  if (방식 === "한명") {
    $("info").textContent = "물벼락을 맞았어요.";
    단추바꾸기("끝", "한 판 더");
    return;
  }

  사람.탈락 = true;
  const 남은사람 = 사람들.filter((사람) => !사람.탈락);
  사람표시();
  if (남은사람.length > 1) {
    $("info").textContent = `탈락! 이제 ${남은사람.length}명 남았어요.`;
    차례 = 다음사람(차례);
    단추바꾸기("라운드끝", "다음 라운드");
    return;
  }
  $("info").textContent = "마지막 한 명이 정해졌어요.";
  await 기다리기(1.6);
  차례 = 사람들.indexOf(남은사람[0]);
  얼굴표정 = "🥳";
  물방울들 = [];
  사람표시();
  소리("우승");
  $("turn").textContent = `${남은사람[0].이름} 우승!`;
  $("info").textContent = "끝까지 살아남았어요.";
  단추바꾸기("우승", "한 판 더");
}

function 다음사람(번호) {
  do 번호 = (번호 + 1) % 사람들.length; while (사람들[번호].탈락);
  return 번호;
}

// 화면이 움직이는 동안에는 단추를 잠가서 두 번 눌리지 않게 한다
function 잠그기(잠금) {
  $("open").disabled = 잠금;
  $("home").disabled = 잠금;
  $("spin").disabled = 잠금 || 사람들[차례].남은섞기 <= 0;
}

function 단추바꾸기(때, 글자 = "") {
  const 진행 = 때 === "진행";
  $("open").hidden = !진행;
  $("spin").hidden = !진행 || 설정.다시섞기횟수 === 0;
  $("next").hidden = 진행;
  $("next").textContent = 글자;
  $("penalty").hidden = 때 !== "끝" || 설정.벌칙.length === 0;
  $("home").disabled = 진행;
  $("next").onclick = 때 === "라운드끝" ? 새라운드 : 새게임;
}

function 사람표시() {
  $("players").replaceChildren(...사람들.map((사람, i) => {
    const 줄 = document.createElement("li");
    줄.textContent = `${사람.얼굴} ${사람.이름}`;
    줄.className = 사람.탈락 ? "out" : i === 차례 ? "now" : "";
    return 줄;
  }));
}

$("start").onclick = () => { 소리준비(); 새게임(); };
$("open").onclick = 칸열기;
$("spin").onclick = 다시섞기;
$("penalty").onclick = () => {
  const 후보 = 설정.벌칙.filter((벌칙) => 벌칙 !== 지난벌칙);
  지난벌칙 = 후보.length ? 후보[뽑기(후보.length)] : 설정.벌칙[0];
  $("info").textContent = `벌칙: ${지난벌칙}`;
};
$("home").onclick = () => {
  $("play").hidden = true;
  $("setup").hidden = false;
  scrollTo(0, 0);
};
$("sound").onclick = () => {
  소리켜짐 = !소리켜짐;
  $("sound").textContent = 소리켜짐 ? "소리 켜짐" : "소리 꺼짐";
  $("sound").setAttribute("aria-pressed", 소리켜짐);
};

// ---------- 그림 그리기 ----------
const 크기 = 400; // 도화지는 400 x 400이라고 생각하고 그린다
const canvas = $("canvas");
const ctx = canvas.getContext("2d");
const 판 = { x: 200, y: 258, r: 130, 칸거리: 84 };
const 칸크기 = Math.min(33, Math.sin(Math.PI / 설정.칸수) * 판.칸거리 * 0.85);

let 회전 = 0;
let 회전움직임 = null;
let 떨림 = false;
let 뚜껑투명 = false;
let 얼굴표정 = "";
let 풍선날기 = 0;
let 물방울들 = [];

function 화면맞추기() {
  const 배율 = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * 배율);
  canvas.height = Math.round(canvas.clientHeight * 배율);
}
window.addEventListener("resize", 화면맞추기);

async function 돌리기(목표, 초) {
  회전움직임 = { 처음: 회전, 목표, 시작: performance.now(), 길이: 초 * 1000 };
  await 기다리기(초);
  회전움직임 = null;
  회전 = 목표;
}

function 원(x, y, r, 색) {
  ctx.fillStyle = 색;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function 풍선그리기(x, y, r) {
  원(x, y, r, 설정.풍선색);
  ctx.beginPath(); // 꼭지
  ctx.moveTo(x, y + r - 2);
  ctx.lineTo(x - r * 0.25, y + r * 1.3);
  ctx.lineTo(x + r * 0.25, y + r * 1.3);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.65)"; // 반짝임
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.15, r * 0.28, 0.6, 0, Math.PI * 2);
  ctx.fill();
}

function 칸그리기(칸, x, y, 맨위) {
  원(x, y, 칸크기 + 3, "#a96f16");
  if (!칸.열림 && !뚜껑투명) {
    원(x, y, 칸크기, 맨위 ? "#fff4df" : "#ffe2a6"); // 닫힌 뚜껑
    ctx.fillStyle = "#8a5a10";
    ctx.font = `bold ${칸크기}px "Malgun Gothic", sans-serif`;
    ctx.fillText("?", x, y + 2);
    return;
  }
  원(x, y, 칸크기, "#0a2b30"); // 열린 칸
  const 터진칸 = 칸 === 칸들[위치] && 칸.열림;
  if (칸.풍선 && !터진칸) 풍선그리기(x, y - 2, 칸크기 * 0.68);
}

function 물튀기기() {
  for (let i = 0; i < 70; i++) {
    const 방향 = Math.random() * Math.PI * 2;
    const 빠르기 = 40 + Math.random() * 260;
    물방울들.push({
      x: 200, y: 62, r: 2 + Math.random() * 7,
      vx: Math.cos(방향) * 빠르기,
      vy: Math.sin(방향) * 빠르기 - 60,
    });
  }
}

let 이전시각 = 0;
function 그리기(시각) {
  requestAnimationFrame(그리기);
  const 초 = Math.min((시각 - 이전시각) / 1000, 0.05);
  이전시각 = 시각;
  if ($("play").hidden || !사람들.length) return;

  if (회전움직임) {
    const t = Math.min(Math.max((performance.now() - 회전움직임.시작) / 회전움직임.길이, 0), 1);
    회전 = 회전움직임.처음 + (회전움직임.목표 - 회전움직임.처음) * (1 - (1 - t) ** 3);
  }

  ctx.setTransform(canvas.width / 크기, 0, 0, canvas.height / 크기, 0, 0);
  ctx.clearRect(0, 0, 크기, 크기);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // 돌림판
  const 흔들 = 떨림 && !움직임줄이기 ? Math.sin(시각 / 18) * 3 : 0;
  ctx.save();
  ctx.translate(흔들, 0);
  원(판.x, 판.y + 8, 판.r, "#062529");
  원(판.x, 판.y, 판.r, 설정.돌림판색);
  원(판.x, 판.y, 20, "#a96f16");
  칸들.forEach((칸, i) => {
    const 각도 = -Math.PI / 2 + 회전 + i * (Math.PI * 2 / 설정.칸수);
    칸그리기(칸, 판.x + Math.cos(각도) * 판.칸거리, 판.y + Math.sin(각도) * 판.칸거리, i === 위치 && !회전움직임);
  });
  ctx.restore();

  // 맨 위 칸을 가리키는 화살표
  ctx.fillStyle = "#fff4df";
  ctx.beginPath();
  ctx.moveTo(200, 124);
  ctx.lineTo(188, 106);
  ctx.lineTo(212, 106);
  ctx.fill();

  // 지금 차례인 사람의 얼굴
  ctx.font = '72px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillStyle = "#fff";
  ctx.fillText(얼굴표정 || 사람들[차례].얼굴, 200, 58);

  // 얼굴로 날아가는 물풍선
  if (풍선날기) {
    const t = Math.min((performance.now() - 풍선날기) / 250, 1);
    풍선그리기(200, 174 - t * 112, 칸크기 * (0.68 + t * 0.4));
  }

  // 사방으로 튀는 물방울
  for (const 물 of 물방울들) {
    물.vy += 420 * 초;
    물.x += 물.vx * 초;
    물.y += 물.vy * 초;
    원(물.x, 물.y, 물.r, "#7fdcf5");
  }
  물방울들 = 물방울들.filter((물) => 물.y < 크기 + 20);
}

// ---------- 소리 ----------
let 오디오 = null;
function 소리준비() {
  try {
    오디오 ??= new AudioContext();
    오디오.resume();
  } catch { /* 소리를 못 내는 브라우저에서도 게임은 된다 */ }
}

function 음(높이, 언제, 길이, 크기 = 0.15, 모양 = "sine", 끝높이 = 높이) {
  const t = 오디오.currentTime + 언제;
  const 악기 = 오디오.createOscillator();
  const 볼륨 = 오디오.createGain();
  악기.type = 모양;
  악기.frequency.setValueAtTime(높이, t);
  악기.frequency.exponentialRampToValueAtTime(끝높이, t + 길이);
  볼륨.gain.setValueAtTime(크기, t);
  볼륨.gain.exponentialRampToValueAtTime(0.001, t + 길이);
  악기.connect(볼륨).connect(오디오.destination);
  악기.start(t);
  악기.stop(t + 길이);
}

function 소리(이름) {
  if (!소리켜짐 || !오디오) return;
  if (이름 === "섞기") for (let i = 0; i < 14; i++) 음(500, 1.7 * (1 - Math.sqrt(1 - i / 14)), 0.04, 0.06, "square");
  if (이름 === "두근") for (let t = 0; t < 설정.두근두근시간 - 0.2; t += 0.45) { 음(90, t, 0.14, 0.5); 음(70, t + 0.16, 0.14, 0.4); }
  if (이름 === "통과") { 음(520, 0, 0.12); 음(780, 0.1, 0.2); }
  if (이름 === "발사") 음(200, 0, 0.25, 0.15, "triangle", 900);
  if (이름 === "퐁") { 음(900, 0, 0.18, 0.4, "triangle", 80); for (let i = 1; i < 8; i++) 음(400 + Math.random() * 900, i * 0.05, 0.08, 0.08); }
  if (이름 === "우승") [523, 659, 784, 1047].forEach((높이, i) => 음(높이, i * 0.13, 0.3));
}

// ---------- 시작 ----------
불러오기();
이름칸그리기();
선택표시();
requestAnimationFrame(그리기);
