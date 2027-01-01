// =====================================================
//  사다리 타기
//  아래 "게임 설정"을 바꾸면 게임이 달라져요!
//  글자는 꼭 "큰따옴표" 안에 쓰고, 끝의 쉼표(,)는 지우지 마세요.
// =====================================================

const 설정 = {
  사람수: 5,           // 처음에 나오는 사람 수
  최대사람수: 8,       // 가장 많이 할 수 있는 사람 수
  내려가는시간: 4,     // 사다리를 내려가는 시간(초). 클수록 두근두근!
  가로줄칸: 12,        // 가로줄이 놓일 수 있는 높이의 개수. 클수록 복잡해요
  가로줄확률: 0.45,    // 가로줄이 생길 확률. 0.1(적게) ~ 0.8(많이)

  // 처음에 적혀 있는 이름. 친구들 이름으로 바꿔 보세요!
  이름들: ["1번", "2번", "3번", "4번", "5번", "6번", "7번", "8번"],

  // 사람마다 쓰는 색깔
  색깔들: ["#d9480f", "#1c7c3c", "#1f5fd0", "#9c2fae", "#a86400", "#007a87", "#c2185b", "#5b6270"],

  // 내기 종류. 한 줄을 복사해서 새 내기를 만들 수 있어요!
  // 걸림: 걸리는 사람에게 나오는 글. 두 개를 쓰면 두 명이 걸려요.
  내기들: [
    { 이름: "간식 사기", 걸림: ["간식 사기"] },
    { 이름: "청소 당번", 걸림: ["청소 당번", "청소 당번"] },
    { 이름: "심부름", 걸림: ["심부름"] },
    { 이름: "순서 정하기", 걸림: ["1등", "2등", "3등", "4등", "5등", "6등", "7등", "8등"], 모두: true },
  ],
  안걸림: "통과",      // 걸리지 않은 사람에게 나오는 글
};

// ---------- 게임에서 기억할 것들 ----------
const $ = (id) => document.getElementById(id);
const 최소사람수 = 2;
let 이름칸 = [];       // 적힌 이름들
let 결과칸 = [];       // 적힌 결과들
let 고른내기 = 0;
let 직접고침 = false;  // 결과를 손으로 고쳤는지
let 사람들 = [];       // 게임 중인 사람: { 이름, 길, 도착, 진행, 상태 }
let 결과들 = [];       // 섞인 결과
let 가로줄 = [];       // { 칸, 높이 } : 칸번 세로줄과 그다음 세로줄을 잇는다
let 움직이는중 = false;
let 소리켜짐 = 읽기("sound") !== "off";

// 브라우저에 저장하고 읽기 (막혀 있어도 게임은 계속된다)
function 읽기(이름) {
  try { return localStorage.getItem("ladder-" + 이름); } catch { return null; }
}
function 저장(이름, 값) {
  try { localStorage.setItem("ladder-" + 이름, 값); } catch { /* 저장이 안 되면 넘어간다 */ }
}

// 글을 그대로 담은 화면 조각을 만든다
function 만들기(태그, 글, 색) {
  const 조각 = document.createElement(태그);
  조각.textContent = 글;
  if (색) 조각.style.setProperty("--c", 색);
  return 조각;
}
const 색 = (번호) => 설정.색깔들[번호 % 설정.색깔들.length];
const 기본이름 = (번호) => 설정.이름들[번호] || `${번호 + 1}번`;

// ---------- 첫 화면 ----------
function 내기결과(내기, 사람수) {
  // 모두 걸리면 재미없으니 적어도 한 명은 통과시킨다 (순서 정하기는 예외)
  const 걸림 = 내기.걸림.slice(0, 내기.모두 ? 사람수 : 사람수 - 1);
  while (걸림.length < 사람수) 걸림.push(설정.안걸림);
  return 걸림;
}

function 사람수바꾸기(새사람수) {
  while (이름칸.length < 새사람수) 이름칸.push(기본이름(이름칸.length));
  이름칸.length = 새사람수;
  const 새결과 = 내기결과(설정.내기들[고른내기], 새사람수);
  결과칸 = 직접고침 ? 새결과.map((글, i) => 결과칸[i] ?? 글) : 새결과;
  첫화면그리기();
}

