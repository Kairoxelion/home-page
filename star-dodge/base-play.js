// =====================================================
//  격납고 4/4 - 돌아다니기, 시설 이용, 탑승과 출격
//  게임은 "우주"와 "격납고" 두 장면을 오간다. 격납고중이 true면 격납고 장면만 움직이고 그린다
// =====================================================

let 격납고중 = false;
let 연출 = null;       // 출격이나 복귀처럼 저절로 흘러가는 장면. null이면 직접 움직인다
let 열린메뉴 = null;   // "정비", "상점", "임무"
let 격납고준비됨 = false;
const 격납고엔진 = { 힘: 0, 부스트: false }; // snd-mix.js가 이 값을 보고 엔진 소리를 낸다
const 눈 = { 방위: 0, 고도: -0.16, 거리: 4.2, 지금거리: 4.2, 섞임: 0, 시작: new THREE.Vector3(), 시작회전: new THREE.Quaternion() };
const 걷기키 = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const 걷기눌림 = new Set(), 막대조작 = { id: null, x: 0, y: 0, 시작x: 0, 시작y: 0 }, 시점손 = { id: null, x: 0, y: 0 };
let 점프누름 = -1, 게이트열림 = 0;

// ---------- 드나들기 ----------
function 어둡게(할일) { // 화면을 잠깐 어둡게 하고 장면을 바꾼다
  $("fade").classList.add("show");
  setTimeout(() => { 할일(); setTimeout(() => $("fade").classList.remove("show"), 60); }, 260);
}
function 격납고준비하기() {
  if (!격납고준비됨) {
    격납고준비됨 = true;
    배세우기(); 전시하기(); 배그리기();
    카메라.position.set(0, 0, 0); 방하늘옮기기();
    // 금속에 비칠 격납고의 모습을 둘레 사방으로 한 번 찍어 둔다
    격납고.position.y = -5;
    격납고.environment = 비침기계.fromScene(격납고, 0.02, 0.3, 400).texture;
    격납고.position.y = 0;
  }
}
function 격납고들어가기(복귀 = false) {
  소리준비();
  효과음("시작");
  어둡게(() => {
    격납고중 = true; 상태 = "격납고"; 스테이지 = 1;
    물건들 = []; 잔상들 = []; 폭풍끝내기(); 성운농도 = 성운남은시간 = 0;
    온거리.set(0, 0, 0); 충격들.length = 0; 파동들 = []; 우주선모델.visible = false;
    아이템초기화();
    손떼기();
    $("panel").hidden = true; $("banner").classList.remove("show");
    $("game").classList.add("hangar");
    분위기바꾸기(1);
    격납고준비하기();
    배세우기(); 전시하기();
    Object.assign(배, { 열림: 0, 힘: 0, 다리: 1, 사다리나옴: 1 });
    배.묶음.position.set(배자리.x, 배자리.y, 배자리.z); 배.묶음.rotation.set(0, 0, 0);
    Object.assign(사람, { vx: 0, vy: 0, vz: 0, y: 0, 보이는y: 0, 땅: true, 빠르기: 0, 오르기: 0, 앉기: 0, 공중: 0, 눌림: 0, 고개: 0, 고개위: 0, 손짓: 0 });
    사람모델.visible = true;
    게이트열림 = 0; 눈.섞임 = 0;
    if (복귀) { Object.assign(사람, { x: -3.2, z: -9.2, 방향: 2.3 }); 눈.방위 = 2.3 + Math.PI * 0.85; 연출시작("복귀"); }
    else {
      Object.assign(사람, { x: -12, z: 40.5, 방향: 0 }); 눈.방위 = -0.22; 눈.고도 = -0.12;
      연출 = null;
      카메라.position.set(-26, 15, 38); 카메라.lookAt(0, 3, -16); 시점섞기(3.2); // 높은 곳에서 내려다보다가 주인공에게 다가간다
      알리기("별빛 기지<br><b>격납고</b><small>우주선으로 가서 타면 출격해요</small>");
    }
    크레딧그리기(); 임무표시();
    메뉴안내(); 마우스잡기();
  });
}
function 격납고나가기() {
  격납고중 = false; 연출 = null;
  격납고엔진.힘 = 0; 격납고엔진.부스트 = false;
  $("game").classList.remove("hangar", "cinema");
  $("use").hidden = true;
  if (document.pointerLockElement) document.exitPointerLock();
  걷기눌림.clear();
  우주선모델.visible = true;
  앞장.있음 = false;
}
function 시점섞기(빠르기) { 눈.섞임 = 1; 눈.섞임시간 = 빠르기; 눈.시작.copy(카메라.position); 눈.시작회전.copy(카메라.quaternion); 눈.시작시야 = 카메라.fov; }

