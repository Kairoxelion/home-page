// =====================================================
//  그래픽 3/6 - 모델
//  운석, 우주선, 아이템, 포탈의 모양과 재질 (PBR: 금속성과 거칠기로 빛 반사를 계산)
// =====================================================

// ---------- 무늬를 입히는 재질 ----------
// 세 방향(앞, 옆, 위)에서 무늬를 비춰 섞는다. 모양이 울퉁불퉁해도 무늬가 늘어나지 않는다.
//  종류 "바위": 갈라진 틈에서 빛이 새어 나올 수 있다 (aHot). 멀어지면 점점이 사라진다
//  종류 "금속": 판 이음매와 긁힌 자국. uPhase를 올리면 홀로그램처럼 비쳐 보인다 (차원 이동)
const 점점 = { value: 0 };
function 무늬입히기(재질, 종류, { 크기 = 1, 깊이 = 1, 사라짐 = true } = {}) {
  const 바위 = 종류 === "바위";
  const 변수 = 재질.변수 = {
    uTri: { value: 바위 ? 바위무늬 : 금속무늬 }, uScale: { value: 크기 }, uDeep: { value: 깊이 },
    uFar: { value: 사라짐 ? 시야거리 : 1e6 }, uPhase: { value: 0 }, uPhaseCol: { value: 색깔("#8a5bff") }, uTime: { value: 0 }, uFrame: 점점,
  };
  재질.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, 변수);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vObj, vObjN; varying mat3 vTurn;
        ${바위 ? "attribute vec3 aHot; varying vec3 vHot;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vObj = position; vObjN = normal;
        mat3 turn = mat3(1.0);
        #ifdef USE_INSTANCING
          turn = mat3(normalize(instanceMatrix[0].xyz), normalize(instanceMatrix[1].xyz), normalize(instanceMatrix[2].xyz));
        #endif
        vTurn = normalMatrix * turn;
        ${바위 ? "vHot = aHot;" : ""}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vObj, vObjN; varying mat3 vTurn; uniform sampler2D uTri; uniform float uScale, uDeep, uFar, uPhase, uTime, uFrame; uniform vec3 uPhaseCol;
        ${바위 ? "varying vec3 vHot;" : ""}
        float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`)
      .replace("#include <map_fragment>", `
        float far_ = length(vViewPosition), dither = fract(ign(gl_FragCoord.xy) + uFrame); // 매 장면 다른 점을 지워서 눈에는 서서히 흐려져 보인다
        if (dither < smoothstep(uFar - 50.0, uFar, far_)) discard;
        if (uFar < 1e5 && dither < smoothstep(8.0, 3.5, far_)) discard; // 카메라 바로 앞을 스치는 것은 비쳐 보여서 우주선을 가리지 않는다
        ${바위 ? "" : "if (uPhase > 0.0 && ign(gl_FragCoord.yx + 7.0) < uPhase * (0.55 + 0.3 * sin(vObj.y * 30.0 - uTime * 14.0))) discard;"}
        vec3 tw = pow(abs(normalize(vObjN)), vec3(5.0)); tw /= tw.x + tw.y + tw.z;
        vec3 tp = vObj * uScale + 0.37;
        vec4 tx = texture2D(uTri, tp.zy), ty = texture2D(uTri, tp.xz), tz = texture2D(uTri, tp.xy);
        vec4 tt = tx * tw.x + ty * tw.y + tz * tw.z;
        vec2 gx = tx.xy * 2.0 - 1.0, gy = ty.xy * 2.0 - 1.0, gz = tz.xy * 2.0 - 1.0;
        vec3 bump = vec3(0.0, gx.y, gx.x) * tw.x + vec3(gy.x, 0.0, gy.y) * tw.y + vec3(gz.xy, 0.0) * tw.z;
        ${바위 ? `
        // 가까이 가면 더 작은 알갱이가 보인다
        float near_ = smoothstep(60.0, 15.0, far_);
        if (near_ > 0.0) {
          vec4 dx = texture2D(uTri, tp.zy * 4.3), dy = texture2D(uTri, tp.xz * 4.3), dz = texture2D(uTri, tp.xy * 4.3);
          bump += near_ * 0.6 * (vec3(0.0, dx.y - 0.5, dx.x - 0.5) * tw.x + vec3(dy.x - 0.5, 0.0, dy.y - 0.5) * tw.y + vec3(dz.xy - 0.5, 0.0) * tw.z) * 2.0;
          tt.b *= 1.0 - near_ * 0.35 * (0.5 - (dx.b * tw.x + dy.b * tw.y + dz.b * tw.z));
        }
        float crack = smoothstep(0.25, 0.8, tt.a);
        diffuseColor.rgb *= mix(0.2, 0.72, smoothstep(0.28, 0.78, tt.b)) * (1.0 - crack * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 0.9, 0.7), smoothstep(0.55, 0.75, tz.b) * 0.35);` : "diffuseColor.rgb *= tt.b;"}`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = clamp(roughness ${바위 ? "+ (0.5 - tt.b) * 0.25" : "+ (tt.a - 0.5) * 0.55"}, 0.08, 1.0);`)
      .replace("#include <normal_fragment_maps>", "normal = normalize(vTurn * normalize(vObjN + bump * uDeep)) * (gl_FrontFacing ? 1.0 : -1.0);")
      .replace("#include <emissivemap_fragment>", 바위 ? `
        totalEmissiveRadiance += vHot * (smoothstep(0.1, 0.75, tt.a) + smoothstep(0.42, 0.3, tt.b) * 0.35);` : `
        totalEmissiveRadiance += uPhaseCol * uPhase * (0.15 + 1.6 * pow(1.0 - abs(dot(normalize(vTurn * vObjN), normalize(vViewPosition))), 2.0));`);
  };
  재질.customProgramCacheKey = () => "무늬-" + 종류;
  return 재질;
}

