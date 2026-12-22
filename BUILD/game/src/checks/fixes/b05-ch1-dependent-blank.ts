/* B05（P13-32）：相依陷阱，先丟過籌碼時更新前後只差 0.0001，什麼都沒寫不能靠近似容差過關。 */
import { evKey } from '../../logic/sp1'
import { runEchoed } from '../../rlab/judge'
import { Interp } from '../../rlab/rmini'
import { initialEnv, platformBaseline, solution, taskDependent, taskFirstUpdate, taskOneClick } from '../../rlab/tasks'
import { must, same } from '../harness'
import type { Check } from '../harness'
import { submit } from './_util'

export default [
  {
    name: '修正 B05：第一章相依陷阱，空白或只有註解送出一律退回；正解與近似小數照樣過',
    run: (ctx) => {
      const EV = ['E2', 'E3', 'E4'] as const
      let n = 0
      for (const a of EV)
        for (const b of EV)
          for (const c of EV) {
            const sq = [...new Set([a, b, c])]
            const it = new Interp(initialEnv(ctx.sp1))
            runEchoed(it, platformBaseline())
            const acq: ('E1' | 'E2' | 'E3' | 'E4')[] = ['E1']
            for (const ev of sq) {
              acq.push(ev)
              const key = evKey(acq)
              const prev = evKey(acq.filter((e) => e !== ev))
              const trap = ev !== 'E4' && acq.includes('E2') && acq.includes('E3')
              const t = trap ? taskDependent(ctx.sp1, ev, key, prev, acq.includes('E4')) : acq.length === 2 ? taskFirstUpdate(ctx.sp1, ev, key, prev) : taskOneClick(ctx.sp1, ev, key)
              if (trap) {
                n += 1
                for (const code of ['', '# 目標', t.freeStart ?? '']) {
                  const r = submit(t, code, it.env)
                  same(r.status, 'rejected', `${sq.join('→')} 空白送出`)
                  must(r.message?.includes('還沒有重算'), `提示：${r.message}`)
                }
                same(submit(t, solution(t), it.env, 'blocks').status, 'ok', `${sq.join('→')} 正解`)
                const p = ctx.sp1.platform.posteriors[key]
                same(submit(t, `prob <- c(${p.A!.toFixed(4)}, ${p.B!.toFixed(4)}, ${p.C!.toFixed(4)})`, it.env).status, 'ok', `${sq.join('→')} 近似小數`)
              }
              if (t.setup) runEchoed(it, t.setup)
              runEchoed(it, solution(t))
            }
          }
      must(n > 0, '沒有走到相依陷阱')
      return `${n} 個順序`
    },
  },
] as Check[]
