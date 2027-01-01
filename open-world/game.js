// 게임 진행: 걷기, 캐기, 짓기, 빛돌 찾기, 저장
import * as THREE from "three";
import { 설정, 건축표, 품질표 } from "./settings.js";
import { 조각, 칸, 물체, 원래높이, 시작위치, 빛돌자리, 숲정도, 호수 } from "./world.js";
import { 공용, 하늘, 화면효과 } from "./gfx.js";
import { 재질그림만들기, 숲, 풀밭, 땅조각, 판자재질, 돌재질, 합치기 } from "./nature.js";
import { 소리시작, 소리켜기끄기, 주변소리, 효과음 } from "./sound.js";

const $ = (s) => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), 사이 = (v, a, b) => Math.min(b, Math.max(a, v));
const 손가락 = matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch"); document.body.classList.toggle("touch", 손가락);

// ── 저장 ──
const 저장이름 = `바람섬:${설정.세계씨앗}:${설정.섬반지름}:${설정.산높이}`;
let 저장; try { 저장 = JSON.parse(localStorage.getItem(저장이름)); } catch { /* 저장된 것이 망가졌으면 새로 시작 */ }
저장 = { 땅: {}, 없앤것: {}, 건물: [], 재료: { ...설정.처음재료 }, 빛돌: [], 시각: 설정.시작시각, 자리: null, 한일: {}, ...저장 };
const 읽은값 = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, 쓸값 = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장 공간이 없어도 게임은 계속 */ } };
let 저장막기 = false;
function 저장하기() { if (저장막기) return; 저장.자리 = [나.p.x, 나.p.y, 나.p.z, 나.yaw, 나.pitch]; 저장.시각 = 시각; 쓸값(저장이름, JSON.stringify(저장)); }

// ── 화면 준비 ──
const r = new THREE.WebGLRenderer({ canvas: $("#canvas"), antialias: false, powerPreference: "high-performance", stencil: false });
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
const gl = r.getContext(), 정보 = gl.getExtension("WEBGL_debug_renderer_info"), 그래픽카드 = 정보 ? String(gl.getParameter(정보.UNMASKED_RENDERER_WEBGL)) : "";
let 품질이름 = 읽은값("바람섬:품질"); if (!품질표[품질이름]) 품질이름 = 손가락 ? "낮음" : /RTX|GTX 1[06]|RX [5-9]|Apple M|Arc/i.test(그래픽카드) ? "높음" : /SwiftShader|llvmpipe|Basic Render/i.test(그래픽카드) ? "낮음" : "보통";
const 품질 = 품질표[품질이름]; $("#quality").value = 품질이름;
const 장면 = new THREE.Scene(), 카 = new THREE.PerspectiveCamera(60, 1, 0.1, 4000); 카.rotation.order = "YXZ"; 장면.add(카);
let 배율 = 1;
function 크기맞추기() {
  const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, Math.sqrt(품질.최대화소 * 1e6 / (w * h))); r.setPixelRatio(d); r.setSize(w, h, false); 효과.크기(w * d * 배율, h * d * 배율);
  카.aspect = w / h; 기본시야 = 카.aspect > 2 ? 설정.시야각 * 0.8 : 설정.시야각 * 0.9; 카.fov = 기본시야; 카.updateProjectionMatrix();
}
let 기본시야 = 60, 효과, 하늘것, 숲것, 풀것;

// ── 땅 조각 관리: 가까운 것부터 만들고, 멀어지면 치운다 ──
const 조각들 = new Map(), 만드는중 = new Set(), 일꾼들 = [], 열 = (a, b) => a + "," + b; let 숲바뀜 = true, 풀바뀜 = true, 숲자리 = V(1e9), 풀자리 = V(1e9), 목록 = [];
for (let i = 0; i < (손가락 ? 1 : 3); i++) { const w = new Worker(new URL("./worker.js", import.meta.url), { type: "module" }); w.일 = 0; w.onmessage = (e) => { w.일--; 받은것.push(e.data); }; 일꾼들.push(w); } const 받은것 = [];
const 최대조각 = 설정.섬반지름 > 0 ? 설정.섬반지름 * 1.3 : Infinity;
function 조각정하기() {
  const cx = Math.floor(나.p.x / 조각), cz = Math.floor(나.p.z / 조각), n = Math.ceil(품질.보이는거리 / 조각); 목록 = [];
  for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const x = (cx + a + 0.5) * 조각, z = (cz + b + 0.5) * 조각, d = Math.hypot(x - 나.p.x, z - 나.p.z); if (d < 품질.보이는거리 && Math.hypot(x, z) < 최대조각 + 45) 목록.push([d, cx + a, cz + b]); }
  목록.sort((p, q) => p[0] - q[0]); for (const [k, c] of 조각들) if (Math.hypot(c.ox + 32 - 나.p.x, c.oz + 32 - 나.p.z) > 품질.보이는거리 + 140) { c.치우기(); 조각들.delete(k); 숲바뀜 = true; }
}
function 조각일시키기(최대 = 2) {
  for (const [, a, b] of 목록) { const k = 열(a, b); if (조각들.has(k) || 만드는중.has(k)) continue; const w = 일꾼들.reduce((p, q) => (q.일 < p.일 ? q : p)); if (w.일 > 2) break; 만드는중.add(k); w.일++; w.postMessage([a, b]); }
  while (받은것.length && 최대--) { const d = 받은것.shift(), k = 열(d.cx, d.cz), c = new 땅조각(d, 장면); 만드는중.delete(k); 조각들.set(k, c); const 없 = new Set(저장.없앤것[k] || []); c.물체 = c.물체.filter((o) => !없.has(o.id));
    for (let j = 0; j < 칸; j++) for (let i = 0; i < 칸; i++) { const e = 고친땅.get((c.ox + i - 1) * 65536 + (c.oz + j - 1)); if (e) 땅칸고치기(c, j * 칸 + i, e[0], e[1]); } c.모양고치기(); c.물체.forEach((o) => { if (땅고침(o.x, o.z)) o.y = 땅높이(o.x, o.z); }); 숲바뀜 = 풀바뀜 = true; }
}
const 고친땅 = new Map(Object.entries(저장.땅).map(([k, v]) => { const [x, z] = k.split(",").map(Number); return [x * 65536 + z, v]; }));
const 땅고침 = (x, z) => 고친땅.has(Math.floor(x) * 65536 + Math.floor(z)) || 고친땅.has(Math.ceil(x) * 65536 + Math.ceil(z));
function 땅칸고치기(c, q, 더, 흙) { c.높이[q] += 더; c.흙[q] = Math.max(c.흙[q], 흙); c.덮개[q * 2] = Math.min(c.덮개[q * 2], 255 - 흙); }
const 조각찾기 = (x, z) => 조각들.get(열(Math.floor(x / 조각), Math.floor(z / 조각)));
function 땅높이(x, z) { const c = 조각찾기(x, z); if (!c) return 원래높이(x, z); const a = x - c.ox, b = z - c.oz, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (c.높(i, j) * (1 - u) + c.높(i + 1, j) * u) * (1 - v) + (c.높(i, j + 1) * (1 - u) + c.높(i + 1, j + 1) * u) * v; }
function 땅기울기(x, z) { return V(땅높이(x - 0.4, z) - 땅높이(x + 0.4, z), 0.8, 땅높이(x, z - 0.4) - 땅높이(x, z + 0.4)).normalize(); }
function 땅바꾸기(p, 방향) { // 방향 -1: 파기, 1: 쌓기
  const R = 설정.삽크기, 바뀐 = new Set(); for (let z = Math.ceil(p.z - R); z <= p.z + R; z++) for (let x = Math.ceil(p.x - R); x <= p.x + R; x++) { const d = Math.hypot(x - p.x, z - p.z) / R; if (d >= 1) continue; const f = (1 - d * d) ** 2, k = x * 65536 + z, e = 고친땅.get(k) || [0, 0]; const 새 = 사이(e[0] + 방향 * 설정.삽깊이 * f, -30, 30), 더 = 새 - e[0], 흙 = Math.min(255, Math.round(e[1] + f * 260)); const g = [+새.toFixed(3), 흙]; 고친땅.set(k, g); 저장.땅[x + "," + z] = g;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = 조각들.get(열(Math.floor(x / 조각) + a, Math.floor(z / 조각) + b)); if (!c) continue; const i = x - c.ox + 1, j = z - c.oz + 1; if (i < 0 || j < 0 || i >= 칸 || j >= 칸) continue; 땅칸고치기(c, j * 칸 + i, 더, 흙); 바뀐.add(c); } }
  for (const c of 바뀐) { c.모양고치기(); for (const o of c.물체) if (Math.hypot(o.x - p.x, o.z - p.z) < R + 1) o.y = 땅높이(o.x, o.z); } 숲바뀜 = 풀바뀜 = true;
}