// ---------- 운석 모델 ----------
// 공을 평면으로 여러 번 깎아 각진 돌덩이를 만들고, 분화구와 잔굴곡을 더한다
function 바위모양(씨앗, 촘촘함) {
  const 뽑기 = 뽑기기계(씨앗 * 7919);
  for (let i = 0; i < 5; i++) 뽑기();
  const 방향뽑기 = () => new THREE.Vector3(뽑기() - 0.5, 뽑기() - 0.5, 뽑기() - 0.5).normalize();
  const 깎는면 = Array.from({ length: 11 + Math.floor(뽑기() * 8) }, () => ({ 방향: 방향뽑기(), 거리: 0.72 + 뽑기() * 0.3 }));
  const 구멍들 = Array.from({ length: 3 + Math.floor(뽑기() * 6) }, () => ({ 방향: 방향뽑기(), 크기: 0.16 + 뽑기() * 0.4 }));
  const 밀기 = 씨앗 * 3.7;
  // 점을 서로 나눠 쓰는 공을 만든다 (이웃한 면이 점을 공유해야 표면이 매끄럽다)
  const 원래 = new THREE.IcosahedronGeometry(1, 촘촘함).attributes.position;
  const 번호 = new Map(), 자리 = [], 면 = [];
  const d = new THREE.Vector3();
  for (let i = 0; i < 원래.count; i++) {
    d.fromBufferAttribute(원래, i).normalize();
    const 열쇠 = Math.round(d.x * 5000) + "," + Math.round(d.y * 5000) + "," + Math.round(d.z * 5000);
    if (!번호.has(열쇠)) {
      번호.set(열쇠, 자리.length / 3);
      let r = 1.22 + (겹친잡음(d.x * 1.2 + 밀기, d.y * 1.2, d.z * 1.2, 3) - 0.5) * 0.7;
      for (const { 방향, 거리 } of 깎는면) {
        const c = d.dot(방향);
        if (c < 0.2) continue;
        const 면까지 = 거리 / c, k = Math.max(0, 1 - Math.abs(r - 면까지) / 0.09); // 모서리는 살짝 둥글게
        r = Math.min(r, 면까지) - k * k * 0.0225;
      }
      for (const 구멍 of 구멍들) {
        const t = d.distanceTo(구멍.방향) / 구멍.크기;
        if (t < 1.35) r += t < 1 ? -0.42 * 구멍.크기 * (1 - t * t) : 0.06 * 구멍.크기 * Math.sin((t - 1) / 0.35 * Math.PI) * 2;
      }
      r += (겹친잡음(d.x * 4.5 + 밀기, d.y * 4.5, d.z * 4.5, 3) - 0.5) * 0.2;
      r = Math.max(0.5, r) * 1.06;
      자리.push(d.x * r, d.y * r, d.z * r);
    }
    면.push(번호.get(열쇠));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
  g.setIndex(면);
  g.computeVertexNormals();
  return g;
}

// 부서진 우주선 잔해 (떨어지는 것과 배경에 떠 있는 것이 같이 쓴다)
function 잔해모양() {
  const 판 = new THREE.BoxGeometry(1, 1, 1);
  const 목록 = [
    [new THREE.CylinderGeometry(0.42, 0.5, 1.5, 28, 3, true, 0, 4.4), 놓는법(0, 0, 0, 1.57), "#9fb0b3"],
    [new THREE.CylinderGeometry(0.36, 0.44, 1.4, 28, 1, true, 0, 4.2), 놓는법(0, 0, 0, 1.57), "#33413f"],
    [판, 놓는법(0.72, 0.05, 0.15, 0, 0.35, 0.15, 0.95, 0.07, 0.6), "#b9c6c4"],
    [판, 놓는법(-0.55, -0.1, 0.3, 0.2, -0.6, -0.5, 0.5, 0.07, 0.45), "#8d9b9a"],
    [판, 놓는법(0.1, 0.55, 0.45, 0.4, 0, 0.1, 0.06, 0.55, 0.4), "#b8623c"],
    [new THREE.CylinderGeometry(0.16, 0.2, 0.55, 16), 놓는법(0.2, -0.32, 0.75, 1.4, 0.2), "#4b5856"],
    [new THREE.ConeGeometry(0.3, 0.5, 20, 1, true), 놓는법(-0.1, 0.05, -0.95, -1.9), "#6d7c7b"],
  ];
  const 뽑기 = 뽑기기계(321);
  for (let i = 0; i < 5; i++) 목록.push([new THREE.TorusGeometry(0.46, 0.03, 6, 24, 4.6), 놓는법(0, 0, -0.6 + i * 0.3, 0, 0, i), "#5a6866"]);
  // 삐져나온 전선과 뼈대
  for (let i = 0; i < 12; i++) 목록.push([new THREE.CylinderGeometry(0.012, 0.02, 0.35 + 뽑기() * 0.5, 5), 놓는법((뽑기() - 0.5) * 0.8, (뽑기() - 0.5) * 0.7, 0.75 - (i % 2) * 1.5, 뽑기() * 3, 뽑기() * 3, 뽑기() * 3), i % 3 ? "#45504e" : "#a06a40"]);
  return 합치기(목록);
}

// 수정: 속은 푸르게 비치고, 비스듬히 보이는 모서리가 밝게 빛난다
const 수정재질 = new THREE.MeshStandardMaterial({ color: 0x3f9fd8, vertexColors: true, flatShading: true, roughness: 0.1, metalness: 0.15, envMapIntensity: 1.3 });
수정재질.onBeforeCompile = (s) => {
  s.uniforms.uFrame = 점점;
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uFrame;")
    .replace("#include <map_fragment>", "if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame) < smoothstep(8.0, 3.5, length(vViewPosition))) discard;")
    .replace("#include <emissivemap_fragment>", "float edge = 1.0 - abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += vec3(0.02, 0.16, 0.34) * (0.35 + 0.5 * edge) + vec3(0.25, 0.75, 1.0) * pow(edge, 4.0) * 0.9;");
};

// 광물: 바위에서 솟아난 수정 다발
function 수정모양() {
  const 뽑기 = 뽑기기계(4242), 목록 = [], 위 = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 17; i++) {
    const 높 = 1 - ((i + 0.5) / 17) * 2, 옆 = Math.sqrt(1 - 높 * 높), 각 = i * 2.4 + 뽑기() * 0.5;
    const 방향 = new THREE.Vector3(Math.cos(각) * 옆, 높, Math.sin(각) * 옆);
    const 길이 = 0.45 + 뽑기() * 0.75, 굵기 = 0.1 + 뽑기() * 0.14;
    const 회전 = new THREE.Quaternion().setFromUnitVectors(위, 방향);
    const 넣기 = (모양, 거리, 색) => 목록.push([모양, new THREE.Matrix4().compose(방향.clone().multiplyScalar(거리), 회전, new THREE.Vector3(1, 1, 1)), 색]);
    넣기(new THREE.CylinderGeometry(굵기 * 0.86, 굵기, 길이, 6, 1), 0.45 + 길이 / 2, "#bfe8ff");
    넣기(new THREE.ConeGeometry(굵기 * 0.86, 굵기 * 1.5, 6, 1), 0.45 + 길이 + 굵기 * 0.75, "#ffffff");
  }
  const g = 합치기(목록);
  g.computeVertexNormals(); // 면마다 반듯하게 빛나도록
  return g;
}

