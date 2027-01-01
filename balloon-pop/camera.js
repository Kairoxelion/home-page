// =====================================================
//  카메라 담당
//  1) 카메라를 켜고 끈다
//  2) 바로 전 사진과 지금 사진을 비교해 "어디가 움직였는지" 찾는다
//
//  화면을 바둑판처럼 작은 칸으로 나누고, 칸마다 밝기가
//  많이 달라졌으면 "움직인 칸"이라고 표시한다.
//  영상은 이 기기 안에서만 쓰고, 저장하거나 보내지 않는다.
// =====================================================

const 카메라 = {
  영상: document.getElementById("video"),
  스트림: null,
  켜짐: false,
  꺼졌을때: () => {}, // 카메라가 갑자기 빠졌을 때 게임이 할 일

  async 켜기() {
    if (this.켜짐) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("지원안함");
    this.스트림 = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    });
    this.스트림.getVideoTracks()[0].addEventListener("ended", () => { this.끄기(); this.꺼졌을때(); });
    this.영상.srcObject = this.스트림;
    try {
      await this.영상.play();
    } catch (오류) {
      this.끄기();
      throw 오류;
    }
    this.켜짐 = true;
  },

  끄기() {
    this.스트림?.getTracks().forEach((t) => t.stop());
    this.스트림 = null;
    this.영상.srcObject = null;
    this.켜짐 = false;
    움직임.잊기();
  },

  // 영상을 거울처럼 뒤집어서, 빈 곳 없이 가득 차게 그린다
  그리기(c, w, h) {
    const vw = this.영상.videoWidth, vh = this.영상.videoHeight;
    if (!vw) return false;
    const 배율 = Math.max(w / vw, h / vh);
    const sw = w / 배율, sh = h / 배율;
    c.save();
    c.translate(w, 0);
    c.scale(-1, 1);
    c.drawImage(this.영상, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h);
    c.restore();
    return true;
  },
};

const 움직임 = {
  가로: 0, 세로: 0, 칸: 10,   // 바둑판이 몇 칸인지, 한 칸의 크기
  지금: new Uint8Array(0),    // 1이면 움직인 칸, 0이면 가만히 있는 칸
  빛: new Float32Array(0),    // 반짝임을 그릴 때 쓰는 값 (서서히 사라진다)
  손댄칸: new Uint8Array(0),  // 마우스나 손가락이 지나간 칸
  이전밝기: null,
  이전영상시각: -1,
  카메라흔들림: false,
  흔들림남은: 0,

  도화지: document.createElement("canvas"),
  붓: null,

  크기맞추기(너비, 높이) {
    this.칸 = Math.max(너비, 높이) / 80;
    this.가로 = Math.round(너비 / this.칸);
    this.세로 = Math.round(높이 / this.칸);
    this.도화지.width = this.가로;
    this.도화지.height = this.세로;
    this.붓 ??= this.도화지.getContext("2d", { willReadFrequently: true });
    const 개수 = this.가로 * this.세로;
    this.지금 = new Uint8Array(개수);
    this.빛 = new Float32Array(개수);
    this.손댄칸 = new Uint8Array(개수);
    this.잊기();
  },

  잊기() {
    this.이전밝기 = null;
    this.이전영상시각 = -1;
    this.카메라흔들림 = false;
    this.흔들림남은 = 0;
    this.지금.fill(0);
    this.손댄칸.fill(0);
  },

  // 카메라에서 움직인 칸 찾기. 새 사진이 아직 없으면 false
  카메라로찾기(기준) {
    const 시각 = 카메라.영상.currentTime;
    if (시각 === this.이전영상시각) return false;
    if (!카메라.그리기(this.붓, this.가로, this.세로)) return false;
    this.이전영상시각 = 시각;

    const 점 = this.붓.getImageData(0, 0, this.가로, this.세로).data;
    const 개수 = this.지금.length;
    const 밝기 = new Float32Array(개수);
    for (let i = 0; i < 개수; i++) 밝기[i] = (점[i * 4] * 3 + 점[i * 4 + 1] * 6 + 점[i * 4 + 2]) / 10;

    const 이전 = this.이전밝기;
    this.이전밝기 = 밝기;
    if (!이전) return false;

    // 방이 통째로 밝아지거나 어두워진 만큼은 빼 준다
    let 평균차이 = 0;
    for (let i = 0; i < 개수; i++) 평균차이 += 밝기[i] - 이전[i];
    평균차이 /= 개수;

    let 움직인수 = 0;
    for (let i = 0; i < 개수; i++) {
      this.지금[i] = Math.abs(밝기[i] - 이전[i] - 평균차이) > 기준 ? 1 : 0;
      움직인수 += this.지금[i];
    }
    // 화면의 절반 가까이가 한꺼번에 변하면 손이 아니라 휴대폰이 흔들린 것
    // (한 번 흔들리면 잠깐 동안은 계속 흔들린다고 본다)
    if (움직인수 > 개수 * 0.4) this.흔들림남은 = 6;
    else if (this.흔들림남은 > 0) this.흔들림남은--;
    this.카메라흔들림 = this.흔들림남은 > 0;
    if (this.카메라흔들림) this.지금.fill(0);
    this.반짝이기();
    return true;
  },

  // 카메라 없이 할 때: 마우스나 손가락이 지나간 칸을 움직인 칸으로 쓴다
  손댄칸으로찾기() {
    this.지금.set(this.손댄칸);
    this.손댄칸.fill(0);
    this.반짝이기();
    return true;
  },

  반짝이기() {
    for (let i = 0; i < this.빛.length; i++) this.빛[i] = this.지금[i] ? 1 : this.빛[i] * 0.6;
  },

  // (x1, y1)에서 (x2, y2)까지 지나간 길을 칠한다
  길칠하기(x1, y1, x2, y2, 반지름) {
    const 걸음 = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / this.칸) + 1;
    for (let k = 0; k <= 걸음; k++) {
      this.둥글게(x1 + ((x2 - x1) * k) / 걸음, y1 + ((y2 - y1) * k) / 걸음, 반지름, (i) => { this.손댄칸[i] = 1; });
    }
  },

  // 동그라미 안에서 움직인 칸이 얼마나 되는지: 0(없음) ~ 1(전부)
  얼마나(x, y, 반지름) {
    let 전체 = 0, 움직인 = 0;
    this.둥글게(x, y, 반지름, (i) => { 전체++; 움직인 += this.지금[i]; });
    return 전체 ? 움직인 / 전체 : 0;
  },

  // 동그라미 안에 있는 칸마다 할일을 한 번씩 한다
  둥글게(x, y, 반지름, 할일) {
    const 칸 = this.칸;
    const 끝줄 = Math.min(this.세로 - 1, Math.floor((y + 반지름) / 칸));
    const 끝칸 = Math.min(this.가로 - 1, Math.floor((x + 반지름) / 칸));
    for (let 줄 = Math.max(0, Math.floor((y - 반지름) / 칸)); 줄 <= 끝줄; 줄++) {
      for (let 열 = Math.max(0, Math.floor((x - 반지름) / 칸)); 열 <= 끝칸; 열++) {
        if (Math.hypot((열 + 0.5) * 칸 - x, (줄 + 0.5) * 칸 - y) <= 반지름) 할일(줄 * this.가로 + 열);
      }
    }
  },
};
