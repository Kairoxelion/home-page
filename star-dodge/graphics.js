// =====================================================
//  그래픽 6/6 - 한 장면 그리기
//  물건마다 그리는 법, 카메라, 이벤트 분위기, 화면 크기
//  게임 규칙은 game.js에 있어요.
//
//  좌표: x = 좌우, y = 위아래, z = 앞뒤
//  우주선은 이 공간을 실제로 날아다니고, 카메라가 뒤를 따라갑니다.
// =====================================================

const 임시행렬 = new THREE.Matrix4(), 임시자리 = new THREE.Vector3(), 임시크기 = new THREE.Vector3();
const 임시회전 = new THREE.Quaternion(), 임시축 = new THREE.Vector3(), 임시색 = new THREE.Color();
const 위쪽 = new THREE.Vector3(0, 1, 0), 앞뒤축 = new THREE.Vector3(0, 0, 1);
const 온거리 = new THREE.Vector3();     // 원점을 옮기기 전까지 날아온 거리
let 보이는시간 = 0;
let 속도감 = 0;      // 포탈을 지날 때 1에 가까워진다
let 가속감 = 0;      // 부스트를 쓸 때 1에 가까워진다

const 색 = {
  흰: 색깔("#fff"), 불: 색깔("#ff7a20"), 노랑: 색깔("#ffd060"), 하늘: 색깔("#5cc8ff"),
  별똥: 색깔("#a8e8ff"), 경고: 색깔("#ff2848"), 잔상: 색깔("#8a6cff"), 보라: 색깔("#a050ff"),
  화염바위: 색깔("#3a2420"), 분열바위: 색깔("#8a6252"), 연기: 색깔("#6a625c"), 광물바위: 색깔("#5a6a78"),
};
const 안뜨거움 = new THREE.Color(0, 0, 0);

// ---------- 무리에 하나씩 놓기 ----------
function 놓기(어디, x, y, z, 회전, sx, sy, sz, 색값, 밝기 = 1) {
  if (어디.count >= 어디.최대) return;
  임시행렬.compose(임시자리.set(x, y, z), 회전, 임시크기.set(sx, sy, sz));
  어디.setMatrixAt(어디.count, 임시행렬);
  어디.setColorAt(어디.count, 임시색.copy(색값).multiplyScalar(밝기));
  어디.count++;
}
const 빛놓기 = (x, y, z, 크기, 색값, 밝기 = 1) => 놓기(무리.빛, x, y, z, 카메라.quaternion, 크기, 크기, 크기, 색값, 밝기);

// 화면에 보이지 않는 것은 그리지 않는다 (프러스텀 컬링)
const 보이는범위 = new THREE.Frustum(), 범위행렬 = new THREE.Matrix4(), 확인공 = new THREE.Sphere();
function 보이나(x, y, z, r) {
  확인공.center.set(x, y, z);
  확인공.radius = r;
  return 보이는범위.intersectsSphere(확인공);
}
// 바위는 화면에서 보이는 크기에 따라 자세한 모델과 간단한 모델을 골라 쓴다 (LOD)
function 바위놓기(모델, x, y, z, 회전, sx, sy, sz, 색값, 뜨거움 = 안뜨거움) {
  const r = Math.max(sx, sy, sz) * 1.3, 거리 = Math.hypot(x - 카메라.position.x, y - 카메라.position.y, z - 카메라.position.z);
  if (거리 - r > 시야거리) return;
  // 화면 밖이라도 가까우면 그림자를 드리우므로 남긴다
  if (거리 > 45 && !보이나(x, y, z, r)) return;
  const 보이는크기 = r / 거리, 단계들 = 바위무리[모델 % 바위가짓수];
  let 단계 = 보이는크기 > 0.075 ? 0 : 보이는크기 > 0.02 ? 1 : 2;
  while (단계 < 2 && 단계들[단계].count >= 단계들[단계].최대) 단계++;
  const 어디 = 단계들[단계];
  if (어디.count >= 어디.최대) return;
  어디.뜨거움.setXYZ(어디.count, 뜨거움.r, 뜨거움.g, 뜨거움.b);
  놓기(어디, x, y, z, 회전, sx, sy, sz, 색값);
}

// 우주선과의 거리가 목표거리에 가까워질수록 0에서 1로 커진다
function 가까움(m, 목표거리, 폭) {
  const 거리 = Math.hypot(m.x - 그릴우주선.x, m.y - 그릴우주선.y, m.z - 그릴우주선.z);
  return Math.max(0, Math.min(1, 1 - (거리 - 목표거리) / 폭));
}
const 무지개 = new THREE.Color(), 열색 = new THREE.Color();
let 그릴우주선 = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
const 돌모델 = (m) => (m.돌 ??= Math.floor(Math.random() * 바위가짓수)); // 바위마다 정해진 모양 하나

