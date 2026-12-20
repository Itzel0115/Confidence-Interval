// CH2 回電決定（原 3.3，插在校準 CH2_069 與 CH2_070 之間）。純資料與純函式（不碰 React），npm run check 直接驗。
// 拍：1 intro（C001、C002a、C002b）→ 2 prior（選刻度，C003 變體）→ 3 offer（C005，接送單出現）
// → 4 choose（點擴音電話＝請他打／點接送單＝收起來）→ 5A call（C006～C019）或 5B keep（C020～C023）→ done（接回 CH2_070）。
// 存檔：每進一拍存一次（至少「選完刻度」「選完打不打」各一次），讀檔回到同一拍的開頭；已選的刻度與選擇不重問。
import type { LogChunk } from '../../rlab/tasks'

export const PRIORS = [10, 20, 30, 50] as const
export type Prior = (typeof PRIORS)[number]
export type AmbraChoice = 'call' | 'keep'
export type AmbraAt = 'intro' | 'prior' | 'offer' | 'choose' | 'call' | 'keep' | 'done'
export const AMBRA_AT: AmbraAt[] = ['intro', 'prior', 'offer', 'choose', 'call', 'keep', 'done']

export interface AmbraState {
  /** 目前這一拍（讀檔從這一拍的開頭接） */
  at: AmbraAt
  /** 艾達原本有幾成懷疑夜班禮賓在說謊 */
  prior: Prior | null
  /** 點擴音電話＝call；把接送單收起來＝keep */
  choice: AmbraChoice | null
  /** 進回電決定時校準段 R 的未通過次數（讀檔後終端歸零，結算用這個補回） */
  calibFails: number
  /** 進回電決定時的終端紀錄（R4～R6 與十四份檔案的重建輸入；讀檔後接回匯出腳本） */
  log: LogChunk[]
}

export const AMBRA_LINES = {
  intro: ['CH2_C001', 'CH2_C002a', 'CH2_C002b'],
  offer: ['CH2_C005'],
  /** C018 播完才在接送單上寫鉛筆字，接著 C019 */
  call: ['CH2_C006', 'CH2_C007', 'CH2_C008', 'CH2_C009', 'CH2_C010', 'CH2_C011', 'CH2_C012', 'CH2_C013', 'CH2_C015', 'CH2_C016', 'CH2_C017', 'CH2_C018'],
  callAfter: ['CH2_C019'],
  keep: ['CH2_C020', 'CH2_C021', 'CH2_C022', 'CH2_C023'],
} as const
export const priorLine = (p: Prior) => `CH2_C003_${p}`
/** 這一段實際會播的全部句子（檢查用） */
export const allAmbraLineIds = (): string[] => [
  ...AMBRA_LINES.intro,
  ...PRIORS.map(priorLine),
  ...AMBRA_LINES.offer,
  ...AMBRA_LINES.call,
  ...AMBRA_LINES.callAfter,
  ...AMBRA_LINES.keep,
]

/** 接送單上的鉛筆字 */
export const CALL_PENCIL = ['車子照常出發。', '有人不准飯店確認。'] as const
export const KEEP_PENCIL = '？'
export const HOVER = { call: '請他打', keep: '收起來' } as const

// ---------------------------------------------------------------- 數字（從 sp2_truth.json 的 calibration[0] 算，不寫死）
export interface LyingRow {
  lr_pos: number
  ci95_lo: number
}
/** 勝算乘倍數再換回機率 */
export const update = (p: number, lr: number) => {
  const o = (p / (1 - p)) * lr
  return o / (1 + o)
}
export const pct = (x: number) => Math.round(x * 100)
/** 判讀卡上的兩個數字（整數百分比）：更新後用 lr_pos，保守估計用 ci95_lo */
export function cardNumbers(prior: Prior, row: LyingRow) {
  return { prior, post: pct(update(prior / 100, row.lr_pos)), low: pct(update(prior / 100, row.ci95_lo)) }
}

