// 게임의 시작점: 층을 만들고, 입력을 받고, 매 순간 모든 것을 움직인다
import * as THREE from "three";
import { 설정, 층표, 품질표 } from "./settings.js";
import { 사건 } from "./events.js";
import { 공용, 재질, 사이, 조형, 공 } from "./art.js";
import { 화면, 티끌만들기 } from "./gfx.js";
import { 층공간 } from "./floors.js";
import { 엘리베이터 } from "./elevator.js";
import { 주인공 } from "./player.js";
import { 무리 } from "./crowd.js";
import { 소리시작, 소리멈춤, 소리켜기끄기, 소리업데이트 } from "./sound.js";

const $ = (s) => document.querySelector(s), 캔 = $("#canvas"), 주소 = new URLSearchParams(location.search);
const 손가락 = matchMedia("(pointer: coarse)").matches || 주소.has("touch"); document.body.classList.toggle("touch", 손가락);
const 기억 = { 읽기: (k, 기본) => { try { return localStorage.getItem("million-gold." + k) ?? 기본; } catch { return 기본; } }, 쓰기: (k, v) => { try { localStorage.setItem("million-gold." + k, v); } catch { /* 저장이 막혀 있어도 게임은 된다 */ } } };
const 쉬기 = () => new Promise((f) => setTimeout(f, 0));

const 그림 = new 화면(캔), 장면 = new THREE.Scene(), 카메라 = new THREE.PerspectiveCamera(설정.시야각, 1, 0.08, 900);
장면.fog = new THREE.Fog("#888", 10, 100); 장면.background = new THREE.Color();
const 하늘빛 = new THREE.HemisphereLight(), 햇빛 = new THREE.DirectionalLight(), 머리등 = new THREE.PointLight("#ffe2b0", 0, 15, 1.5); 햇빛.castShadow = true; 장면.add(하늘빛, 햇빛, 햇빛.target, 머리등);
const 티끌 = 티끌만들기(); 장면.add(티끌);

// ── 입력 ──
const 키 = {}, 입력 = { 옆: 0, 앞: 0, 달리기: false, 점프: false, 점프눌림: false }, 막대 = { x: 0, y: 0 }; let 잠근때 = 0, 놀이중 = false, 준비됨 = false, 잠금 = false, 끌기 = null, 층들 = [], 엘, 나, 인형, 프레임보기 = 주소.has("test") || 주소.has("fps");

let 알림끔; function 알림(글, 초 = 1.8) { const t = $("#toast"); t.textContent = 글; t.classList.add("on"); clearTimeout(알림끔); 알림끔 = setTimeout(() => t.classList.remove("on"), 초 * 1000); }
let 이름끔; function 층이름(n) { const b = $("#banner"); b.children[0].textContent = (n ? `지하 ${n}층 ` : "") + 층표[n].이름; b.children[1].textContent = 층표[n].설명; b.classList.add("on"); clearTimeout(이름끔); 이름끔 = setTimeout(() => b.classList.remove("on"), 2800); $("#place").textContent = `${층표[n].글자} · ${층표[n].이름}`; }
사건.듣기("알림", (글) => 알림(글));