// ---------- 물건마다 그리는 법 ----------
const 물건화가 = {
  큰바위(m, 회전) { 바위놓기(돌모델(m), m.x, m.y, m.z, 회전, m.r * m.sx, m.r * m.sy, m.r * m.sz, m.색); },
  큰잔해(m, 회전) { if (보이나(m.x, m.y, m.z, m.r * 1.5)) 놓기(무리.잔해, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.흰, 0.8); },

  일반(m, 회전) { 바위놓기(돌모델(m), m.x, m.y, m.z, 회전, m.r * m.sx, m.r * m.sy, m.r * m.sz, m.색); },

  광물(m, 회전) {
    바위놓기(돌모델(m), m.x, m.y, m.z, 회전, m.r * 0.78, m.r * 0.78, m.r * 0.78, 색.광물바위);
    if (가까움(m, 시야거리 - 25, 5) <= 0 || !보이나(m.x, m.y, m.z, m.r * 1.5)) return;
    놓기(무리.수정, m.x, m.y, m.z, 회전, m.r * 0.72, m.r * 0.72, m.r * 0.72, 색.흰);
    const 반짝 = Math.pow(Math.max(0, Math.sin(m.나이 * 3 + m.sx * 20)), 12);
    if (반짝 > 0.05) 빛놓기(m.x, m.y + m.r * 0.6, m.z, m.r * 0.9 * 반짝, 색.별똥, 2);
  },

  분열(m, 회전) {
    // 갈라지기 직전에는 틈에서 나오는 빛이 밝아진다
    const 달아오름 = 가까움(m, m.분열거리, 60);
    바위놓기(돌모델(m), m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.분열바위, 열색.setRGB(5, 1.5, 0.3).multiplyScalar(0.6 + 달아오름 * 2));
    빛놓기(m.x, m.y, m.z, m.r * (1.7 + 달아오름), 색.불, 0.15 + 달아오름 * 0.5);
  },

  별똥별(m) {
    임시축.set(-m.vx, -m.vy, -m.vz).normalize();
    임시회전.setFromUnitVectors(위쪽, 임시축);
    놓기(무리.꼬리, m.x, m.y, m.z, 임시회전, m.r * 0.8, 28, m.r * 0.8, 색.별똥, 0.35);
    놓기(무리.꼬리, m.x, m.y, m.z, 임시회전, m.r * 0.4, 16, m.r * 0.4, 색.흰, 1.2);
    빛놓기(m.x, m.y, m.z, m.r * 3.2, 색.별똥, 1.6);
    빛놓기(m.x, m.y, m.z, m.r * 1.3, 색.흰, 6);
    if (Math.random() < 0.5) 파티클("불티", m.x, m.y, m.z, m.vx * 0.4 + 아무값(-4, 4), m.vy * 0.4 + 아무값(-4, 4), m.vz * 0.4 + 아무값(-4, 4), 0.5, 0.09, 색.별똥, 4);
  },

  잔상(m) {
    if (m.예고 <= 0) return; // 몸은 보이지 않는다
    const 깜빡 = 0.5 + 0.5 * Math.sin(m.나이 * 16);
    const 길이 = 시야거리 + 60;
    임시축.set(m.vx, m.vy, m.vz).normalize();
    임시회전.setFromUnitVectors(위쪽, 임시축);
    const x = m.x + 임시축.x * 길이 / 2, y = m.y + 임시축.y * 길이 / 2, z = m.z + 임시축.z * 길이 / 2;
    놓기(무리.예고길, x, y, z, 임시회전, m.r, 길이, m.r, 색.경고, 0.12 + 0.14 * 깜빡);
    놓기(무리.예고길, x, y, z, 임시회전, 0.1, 길이, 0.1, 색.경고, 2.5);
    // 우주선과 만날 것 같은 자리를 고리로 표시한다
    임시회전.setFromUnitVectors(앞뒤축, 임시축);
    놓기(무리.고리, m.표적.x, m.표적.y, m.표적.z, 임시회전, m.r + 1, m.r + 1, 1, 색.경고, 2);
  },

  화염(m, 회전) {
    바위놓기(돌모델(m), m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.화염바위, 열색.setRGB(7, 2.2, 0.4));
    빛놓기(m.x, m.y, m.z, m.r * 2.6, 색.불, 0.5 + Math.random() * 0.15);
    if (Math.random() < 0.7) {
      const d = 방향뽑기();
      파티클(Math.random() < 0.7 ? "불" : "불티", m.x + d.x * m.r, m.y + d.y * m.r, m.z + d.z * m.r, m.vx * 0.5 + d.x * 3, m.vy * 0.5 + d.y * 3, m.vz * 0.5 + d.z * 3, 아무값(0.4, 0.9), m.r * 아무값(0.3, 0.6), 색.불, 1.4);
    }
  },

  불길(m) {
    const 남음 = m.수명 / m.처음수명;
    빛놓기(m.x, m.y, m.z, m.r * (1.1 + 남음), 색.불, 남음 * 0.8);
    빛놓기(m.x, m.y, m.z, m.r * 남음, 색.노랑, 남음 * 1.6);
    if (!m.불꽃) {
      m.불꽃 = true;
      파티클("불", m.x, m.y, m.z, m.vx, m.vy, m.vz, m.수명, m.r * 1.5, 색.불, 1.1);
    }
  },

  잔해(m, 회전) {
    if (보이나(m.x, m.y, m.z, m.r * 1.5)) 놓기(무리.잔해, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.흰);
    if (Math.random() < 0.06) 반짝이튀기기(m.x, m.y + m.r * 0.4, m.z, 색.별똥, 5, 0.5); // 끊어진 전선의 불꽃
  },

  별(m, 회전) {
    놓기(무리.별, m.x, m.y, m.z, 회전, m.r, m.r, m.r, 색.흰);
    빛놓기(m.x, m.y, m.z, m.r * 2.4, 색.노랑, 0.4);
  },

  아이템(m) {
    const 이름 = m.아이템, 정보 = 아이템들[이름], 순위 = Object.keys(등급들).indexOf(정보.등급); // 일반 0 ~ 전설 3
    const [ax, ay, az, 빠르기] = 아이템회전[이름];
    임시회전.setFromAxisAngle(임시축.set(ax, ay, az).normalize(), m.나이 * 빠르기);
    const y = m.y + Math.sin(m.나이 * 2) * 0.35; // 둥실둥실
    const 숨쉬기 = 0.5 + 0.5 * Math.sin(m.나이 * 4);
    const 빛 = 이름 === "랜덤 아이템" ? 무지개.setHSL((m.나이 * 0.35) % 1, 0.9, 0.6) : 아이템색[이름];
    놓기(아이템무리[이름], m.x, y, m.z, 임시회전, m.r, m.r, m.r, 이름 === "랜덤 아이템" ? 빛 : 색.흰);
    if (이름 === "보호막") 놓기(무리.방패, m.x, y, m.z, 임시회전, m.r * 1.25, m.r * 1.25, m.r * 1.25, 빛, 0.35);
    빛놓기(m.x, y, m.z, m.r * (2.6 + 숨쉬기 * 0.5), 빛, 0.28);
    // 등급이 높을수록 고리와 도는 불빛이 많아지고, 영웅부터는 멀리서도 보이는 빛기둥이 선다
    const 테 = 등급색[정보.등급];
    for (let i = 0; i <= 순위; i++) {
      const 크기 = m.r * (1.75 + i * 0.28) + 숨쉬기 * 0.15;
      if (i < 3) 놓기(무리.얇은고리, m.x, y, m.z, 카메라.quaternion, 크기, 크기, 1, 테, 1.6 - i * 0.35);
      const 각 = m.나이 * 2.6 + (i / (순위 + 1)) * Math.PI * 2;
      빛놓기(m.x + Math.cos(각) * m.r * 1.9, y + Math.sin(각 * 1.3) * m.r, m.z + Math.sin(각) * m.r * 1.9, 0.5, 테, 4);
    }
    if (Math.random() < 0.25) {
      const d = 방향뽑기();
      파티클("빛", m.x + d.x * 2.6, y + d.y * 2.6, m.z + d.z * 2.6, -d.x * 1.5, -d.y * 1.5 + 1, -d.z * 1.5, 1.1, 0.16, 빛, 3);
    }
    if (순위 >= 2) {
      // 아이템을 가리지 않게 위와 아래로 나눠 세운다
      임시회전.identity();
      const 길이 = 30 + 순위 * 10;
      for (const 쪽 of [1, -1]) {
        const 가운데 = y + 쪽 * (m.r * 2.3 + 길이 / 2);
        놓기(무리.예고길, m.x, 가운데, m.z, 임시회전, 0.25 * 순위, 길이, 0.25 * 순위, 테, 0.12 + 숨쉬기 * 0.1);
        놓기(무리.예고길, m.x, 가운데, m.z, 임시회전, 0.06 * 순위, 길이, 0.06 * 순위, 테, 1.2);
      }
    }
  },

  포탈(m) {
    포탈모델.visible = true;
    포탈모델.position.set(m.x, m.y, m.z);
    포탈모델.quaternion.copy(m.향함);
    포탈모델.scale.setScalar(m.r / 4.25);
    포탈모델.틀.rotation.z = m.나이 * 0.4;
    포탈모델.막.material.uniforms.uTime.value = m.나이;
    빛놓기(m.x, m.y, m.z, m.r * 2.6, 색.보라, 0.35);
    for (let i = 0; i < 2; i++) { // 둘레에서 빨려 드는 빛 조각
      const 각 = Math.random() * 6.283, r = m.r * 아무값(1.1, 1.9);
      임시축.set(Math.cos(각), Math.sin(각), 0).applyQuaternion(m.향함);
      파티클("불티", m.x + 임시축.x * r, m.y + 임시축.y * r, m.z + 임시축.z * r, -임시축.x * r * 1.2, -임시축.y * r * 1.2, -임시축.z * r * 1.2, 0.8, 0.09, 색.보라, 5);
    }
  },
};

