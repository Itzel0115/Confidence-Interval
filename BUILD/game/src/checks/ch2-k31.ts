/* CH2 Batch 3.1《十四份檔案》：台詞都在劇本裡、四題 R 只認真的結果（換輸入重驗、拒絕寫死）、
   讀檔的壞資料截在可信的地方、完整走一輪的存檔來回不變、示範週與加試的數字、A96 旅客照的格位。 */
import { judgeSubmission } from '../rlab/judge'
import { solution } from '../rlab/tasks'
import type { RMode, RTask } from '../rlab/tasks'
import { BEATS, MUTED, SAID, describeK31, faceCell31, faceSheet31, foldersOf, identity31, initialK31, k31Chunks, k31Tiles, newRound, printOf, sanitizeK31, spoken, stubOf, taskBlind, taskMark, taskSize, taskTake, weekOf } from '../chapters/ch2/k31'
import type { K31Round, K31State } from '../chapters/ch2/k31'
import { STRESS, SELLER, blindQueue, expected31, route31 } from '../chapters/ch2/kestrel31'
import type { Action31 } from '../chapters/ch2/folders31'
import { must, same } from './harness'
import type { Check } from './harness'

const MODES: RMode[] = ['blocks', 'cloze', 'free']
/** 跟畫面上的判題同一條路：沙盒跑一次再判 */
const judge = (t: RTask, code: string, mode: RMode = 'free') => judgeSubmission(t, mode, new Map(), null, code)
const pass = (t: RTask, code: string, what: string) => {
  for (const m of MODES) {
    const j = judge(t, code, m)
    must(j.status === 'ok', `${what}（${m}）應通過：${j.message}`)
  }
}
const fail = (t: RTask, code: string, what: string) => {
  const j = judge(t, code)
  must(j.status !== 'ok', `${what} 不該通過`)
  return j.message ?? ''
}

/** 把一輪翻到回報（親翻，奧斯卡答 hair），回傳最後的狀態 */
function playRound(rounds: K31Round[], i: number, answer: Action31 = 'hair') {
  const m = foldersOf(rounds, i)
  let s = m.start
  for (let guard = 0; s.phase !== 'report'; guard++) {
    must(guard < 90, '翻卷卡住')
    const a: Action31 = ({ shut: 'reveal', returned: 'reveal', match: 'pair', answer, open: 'file', lamp: 'look' } as Record<string, Action31>)[s.phase]
    s = m.step(s, a, s.cursor).state
  }
  return s
}

