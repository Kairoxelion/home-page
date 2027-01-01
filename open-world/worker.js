// 땅 계산은 시간이 걸려서, 화면이 끊기지 않게 뒤에서 따로 한다
import { 조각만들기 } from "./world.js";
onmessage = (e) => {
  const c = 조각만들기(e.data[0], e.data[1]);
  postMessage(c, [c.높이.buffer, c.덮개.buffer, c.물체들.buffer]);
};