// ---------- 카메라 ----------
const 카메라방향 = new THREE.Quaternion();
const 느린속도 = new THREE.Vector3();   // 우주선 속도를 늦게 따라가는 값
const 기체각 = new THREE.Euler(0, 0, 0, "YXZ"), 보는방향 = new THREE.Quaternion(), 기체회전값 = new THREE.Quaternion();
const 자리계산 = new THREE.Vector3(), 여행 = new THREE.Vector3(), 둘러보기자리 = new THREE.Vector3(), 둘러보기회전 = new THREE.Quaternion(), 보기행렬 = new THREE.Matrix4();
let 둘러보기 = 1; // 1이면 시작 화면처럼 우주선 둘레를 천천히 도는 카메라, 0이면 뒤를 따라가는 카메라
let 뒤로 = 0;     // 부스트를 쓰면 카메라가 살짝 뒤처진다

// 보는 방향에 기울기를 더한 기체의 회전
function 기체회전구하기(s, 결과) {
  보는방향.setFromEuler(기체각.set(s.고도, s.방위, 0, "YXZ"));
  결과.setFromEuler(기체각.set(s.들림, s.틀기, s.기울기, "YXZ"));
  return 결과.premultiply(보는방향);
}
// 손으로 든 카메라처럼 부드럽게 흔들리는 값 (-1 ~ 1)
const 떨림값 = (줄, 빠르기) => (잡음(보이는시간 * 빠르기, 줄 * 7.7, 0) - 0.5) * 2;