// ---------- 조작 ----------
const 움직일수있나 = () => 격납고중 && !연출 && !열린메뉴;
function 마우스잡기() { // 마우스를 화면 안에 붙잡아 두면 끝없이 돌려 볼 수 있다 (Esc로 풀기)
  if (손가락기기 || !움직일수있나() || document.pointerLockElement) return;
  try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* 못 잡으면 끌어서 돌린다 */ }
}
window.addEventListener("keydown", (e) => {
  if (!격납고중) return;
  if (연출) { if (["Space", "Enter", "Escape"].includes(e.code) && !e.repeat) { e.preventDefault(); 연출건너뛰기(); } return; }
  if (열린메뉴) { if ((e.code === "Escape" || e.code === "KeyE") && !e.repeat) { e.preventDefault(); 메뉴닫기(); } return; }
  if (걷기키[e.code] || e.code.startsWith("Shift")) 걷기눌림.add(e.code);
  else if (e.code === "Space") { if (!e.repeat) 점프누름 = 0.14; }
  else if (e.code === "KeyE") { if (!e.repeat) 이용하기(); }
  else return;
  e.preventDefault();
});
window.addEventListener("keyup", (e) => 걷기눌림.delete(e.code));
window.addEventListener("blur", () => { 걷기눌림.clear(); 막대놓기(); 시점손.id = null; });
function 시점돌리기(dx, dy, 세기) { 눈.방위 -= dx * 세기; 눈.고도 = Math.max(-1.15, Math.min(0.55, 눈.고도 - dy * 세기)); }
function 막대놓기() { 막대조작.id = null; 막대조작.x = 막대조작.y = 0; $("joy").classList.remove("on"); }
canvas.addEventListener("pointerdown", (e) => {
  if (!격납고중) return;
  if (연출) { 연출건너뛰기(); return; }
  if (e.pointerType === "mouse") { if (document.pointerLockElement) return; 마우스잡기(); 시점손.id = e.pointerId; 시점손.x = e.clientX; 시점손.y = e.clientY; return; }
  canvas.setPointerCapture(e.pointerId);
  const 칸 = canvas.getBoundingClientRect(), x = e.clientX - 칸.left, y = e.clientY - 칸.top;
  if (x < 칸.width * 0.45 && 막대조작.id === null) { // 왼쪽: 가상 조이스틱. 누른 곳이 가운데가 된다
    Object.assign(막대조작, { id: e.pointerId, 시작x: e.clientX, 시작y: e.clientY });
    $("joy").style.left = x + "px"; $("joy").style.top = y + "px"; $("joy").classList.add("on");
    $("joy").firstElementChild.style.transform = "";
  } else if (시점손.id === null) Object.assign(시점손, { id: e.pointerId, x: e.clientX, y: e.clientY });
});
canvas.addEventListener("pointermove", (e) => {
  if (!격납고중) return;
  if (document.pointerLockElement === canvas) { if (움직일수있나()) 시점돌리기(e.movementX, e.movementY, 0.0023); return; }
  if (e.pointerId === 막대조작.id) {
    let x = (e.clientX - 막대조작.시작x) / 58, y = -(e.clientY - 막대조작.시작y) / 58;
    const 길이 = Math.hypot(x, y); if (길이 > 1) { x /= 길이; y /= 길이; }
    막대조작.x = x; 막대조작.y = y;
    $("joy").firstElementChild.style.transform = `translate(${x * 42}px, ${-y * 42}px)`;
  } else if (e.pointerId === 시점손.id) {
    if (움직일수있나()) 시점돌리기(e.clientX - 시점손.x, e.clientY - 시점손.y, e.pointerType === "mouse" ? 0.004 : 0.0062);
    시점손.x = e.clientX; 시점손.y = e.clientY;
  }
});
for (const 이름 of ["pointerup", "pointercancel"]) window.addEventListener(이름, (e) => { if (e.pointerId === 막대조작.id) 막대놓기(); if (e.pointerId === 시점손.id) 시점손.id = null; });
canvas.addEventListener("wheel", (e) => { if (격납고중) 눈.거리 = Math.max(2.4, Math.min(7.5, 눈.거리 + Math.sign(e.deltaY) * 0.4)); }, { passive: true });
$("jump").addEventListener("pointerdown", (e) => { e.preventDefault(); 점프누름 = 0.14; });
$("use").addEventListener("click", () => { $("use").blur(); 이용하기(); });
$("skip").addEventListener("click", () => 연출건너뛰기());

// ---------- 충돌 ----------
const 사람반지름 = 0.36, 사람키 = 1.84, 오를수있는턱 = 0.42;
{ // 우주선의 몸통, 엔진, 착륙 다리도 통과할 수 없다
  const { x, y, z } = 배자리, s = 배크기;
  막기(x, y + 0.1 * s, z - 0.35 * s, 0.7 * s, 0.75 * s, 3.3 * s);
  for (const 쪽 of [-1, 1]) { 막기(x + 쪽 * 0.52 * s, y, z + 0.5 * s, 0.56 * s, 0.56 * s, 2.3 * s); 막기(x + 쪽 * 1.1 * s, y, z + 0.6 * s, 0.9 * s, 0.1 * s, 1.1 * s); 막기(x + 쪽 * 0.52 * s, 1, z + 0.75 * s, 0.4, 2, 0.4); }
  막기(x, 1, z - 1.05 * s, 0.4, 2, 0.4);
}
function 밀어내기(p) {
  for (const [x0, x1, y0, y1, z0, z1] of 방상자들) {
    if (p.y + 오를수있는턱 >= y1 || p.y + 사람키 <= y0) continue;
    const cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= 사람반지름) continue;
    if (d > 1e-5) { p.x = cx + (dx / d) * 사람반지름; p.z = cz + (dz / d) * 사람반지름; }
    else { // 상자 안쪽에 들어와 있으면 가장 가까운 면으로 밀어낸다
      const 벽들 = [[p.x - x0, -1, 0], [x1 - p.x, 1, 0], [p.z - z0, 0, -1], [z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
      p.x += 벽들[1] * (벽들[0] + 사람반지름); p.z += 벽들[2] * (벽들[0] + 사람반지름);
    }
  }
  p.x = Math.max(방벽.왼 + 0.75, Math.min(방벽.오른 - 0.95, p.x)); p.z = Math.max(방벽.앞 + 0.6, Math.min(방벽.뒤 - 0.8, p.z));
}
function 딛는높이(x, z, y) {
  let 높이 = 0;
  for (const [x0, x1, , y1, z0, z1] of 방상자들) if (y1 > 높이 && y1 <= y + 오를수있는턱 && x > x0 - 0.16 && x < x1 + 0.16 && z > z0 - 0.16 && z < z1 + 0.16) 높이 = y1;
  return 높이;
}
// 카메라와 사람 사이를 벽이 가리면 카메라를 앞으로 당긴다
function 시선막힘(ax, ay, az, dx, dy, dz, 길이) {
  let 가까운 = 길이;
  const 검사 = (x0, x1, y0, y1, z0, z1, 두께) => {
    let t0 = 0, t1 = 가까운;
    for (const [a, d, 작은, 큰] of [[ax, dx, x0 - 두께, x1 + 두께], [ay, dy, y0 - 두께, y1 + 두께], [az, dz, z0 - 두께, z1 + 두께]]) {
      if (Math.abs(d) < 1e-6) { if (a < 작은 || a > 큰) return; continue; }
      let p = (작은 - a) / d, q = (큰 - a) / d; if (p > q) [p, q] = [q, p];
      t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) return;
    }
    if (t0 > 0) 가까운 = Math.min(가까운, t0);
  };
  for (const b of 방상자들) 검사(...b, 0.16);
  for (const [a, d, 작은, 큰] of [[ax, dx, 방벽.왼 + 0.3, 방벽.오른 - 0.5], [ay, dy, 0.16, 16.5], [az, dz, 방벽.앞 - 0.8, 방벽.뒤 - 0.4]]) if (Math.abs(d) > 1e-6) 가까운 = Math.min(가까운, Math.max(0.3, ((d > 0 ? 큰 : 작은) - a) / d));
  return 가까운;
}

