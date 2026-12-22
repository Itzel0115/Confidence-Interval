/* 工作 4：判題邊界。每一題拿參考解，在最後把某一個變數改成壞值再送出（自由模式），看過不過、訊息是什麼；另試空輸入與語法錯。 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Interp } from '@game/rlab/rmini'
import { judgeSubmission, runEchoed } from '@game/rlab/judge'
import { allItems, solution } from './common'
export async function main(ctx: any) {
  const res: any[] = []
  for (const x of allItems(ctx)) {
    const t = x.t
    if (!x.mainline) continue
    const env = x.env()
    if (t.setup) { const s = new Interp(env); runEchoed(s, t.setup); s.env.forEach((v, k) => env.set(k, v)) }
    const sol = solution(t)
    const vars = [...new Set([...sol.matchAll(/^\s*([\p{L}.][\p{L}\p{N}._]*)\s*(?:<-|=)\s/gmu)].map((m) => m[1]).concat([...sol.matchAll(/;\s*([a-z_]+)\s*<-/g)].map((m) => m[1])))]
    const go = (label: string, v: string, code: string) => {
      let r: any
      try { const j = judgeSubmission(t, 'free', new Map(env), null, code); r = { st: j.status, approx: j.approx, msg: j.message ?? '' } } catch (e) { r = { st: 'THROW', msg: String((e as Error).message) } }
      res.push({ ch: x.ch, id: x.id, variant: x.variant, tool: !!t.tool, v, label, ...r })
    }
    go('空白', '', ''); go('只有註解', '', '# 不會'); go('語法錯', '', sol + '\nx <- (1 + '); go('字串答案', '', '"答案"')
    const base = new Interp(new Map(t.freshVars ?? env)); runEchoed(base, sol)
    for (const v of vars) {
      const val: any = base.env.get(v)
      const isNum = val && (val.t === 'num' || val.t === 'lgl')
      const M: [string, string][] = [['NaN', `${v} <- 0 / 0`], ['Inf', `${v} <- Inf`], ['-Inf', `${v} <- -Inf`], ['負數', `${v} <- -1 * ${v}`], ['字串', `${v} <- "abc"`], ['NULL', `${v} <- NULL`], ['超出 1', `${v} <- 1.5`]]
      if (isNum) {
        const one = val.v.length === 1 ? `${v}` : `${v}[1]`
        M.push(['×100（百分比）', `${v} <- ${v} * 100`], ['1−x（方向反）', `${v} <- 1 - ${v}`], ['÷100', `${v} <- ${v} / 100`], ['+4e-4（近似內）', `${v} <- ${v} + 4e-4`], ['+6e-4（近似外）', `${v} <- ${v} + 6e-4`], ['+5e-7', `${v} <- ${v} + 5e-7`], ['+0.01', `${v} <- ${v} + 0.01`], ['第一格 NaN', `${one} <- 0 / 0`], ['四捨五入 2 位', `${v} <- round(${v}, 2)`], ['四捨五入 3 位', `${v} <- round(${v}, 3)`], ['多一格', `${v} <- c(${v}, 1)`])
      }
      for (const [l, c] of M) go(l, v, sol + '\n' + c)
    }
  }
  writeFileSync(join(ctx.out, 'edges.json'), JSON.stringify(res))
  console.log(`${res.length} 次送出；丟例外 ${res.filter((r) => r.st === 'THROW').length}；通過 ${res.filter((r) => r.st === 'ok').length}`)
}