// ── 건물 ──
const 마루 = new Set(), 건물들 = [], 마루고치기 = () => { 마루.clear(); for (const b of 건물들) if (b.t === "floor" && b.y - 땅높이(b.x, b.z) < 1.2) 마루.add(Math.floor(b.x / 3) + "," + Math.floor(b.z / 3)); 풀바뀜 = true; }; const 벽무리 = ["wall", "window", "door"];
let 씨 = 1; const 난 = () => ((씨 = (씨 * 16807) % 2147483647) / 2147483647);
function 색입히기(g, k) { const n = g.attributes.position.count, a = new Float32Array(n * 3); const t = k * (0.8 + 난() * 0.4), w = 난() * 0.08; for (let i = 0; i < n; i++) { a[i * 3] = t * (1 + w); a[i * 3 + 1] = t; a[i * 3 + 2] = t * (1 - w); } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; }
function 널(w, h, d, x, y, z, k = 1) { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal, o = 난(), q = 난(); const 길 = w >= d && w >= h ? 0 : d >= h ? 2 : 1; for (let i = 0; i < u.count; i++) { const c = [p.getX(i), p.getY(i), p.getZ(i)], m = [n.getX(i), n.getY(i), n.getZ(i)]; const 남 = [0, 1, 2].filter((a) => a !== 길 && Math.abs(m[a]) < 0.5); u.setXY(i, Math.abs(m[길]) > 0.5 ? o + c[남[0]] * 0.1 : o + c[길] * 0.45, q + c[남[남.length - 1]] * 0.45); } g.translate(x, y, z); return 색입히기(g, k); }
function 통(L, R, x, y, z, 축, k = 1) { const g = new THREE.CylinderGeometry(R * (0.94 + 난() * 0.08), R, L, 12, 1), u = g.attributes.uv, n = g.attributes.normal, o = 난(), q = 난(); for (let i = 0; i < u.count; i++) { if (Math.abs(n.getY(i)) < 0.5) u.setXY(i, o + u.getY(i) * L * 0.4, q + Math.round(u.getX(i) * 12) / 12 * 0.5); else u.setXY(i, o + u.getX(i) * 0.1, q + u.getY(i) * 0.1); } if (축 === "x") g.rotateZ(Math.PI / 2); if (축 === "z") g.rotateX(Math.PI / 2); g.translate(x, y, z); return 색입히기(g, k); }
const 돌모양 = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.13 * Math.sin(p.getX(i) * 5 + 1) * Math.sin(p.getY(i) * 6) * Math.sin(p.getZ(i) * 5 + 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
const 불꽃재질 = new THREE.ShaderMaterial({ uniforms: 공용, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `varying vec2 vU; varying float vI; uniform vec3 uCam; void main(){ vU=uv; vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; vI=c.x+c.z; vec3 d=uCam-c; d.y=0.; d=normalize(d); vec3 p=c+vec3(d.z,0.,-d.x)*position.x+vec3(0.,position.y,0.)+d*.05; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  fragmentShader: `varying vec2 vU; varying float vI; uniform float uTime,uNight; uniform sampler2D uNoise; void main(){ vec2 u=vU; float t=uTime*.55+vI; float n=texture2D(uNoise,vec2(u.x*.16+vI,u.y*.13-t*.42)).r, m=texture2D(uNoise,vec2(u.x*.34-vI,u.y*.24-t*.8)).g; float x=(u.x-.5)*2.+(n-.5)*1.5*u.y; float w=(1.-u.y)*.85*smoothstep(0.,.12,u.y+.03); float f=smoothstep(w,w*.15,abs(x))*smoothstep(.1,.75,(n*.6+m*.55)*(1.35-u.y)+.18); vec3 c=mix(vec3(3.2,.5,.04),vec3(7.,3.4,.8),f*(1.-u.y*.7)); gl_FragColor=vec4(c*f*(1.-.8*uNight),1.); }` });
const 등불재질 = new THREE.MeshStandardMaterial({ color: 0x332211, emissive: 0xffa040, emissiveIntensity: 7, roughness: 0.4 });
const 쇠재질 = new THREE.MeshStandardMaterial({ color: 0x8b8f94, metalness: 0.85, roughness: 0.38 });

function 건물모양(t, 씨값, 다리 = null) { // 통나무와 널빤지를 하나씩 쌓아 진짜 오두막처럼 만든다
  씨 = (씨값 % 99991) + 7; const g = new THREE.Group(), 나무 = [], 줄 = 9, hh = 3 / 줄, R = 0.172;
  if (t === "floor") { for (let i = 0; i < 10; i++) 나무.push(널(2.99, 0.07 + 난() * 0.008, 0.286, 0, -0.04, -1.35 + i * 0.3, 0.95)); for (const z of [-1.35, 0, 1.35]) 나무.push(통(3, 0.1, 0, -0.17, z, "x", 0.6)); for (const [x, z, y] of 다리 || []) 나무.push(통(y, 0.12, x, -0.1 - y / 2, z, "y", 0.55)); }
  if (벽무리.includes(t)) for (let i = 0; i < 줄; i++) { const y = (i + 0.5) * hh, 뚫림 = (t === "window" && i > 2 && i < 6) || (t === "door" && i < 7); if (뚫림) for (const s of [-1, 1]) 나무.push(통(1.05, R, s * 1.095, y, 0, "x", 0.9)); else 나무.push(통(3.3, R, 0, y, 0, "x", 0.9)); }
  if (t === "window") { for (const s of [-1, 1]) { 나무.push(널(0.1, 1.06, 0.42, s * 0.58, 1.5, 0, 0.6), 널(1.24, 0.1, 0.42, 0, 1.5 + s * 0.5, 0, 0.6)); } 나무.push(널(0.05, 1, 0.06, 0, 1.5, 0, 0.6), 널(1.1, 0.05, 0.06, 0, 1.5, 0, 0.6)); }
  if (t === "door") { for (const s of [-1, 1]) 나무.push(널(0.1, 2.33, 0.42, s * 0.58, 1.165, 0, 0.6)); 나무.push(널(1.26, 0.1, 0.42, 0, 2.3, 0, 0.6)); }
  if (t === "roof") { const a = Math.atan2(2, 3), L = Math.hypot(2, 3); const p = []; for (let i = 0; i < 11; i++) { const q = (i + 0.5) / 11 * (L + 0.3) - 0.3; p.push(널(3.24, 0.045, 0.43, 0, 0.13 + (i % 2) * 0.002, q - L / 2, 0.62)); p[i].translate(0, 0.02, 0); } for (const x of [-1.3, 0, 1.3]) p.push(널(0.11, 0.15, L, x, 0.05, 0, 0.7)); const m = new THREE.Matrix4().makeRotationX(-a).setPosition(0, 1, 0); for (const q of p) 나무.push(q.applyMatrix4(m)); }
  if (t === "stairs") { for (let i = 0; i < 10; i++) 나무.push(널(1.9, 0.07, 0.36, 0, (i + 1) * 0.3 - 0.035, -1.35 + i * 0.3, 0.95)); const a = Math.PI / 4; for (const s of [-1, 1]) { const q = 널(0.1, 0.24, 4.2, 0, 0, 0, 0.65); q.applyMatrix4(new THREE.Matrix4().makeRotationX(-a).setPosition(s * 0.98, 1.42, 0)); 나무.push(q); } }
  if (t === "fire") { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, m = new THREE.Mesh(돌모양, 돌재질); m.position.set(Math.cos(a) * 0.55, 0.06, Math.sin(a) * 0.55); m.scale.setScalar(0.15 + 난() * 0.06); m.rotation.y = 난() * 6; g.add(m); } for (let i = 0; i < 5; i++) { const q = 통(0.85, 0.06, 0, 0, 0, "y", 0.35); q.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.95, i * 1.257, 0, "YXZ")).setPosition(Math.sin(i * 1.257) * -0.12, 0.24, Math.cos(i * 1.257) * -0.12)); 나무.push(q); } const f = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35).translate(0, 0.7, 0), 불꽃재질); f.불 = true; g.add(f); }
  if (t === "lamp") { 나무.push(통(1.7, 0.055, 0, 0.75, 0, "y", 0.6), 널(0.5, 0.06, 0.06, 0.2, 1.56, 0, 0.6), 널(0.24, 0.03, 0.24, 0.38, 1.44, 0, 0.4), 널(0.2, 0.03, 0.2, 0.38, 1.16, 0, 0.4)); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) 나무.push(널(0.02, 0.27, 0.02, 0.38 + a * 0.09, 1.3, b * 0.09, 0.3)); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 10), 등불재질); m.position.set(0.38, 1.27, 0); m.불 = true; g.add(m); }
  if (나무.length) g.add(new THREE.Mesh(합치기(나무.map((q) => q)), 판자재질)); g.traverse((m) => { if (m.isMesh && !m.불) m.castShadow = m.receiveShadow = true; }); return g;
}
const 상자표 = { floor: [[-1.5, -0.25, -1.5, 1.5, 0, 1.5]], wall: [[-1.5, 0, -0.17, 1.5, 3, 0.17]], window: [[-1.5, 0, -0.17, 1.5, 3, 0.17]], door: [[-1.5, 0, -0.17, -0.56, 3, 0.17], [0.56, 0, -0.17, 1.5, 3, 0.17], [-0.56, 2.3, -0.17, 0.56, 3, 0.17]], fire: [[-0.5, 0, -0.5, 0.5, 0.35, 0.5]], lamp: [[-0.08, 0, -0.08, 0.08, 1.6, 0.08]], roof: [[-1.5, 0, -1.5, 1.5, 2.2, 1.5]], stairs: [[-1, 0, -1.5, 1, 3, 1.5]] };
const 비탈표 = { roof: (x, z) => (Math.abs(x) < 1.6 && Math.abs(z) < 1.55 ? (z + 1.5) / 3 * 2 + 0.17 : null), stairs: (x, z) => (Math.abs(x) < 1 && Math.abs(z) < 1.5 ? Math.min(3, Math.floor((z + 1.5) / 0.3 + 1) * 0.3) : null) };
function 안쪽좌표(b, x, z) { const dx = x - b.x, dz = z - b.z; return [[dx, dz], [-dz, dx], [-dx, -dz], [dz, -dx]][b.r]; } // 돌린 건물의 안쪽 좌표
function 건물놓기(b, 저장함 = true) {
  let 다리 = null; if (b.t === "floor") { 다리 = []; for (const x of [-1.38, 1.38]) for (const z of [-1.38, 1.38]) { const y = b.y - 땅높이(b.x + x, b.z + z); if (y > 0.15) 다리.push([x, z, Math.min(y + 0.3, 14)]); } }
  const g = 건물모양(b.t, Math.abs(Math.round(b.x * 7 + b.z * 131 + b.y * 17)), 다리); g.position.set(b.x, b.y, b.z); g.rotation.y = b.t === "floor" ? 0 : b.r * Math.PI / 2; 장면.add(g); b.g = g;
  b.상자 = 상자표[b.t].map(([x0, y0, z0, x1, y1, z1]) => { const c = (x, z) => [[x, z], [z, -x], [-x, -z], [-z, x]][b.r], p = c(x0, z0), q = c(x1, z1); return [b.x + Math.min(p[0], q[0]), b.y + y0, b.z + Math.min(p[1], q[1]), b.x + Math.max(p[0], q[0]), b.y + y1, b.z + Math.max(p[1], q[1])]; });
  건물들.push(b); 마루고치기(); if (저장함) 저장.건물.push([b.t, +b.x.toFixed(2), +b.y.toFixed(3), +b.z.toFixed(2), b.r]); return b;
}
function 건물치우기(b) { 장면.remove(b.g); b.g.traverse((m) => { if (m.isMesh && m.geometry !== 돌모양) m.geometry.dispose(); }); 건물들.splice(건물들.indexOf(b), 1); 마루고치기(); 저장.건물 = 건물들.map((q) => [q.t, +q.x.toFixed(2), +q.y.toFixed(3), +q.z.toFixed(2), q.r]); }
function 놓을자리(t) { // 바라보는 곳에서 격자에 딱 맞는 자리를 찾는다
  const o = 카.position, d = 보는쪽(); let p = 겨냥.점 ? 겨냥.점.clone() : o.clone().addScaledVector(d, 5); if (겨냥.종류 === "건물") p.addScaledVector(d, -0.08);
  if (t === "fire" || t === "lamp") { if (!겨냥.점) return null; const y = 겨냥.종류 === "건물" ? p.y : 땅높이(p.x, p.z); return { t, x: p.x, y, z: p.z, r: 돌림 }; }
  const 가까운 = 건물들.filter((b) => b.t === "floor" && Math.abs(b.x - p.x) < 4.6 && Math.abs(b.z - p.z) < 4.6).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; const 밑 = 가까운 ? 가까운.y - Math.round((가까운.y - (저장.밑 ?? 가까운.y)) / 3) * 0 : null;
  if (t === "roof" && 밑 !== null && d.y > 0.12 && !(겨냥.종류 === "건물" && 겨냥.점.y > 밑 + 2.5)) { const k = (밑 + 3 - o.y) / d.y; if (k > 0 && k < 8) p = o.clone().addScaledVector(d, k); }
  const cx = (Math.floor(p.x / 3) + 0.5) * 3, cz = (Math.floor(p.z / 3) + 0.5) * 3; let x = cx, z = cz, R = 돌림, y;
  if (벽무리.includes(t)) { const dx = p.x - cx, dz = p.z - cz; if (Math.abs(dx) > Math.abs(dz)) { x = cx + Math.sign(dx) * 1.5; R = 돌림 % 2 ? 3 : 1; } else { z = cz + (Math.sign(dz) || 1) * 1.5; R = 돌림 % 2 ? 2 : 0; } }
  if (밑 !== null) { const q = p.y - 밑; let 단 = Math.floor((q + 0.7) / 3); if (t === "roof") 단 = Math.max(1, Math.floor((q + 1.4) / 3)); if (t === "floor") 단 = q > 2.2 ? Math.round(q / 3) : 0; y = 밑 + Math.max(0, 단) * 3; }
  else { y = -1e9; const w = 벽무리.includes(t) ? 0.5 : 1.5; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) y = Math.max(y, 땅높이(x + a * w, z + b * w)); if (t === "floor") y += 0.14; else if (t !== "roof") y -= 0.1; y = Math.max(y, 0.35); }
  return { t, x, y, z, r: t === "floor" ? 0 : R };
}
const 겹치나 = (a) => 건물들.some((b) => Math.abs(a.x - b.x) < 0.3 && Math.abs(a.z - b.z) < 0.3 && Math.abs(a.y - b.y) < 0.5 && (a.t === b.t || (벽무리.includes(a.t) && 벽무리.includes(b.t))));

// ── 빛돌 ──
const 빛돌들 = 빛돌자리().map((p, i) => {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2a8fb8, emissive: 0x38c8ff, emissiveIntensity: 1.6, roughness: 0.12, metalness: 0.1, flatShading: true }); let s = 31 + i * 7; const q = () => ((s = (s * 16807) % 2147483647) / 2147483647); q(); q();
  for (let k = 0; k < 8; k++) { const h = k ? 0.35 + q() * 0.75 : 1.5, w = 0.07 + h * 0.07, a = k * 2.4, c = new THREE.Mesh(합치기([new THREE.CylinderGeometry(w, w * 0.85, h, 6).translate(0, h / 2, 0), new THREE.ConeGeometry(w, w * 2, 6).translate(0, h + w, 0)]), m); c.position.set(Math.cos(a) * 0.17 * (k ? 1 : 0), -0.1, Math.sin(a) * 0.17 * (k ? 1 : 0)); c.rotation.set(Math.sin(a) * 0.5 * (k ? 1 : 0.1), 0, -Math.cos(a) * 0.5 * (k ? 1 : 0.1)); c.castShadow = true; g.add(c); }
  const 기둥 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 70, 20, 1, true).translate(0, 35, 0), new THREE.ShaderMaterial({ uniforms: 공용, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `varying float vY; varying vec3 vN,vD; uniform vec3 uCam; void main(){ vY=position.y/70.; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vD=normalize(w.xyz-uCam); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying float vY; varying vec3 vN,vD; uniform float uTime,uNight; void main(){ float f=pow(abs(dot(vN,normalize(vec3(vD.x,0.,vD.z)))),2.5)*pow(1.-vY,1.7)*(.8+.2*sin(uTime*1.5-vY*22.)); gl_FragColor=vec4(vec3(.12,.55,.95)*f*mix(.85,.14,uNight),1.); }` })); g.add(기둥);
  g.position.set(p.x, 원래높이(p.x, p.z), p.z); g.번호 = i; g.visible = !저장.빛돌.includes(i); 장면.add(g); return g;
});
const 글라이더있나 = () => 저장.빛돌.length > 0;

// ── 주인공 ──
const 집 = 시작위치(), 나 = { p: V(집.x, 0, 집.z), v: V(), yaw: 설정.섬반지름 > 0 ? Math.atan2(집.x - 호수.x, 집.z - 호수.z) : 0, pitch: 0.02, 땅위: false, 활공: false, 물속: false, 걸음: 0, 흔들: 0 }; let 시각 = 저장.시각;
if (저장.자리) { [나.p.x, 나.p.y, 나.p.z, 나.yaw, 나.pitch] = 저장.자리; }
const 키 = {}, 막대 = { x: 0, y: 0 }; let 도구 = 0, 돌림 = 0, 놀이중 = false, 누름 = 0, 톡 = 0, 쿨 = 0, 휘두름 = 0; // 톡: 아주 짧게 누른 것도 놓치지 않게 기억한다
const 보는쪽 = () => V(-Math.sin(나.yaw) * Math.cos(나.pitch), Math.sin(나.pitch), -Math.cos(나.yaw) * Math.cos(나.pitch));
function 근처물체(x, z, R, f) { const a0 = Math.floor((x - R) / 조각), a1 = Math.floor((x + R) / 조각), b0 = Math.floor((z - R) / 조각), b1 = Math.floor((z + R) / 조각); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const c = 조각들.get(열(a, b)); if (c) for (const o of c.물체) { const d = Math.hypot(o.x - x, o.z - z); if (d < R) f(o, d); } } }
function 디딜높이(x, z, 발) { let h = 땅높이(x, z); 근처물체(x, z, 4, (o, d) => { if (o.종류 === 물체.바위 && d < o.크기) { const t = o.y + o.크기 * (-0.12 + 0.68 * Math.sqrt(1 - (d / o.크기) ** 2)); if (t < 발 + 0.55 && t > h) h = t; } });
  for (const b of 건물들) { if (Math.abs(b.x - x) > 2.4 || Math.abs(b.z - z) > 2.4) continue; const f = 비탈표[b.t]; if (f) { const [u, w] = 안쪽좌표(b, x, z), k = f(u, w); if (k !== null && b.y + k < 발 + 0.62 && b.y + k > h) h = b.y + k; } else for (const s of b.상자) if (x > s[0] - 0.2 && x < s[3] + 0.2 && z > s[2] - 0.2 && z < s[5] + 0.2 && s[4] < 발 + 0.5 && s[4] > h) h = s[4]; } return h; }
function 밀어내기(p) { const r0 = 0.3; 근처물체(p.x, p.z, 4, (o, d) => { let R = 0; if (o.종류 <= 1) R = 0.3 * o.크기 + r0; else if (o.종류 === 물체.바위) { const t = o.y + o.크기 * 0.56; if (t > p.y + 0.5) R = o.크기 * 0.95; if (d < o.크기 && o.y + o.크기 * (-0.12 + 0.68 * Math.sqrt(1 - (d / o.크기) ** 2)) < p.y + 0.5) R = 0; } if (d < R && d > 0.001) { p.x = o.x + (p.x - o.x) / d * R; p.z = o.z + (p.z - o.z) / d * R; } });
  for (const b of 건물들) { if (비탈표[b.t] || Math.abs(b.x - p.x) > 2.6 || Math.abs(b.z - p.z) > 2.6) continue; for (const s of b.상자) { if (s[4] < p.y + 0.5 || s[1] > p.y + 1.75) continue; const x = 사이(p.x, s[0], s[3]), z = 사이(p.z, s[2], s[5]), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d >= r0) continue; if (d > 0.001) { p.x = x + dx / d * r0; p.z = z + dz / d * r0; } else { const e = [p.x - s[0], s[3] - p.x, p.z - s[2], s[5] - p.z], k = e.indexOf(Math.min(...e)); if (k === 0) p.x = s[0] - r0; if (k === 1) p.x = s[3] + r0; if (k === 2) p.z = s[2] - r0; if (k === 3) p.z = s[5] + r0; } } } }
function 움직이기(dt) {
  const 앞 = (키.KeyW || 키.ArrowUp ? 1 : 0) - (키.KeyS || 키.ArrowDown ? 1 : 0) - 막대.y, 옆 = (키.KeyD || 키.ArrowRight ? 1 : 0) - (키.KeyA || 키.ArrowLeft ? 1 : 0) + 막대.x; let m = Math.min(1, Math.hypot(앞, 옆)); const s = Math.sin(나.yaw), c = Math.cos(나.yaw); let wx = -s * 앞 + c * 옆, wz = -c * 앞 - s * 옆; const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l;
  const 달리기 = 키.ShiftLeft || 키.ShiftRight || Math.hypot(막대.x, 막대.y) > 0.92, 물깊이 = -나.p.y; const 전물 = 나.물속; 나.물속 = 물깊이 > 1.05; if (나.물속 && !전물 && 나.v.y < -3) 효과음.풍덩();
  let 빠르기 = (달리기 ? 설정.달리는속도 : 설정.걷는속도) * m; if (나.물속) 빠르기 *= 0.55; else if (물깊이 > 0.3) 빠르기 *= 0.75;
  const 펼칠까 = 키.Space && 글라이더있나() && !나.땅위 && !나.물속 && (나.활공 || (나.v.y < 0.5 && 나.p.y - 디딜높이(나.p.x, 나.p.z, 나.p.y) > 1.2)); if (펼칠까 && !나.활공) { 효과음.펼침(); 한번("활공"); } 나.활공 = 펼칠까;
  if (나.활공) { const q = 사이(-나.pitch, -0.35, 0.9), v = 설정.글라이더속도 * (1 + q * 0.7); 나.v.x += (-s * v - 나.v.x) * dt * 1.6; 나.v.z += (-c * v - 나.v.z) * dt * 1.6; 나.v.y += (-설정.글라이더낙하 * (1 + Math.max(0, q) * 4.5) - 나.v.y) * dt * 3; }
  else { const k = 나.땅위 ? 11 : 나.물속 ? 3 : 2.2; 나.v.x += (wx * 빠르기 - 나.v.x) * Math.min(1, k * dt); 나.v.z += (wz * 빠르기 - 나.v.z) * Math.min(1, k * dt);
    if (나.물속) { const 뜸 = 사이((물깊이 - 1.3) * 7, -6, 9); 나.v.y += (뜸 - 나.v.y * 3.2) * dt; if (키.Space) 나.v.y += 9 * dt; if (키.Space && 물깊이 < 1.35) 나.v.y = Math.max(나.v.y, 2.6); if (키.KeyC || 키.ControlLeft) 나.v.y -= 15 * dt; } else 나.v.y -= 설정.중력 * dt; }
  if (나.땅위 && 키.Space && !나.물속) { 나.v.y = 설정.점프힘; 나.땅위 = false; }
  const 전 = 나.p.clone(); 나.p.x += 나.v.x * dt; 나.p.z += 나.v.z * dt; if (최대조각 < 1e9) { const d = Math.hypot(나.p.x, 나.p.z); if (d > 최대조각) { 나.p.x *= 최대조각 / d; 나.p.z *= 최대조각 / d; 알림("여기서부터는 너무 먼 바다예요"); } } 밀어내기(나.p);
  let h = 디딜높이(나.p.x, 나.p.z, 나.p.y); const 땅 = 땅높이(나.p.x, 나.p.z); // 너무 가파른 절벽은 걸어서 못 올라간다
  if (h === 땅 && !나.물속) { const n = 땅기울기(나.p.x, 나.p.z); if (n.y < 0.6 && 나.땅위 && h > 나.p.y + 0.001) { const 밀 = (0.6 - n.y) * 20 + 2; 나.p.x = 전.x + n.x * 밀 * dt; 나.p.z = 전.z + n.z * 밀 * dt; h = 디딜높이(나.p.x, 나.p.z, 나.p.y); } }
  나.p.y += 나.v.y * dt; if (나.p.y <= h || (나.땅위 && 나.v.y <= 0 && 나.p.y - h < 0.42)) { if (!나.땅위 && 나.v.y < -7) { 효과음.발(); 나.충격 = Math.min(0.35, -나.v.y * 0.018); } 나.p.y = h; 나.v.y = 0; 나.땅위 = true; } else 나.땅위 = false;
  for (const b of 건물들) if (b.t === "floor" && 나.v.y > 0 && Math.abs(b.x - 나.p.x) < 1.7 && Math.abs(b.z - 나.p.z) < 1.7 && 나.p.y + 1.8 > b.y - 0.2 && 나.p.y < b.y - 0.5) { 나.v.y = 0; 나.p.y = Math.min(나.p.y, b.y - 2.02); }
  const 속 = Math.hypot(나.v.x, 나.v.z); if (나.땅위 && 속 > 0.5) { const 전걸음 = Math.floor(나.걸음); 나.걸음 += 속 * dt * 0.62; if (Math.floor(나.걸음) !== 전걸음) 효과음.발(물깊이 > 0.05); }
}
let 부드러운눈 = null;
function 카메라맞추기(dt) { const 속 = Math.hypot(나.v.x, 나.v.z); 나.흔들 += ((나.땅위 ? Math.min(1, 속 / 6) : 0) - 나.흔들) * Math.min(1, dt * 8); 나.충격 = (나.충격 || 0) * Math.exp(-dt * 7); const 눈 = 나.p.y + 1.66 - 나.충격; if (부드러운눈 === null || Math.abs(눈 - 부드러운눈) > 1.5 || !나.땅위) 부드러운눈 = 눈; else 부드러운눈 += (눈 - 부드러운눈) * Math.min(1, dt * 16);
  const b = 나.걸음 * Math.PI; 카.position.set(나.p.x + Math.cos(나.yaw) * Math.cos(b) * 0.022 * 나.흔들, 부드러운눈 + Math.abs(Math.sin(b)) * 0.045 * 나.흔들, 나.p.z - Math.sin(나.yaw) * Math.cos(b) * 0.022 * 나.흔들); 카.rotation.set(나.pitch, 나.yaw, 나.활공 ? Math.sin(시간 * 0.9) * 0.03 : 0); const f = 기본시야 * (1 + (나.활공 ? 0.13 : 사이((속 - 5) / 40, 0, 0.1))); if (Math.abs(카.fov - f) > 0.05) { 카.fov += (f - 카.fov) * Math.min(1, dt * 5); 카.updateProjectionMatrix(); } 카.updateMatrixWorld(); }

// ── 겨냥: 눈앞에 무엇이 있는지 ──
let 겨냥 = {};
function 상자맞추기(o, d, s, 최대) { let a = 0, b = 최대; for (let k = 0; k < 3; k++) { const p = o.getComponent(k), q = d.getComponent(k); if (Math.abs(q) < 1e-6) { if (p < s[k] || p > s[k + 3]) return null; continue; } let u = (s[k] - p) / q, w = (s[k + 3] - p) / q; if (u > w) [u, w] = [w, u]; a = Math.max(a, u); b = Math.min(b, w); if (a > b) return null; } return a; }
function 겨냥하기() {
  const o = 카.position, d = 보는쪽(), 최대 = 도구 > 1 ? 8 : 4.6; let t = 최대, 답 = {}; for (let s = 0.2; s < 최대; s += 0.12) if (o.y + d.y * s < 땅높이(o.x + d.x * s, o.z + d.z * s)) { t = s; 답 = { 종류: "땅" }; break; }
  근처물체(o.x, o.z, 7, (k) => { const R = k.종류 <= 1 ? 0.38 * k.크기 : k.종류 === 물체.바위 ? k.크기 * 0.95 : 0.5 * k.크기, 키 = k.종류 <= 1 ? 9 : k.종류 === 물체.바위 ? k.크기 * 0.7 : k.크기 * 0.8; const s = 상자맞추기(o, d, [k.x - R, k.y - 0.3, k.z - R, k.x + R, k.y + 키, k.z + R], t); if (s !== null && s < t && (k.종류 < 3 || 도구 === 0)) { t = s; 답 = { 종류: "물체", 것: k }; } });
  for (const b of 건물들) { if (Math.abs(b.x - o.x) > 11 || Math.abs(b.z - o.z) > 11) continue; const f = 비탈표[b.t]; if (f) { for (let s = 0.1; s < t; s += 0.1) { const [u, w] = 안쪽좌표(b, o.x + d.x * s, o.z + d.z * s), h = f(u, w); if (h !== null && Math.abs(o.y + d.y * s - b.y - h + 0.12) < 0.17) { t = s; 답 = { 종류: "건물", 것: b }; break; } } } else for (const s of b.상자) { const q = 상자맞추기(o, d, s, t); if (q !== null && q < t) { t = q; 답 = { 종류: "건물", 것: b }; } } }
  if (답.종류) { 답.점 = o.clone().addScaledVector(d, t); 답.거리 = t; } 겨냥 = 답;
}

// ── 도구 쓰기 ──
const 조각먼지 = { m: new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 0.7), new THREE.MeshStandardMaterial({ roughness: 1 }), 90), 것: [] }; 조각먼지.m.frustumCulled = false; 조각먼지.m.castShadow = false; for (let i = 0; i < 90; i++) { 조각먼지.것.push({ p: V(0, -99, 0), v: V(), r: V(), s: 0 }); 조각먼지.m.setColorAt(i, new THREE.Color()); } let 먼지번호 = 0; 장면.add(조각먼지.m);
function 튀기기(p, 색, n = 9, 힘 = 2.4) { const c = new THREE.Color(); for (let i = 0; i < n; i++) { const k = 먼지번호++ % 90, q = 조각먼지.것[k]; q.p.copy(p); q.v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).multiplyScalar(힘 * 1.6); q.r.set(Math.random() * 6, Math.random() * 6, 0); q.s = 0.025 + Math.random() * 0.05; 조각먼지.m.setColorAt(k, c.set(색).multiplyScalar(0.6 + Math.random() * 0.8)); } 조각먼지.m.instanceColor.needsUpdate = true; }
const 쓰러지는 = [];
function 물체없애기(o) { const c = o.조각; c.물체.splice(c.물체.indexOf(o), 1); const k = 열(c.cx, c.cz); (저장.없앤것[k] ||= []).push(o.id); 숲바뀜 = true; }
function 얻기(무엇, 수) { 저장.재료[무엇] += 수; 알림(`${무엇} +${수}`, 900); 화면글(); }
function 도구쓰기(오른쪽) {
  if (쿨 > 0) return; const 건 = 건축표[도구 - 2];
  if (건) { if (오른쪽) { 돌림 = (돌림 + 1) % 4; 쿨 = 0.25; return; } const b = 놓을자리(건.종류); if (!b) return; 쿨 = 0.3; if (겹치나(b)) { 효과음.안됨(); return 알림("여기에는 이미 있어요", 900); } const 모자람 = Object.entries(건.재료).filter(([k, n]) => 저장.재료[k] < n); if (모자람.length) { 효과음.안됨(); return 알림(`${모자람.map(([k, n]) => `${k} ${n - 저장.재료[k]}개`).join(", ")}가 더 필요해요`, 1500); } for (const [k, n] of Object.entries(건.재료)) 저장.재료[k] -= n; 건물놓기(b); 효과음.짓기(); if (건.종류 !== "roof" || 건물들.some((q) => 벽무리.includes(q.t))) 한번(건.종류); 화면글(); return; }
  쿨 = 도구 ? 0.3 : 0.42; 휘두름 = 1; const g = 겨냥;
  if (도구 === 1) { if (g.종류 !== "땅" || g.거리 > 4.6) return; if (오른쪽) { if (저장.재료.흙 < 1) { 효과음.안됨(); return 알림("흙이 없어요. 먼저 땅을 파 보세요", 1200); } 저장.재료.흙--; 땅바꾸기(g.점, 1); } else { 저장.재료.흙++; 땅바꾸기(g.점, -1); 한번("삽"); } 효과음.흙(); 튀기기(g.점, "#4a3320", 8, 1.8); 화면글(); return; }
  if (g.종류 === "물체") { const o = g.것; o.맞음 = (o.맞음 || 0) + 1;
    if (o.종류 <= 1) { 효과음.나무(); 튀기기(g.점, "#c79a62"); 튀기기(V(o.x, o.y + 5 * o.크기, o.z), "#3d5220", 6, 1.5); if (o.맞음 >= 설정.나무체력) { 물체없애기(o); const k = 숲것.쓰러질나무(o), d = 보는쪽(); k.축 = V(d.z, 0, -d.x).normalize(); k.각 = 0; k.속 = 0.25; k.o = o; 장면.add(k); 쓰러지는.push(k); 한번("나무"); } }
    else if (o.종류 === 물체.바위) { 효과음.돌(); 튀기기(g.점, "#8d8a84"); if (o.맞음 >= 설정.바위체력) { 튀기기(V(o.x, o.y + 0.4, o.z), "#8d8a84", 30, 3); 물체없애기(o); 얻기("돌", 설정.바위에서얻는양); 한번("돌"); } }
    else { 효과음.흙(); 튀기기(g.점, "#3d5220", 14); 물체없애기(o); if (o.종류 === 물체.덤불) 얻기("나무", 1); } }
  else if (g.종류 === "건물") { const b = g.것; b.맞음 = (b.맞음 || 0) + 1; 효과음.나무(); 튀기기(g.점, "#9a7448"); if (b.맞음 >= 2) { 건물치우기(b); for (const [k, n] of Object.entries(건축표.find((q) => q.종류 === b.t).재료)) 저장.재료[k] += n; 알림("건물을 거두고 재료를 돌려받았어요", 1100); 화면글(); } }
  else if (g.종류 === "땅") { 효과음.흙(); 튀기기(g.점, "#4a3320", 4, 1.2); }
}
// 손에 든 도구 모양
const 손 = new THREE.Group(); 카.add(손); const 손도구 = [new THREE.Group(), new THREE.Group()]; { const 자루 = (L) => new THREE.Mesh(합치기([통(L, 0.016, 0, 0, 0, "y", 0.8)]), 판자재질); const 날 = new THREE.Shape([[0, -0.035], [0.06, -0.03], [0.14, -0.085], [0.165, 0], [0.145, 0.07], [0.06, 0.03], [0, 0.035]].map(([x, y]) => new THREE.Vector2(x, y))); const a = new THREE.Mesh(new THREE.ExtrudeGeometry(날, { depth: 0.012, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.011, bevelSegments: 2 }), 쇠재질); a.position.set(0.0, 0.25, -0.006); const 뒤 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, 0.045), 쇠재질); 뒤.position.set(-0.005, 0.25, 0); 손도구[0].add(자루(0.62), a, 뒤); 손도구[0].rotation.y = Math.PI / 2;
  const 삽 = new THREE.Shape(); 삽.moveTo(-0.07, 0); 삽.lineTo(0.07, 0); 삽.quadraticCurveTo(0.085, 0.14, 0, 0.21); 삽.quadraticCurveTo(-0.085, 0.14, -0.07, 0); const b = new THREE.Mesh(new THREE.ExtrudeGeometry(삽, { depth: 0.005, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), 쇠재질); b.position.y = 0.33; 손도구[1].add(자루(0.72), b); for (const g of 손도구) { 손.add(g); g.traverse((m) => { m.receiveShadow = true; m.frustumCulled = false; }); } }
function 손움직이기(dt) { 휘두름 = Math.max(0, 휘두름 - dt * 2.7); const s = Math.sin(Math.pow(휘두름, 1.5) * Math.PI), b = 나.걸음 * Math.PI; 손도구.forEach((g, i) => (g.visible = 도구 === i && !나.활공)); 손.position.set(0.36 - s * 0.16 + Math.cos(b) * 0.008 * 나.흔들, -0.34 + s * 0.12 - Math.abs(Math.sin(b)) * 0.014 * 나.흔들, -0.58 - s * 0.16); 손.rotation.set(-0.35 - s * (도구 ? 1.25 : 1.0), 0.28 + s * 0.3, 0.1 + s * 0.3); }
// 글라이더 날개
const 날개 = (() => { const g = new THREE.Group(), n = 14, P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; for (let j = 0; j <= 4; j++) { const w = j / 4; P.push(u * 2.6, 0.55 * (1 - u * u) + 0.13 * Math.sin(w * 3.1) * Math.abs(Math.cos(u * 9.4)), -0.95 + w * (1.5 - Math.abs(u) * 0.75) + Math.abs(u) * 0.35); U.push(i / n, w); if (i && j) { const a = (i - 1) * 5 + j - 1, b = i * 5 + j - 1; I.push(a, a + 1, b, b, a + 1, b + 1); } } } const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); const c = document.createElement("canvas"); c.width = 256; c.height = 32; const x = c.getContext("2d"); ["#b8452a", "#e8dcc2", "#b8452a", "#d98a2b", "#b8452a", "#e8dcc2", "#b8452a"].forEach((k, i) => { x.fillStyle = k; x.fillRect(i * 37, 0, 37, 32); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.85 })); m.castShadow = true; g.add(m); const 봉 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.9).rotateZ(Math.PI / 2), 쇠재질); 봉.position.set(0, -0.98, -0.45); g.add(봉); for (const s of [-1, 1]) { const 줄 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.62), 쇠재질); 줄.position.set(s * 0.68, -0.28, -0.45); 줄.rotation.z = -s * 0.33; g.add(줄); } g.position.set(0, 0.72, -0.25); g.visible = false; 카.add(g); return g; })();
// 하늘을 나는 새 떼
const 새들 = (() => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.3, 0, 0, 0.3, -0.55, 0, 0.06, 0, 0, -0.3, 0.55, 0, 0.06, 0, 0, 0.3, -0.55, 0, 0.06, 0, 0, 0.12, -1.05, 0, 0.3, 0.55, 0, 0.06, 1.05, 0, 0.3, 0, 0, 0.12], 3)); const n = 26, d = new Float32Array(n * 4); for (let i = 0; i < d.length; i++) d[i] = Math.random(); g.setAttribute("a", new THREE.InstancedBufferAttribute(d, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...공용, uC: { value: V() } }, side: THREE.DoubleSide, vertexShader: `attribute vec4 a; uniform float uTime; uniform vec3 uC; void main(){ float q=floor(a.w*2.); float t=uTime*(.055+.012*q)+q*2.5; float R=70.+q*55.; vec3 c=uC+vec3(cos(t)*R,48.+q*26.+sin(t*1.7)*9.,sin(t)*R)+(a.xyz-.5)*vec3(24.,9.,24.); vec3 f=normalize(vec3(-sin(t),0.,cos(t))),r=vec3(f.z,0.,-f.x); float w=sin(uTime*(7.+a.x*2.)+a.y*40.)*smoothstep(-.2,.5,sin(uTime*.6+a.z*9.)); vec3 p=c+r*position.x*.8-f*position.z*.8+vec3(0.,abs(position.x)*w*.55,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `uniform vec3 uLightCol; uniform float uNight; void main(){ if(uNight>.6) discard; gl_FragColor=vec4(vec3(.035)*uLightCol+.01,1.); }` })); m.frustumCulled = false; 장면.add(m); return m; })();
const 미리보기 = { g: null, t: "", m: new THREE.MeshBasicMaterial({ color: 0x60ff90, transparent: true, opacity: 0.4, depthWrite: false }) };
function 미리보기맞추기() { const 건 = 건축표[도구 - 2], b = 건 && 놀이중 ? 놓을자리(건.종류) : null; if (!b) { if (미리보기.g) 미리보기.g.visible = false; return; } if (미리보기.t !== b.t) { if (미리보기.g) 장면.remove(미리보기.g); const g = (미리보기.g = 건물모양(b.t, 5)); g.traverse((m) => { if (m.isMesh) { m.material = 미리보기.m; m.castShadow = m.receiveShadow = false; } }); 장면.add(g); 미리보기.t = b.t; } const g = 미리보기.g; g.visible = true; g.position.set(b.x, b.y + 0.01, b.z); g.rotation.y = b.r * Math.PI / 2; g.scale.setScalar(1.004); const 됨 = !겹치나(b) && Object.entries(건.재료).every(([k, n]) => 저장.재료[k] >= n); 미리보기.m.color.set(됨 ? 0x40c070 : 0xd04030); }
const 불빛들 = Array.from({ length: 품질.불빛 }, () => { const l = new THREE.PointLight(0xff9238, 0, 22, 1.8); 장면.add(l); return l; });
function 불빛맞추기() { const 가 = [...건물들.filter((b) => b.t === "fire" || b.t === "lamp").map((b) => { const 등 = b.t === "lamp", [x, z] = 등 ? [[0.38, 0], [0, -0.38], [-0.38, 0], [0, 0.38]][b.r] : [0, 0]; return { x: b.x + x, y: b.y + (등 ? 1.27 : 0.75), z: b.z + z, e: 등 ? 7 : 16 * (0.86 + 0.14 * Math.sin(시간 * 11 + b.x) * Math.sin(시간 * 7.3)), c: 등 ? 0xffb060 : 0xff8a30 }; }), ...빛돌들.filter((g) => g.visible).map((g) => ({ x: g.position.x, y: g.position.y + 1.2, z: g.position.z, e: 6, c: 0x40c0ff }))].map((q) => ({ ...q, d: Math.hypot(q.x - 카.position.x, q.z - 카.position.z) })).sort((a, b) => a.d - b.d); 불빛들.forEach((l, i) => { const q = 가[i]; if (!q || q.d > 90) { l.intensity = 0; return; } l.position.set(q.x, q.y, q.z); l.color.set(q.c); l.intensity = q.e * (1 - 0.78 * 공용.uNight.value) * 사이((90 - q.d) / 30, 0, 1); }); }

// ── 화면 글씨와 할 일 ──
const 도구이름 = [["손도끼", "나무·돌 캐기"], ["삽", "파기·쌓기"], ...건축표.map((b) => [b.이름, Object.entries(b.재료).map(([k, n]) => k + n).join(" ")])];
도구이름.forEach(([이름, 글], i) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = `<em>${(i + 1) % 10}</em>${이름}<small>${글}</small>`; b.onclick = () => 도구고르기(i); $("#bar").append(b); });
function 도구고르기(i) { 도구 = (i + 도구이름.length) % 도구이름.length; 화면글(); }
const 할일표 = [["나무", "손도끼로 나무 베기 (왼쪽 클릭)"], ["돌", "바위를 캐서 돌 얻기"], ["빛0", "하늘색 빛기둥 아래의 빛돌 찾기"], ["활공", "높은 곳에서 뛰어내려 글라이더 타기 (스페이스 누르고 있기)"], ["fire", "모닥불 피우기"], ["roof", "벽과 지붕이 있는 집 짓기"], ["빛5", "빛돌 다섯 개 모두 모으기"]];
function 한번(k) { if (저장.한일[k]) return; 저장.한일[k] = 1; const t = 할일표.find((q) => q[0] === k); if (t && 놀이중) 알림(`✔ ${t[1].replace(/ \(.*/, "")}`, 1800); 화면글(); }
function 화면글() { $("#items").innerHTML = Object.entries(저장.재료).map(([k, n]) => `${{ 나무: "🪵", 돌: "🪨", 흙: "🟤" }[k]} ${k} ${n}`).join("<br>") + `<br>💎 빛돌 ${저장.빛돌.length}/5`; const 남 = 할일표.filter(([k]) => !저장.한일[k]).slice(0, 2); $("#goal").innerHTML = 남.length ? "<b>할 일</b><br>" + 남.map(([, t]) => "· " + (손가락 ? t.replace(/ \(.*/, "") : t)).join("<br>") : "이제 마음껏 놀아요!"; [...$("#bar").children].forEach((b, i) => { b.classList.toggle("on", i === 도구); const q = 건축표[i - 2]; b.classList.toggle("no", !!q && Object.entries(q.재료).some(([k, n]) => 저장.재료[k] < n)); }); if (손가락) $("#bar").children[도구].scrollIntoView({ inline: "center", block: "nearest" }); $("#hint").textContent = 도구 === 1 ? (손가락 ? "사용: 파기 · 쌓기 버튼: 쌓기" : "왼쪽: 땅 파기 · 오른쪽: 땅 쌓기") : 도구 > 1 ? (손가락 ? "사용: 놓기 · 돌리기 버튼: 방향" : "왼쪽: 놓기 · R: 돌리기 · 손도끼로 두 번 치면 거두기") : ""; }
let 알림끝 = 0; function 알림(t, ms = 1600) { const b = $("#banner"); b.innerHTML = t; b.style.opacity = 1; 알림끝 = performance.now() + ms; }

// ── 조작 ──
const 캔 = $("#canvas"); let 잠금 = false, 끌기 = null;
addEventListener("keydown", (e) => { if (e.target.tagName === "SELECT") return; if (["Space", "ArrowUp", "ArrowDown"].includes(e.code) && 놀이중) e.preventDefault(); if (e.repeat) return; 키[e.code] = true; if (!놀이중) return; const n = /^Digit(\d)$/.exec(e.code); if (n) 도구고르기((+n[1] + 9) % 10); if (e.code === "KeyR") 돌림 = (돌림 + 1) % 4; if (e.code === "KeyT") { const q = [6.4, 9, 13, 18.1, 22]; 시각 = q.find((v) => v > 시각 + 0.3) ?? q[0]; } if (e.code === "KeyH") $("#hud").hidden = !$("#hud").hidden; if (e.code === "KeyM") 알림(소리켜기끄기() ? "소리 켜짐" : "소리 꺼짐", 800); if (e.code === "Escape" && !잠금) 멈추기(); });
addEventListener("keyup", (e) => (키[e.code] = false)); addEventListener("blur", () => { for (const k in 키) 키[k] = false; 누름 = 0; });
const 돌아보기 = (x, y, k) => { 나.yaw -= x * k * 설정.마우스감도; 나.pitch = 사이(나.pitch - y * k * 설정.마우스감도, -1.54, 1.54); };
addEventListener("mousemove", (e) => { if (!놀이중 || 손가락) return; if (잠금) 돌아보기(사이(e.movementX, -250, 250), 사이(e.movementY, -250, 250), 0.0021); else if (끌기) { 돌아보기(e.clientX - 끌기[0], e.clientY - 끌기[1], 0.004); 끌기 = [e.clientX, e.clientY]; } });
캔.addEventListener("mousedown", (e) => { if (!놀이중 || 손가락) return; 끌기 = [e.clientX, e.clientY]; if (!잠금) 잠그기(); 톡 = 누름 = e.button === 2 ? 2 : 1; }); addEventListener("mouseup", () => { 누름 = 0; 끌기 = null; }); addEventListener("contextmenu", (e) => e.preventDefault()); addEventListener("wheel", (e) => { if (놀이중) 도구고르기(도구 + Math.sign(e.deltaY)); }, { passive: true });
function 잠그기() { try { 캔.requestPointerLock()?.catch?.(() => {}); } catch { /* 마우스를 잡을 수 없으면 끌어서 둘러본다 */ } }
document.addEventListener("pointerlockchange", () => { const 전 = 잠금; 잠금 = document.pointerLockElement === 캔; if (전 && !잠금) 멈추기(); });
if (손가락) { let 걷손 = null, 볼손 = null, s0 = [0, 0], b0 = [0, 0]; const 점 = $("#stick i"); const 끝 = (e) => { if (e.pointerId === 걷손) { 걷손 = null; 막대.x = 막대.y = 0; 점.style.transform = ""; } if (e.pointerId === 볼손) 볼손 = null; };
  캔.addEventListener("pointerdown", (e) => { if (!놀이중) return; 캔.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * 0.42 && 걷손 === null) { 걷손 = e.pointerId; s0 = [e.clientX, e.clientY]; } else if (볼손 === null) { 볼손 = e.pointerId; b0 = [e.clientX, e.clientY]; } });
  캔.addEventListener("pointermove", (e) => { if (e.pointerId === 걷손) { let x = (e.clientX - s0[0]) / 48, y = (e.clientY - s0[1]) / 48; const l = Math.max(1, Math.hypot(x, y)); 막대.x = x / l; 막대.y = y / l; 점.style.transform = `translate(${막대.x * 34}px,${막대.y * 34}px)`; } if (e.pointerId === 볼손) { 돌아보기(e.clientX - b0[0], e.clientY - b0[1], 0.0058); b0 = [e.clientX, e.clientY]; } }); for (const k of ["pointerup", "pointercancel"]) 캔.addEventListener(k, 끝);
  for (const b of document.querySelectorAll("#touch button")) { const k = b.dataset.k, 눌 = (v) => { if (k === "jump") 키.Space = v; if (k === "use") 누름 = v ? 1 : 0; if (k === "alt") 누름 = v ? 2 : 0; if (누름) 톡 = 누름; if (k === "menu" && v) 멈추기(); }; b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); 눌(true); }; b.onpointerup = b.onpointercancel = () => 눌(false); } }
