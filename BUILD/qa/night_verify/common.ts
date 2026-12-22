import { Interp } from '@game/rlab/rmini'
import type { RVal } from '@game/rlab/rmini'
import { runEchoed } from '@game/rlab/judge'
import { afterCode, answers, blankIds, fillTemplate, initialEnv, platformBaseline, solution, taskDependent, taskExitRisk, taskFirstUpdate, taskOneClick, taskTram, templateFor } from '@game/rlab/tasks'
import type { RTask } from '@game/rlab/tasks'
import { evKey } from '@game/logic/sp1'
import { ch2Env, dataFramesR, setSp2Truth, sp2 } from '@game/chapters/ch2/data'
import * as c2 from '@game/chapters/ch2/tasks'
import * as k31 from '@game/chapters/ch2/k31'
import { ch3Env, setSp3Truth, mainDeck, blueDeck } from '@game/chapters/ch3/data'
import * as tool from '@game/chapters/ch3/tool'
import * as c3 from '@game/chapters/ch3/tasks'
import { referenceMain, referenceBlue } from '@game/chapters/ch3/core'
import { DEMO_SEQS, demoReplay } from '@game/chapters/ch3/replay'
import { ch4Env, setSp4Truth } from '@game/chapters/ch4/data'
import * as c4 from '@game/chapters/ch4/tasks'
import { ch5Env, setCh5Replay, setSp5Data, sp5, valR } from '@game/chapters/ch5/data'
import * as c5 from '@game/chapters/ch5/tasks'
import * as inv from '@game/chapters/ch5/investigation'
import { ch6Env } from '@game/chapters/ch6/tasks'
import * as c6 from '@game/chapters/ch6/tasks'
import * as core6 from '@game/chapters/ch6/core'

export interface Ctx { data: (n: string) => any; out: string; args: string[]; repo: string; read: (p: string) => string }
export function loadTruths(ctx: Ctx) {
  setSp2Truth(ctx.data('sp2_truth.json'))
  setSp3Truth(ctx.data('sp3_truth.json'))
  setSp4Truth(ctx.data('sp4_truth.json'))
  setSp5Data(ctx.data('sp5_truth.json'), ctx.data('ch5_script.json'))
}
/** 一個可以跑的題目：pre＝R 端的前置（資料框原始碼＋前面幾題的狀態），env＝rmini 端同一個起點 */
export interface Item { ch: number; id: string; t: RTask; preR: string; env: () => Map<string, RVal>; src: string; variant: string; mainline: boolean }

const tramR = (truth: any) => `tram_log <- data.frame(day = c(${truth.tram_log.day.join(',')}), delay_min = c(${truth.tram_log.delay_min.join(',')}))`
/** 從某個環境接著跑一段（前一題的解答），回傳新環境 */
function advance(env: Map<string, RVal>, code: string): Map<string, RVal> {
  const it = new Interp(new Map(env))
  const r = runEchoed(it, code)
  if (!r.ok) throw new Error('advance failed: ' + r.lines.filter((l) => l.kind === 'err').map((l) => l.text).join(' | ') + '\n' + code)
  return new Map(it.env)
}
const taskCode = (t: RTask) => [t.setup, solution(t)].filter(Boolean).join('\n')

