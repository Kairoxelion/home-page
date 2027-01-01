// 세계 모양을 숫자(씨앗)만으로 계산하는 곳. 같은 씨앗이면 언제나 같은 섬이 나온다.
// 땅은 64미터짜리 조각(청크)으로 나뉘어 있어서, 섬을 키워도 가까운 조각만 만들면 된다.
import { 설정 } from "./settings.js";

export const 조각 = 64;            // 한 조각의 길이(미터)
export const 칸 = 조각 + 3;        // 조각의 높이표 한 줄 (양쪽에 한 칸씩 여유)
export const 물체 = { 전나무: 0, 참나무: 1, 바위: 2, 덤불: 3, 고사리: 4 };
const R = 설정.섬반지름, 씨앗 = 설정.세계씨앗;

export function hash(ix, iz, s = 0) {
  let n = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(s + 씨앗 * 131, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = Math.imul(n ^ (n >>> 15), 1911520717);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const 부드럽게 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const 섞기 = (a, b, t) => a + (b - a) * t;

let gx = 0, gz = 0; // 방금 계산한 노이즈의 기울기
function 노이즈(x, z, s) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const du = 30 * fx * fx * (fx * (fx - 2) + 1), dv = 30 * fz * fz * (fz * (fz - 2) + 1);
  const a = hash(ix, iz, s), b = hash(ix + 1, iz, s), c = hash(ix, iz + 1, s), d = hash(ix + 1, iz + 1, s);
  const k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  gx = du * (k1 + k4 * v); gz = dv * (k2 + k4 * u);
  return a + k1 * u + k2 * v + k4 * u * v;
}
export function 뭉게(x, z, n, s) { // 여러 크기의 노이즈를 겹친 값 (0~1)
  let a = 0, b = 0.5, t = 0;
  for (let i = 0; i < n; i++) { a += b * 노이즈(x, z, s + i); t += b; b *= 0.5; const X = x * 1.6 - z * 1.2; z = x * 1.2 + z * 1.6; x = X; }
  return a / t;
}
function 깎인산(x, z, n, s) { // 기울기가 클수록 작은 굴곡을 줄여서 비바람에 깎인 산처럼 만든다
  let a = 0, b = 1, dx = 0, dz = 0;
  for (let i = 0; i < n; i++) {
    const v = 노이즈(x, z, s + i); dx += gx; dz += gz;
    a += b * v / (1 + dx * dx + dz * dz); b *= 0.5;
    const X = x * 1.6 - z * 1.2; z = x * 1.2 + z * 1.6; x = X;
  }
  return a;
}

export const 호수 = { x: R * 0.3, z: R * 0.12, r: Math.max(34, R * 0.13) };
export const 산 = { x: -R * 0.28, z: -R * 0.3, r: R * 0.62 };

export function 원래높이(x, z) {
  let 육지, 산기운;
  const wx = (뭉게(x / 90, z / 90, 3, 11) - 0.5), wz = (뭉게(x / 90, z / 90, 3, 21) - 0.5);
  if (R > 0) {
    const r = Math.hypot(x, z) / R + (뭉게(x / 130, z / 130, 4, 31) - 0.5) * 0.55;
    육지 = 부드럽게(1.08, 0.66, r);
    const d = Math.hypot(x - 산.x + wx * 90, z - 산.z + wz * 90) / 산.r;
    산기운 = 부드럽게(1, 0.05, d);
  } else {
    const c = 뭉게(x / 620 + 3.1, z / 620 - 1.7, 5, 31);
    육지 = 부드럽게(0.36, 0.52, c);
    산기운 = 부드럽게(0.52, 0.72, 뭉게(x / 480, z / 480, 3, 41)) * 육지;
  }
  let h = 섞기(-26, 5.5, 육지);
  const 언덕 = 뭉게(x / 75 + wx, z / 75 + wz, 4, 51);
  h += 육지 * 육지 * (언덕 * 언덕 * 22 - 3) + (뭉게(x / 9, z / 9, 2, 61) - 0.5) * 0.7 * 육지;
  if (산기운 > 0.001) {
    const e = 깎인산(x / 105 + wx * 0.5, z / 105 + wz * 0.5, 8, 71);
    h += 설정.산높이 * 산기운 * 산기운 * (0.35 * 산기운 + 0.72 * e);
  }
  if (R > 0) { // 호수와 바다로 흐르는 강
    const d = Math.hypot(x - 호수.x + wx * 40, z - 호수.z + wz * 40);
    h = 섞기(-6.5 + 2 * 언덕, h, 부드럽게(호수.r * 0.45, 호수.r * 1.45, d));
    if (x > 호수.x) {
      const c = 호수.z + Math.sin((x - 호수.x) / 38) * 16 + wz * 30, q = Math.abs(z - c);
      h = Math.min(h, 섞기(-2.2, h, 부드럽게(4, 34, q)));
    }
  }
  // 물가를 완만하게 만들어 모래사장이 생기게 한다
  if (h > -5 && h < 5) h = h * (0.3 + 0.7 * 부드럽게(0, 5, Math.abs(h)));
  return h;
}

export function 숲정도(x, z) { return 부드럽게(0.44, 0.6, 뭉게(x / 85, z / 85, 3, 81)); }

// 조각 하나를 통째로 만든다: 높이표, 땅의 종류, 그 위의 나무와 바위
export function 조각만들기(cx, cz) {
  const 높이 = new Float32Array(칸 * 칸), ox = cx * 조각, oz = cz * 조각;
  for (let j = 0; j < 칸; j++) for (let i = 0; i < 칸; i++) 높이[j * 칸 + i] = 원래높이(ox + i - 1, oz + j - 1);
  const 덮개 = new Uint8Array(칸 * 칸 * 2); // [풀, 숲]
  const H = (i, j) => 높이[Math.min(칸 - 1, Math.max(0, j)) * 칸 + Math.min(칸 - 1, Math.max(0, i))];
  for (let j = 0; j < 칸; j++) for (let i = 0; i < 칸; i++) {
    const h = H(i, j), x = ox + i - 1, z = oz + j - 1;
    const 경사 = Math.hypot(H(i + 1, j) - H(i - 1, j), H(i, j + 1) - H(i, j - 1)) / 2;
    const 숲 = 숲정도(x, z) * 부드럽게(85, 60, h);
    const 풀 = 부드럽게(1.3, 2.6, h + (노이즈(x / 5, z / 5, 91) - 0.5) * 1.4) * 부드럽게(0.95, 0.6, 경사) * 부드럽게(92, 62, h) * (1 - 숲 * 0.75);
    덮개[(j * 칸 + i) * 2] = 풀 * 255; 덮개[(j * 칸 + i) * 2 + 1] = 숲 * 255;
  }
  const 목록 = []; // [종류, x, y, z, 돌린각도, 크기, 모양번호]
  const 간격 = 4, n = 조각 / 간격, r = (i, j, s) => hash(cx * n + i, cz * n + j, s);
  const 집 = 시작위치();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const lx = (i + 0.1 + r(i, j, 201) * 0.8) * 간격, lz = (j + 0.1 + r(i, j, 202) * 0.8) * 간격;
    const a = Math.floor(lx), b = Math.floor(lz), fx = lx - a, fz = lz - b;
    const h = 섞기(섞기(H(a + 1, b + 1), H(a + 2, b + 1), fx), 섞기(H(a + 1, b + 2), H(a + 2, b + 2), fx), fz);
    const 경사 = Math.hypot(H(a + 2, b + 1) - H(a, b + 1), H(a + 1, b + 2) - H(a + 1, b)) / 2;
    const x = ox + lx, z = oz + lz, 숲 = 숲정도(x, z), p = r(i, j, 203), q = r(i, j, 204);
    const 집에서 = Math.hypot(x - 집.x, z - 집.z);
    const 나무확률 = (숲 * 0.5 + 0.012) * 설정.나무양 * 부드럽게(1.05, 0.7, 경사) * 부드럽게(2, 3.4, h) * 부드럽게(98, 66, h);
    const 바위확률 = (0.012 + 0.05 * 부드럽게(0.5, 1, 경사) + 0.03 * 부드럽게(60, 100, h)) * 설정.바위양;
    const 각도 = r(i, j, 205) * 6.283, v = r(i, j, 206);
    if (집에서 > 13 && p < 나무확률) {
      // 높은 곳일수록 전나무, 낮은 들판일수록 참나무
      const 전 = 부드럽게(4, 30, h + (뭉게(x / 60, z / 60, 2, 95) - 0.5) * 40);
      if (q < 전) 목록.push(물체.전나무, x, h, z, 각도, 0.65 + v * 0.75, Math.floor(v * 97));
      else 목록.push(물체.참나무, x, h, z, 각도, 0.7 + v * 0.6, Math.floor(v * 97));
    } else if (p > 1 - 바위확률 && h > -4 && 집에서 > 6) {
      목록.push(물체.바위, x, h, z, 각도, 0.35 + v * v * v * 2.6, Math.floor(q * 97));
    } else if (집에서 > 8 && h > 2.4 && h < 75 && 경사 < 0.8) {
      if (q < 0.05 + 숲 * 0.05) 목록.push(물체.덤불, x, h, z, 각도, 0.6 + v * 0.8, Math.floor(v * 97));
      else if (q < 0.06 + 숲 * 0.5) 목록.push(물체.고사리, x, h, z, 각도, 0.6 + v * 0.7, Math.floor(v * 97));
    }
  }
  return { cx, cz, 높이, 덮개, 물체들: new Float32Array(목록) };
}