// ---------- 걷고 뛰고 점프하기 ----------
function 사람움직이기(dt) {
  const s = 사람;
  let mx = 막대조작.x, my = 막대조작.y, 달리기 = Math.hypot(mx, my) > 0.92;
  if (움직일수있나()) for (const 키 of 걷기눌림) { if (걷기키[키]) { mx += 걷기키[키][0]; my += 걷기키[키][1]; } else 달리기 = true; }
  else mx = my = 0;
  const 길이 = Math.hypot(mx, my), 세기 = Math.min(1, 길이), 최고 = 달리기 ? 뛰는빠르기 : 걷는빠르기, sy = Math.sin(눈.방위), cy = Math.cos(눈.방위);
  if (길이 > 0.08) { mx /= 길이; my /= 길이; } else mx = my = 0;
  const 갈x = (-sy * my + cy * mx) * 최고 * 세기, 갈z = (-cy * my - sy * mx) * 최고 * 세기, 반응 = !s.땅 ? 2.5 : mx || my ? 9 : 11;
  s.vx = 부드럽게(s.vx, 갈x, 반응, dt); s.vz = 부드럽게(s.vz, 갈z, 반응, dt);
  if (mx || my) { // 가는 쪽으로 몸을 부드럽게 돌린다
    const 차 = 각도차(Math.atan2(-갈x, -갈z), s.방향), 돈 = 차 * (1 - Math.exp(-(s.땅 ? 10 : 4) * dt));
    s.방향 += 돈; s.돌기 = 부드럽게(s.돌기, 돈 / Math.max(dt, 1e-3), 10, dt); s.고개 = 부드럽게(s.고개, 가두기(차 * 0.7, 0.9), 12, dt);
  } else { // 서 있을 때는 카메라가 보는 쪽을 고개만 돌려 쳐다본다
    const 차 = 각도차(눈.방위, s.방향); s.돌기 = 부드럽게(s.돌기, 0, 8, dt); s.고개 = 부드럽게(s.고개, Math.abs(차) < 1.9 ? 가두기(차 * 0.65, 0.95) : 0, 4, dt);
  }
  s.고개위 = 부드럽게(s.고개위, 가두기(눈.고도 * 0.5, 0.4), 4, dt);
  점프누름 -= dt;
  if (점프누름 > 0 && s.땅 && 움직일수있나()) { 점프누름 = -1; s.vy = 5.1; s.땅 = false; 효과음("점프", { 길: "환경" }); }
  // 한 번에 조금씩 움직여서 얇은 벽도 뚫지 않는다
  const 전x = s.x, 전z = s.z, n = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vz) * dt) / 0.12));
  for (let i = 0; i < n; i++) { s.x += (s.vx * dt) / n; s.z += (s.vz * dt) / n; 밀어내기(s); }
  const 바닥 = 딛는높이(s.x, s.z, s.y);
  if (s.땅) { if (바닥 < s.y - 0.5) { s.땅 = false; s.vy = 0; } else s.y = 바닥; }
  else {
    const 전y = s.y;
    s.vy -= 13.5 * dt; s.y += s.vy * dt;
    if (s.vy > 0) for (const [x0, x1, y0, , z0, z1] of 방상자들) if (전y + 사람키 <= y0 && s.y + 사람키 > y0 && s.x > x0 - 0.2 && s.x < x1 + 0.2 && s.z > z0 - 0.2 && s.z < z1 + 0.2) { s.y = y0 - 사람키; s.vy = 0; }
    if (s.y <= 바닥) { s.y = 바닥; s.땅 = true; s.눌림 = Math.min(0.24, Math.max(0.05, -s.vy * 0.026)); 효과음("착지", { 길: "환경", 크기: Math.min(1.3, -s.vy / 5) }); s.vy = 0; }
  }
  // 벽에 막혀 제자리걸음을 하지 않도록 실제로 움직인 만큼만 걷는다
  s.빠르기 = 부드럽게(s.빠르기, dt > 0 ? Math.min(뛰는빠르기, Math.hypot(s.x - 전x, s.z - 전z) / dt) : 0, 14, dt);
  s.손짓 = 부드럽게(s.손짓, 상점로봇.인사 > 0 && s.빠르기 < 0.3 ? 1 : 0, 5, dt);
}

