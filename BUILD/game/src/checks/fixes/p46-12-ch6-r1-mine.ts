/* P46-12：第六章 R1 程式後半段算玩家自己排的那一種，數字要等於座位圖面板（planEval）。 */
import { PLAN_GUESTS, REF_ALLOC, TOKENS, emptyAlloc, planEval } from '../../chapters/ch6/core'
import type { Alloc } from '../../chapters/ch6/core'
import { ch6Env, taskR1 } from '../../chapters/ch6/tasks'
import { Interp, numValue } from '../../rlab/rmini'
import { answers, fillTemplate } from '../../rlab/tasks'
import { must, same } from '../harness'
import type { Check } from '../harness'
import { afterError, blocks, submit } from './_util'

export default [
  {
    name: '修正 P46-12：第六章 R1 算玩家自己的排法，全部排法都等於座位圖面板',
    run: () => {
      let n = 0
      const rec = (i: number, left: number, a: Alloc) => {
        if (i < PLAN_GUESTS.length) {
          for (let k = 0; k <= left; k++) rec(i + 1, left - k, { ...a, [PLAN_GUESTS[i]]: k })
          return
        }
        const t = taskR1(a)
        const it = new Interp(new Map(ch6Env()))
        it.run(t.setup ?? '')
        it.run(fillTemplate(t.template, answers(t)))
        // 匯出的 .R 在非 UTF-8 語系也要能跑：中文只能出現在註解與字串裡
        const bare = fillTemplate(t.template, answers(t)).split('\n').map((l) => l.replace(/"[^"]*"|'[^']*'/g, '').replace(/#.*$/, '')).join('\n')
        must(!/[^\x00-\x7F]/.test(bare), `程式本體有非 ASCII 字元：${JSON.stringify(a)}`)
        const got = numValue(it.env.get('crash_mine'))
        if (left === TOKENS || JSON.stringify(a) === JSON.stringify(REF_ALLOC)) {
          same(got, null, '沒排或跟題目同一種就不另外算')
          return
        }
        const m = planEval(a)
        const dmg = numValue(it.env.get('dmg_mine'))
        must(got && dmg && Math.abs(got[0] - m.crash) < 1e-12 && Math.abs(dmg[0] - m.expDmg) < 1e-12, `${JSON.stringify(a)}：R ${got} / ${dmg}，面板 ${m.crash} / ${m.expDmg}`)
        n += 1
      }
      rec(0, TOKENS, emptyAlloc())
      const t = taskR1({ ...emptyAlloc(), D: 1, W: 4 })
      same(submit(t, blocks(t), ch6Env(), 'blocks').status, 'ok', '正解過關')
      must(submit(t, blocks(t, { q: '3' }), ch6Env(), 'blocks').status !== 'ok', '填錯照樣退回')
      same(afterError(t, 'p_k <- 1 - pbinom(2, 3:5, 0.9)\np_collapse <- 0.81 + p_k[1] * 0.18\nexp_dmg <- 5 * p_k[1] + 4.5', ch6Env()), '', '自由模式只寫目標變數，收尾也跑得動')
      return `${n} 種排法`
    },
  },
] as Check[]
