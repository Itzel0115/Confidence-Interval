/* CH5 本局紀錄與評價（V2 SP5 §4）：四欄各給 A／B／C，不加總；奧斯卡的評價句取行動、判斷、分析三欄的多數，三欄各不相同時取較低者。 */
import { RECORD_ZH } from './investigation'
import type { Claim, ReplayOrigin, Strength } from './investigation'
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
  /** 芬克追問兩張卡時的回應：indep＝一開始就帶了兩個不同來源；worst＝只算剩下那張；swap＝換一張上來；refuse＝堅持照乘 */
  b09: 'indep' | 'worst' | 'swap' | 'refuse'
  /** 藍廳：照規矩發牌該贏的手數、實際贏的手數、粗估起伏、強弱，與玩家對芬克的說法（null＝還沒回答，或存檔裡沒有那晚的紀錄、這一題留白） */
  blue: { exp: number; wins: number; sd: number; strength: Strength; claim: Claim | null; origin: ReplayOrigin }
  /** 四點的會桌上最後那兩張卡、被翻過去的那張、兩個算完之後的機率 */
  table: { slots: string[]; flipped: string; same: boolean; postTwo: number; postOne: number } | null
  /** 什麼時候告訴奧斯卡他是示範品：early＝那台車分類之前；mid＝之後、04:25 之前；late＝拖到 04:25 那通電話 */
  tell: 'early' | 'mid' | 'late'
  hashMisses: number
  hashAuto: boolean
  /** R1 到 R6（含 R5 續）各自送出未通過的次數 */
  rFails: Record<string, number>
  note: '水' | '水。每一次。' | '她也看得到'
  b14: 'A' | 'B' | 'C'
  ev4: boolean
  /** 場三有沒有掀開迴紋針看附件二（場七沒掀過的，附件二才滑出來） */
  clipLifted?: boolean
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
  blue: { exp: 0, wins: 0, sd: 0, strength: 'none', claim: null, origin: 'player' },
  table: null,
  tell: 'late',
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
  if (r.intel.length >= 2 && r.classify === 'GUARD') judgmentNotes.push(`樓下的車：查了 ${r.intel.length} 條線索，判斷是〔來看著他〕`)
  else {
    jMiss += 1
    judgmentNotes.push(r.classify === 'HUNT' ? '樓下的車：判斷是〔來抓他〕，撐傘的人沒有跑' : `樓下的車：只查了 ${r.intel.length} 條線索就下判斷`)
  }
  if (r.b09 === 'indep') judgmentNotes.push('四點的會：帶了兩個不同來源的證據，芬克讓兩張相乘')
  else if (r.b09 === 'worst') judgmentNotes.push('四點的會：兩張同一個來源，芬克翻掉一張後只算剩下那張')
  else if (r.b09 === 'swap') judgmentNotes.push(r.table && !r.table.same ? '四點的會：芬克翻掉一張後，換上另一個來源的證據' : '四點的會：換上來的還是同一個來源，最後只算一張')
  else judgmentNotes.push('四點的會：堅持兩張都要算；兩張同一個來源，筆錄只採計剩下那張')
  /* 藍廳：玩家對芬克的說法只留紀錄，單憑這一題不加分也不扣分。
     十二手的差距只能改變芬克追問與調錄影的力度，認定不了荷官的意圖；差距落在起伏幾倍（strength）只挑她回哪一句、筆錄寫哪一行，
     所以同一句話不能在 1.99 倍扣分、2.01 倍不扣。三種回答的回饋都在芬克當場的回話與筆錄裡。
     存檔裡沒有那晚的逐手紀錄（demo-fallback）時這一題留白：訓練牌局的練習不進評價，連 R4 的錯誤次數也不算。 */
  const noLog = r.blue.origin === 'demo-fallback'
  const gap = (r.blue.wins - r.blue.exp).toFixed(1)
  const claim = noLog ? null : r.blue.claim
  const CLAIM_ZH: Record<Claim, string> = { rigged: '她在幫他贏', unsure: '還看不出來', fair: '看不出偏袒' }
  if (claim) {
    const head = `藍廳：照規矩發牌，他大概該贏 ${r.blue.exp.toFixed(1)} 手、實際贏 ${r.blue.wins} 手（差 ${gap}，平常起伏約 ${r.blue.sd.toFixed(1)}）`
    judgmentNotes.push(`${head}。妳對芬克說「${CLAIM_ZH[claim]}」，她的筆錄寫「${RECORD_ZH[r.blue.strength]}」。這一題只留紀錄，不計分`)
  } else if (noLog) judgmentNotes.push('藍廳：存檔裡沒有那晚的逐手紀錄，這一題留白，不列入評價')
  if (r.b05 === 'good') judgmentNotes.push('賴納的問題：先講「對誰」，39 比 113')
  else {
    jMiss += 1
    judgmentNotes.push(r.b05 === '093' ? '賴納的問題：先給了沒有分母的九成三' : '賴納的問題：拿持有者人數當分母')
  }
  const judgment: Grade = r.b09 === 'refuse' ? 'C' : byCount(jMiss)

  /* 分析品質 */
  const rErr = Object.entries(r.rFails).filter(([id, n]) => n > 0 && !(noLog && id === 'ch5_r4')).length
  let aErr = rErr + (r.b05 === 'good' ? 0 : 1) + (r.hashMisses > 4 ? 1 : 0)
  if (r.circularEarly && aErr > 0) aErr -= 1
  const analysis: Grade = r.hashAuto ? 'C' : byCount(aErr)
  const analysisNotes = [
    rErr ? `R 任務有 ${rErr} 題第一次沒過，之後自己改對` : 'R1 到 R6 全部一次寫對',
    r.hashAuto ? '示範名單：由米洛照格式拼出' : `示範名單：錯 ${r.hashMisses} 次後拼出 cd9d78c4`,
    r.circularEarly ? '在芬克開口前就自己打開了 label_src' : '標準答案的來源：芬克提問後才打開 label_src',
    ...(r.blue.origin === 'player' ? [] : [noLog ? '藍廳那一段用的是訓練牌局（存檔裡沒有那晚的紀錄），R 實作 4 只當練習' : '藍廳用的是開發示範牌局，不是妳那晚的紀錄']),
  ]

  /* 搭檔：依 B14 選句 */
  const partner: Grade = r.b14 === 'C' ? 'A' : r.b14 === 'B' ? 'A' : 'B'
  const TELL_ZH = { early: '那台車還沒弄清楚，妳就先告訴他 0.978 的事；他自己盯著街上。', mid: '樓下的事過了之後，妳在 04:25 之前告訴他 0.978 的事。', late: '0.978 的事，妳留到 04:25 那通電話才說。' }
  const partnerNote = `${r.b14 === 'A' ? '「剩下的三成，我會一筆一筆盯著。」他收下了妳的七。' : r.b14 === 'B' ? '「你可以說不，我等你。」他自己決定了。' : '「這次你從前門進去。」他拿到了暗語「前門」。'}${TELL_ZH[r.tell]}`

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