function 멈추기() { if (!놀이중) return; 놀이중 = false; 누름 = 톡 = 0; $("#panel").hidden = false; $("#hud").hidden = true; $("#touch").hidden = true; $("#start").textContent = "계속하기"; 저장하기(); }
$("#start").onclick = () => { 소리시작(); 놀이중 = true; $("#panel").hidden = true; $("#hud").hidden = false; $("#touch").hidden = !손가락; if (!손가락) 잠그기(); else document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.("landscape")).catch(() => {}); 화면글(); 캔.focus?.(); document.activeElement?.blur?.(); };
$("#quality").onchange = (e) => { 쓸값("바람섬:품질", e.target.value); 저장하기(); location.reload(); };
$("#reset").onclick = () => { if (confirm("지은 집과 모은 재료가 모두 사라져요. 정말 처음부터 할까요?")) { 저장막기 = true; localStorage.removeItem(저장이름); location.reload(); } };
addEventListener("pagehide", 저장하기); document.addEventListener("visibilitychange", () => { if (document.hidden) 저장하기(); }); setInterval(() => { if (놀이중) 저장하기(); }, 10000); addEventListener("resize", () => 효과 && 크기맞추기());

// ── 매 순간 ──
let 시간 = 0, 전시각 = 0, 프레임들 = [], 점검 = 0, 조각점검 = 0, 준비 = false;
function 풀값(x, z, d, k) { const c = 풀캐시 && 풀캐시.ox <= x && 풀캐시.oz <= z && 풀캐시.ox + 조각 > x && 풀캐시.oz + 조각 > z ? 풀캐시 : (풀캐시 = 조각찾기(x, z)); if (!c) { d[k] = -50; d[k + 1] = 0; return; } const q = (z - c.oz + 1) * 칸 + x - c.ox + 1; d[k] = c.높이[q]; d[k + 1] = c.덮개[q * 2] / 255; d[k + 2] = c.흙[q] / 255; if (마루.has(Math.floor(x / 3 + 0.001) + "," + Math.floor(z / 3 + 0.001))) d[k + 1] = 0; } let 풀캐시 = null;
function 한장(t) {
  requestAnimationFrame(한장); if (!놀이중 && 준비 && t - 전시각 < 120) return; // 메뉴가 열려 있을 때는 천천히 그려서 컴퓨터를 쉬게 한다
  const 실 = (t - 전시각) / 1000; 전시각 = t; if (!준비) return; const dt = 사이(실, 0.001, 0.1); 시간 += dt;
  if (놀이중) { let 남 = dt; while (남 > 0.0001) { const s = Math.min(남, 1 / 60); 움직이기(s); 남 -= s; } 시각 = (시각 + dt * 24 / 설정.하루길이) % 24; 쿨 -= dt; }
  카메라맞추기(dt); 겨냥하기(); if (놀이중 && (누름 || 톡) && 쿨 <= 0) { 도구쓰기((누름 || 톡) === 2); 톡 = 0; } 그리기(dt);
  if (t > 알림끝) $("#banner").style.opacity = 0;
  // 느리면 그리는 점의 수를 줄이고, 여유가 있으면 늘린다
  if (실 < 0.5 && !document.hidden && 놀이중) 프레임들.push(실); if (프레임들.length >= 90) { const 평 = 프레임들.reduce((a, b) => a + b) / 프레임들.length; 프레임들 = []; const 전 = 배율; if (평 > 1 / 42) 배율 = Math.max(0.55, 배율 - 0.12); else if (평 < 1 / 57 && 배율 < 1 && 빠름++ > 4) { 배율 = Math.min(1, 배율 + 0.06); 빠름 = 0; } if (전 !== 배율) 크기맞추기(); $("#fps").textContent = `1초에 ${Math.round(1 / 평)}장 · ${효과.w}×${효과.h} · ${그래픽카드.replace(/^ANGLE \((.*)\)$/, "$1").slice(0, 60)}`; window.초당 = 1 / 평; }
}
let 빠름 = 0;
function 그리기(dt, 처음 = false) {
  공용.uTime.value = 시간; 공용.uCam.value.copy(카.position);
  if (처음 || (조각점검 -= dt) < 0) { 조각점검 = 0.5; 조각정하기(); } 조각일시키기(); for (const c of 조각들.values()) c.자세히(Math.max(0, Math.hypot(c.ox + 32 - 카.position.x, c.oz + 32 - 카.position.z) - 45));
  if (풀바뀜 || 풀자리.distanceTo(카.position) > 9) { 풀바뀜 = false; 풀자리.copy(카.position); 풀캐시 = null; 풀것.지도고치기(풀값, 카.position.x, 카.position.z); } if (숲바뀜 || 숲자리.distanceTo(카.position) > 5) { 숲바뀜 = false; 숲자리.copy(카.position); 숲것.다시심기(조각들.values(), 카.position); }
  풀것.행렬.value.multiplyMatrices(카.projectionMatrix, 카.matrixWorldInverse.copy(카.matrixWorld).invert());
  for (let i = 쓰러지는.length - 1; i >= 0; i--) { const k = 쓰러지는[i]; k.속 += Math.sin(k.각 + 0.12) * 2.2 * dt; const 끝각 = 1.5; if (k.각 < 끝각) { k.각 = Math.min(끝각, k.각 + k.속 * dt); k.quaternion.setFromAxisAngle(k.축, k.각); if (k.각 >= 끝각) { 효과음.쿵(); 얻기("나무", Math.round(설정.나무에서얻는양 * k.o.크기)); k.끝 = 시간 + 1.6; } } else if (시간 > k.끝) { k.position.y -= dt * 1.1; if (시간 > k.끝 + 1.5) { 장면.remove(k); 쓰러지는.splice(i, 1); } } }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); 조각먼지.것.forEach((q, i) => { if (q.s > 0) { q.v.y -= 11 * dt; q.p.addScaledVector(q.v, dt); q.s -= dt * 0.05; if (q.p.y < 땅높이(q.p.x, q.p.z)) { q.v.set(0, 0, 0); q.s -= dt * 0.1; } } E.set(q.r.x + q.p.y * 3, q.r.y, 0); 조각먼지.m.setMatrixAt(i, M.compose(q.p, Q.setFromEuler(E), V(Math.max(0, q.s), Math.max(0, q.s), Math.max(0, q.s)))); }); 조각먼지.m.instanceMatrix.needsUpdate = true;
  for (const g of 빛돌들) if (g.visible) { g.children[0].material.emissiveIntensity = (1.4 + Math.sin(시간 * 2 + g.번호) * 0.5) * (1 - 0.75 * 공용.uNight.value); const d = Math.hypot(g.position.x - 나.p.x, g.position.y - 나.p.y, g.position.z - 나.p.z); if (d < 2.1 && 놀이중) { g.visible = false; 저장.빛돌.push(g.번호); 효과음.빛돌(); 튀기기(g.position.clone().setY(g.position.y + 1), "#60d8ff", 40, 3); 한번("빛0"); const n = 저장.빛돌.length; 알림(n === 1 ? "첫 번째 빛돌! 글라이더를 얻었어요<br><small>높은 곳에서 뛰어내리고 " + (손가락 ? "점프 버튼을" : "스페이스를") + " 누르고 있어 보세요</small>" : n === 5 ? "빛돌을 모두 모았어요!<br><small>이제 밤하늘에 오로라가 떠요</small>" : `빛돌 ${n}/5`, 5500); if (n === 5) { 한번("빛5"); 시각 = 21.5; } 화면글(); 저장하기(); } }
  공용.uAurora.value = 저장.빛돌.length >= 5 ? 1 : 0; 날개.visible = !!나.활공; 새들.material.uniforms.uC.value.set(-30, 땅높이(0, 0) + 20, 0); 손움직이기(dt); 미리보기맞추기(); 불빛맞추기(); 등불재질.emissiveIntensity = 7 - 5.6 * 공용.uNight.value;
  const 노출 = 하늘것.갱신(시각, 시간, 카, 처음); r.info.reset(); 효과.그리기(장면, 카, 노출);
  if (놀이중 && (점검 -= dt) < 0) { 점검 = 0.15; $("#cross").classList.toggle("on", 겨냥.종류 === "물체" || 겨냥.종류 === "건물"); const h = Math.floor(시각), m = Math.floor((시각 % 1) * 6) * 10; $("#clock").textContent = `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${String(m).padStart(2, "0")}`; const 가 = 빛돌들.filter((g) => g.visible).map((g) => [Math.hypot(g.position.x - 나.p.x, g.position.z - 나.p.z), g]).sort((a, b) => a[0] - b[0])[0]; if (가) { const g = 가[1].position, a = Math.atan2(-(g.x - 나.p.x), -(g.z - 나.p.z)) - 나.yaw; $("#compass").innerHTML = `빛돌 <i style="transform:rotate(${(-a * 180 / Math.PI).toFixed(0)}deg)">⬆</i> ${Math.round(가[0])}m`; } else $("#compass").textContent = "🌌"; const 바닥 = 땅높이(나.p.x, 나.p.z); 주변소리(시간, { 높이: Math.max(0, 나.p.y), 속도: 나.활공 || !나.땅위 ? 나.v.length() : 0, 물가: 사이(1 - (바닥 - 0.3) / 4, 0, 1), 밤: 공용.uNight.value, 숲: 숲정도(나.p.x, 나.p.z) }); }
}