function 별모양() {
  const 선 = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1;
    const 각 = (i / 10) * Math.PI * 2 + Math.PI / 2;
    선[i ? "lineTo" : "moveTo"](Math.cos(각) * r, Math.sin(각) * r);
  }
  const g = new THREE.ExtrudeGeometry(선, { depth: 0.16, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.14, bevelSegments: 3 });
  return g.center();
}

// 같은 모델을 수십 개씩 한 번에 그리는 "무리" (인스턴싱). 프레임이 떨어지지 않는 비결!
const 모든무리 = [];
function 무리만들기(모양, 재질, 최대, 그림자 = false) {
  const m = new THREE.InstancedMesh(모양, 재질, 최대);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.setColorAt(0, 색깔("#fff"));
  m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false; // 하나하나 따로 확인한다 (보이나 함수)
  m.castShadow = m.receiveShadow = 그림자 && 품질.그림자 > 0;
  m.count = 0;
  m.최대 = 최대;
  세상.add(m);
  모든무리.push(m);
  return m;
}
const 빛재질 = (더) => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...더 });
const 금속재질 = (더, 무늬) => 무늬입히기(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.75, envMapIntensity: 1.5, ...더 }), "금속", 무늬);

// 바위는 모양 6가지 × 자세한 정도 3단계(LOD). 멀리 있는 바위는 간단한 모양으로 그린다
const 바위재질 = 무늬입히기(new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.04, envMapIntensity: 1 }), "바위", { 크기: 0.36, 깊이: 0.95 });
const 먼바위재질 = 무늬입히기(new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.8, fog: false }), "바위", { 크기: 0.36, 깊이: 0.8, 사라짐: false });
const 바위가짓수 = 6;
const 바위무리 = Array.from({ length: 바위가짓수 }, (_, i) => 품질.바위.map((촘촘함, 단계) => {
  const g = 바위모양(i + 3, 촘촘함), 최대 = [60, 160, 320][단계];
  g.setAttribute("aHot", new THREE.InstancedBufferAttribute(new Float32Array(최대 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const m = 무리만들기(g, 바위재질, 최대, 단계 < 2);
  m.뜨거움 = g.attributes.aHot;
  return m;
}));

const 무리 = {
  수정: 무리만들기(수정모양(), 수정재질, 200, true),
  잔해: 무리만들기(잔해모양(), 금속재질({ side: THREE.DoubleSide }, { 크기: 0.55, 깊이: 0.9 }), 60, true),
  별: 무리만들기(별모양(), new THREE.MeshStandardMaterial({ color: 0xffc233, roughness: 0.22, metalness: 0.9, emissive: 0xd88400, emissiveIntensity: 0.9, envMapIntensity: 2.4 }), 30, true),
  방패: 무리만들기(new THREE.IcosahedronGeometry(1, 1), 빛재질({ wireframe: true }), 12),
  // 아래부터는 빛으로 된 것들 (뒤에 있는 것과 밝게 섞인다)
  예고길: 무리만들기(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), 빛재질({ side: THREE.DoubleSide }), 24),
  고리: 무리만들기(new THREE.RingGeometry(0.9, 1, 64), 빛재질({ side: THREE.DoubleSide }), 60),
  얇은고리: 무리만들기(new THREE.RingGeometry(0.965, 1, 96), 빛재질({ side: THREE.DoubleSide }), 60),
  잔상: 무리만들기(바위모양(3, 6), new THREE.MeshLambertMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 120),
  꼬리: 무리만들기(new THREE.ConeGeometry(1, 1, 16, 1, true).translate(0, 0.5, 0), 빛재질(), 40),
  빛: 무리만들기(new THREE.PlaneGeometry(2, 2), 빛재질({ map: 빛그림 }), 900),
};
for (const 이름 of ["예고길", "고리", "얇은고리", "잔상", "꼬리", "빛"]) 무리[이름].renderOrder = 5;

// 먼 소행성 띠: 아주 멀리서 둘러싼 수백 개의 바위. 행성보다 가까워서 조금 더 움직인다
const 소행성띠 = new THREE.Group();
{
  const 뽑기 = 뽑기기계(606), 최대 = Math.round(1000 * 품질.먼바위 / 2);
  소행성띠.무리들 = [0, 1].map((i) => {
    const g = 바위모양(i + 21, 2);
    g.setAttribute("aHot", new THREE.InstancedBufferAttribute(new Float32Array(최대 * 3), 3));
    const m = new THREE.InstancedMesh(g, 먼바위재질, 최대);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), 행렬 = new THREE.Matrix4();
    for (let k = 0; k < 최대; k++) {
      const 각 = 뽑기() * Math.PI * 2, 멀리 = 470 + Math.pow(뽑기(), 0.7) * 430, r = 1.2 + Math.pow(뽑기(), 5) * 17;
      const 높이 = (뽑기() + 뽑기() + 뽑기() - 1.5) * 130;
      e.set(뽑기() * 6, 뽑기() * 6, 뽑기() * 6);
      행렬.compose(new THREE.Vector3(Math.cos(각) * 멀리, 높이, Math.sin(각) * 멀리), q.setFromEuler(e), new THREE.Vector3(r * (0.7 + 뽑기() * 0.7), r, r * (0.7 + 뽑기() * 0.6)));
      m.setMatrixAt(k, 행렬);
      const 밝기 = 0.22 + 뽑기() * 0.3;
      m.setColorAt(k, new THREE.Color(밝기, 밝기 * 0.9, 밝기 * 0.8));
    }
    m.frustumCulled = false;
    m.renderOrder = -5;
    소행성띠.add(m);
    return m;
  });
  소행성띠.rotation.set(0.22, 0, 0.16);
  세상.add(소행성띠);
}

// ---------- 아이템 모델 ----------
// 간단한 도형을 모아서 만든다. 하나하나 [도형, 놓는 자리, 색]
const 아이템모양들 = {
  // 방패 모양 판 (둘레에 빛나는 그물 공이 함께 돈다)
  "보호막"() {
    const 선 = new THREE.Shape();
    선.moveTo(0, 0.8); 선.quadraticCurveTo(0.35, 0.62, 0.62, 0.6); 선.quadraticCurveTo(0.66, -0.3, 0, -0.85);
    선.quadraticCurveTo(-0.66, -0.3, -0.62, 0.6); 선.quadraticCurveTo(-0.35, 0.62, 0, 0.8);
    const 판 = (두께) => new THREE.ExtrudeGeometry(선, { depth: 두께, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 8 }).center();
    return [[판(0.1), 놓는법(0, 0, 0), "#e8f4ff"], [판(0.24), 놓는법(0, 0, 0, 0, 0, 0, 0.72), "#1f8fe0"]];
  },
  // 모래시계
  "시간 왜곡"() {
    const 기둥 = new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), 받침 = new THREE.CylinderGeometry(0.72, 0.72, 0.14, 24);
    const 유리 = new THREE.ConeGeometry(0.52, 0.8, 24);
    const 목록 = [[받침, 놓는법(0, 0.88, 0), "#d8b45a"], [받침, 놓는법(0, -0.88, 0), "#d8b45a"],
      [유리, 놓는법(0, 0.4, 0, Math.PI), "#3dffe0"], [유리, 놓는법(0, -0.4, 0), "#9dfff0"]];
    for (let i = 0; i < 4; i++) 목록.push([기둥, 놓는법(Math.cos(i * 1.57) * 0.6, 0, Math.sin(i * 1.57) * 0.6), "#b08a3a"]);
    return 목록;
  },
  // 위로 솟는 화살촉 세 개
  "초공간 부스트"() {
    return [0, 1, 2].map((i) => [new THREE.ConeGeometry(0.72 - i * 0.1, 0.7, 4, 1), 놓는법(0, -0.65 + i * 0.6, 0, 0, i * 0.4), ["#ff5a10", "#ff9a30", "#ffe08a"][i]])
      .concat([[new THREE.CylinderGeometry(0.14, 0.3, 0.5, 12), 놓는법(0, -1.05, 0), "#4a5068"]]);
  },
  // 가시가 돋은 검은 공과 분홍 띠
  "반물질 폭탄"() {
    const 목록 = [[new THREE.IcosahedronGeometry(0.62, 3), 놓는법(0, 0, 0), "#24102c"],
      [new THREE.TorusGeometry(0.66, 0.09, 8, 32), 놓는법(0, 0, 0, 1.57), "#ff3fb4"], [new THREE.TorusGeometry(0.66, 0.09, 8, 32), 놓는법(0, 0, 0), "#ff3fb4"]];
    const 끝 = new THREE.Vector3();
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      끝.set(x, y, z).normalize();
      목록.push([new THREE.ConeGeometry(0.15, 0.5, 8), new THREE.Matrix4().compose(끝.clone().multiplyScalar(0.8),
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), 끝), new THREE.Vector3(1, 1, 1)), "#ff9adf"]);
    }
    return 목록;
  },
  // 말굽자석
  "중력 자석"() {
    const 목록 = [[new THREE.TorusGeometry(0.55, 0.24, 12, 24, Math.PI), 놓는법(0, -0.1, 0, 0, 0, Math.PI), "#f02438"]];
    for (const 쪽 of [-1, 1]) 목록.push(
      [new THREE.CylinderGeometry(0.24, 0.24, 0.45, 16), 놓는법(쪽 * 0.55, 0.12, 0), "#f02438"],
      [new THREE.CylinderGeometry(0.25, 0.25, 0.38, 16), 놓는법(쪽 * 0.55, 0.52, 0), "#f4f7ff"]);
    return 목록;
  },
  // 서로 엇갈린 고리 속의 보석
  "차원 이동"() {
    const 테 = new THREE.TorusGeometry(0.9, 0.06, 8, 40);
    return [[new THREE.OctahedronGeometry(0.5), 놓는법(0, 0, 0, 0, 0, 0, 0.8, 1.3, 0.8), "#d8c8ff"],
      [테, 놓는법(0, 0, 0, 0.5, 0.6), "#8a5bff"], [테, 놓는법(0, 0, 0, 1.9, 0.3, 0, 0.86), "#5fd0ff"], [테, 놓는법(0, 0, 0, 0.2, -1.1, 0, 0.72), "#ff7af0"]];
  },
  // 앞뒤에 ×가 새겨진 동전
  "점수 증폭기"() {
    const 막대 = new THREE.BoxGeometry(0.2, 1.05, 0.34);
    return [[new THREE.CylinderGeometry(0.85, 0.85, 0.2, 36), 놓는법(0, 0, 0, 1.57), "#19a04a"],
      [new THREE.TorusGeometry(0.85, 0.12, 10, 36), 놓는법(0, 0, 0), "#b8ffc8"],
      [막대, 놓는법(0, 0, 0, 0, 0, 0.785), "#f4fff6"], [막대, 놓는법(0, 0, 0, 0, 0, -0.785), "#f4fff6"]];
  },
  // 네 면에 물음표가 있는 상자
  "랜덤 아이템"() {
    const 목록 = [[new THREE.BoxGeometry(1.15, 1.15, 1.15), 놓는법(0, 0, 0), "#ffffff"]];
    for (let i = 0; i < 4; i++) {
      const 면 = new THREE.Matrix4().makeRotationY(i * Math.PI / 2);
      const 붙이기 = (...값) => 면.clone().multiply(놓는법(...값));
      목록.push([new THREE.TorusGeometry(0.2, 0.065, 8, 16, 4.3), 붙이기(0, 0.17, 0.6, 0, 0, -1.3), "#30203a"],
        [new THREE.BoxGeometry(0.13, 0.2, 0.1), 붙이기(0, -0.12, 0.6), "#30203a"],
        [new THREE.SphereGeometry(0.085, 10, 8), 붙이기(0, -0.35, 0.6), "#30203a"]);
    }
    return 목록;
  },
};
// 아이템마다 도는 방법이 다르다: [축 x, y, z, 빠르기]
const 아이템회전 = {
  "보호막": [0, 1, 0, 1.6], "시간 왜곡": [0.25, 0, 1, 1.3], "초공간 부스트": [0, 1, 0, 5], "반물질 폭탄": [1, 1, 0.3, 2.2],
  "중력 자석": [0, 1, 0.35, 2.4], "차원 이동": [0.6, 1, 0.8, 1.8], "점수 증폭기": [0, 1, 0, 3.2], "랜덤 아이템": [0.4, 1, 0, 2],
};
const 아이템색 = {}, 등급색 = {}, 아이템무리 = {};
for (const [이름, 정보] of Object.entries(등급들)) 등급색[이름] = 색깔(정보.색);
for (const [이름, 정보] of Object.entries(아이템들)) {
  아이템색[이름] = 색깔(정보.색);
  아이템무리[이름] = 무리만들기(합치기(아이템모양들[이름]()), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.2, metalness: 0.55, envMapIntensity: 2, emissive: 아이템색[이름], emissiveIntensity: 0.35, fog: false,
  }), 6);
}