// ── 층 분위기 (안개, 빛, 티끌). 층이 바뀌면 부드럽게 넘어간다 ──
const 통로분위기 = { 안개: { 색: "#3a3638", 가까이: 15, 멀리: 120 }, 빛: { 위: "#c9bda8", 아래: "#6a5f54", 세기: 0.9, 주색: "#ffffff", 주세기: 0 }, 머리등: 0 };
const 지금 = { 안개색: new THREE.Color(), 위: new THREE.Color(), 아래: new THREE.Color(), 주색: new THREE.Color(), 가까이: 20, 멀리: 150, 세기: 1, 주세기: 0, 머리등: 0, 티끌: 0 }, _c = new THREE.Color(), 빛방향 = new THREE.Vector3(0.4, 1, 0.3).normalize();
function 분위기(k) {
  const n = 엘.있는층, t = n < 0 ? 통로분위기 : 층표[n], b = t.빛, 색 = (c, v) => c.lerp(_c.set(v), k), 수 = (이름, v) => { 지금[이름] += (v - 지금[이름]) * k; };
  색(지금.안개색, t.안개.색); 색(지금.위, b.위); 색(지금.아래, b.아래); 색(지금.주색, b.주색); 수("가까이", t.안개.가까이); 수("멀리", t.안개.멀리); 수("세기", b.세기); 수("주세기", b.주세기); 수("머리등", t.머리등); 수("티끌", n < 0 ? 0 : t.티끌.밝기);
  장면.fog.color.copy(지금.안개색); 장면.background.copy(지금.안개색); 장면.fog.near = 지금.가까이; 장면.fog.far = 지금.멀리; 하늘빛.color.copy(지금.위); 하늘빛.groundColor.copy(지금.아래); 하늘빛.intensity = 지금.세기 * 1.5; 햇빛.color.copy(지금.주색); 햇빛.intensity = 지금.주세기; 머리등.intensity = 지금.머리등;
}
function 층보이기(n) { // 빛지도와 티끌을 이 층 것으로
  const c = 층들[n], t = 층표[n]; 공용.uGM.value = c.빛그림; 공용.uGR.value.set(0, c.중심z, c.빛크기); const u = 티끌.material.uniforms; u.uC.value.set(t.티끌.색); u.uV.value.set(...t.티끌.속도); u.uS.value = t.티끌.크기; 빛방향.set(...t.빛.방향).normalize();
}
사건.듣기("도착", ({ 층 }) => { 층보이기(층); 층이름(층); 엘.흔들림 = 1; 인형?.배치(층들[층], +주소.get("test")); });

// ── 발먼지 ──
const 먼지 = { n: 48, i: 0, 것: [] }; { const g = new 조형(1); g.넣기(공(1, 0), "#ffffff", { 그늘: 0 }); 먼지.몸 = new THREE.InstancedMesh(g.완성().몸, 재질.몸, 먼지.n); 먼지.몸.frustumCulled = false; for (let i = 0; i < 먼지.n; i++) { 먼지.것.push({ t: 1, p: new THREE.Vector3(), v: new THREE.Vector3() }); 먼지.몸.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); 먼지.몸.setColorAt(i, _c); } 장면.add(먼지.몸); }
function 먼지내기(몇, 힘, 종류) { if (종류 === "얼음") return; const 층 = 엘.있는층; for (let i = 0; i < 몇; i++) { const q = 먼지.것[먼지.i], a = Math.random() * 6.28; q.t = 0; q.크 = 0.06 + Math.random() * 0.08; q.p.set(나.p.x + Math.cos(a) * 0.2, 나.p.y + 0.08, 나.p.z + Math.sin(a) * 0.2); q.v.set(Math.cos(a) * 힘, 0.6 + Math.random() * 힘 * 0.5, Math.sin(a) * 힘); _c.set(종류 === "용암" ? "#ff8a3c" : 종류 === "물" ? "#a9d6d8" : 종류 === "단단" ? "#c9c0b0" : 층표[Math.max(0, 층)].바닥색[1]).multiplyScalar(1.15); 먼지.몸.setColorAt(먼지.i, _c); 먼지.i = (먼지.i + 1) % 먼지.n; } 먼지.몸.instanceColor.needsUpdate = true; }
const _m = new THREE.Matrix4(); function 먼지움직이기(dt) { 먼지.것.forEach((q, i) => { if (q.t >= 1) return; q.t += dt * 2.2; q.v.multiplyScalar(Math.exp(-dt * 4)); q.p.addScaledVector(q.v, dt); const s = q.t >= 1 ? 0 : q.크 * (1 - q.t) * (1 + q.t * 2); _m.makeScale(s, s, s).setPosition(q.p); 먼지.몸.setMatrixAt(i, _m); }); 먼지.몸.instanceMatrix.needsUpdate = true; }
사건.듣기("발소리", ({ 종류, 달림 }) => { if (달림) 먼지내기(2, 0.7, 종류); }); 사건.듣기("착지", ({ 세기, 종류 }) => 먼지내기(4 + Math.round(세기 * 8), 1 + 세기 * 2, 종류)); 사건.듣기("튕김", ({ 종류 }) => { 먼지내기(10, 2.6, 종류); if (종류 === "용암") 알림("앗 뜨거!", 0.8); });