function 첫화면그리기() {
  $("count").textContent = `${이름칸.length}명`;
  $("minus").disabled = 이름칸.length <= 최소사람수;
  $("plus").disabled = 이름칸.length >= 설정.최대사람수;

  $("names").replaceChildren(...이름칸.map((이름, i) => {
    const 칸 = 만들기("input", "", 색(i));
    칸.value = 이름;
    칸.maxLength = 6;
    칸.setAttribute("aria-label", `${i + 1}번째 사람 이름`);
    칸.onfocus = () => 칸.select();
    칸.oninput = () => { 이름칸[i] = 칸.value; };
    return 칸;
  }));

  $("bets").replaceChildren(...설정.내기들.map((내기, i) => {
    const 단추 = 만들기("button", 내기.이름);
    단추.type = "button";
    단추.setAttribute("aria-pressed", i === 고른내기 && !직접고침);
    단추.onclick = () => {
      고른내기 = i;
      직접고침 = false;
      결과칸 = 내기결과(내기, 이름칸.length);
      첫화면그리기();
      $("bets").children[i].focus();
    };
    return 단추;
  }));

  $("results").replaceChildren(...결과칸.map((글, i) => {
    const 칸 = 만들기("input", "");
    칸.value = 글;
    칸.maxLength = 10;
    칸.setAttribute("aria-label", `${i + 1}번째 결과`);
    칸.onfocus = () => 칸.select();
    칸.oninput = () => {
      결과칸[i] = 칸.value;
      직접고침 = true;
      for (const 단추 of $("bets").children) 단추.setAttribute("aria-pressed", false);
    };
    return 칸;
  }));
}

$("minus").onclick = () => 사람수바꾸기(이름칸.length - 1);
$("plus").onclick = () => 사람수바꾸기(이름칸.length + 1);
$("start").onclick = () => {
  이름칸 = 이름칸.map((이름, i) => 이름.trim() || 기본이름(i));
  결과칸 = 결과칸.map((글) => 글.trim() || 설정.안걸림);
  // 다음에 열었을 때 그대로 나오게 저장한다. 설정을 고치면 새 설정이 먼저다.
  저장("last", JSON.stringify({ 설정: JSON.stringify(설정), 이름칸, 결과칸, 고른내기, 직접고침 }));
  $("setup").hidden = true;
  $("play").hidden = false;
  새판();
  window.scrollTo(0, 0);
};

// ---------- 사다리 만들기 ----------
function 섞기(목록) {
  const 새목록 = [...목록];
  for (let i = 새목록.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [새목록[i], 새목록[j]] = [새목록[j], 새목록[i]];
  }
  return 새목록;
}

function 가로줄만들기(사람수) {
  let 줄들 = [];
  // 모든 세로줄 사이에 가로줄이 2개 이상 생길 때까지 다시 만든다
  for (let 시도 = 0; 시도 < 200; 시도++) {
    줄들 = [];
    for (let 높이 = 1; 높이 <= 설정.가로줄칸; 높이++) {
      for (let 칸 = 0; 칸 < 사람수 - 1; 칸++) {
        if (Math.random() < 설정.가로줄확률) {
          줄들.push({ 칸, 높이: 높이 / (설정.가로줄칸 + 1) });
          칸++; // 바로 옆 칸은 건너뛴다. 가로줄이 이어지면 길이 헷갈린다
        }
      }
    }
    const 충분 = [...Array(사람수 - 1).keys()].every((칸) => 줄들.filter((줄) => 줄.칸 === 칸).length >= 2);
    if (충분) break;
  }
  return 줄들;
}

// 위에서 내려가다가 가로줄을 만나면 반드시 건넌다
function 길찾기(출발) {
  let 칸 = 출발;
  const 길 = [[칸, 0]];
  for (const 줄 of 가로줄) {
    if (줄.칸 !== 칸 && 줄.칸 !== 칸 - 1) continue;
    길.push([칸, 줄.높이]);
    칸 = 줄.칸 === 칸 ? 칸 + 1 : 칸 - 1;
    길.push([칸, 줄.높이]);
  }
  길.push([칸, 1]);
  return { 길, 도착: 칸 };
}