// 처음 서 있을 자리: 호수가 보이는 평평한 풀밭을 찾는다
let _집 = null;
export function 시작위치() {
  if (_집) return _집;
  let 최고 = -1e9;
  for (let k = 0; k < 500; k++) {
    const a = k * 2.39996, r = R > 0 ? 호수.r * 1.15 + k * 0.16 : 10 + k * 3;
    const x = (R > 0 ? 호수.x : 0) + Math.cos(a) * r, z = (R > 0 ? 호수.z : 0) + Math.sin(a) * r, h = 원래높이(x, z);
    if (h < 2.6 || h > 9) continue;
    let 거칠기 = 0;
    for (let q = 0; q < 8; q++) 거칠기 += Math.abs(원래높이(x + Math.cos(q * 0.785) * 9, z + Math.sin(q * 0.785) * 9) - h);
    const 점수 = -거칠기 - 숲정도(x, z) * 14 - r * 0.02 + (R > 0 ? ((x - 호수.x) * (호수.x - 산.x) + (z - 호수.z) * (호수.z - 산.z)) / Math.hypot(호수.x - 산.x, 호수.z - 산.z) / r * 9 : 0);
    let 가림 = 0; // 호수까지 가는 길이 나무나 언덕에 가리지 않는 곳이 좋다
    if (R > 0) for (let t = 0.15; t < 0.8; t += 0.12) { const X = x + (호수.x - x) * t, Z = z + (호수.z - z) * t; 가림 += 숲정도(X, Z) * 5 + Math.max(0, 원래높이(X, Z) - h) * 2; }
    if (점수 - 가림 > 최고) { 최고 = 점수 - 가림; _집 = { x, z }; }
  }
  return (_집 ||= { x: 0, z: 0 });
}