// ── 단추 가리키기 ──
const 광선 = new THREE.Raycaster(), 가운데 = new THREE.Vector2(); let 힌트 = "";
const 시설말 = { 상점: "상점 자리예요. 무기는 다음 단계에서 들어와요", 대장간: "대장간 자리예요. 제작은 다음 단계에서 열려요", 강화소: "강화소 자리예요. 층별 강화는 다음 단계에서 열려요" };
function 가리키기() {
  엘.가리킴 = null; 힌트 = ""; const 안 = 엘.안전구역인가(나.p.x, 나.p.z); 광선.setFromCamera(가운데, 카메라); 광선.near = 나.거리 * 0.8; 광선.far = 나.거리 + 3.6;
  const 후보 = 엘.단추들.filter((d) => (d.바깥 === undefined ? 안 : d.바깥 === 엘.있는층 && !안)), 맞 = 광선.intersectObjects(후보.map((d) => d.몸), false)[0];
  if (맞) { 엘.가리킴 = 후보.find((d) => d.몸 === 맞.object); 힌트 = 엘.가리킴.설명(); return; }
  if (!엘.이동중 && !안 && 나.p.z > 2 && Math.hypot(나.p.x, 나.p.z - 3) < 3.2) { 힌트 = 엘.열림 > 0.5 ? "문 닫기" : "문 열기"; return; }
  if (엘.있는층 === 0) for (const [이름, 말] of Object.entries(시설말)) { const q = 층들[0].시설[이름]; if (Math.hypot(나.p.x - q.x, 나.p.z - q.z) < 5.2) { 힌트 = "안내:" + 말; return; } }
}
function 사용() { if (!놀이중) return; if (엘.가리킴) { 엘.가리킴.눌림 = 0.15; 사건.알리기("단추", {}); 엘.가리킴.할일(); } else if (엘.안전구역인가(나.p.x, 나.p.z) || (힌트 && !힌트.startsWith("안내:"))) { if (!엘.이동중) { 사건.알리기("단추", {}); 엘.문토글(); } } }
function 층고르기(n) { if (놀이중 && n < 층표.length && 엘.안전구역인가(나.p.x, 나.p.z)) { 사건.알리기("단추", {}); 엘.층으로(n); } }

