/* CH2 3.2《兩個座位》：n32 狀態機之外的膠水（鏡頭、時鐘、兩條線、讀檔、藍本版面、核對頁）。
   n32 本身的 784 條路徑另由工作區的 check32.cjs --live 驗；這裡把每條路徑上的每個狀態都丟給畫面層：
   鏡頭有定義、時鐘只往前、存讀一致、壞值退回開頭；藍本兩跨頁各二十筆、第 3 頁由資料算。 */
import { did32, fold32, init32, permit32, restore32, step32 } from '../chapters/ch2/n32'
import type { Action32, Event32, State32 } from '../chapters/ch2/n32'
import { SAY32, clock32, describe32, foldTable, goal32, inkWords, leafRows, oscarLive32, sanitizeN32, sayLines32, sideHeader, sideRows, view32, wardLive32 } from '../chapters/ch2/n32view'
import type { Calib, OscarRead } from '../chapters/ch2/data'
import { must, same } from './harness'
import type { Check, Ctx } from './harness'

type Sp2 = { oscar_log: OscarRead[]; calibration: Calib[] }
const sp2Of = (ctx: Ctx) => ctx.sp2 as unknown as Sp2

/** 走完一條路徑：每個事件後把待播字幕逐句推掉；回傳經過的每個狀態 */
function walk(events: Event32[]): State32[] {
  let s = init32()
  const seen: State32[] = [s]
  const drain = () => {
    while (s.pending.length) {
      s = step32(s, { ack: s.pending[0] })
      seen.push(s)
    }
  }
  drain()
  for (const e of events) {
    const t = step32(s, e)
    must(t !== s, `事件不被接受：${JSON.stringify(e)} @ ${s.at}`)
    s = t
    seen.push(s)
    drain()
  }
  return seen
}
/** 三條代表路徑（交辦的三路，加上鍵盤那路的頁碼往返） */
const FAST: Event32[] = ['turnSlip', 'cost', 'finish', 'desk', 'dial408', 'speak', 'recall', 'short', 'pull', 'lift', 'pull', 'takeKey', 'cage', 'blue', 'sit', 'offer']
const FULL: Event32[] = [
  'turnSlip', 'friend', 'others', 'tell', 'cost', 'finish', 'milo', 'desk', 'dial408', 'speak', 'recall', 'story', 'pull', 'lift', 'pull',
  'programme', 'repair', 'takeKey', 'cage', 'green', 'blue', 'stay', 'shoeRule', 'sit', { page: 3 }, 'unfold', { page: 2 }, 'askShoes', { page: 1 }, 'offer',
]
const LEAN: Event32[] = ['turnSlip', 'tell', 'cost', 'finish', 'desk', 'dial408', 'speak', 'recall', 'short', 'pull', 'lift', 'pull', 'takeKey', 'programme', 'cage', 'blue', 'shoeRule', 'sit', { page: 2 }, 'offer']

