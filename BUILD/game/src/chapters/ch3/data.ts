// CH3 潮線・SP3《潮線賭桌》資料層：sp3_truth.json 型別、固定牌盒、R 初始環境、環境條摘要、sp3_session.R 匯出。
import type { RDf, RVal } from '../../rlab/rmini'
import { MODE_LABEL } from '../../rlab/tasks'
import type { LogChunk, RMode } from '../../rlab/tasks'
import type { BlueRound, Card, MainHand } from './core'

export interface AuditRow {
  table: string
  rounds: number
  exp_wins: number
  obs_wins: number
}
export interface Sp3Truth {
  meta: { version: string; seed_main: number; seed_blue: number }
  decks: { main: [number, string][]; blue: [number, string][] }
  main_ref: { final: number; reached_hand: number | null; hand_clock: string[] }
  blue_ref: { net: number; susp: number; flag: number; wins: number; lr: number; exp_wins: number; tail: number; tail8: number; pb12: number[] }
  r_tasks: {
    r4: { chisq_p: number; main_n: number }
    r5: { rows: AuditRow[]; intercept: number; slope: number; residuals: number[]; rstandard: number[]; z_res: number[]; outlier_idx: number; r2: number }
    r6: { total_lr: number }
  }
}

let SP3: Sp3Truth | null = null
export const setSp3Truth = (t: Sp3Truth | null) => {
  SP3 = t
}
export const hasSp3 = () => !!SP3
export function sp3(): Sp3Truth {
  if (!SP3) throw new Error('sp3_truth.json 尚未載入')
  return SP3
}
export const mainDeck = (): Card[] => sp3().decks.main.map(([r, s]) => ({ r, s }))
export const blueDeck = (): Card[] => sp3().decks.blue.map(([r, s]) => ({ r, s }))

// ----------------------------------------------------------------- R 初始環境
const numCol = (v: number[]): RVal => ({ t: 'num', v })
const intCol = (v: number[]): RVal => ({ t: 'num', v, int: true })
const chrCol = (v: string[]): RVal => ({ t: 'chr', v })
function df(cols: [string, RVal][], n: number): RDf {
  return { t: 'df', cols, nrow: n, rows: Array.from({ length: n }, (_, i) => i + 1) }
}

/** 本章一開始就在環境裡的資料：子午線號近五晚 12 場牌局總帳（R5 用；與 stats_r/table_audit.csv 逐值一致） */
export function ch3Env(t: Sp3Truth = sp3()): Map<string, RVal> {
  const env = new Map<string, RVal>()
  const rows = t.r_tasks.r5.rows
  env.set(
    'table_audit',
    df(
      [
        ['table', chrCol(rows.map((r) => r.table))],
        ['rounds', intCol(rows.map((r) => r.rounds))],
        ['exp_wins', numCol(rows.map((r) => r.exp_wins))],
        ['obs_wins', intCol(rows.map((r) => r.obs_wins))],
      ],
      rows.length,
    ),
  )
  env.set('ranks', intCol([1, 2, 3, 4, 5, 6, 7, 8, 9]))
  return env
}

/** 最新算出的變數優先（環境條最多 5 項） */
const ENV_ORDER = ['total_lr', 'cum_lr', 'outlier_idx', 'fit', 'p_pb', 'ct_main', 'bt8', 'p_bar8', 'f_tie', 'ev_tie', 'f_up11', 'ev_up', 'p_up', 'blue12', 'blue8', 'main21', 'rem_h11', 'rem_h3', 'table_audit']
export function describeCh3(env: Map<string, RVal>): string[] {
  const out: string[] = []
  const short = (v: number) => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) < 0.01 ? v.toFixed(5) : v.toFixed(3))
  for (const k of ENV_ORDER) {
    const v = env.get(k)
    if (!v || out.length >= 5) continue
    if (v.t === 'df') out.push(`${k} (${v.nrow}×${v.cols.length})`)
    else if (v.t === 'list') out.push(v.cls === 'lm' ? `${k} <lm>` : v.cls === 'htest' ? `${k} <檢定>` : `${k} <list>`)
    else if (v.t === 'num') {
      if (v.v.length === 1) out.push(`${k} = ${short(v.v[0])}`)
      else if (v.v.length <= 3) out.push(`${k} ${v.v.map(short).join('/')}`)
      else out.push(`${k} [${v.v.length}]`)
    }
  }
  return out
}