// ---------- 카메라 ----------
const 눈자리 = new THREE.Vector3(), 눈표적 = new THREE.Vector3(), 눈회전 = new THREE.Quaternion(), 위로벡터 = new THREE.Vector3(0, 1, 0);
function 카메라놓기(자리, 표적, 시야) {
  카메라.position.copy(자리);
  카메라.quaternion.setFromRotationMatrix(보기행렬.lookAt(자리, 표적, 위로벡터));
  시야맞추기(시야);
}
function 시야맞추기(시야) {
  const 맞춤 = 카메라.aspect < 1 ? 시야 * 1.28 : 시야;
  if (Math.abs(카메라.fov - 맞춤) > 0.01) { 카메라.fov = 맞춤; 카메라.updateProjectionMatrix(); }
}
function 사람카메라(dt) {
  const c = Math.cos(눈.고도), dx = Math.sin(눈.방위) * c, dy = -Math.sin(눈.고도), dz = Math.cos(눈.방위) * c, 옆 = 카메라.aspect < 1 ? 0.15 : 0.5;
  눈표적.set(사람.x, 사람.보이는y + 1.5, 사람.z);
  const 옆길 = 시선막힘(눈표적.x, 눈표적.y, 눈표적.z, Math.cos(눈.방위), 0, -Math.sin(눈.방위), 옆 + 0.2) - 0.2;
  눈표적.x += Math.cos(눈.방위) * Math.max(0, 옆길); 눈표적.z -= Math.sin(눈.방위) * Math.max(0, 옆길);
  const 막힘 = 시선막힘(눈표적.x, 눈표적.y, 눈표적.z, dx, dy, dz, 눈.거리);
  눈.지금거리 = 막힘 < 눈.지금거리 ? 막힘 : 부드럽게(눈.지금거리, 막힘, 5, dt); // 가려지면 바로 당기고, 풀리면 천천히 물러난다
  const 달림 = 계단(사람.빠르기, 3.5, 6.6);
  눈자리.copy(눈표적).add(임시축.set(dx, dy, dz).multiplyScalar(눈.지금거리));
  눈회전.setFromRotationMatrix(보기행렬.lookAt(눈자리, 눈표적, 위로벡터));
  let 시야 = 58 + 달림 * 6;
  if (눈.섞임 > 0) {
    눈.섞임 = Math.max(0, 눈.섞임 - dt / 눈.섞임시간);
    const t = 1 - 눈.섞임, k = t * t * (3 - 2 * t);
    눈자리.lerpVectors(눈.시작, 임시자리.copy(눈자리), k); 눈회전.slerpQuaternions(눈.시작회전, 임시회전.copy(눈회전), k); 시야 = 섞기(50, 시야, k);
  }
  카메라.position.copy(눈자리); 카메라.quaternion.copy(눈회전); 시야맞추기(시야);
  사람모델.visible = 눈.지금거리 > 0.75 || 눈.섞임 > 0;
}

// ---------- 가까이 가면 쓸 수 있는 시설 ----------
const 시설들 = [
  { x: -21.3, z: -22, r: 2.6, 글: "정비 구역 이용하기", 쓰기: () => 메뉴열기("정비") },
  { x: -25.3, z: 14, r: 2.8, 글: "부품 상점 이용하기", 쓰기: () => 메뉴열기("상점") },
  { x: 0, z: 20, r: 3.9, 글: "임무 고르기", 쓰기: () => 메뉴열기("임무") },
  { x: -1.6, z: -10.3, r: 3, 글: "우주선에 타고 출격하기", 쓰기: () => 연출시작("출격") },
  { x: 34.4, z: -25, r: 1.8, 글: "망원경으로 우주 보기", 쓰기: () => 연출시작("망원경") },
  ...전시들.map((칸) => ({ x: 칸.x, z: 칸.z - 6.2, r: 2.6, get 글() { return `${칸.이름} 살펴보기`; }, 쓰기: () => 메뉴열기("상점", "우주선") })),
];
// 시설 앞 바닥에는 빛나는 고리가 있다
const 시설고리 = 시설들.slice(0, 4).map(({ x, z }, i) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 0.9, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 밝은색(["#ffb060", "#60f5e8", "#6fc0ff", "#ffd060"][i], 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.set([-19.7, -23.7, 0, -2.5][i], 0.025, [-22, 14, 23.1, -10.35][i]);
  격납고.add(m);
  return m;
});
let 가까운시설 = null;
function 시설찾기() {
  let 최고 = null, 거리 = 99;
  if (움직일수있나()) for (const 곳 of 시설들) { const d = Math.hypot(사람.x - 곳.x, 사람.z - 곳.z); if (d < 곳.r + 0.4 && d - 곳.r < 거리) { 거리 = d - 곳.r; 최고 = 곳; } }
  if (최고 === 가까운시설) return;
  가까운시설 = 최고;
  $("use").hidden = !최고;
  if (최고) { $("use").innerHTML = `<kbd>${손가락기기 ? "👆" : "E"}</kbd> ${최고.글}`; 효과음("올림"); }
}
function 이용하기() { if (움직일수있나() && 가까운시설) { const 곳 = 가까운시설; 효과음("딸깍"); 곳.쓰기(); } }

// ---------- 메뉴: 정비, 상점, 임무 ----------
let 메뉴쪽 = "";
function 크레딧그리기() { $("money").textContent = `◈ ${기지.크레딧.toLocaleString()}`; }
function 임무표시() { const 임무 = 임무들[기지.임무]; $("mission").textContent = 임무 ? `${임무.그림} ${기지.임무}: ${임무.설명}` : 격납고중 ? "임무 단말기에서 임무를 골라 보세요" : ""; }
function 메뉴안내() { $("howto").textContent = 손가락기기 ? "왼쪽을 밀어 걷기(끝까지 밀면 달리기), 오른쪽을 밀어 둘러보기" : "WASD 걷기 · Shift 달리기 · Space 점프 · 마우스 둘러보기(안 되면 화면 클릭) · E 이용하기 · Esc 마우스 풀기"; }
function 메뉴열기(이름, 쪽 = "") {
  열린메뉴 = 이름;
  메뉴쪽 = 쪽 || { 정비: "강화", 상점: "우주선", 임무: "임무" }[이름];
  걷기눌림.clear(); 막대놓기();
  if (document.pointerLockElement) document.exitPointerLock();
  $("desk").hidden = false;
  메뉴그리기();
  $("desk").querySelector("button")?.focus();
  효과음("화면켜짐");
}
function 메뉴닫기() {
  if (!열린메뉴) return;
  열린메뉴 = null;
  $("desk").hidden = true;
  효과음("딸깍");
  마우스잡기();
}
const 퍼센트 = (v) => `+${Math.round(v * 100)}%`;
function 우주선특징(이름) {
  const s = 우주선들[이름], 글 = [];
  if (s.목숨) 글.push(`목숨 +${s.목숨}`); if (s.부스트) 글.push(`부스트 ${퍼센트(s.부스트)}`); if (s.회전) 글.push(`회전 ${퍼센트(s.회전)}`); if (s.크레딧) 글.push(`크레딧 ${퍼센트(s.크레딧)}`);
  return 글.join(" · ") || "기본 성능";
}
// 카드 하나: 그림, 이름, 설명, 효과, 단추
const 카드 = (그림, 이름, 설명, 효과, 단추글, 할일, { 꺼짐 = false, 고름 = false, 더 = "" } = {}) => `<article class="${고름 ? "on" : ""}"><span class="pic">${그림}</span><div><b>${이름}</b><p>${설명}</p><p class="stat">${효과}</p>${더}</div>
  <button type="button" data-do="${할일}" ${꺼짐 ? "disabled" : ""}>${단추글}</button></article>`;
