/* CH5 本局紀錄與評價（V2 SP5 §4）：四欄各給 A／B／C，不加總；奧斯卡的評價句取行動、判斷、分析三欄的多數，三欄各不相同時取較低者。 */
import type { Intel } from './Panels'

export type Grade = 'A' | 'B' | 'C'
export interface Ch5Run {
  circularEarly: boolean
  /** 第幾個節拍點開 label_src（B02 或 B09） */
  circularAt: 'B02' | 'B09'
  intel: Intel[]
  classify: 'GUARD' | 'HUNT' | null
  carOutcome: 'STAY' | 'DARK' | 'WATER'
  micro1Timeout: boolean
  micro2: 'PICK' | 'LEAVE'
  b05: 'good' | '093' | '119'
  b09: 'worst' | 'merge' | 'refuse'
  hashMisses: number
  hashAuto: boolean
  /** R1 到 R6（含 R5 續）各自送出未通過的次數 */
  rFails: Record<string, number>
  note: '水' | '水。每一次。' | '她也看得到'
  b14: 'A' | 'B' | 'C'
  ev4: boolean
}

export const emptyRun = (): Ch5Run => ({
  circularEarly: false,
  circularAt: 'B09',
  intel: [],
  classify: null,
  carOutcome: 'STAY',
  micro1Timeout: false,
  micro2: 'PICK',
  b05: 'good',
  b09: 'worst',
  hashMisses: 0,
  hashAuto: false,
  rFails: {},
  note: '水',
  b14: 'B',
  ev4: false,
})

const RANK: Record<Grade, number> = { A: 0, B: 1, C: 2 }
const byCount = (n: number): Grade => (n <= 0 ? 'A' : n <= 1 ? 'B' : 'C')

export interface Ch5Grades {
  action: Grade
  judgment: Grade
  analysis: Grade
  partner: Grade
  actionNotes: string[]
  judgmentNotes: string[]
  analysisNotes: string[]
  partnerNote: string
  luck: string[]
  /** 奧斯卡評價句對應的 CH5_069_x */
  oscar: Grade
}

export function gradeCh5(r: Ch5Run): Ch5Grades {
  /* 行動結果：第三層自動補救＋B15 前線補救 */
  const auto = (r.hashAuto ? 1 : 0) + (r.b09 === 'refuse' ? 1 : 0)
  const front = r.carOutcome === 'STAY' ? 0 : 1
  const actN = auto + front
  const action: Grade = actN === 0 ? 'A' : actN <= 2 ? 'B' : 'C'
  const actionNotes = [
    front ? `樓下的車：${r.carOutcome === 'DARK' ? '關燈後對方叫來第二台車' : '從後門繞運河，黑傘一路跟回前門'}（前線補救一次）` : '樓下的車：照常下樓，沒有驚動任何人',
    auto ? `第三層自動補救 ${auto} 次` : '沒有任何一步由別人代做',
  ]

  /* 判斷品質 */
  let jMiss = 0
  const judgmentNotes: string[] = []
  if (r.intel.length >= 2 && r.classify === 'GUARD') judgmentNotes.push(`樓下的車：用 ${r.intel.length} 條情報分到〔守〕`)
  else {
    jMiss += 1
    judgmentNotes.push(r.classify === 'HUNT' ? '樓下的車：分到〔獵〕，撐傘的人沒有跑' : `樓下的車：只用 ${r.intel.length} 條情報就下判斷`)
  }
  if (r.b09 === 'worst') judgmentNotes.push('芬克的獨立性質疑：以最壞情況拿掉 EV-1 回應')
  else if (r.b09 === 'merge') {
    jMiss += 1
    judgmentNotes.push('芬克的獨立性質疑：把兩張卡合併成一張')
  } else judgmentNotes.push('芬克的獨立性質疑：沒有回應，由賴納介入')
  if (r.b05 === 'good') judgmentNotes.push('賴納的問題：先講「對誰」，三十九比一百一十三')
  else {
    jMiss += 1
    judgmentNotes.push(r.b05 === '093' ? '賴納的問題：先給了沒有分母的九成三' : '賴納的問題：拿持有者人數當分母')
  }
  const judgment: Grade = r.b09 === 'refuse' ? 'C' : byCount(jMiss)

  /* 分析品質 */
  const rErr = Object.values(r.rFails).filter((n) => n > 0).length
  let aErr = rErr + (r.b05 === 'good' ? 0 : 1) + (r.hashMisses > 4 ? 1 : 0)
  if (r.circularEarly && aErr > 0) aErr -= 1
  const analysis: Grade = r.hashAuto ? 'C' : byCount(aErr)
  const analysisNotes = [
    rErr ? `R 任務有 ${rErr} 題第一次沒過，之後自己改對` : 'R1 到 R6 全部一次寫對',
    r.hashAuto ? '示範名單雜湊：由米洛照規則拼出' : `示範名單雜湊：錯 ${r.hashMisses} 次後拼出 cd9d78c4`,
    r.circularEarly ? '在芬克開口前就自己打開了 label_src' : '循環標籤：芬克提問後打開 label_src',
  ]

  /* 搭檔：依 B14 選句 */
  const partner: Grade = r.b14 === 'C' ? 'A' : r.b14 === 'B' ? 'A' : 'B'
  const partnerNote = r.b14 === 'A' ? '「計畫的機率，明天我給你一個數。」他收下了數字。' : r.b14 === 'B' ? '「你可以說不。我等。」他自己決定了。' : '「這次你從前門進去。」他拿到了暗語「前門」。'

  const three = [action, judgment, analysis]
  const counts = three.reduce<Record<string, number>>((m, g) => ((m[g] = (m[g] ?? 0) + 1), m), {})
  const major = (Object.keys(counts) as Grade[]).find((g) => counts[g] >= 2)
  const oscar: Grade = major ?? three.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'A' as Grade)

  const luck: string[] = []
  if (r.b09 === 'refuse') luck.push('這一次，結論站在妳這邊。芬克的問題還在。')
  if (r.intel.length === 0 && r.classify === 'GUARD') luck.push('這一次，妳猜對了那台車。下一次先看它有沒有動過。')
  if (r.classify === 'GUARD' && r.micro1Timeout) luck.push('判斷對了。他比妳的手快了一步。')

  return { action, judgment, analysis, partner, actionNotes, judgmentNotes, analysisNotes, partnerNote, luck, oscar }
}
