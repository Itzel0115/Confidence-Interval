/* CH5 評價：玩家對芬克的說法（她在幫他贏／還看不出來／看不出偏袒）單憑這一題不加分也不扣分。
   固定其他輸入，把藍廳差距放在粗估起伏的 1.99、2.00、2.01 倍（以及弱、貼近、少贏），三種回答的四欄評等與奧斯卡評價句都要一樣。
   另測：存檔裡沒有那晚逐手紀錄的訓練牌局（demo-fallback）這一題留白，R4 的錯誤次數不算；三種回答都還有芬克的回話與筆錄。 */
import { emptyRun, gradeCh5 } from '../chapters/ch5/grade'
import type { Ch5Run } from '../chapters/ch5/grade'
import { RECORD_ZH, strengthOf } from '../chapters/ch5/investigation'
import type { Claim } from '../chapters/ch5/investigation'
import { CH5_EXTRA_LINES } from '../chapters/ch5/lines'
import { must, same } from './harness'
import type { Check } from './harness'

const CLAIMS: Claim[] = ['rigged', 'unsure', 'fair']
const EXP = 5.27
const SD = 1.64

/** 其他題的輸入固定；只換藍廳的 z 與玩家的說法 */
function runAt(z: number, claim: Claim | null, base: Partial<Ch5Run> = {}): Ch5Run {
  return {
    ...emptyRun(),
    intel: ['a', 'b'] as unknown as Ch5Run['intel'],
    classify: 'GUARD',
    b09: 'indep',
    b05: 'good',
    ...base,
    blue: { exp: EXP, wins: EXP + z * SD, sd: SD, strength: strengthOf(z), claim, origin: 'player', ...(base.blue ?? {}) },
  }
}
const letters = (r: Ch5Run) => {
  const g = gradeCh5(r)
  return [g.action, g.judgment, g.analysis, g.partner, g.oscar].join('')
}

/** 三組背景：全對、判斷已錯一題（再錯一題就會掉到 C）、判斷已錯兩題 */
const BASES: [string, Partial<Ch5Run>][] = [
  ['其他題全對', {}],
  ['判斷已錯一題', { b05: '093' }],
  ['判斷已錯兩題', { b05: '119', classify: 'HUNT' }],
]
const ZS = [1.99, 2.0, 2.01, 0.49, 0.5, 1.2, 0, -0.5, -1.3, 3.4]

export const CH5_GRADE_CHECKS: Check[] = [
  {
    name: 'ch5 評價：1.99／2.00／2.01 倍起伏與三種回答，評等一致',
    run: () => {
      same(
        [1.99, 2.0, 2.01].map(strengthOf),
        ['weak', 'strong', 'strong'],
        '三個 z 落在的追問節奏（先確認這組數字真的跨過 2 倍）',
      )
      for (const [label, base] of BASES) {
        const ref = letters(runAt(0, null, base))
        for (const z of ZS) for (const c of [...CLAIMS, null]) same(letters(runAt(z, c, base)), ref, `${label}，z=${z}，回答=${c ?? '未答'} 的五個評等`)
      }
      return `${BASES.length} 組背景 × ${ZS.length} 個 z × 4 種回答`
    },
  },
  {
    name: 'ch5 評價：三種回答都留下說法與筆錄，註記不帶對錯',
    run: () => {
      const ZH: Record<Claim, string> = { rigged: '她在幫他贏', unsure: '還看不出來', fair: '看不出偏袒' }
      for (const z of ZS)
        for (const c of CLAIMS) {
          const note = gradeCh5(runAt(z, c)).judgmentNotes.find((n) => n.startsWith('藍廳'))
          must(note, `z=${z} ${c}：沒有藍廳那一行`)
          must(note.includes(ZH[c]) && note.includes(RECORD_ZH[strengthOf(z)]), `z=${z} ${c}：註記缺說法或筆錄：${note}`)
          must(!/撐不起|太輕|對得上|沒有照寫/.test(note), `z=${z} ${c}：註記還在評對錯：${note}`)
        }
      const ids = new Set(CH5_EXTRA_LINES.map((l) => l.id))
      for (const s of ['STRONG', 'WEAK', 'NONE', 'REVERSE']) for (const c of CLAIMS) must(ids.has(`CH5_X08_${s}_${c.toUpperCase()}`), `缺芬克的回話 CH5_X08_${s}_${c.toUpperCase()}`)
      return '12 句芬克回話都在'
    },
  },
  {
    name: 'ch5 評價：訓練牌局這一題留白，R4 的錯不算',
    run: () => {
      const demo = (claim: Claim | null, r4 = 0) =>
        runAt(2.6, claim, { rFails: { ch5_r4: r4 }, blue: { exp: EXP, wins: 9, sd: SD, strength: 'strong', claim, origin: 'demo-fallback' } })
      const ref = letters(demo(null))
      for (const c of [...CLAIMS, null]) for (const r4 of [0, 3]) same(letters(demo(c, r4)), ref, `訓練牌局，回答=${c ?? '未答'}，R4 錯 ${r4} 次`)
      const g = gradeCh5(demo('rigged', 3))
      must(g.judgmentNotes.some((n) => n.includes('這一題留白')), '訓練牌局的判斷註記沒有寫留白')
      must(!g.judgmentNotes.some((n) => n.includes('她在幫他贏')), '訓練牌局不該把玩家的說法寫進註記')
      /* 對照：同樣的 R4 錯誤在玩家自己的牌局會算進分析 */
      const own = gradeCh5(runAt(2.6, 'rigged', { rFails: { ch5_r4: 3 } }))
      same(own.analysis, 'B', '玩家自己的牌局，R4 錯過一次的分析評等')
      same(g.analysis, 'A', '訓練牌局，R4 錯過的分析評等')
    },
  },
]
