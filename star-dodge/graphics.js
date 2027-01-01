// =====================================================
//  3D 그림 담당: 우주선, 운석, 배경, 카메라
//  게임 규칙은 game.js에 있어요.
//  Three.js라는 무료 3D 도구(THREE)를 사용합니다.
//
//  좌표: x = 좌우, y = 위아래, z = 앞뒤
//  우주선은 z = 0에 있고, 먼 앞쪽은 z가 음수(-)입니다.
// =====================================================

const 시야거리 = 260; // 운석이 나타나는 먼 거리

THREE.ColorManagement.legacyMode = false;
const 화면 = new THREE.WebGLRenderer({
  canvas: document.getElementById("canvas"),
  antialias: true,
  powerPreference: "high-performance",
});
화면.outputEncoding = THREE.sRGBEncoding;
화면.toneMapping = THREE.ACESFilmicToneMapping;

const 세상 = new THREE.Scene();
세상.background = new THREE.Color();
세상.fog = new THREE.Fog(0x000000, 90, 시야거리);
const 카메라 = new THREE.PerspectiveCamera(62, 1, 0.3, 2000);
카메라.position.set(0, 2.8, 11.5);

// ---------- 도우미 ----------
const 색깔 = (값) => new THREE.Color(값);

// 씨앗이 같으면 항상 같은 숫자가 나오는 뽑기 (모델 모양이 매번 같게)
function 뽑기기계(씨앗) {
  return () => {
    씨앗 = (씨앗 * 16807) % 2147483647;
    return 씨앗 / 2147483647;
  };
}

// 구름이나 바위처럼 자연스러운 무늬를 만드는 잡음 (0~1)
function 잡음(x, y, z) {
  const 섞기 = (a, b, c) => {
    let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const 부드럽게 = (t) => t * t * (3 - 2 * t);
  const u = 부드럽게(x - X), v = 부드럽게(y - Y), w = 부드럽게(z - Z);
  const 사이 = (a, b, t) => a + (b - a) * t;
  const 층 = (k) => 사이(
    사이(섞기(X, Y, k), 섞기(X + 1, Y, k), u),
    사이(섞기(X, Y + 1, k), 섞기(X + 1, Y + 1, k), u), v);
  return 사이(층(Z), 층(Z + 1), w);
}
function 겹친잡음(x, y, z, 겹) {
  let 합 = 0, 크기 = 0.5;
  for (let i = 0; i < 겹; i++) {
    합 += 잡음(x, y, z) * 크기;
    x = x * 2.03 + 7; y = y * 2.03 + 3; z = z * 2.03 + 5;
    크기 /= 2;
  }
  return 합 / (1 - 크기 * 2);
}

// 그림(텍스처)을 코드로 그린다
function 그림만들기(w, h, 그리는법) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  그리는법(c.getContext("2d"), w, h);
  const 그림 = new THREE.CanvasTexture(c);
  그림.encoding = THREE.sRGBEncoding;
  return 그림;
}
const 빛그림 = 그림만들기(64, 64, (g) => {
  const 번짐 = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  번짐.addColorStop(0, "rgba(255,255,255,1)");
  번짐.addColorStop(0.25, "rgba(255,255,255,0.55)");
  번짐.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = 번짐;
  g.fillRect(0, 0, 64, 64);
});

// 여러 모양을 하나로 합친다. 한 번에 그릴 수 있어 훨씬 빠르다
function 합치기(조각목록) {
  const 자리 = [], 방향 = [], 색 = [];
  for (const [모양, 바꾸기, 색값] of 조각목록) {
    const g = (모양.index ? 모양.toNonIndexed() : 모양.clone());
    g.applyMatrix4(바꾸기);
    const c = 색깔(색값);
    자리.push(...g.attributes.position.array);
    방향.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) 색.push(c.r, c.g, c.b);
  }
  const 결과 = new THREE.BufferGeometry();
  결과.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
  결과.setAttribute("normal", new THREE.Float32BufferAttribute(방향, 3));
  결과.setAttribute("color", new THREE.Float32BufferAttribute(색, 3));
  return 결과;
}
function 놓는법(x, y, z, 회전x = 0, 회전y = 0, 회전z = 0, 크기x = 1, 크기y = 크기x, 크기z = 크기x) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(회전x, 회전y, 회전z)),
    new THREE.Vector3(크기x, 크기y, 크기z));
}

// ---------- 빛 ----------
const 하늘빛 = new THREE.HemisphereLight(0xffffff, 0x223355, 0.55);
const 햇빛 = new THREE.DirectionalLight(0xffffff, 2.2);
햇빛.position.set(6, 9, 8);
const 뒷빛 = new THREE.DirectionalLight(0x88aaff, 1.2);
뒷빛.position.set(-8, 3, -10);
세상.add(하늘빛, 햇빛, 뒷빛);

// 금속에 비칠 간단한 주변 풍경
{
  const 방 = new THREE.Scene();
  const 벽 = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 8), new THREE.MeshBasicMaterial({ color: 0x1b2444, side: THREE.BackSide }));
  방.add(벽);
  for (const [x, y, z, 크기, 색] of [[6, 12, 6, 7, 0xffffff], [-14, 2, -3, 5, 0x7aa8ff], [10, -8, -8, 5, 0xb07aff]]) {
    const 등 = new THREE.Mesh(new THREE.SphereGeometry(크기, 12, 8), new THREE.MeshBasicMaterial({ color: 색 }));
    등.position.set(x, y, z);
    방.add(등);
  }
  const 기계 = new THREE.PMREMGenerator(화면);
  세상.environment = 기계.fromScene(방, 0.03).texture;
  기계.dispose();
}

