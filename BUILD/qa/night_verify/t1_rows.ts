/* 第四章擷取列數：隨機 20 萬種介面選得到的玩法，看最少抓到幾列（R6、第五章 R1／R2 的輸入範圍）。 */
import { mulberry32 } from '@game/logic/sp1'
import { sp4aRun } from '@game/chapters/ch4/core'
export async function main() {
  const r = mulberry32(20261222); const p = <T,>(x: T[]) => x[Math.floor(r() * x.length)]; const c = () => (r() < 0.2 ? 'timeout' : [p([1, 2, 3]), p([1, 2, 3]), p([1, 2, 3])]) as any
  const seen = new Map<number, number>(); let min: any = null
  for (let i = 0; i < 200000; i++) {
    const ask = p(['B5', 'B6', 'B7', 'qa_start', 'wait']) as any
    const plan: any = { B1: c(), B2: p(['counter', 'grace', 'explain', 'timeout']), roc: p(['press', 'timeout']), B4: c(), B5: r() < 0.6 ? p(['you', 'word', 'timeout']) : c(), B6: c(), B7: c(), mangle_b7: p(['better', 'ok', 'fail']), ask, early_asks: r() < 0.5 ? [p(['B1', 'B2', 'B4', 'B5', 'B6'])] : [], stall: r() < 0.5 ? [p(['B1', 'B4', 'B5', 'B6', 'B7'])] : [], ask_seven: r() < 0.5, qa: p(['interrupt', 'let_finish']), dask_reply: p(['curve', 'agree', 'timeout']) }
    if (plan.early_asks[0] === ask) continue
    const o = sp4aRun(plan); if (o.rows === null) continue
    seen.set(o.rows, (seen.get(o.rows) ?? 0) + 1); if (!min || o.rows < min.rows) min = { rows: o.rows, H: o.H, S: o.S_open, D: o.D_open, plan }
  }
  const ks = [...seen.keys()].sort((a, b) => a - b); console.log('列數種類', ks.length, '最少', ks.slice(0, 8), JSON.stringify(min))
}
