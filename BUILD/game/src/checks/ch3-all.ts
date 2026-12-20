/* CH3 全章（製作人 2026-12-17，CH3_ALL_Claude.md 第 12 節的十四項）。
   驗：劇本檔兩份一致、163 筆；現役台詞都有程式播、停播的 27 句沒有；禁用字與跨章連戲；第 8、20 手和洗手間沒有選單；
   第 8、20 手的對應與 gradeCh3 跟上一版同輸入同結果；第 4 手寫死潮的判斷；藍廳新觸發只在該播的那一回合播一次；
   第三段參考表三邊一致、每一手換新；絨布上的數字只來自她的程式。 */
import { blueCloseLine, blueLinesAfter, blueLinesLate, gradeCh3, h20Of, h8Of, net100, settle, referenceBlue, referenceMain, stakeTiers, suspFlag } from '../chapters/ch3/core'
import type { BlueRound, Card } from '../chapters/ch3/core'
import { NO_TOOL, evalTool, handsLeft, part3SessionR, taskTool, tideFrozen, toolInputs, toolProgram } from '../chapters/ch3/tool'
import { blockNums } from '../chapters/ch3/betrow'
import { Interp, numValue } from '../rlab/rmini'
import { solution } from '../rlab/tasks'
import { must, near, same } from './harness'
import type { Check, Ctx } from './harness'

interface Line {
  id: string
  branch: string
  speaker: string
  zh: string
}
const lines = (ctx: Ctx): Line[] => (JSON.parse(ctx.file('public/data/ch3_script.json')) as { lines: Line[] }).lines
const byId = (ctx: Ctx) => new Map(lines(ctx).map((l) => [l.id, l]))
const active = (ctx: Ctx) => lines(ctx).filter((l) => l.branch !== 'retired_round2')
const zh = (ctx: Ctx, id: string) => {
  const l = byId(ctx).get(id)
  must(l, `${id} 不在劇本檔`)
  return l.zh
}

const CH3_FILES = [
  'BlueRoomTable.tsx', 'Ch3Comics.tsx', 'Ch3Office.tsx', 'Ch3Opening.tsx', 'Ch3Summary.tsx', 'Ch3Washroom.tsx', 'Ch3Workstation.tsx', 'Plates.tsx',
  'TableFelt.tsx', 'TableSide.tsx', 'TheoCard.tsx', 'TidelineTable.tsx', 'betrow.ts', 'core.ts', 'data.ts', 'felt.ts', 'index.ts', 'replay.ts', 'start.ts', 'tasks.ts', 'tool.ts',
]
/** 去掉註解的原始碼（註解裡提到的編號不算「會播」） */
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
const src = (ctx: Ctx, f: string) => stripComments(ctx.file(`src/chapters/ch3/${f}`))
/** 程式裡用變數拼出來的編號：前綴 → 可能的結尾 */
const TEMPLATES: Record<string, string[]> = {
  CH3_014: ['A', 'B', 'C'],
  CH3_042: ['B', 'C'],
  CH3_048: ['A', 'B', 'C'],
  CH3_054: ['A', 'B', 'C'],
  CH3_070: ['A', 'B', 'C'],
  CH3_074_S: ['0', '1', '2', '3'],
}
function playedIds(ctx: Ctx): Set<string> {
  const out = new Set<string>()
  for (const f of CH3_FILES) {
    const s = src(ctx, f)
    for (const m of s.matchAll(/CH3_[0-9A-Za-z_]+/g)) {
      const after = s.slice(m.index! + m[0].length, m.index! + m[0].length + 2)
      if (after === '${') {
        const exp = TEMPLATES[m[0]]
        must(exp, `${f} 有沒列在檢查裡的拼接編號 ${m[0]}\${…}`)
        for (const e of exp) out.add(m[0] + e)
      } else out.add(m[0])
    }
  }
  return out
}