// ---------- 운석 모델 ----------
// 공을 잡음으로 울퉁불퉁하게 만들고 분화구를 판다
function 바위모양(씨앗, { 촘촘함 = 9, 울퉁 = 0.75, 분화구 = 7, 금 = 0 } = {}) {
  const 뽑기 = 뽑기기계(씨앗);
  const 구멍들 = Array.from({ length: 분화구 }, () => ({
    방향: new THREE.Vector3(뽑기() - 0.5, 뽑기() - 0.5, 뽑기() - 0.5).normalize(),
    크기: 0.2 + 뽑기() * 0.35,
  }));
  const 밀기 = 씨앗 * 3.7;
  const 높이재기 = (d) => {
    let r = 0.72 + 겹친잡음(d.x * 1.3 + 밀기, d.y * 1.3, d.z * 1.3, 4) * 울퉁 * 0.75;
    for (const 구멍 of 구멍들) {
      const t = d.distanceTo(구멍.방향) / 구멍.크기;
      if (t < 1.25) r += t < 1 ? -0.34 * 구멍.크기 * (1 - t * t) : 0.05 * Math.sin((t - 1) * 4 * Math.PI);
    }
    // 금: 이 부분이 깊이 파여 안쪽의 빛나는 속이 보인다
    if (금) {
      const 선 = Math.abs(겹친잡음(d.x * 1.7 + 밀기 + 40, d.y * 1.7, d.z * 1.7, 2) - 0.5);
      if (선 < 금) r -= 0.4 * (1 - 선 / 금);
    }
    return Math.max(0.45, r);
  };
  const g = new THREE.IcosahedronGeometry(1, 촘촘함);
  g.deleteAttribute("uv");
  const p = g.attributes.position, n = g.attributes.normal;
  const 색 = new Float32Array(p.count * 3);
  const d = new THREE.Vector3(), 옆1 = new THREE.Vector3(), 옆2 = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const r = 높이재기(d);
    // 아주 조금 옆의 높이를 재서 표면이 어디를 보는지 구한다
    옆1.set(d.y, d.z, d.x).cross(d).normalize();
    옆2.copy(d).cross(옆1);
    a.copy(d).addScaledVector(옆1, 0.03).normalize(); a.multiplyScalar(높이재기(a));
    b.copy(d).addScaledVector(옆2, 0.03).normalize(); b.multiplyScalar(높이재기(b));
    c.copy(d).multiplyScalar(r);
    a.sub(c).cross(b.sub(c)).normalize();
    if (a.dot(d) < 0) a.negate();
    p.setXYZ(i, c.x, c.y, c.z);
    n.setXYZ(i, a.x, a.y, a.z);
    const 밝기 = 0.45 + 겹친잡음(d.x * 5 + 밀기, d.y * 5, d.z * 5, 3) * 0.6 + (r - 1) * 0.5;
    색.fill(밝기, i * 3, i * 3 + 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(색, 3));
  return g;
}

// 부서진 우주선 잔해 (떨어지는 것과 배경에 떠 있는 것이 같이 쓴다)
function 잔해모양() {
  const 판 = new THREE.BoxGeometry(1, 1, 1);
  const 목록 = [
    [new THREE.CylinderGeometry(0.42, 0.5, 1.5, 14, 3, true, 0, 4.4), 놓는법(0, 0, 0, 1.57), "#8fa0a3"],
    [new THREE.CylinderGeometry(0.36, 0.44, 1.4, 14, 1, true, 0, 4.2), 놓는법(0, 0, 0, 1.57), "#33413f"],
    [판, 놓는법(0.72, 0.05, 0.15, 0, 0.35, 0.15, 0.95, 0.07, 0.6), "#a9b6b4"],
    [판, 놓는법(-0.55, -0.1, 0.3, 0.2, -0.6, -0.5, 0.5, 0.07, 0.45), "#7d8b8a"],
    [판, 놓는법(0.1, 0.55, 0.45, 0.4, 0, 0.1, 0.06, 0.55, 0.4), "#a85a3c"],
    [new THREE.CylinderGeometry(0.16, 0.2, 0.55, 10), 놓는법(0.2, -0.32, 0.75, 1.4, 0.2), "#4b5856"],
    [new THREE.ConeGeometry(0.3, 0.5, 10, 1, true), 놓는법(-0.1, 0.05, -0.95, -1.9), "#6d7c7b"],
  ];
  for (let i = 0; i < 4; i++) 목록.push([new THREE.TorusGeometry(0.46, 0.035, 5, 14, 4.6), 놓는법(0, 0, -0.55 + i * 0.36, 0, 0, i), "#5a6866"]);
  return 합치기(목록);
}

function 별모양() {
  const 선 = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1;
    const 각 = (i / 10) * Math.PI * 2 + Math.PI / 2;
    선[i ? "lineTo" : "moveTo"](Math.cos(각) * r, Math.sin(각) * r);
  }
  const g = new THREE.ExtrudeGeometry(선, { depth: 0.16, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.14, bevelSegments: 2 });
  return g.center();
}

// 같은 모델을 수십 개씩 한 번에 그리는 "무리" (인스턴싱). 프레임이 떨어지지 않는 비결!
const 모든무리 = [];
function 무리만들기(모양, 재질, 최대) {
  const m = new THREE.InstancedMesh(모양, 재질, 최대);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.setColorAt(0, 색깔("#fff"));
  m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  m.count = 0;
  m.최대 = 최대;
  세상.add(m);
  모든무리.push(m);
  return m;
}
const 바위재질 = (더) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.05, envMapIntensity: 0.4, ...더 });
const 빛재질 = (더) => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...더 });
const 금간바위 = [바위모양(41, { 촘촘함: 15, 금: 0.035, 분화구: 3 }), 바위모양(57, { 촘촘함: 15, 금: 0.05, 분화구: 2 })];

