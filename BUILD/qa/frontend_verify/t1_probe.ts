/* rmini 語意探針：probes.txt 每行一段，rmini 跑一次，寫出給真 R 跑的 programs.txt（格式同 t1_tasks）。 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Interp } from '@game/rlab/rmini'
import { runEchoed } from '@game/rlab/judge'
import { flat } from './common'
export async function main(ctx: any) {
  const L = ctx.read('qa/frontend_verify/probes.txt').split('\n').filter((l: string) => l.trim())
  mkdirSync(join(ctx.out, 'pre'), { recursive: true })
  writeFileSync(join(ctx.out, 'pre', 'p0.R'), 'z0 <- 0\n')
  const js: any[] = [], prog: string[] = []
  L.forEach((c: string, i: number) => {
    const it = new Interp(new Map([['z0', { t: 'num', v: [0] } as any]]))
    const r = runEchoed(it, c)
    const vars: any = {}
    it.env.forEach((v, k) => (vars[k] = flat(v)))
    const id = `P${i}|${c}|`
    js.push({ id, ok: r.ok, err: r.lines.filter((l) => l.kind === 'err').map((l) => l.text), out: r.lines.filter((l) => l.kind === 'out').map((l) => l.text), vars })
    prog.push(`@@@ID ${id}`, '@@@PRE p0', '@@@CODE', c)
  })
  writeFileSync(join(ctx.out, 'programs.txt'), prog.join('\n') + '\n')
  writeFileSync(join(ctx.out, 'rmini.json'), JSON.stringify(js))
}