export const CH2_K31_CHECKS: Check[] = [
  {
    name: 'ch2 k31：3.1-A 停播與演出順序（選項只說一次，先認人再聽米洛說）',
    run: (ctx) => {
      const ids = new Set(ctx.ch2Script.lines.map((l) => l.id))
      same(MUTED.size, 60, '停播句數')
      for (const id of MUTED) must(ids.has(id), `停播的 ${id} 仍要留在劇本裡（行號不位移）`)
      for (const [beat, said] of Object.entries(SAID)) must(!MUTED.has(BEATS[beat as keyof typeof BEATS][0]), `${beat} 的選項句不能停播：${said}`)
      same(spoken('watch'), [], '第二份不先講「這個是」')
      same(spoken('match'), ['CH2_K088'], '對照之後才說換身分')
      same(spoken('photo'), ['CH2_K092'], '第十三份只問一句')
      same(spoken('yes'), ['CH2_K093', 'CH2_K095'], '答「有」之後接 K095')
      must(spoken('hair').includes('CH2_K097'), '選頭髮保留輕笑')
      same(spoken('half'), ['CH2_K109'], '米洛先說 K109')
      same(spoken('remaining'), ['CH2_K111'], '處長翻完才問 K111')
      same(spoken('load'), [], '加試前的閒話全停')
      same(spoken('copy'), ['CH2_K149', 'CH2_K150'], '照片只留 K149～150')
      same(spoken('back'), ['CH2_K156'], '回話只留 K156')
      const zh = new Map(ctx.ch2Script.lines.map((l) => [l.id, l.zh]))
      must(!zh.get('CH2_K029')!.includes('二十分鐘'), 'K029 拿掉二十分鐘')
      must(!identity31(1, 269).trip.includes('星期四'), '第一份的往來欄不先說星期四（留給 K083）')
      same(identity31(1, 3146), { job: '鐘錶進口商', trip: '' }, '第二份不提前寫換身分')
      return `${MUTED.size} 句停播`
    },
  },
  {
    name: 'ch2 k31：結算卡取最後完成的那一週',
    run: () => {
      const done = (week: number, fpr: number, found = 0): K31Round => ({
        ...newRound(week, fpr),
        blind: fpr === SELLER ? [{ repeat: 0, code: 'x', found, oscar: false }] : [],
        blindDone: true,
        mark: 'x',
        take: 'x',
        decision: 'another',
      })
      const k = (...rs: K31Round[]): K31State => ({ ...initialK31(), verdict: 'proof', size: 'x', rounds: rs })
      same(k31Tiles(k()), null, '還沒完成任何一週')
      same(k31Tiles(k(done(1, SELLER, 1))), [
        { label: '第 1 週・紅隼 0.2%', found: 7, sub: '標記 14 人，查完 14 人' },
        { label: '第 1 週・首次盲查', found: 1, sub: '隨機抽查 14 人' },
      ], '只走示範週')
      same(k31Tiles(k(done(1, SELLER), done(1, STRESS)))![1], { label: '第 1 週・誤報率 1%', found: 3, sub: '標記 34 人，查完 14 人，20 人未查' }, '示範週加試')
      same(k31Tiles(k(done(1, SELLER), done(1, STRESS), done(2, SELLER), done(2, STRESS))), [
        { label: '第 2 週・紅隼 0.2%', found: 5, sub: '標記 16 人，查完 14 人，2 人未查' },
        { label: '第 2 週・誤報率 1%', found: 2, sub: '標記 45 人，查完 14 人，31 人未查' },
      ], '第 1 週 → 第 2 週 → 第 2 週加試')
      same(k31Tiles(k(done(1, SELLER), done(2, SELLER, 2)))![1].label, '第 2 週・首次盲查', '換週沒加試用該週盲查')
      same(k31Tiles(k(done(1, SELLER), done(2, SELLER), done(3, SELLER), done(4, SELLER)))![0].sub, '標記 12 人，查完 12 人', '第 4 週只有 12 份')
      // 最後一輪還沒取件：退回上一個完成週
      same(k31Tiles(k(done(1, SELLER), { ...newRound(2, SELLER), blindDone: true }))![0].label, '第 1 週・紅隼 0.2%', '未完成的週不算')
    },
  },
  {
    name: 'ch2 k31：台詞都在劇本裡，講者與電話標記正確',
    run: (ctx) => {
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      const n = new Set<string>()
      for (const [beat, ids] of Object.entries(BEATS)) {
        for (const id of ids) {
          const l = byId.get(id)
          must(l, `劇本裡沒有 ${id}`)
          must(l.zh.trim().length > 0, `${id} 沒有中文`)
          must(!l.zh.includes('——'), `${id} 用了破折號`)
          if (l.speaker === 'OSCAR') must(l.radio && l.audio_fx === 'phone', `${id} 奧斯卡要走電話`)
          if (l.speaker === 'LINE') must(/^〔.+〕$/.test(l.zh), `${id} 聲音字幕要用〔〕`)
          n.add(id)
        }
        const said = SAID[beat as keyof typeof SAID]
        if (said) same(byId.get(ids[0])?.zh, said, `${beat} 的選項文字＝第一句`)
      }
      // 158 句＋E.1 的 K005a（hotelDry 與 hotel 共用前四句，只算一次）
      same(n.size, 159, '台詞總數')
      return `${n.size} 句`
    },
  },
  {
    name: 'ch2 k31：每週平均只認從資料算出來的',
    run: (ctx) => {
      const t = taskSize(ctx.sp2.travel_weeks.rows)
      pass(t, solution(t), '範本解答')
      pass(t, 'n <- sum(travel_weeks$travelers) / nrow(travel_weeks)\nn', '等價寫法')
      fail(t, 'n <- 3500\nn', '寫死 3500')
      must(fail(t, 'n <- sum(travel_weeks$travelers)\nn', '加總').includes('十二週'), '加總要說是十二週合計')
      same(t.freshVars?.map(([k]) => k), ['travel_weeks'], '只給 travel_weeks')
      const tw = t.freshVars![0][1]
      must(tw.t === 'df' && tw.cols.map(([c]) => c).join() === 'week,travelers', '不帶 list_size')
    },
  },
  {
    name: 'ch2 k31：盲查照亂序取前十四份',
    run: () => {
      for (const [week, repeat] of [
        [1, 0],
        [1, 3],
        [2, 0],
      ]) {
        const t = taskBlind(week, repeat)
        pass(t, solution(t), `第 ${week} 週第 ${repeat} 次`)
        pass(t, 'check <- queue[seq_len(min(14, length(queue)))]\ncheck', '等價寫法')
        const ids = blindQueue(weekOf(week), repeat).slice(0, 14)
        fail(t, `check <- c(${ids.join(', ')})\ncheck`, '抄編號')
        fail(t, 'check <- tail(queue, 14)\ncheck', '從尾取')
        fail(t, 'check <- head(queue, 7)\ncheck', '只取七份')
      }
    },
  },
  {
    name: 'ch2 k31：標記只認逐列的 keep，放反只觸發一次提示',
    run: () => {
      for (let week = 1; week <= 4; week++)
        for (const fpr of [SELLER, STRESS]) {
          let back = 0
          const t = taskMark(week, fpr, undefined, () => back++)
          pass(t, solution(t), `第 ${week} 週 ${fpr}`)
          pass(t, `keep <- trial$draw < ifelse(trial$agent, 0.93, ${fpr})\nsum(keep)`, '沒有 p 的等價寫法')
          fail(t, `p <- ifelse(trial$agent, ${fpr}, 0.93)\nkeep <- trial$draw < p\nsum(keep)`, '兩率放反')
          must(back > 0, '放反要通知章節')
          fail(t, `p <- ifelse(trial$agent, 0.93, ${fpr})\nsum(trial$draw < p)`, '只算總數')
          const keep = expected31(weekOf(week), fpr).keep
          fail(t, `keep <- c(${keep.map((b) => (b ? 'TRUE' : 'FALSE')).join(',')})\nsum(keep)`, '寫死整欄')
          fail(t, `p <- ifelse(trial$agent, 0.93, ${fpr === SELLER ? STRESS : SELLER})\nkeep <- trial$draw < p`, '用錯誤報率')
          same(t.freshVars?.map(([k]) => k), ['trial'], '只給 trial')
          const tr = t.freshVars![0][1]
          must(tr.t === 'df' && tr.cols.map(([c]) => c).join() === 'agent,draw', 'trial 只有 agent、draw')
        }
    },
  },
  {
    name: 'ch2 k31：取件最多十四份、不補足',
    run: () => {
      for (let week = 1; week <= 6; week++)
        for (const fpr of [SELLER, STRESS]) {
          const r = { ...newRound(week, fpr), mark: 'x' }
          const t = taskTake(r)
          pass(t, solution(t), `第 ${week} 週 ${fpr}`)
          const { flagged } = printOf(r)
          fail(t, `check <- c(${flagged.slice(0, 14).join(', ') || 'numeric(0)'})\ncheck`, '抄編號')
          fail(t, 'check <- flagged[1:14]\ncheck', '補足到十四份')
        }
    },
  },
  {
    name: 'ch2 k31：示範週、加試與換週的數字',
    run: () => {
      const row = (week: number, fpr: number) => {
        const r = newRound(week, fpr)
        const st = stubOf(r)
        const w = weekOf(week)
        return { st, files: printOf(r).files, flagged: printOf(r).flagged, oscar: w.staff[0] }
      }
      const a = row(1, SELLER)
      same([a.st.marked, a.st.checked, a.st.found], [14, 14, 7], '第 1 週 0.2%')
      same(a.files.indexOf(a.oscar) + 1, 13, '第 13 份是奧斯卡')
      const b = row(1, STRESS)
      same([b.st.marked, b.st.checked, b.st.found, b.st.oscar], [34, 14, 3, false], '第 1 週 1%')
      same(b.flagged.indexOf(b.oscar) + 1, 27, '奧斯卡排在第 27')
      same(b.st.pending, 20, '紙尾 20 行')
      const c = row(2, SELLER)
      same([c.st.marked, c.st.checked, c.st.found], [16, 14, 5], '第 2 週')
      const d = row(4, SELLER)
      same([d.st.marked, d.st.checked, d.st.found], [12, 12, 7], '第 4 週')
      // 加試：同週同人同抽數，只是名單變長
      const base = route31(weekOf(1), expected31(weekOf(1), SELLER).keep)
      same(b.flagged.filter((id) => base.includes(id)), base, '0.2% 的名單是 1% 的子集')
    },
  },
  {
    name: 'ch2 k31：讀檔的壞資料',
    run: () => {
      same(sanitizeK31(undefined), initialK31(), '3.0 存檔沒有 k31')
      same(sanitizeK31({ v: 2 }), null, '版本不符')
      same(sanitizeK31('x'), null, '型別不對')
      const k = { ...initialK31(), verdict: 'buy', size: 'n <- mean(travel_weeks$travelers)', rounds: [{ ...newRound(2, SELLER) }] }
      same(sanitizeK31(k)!.rounds, [], '第一輪不是示範週就截掉')
      const st = { ...initialK31(), verdict: 'buy', size: 'x', rounds: [{ ...newRound(1, STRESS) }] }
      same(sanitizeK31(st)!.rounds, [], '加試不能當第一輪')
      const noVerdict = { ...initialK31(), size: 'x', rounds: [newRound(1, SELLER)] }
      same(sanitizeK31(noVerdict)!.rounds, [], '沒有初判就沒有後面的輪次')
      const q = { ...initialK31(), queue: [{ key: 'a', beat: 'nope' }, { key: 'b', beat: 'zero' }], line: 3 }
      const sq = sanitizeK31(q)!
      same(sq.queue.map((c) => c.beat), ['zero'], '待播只留認得的段落')
      same(sq.line, 3, '當句行號')
      same(sanitizeK31({ ...q, line: 9 })!.line, 0, '行號超出段落')
    },
  },
  {
    name: 'ch2 k31：完整走一遍的存檔來回不變',
    run: () => {
      const round = (week: number, fpr: number): K31Round => ({
        ...newRound(week, fpr),
        blind: fpr === SELLER ? [{ repeat: 0, code: 'check <- head(queue, 14)', found: 0, oscar: false }] : [],
        blindDone: true,
        mark: 'p <- ifelse(trial$agent, 0.93, 0.002)\nkeep <- trial$draw < p',
        take: 'check <- head(flagged, 14)',
      })
      const k: K31State = { ...initialK31(), verdict: 'proof', size: 'n <- mean(travel_weeks$travelers)', rounds: [] }
      const plan: [number, number, K31Round['decision']][] = [
        [1, SELLER, 'doubt'],
        [1, STRESS, 'another'],
        [2, SELLER, 'another'],
        [3, SELLER, 'probe'],
      ]
      for (const [i, [week, fpr, d]] of plan.entries()) {
        k.rounds.push(round(week, fpr))
        // 每一步的翻卷狀態都要能讀回來
        const m = foldersOf(k.rounds, i)
        k.rounds[i].folder = m.start
        same(sanitizeK31(JSON.parse(JSON.stringify(k)))!.rounds[i].folder, m.start, `第 ${i + 1} 輪開頭`)
        k.rounds[i].folder = playRound(k.rounds, i)
        k.rounds[i].decision = d
      }
      k.p5 = true
      k.ambraHold = true
      k.heard = ['probe', 'keep']
      const back = sanitizeK31(JSON.parse(JSON.stringify(k)))!
      same(back, k, '整份')
      same(describeK31(back), '情報牆・安布拉原單', '檔案室說明')
      // 首輪答過 hair：之後再核到奧斯卡只播 known，不再問
      same(foldersOf(k.rounds, 3).start.prior, 'hair', 'prior 往下傳')
      // 加試輪之後不能再選「查千分之二」
      const bad = JSON.parse(JSON.stringify(k)) as K31State
      bad.rounds[1].decision = 'doubt'
      same(sanitizeK31(bad)!.rounds.length, 2, '加試後再選查千分之二會被截掉')
      // 結算重播：每一輪都重建一段
      const chunks = k31Chunks(k)
      same(chunks.length, 5, '每週平均＋四輪')
      must(chunks[1].code.includes('stopifnot(identical(as.numeric(check), as.numeric(head(flagged,14))))'), '重播要驗查核順序')
      must(!chunks.some((c) => c.code.includes('list_size')), '重播不帶 list_size')
    },
  },
  {
    name: 'ch2 k31：A96 旅客照格位',
    run: () => {
      same([faceCell31(1, 269), faceCell31(1, 3146)], [0, 1], '首兩格')
      // A96b 的 01～07 依序換掉 A96 第 05、10、12、13、14、17、19 格；08 備用
      same([4, 9, 11, 12, 13, 16, 18].map((c) => faceSheet31(c)), [0, 1, 2, 3, 4, 5, 6].map((k) => ({ sheet: 'A96b', cols: 4, rows: 2, col: k % 4, row: Math.floor(k / 4) })), 'A96b 換格')
      same(faceSheet31(19), { sheet: 'A96', cols: 4, rows: 5, col: 3, row: 4 }, '第 20 格沿用 A96')
      for (const week of [1, 2, 3]) {
        const w = weekOf(week)
        const ids = new Set<number>()
        for (const fpr of [SELLER, STRESS]) for (const id of printOf(newRound(week, fpr)).files) ids.add(id)
        const cells = [...ids].filter((id) => id !== w.staff[0]).map((id) => faceCell31(week, id))
        const used = cells.filter((c): c is number => c !== null)
        same(new Set(used).size, used.length, `第 ${week} 週一格一張臉`)
        same(faceCell31(week, w.staff[0]), null, '奧斯卡不用旅客照')
      }
    },
  },
]