const deckOf = (ctx: Ctx, k: 'main' | 'blue'): Card[] => (JSON.parse(ctx.file('public/data/sp3_truth.json')) as { decks: Record<string, [number, string][]> }).decks[k].map(([r, s]) => ({ r, s }))
/** 用 gradeCh3 的四個等第串成一串；44d04fb 的 core.ts 跑同一組 180 種輸入得到的就是這一串 */
const GRADE_44D =
  'AAAACACCAABAAAAACACCAABAABAACBCCABBBABAACBCCABBBABAACBCCABBBABAACBCCABBBABAACBCCABBBACABCCCCACBBACABCCCCACBBACABCCCCACBBABAACBCCABBBABAACBCCABBBACABCCCCACBBACABCCCCACBBACABCCCCACBBAAAACACCAABAAAAACACCAABAABAACBCCABBBABAACBCCABBBABAACBCCABBBABAACBCCABBBABAACBCCABBBACABCCCCACBBACABCCCCACBBACABCCCCACBBABAACBCCABBBABAACBCCABBBACABCCCCACBBACABCCCCACBBACABCCCCACBBABAACBCCABBBABAACBCCABBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBABAACBCCABBBABAACBCCABBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBBACABCCCCACBB'

/** 藍廳回合紀錄：只填觸發會看的欄位 */
const rd = (round: number, o: { win: boolean; weak: boolean; susp: number; pCall?: number; timeout?: boolean }): BlueRound =>
  ({ round, win: o.win, intent: o.weak ? 'LOSE' : 'WIN', susp: o.susp, pCall: o.pCall ?? 0.35, timeout: o.timeout ?? false }) as BlueRound
/** 一份紀錄從第 1 回合播到最後一回合，每一句各在第幾回合 */
function blueTimeline(rs: BlueRound[]): Map<string, number[]> {
  const at = new Map<string, number[]>()
  for (let i = 1; i <= rs.length; i++) for (const id of [...blueLinesAfter(rs, i), ...blueLinesLate(rs, i)]) at.set(id, [...(at.get(id) ?? []), i])
  return at
}

/** 第 11 手（參考局）：潮 6、籌碼 4,720、牌格 */
const H11 = { tide: 6, counts: [2, 3, 2, 1, 2, 3, 2, 4, 4], money: { bank: 4720, hand: 11 } }
const good3 = () => fullProgram()
/** 三段都照範本寫好的「我的程式」 */
const fullProgram = () => solution(taskTool(3, H11.tide, H11.counts, null, H11.money))
const csvRows = (text: string) => {
  const m = new Map<string, number>()
  for (const line of text.split(/\r?\n/).slice(1)) {
    const c = line.split(',').map((x) => x.replace(/^"|"$/g, ''))
    if (c.length >= 3) m.set(`${c[0]}|${c[1]}`, Number(c[2]))
  }
  return m
}

