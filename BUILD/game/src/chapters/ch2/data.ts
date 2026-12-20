// CH2 行李員・SP2《樣本與校準》資料層：sp2_truth.json 型別、R 初始環境、環境條摘要、sp2_session.R 匯出。
import type { RDf, RVal } from '../../rlab/rmini'
import { MODE_LABEL } from '../../rlab/tasks'
import type { LogChunk, RMode } from '../../rlab/tasks'

export type ReadType = '說謊' | '緊張' | '直覺'
export const READ_LEVELS: ReadType[] = ['說謊', '緊張', '直覺']

export interface GridScenario {
  n_week: number
  n_ours: number
  sens: number
  fpr: number
  tp: number
  fp: number
  list_len: number
  ppv: number
  enrich: number | null
}
export interface SampleSummary {
  n: number
  df: number
  mean: number
  sd: number
  se: number
  t_crit: number
  ci95_lo: number
  ci95_hi: number
  q05: number
  q50: number
  q95: number
}
export interface OscarRead {
  read_id: number
  year: number
  op: string
  read_type: ReadType
  subject: string
  verified: boolean
  verify_by: string
}
export interface Calib {
  key: 'lying' | 'nervous' | 'gut'
  label: ReadType
  phrase: string
  unit: string
  true_label: string
  false_label: string
  plain: string
  said: number
  said_true: number
  n_true: number
  said_false: number
  n_false: number
  hit_rate: number
  hit_odds: number
  prior_odds: number
  tpr: number
  fpr: number
  lr_pos: number
  se_log: number
  ci95_lo: number
  ci95_hi: number
  p030_point: number
  p030_ci_lo: number
  p030_ci_hi: number
}
export interface Sp2Truth {
  n_week: number
  default_ours: number
  default_sens: number
  default_fpr: number
  z_975: number
  travel_weeks: {
    rows: { week: number; travelers: number; list_size: number }[]
    travelers_summary: SampleSummary
    list_size_summary: SampleSummary
  }
  grid_scenarios: Record<string, GridScenario>
  oscar_log: OscarRead[]
  calibration: Calib[]
}

let SP2: Sp2Truth | null = null
export const setSp2Truth = (t: Sp2Truth | null) => {
  SP2 = t
}
export const hasSp2 = () => !!SP2
export function sp2(): Sp2Truth {
  if (!SP2) throw new Error('sp2_truth.json 尚未載入')
  return SP2
}

/** 期望名單組成（R2／R3 與左欄 3,500 點網格共用同一條公式） */
export function listModel(ours: number, sens: number, fpr: number, nWeek = 3500) {
  const tp = ours * sens
  const fp = (nWeek - ours) * fpr
  const len = tp + fp
  return { tp, fp, len, ppv: len > 0 ? tp / len : 0, enrich: len > 0 && ours > 0 ? tp / len / (ours / nWeek) : null }
}

// ----------------------------------------------------------------- R 初始環境
const numCol = (v: number[]): RVal => ({ t: 'num', v })
/** 1:n 序號欄（R 的 data.frame 會存成 int；str() 顯示 int） */
const intCol = (v: number[]): RVal => ({ t: 'num', v, int: true })
const chrCol = (v: string[]): RVal => ({ t: 'chr', v })
const lglCol = (v: boolean[]): RVal => ({ t: 'lgl', v })
const facCol = (v: string[], levels: string[]): RVal => ({ t: 'chr', v, levels })
function df(cols: [string, RVal][], n: number): RDf {
  return { t: 'df', cols, nrow: n, rows: Array.from({ length: n }, (_, i) => i + 1) }
}

export function ch2Env(t: Sp2Truth = sp2()): Map<string, RVal> {
  const env = new Map<string, RVal>()
  const tw = t.travel_weeks.rows
  env.set(
    'travel_weeks',
    df(
      [
        ['week', intCol(tw.map((r) => r.week))],
        ['travelers', numCol(tw.map((r) => r.travelers))],
        ['list_size', numCol(tw.map((r) => r.list_size))],
      ],
      tw.length,
    ),
  )
  const ol = t.oscar_log
  env.set(
    'oscar_log',
    df(
      [
        ['read_id', intCol(ol.map((r) => r.read_id))],
        ['year', numCol(ol.map((r) => r.year))],
        ['op', chrCol(ol.map((r) => r.op))],
        ['read_type', facCol(ol.map((r) => r.read_type), READ_LEVELS)],
        ['verified', lglCol(ol.map((r) => r.verified))],
      ],
      ol.length,
    ),
  )
  const cp = t.calibration
  env.set(
    'check_page',
    df(
      [
        ['read_type', chrCol(cp.map((c) => c.label))],
        ['said_true', numCol(cp.map((c) => c.said_true))],
        ['n_true', numCol(cp.map((c) => c.n_true))],
        ['said_false', numCol(cp.map((c) => c.said_false))],
        ['n_false', numCol(cp.map((c) => c.n_false))],
      ],
      cp.length,
    ),
  )
  return env
}

