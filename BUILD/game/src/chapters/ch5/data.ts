/* CH5 捷徑・資料層：sp5_truth.json 型別與載入、R 資料物件原始碼、初始環境、環境條摘要、sp5_session.R 匯出。
   所有數值皆來自 BUILD/stats_py/sp5_model.py（verify_sp5.R 以純 Base R 交叉比對，誤差小於 1e-12）。 */
import { Interp } from '../../rlab/rmini'
import type { RDf, RVal } from '../../rlab/rmini'
import { MODE_LABEL } from '../../rlab/tasks'
import type { LogChunk, RMode } from '../../rlab/tasks'
import type { ScriptFile } from '../../data/types'
import type { KestrelSlideData } from '../../components/KestrelBriefingSlides'
import { DEMO_SEQS, demoReplay, loadCh3Replay } from '../ch3/replay'
import type { Card } from '../ch3/core'
import { handRows } from './investigation'
import type { Ch5Replay, EvCard, HandRow } from './investigation'

export type Row = [number, number, number, number, number, number, number, number, number, number, number, string]
export interface DemoRow { order: number; row: number; rank: number; demo_ref: string; kestrel_score: number; label: number; gv7_n: number; label_src: string }
export interface FinkCard { id: string; zh: string; p_h1: number; p_h2: number; lr: number }
export interface PartialInfo {
  n: number; pos: number; neg: number; gv_any: number; g1: number; g2: number; g3p: number; neg_gv: number
  min_score: number; max_score: number; C: number; P: number; demo_pos: number; mimic_n: number; r2: number
  coef: Record<string, number>; lower_g1?: number; other_range?: number; kroll3: number; mimic_ablation_auc?: number
}
export interface Sp5Truth {
  meta: { version: string; seed: number; aux_seed: number; thr: number; imp_source: string }
  kestrel: {
    auc: number; auc_ablation: number; cm05: { TP: number; FP: number }; cm08: { TP: number; FP: number }
    auc_C: number; auc_P: number; C: number; P: number; C_gv: number; P_gv: number; C_hit08: number; P_hit08: number
    cliff: { rank_hi: number; score_hi: number; row_hi: number; rank_lo: number; score_lo: number; row_lo: number }
    hand6: number
  }
  ablation: { mask: number; auc: number }[]
  features: string[]
  imp: { feature: string; perm_drop: number }[]
  r1: { neg_gv: number; neg_nogv: number; pos_gv: number; pos_nogv: number; mean_nogv: number; mean_gv: number; max_nogv: number; max_nogv_pos: number; min_gv: number }
  r2: { n_mid: number; intercept: number; slope: number; r2: number }
  mimic: { coef: Record<string, number>; r2: number; n: number; mae: number; pred: number[] }
  mimic_linear: { coef: Record<string, number>; mae: number; kroll: number[] }
  kroll: { profile: Record<string, number>; mimic: number[]; true: number[]; cross_at: number }
  region: { n: number; holders: number; ours_hold: number; civil_hold: number; ours_total: number; flagged: number; flag_ours: number; flag_civil: number; flag_traveler: number; ppv: number; sens_ours: number }
  /** group, kestrel_score, flagged(0/1), gv7_n */
  region_gv7: [string, number, number, number][]
  demo: DemoRow[]
  oscar: { row: number; rank: number; score: number; gv7_n: number; label_src: string; demo_ref: string; key: string }
  crc: Record<string, { key: string; hex: string; hits: number }>
  blue: {
    p: number[]; q: number[]; y: number[]; wins: number; exp_wins: number; tail: number; p_eq9: number; naive: number
    lr: number; lr_flipped: number; cum_lr: number[]; cum_tail: number[]; main_p: number[]; main_y: number[]; main_wins: number; main_exp: number; main_tail: number
  }
  fink: {
    cards: FinkCard[]; lr_prod: number; post_all: number; post_flipped: number; post_four: number
    post_no1: number; post_no2: number; post_no3: number; post4_no1: number; post4_no2: number; post4_no3: number; post4_no4: number; prior_breakeven: number
  }
  partial: { p266: PartialInfo; p200: PartialInfo; p400: PartialInfo; cliff_weight: number }
  /** 第二輪 R1、R2 照第四章抓到的列數算（sp5_model.py capture_compare）：600、450、300、280、266、230、200 */
  capture?: Record<string, CapFacts>
  excerpt: number[]
  /** row, gv7_n, trips_12m, oneway_ratio, pay_corp, lead_days, refund_rate, loyalty, label, kestrel_score, rank, label_src */
  rows: Row[]
}

