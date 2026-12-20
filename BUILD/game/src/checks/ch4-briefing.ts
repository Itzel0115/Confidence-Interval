/* 第二輪 CH4 簡報線（CH4_LANE_briefing_Claude.md「檢查與截圖」，製作人 2026-12-19）。
   驗：停播的八句沒有在播；016 到 008 在簡報桌播、不在工作站播；21:06 之前工作站不顯示圖書室；每一窗四種結果各播哪一句；
   倫德站不再看默契；三種離席情況的順序；R1、R2 的解答等於頁尾的數字、選錯積木有對應的檢查訊息；
   TypeScript 和 Python 的 sp4aRun 對同一批輸入結果一致（含「最晚離開」）。 */
import {
  AUC_OPTIONS,
  B10_SELF,
  BOARDING_LINES,
  BOARD_BEATS,
  BOARD_DOOR,
  BOARD_ROCHE_LABEL,
  BOARD_START,
  B5_LET_LINES,
  DESK_SPEAKER,
  DOOR_OPTIONS,
  LUND_OPTIONS,
  QA_OPTIONS,
  RETIRED,
  TELL_LINES,
  aucLines,
  arrivalLines,
  callLine,
  daskLine,
  deskGoal,
  deskLines,
  departure,
  leaveCase,
  leaveOrder,
  mangleLines,
  quickLines,
  reactionLine,
  TONIGHT_GOAL,
} from '../chapters/ch4/briefFlow'
import type { Reaction } from '../chapters/ch4/briefFlow'
import { BOARD_STANDS, coverCol, revealAt, rochePoints } from '../chapters/ch4/BoardingCutaway'
import { PURSUERS, PURSUER_ZH, gradeSp4a, sec21, sp4aRun } from '../chapters/ch4/core'
import type { Pursuer, Sp4aPlan, Sp4aResult } from '../chapters/ch4/core'
import { EDGES } from '../chapters/ch4/core'
import { DECKS, DECK_X, deckLabelPos, shortest } from '../chapters/ch4/shipGeo'
import { setSp4Truth } from '../chapters/ch4/data'
import type { Sp4Truth } from '../chapters/ch4/data'
import { taskR1, taskR2 } from '../chapters/ch4/tasks'
import { judgeSubmission } from '../rlab/judge'
import { Interp } from '../rlab/rmini'
import { answers, fillTemplate, solution } from '../rlab/tasks'
import type { RTask } from '../rlab/tasks'
import { must, same } from './harness'
import type { Check, Ctx } from './harness'

const WS = 'src/chapters/ch4/Ch4Workstation.tsx'
const OFFICE = 'src/chapters/ch4/Ch4Office.tsx'
const SAID = ['src/chapters/ch4/Ch4Workstation.tsx', 'src/chapters/ch4/Ch4Office.tsx', 'src/chapters/ch4/Ch4Opening.tsx', 'src/chapters/ch4/Ch4Comics.tsx', 'src/chapters/ch4/Ch4Summary.tsx']

const script = (ctx: Ctx) => new Set((JSON.parse(ctx.file('public/data/ch4_script.json')) as { lines: { id: string }[] }).lines.map((l) => l.id))
const loadSp4 = (ctx: Ctx) => {
  const t = JSON.parse(ctx.file('public/data/sp4_truth.json')) as Sp4Truth & { sp4a_cases: Record<string, Sp4aResult> }
  setSp4Truth(t)
  return t
}
function judge(ctx: Ctx, t: RTask, code: string) {
  loadSp4(ctx)
  const env = new Interp()
  must(env.run(t.setup ?? ''), `${t.id} setup 沒跑完`)
  return judgeSubmission(t, 'cloze', env.env, null, code)
}
const cellsOf = (ctx: Ctx, t: RTask) => {
  const j = judge(ctx, t, solution(t))
  same(j.status, 'ok', `${t.id} 解答判題`)
  const card = t.resultCard!(j.sandbox, j.code)
  must(!!card, `${t.id} 沒有結果卡`)
  return { card: card!, text: card!.cells.map((c) => `${c.label}=${c.value}`).join('；') }
}

