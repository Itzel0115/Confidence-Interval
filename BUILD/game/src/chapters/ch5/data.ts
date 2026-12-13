/* CH5 捷徑・資料層：sp5_truth.json 型別與載入、R 資料物件原始碼、初始環境、環境條摘要、sp5_session.R 匯出。
   所有數值皆來自 BUILD/stats_py/sp5_model.py（verify_sp5.R 以純 Base R 交叉比對，誤差小於 1e-12）。 */
import { Interp } from '../../rlab/rmini'
import type { RDf, RVal } from '../../rlab/rmini'
import { MODE_LABEL } from '../../rlab/tasks'
import type { LogChunk, RMode } from '../../rlab/tasks'
import type { ScriptFile } from '../../data/types'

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
  excerpt: number[]
  /** row, gv7_n, trips_12m, oneway_ratio, pay_corp, lead_days, refund_rate, loyalty, label, kestrel_score, rank, label_src */
  rows: Row[]
}

let SP5: Sp5Truth | null = null
let SCRIPT: ScriptFile | null = null
export const hasSp5 = () => !!SP5 && !!SCRIPT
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
/** 掛載時載入本章兩份資料（已載入則直接回傳 true） */
export async function loadSp5(): Promise<boolean> {
  if (hasSp5()) return true
  try {
    const [t, s] = await Promise.all([getJson<Sp5Truth>('data/sp5_truth.json'), getJson<ScriptFile>('data/ch5_script.json')])
    setSp5Data(t, s)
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

/** 與 BUILD/stats_py/sp5_model.py 同一組精確分數（SP3 參考局） */
export const BLUE_P_R = ['16/35', '4/17', '5/11', '8/31', '1/3', '7/29', '11/27', '4/13', '3/8', '7/23', '4/11', '3/10']
export const BLUE_Q_R = ['424/595', '208/583', '247/400', '212/465', '205/319', '31/82', '77/117', '236/525', '57/92', '371/836', '19/45', '99/190']
export const MAIN_P_R = ['4/5', '10/17', '8/31', '11/15', '19/29', '15/28', '8/27', '7/13', '16/25', '17/24', '10/23', '2/11', '1/3', '1/5', '2/19', '13/18', '2/17', '13/16', '4/5', '2/7', '2/3']

/* ----------------------------------------------------------------- R 原始碼產生 */
export const rNum = (x: number) => String(x)
const q = (s: string) => `"${s}"`
function wrap(items: string[], per: number, indent: string): string {
  const out: string[] = []
  for (let i = 0; i < items.length; i += per) out.push(indent + items.slice(i, i + per).join(', '))
  return out.join(',\n')
}
const col = (name: string, items: string[], per: number, last = false) => `  ${name} = c(\n${wrap(items, per, '    ')}\n  )${last ? '' : ','}`

/** 600 列驗證表（十一欄）：本章開場即在環境裡 */
export function valR(t: Sp5Truth = sp5()): string {
  const r = t.rows
  return [
    '# 紅隼驗證表 600 列：label 1＝薩賓娜標成情報人員；label_src＝標籤來源（C 公開確認、P 專屬來源；負例空白）',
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
    '# 本局帳單上港區過去兩年用過 GV-7 的 119 人：ours＝我們的外勤、civil＝海關、外交部、農業部的公務員',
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
export function blueR(): string {
  const pb = (name: string, src: string, n: number) => {
    const lines = [`${name} <- 1`]
    for (let i = 1; i <= n; i++) lines.push(`${name} <- c(${name} * (1 - ${src}[${i}]), 0) + c(0, ${name} * ${src}[${i}])`)
    return lines.join('\n')
  }
  return [
    '# 藍廳十二手「想輸」的喊注：p_fair＝公平發牌下他喊的那邊成立的機率；q_noor＝照努兒手法（看牌頂兩張、挑一張給他）時他贏的機率；won＝1 是贏',
    'blue_hands <- data.frame(',
    '  hand = 1:12,',
    `  p_fair = c(${BLUE_P_R.join(', ')}),`,
    `  q_noor = c(${BLUE_Q_R.join(', ')}),`,
    '  won = c(1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1)',
    ')',
    '# 主賭廳對照組：同一套追蹤器建議的 21 注',
    'main_hands <- data.frame(',
    '  hand = 1:21,',
    `  p_fair = c(${MAIN_P_R.join(', ')}),`,
    '  won = c(1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1)',
    ')',
    '# 逐手累加（Poisson-binomial 動態規劃）：pb_blue[m + 1]＝十二手裡剛好贏 m 手的機率',
    pb('pb_blue', 'blue_hands$p_fair', 12),
    pb('pb_main', 'main_hands$p_fair', 21),
  ].join('\n')
}
export function finkR(withEv4: boolean, t: Sp5Truth = sp5()): string {
  const cards = t.fink.cards.slice(0, withEv4 ? 4 : 3)
  return [
    '# 芬克的假說天平：H1＝林德已被對面吸收（事前三成）；H2＝羅許只是要一個真外勤當晚宴的活招牌',
    '# p_h1＝H1 成立時看到這張卡的機率；p_h2＝H2 成立時看到這張卡的機率',
    'ev_fink <- data.frame(',
    `  id = c(${cards.map((c) => q(c.id)).join(', ')}),`,
    `  p_h1 = c(${cards.map((c) => rNum(c.p_h1)).join(', ')}),`,
    `  p_h2 = c(${cards.map((c) => rNum(c.p_h2)).join(', ')})`,
    ')',
  ].join('\n')
}
export function mimicR(t: Sp5Truth = sp5()): string {
  const c = t.mimic.coef
  const order = ['intercept', 'gv7_1', 'gv7_2', 'gv7_3p', 'trips_12m', 'oneway_ratio', 'pay_corp', 'lead_days', 'refund_rate', 'loyalty']
  return [
    '# 仿製品：對 584 列中段分數的對數勝算做最小平方法（GV-7 一筆、兩筆、三筆以上各自一個加分）',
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
const ENV_ORDER = ['kroll_scores', 'post_no1', 'post_all', 'lr_noor', 'tail_exact', 'ppv_reg', 'tab_reg', 'r2_gv7', 'mean_gv7', 'tab_gv7', 'val_mid', 'val']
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
export function buildSp5Script(chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string; line?: string }): string {
  const header = [
    '# =============================================================================',
    '# sp5_session.R ・ 《信賴區間》第五章《捷徑》：本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    ...(meta.line ? [`# 本局路線：${meta.line}`] : []),
    '# 用法：Rscript sp5_session.R（圖存成 sp5_session_01.png 起），或在 RStudio 中按 Source with Echo 逐段看輸出',
    '# 資料：全部是合成規則資料（紅隼驗證表 600 列、港區 GV-7 持有者 119 人、藍廳與主賭廳手牌），各段自帶本局實際數值',
    '# 變數對照（白話名／統計學名）：',
    '#   tab_gv7  ＝ 標籤與 GV-7 的交叉表          r2_gv7  ＝ 單一欄位迴歸的判定係數',
    '#   ppv_reg  ＝ 被點名的人裡真的是我們的人   tail_exact ＝ Poisson-binomial 精確尾機率',
    '#   lr_noor  ＝ 努兒模型對公平的概似比       post_all ＝ 假說一的事後機率（貝氏因子）',
    '#   kroll_scores ＝ 克羅爾補登 0 到 3 筆 GV-7 的仿製分數',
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