// ---------- 우주선 모델 ----------
// 단면을 앞뒤로 이어 붙여 매끈한 몸을 만든다 (로프트).
// 단면 = [z, 가로 반, 세로 반, 높이 밀기, 네모난 정도(2 = 타원, 클수록 네모)]
function 이어붙이기(단면들, 칸 = 28) {
  const 자리 = [], 면 = [];
  for (const [z, a, b, 밀기 = 0, 네모 = 2] of 단면들) {
    for (let i = 0; i <= 칸; i++) {
      const t = (i / 칸) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      자리.push(Math.sign(c) * Math.pow(Math.abs(c), 2 / 네모) * a, Math.sign(s) * Math.pow(Math.abs(s), 2 / 네모) * b + 밀기, z);
    }
  }
  for (let j = 0; j < 단면들.length - 1; j++) for (let i = 0; i < 칸; i++) {
    const p = j * (칸 + 1) + i, q = p + 칸 + 1;
    면.push(p, p + 1, q, p + 1, q + 1, q);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
  g.setIndex(면);
  g.computeVertexNormals();
  // 이어지는 자리의 방향을 맞춰서 이음매가 보이지 않게 한다
  const n = g.attributes.normal;
  for (let j = 0; j < 단면들.length; j++) {
    const p = j * (칸 + 1), q = p + 칸;
    const x = n.getX(p) + n.getX(q), y = n.getY(p) + n.getY(q), z = n.getZ(p) + n.getZ(q), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(p, x / l, y / l, z / l); n.setXYZ(q, x / l, y / l, z / l);
  }
  return g;
}
// 날개: [x, 앞 z, 뒤 z, 높이, 두께]를 바깥쪽으로 이어 붙인다. 쪽 = 오른쪽 1, 왼쪽 -1
function 날개만들기(마디들, 쪽) {
  const 자리 = [], 면 = [], 선 = [[0, 0], [0.06, 0.55], [0.3, 1], [0.72, 0.62], [1, 0.1], [1, -0.1], [0.72, -0.62], [0.3, -1], [0.06, -0.55]];
  const n = 선.length;
  for (const [x, 앞z, 뒤z, y, 두께] of 마디들) for (const [u, v] of 선) 자리.push(쪽 * x, y + v * 두께, 앞z + (뒤z - 앞z) * u);
  const 넣기 = (a, b, c) => (쪽 > 0 ? 면.push(a, b, c) : 면.push(a, c, b));
  for (let j = 0; j < 마디들.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * n + i, b = j * n + (i + 1) % n;
    넣기(a, a + n, b); 넣기(b, a + n, b + n);
  }
  const 끝 = (마디들.length - 1) * n;
  for (let i = 1; i < n - 1; i++) 넣기(끝, 끝 + i + 1, 끝 + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(자리, 3));
  g.setIndex(면);
  const 각진것 = g.toNonIndexed(); // 모서리가 또렷한 날개
  각진것.computeVertexNormals();
  return 각진것;
}

const 우주선모델 = new THREE.Group();
const 분사구 = [[-0.52, 0.02, 1.74], [0.52, 0.02, 1.74]];
const 기체재질 = 금속재질({ roughness: 0.4, metalness: 0.35, envMapIntensity: 1.25, side: THREE.DoubleSide }, { 크기: 0.62, 깊이: 0.8, 사라짐: false });
const 쇠재질 = 금속재질({ roughness: 0.34, metalness: 1, envMapIntensity: 1.7, side: THREE.DoubleSide }, { 크기: 1.5, 깊이: 0.7, 사라짐: false });
const 등재질 = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
const 노즐재질 = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
let 우주선방패, 우주선유리, 깜빡이등, 우주선기체;

// 우주선마다 다른 설계도. 엔진과 충돌 판정은 모두 같은 자리에 있어서 조종하는 느낌이 같다
//  몸 = 몸통 단면들, 날개·앞날개·꼬리 = 날개 마디들 [x, 앞 z, 뒤 z, 높이, 두께]
const 설계들 = {
  푸른매: {
    색: { 흰색: "#c9d0dc", 회색: "#7d879b", 포인트: 설정.우주선색 },
    몸: [[-2.25, 0.02, 0.02, -0.06], [-2.12, 0.08, 0.055, -0.055], [-1.8, 0.17, 0.11, -0.04, 2.3], [-1.3, 0.26, 0.17, -0.01, 2.6], [-0.7, 0.34, 0.235, 0.02, 2.8],
      [-0.1, 0.4, 0.27, 0.03, 3], [0.5, 0.38, 0.27, 0.03, 3], [1.0, 0.3, 0.22, 0.03, 2.8], [1.35, 0.2, 0.15, 0.03, 2.6], [1.5, 0.08, 0.08, 0.03], [1.52, 0.001, 0.001, 0.03]],
    날개: [[0.28, -0.62, 1.12, 0.0, 0.085], [0.8, -0.12, 1.16, -0.01, 0.065], [1.35, 0.42, 1.22, -0.05, 0.042], [1.84, 0.86, 1.34, -0.12, 0.02]],
    앞날개: [[0.2, -1.45, -1.0, 0.0, 0.03], [0.62, -1.08, -0.86, 0.05, 0.01]],
    꼬리: [[0, 0.5, 1.45, 0, 0.045], [0.32, 0.88, 1.52, 0, 0.032], [0.62, 1.24, 1.62, 0, 0.014]], 꼬리각: 0.42,
  },
  은하벌: { // 앞으로 꺾인 날개를 단 날쌘 정찰기
    색: { 흰색: "#e2b02c", 회색: "#4a4c58", 포인트: "#1d2029" },
    몸: [[-1.95, 0.03, 0.03, -0.06], [-1.85, 0.11, 0.08, -0.05], [-1.6, 0.21, 0.14, -0.03, 2.2], [-1.2, 0.29, 0.19, 0, 2.3], [-0.7, 0.35, 0.235, 0.02, 2.4],
      [-0.1, 0.37, 0.27, 0.03, 2.5], [0.5, 0.33, 0.26, 0.03, 2.5], [1.0, 0.28, 0.24, 0.03, 2.3], [1.45, 0.2, 0.18, 0.03], [1.68, 0.06, 0.06, 0.03], [1.7, 0.001, 0.001, 0.03]],
    날개: [[0.28, 0.0, 1.16, 0.0, 0.085], [0.8, -0.1, 0.98, 0.03, 0.065], [1.3, -0.36, 0.46, 0.09, 0.045], [1.72, -0.72, -0.2, 0.16, 0.02]],
    앞날개: [[0.2, 1.1, 1.6, 0.1, 0.03], [0.5, 1.4, 1.72, 0.02, 0.01]],
    꼬리: [[0, 0.7, 1.5, 0, 0.045], [0.28, 0.98, 1.6, 0, 0.032], [0.5, 1.3, 1.72, 0, 0.014]], 꼬리각: 0.75,
  },
  강철고래: { // 두꺼운 장갑을 두른 튼튼한 수송기
    색: { 흰색: "#5f7a68", 회색: "#3c4650", 포인트: "#e8742a" },
    몸: [[-2.02, 0.06, 0.05, -0.08], [-1.95, 0.2, 0.12, -0.08, 3], [-1.65, 0.31, 0.17, -0.06, 3.6], [-1.2, 0.38, 0.21, -0.02, 4], [-0.7, 0.42, 0.24, 0.02, 4.2],
      [-0.1, 0.45, 0.3, 0.03, 4.4], [0.6, 0.45, 0.33, 0.04, 4.4], [1.2, 0.4, 0.3, 0.05, 4.2], [1.55, 0.3, 0.24, 0.05, 4], [1.66, 0.2, 0.16, 0.05, 3], [1.67, 0.001, 0.001, 0.05]],
    날개: [[0.3, -0.75, 1.28, 0.02, 0.13], [0.8, -0.5, 1.3, 0.0, 0.12], [1.3, 0.0, 1.32, -0.07, 0.1], [1.62, 0.45, 1.26, -0.26, 0.06]],
    앞날개: [[0.28, -1.7, -1.2, -0.02, 0.05], [0.6, -1.42, -1.1, -0.06, 0.03]],
    꼬리: [[0, 0.55, 1.5, 0, 0.07], [0.3, 0.85, 1.55, 0, 0.055], [0.48, 1.1, 1.58, 0, 0.03]], 꼬리각: 0.2,
  },
  별똥검: { // 칼날처럼 얇고 긴 고속기
    색: { 흰색: "#e8e6ee", 회색: "#8a8698", 포인트: "#d82440" },
    몸: [[-2.75, 0.012, 0.012, -0.05], [-2.5, 0.05, 0.04, -0.05], [-2.0, 0.12, 0.085, -0.04, 2.2], [-1.4, 0.22, 0.15, -0.01, 2.4], [-0.7, 0.32, 0.235, 0.02, 2.5],
      [-0.1, 0.36, 0.26, 0.03, 2.6], [0.6, 0.34, 0.24, 0.03, 2.6], [1.2, 0.26, 0.19, 0.03, 2.4], [1.7, 0.14, 0.11, 0.03], [1.95, 0.03, 0.03, 0.03], [1.96, 0.001, 0.001, 0.03]],
    날개: [[0.2, -1.55, 1.2, 0.0, 0.07], [0.75, -0.5, 1.26, -0.01, 0.055], [1.3, 0.48, 1.4, -0.03, 0.035], [1.74, 1.24, 1.66, -0.05, 0.012]],
    앞날개: [[0.12, -2.1, -1.8, -0.02, 0.02], [0.42, -1.8, -1.66, 0.0, 0.008]],
    꼬리: [[0, 0.4, 1.5, 0, 0.04], [0.4, 0.98, 1.66, 0, 0.026], [0.8, 1.5, 1.86, 0, 0.01]], 꼬리각: 0.3,
  },
};
// 날개의 x 자리에서 앞뒤 몇 대 몇 사이를 덮는 조각
function 날개조각(날개, x, 앞쪽, 뒤쪽, 두께더함) {
  let i = 0;
  while (i < 날개.length - 2 && 날개[i + 1][0] < x) i++;
  const a = 날개[i], b = 날개[i + 1], t = (x - a[0]) / (b[0] - a[0]), v = a.map((값, k) => 값 + (b[k] - 값) * t);
  return [x, v[1] + (v[2] - v[1]) * 앞쪽, v[1] + (v[2] - v[1]) * 뒤쪽, v[3], v[4] + 두께더함];
}

// 설계도를 보고 기체 조각을 모은다. 한 번 만든 모양은 기억해 두고 다시 쓴다
const 기체모양들 = {};
function 기체모양(이름) {
  if (기체모양들[이름]) return 기체모양들[이름];
  const 설계 = 설계들[이름], { 흰색, 회색, 포인트 } = 설계.색, 날개 = 설계.날개, [끝x, 끝앞, 끝뒤, 끝y] = 날개[날개.length - 1], 끝z = (끝앞 + 끝뒤) / 2;
  const 어두움 = "#2b3040", 쇠 = "#9aa2b0", 검은쇠 = "#4a4e58", 구리 = "#b07a50";
  const 빛색 = 이름 === "은하벌" ? "#ffb020" : 포인트;
  const 상자 = new THREE.BoxGeometry(1, 1, 1), 눕 = Math.PI / 2;
  const 관 = (r1, r2, h, 칸 = 24, 열림 = false) => new THREE.CylinderGeometry(r1, r2, h, 칸, 1, 열림);
  const 몸 = [], 쇠붙이 = [], 등 = [];

  // 몸통: 뾰족한 코에서 납작하게 넓어졌다가 엔진 사이로 모인다
  몸.push([이어붙이기(설계.몸, 36), 놓는법(0, 0, 0), 흰색]);
  // 등줄기와 배 아래의 장갑판
  몸.push([이어붙이기([[-0.1, 0.02, 0.02, 0.28], [0.1, 0.13, 0.09, 0.28, 3], [0.7, 0.15, 0.12, 0.27, 3], [1.2, 0.09, 0.08, 0.22, 3], [1.35, 0.01, 0.01, 0.18]], 20), 놓는법(0, 0, 0), 포인트]);
  몸.push([이어붙이기([[-1.5, 0.02, 0.02, -0.15], [-1.2, 0.16, 0.06, -0.16, 3], [0.2, 0.26, 0.1, -0.2, 4], [0.9, 0.2, 0.08, -0.17, 4], [1.1, 0.02, 0.02, -0.14]], 20), 놓는법(0, 0, 0), 회색]);
  쇠붙이.push([관(0.014, 0.004, 0.5, 8), 놓는법(0, -0.055, 설계.몸[0][0] - 0.2, -눕), 쇠]); // 코끝 안테나

  for (const 쪽 of [-1, 1]) {
    // 주 날개: 뒤로 젖혀졌다가 끝에서 살짝 내려간다
    몸.push([날개만들기(날개, 쪽), 놓는법(0, 0, 0), 흰색]);
    // 날개 위의 포인트 색 띠와 어두운 조종면
    몸.push([날개만들기([날개조각(날개, 0.98, 0, 0.4, 0.014), 날개조각(날개, 1.16, 0, 0.42, 0.016)], 쪽), 놓는법(0, 0, 0), 포인트]);
    몸.push([날개만들기([날개조각(날개, 0.9, 0.92, 1.12, -0.03), 날개조각(날개, 끝x - 0.16, 0.76, 1.12, -0.007)], 쪽), 놓는법(0, 0, 0), 어두움]);
    // 앞쪽의 작은 날개
    몸.push([날개만들기(설계.앞날개, 쪽), 놓는법(0, 0, 0), 포인트]);
    // 비스듬한 꼬리날개
    몸.push([날개만들기(설계.꼬리, 1), 놓는법(쪽 * 0.5, 0.24, 0, 0, 0, 눕 - 쪽 * 설계.꼬리각), 포인트]);
    // 엔진통: 앞에는 공기 흡입구, 뒤에는 노즐
    몸.push([이어붙이기([[-0.52, 0.22, 0.17, 0, 4], [-0.42, 0.26, 0.21, 0, 4], [0.1, 0.285, 0.26, 0, 3.2], [0.7, 0.285, 0.275, 0.01, 2.6], [1.2, 0.26, 0.26, 0.02, 2.1], [1.32, 0.245, 0.245, 0.02]], 30), 놓는법(쪽 * 0.52, 0, 0), 흰색]);
    몸.push([이어붙이기([[0.28, 0.3, 0.285, 0.005, 3], [0.46, 0.3, 0.29, 0.005, 2.9]], 30), 놓는법(쪽 * 0.52, 0, 0), 포인트]);
    쇠붙이.push([이어붙이기([[-0.53, 0.225, 0.175, 0, 4], [-0.5, 0.19, 0.14, 0, 4], [-0.2, 0.12, 0.1, 0, 3]], 30), 놓는법(쪽 * 0.52, 0, 0), 검은쇠]);
    for (let i = -1; i <= 1; i++) 쇠붙이.push([상자, 놓는법(쪽 * 0.52 + i * 0.1, 0, -0.42, 0, 0, 0, 0.015, 0.3, 0.16), 쇠]);
    // 노즐: 겹겹의 고리와 꽃잎 모양 날
    for (const [z, r, 색] of [[1.34, 0.255, 검은쇠], [1.4, 0.25, 구리], [1.45, 0.24, 검은쇠]]) 쇠붙이.push([new THREE.TorusGeometry(r, 0.022, 8, 36), 놓는법(쪽 * 0.52, 0.02, z), 색]);
    쇠붙이.push([관(0.235, 0.19, 0.3, 32, true), 놓는법(쪽 * 0.52, 0.02, 1.55, -눕), 검은쇠]);
    for (let i = 0; i < 14; i++) {
      const 각 = (i / 14) * Math.PI * 2;
      쇠붙이.push([상자, 놓는법(쪽 * 0.52, 0.02, 1.6, 0, 0, 각).multiply(놓는법(0, 0.228, 0, 0.16, 0, 0, 0.082, 0.014, 0.3)), i % 2 ? 쇠 : 구리]);
    }
    // 날개 끝 센서, 배관, 통풍구, 작은 추진기
    쇠붙이.push([관(0.035, 0.05, 0.95, 14), 놓는법(쪽 * (끝x + 0.02), 끝y, 끝z - 0.18, -눕), 검은쇠], [new THREE.ConeGeometry(0.035, 0.22, 14), 놓는법(쪽 * (끝x + 0.02), 끝y, 끝z - 0.76, -눕), 쇠]);
    쇠붙이.push([관(0.022, 0.022, 0.9, 8), 놓는법(쪽 * 0.27, 0.235, 0.62, 눕), 구리], [관(0.016, 0.016, 0.75, 8), 놓는법(쪽 * 0.32, 0.2, 0.66, 눕), 쇠]);
    for (let i = 0; i < 5; i++) 쇠붙이.push([상자, 놓는법(쪽 * 0.52, 0.275, 0.62 + i * 0.075, 0.5, 0, 0, 0.26, 0.012, 0.05), 검은쇠]);
    쇠붙이.push([관(0.03, 0.045, 0.06, 12), 놓는법(쪽 * 0.27, 0.05, -1.28, 0, 0, 쪽 * -1.3), 검은쇠]);
    쇠붙이.push([관(0.026, 0.03, 0.8, 12), 놓는법(쪽 * 0.98, -0.1, 0.0, -눕), 쇠], [관(0.045, 0.045, 0.3, 12), 놓는법(쪽 * 0.98, -0.1, 0.3, -눕), 검은쇠]);

    // 빛나는 부품: 옆구리 띠, 날개 끝 등, 엔진 통풍구의 푸른 빛
    등.push([상자, 놓는법(쪽 * 0.345, 0.06, -0.55, 0, 쪽 * -0.11, 0, 0.012, 0.02, 0.62), 밝은색(빛색, 3)]);
    등.push([상자, 놓는법(쪽 * 0.802, 0.0, 0.35, 0, 0, 0, 0.012, 0.03, 0.4), 밝은색(빛색, 2.6)]);
    for (let i = 0; i < 3; i++) 등.push([상자, 놓는법(쪽 * 0.52, 0.262, 1.05 + i * 0.06, 0, 0, 0, 0.16, 0.012, 0.022), 밝은색("#5ab8ff", 4)]);
  }
  // 조종석 뒤와 등 위의 작은 장비들
  for (const [x, y, z, a, b, c, 색] of [[0, 0.385, 0.35, 0.1, 0.05, 0.22, 어두움], [0.07, 0.39, 0.72, 0.06, 0.04, 0.12, 쇠], [-0.07, 0.37, 0.8, 0.05, 0.05, 0.1, 구리], [0, 0.33, 1.05, 0.08, 0.06, 0.12, 어두움]]) 쇠붙이.push([상자, 놓는법(x, y, z, 0, 0, 0, a, b, c), 색]);
  // 조종석 유리틀
  for (const z of [-0.98, -0.62, -0.28]) 쇠붙이.push([new THREE.TorusGeometry(0.2, 0.013, 6, 20, Math.PI), 놓는법(0, 0.15, z, 0, 0, 0, 1 - (z < -0.9 ? 0.25 : 0), z < -0.9 ? 0.62 : 0.98, 1), 어두움]);

  return (기체모양들[이름] = { 몸: 합치기(몸), 쇠붙이: 합치기(쇠붙이), 등: 합치기(등), 깜빡이: [끝x + 0.04, 끝y + 0.02, 끝뒤 + 0.04] });
}

const 유리재질 = new THREE.MeshStandardMaterial({ color: 0x0c1a30, roughness: 0.03, metalness: 0.95, envMapIntensity: 3, emissive: 0x0a2a50, emissiveIntensity: 0.25 });
const 유리모양 = new THREE.SphereGeometry(0.2, 32, 20), 노즐모양 = new THREE.CircleGeometry(0.2, 32), 등알모양 = new THREE.SphereGeometry(0.03, 10, 8);
// 기체 한 대를 만든다. 우주에서도 격납고에서도 같은 모델을 쓴다
function 기체짓기(이름) {
  const 모양 = 기체모양(이름), 기체 = new THREE.Group();
  for (const [부분, 재질] of [["몸", 기체재질], ["쇠붙이", 쇠재질], ["등", 등재질]]) {
    const m = new THREE.Mesh(모양[부분], 재질);
    m.castShadow = m.receiveShadow = 품질.그림자 > 0 && 재질 !== 등재질;
    기체.add(m);
  }
  기체.유리 = new THREE.Mesh(유리모양, 유리재질);
  기체.유리.scale.set(0.98, 0.95, 2.9);
  기체.유리.position.set(0, 0.15, -0.62);
  기체.add(기체.유리);

  // 노즐 속의 뜨거운 불빛
  for (const [x, y] of 분사구) {
    const 속 = new THREE.Mesh(노즐모양, 노즐재질);
    속.position.set(x, y, 1.5);
    기체.add(속);
  }
  // 왼쪽은 빨강, 오른쪽은 초록 항법등 (진짜 비행기와 같다)
  기체.깜빡이 = [-1, 1].map((쪽) => {
    const 등알 = new THREE.Mesh(등알모양, new THREE.MeshBasicMaterial({ fog: false }));
    const [x, y, z] = 모양.깜빡이;
    등알.position.set(쪽 * x, y, z);
    등알.빛 = 색깔(쪽 < 0 ? "#ff2a30" : "#30ff70");
    기체.add(등알);
    return 등알;
  });
  return 기체;
}
// 우주에서 타는 우주선을 바꾼다
function 우주선고르기(이름) {
  if (우주선기체) 우주선모델.remove(우주선기체);
  우주선기체 = 기체짓기(이름);
  우주선유리 = 우주선기체.유리;
  깜빡이등 = 우주선기체.깜빡이;
  우주선모델.add(우주선기체);
}
우주선고르기(기지.우주선);

{
  // 보호막: 육각형 그물이 흐르는 얇은 막
  우주선방패 = new THREE.Mesh(new THREE.SphereGeometry(2.45, 48, 32), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: 색깔("#4ab8ff") }, uHit: { value: 0 } },
    vertexShader: "varying vec3 vP, vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vP = position / 2.45; vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying vec3 vP, vN, vV; uniform float uTime, uHit; uniform vec3 uColor;
      float hexEdge(vec2 p) { p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
      float grid(vec2 u) { vec2 r = vec2(1.0, 1.7320508), h = r * 0.5, a = mod(u, r) - h, b = mod(u - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; return smoothstep(0.42, 0.5, hexEdge(g)); }
      void main() {
        float f = pow(1.0 - abs(dot(vN, vV)), 2.6); vec2 u = vec2(atan(vP.x, -vP.z) * 3.2, asin(clamp(vP.y, -1.0, 1.0)) * 3.6) * 1.6;
        float wave = smoothstep(0.25, 0.0, abs(fract(vP.z * 0.5 - uTime * 0.35) - 0.5)); float g = grid(u) * (0.1 + wave * 0.5 + f);
        gl_FragColor = vec4(uColor * (f * 1.5 + g * 0.55 + uHit * (0.6 + g)), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  우주선방패.renderOrder = 6;
  우주선모델.add(우주선방패);
  세상.add(우주선모델);
}

// 공의 가장자리만 빛나게 하는 재질
function 테두리빛(색, 세기, 밝기) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: 색깔(색) }, uPower: { value: 세기 }, uGain: { value: 밝기 }, uNoise: { value: 잡음그림 } },
    vertexShader: "varying float vRim; varying vec3 vP; uniform float uPower; void main() { vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vRim = pow(1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))), uPower); gl_Position = projectionMatrix * p; }",
    fragmentShader: 잡음코드 + "varying float vRim; varying vec3 vP; uniform vec3 uColor; uniform float uGain; void main() { float r = ridge(vP * 5.0, 4); gl_FragColor = vec4(uColor * (vRim + 0.04 + 0.5 * smoothstep(0.6, 0.9, r)) * uGain, 1.0); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

// ---------- 포탈 ----------
const 포탈모델 = new THREE.Group();
{
  const 틀목록 = [[new THREE.TorusGeometry(4.35, 0.2, 14, 96), 놓는법(0, 0, 0), "#8a8fa8"]], 등목록 = [];
  for (let i = 0; i < 12; i++) {
    const 각 = (i / 12) * Math.PI * 2;
    틀목록.push([new THREE.BoxGeometry(0.75, 0.42, 0.55), 놓는법(0, 0, 0, 0, 0, 각).multiply(놓는법(0, 4.45, 0)), i % 3 ? "#5a5f78" : "#c0c6e0"]);
    등목록.push([new THREE.BoxGeometry(0.4, 0.08, 0.6), 놓는법(0, 0, 0, 0, 0, 각).multiply(놓는법(0, 4.2, 0)), 밝은색("#b070ff", 5)]);
  }
  포탈모델.틀 = new THREE.Group();
  포탈모델.틀.add(new THREE.Mesh(합치기(틀목록), 금속재질({}, { 크기: 0.3, 사라짐: false })), new THREE.Mesh(합치기(등목록), 등재질));
  포탈모델.막 = new THREE.Mesh(new THREE.CircleGeometry(4.25, 64), new THREE.ShaderMaterial({
    uniforms: { uNoise: { value: 잡음그림 }, uTime: { value: 0 } },
    vertexShader: "varying vec2 vP; void main() { vP = position.xy / 4.25; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: 잡음코드 + `varying vec2 vP; uniform float uTime;
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x), deep = 1.0 / (r + 0.16); // 안으로 빨려 들어가는 굴
        vec2 w = vec2(cos(a + deep * 1.1 - uTime * 0.8), sin(a + deep * 1.1 - uTime * 0.8));
        float f = fbm(vec3(w * 2.2, deep * 1.6 + uTime * 1.4), 5), v = ridge(vec3(w * 3.0, deep * 2.2 + uTime * 2.0), 4);
        vec3 c = mix(vec3(0.10, 0.02, 0.35), vec3(0.55, 0.18, 1.0), smoothstep(0.35, 0.7, f)) + vec3(0.35, 0.85, 1.0) * smoothstep(0.55, 0.85, v) * 1.6;
        c += vec3(0.9, 0.75, 1.0) * exp(-r * 6.0) * 5.0 + vec3(0.6, 0.25, 1.0) * pow(r, 9.0) * 3.5;
        gl_FragColor = vec4(c * 1.3, smoothstep(1.0, 0.94, r));
      }`,
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
  }));
  포탈모델.add(포탈모델.틀, 포탈모델.막);
  포탈모델.visible = false;
  세상.add(포탈모델);
}