const 값글 = (값) => `◈ ${값}`;
function 메뉴그리기() {
  const 쪽들 = { 정비: ["강화", "부품 교체"], 상점: ["우주선", "부품"], 임무: [] }[열린메뉴], 돈 = 기지.크레딧;
  let 속 = "", 안내 = "";
  if (메뉴쪽 === "강화") {
    안내 = "강화는 어느 우주선을 타도 그대로 이어져요.";
    for (const [이름, 정보] of Object.entries(강화들)) {
      const 단계 = 기지.강화[이름], 끝 = 단계 >= 강화값.length, 값 = 강화값[단계];
      const 칸들 = `<div class="lv" aria-label="${단계}단계">${강화값.map((_, i) => `<i class="${i < 단계 ? "on" : ""}"></i>`).join("")}</div>`;
      속 += 카드(정보.그림, 이름, 정보.설명, 끝 ? `${정보.글(강화효과(이름))} (최고 단계)` : `${단계 ? 정보.글(강화효과(이름)) : "지금은 효과 없음"} → ${정보.글(강화효과(이름, 단계 + 1))}`, 끝 ? "완료" : 값글(값), `강화|${이름}`, { 꺼짐: 끝 || 돈 < 값, 더: 칸들 });
    }
  } else if (메뉴쪽 === "부품 교체") {
    안내 = "가진 부품을 끼워요. 새 부품은 부품 상점에서 팔아요.";
    for (const [자리, 목록] of Object.entries(부품들)) {
      속 += `<h3>${부품자리이름[자리]}</h3>`;
      for (const [이름, 정보] of Object.entries(목록)) if (기지.가진부품.includes(이름)) { const 낌 = 기지.장착[자리] === 이름; 속 += 카드(정보.그림, 이름, 정보.설명, "", 낌 ? "장착 중" : "끼우기", `장착|${자리}|${이름}`, { 꺼짐: 낌, 고름: 낌 }); }
    }
  } else if (메뉴쪽 === "우주선") {
    안내 = "전시 구역에서 실물을 볼 수 있어요.";
    for (const [이름, 정보] of Object.entries(우주선들)) {
      const 가짐 = 기지.가진우주선.includes(이름), 탐 = 기지.우주선 === 이름;
      속 += 카드("🛸", 이름, 정보.설명, 우주선특징(이름), 탐 ? "타는 중" : 가짐 ? "이 우주선 타기" : 값글(정보.값), `${가짐 ? "타기" : "우주선"}|${이름}`, { 꺼짐: 탐 || (!가짐 && 돈 < 정보.값), 고름: 탐 });
    }
  } else if (메뉴쪽 === "부품") {
    안내 = "산 부품은 바로 끼워져요. 정비 구역에서 바꿀 수 있어요.";
    for (const [자리, 목록] of Object.entries(부품들)) {
      속 += `<h3>${부품자리이름[자리]}</h3>`;
      for (const [이름, 정보] of Object.entries(목록)) if (정보.값) { const 가짐 = 기지.가진부품.includes(이름); 속 += 카드(정보.그림, 이름, 정보.설명, "", 가짐 ? "보유 중" : 값글(정보.값), `부품|${자리}|${이름}`, { 꺼짐: 가짐 || 돈 < 정보.값, 고름: 가짐 }); }
    }
  } else {
    안내 = "하나를 고르고 출격하세요. 한 번의 비행에서 해내면 보상을 받아요.";
    for (const [이름, 정보] of Object.entries(임무들)) {
      const 해냄 = 기지.해낸임무.includes(이름), 맡음 = 기지.임무 === 이름;
      속 += 카드(정보.그림, `${이름}${해냄 ? " ✅" : ""}`, 정보.설명, `보상 ${값글(Math.round(정보.보상 * (해냄 ? 보상설정.다시한임무 : 1)))}${해냄 ? " (다시 하기)" : ""}`, 맡음 ? "취소하기" : "맡기", `임무|${이름}`, { 고름: 맡음 });
    }
  }
  const 전 = $("desk").querySelector(".list"), 내린만큼 = 전 && 전.dataset.쪽 === 메뉴쪽 ? 전.scrollTop : 0;
  $("desk").innerHTML = `<div class="box"><header><h2>${{ 정비: "🔧 정비 구역", 상점: "🛒 부품 상점", 임무: "📋 임무 단말기" }[열린메뉴]}</h2><span class="cash">◈ ${돈.toLocaleString()}</span><button type="button" data-do="닫기" aria-label="닫기">✕</button></header>
    ${쪽들.length ? `<nav>${쪽들.map((이름) => `<button type="button" data-do="쪽|${이름}" aria-pressed="${이름 === 메뉴쪽}">${이름}</button>`).join("")}</nav>` : ""}<p class="tip">${안내}</p><div class="list" data-쪽="${메뉴쪽}">${속}</div></div>`;
  $("desk").querySelector(".list").dataset.쪽 = 메뉴쪽;
  $("desk").querySelector(".list").scrollTop = 내린만큼;
  크레딧그리기();
}
$("desk").addEventListener("click", (e) => {
  if (e.target === $("desk")) { 메뉴닫기(); return; }
  const 단추 = e.target.closest("button[data-do]");
  if (!단추) return;
  const 할일 = 단추.dataset.do, [무엇, a, b] = 할일.split("|");
  if (무엇 === "닫기") { 메뉴닫기(); return; }
  if (무엇 === "쪽") 메뉴쪽 = a;
  else if (무엇 === "강화" && 강화하기(a)) { 효과음("강화음", { 높이: 0.9 + 기지.강화[a] * 0.08 }); 불꽃튀기기(); }
  else if (무엇 === "장착") { 기지.장착[a] = b; 기지저장(); 효과음("끼움"); 불꽃튀기기(); }
  else if (무엇 === "우주선" && 우주선사기(a)) { 효과음("계산"); 음계([523, 659, 784, 1047], 0.09); 우주선타기(a); }
  else if (무엇 === "타기") { 우주선타기(a); 효과음("끼움"); }
  else if (무엇 === "부품" && 부품사기(a, b)) { 기지.장착[a] = b; 기지저장(); 효과음("계산"); }
  else if (무엇 === "임무") { 기지.임무 = 기지.임무 === a ? null : a; 기지저장(); 효과음(기지.임무 ? "화면켜짐" : "딸깍"); 임무표시(); }
  기본엔진색.set(낀부품("불꽃").색);
  메뉴그리기();
  // 화면을 새로 그려도 방금 누른 단추에 그대로 머문다
  const 새단추 = [...$("desk").querySelectorAll("button[data-do]")].find((x) => x.dataset.do === 할일 && !x.disabled);
  (새단추 || $("desk").querySelector("header button")).focus();
});
function 우주선타기(이름) { 기지.우주선 = 이름; 기지저장(); 배세우기(); 전시하기(); 우주선고르기(이름); }
function 불꽃튀기기() { for (let i = 0; i < 60; i++) { const a = Math.random() * 6.3; 김내기("불꽃", 아무값(-3, 3), 아무값(2.2, 3.4), 배자리.z + 아무값(-4, 5), Math.cos(a) * 3, 아무값(1, 4), Math.sin(a) * 3, 아무값(0.5, 1.2), 0.04); } }