let SP5: Sp5Truth | null = null
let SCRIPT: ScriptFile | null = null
let REPLAY: Ch5Replay | null = null
let DECK: KestrelSlideData | null = null
export const hasSp5 = () => !!SP5 && !!SCRIPT && !!REPLAY
/** 場一簡報檢視器用的真實統計資料（唯讀讀取 sp4_truth.json，與第四章銀幕 100% 同步） */
export function sp5Deck(): KestrelSlideData | null {
  return DECK
}
/** 玩家第三章的逐手紀錄（或明確標示的示範牌局）；本章藍廳調查只讀這一份。 */
export function ch5Replay(): Ch5Replay {
  if (!REPLAY) throw new Error('第三章逐手紀錄尚未載入')
  return REPLAY
}
export const setCh5Replay = (r: Ch5Replay | null) => {
  REPLAY = r
}
export function sp5(): Sp5Truth {
  if (!SP5) throw new Error('sp5_truth.json 尚未載入')
  return SP5
}
export function ch5Script(): ScriptFile {
  if (!SCRIPT) throw new Error('ch5_script.json 尚未載入')
  return SCRIPT
}
export function setSp5Data(t: Sp5Truth | null, s: ScriptFile | null) {
  SP5 = t
  SCRIPT = s
}
/** 相對於 Vite 的 import.meta.env.BASE_URL（本專案 base 為 './'）；型別不依賴 vite/client */
export const BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './').replace(/\/?$/, '/')
async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { cache: 'no-cache' })
  if (!r.ok) throw new Error(`${path} HTTP ${r.status}`)
  return (await r.json()) as T
}
/** 開發網址參數（只在 ?qa 下生效）：demo=1|2|3 用示範喊注、keep=3,7 指定示範局留著的手、act=2|3|4 從第幾幕開始 */
export function qaParams(): { demo: number | null; keep: number[]; act: number | null } {
  try {
    const q = new URLSearchParams(window.location.search)
    if (!q.has('qa')) return { demo: null, keep: [], act: null }
    const d = Number(q.get('demo'))
    const a = Number(q.get('act'))
    const keep = (q.get('keep') ?? '')
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12)
    return { demo: d >= 1 && d <= DEMO_SEQS.length ? d : null, keep, act: a >= 2 && a <= 4 ? a : null }
  } catch {
    return { demo: null, keep: [], act: null }
  }
}
async function demoDecks(): Promise<{ main: Card[]; blue: Card[] }> {
  const t = await getJson<{ decks: { main: [number, string][]; blue: [number, string][] } }>('data/sp3_truth.json')
  const conv = (d: [number, string][]): Card[] => d.map(([r, s]) => ({ r, s }))
  return { main: conv(t.decks.main), blue: conv(t.decks.blue) }
}
/** 讀玩家的逐手紀錄；?qa&demo=n 用記憶體內的示範局（不寫進存檔）；沒有紀錄或藍廳沒打完時退回示範局一，並標成 demo-fallback。 */
async function resolveReplay(): Promise<Ch5Replay> {
  const qa = qaParams()
  if (qa.demo) return { data: demoReplay(DEMO_SEQS[qa.demo - 1], await demoDecks(), qa.keep), origin: 'demo-qa' }
  const mine = loadCh3Replay()
  if (mine && mine.blueDone && mine.blue.length === 12) return { data: mine, origin: mine.source === 'demo' ? 'demo-qa' : 'player' }
  return { data: demoReplay(DEMO_SEQS[0], await demoDecks()), origin: 'demo-fallback' }
}
/** 掛載時載入本章資料。每次進章都重讀一次逐手紀錄：玩家可能剛重打過第三章。 */
export async function loadSp5(): Promise<boolean> {
  try {
    if (!SP5 || !SCRIPT || !DECK) {
      const [t, s, d] = await Promise.all([
        SP5 ? Promise.resolve(SP5) : getJson<Sp5Truth>('data/sp5_truth.json'),
        SCRIPT ? Promise.resolve(SCRIPT) : getJson<ScriptFile>('data/ch5_script.json'),
        DECK ? Promise.resolve(DECK) : getJson<KestrelSlideData>('data/sp4_truth.json'),
      ])
      SP5 = t
      SCRIPT = s
      DECK = d
    }
    REPLAY = await resolveReplay()
    return true
  } catch {
    return false
  }
}