function 카메라따라가기(장면, dt) {
  const { 우주선, 상태 } = 장면;
  const 비율 = (우주선.빠르기 - 설정.우주선속도) / Math.max(1, 설정.부스트속도 - 설정.우주선속도);
  가속감 += (Math.max(0, Math.min(1, 비율)) - 가속감) * (1 - Math.exp(-6 * dt));
  속도감 += ((상태 === "이동중" ? 1 : 장면.초공간 ? 0.6 : 0) - 속도감) * (1 - Math.exp(-5 * dt));
  const 멈춤 = 상태 === "대기" || 상태 === "끝";
  둘러보기 += ((멈춤 ? 1 : 0) - 둘러보기) * (1 - Math.exp(-(멈춤 ? 1.2 : 4.5) * dt));
  if (!멈춤 && 둘러보기 < 0.004) 둘러보기 = 0;
  뒤로 += (가속감 * 1.7 + 속도감 * 2.2 - 뒤로) * (1 - Math.exp(-3 * dt));

  // 방향: 우주선이 먼저 돌고 카메라가 조금 늦게 따라 돈다
  보는방향.setFromEuler(기체각.set(우주선.고도, 우주선.방위, 0, "YXZ"));
  카메라방향.slerp(보는방향, dt > 0 ? 1 - Math.exp(-5 * dt) : 1);
  // 위치: 속도가 바뀌는 순간 카메라가 살짝 뒤처졌다가 따라붙는다
  자리계산.set(우주선.vx, 우주선.vy, 우주선.vz);
  느린속도.lerp(자리계산, dt > 0 ? 1 - Math.exp(-3.5 * dt) : 1);
  자리계산.sub(느린속도).multiplyScalar(0.11);
  카메라.position.set(우주선.옆 * 0.5, 2.7 + 우주선.위 * 0.25, 10.8 + 뒤로).applyQuaternion(카메라방향);
  카메라.position.x += 우주선.x - 자리계산.x;
  카메라.position.y += 우주선.y - 자리계산.y;
  카메라.position.z += 우주선.z - 자리계산.z;

  // 흔들림: 부딪히면 크게, 빠르게 날면 아주 조금
  const 흔들 = Math.min(1, 장면.흔들림 * 2) ** 2 * 0.07 + 가속감 * 0.0022 + 속도감 * 0.006, 숨 = 0.0035;
  임시회전.setFromEuler(기체각.set(
    -0.07 + 떨림값(1, 22) * 흔들 + 떨림값(4, 0.5) * 숨, 떨림값(2, 22) * 흔들 + 떨림값(5, 0.4) * 숨, 우주선.기울기 * 0.22 + 떨림값(3, 18) * 흔들 * 0.7, "YXZ"));
  카메라.quaternion.copy(카메라방향).multiply(임시회전);

  // 시작 화면과 게임 오버: 영화처럼 우주선 둘레를 돈다
  if (둘러보기 > 0) {
    const 각 = 보이는시간 * 0.12 + 2.5, 세로 = 카메라.aspect < 1, 멀리 = (세로 ? 11 : 6.6) + Math.sin(보이는시간 * 0.17) * 0.8;
    둘러보기자리.set(Math.sin(각) * 멀리, 1.1 + Math.sin(보이는시간 * 0.13) * 1.3, Math.cos(각) * 멀리);
    자리계산.set(0, 세로 ? -2.6 : -1.1, 0);
    둘러보기회전.setFromRotationMatrix(보기행렬.lookAt(둘러보기자리, 자리계산, 위쪽));
    둘러보기자리.add(우주선);
    const t = 둘러보기 * 둘러보기 * (3 - 2 * 둘러보기);
    카메라.position.lerp(둘러보기자리, t);
    카메라.quaternion.slerp(둘러보기회전, t);
  }

  // 가속하면 시야가 넓어져서 빨라진 느낌이 난다
  const 기본시야 = 카메라.aspect < 1 ? 80 : 62; // 세로 화면은 더 넓게 본다
  const 시야 = Math.min(118, 기본시야 + 가속감 * 17 + 속도감 * 30);
  if (Math.abs(시야 - 카메라.fov) > 0.01) {
    카메라.fov = 시야;
    카메라.updateProjectionMatrix();
  }
  카메라.updateMatrixWorld();
  카메라.matrixWorldInverse.copy(카메라.matrixWorld).invert();
  보이는범위.setFromProjectionMatrix(범위행렬.multiplyMatrices(카메라.projectionMatrix, 카메라.matrixWorldInverse));
}

