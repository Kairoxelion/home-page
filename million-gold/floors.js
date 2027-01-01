// 층 하나(땅, 벽, 천장, 물건, 빛지도, 충돌)를 만드는 곳. 지상과 지하가 같은 틀을 쓰고, 층마다 꾸미기만 다르다.
// 엘리베이터는 늘 (0, 0)에 있고 문은 +z 쪽을 본다. 사냥터의 중심은 (0, 중심z)이다.
import * as THREE from "three";
import { 층표 } from "./settings.js";
import { 난수기, 노이즈, 사이, 섞기, 부드럽게, 조형, 모형, 재질, 놓기, 심기, 공, 네모, 통, 지붕, 글씨판 } from "./art.js";
import { 충돌판 } from "./collide.js";
import { 빛기둥 } from "./gfx.js";

const 칸 = 2, 원주 = Math.PI * 2, 물높이 = -0.16;
const 각차 = (a, b) => { const d = Math.abs(a - b) % 원주; return d > Math.PI ? 원주 - d : d; };

export class 층공간 {
  constructor(번호) {
    const t = this.표 = 층표[번호]; this.번호 = 번호; this.지상 = 번호 === 0;
    this.난 = 난수기(t.씨앗); this.R0 = t.반지름; this.중심z = t.반지름 - 2.9; this.충돌 = new 충돌판();
    this.모음 = new THREE.Group(); this.모음.visible = false; this.등불 = []; this.웅덩이 = []; this.움직임 = [];
    const r = this.난; this.굽이 = [[2, 0.05, r() * 6], [3, 0.055, r() * 6], [5, 0.03, r() * 6], [8, 0.014, r() * 6]];
    // 나중에 쓸 층별 상태. 강화 값과 잡은 수 등을 여기에 저장하면 층끼리 섞이지 않는다
    this.상태 = { 번호, 강화: { ...t.강화 }, 문닫은횟수: 0 };
    꾸미기[번호].준비?.(this);
    this.#땅(); this.#벽(); this.#엘리베이터탑(); this.#공통물건(); 꾸미기[번호].꾸미기(this); this.#빛지도();
  }