// ---------------------------------------------------------------- 判讀卡（R2 第 8 節）：上半頁三句話、下半頁今晚這一題
/** 倍數的寫法：取到小數一位，整數不帶小數點（4、1.5、1） */
export const num1 = (x: number) => {
  const r = Math.round(x * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}
export const CARD_TITLE = '奧斯卡說的話有多準'
export const CARD_SUB = '他說完之後，我的懷疑要乘幾倍'
/** 「保守算」：95% 區間下限大於 1 寫出數字，不大於 1 寫「不到 1 倍」 */
const lowText = (lo: number) => (lo > 1 ? `也有 ${num1(lo)} 倍` : '不到 1 倍')
/** 每句話的白話（分類沿用原本的可行動／僅供參考／證據不足） */
export const CARD_RULE: Record<'lying' | 'nervous' | 'gut', (lo: number) => string> = {
  lying: (lo) => `保守算${lowText(lo)}，可以照著行動`,
  nervous: (lo) => `保守算${lowText(lo)}，只能參考`,
  gut: () => '等於沒說',
}
/** 卡上一行：說法（去掉資料裡的「」與句號，資料本身不改）、倍數、白話 */
export function cardRow(c: { key: 'lying' | 'nervous' | 'gut'; phrase: string; lr_pos: number; ci95_lo: number }) {
  return { saying: c.phrase.replace(/[「」。]/g, ''), times: `${num1(c.lr_pos)} 倍`, plain: CARD_RULE[c.key](c.ci95_lo) }
}
export const TONIGHT_Q = '夜班禮賓在說謊嗎'
export const TONIGHT_PRIOR = '我原本覺得'
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
/** 下半頁的三行：原本的勝算約到最簡，乘完之後不約分（看得出乘了幾倍）；現在與保守算沿用 cardNumbers */
export function tonightLines(prior: Prior, row: LyingRow) {
  const g = gcd(prior, 100 - prior)
  const [a, b] = [prior / g, (100 - prior) / g]
  const n = cardNumbers(prior, row)
  return { odds: `勝算 ${a} 比 ${b}，乘 ${num1(row.lr_pos)}，變成 ${num1(a * row.lr_pos)} 比 ${b}`, now: `現在 ${n.post}%`, cons: `保守算 ${n.low}%`, ...n }
}
/** 中欄格點圖：選了事前之後跟著玩家的數字（還沒選照舊用事前三成） */
const PRIOR_ZH: Record<Prior, string> = { 10: '一成', 20: '兩成', 30: '三成', 50: '五成' }
export function gridCaption(prior: Prior | null, row: LyingRow & { p030_point: number }) {
  const p = prior ? update(prior / 100, row.lr_pos) : row.p030_point
  return { p, caption: `事前${PRIOR_ZH[prior ?? 30]}，他說「他在說謊」之後：每 1,000 次約 ${Math.round(p * 1000)} 次是真的` }
}

// ---------------------------------------------------------------- 存檔
export const isPrior = (x: unknown): x is Prior => PRIORS.includes(x as Prior)
export const initialAmbra = (calibFails = 0, log: LogChunk[] = []): AmbraState => ({ at: 'intro', prior: null, choice: null, calibFails, log })
/** 讀檔：壞值回 null（＝還沒走到回電決定）；拍與已選的東西要對得上，對不上就退回能成立的那一拍 */
export function sanitizeAmbra(v: unknown): AmbraState | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Partial<AmbraState>
  if (!AMBRA_AT.includes(o.at as AmbraAt)) return null
  const prior = isPrior(o.prior) ? o.prior : null
  const choice = o.choice === 'call' || o.choice === 'keep' ? o.choice : null
  const log = Array.isArray(o.log) ? o.log.filter((c): c is LogChunk => !!c && typeof c.title === 'string' && typeof c.code === 'string') : []
  const calibFails = typeof o.calibFails === 'number' && Number.isFinite(o.calibFails) && o.calibFails >= 0 ? Math.floor(o.calibFails) : 0
  let at = o.at as AmbraAt
  if (!prior && at !== 'intro') at = 'intro'
  if (prior && !choice && (at === 'call' || at === 'keep' || at === 'done')) at = 'choose'
  if (choice && at !== 'done') at = choice
  if (at === 'intro') return { at, prior: null, choice: null, calibFails, log }
  return { at, prior, choice: at === 'prior' || at === 'offer' || at === 'choose' ? null : choice, calibFails, log }
}
/** 拍的先後（只往前） */
export const ambraIndex = (a: AmbraAt) => (a === 'keep' ? AMBRA_AT.indexOf('call') : AMBRA_AT.indexOf(a))

/** 結算卡第三格：玩家自己的紀錄；沒有 ambra（舊存檔）回 null，維持原本的顯示 */
export function ambraTile(a: AmbraState | null | undefined, row: LyingRow): { main: string; sub: string } | null {
  if (!a || !a.prior || !a.choice) return null
  const n = cardNumbers(a.prior, row)
  return { main: `原本 ${n.prior}% → ${n.post}%`, sub: a.choice === 'call' ? '請他打了' : '把單子收起來了' }
}

export const describeAmbra = (a: AmbraState) =>
  a.at === 'intro' ? '校準・判讀卡' : a.at === 'done' ? '校準・今晚的行動' : a.choice === 'call' ? '校準・請奧斯卡回電' : a.choice === 'keep' ? '校準・接送單收起來' : '校準・要不要回電'
