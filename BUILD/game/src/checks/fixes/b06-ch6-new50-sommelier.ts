/* B06（P46-14）：R2 的 new50 要跟晚宴上真的改門檻的結果一樣，侍酒師也算。 */
import { applyI3, demoInit } from '../../chapters/ch6/core'
import { taskR2 } from '../../chapters/ch6/tasks'
import { Interp, numValue } from '../../rlab/rmini'
import { solution } from '../../rlab/tasks'
import { same } from '../harness'
import type { Check } from '../harness'

export default [
  {
    name: '修正 B06：第六章 R2 的 new50 等於晚宴上問門檻之後多認錯的人數（五張存根的每一種入帳結果）',
    run: () => {
      let n = 0
      let withW = 0
      const rec = (k: number[], left: number) => {
        if (k.length === 6) {
          const t = taskR2(k)
          const it = new Interp()
          it.run(t.setup ?? '')
          it.run(solution(t))
          same(t.check(it, solution(t)), true, `入帳 ${k}`)
          const a = demoInit(k)
          same([numValue(it.env.get('m80'))![0], numValue(it.env.get('D80'))![0], numValue(it.env.get('new50'))![0]], [a.m, a.D, applyI3(a).m - a.m], `入帳 ${k}`)
          n += 1
          if (k[5] >= 3) withW += 1
          return
        }
        for (let i = 0; i <= left; i++) rec([...k, i], left - i)
      }
      rec([], 5)
      return `${n} 種，其中 ${withW} 種侍酒師滿三筆`
    },
  },
] as Check[]