// ---------- 연출: 탑승, 출격, 복귀 ----------
const 구간 = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), 부드런 = (t) => t * t * (3 - 2 * t);
const 사다리밑 = { x: -2.15, z: -10.35 }, 좌석 = { x: 0, y: 2.3, z: -10.1 };
function 연출시작(이름) {
  연출 = { 이름, t: 0, 들림: {}, 처음: { x: 사람.x, y: 사람.y, z: 사람.z, 방향: 사람.방향 } };
  걷기눌림.clear(); 막대놓기();
  if (document.pointerLockElement) document.exitPointerLock();
  $("game").classList.add("cinema");
  $("use").hidden = true; 가까운시설 = null;
  if (이름 === "출격") 연출.걷기 = Math.max(0.5, Math.min(2.6, Math.hypot(사람.x - 사다리밑.x, 사람.z - 사다리밑.z) / 2.3));
  if (이름 === "망원경") { 눈.망원방위 = -Math.PI / 2; 알리기("<small>창밖의 고리 행성이 보여요. 아무 곳이나 눌러 돌아가기</small>"); }
}
// 정해진 시각에 한 번만 일어나는 일
function 한번(이름, 때, 할일) { if (연출 && 연출.t >= 때 && !연출.들림[이름]) { 연출.들림[이름] = true; 할일(); } }
function 연출건너뛰기() {
  if (!연출 || 연출.끝) return;
  if (연출.이름 === "출격") { 연출.끝 = true; 어둡게(우주로); }
  else if (연출.이름 === "망원경") { 연출 = null; $("game").classList.remove("cinema"); 시점섞기(0.6); }
  else 복귀끝();
}
function 사람세우기(x, y, z, 방향, 빠르기, 오르기, 앉기) { Object.assign(사람, { x, y, z, 보이는y: y, 방향, 빠르기, 오르기, 앉기, 땅: true, 돌기: 0, 고개: 0, 고개위: 0, 손짓: 0 }); }