function 배경따라가기(장면, dt) {
  const { 우주선 } = 장면;
  const cam = 카메라.position;
  여행.copy(온거리).add(cam);
  하늘공.position.copy(cam);
  별층.position.copy(cam);
  // 별은 끝없이 멀어서 늘 제자리, 행성은 아주 조금, 소행성 띠와 구름은 더 많이 움직인다 (패럴랙스)
  const 밀림 = (값, 비율, 최대) => -최대 * Math.tanh((값 * 비율) / 최대);
  for (const 행성 of 보이는행성들) {
    행성.position.set(밀림(여행.x, 0.035, 170), 밀림(여행.y, 0.035, 170), 밀림(여행.z, 0.035, 170)).add(행성.제자리).add(cam);
    행성.공.rotation.y += dt * 0.006;
    for (const 부분 of [행성.공, 행성.대기]) if (부분.material.uniforms.uTime) 부분.material.uniforms.uTime.value = 보이는시간;
  }
  소행성띠.position.set(밀림(여행.x, 0.07, 200), 밀림(여행.y, 0.07, 200), 밀림(여행.z, 0.07, 200)).add(cam);
  소행성띠.rotation.y += dt * 0.002;
  for (const m of 소행성띠.무리들) m.count = Math.min(m.instanceMatrix.count, Math.round(분위기.먼바위 * 품질.먼바위 / 2));
  for (const 판 of 성운들) {
    판.position.set(밀림(여행.x, 0.1, 260), 밀림(여행.y, 0.1, 260), 밀림(여행.z, 0.1, 260)).add(판.제자리).add(cam);
    판.quaternion.copy(카메라방향).multiply(임시회전.setFromAxisAngle(앞뒤축, 판.돌림));
  }
  // 우주먼지는 우주선 속도만큼 길게 늘어난다
  const u = 먼지재질.uniforms, 칸 = 먼지칸 * 2, 칸2 = 구름칸 * 2;
  u.uCam.value.set(여행.x % 칸, 여행.y % 칸, 여행.z % 칸);
  u.uStreak.value.set(우주선.vx, 우주선.vy, 우주선.vz).multiplyScalar(0.03 + 가속감 * 0.045 + 속도감 * 0.35);
  u.uGain.value = 0.7 + 가속감 * 0.6 + 속도감 * 1.5 + 폭풍느낌 * 1.2;
  구름재질.uniforms.uCam.value.set(여행.x % 칸2, 여행.y % 칸2, 여행.z % 칸2);

  // 4스테이지에서는 커다란 항성이 해다
  if (분위기.행성 && 스테이지지금 === 4) 해방향.copy(분위기.행성.position).sub(cam).normalize();
  // 그림자는 우주선 앞쪽 둘레만 또렷하게 그린다
  const 앞으로 = 자리계산.set(0, 0, -16).applyQuaternion(카메라방향).add(임시자리.set(우주선.x, 우주선.y, 우주선.z));
  햇빛.target.position.copy(앞으로);
  햇빛.position.copy(앞으로).addScaledVector(해방향, 110);
  뒷빛.target.position.copy(cam);
  뒷빛.position.set(3, 5, 9).applyQuaternion(카메라방향).add(cam);
  해원반.position.copy(cam).addScaledVector(해방향, 1380);
  해원반.quaternion.copy(카메라.quaternion);
}