export const CH2_N32_CHECKS: Check[] = [
  {
    name: 'ch2 n32：N001～N050 兩份劇本都有，選項句不撞 id',
    run: (ctx) => {
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      for (let i = 1; i <= 50; i++) {
        const id = `CH2_N${String(i).padStart(3, '0')}`
        const l = byId.get(id)
        must(l, `劇本裡沒有 ${id}`)
        must(!l.zh.includes('——'), `${id} 用了破折號`)
      }
      for (const l of sayLines32()) must(!byId.has(l.id), `選項句 ${l.id} 和劇本撞 id`)
      must(byId.get('CH2_K158')?.zh === '妳先別收起來。', 'K158 被改動')
      return `50 句＋${sayLines32().length} 句選項`
    },
  },
  {
    name: 'ch2 n32：每個狀態都有鏡頭、時鐘只往前、存讀一致',
    run: () => {
      const order = ['20:00', '20:05', '20:12', '20:20']
      let states = 0
      for (const path of [FAST, FULL, LEAN]) {
        let last = 0
        for (const s of walk(path)) {
          states++
          must(view32(s), `沒有鏡頭：${s.at}`)
          must(goal32(s) && describe32(s), `沒有目標或說明：${s.at}`)
          const c = order.indexOf(clock32(s))
          must(c >= last, `時鐘倒退：${s.at} ${clock32(s)}`)
          last = c
          same(restore32(JSON.parse(JSON.stringify(s))), s, `讀回 ${s.at} ${s.pending[0] ?? ''}`)
          // 台詞中不接受任何動作（翻頁除外）
          if (s.pending.length) same(permit32(s), [], `台詞中仍可動作：${s.at}`)
        }
        same(clock32(walk(path).at(-1)!), '20:20', '交棒時 20:20')
      }
      return `${states} 個狀態`
    },
  },
  {
    name: 'ch2 n32：鏡頭跟著字幕走（讀檔回到同一個鏡頭）',
    run: () => {
      const at = (path: Event32[], stop: (s: State32) => boolean) => walk(path).find(stop)!
      same(view32(at(FULL, (s) => s.at === 'room' && s.pending[0] === 'CH2_N016')), 'board', 'N016 仍在牆前')
      same(view32(at(FULL, (s) => s.at === 'phone' && s.pending[0] === 'CH2_N019')), 'room', '米洛報房號時還在房間')
      same(view32(at(FULL, (s) => s.at === 'shut' && s.pending[0] === 'CH2_N038')), 'phone', '提奧多說鑰匙在哪時還在電話旁')
      same(view32(at(FULL, (s) => s.at === 'shut' && s.pending[0] === 'CH2_N032')), 'drawer', '信沒拆那句在抽屜前')
      same(view32(at(FULL, (s) => s.at === 'key' && s.pending[0] === 'CH2_N037')), 'drawer', '另起一行落在手上（抽屜前）')
      same(view32(at(FULL, (s) => s.at === 'key' && !s.pending.length)), 'room', '拿了鑰匙回房間')
      same(view32(at(FULL, (s) => s.at === 'shelf' && s.pending[0] === 'CH2_N043')), 'shelf', '綠本攤著')
      same(view32(at(FULL, (s) => s.at === 'chair')), 'room', '取藍後在房間')
      same(view32(at(FULL, (s) => s.at === 'book')), 'book', '藍本')
    },
  },
  {
    name: 'ch2 n32：兩條電話線',
    run: () => {
      const s = walk(FULL)
      const find = (f: (x: State32) => boolean) => s.find(f)!
      must(oscarLive32(find((x) => x.at === 'questions')), '問話時奧斯卡在線')
      must(oscarLive32(find((x) => x.pending[0] === 'CH2_N016')), 'N016 說完才熄')
      must(!oscarLive32(find((x) => x.at === 'room' && !x.pending.length)), '放下抄件後離線')
      must(!oscarLive32(find((x) => x.at === 'book' && !did32(x, 'askShoes'))), '藍本裡沒接回前離線')
      must(oscarLive32(find((x) => did32(x, 'askShoes'))), '問奧斯卡才接回')
      must(!wardLive32(find((x) => x.pending[0] === 'CH2_N022')), '回鈴時病房還沒接')
      must(wardLive32(find((x) => x.pending[0] === 'CH2_N023')), '接通後保持')
      must(wardLive32(s.at(-1)!), '交棒時病房線仍在')
    },
  },
  {
    name: 'ch2 n32：讀檔的壞資料',
    run: () => {
      same(sanitizeN32(undefined), null, '沒有 n32（3.2 之前的存檔）')
      same(sanitizeN32(null), null, 'null')
      same(sanitizeN32('x'), init32(), '字串退回開頭')
      same(sanitizeN32({ at: 'book', trail: ['sit'], pending: [], page: 1 }), init32(), '跳步退回開頭')
      const end = walk(FAST).at(-1)!
      same(sanitizeN32({ ...end, page: 4 }), init32(), '頁碼越界')
      same(sanitizeN32({ ...end, pending: ['CH2_N002'] }), init32(), '待播被竄改')
      same(sanitizeN32(JSON.parse(JSON.stringify(end))), end, '交棒狀態讀回')
    },
  },
  {
    name: 'ch2 n32：籠門點了就開，R2 之前停在鎖孔或轉過鑰匙的存檔照樣讀',
    run: () => {
      const seen = walk(FAST)
      must(!seen.some((x) => (x.at as string) === 'lock'), '不再有鎖孔這一站')
      const atKey = seen.find((x) => x.at === 'key' && !x.pending.length)!
      same(permit32(atKey).includes('cage'), true, '拿了鑰匙可以開籠')
      const opened = step32(atKey, 'cage')
      same([opened.at, opened.pending], ['shelf', ['CH2_N042']], '點籠門直接到第三格，接 N042')
      // 舊存檔：停在鎖孔前（at:'lock'，trail 尾巴是 cage）→ 已拿鑰匙、籠門未開
      const oldLock = { ...atKey, at: 'lock', trail: [...atKey.trail, 'cage'], pending: [] }
      same(sanitizeN32(oldLock), atKey, '鎖孔前的舊存檔退回已拿鑰匙')
      // 舊存檔：轉過鑰匙（trail 有 cage、turnKey），停在第三格的任何一句
      const oldShelf = { ...opened, trail: [...atKey.trail, 'cage', 'turnKey'] }
      same(sanitizeN32(oldShelf), opened, '轉過鑰匙的舊存檔讀回第三格')
      const oldEnd = walk(FULL).at(-1)!
      const i = oldEnd.trail.indexOf('cage')
      const oldTrail = [...oldEnd.trail.slice(0, i + 1), 'turnKey', ...oldEnd.trail.slice(i + 1)]
      same(sanitizeN32({ ...oldEnd, trail: oldTrail }), oldEnd, '交棒的舊存檔讀回交棒')
    },
  },
  {
    name: 'ch2 n32：艾達說出口的只進紀錄一次',
    run: () => {
      const s = walk(FULL).at(-1)!
      for (const a of Object.keys(SAY32) as Action32[]) if (s.trail.includes(a)) same(s.trail.filter((x) => x === a).length, 1, `${a} 只做一次`)
    },
  },
  {
    name: 'ch2 n32：藍本兩跨頁各二十筆，第 6 筆白楊的信',
    run: (ctx) => {
      const log = sp2Of(ctx).oscar_log
      same(log.length, 40, '四十筆，不加第四十一筆')
      const p1 = leafRows(log, 1)
      const p2 = leafRows(log, 2)
      same(p1.map((r) => r.read_id), Array.from({ length: 20 }, (_, i) => i + 1), '第 1 跨頁')
      same(p2.map((r) => r.read_id), Array.from({ length: 20 }, (_, i) => i + 21), '第 2 跨頁')
      same([sideRows(p1, 0).length, sideRows(p1, 1).length], [10, 10], '一面十筆')
      const r6 = log.find((r) => r.read_id === 6)!
      same([r6.op, r6.year, r6.read_type, r6.verified, r6.verify_by], ['白楊', 1, '緊張', false, '音樂學院的信。還沒拆。'], '第 6 筆')
      same(inkWords(r6), '「她很緊張。」', '第 6 筆的墨水原話')
      same(inkWords(log.find((r) => r.read_id === 4)!), null, '直覺那筆原話就是對象欄')
      // FALSE 不能印成「不緊張」：墨水只寫當時說的話
      for (const r of log) must(!(inkWords(r) ?? '').includes('不'), `第 ${r.read_id} 筆墨水寫成否定`)
      must(sideHeader(sideRows(p1, 0)).startsWith('第一年　燈籠・白楊'), `頁眉：${sideHeader(sideRows(p1, 0))}`)
      for (const r of log) must(!/月|日/.test(sideHeader([r])), '頁眉沒有月日')
      return sideHeader(sideRows(p2, 1))
    },
  },
  {
    name: 'ch2 n32：第 3 頁角下的 2×2 由資料算',
    run: (ctx) => {
      const L = sp2Of(ctx).calibration.find((c) => c.key === 'lying')!
      const f = foldTable(L, fold32)
      same(f.cells, [[15, 10], [3, 17]], '45 次可核對機會')
      same(f.cells.flat().reduce((a, b) => a + b, 0), 45, '合計 45')
      same(foldTable({ ...L, n_false: 23, said_true: 14 }, fold32).cells, [[14, 11], [3, 20]], '資料一改，表格跟著重算')
      same(f.foot, '在場，事後查得到。', '頁腳')
      must(!JSON.stringify(f).includes('倍'), '不提前印倍率')
    },
  },
]