const 무리 = {
  바위0: 무리만들기(바위모양(3), 바위재질(), 50),
  바위1: 무리만들기(바위모양(11, { 울퉁: 1.1 }), 바위재질(), 50),
  바위2: 무리만들기(바위모양(23, { 분화구: 12 }), 바위재질(), 50),
  광물: 무리만들기(바위모양(7, { 촘촘함: 2, 울퉁: 1.2, 분화구: 0 }),
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.12, metalness: 0.75, envMapIntensity: 2.6, emissive: 0x0d4a66, emissiveIntensity: 0.9 }), 30),
  분열: 무리만들기(금간바위[0], 바위재질(), 20),
  화염: 무리만들기(금간바위[1], 바위재질({ emissive: 0x3a0a00 }), 20),
  빛나는속: 무리만들기(new THREE.IcosahedronGeometry(0.84, 4), new THREE.MeshBasicMaterial({ fog: true }), 40),
  잔해: 무리만들기(잔해모양(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide }), 40),
  별: 무리만들기(별모양(), new THREE.MeshStandardMaterial({ color: 0xffc933, roughness: 0.25, metalness: 0.7, emissive: 0xb87400, emissiveIntensity: 0.7, envMapIntensity: 2 }), 20),
  방패: 무리만들기(new THREE.IcosahedronGeometry(1, 1), 빛재질({ wireframe: true }), 4),
  // 아래부터는 빛으로 된 것들 (뒤에 있는 것과 밝게 섞인다)
  예고길: 무리만들기(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), 빛재질({ side: THREE.DoubleSide }), 10),
  고리: 무리만들기(new THREE.RingGeometry(0.86, 1, 40), 빛재질({ side: THREE.DoubleSide }), 20),
  잔상: 무리만들기(금간바위[0], new THREE.MeshLambertMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 120),
  꼬리: 무리만들기(new THREE.ConeGeometry(1, 1, 12, 1, true).translate(0, 0.5, 0), 빛재질(), 20),
  빛: 무리만들기(new THREE.PlaneGeometry(2, 2), 빛재질({ map: 빛그림 }), 700),
};
for (const 이름 of ["예고길", "고리", "잔상", "꼬리", "빛"]) 무리[이름].renderOrder = 5;

const 임시행렬 = new THREE.Matrix4(), 임시자리 = new THREE.Vector3(), 임시크기 = new THREE.Vector3();
const 임시회전 = new THREE.Quaternion(), 임시축 = new THREE.Vector3(), 임시색 = new THREE.Color();
const 안돌림 = new THREE.Quaternion();
const 위쪽 = new THREE.Vector3(0, 1, 0);

function 놓기(어디, x, y, z, 회전, sx, sy, sz, 색, 밝기 = 1) {
  if (어디.count >= 어디.최대) return;
  임시행렬.compose(임시자리.set(x, y, z), 회전, 임시크기.set(sx, sy, sz));
  어디.setMatrixAt(어디.count, 임시행렬);
  어디.setColorAt(어디.count, 임시색.copy(색).multiplyScalar(밝기));
  어디.count++;
}
const 빛놓기 = (x, y, z, 크기, 색, 밝기 = 1) => 놓기(무리.빛, x, y, z, 카메라.quaternion, 크기, 크기, 크기, 색, 밝기);

// ---------- 우주선 모델 ----------
const 우주선모델 = new THREE.Group();
const 분사구 = [[-0.52, 0, 1.55], [0.52, 0, 1.55]];
let 우주선방패;
{
  const 윤곽 = [[0.01, 2.1], [0.1, 1.9], [0.2, 1.45], [0.34, 0.7], [0.42, 0], [0.42, -0.7], [0.34, -1.2], [0.22, -1.35], [0.01, -1.35]]
    .reverse().map(([r, y]) => new THREE.Vector2(r, y));
  const 몸통 = new THREE.LatheGeometry(윤곽, 24);
  const 날개선 = new THREE.Shape();
  for (const [i, [x, y]] of [[0.25, 0.75], [1.75, -0.75], [1.85, -1.25], [1.45, -1.15], [0.25, -1.05]].entries()) 날개선[i ? "lineTo" : "moveTo"](x, y);
  const 날개 = new THREE.ExtrudeGeometry(날개선, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  const 상자 = new THREE.BoxGeometry(1, 1, 1);
  const 흰색 = "#dfe6f2", 어두움 = "#3a4460", 포인트 = 설정.우주선색;
  const 눕히기 = -Math.PI / 2; // 세워진 모양을 앞(-z)을 보게 눕힌다
  const 목록 = [[몸통, 놓는법(0, 0, 0, 눕히기, 0, 0, 1, 1, 0.8), 흰색]];
  for (const 쪽 of [-1, 1]) {
    목록.push(
      [상자, 놓는법(쪽 * 1.05, -0.02, 0.72, 0, 쪽 * -0.78, 쪽 * -0.06, 0.12, 0.17, 1.5), 포인트],
      [상자, 놓는법(쪽 * 1.82, 0.12, 0.95, 0, 0, 쪽 * -0.25, 0.06, 0.55, 0.75), 포인트],
      [상자, 놓는법(쪽 * 1.82, -0.02, 0.2, 0, 0, 0, 0.07, 0.07, 1.3), 어두움],
      [new THREE.CylinderGeometry(0.25, 0.3, 1.5, 16), 놓는법(쪽 * 0.52, 0, 0.75, 눕히기), 흰색],
      [new THREE.CylinderGeometry(0.31, 0.31, 0.16, 16), 놓는법(쪽 * 0.52, 0, 0.35, 눕히기), 포인트],
      [new THREE.CylinderGeometry(0.3, 0.22, 0.25, 16, 1, true), 놓는법(쪽 * 0.52, 0, 1.55, 눕히기), 어두움],
      [new THREE.CircleGeometry(0.24, 16), 놓는법(쪽 * 0.52, 0, -0.01, 0, Math.PI), 어두움],
      [상자, 놓는법(쪽 * 0.3, 0.42, 1.0, -0.35, 0, 쪽 * -0.3, 0.05, 0.6, 0.45), 포인트],
      // 거울처럼 뒤집는 대신 반대쪽 날개는 반 바퀴 돌려 붙인다
      [날개, 쪽 === 1 ? 놓는법(0, 0, 0, 눕히기) : 놓는법(0, 0, 0, 눕히기, 0, 0).multiply(놓는법(0, 0, 0.06, 0, Math.PI, 0)), "#aeb9cf"],
    );
  }
  const 몸 = new THREE.Mesh(합치기(목록), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.45, envMapIntensity: 1.1 }));
  const 조종석 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 12),
    new THREE.MeshStandardMaterial({ color: 0x0a2450, roughness: 0.05, metalness: 0.9, envMapIntensity: 2.5 }));
  조종석.scale.set(0.85, 0.75, 2);
  조종석.position.set(0, 0.24, -0.45);
  우주선방패 = new THREE.Mesh(new THREE.SphereGeometry(2.3, 32, 20), 테두리빛("#5cc8ff", 2.2, 0.9));
  우주선모델.add(몸, 조종석, 우주선방패);
  세상.add(우주선모델);
}

