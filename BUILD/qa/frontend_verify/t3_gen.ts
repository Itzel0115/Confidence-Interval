/* 工作 3：隨機合法狀態。前端 TS 算一次，把輸入與結果寫成 JSONL，交給 t3_check.py 獨立重算。亂數種子固定 20261222（mulberry32）。 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { judgeSubmission } from '@game/rlab/judge'
import { Interp, numValue } from '@game/rlab/rmini'
import { answers, blankIds, fillTemplate, runTramQuery, solution } from '@game/rlab/tasks'
import type { RTask } from '@game/rlab/tasks'
import { mulberry32 } from '@game/logic/sp1'
import { BlueTable, MainTable, betAmount, evs, kelly, net100, probs, recommend, settle, stakeTiers } from '@game/chapters/ch3/core'
import type { Card, Kind } from '@game/chapters/ch3/core'
import * as tool from '@game/chapters/ch3/tool'
import { fairSummary, logOfBlue, logOfMain } from '@game/chapters/ch3/replay'
import { capFacts, setCh5Replay, sp5 } from '@game/chapters/ch5/data'
import * as c5 from '@game/chapters/ch5/tasks'
import * as inv from '@game/chapters/ch5/investigation'
import * as c4 from '@game/chapters/ch4/tasks'
import * as c6 from '@game/chapters/ch6/tasks'
import * as core6 from '@game/chapters/ch6/core'
import * as k31 from '@game/chapters/ch2/k31'
import { loadTruths } from './common'

export async function main(ctx: any) {
  loadTruths(ctx)
  const N = Number(ctx.args[0] ?? 1000)
  const SEED = 20261222
  const rnd = mulberry32(SEED)
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))
  const pick = <T,>(x: readonly T[]) => x[ri(0, x.length - 1)]
  const shuffled = (): Card[] => { const d: Card[] = []; for (const s of ['錨', '鷗', '鐘', '鑰']) for (let r = 1; r <= 9; r++) d.push({ r, s }); for (let i = 35; i > 0; i--) { const j = ri(0, i); [d[i], d[j]] = [d[j], d[i]] } return d }
  const out: string[] = []
  const put = (o: any) => out.push(JSON.stringify(o))
  /** 判題：正解要過；其餘積木組合過了幾個、是哪些 */
  const judgeAll = (t: RTask, env = new Map<string, any>()) => {
    const main = new Interp(new Map(env)); if (t.setup) { if (!main.run(t.setup)) throw new Error(t.id) }
    const ok = judgeSubmission(t, 'blocks', new Map(main.env), null, solution(t)).status === 'ok'
    const ids = blankIds(t.template).filter((v, i, a) => a.indexOf(v) === i)
    let cs: string[][] = [[]]
    for (const id of ids) cs = cs.flatMap((c) => t.blanks.find((b) => b.id === id)!.chips.map((h) => [...c, h.v]))
    const A = answers(t); const leaks: string[] = []
    for (const c of cs) { const v = Object.fromEntries(ids.map((id, i) => [id, c[i]])); if (ids.every((id) => v[id] === A[id])) continue; if (judgeSubmission(t, 'cloze', new Map(main.env), null, fillTemplate(t.template, v)).status === 'ok') leaks.push(c.join(' | ')) }
    return { ok, leaks }
  }
  // ---- 第一章：任意門檻
  const sp1 = ctx.data('sp1_truth.json')
  for (let i = 0; i < N; i++) { const need = i % 3 ? ri(-60, 300) / 60 : ri(-5, 45) / 10; const strict = rnd() < 0.5; const r = runTramQuery(sp1, `need_min <- ${need}\nhit <- tram_log$delay_min ${strict ? '>' : '>='} need_min\ndays <- sum(hit)\nshare <- mean(hit)`); put({ k: 'tram', need, strict, r: r.ok ? r.q : r.msg }) }
  // ---- 第二章 3.1：任意週次
  for (let i = 0; i < N; i++) { const w = i < 60 ? i + 1 : ri(1, 1000000); const fpr = rnd() < 0.5 ? 0.002 : 0.01; const rep = ri(0, 40); const st = k31.stubOf(k31.newRound(w, fpr)); const b = k31.blindDraw(w, rep, ''); put({ k: 'k31', w, fpr, rep, st, b: [b.found, b.oscar] }) }
  // ---- 第三章主賭廳：洗過的牌盒、隨機下注；玩家的程式（參考解三段）逐手重跑
  const base = (() => { const s1 = tool.taskTool(1, 7, [2, 3, 4, 3, 4, 4, 3, 4, 4]); const s2 = tool.taskTool(2, 7, [2, 3, 4, 3, 4, 4, 3, 4, 4], solution(s1)); return solution(tool.taskTool(3, 7, [2, 3, 4, 3, 4, 4, 3, 4, 4], solution(s2), { bank: 5000, hand: 11 })) })()
  let n = 0
  while (n < N * 3) {
    const t = new MainTable(shuffled())
    while (!t.done && n < N * 3) {
      t.redrawDead(); const q = t.quote(); if (t.deck.length < 2) break
      const bank = rnd() < 0.5 ? t.bank : ri(1, 200) * 100
      const v = tool.evalTool(base, q.tide, q.counts, { bank, hand: q.hand })
      const it = new Interp(new Map(tool.toolInputs(q.tide, q.counts, { bank, hand: q.hand }))); it.run(tool.toolProgram(base))
      const g = (x: string) => numValue(it.env.get(x))
      put({ k: 'tool', tide: q.tide, counts: q.counts, bank, hand: q.hand, p: v.p, ev: v.ev, stakes: v.stakes, fin: v.fin, net: v.net, best: g('best')![0], up_times: g('up_times'), core: { p: probs(q.tide, q.counts), ev: evs(q.tide, q.counts), f: (['UP', 'DOWN', 'TIE'] as Kind[]).map((k) => kelly(k, q.tide, q.counts)), rec: recommend(q.tide, q.counts, bank), tiers: stakeTiers(bank), net100: [net100('UP', q.tide), net100('DOWN', q.tide)] }, routine: tool.routineFromTool(v, q.tide, bank) })
      const kind = pick(['UP', 'DOWN', 'TIE'] as const); const amt = pick(stakeTiers(t.bank))
      const h = t.play(kind, amt); put({ k: 'settle', kind, tide: h.tide, card: h.card, amt: h.amt, net: h.net, bank: h.bank, before: q.bank, log: logOfMain(h).result }); n++
    }
  }
  for (let i = 0; i < N; i++) { const kind = pick(['UP', 'DOWN', 'TIE'] as const), tide = ri(2, 8), card = ri(1, 9), amt = ri(1, 50) * 100; put({ k: 'settle', kind, tide, card, amt, net: settle(kind, tide, card, amt) }) }
  for (let i = 0; i < N; i++) { const bank = ri(100, 40000); put({ k: 'bet', bank, a: (['min', 'small', 'mid', 'big'] as const).map((x) => betAmount(x, bank).amt) }) }
  // ---- 藍廳十二手（第三章逐手 → 第五章 R 實作 4）
  let bad4 = 0; const leaks4: Record<string, number> = {}
  for (let i = 0; i < N; i++) {
    const deck = shuffled(); const b = new BlueTable(deck); while (!b.done) { b.redrawDead(); b.play(pick(['UP', 'DOWN'] as const)) }
    const logs = b.rounds.map((r) => logOfBlue(r, rnd() < 0.2)); const f = inv.blueFacts(logs); const s = fairSummary(logs)
    const rp = { data: { v: 2, source: 'player', main: [], blue: logs, blueDone: true, savedAt: '' }, origin: 'player' } as any
    setCh5Replay(rp); const t = c5.taskR4(rp); const j = judgeAll(t); if (!j.ok) bad4++; j.leaks.forEach((l) => (leaks4[l] = (leaks4[l] ?? 0) + 1))
    const it = new Interp(); it.run(t.setup!); it.run(solution(t))
    put({ k: 'blue', deck: deck.map((c) => c.r), calls: b.rounds.map((r) => (r.call === 'UP' ? 1 : -1)), rounds: b.rounds.map((r) => ({ tide: r.tide, n: r.n, w: r.w, card: r.card, win: r.win, q: r.q, lr: r.cumLr, tail: r.tail, susp: r.susp })), f: { exp: f.exp, sd: f.sd, z: f.z, wins: f.wins, strength: f.strength }, r: { exp: numValue(it.env.get('exp_wins'))![0], act: numValue(it.env.get('act_wins'))![0], swing: numValue(it.env.get('swing'))![0] }, s: s.diff })
  }
  put({ k: 'judge', what: `第五章 R4（${N} 局）`, refFail: bad4, leaks: leaks4 })
  // ---- 第五章 R1、R2：能抓到的列數全部窮舉
  { let bad = 0; const lk: Record<string, number> = {}; for (let rows = 0; rows <= 600; rows++) { const f = capFacts(rows); put({ k: 'cap', rows, f }); if (rows % 20 === 0) for (const t of [c5.taskR1(rows), c5.taskR2(rows)]) { const j = judgeAll(t); if (!j.ok) bad++; j.leaks.forEach((l) => (lk[`${t.id}: ${l}`] = (lk[`${t.id}: ${l}`] ?? 0) + 1)) } } put({ k: 'judge', what: '第五章 R1、R2（每 20 列抽一次，31 種列數）', refFail: bad, leaks: lk }) }
  // ---- 第五章 R5：真實卡片全排列＋隨機判斷值
  { let bad = 0; const lk: Record<string, number> = {}; const doOne = (a: any, b: any, real: boolean) => { const o = inv.tableOutcome(a, b); const t = c5.taskR5(o); const j = judgeAll(t); if (!j.ok) bad++; j.leaks.forEach((l) => { const key = `${real ? `真卡 ${a.zh}＋${b.zh}` : '隨機值'}: ${l}`; lk[key] = (lk[key] ?? 0) + 1 }); const it = new Interp(); it.run(t.setup!); it.run(solution(t)); put({ k: 'fink', real, p: [[a.p_h1, a.p_h2], [b.p_h1, b.p_h2]], src: [a.src, b.src], flip: o.flipIdx, two: o.postTwo, one: o.postOne, sens: inv.tableSens(o), r: [numValue(it.env.get('post_two'))![0], numValue(it.env.get('post_one'))![0]], verdict: inv.verdictOf(o.postOne) }) }
    for (const st of ['strong', 'weak', 'none', 'reverse'] as const) { const cs = inv.evidenceCards(sp5(), st, true); for (const a of cs) for (const b of cs) if (a !== b) doOne(a, b, true) }
    const cs = inv.evidenceCards(sp5(), 'strong', true)
    for (let i = 0; i < N; i++) { const mk = () => { const p_h1 = ri(1, 99) / 100, p_h2 = ri(1, 99) / 100; return { ...pick(cs), p_h1, p_h2, lr: p_h2 / p_h1 } }; doOne(mk(), mk(), false) }
    put({ k: 'judge', what: `第五章 R5（真卡 48 種＋隨機 ${N}）`, refFail: bad, leaks: lk }) }
  // ---- 第四章 R6：1 到 600 列窮舉
  { let bad: number[] = []; const lk: Record<string, number> = {}; for (let rows = 0; rows <= 600; rows++) { const j = judgeAll(c4.taskR6(rows)); if (!j.ok) bad.push(rows); j.leaks.forEach((l) => (lk[l] = (lk[l] ?? 0) + 1)) } put({ k: 'judge', what: '第四章 R6（0–600 列窮舉）', refFail: bad.length, badRows: bad, leaks: lk }) }
  // ---- 第六章 R2、R3、R5
  { let b2 = 0, b3 = 0, b5 = 0; const lk: Record<string, number> = {}; const add = (id: string, l: string[]) => l.forEach((x) => (lk[`${id}: ${x}`] = (lk[`${id}: ${x}`] ?? 0) + 1))
    for (let i = 0; i < N; i++) { const left = [5]; const k = core6.PLAN_GUESTS.map(() => { const x = Math.min(left[0], ri(0, 3)); left[0] -= x; return x }); for (let a = 5; a > 0; a--) { const j = ri(0, a); [k[a], k[j]] = [k[j], k[a]] }
      const t2 = c6.taskR2(k); const j2 = judgeAll(t2); if (!j2.ok) b2++; add('ch6_r2', j2.leaks)
      const it = new Interp(); it.run(t2.setup!); it.run(solution(t2)); let d = core6.demoInit(k); if (rnd() < 0.4) d = core6.applyI3(d); if (rnd() < 0.4) d = core6.applyI1(d, true)
      const o: any = { k: 'demo', kv: k, r: ['m80', 'D80', 'new50'].map((x) => numValue(it.env.get(x))![0]), d0: null, fl: d.fl, thr: d.thr }
      if (core6.herQueue(d.fl, d.k).length) { const d0 = core6.d0Of(d.m, d.D >= 8, rnd() < 0.2, rnd() < 0.2); const t3 = c6.taskR3(d, d0); const j3 = judgeAll(t3); if (!j3.ok) b3++; add('ch6_r3', j3.leaks); const i3 = new Interp(); i3.run(t3.setup!); i3.run(solution(t3)); o.d0 = d0; o.bits = numValue(i3.env.get('bits')); o.first = (i3.env.get('first_open') as any).v[0]; o.psafe = numValue(i3.env.get('p_safe_k'))![0]; o.order = core6.auditOrder(d.fl) }
      put(o) }
    for (let W = 0; W <= 6; W++) for (let S = 0; S <= 5; S++) for (let D = 0; D <= 4; D++) { const h = { W, nW: 6, S, nS: 5, D, nD: 4 }; const t = c6.taskR5(h); const j = judgeAll(t); if (!j.ok) b5++; add('ch6_r5', j.leaks); const it = new Interp(); it.run(t.setup!); it.run(solution(t)); const top = core6.roundRank(core6.thetaOf(h), 1)[0].o; const post = core6.r1Posterior(core6.thetaOf(h), core6.ZONE_R1[top]); put({ k: 'habit', h: [W, S, D], theta: numValue(it.env.get('theta')), post: numValue(it.env.get('post_r1')), core: ['1A', '1B', '1C'].map((x) => post[x]) }) }
    put({ k: 'judge', what: `第六章 R2／R3（${N} 種回條）、R5（210 種習慣窮舉）`, refFail: `${b2}/${b3}/${b5}`, leaks: lk }) }
  writeFileSync(join(ctx.out, 'states.jsonl'), out.join('\n') + '\n')
  console.log(`種子 ${SEED}，${out.length} 列`)
}
