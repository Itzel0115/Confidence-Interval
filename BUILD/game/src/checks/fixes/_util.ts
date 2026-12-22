/* 修正回歸檢查共用的小工具。 */
import { judgeSubmission, runEchoed } from '../../rlab/judge'
import { Interp } from '../../rlab/rmini'
import type { RVal } from '../../rlab/rmini'
import { afterCode, answers, fillTemplate } from '../../rlab/tasks'
import type { RMode, RTask } from '../../rlab/tasks'
import type { Check } from '../harness'

/** 從某個環境接上題目的 setup，送出一段程式，回傳判定 */
export function submit(t: RTask, code: string, env: Map<string, RVal> = new Map(), mode: RMode = 'free') {
  const pre = new Interp(new Map(env))
  if (t.setup) pre.run(t.setup)
  return judgeSubmission(t, mode, pre.env, null, code)
}
/** 積木：只換指定的幾格，其餘用正解 */
export const blocks = (t: RTask, over: Record<string, string> = {}) => fillTemplate(t.template, { ...answers(t), ...over })
/** 過關之後遊戲自動接上的收尾，在真正的沙盒裡跑；回傳錯誤訊息（跑得動就是空字串） */
export function afterError(t: RTask, code: string, env: Map<string, RVal> = new Map()): string {
  const j = submit(t, code, env)
  if (j.status !== 'ok') return `沒過關：${j.message}`
  const r = runEchoed(j.sandbox, afterCode(t, j.sandbox, code))
  return r.ok ? '' : r.lines.filter((l) => l.kind === 'err').map((l) => l.text).join()
}
export default [] as Check[]
