// 소리도 파일 없이 코드로 만든다
import { 설정 } from "./settings.js";
let a, 모두, 바람, 물, 벌레, 잡음, 켬 = true, 새소리때 = 0;
export function 소리시작() {
  if (a) { a.resume(); return; }
  try { a = new AudioContext(); } catch { return; }
  모두 = a.createGain(); 모두.gain.value = 켬 ? 설정.소리크기 : 0; 모두.connect(a.destination);
  잡음 = a.createBuffer(1, a.sampleRate * 3, a.sampleRate); const d = 잡음.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const 흐름 = (종류, f, q) => { const s = a.createBufferSource(); s.buffer = 잡음; s.loop = true; const b = a.createBiquadFilter(); b.type = 종류; b.frequency.value = f; b.Q.value = q; const g = a.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(모두); s.start(); return { g: g.gain, f: b.frequency }; };
  바람 = 흐름("lowpass", 320, 0.6); 물 = 흐름("bandpass", 620, 0.5); 벌레 = 흐름("bandpass", 4600, 22);
}
export function 소리켜기끄기() { 켬 = !켬; if (모두) 모두.gain.value = 켬 ? 설정.소리크기 : 0; return 켬; }
export function 주변소리(t, { 높이, 속도, 물가, 밤, 숲 }) {
  if (!a) return; const n = a.currentTime;
  바람.g.setTargetAtTime(0.05 + Math.min(0.3, 높이 * 0.0014) + 속도 * 0.014 + 0.03 * Math.sin(t * 0.31) * Math.sin(t * 0.17), n, 0.4); 바람.f.setTargetAtTime(260 + 속도 * 34 + 90 * Math.sin(t * 0.23), n, 0.5);
  물.g.setTargetAtTime(물가 * (0.05 + 0.045 * Math.sin(t * 0.7)), n, 0.4); 벌레.g.setTargetAtTime(밤 * 0.05 * (Math.sin(t * 31) > 0 && Math.sin(t * 1.9) > -0.3 ? 1 : 0.1), n, 0.02);
  if (밤 < 0.3 && t > 새소리때) { 새소리때 = t + 1.5 + Math.random() * (9 - 숲 * 6); const f = 2300 + Math.random() * 2200, m = 2 + Math.random() * 4 | 0; for (let i = 0; i < m; i++) 음(f * (1 + Math.random() * 0.2), 0.07, 0.012 + 숲 * 0.014, i * 0.12, f * (0.8 + Math.random() * 0.5)); }
}
function 음(f, 길이, 크기, 늦게 = 0, 끝 = f, 모양 = "sine") { if (!a) return; const t = a.currentTime + 늦게, o = a.createOscillator(), g = a.createGain(); o.type = 모양; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(끝, t + 길이); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(크기, t + Math.min(0.02, 길이 / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + 길이); o.connect(g).connect(모두); o.start(t); o.stop(t + 길이 + 0.02); }
function 탁(f, 길이, 크기, 늦게 = 0) { if (!a) return; const t = a.currentTime + 늦게, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = 잡음; b.type = "bandpass"; b.frequency.value = f; b.Q.value = 0.9; g.gain.setValueAtTime(크기, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 길이); s.connect(b).connect(g).connect(모두); s.start(t, Math.random() * 2); s.stop(t + 길이); }
export const 효과음 = {
  발: (물속) => 물속 ? 탁(700, 0.22, 0.12) : 탁(380 + Math.random() * 300, 0.09, 0.09), 나무: () => { 탁(900, 0.08, 0.5); 음(190, 0.12, 0.25, 0, 90, "triangle"); }, 돌: () => { 탁(3200, 0.06, 0.4); 음(1500, 0.09, 0.06, 0, 900, "square"); },
  흙: () => { 탁(420, 0.16, 0.5); 탁(900, 0.1, 0.16, 0.07); }, 쿵: () => { 탁(140, 0.6, 1.2); 탁(1800, 0.7, 0.14); 음(70, 0.5, 0.5, 0, 35); }, 짓기: () => { 탁(700, 0.06, 0.5); 탁(900, 0.06, 0.45, 0.12); }, 안됨: () => 음(160, 0.14, 0.08, 0, 120, "square"),
  빛돌: () => [523, 659, 784, 1047, 1319].forEach((f, i) => 음(f, 1.4, 0.1, i * 0.12)), 풍덩: () => 탁(500, 0.5, 0.5), 펼침: () => 탁(600, 0.35, 0.3),
};