function 새판() {
  결과들 = 섞기(결과칸);
  가로줄 = 가로줄만들기(이름칸.length);
  사람들 = 이름칸.map((이름, i) => ({ 이름, ...길찾기(i), 진행: 0, 상태: "대기" }));

  $("top").replaceChildren(...사람들.map((사람, i) => {
    const 단추 = 만들기("button", 사람.이름, 색(i));
    단추.type = "button";
    단추.onclick = () => 출발시키기([사람]);
    return 단추;
  }));
  $("bottom").replaceChildren(...결과들.map(() => 만들기("div", "?")));
  $("summary").replaceChildren();
  $("message").textContent = "이름을 누르면 한 명씩 내려가요";
  $("all").hidden = false;
  $("all").disabled = false;
  $("again").hidden = true;
  사다리그리기();
}

// ---------- 사다리 그리기 ----------
function 선(태그, 속성) {
  const 조각 = document.createElementNS("http://www.w3.org/2000/svg", 태그);
  for (const 이름 in 속성) 조각.setAttribute(이름, 속성[이름]);
  return 조각;
}

function 사다리그리기() {
  const 그림 = $("ladder");
  const 너비 = 그림.clientWidth;
  const 높이 = 그림.clientHeight;
  const 가로 = (칸) => ((칸 + 0.5) * 너비) / 사람들.length;
  const 세로 = (비율) => 8 + 비율 * (높이 - 16);
  그림.setAttribute("viewBox", `0 0 ${너비} ${높이}`);
  그림.replaceChildren();

  사람들.forEach((_, 칸) => 그림.append(선("line", { class: "wood", x1: 가로(칸), x2: 가로(칸), y1: 세로(0), y2: 세로(1) })));
  for (const 줄 of 가로줄) {
    그림.append(선("line", { class: "wood", x1: 가로(줄.칸), x2: 가로(줄.칸 + 1), y1: 세로(줄.높이), y2: 세로(줄.높이) }));
  }
  사람들.forEach((사람, i) => {
    사람.자국 = 선("polyline", { class: "trail", stroke: 색(i), points: 사람.길.map(([칸, 비율]) => `${가로(칸)},${세로(비율)}`).join(" ") });
    사람.공 = 선("circle", { class: "runner", r: 11, fill: 색(i) });
    그림.append(사람.자국);
    사람.길이 = 사람.자국.getTotalLength();
    사람.자국.setAttribute("stroke-dasharray", `${사람.길이} ${사람.길이}`);
  });
  그림.append(...사람들.map((사람) => 사람.공)); // 공은 선보다 위에 보이게
  사람들.forEach(움직임그리기);
}

function 움직임그리기(사람) {
  const 간거리 = 사람.길이 * 사람.진행;
  const 점 = 사람.자국.getPointAtLength(간거리);
  사람.자국.setAttribute("stroke-dashoffset", 사람.길이 - 간거리);
  사람.자국.style.display = 사람.진행 > 0 ? "" : "none";
  사람.공.setAttribute("cx", 점.x);
  사람.공.setAttribute("cy", 점.y);
  사람.공.style.display = 사람.상태 === "이동" ? "" : "none";
}

// 화면 크기가 바뀌면 사다리도 다시 그린다
new ResizeObserver(() => { if (!$("play").hidden) 사다리그리기(); }).observe($("ladder"));

// ---------- 내려가기 ----------
function 출발시키기(출발할사람들) {
  const 가장긴길 = Math.max(...사람들.map((사람) => 사람.길이));
  for (const 사람 of 출발할사람들) {
    if (사람.상태 !== "대기") continue;
    사람.상태 = "이동";
    사람.출발시각 = performance.now();
    // 길이 길수록 조금 늦게 도착한다
    사람.걸릴시간 = Math.max(0.1, 설정.내려가는시간) * 1000 * (0.7 + (0.3 * 사람.길이) / 가장긴길);
    $("top").children[사람들.indexOf(사람)].disabled = true;
  }
  $("all").disabled = !사람들.some((사람) => 사람.상태 === "대기");
  $("message").textContent = "두근두근…";
  삑(440, 0.08);
  if (!움직이는중) {
    움직이는중 = true;
    requestAnimationFrame(매순간);
  }
}

