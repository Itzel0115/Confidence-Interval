/* CH2 全章定稿（12/15）：回電決定、停播、選項文字、稱呼、結算卡第三格、字幕去句尾句號。
   驗：回電決定的句子都在劇本裡且講者對、判讀卡上的數字從 calibration[0] 算且和 C003 四個變體一致、
   存讀回到同一拍、停播的四句不在任何會播的序列裡、奧斯卡在 CH2_081 之前不叫「艾達」「分析師」。 */
import { AMBRA_LINES, PRIORS, allAmbraLineIds, ambraIndex, ambraTile, cardNumbers, initialAmbra, priorLine, sanitizeAmbra } from '../chapters/ch2/ambra33'
import type { AmbraState } from '../chapters/ch2/ambra33'
import { CALIB_ASK, CALIB_FIVE, CALIB_LINES, CH2_MUTED, TIE_OPTIONS, calibBefore081 } from '../chapters/ch2/calib33'
import { DESK_LINES, P5_CLAIM, allDeskLineIds } from '../chapters/ch2/desk'
import { BEATS, spoken } from '../chapters/ch2/k31'
import type { Beat } from '../chapters/ch2/k31'
import { topics32 } from '../chapters/ch2/n32'
import { AMBRA_PENCIL } from '../chapters/ch2/n32view'
import { subtitleText } from '../logic/subtitle'
import { must, same } from './harness'
import type { Check, Ctx } from './harness'

interface Lying {
  key: string
  lr_pos: number
  ci95_lo: number
  p030_point: number
  p030_ci_lo: number
}
const lying = (ctx: Ctx) => (ctx.sp2 as unknown as { calibration: Lying[] }).calibration[0]

/** CH2 在 CH2_081 之前實際會播的句子：入室與辦公室、簡報桌到情報牆、十四份檔案、3.2、校準、回電決定 */
function playedBefore081(): string[] {
  const k31 = (Object.keys(BEATS) as Beat[]).flatMap((b) => spoken(b))
  const n32 = Array.from({ length: 50 }, (_, i) => `CH2_N${String(i + 1).padStart(3, '0')}`)
  return [
    'CH2_001', 'CH2_001b', 'CH2_002b', 'CH2_002c', 'CH2_002d', 'CH2_019',
    ...allDeskLineIds(), ...k31, ...n32, ...calibBefore081(), ...allAmbraLineIds(),
  ]
}