// ---------- 이벤트마다 다른 빛과 색 ----------
// 폭풍, 성운, 아이템 효과가 켜지면 화면 색, 빛, 안개가 부드럽게 바뀐다
let 폭풍느낌 = 0, 성운느낌 = 0, 스테이지지금 = 1, 번개 = 0, 번개쉬기 = 2;
const 느낌 = { 시간: 0, 차원: 0, 초공간: 0, 점수: 0, 자석: 0 }, 지금색조 = 색깔("#fff"), 지금바닥색 = 색깔("#000"), 이벤트색 = 색깔("#fff");
function 분위기그리기(장면, dt) {
  const 따라 = (지금, 목표, 빠르기) => 지금 + (목표 - 지금) * (1 - Math.exp(-빠르기 * dt));
  폭풍느낌 = 따라(폭풍느낌, 장면.폭풍중 ? 1 : 0, 1.6);
  성운느낌 = 장면.성운농도;
  느낌.시간 = 따라(느낌.시간, 장면.시간왜곡 ? 1 : 0, 5);
  느낌.차원 = 따라(느낌.차원, 장면.차원이동 ? 1 : 0, 6);
  느낌.초공간 = 따라(느낌.초공간, 장면.초공간 ? 1 : 0, 6);
  느낌.점수 = 따라(느낌.점수, 장면.점수증폭 ? 1 : 0, 5);
  느낌.자석 = 따라(느낌.자석, 장면.자석 ? 1 : 0, 5);
  이벤트색.set(분위기.폭풍.색);

  // 번개: 성운 속과 전기 폭풍에서 가끔 번쩍인다
  번개 *= Math.exp(-7 * dt);
  번개쉬기 -= dt;
  const 번개세기 = Math.max(폭풍느낌 * 분위기.폭풍.번개, 성운느낌 * 0.8);
  if (번개세기 > 0.05 && 번개쉬기 < 0) { 번개 = 아무값(0.5, 1) * 번개세기; 번개쉬기 = Math.random() < 0.4 ? 0.12 : 아무값(0.8, 3); }

  const 하늘 = 하늘공.material.uniforms;
  하늘.uTime.value = 보이는시간;
  하늘.uTint.value.set("#fff").lerp(임시색.copy(이벤트색).multiplyScalar(1.5).addScalar(0.25), 폭풍느낌 * 0.55);
  하늘.uGain.value = 1 - 성운느낌 * 0.3;
  하늘.uFlash.value.copy(이벤트색).lerp(색.흰, 0.4).multiplyScalar(번개 * 5);

  // 항성도 폭풍 때 출렁인다. 4스테이지에서는 플레어처럼 밝아진다
  const 출렁 = 1 + 폭풍느낌 * 0.18 * Math.sin(보이는시간 * 5) + (스테이지지금 === 4 ? 폭풍느낌 * 0.5 : 0);
  햇빛.intensity = 분위기.해세기 * 출렁 * (1 - 성운느낌 * 0.55);
  햇빛.color.set(분위기.해색).lerp(이벤트색, 폭풍느낌 * 0.35);
  if (분위기.행성.공.material.uniforms.uPower) 분위기.행성.공.material.uniforms.uPower.value = 출렁;
  하늘빛.intensity = 0.16 + 번개 * 2.5;
  뒷빛.intensity = 0.42 + 성운느낌 * 0.5 + 번개 * 1.2;

  // 안개: 먼 운석은 흐리게. 성운이 오면 훨씬 가까이까지 가려진다
  세상.fog.color.set(분위기.안개).lerp(임시색.set("#3a1a5c"), 성운느낌).lerp(임시색.copy(이벤트색).multiplyScalar(0.25), 폭풍느낌 * 0.5);
  섞기재질.uniforms.uMist.value = 성운느낌;
  섞기재질.uniforms.uMistCol.value.copy(세상.fog.color).multiplyScalar(1 + 번개 * 3);
  세상.fog.near = 120 - 폭풍느낌 * 40 - 성운느낌 * 85;
  세상.fog.far = (520 - 폭풍느낌 * 160) * (1 - 성운느낌) + 95 * 성운느낌;
  const 구름 = 구름재질.uniforms;
  구름.uCol.value.set(분위기.구름색).lerp(이벤트색, 폭풍느낌 * 0.6).multiplyScalar(1 + 번개 * 4);
  구름.uGain.value = (0.16 + 폭풍느낌 * 0.14 + 성운느낌 * 0.5) * 분위기.구름세기;
  먼지재질.uniforms.uColor.value.set(분위기.먼지).lerp(이벤트색, 폭풍느낌 * 0.7).lerp(아이템색["초공간 부스트"], 느낌.초공간 * 0.7);

  // 폭풍 때는 이벤트 색의 불티가 바람처럼 지나간다
  if (폭풍느낌 > 0.1 && Math.random() < 폭풍느낌 * 품질.파티클 / 12000) for (let i = 0; i < 3; i++) {
    임시축.set(아무값(-35, 35), 아무값(-20, 20), 아무값(-110, -50)).applyQuaternion(카메라방향);
    const s = 그릴우주선;
    파티클("불티", s.x + 임시축.x, s.y + 임시축.y, s.z + 임시축.z, 떨림값(8, 0.7) * 26, 떨림값(9, 0.7) * 18, 떨림값(10, 0.7) * 26, 1.8, 0.09, 이벤트색, 3);
  }

  // 화면 전체의 색감
  const u = 섞기재질.uniforms;
  지금색조.setRGB(1, 1, 1).lerp(임시색.copy(이벤트색).multiplyScalar(0.5).addScalar(0.62), 폭풍느낌 * 0.45)
    .lerp(임시색.setRGB(0.72, 1.12, 1.1), 느낌.시간 * 0.8).lerp(임시색.setRGB(0.86, 0.8, 1.35), 느낌.차원 * 0.8).lerp(임시색.setRGB(1.18, 0.98, 0.82), 느낌.초공간 * 0.7);
  u.uTint.value.copy(지금색조);
  지금바닥색.copy(이벤트색).multiplyScalar(폭풍느낌 * 0.018).add(임시색.copy(아이템색["차원 이동"]).multiplyScalar(느낌.차원 * 0.035)).add(임시색.copy(아이템색["점수 증폭기"]).multiplyScalar(느낌.점수 * 0.012));
  u.uLift.value.copy(지금바닥색);
  u.uSat.value = 1.06 - 느낌.시간 * 0.5 + 느낌.초공간 * 0.12;
  u.uAber.value = 0.004 + 속도감 * 0.05 + 가속감 * 0.012 + 느낌.시간 * 0.02 + 느낌.차원 * 0.03 + Math.min(1, 장면.흔들림 * 2) * 0.05;
  u.uVig.value = 0.3 + 느낌.시간 * 0.25 + 가속감 * 0.08;
  번쩍.세기 *= Math.exp(-9 * dt);
  u.uFlash.value = Math.min(0.12, 번쩍.세기 * 0.0016) + 번개 * 0.01;
  u.uFlashCol.value.copy(번쩍.색);
  폭발빛.color.copy(번쩍.색);
  폭발빛.intensity = 번쩍.세기 * 1.2;

  // 아지랑이는 노즐 바로 뒤, 충격파는 터진 자리
  const 노즐거리 = 카메라.position.distanceTo(임시자리.set(그릴우주선.x, 그릴우주선.y, 그릴우주선.z));
  분사구.forEach(([x, y, z], i) => { 자리계산.set(x, y, z + 1.2 + 가속감).applyMatrix4(우주선모델.matrixWorld); 화면자리(자리계산.x, 자리계산.y, 자리계산.z, u.uHeat.value[i]); });
  u.uHeatSize.value = 카메라.projectionMatrix.elements[5] * 0.5 * 1.5 / 노즐거리;
  u.uHeatPow.value = 우주선모델.visible ? 0.5 + 가속감 * 0.9 + 속도감 : 0;
  for (let i = 0; i < 3; i++) {
    const 칸 = u.uShock.value[i], s = 충격들[i];
    칸.w = 0;
    if (!s) continue;
    s.나이 += dt;
    const t = s.나이 / s.시간;
    if (t >= 1) continue;
    자리계산.set(s.x - 온거리.x, s.y - 온거리.y, s.z - 온거리.z);
    const 거리 = Math.max(4, 카메라.position.distanceTo(자리계산));
    if (화면자리(자리계산.x, 자리계산.y, 자리계산.z, 칸)) { 칸.z = (1 - (1 - t) ** 2) * s.크기 / 거리 * 카메라.projectionMatrix.elements[5] * 0.5; 칸.w = (1 - t) ** 1.5; }
  }
  while (충격들.length && 충격들[0].나이 >= 충격들[0].시간) 충격들.shift();
}

