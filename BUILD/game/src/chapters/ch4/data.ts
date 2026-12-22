// CH4 兩位阿爾托博士・資料層：sp4_truth.json 型別、R 初始環境、環境條摘要、sp4_session.R 匯出。
import type { RDf, RVal } from '../../rlab/rmini'
import { MODE_LABEL } from '../../rlab/tasks'
import type { LogChunk, RMode } from '../../rlab/tasks'

export interface Forecast {
  arr: number
  sd_arr: number
  lib: number
  sd_lib: number
  lo90: number
  hi90: number
  p2205: number
  gang: number
  gang_lo90: number
  gang_hi90: number
  p_gang_2158: number
}
export interface Segment {
  seg: string
  zh: string
  from: string
  to: string
  m_dry: number
  s_dry: number
  rho_B: number
  z: number
  dry_med: number
  dry_lo: number
  dry_hi: number
  rain_med: number
  rain_sd: number
  rain_lo: number
  rain_hi: number
  fixed: number
  z_dry: number
  z_rain: number
}
export interface CondOpt {
  seed: number
  dots: [number, number, number][]
  on_time: number
  clean: number
  mean_damage: number
  damage_dist: number[]
}
export interface Sp4Truth {
  meta: { version: string; seed: number; M_rain: number; S_rain: number }
  kestrel: {
    auc: number
    cm05: { TP: number; FN: number; FP: number; TN: number; sens: number }
    cm08: { TP: number; FN: number; FP: number; TN: number; sens: number }
    calibration: { bin: number; lo: number; hi: number; n: number; pos: number; mean_score: number | null; obs_rate: number | null }[]
    brier: number
    cliff: { rank_hi: number; score_hi: number; rank_lo: number; score_lo: number; gap: number }
    cases: Record<string, number | string>[]
    roc_key: { thr: number; fpr: number; tpr: number }[]
    cv_auc_fixed: number
  }
  kestrel_roc: [number, number, number][]
  /** row, gv7_n, trips_12m, oneway_ratio, pay_corp, lead_days, refund_rate, loyalty, label, kestrel_score, rank */
  kestrel_rows: number[][]
  capture_scan: Record<string, { n: number; mid_cnt: number; max_gap: number; gap_at: number; min_score: number; max_score: number; hist: number[] }>
  train: {
    forecasts: Record<string, Forecast>
    diag: { deltas: number[]; resid: number[]; mean_delta3: number }
    stations: { station: string; sched: string; late: number; delta: number | null; resid: number | null }[]
  }
  r1: { p_upper: number; n_need: number; try_002: number; try_005: number; try_010: number; n_need_which: number }
  r1_curve: { n: number; upper: number }[]
  r2: { d_bar: number; lib_mean: number; sd_lib: number; p_2205: number; sched_mean: number; sched_sd: number; p_2205_sched: number; sd_lib_no_n: number; sd_lib_no_taxi: number
    /** 第二輪 R2（21:00 之後幾分鐘） */
    back_mean: number; arrive: number; gang: number; lib: number; sd_all: number; p_before: number; earliest: number; old_p_before: number; old_earliest: number }
  r3: { pos: number; neg: number; tp_05: number; fn_05: number; fn_08: number; diff_fn: number; max_fp: number; ppv_claim: number; ppv_worst: number; breakeven_fpr: number }
  r3_curve: { fpr: number; cost05: number; cost08: number }[]
  insurance: { N: number; pi: number; sens05: number; sens08: number; c_fn: number; c_fp: number; n_neg: number; alpha: number; claim: number }
  ship: { tables: Record<string, Record<string, unknown>> }
  dropout: { prior: number[]; lik: Record<string, number[]>; telemetry: number[][]; posteriors: Record<string, number[]> }
  harbor: {
    nodes: Record<string, string>
    segments: Segment[]
    r5: { p_dry: number; p_rain: number; p_rain_lower: number; z_e1a_dry: number; z_e1a_rain: number; z_e2a_dry: number; z_e2a_rain: number; p_two_above: number }
    bridge: Record<string, { dep: number; p_open: number; e_wait: number; p_scrape: number }>
    race: Record<string, number>
    residuals: { path: string[]; resid: number[]; p_sign4: number }
    conditional: Record<string, Record<string, CondOpt>>
    mc_reference: { on_time: number; clean: number; mean_damage: number; damage_dist: number[] }
  }
}

let SP4: Sp4Truth | null = null
export const setSp4Truth = (t: Sp4Truth | null) => {
  SP4 = t
}
export const hasSp4 = () => !!SP4
export function sp4(): Sp4Truth {
  if (!SP4) throw new Error('sp4_truth.json 尚未載入')
  return SP4
}
const P = (t: Sp4Truth, key: string, sub: string) => (t.ship.tables[key] as Record<string, { total?: number } | number>)[sub]
/** 船上路線三分鐘內被發現機率（合起來算） */
export function shipRisk(key: string, sub: string): number {
  const v = P(sp4(), key, sub)
  return typeof v === 'number' ? v : (v?.total ?? NaN)
}
export function shipRiskParts(key: string, sub: string): Record<string, number> {
  const v = P(sp4(), key, sub)
  return typeof v === 'number' ? {} : (v as unknown as Record<string, number>)
}

