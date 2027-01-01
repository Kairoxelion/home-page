// 소리: 녹음 파일 없이 코드로 만들어 낸다
import { 설정 } from "./settings.js";
import { 사건 } from "./events.js";
let 기, 큰, 잡음, 윙, 윙소리, 바람, 바람소리, 바람걸름, 켜짐 = true, 층번호 = 0, 다음 = 3;

export function 소리시작() {
  if (기) { 기.resume(); return; } 기 = new AudioContext(); 큰 = 기.createGain(); 큰.gain.value = 켜짐 ? 설정.소리크기 : 0; 큰.connect(기.destination);
  잡음 = 기.createBuffer(1, 기.sampleRate * 2, 기.sampleRate); const d = 잡음.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  윙 = [55, 82.6].map((f) => { const o = 기.createOscillator(); o.type = "triangle"; o.frequency.value = f; o.start(); return o; }); 윙소리 = 기.createGain(); 윙소리.gain.value = 0; 윙.forEach((o) => o.connect(윙소리)); 윙소리.connect(큰);
  바람 = 기.createBufferSource(); 바람.buffer = 잡음; 바람.loop = true; 바람걸름 = 기.createBiquadFilter(); 바람걸름.type = "lowpass"; 바람걸름.frequency.value = 300; 바람소리 = 기.createGain(); 바람소리.gain.value = 0.05; 바람.connect(바람걸름).connect(바람소리).connect(큰); 바람.start();
}
export function 소리켜기끄기() { 켜짐 = !켜짐; if (큰) 큰.gain.value = 켜짐 ? 설정.소리크기 : 0; return 켜짐; }
export function 소리멈춤() { 기?.suspend(); }
function 톤(f, 길이, 크기, { 끝 = f, 모양 = "sine", 뒤 = 0 } = {}) { if (!기) return; const t = 기.currentTime + 뒤, o = 기.createOscillator(), g = 기.createGain(); o.type = 모양; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(끝, t + 길이); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(크기, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 길이); o.connect(g).connect(큰); o.start(t); o.stop(t + 길이 + 0.05); }
function 쉭(f, 길이, 크기, { 끝 = f, 모양 = "lowpass", Q = 0.8 } = {}) { if (!기) return; const t = 기.currentTime, o = 기.createBufferSource(), b = 기.createBiquadFilter(), g = 기.createGain(); o.buffer = 잡음; b.type = 모양; b.Q.value = Q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(끝, t + 길이); g.gain.setValueAtTime(크기, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 길이); o.connect(b).connect(g).connect(큰); o.start(t, Math.random()); o.stop(t + 길이); }

사건.듣기("발소리", ({ 종류, 달림 }) => { const k = 달림 ? 1.3 : 1; ({ 흙: () => 쉭(520 + Math.random() * 160, 0.09, 0.2 * k), 단단: () => { 쉭(1100, 0.05, 0.14 * k); 톤(150, 0.06, 0.1 * k, { 끝: 90 }); }, 물: () => 쉭(900 + Math.random() * 500, 0.18, 0.22 * k, { 끝: 400, 모양: "bandpass" }), 얼음: () => 쉭(2600, 0.06, 0.1 * k, { 모양: "bandpass" }) }[종류] || (() => {}))(); });
사건.듣기("점프", () => { 톤(260, 0.14, 0.09, { 끝: 430 }); 쉭(700, 0.1, 0.1); });
사건.듣기("착지", ({ 세기 }) => { 쉭(420, 0.16, 0.2 + 세기 * 0.35); 톤(110, 0.12, 0.12 + 세기 * 0.2, { 끝: 55 }); });
사건.듣기("튕김", ({ 종류 }) => { if (종류 === "용암") { 쉭(3000, 0.5, 0.3, { 끝: 700, 모양: "bandpass" }); 톤(300, 0.25, 0.15, { 끝: 700 }); } else 톤(180, 0.32, 0.28, { 끝: 620 }); });
사건.듣기("문소리", () => { 쉭(380, 설정.문시간, 0.2, { 끝: 900, 모양: "bandpass" }); 톤(70, 설정.문시간 * 0.9, 0.1, { 끝: 95, 모양: "triangle" }); });
사건.듣기("문닫힘", () => { 톤(95, 0.18, 0.3, { 끝: 50 }); 쉭(600, 0.08, 0.2); });
사건.듣기("도착", ({ 층 }) => { 층번호 = 층; 톤(784, 0.7, 0.16); 톤(1046, 0.9, 0.14, { 뒤: 0.16 }); });
사건.듣기("단추", () => 톤(620, 0.07, 0.12, { 끝: 760 }));
export function 소리업데이트(dt, 엘속도, 이동중) {
  if (!기) return; const t = 기.currentTime, s = Math.min(1, Math.abs(엘속도) / 25); 윙소리.gain.setTargetAtTime(이동중 ? 0.05 + s * 0.1 : 0, t, 0.08); 윙.forEach((o, i) => o.frequency.setTargetAtTime([52, 78.5][i] * (1 + s * 0.9), t, 0.05));
  바람소리.gain.setTargetAtTime(이동중 ? 0.06 + s * 0.12 : 층번호 === 0 ? 0.03 : 0.055, t, 0.3); 바람걸름.frequency.setTargetAtTime(이동중 ? 700 : 층번호 === 0 ? 480 : [0, 260, 220, 420, 130, 320][층번호] + Math.sin(t * 0.4) * 60, t, 0.3);
  if ((다음 -= dt) < 0 && !이동중) { 다음 = 2 + Math.random() * 6; const r = Math.random(); if (층번호 === 0) { const f = 2100 + r * 1100; for (let i = 0; i < 2 + r * 3; i++) 톤(f * (1 + (i % 2) * 0.12), 0.09, 0.025, { 끝: f * 1.25, 뒤: i * 0.13 }); } else if (층번호 === 4) 쉭(160, 0.9, 0.16, { 끝: 90 }); else if (층번호 === 3 || 층번호 === 5) { 톤(900 + r * 900, 1.4, 0.03); 톤(1350 + r * 1350, 1.1, 0.016, { 뒤: 0.1 }); } else { 톤(950 + r * 500, 0.11, 0.06, { 끝: 1700 }); 톤(950 + r * 500, 0.11, 0.02, { 끝: 1700, 뒤: 0.22 }); } }
}
