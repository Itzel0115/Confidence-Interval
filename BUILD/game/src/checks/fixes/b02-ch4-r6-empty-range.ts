/* B02：第四章 R6 正確人數本來就是 0，上緣選 0.2（空區間）不能碰巧過關。 */
import { setSp4Truth } from '../../chapters/ch4/data'
import { taskR6 } from '../../chapters/ch4/tasks'
import { must, same } from '../harness'
import type { Check } from '../harness'
import { blocks, submit } from './_util'

export default [
  {
    name: '修正 B02：第四章 R6 上緣選 0.2（空區間）或直接填 0 都退回，正解與別種寫法照樣過',
    run: (ctx) => {
      setSp4Truth(JSON.parse(ctx.file('public/data/sp4_truth.json')))
      for (const n of [600, 280, 279, 150, 133]) {
        const t = taskR6(n)
        same(submit(t, blocks(t), undefined, 'blocks').status, 'ok', `${n} 列 正解`)
        const bad = submit(t, blocks(t, { hi: '0.2' }), undefined, 'blocks')
        same(bad.status, 'rejected', `${n} 列 上緣 0.2`)
        must(bad.message?.includes('上緣跟下緣一樣'), `${n} 列 提示：${bad.message}`)
        same(submit(t, 'mid_cnt <- 0\nmax_gap <- max(abs(diff(kestrel_cap$kestrel_score)))').status, 'rejected', `${n} 列 直接填 0`)
        same(submit(t, 's <- kestrel_cap$kestrel_score\nmid_cnt <- length(s[s > 0.2 & s < 0.6]) + sum(s == 0.2)\nmax_gap <- max(-diff(sort(s, decreasing = TRUE)))').status, 'ok', `${n} 列 自己的寫法`)
      }
    },
  },
] as Check[]
