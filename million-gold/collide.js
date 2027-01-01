// 충돌 처리: 땅, 벽, 물건에 부딪히는 일을 맡는다.
// 물건을 4m 칸에 나눠 담아 두기 때문에 물건이 많아도 빠르다. (나중에 몬스터와 총알도 같이 쓸 수 있다)
const 칸 = 4, 열쇠 = (i, j) => i * 4096 + j;

export class 충돌판 {
  constructor() { this.칸들 = new Map(); this.전체 = []; }
  #담기(c, r) {
    this.전체.push(c);
    for (let i = Math.floor((c.x - r) / 칸); i <= Math.floor((c.x + r) / 칸); i++)
      for (let j = Math.floor((c.z - r) / 칸); j <= Math.floor((c.z + r) / 칸); j++) {
        const k = 열쇠(i, j); if (!this.칸들.has(k)) this.칸들.set(k, []); this.칸들.get(k).push(c);
      }
    return c;
  }
  // 둥근 물건 (바위, 나무, 기둥)
  원(x, z, r, y0, y1, 더 = {}) { return this.#담기({ x, z, r, y0, y1, 켜짐: true, ...더 }, r + 1); }
  // 네모난 물건 (벽, 상자, 건물). hx, hz는 절반 크기
  상자(x, z, hx, hz, 각, y0, y1, 더 = {}) { return this.#담기({ x, z, hx, hz, c: Math.cos(각), s: Math.sin(각), y0, y1, 켜짐: true, ...더 }, Math.hypot(hx, hz) + 1); }
  근처(x, z) { return this.칸들.get(열쇠(Math.floor(x / 칸), Math.floor(z / 칸))) || []; }

  // 몸(반지름 r, 키 h)이 물건 옆면에 겹치면 밖으로 밀어낸다
  밀어내기(p, r, h, 계단) {
    for (const c of this.근처(p.x, p.z)) {
      if (!c.켜짐 || p.y >= c.y1 - 계단 || p.y + h <= c.y0) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      if (c.r) {
        const d = Math.hypot(dx, dz), 최소 = c.r + r;
        if (d < 최소) { if (d < 1e-4) { p.x += 최소; continue; } p.x = c.x + dx / d * 최소; p.z = c.z + dz / d * 최소; }
      } else {
        let lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
        const ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
        if (d >= r) continue;
        if (d > 1e-5) { lx = qx + ex / d * r; lz = qz + ez / d * r; }
        else if (c.hx - Math.abs(lx) < c.hz - Math.abs(lz)) lx = Math.sign(lx || 1) * (c.hx + r);
        else lz = Math.sign(lz || 1) * (c.hz + r);
        p.x = c.x + lx * c.c + lz * c.s; p.z = c.z - lx * c.s + lz * c.c;
      }
    }
  }
  #겹침(c, x, z, r) {
    const dx = x - c.x, dz = z - c.z;
    if (c.r) return dx * dx + dz * dz < (c.r + r) ** 2;
    return Math.abs(dx * c.c - dz * c.s) < c.hx + r && Math.abs(dx * c.s + dz * c.c) < c.hz + r;
  }
  // 발밑에서 밟을 수 있는 가장 높은 물건
  밟는곳(x, y, z, r, 계단) {
    let 답 = null;
    for (const c of this.근처(x, z)) if (c.켜짐 && c.y1 <= y + 계단 && (!답 || c.y1 > 답.y1) && this.#겹침(c, x, z, r)) 답 = c;
    return 답;
  }
  // 머리 위 천장 높이
  머리위(x, y, z, r) {
    let 답 = Infinity;
    for (const c of this.근처(x, z)) if (c.켜짐 && c.y0 >= y && c.y0 < 답 && this.#겹침(c, x, z, r)) 답 = c.y0;
    return 답;
  }
  // 이 점이 물건 속인가 (카메라가 벽을 뚫지 않게, 몬스터 자리를 찾을 때)
  막힘(x, y, z, r) {
    for (const c of this.근처(x, z)) if (c.켜짐 && y > c.y0 - r && y < c.y1 + r && this.#겹침(c, x, z, r)) return true;
    return false;
  }
}