export function allItems(ctx: Ctx, opts: { wide?: boolean } = {}): Item[] {
  loadTruths(ctx)
  const out: Item[] = []
  const sp1 = ctx.data('sp1_truth.json')
  // ---- 第一章
  out.push({ ch: 1, id: 'tram', t: taskTram(sp1), preR: tramR(sp1), env: () => initialEnv(sp1), src: 'src/rlab/tasks.ts', variant: '', mainline: true })
  const base1R = tramR(sp1) + '\n' + platformBaseline()
  const base1 = advance(initialEnv(sp1), platformBaseline())
  const EV = ['E2', 'E3', 'E4'] as const
  const seqs: (typeof EV)[number][][] = []
  for (const a of EV) { seqs.push([a]); for (const b of EV) if (b !== a) { seqs.push([a, b]); for (const c of EV) if (c !== a && c !== b) seqs.push([a, b, c]) } }
  for (const sq of seqs) {
    let env = base1
    let pre = base1R
    const acq: any[] = ['E1']
    sq.forEach((ev, i) => {
      acq.push(ev)
      const key = evKey(acq)
      const prev = evKey(acq.filter((e) => e !== ev))
      const trap = (ev === 'E2' || ev === 'E3') && acq.includes('E2') && acq.includes('E3')
      const t = trap ? taskDependent(sp1, ev, key, prev, acq.includes('E4')) : acq.length === 2 ? taskFirstUpdate(sp1, ev, key, prev) : taskOneClick(sp1, ev, key)
      if (i === sq.length - 1) {
        const e = env
        out.push({ ch: 1, id: t.id, t, preR: pre, env: () => new Map(e), src: 'src/rlab/tasks.ts', variant: sq.join('→'), mainline: true })
      }
      env = advance(env, taskCode(t) + '\n' + afterCode(t, new Interp(new Map(env)), ''))
      pre += '\n' + taskCode(t) + '\n' + (typeof t.after === 'string' ? t.after : '')
    })
  }
  for (const cls of ['R', 'S'] as const) out.push({ ch: 1, id: `exit_${cls}`, t: taskExitRisk(sp1, cls), preR: base1R, env: () => new Map(base1), src: 'src/rlab/tasks.ts', variant: cls, mainline: true })
  // ---- 第二章（3.1 十四份檔案）
  const rows = sp2().travel_weeks.rows
  const rowsR = `travel_weeks <- data.frame(week = 1:12, travelers = c(${rows.map((r) => r.travelers).join(',')}))`
  out.push({ ch: 2, id: 'ch2_k31_size', t: k31.taskSize(rows), preR: rowsR, env: () => k31.k31Env(rows), src: 'src/chapters/ch2/k31.ts', variant: '', mainline: true })
  const vec = (v: number[]) => `c(${v.map(String).join(',')})`
  for (const [wk, rep] of [[1, 0], [1, 1], [2, 0]] as const) {
    const t = k31.taskBlind(wk, rep)
    out.push({ ch: 2, id: t.id, t, preR: `queue <- ${vec((t.freshVars![0][1] as any).v)}`, env: () => new Map(t.freshVars!), src: 'src/chapters/ch2/k31.ts', variant: `第${wk}週 第${rep + 1}次`, mainline: true })
  }
  for (const [wk, f] of [[1, 0.002], [1, 0.01], [2, 0.002]] as const) {
    const t = k31.taskMark(wk, f, undefined, () => {})
    const d = t.freshVars![0][1] as any
    out.push({ ch: 2, id: t.id, t, preR: `trial <- data.frame(agent = c(${d.cols[0][1].v.map((b: boolean) => (b ? 'TRUE' : 'FALSE')).join(',')}), draw = ${vec(d.cols[1][1].v)})`, env: () => new Map(t.freshVars!), src: 'src/chapters/ch2/k31.ts', variant: `第${wk}週 ${f}`, mainline: true })
    const t2 = k31.taskTake(k31.newRound(wk, f))
    out.push({ ch: 2, id: t2.id, t: t2, preR: `flagged <- ${vec((t2.freshVars![0][1] as any).v)}`, env: () => new Map(t2.freshVars!), src: 'src/chapters/ch2/k31.ts', variant: `第${wk}週 ${f}`, mainline: true })
  }
  // ---- 第二章（校準 R4–R6 主線；R1–R3 第一輪、主線不再呼叫）
  {
    let env = ch2Env()
    let pre = dataFramesR()
    const list: [RTask, boolean][] = [[c2.taskR1(), false], [c2.taskR2(() => {}), false], [c2.taskR3(), false], [c2.taskR4(), true], [c2.taskR5(), true], [c2.taskR6(), true]]
    for (const [t, ml] of list) {
      const e = env
      out.push({ ch: 2, id: t.id, t, preR: pre, env: () => new Map(e), src: 'src/chapters/ch2/tasks.ts', variant: '', mainline: ml })
      env = advance(env, taskCode(t))
      pre += '\n' + taskCode(t)
    }
  }
  // ---- 第三章（我的程式 v1–v3：參考局第 3、11 手；R1、R3–R6 第一輪，主線不再呼叫）
  {
    const m = referenceMain(mainDeck())
    const b = referenceBlue(blueDeck())
    const h3 = m.hands[2]
    const h11 = m.hands[10]
    const money = { bank: h11.bank - h11.net, hand: 11 }
    const s1 = tool.taskTool(1, h3.tide, h3.counts, null, { bank: h3.bank - h3.net, hand: 3 })
    const s2 = tool.taskTool(2, h3.tide, h3.counts, solution(s1), { bank: h3.bank - h3.net, hand: 3 })
    const s3 = tool.taskTool(3, h11.tide, h11.counts, solution(s2), money)
    for (const [t, v] of [[s1, 'H3'], [s2, 'H3'], [s3, 'H11']] as const) out.push({ ch: 3, id: t.id, t, preR: t.setup!, env: () => new Map(t.freshVars!), src: 'src/chapters/ch3/tool.ts', variant: v, mainline: true })
    const old: RTask[] = [c3.taskR1(h3.counts, h3.tide), c3.taskR3(b.rounds), c3.taskR4(b.rounds, m.hands), c3.taskR5(), c3.taskR6(b.rounds)]
    const audit = `table_audit <- data.frame(table = c(${ctx.data('sp3_truth.json').r_tasks.r5.rows.map((r: any) => JSON.stringify(r.table)).join(',')}), rounds = c(${ctx.data('sp3_truth.json').r_tasks.r5.rows.map((r: any) => r.rounds).join(',')}), exp_wins = c(${ctx.data('sp3_truth.json').r_tasks.r5.rows.map((r: any) => r.exp_wins).join(',')}), obs_wins = c(${ctx.data('sp3_truth.json').r_tasks.r5.rows.map((r: any) => r.obs_wins).join(',')}))`
    let env = advance(ch3Env(), audit)
    let pre = 'ranks <- 1:9\n' + audit
    for (const t of old) {
      const e = env
      const p = pre
      out.push({ ch: 3, id: t.id, t, preR: p, env: () => new Map(e), src: 'src/chapters/ch3/tasks.ts', variant: '', mainline: false })
      env = advance(env, taskCode(t))
      pre += '\n' + taskCode(t)
    }
  }
  // ---- 第四章
  {
    let env = ch4Env()
    let pre = 'n_neg <- 300\nalpha <- 0.05\nclaim <- 0.002'
    const ex: c4.Tele[][] = [[], ['noise'], ['batt'], ['wifi'], ['noise', 'batt'], ['noise', 'wifi'], ['batt', 'wifi']]
    const list: [RTask, string, boolean][] = [[c4.taskR1(), '', true], [c4.taskR2(), '', true], [c4.taskR3(), '', true], ...ex.map((x) => [c4.taskR4(x), x.join('+') || '無', false] as [RTask, string, boolean]), [c4.taskR5(), '', true], ...[600, 280, 279, 150, 1].map((n) => [c4.taskR6(n), `${n} 列`, false] as [RTask, string, boolean])]
    for (const [t, v, keep] of list) {
      const e = env
      const p = pre
      out.push({ ch: 4, id: t.id, t, preR: p, env: () => new Map(e), src: 'src/chapters/ch4/tasks.ts', variant: v, mainline: true })
      if (keep) { env = advance(env, taskCode(t)); pre += '\n' + taskCode(t) }
    }
  }
  // ---- 第五章
  {
    const pre = valR()
    const add = (t: RTask, v: string, ml = true) => out.push({ ch: 5, id: t.id, t, preR: pre, env: () => ch5Env(), src: 'src/chapters/ch5/tasks.ts', variant: v, mainline: ml })
    for (const n of [600, 300, 280, 150]) { add(c5.taskR1(n), `${n} 列`); add(c5.taskR2(n), `${n} 列`) }
    add(c5.taskR3(), '')
    DEMO_SEQS.forEach((q, i) => {
      const rp = { data: demoReplay(q, { main: mainDeck(), blue: blueDeck() }), origin: 'player' as const }
      setCh5Replay(rp)
      add(c5.taskR4(rp), `示範喊注 ${i + 1}`)
    })
    const cards = inv.evidenceCards(sp5(), 'strong', true)
    for (const [a, b] of [[0, 1], [0, 2], [1, 3], [3, 2]]) add(c5.taskR5(inv.tableOutcome(cards[a], cards[b])), `${cards[a].id}+${cards[b].id}`)
    add(c5.taskR5b(), '')
    add(c5.taskR6(), '')
  }
  // ---- 第六章
  {
    const sp6 = ctx.data('sp6_truth.json') as core6.Sp6Truth
    const add = (t: RTask, v: string) => out.push({ ch: 6, id: t.id, t, preR: 'p_ok <- 0.9', env: () => ch6Env(), src: 'src/chapters/ch6/tasks.ts', variant: v, mainline: true })
    add(c6.taskR1(), '')
    const ks: number[][] = [[3, 1, 1, 0, 0, 0], [3, 1, 0, 0, 1, 0], [0, 1, 1, 3, 0, 0], [0, 0, 0, 0, 0, 0]]
    ks.forEach((k) => add(c6.taskR2(k), `k=${k.join('')}`))
    for (const k of ks.slice(0, 3)) {
      const d = core6.demoInit(k)
      add(c6.taskR3(d, core6.d0Of(d.m, d.D >= 8, false, false)), `k=${k.join('')}`)
    }
    add(c6.taskR4(sp6), '')
    add(c6.taskR5(core6.REF_HABIT), '參考習慣')
    add(c6.taskR5({ W: 0, nW: 6, S: 0, nS: 5, D: 0, nD: 4 }), '000')
    add(c6.taskR6(false), '無暗語')
    add(c6.taskR6(true), '有暗語')
  }
  return out
}
export { answers, blankIds, fillTemplate, solution, templateFor, afterCode }