// ── 키보드, 마우스, 터치 ──
function 잠그기() { if (손가락) return; try { const q = 캔.requestPointerLock({ unadjustedMovement: true }); q?.catch?.(() => { try { 캔.requestPointerLock()?.catch?.(() => {}); } catch { /* 끌어서 둘러보기로 대신한다 */ } }); } catch { /* 끌어서 둘러보기로 대신한다 */ } }
function 시작() { if (!준비됨) return; 놀이중 = true; $("#panel").hidden = true; $("#hud").hidden = false; $("#touch").hidden = !손가락; $("#start").textContent = "계속하기"; document.activeElement?.blur(); 소리시작(); 잠그기(); }
function 멈추기() { if (!놀이중) return; 놀이중 = false; for (const k in 키) 키[k] = false; 막대.x = 막대.y = 0; $("#panel").hidden = false; $("#hud").hidden = true; $("#touch").hidden = true; if (document.pointerLockElement) document.exitPointerLock(); 소리멈춤(); }
$("#start").onclick = () => { const 처음 = $("#start").textContent !== "계속하기"; 시작(); if (처음) 층이름(0); };
$("#home").onclick = () => { if (준비됨) { 집으로(); 시작(); } };
function 집으로() { Object.assign(엘, { 층: 0, 깊이: 0, 상태: "열림", 열림: 1, 목적지: null, 도착대기: 0 }); 층보이기(0); 층이름(0); 분위기(1); 나.놓기(1.6, 0, 19, 0.08); 인형?.배치(층들[0], 0); }
addEventListener("keydown", (e) => {
  if (!놀이중) { return; } if (["Space", "ArrowUp", "ArrowDown", "Tab"].includes(e.code)) e.preventDefault(); if (e.repeat) return; 키[e.code] = true;
  if (e.code === "Space") 입력.점프눌림 = true; if (e.code === "KeyE") 사용(); if (e.code === "KeyV") 나.시점바꾸기(나.시점 === 1 ? 3 : 1); if (e.code === "KeyM") 알림(소리켜기끄기() ? "소리 켜짐" : "소리 꺼짐", 0.8); if (e.code === "KeyF") 프레임보기 = !프레임보기; if (e.code === "Escape" && !잠금) 멈추기();
  const n = /^(?:Digit|Numpad)([0-5])$/.exec(e.code); if (n) 층고르기(+n[1]); if (e.code === "KeyG") 층고르기(0);
});
addEventListener("keyup", (e) => { 키[e.code] = false; }); addEventListener("blur", () => { for (const k in 키) 키[k] = false; }); document.addEventListener("visibilitychange", () => { if (document.hidden) 멈추기(); }); addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("pointerlockchange", () => { const 전 = 잠금; 잠금 = document.pointerLockElement === 캔; 잠근때 = performance.now(); if (전 && !잠금) 멈추기(); });
addEventListener("mousemove", (e) => { if (!놀이중 || 손가락) return; if (잠금 && 잠근때) { if (performance.now() - 잠근때 > 120) 잠근때 = 0; return; } /* 마우스가 잠기는 순간 시점이 튀지 않게 */ if (잠금) 나.둘러보기(사이(e.movementX, -300, 300), 사이(e.movementY, -300, 300), 0.0021); else if (끌기) { 끌기.움직임 += Math.abs(e.movementX) + Math.abs(e.movementY); 나.둘러보기(e.movementX, e.movementY, 0.004); } });
캔.addEventListener("mousedown", (e) => { if (!놀이중 || 손가락 || e.button) return; if (잠금) 사용(); else { 끌기 = { 움직임: 0 }; 잠그기(); } }); addEventListener("mouseup", () => { if (끌기 && 끌기.움직임 < 5) 사용(); 끌기 = null; });
if (손가락) {
  let 걷손 = null, 볼손 = null, s0 = [0, 0], b0 = [0, 0]; const 점 = $("#stick i"), 끝 = (e) => { if (e.pointerId === 걷손) { 걷손 = null; 막대.x = 막대.y = 0; 점.style.transform = ""; } if (e.pointerId === 볼손) 볼손 = null; };
  캔.addEventListener("pointerdown", (e) => { if (!놀이중) return; 캔.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * 0.42 && 걷손 === null) { 걷손 = e.pointerId; s0 = [e.clientX, e.clientY]; } else if (볼손 === null) { 볼손 = e.pointerId; b0 = [e.clientX, e.clientY]; } });
  캔.addEventListener("pointermove", (e) => { if (e.pointerId === 걷손) { let x = (e.clientX - s0[0]) / 52, y = (e.clientY - s0[1]) / 52; const l = Math.max(1, Math.hypot(x, y)); 막대.x = x / l; 막대.y = y / l; 점.style.transform = `translate(${막대.x * 34}px,${막대.y * 34}px)`; } if (e.pointerId === 볼손) { 나.둘러보기(e.clientX - b0[0], e.clientY - b0[1], 0.0058); b0 = [e.clientX, e.clientY]; } }); for (const k of ["pointerup", "pointercancel"]) 캔.addEventListener(k, 끝);
  for (const b of document.querySelectorAll("#touch button")) { b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (b.dataset.k === "jump") { 키.Space = true; 입력.점프눌림 = true; } if (b.dataset.k === "use") 사용(); if (b.dataset.k === "menu") 멈추기(); }; b.onpointerup = b.onpointercancel = () => { if (b.dataset.k === "jump") 키.Space = false; }; }
}
층표.forEach((t, i) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = `<b>${i === 0 ? "G" : t.글자}</b>${t.이름}`; b.onclick = () => 층고르기(i); $("#floors").append(b); });

