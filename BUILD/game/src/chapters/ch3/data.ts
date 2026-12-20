// CH3 潮線・SP3《潮線賭桌》資料層：sp3_truth.json 型別、固定牌盒、R 初始環境、環境條摘要、sp3_session.R 匯出。
import type { RVal } from '../../rlab/rmini'
import { MODE_LABEL } from '../../rlab/tasks'
import type { LogChunk, RMode } from '../../rlab/tasks'
import type { BlueRound, Card, MainHand } from './core'
import { fairCount } from './replay'
import { TOOL_PRELUDE_R } from './tool'
import type { HandLog } from './replay'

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
const intCol = (v: number[]): RVal => ({ t: 'num', v, int: true })

/** 換章防呆用的記號：R 環境裡有這個名字＝已經是第三章的環境 */
export const CH3_ENV_MARK = '.tideline'
/** 本章一開始就在環境裡的東西：只有點數 1 到 9。牌局資料都由玩家那一手的 tide／remain 帶進來，沒有預先算好的總帳。 */
export function ch3Env(): Map<string, RVal> {
  const env = new Map<string, RVal>()
  env.set('ranks', intCol([1, 2, 3, 4, 5, 6, 7, 8, 9]))
  env.set(CH3_ENV_MARK, intCol([3]))
  return env
}

const ENV_ORDER = ['tide', 'remain', 'p_up', 'ev_up', 'best11', 'ev11', 'grow11', 'stake11', 'p_down', 'p_tie', 'ev_down', 'total_lr', 'cum_lr', 'outlier_idx', 'fit', 'p_pb', 'ct_main', 'bt8', 'p_bar8', 'f_tie', 'ev_tie', 'blue12', 'blue8', 'main21', 'rem_h11', 'rem_h3']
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

/** 藍廳十二手（玩家自己的紀錄）：只含當時看得到的東西。n_win／n_left＝喊的那一邊當時還有幾張會贏、牌盒還剩幾張。 */
export function blueHandsR(hands: HandLog[]): string {
  const col = (name: string, vals: (string | number)[]) => `  ${name} = c(${vals.join(', ')})`
  const fc = hands.map((h) => fairCount(h))
  return [
    'blue_hands <- data.frame(',
    [
      col('hand', hands.map((h) => h.n)),
      col('tide', hands.map((h) => h.tide)),
      col('call', hands.map((h) => `"${h.call === 'UP' ? 'up' : 'down'}"`)),
      col('n_win', fc.map((c) => c.win)),
      col('n_left', fc.map((c) => c.left)),
      col('card', hands.map((h) => h.card)),
      col('won', hands.map((h) => (h.result === 'W' ? 1 : 0))),
      col('stake', hands.map((h) => h.stake)),
      col('kept', hands.map((h) => (h.kept ? 'TRUE' : 'FALSE'))),
    ].join(',\n'),
    ')',
  ].join('\n')
}

export function buildSp3Script(chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string; line?: string }, blue: HandLog[] = [], blueNote?: string, part3 = ''): string {
  const header = [
    '# =============================================================================',
    '# sp3_session.R ・ 《信賴區間》第三章《潮線》・潮線賭桌：本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    ...(meta.line ? [`# 本局路線：${meta.line}`] : []),
    '# 用法：Rscript sp3_session.R（圖存成 sp3_session_01.png …），或在 RStudio 中按 Source with Echo 逐段看輸出',
    '# 資料：主賭廳與藍廳都是固定牌盒（種子 22773、116281）；妳自己的程式與每次重跑用的 tide／remain 內嵌於各段',
    '# 變數對照：',
    '#   tide   ＝ 現在的潮      remain ＝ 1 到 9 各還剩幾張（牌格上記的）',
    '#   p_up ／ p_down ／ p_tie ＝ 下一張漲／退／平潮的機率      ev_ ＝ 每百元平均淨利（元，照桌上實付）',
    '#   net_up ／ net_down ＝ 押一百、押中了，桌上實付的淨利（以十元為單位捨去）',
    '#   stake11 ／ ev11 ／ grow11 ／ best11 ＝ 第十一手押得下去的幾檔注額、各檔平均淨利、各檔籌碼平均對數成長、成長最快的那一檔',
    '#   f_cont11 ＝ 把賠率當成連續、注額可任意時的凱利比例（只是近似，供對照）',
    '#   blue_hands ＝ 藍廳十二手的紀錄：n_win ／ n_left ＝ 喊的那一邊當時還有幾張會贏 ／ 牌盒還剩幾張；kept ＝ 妳留著的手',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp3_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    '# 桌上的東西：點數 1 到 9，和押一百、押中時桌上實付的淨利（絨布賠率乘一百後以十元為單位捨去）',
    TOOL_PRELUDE_R,
  ].join('\n')
  const tail = blue.length ? `\n\n# ---- 藍廳十二手：先存著，還沒下結論 ----\n${blueNote ? `# ${blueNote}\n` : ''}${blueHandsR(blue)}\nblue_hands` : ''
  const mine = part3 ? `\n\n# ---- 我的程式第三段：每一手換上當時的 tide、remain、bank、stakes、hands_left 重跑 ----\n${part3}` : ''
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n') + mine + tail
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp3_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
