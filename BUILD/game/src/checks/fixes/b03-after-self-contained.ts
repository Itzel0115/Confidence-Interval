/* B03：自由模式只寫「目標」列出的變數，過關後自動接上的畫圖段也跑得動（匯出的 R 腳本才不會停在那一行）。 */
import { setSp4Truth, ch4Env } from '../../chapters/ch4/data'
import * as c4 from '../../chapters/ch4/tasks'
import { ch5Env, setSp5Data, sp5 } from '../../chapters/ch5/data'
import * as c5 from '../../chapters/ch5/tasks'
import { evidenceCards, tableOutcome } from '../../chapters/ch5/investigation'
import * as c6 from '../../chapters/ch6/tasks'
import { runEchoed } from '../../rlab/judge'
import { Interp, numValue } from '../../rlab/rmini'
import type { RVal } from '../../rlab/rmini'
import { solution } from '../../rlab/tasks'
import type { RTask } from '../../rlab/tasks'
import { same } from '../harness'
import type { Check } from '../harness'
import { afterError } from './_util'

/** 跑正解，把目標變數的值抄成數字：等於玩家只留下題目要的那幾個名字 */
function minimal(t: RTask, goals: string[], env: Map<string, RVal>): string {
  const it = new Interp(new Map(env))
  if (t.setup) it.run(t.setup)
  runEchoed(it, solution(t))
  return goals.map((g) => `${g} <- c(${numValue(it.env.get(g))!.join(', ')})`).join('\n')
}
export default [
  {
    name: '修正 B03：第四章 R1、R3，第五章 R5，第六章 R2、R6 的畫圖段不靠玩家的中間變數',
    run: (ctx) => {
      const j = (f: string) => JSON.parse(ctx.file(`public/data/${f}`))
      setSp4Truth(j('sp4_truth.json'))
      setSp5Data(j('sp5_truth.json'), j('ch5_script.json'))
      const cards = evidenceCards(sp5(), 'strong', true)
      const list: [RTask, string[], Map<string, RVal>][] = [
        [c4.taskR1(), ['p_upper', 'n_need'], ch4Env()],
        [c4.taskR3(), ['diff_fn', 'max_fp', 'ppv_worst'], ch4Env()],
        [c5.taskR5(tableOutcome(cards[0], cards[1])), ['post_two', 'post_one'], ch5Env()],
        [c5.taskR5(tableOutcome(cards[3], cards[2])), ['post_two', 'post_one'], ch5Env()],
        [c6.taskR2([3, 1, 1, 0, 0, 0]), ['m80', 'D80', 'new50'], c6.ch6Env()],
        [c6.taskR6(false), ['p_star', 'v_star', 'worst_die'], c6.ch6Env()],
        [c6.taskR6(true), ['p_star', 'v_star', 'worst_die'], c6.ch6Env()],
      ]
      for (const [t, goals, env] of list) same(afterError(t, minimal(t, goals, env), env), '', `${t.id} 只寫目標變數`)
    },
  },
] as Check[]