// ----------------------------------------------------------------- 本局資料的 R 原始碼（任務 setup 靜默載入，並寫進 sp3_session.R）
/** JS 最短往返小數：R 讀回同一個 double */
export const rNum = (x: number) => String(x)
export const rVec = (xs: number[]) => `c(${xs.map(rNum).join(', ')})`
const rStr = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
function wrapVec(items: string[], per: number, indent: string): string {
  const rows: string[] = []
  for (let i = 0; i < items.length; i += per) rows.push(indent + items.slice(i, i + per).join(', '))
  return rows.join(',\n')
}
/** 藍廳回合資料框：p_call 以分數寫（剩餘張數比），q_noor 為努兒模型精確勝率 */
export function blueDfR(name: string, rs: BlueRound[], withQ: boolean): string {
  return [
    `${name} <- data.frame(`,
    `  round  = 1:${rs.length},`,
    `  call   = c(${rs.map((r) => rStr(r.call === 'UP' ? '漲' : '退')).join(', ')}),`,
    `  p_call = c(${rs.map((r) => `${r.w}/${r.n}`).join(', ')}),`,
    ...(withQ ? [`  q_noor = c(\n${wrapVec(rs.map((r) => rNum(r.q)), 4, '    ')}\n  ),`] : []),
    `  win    = c(${rs.map((r) => (r.win ? 1 : 0)).join(', ')})`,
    ')',
  ].join('\n')
}
export function mainDfR(hs: MainHand[]): string {
  return [
    'main21 <- data.frame(',
    `  hand  = 1:${hs.length},`,
    `  p_win = c(\n${wrapVec(hs.map((h) => rNum(h.pWin)), 5, '    ')}\n  ),`,
    `  win   = c(${hs.map((h) => (h.win ? 1 : 0)).join(', ')})`,
    ')',
  ].join('\n')
}

export function tableAuditR(t: Sp3Truth = sp3()): string {
  const rows = t.r_tasks.r5.rows
  return [
    '# 子午線號近五晚 12 場牌局：公平發牌下的預期勝場，與實際勝場（第 12 筆＝今晚努兒的藍廳）',
    'table_audit <- data.frame(',
    `  table    = c(\n${wrapVec(rows.map((r) => rStr(r.table)), 4, '    ')}\n  ),`,
    `  rounds   = c(${rows.map((r) => r.rounds).join(', ')}),`,
    `  exp_wins = c(${rows.map((r) => r.exp_wins.toFixed(2)).join(', ')}),`,
    `  obs_wins = c(${rows.map((r) => r.obs_wins).join(', ')})`,
    ')',
    'ranks <- 1:9',
  ].join('\n')
}

export function buildSp3Script(chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string; line?: string }): string {
  const header = [
    '# =============================================================================',
    '# sp3_session.R ・ 《信賴區間》第三章《潮線》・潮線賭桌：本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    ...(meta.line ? [`# 本局路線：${meta.line}`] : []),
    '# 用法：Rscript sp3_session.R（圖存成 sp3_session_01.png …），或在 RStudio 中按 Source with Echo 逐段看輸出',
    '# 資料：主賭廳與藍廳都是固定牌盒（種子 22773、116281）；本局每一手與每一回合的實際紀錄內嵌於各段',
    '# 變數對照（白話名／統計學名）：',
    '#   rem_   ＝ 牌盒裡還剩的 1–9 張數        p_up ／ p_down ／ p_tie ＝ 下一張漲／退／平潮的機率',
    '#   ev_    ＝ 每押 1 的平均輸贏（期望值）  f_   ＝ 凱利比例（長期成長最快的下注比例）',
    '#   p_call ＝ 公平發牌時喊的那一邊會贏的機率   q_noor ＝ 努兒偷看頂兩張時那一邊會贏的機率',
    '#   lr     ＝ 兩種解釋的證據倍數（概似比）',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp3_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    tableAuditR(),
  ].join('\n')
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n')
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp3_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
