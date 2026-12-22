/* B04：round 與 sprintf 逢五取偶，跟真 R 一樣（期望值取自 R 4.3.3）。 */
import { Interp } from '../../rlab/rmini'
import { pct } from '../../logic/sp1'
import { same } from '../harness'
import type { Check } from '../harness'

const out = (code: string) => {
  const it = new Interp()
  it.run(code)
  return it.out.map((l) => l.text).join('\n')
}
export default [
  {
    name: '修正 B04：round、sprintf 剛好一半時取偶數，跟真 R 印的一樣；畫面上的百分比同一個寫法',
    run: () => {
      same(out('round(0.3125, 3)'), '[1] 0.312', 'round(0.3125, 3)')
      same(out('round(c(0.5, 1.5, 2.5, -2.5))'), '[1]  0  2  2 -2', 'round 到整數')
      same(out('round(c(0.15, 2.675, 0.18), 2)'), '[1] 0.15 2.67 0.18', 'round 兩位')
      same(out('cat(sprintf("%.1f %.3f %.2f", 31.25, 0.3125, 2.675))'), '31.2 0.312 2.67', 'sprintf')
      same(pct(0.3125, 1), '31.2%', '畫面上的百分比')
    },
  },
] as Check[]