export const CH2_C33_CHECKS: Check[] = [
  {
    name: 'ch2 c33：回電決定的台詞都在劇本裡，講者與電話標記正確',
    run: (ctx) => {
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      const ids = allAmbraLineIds()
      for (const id of ids) {
        const l = byId.get(id)
        must(l, `劇本裡沒有 ${id}`)
        same(l.scene, 'SC2-06_CALLBACK', `${id} scene`)
        must(!l.zh.includes('——'), `${id} 用了破折號`)
        if (l.speaker === 'OSCAR' || l.speaker === 'CONCIERGE') must(l.radio && l.audio_fx === 'phone', `${id} 電話那頭要走電話`)
        if (l.speaker === 'LINE') must(/^〔.+〕$/.test(l.zh), `${id} 聲音字幕要用〔〕`)
      }
      same(ids.length, 25, '新增 25 筆')
      same(new Set(ids).size, ids.length, '不重複')
      for (const n of [4, 14, 24]) must(!byId.has(`CH2_C${String(n).padStart(3, '0')}`), `C0${n} 是空號`)
      // 插在 CH2_069 後面
      const order = ctx.ch2Script.lines.map((l) => l.id)
      same(order[order.indexOf('CH2_069') + 1], 'CH2_C001', 'C001 緊接在 069 後面')
      must(['CH2_C009', 'CH2_C011', 'CH2_C013', 'CH2_C015', 'CH2_C016'].every((id) => byId.get(id)?.speaker === 'CONCIERGE'), '夜班禮賓的五句')
      return `${ids.length} 筆`
    },
  },
  {
    name: 'ch2 c33：判讀卡數字由 calibration[0] 算，C003 四個變體與 30% 那一列一致',
    run: (ctx) => {
      const L = lying(ctx)
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      const want: Record<number, [number, number]> = { 10: [31, 13], 20: [50, 25], 30: [63, 37], 50: [80, 57] }
      for (const p of PRIORS) {
        const n = cardNumbers(p, L)
        same([n.post, n.low], want[p], `原本 ${p}% 的更新後與保守估計`)
        const zh = byId.get(priorLine(p))?.zh ?? ''
        must(zh.includes(`${p}%`) && zh.includes(`${n.post}%`), `${priorLine(p)} 的數字要和卡上一致：${zh}`)
        // 不念保守估計（數字留在卡上）
        must(!zh.includes(`${n.low}%`), `${priorLine(p)} 不念保守估計`)
      }
      const n30 = cardNumbers(30, L)
      same(n30.post, Math.round(L.p030_point * 100), '30% 那一列＝p030_point')
      same(n30.low, Math.round(L.p030_ci_lo * 100), '30% 的保守估計＝p030_ci_lo')
      same(L.key === undefined ? 'lying' : L.key, 'lying', 'calibration[0] 是「他在說謊」')
    },
  },
  {
    name: 'ch2 c33：回電決定的存讀（回到同一拍、已選的不重問、壞資料）',
    run: () => {
      same(sanitizeAmbra(null), null, 'null')
      same(sanitizeAmbra({ at: 'nope' }), null, '未知拍')
      const base = initialAmbra(2, [{ title: 'R4', code: 'x' }])
      same(sanitizeAmbra(base), base, '初始值原樣保留')
      const p: AmbraState = { ...base, at: 'prior', prior: 20 }
      same(sanitizeAmbra(p), p, '選完刻度：回到第 2 拍，刻度保留')
      same(sanitizeAmbra({ ...base, at: 'choose', prior: 30 })!.at, 'choose', '第 4 拍等待中')
      const c: AmbraState = { ...base, at: 'call', prior: 50, choice: 'call' }
      same(sanitizeAmbra(c), c, '通話進行中：回到第 5 拍，選擇保留')
      same(sanitizeAmbra({ ...base, at: 'choose', prior: 10, choice: 'keep' })!.at, 'keep', '已經選了就不再問')
      same(sanitizeAmbra({ ...base, at: 'offer', prior: 15 })!.at, 'intro', '刻度壞了退回第 1 拍')
      same(sanitizeAmbra({ ...base, at: 'done', prior: 20 })!.at, 'choose', '沒有選擇不能算走完')
      same(sanitizeAmbra({ ...base, log: [{ title: 1 }, { title: 'a', code: 'b' }], calibFails: -3 }), { ...base, log: [{ title: 'a', code: 'b' }], calibFails: 0 }, '紀錄與次數的壞值')
      // 只往前
      for (const a of ['intro', 'prior', 'offer', 'choose'] as const) must(ambraIndex(a) < ambraIndex('call') && ambraIndex('call') === ambraIndex('keep'), `${a} 在第 5 拍之前`)
    },
  },
  {
    name: 'ch2 c33：結算卡第三格是玩家的紀錄，舊存檔維持原樣',
    run: (ctx) => {
      const L = lying(ctx)
      same(ambraTile(null, L), null, '舊存檔沒有 ambra')
      same(ambraTile({ ...initialAmbra(), at: 'choose', prior: 20 }, L), null, '還沒選打不打')
      same(ambraTile({ ...initialAmbra(), at: 'done', prior: 20, choice: 'call' }, L), { main: '原本 20% → 50%', sub: '請他打了' }, '打')
      same(ambraTile({ ...initialAmbra(), at: 'done', prior: 10, choice: 'keep' }, L), { main: '原本 10% → 31%', sub: '把單子收起來了' }, '不打')
      // 卡上、C003、結算卡三者一致
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      for (const p of PRIORS) {
        const t = ambraTile({ ...initialAmbra(), at: 'done', prior: p, choice: 'call' }, L)!
        const post = cardNumbers(p, L).post
        must(t.main.endsWith(`${post}%`) && (byId.get(priorLine(p))?.zh ?? '').includes(`${post}%`), `${p}% 三處一致`)
      }
    },
  },
  {
    name: 'ch2 c33：停播的四句不在任何會播的序列裡，句子留在劇本檔',
    run: (ctx) => {
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      const played = new Set([...playedBefore081(), ...CALIB_LINES.out, 'CH2_084A', 'CH2_084B', 'CH2_084C'])
      for (const id of CH2_MUTED) {
        must(byId.has(id), `${id} 要留在劇本檔`)
        must(!played.has(id), `${id} 停播，卻在會播的序列裡`)
      }
      same(CALIB_ASK.map((o) => o.id), ['A', 'C'], '「回奧斯卡」只有 A、C')
      must(!DESK_LINES.others.includes('CH2_B030b' as never), 'B030a 直接接 B031')
      same([...CALIB_LINES.dice], ['CH2_075', 'CH2_076'], '骰子只播 075、076')
      same(CALIB_LINES.tie.A, ['CH2_078A', 'CH2_079A', 'CH2_080A'], '選酒紅一律播 078A')
      for (const id of played) must(byId.has(id), `劇本裡沒有 ${id}`)
      return `${played.size} 句會播`
    },
  },
  {
    name: 'ch2 c33：玩家點的選項文字是定稿',
    run: () => {
      same(topics32.tell, '你的朋友說錯了什麼嗎？', 'topics32 tell')
      same(topics32.others, '那另外兩家飯店呢？', 'topics32 others')
      same(topics32.cost, '你可以再打回去問他嗎？', 'topics32 cost')
      same(CALIB_ASK.map((o) => o.label), ['「我算完再告訴你。」', '「你猜你說別人在說謊，十次會對幾次？」'], '回奧斯卡')
      same(CALIB_FIVE[1].label, '「還不能直接用。」', '5 倍能不能直接用（不把答案寫在按鈕上）')
      same(TIE_OPTIONS.map((o) => o.label), ['「酒紅色絲質的。」', '「深藍色針織的。」', '「你自己挑吧。」'], '領帶')
      same(P5_CLAIM, '每週名單，兩名調查人員可核對完畢', '第五頁第三行')
      must(!AMBRA_PENCIL.includes('來電'), '安布拉飯店那通是奧斯卡打過去的，鉛筆字不寫來電')
    },
  },
  {
    name: 'ch2 c33：奧斯卡在 CH2_081 之前不叫「艾達」「分析師」',
    run: (ctx) => {
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      const ids = [...new Set(playedBefore081())]
      let n = 0
      for (const id of ids) {
        const l = byId.get(id)
        must(l, `劇本裡沒有 ${id}`)
        if (l.speaker !== 'OSCAR') continue
        n++
        must(!l.zh.includes('艾達') && !l.zh.includes('分析師'), `${id} 在 081 之前叫了：${l.zh}`)
      }
      must(byId.get('CH2_081')?.zh.includes('艾達'), 'CH2_081 是第一次叫艾達')
      const dir = ctx.ch2Script.voice_cast.OSCAR?.direction ?? ''
      must(dir.includes('CH2_081') && !dir.includes('分析師'), 'voice_cast.OSCAR.direction 寫明選完領帶才叫艾達')
      return `${n} 句奧斯卡`
    },
  },
  {
    name: 'ch2 c33：字幕去掉句尾句號（問號、驚嘆號、刪節號照留）',
    run: (ctx) => {
      same(subtitleText('他在說謊。'), '他在說謊', '句尾句號')
      same(subtitleText('事情很嚴重嗎？'), '事情很嚴重嗎？', '問號')
      same(subtitleText('等一下！'), '等一下！', '驚嘆號')
      same(subtitleText('……沒了'), '……沒了', '沒有句號')
      same(subtitleText('哈……'), '哈……', '刪節號')
      same(subtitleText('〔對方掛斷了。〕'), '〔對方掛斷了〕', '「。〕」→「〕」')
      same(subtitleText('一。二。'), '一。二', '只去最後一個')
      same(subtitleText('「本週日於私人場合說明。」'), '「本週日於私人場合說明。」', '引號裡的句號不動')
      same(subtitleText(''), '', '空字串')
      // 劇本檔不改：定稿裡的句號仍在
      must(ctx.ch2Script.lines.some((l) => l.id === 'CH2_N002' && l.zh === '他在說謊。'), 'N002 一字不差')
      same(AMBRA_LINES.callAfter.length, 1, 'C019 在鉛筆字之後')
    },
  },
]