// ── 그래픽 품질 ──
const 고름 = $("#quality"); 고름.value = 기억.읽기("그래픽", 손가락 ? "낮음" : "보통"); if (!품질표[고름.value]) 고름.value = "보통";
function 품질맞추기() { const q = 품질표[고름.value]; 그림.크기맞추기(innerWidth, innerHeight, q); 카메라.aspect = innerWidth / innerHeight; 카메라.updateProjectionMatrix(); const s = 햇빛.shadow; if (s.mapSize.x !== q.그림자) { s.mapSize.set(q.그림자, q.그림자); s.map?.dispose(); s.map = null; } }
고름.onchange = () => { 기억.쓰기("그래픽", 고름.value); 품질맞추기(); }; addEventListener("resize", 품질맞추기);
{ const s = 햇빛.shadow, c = s.camera; c.left = c.bottom = -30; c.right = c.top = 30; c.near = 1; c.far = 110; s.bias = -0.0006; s.normalBias = 0.05; s.radius = 2.5; } 품질맞추기();
const 감도 = $("#sens"); 감도.value = 기억.읽기("감도", 1); 감도.oninput = () => { 나.감도 = +감도.value; 기억.쓰기("감도", 감도.value); };

// 그림자 카메라가 주인공을 따라다닌다. 그림자가 떨리지 않게 그림자 점 크기에 맞춰 움직인다
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _f = new THREE.Vector3();
function 그림자따라가기() { const 점 = 60 / 햇빛.shadow.mapSize.x; _a.crossVectors(빛방향, _f.set(0, 0, 1)).normalize(); _b.crossVectors(_a, 빛방향).normalize(); _f.set(-Math.sin(나.좌우), 0, -Math.cos(나.좌우)).multiplyScalar(14).add(나.p); const u = Math.round(_f.dot(_a) / 점) * 점, v = Math.round(_f.dot(_b) / 점) * 점, w = Math.round(_f.dot(빛방향)); 햇빛.target.position.set(0, 0, 0).addScaledVector(_a, u).addScaledVector(_b, v).addScaledVector(빛방향, w); 햇빛.position.copy(햇빛.target.position).addScaledVector(빛방향, 55); }