// 빛돌 다섯 개의 자리. 첫 번째는 가까이, 나머지는 섬 곳곳에
export function 빛돌자리() {
  const 집 = 시작위치(), 반 = R > 0 ? R : 380, 답 = [];
  const 괜찮은곳 = (x, z, 넓이, 점수) => {
    let 최고 = -1e9, p = { x, z };
    for (let k = 0; k < 240; k++) {
      const a = k * 2.39996, r = Math.sqrt(k / 240) * 넓이, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, h = 원래높이(X, Z);
      const s = 점수(h, X, Z); if (s > 최고) { 최고 = s; p = { x: X, z: Z }; }
    }
    return p;
  };
  const 땅 = (h) => (h > 2 ? 0 : -100);
  답.push(괜찮은곳(집.x + 30, 집.z + 42, 26, (h, x, z) => 땅(h) - Math.abs(h - 6) - Math.abs(Math.hypot(x - 집.x, z - 집.z) - 45)));
  답.push(괜찮은곳(산.x, 산.z, 반 * 0.4, (h) => h));                                    // 산꼭대기
  답.push(괜찮은곳(반 * 0.1, -반 * 0.62, 반 * 0.25, (h) => 땅(h) - Math.abs(h - 5)));      // 북쪽 해안
  답.push(괜찮은곳(-반 * 0.5, 반 * 0.4, 반 * 0.25, (h, x, z) => 땅(h) + 숲정도(x, z) * 10)); // 서쪽 깊은 숲
  답.push(괜찮은곳(반 * 0.2, 반 * 0.62, 반 * 0.25, (h) => 땅(h) + Math.min(h, 14)));       // 남쪽 언덕
  return 답;
}
