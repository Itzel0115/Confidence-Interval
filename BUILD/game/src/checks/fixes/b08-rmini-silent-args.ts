/* B08：以前會安靜算錯的參數，現在跟真 R 一樣算或報錯（期望值取自 R 4.3.3）。 */
import { setSp4Truth } from '../../chapters/ch4/data'
import { taskR5 } from '../../chapters/ch4/tasks'
import { Interp, numValue } from '../../rlab/rmini'
import { must, near, same } from '../harness'
import type { Check } from '../harness'
import { blocks, submit } from './_util'

const val = (code: string) => {
  const it = new Interp()
  must(it.run(`r <- ${code}`), `${code} 跑不動：${it.out.map((l) => l.text).join()}`)
  return numValue(it.env.get('r'))!
}
const err = (code: string) => {
  const it = new Interp()
  must(!it.run(code), `${code} 應該報錯`)
  return it.out.map((l) => l.text).join()
}
export default [
  {
    name: '修正 B08：pnorm、pt、t.test、rep、seq、head、round 的參數不再被默默忽略；第四章 R5 選 pnorm 出專用提示',
    run: (ctx) => {
      must(/unused argument/.test(err('pnorm(4.2, meanlog = 1, sdlog = 0.1)')), 'pnorm 多的參數')
      near(val('pt(2, 5, lower.tail = FALSE)')[0], 0.05096973941492914, 'pt 上尾', 1e-9)
      near(val('t.test(c(1, 2, 3, 4, 6), mu = 2, alternative = "greater")$p.value')[0], 0.1177481801297214, 't.test 單尾', 1e-7)
      must(/只支援單一樣本/.test(err('t.test(c(1, 2, 3), c(2, 3, 4))')), 't.test 雙樣本')
      same(val('pnorm(0, mean = c(0, 1))').map((x) => Number(x.toFixed(6))), [0.5, 0.158655], 'pnorm 向量平均')
      same(val('rep(1:3, times = c(2, 0, 1))'), [1, 1, 3], 'rep times 向量')
      same(val('rep(1:3, length.out = 5)'), [1, 2, 3, 1, 2], 'rep length.out')
      same(val('rep(1:2, each = 2)'), [1, 1, 2, 2], 'rep each')
      same(val('seq(4)'), [1, 2, 3, 4], 'seq(4)')
      same(val('head(1:5, -2)'), [1, 2, 3], 'head 負數')
      same(val('tail(1:5, -2)'), [3, 4, 5], 'tail 負數')
      same(val('round(3.14159, digit = 2)'), [3.14], 'round digit')
      setSp4Truth(JSON.parse(ctx.file('public/data/sp4_truth.json')))
      const t = taskR5()
      for (const f of ['pnorm', 'dlnorm']) {
        const j = submit(t, blocks(t, { ln_fn: f }), undefined, 'blocks')
        same(j.status, 'error', `第一格選 ${f}`)
        must(j.message?.includes(f), `提示：${j.message}`)
      }
    },
  },
] as Check[]