export const CH3_ALL_CHECKS: Check[] = [
  {
    name: 'ch3 全章 1：兩份劇本檔一字不差、163 筆、沒有重複編號',
    run: (ctx) => {
      const a = ctx.file('public/data/ch3_script.json')
      const b = ctx.file('../contracts/ch3_script.json')
      must(a.replace(/\r\n/g, '\n') === b.replace(/\r\n/g, '\n'), 'BUILD/contracts 與 public/data 的 ch3_script.json 不一樣')
      const ls = lines(ctx)
      same(ls.length, 163, '劇本筆數')
      same(new Set(ls.map((l) => l.id)).size, ls.length, '不重複的編號數')
      same(ls.filter((l) => l.branch === 'retired_round2').length, 27, '停播（retired_round2）筆數')
      return `${ls.length} 筆，現役 ${ls.length - 27}`
    },
  },
  {
    name: 'ch3 全章 2：現役台詞每一句都有程式播或顯示；停播的 27 句沒有程式會播',
    run: (ctx) => {
      const played = playedIds(ctx)
      const missing = active(ctx).filter((l) => !played.has(l.id)).map((l) => l.id)
      same(missing, [], '沒有程式會播的現役台詞')
      const ghost = lines(ctx).filter((l) => l.branch === 'retired_round2' && played.has(l.id)).map((l) => l.id)
      same(ghost, [], '程式還會播的停播台詞')
      const unknown = [...played].filter((id) => /^CH3_\d/.test(id) && !byId(ctx).has(id))
      same(unknown, [], '程式裡有、劇本檔沒有的編號')
      return `程式引用 ${played.size} 個編號`
    },
  },
  {
    name: 'ch3 全章 3：現役台詞沒有「分析師」「柯倫小姐」「門房」「舷梯」「安布拉大飯店」「弱邊」「常規」',
    run: (ctx) => {
      for (const w of ['分析師', '柯倫小姐', '門房', '舷梯', '安布拉大飯店', '弱邊', '常規']) {
        const hit = active(ctx).filter((l) => l.zh.includes(w)).map((l) => l.id)
        same(hit, [], `含「${w}」的現役台詞`)
      }
    },
  },
  {
    name: 'ch3 全章 4：「局裡」在現役台詞裡只出現在 048A',
    run: (ctx) => same(active(ctx).filter((l) => l.zh.includes('局裡')).map((l) => l.id), ['CH3_048A'], '含「局裡」的現役台詞'),
  },
  {
    name: 'ch3 全章 5：跨章連戲（077 的我的七、妳的七；CH5_067C、067D；002；003）',
    run: (ctx) => {
      const z77 = zh(ctx, 'CH3_077')
      must(z77.includes('我的七') && z77.includes('妳的七'), `077：${z77}`)
      // 第五章第二輪：「是我的七，還是妳的七？」改在 04:25 的電話裡回答（CH5_067C、CH5_067D，每個玩家都聽得到）
      const ch5Lines = (JSON.parse(ctx.file('public/data/ch5_script.json')) as { lines: Line[] }).lines
      const c67 = ch5Lines.find((l) => l.id === 'CH5_067C')
      const d67 = ch5Lines.find((l) => l.id === 'CH5_067D')
      must(c67 && c67.zh.includes('是我的七'), `CH5_067C：${c67?.zh}`)
      must(d67 && d67.zh.includes('妳的七') && d67.zh.includes('我的七'), `CH5_067D：${d67?.zh}`)
      const z2 = zh(ctx, 'CH3_002')
      must(z2.includes('船長晚宴') && z2.includes('邀請卡'), `002：${z2}`)
      const z3 = zh(ctx, 'CH3_003')
      for (const w of ['五千', '兩萬', '藍廳']) must(z3.includes(w), `003 沒有「${w}」：${z3}`)
    },
  },
  {
    name: 'ch3 全章 6：藍廳的前因（057、062S 喊得很差；058 買家；048B 還是坐在我旁邊）',
    run: (ctx) => {
      for (const id of ['CH3_057', 'CH3_062S']) must(zh(ctx, id).includes('喊得很差'), `${id}：${zh(ctx, id)}`)
      must(zh(ctx, 'CH3_058').includes('買家'), `058：${zh(ctx, 'CH3_058')}`)
      must(zh(ctx, 'CH3_048B').includes('還是坐在我旁邊'), `048B：${zh(ctx, 'CH3_048B')}`)
    },
  },
  {
    name: 'ch3 全章 7：邀請卡（079 不念時間、卡上有星期日晚上九點；080 船東與夫人；087 以「妳該下班了。」收尾）',
    run: (ctx) => {
      const z79 = zh(ctx, 'CH3_079')
      must(!/[0-9０-９]|點|時|星期|禮拜/.test(z79), `079 念了時間：${z79}`)
      must(stripComments(ctx.file('src/chapters/ch3/Ch3Washroom.tsx')).includes('星期日晚上九點'), '邀請卡上沒有「星期日晚上九點」')
      const z80 = zh(ctx, 'CH3_080')
      must(z80.includes('船東') && z80.includes('夫人'), `080：${z80}`)
      must(zh(ctx, 'CH3_087').endsWith('妳該下班了。'), `087：${zh(ctx, 'CH3_087')}`)
    },
  },
  {
    name: 'ch3 全章 8：前後呼應（潮線牌、粗花呢、卡片的戒指與報數字、031R 提奧多）',
    run: (ctx) => {
      for (const id of ['CH3_010', 'CH3_050']) must(zh(ctx, id).includes('潮線牌'), `${id}：${zh(ctx, id)}`)
      for (const id of ['CH3_050', 'CH3_090']) must(zh(ctx, id).includes('粗花呢'), `${id}：${zh(ctx, id)}`)
      const card = ctx.file('src/chapters/ch3/TheoCard.tsx')
      must(card.includes('上了牌桌他會戴戒指。'), '卡片沒有「上了牌桌他會戴戒指。」')
      must(card.includes('請他報一個數字'), '卡片沒有「請他報一個數字」')
      must(zh(ctx, 'CH3_031R').includes('提奧多'), `031R：${zh(ctx, 'CH3_031R')}`)
    },
  },
  {
    name: 'ch3 全章 9：按鈕不寫答案（第 8、20 手與洗手間沒有選單；第 20 手提示沒有「押漲」；牌格不標 9）',
    run: (ctx) => {
      const w = src(ctx, 'Ch3Workstation.tsx')
      const between = (a: string, b: string) => {
        const i = w.indexOf(a)
        const j = w.indexOf(b, i)
        must(i >= 0 && j > i, `找不到 ${a} 到 ${b} 這一段`)
        return w.slice(i, j)
      }
      must(!between("'CH3_039'", "'CH3_045'").includes('s.ask('), '第 8 手有選單')
      must(!between("'h20-051'", "'CH3_051E'").includes('s.ask('), '第 20 手有選單')
      must(!between("setWash('room')", "'CH3_087'").includes('s.ask('), '洗手間到收卷宗之間有選單')
      for (const old of ['紀錄收進檔案，下班', '講機率：「牌不知道她緊張。」', '「九還有四張。」', '「先報你的七，我來換算。」', '「兩個都說。」']) must(!w.includes(old), `舊選單的字還在：${old}`)
      const p = w.match(/prompt: '第 20 手[^']*'/)
      must(p && !p[0].includes('押漲'), `第 20 手的提示：${p?.[0]}`)
      const grid = src(ctx, 'TidelineTable.tsx')
      const bg = grid.slice(grid.indexOf('const bg = isTide'), grid.indexOf('const pickable'))
      must(bg.length > 0 && !bg.includes('pickable') && !bg.includes('rank === 9'), '牌格的底色跟「可以指的 9」有關')
      const cls = grid.match(/\$\{pickable \? '([^']*)' : ''\}/)
      must(cls && !/bg-|ring-|border-/.test(cls[1]) && /hover:/.test(cls[1]), `可以指的 9 平常就有標記：${cls?.[1]}`)
    },
  },
  {
    name: 'ch3 全章 10：第 8 手三種押法對到 h8、第 20 手三種理由與沒押漲對到 h20；gradeCh3 跟 44d04fb 同輸入同結果',
    run: (ctx) => {
      same([h8Of('UP', 300), h8Of('TIE', 100), h8Of('DOWN', 100), h8Of('DOWN', 900), h8Of('DOWN', 1000), h8Of('DOWN', 2000)], ['A', 'A', 'B', 'B', 'C', 'C'], 'h8Of')
      same([h20Of('UP', 'A'), h20Of('UP', 'B'), h20Of('UP', 'C'), h20Of('DOWN', null), h20Of('TIE', null)], ['A', 'B', 'C', 'SKIP', 'SKIP'], 'h20Of')
      const w = src(ctx, 'Ch3Workstation.tsx')
      must(/onPickNine=\{point \? \(\) => sendPoint\('A'\)/.test(w), '牌格的 9 不是理由 A')
      must(/onClick=\{\(\) => onPoint\?\.\('B'\)\}[^>]*data-testid="bet-win-point"/.test(w), '「中了拿多少」不是理由 B')
      must(/if \(lock\) return onPoint\?\.\('C'\)/.test(w), '再按一次通訊鍵不是理由 C')
      const m = referenceMain(deckOf(ctx, 'main'))
      const b = referenceBlue(deckOf(ctx, 'blue'))
      let got = ''
      for (const h8 of ['A', 'B', 'C', null] as const)
        for (const tap of [2, 3, null])
          for (const h20 of ['A', 'B', 'C', 'SKIP', null] as const)
            for (const [susp, reached, toolHit, ledgerClean] of [[b.susp, true, 0.9, true], [85, false, null, false], [55, true, 0.5, true]] as const) {
              const r = gradeCh3({ mainHands: m.hands, reached, h8, tap, h20, blueRounds: b.rounds, susp, ledgerClean, toolHit })
              got += r.action + r.judgment + r.analysis + r.overall
            }
      same(got, GRADE_44D, 'gradeCh3 180 種輸入')
      return '180 種輸入相同'
    },
  },
  {
    name: 'ch3 全章 11：第 4 手把潮寫死成 7 的程式播 028W，用 tide 的程式播 028',
    run: (ctx) => {
      const base = taskTool(1, 6, H11.counts)
      const good = solution(base)
      must(/ranks > tide/.test(good), `範本的寫法：${good}`)
      const frozen = good.replace('ranks > tide', 'ranks > 7')
      for (const [code, want] of [[good, false], [frozen, true]] as const) {
        const v = evalTool(code, 4, [3, 4, 3, 3, 4, 4, 2, 4, 4])
        must(v.state === 'ok', `程式跑不動：${code}`)
        same(tideFrozen(v.up, 4), want, `潮 4 時 ${code.split('\n')[0]} 是否寫死`)
      }
      must(src(ctx, 'Ch3Workstation.tsx').includes("frozen ? 'CH3_028W' : 'CH3_028'"), '第 4 手沒有照 tideFrozen 選 028W／028')
    },
  },
  {
    name: 'ch3 全章 12：藍廳新觸發（060W、062S、062T、068）在該播的那一回合各播一次，重跑不重播；淨輸贏對到 074／074B／074E',
    run: () => {
      // 1 弱輸、2 弱輸、3 弱贏（第一次 → 060W）、4 強贏、5 弱贏、6 弱贏（第三次 → 068；連贏 → 065）、7 懷疑到 2 段（062S）、9 到 3 段（062T）
      const rs = [
        rd(1, { win: false, weak: true, susp: 0 }),
        rd(2, { win: false, weak: true, susp: 5 }),
        rd(3, { win: true, weak: true, susp: 20 }),
        rd(4, { win: false, weak: false, susp: 30 }),
        rd(5, { win: true, weak: true, susp: 40 }),
        rd(6, { win: true, weak: true, susp: 45 }),
        rd(7, { win: true, weak: true, susp: 55 }),
        rd(8, { win: false, weak: true, susp: 60, pCall: 0.15 }),
        rd(9, { win: true, weak: true, susp: 82 }),
        rd(10, { win: false, weak: false, susp: 70 }),
        rd(11, { win: true, weak: true, susp: 90 }),
        rd(12, { win: true, weak: true, susp: 95 }),
      ]
      const at = blueTimeline(rs)
      same(at.get('CH3_060W'), [3], '060W')
      same(at.get('CH3_062S'), [7], '062S')
      same(at.get('CH3_062T'), [9], '062T')
      same(at.get('CH3_068'), [6], '068')
      same(at.get('CH3_069'), [6], '069')
      same(at.get('CH3_061'), [2], '061')
      same(at.get('CH3_062'), [8], '062')
      same(at.get('CH3_065'), [6], '065')
      same(at.get('CH3_073'), [10], '073')
      same(at.get('CH3_072'), [9], '072')
      same(at.get('CH3_060B'), [1], '060B')
      same(blueTimeline(rs), at, '同一份紀錄重跑')
      // 同一回合兩句以上：照實作單的表由上到下
      same(blueLinesAfter(rs, 6), ['CH3_065', 'CH3_065B', 'CH3_065C', 'CH3_068', 'CH3_069'], '第 6 回合的順序')
      // 跳過門檻（從 1 段直接跳到 3 段）：兩句都在那一回合
      same(blueLinesAfter([rd(1, { win: true, weak: false, susp: 30 }), rd(2, { win: true, weak: false, susp: 85 })], 2), ['CH3_062S', 'CH3_062T'], '一次跳兩段')
      same([blueCloseLine(500), blueCloseLine(-500), blueCloseLine(0)], ['CH3_074', 'CH3_074B', 'CH3_074E'], '收局')
      return `段數門檻 ${[24, 25, 49, 50, 79, 80].map(suspFlag).join('')}`
    },
  },
  {
    name: 'ch3 全章 13：第三段參考表 Python、TypeScript、Base R 同一組數字；stakes、bank、hands_left 每一手換新',
    run: (ctx) => {
      const code = fullProgram()
      const it = new Interp(new Map(toolInputs(H11.tide, H11.counts, H11.money)))
      must(it.run(toolProgram(code)), `第三段跑不動：${it.out.map((o) => o.text).join(' | ')}`)
      const v = (n: string) => numValue(it.env.get(n)) ?? []
      same(v('stakes'), [100, 200, 700, 1400], 'H11 的 stakes')
      same(v('best'), [700], 'H11 的 best')
      const py = csvRows(ctx.file('../stats_py/sp3_py_check.csv'))
      const r = csvRows(ctx.file('../stats_r/sp3_r_check.csv'))
      let n = 0
      v('stakes').forEach((s, i) => {
        for (const f of ['up_net', 'up_times', 'down_times', 'tie_times', 'up_final', 'down_final', 'tie_final']) {
          const k = `stake|H11.s${s}.${f}`
          must(py.has(k) && r.has(k), `Python 或 R 的檢查表沒有 ${k}`)
          near(v(f)[i], py.get(k)!, `TS 對 Python ${k}`, 1e-9)
          near(v(f)[i], r.get(k)!, `TS 對 R ${k}`, 1e-9)
          n++
        }
      })
      const ref = { up: [1.0546, 1.1148, 1.2458, 1.0074], tie: [1.0944, 1.1253, 0.7457, 0.1708], dn: [0.9297, 0.8609, 0.5494, 0.2374] }
      same(v('up_final').map((x) => +x.toFixed(4)), ref.up, '押漲到最後一手')
      same(v('tie_final').map((x) => +x.toFixed(4)), ref.tie, '押平潮到最後一手')
      same(v('down_final').map((x) => +x.toFixed(4)), ref.dn, '押退到最後一手')
      // 第 12 手：換成第 12 手的籌碼與剩下的手數，不沿用第 11 手
      const h11 = evalTool(code, H11.tide, H11.counts, H11.money)
      const h12money = { bank: 5880, hand: 12 }
      const h12 = evalTool(code, 4, [2, 3, 2, 1, 2, 3, 1, 4, 4], h12money)
      same(h12.stakes, stakeTiers(5880), '第 12 手的 stakes')
      must(JSON.stringify(h12.stakes) !== JSON.stringify(h11.stakes), '第 12 手的 stakes 跟第 11 手一樣')
      same(handsLeft(12), 13, '第 12 手的 hands_left')
      const w = src(ctx, 'Ch3Workstation.tsx')
      must(/const money = \(\) => \(\{ bank: T\.current!\.bank, hand: T\.current!\.hand \+ 1 \}\)/.test(w), '每一手的 bank／hand 不是從當下的桌子拿')
      must(w.includes('toolInputs(L.tr, L.counts, m)') && w.includes('evalTool(code, L.tr, L.counts, money())'), '重跑時沒有帶這一手的 bank、stakes、hands_left')
      // 絨布第 3 欄：疊在其中一檔時用第三段的平均淨利（跟 Python 一樣）
      h11.stakes!.forEach((s, i) => near(h11.net!.UP![i], py.get(`stake|H11.s${s}.up_net`)!, `絨布第 3 欄 ${s} 押漲`, 1e-9))
      // 版面改了以後這個數字在下注列（betrow.ts）：疊在其中一檔時，平均用第三段的那一檔
      must(/const ev = stakeAt >= 0 && tool\.net\?\.\[k\] \? tool\.net\[k\]!\[stakeAt\] : tool\.ev\[k\]/.test(src(ctx, 'betrow.ts')), '下注列的平均沒有改用第三段的那一檔')
      h11.stakes!.forEach((s, i) => near(blockNums('UP', h11, H11.tide, s).avg!, h11.net!.UP![i], `下注列 ${s} 押漲的平均`, 1e-9))
      // 匯出的 R 腳本：第三段之後的每一手都帶著當時的 bank、stakes、hands_left
      const out = part3SessionR(code, [
        { hand: 11, tide: 6, counts: H11.counts, bank: 4720 + 1160, net: 1160 },
        { hand: 12, tide: 4, counts: [2, 3, 2, 1, 2, 3, 1, 4, 4], bank: 5880 - 300, net: -300 },
      ])
      for (const want of ['bank       = c(4720, 5880)', 'hands_left = c(14, 13)', 'c(100, 200, 700, 1400)', `c(${stakeTiers(5880).join(', ')})`, 'my_part3(']) must(out.includes(want), `匯出的第三段沒有 ${want}`)
      must(part3SessionR(good3(), []) === '' && part3SessionR('p_up <- 1', [{ hand: 12, tide: 4, counts: H11.counts, bank: 5000, net: 0 }]) === '', '沒有第三段時不該匯出這一段')
      return `${n} 個數字三邊一致`
    },
  },
  {
    name: 'ch3 全章 14：下注列三塊的數字只來自她的程式和 settle（分母寫成 36 時就顯示錯的那個數字）',
    run: (ctx) => {
      const good = solution(taskTool(2, H11.tide, H11.counts))
      const bad = good.replace(/p_up <- sum\(remain\[up_cards\]\) \/ sum\(remain\)/, 'p_up <- sum(remain[up_cards]) / 36')
      must(bad !== good, `範本裡找不到 p_up 的分母：${good}`)
      const left = H11.counts.reduce((a, b) => a + b, 0)
      const upN = H11.counts.slice(H11.tide).reduce((a, b) => a + b, 0)
      near(evalTool(good, H11.tide, H11.counts).p.UP!, upN / left, '分母寫對時的漲')
      near(evalTool(bad, H11.tide, H11.counts).p.UP!, upN / 36, '分母寫成 36 時的漲')
      // 版面改了以後對象換成下注列：三塊畫面上的數字都走 blockNums（機率、平均＝她的程式；中了、沒中＝settle）
      near(blockNums('UP', evalTool(bad, H11.tide, H11.counts), H11.tide, 100).p!, upN / 36, '分母寫成 36 時下注列漲那一塊')
      near(blockNums('UP', evalTool(good, H11.tide, H11.counts), H11.tide, 100).p!, upN / left, '分母寫對時下注列漲那一塊')
      const only1 = evalTool(solution(taskTool(1, H11.tide, H11.counts)), H11.tide, H11.counts)
      const d1 = blockNums('DOWN', only1, H11.tide, 100)
      must(d1.p === undefined && d1.avg === undefined, '她的程式沒算退，下注列退那一塊卻有機率或平均')
      const e = blockNums('UP', { ...NO_TOOL, state: 'error', err: 'x' }, H11.tide, 100)
      must(e.p === undefined && e.gain === null && e.loss === null && e.avg === undefined, '程式跑不動時下注列還有數字')
      for (let tide = 2; tide <= 8; tide++)
        for (const [kind, card] of [['UP', 9], ['DOWN', 1], ['TIE', tide]] as const) {
          same(net100(kind, tide), settle(kind, tide, card, 100), `潮 ${tide} 押${kind}一百押中的淨賺跟 settle 一樣`)
          for (const amt of [100, 300, 1800, 5000]) {
            const n = blockNums(kind, only1, tide, amt)
            same([n.gain, n.loss], [settle(kind, tide, card, amt), -amt], `潮 ${tide} 押${kind} ${amt} 的中了、沒中`)
          }
        }
      const t = src(ctx, 'TidelineTable.tsx')
      must(/blockNums\(k, v\.tool, t, amt\)/.test(t), '下注列那一塊不是用 blockNums 算的')
      const w = src(ctx, 'Ch3Workstation.tsx')
      const row = w.slice(w.indexOf('function BetRow('), w.indexOf('function TapRow('))
      must(row.length > 100 && !/kellyP\(|probs\(|recommend\(|settle\(/.test(row + src(ctx, 'betrow.ts').replace(/settle\(k, t!, (winCard\(k, t!\)|loseCard\(k\)), amt\)/g, '')), '下注列有不是她程式或 settle 算的數字')
    },
  },
]