/** 最新算出的變數優先（環境條最多 5 項：第四幕一定看得到 R4–R6 的結果） */
// 任務 setup 靜默載入的前置變數（se_log、n_reads、x、n_week、ours）也要列出：主控台不再回顯 setup
const ENV_ORDER = ['post_ci', 'ci_lo', 'ci_hi', 'se_log', 'lr', 'hit_rate', 'n_reads', 'check_page', 'oscar_log', 'ci_list', 'x', 'ppv', 'n_week', 'ours', 'travel_weeks']
/** R 終端頂部環境條（CH2 版） */
export function describeCh2(env: Map<string, RVal>): string[] {
  const out: string[] = []
  const short = (v: number) => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2))
  for (const k of ENV_ORDER) {
    const v = env.get(k)
    if (!v || out.length >= 5) continue
    if (v.t === 'df') {
      if (k === 'check_page' && !env.has('hit_rate')) continue
      if (k === 'oscar_log' && !env.has('n_reads')) continue
      out.push(`${k} (${v.nrow}×${v.cols.length})`)
    } else if (v.t === 'num') {
      if (k === 'ppv') out.push(`ppv ${(v.v[0] * 100).toFixed(1)}%`)
      else if (k === 'ci_list' && v.v.length === 2) out.push(`ci_list [${v.v.map((x) => x.toFixed(2)).join(', ')}]`)
      else if (v.v.length === 1) out.push(`${k} = ${short(v.v[0])}`)
      else if (v.v.length <= 3) out.push(`${k} ${v.v.map(short).join('/')}`)
      else out.push(`${k} [${v.v.length}]`)
    }
  }
  return out
}

// ----------------------------------------------------------------- 匯出 sp2_session.R
const rStr = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
function wrapVec(items: string[], per: number, indent: string): string {
  const rows: string[] = []
  for (let i = 0; i < items.length; i += per) rows.push(indent + items.slice(i, i + per).join(', '))
  return rows.join(',\n')
}

/** 三份資料框的 R 原始碼（與遊戲內直譯器載入的內容逐值一致） */
export function dataFramesR(t: Sp2Truth = sp2()): string {
  const tw = t.travel_weeks.rows
  const ol = t.oscar_log
  const cp = t.calibration
  const lv = `c(${READ_LEVELS.map(rStr).join(', ')})`
  return [
    '# 過去 12 週：本市港口入境商務客人數，與紅隼每週交出的名單長度',
    'travel_weeks <- data.frame(',
    `  week      = 1:${tw.length},`,
    `  travelers = c(${tw.map((r) => r.travelers).join(', ')}),`,
    `  list_size = c(${tw.map((r) => r.list_size).join(', ')})`,
    ')',
    '',
    '# 提奧多的藍色筆記本第 1–2 頁：奧斯卡四年 40 次判讀，事後有沒有被證實',
    'oscar_log <- data.frame(',
    `  read_id   = 1:${ol.length},`,
    `  year      = c(${ol.map((r) => r.year).join(', ')}),`,
    `  op        = c(\n${wrapVec(ol.map((r) => rStr(r.op)), 10, '    ')}\n  ),`,
    `  read_type = factor(c(\n${wrapVec(ol.map((r) => rStr(r.read_type)), 10, '    ')}\n  ), levels = ${lv}),`,
    `  verified  = c(\n${wrapVec(ol.map((r) => (r.verified ? 'TRUE' : 'FALSE')), 10, '    ')}\n  )`,
    ')',
    '',
    '# 藍色筆記本第 3 頁：核對頁（事後查證的完整 2×2 帳）',
    'check_page <- data.frame(',
    `  read_type  = c(${cp.map((c) => rStr(c.label)).join(', ')}),`,
    `  said_true  = c(${cp.map((c) => c.said_true).join(', ')}),`,
    `  n_true     = c(${cp.map((c) => c.n_true).join(', ')}),`,
    `  said_false = c(${cp.map((c) => c.said_false).join(', ')}),`,
    `  n_false    = c(${cp.map((c) => c.n_false).join(', ')})`,
    ')',
  ].join('\n')
}

export function buildSp2Script(chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string; line?: string }): string {
  const header = [
    '# =============================================================================',
    '# sp2_session.R — 《信賴區間》第二章《紅隼名單》・樣本與校準：本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    ...(meta.line ? [`# 本局路線：${meta.line}`] : []),
    '# 用法：Rscript sp2_session.R（圖存成 sp2_session_01.png …），或在 RStudio 中按 Source with Echo 逐段看輸出',
    '# 資料：固定種子 20261120 的合成資料；所有數值與遊戲內 Python + R 驗證表一致',
    '# 變數對照（白話名／統計學名）：',
    '#   sens  ＝ 我們的人被抓到的比例（敏感度 sensitivity）  fpr ＝ 無辜者被誤標的比例（誤報率）',
    '#   ppv   ＝ 名單上真的是我們的人的佔比（陽性預測值）    ci_ ＝ 95% 信賴區間',
    '#   hit_  ＝ 筆記本上「說了之後被證實」的比例與勝算      lr  ＝ 判讀的真實倍率（概似比 LR）',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp2_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    dataFramesR(),
  ].join('\n')
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n')
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp2_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
