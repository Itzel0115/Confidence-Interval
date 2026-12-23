/* 工作 2：照遊戲寫紀錄的順序（RLab.finishTask／exec／record／rerun）把每一章的 log 組起來，呼叫遊戲自己的匯出函式產生 .R。
   不開瀏覽器；標題、段落順序與 Workstation 各檔一致（檔名、行號見 README）。同時留下 rmini 每一段的輸出給 compare_exports.py 對。 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Interp } from '@game/rlab/rmini'
import { runEchoed } from '@game/rlab/judge'
import { CH1_APPROX_NOTE, afterCode, arrivalCode, buildSessionScript, exitUpdateCode, initialEnv, platformBaseline, remedyChipNote, remedyNote, runTramQuery, solution, taskDependent, taskExitRisk, taskFirstUpdate, taskOneClick, taskTram } from '@game/rlab/tasks'
import type { LogChunk, RTask } from '@game/rlab/tasks'
import { CAND_SPOKEN, clockLabel, evKey, pct, posteriorFor } from '@game/logic/sp1'
import { LEAVE_AT, TRAM_PLAN } from '@game/logic/tram'
import { buildSp2Script, ch2Env, dataFramesR } from '@game/chapters/ch2/data'
import * as k31 from '@game/chapters/ch2/k31'
import { K31_R } from '@game/chapters/ch2/kestrel31'
import { taskR4 as c2r4, taskR5 as c2r5, taskR6 as c2r6 } from '@game/chapters/ch2/tasks'
import { buildSp3Script, ch3Env, mainDeck, blueDeck, rVec } from '@game/chapters/ch3/data'
import * as tool from '@game/chapters/ch3/tool'
import { BlueTable, MainTable } from '@game/chapters/ch3/core'
import { demoReplay, DEMO_SEQS, logOfBlue } from '@game/chapters/ch3/replay'
import { buildSp4Script, ch4Env } from '@game/chapters/ch4/data'
import * as c4 from '@game/chapters/ch4/tasks'
import { buildSp5Script, ch5Env, setCh5Replay, sp5 } from '@game/chapters/ch5/data'
import * as c5 from '@game/chapters/ch5/tasks'
import * as inv from '@game/chapters/ch5/investigation'
import { buildSp6Script, ch6Env } from '@game/chapters/ch6/tasks'
import * as c6 from '@game/chapters/ch6/tasks'
import * as core6 from '@game/chapters/ch6/core'
import { loadTruths } from './common'

const META = { mode: 'blocks' as const, when: '（補充驗證，AI 產生）' }
export async function main(ctx: any) {
  loadTruths(ctx)
  mkdirSync(ctx.out, { recursive: true })
  const index: any[] = []
  class Sess {
    it: Interp
    log: LogChunk[] = []
    outs: { title: string; out: string[] }[] = []
    constructor(env: Map<string, any>) { this.it = new Interp(env) }
    run(code: string) { const r = runEchoed(this.it, code); if (!r.ok) throw new Error(r.lines.filter((l) => l.kind === 'err').map((l) => l.text).join() + '\n' + code); return r.lines.filter((l) => l.kind === 'out').map((l) => l.text) }
    exec(code: string, title: string) { this.push(title, code) }
    push(title: string, code: string) { const out = this.run(code); this.log.push({ title, code }); this.outs.push({ title, out }) }
    task(t: RTask, code = solution(t)) {
      if (t.setup) this.run(t.setup)
      const probe = new Interp(new Map(t.freshVars ?? this.it.env)); if (!runEchoed(probe, code).ok) throw new Error('task ' + t.id)
      this.push(t.logTitle, [t.setup, code, afterCode(t, probe, code)].filter(Boolean).join('\n'))
    }
    requery(t: RTask, code: string) { this.push(`${t.logTitle}（先前的查詢）`, [t.setup, code].filter(Boolean).join('\n')) }
  }
  const save = (name: string, script: string, s: { outs: { title: string; out: string[] }[] }, note: string) => {
    writeFileSync(join(ctx.out, name), script)
    index.push({ name, note, chunks: s.outs })
  }
  // ================= 第一章
  const sp1 = ctx.data('sp1_truth.json')
  const leave = (plan: 'early' | 'late') => { const l = LEAVE_AT[plan]; return [`# 指令：${clockLabel(l)} 離開柱子（從 22:00:00 起算第 ${l} 秒）`, `leave_s <- ${l}`, `at_spot <- leave_s + ${TRAM_PLAN.walkS}   # 柱子走到上車處 ${TRAM_PLAN.walkS} 秒`, `need_in_place <- at_spot - ${TRAM_PLAN.schedS}   # 表定 22:04:00 進站：要比車先站定，車至少得慢這麼多秒（0 以下＝準點也先到；同時到算先到）`, `need_door     <- need_in_place - ${TRAM_PLAN.dwellS}   # 只求關門前趕到：車門停 ${TRAM_PLAN.dwellS} 秒`, 'c("先站定(秒)" = need_in_place, "先站定(分)" = need_in_place / 60, "關門前(秒)" = need_door)'].join('\n') }
  const ch1 = (name: string, note: string, o: { plan: 'early' | 'late'; queries: string[]; ev: string[]; pick: 'A' | 'B' | 'C' | null; remedy?: ('chip' | 'A' | 'C')[]; by?: 'player' | 'oscar'; cls: 'R' | 'S'; route: 'arcade' | 'harbor' }) => {
    const s = new Sess(initialEnv(sp1))
    const t = taskTram(sp1)
    o.queries.forEach((q, i) => (i < o.queries.length - 1 ? s.requery(t, q) : s.task(t, q)))
    const last = o.queries[o.queries.length - 1]
    const qr = runTramQuery(sp1, last)
    if (!qr.ok) throw new Error(qr.msg)
    s.push('月台｜下令：幾點離開柱子', leave(o.plan))
    s.exec(platformBaseline(), 'R 實作 2｜月台起點：只看口袋')
    const acq: any[] = ['E1']
    for (const ev of o.ev as any[]) {
      acq.push(ev)
      const key = evKey(acq), prev = evKey(acq.filter((e) => e !== ev))
      const trap = (ev === 'E2' || ev === 'E3') && acq.includes('E2') && acq.includes('E3')
      s.task(trap ? taskDependent(sp1, ev, key, prev, acq.includes('E4')) : acq.length === 2 ? taskFirstUpdate(sp1, ev, key, prev) : taskOneClick(sp1, ev, key))
    }
    if (o.pick) s.push('月台｜指定', `# 指定：${CAND_SPOKEN[o.pick]}（當下 ${pct(posteriorFor(sp1, acq)[o.pick], 1)}）\nnames(which.max(prob))`)
    s.exec(arrivalCode(clockLabel(TRAM_PLAN.schedS + TRAM_PLAN.tonightDelayS), TRAM_PLAN.tonightDelayS, qr.q), '月台｜七號車進站')
    if (o.pick === 'B') s.push('月台｜籌碼牌到手', '# 第一次就指定正確：籌碼牌到手\nround(prob, 3)')
    else {
      s.exec(remedyNote(sp1, o.pick ?? 'C'), '車門口補救｜排除')
      for (const r of o.remedy ?? []) r === 'chip' ? s.exec(remedyChipNote(sp1), '車門口補救｜丟籌碼') : s.exec(remedyNote(sp1, r), '車門口補救｜排除')
      s.push('車門口補救｜籌碼牌到手', `# 籌碼牌到手（${o.by === 'oscar' ? '奧斯卡自行接手' : '艾達指揮下手'}）\nround(prob, 3)`)
    }
    s.task(taskExitRisk(sp1, o.cls))
    if (o.route === 'arcade') { s.exec(exitUpdateCode(sp1, '回報：拱廊，無人', ['N']), '出站實況｜回報：拱廊，無人'); s.exec(exitUpdateCode(sp1, '回報：員工走廊，無人', ['N']), '出站實況｜回報：員工走廊，無人') }
    else { s.exec(exitUpdateCode(sp1, '回報：海關路口，同一個大個子（計畫外）', ['R']), '出站實況｜回報：海關路口，同一個大個子'); s.exec(exitUpdateCode(sp1, '回報：沒有人跟下車', ['N']), '出站實況｜回報：沒有人跟下車'); s.exec(exitUpdateCode(sp1, '回報：拱廊無人＋員工走廊無人', ['N', 'N']), '出站實況｜回報：拱廊無人＋員工走廊無人') }
    save(name, buildSessionScript(sp1, s.log, { ...META, overall: 'A' }), s, note)
    // 結算對照：環境最後的 prob／path 與畫面查表值
    const seq = sp1.exit.sequences[`${o.route}_${o.cls}`]
    const path = (s.it.env.get('path') as any).v
    const worst = Math.max(...path.slice(1).map((x: number, i: number) => Math.abs(x - seq[i])))
    index[index.length - 1].screen = { what: '出站風險折線（sp1_truth 查表）對 R 端 path', maxAbsDiff: worst }
  }
  const T = taskTram(sp1)
  const Q = (need: string, op = '>=') => solution(T).replace('0.5', need).replace('>=', op)
  ch1('ch1_a_查三條_指定對_拱廊.R', '主線：查一次、三條線索（相依陷阱）、指定綠圍巾、重複目擊、拱廊', { plan: 'late', queries: [Q('0.5')], ev: ['E2', 'E4', 'E3'], pick: 'B', cls: 'R', route: 'arcade' })
  ch1('ch1_b_重查兩次_指定錯_海關路.R', '改門檻重查兩次（自由寫法）、指定灰風衣、丟籌碼補救、單次可疑、海關路', { plan: 'early', queries: [Q('2', '>'), 'need_min <- 30 / 60\nhit <- tram_log$delay_min >= need_min\ndays <- sum(hit); share <- days / length(hit)', 'need_min = 18/60\ndays = nrow(subset(tram_log, delay_min > need_min))\nshare = days / nrow(tram_log)'], ev: ['E3'], pick: 'C', remedy: ['chip'], cls: 'S', route: 'harbor' })
  ch1('ch1_c_逾時_連錯兩次_奧斯卡接手.R', '逾時未指定、又指錯帽子、奧斯卡接手', { plan: 'late', queries: [Q('0')], ev: ['E2', 'E3'], pick: null, remedy: ['A'], by: 'oscar', cls: 'S', route: 'arcade' })
  // ================= 第二章
  const ch2 = (name: string, note: string, weeks: [number, number, number][], free = false) => {
    const k = k31.initialK31()
    k.size = free ? 'n <- sum(travel_weeks$travelers) / length(travel_weeks$travelers)' : K31_R.size
    k.rounds = weeks.map(([w, f, draws]) => ({ ...k31.newRound(w, f), blind: Array.from({ length: draws }, (_, i) => k31.blindDraw(w, i, free ? 'check <- queue[1:14]' : K31_R.blind)), blindDone: true, mark: free ? `keep <- (trial$agent & trial$draw < 0.93) | (!trial$agent & trial$draw < ${f})` : K31_R.mark.replace('0.002', String(f)), take: free ? 'check <- flagged[seq_len(min(14, length(flagged)))]' : K31_R.take }))
    // 每一段先過遊戲自己的判題
    const s = new Sess(ch2Env())
    s.it = new Interp(new Map(s.it.env))
    const pre = dataFramesR(); void pre
    s.log = k31.k31Chunks(k)
    s.outs = s.log.map((c) => ({ title: c.title, out: ['（重播段：遊戲主控台沒有同一份輸出，只驗 R 能不能跑、stopifnot 過不過）'] }))
    ;[c2r4(), c2r5(), c2r6()].forEach((t) => s.task(t))
    save(name, buildSp2Script(s.log, { ...META, overall: 'A' }), s, note)
    index[index.length - 1].stub = k.rounds.map((r) => { const st = k31.stubOf(r); return { week: r.week, fpr: r.fpr, ...st, blind: r.blind.map((b) => b.found) } })
  }
  ch2('ch2_a_第1週_加試1%.R', '第 1 週盲查兩次＋0.2%＋同週 1%', [[1, 0.002, 2], [1, 0.01, 0]])
  ch2('ch2_b_三週_自由寫法.R', '第 1、2、3 週，玩家自由寫法', [[1, 0.002, 1], [2, 0.002, 3], [2, 0.01, 0], [3, 0.002, 1]], true)
  // ================= 第三章：照工具走（玩家的程式決定下注）
  const ch3 = (name: string, note: string, seq: string, kept: number[], mut: (c: string) => string) => {
    const s = new Sess(ch3Env())
    s.run(tool.TOOL_PRELUDE_R)
    const t = new MainTable(mainDeck())
    let code = ''
    while (!t.done) {
      t.redrawDead()
      if (t.done) break
      const q = t.quote()
      const money = { bank: t.bank, hand: q.hand }
      if (q.hand === 3) { const k = tool.taskTool(1, q.tide, q.counts, null, money); code = mut(solution(k)); s.task(k, code) }
      if (q.hand === 4) s.push('同一段程式，換上第四手的牌再跑一次', [tool.toolInputsR(q.tide, q.counts, money), tool.toolProgram(code)].join('\n'))
      if (q.hand === 5) { const k = tool.taskTool(2, q.tide, q.counts, code, money); code = mut(solution(k)); s.task(k, code) }
      if (q.hand === 11) { const k = tool.taskTool(3, q.tide, q.counts, code, money); code = mut(solution(k)); s.task(k, code) }
      const r = q.hand <= 2 ? { kind: 'UP' as const, amt: 100 } : tool.routineFromTool(tool.evalTool(code, q.tide, q.counts, money), q.tide, q.bank)
      t.play(r.kind, r.amt)
    }
    const b = new BlueTable(blueDeck())
    for (const ch of seq) { b.redrawDead(); b.play(ch === '+' ? 'UP' : 'DOWN') }
    const p3 = tool.part3SessionR(code, t.hands.filter((h) => h.hand >= 11))
    save(name, buildSp3Script(s.log, { ...META, overall: 'A' }, b.rounds.map((r) => logOfBlue(r, kept.includes(r.round))), '22:45 羅許，藍廳門口', p3), s, `${note}；主賭廳到第 ${t.hand} 手，籌碼 ${t.bank}`)
    // 第三段每一手：遊戲當下算出的 best／up_final（真 R 重跑後對照）
    index[index.length - 1].part3 = t.hands.filter((h) => h.hand >= 11).map((h) => { const v = tool.evalTool(code, h.tide, h.counts, { bank: h.bank - h.net, hand: h.hand }); const it = new Interp(new Map(tool.toolInputs(h.tide, h.counts, { bank: h.bank - h.net, hand: h.hand }))); it.run(tool.toolProgram(code)); return { hand: h.hand, tide: h.tide, best: (it.env.get('best') as any)?.v[0], up: v.fin?.UP, tie: v.fin?.TIE, down: v.fin?.DOWN } })
  }
  ch3('ch3_a_標準程式.R', '玩家程式＝參考解；藍廳示範喊注 1', DEMO_SEQS[0], [3, 7], (c) => c)
  ch3('ch3_b_分母寫成36.R', '玩家程式分母寫成 36（遊戲不判錯）；藍廳示範喊注 2', DEMO_SEQS[1], [], (c) => c.replace('/ sum(remain)\np_up', '/ 36\np_up'))
  // ================= 第四章
  const ch4 = (name: string, note: string, ex: c4.Tele[], rows: number) => {
    const s = new Sess(ch4Env())
    for (const t of [c4.taskR1(), c4.taskR2(), c4.taskR3(), c4.taskR4(ex), c4.taskR5(), c4.taskR6(rows)]) s.task(t)
    save(name, buildSp4Script(s.log, { ...META, overall: 'A', rows }), s, note)
  }
  ch4('ch4_a_全表_不拉紀錄.R', '擷取 600 列、斷訊不另拉紀錄', [], 600)
  ch4('ch4_b_133列_拉兩條.R', '擷取 133 列（隨機 20 萬種玩法裡最少的一種）、另拉雜訊底＋Wi-Fi', ['noise', 'wifi'], 133)
  // ================= 第五章
  const ch5 = (name: string, note: string, rows: number, seq: string, origin: 'player' | 'demo-fallback', cards: [number, number]) => {
    const rp = { data: demoReplay(seq, { main: mainDeck(), blue: blueDeck() }, [2, 5]), origin }
    setCh5Replay(rp as any)
    const s = new Sess(ch5Env())
    const f = inv.blueFacts(rp.data.blue)
    const cs = inv.evidenceCards(sp5(), f.strength, true, origin === 'demo-fallback')
    for (const t of [c5.taskR1(rows), c5.taskR2(rows), c5.taskR3(), c5.taskR4(rp as any), c5.taskR5(inv.tableOutcome(cs[cards[0]], cs[cards[1]])), c5.taskR5b(), c5.taskR6()]) s.task(t)
    save(name, buildSp5Script(s.log, { ...META, overall: 'A', blueNote: '（補充驗證：示範喊注）' }), s, note)
  }
  ch5('ch5_a_全表_來源不同.R', '600 列；藍廳＋改名單兩張來源不同', 600, DEMO_SEQS[0], 'player', [0, 2])
  ch5('ch5_b_133列_同來源_無紀錄.R', '133 列（題目改用前 200 列）；沒有第三章紀錄（訓練牌局）；同來源兩張', 133, DEMO_SEQS[0], 'demo-fallback', [1, 3])
  // ================= 第六章
  const ch6 = (name: string, note: string, k: number[], habit: core6.Habit, r4: boolean) => {
    const s = new Sess(ch6Env())
    const d = core6.demoInit(k)
    for (const t of [c6.taskR1(), c6.taskR2(k), c6.taskR3(d, core6.d0Of(d.m, d.D >= 8, false, false)), c6.taskR4(ctx.data('sp6_truth.json')), c6.taskR5(habit), c6.taskR6(r4)]) s.task(t)
    save(name, buildSp6Script(s.log, { ...META, overall: 'A' }), s, note)
  }
  ch6('ch6_a_參考路線.R', '克3＋達1（佩爾逾時）、參考習慣、無暗語', [3, 1, 0, 0, 0, 0], core6.REF_HABIT, false)
  ch6('ch6_b_羅許被認錯_有暗語.R', '達1＋佩1＋范3＋羅1、習慣全 0、有前門暗語', [0, 1, 1, 3, 1, 0], { W: 0, nW: 6, S: 0, nS: 5, D: 0, nD: 4 }, true)
  writeFileSync(join(ctx.out, 'index.json'), JSON.stringify(index, null, 1))
  console.log(index.map((x) => x.name).join('\n'))
  void rVec; void CH1_APPROX_NOTE
}
