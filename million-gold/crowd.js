// 대량 렌더링 시험: 몬스터가 아니라 "몇 마리까지 가능한지" 재어 보는 종이 인형이다.
// 주소 끝에 ?test=3000 을 붙이면 각 층에 3000개가 나타난다. 다음 단계의 몬스터도 이 구조를 그대로 쓸 수 있다.
//  - 위치 계산: 숫자 배열(Float32Array)과 칸 나누기로 CPU가 처리
//  - 그리기: 인스턴싱 한 번. 통통 뛰는 동작은 그래픽카드가 처리
import * as THREE from "three";
import { 조형, 공, 통, 빛지도입히기 } from "./art.js";
const 칸 = 1.5;
export class 무리 {
  constructor(장면, 최대) {
    this.최대 = 최대; this.수 = 0; this.x = new Float32Array(최대); this.z = new Float32Array(최대); this.y = new Float32Array(최대); this.각 = new Float32Array(최대); this.몫 = 0;
    const k = new 조형(1); k.넣기(통(0.3, 0.38, 0.7, 7), "#e9dfca", { y: 0.38, 그늘: 0.3 }); k.넣기(공(0.3, 1), "#e9dfca", { y: 0.78 }); for (const s of [-1, 1]) k.넣기(공(0.05, 0), "#3b3136", { x: s * 0.12, y: 0.8, z: 0.28 }); const g = k.완성().몸, b = new THREE.InstancedBufferGeometry(); b.setAttribute("position", g.attributes.position); b.setAttribute("color", g.attributes.color); b.setAttribute("normal", g.attributes.normal);
    this.자료 = new THREE.InstancedBufferAttribute(new Float32Array(최대 * 4), 4); this.자료.setUsage(THREE.DynamicDrawUsage); b.setAttribute("aI", this.자료); this.세모수 = g.attributes.position.count / 3;
    const m = 빛지도입히기(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0, { 이름: "무리", 정점앞: "attribute vec4 aI;", 정점: `{ float t=uTime*7.+float(gl_InstanceID)*1.7, j=abs(sin(t)); transformed.y*=.86+.2*j; transformed.xz*=1.1-.14*j; transformed.y+=j*.28; float c=cos(aI.w),s=sin(aI.w); transformed.xz=vec2(transformed.x*c+transformed.z*s,-transformed.x*s+transformed.z*c); transformed+=aI.xyz; }` });
    this.몸 = new THREE.Mesh(b, m); this.몸.frustumCulled = false; 장면.add(this.몸);
    const d = new THREE.InstancedBufferGeometry(); const c = new THREE.CircleGeometry(0.5, 8).rotateX(-Math.PI / 2); d.index = c.index; d.setAttribute("position", c.attributes.position); d.setAttribute("aI", this.자료); // 발밑 그림자 (진짜 그림자보다 훨씬 가볍다)
    this.그늘 = new THREE.Mesh(d, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: "attribute vec4 aI; varying float a; void main(){ a=1.-length(position.xz)*2.; gl_Position=projectionMatrix*viewMatrix*vec4(position+aI.xyz+vec3(0.,.05,0.),1.); }", fragmentShader: "varying float a; void main(){ gl_FragColor=vec4(0.,0.,0.,.42*smoothstep(0.,.7,a)); }" })); this.그늘.frustumCulled = false; 장면.add(this.그늘); this.몸.visible = this.그늘.visible = false;
  }
  배치(층, 수) { const 자리 = 층.스폰자리(1.1); this.자리수 = 자리.length; this.층 = 층; this.수 = Math.min(수, this.최대); for (let i = 0; i < this.수; i++) { const s = 자리[Math.floor(Math.random() * 자리.length)]; this.x[i] = s.x + Math.random() - 0.5; this.z[i] = s.z + Math.random() - 0.5; } const n = this.칸수 = Math.ceil(층.R0 * 2.5 / 칸); this.머리 = new Int32Array(n * n); this.꼬리 = new Int32Array(this.최대); this.막 = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * 칸 - 층.R0 * 1.25, z = (j + 0.5) * 칸 + 층.중심z - 층.R0 * 1.25; this.막[j * n + i] = 층.벽까지(x, z) < 1.3 || 층.충돌.막힘(x, 층.높이(x, z) + 0.6, z, 0.35) || 층.바닥(x, z).종류 === "용암" || (Math.abs(x) < 3.8 && z < 4) ? 1 : 0; } }
  업데이트(dt, 몸, 보임) {
    this.몸.visible = this.그늘.visible = 보임; if (!보임) return; const t0 = performance.now(), { x, z, y, 각, 머리, 꼬리, 막, 칸수: n, 수, 층 } = this, ox = 층.R0 * 1.25, oz = ox - 층.중심z, d = this.자료.array, 속 = 2.6 * dt, 번호 = (a, b) => Math.floor((b + oz) / 칸) * n + Math.floor((a + ox) / 칸);
    머리.fill(-1); for (let i = 0; i < 수; i++) { const k = 번호(x[i], z[i]); 꼬리[i] = 머리[k]; 머리[k] = i; }
    for (let i = 0; i < 수; i++) {
      let px = x[i], pz = z[i], dx = 몸.x - px, dz = 몸.z - pz; const l = Math.hypot(dx, dz) || 1, g = l > 1.4 ? 속 * (0.7 + (i % 7) * 0.1) : -속; let vx = dx / l * g, vz = dz / l * g; const k = 번호(px, pz);
      for (let b = -n; b <= n; b += n) for (let a = -1; a <= 1; a++) { let c = 0; for (let q = 머리[k + a + b] ?? -1; q >= 0 && c < 8; q = 꼬리[q], c++) if (q !== i) { const ex = px - x[q], ez = pz - z[q], e2 = ex * ex + ez * ez; if (e2 < 0.72 && e2 > 1e-6) { const e = Math.sqrt(e2), f = (0.85 - e) * 0.28 / e; vx += ex * f; vz += ez * f; } } }
      const m = Math.hypot(vx, vz); if (m > 0.2) { vx *= 0.2 / m; vz *= 0.2 / m; } if (!막[번호(px + vx, pz)]) px += vx; if (!막[번호(px, pz + vz)]) pz += vz; x[i] = px; z[i] = pz; y[i] = 층.높이(px, pz); 각[i] = Math.atan2(dx, dz); const o = i * 4; d[o] = px; d[o + 1] = y[i]; d[o + 2] = pz; d[o + 3] = 각[i];
    }
    this.자료.clearUpdateRanges(); this.자료.addUpdateRange(0, 수 * 4); this.자료.needsUpdate = true; this.몸.geometry.instanceCount = this.그늘.geometry.instanceCount = 수; this.몫 += (performance.now() - t0 - this.몫) * 0.05;
  }
}