export const FEATURE_ZH: Record<string, string> = {
  gv7_n: 'GV-7 訂位筆數',
  trips_12m: '一年旅次',
  oneway_ratio: '單程票比例',
  pay_corp: '公司付款',
  lead_days: '提前訂位天數',
  refund_rate: '退票率',
  loyalty: '常客會員',
}

/* ----------------------------------------------------------------- R 原始碼產生 */
export const rNum = (x: number) => String(x)
const q = (s: string) => `"${s}"`
function wrap(items: string[], per: number, indent: string): string {
  const out: string[] = []
  for (let i = 0; i < items.length; i += per) out.push(indent + items.slice(i, i + per).join(', '))
  return out.join(',\n')
}
const col = (name: string, items: string[], per: number, last = false) => `  ${name} = c(\n${wrap(items, per, '    ')}\n  )${last ? '' : ','}`

/* ----------------------------------------------------------------- 第二輪：第四章抓到的列（kestrel_cap） */
/** 抓到不到 200 列時，R1、R2 照退路用前 200 列（第 N+1 到 200 列在表上以斜體補上） */
export const CAP_MIN_ROWS = 200
export interface CapFacts {
  n: number
  used: number
  neg: number
  pos: number
  neg_gv: number
  neg_nogv: number
  pos_gv: number
  pos_nogv: number
  n_mid: number
  r2_gv7: number
  r2_trip: number
}
/** 照紅隼名次排好的前幾列（第四章抓的是名次最前面的那幾列） */
export function rowsByRank(t: Sp5Truth = sp5()): Row[] {
  return [...t.rows].sort((a, b) => a[10] - b[10])
}
/** R1、R2 用的列：抓到的列；不到 200 列時用前 200 列 */
export const capUsed = (n: number) => Math.max(Math.min(600, Math.max(0, n)), CAP_MIN_ROWS)
export function capRows(n: number, t: Sp5Truth = sp5()): Row[] {
  return rowsByRank(t).slice(0, capUsed(n))
}
export const logitOf = (s: number) => Math.log(s / (1 - s))
export const gv7Cap = (g: number) => (g >= 3 ? 3 : g)
/** 單一欄位的最小平方法 R 平方（與 R 的 summary(lm(y ~ x))$r.squared 相同） */
export function r2Of(x: number[], y: number[]): number {
  const n = x.length
  if (n < 3) return 0
  const mx = x.reduce((a, b) => a + b, 0) / n
  const my = y.reduce((a, b) => a + b, 0) / n
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my)
    sxx += (x[i] - mx) ** 2
    syy += (y[i] - my) ** 2
  }
  return sxx === 0 || syy === 0 ? 0 : (sxy * sxy) / (sxx * syy)
}
/** R1、R2 的答案照抓到的列數算（與 sp5_model.py 的 capture_compare 同一個算法） */
export function capFacts(n: number, t: Sp5Truth = sp5()): CapFacts {
  const rows = capRows(n, t)
  const neg = rows.filter((r) => r[8] === 0)
  const pos = rows.filter((r) => r[8] === 1)
  const mid = rows.filter((r) => r[9] > 0.01 && r[9] < 0.99)
  const y = mid.map((r) => logitOf(r[9]))
  return {
    n,
    used: rows.length,
    neg: neg.length,
    pos: pos.length,
    neg_gv: neg.filter((r) => r[1] > 0).length,
    neg_nogv: neg.filter((r) => r[1] === 0).length,
    pos_gv: pos.filter((r) => r[1] > 0).length,
    pos_nogv: pos.filter((r) => r[1] === 0).length,
    n_mid: mid.length,
    r2_gv7: r2Of(mid.map((r) => gv7Cap(r[1])), y),
    r2_trip: r2Of(mid.map((r) => r[2]), y),
  }
}
/** 附錄 B 特徵摘要：海爾用完整 600 列印的兩欄平均（情報員／一般旅客） */
export const APPENDIX_FEATURES: [string, number, string][] = [
  ['gv7_n', 1, 'GV-7 訂票筆數'],
  ['trips_12m', 2, '一年出差次數'],
  ['oneway_ratio', 3, '單程票比例'],
  ['pay_corp', 4, '公司付款'],
  ['lead_days', 5, '提前幾天訂票'],
  ['refund_rate', 6, '退票比例'],
  ['loyalty', 7, '會員等級'],
]
export function appendixMeans(t: Sp5Truth = sp5()): { key: string; zh: string; agent: number; trav: number }[] {
  const a = t.rows.filter((r) => r[8] === 1)
  const b = t.rows.filter((r) => r[8] === 0)
  const m = (xs: Row[], i: number) => xs.reduce((s, r) => s + (r[i] as number), 0) / Math.max(1, xs.length)
  return APPENDIX_FEATURES.map(([key, i, zh]) => ({ key, zh, agent: m(a, i), trav: m(b, i) }))
}
/** kestrel_cap：第四章抓到的列（label、gv7_n、kestrel_score、logit_s、gv7_cap、trips_12m） */
export function kestrelCapR(n: number, t: Sp5Truth = sp5()): string {
  const r = capRows(n, t)
  const used = r.length
  return [
    used > n
      ? `# kestrel_cap：第四章抓到的 ${n} 列不到 200 列，這裡用紅隼名次最前面的 ${used} 列（第 ${n + 1} 到 ${used} 列是投影機檔案裡補回來的）`
      : `# kestrel_cap：第四章抓到的 ${n} 列（照紅隼的名次，從第 1 名開始）`,
    '# label 1 是海爾標的情報員，0 是一般旅客；gv7_n 是過去兩年訂票紀錄裡標著 GV-7 的筆數',
    '# logit_s 是紅隼分數換成對數勝算；gv7_cap 是 GV-7 筆數，三筆以上記 3；trips_12m 是過去一年出差幾次',
    'kestrel_cap <- data.frame(',
    col('label', r.map((x) => rNum(x[8])), 30),
    col('gv7_n', r.map((x) => rNum(x[1])), 30),
    col('kestrel_score', r.map((x) => rNum(x[9])), 15),
    col('logit_s', r.map((x) => rNum(logitOf(x[9]))), 6),
    col('gv7_cap', r.map((x) => rNum(gv7Cap(x[1]))), 30),
    col('trips_12m', r.map((x) => rNum(x[2])), 30, true),
    ')',
  ].join('\n')
}


