// 엘리베이터: 문, 층 단추, 층간 이동. 타는 칸은 제자리에 있고 바깥의 층이 위아래로 지나간다.
import * as THREE from "three";
import { 설정, 층표 } from "./settings.js";
import { 사건 } from "./events.js";
import { 조형, 재질, 놓기, 네모, 통, 글씨판, 사이, 공용 } from "./art.js";
import { 충돌판 } from "./collide.js";

const 층간격 = 18, 마디 = 3, 안 = 2.2;

export class 엘리베이터 {
  constructor(장면, 층들) {
    this.층들 = 층들; this.층 = 0; this.깊이 = 0; this.상태 = "닫힘"; this.열림 = 0; this.목적지 = null; this.흔들림 = 0; this.속도 = 0;
    this.닫힌시각 = 0; this.시각 = 0; this.충돌 = new 충돌판(); this.단추들 = []; this.모음 = new THREE.Group(); 장면.add(this.모음);
    this.#칸(); this.#문(); this.#통로(); this.#층단추(); this.#충돌();
  }
  #칸() {
    const k = new 조형(1), 크림 = "#cdbd9e", 나무 = "#8d6d50", 쇠 = "#6f6c6b", 금 = "#d3a550", 벽 = (w, h, d, x, y, z, 색 = 크림) => k.넣기(네모(w, h, d), 색, { x, y, z, 얼룩: 0.04, 그늘: 0.1 });
    벽(4.7, 0.12, 4.9, 0, 0, 0, "#7d6a58"); for (let i = -3; i <= 3; i++) 벽(0.58, 0.02, 4.4, i * 0.62, 0.065, 0, i % 2 ? "#96795c" : "#8a6e54"); 벽(4.7, 0.12, 4.7, 0, 3.02, 0, "#b5a88f");
    벽(4.5, 1, 0.1, 0, 0.5, -2.28, 나무); 벽(4.5, 2, 0.1, 0, 2, -2.28);
    for (const s of [-1, 1]) { // 옆벽에는 창문이 있어 지나가는 통로가 보인다
      벽(0.1, 1.05, 4.5, s * 2.28, 0.52, 0, 나무); 벽(0.1, 0.6, 4.5, s * 2.28, 2.72, 0); for (const z of [-1.85, 1.85]) 벽(0.1, 1.45, 0.85, s * 2.28, 1.72, z); 벽(0.14, 1.45, 0.1, s * 2.28, 1.72, 0, 쇠);
      벽(0.08, 0.08, 3.9, s * 2.1, 1.05, 0, 금); for (const z of [-1.5, 0, 1.5]) 벽(0.14, 0.06, 0.06, s * 2.17, 1.02, z, 금); 벽(0.85, 1, 0.1, s * 1.85, 0.5, 2.28, 나무); 벽(0.85, 2.05, 0.1, s * 1.85, 2, 2.28);
      벽(0.12, 3, 0.16, s * 1.42, 1.5, 2.28, 금);
    }
    벽(3, 0.34, 0.1, 0, 2.84, 2.28); 벽(1.15, 0.36, 0.08, 0, 2.82, 2.2, "#2b2a2f");
    for (const [x, z] of [[-1, 0], [1, 0]]) k.넣기(네모(0.5, 0.05, 2.6), "#fff0cf", { x, y: 2.94, z, 빛: 1.05 });
    놓기(this.모음, k.완성());
    this.표시 = 글씨판("G", { w: 384, h: 128, 글꼴: 92, 색: "#ffc75e", 바탕: "#1e1d22" }); const 판 = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.3), new THREE.MeshBasicMaterial({ map: this.표시 })); 판.position.set(0, 2.82, 2.155); 판.rotation.y = Math.PI; this.모음.add(판);
    this.등 = new THREE.PointLight("#ffe3b5", 6, 7.5, 1.2); this.등.position.set(0, 1.9, 0); this.모음.add(this.등);
  }
  #문() {
    this.문짝 = [-1, 1].map((s) => {
      const k = new 조형(2), 쇠 = "#8b8782", 판 = (w, h, x, y, 색 = 쇠, d = 0.09) => k.넣기(네모(w, h, d), 색, { x, y, 얼룩: 0.03, 그늘: 0.12 });
      판(1.46, 1.15, 0, 0.58); 판(1.46, 0.45, 0, 2.56); 판(0.24, 1.25, -0.61, 1.75); 판(0.24, 1.25, 0.61, 1.75); 판(0.06, 1.2, 0, 1.73, "#77736f", 0.06); 판(1.1, 0.1, 0, 0.95, "#d3a550", 0.13); 판(1.1, 0.1, 0, 0.25, "#d3a550", 0.13); 판(0.08, 2.7, -s * 0.72, 1.4, "#55524f", 0.11);
      const o = 놓기(this.모음, k.완성(), { z: 2.44 }); o.문쪽 = s;
      const 유리 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.25), new THREE.MeshBasicMaterial({ color: "#a8cbd0", transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); 유리.position.y = 1.75; o.add(유리); return o;
    });
  }
  #통로() { // 층 사이를 지날 때 창밖으로 보이는 통로
    const 옆 = new 조형(3), 앞 = new 조형(4);
    for (const s of [-1, 1]) { 옆.넣기(네모(0.06, 마디, 5.2, 1, 3, 3), "#57534f", { x: s * 2.52, y: 1.5, 흔들: 0.05, 얼룩: 0.12, 그늘: 0 }); 옆.넣기(네모(0.08, 0.16, 5.2), "#77726c", { x: s * 2.48, y: 0.1, 그늘: 0 }); for (const z of [-1, 1]) 옆.넣기(네모(0.08, 마디, 0.12), "#8b857c", { x: s * 2.47, y: 1.5, z, 그늘: 0 }); 옆.넣기(네모(0.05, 0.2, 0.55), "#ffc46a", { x: s * 2.46, y: 2, 빛: 1.8 }); }
    앞.넣기(네모(5.4, 마디, 0.08, 4, 3, 1), "#57534f", { y: 1.5, z: 2.6, 얼룩: 0.14, 그늘: 0 }); 앞.넣기(네모(5.4, 0.16, 0.1), "#77726c", { y: 0.1, z: 2.57, 그늘: 0 }); for (const s of [-1, 1]) 앞.넣기(네모(0.55, 0.12, 0.05), "#ffc46a", { x: s * 0.72, y: 2, z: 2.55, 빛: 1.8 });
    const a = 옆.완성(), b = 앞.완성(); this.마디들 = Array.from({ length: 5 }, () => { const o = new THREE.Group(); o.옆 = 놓기(o, a, { 그림자: false }); o.앞 = 놓기(o, b, { 그림자: false }); this.모음.add(o); return o; });
  }
  #층단추() { // 안쪽 벽의 큰 단추판
    const k = new 조형(5); k.넣기(네모(1.5, 1.75, 0.08), "#4c4a4f", { y: 1.62, z: -2.2, 그늘: 0 }); k.넣기(네모(1.62, 0.08, 0.12), "#d3a550", { y: 2.52, z: -2.19 }); k.넣기(네모(1.62, 0.08, 0.12), "#d3a550", { y: 0.73, z: -2.19 }); 놓기(this.모음, k.완성());
    const 단추 = (글, x, y, w, h, 층, 설명, 할일) => { const t = 글씨판(글, { w: Math.round(w * 400), h: Math.round(h * 400), 글꼴: 층 === null ? 46 : h * 210, 색: "#ffffff" }), 몸 = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), new THREE.MeshBasicMaterial({ color: "#8d8270" })); 몸.position.set(x, y, -2.13); const 글판 = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true })); 글판.position.z = 0.037; 몸.add(글판); this.모음.add(몸); const d = { 몸, 층, 설명, 할일, x, y }; this.단추들.push(d); return d; };
    층표.forEach((t, i) => 단추(t.글자, [-0.36, 0.36][i % 2], 2.24 - Math.floor(i / 2) * 0.42, 0.62, 0.34, i, () => (i === this.층 ? `${t.이름} (지금 이 층)` : `${t.이름}(으)로 가기`), () => this.층으로(i)));
    단추("문 열기", -0.36, 0.95, 0.62, 0.28, null, () => "문 열기", () => this.문열기()); 단추("문 닫기", 0.36, 0.95, 0.62, 0.28, null, () => "문 닫기", () => this.문닫기());
    this.층들.forEach((c) => this.단추들.push({ 몸: c.호출단추, 층: null, 바깥: c.번호, 설명: () => "엘리베이터 문 열고 닫기", 할일: () => this.문토글() }));
  }
  #충돌() {
    const 벽 = (x, z, hx, hz, y0 = -1, y1 = 30) => this.충돌.상자(x, z, hx, hz, 0, y0, y1);
    벽(0, 0, 2.4, 2.7, -1, 0.07); 벽(0, 2.9, 1.5, 0.35, -1, 0.07); 벽(0, 4.2, 2.7, 1.3, -1, 0.07); 벽(0, -2.6, 3, 0.4); for (const s of [-1, 1]) { 벽(s * 2.6, 0, 0.4, 3); 벽(s * 2.2, 2.62, 0.8, 0.4); } 벽(0, 0, 3, 3, 2.94); 벽(0, 2.65, 1.5, 0.4, 2.74);
    벽(0, -2.15, 0.78, 0.12, 0.6, 2.6);
    this.문벽 = [-1, 1].map((s) => 벽(s * 0.73, 2.44, 0.73, 0.08, -1, 2.9));
  }

  // ── 바깥에서 쓰는 기능 ──
  // 엘리베이터 안은 안전 구역. 나중에 몬스터는 이 함수가 참인 곳에 들어오거나 공격하지 못하게 하면 된다
  안전구역인가(x, z) { return Math.abs(x) < 안 + 0.35 && z > -안 - 0.35 && z < 2.5; }
  문앞인가(p) { return Math.abs(p.x) < 1.75 && p.z > 2.0 && p.z < 2.95; }
  get 이동중() { return this.상태 === "이동"; }
  문열기() {
    if (this.상태 === "이동" || this.상태 === "여는중" || this.상태 === "열림") return; if (this.상태 === "닫힘") { const 닫힌시간 = this.시각 - this.닫힌시각; 사건.알리기("문열기", { 층: this.층 }); if (닫힌시간 >= 설정.리스폰최소닫힘) 사건.알리기("리스폰신호", { 층: this.층, 닫힌시간 }); } else this.목적지 = null;
    this.상태 = "여는중"; 사건.알리기("문소리", {});
  }
  문닫기() { if (this.상태 === "열림" || this.상태 === "여는중") { this.상태 = "닫는중"; 사건.알리기("문소리", {}); } }
  문토글() { if (this.상태 === "열림" || this.상태 === "여는중") this.문닫기(); else this.문열기(); }
  층으로(n) {
    if (this.상태 === "이동") return 사건.알리기("알림", "이동하고 있어요"); if (n === this.층) { this.목적지 = null; this.문열기(); return; }
    this.목적지 = n; if (this.상태 === "닫힘") this.#출발(); else this.문닫기();
  }
  #출발() { this.출발층 = this.층; this.출발깊이 = this.깊이; this.걸릴시간 = 설정.출발시간 + 설정.층당시간 * Math.abs(this.목적지 - this.층); this.지난 = 0; this.상태 = "이동"; 사건.알리기("출발", { 층: this.층, 목적지: this.목적지 }); }

  업데이트(dt, 몸) {
    this.시각 += dt; const 안에 = this.안전구역인가(몸.x, 몸.z) && 몸.z < 2.2; this.속도 = 0;
    if (this.상태 === "닫는중" && this.문앞인가(몸)) { const 갈곳 = this.목적지; this.문열기(); this.목적지 = 갈곳; this.다시닫기 = 0.5; } // 사람이 끼지 않게 다시 열림
    if (this.상태 === "여는중") { this.열림 = Math.min(1, this.열림 + dt / 설정.문시간); if (this.열림 === 1) this.상태 = "열림"; }
    else if (this.상태 === "닫는중") { this.열림 = Math.max(0, this.열림 - dt / 설정.문시간); if (this.열림 === 0) { this.상태 = "닫힘"; this.닫힌시각 = this.시각; this.층들[this.층].상태.문닫은횟수++; 사건.알리기("문닫힘", { 층: this.층, 안에있음: 안에 }); if (this.목적지 !== null) { if (안에) this.#출발(); else { this.목적지 = null; 사건.알리기("알림", "엘리베이터 안에 타야 출발해요"); this.문열기(); } } } }
    else if (this.상태 === "열림" && this.목적지 !== null) { this.다시닫기 = 안에 ? (this.다시닫기 ?? 0) - dt : 0.5; if (this.문앞인가(몸)) this.다시닫기 = 0.5; else if (this.다시닫기 <= 0) this.문닫기(); else if (!안에 && 몸.z > 4) this.목적지 = null; }
    if (this.상태 === "이동") {
      this.지난 += dt; const t = Math.min(1, this.지난 / this.걸릴시간), e = t * t * t * (t * (t * 6 - 15) + 10), 전 = this.깊이; this.깊이 = this.출발깊이 + (this.목적지 * 층간격 - this.출발깊이) * e; this.속도 = (this.깊이 - 전) / Math.max(dt, 1e-4);
      if (t === 1) { const 이전층 = this.층; this.층 = this.목적지; this.깊이 = this.층 * 층간격; this.목적지 = null; this.상태 = "닫힘"; 사건.알리기("도착", { 층: this.층, 이전층 }); this.도착대기 = 0.45; }
    }
    if (this.도착대기 > 0 && (this.도착대기 -= dt) <= 0) this.문열기();

    // 보이는 것들을 맞추기
    const e = this.열림 * this.열림 * (3 - 2 * this.열림), x = 0.73 + e * 1.34; this.문짝.forEach((o, i) => { o.position.x = o.문쪽 * x; this.문벽[i].x = o.문쪽 * x; });
    const 기준 = Math.floor(this.깊이 / 마디 + 1e-6); this.마디들.forEach((o, i) => { const j = 기준 - 2 + i; o.visible = j >= 0 || this.깊이 > 0.01; o.position.y = this.깊이 - j * 마디; const 층자리 = j % (층간격 / 마디) === 0; o.앞.visible = !(층자리 && j >= 0 && j <= (층표.length - 1) * 6) && j >= 0; o.옆.visible = j >= 0 || o.position.y < 3; });
    for (const c of this.층들) { const y = this.깊이 - c.번호 * 층간격; c.모음.visible = Math.abs(y) < 4.2; c.모음.position.y = y; }
    const 글 = this.상태 === "이동" ? `${this.목적지 > this.출발층 ? "▼" : "▲"} ${층표[Math.round(this.깊이 / 층간격)].글자}` : 층표[this.층].글자; if (글 !== this.전글) { this.전글 = 글; this.표시.쓰기(글); }
    this.등.intensity = 6 + (this.상태 === "이동" ? Math.sin(this.깊이 * 2.1) * 1.8 * 사이(Math.abs(this.속도) / 8, 0, 1) : 0);
    const 바퀴 = this.층들[0].바퀴; if (바퀴 && this.상태 === "이동") 바퀴.rotation.z = this.깊이 * 0.8;
    for (const d of this.단추들) { const 켜짐 = d.층 !== null && (d.층 === this.목적지 || (this.목적지 === null && d.층 === this.층)); d.몸.material.color.set(d === this.가리킴 ? "#e8bf73" : 켜짐 ? "#d08a3a" : d.바깥 !== undefined ? "#e0a94e" : "#8d8270"); d.몸.scale.z = d.눌림 > 0 ? 0.5 : 1; if (d.눌림 > 0) d.눌림 -= dt; }
  }
  // 지금 층 번호 (이동 중이면 -1)
  get 있는층() { return this.상태 === "이동" ? -1 : this.층; }
}
