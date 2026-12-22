/* 工作 4 補充：自由模式只寫「目標」列出的變數（題目給的提示就這幾個），過關後遊戲自動接上的收尾 after 跑不跑得動；
   跑不動的話，匯出的 .R 會在同一行停住。同時測空白送出。 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Interp } from '@game/rlab/rmini'
import { judgeSubmission, runEchoed } from '@game/rlab/judge'
import { afterCode, allItems, solution } from './common'
import * as tool from '@game/chapters/ch3/tool'
const GOALS: Record<string, string[]> = {
  ch2_r4: ['hit_rate', 'hit_odds'], ch2_r5: ['tpr', 'fpr', 'lr'], ch2_r6: ['z', 'ci_lo', 'ci_hi', 'post_ci'],
  ch3_tool_v1: ['p_up'], ch3_tool_v2: ['p_up', 'ev_up', 'ev_down', 'ev_tie'], ch3_tool_v3: ['p_up', 'p_down', 'p_tie', 'ev_up', 'ev_down', 'ev_tie', 'up_times', 'best'],
  ch4_r1: ['p_upper', 'n_need'], ch4_r2: ['p_before', 'earliest'], ch4_r3: ['diff_fn', 'max_fp', 'ppv_worst'], ch4_r4: ['post'], ch4_r5: ['p_dry', 'p_rain'], ch4_r6: ['mid_cnt', 'max_gap'],
  ch5_r3: ['ppv_reg', 'tab_reg'], ch5_r4: ['exp_wins', 'act_wins'], ch5_r5: ['post_two', 'post_one'], ch5_r6: ['kroll_scores', 'cross_at'],
  ch6_r1: ['p_k', 'p_collapse', 'exp_dmg'], ch6_r2: ['m80', 'D80', 'new50'], ch6_r3: ['bits', 'first_open', 'p_safe_k'], ch6_r4: ['och_all', 'och_raw', 'main_drive'], ch6_r5: ['theta', 'score_1A', 'score_1B', 'score_1C', 'post_r1'], ch6_r6: ['p_star', 'v_star', 'worst_die'],
}
export async function main(ctx: any) {
  mkdirSync(ctx.out, { recursive: true })
  const seen = new Set<string>()
  for (const x of allItems(ctx)) {
    const t = x.t
    const env = x.env()
    if (t.setup) { const s = new Interp(env); runEchoed(s, t.setup); s.env.forEach((v, k) => env.set(k, v)) }
    const blank = judgeSubmission(t, 'free', new Map(env), null, t.freeStart ?? '')
    if (blank.status === 'ok') console.log(`空白／只有預設註解就過關：第${x.ch}章 ${x.id}［${x.variant}］ approx=${blank.approx} 現有 prob=${JSON.stringify((env.get('prob') as any)?.v)} 正解=${JSON.stringify((blank.sandbox.env.get('prob') as any)?.v)}`)
    if (!GOALS[t.id] || seen.has(t.id)) continue
    seen.add(t.id)
    const base = new Interp(new Map(t.freshVars ?? env)); runEchoed(base, solution(t))
    const lit = (v: any): string => { const it = v.v.map((q: any, i: number) => (v.names && v.t !== 'mat' ? `"${v.names[i]}" = ` : '') + (typeof q === 'string' ? JSON.stringify(q) : String(q))); return `c(${it.join(', ')})` }
    const code = GOALS[t.id].map((g) => { const v: any = base.env.get(g); return v.t === 'mat' ? `${g} <- table(region_gv7$group, region_gv7$flagged)` : `${g} <- ${lit(v)}` }).join('\n')
    const j = judgeSubmission(t, 'free', new Map(env), null, code)
    if (j.status !== 'ok') { console.log(`${t.id} 最小寫法沒過：${j.message}`); continue }
    const after = afterCode(t, j.sandbox, code)
    const r = after ? runEchoed(j.sandbox, after) : { ok: true, lines: [] as any[] }
    const err = r.lines.filter((l: any) => l.kind === 'err').map((l: any) => l.text).join()
    console.log(`${t.id}：過關；收尾 ${r.ok ? '跑得動' : '停住 → ' + err}`)
    writeFileSync(join(ctx.out, `min_${t.id}.R`), [x.preR, t.setup ?? '', code, after, 'cat("OK\\n")'].join('\n') + '\n')
    if (t.id === 'ch3_tool_v3') {
      const good = `up_cards <- ranks > tide\np_up <- sum(remain[up_cards]) / sum(remain)\np_down <- sum(remain[ranks < tide]) / sum(remain)\np_tie <- remain[tide] / sum(remain)\nev_up <- p_up * net_up[tide] - p_down * 100 - p_tie * 50\nev_down <- p_down * net_down[tide] - p_up * 100 - p_tie * 50\nup_times <- (1 + floor(stakes * (tide - 1) / (10 * (9 - tide))) * 10 / bank)^p_up * (1 - stakes / 2 / bank)^p_tie * (1 - stakes / bank)^p_down\nbest <- stakes[which.max(up_times)]`
      const g = judgeSubmission(t, 'free', new Map(env), null, good)
      const v = tool.evalTool(good, 6, [2, 3, 4, 2, 3, 2, 3, 4, 3], { bank: 5000, hand: 12 })
      console.log(`  第三段寫對、但一行寫完（沒有 win_pay）：判定 ${g.status}；下一手重跑 state=${v.state} err=${v.err ?? ''}`)
    }
  }
}