/** sp4_model.py 的 SP4A_CASES（逐筆照抄；tuple 換成陣列） */
const S = sec21
const CASES: Record<string, Sp4aPlan> = {
  V01: {},
  V02: { ask: 'B5' },
  V03: { early_asks: ['B2'], ask: 'qa_start' },
  V04: { B1: [1, 2, 1], B2: 'explain', roc: 'timeout', B4: [1, 1, 1], early_asks: ['B4'], ask: 'qa_start', B5: [1, 1, 1], B6: [3, 1, 1], B7: [1, 3, 1] },
  V05: { ask: 'wait', qa: 'let_finish' },
  V06: { ask: 'wait', qa: 'interrupt' },
  V07: { B2: 'counter', roc: 'timeout', B4: [3, 1, 1], remedy_B4: true, B6: [1, 1, 3], dask_reply: 'curve' },
  V08: { B2: 'counter', roc: 'timeout', B4: [3, 1, 1], remedy_B4: true, B6: [1, 1, 3], dask_reply: 'agree' },
  V08b: { B2: 'counter', roc: 'timeout', B4: [3, 1, 1], remedy_B4: true, B6: [1, 1, 3], dask_reply: 'timeout' },
  V09: { B1: 'timeout', B2: 'timeout', B4: 'timeout', B5: 'timeout', B6: 'timeout', B7: 'timeout', B10: 'timeout', ask: 'qa_start' },
  V10: { skip_case: true },
  V11: { ask: 'wait', qa: 'vdb_first' },
  V12: { ask: 'wait', qa: 'vdb_first', late_ask: S(21, 55, 45) },
  V13: { b9: 'B' },
  D01: { B1: [1, 1, 1], B4: [2, 1, 2], B5: [1, 1, 1], B6: [1, 1, 2], B7: [1, 1, 1], B10: [1, 1, 1] },
  D02: { B1: [1, 1, 1], B4: [2, 1, 2], B5: 'you', B6: [1, 1, 2], B7: [1, 1, 1], B10: [1, 1, 1] },
  D03a: { B1: [1, 1, 2], B2: 'counter', B4: [2, 1, 1], B5: 'you', B6: [1, 1, 1], B7: [1, 1, 2], B10: [1, 1, 3] },
  D03b: { B1: [1, 1, 2], B2: 'counter', B4: [2, 1, 1], B5: [1, 1, 1], B6: [1, 1, 1], B7: [1, 1, 2], B10: [1, 1, 3] },
  D04: { B1: [3, 3, 3], B2: 'explain', B4: [2, 1, 3], B5: [3, 2, 1], B6: [1, 1, 3], B7: [1, 2, 3], B10: [3, 3, 2] },
  D05_bookwall: { force_D: 85, exit_dir: 'bookwall' },
  D05_left: { force_D: 85, exit_dir: 'left' },
  D05_timeout: { force_D: 85, exit_dir: 'timeout' },
  L01: { line: S(21, 45), told: true },
  L02: { ask: 'wait', qa: 'let_finish', line: S(21, 50), told: true },
  L03: { ask: 'wait', qa: 'let_finish', line: S(21, 50), told: false },
  L04: { b9: 'B', line: S(21, 50), told: true },
  L05: { b9: 'B', line: S(21, 50), told: false },
  L06: { ask: 'wait', qa: 'interrupt', line: S(21, 55), told: true },
  L07: { ask: 'wait', qa: 'interrupt', line: S(21, 50), told: false },
  L08: { ask: 'wait', qa: 'vdb_first', line: S(21, 50), told: true },
  L09: { ask: 'wait', qa: 'vdb_first', late_ask: S(21, 55, 45), line: S(22, 5), told: true },
  L10: { b9: 'C', line: S(21, 45), told: true },
  L11: { ask: 'B5', line: S(21, 45), told: true },
  L12: { ask: 'wait', qa: 'let_finish', line: S(21, 55), told: false },
}
const KEYS = ['S', 'D', 'E', 'open', 'H', 'capture', 'rows', 'wrap', 'margin', 'precise', 'windows', 'wrong', 'cap_sec', 'S_open', 'D_open', 'E_open', 'depart', 'depart_sec', 'depart_by'] as const

