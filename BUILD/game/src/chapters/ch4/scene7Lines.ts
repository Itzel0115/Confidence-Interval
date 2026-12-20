// CH4 場七：纜車下站和 23:10 照結果選哪幾句（CH4_spec/場七.md「會動到的程式」）。
// 只讀 harborRun 的結果和船上查過幾支攝影機，不改模擬、判定、存檔。工作站照這裡播，檢查也跑這裡。
import type { HarborResult } from './core'

/** 纜車下站：112 看先到月台的是哪台車（A_plat 灰車、B_plat 黑車哪個小）；
 *  clean（追兵發車後才到）播 113_CLEAN、114_CLEAN，否則艾達叫奧斯卡請班諾提早關門：113、113_ASK、113_BENNO、114。
 *  door 是車門合上時那一句；兩種寫法都接 114A。 */
export function funicularLines(h: Pick<HarborResult, 'A_plat' | 'B_plat' | 'clean'>) {
  const first = h.A_plat < h.B_plat ? 'CH4_112_GRAY' : 'CH4_112'
  return h.clean
    ? { first, before: ['CH4_113_CLEAN'], door: 'CH4_114_CLEAN', after: 'CH4_114A' }
    : { first, before: ['CH4_113', 'CH4_113_ASK', 'CH4_113_BENNO'], door: 'CH4_114', after: 'CH4_114A' }
}

/** 23:10：船上查過兩支以上攝影機，艾達自己看過羅許的人；不然她問奧斯卡。兩邊都接 116A */
export const callLines = (shipCams: number) => (shipCams >= 2 ? ['CH4_116_NOTICED', 'CH4_116A'] : ['CH4_116_ASK', 'CH4_116_SURE', 'CH4_116A'])