// 공의 가장자리만 빛나게 하는 재질 (방패, 행성의 대기)
function 테두리빛(색, 세기, 밝기, 안쪽 = false) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: 색깔(색) }, uPower: { value: 세기 }, uGain: { value: 밝기 } },
    vertexShader: `varying float vRim; uniform float uPower;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        float d = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz)));
        vRim = ${안쪽 ? "pow(d, uPower)" : "pow(1.0 - d, uPower)"};
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying float vRim; uniform vec3 uColor; uniform float uGain;
      void main() { gl_FragColor = vec4(uColor * vRim * uGain, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: 안쪽 ? THREE.BackSide : THREE.FrontSide,
  });
}

// ---------- 포탈 ----------
const 포탈모델 = new THREE.Group();
{
  const 색들 = ["#e2b8ff", "#9a4dff", "#5fd0ff"];
  색들.forEach((색, i) => {
    const 테 = new THREE.Mesh(new THREE.TorusGeometry(4.2 - i * 0.55, 0.22 - i * 0.05, 8, 48, 5.2),
      new THREE.MeshBasicMaterial({ color: 색깔(색).multiplyScalar(1.6), fog: false, transparent: true }));
    포탈모델.add(테);
  });
  const 소용돌이 = 그림만들기(256, 256, (g) => {
    const 판 = g.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) {
      const x = (i % 256) / 128 - 1, y = Math.floor(i / 256) / 128 - 1;
      const r = Math.hypot(x, y), 팔 = Math.sin(Math.atan2(y, x) * 3 + r * 11) * 0.5 + 0.5;
      const 밝기 = Math.max(0, 1 - r) * (0.25 + 팔);
      판.data.set([150 * 밝기 + 90, 70 + 130 * 밝기, 255, 255 * Math.min(1, 밝기 * 1.4)], i * 4);
    }
    g.putImageData(판, 0, 0);
  });
  포탈모델.add(new THREE.Mesh(new THREE.CircleGeometry(4.2, 40), 빛재질({ map: 소용돌이 })));
  포탈모델.visible = false;
  포탈모델.traverse((o) => { o.renderOrder = 6; });
  세상.add(포탈모델);
}

// ---------- 우주 배경 ----------
// 먼 것부터: 별 → 행성 → 성운 → 우주먼지
// 우주선이 움직이면 먼 것은 조금, 가까운 것은 많이 움직인다 (패럴랙스)

// 1) 별
const 별층 = new THREE.Group();
{
  const 뽑기 = 뽑기기계(99);
  for (const [개수, 크기] of [[1500, 1.6], [260, 3.2]]) {
    const 자리 = [], 색 = [];
    for (let i = 0; i < 개수; i++) {
      // 카메라 앞쪽 반구에 골고루 뿌린다
      const 각 = 뽑기() * Math.PI * 2, 기울기 = 0.05 + 뽑기() * 0.95, 옆 = Math.sqrt(1 - 기울기 * 기울기);
      자리.push(Math.cos(각) * 옆 * 1200, Math.sin(각) * 옆 * 1200, -기울기 * 1200);
      const 밝기 = 0.35 + 뽑기() * 0.65, 따뜻함 = 뽑기();
      색.push(밝기 * (0.75 + 따뜻함 * 0.25), 밝기 * 0.88, 밝기 * (1 - 따뜻함 * 0.3));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(색, 3));
    별층.add(new THREE.Points(g, new THREE.PointsMaterial({
      size: 크기 * 1.6, sizeAttenuation: false, map: 빛그림, vertexColors: true,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })));
  }
  별층.children.forEach((p) => { p.renderOrder = -10; p.frustumCulled = false; });
  세상.add(별층);
}

// 2) 행성: 잡음으로 무늬를 그린 공
function 행성그림(색들, 씨앗, 줄무늬 = 0) {
  const 물감 = 색들.map((c) => { const k = parseInt(c.slice(1), 16); return [k >> 16, (k >> 8) & 255, k & 255]; });
  return 그림만들기(384, 192, (g, w, h) => {
    const 판 = g.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const 위도 = (j / h) * Math.PI, 경도 = (i / w) * Math.PI * 2;
      const x = Math.sin(위도) * Math.cos(경도), y = Math.cos(위도), z = Math.sin(위도) * Math.sin(경도);
      let t = 겹친잡음(x * 2.2 + 씨앗, y * (2.2 + 줄무늬 * 2), z * 2.2, 5);
      if (줄무늬) t = 0.5 + 0.5 * Math.sin(y * 줄무늬 * 3 + t * 5);
      t = Math.min(0.999, Math.max(0, (t - 0.5) * 1.7 + 0.5)) * (물감.length - 1);
      const k = Math.floor(t), a = 물감[k], b = 물감[k + 1], f = t - k;
      판.data.set([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, 255], (j * w + i) * 4);
    }
    g.putImageData(판, 0, 0);
  });
}
function 행성만들기({ 색들, 대기, 반지름, 자리, 씨앗, 줄무늬, 고리색, 스스로빛 }) {
  const 묶음 = new THREE.Group();
  const 그림 = 행성그림(색들, 씨앗, 줄무늬);
  const 공 = new THREE.Mesh(new THREE.SphereGeometry(반지름, 48, 32), 스스로빛
    ? new THREE.MeshBasicMaterial({ map: 그림, fog: false, color: 색깔("#fff").multiplyScalar(1.5) })
    : new THREE.MeshStandardMaterial({ map: 그림, roughness: 1, fog: false, envMapIntensity: 0.1 }));
  공.rotation.z = 0.35;
  묶음.add(공, new THREE.Mesh(new THREE.SphereGeometry(반지름 * 1.13, 48, 32), 테두리빛(대기, 3.5, 스스로빛 ? 5 : 2.4, true)));
  if (스스로빛) {
    const 후광 = new THREE.Sprite(new THREE.SpriteMaterial({ map: 빛그림, color: 대기, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    후광.scale.setScalar(반지름 * 5.5);
    묶음.add(후광);
  }
  if (고리색) {
    const 고리그림 = 그림만들기(256, 1, (g) => {
      for (let i = 0; i < 256; i++) {
        g.fillStyle = `rgba(${고리색}, ${0.75 * 잡음(i / 9, 3, 1) * Math.sin((i / 255) * Math.PI)})`;
        g.fillRect(i, 0, 1, 1);
      }
    });
    const 판 = new THREE.RingGeometry(반지름 * 1.35, 반지름 * 2.2, 96, 1);
    const p = 판.attributes.position, uv = 판.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) / 반지름 - 1.35) / 0.85, 0.5);
    const 고리 = new THREE.Mesh(판, new THREE.MeshBasicMaterial({ map: 고리그림, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    고리.rotation.set(1.25, 0.35, 0);
    묶음.add(고리);
  }
  묶음.제자리 = new THREE.Vector3(...자리);
  묶음.공 = 공;
  묶음.visible = false;
  묶음.traverse((o) => { o.renderOrder = -8; });
  세상.add(묶음);
  return 묶음;
}

// 3) 성운: 구름 그림을 붙인 커다란 판들이 천천히 다가온다
const 구름그림 = [1, 2].map((씨앗) => 그림만들기(192, 192, (g) => {
  const 판 = g.createImageData(192, 192);
  for (let i = 0; i < 192 * 192; i++) {
    const x = (i % 192) / 96 - 1, y = Math.floor(i / 192) / 96 - 1;
    const 둘레 = Math.max(0, 1 - Math.hypot(x, y));
    const t = 겹친잡음(x * 2.4 + 씨앗 * 20, y * 2.4 + 9, 씨앗, 5);
    const 진하기 = Math.max(0, t * 1.9 - 0.55) * Math.min(1, 둘레 * 2.2);
    판.data.set([255, 255, 255, Math.min(255, 255 * 진하기)], i * 4);
  }
  g.putImageData(판, 0, 0);
}));
const 성운들 = Array.from({ length: 9 }, (_, i) => {
  const 판 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), 빛재질({ map: 구름그림[i % 2] }));
  const 각 = i * 2.4;
  판.제자리 = new THREE.Vector3(Math.cos(각) * (150 + i * 45), Math.sin(각) * (70 + i * 22), -480 - i * 45);
  판.rotation.z = i * 1.3;
  판.scale.setScalar(520 + (i % 3) * 140);
  판.renderOrder = -6;
  세상.add(판);
  return 판;
});

// 4) 우주먼지: 빠르게 스쳐 지나가는 선. 위치 계산은 그래픽카드가 한다
const 먼지길이 = 220;
const 먼지재질 = new THREE.ShaderMaterial({
  uniforms: { uMove: { value: 0 }, uLen: { value: 1 }, uColor: { value: 색깔("#9fb8ff") } },
  vertexShader: `attribute float aEnd; uniform float uMove, uLen; varying float vFade;
    void main() {
      vec3 p = position;
      p.z = mod(p.z + uMove, ${먼지길이}.0) - ${먼지길이 - 12}.0;
      vFade = smoothstep(-${먼지길이 - 20}.0, -60.0, p.z) * (1.0 - aEnd);
      p.z -= aEnd * uLen;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `uniform vec3 uColor; varying float vFade;
    void main() { gl_FragColor = vec4(uColor * vFade * 0.75, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
{
  const 뽑기 = 뽑기기계(5), 자리 = [], 끝 = [];
  for (let i = 0; i < 420; i++) {
    const 각 = 뽑기() * Math.PI * 2, 거리 = 3 + 뽑기() * 42;
    const x = Math.cos(각) * 거리, y = Math.sin(각) * 거리, z = 뽑기() * 먼지길이;
    자리.push(x, y, z, x, y, z);
    끝.push(0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
  g.setAttribute("aEnd", new THREE.Float32BufferAttribute(끝, 1));
  const 먼지 = new THREE.LineSegments(g, 먼지재질);
  먼지.frustumCulled = false;
  먼지.renderOrder = 4;
  세상.add(먼지);
}

// 2스테이지의 짙은 성운: 이 막보다 먼 것은 구름에 가려진다
const 가림막 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ map: 구름그림[0], color: 0x8a4fc0, transparent: true, depthWrite: false, fog: false }));
const 가림바탕 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ color: 0x2b1348, transparent: true, depthWrite: false, fog: false }));
가림바탕.renderOrder = 2;
가림막.renderOrder = 3;
카메라.add(가림바탕, 가림막);
세상.add(카메라);

// 스테이지마다 다른 분위기
const 분위기들 = [
  { 바탕: "#03050f", 안개: "#050818", 성운색: ["#16306e", "#1c1f5c"], 성운밝기: 0.35, 해: "#ffffff", 먼지: "#8fb0ff", 장식: { 바위: 5 },
    행성: 행성만들기({ 색들: ["#0b2a5e", "#1c5d9c", "#3f9cc4", "#d8ecf2"], 대기: "#4a9dff", 반지름: 95, 자리: [250, 110, -800], 씨앗: 3 }) },
  { 바탕: "#0a0418", 안개: "#1a0b33", 성운색: ["#a02c8f", "#2a6fb0", "#6a2cc0"], 성운밝기: 0.6, 해: "#ffe6ff", 먼지: "#e0a0ff", 장식: { 바위: 5 },
    행성: 행성만들기({ 색들: ["#5a2450", "#c0637e", "#f0b08a", "#8a3a78"], 대기: "#ff7ad0", 반지름: 85, 자리: [-240, 120, -800], 씨앗: 8, 줄무늬: 4, 고리색: "240, 190, 220" }) },
  { 바탕: "#090705", 안개: "#15100b", 성운색: ["#4a3018", "#3a2a20"], 성운밝기: 0.4, 해: "#ffe9c8", 먼지: "#d8b890", 장식: { 바위: 34 },
    행성: 행성만들기({ 색들: ["#3a2a20", "#7d5a40", "#a88a68", "#54402f"], 대기: "#c08a50", 반지름: 120, 자리: [280, -60, -850], 씨앗: 14 }) },
  { 바탕: "#170503", 안개: "#2a0a04", 성운색: ["#b03a10", "#7a1a10"], 성운밝기: 0.55, 해: "#ffc080", 먼지: "#ffa860", 장식: { 바위: 7 },
    행성: 행성만들기({ 색들: ["#a82800", "#ff6a10", "#ffb030", "#fff0a0"], 대기: "#ff7a20", 반지름: 150, 자리: [-230, 150, -850], 씨앗: 21, 스스로빛: true }) },
  { 바탕: "#020a08", 안개: "#06150f", 성운색: ["#0f5040", "#14404a"], 성운밝기: 0.5, 해: "#cffff0", 먼지: "#90e0c0", 장식: { 바위: 3, 잔해: 13 },
    행성: 행성만들기({ 색들: ["#101c1a", "#26443c", "#4a6a5a", "#182a28"], 대기: "#3ad0a0", 반지름: 105, 자리: [260, 130, -820], 씨앗: 30 }) },
];
let 분위기 = 분위기들[0];
let 장식들 = []; // 옆으로 스쳐 가는 바위와 잔해. 부딪히지 않는 배경이다

function 분위기바꾸기(스테이지) {
  분위기 = 분위기들[스테이지 - 1];
  for (const 다른 of 분위기들) 다른.행성.visible = 다른 === 분위기;
  세상.background.set(분위기.바탕);
  햇빛.color.set(분위기.해);
  먼지재질.uniforms.uColor.value.set(분위기.먼지);
  성운들.forEach((판, i) => {
    판.material.color.set(분위기.성운색[i % 분위기.성운색.length]).multiplyScalar(분위기.성운밝기);
  });
  장식들 = [];
  for (const [종류, 개수] of Object.entries(분위기.장식)) {
    for (let i = 0; i < 개수; i++) 장식들.push(장식정하기({ 종류 }, -Math.random() * 시야거리));
  }
}
function 장식정하기(d, z) {
  // 우주선이 다니는 길 바깥에만 놓는다
  const 각 = Math.random() * Math.PI * 2;
  const 크기 = d.종류 === "잔해" ? 5 + Math.random() * 9 : 1.5 + Math.random() * 5;
  const 거리 = 22 + 크기 * 1.5 + Math.random() * 45;
  return Object.assign(d, {
    x: Math.cos(각) * 거리 * 1.2, y: Math.sin(각) * 거리, z, 크기,
    축: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
    각도: Math.random() * 6, 회전: (Math.random() - 0.5) * 0.8, 모델: Math.floor(Math.random() * 3),
    색: 색깔("#8d7868").multiplyScalar(0.5 + Math.random() * 0.5),
  });
}

// ---------- 물건마다 그리는 법 ----------
const 색 = {
  흰: 색깔("#fff"), 불: 색깔("#ff7a20"), 노랑: 색깔("#ffd060"), 하늘: 색깔("#5cc8ff"),
  별똥: 색깔("#a8e8ff"), 경고: 색깔("#ff2848"), 잔상: 색깔("#8a6cff"), 보라: 색깔("#a050ff"),
  화염바위: 색깔("#4a2a22"), 분열바위: 색깔("#9a6a58"), 엔진: 색깔("#4aa8ff"),
};

const 물건화가 = {
  일반(m, 회전) { 놓기(무리["바위" + m.모델], m.x, m.y, m.z, 회전, m.r * m.sx, m.r * m.sy, m.r * m.sz, m.색); },

  광물(m, 회전) {
    놓기(무리.광물, m.x, m.y, m.z, 회전, m.r * m.sx, m.r * m.sy, m.r * m.sz, m.색);
    for (let i = 0; i < 3; i++) {
      const 반짝 = Math.sin(m.나이 * 6 + i * 2.1);
      if (반짝 < 0.3) continue;
      임시축.set(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.sin(i + 1)).normalize().applyQuaternion(회전);
      빛놓기(m.x + 임시축.x * m.r, m.y + 임시축.y * m.r, m.z + Math.abs(임시축.z) * m.r + 0.3, m.r * 0.6 * 반짝, 색.별똥, 1.5);
    }
  },

  분열(m, 회전) {
    // 갈라지기 직전에는 속이 밝게 빛난다
    const 달아오름 = Math.max(0, 1 - (m.분열z - m.z) / 60);
    놓기(무리.분열, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.분열바위);
    놓기(무리.빛나는속, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.불, 0.9 + 달아오름 * 2.5);
    빛놓기(m.x, m.y, m.z, m.r * (1.6 + 달아오름), 색.불, 0.25 + 달아오름 * 0.6);
  },

  별똥별(m) {
    임시축.set(-m.vx, -m.vy, -m.vz).normalize();
    임시회전.setFromUnitVectors(위쪽, 임시축);
    놓기(무리.꼬리, m.x, m.y, m.z, 임시회전, m.r * 0.8, 26, m.r * 0.8, 색.별똥, 0.35);
    놓기(무리.꼬리, m.x, m.y, m.z, 임시회전, m.r * 0.4, 16, m.r * 0.4, 색.흰, 0.6);
    빛놓기(m.x, m.y, m.z, m.r * 3.2, 색.별똥, 1.2);
    빛놓기(m.x, m.y, m.z, m.r * 1.3, 색.흰, 2);
  },

  잔상(m) {
    if (m.예고 <= 0) return; // 몸은 보이지 않는다
    const 깜빡 = 0.5 + 0.5 * Math.sin(m.나이 * 16);
    const 길이 = 시야거리 + 10;
    임시축.set(m.vx, m.vy, m.vz).normalize();
    임시회전.setFromUnitVectors(위쪽, 임시축);
    const t = 길이 / 2 / 임시축.z;
    놓기(무리.예고길, m.x + 임시축.x * t, m.y + 임시축.y * t, m.z + 길이 / 2, 임시회전, m.r, 길이 / 임시축.z, m.r, 색.경고, 0.14 + 0.16 * 깜빡);
    놓기(무리.예고길, m.x + 임시축.x * t, m.y + 임시축.y * t, m.z + 길이 / 2, 임시회전, 0.12, 길이 / 임시축.z, 0.12, 색.경고, 0.9);
    // 우주선이 있는 깊이에 지나갈 자리를 고리로 표시한다
    const 도착 = -m.z / m.vz;
    놓기(무리.고리, m.x + m.vx * 도착, m.y + m.vy * 도착, 0, 안돌림, m.r + 0.6, m.r + 0.6, 1, 색.경고, 1.2);
  },

  화염(m, 회전) {
    놓기(무리.화염, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.화염바위);
    놓기(무리.빛나는속, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.노랑, 2.2);
    빛놓기(m.x, m.y, m.z, m.r * 2.8, 색.불, 0.7 + Math.random() * 0.2);
  },

  불길(m) {
    const 남음 = m.수명 / m.처음수명;
    빛놓기(m.x, m.y, m.z, m.r * (1.1 + 남음), 색.불, 남음 * 0.9);
    빛놓기(m.x, m.y, m.z, m.r * 남음, 색.노랑, 남음);
  },

  잔해(m, 회전) {
    놓기(무리.잔해, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.흰);
    if (Math.random() < 0.15) 빛놓기(m.x, m.y + m.r * 0.4, m.z + m.r, 0.9, 색.별똥, 2); // 끊어진 전선의 불꽃
  },

  별(m, 회전) {
    놓기(무리.별, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.흰);
    빛놓기(m.x, m.y, m.z, m.r * 2.4, 색.노랑, 0.35);
  },

  방패(m, 회전) {
    놓기(무리.방패, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.하늘);
    빛놓기(m.x, m.y, m.z, m.r * 2.2, 색.하늘, 0.8);
  },

  포탈(m) {
    포탈모델.visible = true;
    포탈모델.position.set(m.x, m.y, m.z);
    포탈모델.children.forEach((c, i) => { c.rotation.z = m.나이 * (i % 2 ? -1 : 1) * (1.5 + i * 0.5); });
    빛놓기(m.x, m.y, m.z, 8, 색.보라, 0.6);
  },
};

// ---------- 한 장면 그리기 ----------
let 먼지이동 = 0;
let 보이는시간 = 0;
let 속도감 = 0; // 포탈을 지날 때 1에 가까워진다

// 장면 = { 우주선, 물건들, 잔상들, 조각들, 상태, 무적시간, 방패있음, 흔들림, 성운농도, 전진속도 }
function 장면그리기(장면, dt) {
  const { 우주선 } = 장면;
  보이는시간 += dt;
  for (const m of 모든무리) m.count = 0;
  포탈모델.visible = false;

  const 워프 = 장면.상태 === "이동중";
  속도감 += ((워프 ? 1 : 0) - 속도감) * (1 - Math.exp(-5 * dt));
  const 전진 = 장면.전진속도 * (1 + 속도감 * 5);

  // 카메라가 우주선을 부드럽게 따라간다
  const 따라가기 = 1 - Math.exp(-5.5 * dt);
  카메라.position.x += (우주선.x * 0.78 - 카메라.position.x) * 따라가기;
  카메라.position.y += (우주선.y * 0.78 + 2.8 - 카메라.position.y) * 따라가기;
  카메라.position.z = 11.5;
  const 흔들 = 장면.흔들림 * 1.6;
  카메라.rotation.set(
    -0.07 + (우주선.y * 0.78 + 2.8 - 카메라.position.y) * 0.02 + (Math.random() - 0.5) * 흔들 * 0.05,
    -(우주선.x * 0.78 - 카메라.position.x) * 0.025 + (Math.random() - 0.5) * 흔들 * 0.05,
    우주선.기울기 * 0.1);
  const 기본시야 = 카메라.aspect < 1 ? 80 : 62; // 세로 화면은 더 넓게 본다
  const 시야 = 기본시야 + 속도감 * 30;
  if (Math.abs(시야 - 카메라.fov) > 0.01) {
    카메라.fov = 시야;
    카메라.updateProjectionMatrix();
  }
  카메라.updateMatrixWorld();

  // 배경: 먼 층일수록 적게 밀린다 (패럴랙스)
  const cx = 카메라.position.x, cy = 카메라.position.y;
  별층.position.set(cx - cx * 2, cy - cy * 2, 0);
  const 행성 = 분위기.행성;
  // 세로 화면에서도 행성이 보이게 안쪽으로 당긴다
  const 당김 = Math.min(1, 0.35 + 카메라.aspect * 0.45);
  행성.position.set(행성.제자리.x * 당김 + cx - cx * 5, 행성.제자리.y + cy - cy * 5, 행성.제자리.z);
  행성.공.rotation.y += dt * 0.02;
  for (const 판 of 성운들) {
    판.제자리.z += dt * 전진 * 0.12;
    if (판.제자리.z > -330) 판.제자리.z -= 500;
    const 등장 = Math.min(1, (-330 - 판.제자리.z) / 80, (판.제자리.z + 840) / 100);
    판.position.set(판.제자리.x + cx - cx * 10, 판.제자리.y + cy - cy * 10, 판.제자리.z);
    판.rotation.z += dt * 0.008;
    판.material.opacity = Math.max(0, 등장);
  }
  먼지이동 = (먼지이동 + dt * 전진 * 1.1) % 먼지길이;
  먼지재질.uniforms.uMove.value = 먼지이동;
  먼지재질.uniforms.uLen.value = 1.5 + 전진 * 0.035;

  // 길 바깥을 스쳐 가는 바위들
  for (const d of 장식들) {
    d.z += dt * 전진 * 0.9;
    d.각도 += d.회전 * dt;
    if (d.z > 30) 장식정하기(d, -시야거리);
    임시회전.setFromAxisAngle(d.축, d.각도);
    놓기(d.종류 === "잔해" ? 무리.잔해 : 무리["바위" + d.모델], d.x, d.y, d.z, 임시회전, d.크기, d.크기, d.크기, d.색);
  }

  // 안개: 먼 운석은 흐리게. 성운이 오면 훨씬 가까이까지 가려진다
  const 짙음 = 장면.성운농도;
  세상.fog.color.set(분위기.안개).lerp(임시색.set("#2b1348"), 짙음);
  세상.fog.near = 90 - 짙음 * 55;
  세상.fog.far = 시야거리 - 짙음 * 165;
  가림막.visible = 가림바탕.visible = 짙음 > 0.01;
  if (가림막.visible) {
    const 깊이 = 95;
    const 세로 = 2.2 * 깊이 * Math.tan((카메라.fov * Math.PI) / 360);
    const 가로 = Math.max(세로, 세로 * 카메라.aspect);
    가림바탕.position.z = -깊이;
    가림바탕.scale.set(가로, 가로, 1);
    가림바탕.material.opacity = 짙음 * 0.97;
    가림막.position.z = -깊이 + 1;
    가림막.scale.set(가로 * 1.5, 가로 * 1.5, 1);
    가림막.rotation.z = 보이는시간 * 0.05;
    가림막.material.opacity = 짙음 * 0.8;
    // 구름 덩어리가 옆으로 흘러간다
    for (let i = 0; i < 14; i++) {
      const z = -((i * 9.3 - 보이는시간 * 45) % 90 + 90) % 90;
      const 각 = i * 2.4;
      빛놓기(Math.cos(각) * 20, Math.sin(각) * 15, z, 13, 색.보라, 짙음 * 0.13 * Math.min(1, (z + 90) / 30));
    }
  }

  // 떨어지는 물건들
  const 물건회전 = 장면그리기.회전 || (장면그리기.회전 = new THREE.Quaternion());
  for (const m of 장면.물건들) {
    물건회전.setFromAxisAngle(m.축, m.각도);
    물건화가[m.종류](m, 물건회전);
  }
  for (const g of 장면.잔상들) {
    물건회전.setFromAxisAngle(g.축, g.각도);
    놓기(무리.잔상, g.x, g.y, g.z, 물건회전, g.r, g.r, g.r, 색.잔상, (g.수명 / g.처음수명) * 0.8);
  }
  for (const p of 장면.조각들) 빛놓기(p.x, p.y, p.z, p.크기, p.색, Math.min(1, p.수명 * 2) * 1.5);

  // 우주선
  우주선모델.position.set(우주선.x, 우주선.y, 0);
  우주선모델.rotation.set(우주선.들림, 우주선.틀기, 우주선.기울기);
  // 부딪힌 뒤 무적일 때는 깜빡인다
  우주선모델.visible = 장면.상태 !== "끝" && Math.floor(장면.무적시간 * 10) % 2 === 0;
  우주선방패.visible = 장면.방패있음;
  if (우주선모델.visible) {
    우주선모델.updateMatrixWorld();
    for (const [x, y, z] of 분사구) {
      임시축.set(x, y, z).applyMatrix4(우주선모델.matrixWorld);
      const 떨림 = 0.85 + Math.random() * 0.3;
      const ex = 임시축.x, ey = 임시축.y, ez = 임시축.z;
      for (let i = 0; i < 5; i++) {
        빛놓기(ex, ey, ez + i * 0.3 * 떨림 * (1 + 속도감 * 2), (0.42 - i * 0.065) * 떨림, i ? 색.엔진 : 색.흰, 1.1 - i * 0.16);
      }
    }
    // 앞쪽 조준 표시: 어느 길로 가고 있는지 알기 쉽게
    if (장면.상태 === "게임중") {
      놓기(무리.고리, 우주선.x, 우주선.y, -22, 안돌림, 1.1, 1.1, 1, 색.하늘, 0.3);
      놓기(무리.고리, 우주선.x, 우주선.y, -48, 안돌림, 1.1, 1.1, 1, 색.하늘, 0.2);
    }
  }

  for (const m of 모든무리) {
    m.visible = m.count > 0;
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor.needsUpdate = true;
  }
  화면.render(세상, 카메라);
}

// ---------- 화면 크기와 자동 화질 조절 ----------
let 화질 = Math.min(window.devicePixelRatio || 1, 2);
function 화면맞추기() {
  const c = 화면.domElement;
  화면.setPixelRatio(화질);
  화면.setSize(c.clientWidth, c.clientHeight, false);
  카메라.aspect = c.clientWidth / Math.max(1, c.clientHeight);
  카메라.updateProjectionMatrix();
}
window.addEventListener("resize", 화면맞추기);

// 1초에 50번보다 느리게 그려지면 해상도를 조금씩 낮춰서 부드럽게 만든다
let 잰시간 = 0, 잰횟수 = 0;
function 화질조절(걸린시간) {
  if (걸린시간 > 0.25) return; // 다른 탭에 다녀온 경우
  잰시간 += 걸린시간;
  잰횟수++;
  if (잰시간 < 1.5) return;
  if (잰횟수 / 잰시간 < 50 && 화질 > 0.7) {
    화질 = Math.max(0.7, 화질 * 0.8);
    화면맞추기();
  }
  잰시간 = 잰횟수 = 0;
}
