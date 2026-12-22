/* B09：盲查取整週 3,500 人時，提示說的是人手查不完，不是「從尾取」。 */
import { taskBlind } from '../../chapters/ch2/k31'
import { must, same } from '../harness'
import type { Check } from '../harness'
import { blocks, submit } from './_util'

export default [
  {
    name: '修正 B09：第二章盲查從頭取 3,500 份，提示是「一週查得完的是十四份」；從尾取照舊說排在最後',
    run: () => {
      const t = taskBlind(1, 0)
      const env = new Map(t.freshVars!)
      const all = submit(t, blocks(t, { k: '3500' }), env, 'blocks')
      same(all.status, 'rejected', '取 3,500')
      must(all.message?.includes('十四份') && !all.message.includes('排在最後'), `提示：${all.message}`)
      const id = t.blanks.find((b) => b.chips.some((c) => c.v === 'tail'))!.id
      must(submit(t, blocks(t, { [id]: 'tail' }), env, 'blocks').message?.includes('排在最後'), '從尾取的提示')
    },
  },
] as Check[]