/** 600 列驗證表（十一欄）：本章開場即在環境裡 */
export function valR(t: Sp5Truth = sp5()): string {
  const r = t.rows
  return [
    '# 紅隼驗證表 600 列：label 1＝海爾標成情報員；label_src＝標準答案的來源（C 公開確認、P 專屬來源；一般旅客空白）',
    'val <- data.frame(',
    '  row = 1:600,',
    col('gv7_n', r.map((x) => rNum(x[1])), 30),
    col('trips_12m', r.map((x) => rNum(x[2])), 30),
    col('oneway_ratio', r.map((x) => rNum(x[3])), 20),
    col('pay_corp', r.map((x) => rNum(x[4])), 30),
    col('lead_days', r.map((x) => rNum(x[5])), 30),
    col('refund_rate', r.map((x) => rNum(x[6])), 20),
    col('loyalty', r.map((x) => rNum(x[7])), 30),
    col('label', r.map((x) => rNum(x[8])), 30),
    col('kestrel_score', r.map((x) => rNum(x[9])), 15),
    col('label_src', r.map((x) => q(x[11])), 25, true),
    ')',
  ].join('\n')
}
export function regionR(t: Sp5Truth = sp5()): string {
  const g = t.region_gv7
  return [
    '# 港區兩年內用 GV-7 訂過票的 119 人：ours＝我們的情報員、civil＝其他政府單位的公務員',
    'region_gv7 <- data.frame(',
    col('group', g.map((x) => q(x[0])), 12),
    col('kestrel_score', g.map((x) => rNum(x[1])), 15),
    col('flagged', g.map((x) => (x[2] ? 'TRUE' : 'FALSE')), 15, true),
    ')',
  ].join('\n')
}
export function midR(): string {
  return [
    '# 中段 584 列（分數 0.01 到 0.99）：logit_s＝分數的對數勝算；gv7_cap＝GV-7 筆數，三筆以上記 3',
    'mid <- val$kestrel_score >= 0.01 & val$kestrel_score <= 0.99',
    'val_mid <- data.frame(',
    '  logit_s = log(val$kestrel_score[mid] / (1 - val$kestrel_score[mid])),',
    '  gv7_cap = ifelse(val$gv7_n[mid] > 3, 3, val$gv7_n[mid])',
    ')',
  ].join('\n')
}
export function impR(t: Sp5Truth = sp5()): string {
  return [
    '# 紅隼技術附錄：替代模型（梯度提升）每一欄被隨機打亂後 AUC 掉多少（排列重要度）',
    'imp <- data.frame(',
    `  feature = c(${t.imp.map((x) => q(x.feature)).join(', ')}),`,
    `  perm_drop = c(${t.imp.map((x) => rNum(x.perm_drop)).join(', ')})`,
    ')',
  ].join('\n')
}
const handDf = (name: string, rows: HandRow[], last: 'kept' | 'auto') =>
  [
    `${name} <- data.frame(`,
    `  hand = c(${rows.map((r) => r.hand).join(', ')}),`,
    `  tide = c(${rows.map((r) => r.tide).join(', ')}),`,
    `  call = c(${rows.map((r) => q(r.call)).join(', ')}),`,
    `  n_win = c(${rows.map((r) => r.n_win).join(', ')}),`,
    `  n_left = c(${rows.map((r) => r.n_left).join(', ')}),`,
    `  won = c(${rows.map((r) => r.won).join(', ')}),`,
    `  stake = c(${rows.map((r) => r.stake).join(', ')}),`,
    `  ${last} = c(${rows.map((r) => (r[last] ? 'TRUE' : 'FALSE')).join(', ')})`,
    ')',
  ].join('\n')