function 출격연출(dt) {
  const t = 연출.t, a = 연출.걷기, 처음 = 연출.처음;
  // 1. 사다리까지 걸어가서 오르고, 조종석에 앉는다
  const 걷 = 구간(t, 0, a), 오 = 구간(t, a, a + 1.7), 탐 = 구간(t, a + 1.7, a + 2.8), 닫 = 구간(t, a + 2.7, a + 3.7), 시 = t - a - 3.7;
  배.열림 = 부드런(구간(t, 0.1, 1.2)) * (1 - 부드런(닫));
  if (걷 < 1) { const 갈방향 = Math.atan2(처음.x - 사다리밑.x, 처음.z - 사다리밑.z); 사람세우기(섞기(처음.x, 사다리밑.x, 걷), 처음.y * (1 - 걷), 섞기(처음.z, 사다리밑.z, 걷), 처음.방향 + 각도차(걷 > 0.8 ? -Math.PI / 2 : 갈방향, 처음.방향) * Math.min(1, 걷 * 5), 2.3, 0, 0); }
  else if (오 < 1) { 사람세우기(섞기(-2.15, -1.78, 오), 오 * 2.35, 사다리밑.z, -Math.PI / 2, 0, Math.min(1, 오 * 6), 0); 사람.걸음 = (오 * 2.5) % 1; }
  else { const k = 부드런(탐); 사람세우기(섞기(-1.78, 좌석.x, k), 섞기(2.35, 좌석.y, k) + Math.sin(k * Math.PI) * 0.75 - 부드런(닫) * 0.75, 섞기(사다리밑.z, 좌석.z, k), -Math.PI / 2 * (1 - k), 0, 1 - Math.min(1, 탐 * 3), 부드런(구간(탐, 0.35, 1))); }
  사람모델.visible = 닫 < 0.95;
  한번("열림", 0.1, () => 효과음("덮개", { 곳: { x: 0, y: 3, z: -10 } }));
  for (let i = 0; i < 5; i++) 한번("칸" + i, a + 0.15 + i * 0.32, () => 효과음("발걸음", { 높이: 1.5, 크기: 0.8 }));
  한번("닫힘", a + 2.7, () => 효과음("덮개", { 높이: 0.88 }));
  // 2. 엔진이 깨어나고 게이트가 열린다
  배.사다리나옴 = 1 - 부드런(구간(시, 0.2, 1.2));
  const 켬 = 부드런(구간(시, 0.3, 2)), 뜸 = 부드런(구간(시, 2.3, 4.6)), 질주 = 구간(시, 4.4, 8);
  한번("시동", a + 4, () => { 효과음("시동"); 비켜주기(0.3, 1.5); });
  한번("문", a + 5, () => { 효과음("게이트", { 곳: { x: 0, y: 6, z: -40 }, 크기: 2.2 }); for (const 늦게 of [0, 1]) 효과음("경보", { 길: "경고", 늦게, 크기: 0.6 }); });
  한번("질주", a + 8.15, () => { 효과음("점화"); 비켜주기(0.5, 1); });
  게이트열림 = 부드런(구간(시, 1.3, 4.6));
  배.다리 = 1 - 부드런(구간(시, 3, 4.3));
  배.힘 = 켬 * 0.42 + 구간(시, 2.3, 3.2) * 0.25 + 질주 ** 0.5 * 0.55;
  격납고엔진.힘 = Math.min(1, 켬 * 0.7 + 질주);
  우주선.빠르기 = 섞기(6, 설정.우주선속도, 켬 * 0.5 + 질주 * 0.5);
  const 떨 = (1 - 질주) * 켬 * 0.006, z = 배자리.z - 200 * 질주 ** 2.4;
  배.묶음.position.set(떨림값(11, 9) * 떨 * 3, 배자리.y + 뜸 * 4.2 + Math.sin(시 * 2.2) * 0.1 * 뜸 * (1 - 질주), z);
  배.묶음.rotation.set(뜸 * 0.03 * (1 - 질주) + Math.sin(구간(시, 4.2, 5.6) * Math.PI) * -0.07, 0, Math.sin(시 * 1.7) * 0.02 * 뜸 * (1 - 질주));
  if (켬 > 0.1 && 질주 < 0.25 && Math.random() < dt * 60 * 켬) { // 바닥을 쓸고 지나가는 증기
    const 각 = Math.random() * 6.3; 김내기("김", Math.cos(각) * 2, 0.15, 배자리.z + 3 + Math.sin(각) * 2, Math.cos(각) * 6, 0.3, Math.sin(각) * 6 + 2, 2, 1.5);
  }
    // 3. 카메라: 영화처럼 장면마다 자리를 바꾼다
  const p = 배.묶음.position;
  바깥.visible = false;
  if (닫 <= 0) 카메라놓기(눈자리.set(-7.4 + t * 0.25, 2.7 + 구간(t, a, a + 2.5) * 1.4, -15.2 + t * 0.15), 눈표적.set(-0.9, 2.1 + 부드런(오) * 1.1, -9.9), 44);
  else if (시 < 0.1) 카메라놓기(눈자리.set(-3.1, 4.9 + 닫 * 0.3, -14.2), 눈표적.set(0, 3.5, -9.4), 38);
  else if (시 < 1.9) 카메라놓기(눈자리.set(5.2 - 시 * 0.5, 1.5, 4.6), 눈표적.set(0, 2.7, -4), 46);
  else if (시 < 5.9) 카메라놓기(눈자리.set(-4.5 + (시 - 1.9) * 0.9, 4.6 + (시 - 1.9) * 0.5, 13 - (시 - 1.9) * 0.7), 눈표적.set(0, 5 + 뜸 * 1.5, -30), 56);
  else if (질주 < 0.72) { 바깥.visible = true; 카메라놓기(눈자리.set(21, 13, -112), 눈표적.set(p.x, p.y + 1, p.z), 48); }
  else { // 비행할 때와 똑같은 자리의 카메라. 그래서 우주로 바뀌는 순간이 보이지 않는다
    카메라.position.set(p.x, p.y + 2.7 * 배크기, p.z + 10.8 * 배크기); 카메라.quaternion.setFromEuler(기체각.set(-0.07, 0, 0, "YXZ"));
    const 시야 = 카메라.aspect < 1 ? 80 : 62; if (카메라.fov !== 시야) { 카메라.fov = 시야; 카메라.updateProjectionMatrix(); }
  }
  if (질주 >= 1 && !연출.끝) { 연출.끝 = true; 우주로(); }
}
function 우주로() {
  격납고나가기();
  게임시작();
  // 우주선 바로 뒤에서 이어지도록 비행 카메라를 맞춰 둔다
  둘러보기 = 0; 가속감 = 속도감 = 뒤로 = 0;
  카메라방향.identity(); 느린속도.set(우주선.vx, 우주선.vy, 우주선.vz);
}
function 복귀연출() {
  const t = 연출.t, 들 = 1 - (1 - 구간(t, 0, 2.7)) ** 2.2, 앉 = 부드런(구간(t, 2.4, 5));
  const z = 섞기(-170, 배자리.z, 들);
  게이트열림 = 1 - 부드런(구간(t, 2.6, 5));
  배.다리 = 부드런(구간(t, 2.6, 3.9)); 배.사다리나옴 = 부드런(구간(t, 5, 5.7)); 배.열림 = 부드런(구간(t, 5, 5.9));
  배.힘 = t < 4.9 ? 섞기(0.8, 0.35, 들) : 0.35 * (1 - 구간(t, 4.9, 5.6));
  격납고엔진.힘 = Math.min(1, 배.힘 * 1.6); 우주선.빠르기 = 섞기(설정.우주선속도, 8, 들);
  배.묶음.position.set(0, 배자리.y + 4.5 * (1 - 앉), z);
  배.묶음.rotation.set(-0.05 * (1 - 들), Math.PI * (1 - 부드런(구간(t, 2.1, 4.6))), 0);
    사람모델.visible = t > 5;
  사람세우기(사람.x, 0, 사람.z, 사람.방향, 0, 0, 0);
  한번("들어옴", 1.1, () => 효과음("휙", { 높이: 0.6 })); 한번("문", 2.6, () => 효과음("게이트", { 곳: { x: 0, y: 6, z: -40 }, 크기: 2.2 }));
  한번("닿음", 4.95, () => { 효과음("착지", { 높이: 0.5, 크기: 1.6 }); 효과음("분사끝"); for (let i = 0; i < 40; i++) { const 각 = Math.random() * 6.3; 김내기("김", Math.cos(각) * 2, 0.15, 배자리.z + Math.sin(각) * 3, Math.cos(각) * 6, 0.4, Math.sin(각) * 6, 2.2, 1.5); } });
  한번("덮개", 5.05, () => 효과음("덮개", { 곳: { x: 0, y: 3, z: -10 } }));
  카메라놓기(눈자리.set(-15 + t * 0.9, 3.4 + t * 0.35, 12 - t * 0.8), 눈표적.set(0, 섞기(7, 3.2, 앉), 섞기(-45, -9, 부드런(구간(t, 0.4, 3.2)))), 54);
  if (t > 6.1) 복귀끝();
}
function 복귀끝() {
  연출 = null;
  $("game").classList.remove("cinema");
  Object.assign(배, { 열림: 0.999, 힘: 0, 다리: 1, 사다리나옴: 1 });
  배.묶음.position.set(배자리.x, 배자리.y, 배자리.z); 배.묶음.rotation.set(0, 0, 0);
  게이트열림 = 0; 격납고엔진.힘 = 0; 사람모델.visible = true;
  시점섞기(1.4);
}