  // ── 모양 ──
  반경(x, z) { return this.각반경(Math.atan2(z - this.중심z, x)); }
  각반경(a) { let k = 0; for (const [n, 크기, p] of this.굽이) k += Math.sin(a * n + p) * 크기; return this.R0 * (1 + k * 부드럽게(0.1, 0.5, 각차(a, -Math.PI / 2))); }
  벽까지(x, z) { return this.반경(x, z) - Math.hypot(x, z - this.중심z); }
  #생땅높이(x, z) {
    const m = 부드럽게(6, 15, Math.hypot(x, z - 2)); if (m <= 0) return 0;
    const p = this.번호 * 37; let h = (노이즈(x * 0.07 + p, z * 0.07) * 0.9 + 노이즈(x * 0.19, z * 0.19 + p) * 0.35) * (this.지상 ? 0.45 : 1);
    if (this.지상) h *= 부드럽게(9, 14, Math.hypot(x, z - this.중심z));
    h += 1.3 * 부드럽게(7, 0, this.벽까지(x, z)); h *= m;
    for (const w of this.웅덩이) { const d = Math.hypot(x - w.x, z - w.z); h = 섞기(h, -1.0, 부드럽게(w.r * 1.5, w.r * 0.85, d)); }
    return h;
  }
  높이(x, z) { // 눈에 보이는 세모 땅과 똑같은 높이를 돌려준다
    const g = this.격자, u = 사이((x - g.x0) / 칸, 0, g.n - 1.001), v = 사이((z - g.z0) / 칸, 0, g.n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.n + i, H = g.h;
    const h00 = H[k], h10 = H[k + 1], h01 = H[k + g.n], h11 = H[k + g.n + 1];
    if ((i + j) & 1) return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
    return a > b ? h00 + (h10 - h00) * a + (h11 - h10) * b : h00 + (h11 - h01) * a + (h01 - h00) * b;
  }
  // 발밑 정보: 높이와 바닥 종류(흙, 물, 얼음, 용암)
  바닥(x, z) {
    const y = this.높이(x, z);
    if (y < 물높이) for (const w of this.웅덩이) if (Math.hypot(x - w.x, z - w.z) < w.r * 1.5) return w.종류 === "물" ? { y, 종류: "물" } : { y: 물높이, 종류: w.종류 };
    return { y, 종류: "흙" };
  }
  천장높이(x, z) { if (this.지상) return 60; const f = 사이(Math.hypot(x, z - this.중심z) / this.반경(x, z), 0, 1); return this.표.천장 * Math.pow(Math.sin(Math.acos(Math.pow(f, 1 / 0.5))), 0.85) - 1.6; }
  가두기(p, 여유) { // 벽 밖으로 나가지 못하게
    const dx = p.x, dz = p.z - this.중심z, d = Math.hypot(dx, dz), R = this.반경(p.x, p.z) - 여유;
    if (d > R && !(Math.abs(p.x) < 3.1 && p.z < 3)) { p.x = dx / d * R; p.z = this.중심z + dz / d * R; }
  }

  #땅() {
    const t = this.표, R = this.R0 * 1.16 + 3, n = Math.ceil(R * 2 / 칸) + 2, g = this.격자 = { n, x0: -n * 칸 / 2, z0: this.중심z - n * 칸 / 2, h: null };
    g.x0 = Math.round(g.x0 / 칸) * 칸 - 1; g.z0 = Math.round(g.z0 / 칸) * 칸;
    g.h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g.h[j * n + i] = this.#생땅높이(g.x0 + i * 칸, g.z0 + j * 칸);
    const P = [], C = [], 색들 = t.바닥색.map((c) => new THREE.Color(c)), c = new THREE.Color(), 길색 = new THREE.Color("#b19a76"), 돌색 = new THREE.Color("#a7a294"), r = this.난;
    const 점 = (i, j) => [g.x0 + i * 칸, g.h[j * n + i], g.z0 + j * 칸];
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const x = g.x0 + (i + 0.5) * 칸, z = g.z0 + (j + 0.5) * 칸; if (this.벽까지(x, z) < -5) continue;
      const 세모 = (i + j) & 1 ? [[i, j, i, j + 1, i + 1, j], [i + 1, j, i, j + 1, i + 1, j + 1]] : [[i, j, i, j + 1, i + 1, j + 1], [i, j, i + 1, j + 1, i + 1, j]];
      for (const q of 세모) {
        const A = 점(q[0], q[1]), B = 점(q[2], q[3]), D = 점(q[4], q[5]), mx = (A[0] + B[0] + D[0]) / 3, mz = (A[2] + B[2] + D[2]) / 3, my = (A[1] + B[1] + D[1]) / 3;
        const k = 노이즈(mx * 0.09 + 50, mz * 0.09) * 2.4 + r() * 0.5; c.copy(색들[0]).lerp(색들[1], 사이(k - 0.5, 0, 1)).lerp(색들[2], 사이(k - 1.6, 0, 1));
        const 길 = this.길거리 ? this.길거리(mx, mz) : 9; if (길 < 1.3 + r() * 0.5) c.lerp(Math.hypot(mx, mz - this.중심z) < 8.3 ? 돌색 : 길색, 0.85);
        const 밝 = (1 + (r() - 0.5) * 0.09) * (1 - 0.35 * 부드럽게(5, -1, this.벽까지(mx, mz))) * (my < 물높이 ? 0.62 : 1); c.multiplyScalar(밝);
        P.push(...A, ...B, ...D); for (let m = 0; m < 3; m++) C.push(c.r, c.g, c.b);
      }
    }
    this.#덩어리(P, C, 재질.몸, true);
  }
  #덩어리(P, C, m, 받기) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const k = new THREE.Mesh(g, m); k.receiveShadow = 받기; this.모음.add(k); return k; }

  #벽() {
    const t = this.표, N = this.지상 ? 90 : 96, M = this.지상 ? 9 : 15, r = this.난, 점들 = [], 색1 = new THREE.Color(t.벽색[0]), 색2 = new THREE.Color(t.벽색[1]), 풀 = new THREE.Color("#7b9a5b"), c = new THREE.Color(), p = this.번호 * 13;
    for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) {
      const a = (i + (j % 2) * 0.5) / N * 원주, m = 부드럽게(0.06, 0.35, 각차(a, -Math.PI / 2)), R = this.각반경(a), ca = Math.cos(a), sa = Math.sin(a); let d, y;
      if (this.지상) { const q = j / M; d = R + [0, 0.5, 1.2, 4, 9, 16, 26, 40, 60, 90][j]; y = [-0.6, 1.9, 3.6, 4.2, 5, 6.2, 7.2, 7.6, 7, 5][j] * (j > 1 ? 0.75 + 노이즈(ca * 3 + 9, sa * 3) * 0.75 : 1) + (j > 2 ? 노이즈(ca * d * 0.1, sa * d * 0.1) * 2.5 * q * 2 : 0); d += (r() - 0.3) * m * (j ? 0.7 : 0.1); }
      else { const f = j / M * Math.PI / 2; d = R * Math.pow(Math.cos(f), 0.5); y = t.천장 * Math.pow(Math.sin(f), 0.85) - 0.8; const 울 = (노이즈(ca * R * 0.16 + p, y * 0.2, sa * R * 0.16) - 0.25) * 4.2 + r() * 0.7; d += 울 * m * Math.cos(f * 0.8); if (j > M * 0.5) y += (노이즈(ca * d * 0.13, sa * d * 0.13, 7) - 0.5) * 4 * Math.sin(f); if (j === M) { d = 0; y = t.천장 + 0.5; } }
      const 묶 = this.지상 ? 1 : ({ 1: 12, 2: 6, 3: 3, 4: 2 }[M - j] || 1); if (묶 > 1 && i % 묶) { 점들.push(점들[점들.length - i % 묶]); continue; } // 천장 꼭대기로 갈수록 면을 크게
      점들.push([ca * d, y, this.중심z + sa * d]);
    }
    const P = [], C = [], 세모 = (A, B, D) => {
      const y = (A[1] + B[1] + D[1]) / 3, ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, 위 = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
      const 결 = 노이즈(A[0] * 0.12 + p, y * 0.35, A[2] * 0.12); c.copy(색1).lerp(색2, 사이(결 * 1.6 - 0.3, 0, 1));
      if (this.지상) { if (위 > 0.72 && y > 2.5) c.copy(풀).multiplyScalar(0.86 + 결 * 0.3); } else { c.multiplyScalar(0.72 + 0.28 * 부드럽게(-0.5, 3, y)); c.multiplyScalar(1 - 0.16 * 부드럽게(t.천장 * 0.35, t.천장, y)); }
      c.multiplyScalar(1 + (r() - 0.5) * 0.1); P.push(...A, ...B, ...D); for (let m = 0; m < 3; m++) C.push(c.r, c.g, c.b);
    };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const q = (i + 1) % N, a = 점들[j * N + i], b = 점들[j * N + q], e = 점들[(j + 1) * N + i], f = 점들[(j + 1) * N + q];
      if (j % 2) { 세모(a, b, f); 세모(a, f, e); } else { 세모(a, b, e); 세모(b, f, e); }
    }
    this.#덩어리(P, C, 재질.양면, true);
    this.언덕높이 = (x, z) => { const a = Math.atan2(z - this.중심z, x) / 원주, d = Math.hypot(x, z - this.중심z); let 답 = 0, 차 = 1e9; for (let j = 2; j <= M; j++) { const q = 점들[j * N + ((Math.round(a * N) % N) + N) % N], e = Math.abs(Math.hypot(q[0], q[2] - this.중심z) - d); if (e < 차) { 차 = e; 답 = q[1]; } } return 답; };
  }

  // 엘리베이터를 감싸는 탑. 지상에서는 작은 승강장 건물이 된다
  #엘리베이터탑() {
    const k = new 조형(2), 지상 = this.지상, h = 지상 ? 4.3 : this.표.천장 + 2, 벽색 = 지상 ? "#b9a685" : "#b3a48c", 쇠 = "#6d6a68", 띠 = "#d0a14c";
    const 벽 = (w, hh, d, x, y, z, 색 = 벽색) => k.넣기(네모(w, hh, d), 색, { x, y, z, 얼룩: 0.05 });
    벽(6, h, 0.45, 0, h / 2, -2.78); for (const s of [-1, 1]) { 벽(0.45, h, 5.6, s * 2.78, h / 2, 0); 벽(1.6, h, 0.42, s * 2.2, h / 2, 2.8); }
    벽(3, h - 2.75, 0.42, 0, 2.75 + (h - 2.75) / 2, 2.8);
    for (const s of [-1, 1]) { k.넣기(네모(0.22, 2.9, 0.62), 띠, { x: s * 1.5, y: 1.45, z: 2.82 }); for (const z of [-2.85, 2.9]) k.넣기(네모(0.5, h, 0.5), 쇠, { x: s * 2.85, y: h / 2, z }); }
    k.넣기(네모(3.3, 0.24, 0.62), 띠, { y: 2.86, z: 2.82 }); k.넣기(네모(1.9, 0.72, 0.2), "#3c3a3e", { y: 3.42, z: 3.08 });
    k.넣기(네모(5.4, 0.14, 2.6), "#8f8b86", { y: 0, z: 4.2, 그늘: 0 }); k.넣기(네모(3, 0.12, 0.35), 띠, { y: 0.02, z: 3.2, 그늘: 0 });
    for (const s of [-1, 1]) { k.넣기(통(0.16, 0.12, 0.34, 6), "#ffd48a", { x: s * 2.2, y: 2.55, z: 3.16, 빛: 1.7 }); k.넣기(new THREE.ConeGeometry(0.26, 0.2, 6), 쇠, { x: s * 2.2, y: 2.82, z: 3.16 }); }
    this.등불.push({ x: 0, z: 4.6, r: 11, 색: "#ffc983", 힘: 0.55 });
    if (지상) {
      k.넣기(지붕(7.2, 1.9, 7.2), "#b5654c", { y: 4.3, 얼룩: 0.09 }); for (const s of [-1, 1]) for (const z of [-1, 1]) k.넣기(네모(0.24, 4.6, 0.24), "#7b6350", { x: s * 1.15, y: 7, z: z * 1.1, rz: s * 0.16, rx: -z * 0.16 });
      k.넣기(네모(1.9, 0.25, 1.9), "#7b6350", { y: 9.1 });
      const 바퀴 = new 조형(7); 바퀴.넣기(new THREE.TorusGeometry(0.95, 0.1, 5, 14), "#8f8b86"); for (let i = 0; i < 3; i++) 바퀴.넣기(네모(1.8, 0.1, 0.08), "#8f8b86", { rz: i * 1.047 }); this.바퀴 = 놓기(this.모음, 바퀴.완성(), { y: 10.1 });
      for (const z of [-0.3, 0.3]) k.넣기(네모(0.18, 1.5, 0.12), "#7b6350", { y: 9.8, z });
    } else for (let y = 4.6; y < h - 2; y += 3.2) { k.넣기(네모(6.05, 0.3, 6.05), 쇠, { y }); k.넣기(네모(0.5, 0.9, 0.1), "#ffcf7a", { y: y + 1.6, z: 3.03, 빛: 1.2 }); }
    const 탑 = 놓기(this.모음, k.완성());
    const 판 = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62), new THREE.MeshBasicMaterial({ map: 글씨판(지상 ? "지상" : this.표.글자, { w: 352, h: 128, 글꼴: 96, 색: "#ffd88c", 바탕: "#26252a" }) })); 판.position.set(0, 3.42, 3.19); 탑.add(판);
    // 바깥 호출 단추
    const 단추 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffcf70" })); 단추.position.set(1.95, 1.35, 3.06); 탑.add(단추); this.호출단추 = 단추;
  }

  // 겹치지 않는 자리 찾기. 사냥터 한가운데와 엘리베이터 앞은 비워 둔다
  자리찾기(몇개, { 안 = 0.62, 밖 = 0.96, r = 1.2, 문앞 = 14, 시도 = 30 } = {}) {
    const 답 = [], q = this.난;
    for (let n = 0; n < 몇개; n++) for (let t = 0; t < 시도; t++) {
      const a = q() * 원주, f = Math.sqrt(섞기(안 * 안, 밖 * 밖, q())), d = this.각반경(a) * f, x = Math.cos(a) * d, z = this.중심z + Math.sin(a) * d;
      if (Math.hypot(x, z - 3) < 문앞 || (Math.abs(x) < 5 && z < this.중심z) || this.웅덩이.some((w) => Math.hypot(x - w.x, z - w.z) < w.r * 1.5 + r) || this.충돌.막힘(x, 0.8, z, r) || this.길거리?.(x, z) < r + 1.5) continue;
      답.push({ x, z, y: this.높이(x, z), ry: q() * 원주 }); break;
    }
    return 답;
  }
  바위놓기(모형들, 자리, 크기, 더 = {}) { // 바위처럼 둥근 물건: 그리기와 충돌을 함께
    const 묶음 = 모형들.map(() => []);
    for (const t of 자리) { const s = t.s ?? 크기(), i = Math.floor(this.난() * 모형들.length); 묶음[i].push({ ...t, s, y: t.y - 0.12 * s, 밝기: this.난.사이(0.88, 1.1) }); this.충돌.원(t.x, t.z, s * (더.굵기 ?? 0.95), t.y - 1, t.y + s * (더.키 ?? 1), 더.성질); }
    모형들.forEach((m, i) => 심기(this.모음, m, 묶음[i]));
  }
  #공통물건() {
    const t = this.표, r = this.난, 면적 = (this.R0 / 50) ** 2;
    const 바위들 = [1, 2, 3].map((i) => 모형.바위(t.씨앗 + i, t.벽색[i % 2], this.지상 ? null : t.바닥색[1]));
    this.바위놓기(바위들, this.자리찾기(Math.round((this.지상 ? 10 : 34) * 면적 * t.바위), { 안: this.지상 ? 0.85 : 0.8, 밖: 0.98 }), () => r.사이(1, this.지상 ? 1.5 : 2.5));
    if (!this.지상) {
      this.바위놓기(바위들, this.자리찾기(Math.round(9 * t.바위), { 안: 0.45, 밖: 0.75, r: 2 }), () => r.사이(0.9, 1.5)); // 사냥터 안쪽은 드문드문
      const 광 = [1, 2, 3].map((i) => 모형.광석(t.씨앗 + 9 + i, t.벽색[i % 2], t.광물색, t.광물빛 && t.광물빛 * 1.1)), 자리 = this.자리찾기(Math.round(20 * 면적 * t.광물), { 안: 0.78, 밖: 0.96, r: 1.6 });
      this.바위놓기(광, 자리, () => r.사이(0.9, 1.7), { 키: 1.3 }); this.광물자리 = 자리; // 나중에 채광을 붙일 자리
      if (t.광물빛) for (const p of 자리) this.등불.push({ x: p.x, z: p.z, r: 6.5, 색: t.광물색, 힘: 0.5 });
      // 천장 종유석
      const 종 = [1, 2].map((i) => 모형.종유석(t.씨앗 + 20 + i, t.벽색[i % 2]));
      종.forEach((m) => { const b = []; for (let i = 0; i < 26 * 면적; i++) { const a = r() * 원주, f = r.사이(0.25, 0.9), d = this.각반경(a) * f, x = Math.cos(a) * d, z = this.중심z + Math.sin(a) * d; if (Math.hypot(x, z) < 9) continue; b.push({ x, z, y: this.천장높이(x, z) + 2.6, rx: Math.PI, ry: r() * 6, s: r.사이(0.8, 2) }); } 심기(this.모음, m, b, { 그림자: false }); });
      this.바위놓기(종, this.자리찾기(Math.round(16 * 면적), { 안: 0.86, 밖: 0.99 }), () => r.사이(0.8, 1.5), { 굵기: 0.65, 키: 2.6 });
    }
    if (!this.지상) { // 벽에 박힌 큰 바위와 천장까지 닿는 돌기둥: 동굴 느낌을 내면서 가운데는 비워 둔다
      const 큰 = [], a0 = r() * 6; for (let i = 0; i < 26; i++) { const a = a0 + i / 26 * 원주; if (각차(a, -Math.PI / 2) < 0.3) continue; const d = this.각반경(a) + r.사이(0.5, 2.5), x = Math.cos(a) * d, z = this.중심z + Math.sin(a) * d, s = r.사이(3, 6); 큰.push({ x, z, y: -0.8, s, sy: r.사이(0.8, 1.5), ry: r() * 6 }); this.충돌.원(x, z, s * 0.82, -2, s * 0.9); }
      바위들.forEach((m, i) => 심기(this.모음, m, 큰.filter((_, j) => j % 3 === i)));
      const k = new 조형(t.씨앗 + 70), g = new THREE.LatheGeometry([[2.6, 0], [1.75, 0.1], [1.25, 0.28], [1.1, 0.5], [1.35, 0.72], [2.1, 0.9], [3.6, 1]].map((p) => new THREE.Vector2(...p)), 9); k.넣기(g, t.벽색[0], { 흔들: 0.05, 얼룩: 0.1, 그늘: 0 }); const 기둥 = this.자리찾기(6, { 안: 0.66, 밖: 0.84, r: 3, 문앞: 24 }); for (const p of 기둥) { p.sy = this.천장높이(p.x, p.z) + 4; p.y -= 0.5; p.s = 1; this.충돌.원(p.x, p.z, 1.55, -2, 40); }
      const 모 = k.완성().몸, m4 = new THREE.Matrix4(), 묶 = new THREE.InstancedMesh(모, 재질.몸, 기둥.length); 기둥.forEach((p, i) => 묶.setMatrixAt(i, m4.makeRotationY(p.ry).scale(new THREE.Vector3(1, p.sy, 1)).setPosition(p.x, p.y, p.z))); 묶.castShadow = 묶.receiveShadow = true; this.모음.add(묶);
      // 바닥의 납작한 돌판
      const 납 = new 조형(t.씨앗 + 71); 납.넣기(통(0.9, 1, 0.16, 7), t.벽색[0], { 흔들: 0.16, 윗색: t.바닥색[1] }); 심기(this.모음, 납.완성(), this.자리찾기(Math.round(46 * 면적), { 안: 0.08, 밖: 0.95, r: 0.2, 문앞: 8 }).map((p) => ({ ...p, y: p.y + 0.01, s: r.사이(0.6, 1.9), 밝기: r.사이(0.85, 1.1) })), { 그림자: false });
    }
    // 자갈 (부딪히지 않는 장식)
    심기(this.모음, 모형.바위(t.씨앗 + 5, t.벽색[0]), this.자리찾기(Math.round(190 * 면적), { 안: 0.05, 밖: 0.97, r: 0.1, 문앞: 7 }).map((p) => ({ ...p, s: r.사이(0.1, 0.27) })), { 그림자: false });
  }
  웅덩이그리기(w) {
    const k = new 조형(w.x * 7 | 0), 색 = { 물: "#6fa9a8", 얼음: "#b9e2ee", 용암: "#ffffff" }[w.종류], n = 20, P = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const p = (j, i) => { const a = (i + j * 0.5) / n * 원주, d = w.r * 1.5 * j / 4; return [Math.cos(a) * d, 0, Math.sin(a) * d]; }; P.push(...p(j, i), ...p(j + 1, i), ...p(j + 1, i - 1)); if (j) P.push(...p(j, i), ...p(j, i + 1), ...p(j + 1, i)); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); k.넣기(g, 색, { 그늘: 0, 얼룩: w.종류 === "얼음" ? 0.12 : 0.05 });
    놓기(this.모음, k.완성(), { x: w.x, z: w.z, y: 물높이, 그림자: false, 재질: 재질[w.종류] });
    if (w.종류 === "용암") this.등불.push({ x: w.x, z: w.z, r: w.r * 2.9, 색: "#ff6a2a", 힘: 1.15 });
  }
  // 건물처럼 방향이 있는 물건. 상자들: [가운데x, 가운데z, 절반x, 절반z, 아래, 위]
  건물(모, x, z, ry, 상자들, 더) { const y = this.높이(x, z), o = 놓기(this.모음, 모, { x, y, z, ry, ...더 }), c = Math.cos(ry), s = Math.sin(ry); for (const [lx, lz, hx, hz, a, b] of 상자들) this.충돌.상자(x + lx * c + lz * s, z - lx * s + lz * c, hx, hz, ry, y + a, y + b); return o; }

  // 등불과 수정이 바닥에 뿌리는 빛을 그림 한 장에 미리 계산해 둔다
  #빛지도() {
    const N = 128, 크기 = this.R0 * 2.5, d = new Float32Array(N * N * 4), c = new THREE.Color();
    for (const l of this.등불) {
      c.set(l.색); const u = (l.x / 크기 + 0.5) * N, v = ((l.z - this.중심z) / 크기 + 0.5) * N, q = l.r / 크기 * N;
      for (let j = Math.max(0, Math.floor(v - q)); j < Math.min(N, v + q); j++) for (let i = Math.max(0, Math.floor(u - q)); i < Math.min(N, u + q); i++) { const e = 1 - ((i + 0.5 - u) ** 2 + (j + 0.5 - v) ** 2) / (q * q); if (e > 0) { const k = (j * N + i) * 4, w = e * e * l.힘; d[k] += c.r * w; d[k + 1] += c.g * w; d[k + 2] += c.b * w; } }
    }
    const h = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) h[i] = THREE.DataUtils.toHalfFloat(i % 4 === 3 ? 1 : Math.min(d[i], 2.2));
    const t = new THREE.DataTexture(h, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.빛그림 = t; this.빛크기 = 크기;
  }

  // 몬스터를 놓을 수 있는 자리 목록. 물건 속, 웅덩이, 엘리베이터 앞은 뺀다. (다음 단계에서 리스폰에 사용)
  스폰자리(간격 = 1.5, 문앞 = 12) {
    const 답 = []; for (let z = this.중심z - this.R0 * 1.2; z < this.중심z + this.R0 * 1.2; z += 간격) for (let x = -this.R0 * 1.2; x < this.R0 * 1.2; x += 간격)
      if (this.벽까지(x, z) > 1.8 && Math.hypot(x, z - 3) > 문앞 && !this.충돌.막힘(x, this.높이(x, z) + 0.6, z, 0.5) && this.바닥(x, z).종류 === "흙") 답.push({ x, z });
    return 답;
  }
}

