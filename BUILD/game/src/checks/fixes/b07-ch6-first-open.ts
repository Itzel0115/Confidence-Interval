/* B07：R3 的 first_open 跟她真的翻的順序一樣（羅許被認錯時先翻羅許）。 */
import { auditOrder, demoInit } from '../../chapters/ch6/core'
import { taskR3 } from '../../chapters/ch6/tasks'
import { must, same } from '../harness'
import type { Check } from '../harness'
import { blocks, submit } from './_util'
import { GUEST_SHORT } from '../../chapters/ch6/core'

export default [
  {
    name: '修正 B07：第六章 R3 的 first_open 等於她翻的第一個人；選錯最大最小照樣退回',
    run: () => {
      let boss = 0
      for (const k of [[3, 1, 1, 0, 0, 0], [3, 0, 1, 0, 1, 0], [0, 1, 1, 0, 1, 0], [0, 0, 0, 0, 1, 0], [1, 1, 1, 1, 1, 0], [0, 1, 0, 3, 1, 0]]) {
        const d = demoInit(k)
        const t = taskR3(d, 90)
        const j = submit(t, blocks(t), undefined, 'blocks')
        same(j.status, 'ok', `入帳 ${k}：${j.message ?? ''}`)
        const v = j.sandbox.env.get('first_open')
        same(v?.t === 'chr' ? v.v[0] : '', GUEST_SHORT[auditOrder(d.fl)[0]], `入帳 ${k} first_open`)
        if (d.fl.includes('R')) boss += 1
        if (d.fl.length > 1) same(submit(t, blocks(t, { fn: 'which.min' }), undefined, 'blocks').status, 'rejected', `入帳 ${k} which.min`)
      }
      must(boss > 0, '沒有測到羅許被認錯的局')
    },
  },
] as Check[]
