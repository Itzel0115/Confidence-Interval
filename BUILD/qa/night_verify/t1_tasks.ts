/* 工作 1：每一題的參考解與所有積木組合，rmini 跑一次、把同一段程式寫出去給真的 R 跑。 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Interp } from '@game/rlab/rmini'
import { judgeSubmission, runEchoed } from '@game/rlab/judge'
import { allItems, answers, blankIds, fillTemplate, flat, solution, templateFor, afterCode } from './common'
import type { Ctx } from './common'

export async function main(ctx: Ctx) {
  const items = allItems(ctx)
  mkdirSync(join(ctx.out, 'pre'), { recursive: true })
  const pres = new Map<string, string>()
  const prog: string[] = []
  const js: any[] = []
  const table: any[] = []
  const outText = (ls: { kind: string; text: string }[]) => ls.filter((l) => l.kind === 'out').map((l) => l.text)
  const emit = (id: string, preR: string, code: string) => {
    let k = pres.get(preR)
    if (!k) { k = `p${pres.size}`; pres.set(preR, k); writeFileSync(join(ctx.out, 'pre', `${k}.R`), preR + '\n') }
    prog.push(`@@@ID ${id}`, `@@@PRE ${k}`, '@@@CODE', code)
  }
  const snap = (it: Interp) => { const o: any = {}; it.env.forEach((v, k) => (o[k] = flat(v))); return o }
  items.forEach((x, n) => {
    const t = x.t
    const base = x.env()
    if (t.setup) { const s = new Interp(base); const r = runEchoed(s, t.setup); if (!r.ok) throw new Error(`${t.id} setup 失敗`); s.env.forEach((v, k) => base.set(k, v)) }
    const key = `${x.ch}|${x.id}|${x.variant}`
    const sol = solution(t)
    const jb = judgeSubmission(t, 'blocks', new Map(base), null, sol)
    const after = afterCode(t, jb.sandbox, sol)
    // 解答＋收尾
    const itA = new Interp(new Map(t.freshVars && !t.rerunnable ? t.freshVars : base))
    const rA = runEchoed(itA, [sol, after].filter(Boolean).join('\n'))
    js.push({ id: `${key}|SOL`, ok: rA.ok, err: rA.lines.filter((l) => l.kind === 'err').map((l) => l.text), out: outText(rA.lines), vars: snap(itA) })
    emit(`${key}|SOL`, x.preR + '\n' + (t.setup ?? ''), [sol, after].filter(Boolean).join('\n'))
    // 全部積木組合（完整範本）
    const ids = blankIds(t.template).filter((v, i, a) => a.indexOf(v) === i)
    const bl = ids.map((id) => t.blanks.find((b) => b.id === id)!)
    let combos: string[][] = [[]]
    for (const b of bl) combos = combos.flatMap((c) => b.chips.map((h) => [...c, h.v]))
    const ansV = answers(t)
    const accepted: any[] = []
    let judgedWrong = 0
    combos.forEach((c, i) => {
      const vals = Object.fromEntries(ids.map((id, j) => [id, c[j]]))
      const code = fillTemplate(t.template, vals)
      const isAns = ids.every((id) => vals[id] === ansV[id])
      const a = judgeSubmission(t, 'blocks', new Map(base), null, code)
      const b = judgeSubmission(t, 'cloze', new Map(base), null, code)
      if ((a.status === 'ok' || b.status === 'ok') && !isAns) accepted.push({ vals, blocks: a.status, cloze: b.status, approx: b.approx })
      if (a.status !== 'ok') judgedWrong++
      const it = new Interp(new Map(t.freshVars ?? base))
      const r = runEchoed(it, code)
      js.push({ id: `${key}|C${i}`, ans: isAns, vals, verdict: a.status, msg: a.message, ok: r.ok, err: r.lines.filter((l) => l.kind === 'err').map((l) => l.text), out: outText(r.lines), vars: snap(it) })
      emit(`${key}|C${i}`, x.preR + '\n' + (t.setup ?? ''), code)
    })
    table.push({ n, ch: x.ch, id: x.id, variant: x.variant, mainline: x.mainline, src: x.src, goal: t.goal, tool: !!t.tool, solution: sol, setupLen: (t.setup ?? '').length, blocksPass: jb.status, combos: combos.length, wrongRejected: judgedWrong, acceptedOthers: accepted, card: jb.status === 'ok' ? (t.resultCard?.(jb.sandbox, sol) ?? null) : null })
  })
  writeFileSync(join(ctx.out, 'programs.txt'), prog.join('\n') + '\n')
  writeFileSync(join(ctx.out, 'rmini.json'), JSON.stringify(js))
  writeFileSync(join(ctx.out, 'table.json'), JSON.stringify(table, null, 1))
  console.log(`題目變體 ${items.length}，程式 ${js.length} 支，前置 ${pres.size} 份`)
}
