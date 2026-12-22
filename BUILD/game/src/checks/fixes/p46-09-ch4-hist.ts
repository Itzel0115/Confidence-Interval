/* P46-09：R6 直方圖的每一格跟投影片 S4 的校準圖同一種分法（左閉右開），兩邊人數相同。 */
import { setSp4Truth } from '../../chapters/ch4/data'
import { taskR6 } from '../../chapters/ch4/tasks'
import { runEchoed } from '../../rlab/judge'
import { Interp } from '../../rlab/rmini'
import { same } from '../harness'
import type { Check } from '../harness'

export default [
  {
    name: '修正 P46-09：第四章 R6 直方圖的十格人數等於投影片 S4 的校準圖',
    run: (ctx) => {
      const sp = JSON.parse(ctx.file('public/data/sp4_truth.json'))
      setSp4Truth(sp)
      const t = taskR6(600)
      const it = new Interp()
      it.run(t.setup ?? '')
      runEchoed(it, t.after as string)
      const bars = (it.plot as unknown as { layers: { heights: number[][] }[] }).layers[0].heights.map((h) => h[0])
      const cal = sp.kestrel.calibration.map((b: { n: number }) => b.n)
      same(bars, cal, '十格人數')
      return bars.join('、')
    },
  },
] as Check[]