/** 藍廳十二手與主賭廳舊帳：全部來自那晚攝影機前看得到的東西（潮、喊哪邊、當時會贏的張數、牌盒還剩幾張、輸贏、注碼）。 */
export function blueR(r: Ch5Replay = ch5Replay()): string {
  const out = [
    r.origin === 'player'
      ? '# 藍廳十二手：那晚的逐手紀錄'
      : r.origin === 'demo-fallback'
        ? '# 訓練牌局十二手（存檔裡沒有那晚的逐手紀錄；以下不是玩家那晚的牌，只供練習，不對那晚的牌或發牌員下任何結論）'
        : '# 示範牌局（不是玩家那晚的紀錄）：藍廳十二手',
    '# tide＝桌上的潮；call＝他喊哪邊（up 漲、down 退）；n_win＝當時還沒出現的牌裡，會讓他贏的有幾張；n_left＝牌盒還剩幾張',
    r.origin === 'demo-fallback' ? '# won＝1 是贏；stake＝這一手的注碼；kept＝訓練牌局沒有留手的紀錄，全部是 FALSE' : '# won＝1 是贏；stake＝這一手的注碼；kept＝艾達那晚圈起來的那幾手',
    '# 每一手照規矩發牌贏的機率加起來，就是他大概該贏幾手；差距與粗估起伏只決定值不值得調錄影，不能證明偏袒，也不能證明牌沒有問題',
    handDf('blue_hands', handRows(r.data.blue), 'kept'),
  ]
  if (r.data.main.length > 0) out.push('# 主賭廳的舊帳（auto＝照常規下的手，不是艾達一手一手下的令；遇平潮算沒贏）', handDf('main_hands', handRows(r.data.main), 'auto'))
  return out.join('\n')
}
/** 四點的會桌上那兩張卡（第 1、2 列＝第一格、第二格） */
export function finkR(cards: EvCard[]): string {
  return [
    '# 兩個說法：H1＝說法一，他已經在替對面做事（芬克原本覺得有三成）；H2＝說法二，紅隼要拿他示範',
    '# p_h1＝H1 成立時會看到這張卡的機率；p_h2＝H2 成立時會看到這張卡的機率',
    '# 這兩欄與芬克原本覺得的三成都是她給的判斷值（審查假設，by 欄是出處），不是從資料算出來的；換一組假設，算完之後的機率跟著變',
    '# 兩張卡出自不同的人，也只是「當作可以相乘」的假設，所以單張的數字照樣要看',
    'ev_fink <- data.frame(',
    `  id = c(${cards.map((c) => q(c.id)).join(', ')}),`,
    `  what = c(${cards.map((c) => q(c.zh)).join(', ')}),`,
    `  by = c(${cards.map((c) => q(c.by)).join(', ')}),`,
    `  p_h1 = c(${cards.map((c) => rNum(c.p_h1)).join(', ')}),`,
    `  p_h2 = c(${cards.map((c) => rNum(c.p_h2)).join(', ')})`,
    ')',
  ].join('\n')
}
export function mimicR(t: Sp5Truth = sp5()): string {
  const c = t.mimic.coef
  const order = ['intercept', 'gv7_1', 'gv7_2', 'gv7_3p', 'trips_12m', 'oneway_ratio', 'pay_corp', 'lead_days', 'refund_rate', 'loyalty']
  return [
    '# 複製品：對 584 列中段分數的對數勝算做最小平方法（GV-7 一筆、兩筆、三筆以上各自一個加分）',
    'mimic_coef <- c(',
    wrap(order.map((k) => `${k} = ${rNum(c[k])}`), 2, '  '),
    ')',
    '# 船上保全主管克羅爾的灰鷗檔案：原本零筆 GV-7',
    'kroll <- c(trips_12m = 3, oneway_ratio = 0.10, pay_corp = 0, lead_days = 20)',
  ].join('\n')
}