const 재기 = (이름) => { (window.걸린시간 ||= []).push([이름, Math.round(performance.now())]); };
async function 시작() {
  const b = $("#start"), 쉬기 = () => new Promise((f) => setTimeout(f, 15)); await 쉬기(); 재기("시작"); await 재질그림만들기(r); 재기("재질"); b.textContent = "나무를 심는 중..."; await 쉬기(); 효과 = new 화면효과(r, 품질); 크기맞추기(); 하늘것 = new 하늘(r, 장면, 품질); 재기("하늘"); await 쉬기(); 숲것 = new 숲(r, 장면, 품질); 재기("숲"); 풀것 = new 풀밭(장면, 품질); 재기("풀");
  조각정하기(); const 모두 = 목록.length; while (목록.some(([d, a, c], i) => i < 260 && !조각들.has(열(a, c)))) { 조각일시키기(12); b.textContent = `섬을 만드는 중... ${Math.min(99, Math.round(조각들.size / Math.min(260, 모두) * 100))}%`; await 쉬기(); }
  for (const [t, x, y, z, k] of 저장.건물) 건물놓기({ t, x, y, z, r: k }, false); if (!저장.자리) 나.p.y = 땅높이(나.p.x, 나.p.z); 나.p.y = Math.max(나.p.y, 땅높이(나.p.x, 나.p.z)); 재기("땅"); 카메라맞추기(0.01); b.textContent = "빛을 준비하는 중..."; 하늘것.갱신(시각, 0, 카, true); r.setRenderTarget(효과.A); const 셰이더 = r.compileAsync(장면, 카); r.setRenderTarget(null); await Promise.all([셰이더, 효과.미리준비()]); 재기("셰이더"); 그리기(0.016, true); gl.finish(); 재기("첫장면"); 준비 = true; b.disabled = false; b.textContent = 저장.자리 ? "이어서 하기" : "섬으로 떠나기"; 화면글();
}
window.게임 = { 나, 카, 저장, 조각들, 건물들, 건물놓기, 땅높이, 땅바꾸기, r, 설정, 키, 장면, 도구고르기, 빛돌들, get 겨냥() { return 겨냥; }, get 시각() { return 시각; }, set 시각(v) { 시각 = v; }, get 효과() { return 효과; }, 누르기: (v) => (누름 = v) };
requestAnimationFrame(한장); 시작().catch((e) => { console.error(e); $("#message").textContent = "3D 화면을 열지 못했어요. 크롬이나 엣지 최신 버전으로 열거나 그래픽을 낮음으로 바꿔 보세요."; });
