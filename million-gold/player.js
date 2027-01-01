// 주인공: 움직임, 점프, 충돌, 카메라, 걷는 동작
import * as THREE from "three";
import { 설정 } from "./settings.js";
import { 사건 } from "./events.js";
import { 조형, 놓기, 네모, 통, 공, 재질, 사이 } from "./art.js";

const 반지름 = 0.36, 키 = 1.62, 눈높이 = 1.48;

export class 주인공 {
  constructor(장면, 카메라) {
    this.카메라 = 카메라; this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.좌우 = 0; this.위아래 = 0; this.시점 = 설정.시작시점;
    this.땅 = true; this.공중시간 = 0; this.점프예약 = 0; this.바닥종류 = "흙"; this.걸음 = 0; this.몸각 = 0; this.착지 = 0; this.눈y = 0; this.시야 = 0; this.거리 = 0; this.높이차 = 0;
    this.#모습(장면);
  }
  #모습(장면) { // 안전모를 쓴 꼬마 탐험가
    const 옷 = "#5f8f93", 바지 = "#5d5a6b", 살 = "#eec3a0", 모 = "#e8b04a", 신 = "#6b5140"; this.모형 = new THREE.Group(); this.모형.rotation.order = "YXZ"; 장면.add(this.모형);
    const 부품 = (채우기, x, y, z, 부모 = this.모형) => { const k = new 조형(7); 채우기(k); const o = 놓기(부모, k.완성(), { x, y, z }); return o; };
    this.몸통 = 부품((k) => { k.넣기(통(0.19, 0.27, 0.5, 8), 옷, { y: 0.25, 그늘: 0.2 }); k.넣기(통(0.275, 0.275, 0.07, 8), 신, { y: 0.07 }); k.넣기(네모(0.36, 0.38, 0.2), "#a5744e", { y: 0.27, z: 0.27 }); k.넣기(통(0.1, 0.1, 0.42, 7), "#d9c7a3", { y: 0.52, z: 0.27, rz: 1.57 }); k.넣기(통(0.17, 0.2, 0.09, 8), "#c9604f", { y: 0.5 }); }, 0, 0.44, 0);
    this.머리 = 부품((k) => { k.넣기(공(0.3, 2), 살, { y: 0.24, sy: 0.92, 얼룩: 0.02, 그늘: 0.12 }); for (const s of [-1, 1]) { k.넣기(공(0.038, 1), "#3b3136", { x: s * 0.11, y: 0.22, z: -0.275, sy: 1.5 }); k.넣기(공(0.045, 0), "#e59d86", { x: s * 0.18, y: 0.14, z: -0.235, sz: 0.5 }); } k.넣기(new THREE.SphereGeometry(0.335, 9, 4, 0, 6.2832, 0, 1.5), 모, { y: 0.29, 얼룩: 0.03 }); k.넣기(통(0.4, 0.41, 0.045, 10), 모, { y: 0.3, z: -0.03 }); k.넣기(통(0.085, 0.085, 0.1, 8), "#7b7671", { y: 0.44, z: -0.3, rx: 1.45 }); k.넣기(통(0.062, 0.062, 0.03, 8), "#fff1c4", { y: 0.445, z: -0.36, rx: 1.45, 빛: 1.8 }); }, 0, 0.52, 0, this.몸통);
    this.팔 = [-1, 1].map((s) => 부품((k) => { k.넣기(통(0.075, 0.09, 0.3, 6), 옷, { y: -0.15 }); k.넣기(공(0.095, 1), 살, { y: -0.34 }); }, s * 0.27, 0.44, 0, this.몸통));
    this.다리 = [-1, 1].map((s) => 부품((k) => { k.넣기(통(0.1, 0.1, 0.32, 6), 바지, { y: -0.16 }); k.넣기(네모(0.19, 0.13, 0.3), 신, { y: -0.37, z: -0.04 }); }, s * 0.125, 0.44, 0));
    // 1인칭에서는 몸은 안 보이고 그림자만 남는다
    this.부품들 = []; this.모형.traverse((o) => { if (o.isMesh) { const 원래 = o.material, 숨김 = 원래 === 재질.빛 ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }); 숨김.colorWrite = 숨김.depthWrite = false; this.부품들.push({ o, 원래, 숨김 }); } });
    this.시점바꾸기(this.시점);
  }
  시점바꾸기(n) { this.시점 = n; for (const { o, 원래, 숨김 } of this.부품들) o.material = n === 3 ? 원래 : 숨김; }
  놓기(x, y, z, 좌우 = 0) { this.p.set(x, y, z); this.v.set(0, 0, 0); this.좌우 = 좌우; this.위아래 = 0; }
  둘러보기(dx, dy, 배) { const k = 배 * 설정.마우스감도 * (this.감도 ?? 1); this.좌우 -= dx * k; this.위아래 = 사이(this.위아래 - dy * k, -1.5, 1.5); }

  업데이트(dt, 입력, 층, 엘) {
    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n; if (입력.점프눌림) { this.점프예약 = 0.13; 입력.점프눌림 = false; }
    for (let i = 0; i < n; i++) this.#한걸음(h, 입력, 층, 엘);
    this.#동작(dt, 입력); this.#카메라(dt, 층, 엘);
  }
  #한걸음(dt, 입력, 층, 엘) {
    const p = this.p, v = this.v, s = Math.sin(this.좌우), c = Math.cos(this.좌우); let 옆 = 입력.옆, 앞 = 입력.앞; const l = Math.hypot(옆, 앞); if (l > 1) { 옆 /= l; 앞 /= l; }
    const 달림 = 입력.달리기 && l > 0.1, 빠 = (달림 ? 설정.달리는속도 : 설정.걷는속도) * (this.바닥종류 === "물" && this.땅 ? 0.72 : 1), tx = (옆 * c - 앞 * s) * 빠, tz = (-옆 * s - 앞 * c) * 빠;
    const k = 1 - Math.exp(-dt * (this.땅 ? (this.바닥종류 === "얼음" ? 1.5 : 설정.땅반응) : l > 0.05 ? 설정.공중반응 : 0.6)); v.x += (tx - v.x) * k; v.z += (tz - v.z) * k; this.달림 = 달림;
    const 중력 = 설정.중력 * (층 ? 층.표.중력 : 1); this.점프예약 -= dt; this.공중시간 = this.땅 ? 0 : this.공중시간 + dt;
    if (this.점프예약 > 0 && this.공중시간 < 설정.점프여유 && v.y < 2) { v.y = 설정.점프힘; this.땅 = false; this.점프예약 = 0; this.공중시간 = 1; 사건.알리기("점프", {}); }
    v.y -= 중력 * (v.y > 0 && !입력.점프 && !this.튕기는중 ? 1.9 : 1) * dt; v.y = Math.max(v.y, -38); // 점프 키를 짧게 누르면 낮게 뛴다
    p.x += v.x * dt; p.z += v.z * dt;
    const 전x = p.x, 전z = p.z; for (let i = 0; i < 2; i++) { 층?.충돌.밀어내기(p, 반지름, 키, 설정.계단높이); 엘.충돌.밀어내기(p, 반지름, 키, 설정.계단높이); } if (층) 층.가두기(p, 0.95); else { p.x = 사이(p.x, -1.84, 1.84); p.z = 사이(p.z, -1.84, 1.94); }
    const mx = p.x - 전x, mz = p.z - 전z, m = Math.hypot(mx, mz); if (m > 1e-5) { const 안으로 = (v.x * mx + v.z * mz) / m; if (안으로 < 0) { v.x -= mx / m * 안으로; v.z -= mz / m * 안으로; } } // 벽을 따라 미끄러지기
    const 땅 = 층 ? 층.바닥(p.x, p.z) : { y: -5, 종류: "흙" }, 계 = this.땅 ? 설정.계단높이 : 0.12, 밟 = [층?.충돌, 엘.충돌].map((q) => q?.밟는곳(p.x, p.y, p.z, 반지름 * 0.55, 계)).filter(Boolean).sort((a, b) => b.y1 - a.y1)[0];
    let 바y = 땅.y, 종류 = 땅.종류, 튕 = 0; if (밟 && 밟.y1 > 바y) { 바y = 밟.y1; 종류 = "단단"; 튕 = 밟.튕김 || 0; } if (종류 === "용암") 튕 = 11.5;
    const 천 = Math.min(층?.충돌.머리위(p.x, p.y + 1, p.z, 반지름 * 0.8) ?? Infinity, 엘.충돌.머리위(p.x, p.y + 1, p.z, 반지름 * 0.8), 층 ? 층.천장높이(p.x, p.z) : Infinity); if (v.y > 0 && p.y + 키 + v.y * dt > 천) v.y = 0;
    const 전y = p.y; p.y += v.y * dt; const 붙기 = this.땅 && v.y <= 0 ? 0.35 : 0; // 내리막과 계단에서 발이 땅에 붙어 있게
    if (v.y <= 0 && p.y <= 바y + 붙기) {
      const 충격 = -v.y; if (튕 && 충격 > 0.1 && (!this.땅 || 종류 === "용암")) { p.y = 바y; v.y = 튕; this.땅 = false; this.튕기는중 = true; this.공중시간 = 1; 사건.알리기("튕김", { 종류 }); return; }
      if (!this.땅 && 충격 > 3) { this.착지 = Math.min(1, 충격 / 16); 사건.알리기("착지", { 세기: this.착지, 종류 }); } p.y = 바y; v.y = 0; this.땅 = true; this.튕기는중 = false; this.바닥종류 = 종류; if (Math.abs(p.y - 전y) < 0.6) this.높이차 += p.y - 전y;
    } else this.땅 = false;
  }
  #동작(dt) {
    const 빠 = Math.hypot(this.v.x, this.v.z), 전 = this.걸음; if (this.땅 && 빠 > 0.6) this.걸음 += dt * (1.5 + 빠 * 0.62) * (this.바닥종류 === "얼음" ? 0.5 : 1); if (Math.floor(전 / 1) !== Math.floor(this.걸음 / 1)) 사건.알리기("발소리", { 종류: this.바닥종류, 달림: this.달림 && 빠 > 7 });
    this.착지 *= Math.exp(-dt * 9); this.높이차 *= Math.exp(-dt * 14);
    const m = this.모형, w = this.걸음 * Math.PI, 크기 = 사이(빠 / 설정.달리는속도, 0, 1), 흔 = this.땅 ? Math.sin(w) * (0.3 + 크기 * 0.75) * (빠 > 0.6 ? 1 : 0) : 0, 부드 = 1 - Math.exp(-dt * 14);
    let 목표각 = 빠 > 0.7 && this.시점 === 3 ? Math.atan2(-this.v.x, -this.v.z) : this.시점 === 3 ? this.몸각 : this.좌우; let d = (목표각 - this.몸각) % 6.28318; if (d > Math.PI) d -= 6.28318; if (d < -Math.PI) d += 6.28318; this.몸각 += d * 부드;
    m.position.copy(this.p); m.position.y -= this.높이차; m.rotation.y = this.몸각; m.rotation.x = -크기 * 0.16 * (this.땅 ? 1 : 0.4); const 찌 = 1 - this.착지 * 0.28; m.scale.set(1.1 / Math.sqrt(찌), 1.1 * 찌, 1.1 / Math.sqrt(찌)); this.몸통.position.y = 0.44 + (this.땅 ? Math.abs(Math.cos(w)) * 0.05 * 크기 : 0);
    const 따 = (o, a) => { o.rotation.x += (a - o.rotation.x) * (1 - Math.exp(-dt * 22)); }; 따(this.다리[0], this.땅 ? 흔 : 0.5); 따(this.다리[1], this.땅 ? -흔 : -0.35); 따(this.팔[0], this.땅 ? -흔 : -1.1); 따(this.팔[1], this.땅 ? 흔 : -1.1); this.팔[0].rotation.z += ((this.땅 ? -0.18 : -0.75) - this.팔[0].rotation.z) * 부드; this.팔[1].rotation.z += ((this.땅 ? 0.18 : 0.75) - this.팔[1].rotation.z) * 부드;
    this.머리.rotation.x += (사이(this.위아래 * 0.5, -0.5, 0.5) - this.머리.rotation.x) * 부드;
  }
  #카메라(dt, 층, 엘) {
    const c = this.카메라, 빠 = Math.hypot(this.v.x, this.v.z), w = this.걸음 * Math.PI, 걷 = this.땅 && 빠 > 1 && this.시점 === 1 ? 사이(빠 / 10, 0, 1) : 0; this.출렁 = (this.출렁 || 0) + (걷 - (this.출렁 || 0)) * (1 - Math.exp(-dt * 10));
    c.rotation.set(this.위아래, this.좌우, 0, "YXZ"); let x = this.p.x, y = this.p.y - this.높이차 + 눈높이 - this.착지 * 0.22, z = this.p.z;
    if (this.시점 === 1) { this.거리 = 0; y += Math.abs(Math.sin(w)) * 0.055 * this.출렁 - 0.02 * this.출렁; const o = Math.cos(w) * 0.03 * this.출렁; x += Math.cos(this.좌우) * o; z -= Math.sin(this.좌우) * o; }
    else { // 벽이나 물건에 막히면 카메라가 앞으로 당겨진다
      y += 0.28; const cp = Math.cos(this.위아래), dx = Math.sin(this.좌우) * cp, dy = -Math.sin(this.위아래), dz = Math.cos(this.좌우) * cp; let d = 0.2;
      for (; d < 설정.카메라거리; d += 0.14) { const q = d + 0.14, ax = x + dx * q, ay = y + dy * q, az = z + dz * q; if (엘.충돌.막힘(ax, ay, az, 0.16)) break; if (!층) continue; if (층.충돌.막힘(ax, ay, az, 0.16) || ay > 층.천장높이(ax, az) - 0.3 || (층.벽까지(ax, az) < 0.5 && !엘.안전구역인가(ax, az))) break; }
      this.거리 = d < this.거리 ? d : this.거리 + (d - this.거리) * (1 - Math.exp(-dt * 6)); x += dx * this.거리; y += dy * this.거리; z += dz * this.거리; if (층 && !엘.안전구역인가(x, z)) y = Math.max(y, 층.높이(x, z) + 0.25); // 올려다볼 때 카메라가 땅을 따라 미끄러진다
    }
    this.모형.visible = this.시점 === 1 || this.거리 > 0.85; const 떨 = 엘.이동중 ? 사이(Math.abs(엘.속도) / 30, 0, 1) * 0.012 : 0, t = 엘.시각; c.position.set(x + Math.sin(t * 31) * 떨, y + Math.sin(t * 43) * 떨 - 엘.흔들림 * 0.06, z);
    this.시야 += ((this.달림 && 빠 > 7 ? 설정.달릴때시야 : 0) - this.시야) * (1 - Math.exp(-dt * 7)); const f = 설정.시야각 + this.시야; if (Math.abs(f - c.fov) > 0.01) { c.fov = f; c.updateProjectionMatrix(); }
  }
}