/** 把環境裡的值壓成一行可比對的文字（數值用最短往返小數） */
export function flat(v: RVal | undefined): { t: string; v: string[]; names?: string[] } | null {
  if (!v) return null
  if (v.t === 'num' || v.t === 'mat') return { t: 'num', v: v.v.map(String), names: v.t === 'num' ? v.names : undefined }
  if (v.t === 'lgl') return { t: 'num', v: v.v.map((b) => (b ? '1' : '0')), names: v.names }
  if (v.t === 'chr') return { t: 'chr', v: [...v.v], names: v.names }
  if (v.t === 'df') return { t: 'num', v: v.cols.flatMap(([, c]) => (c.t === 'num' ? c.v.map(String) : c.t === 'lgl' ? c.v.map((b) => (b ? '1' : '0')) : [])) }
  if (v.t === 'list') {
    const g = (k: string) => v.items.find(([n]) => n === k)?.[1]
    if (v.lm) return { t: 'num', v: [...v.lm.coef, v.lm.r2, v.lm.sigma].map(String) }
    const st = g('statistic') as any
    const p = g('p.value') as any
    if (p) return { t: 'num', v: [...(st?.v ?? []), ...p.v].map(String) }
    return { t: 'list', v: [] }
  }
  return { t: v.t, v: [] }
}