/* ----------------------------------------------------------------- 初始環境（val 靜默載入） */
let ENV_CACHE: Map<string, RVal> | null = null
export function ch5Env(): Map<string, RVal> {
  if (!ENV_CACHE) {
    const it = new Interp()
    if (!it.run(valR())) throw new Error('val 載入失敗')
    ENV_CACHE = new Map(it.env)
  }
  return new Map(ENV_CACHE)
}
const ENV_ORDER = ['kroll_scores', 'post_one', 'post_two', 'exp_wins', 'act_wins', 'ppv_reg', 'tab_reg', 'r2_gv7', 'mean_gv7', 'tab_gv7', 'val_mid', 'val']
export function describeCh5(env: Map<string, RVal>): string[] {
  const out: string[] = []
  const short = (v: number) => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) < 0.01 ? v.toFixed(5) : v.toFixed(3))
  for (const k of ENV_ORDER) {
    const v = env.get(k)
    if (!v || out.length >= 5) continue
    if (v.t === 'df') out.push(`${k} (${(v as RDf).nrow}×${(v as RDf).cols.length})`)
    else if (v.t === 'num' || v.t === 'mat') {
      const xs = v.v
      if (xs.length === 1) out.push(`${k} = ${short(xs[0])}`)
      else if (xs.length <= 3) out.push(`${k} ${xs.map(short).join('/')}`)
      else out.push(`${k} [${xs.length}]`)
    }
  }
  return out
}

/* ----------------------------------------------------------------- sp5_session.R */
export function buildSp5Script(chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string; line?: string; blueNote?: string; partial?: boolean }): string {
  const header = [
    '# =============================================================================',
    '# sp5_session.R ・ 《信賴區間》第五章《捷徑》：本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    ...(meta.line ? [`# 本局路線：${meta.line}`] : []),
    '# 用法：Rscript sp5_session.R（圖存成 sp5_session_01.png 起），或在 RStudio 中按 Source with Echo 逐段看輸出',
    '# 資料：全部是合成規則資料（紅隼驗證表 600 列、港區 GV-7 持有者 119 人、藍廳與主賭廳手牌），各段自帶本局實際數值',
    '# 變數對照（白話名／統計學名）：',
    '#   tab_gv7  ＝ 標籤與 GV-7 的交叉表          fit_gv7 ＝ 只用 GV-7 筆數的迴歸（r.squared 是判定係數）',
    '#   ppv_reg  ＝ 被點名的人裡真的是我們的人   exp_wins ＝ 照規矩發牌該贏的手數（每一手的機率加總）',
    '#   swing    ＝ 該贏手數的粗估標準差         post_two ＝ 算完之後說法一的機率（貝氏因子，桌上兩張卡）',
    '#   post_one ＝ 只留一張卡時說法一的機率（敏感度）   half／as_is／double ＝ 判斷值的分量看輕一半、照紀錄、看重一倍時，算完之後的機率',
    '# 藍廳的說明：每一手照規矩發牌贏的機率，都是看過前面的牌、選好邊之後才知道的，所以 swing 只是粗估尺度；',
    '#   這份腳本不宣稱整局的精確尾機率（那需要一套可重播的選邊策略，在公平發牌下重跑）。',
    '#   差距再大也只寫「值得調錄影」；貼近該贏的手數寫「這份紀錄看不出異常」，不等於牌沒有問題。',
    '# 芬克審查的說明：每張卡的 p_h1、p_h2 與芬克原本覺得的三成都是審查假設；兩張卡相乘也是假設。',
    ...(meta.blueNote ? [`# 藍廳手牌來源：${meta.blueNote}`] : []),
    ...(meta.partial ? ['# 注意：這次是從中途存檔接續，接續前的段落取自存檔，順序照當時完成的先後。'] : []),
    '#   kroll_scores ＝ 克羅爾補登 0 到 3 筆 GV-7 時複製品打的分數',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp5_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    valR(),
  ].join('\n')
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n')
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp5_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