function 매순간() {
  const 지금 = performance.now();
  for (const 사람 of 사람들) {
    if (사람.상태 !== "이동") continue;
    사람.진행 = Math.min(1, Math.max(0, (지금 - 사람.출발시각) / 사람.걸릴시간));
    if (사람.진행 === 1) 도착(사람);
    움직임그리기(사람);
  }
  움직이는중 = 사람들.some((사람) => 사람.상태 === "이동");
  if (움직이는중) requestAnimationFrame(매순간);
}

function 도착(사람) {
  const 번호 = 사람들.indexOf(사람);
  const 결과 = 결과들[사람.도착];
  // 순서 정하기처럼 통과가 없는 판은 빨갛게 칠하지 않는다
  const 걸렸다 = 결과 !== 설정.안걸림 && 결과들.includes(설정.안걸림);
  사람.결과 = 결과;
  사람.걸렸다 = 걸렸다;
  사람.상태 = "도착";

  const 칸 = $("bottom").children[사람.도착];
  칸.textContent = 결과;
  칸.style.setProperty("--c", 색(번호));
  칸.classList.add("open");
  칸.classList.toggle("hit", 걸렸다);

  // 결과 목록은 첫 화면에 적은 결과 순서대로 보여 준다
  const 끝난사람들 = 사람들.filter((한명) => 한명.상태 === "도착");
  끝난사람들.sort((가, 나) => 결과칸.indexOf(가.결과) - 결과칸.indexOf(나.결과));
  $("summary").replaceChildren(...끝난사람들.map((한명) => {
    const 줄 = 만들기("li", "", 색(사람들.indexOf(한명)));
    줄.append(만들기("span", 한명.이름), 만들기("b", 한명.결과));
    줄.classList.toggle("hit", 한명.걸렸다);
    return 줄;
  }));

  $("message").textContent = `${사람.이름}: ${결과}`;
  삑(걸렸다 ? 200 : 780, 걸렸다 ? 0.45 : 0.15);

  if (사람들.every((한명) => 한명.상태 === "도착")) {
    $("message").textContent = "결과가 모두 나왔어요!";
    $("all").hidden = true;
    $("again").hidden = false;
  }
}

$("all").onclick = () => 출발시키기(사람들);
$("again").onclick = () => { 새판(); window.scrollTo(0, 0); };
$("back").onclick = () => {
  사람들 = []; // 내려가던 사람이 있으면 멈춘다
  $("play").hidden = true;
  $("setup").hidden = false;
  첫화면그리기();
  window.scrollTo(0, 0);
};

// ---------- 소리 ----------
let 오디오;
function 삑(음높이, 길이) {
  if (!소리켜짐) return;
  try {
    오디오 ??= new AudioContext();
    const 소리 = 오디오.createOscillator();
    const 크기 = 오디오.createGain();
    const 지금 = 오디오.currentTime;
    소리.type = "triangle";
    소리.frequency.value = 음높이;
    크기.gain.setValueAtTime(0.15, 지금);
    크기.gain.exponentialRampToValueAtTime(0.001, 지금 + 길이);
    소리.connect(크기).connect(오디오.destination);
    소리.start();
    소리.stop(지금 + 길이);
  } catch { /* 소리가 안 나도 게임은 계속된다 */ }
}
function 소리표시() { $("sound").textContent = 소리켜짐 ? "🔊 소리 켜짐" : "🔇 소리 꺼짐"; }
$("sound").onclick = () => {
  소리켜짐 = !소리켜짐;
  저장("sound", 소리켜짐 ? "on" : "off");
  소리표시();
};

// ---------- 시작 ----------
function 지난번불러오기() {
  try {
    const 지난번 = JSON.parse(읽기("last"));
    if (지난번.설정 !== JSON.stringify(설정)) return false;
    ({ 이름칸, 결과칸, 고른내기, 직접고침 } = 지난번);
    return true;
  } catch { return false; }
}
소리표시();
if (지난번불러오기()) 첫화면그리기();
else 사람수바꾸기(설정.사람수);