// ----------------------------------------------------------------- R 初始環境（本章每一題的 setup 都自帶資料，開場只放保險情境常數）
const numCol = (v: number[]): RVal => ({ t: 'num', v })
export function ch4Env(): Map<string, RVal> {
  const env = new Map<string, RVal>()
  env.set('n_neg', numCol([300]))
  env.set('alpha', numCol([0.05]))
  env.set('claim', numCol([0.002]))
  return env
}
const ENV_ORDER = ['max_gap', 'mid_cnt', 'scores', 'kestrel_cap', 'p_rain', 'p_dry', 'post', 'raw_post', 'tel', 'ppv_worst', 'max_fp', 'diff_fn', 'p_2205', 'sd_lib', 'd_bar', 'delta', 'n_need', 'p_upper', 'n_neg', 'claim']
export function describeCh4(env: Map<string, RVal>): string[] {
  const out: string[] = []
  const short = (v: number) => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) < 0.01 ? v.toFixed(5) : v.toFixed(3))
  for (const k of ENV_ORDER) {
    const v = env.get(k)
    if (!v || out.length >= 5) continue
    if (v.t === 'df') out.push(`${k} (${(v as RDf).nrow}×${(v as RDf).cols.length})`)
    else if (v.t === 'num') {
      if (v.v.length === 1) out.push(`${k} = ${short(v.v[0])}`)
      else if (v.v.length <= 3) out.push(`${k} ${v.v.map(short).join('/')}`)
      else out.push(`${k} [${v.v.length}]`)
    }
  }
  return out
}

// ----------------------------------------------------------------- R 原始碼
export const rNum = (x: number) => String(x)
export const rVec = (xs: number[]) => `c(${xs.map(rNum).join(', ')})`
function wrapVec(items: string[], per: number, indent: string): string {
  const rows: string[] = []
  for (let i = 0; i < items.length; i += per) rows.push(indent + items.slice(i, i + per).join(', '))
  return rows.join(',\n')
}
/** 依擷取列數（排名 1..n）建立 kestrel_cap 資料框：分數與真實標籤 */
export function kestrelCapR(n: number, t: Sp4Truth = sp4()): string {
  const rows = [...t.kestrel_rows].sort((a, b) => a[10] - b[10]).slice(0, n)
  return [
    `# 鏡像擷取到的紅隼驗證表：排名 1 到 ${n}（依分數由高到低），kestrel_score＝紅隼分數，label＝1 是情報員`,
    'kestrel_cap <- data.frame(',
    `  rank          = 1:${n},`,
    `  kestrel_score = c(\n${wrapVec(rows.map((r) => rNum(r[9])), 12, '    ')}\n  ),`,
    `  label         = c(\n${wrapVec(rows.map((r) => String(r[8])), 30, '    ')}\n  )`,
    ')',
  ].join('\n')
}
export function capturedScores(n: number, t: Sp4Truth = sp4()): number[] {
  return [...t.kestrel_rows].sort((a, b) => a[10] - b[10]).slice(0, n).map((r) => r[9])
}
export function telR(t: Sp4Truth = sp4()): string {
  const tel = t.dropout.telemetry
  return [
    '# 22:01:00 起每 2 秒一列：sec＝秒、rssi＝訊號強度 dBm、noise＝雜訊底 dBm、audio＝有沒有聲音、batt＝耳機電池伏特、wifi_loss＝米洛 Wi-Fi 掉包',
    'tel <- data.frame(',
    `  sec       = ${rVec(tel.map((r) => r[0]))},`,
    `  rssi      = ${rVec(tel.map((r) => r[1]))},`,
    `  noise     = ${rVec(tel.map((r) => r[2]))},`,
    `  audio     = ${rVec(tel.map((r) => r[3]))},`,
    `  batt      = ${rVec(tel.map((r) => r[4]))},`,
    `  wifi_loss = ${rVec(tel.map((r) => r[5]))}`,
    ')',
  ].join('\n')
}

export function buildSp4Script(chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string; line?: string; rows?: number }): string {
  const capRows = meta.rows ?? 600
  const header = [
    '# =============================================================================',
    '# sp4_session.R ・ 《信賴區間》第四章《兩位阿爾托博士》：本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    ...(meta.line ? [`# 本局路線：${meta.line}`] : []),
    '# 用法：Rscript sp4_session.R（圖存成 sp4_session_01.png …），或在 RStudio 中按 Source with Echo 逐段看輸出',
    `# 資料：全部是合成規則資料（紅隼驗證表 ${capRows} 列、夜車時刻、船上紀錄、港區路段），各段自帶本局實際數值`,
    '# 變數對照：',
    '#   R1  p_upper   ＝ 300 個一般旅客都沒被誤報時，誤報率的 95% 上限',
    '#       n_need    ＝ 要把上限壓到 0.2%，最少要驗幾個一般旅客',
    '#   R2  p_before  ＝ 照今晚這三段，22:05 散會前走進圖書室的機率',
    '#       earliest  ＝ 最早可能幾點到登船口（只有 5% 機會更早，21:00 起算分鐘）',
    '#   R3  diff_fn   ＝ 0.8 門檻一年多放走的人要賠的錢（萬）',
    '#       max_fp    ＝ 最壞的情況下 0.5 錯擋的人少收的保費（萬）',
    '#       ppv_worst ＝ 最壞的情況下，被點名的船東裡真的有問題的比例',
    '#   R4  post      ＝ 看過紀錄之後，艙壁、干擾、電池三種原因各有多可能（加起來是 1）',
    '#   R5  p_dry、p_rain ＝ 晴天／雨天估法下，趕不上 22:30 開合橋的機率',
    '#   R6  mid_cnt   ＝ 紅隼分數落在 0.2 到 0.6 之間的人數',
    '#       max_gap   ＝ 排好的分數相鄰兩個之間最大的落差',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp4_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    '# 開場就在環境裡的保險情境常數',
    'n_neg <- 300',
    'alpha <- 0.05',
    'claim <- 0.002',
  ].join('\n')
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n')
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp4_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