// ── 층마다 다른 꾸미기 ──────────────────────────
const 쪽 = (층, 도, f) => { const a = 도 / 180 * Math.PI, d = 층.각반경(a) * f; return { x: Math.cos(a) * d, z: 층.중심z + Math.sin(a) * d, a }; }; // 0도는 오른쪽, 90도는 엘리베이터 맞은편

const 금재질 = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

const 꾸미기 = [
  { // 지상 마을
    준비(층) {
      const c = 층.중심z; 층.시설 = { 상점: 쪽(층, 196, 0.6), 대장간: 쪽(층, -16, 0.6), 강화소: 쪽(층, 90, 0.66), 집1: 쪽(층, 140, 0.72), 집2: 쪽(층, 42, 0.72) };
      const 선 = [[0, 3, 0, c], ...Object.values(층.시설).map((p) => [p.x, p.z, 0, c])];
      층.길거리 = (x, z) => { let d = Math.abs(Math.hypot(x, z - c)) - 7; for (const [ax, az, bx, bz] of 선) { const vx = bx - ax, vz = bz - az, t = 사이(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1); d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t)); } return d; };
    },
    꾸미기(층) {
      const c = 층.중심z, r = 층.난, 판글 = (o, 글, x, y, z, w = 2.1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.34), new THREE.MeshLambertMaterial({ map: 글씨판(글, { w: 376, h: 128, 글꼴: 84, 색: "#fff3d6", 바탕: "#6a4d38" }) })); m.position.set(x, y, z); o.add(m); };
      const 향 = (p) => Math.atan2(-p.x, c - p.z), 나무 = "#8a6a4e", 진 = "#6d5340", 벽 = "#dfcfae";
      // 상점: 줄무늬 천막 가게 (진열대는 비어 있음)
      { const k = new 조형(31), p = 층.시설.상점;
        k.넣기(네모(5.6, 3, 2.6), 벽, { y: 1.5, z: -1.5 }); k.넣기(지붕(6.4, 1.5, 3.6), "#5f8f93", { y: 3, z: -1.5, 얼룩: 0.1 }); k.넣기(네모(4.6, 0.95, 0.8), 나무, { y: 0.47, z: 1.2 }); k.넣기(네모(5, 0.12, 1), 진, { y: 1, z: 1.2 });
        for (let i = 0; i < 8; i++) k.넣기(네모(0.7, 0.07, 2.3), i % 2 ? "#f0e6cf" : "#d9785f", { x: -2.45 + i * 0.7, y: 2.72, z: 0.85, rx: 0.27 }); for (const s of [-1, 1]) k.넣기(통(0.07, 0.08, 2.5, 6), 진, { x: s * 2.65, y: 1.25, z: 1.85 });
        k.넣기(네모(1.1, 2, 0.1), 진, { x: -1.6, y: 1, z: -0.18 }); for (const x of [0.4, 1.8]) k.넣기(네모(0.9, 0.8, 0.08), "#ffe0a0", { x, y: 1.75, z: -0.18, 빛: 0.85 });
        const o = 층.건물(k.완성(), p.x, p.z, 향(p), [[0, -1.5, 2.8, 1.3, -1, 4.2], [0, 1.2, 2.4, 0.45, -1, 1.06], [-2.65, 1.85, 0.1, 0.1, -1, 2.5], [2.65, 1.85, 0.1, 0.1, -1, 2.5]]); 판글(o, "상점", 0, 3.55, 0.42); }
      // 대장간: 화로와 모루가 놓일 열린 작업장
      { const k = new 조형(32), p = 층.시설.대장간;
        for (const x of [-2.7, 2.7]) for (const z of [-2, 2]) k.넣기(네모(0.3, 2.9, 0.3), 진, { x, y: 1.45, z }); k.넣기(네모(5.7, 2.9, 0.3), "#9a9186", { y: 1.45, z: -2.1 }); k.넣기(지붕(6.8, 1.7, 5.6), "#8a5a4a", { y: 2.9, 얼룩: 0.1 });
        k.넣기(네모(1.9, 1.3, 1.5), "#7f7a78", { x: -1.4, y: 0.65, z: -1.2 }); k.넣기(네모(1.2, 0.25, 0.9), "#ff8a3c", { x: -1.4, y: 1.25, z: -1, 빛: 1.5 }); k.넣기(통(0.4, 0.65, 4.4, 6), "#7f7a78", { x: -1.4, y: 3.4, z: -1.6 });
        k.넣기(통(0.35, 0.42, 0.55, 7), 나무, { x: 0.9, y: 0.28, z: 0.3 }); k.넣기(네모(0.9, 0.22, 0.36), "#5c5d63", { x: 0.9, y: 0.78, z: 0.3 }); k.넣기(네모(0.34, 0.25, 0.28), "#5c5d63", { x: 0.9, y: 0.6, z: 0.3 }); k.넣기(new THREE.ConeGeometry(0.14, 0.4, 5), "#5c5d63", { x: 1.5, y: 0.8, z: 0.3, rz: -1.57 });
        k.넣기(네모(1.9, 0.1, 0.7), 나무, { x: 1.5, y: 1, z: -1.6 }); for (const x of [0.7, 2.3]) k.넣기(네모(0.12, 1, 0.5), 진, { x, y: 0.5, z: -1.6 });
        const o = 층.건물(k.완성(), p.x, p.z, 향(p), [[0, -2.1, 2.9, 0.2, -1, 3], [-1.4, -1.2, 0.95, 0.75, -1, 5], [0.9, 0.3, 0.5, 0.25, -1, 0.9], [1.5, -1.6, 0.95, 0.35, -1, 1.05], ...[-2.7, 2.7].map((x) => [x, 2, 0.15, 0.15, -1, 3])]); 판글(o, "대장간", 0, 3.45, 2.86); 층.등불.push({ x: p.x, z: p.z, r: 5, 색: "#ff8a3c", 힘: 0.5 }); }
      // 강화소: 수정이 떠 있는 둥근 단
      { const k = new 조형(33), p = 층.시설.강화소; k.넣기(통(3.4, 3.7, 0.3, 10), "#a8a296", { y: 0.1, 그늘: 0 }); k.넣기(통(2.5, 2.7, 0.3, 10), "#bdb6a6", { y: 0.38, 그늘: 0 }); k.넣기(통(0.7, 0.95, 0.9, 8), "#8b8790", { y: 0.9 });
        for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; k.넣기(통(0.2, 0.28, 2.6, 6), "#b3ab9b", { x: Math.cos(a) * 2.9, y: 1.4, z: Math.sin(a) * 2.9 }); k.넣기(공(0.24, 0), "#8fe0d4", { x: Math.cos(a) * 2.9, y: 2.95, z: Math.sin(a) * 2.9, 빛: 1.25 }); }
        k.넣기(네모(0.14, 1.4, 0.14), 진, { x: -3.5, y: 0.7, z: 3 }); k.넣기(네모(0.14, 1.4, 0.14), 진, { x: -1.9, y: 0.7, z: 3.4 });
        const o = 층.건물(k.완성(), p.x, p.z, 향(p), []), y = 층.높이(p.x, p.z); 판글(o, "강화소", -2.7, 1.6, 3.28, 1.9); 층.충돌.원(p.x, p.z, 3.5, y - 1, y + 0.25); 층.충돌.원(p.x, p.z, 2.6, y - 1, y + 0.53); 층.충돌.원(p.x, p.z, 0.8, y - 1, y + 1.35);
        for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785 - 향(p); 층.충돌.원(p.x + Math.cos(a) * 2.9, p.z + Math.sin(a) * 2.9, 0.26, y - 1, y + 3.1); }
        const 수 = 놓기(층.모음, 모형.수정(5, "#7fdccf", 1.15, 1), { x: p.x, y: y + 1.9, z: p.z }); 수.scale.setScalar(0.62); 층.움직임.push((t) => { 수.rotation.y = t * 0.7; 수.position.y = y + 1.85 + Math.sin(t * 1.4) * 0.15; }); 층.등불.push({ x: p.x, z: p.z, r: 7, 색: "#7fdccf", 힘: 0.45 }); }
      // 집 두 채
      ["집1", "집2"].forEach((이름, i) => { const k = new 조형(40 + i), p = 층.시설[이름], 지붕색 = ["#c9825a", "#7f8fae"][i];
        k.넣기(네모(4.4, 2.6, 3.8), i ? "#e6d9c0" : "#e3cfa6", { y: 1.3 }); k.넣기(네모(4.55, 0.4, 3.95), "#9a9186", { y: 0.1 }); k.넣기(지붕(5.4, 2.1, 4.9), 지붕색, { y: 2.55, 얼룩: 0.12 }); k.넣기(네모(0.65, 1.7, 0.65), "#9a9186", { x: 1.2, y: 4, z: -0.9 });
        k.넣기(네모(1, 1.85, 0.12), 진, { x: -0.9, y: 0.95, z: 1.93 }); k.넣기(공(0.07, 0), "#e0b45a", { x: -0.55, y: 0.95, z: 2.02 }); k.넣기(네모(1.1, 0.95, 0.08), "#f5ead0", { x: 1, y: 1.5, z: 1.9 }); k.넣기(네모(0.9, 0.75, 0.1), "#ffdf9c", { x: 1, y: 1.5, z: 1.92, 빛: 0.8 }); k.넣기(네모(1.2, 0.3, 0.35), 나무, { x: 1, y: 0.92, z: 2.05 }); for (let j = 0; j < 3; j++) k.넣기(공(0.14, 0), ["#e58f8f", "#f2d27a", "#c9a0dd"][j], { x: 0.65 + j * 0.35, y: 1.15, z: 2.05 });
        층.건물(k.완성(), p.x, p.z, 향(p), [[0, 0, 2.25, 1.95, -1, 2.6], [0, 0, 1.3, 2.2, 2.6, 4]]); });
      // 광장 가운데: 100만 골드 저금통. 나중에 모은 골드만큼 채우면 좋다
      { const k = new 조형(50), 분 = "#dd9f98"; k.넣기(통(2.3, 2.6, 0.4, 10), "#a8a296", { y: 0.15, 그늘: 0 }); k.넣기(통(1.7, 1.9, 0.5, 10), "#bdb6a6", { y: 0.55, 그늘: 0 });
        k.넣기(공(1.15, 2), 분, { y: 2.15, sz: 1.2, 얼룩: 0.04, 그늘: 0.3 }); k.넣기(통(0.42, 0.46, 0.35, 8), "#c98680", { y: 2.15, z: 1.45, rx: 1.57 }); for (const s of [-1, 1]) { k.넣기(공(0.07, 0), "#7c4a4a", { x: s * 0.15, y: 2.15, z: 1.64 }); k.넣기(공(0.1, 1), "#453a3c", { x: s * 0.5, y: 2.55, z: 1.13 }); k.넣기(new THREE.ConeGeometry(0.28, 0.5, 4), "#c98680", { x: s * 0.62, y: 3.12, z: 0.62, rz: -s * 0.45 }); for (const z of [-0.65, 0.65]) k.넣기(통(0.25, 0.28, 0.7, 6), "#c98680", { x: s * 0.6, y: 1.15, z }); }
        k.넣기(네모(0.14, 0.06, 0.75), "#5a3b3b", { y: 3.29 }); k.넣기(통(0.42, 0.42, 0.12, 12), "#f0c04a", { y: 3.6, rz: 1.57, 빛: 1.05 });
        놓기(층.모음, k.완성(), { z: c, y: 0, ry: Math.PI }); 층.충돌.원(0, c, 2.45, -1, 0.35); 층.충돌.원(0, c, 1.8, -1, 0.8); 층.충돌.원(0, c, 1.25, 0, 3.2); }
      // 나무, 등불, 상자, 풀, 꽃
      const 잎 = ["#7fa355", "#8cab5c", "#a3a85a"], 둥 = 잎.map((q, i) => 모형.둥근나무(60 + i, q)), 뾰 = ["#5f8a63", "#6d9468"].map((q, i) => 모형.뾰족나무(70 + i, q)), 숲 = [...둥, ...뾰].map(() => []);
      for (const p of 층.자리찾기(15, { 안: 0.8, 밖: 0.93, r: 1.4, 문앞: 9 })) { const s = r.사이(0.95, 1.4); 숲[Math.floor(r() * 5)].push({ ...p, s }); 층.충돌.원(p.x, p.z, 0.32 * s, p.y - 1, p.y + 4); }
      for (let i = 0; i < 260; i++) { const a = r() * 원주, d = 층.각반경(a) + r.사이(3.5, 55), x = Math.cos(a) * d, z = c + Math.sin(a) * d; if (Math.hypot(x, z) < 7) continue; 숲[r() < 0.65 ? 3 + (i & 1) : i % 3].push({ x, z, y: 층.언덕높이(x, z) - 0.5, ry: r() * 6, s: r.사이(1.2, 2.3) }); }
      [...둥, ...뾰].forEach((m, i) => 심기(층.모음, m, 숲[i], { 재질: 재질.나무 }));
      심기(층.모음, 모형.풀("#93b062"), 층.자리찾기(900, { 안: 0.1, 밖: 1, r: 0, 문앞: 4.5, 시도: 4 }).map((p) => ({ ...p, s: r.사이(0.7, 1.4) })), { 그림자: false, 재질: 재질.풀 });
      ["#f2d27a", "#e9a3a0", "#f3ecdc"].forEach((q) => 심기(층.모음, 모형.꽃(q), 층.자리찾기(45, { 안: 0.3, 밖: 0.97, r: 0.2, 문앞: 6 }).map((p) => ({ ...p, s: r.사이(0.8, 1.2) })), { 그림자: false, 재질: 재질.풀 }));
      const 등 = [[-3.4, 9], [3.4, 15], [-8.6, c - 3], [8.6, c - 3], [-6, c + 7], [6, c + 7]].map(([x, z]) => ({ x, z, y: 층.높이(x, z), ry: Math.atan2(-z + c, -x) })); 심기(층.모음, 모형.등불기둥(), 등); for (const p of 등) { 층.충돌.원(p.x, p.z, 0.12, -1, 2.4); 층.등불.push({ x: p.x, z: p.z, r: 5, 색: "#ffcf7a", 힘: 0.28 }); }
      const 상 = [], 통들 = []; for (const [이름, lx, lz] of [["상점", 3.6, 0.6], ["상점", 4.3, -0.6], ["대장간", -3.9, 0.8], ["집1", -3.1, 1]]) { const p = 층.시설[이름], a = 향(p), x = p.x + lx * Math.cos(a) + lz * Math.sin(a), z = p.z - lx * Math.sin(a) + lz * Math.cos(a), y = 층.높이(x, z); (상.length > 통들.length ? 통들 : 상).push({ x, z, y, ry: a + 0.3 }); 층.충돌.원(x, z, 0.52, y - 1, y + 1); } 심기(층.모음, 모형.나무상자(), 상); 심기(층.모음, 모형.나무통(), 통들);
      // 하늘, 구름, 먼 산
      const 하늘 = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec3 d; uniform vec3 s; void main(){ vec3 n=normalize(d); float h=max(n.y,0.); vec3 c=mix(vec3(.50,.62,.66),vec3(.20,.40,.58),smoothstep(0.,.55,h)); float k=max(dot(n,s),0.); c+=vec3(1.,.72,.38)*(pow(k,7.)*.16+smoothstep(.9975,.9985,k)*1.6); gl_FragColor=vec4(c,1.); }", uniforms: { s: { value: new THREE.Vector3(...층.표.빛.방향).normalize() } } })); 하늘.renderOrder = -1; 하늘.frustumCulled = false; 층.모음.add(하늘);
      const 구름 = [1, 2, 3].map((i) => { const k = new 조형(80 + i); for (let j = 0; j < 5; j++) k.넣기(공(1, 1), "#f6f2ea", { x: (j - 2) * 1.05, y: k.난() * 0.35, z: k.난() * 0.8, s: 1.25 - Math.abs(j - 2) * 0.28, sy: 0.62, 흔들: 0.18, 빛: 0.72, 얼룩: 0.05 }); return k.완성(); }), 떼 = new THREE.Group(); 구름.forEach((m) => 심기(떼, m, Array.from({ length: 7 }, () => { const a = r() * 원주, d = r.사이(120, 330); return { x: Math.cos(a) * d, y: r.사이(55, 105), z: Math.sin(a) * d, s: r.사이(7, 15), ry: r() * 0.6 }; }), { 그림자: false })); 층.모음.add(떼); 층.움직임.push((t) => { 떼.rotation.y = t * 0.0025; });
      const 산 = new 조형(90); for (let i = 0; i < 30; i++) { const a = i / 30 * 원주 + r() * 0.2, d = r.사이(170, 250), h = r.사이(28, 74); 산.넣기(new THREE.ConeGeometry(h * 1.05, h, 7, 3), i % 3 ? "#7d9580" : "#8c968f", { x: Math.cos(a) * d, y: h * 0.4, z: c + Math.sin(a) * d, ry: r() * 6, 흔들: h * 0.1 }); } 놓기(층.모음, 산.완성(), { 그림자: false });
    },
  },
  { // 지하 1층: 이끼 버섯굴. 큰 버섯 위로 뛰면 통통 튄다
    준비(층) { const p = 쪽(층, 62, 0.55); 층.웅덩이.push({ x: p.x, z: p.z, r: 6, 종류: "물" }); 층.큰버섯 = 쪽(층, 100, 0.6); },
    꾸미기(층) {
      const r = 층.난, g = 층.큰버섯; 층.웅덩이.forEach((w) => 층.웅덩이그리기(w));
      const 대 = 모형.버섯(3, "#c8735c", "#e0d3b8", "#ffe9b0"), 작 = 모형.버섯(4, "#7fb5a0", "#d5dcc4", "#c9ffe0"), 노 = 모형.버섯(5, "#d3a558", "#e0d3b8", "#fff0b8");
      // 맞은편의 거대한 버섯 (이 층의 얼굴)
      놓기(층.모음, 대, { x: g.x, z: g.z, y: 층.높이(g.x, g.z) - 0.3 }).scale.set(14, 10.5, 14); { const y = 층.높이(g.x, g.z); 층.충돌.원(g.x, g.z, 2.8, y - 1, y + 10); 층.충돌.원(g.x, g.z, 7, y + 9.3, y + 14.5); } 층.등불.push({ x: g.x, z: g.z, r: 15, 색: "#ffdf9a", 힘: 0.6 });
      const 튀는 = [[g.x + 8.5, g.z - 6, 3.4], [g.x - 9.5, g.z - 4, 2.8], [g.x - 3, g.z - 11, 1.8], ...층.자리찾기(5, { 안: 0.55, 밖: 0.85, r: 2.4 }).map((p) => [p.x, p.z, r.사이(1.4, 2.1)])];
      심기(층.모음, 노, 튀는.map(([x, z, s]) => { const y = 층.높이(x, z); 층.충돌.원(x, z, 0.62 * s, y + s * 0.95, y + s * 1.38, { 튕김: 13.5 }); 층.충돌.원(x, z, 0.2 * s, y - 1, y + s); 층.등불.push({ x, z, r: 6, 색: "#ffe28a", 힘: 0.45 }); return { x, z, y: y - 0.05, s }; }));
      const 무리 = []; for (const p of 층.자리찾기(26, { 안: 0.72, 밖: 0.97, r: 0.8 })) { for (let i = 0; i < 4; i++) { const x = p.x + r.사이(-1.2, 1.2), z = p.z + r.사이(-1.2, 1.2); 무리.push({ x, z, y: 층.높이(x, z) - 0.03, ry: r() * 6, s: r.사이(0.35, 0.95) }); } 층.등불.push({ x: p.x, z: p.z, r: 5.5, 색: "#7fe0b0", 힘: 0.42 }); } 심기(층.모음, 작, 무리);
      심기(층.모음, 모형.풀("#86a063"), 층.자리찾기(620, { 안: 0.1, 밖: 1, r: 0, 문앞: 5, 시도: 3 }).map((p) => ({ ...p, s: r.사이(0.6, 1.3) })), { 그림자: false, 재질: 재질.풀 });
      // 천장 구멍으로 들어오는 햇빛
      const 빛 = 빛기둥(2.6, 7, 층.표.천장 + 1, "#ffe9b4", 0.13); 빛.position.set(-7, -0.5, 층.중심z - 2); 층.모음.add(빛); const k = new 조형(9); k.넣기(new THREE.CircleGeometry(3.4, 9).rotateX(Math.PI / 2), "#fff3cf", { 빛: 2.2, 얼룩: 0.05 }); 놓기(층.모음, k.완성(), { x: -7, y: 층.표.천장 - 1.9, z: 층.중심z - 2 }); 층.등불.push({ x: -7, z: 층.중심z - 2, r: 13, 색: "#ffe2a0", 힘: 0.95 });
      // 덩굴
      const 덩 = new 조형(12); for (let i = 0; i < 9; i++) 덩.넣기(공(0.22, 0), i % 2 ? "#6f8f5a" : "#809c60", { x: Math.sin(i * 1.7) * 0.14, y: -i * 0.55, z: Math.cos(i * 1.3) * 0.14, sy: 1.7 }); 심기(층.모음, 덩.완성(), Array.from({ length: 34 }, () => { const a = r() * 원주, d = 층.각반경(a) * r.사이(0.3, 0.88), x = Math.cos(a) * d, z = 층.중심z + Math.sin(a) * d; return { x, z, y: 층.천장높이(x, z) + 1.8, s: r.사이(0.7, 1.3) }; }), { 그림자: false });
    },
  },
  { // 지하 2층: 호박 광산. 나무 발판, 광차, 거대한 호박석
    꾸미기(층) {
      const r = 층.난, c = 층.중심z, 나 = "#9a7650", 진 = "#775a40";
      const g = 쪽(층, 88, 0.68), gy = 층.높이(g.x, g.z); // 거대한 호박석
      { const k = new 조형(21); k.넣기(new THREE.DodecahedronGeometry(2.7, 0), "#f0a23a", { y: 3.3, sy: 1.35, 빛: 0.85, 얼룩: 0.22, ry: 0.4 }); k.넣기(new THREE.DodecahedronGeometry(1.5, 0), "#f5b95a", { x: 2.9, y: 1.3, z: 0.8, 빛: 0.85, 얼룩: 0.22 }); k.넣기(new THREE.DodecahedronGeometry(1.1, 0), "#e8932e", { x: -2.7, y: 0.9, z: 1, 빛: 0.85, 얼룩: 0.22 }); for (let i = 0; i < 9; i++) { const a = i * 0.7; k.넣기(공(0.9, 1), 층.표.벽색[i % 2], { x: Math.cos(a) * 3.1, y: 0.2, z: Math.sin(a) * 2.7, 흔들: 0.4 }); } 놓기(층.모음, k.완성(), { x: g.x, y: gy, z: g.z }); const b = new 조형(26); [[0, 6.5, 0, 6.5, 1.5], [-10, 4, -1, 4.6, 1.3], [10.5, 3.6, -1.5, 4.2, 1.35], [-16, 2, -4, 2.8, 1.2], [17, 2, -4.5, 2.6, 1.2]].forEach(([x, y, z, s, sy], i) => b.넣기(new THREE.DodecahedronGeometry(1, 0), ["#eb9a33", "#f2ac4c"][i % 2], { x, y, z, s, sy, ry: i * 1.3, rz: x * 0.02, 빛: 0.72, 얼룩: 0.24 })); const q = 쪽(층, 88, 0.97); 놓기(층.모음, b.완성(), { x: q.x, y: 0, z: q.z }); 층.등불.push({ x: q.x, z: q.z - 3, r: 22, 색: "#ffab45", 힘: 0.9 }); 층.충돌.원(g.x, g.z, 3.5, gy - 1, gy + 6.5); 층.등불.push({ x: g.x, z: g.z, r: 17, 색: "#ffab45", 힘: 1.1 }); }
      // 호박석을 둘러싼 나무 발판 (걸어 올라갈 수 있는 계단)
      { const k = new 조형(22), 상 = []; const 판 = (x, z, w, d, y) => { k.넣기(네모(w, 0.22, d), 나, { x, y: y - 0.11, z, 얼룩: 0.12 }); 상.push([x, z, w / 2, d / 2, y - 0.3, y]); for (const a of [-1, 1]) for (const b of [-1, 1]) if (y > 1) k.넣기(네모(0.2, y, 0.2), 진, { x: x + a * (w / 2 - 0.2), y: y / 2 - 0.2, z: z + b * (d / 2 - 0.2) }); };
        for (let i = 0; i < 8; i++) 판(5.6, -5.4 + i * 0.75, 2.2, 0.8, 0.38 * (i + 1)); 판(5.6, 2.2, 2.6, 3.4, 3.1); 판(0, 4.9, 13.8, 2.4, 3.1); 판(-5.6, 2.2, 2.6, 3.4, 3.1); for (let i = 0; i < 8; i++) 판(-5.6, 0.1 - i * 0.75, 2.2, 0.8, 3.04 - i * 0.38);
        for (let x = -6.6; x <= 6.7; x += 2.2) { k.넣기(네모(0.12, 1, 0.12), 진, { x, y: 3.6, z: 6 }); } k.넣기(네모(13.6, 0.1, 0.1), 진, { y: 4, z: 6 }); 층.건물(k.완성(), g.x, g.z, 0, 상); }
      // 갱목 아치와 등불
      const 아치 = new 조형(23); for (const s of [-1, 1]) { 아치.넣기(네모(0.5, 5.4, 0.5), 나, { x: s * 3, y: 2.6, 얼룩: 0.1 }); 아치.넣기(네모(0.3, 1.9, 0.3), 진, { x: s * 2.3, y: 4.5, rz: s * 0.8 }); } 아치.넣기(네모(7.2, 0.55, 0.6), 나, { y: 5.4 }); 아치.넣기(네모(0.05, 0.6, 0.05), 진, { y: 4.9 }); 아치.넣기(통(0.18, 0.26, 0.45, 6), "#ffd07a", { y: 4.45, 빛: 1.8 }); 아치.넣기(new THREE.ConeGeometry(0.34, 0.22, 6), "#4f4844", { y: 4.78 }); const 아 = 아치.완성();
      for (const 도 of [160, 20, 128, 52, 205, -25]) { const p = 쪽(층, 도, 0.9), ry = Math.atan2(p.x, p.z - c); 층.건물(아, p.x, p.z, ry, [[-3, 0, 0.3, 0.3, -1, 5.5], [3, 0, 0.3, 0.3, -1, 5.5]]); 층.등불.push({ x: p.x, z: p.z, r: 11, 색: "#ffc469", 힘: 0.75 }); }
      // 가장자리를 도는 레일과 광차 (지금은 장식)
      const 침 = [], 레 = new 조형(24); 레.넣기(네모(1.5, 0.1, 0.28), 진, { y: 0.05 }); for (const s of [-1, 1]) 레.넣기(네모(0.09, 0.1, 1.3), "#8f8b88", { x: s * 0.5, y: 0.14 }); for (let a = 150; a < 390; a += 1.55) { if (각차(a / 180 * Math.PI, -Math.PI / 2) < 0.42) continue; const p = 쪽(층, a, 0.76); 침.push({ x: p.x, z: p.z, y: 층.높이(p.x, p.z), ry: -p.a }); } 심기(층.모음, 레.완성(), 침, { 그림자: false });
      const 차 = new 조형(25); 차.넣기(통(1.05, 0.75, 1, 4), "#7c7d84", { y: 0.95, ry: 0.785, sz: 1.35 }); for (const x of [-1, 1]) for (const z of [-0.5, 0.5]) 차.넣기(통(0.25, 0.25, 0.12, 9), "#55545a", { x: x * 0.52, y: 0.38, z, rz: 1.57 }); for (let i = 0; i < 7; i++) 차.넣기(공(0.3, 0), "#f0a83c", { x: 차.난.사이(-0.4, 0.4), y: 1.5, z: 차.난.사이(-0.6, 0.6), 빛: 0.8, 얼룩: 0.2 }); for (const a of [176, 12, 218]) { const p = 쪽(층, a, 0.76); 층.건물(차.완성(), p.x, p.z, -p.a, [[0, 0, 0.8, 1, -1, 1.5]]); }
      const 상자들 = 층.자리찾기(20, { 안: 0.82, 밖: 0.95 }); 상자들.forEach((p) => 층.충돌.원(p.x, p.z, 0.52, p.y - 1, p.y + 1)); 심기(층.모음, 모형.나무상자(), 상자들.filter((_, i) => i % 2)); 심기(층.모음, 모형.나무통(), 상자들.filter((_, i) => !(i % 2)));
    },
  },
  { // 지하 3층: 서리 수정굴. 얼음 연못은 미끄럽다
    준비(층) { const a = 쪽(층, 150, 0.5), b = 쪽(층, 35, 0.55); 층.웅덩이.push({ x: a.x, z: a.z, r: 8, 종류: "얼음" }, { x: b.x, z: b.z, r: 6, 종류: "얼음" }); },
    꾸미기(층) {
      const r = 층.난; 층.웅덩이.forEach((w) => { 층.웅덩이그리기(w); 층.등불.push({ x: w.x, z: w.z, r: w.r * 1.8, 색: "#8fd8f0", 힘: 0.3 }); });
      const 수 = [["#8fdcef", 1.0], ["#a9c4ff", 0.95], ["#c7f2f0", 0.9]].map(([q, b], i) => 모형.수정(31 + i, q, b)), g = 쪽(층, 90, 0.72), gy = 층.높이(g.x, g.z);
      [[0, 0, 7.2], [7.4, 2.5, 4.4], [-7.6, 1.5, 4.9], [3.4, -6.2, 2.3], [-4.2, -5.8, 2.7], [13, 4, 2.6], [-13.5, 3.5, 2.9]].forEach(([x, z, s], i) => { 놓기(층.모음, 수[i % 3], { x: g.x + x, y: gy - 0.2, z: g.z + z, ry: i * 1.3 }).scale.setScalar(s); 층.충돌.원(g.x + x, g.z + z, s * 0.75, gy - 1, gy + s * 2); }); 층.등불.push({ x: g.x, z: g.z, r: 20, 색: "#7fd4f2", 힘: 1.1 });
      const 자리 = 층.자리찾기(38, { 안: 0.78, 밖: 0.98, r: 1.3 }); 수.forEach((m, i) => 심기(층.모음, m, 자리.filter((_, j) => j % 3 === i).map((p) => { const s = r.사이(0.8, 2); 층.충돌.원(p.x, p.z, s * 0.6, p.y - 1, p.y + s * 1.8); 층.등불.push({ x: p.x, z: p.z, r: 5 + s * 2, 색: ["#7fd4f2", "#94b4ff", "#a8f0ee"][i], 힘: 0.5 }); return { ...p, y: p.y - 0.1, s }; })));
      const 눈 = new 조형(38); 눈.넣기(공(1, 1), "#dfe9ee", { sy: 0.3, 흔들: 0.15, 그늘: 0.12 }); 심기(층.모음, 눈.완성(), 층.자리찾기(95, { 안: 0.2, 밖: 1, r: 0.3, 문앞: 8 }).map((p) => ({ ...p, s: r.사이(0.6, 2.3) })), { 그림자: false });
      const 고 = new 조형(39); for (let i = 0; i < 5; i++) 고.넣기(new THREE.ConeGeometry(0.15, 1.2 + 고.난() * 1.3, 5), "#c4ecf5", { x: i * 0.4 - 0.8, y: -0.6, rx: Math.PI, 빛: 0.72, 얼룩: 0.12 }); 심기(층.모음, 고.완성(), Array.from({ length: 70 }, () => { const a = r() * 원주, d = 층.각반경(a) * r.사이(0.3, 0.92), x = Math.cos(a) * d, z = 층.중심z + Math.sin(a) * d; return { x, z, y: 층.천장높이(x, z) + 1.9, ry: r() * 6, s: r.사이(0.8, 2) }; }), { 그림자: false });
    },
  },
  { // 지하 4층: 용암 화로굴. 용암은 밟으면 앗 뜨거! 하고 튀어 오른다
    준비(층) { for (const [도, f, r] of [[90, 0.74, 9], [165, 0.68, 6.5], [18, 0.68, 6.5], [-38, 0.72, 4.5], [215, 0.74, 4.5]]) { const p = 쪽(층, 도, f); 층.웅덩이.push({ x: p.x, z: p.z, r, 종류: "용암" }); } },
    꾸미기(층) {
      const r = 층.난; 층.웅덩이.forEach((w) => 층.웅덩이그리기(w));
      const 폭포바위 = []; // 벽에서 쏟아지는 용암 폭포
      [[90, 17, 20], [165, 9, 17], [18, 9, 17]].forEach(([도, w, h]) => { const a = 도 / 180 * Math.PI, 층수 = 9, P = [], 점 = (i, j) => { const y = h * j / 층수, b = a + (i - 2) / 4 * w / 층.R0 * (1.25 - 0.55 * j / 층수 + 0.28 * Math.sin(j * 2.3 + 도)) + 0.02 * Math.sin(j * 1.1 + 도), R = 층.각반경(b) * Math.pow(Math.cos(Math.asin(Math.pow(사이((y + 0.8) / 층.표.천장, 0, 1), 1 / 0.85))), 0.5) - 1.2 - 2.6 * Math.exp(-y * 0.45) + Math.sin(i * 2.1 + j) * 0.25; return [Math.cos(b) * R, y - 0.6, 층.중심z + Math.sin(b) * R]; };
        for (let j = 0; j < 층수; j++) for (let i = 0; i < 4; i++) P.push(...점(i, j), ...점(i + 1, j), ...점(i, j + 1), ...점(i + 1, j), ...점(i + 1, j + 1), ...점(i, j + 1)); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); const k = new 조형(3); k.넣기(g, "#ffffff", { 그늘: 0 }); const o = 놓기(층.모음, k.완성(), { 그림자: false, 재질: 재질.용암 }); o.children[0].material.side = THREE.DoubleSide; const p = 쪽(층, 도, 0.95);
        for (let i = 0; i < 9; i++) { const 꼭 = i < 3, b = a + (꼭 ? (i - 1) * 0.36 : (i % 2 ? 1 : -1) * (0.66 + r() * 0.16)) * w / 층.R0, y = 꼭 ? h - 0.2 : Math.floor((i - 3) / 2) * h * 0.33, R = 층.각반경(b) * Math.pow(Math.cos(Math.asin(Math.pow(사이((y + 0.8) / 층.표.천장, 0, 1), 1 / 0.85))), 0.5) - (꼭 ? 1.2 : 0.4), x = Math.cos(b) * R, z = 층.중심z + Math.sin(b) * R, s = w * (꼭 ? 0.24 : 0.2) + r(); 폭포바위.push({ x, z, y, s, ry: r() * 6 }); if (y < 2) 층.충돌.원(x, z, s * 0.85, -2, s); } 층.등불.push({ x: p.x, z: p.z, r: w * 1.5, 색: "#ff7a35", 힘: 1 }); });
      심기(층.모음, 모형.바위(46, "#6b6064", "#7c6f72"), 폭포바위);
      // 바닥의 빛나는 용암 금
      { const k = new 조형(47), P = []; for (let n = 0; n < 34; n++) { const s = 쪽(층, r() * 360, Math.sqrt(r.사이(0.02, 0.85))); let x = s.x, z = s.z, a = r() * 원주, 전 = null; const 길이 = 8 + r() * 16; for (let i = 0; i <= 길이; i++) { const w = 0.13 * Math.sin((i + 0.3) / (길이 + 0.6) * Math.PI) + 0.015, c = Math.cos(a), q = Math.sin(a), 점 = (e) => [x - q * w * e, 층.높이(x - q * w * e, z + c * w * e) + 0.035, z + c * w * e], L = 점(1), R = 점(-1); if (전 && Math.hypot(x, z - 2) > 9 && 층.벽까지(x, z) > 3) P.push(...전[0], ...L, ...전[1], ...전[1], ...L, ...R); 전 = [L, R]; a += (r() - 0.5) * 1.5; x += Math.cos(a) * 0.45; z += Math.sin(a) * 0.45; } }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); k.넣기(g, "#ff7a33", { 빛: 1.35, 얼룩: 0.25 }); 놓기(층.모음, k.완성()).children[0].material = 금재질; }
      // 육각 돌기둥. 낮은 것은 밟고 올라갈 수 있다
      const 주 = [41, 42, 43].map((s) => 모형.주상절리(s, "#6b6064", "#867a7b")); 층.바위놓기(주, 층.자리찾기(34, { 안: 0.82, 밖: 0.99, r: 1.6 }), () => r.사이(1, 2.1), { 굵기: 1.35, 키: 2.3 });
      const 낮 = new 조형(44); 낮.넣기(통(1.1, 1.18, 1, 6), "#6b6064", { y: 0.5, 윗색: "#867a7b" }); const 낮은 = []; for (const w of 층.웅덩이.slice(0, 3)) for (let i = 0; i < 7; i++) { const a = i * 0.9 + r() * 0.3, d = w.r * (i % 2 ? 0.5 : 1.0), x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d, h = r.사이(0.5, 1.3); 낮은.push({ x, z, y: -0.9, ry: r(), sy: h + 0.9 }); 층.충돌.원(x, z, 1.08, -2, h); } 심기(층.모음, 낮.완성(), 낮은);
      const 불 = new 조형(45); 불.넣기(공(0.5, 0), "#5b5054", { sy: 0.6, y: 0.15 }); for (let i = 0; i < 4; i++) 불.넣기(new THREE.TetrahedronGeometry(0.14), "#ff8a45", { x: Math.cos(i * 1.6) * 0.36, y: 0.3, z: Math.sin(i * 1.6) * 0.36, 빛: 1.5 }); 심기(층.모음, 불.완성(), 층.자리찾기(60, { 안: 0.15, 밖: 0.95, r: 0.2, 문앞: 8 }).map((p) => ({ ...p, s: r.사이(0.35, 0.8) })), { 그림자: false });
    },
  },
  { // 지하 5층: 별똥 공동. 몸이 가벼워 높이 뛸 수 있다
    꾸미기(층) {
      const r = 층.난, g = 쪽(층, 90, 0.55), gy = 층.높이(g.x, g.z);
      // 떠 있는 거대한 별똥별과 도는 고리
      const k = new 조형(51); k.넣기(공(3.6, 2), "#9a90bd", { 흔들: 0.5, 얼룩: 0.14 }); for (let i = 0; i < 26; i++) { const y = 1 - (i + 0.5) / 13, q = Math.sqrt(1 - y * y), a = i * 2.4; k.넣기(new THREE.OctahedronGeometry(0.5), i % 3 ? "#c79bff" : "#8fd6ff", { x: Math.cos(a) * q * 3.45, y: y * 3.45, z: Math.sin(a) * q * 3.45, s: k.난.사이(0.8, 1.7), 빛: 1.3, 얼룩: 0.2 }); }
      const 별 = 놓기(층.모음, k.완성(), { x: g.x, y: gy + 12, z: g.z }), 고리 = new 조형(52); for (let i = 0; i < 46; i++) { const a = i / 46 * 원주, d = 6.2 + 고리.난() * 1.6; 고리.넣기(공(0.28, 0), i % 5 ? "#a79fce" : "#e4cbff", { x: Math.cos(a) * d, y: 고리.난() * 0.4, z: Math.sin(a) * d, s: 고리.난.사이(0.6, 1.5), 빛: i % 5 ? 0.45 : 1.5 }); } const 고 = 놓기(층.모음, 고리.완성(), { x: g.x, y: gy + 12, z: g.z }); 별.scale.setScalar(1.7); 고.scale.setScalar(1.6); 고.rotation.order = "ZXY"; 고.rotation.z = 0.32; 층.움직임.push((t) => { 별.rotation.y = t * 0.1; 별.position.y = gy + 12 + Math.sin(t * 0.5) * 0.4; 고.rotation.y = -t * 0.22; }); 층.등불.push({ x: g.x, z: g.z, r: 22, 색: "#b78cff", 힘: 1.0 });
      // 별똥별 아래의 얕은 구덩이 테두리
      const 돌 = [1, 2].map((i) => 모형.바위(530 + i, "#605a80", "#7b75a0")); 층.바위놓기(돌, Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 원주, x = g.x + Math.cos(a) * 8.5, z = g.z + Math.sin(a) * 8.5; return { x, z, y: 층.높이(x, z), ry: i, s: i % 3 ? r.사이(0.5, 0.8) : 1.2 }; }), null);
      // 떠 있는 발판: 가벼운 몸으로 뛰어오르는 길
      const 판 = new 조형(54); 판.넣기(통(1.5, 0.5, 1, 7), "#6c678f", { 흔들: 0.2, y: -0.5, 윗색: "#8d87b3" }); const 자 = []; for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.62, d = 17.5 - i * 0.35, x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d, y = 1.6 + i * 1.35; 자.push({ x, z, y, ry: i, s: 1.15 }); 층.충돌.원(x, z, 1.6, y - 1, y); } 심기(층.모음, 판.완성(), 자);
      const 수 = [["#b78cff", 1.05], ["#8fc4ff", 1]].map(([q, b], i) => 모형.수정(55 + i, q, b, 5)), 자리 = 층.자리찾기(40, { 안: 0.8, 밖: 0.98, r: 1.2 }); 수.forEach((m, i) => 심기(층.모음, m, 자리.filter((_, j) => j % 2 === i).map((p) => { const s = r.사이(0.7, 1.8); 층.충돌.원(p.x, p.z, s * 0.6, p.y - 1, p.y + s * 1.8); 층.등불.push({ x: p.x, z: p.z, r: 5 + s * 2.5, 색: i ? "#7fb8ff" : "#b07cff", 힘: 0.6 }); return { ...p, y: p.y - 0.1, s }; })));
      // 천장에 박힌 별
      const 점 = new 조형(57); 점.넣기(new THREE.OctahedronGeometry(0.16), "#eee6ff", { 빛: 1.8 }); 심기(층.모음, 점.완성(), Array.from({ length: 420 }, () => { const a = r() * 원주, d = 층.각반경(a) * Math.sqrt(r()) * 0.9, x = Math.cos(a) * d, z = 층.중심z + Math.sin(a) * d; return { x, z, y: 층.천장높이(x, z) + r.사이(-0.6, 0.9), s: r.사이(0.4, 1.5), ry: r() * 3, 밝기: r.사이(0.5, 1.1) }; }), { 그림자: false });
      const 뜬 = []; for (let i = 0; i < 46; i++) { const a = r() * 원주, d = 층.각반경(a) * r.사이(0.3, 0.85), x = Math.cos(a) * d, z = 층.중심z + Math.sin(a) * d; if (Math.hypot(x, z) < 12) continue; 뜬.push({ x, z, y: r.사이(7, 15), ry: r() * 6, rx: r() * 3, s: r.사이(0.3, 1) }); } const 떼 = new THREE.Group(); 층.모음.add(떼); 심기(떼, 돌[0], 뜬); 층.움직임.push((t) => { 떼.position.y = Math.sin(t * 0.4) * 0.35; });
    },
  },
];