// 포탈이 화면 밖에 있으면 가장자리에 화살표로 알려 준다
const 화살표 = document.getElementById("arrow");
function 포탈화살표(포탈) {
  if (!포탈) { 화살표.hidden = true; return; }
  자리계산.set(포탈.x, 포탈.y, 포탈.z).applyMatrix4(카메라.matrixWorldInverse);
  const 뒤 = 자리계산.z > 0;
  let x = 자리계산.x, y = 자리계산.y;
  const 세로 = Math.abs(자리계산.z) * Math.tan((카메라.fov * Math.PI) / 360);
  const 안에있음 = !뒤 && Math.abs(x) < 세로 * 카메라.aspect * 0.92 && Math.abs(y) < 세로 * 0.9;
  화살표.hidden = 안에있음;
  if (안에있음) return;
  const 길이 = Math.hypot(x, y) || 1;
  x /= 길이; y /= 길이;
  화살표.style.left = 50 + x * 40 + "%";
  화살표.style.top = 50 - y * 34 + "%";
  화살표.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(-y, x)}rad)`;
}

// ---------- 한 장면 그리기 ----------
// 장면 = { 우주선, 물건들, 잔상들, 상태, 스테이지, 무적시간, 흔들림, 성운농도, 그리고 켜져 있는 효과들 }
const 물건회전 = new THREE.Quaternion();
function 장면그리기(장면, dt) {
  const { 우주선 } = 장면;
  그릴우주선 = 우주선;
  스테이지지금 = 장면.스테이지;
  보이는시간 += dt;
  점점.value = (점점.value + 0.618) % 1;
  for (const m of 모든무리) m.count = 0;
  포탈모델.visible = false;
  카메라따라가기(장면, dt);
  배경따라가기(장면, dt);

  for (const m of 장면.물건들) {
    물건회전.setFromAxisAngle(m.축, m.각도);
    물건화가[m.종류](m, 물건회전);
  }
  for (const g of 장면.잔상들) {
    물건회전.setFromAxisAngle(g.축, g.각도);
    놓기(무리.잔상, g.x, g.y, g.z, 물건회전, g.r, g.r, g.r, 색.잔상, (g.수명 / g.처음수명) * 0.4);
  }
  파편그리기(dt);

  // 반물질 폭탄의 빛은 우주선에서 사방으로 퍼진다
  폭발막.visible = !!장면.폭발;
  if (장면.폭발) {
    폭발막.position.set(우주선.x, 우주선.y, 우주선.z);
    폭발막.scale.setScalar(Math.max(0.1, 장면.폭발.반지름));
    폭발막.material.uniforms.uGain.value = 2.2 * (1 - 장면.폭발.반지름 / 장면.폭발.최대);
  }
  // 아이템을 얻으면 고리가 퍼지고, 자석을 켜면 고리가 모여든다
  for (const { 색: 파동색, 나이 } of 장면.파동들) {
    if (나이 < 0) continue;
    const 크기 = 1.5 + 나이 * 14;
    놓기(무리.얇은고리, 우주선.x, 우주선.y, 우주선.z, 카메라.quaternion, 크기, 크기, 1, 파동색, 1.8 * (1 - 나이 / 0.7));
  }
  if (장면.자석) for (let i = 0; i < 3; i++) {
    const t = (보이는시간 * 0.9 + i / 3) % 1, 크기 = 2 + (1 - t) * 4;
    놓기(무리.얇은고리, 우주선.x, 우주선.y, 우주선.z, 카메라.quaternion, 크기, 크기, 1, 아이템색["중력 자석"], t * 0.6);
  }
  if (장면.점수증폭 && Math.random() < 0.4) {
    const d = 방향뽑기();
    파티클("빛", 우주선.x + d.x * 2.2, 우주선.y + d.y * 1.4, 우주선.z + d.z * 2, 우주선.vx, 우주선.vy + 2, 우주선.vz, 0.7, 0.16, Math.random() < 0.5 ? 아이템색["점수 증폭기"] : 색.노랑, 3);
  }

  // 우주선
  우주선모델.position.set(우주선.x, 우주선.y, 우주선.z);
  우주선모델.quaternion.copy(기체회전구하기(우주선, 기체회전값));
  우주선모델.updateMatrixWorld();
  // 부딪힌 뒤 무적일 때는 깜빡인다 (막 출격했을 때는 깜빡이지 않는다)
  우주선모델.visible = 장면.상태 !== "끝" && (생존시간 < 1.6 || Math.floor(장면.무적시간 * 10) % 2 === 0);
  for (const 재질 of [기체재질, 쇠재질]) {
    재질.변수.uPhase.value = 느낌.차원 * 0.8;
    재질.변수.uTime.value = 보이는시간;
  }
  우주선유리.visible = 느낌.차원 < 0.5;
  const 막 = 우주선방패.material.uniforms;
  우주선방패.visible = 장면.방패있음;
  막.uTime.value = 보이는시간;
  const 깜빡 = Math.pow(Math.max(0, Math.sin(보이는시간 * 4)), 8) * 6 + 0.4;
  for (const 등알 of 깜빡이등) 등알.material.color.copy(등알.빛).multiplyScalar(깜빡);
  if (장면.차원이동) 빛놓기(우주선.x, 우주선.y, 우주선.z, 4.2, 아이템색["차원 이동"], 0.3);
  if (장면.초공간) 빛놓기(우주선.x, 우주선.y, 우주선.z, 5, 아이템색["초공간 부스트"], 0.4);
  엔진그리기(장면, dt);
  // 조준 표시: 관성까지 더해 지금 실제로 나아가는 길을 보여 준다
  if (장면.상태 === "게임중" && 우주선모델.visible) {
    임시축.set(우주선.vx, 우주선.vy, 우주선.vz).normalize();
    const { x, y, z } = 임시축;
    놓기(무리.고리, 우주선.x + x * 26, 우주선.y + y * 26, 우주선.z + z * 26, 카메라.quaternion, 1.2, 1.2, 1, 색.하늘, 0.45);
    놓기(무리.고리, 우주선.x + x * 60, 우주선.y + y * 60, 우주선.z + z * 60, 카메라.quaternion, 1.3, 1.3, 1, 색.하늘, 0.35);
  }
  분위기그리기(장면, dt);
  포탈화살표(장면.상태 === "게임중" && 장면.물건들.find((m) => m.종류 === "포탈"));
  별층.점.material.uniforms.uScale.value = 화질;

  for (const m of 모든무리) {
    m.visible = m.count > 0;
    if (!m.visible) continue;
    // 쓰는 만큼만 그래픽카드로 보낸다
    for (const [자료, 칸] of [[m.instanceMatrix, 16], [m.instanceColor, 3], [m.뜨거움, 3]]) if (자료) { 자료.updateRange.count = m.count * 칸; 자료.needsUpdate = true; }
  }
  파티클보내기();
  마지막손질(dt);
  다음하늘굽기(장면.스테이지);
}

// 게임 중에 처음 보는 모델이 나올 때 멈칫하지 않도록, 시작 전에 모든 모델을 한 번씩 그려 둔다
function 미리그리기() {
  const 숨은것 = [];
  세상.traverse((o) => { if (!o.visible) { o.visible = true; 숨은것.push(o); } });
  임시행렬.makeScale(0.001, 0.001, 0.001);
  for (const m of 모든무리) { m.setMatrixAt(0, 임시행렬); m.count = 1; }
  화면.setRenderTarget(큰그림);
  화면.render(세상, 카메라);
  화면.setRenderTarget(null);
  for (const o of 숨은것) o.visible = false;
}

// ---------- 화면 크기와 자동 화질 조절 ----------
let 화질 = Math.min(window.devicePixelRatio || 1, 품질.해상도);
function 화면맞추기() {
  const c = 화면.domElement;
  화면.setPixelRatio(화질);
  화면.setSize(c.clientWidth, c.clientHeight, false);
  판크기맞추기(c.width, c.height);
  카메라.aspect = c.clientWidth / Math.max(1, c.clientHeight);
  카메라.updateProjectionMatrix();
}
window.addEventListener("resize", 화면맞추기);

// 1초에 55번보다 느리게 그려지면 해상도를 조금씩 낮춰서 부드럽게 만든다
let 잰시간 = 0, 잰횟수 = 0;
function 화질조절(걸린시간) {
  if (걸린시간 > 0.25 || document.hidden) return; // 다른 탭에 다녀온 경우
  잰시간 += 걸린시간;
  잰횟수++;
  if (잰시간 < 1.5) return;
  if (잰횟수 / 잰시간 < 55 && 화질 > 0.55) {
    화질 = Math.max(0.55, 화질 * 0.85);
    화면맞추기();
  }
  잰시간 = 잰횟수 = 0;
}