// ---------- 매 순간 ----------
function 격납고움직이기(dt) {
  방시간.value += dt;
  if (연출) {
    연출.t += dt;
    if (연출.이름 === "출격") 출격연출(dt);
    else if (연출.이름 === "복귀") 복귀연출();
    else 카메라놓기(눈자리.set(35.2, 4.9, -25), 눈표적.set(135, 10 + Math.sin(연출.t * 0.2) * 3, -65 + Math.sin(연출.t * 0.13) * 8), Math.max(22, 50 - 연출.t * 22));
  } else {
    사람움직이기(dt);
    배.열림 = 부드럽게(배.열림, Math.hypot(사람.x - 사다리밑.x, 사람.z - 사다리밑.z) < 5 ? 1 : 0, 3, dt); // 다가가면 조종석이 맞이하듯 열린다
    배.힘 = 부드럽게(배.힘, 0, 3, dt);
  }
  if (!격납고중) return; // 방금 출격했다
  시설찾기();
}
const 등색 = new THREE.Color(), 바닥면 = new THREE.Vector3(0, 1, 0), 텍스처행렬 = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
function 격납고그리기(dt) {
  보이는시간 += dt;
  점점.value = (점점.value + 0.618) % 1;
  배그리기();
  기계움직이기(dt);
  사람그리기(dt);
  if (!연출) 사람카메라(dt);
  카메라.updateMatrixWorld(); 카메라.matrixWorldInverse.copy(카메라.matrixWorld).invert();
  움직이는것.문들.forEach((문, i) => { 문.position.x = (i ? 1 : -1) * 게이트열림 * 17; });
  for (let i = 0; i < 24; i++) { // 활주로 등은 게이트 쪽으로 차례로 켜진다
    const 흐름 = ((방시간.value * (게이트열림 > 0.02 ? 1.6 : 0.5) - Math.floor(i / 2) / 12) % 1 + 1) % 1;
    움직이는것.활주로등.setColorAt(i, 등색.set(게이트열림 > 0.02 ? "#40ff90" : "#4fa8ff").multiplyScalar(0.5 + 5 * Math.exp(-흐름 * 6)));
  }
  움직이는것.활주로등.instanceColor.needsUpdate = true;
  if (방빛.점들[5]) 방빛.점들[5].intensity = 방빛.점들[5].원래 * (게이트열림 > 0.02 && 게이트열림 < 0.98 ? 1 + Math.sin(방시간.value * 9) : 0.7);
  시설고리.forEach((m, i) => { const k = (방시간.value * 0.5 + i * 0.3) % 1; m.scale.setScalar(0.85 + k * 0.35); m.material.opacity = (1 - k) * 0.9; });
  방빛.밖.intensity = 바깥.visible ? 2.3 : 게이트열림 * 0.6;
  방하늘옮기기();
  별층.점.material.uniforms.uScale.value = 화질;
  const h = 하늘공.material.uniforms; h.uTint.value.set("#fff"); h.uGain.value = 1; h.uFlash.value.set("#000");
  const 바깥보임 = 바깥.visible;

  // 바닥에 비칠 모습을 먼저 그린다 (거울처럼 뒤집힌 카메라)
  if (거울판 && !바깥보임) {
    const w = Math.max(1, 판너비 >> 1), 세 = Math.max(1, 판높이 >> 1);
    if (거울판.width !== w || 거울판.height !== 세) 거울판.setSize(w, 세);
    const c = 거울카메라, 보는 = 임시축.set(0, 0, -1).applyQuaternion(카메라.quaternion).add(카메라.position);
    c.position.copy(카메라.position); c.position.y *= -1; 보는.y *= -1;
    c.up.set(0, 1, 0).applyQuaternion(카메라.quaternion).reflect(바닥면);
    c.lookAt(보는); c.updateMatrixWorld(); c.projectionMatrix.copy(카메라.projectionMatrix); c.projectionMatrixInverse.copy(카메라.projectionMatrixInverse);
    거울변수.uMirrorM.value.copy(텍스처행렬).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    for (const o of 거울에없음) o.visible = false;
    움직이는것.바닥.visible = false;
    화면.setRenderTarget(거울판); 화면.render(격납고, c);
    움직이는것.바닥.visible = true;
    for (const o of 거울에없음) o.visible = true;
    화면.shadowMap.autoUpdate = false; // 그림자는 방금 그린 것을 다시 쓴다
  }
  // 화면 색감: 따뜻한 등과 푸른 그늘
  const u = 섞기재질.uniforms;
  u.uMist.value = 0; u.uTint.value.setRGB(1.02, 1, 0.99); u.uLift.value.setRGB(0.004, 0.006, 0.011); u.uSat.value = 1.05; u.uAber.value = 연출 ? 0.006 : 0.002;
  u.uVig.value = 연출 ? 0.42 : 0.3; u.uFlash.value = 0; u.uHeatPow.value = 0; u.uExpose.value = 1;
  for (const 칸 of u.uShock.value) 칸.w = 0;
  마지막손질(dt, 격납고);
  화면.shadowMap.autoUpdate = true;
  소리그리기(dt);
}