// ── 매 순간 ──
let 전시각 = 0, 기록 = [], 표시시각 = 0, 계산 = 0;
function 한순간(dt) {
  공용.uTime.value += dt; 입력.앞 = (키.KeyW || 키.ArrowUp ? 1 : 0) - (키.KeyS || 키.ArrowDown ? 1 : 0) - 막대.y; 입력.옆 = (키.KeyD || 키.ArrowRight ? 1 : 0) - (키.KeyA || 키.ArrowLeft ? 1 : 0) + 막대.x; 입력.달리기 = !!(키.ShiftLeft || 키.ShiftRight) || Math.hypot(막대.x, 막대.y) > 0.95; 입력.점프 = !!키.Space;
  엘.업데이트(dt, 나.p); 엘.흔들림 *= Math.exp(-dt * 6); const n = 엘.있는층, 층 = n < 0 ? null : 층들[n]; 나.업데이트(dt, 입력, 층, 엘);
  공용.uGA.value += ((n < 0 ? 0 : 1) - 공용.uGA.value) * (1 - Math.exp(-dt * 5)); 층?.움직임.forEach((f) => f(공용.uTime.value)); 먼지움직이기(dt); 인형?.업데이트(dt, 나.p, n > 0);
  분위기(1 - Math.exp(-dt * 3.2)); 머리등.position.set(나.p.x, 나.p.y + 3.6, 나.p.z); 티끌.visible = n >= 0; 티끌.material.uniforms.uC.value.set(층표[Math.max(0, n)].티끌.색).multiplyScalar(지금.티끌 * 0.45); 티끌.material.uniforms.uY.value = 0;
  그림자따라가기(); 소리업데이트(dt, 엘.속도, 엘.이동중); 가리키기(); 화면글(n);
}
let 전힌트 = null, 전층 = ""; function 화면글(n) {
  $("#cross").classList.toggle("on", !!엘.가리킴); if (힌트 !== 전힌트) { 전힌트 = 힌트; const h = $("#hint"); h.textContent = ""; if (힌트.startsWith("안내:")) h.textContent = 힌트.slice(3); else if (힌트) { if (!손가락) { const k = document.createElement("kbd"); k.textContent = "E"; h.append(k, " "); } h.append(힌트); } }
  const 안 = 엘.안전구역인가(나.p.x, 나.p.z), 꼴 = `${안}${엘.층}${엘.목적지}${엘.이동중}`; if (꼴 !== 전층) { 전층 = 꼴; $("#floors").classList.toggle("on", 안); [...$("#floors").children].forEach((b, i) => { b.className = i === 엘.목적지 ? "go" : i === 엘.층 && !엘.이동중 ? "now" : ""; }); }
  const d = Math.hypot(나.p.x, 나.p.z - 2), 나침 = $("#lift"); 나침.style.opacity = 안 || d < 9 ? 0 : 1; if (d >= 9) { const a = Math.atan2(-나.p.x, -(나.p.z - 2)), 각 = a - 나.좌우 - Math.PI; 나침.children[0].style.transform = `rotate(${(-각).toFixed(2)}rad)`; const 글 = `엘리베이터 ${Math.round(d)}m`; if (나침.children[1].textContent !== 글) 나침.children[1].textContent = 글; }
}
function 돌기(지금시각) {
  requestAnimationFrame(돌기); const 진짜 = (지금시각 - 전시각) / 1000, dt = Math.min(0.05, 진짜); 전시각 = 지금시각; if (!놀이중 && 지금시각 - (돌기.쉼 || 0) < 90) return; 돌기.쉼 = 지금시각; const t0 = performance.now(); if (놀이중) 한순간(dt); 그림.그리기(장면, 카메라); 계산 += (performance.now() - t0 - 계산) * 0.05; 기록.push(진짜); if (기록.length > 90) 기록.shift();
  if (지금시각 - 표시시각 > 300) { 표시시각 = 지금시각; const i = 그림.그림꾼.info.render, 평 = 기록.reduce((a, b) => a + b, 0) / 기록.length; $("#fps").textContent = 프레임보기 ? `${(1 / 평).toFixed(0)} FPS\nCPU ${계산.toFixed(1)}ms\n그리기 ${i.calls}번\n세모 ${(i.triangles / 1000).toFixed(0)}천개` + (인형?.수 ? `\n인형 ${인형.수}개 (계산 ${인형.몫.toFixed(1)}ms)` : "") : ""; }
}

// ── 준비 ──
(async () => {
  for (let i = 0; i < 층표.length; i++) { $("#start").textContent = `던전을 만드는 중... ${i + 1}/${층표.length}`; await 쉬기(); const c = new 층공간(i); 층들.push(c); 장면.add(c.모음); }
  엘 = new 엘리베이터(장면, 층들); 나 = new 주인공(장면, 카메라); 나.감도 = +감도.value; if (+주소.get("test") > 0) 인형 = new 무리(장면, Math.min(20000, +주소.get("test")));
  집으로(); $("#banner").classList.remove("on"); 한순간(0.016);
  $("#start").textContent = "그림을 준비하는 중..."; await 쉬기(); for (const c of 층들) { c.모음.visible = true; } await 그림.그림꾼.compileAsync(장면, 카메라).catch(() => {}); for (const c of 층들) { c.모음.visible = true; 그림.그리기(장면, 카메라); c.모음.visible = false; await 쉬기(); } 한순간(0.001);
  준비됨 = true; $("#start").disabled = false; $("#start").textContent = "시작하기"; requestAnimationFrame((t) => { 전시각 = t; 돌기(t); });
  window.__게임 = { 층들, 엘, 나, 키, 입력, 그림, 카메라, 장면, 집으로, 한순간, get 인형() { return 인형; } }; // 시험할 때 쓰는 손잡이
})();