export const CH4_BRIEFING_CHECKS: Check[] = [
  {
    name: 'ch4 簡報線：停播的八句沒有在播（只留在 briefFlow 的 RETIRED 清單）',
    run: (ctx) => {
      same([...RETIRED], ['CH4_001', 'CH4_002', 'CH4_003', 'CH4_004', 'CH4_029_SUSP', 'CH4_050_RAP', 'CH4_050_RAP2', 'CH4_050_RAP3'], '停播清單')
      const flow = ctx.file('src/chapters/ch4/briefFlow.ts').split('\n').filter((l) => !l.startsWith('export const RETIRED')).join('\n')
      for (const f of [...SAID.map((p) => [p, ctx.file(p)] as const), ['briefFlow.ts', flow] as const])
        for (const id of RETIRED) must(!f[1].includes(`'${id}'`) && !f[1].includes(`"${id}"`), `${f[0]} 還在播 ${id}`)
      must(!ctx.file(WS).includes('vdbSusp'), '工作站不再看夫人起疑（029_SUSP 停播）')
      return `${RETIRED.length} 句`
    },
  },
  {
    name: 'ch4 簡報線：016 到 008 在 2304 室的簡報桌播，工作站一句都不播；21:06 之前工作站沒有圖書室',
    run: (ctx) => {
      const ws = ctx.file(WS)
      const ids = new Set([0, 1, 2, 3].flatMap((k) => deskLines(k as 0 | 1 | 2 | 3)))
      for (const id of ids) must(!ws.includes(`'${id}'`), `工作站在播 ${id}`)
      must(/deskBeats\(/.test(ctx.file(OFFICE)), '簡報桌照 deskBeats 播')
      // 21:06 才進圖書室：setInLib(true) 只有一處，緊接著 setClock('21:06')；工作站一開始（簡報那一幕）inLib 是 false
      same(ws.split('setInLib(true)').length - 1, 1, 'setInLib(true) 的次數')
      must(/setInLib\(true\)[\s\S]{0,220}setClock\('21:06'\)/.test(ws), 'setInLib(true) 跟 21:06 綁在一起')
      must(ws.indexOf("s.comic('ch4_pier_boarding')") < ws.indexOf('setInLib(true)'), '21:05 登船那一格在進圖書室之前')
      must(/useState\(act !== 'briefing'\)/.test(ws), '簡報那一幕的 inLib 一開始是 false')
      return `${ids.size} 句在簡報桌`
    },
  },
  {
    name: 'ch4 簡報線：每一窗各種結果播哪一句（台詞都在劇本裡）',
    run: (ctx) => {
      const ids = script(ctx)
      const want: Record<'B4' | 'B6' | 'B7', string> = { B4: 'CH4_055', B6: 'CH4_064', B7: 'CH4_069' }
      const map: [Reaction, string | null][] = [['precise', null], ['soft', '_SOFT'], ['timeout', '_SOFT'], ['wrong2', '_SOFT'], ['hard', '_HARD'], ['half', '_HARD'], ['wrong', '_WRONG']]
      const all: string[] = []
      for (const w of ['B4', 'B6', 'B7'] as const)
        for (const [g, suf] of map) {
          same(reactionLine(w, g), suf ? want[w] + suf : null, `${w} ${g}`)
          if (suf) all.push(want[w] + suf)
        }
      same(AUC_OPTIONS.map((o) => aucLines(o.id)), [['CH4_045_COUNTER'], ['CH4_045_SOFT_GIVE'], ['CH4_045_ROC_OK', 'CH4_045_DASK'], ['CH4_045_PASS']], 'AUC 四個選項')
      same(aucLines('timeout'), ['CH4_045_PASS'], 'AUC 逾時')
      same(['curve', 'agree', 'timeout'].map(daskLine), ['CH4_073_CURVE', 'CH4_073_AGREE', 'CH4_073_WAIT'], '少校那一題')
      same(['gv7', 'slow', 'page'].map(quickLines), [['CH4_071_GV7', 'CH4_071_GV7B'], ['CH4_071_SLOW'], ['CH4_071_PAGE']], '隨口問')
      same(['better', 'ok', 'timeout'].map(mangleLines), [['CH4_069_BETTER', 'CH4_069_SAB'], ['CH4_069_OK'], ['CH4_069_FAIL']], '改口小題')
      same([callLine('done', true), callLine('line', true), callLine('line', false)], ['CH4_080_DONE', 'CH4_080_TIME', 'CH4_080_TIME_LATE'], '艾達叫他走')
      same(arrivalLines(true), ['CH4_074', 'CH4_075_TREND', 'CH4_076', 'CH4_077', 'CH4_077A'], '中央車站（照今晚這三段）')
      same(arrivalLines(false)[1], 'CH4_075_NOTREND', '中央車站（照過去的紀錄）')
      same([...B10_SELF], ['CH4_081_SELF', 'CH4_081_SAB'], '夫人自己問')
      same([...B5_LET_LINES], ['CH4_059_LET', 'CH4_059_LET2', 'CH4_060_LET'], '讓他自己問')
      same(QA_OPTIONS.map((o) => o.sub), ['21:43', '大約 21:46', '大約 21:49'], '問答選項下面的時間')
      same(DOOR_OPTIONS.map((o) => o.label), ['左手邊的備餐間', '書牆後面的小門，繞到備餐間'], '門的選項')
      const ws = ctx.file(WS)
      for (const id of ['CH4_039_SOFT', 'CH4_039_HARD', 'CH4_039_WRONG', 'CH4_039_W2', 'CH4_055_SAB', 'CH4_055_W2', 'CH4_059_NONE', 'CH4_061A', 'CH4_064_P', 'CH4_067A', 'CH4_069_P', 'CH4_070_LATER', 'CH4_070A', 'CH4_078'])
        must(ws.includes(`'${id}'`), `工作站沒有播 ${id}`)
      const every = [...all, ...AUC_OPTIONS.flatMap((o) => aucLines(o.id)), 'CH4_073_CURVE', 'CH4_073_AGREE', 'CH4_073_WAIT', 'CH4_071_GV7', 'CH4_071_GV7B', 'CH4_071_SLOW', 'CH4_071_PAGE', 'CH4_069_OK', 'CH4_080_DONE', 'CH4_080_TIME', 'CH4_080_TIME_LATE', 'CH4_077A', 'CH4_077_DASK', 'CH4_077_SAB', 'CH4_081_SAB']
      for (const id of every) must(ids.has(id), `劇本裡沒有 ${id}`)
      // 拼得不精準時提示字留在下面：反應台詞之外照舊 showToast
      must(/const react = async[\s\S]{0,260}showToast\(FEEDBACK\[g\]\)/.test(ws), '反應台詞之後提示字照舊')
      return `${every.length} 句`
    },
  },
  {
    name: 'ch4 簡報線：倫德站不再看默契；告訴奧斯卡一律播 050A、051_OSCAR',
    run: (ctx) => {
      const ws = ctx.file(WS)
      same([...TELL_LINES], ['CH4_050A', 'CH4_051_OSCAR'], '告訴奧斯卡')
      same(LUND_OPTIONS.map((o) => o.id), ['tell', 'keep'], '倫德站的選項')
      const a = ws.indexOf("await s.say('CH4_049A')")
      const b = ws.indexOf('await s.say(...TELL_LINES)')
      must(a > 0 && b > a, '049A 到 050A 的段落')
      const seg = ws.slice(a, b + 40)
      must(!/rapport|ch4\(\)\.r3|rapportIn/.test(seg), '倫德站那一段看了默契')
      must(seg.includes("await s.say('CH4_049B')"), '還照過去的紀錄時播 049B 再問一次')
      return '049A → 049B（照過去的紀錄時）→ 050A、051_OSCAR'
    },
  },
  {
    name: 'ch4 簡報線：三種離席情況的順序（21:50 以前、21:50 到 21:58、21:58 以後）',
    run: () => {
      same([leaveCase(S(21, 49, 59)), leaveCase(S(21, 50)), leaveCase(S(21, 57, 59)), leaveCase(S(21, 58))], ['early', 'pell', 'pell', 'seated'], '切點')
      same(leaveOrder('early'), ['door', 'CH4_085_M2', 'comic', 'CH4_082', 'CH4_083', 'A112', 'CH4_083A', 'CH4_084_EMPTY', 'end', 'CH4_086'], '21:50 以前')
      same(leaveOrder('pell'), ['door', 'CH4_085_PELL', 'CH4_085_M1', 'CH4_085_M1A', 'comic', 'CH4_082', 'CH4_083', 'A112', 'CH4_083A', 'CH4_084_EMPTY', 'end', 'CH4_086'], '21:50 到 21:58')
      same(leaveOrder('seated'), ['comic', 'CH4_082', 'CH4_083', 'A112', 'CH4_083A', 'CH4_084', 'door', 'CH4_085_M0', 'end', 'CH4_086'], '21:58 以後')
      // 舊存檔沒有離席時間：用自然講完的時間
      same(departure({ wrap_sec: S(21, 53) }), { sec: S(21, 53), by: 'done' }, '舊存檔')
      same(departure({ wrap_sec: S(21, 53), depart_sec: S(21, 50), depart_by: 'line' }), { sec: S(21, 50), by: 'line' }, '新存檔')
      return '三種'
    },
  },
  {
    name: 'ch4 簡報線：R1、R2 的解答等於頁尾的數字；選錯積木有對應的檢查訊息',
    run: (ctx) => {
      const r1 = taskR1()
      const c1 = cellsOf(ctx, r1).text
      for (const w of ['54.8%、22.2%、4.9%', '0.994%', '1,497']) must(c1.includes(w), `R1 結果卡少了 ${w}（${c1}）`)
      const r2 = taskR2()
      const k2 = cellsOf(ctx, r2)
      for (const w of ['60%', '21:50']) must(k2.text.includes(w), `R2 結果卡少了 ${w}（${k2.text}）`)
      must((k2.card.note ?? '').includes('30%') && (k2.card.note ?? '').includes('21:55'), 'R2 結果卡註記照過去的紀錄 30% 和 21:55')
      // 每個空格的每個錯的積木：判題不能過，而且要給一句話
      let n = 0
      for (const t of [r1, r2]) {
        const ans = answers(t)
        for (const b of t.blanks)
          for (const c of b.chips) {
            if (c.v === b.answer) continue
            const j = judge(ctx, t, fillTemplate(t.template, { ...ans, [b.id]: c.v }))
            must(j.status !== 'ok', `${t.id} 第 ${b.id} 格放 ${c.v} 竟然過了`)
            must(!!j.message && j.message.length > 4, `${t.id} 第 ${b.id} 格放 ${c.v} 沒有檢查訊息`)
            n++
          }
      }
      return `${n} 個錯的積木都有訊息`
    },
  },
  {
    name: 'ch4 簡報線：TypeScript 的 sp4aRun 和 Python 的 sp4a_run 對同一批輸入（含「最晚離開」L01～L12）結果一致',
    run: (ctx) => {
      const t = loadSp4(ctx)
      same(Object.keys(CASES).sort(), Object.keys(t.sp4a_cases).sort(), '案例清單')
      for (const [k, plan] of Object.entries(CASES)) {
        const ts = sp4aRun(plan)
        const py = t.sp4a_cases[k]
        for (const key of KEYS) same(ts[key], py[key], `${k}.${key}`)
        // 腳本化 B5 的紀錄兩邊寫法本來就不同（TS 寫 scripted、Python 寫 tuple），比之前先統一
        const norm = (l: string[]) => l.map((x) => (x.startsWith('B5:(') ? 'B5:scripted' : x))
        same(norm(ts.log), norm(py.log as string[]), `${k}.log`)
      }
      // 沒有那條線的輸入：離席＝自然講完（舊的算法）
      for (const k of Object.keys(CASES).filter((x) => !x.startsWith('L'))) {
        same(t.sp4a_cases[k].depart, t.sp4a_cases[k].wrap, `${k} 沒有線時離席＝自然講完`)
        same(t.sp4a_cases[k].depart_by, 'done', `${k} 沒有線`)
      }
      // 離席只會比自然講完早，不早於擷取結束
      for (const k of Object.keys(CASES).filter((x) => x.startsWith('L'))) {
        const r = t.sp4a_cases[k]
        must(r.depart_sec! <= r.wrap_sec!, `${k} 離席晚於自然講完`)
        if (r.depart_by === 'line') must(r.depart_sec! >= r.open_sec! + r.cap_sec!, `${k} 擷取還沒結束就走`)
      }
      // 到線時夫人的問題還沒問：照「直接收尾」計分（六窗）
      same([t.sp4a_cases.L04.windows, t.sp4a_cases.L04.depart_by], [6, 'line'], 'L04 跳過夫人的問題')
      const g = gradeSp4a(sp4aRun(CASES.L04), { askedEarlyOk: true, trendWrap: true, b9Right: false, tableBeforeVdb: true })
      must(['A', 'B', 'C'].includes(g.analysis), 'L04 評等算得出來')
      return `${Object.keys(CASES).length} 組`
    },
  },
  {
    name: 'ch4 簡報線補修：簡報桌上夫人每一句的字幕名字是「范德堡夫人（電話）」，進圖書室以後照舊；接通之後左上的目標收掉；R3 那句檢查訊息換字',
    run: (ctx) => {
      const lines = (JSON.parse(ctx.file('public/data/ch4_script.json')) as { lines: { id: string; speaker: string }[] }).lines
      const by = new Map(lines.map((l) => [l.id, l.speaker]))
      const desk = [...new Set([0, 1, 2, 3].flatMap((k) => deskLines(k as 0 | 1 | 2 | 3)))]
      const vdb = desk.filter((id) => by.get(id) === 'VDB')
      same(vdb, ['CH4_011', 'CH4_013', 'CH4_014', 'CH4_015', 'CH4_018', 'CH4_019', 'CH4_019A', 'CH4_019C'], '簡報桌上夫人說的句子')
      same(DESK_SPEAKER, { VDB: '范德堡夫人（電話）' }, '簡報桌的字幕名字')
      const office = ctx.file(OFFICE)
      const deskSrc = ctx.file('src/chapters/ch4/Ch4BriefDesk.tsx')
      // 簡報桌開著時字幕換成 DeskSubtitles（名字照 DESK_SPEAKER），關上之後回到共用的那一份；共用的 Subtitles 沒改
      must(/\{desk\.open \? <DeskSubtitles \/> : <Subtitles variant="overlay" \/>\}/.test(office), '簡報桌開著時用 DeskSubtitles')
      must(/const own = DESK_SPEAKER\[speaker\]/.test(deskSrc) && /deskSpeakerLabel\(line\.speaker/.test(deskSrc), 'DeskSubtitles 的名字照 DESK_SPEAKER')
      must(!ctx.file('src/chapters/ch4/LibraryEntry.tsx').includes('DeskSubtitles') && !ctx.file(WS).includes('DeskSubtitles'), '進圖書室以後不經過簡報桌的名字')
      must(!ctx.file('src/components/Comms.tsx').includes('（電話）'), '共用的字幕沒改')
      // 左上的目標：走到簡報桌之前和到了還沒接通照舊；接通之後收掉；008 播完是今晚的目標
      same(deskGoal('enter', false), { label: '當前目標', text: '走到簡報桌，接通奧斯卡' }, '進門')
      same(deskGoal('desk', false), { label: '當前目標', text: '走到簡報桌，接通奧斯卡' }, '到了簡報桌還沒接通')
      same(deskGoal('desk', true), null, '接通之後')
      same(deskGoal('seat', true), { label: '今晚的目標', text: TONIGHT_GOAL }, '008 之後')
      must(/deskGoal\(beat, desk\.connected\)/.test(office), '2304 室照 deskGoal 顯示')
      const tasks = ctx.file('src/chapters/ch4/tasks.ts')
      must(tasks.includes('最壞的情況要用 R1 算出的上限：只驗了 300 個人，誤報率可能高到那裡。'), 'R3 檢查訊息的新字')
      must(!tasks.includes('撐得住'), 'R3 檢查訊息不寫「撐得住」')
      return `夫人 ${vdb.length} 句；目標四種；R3 一句`
    },
  },
  {
    name: 'ch4 簡報線登船：009A 左欄換到「船剖面」，整艘蓋著船殼；022 起奧斯卡沿格子圖走到哪一格揭開哪一格，四個手下一個一個在揭開的格子裡出現、掛上標籤；022B 羅許的人是灰色標記；21:06 收掉',
    run: (ctx) => {
      // 台詞：009A 之後依序 022、022A、022B，門口 023 到 025
      same(BOARD_BEATS.map((b) => b.line), BOARDING_LINES.slice(1), '登船三句')
      same(BOARD_BEATS.filter((b) => b.roche).map((b) => b.line), ['CH4_022B'], '羅許的人在 022B 出現')
      const order = BOARD_BEATS.flatMap((b) => b.stops.flatMap((s) => (s.who ? [s.who] : [])))
      same([...order].sort(), [...PURSUERS].sort(), '四個手下各指一次')
      // 每一步都是格子圖上相鄰的兩格
      const adj = new Set(EDGES.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]))
      const cells = [BOARD_START, ...BOARD_BEATS.flatMap((b) => b.stops.map((s) => s.cell)), BOARD_DOOR]
      let path = [BOARD_START]
      for (const c of cells.slice(1)) path = path.concat(shortest(path[path.length - 1], c).slice(1))
      for (let i = 1; i < path.length; i++) must(adj.has(`${path[i - 1]}|${path[i]}`), `${path[i - 1]} 到 ${path[i]} 不相鄰`)
      same(path, ['4PM', '5PM', '6PM', '7PM', '7PA'], '從登船口沿大樓梯到圖書室門口')
      // 揭開的順序：被指之前他那一格還蓋著，被指的那一刻揭開；羅許的人在 022B 時都在揭開的格子裡
      const cellOf = (p: Pursuer) => {
        const st = BOARD_STANDS.find((s) => s.p === p)!
        return `${st.deck}:${coverCol(st.deck, st.x)}`
      }
      const open = new Set<string>()
      let at = BOARD_START
      for (const b of BOARD_BEATS) {
        for (const st of b.stops) {
          // 奧斯卡走到這一層之前，被指的人那一格還蓋著
          if (st.who) must(!open.has(cellOf(st.who)), `${st.who} 還沒被指就看得到`)
          for (const c of shortest(at, st.cell).slice(1)) for (const k of revealAt(c)) open.add(k)
          at = st.cell
          for (const k of revealAt(st.cell, st.who)) open.add(k)
          if (st.who) must(open.has(cellOf(st.who)), `${st.who} 被指的時候那一格沒揭開`)
        }
        if (b.roche) for (const r of rochePoints()) must(open.has(`${r.deck}:${coverCol(r.deck, r.x)}`), `羅許的人 ${r.cell} 在蓋著的格子裡`)
      }
      same(rochePoints().length, 4, '羅許的人四個位置')
      // 標籤：手下照船剖面上的叫法，羅許的人是灰色標記；字不小於 12 px
      same(BOARD_ROCHE_LABEL, '羅許的保全', '灰色標記的字')
      const comp = ctx.file('src/chapters/ch4/BoardingCutaway.tsx')
      must(comp.includes('{PURSUER_ZH[st.p]}') && comp.includes('{BOARD_ROCHE_LABEL}'), '標籤的字從 PURSUER_ZH、BOARD_ROCHE_LABEL 來')
      must(/<ShipCutaway [^>]*cover=\{\{ revealed: v\.revealed \}\}/.test(comp), '用船內線 ShipCutaway 的 cover')
      must(!/text-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/.test(comp), '剖面上的字不小於 12 px')
      must(!comp.includes('cuffH'), '登船剖面不再預留袖扣小圖高度')
      must(comp.includes('deckLabelPos(') && comp.includes('data-testid="ch4-board-intel"'), '登船剖面有船殼內緣樓層牌與五格情資圖例條')
      for (const d of DECKS) {
        const pos = deckLabelPos(d)
        must(pos.x > DECK_X[d][0] && pos.x < DECK_X[d][1], `${d}F 樓層牌 x=${pos.x} 超出船殼內緣`)
      }
      same(Object.values(PURSUER_ZH).length, 4, '四個名字')
      // 工作站：009A 換到船剖面分頁，不疊袖扣小圖，門口那幾句播完收掉，21:06 之後分頁裡沒有船剖面
      const ws = ctx.file(WS)
      must(!ws.includes('setCuff('), '登船階段不再渲染右下袖扣小圖')
      const i9 = ws.indexOf("setTabs(['train', 'ship', 'docs'])")
      must(i9 > 0 && i9 < ws.indexOf('await s.say(l9a)'), '009A 之前換到船剖面')
      must(ws.indexOf('setBoard(null)') > ws.indexOf('s.say(...DOOR_LINES)') && ws.indexOf('setBoard(null)') < ws.indexOf('setInLib(true)'), '門口之後、21:06 之前收掉')
      must(/setInLib\(true\)\s*setTabs\(\['live', 'train', 'docs'\]\)/.test(ws), '21:06 的分頁沒有船剖面')
      return `${path.join('→')}；${order.map((p) => PURSUER_ZH[p]).join('、')}；羅許的人 4`
    },
  },
  {
    name: 'ch4 進圖書室人員介紹：改由玩家點擊推進（無自動掃過）、細黃銅折線引導（無圓圈框）、佩爾卡片在左上不遮頭、頂部常駐名牌列與工作站頭像回查',
    run: (ctx) => {
      const entry = ctx.file('src/chapters/ch4/LibraryEntry.tsx')
      const ws = ctx.file(WS)
      const prompter = ctx.file('src/chapters/ch4/Prompter.tsx')
      must(!entry.includes('CARD_MS') && !ws.includes('CARD_MS'), '取消 2.5 秒自動掃過')
      must(entry.includes('data-testid="ch4-entry-next"') && entry.includes('data-testid="ch4-entry-callout"') && entry.includes('data-testid="ch4-entry-roster"'), '下一位按鈕、細黃銅折線與頂部名牌列都在')
      must(entry.includes('略過介紹'), '保留略過介紹按鈕')
      must(ws.includes('waitEntryNext(s)'), '工作站等待玩家推進介紹卡')
      must(prompter.includes('data-testid="ch4-mini-dossier"'), '工作站右欄頭像可回查迷你身分卡')
      return '玩家控節奏、4 張卡零遮頭、頂部名牌列與工作站回查'
    },
  },
  {
    name: 'ch4 N37 夜車風險儀表：五站橫向加速進度條、雙 KPI 對比卡、鐘形機率山丘與最晚離開互動滑桿',
    run: (ctx) => {
      const stage = ctx.file('src/chapters/ch4/BriefingStage.tsx')
      must(stage.includes('data-testid="train-track"'), '五站橫向鐵路進度條')
      must(stage.includes('bellPath(') && stage.includes('f.lund_trend.sd_lib'), '依真實均值與標準差繪製鐘形機率山丘')
      must(stage.includes('data-testid="train-wrap-slider"') && stage.includes('data-testid="train-wrap-explain"'), '最晚離開互動滑桿與即時說明')
      must(stage.includes('data-testid="train-model"') && stage.includes('data-testid="train-trend"'), '雙 KPI 模型切換卡')
      return '五站進度條、雙 KPI 卡、鐘形山丘、45–70 分滑桿'
    },
  },
  {
    name: 'ch4 空間升級（項目 7～10）：提詞器收折 48px 肖像、寫 R 收窄右欄拓寬左欄（僅 CH4）、90 秒擷取儀表與斷崖標記、卷宗進頂欄 [F] 與雙欄結算卡',
    run: (ctx) => {
      const ws = ctx.file(WS)
      const shell = ctx.file('src/components/WorkstationShell.tsx')
      const top = ctx.file('src/components/TopBar.tsx')
      const file = ctx.file('src/chapters/ch4/AaltoFile.tsx')
      const stage = ctx.file('src/chapters/ch4/BriefingStage.tsx')
      const sum = ctx.file('src/chapters/ch4/Ch4Summary.tsx')
      must(ws.includes('data-testid="ch4-oscar-compact"') && ws.includes('h-[48px]'), '項目 7：提詞器啟用時奧斯卡收折為 48px 精簡橫向條')
      must(shell.includes('ch4Cols?: string') && ws.includes("showR ? '35fr 45fr 20fr'") && ws.includes("'66fr 34fr'"), '項目 8：WorkstationShell 可選 ch4Cols 預設不設，僅 CH4 問答拓寬右欄且寫 R 平衡三欄保留完整奧斯卡')
      must(stage.includes('data-testid="ch4-mirror-hud"') && stage.includes('◀ 分數斷崖'), '項目 9：90 秒擷取儀表與 279→280 斷崖標記')
      must(top.includes('rightExtra') && !file.includes('writingMode') && file.includes('[F]') && ws.includes('topRightExtra='), '項目 10：卷宗移入頂欄 [F] 且移除左緣浮動直書標籤')
      must(sum.includes('data-layout="two-col"'), '項目 10：結算卡展開為雙欄檔案報告')
      return '提詞器 48px、R 寬左欄、鏡像儀表、頂欄卷宗 [F]、雙欄結算'
    },
  },
]
