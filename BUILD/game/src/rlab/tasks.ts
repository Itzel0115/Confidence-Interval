// CH1 三段漸進式 R 實作（BUILD_SPEC v2.3 §4＋§8＋§9）：任務規格、前言卡、值導向回饋、與匯出用 sp1_session.R 產生器。
// 所有數值的「正確答案」都取自 sp1_truth.json（Python Fraction 精確解＋R 交叉驗證）。
// v2.3：去術語牆——變數改用一看就懂的 prob／score／clue_*／risk（統計學名退居註解）；
//       積木模式只顯示「當前那一格」的 2–3 個帶中文白話副標的選項；出站只親手寫 1 次與 R2 同款的向量 R。
import type { Cand, Ev, Truth } from '../data/types'
import { Interp, approxEq, dataFrame, numValue, roundR4 } from './rmini'
import type { RVal } from './rmini'
import { needText } from '../logic/tram'
import type { TramQuery } from '../logic/tram'

export type RMode = 'blocks' | 'cloze' | 'free'
export const MODE_LABEL: Record<RMode, string> = { blocks: '積木', cloze: '挖空', free: '自由' }
export const MODE_SUB: Record<RMode, string> = { blocks: '點選', cloze: '打字', free: '手寫' }

export interface RChip { v: string; zh: string }
/** unit＝這一格所有選項共用的單位（積木選單標一次，不逐項加註）；ordered＝選項照寫的順序排（數值由小到大），不打亂 */
export interface RBlank { id: string; answer: string; chips: RChip[]; unit?: string; ordered?: boolean }
/** fields＝資料欄位與單位（收進「查閱資料」時仍然列出來） */
export interface RBrief { title: string; lines: string[]; note?: string; fields?: [string, string][] }
/** 固定顯示在程式下方的「最新結果」摘要（由題目從這次執行的環境整理；沒有的題目顯示最後幾行輸出） */
export interface RResultCard { title: string; cells: { label: string; value: string }[]; note?: string }
export interface RTask {
  id: string
  goal: string
  logTitle: string
  /** 編輯區顯示的檔名（預設 task.R） */
  file?: string
  /** 艾達的資料簡報（1–2 行白話；分數來源收進 note） */
  brief?: RBrief
  setup?: string
  warn?: string
  /** ⟦id⟧ 為空格（挖空／自由模式） */
  template: string
  /** 積木模式專用範本（可預填部分空格，只考核心概念格）；未出現的空格視為已填入正解 */
  blocksTemplate?: string
  blanks: RBlank[]
  concept?: string
  syntax?: string
  /** 永遠一鍵執行 */
  oneClick?: boolean
  /** 只在這些難度下一鍵執行（其餘難度出現空格） */
  oneClickIn?: RMode[]
  /** 自由模式的起始內容：乾淨目標註解＋可用變數（不含答案） */
  freeStart?: string
  runLabel?: string
  /** 玩家自己的工具：送出的程式之後會換輸入重跑。再次打開時從上一版接著改（initCode＝上一版全文；積木／挖空會試著反推回各格）。 */
  initCode?: string
  /** 這一題不是考題：不提供「填入解答」，通過條件只看程式跑不跑得動、有沒有留下該有的變數 */
  tool?: boolean
  /** 查詢型的題目：跑成功之後可以改條件再跑；每次成功的執行都立刻出圖（after），按「繼續」才往下走 */
  rerunnable?: boolean
  /** 通過後那顆按鈕上的字（預設「繼續」） */
  continueLabel?: string
  /** 這次執行成功後，整理成固定顯示的結果卡 */
  resultCard?: (it: Interp, code: string) => RResultCard | null
  /** 受控環境：有給的話，這一題只在「這些變數」組成的全新環境裡執行與檢查，不沿用先前任務或上一次執行留下的任何變數 */
  freshVars?: [string, RVal][]
  /** 進入這一題時先從環境拿掉的名字（上一次執行留下的輸出），試跑裡也看不到舊值 */
  clearVars?: string[]
  /** code＝這次送出的那一段（查詢型的題目要看程式實際怎麼比；固定答案題用不到） */
  check: (it: Interp, code?: string) => true | string
  /** 解出後自動執行的收尾（繪圖、狀態銜接），一併寫入 sp1_session.R。查詢型的題目可以給函式：照這次查詢的條件產生 */
  after?: string | ((it: Interp, code: string) => string)
  /** （CH2 起）每次判題後回呼：讓章節偵測特定誤區（例如放反敏感度與誤報率）並觸發演出 */
  probe?: (it: Interp, verdict: true | string) => void
  /** （CH2 起）R 執行錯誤時的專屬偵探回饋；回傳 null 則用預設訊息 */
  explainError?: (err: string, code: string) => string | null
  /** 挖空／自由模式以近似小數通過時的提示（預設通用句；CH1 出站倍率用分數提示、CH2 用 qt／qnorm 提示） */
  approxNote?: string
  /** 不寫進匯出腳本：這一題的輸入是局內推演，結算時由章節另外重建完整輸入再一起寫（CH2 3.1） */
  noLog?: boolean
}

/** CH1 倍率皆為分數：近似小數通過時提醒改用分數 */
export const CH1_APPROX_NOTE = '# 近似小數也算對！不過用分數（例如 10/3）更精準——已改用精確分數重算，讓之後每一步都精確：'
export const BLANK_RE = /⟦(\w+)⟧/g
export const PAL = 'c("#B87333", "#3E6B53", "#6B2F2C")'
const CAND_ORDER: Cand[] = ['A', 'B', 'C']
const ZH: Record<Cand, string> = { A: '帽子', B: '綠圍巾', C: '灰風衣' }
export const CAND_NAMES_R = 'c("帽子", "綠圍巾", "灰風衣")'
const START_R = 'c("帽子" = 1, "綠圍巾" = 1, "灰風衣" = 3) / 5'

export const EV_NATURAL: Record<Ev, string> = {
  E1: '看口袋',
  E2: '查閘口監視器',
  E3: '叫奧斯卡看鞋',
  E4: '叫奧斯卡丟籌碼',
}
/** 線索倍率在 R 裡的白話變數名（統計稱概似比 LR）。 */
export const CLUE_VAR: Record<Ev, string> = { E1: 'clue_pocket', E2: 'clue_gate', E3: 'clue_shoes', E4: 'clue_chip' }

/** 這一題這次執行的收尾程式（after 可能跟著查詢的條件變） */
export const afterCode = (t: RTask, it: Interp, code: string): string => (typeof t.after === 'function' ? t.after(it, code) : t.after ?? '')

export const isOneClick = (t: RTask, mode: RMode) => !!t.oneClick || !!t.oneClickIn?.includes(mode)

const fracR = (s: string) => (s.endsWith('/1') ? s.slice(0, -2) : s)
/** ×2.25 (9/4)：小數＋分數並列 */
export const lrText = (frac: string) => {
  const f = fracR(frac)
  const [a, b] = f.split('/').map(Number)
  const v = b ? a / b : a
  return b ? `×${v.toFixed(2)} (${f})` : `×${v}`
}
const truthVec = (truth: Truth, ev: Ev) => truth.r_lab.evidence_vector[ev]
/** 具名倍率向量：c("帽子" = 1/6, "綠圍巾" = 9/4, "灰風衣" = 9/4) */
const vecR = (truth: Truth, key: string) =>
  `c(${truth.r_lab.vectors_exact[key].map((v, i) => `"${ZH[CAND_ORDER[i]]}" = ${fracR(v)}`).join(', ')})`

export function fillTemplate(tpl: string, values: Record<string, string>): string {
  return tpl.replace(BLANK_RE, (_, id: string) => values[id] || '___')
}
export const answers = (t: RTask) => Object.fromEntries(t.blanks.map((b) => [b.id, b.answer]))
export function solution(t: RTask): string {
  return fillTemplate(t.template, answers(t))
}
export const blankIds = (tpl: string) => [...tpl.matchAll(BLANK_RE)].map((m) => m[1])
/** 某難度下實際使用的範本 */
export const templateFor = (t: RTask, mode: RMode) => (mode === 'blocks' && t.blocksTemplate ? t.blocksTemplate : t.template)

/** 自由模式文字 → 嘗試反推回挖空格內容（切回挖空／積木時同步草稿）。 */
export function parseFree(t: RTask, text: string): Record<string, string> | null {
  const norm = (s: string) => s.replace(/[ \t]+/g, ' ').trim()
  const parts = t.template.split(BLANK_RE)
  let re = ''
  const ids: string[] = []
  parts.forEach((p, i) => {
    if (i % 2 === 0) re += norm(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*').replace(/\n/g, '\\s*')
    else {
      ids.push(p)
      re += '\\s*(.+?)\\s*'
    }
  })
  const m = new RegExp(`^${re}$`, 's').exec(norm(text))
  if (!m) return null
  const out: Record<string, string> = {}
  ids.forEach((id, i) => {
    const v = m[i + 1].trim()
    if (v !== '___') out[id] = v
  })
  return out
}

function get(it: Interp, name: string): number[] | null {
  return numValue(it.env.get(name))
}
function probs(truth: Truth, key: string, table: 'posteriors' | 'posteriors_independent_ref' = 'posteriors'): number[] {
  const p = truth.platform[table][key]
  return p ? CAND_ORDER.map((c) => p[c] ?? 0) : []
}
const pctTxt = (v: number) => `${(v * 100).toFixed(1)}%`
const norm = (v: number[]) => {
  const s = v.reduce((a, b) => a + b, 0)
  return v.map((x) => x / s)
}
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)

// ----------------------------------------------------------------- 初始環境
export function initialEnv(truth: Truth): Map<string, RVal> {
  const env = new Map<string, RVal>()
  env.set('tram_log', dataFrame([['day', truth.tram_log.day], ['delay_min', truth.tram_log.delay_min]]))
  return env
}

// ----------------------------------------------------------------- R 實作 1：照自己的門檻查 90 天紀錄（可改門檻重跑）
// 第二輪：不再是「誤點幾天、準點率多少」的固定題。門檻由玩家從現場的事實自己換算（秒 → 分鐘），
// 這一題只看程式有沒有照「她自己的門檻」把天數和比例數對；營運上的兩分鐘誤點標準只是其中一個可以拿來比的門檻。
const TRAM_OUTPUTS = ['need_min', 'hit', 'days', 'share']
const opText = (strict: boolean) => (strict ? '>' : '≥')
const opR = (strict: boolean) => (strict ? '>' : '>=')

export type TramVerdict = { ok: true; q: TramQuery } | { ok: false; msg: string }

/** 探針資料：兩份同樣 90 筆、圍著玩家門檻造的紀錄。剛好等於門檻、比門檻慢、比門檻快的天數兩份都不一樣，
    四種數法（等於也算／超過才算，兩份各一）的天數互不相同，也都不是全體的一半。
    拿玩家的程式換上探針再跑：只有真的拿 delay_min 跟 need_min 比、真的去數、比例真的跟著符合天數走的程式，
    兩份都對得上同一種比法。手填的天數、寫死的比例、算到反邊的比例，最多碰巧對上其中一份。 */
const PROBES = [
  { tie: 10, above: 25 },
  { tie: 7, above: 31 },
]
function probeDelays(need: number, n: number, p: { tie: number; above: number }): number[] {
  const out: number[] = []
  for (let k = 0; k < p.above; k++) out.push(need + 1e-6 * 1.8 ** k)
  for (let k = 0; k < p.tie; k++) out.push(need)
  for (let k = 0; out.length < n; k++) out.push(need - 1e-6 * 1.35 ** k)
  // 打散順序（固定的排列）：跟第幾天無關
  return out.map((v, i) => [v, (i * 37) % n] as const).sort((x, y) => x[1] - y[1]).map((x) => x[0])
}
const tramEnv = (delays: number[]): [string, RVal][] => [['tram_log', dataFrame([['day', delays.map((_, i) => i + 1)], ['delay_min', delays]])]]

/** 一次執行留下的東西：門檻、天數、比例（不是單一個數就是 null；NaN、Inf 原樣留著讓後面檢查）與 hit */
interface TramObs { need: number | null; days: number | null; share: number | null; hit: boolean[] | null }
function observe(it: Interp, n: number): TramObs {
  const one = (name: string) => {
    const v = get(it, name)
    return v && v.length === 1 ? v[0] : null
  }
  const h = it.env.get('hit')
  const hit = h && (h.t === 'lgl' || h.t === 'num') && h.v.length === n ? (h.v as (boolean | number)[]).map((x) => !!x) : null
  return { need: one('need_min'), days: one('days'), share: one('share'), hit }
}
const SHARE_TOL = 1e-9
/** 這份紀錄照這個門檻、這種比法數出來，跟程式留下的天數、比例、逐日的 hit 是不是同一回事 */
function fits(o: TramObs, delays: number[], need: number, strict: boolean): boolean {
  const pick = (d: number) => (strict ? d > need : d >= need)
  const k = delays.filter(pick).length
  if (o.days !== k) return false
  if (o.share === null || !(Math.abs(o.share - k / delays.length) < SHARE_TOL)) return false
  return !o.hit || delays.every((d, i) => pick(d) === o.hit![i])
}

/** 這次查詢到底查了什麼：門檻、比法（> 或 >=）、天數、比例。結果卡、圖、下令、存讀檔、結算與匯出都讀這一份。
    比法看的是程式實際的行為：原紀錄逐日對照，再換兩份探針紀錄重跑；不看字面，也不替玩家補一個運算子。
    定出比法之後回到原紀錄照同一個符號重算，天數、比例、逐日的 hit 全部一致才算數。 */
export function analyzeTram(truth: Truth, it: Interp, code: string): TramVerdict {
  const delays = truth.tram_log.delay_min
  const n = delays.length
  const fail = (msg: string): TramVerdict => ({ ok: false, msg })
  const o = observe(it, n)
  // 0) 三個數先要是有效的單一數值，再談對不對
  if (o.need === null) return fail('請把門檻存進 need_min（一個數字，單位是分鐘）。')
  if (!Number.isFinite(o.need)) return fail(`need_min 算出 ${o.need}，不是一個有效的數字。門檻請寫成一個分鐘數，例如 30 / 60。`)
  const need = o.need
  if (o.days === null) return fail('請把符合門檻的天數存進 days（一個數字）。')
  if (!Number.isFinite(o.days)) return fail(`days 算出 ${o.days}，不是一個有效的數字。天數要從紀錄裡數出來。`)
  const days = o.days
  const ge = delays.filter((d) => d >= need).length
  const gt = delays.filter((d) => d > need).length
  // 1) hit 有留下來：逐日對照，她宣告的門檻跟實際拿來比的條件要是同一個
  const all = (f: (d: number) => boolean) => !!o.hit && delays.every((d, i) => f(d) === o.hit![i])
  const hitN = o.hit ? o.hit.filter(Boolean).length : null
  if (o.hit && !all((d) => d >= need) && !all((d) => d > need)) {
    if (all((d) => d < need) || all((d) => d <= need)) return fail(`hit 標出來的是比 need_min 快的日子（方向反了）。要找慢到門檻的日子，用 >= 或 > 去比。`)
    return fail(`hit 標出的 ${hitN} 天，跟拿 need_min（${needText(need)} 分鐘）去比 delay_min 選到的不是同一批。門檻寫在 need_min，比較時就用 need_min。`)
  }
  const want = hitN !== null ? [hitN] : [ge, gt]
  if (!want.includes(days)) {
    if (days === n) return fail(`days 算出 ${n}：length() 數的是全部 ${n} 天，不管符不符合。要數符合的有幾天，把 TRUE 加起來。`)
    if ([ge, gt, ...want].some((c) => Math.abs(days - c / n) < 1e-9)) return fail(`days 算出 ${days.toFixed(3)}，這是比例，不是天數。mean() 取的是平均；sum() 才會把 TRUE 當 1 加成天數。`)
    if (!Number.isInteger(days) || days < 0 || days > n) return fail(`days 算出 ${days}。天數要是 0 到 ${n} 之間的整數。`)
    return fail(`days 算出 ${days}，跟「慢到 ${needText(need)} 分鐘」數出來的天數對不上。`)
  }
  if (o.share === null) return fail('請把符合的比例存進 share（一個介於 0 和 1 的數字）。')
  if (!Number.isFinite(o.share)) return fail(`share 算出 ${o.share}，不是一個有效的數字。比例是符合的天數除以 ${n}。`)
  const share = o.share
  if (!(Math.abs(share - days / n) < SHARE_TOL)) {
    if (share === days && days > 1) return fail(`share 算出 ${share}，這是天數。要「佔幾成」用 mean()，等於 ${days} / ${n}。`)
    if (share === n) return fail(`share 算出 ${n}：length() 只回答總共幾天，不是比例。`)
    if (share < 0 || share > 1) return fail(`share 算出 ${share}。比例要落在 0 和 1 之間，是符合的天數除以 ${n}。`)
    if (Math.abs(share - days / n) < 0.006) return fail(`share 存的是四捨五入過的 ${share}。share 請留完整的比例（${days} / ${n}），要四捨五入等最後印出來那一行再做，例如 round(share, 3)。`)
    return fail(`share 算出 ${share}；比例應該是符合天數除以 ${n}。`)
  }
  // 2) 換兩份探針紀錄重跑：天數、比例、hit 要一起跟著紀錄走，而且兩份都對得上同一種比法
  if (!code.trim()) return fail('看不出 days 是怎麼從 need_min 比出來的。請直接拿 tram_log$delay_min 跟 need_min 比（>= 或 >），再數 TRUE 有幾個。')
  const probes = PROBES.map((p) => {
    const d = probeDelays(need, n, p)
    const sb = new Interp(new Map(tramEnv(d)))
    return sb.run(code) ? { d, o: observe(sb, n) } : null
  })
  if (probes.some((p) => !p)) return fail('這段程式換一份紀錄就跑不完，看不出它是怎麼數的。請直接拿 tram_log$delay_min 跟 need_min 比（>= 或 >），再數 TRUE 有幾個。')
  const ps = probes as { d: number[]; o: TramObs }[]
  if (ps.some((p) => p.o.need !== need)) return fail('need_min 會跟著紀錄變。門檻請寫成一個固定的分鐘數（可以是算式，例如 30 / 60），再拿它去比 delay_min。')
  const works = ([false, true] as const).filter((strict) => fits(o, delays, need, strict) && ps.every((p) => fits(p.o, p.d, need, strict)))
  if (works.length === 1) return { ok: true, q: { need, strict: works[0], days, n, share } }
  // 3) 對不上：說清楚是哪一個數沒有跟著紀錄走
  const count = (d: number[], f: (x: number) => boolean) => d.filter(f).length
  const daysOp = ([false, true] as const).filter((strict) => ps.every((p) => p.o.days === count(p.d, (x) => (strict ? x > need : x >= need))))
  if (daysOp.length === 0) {
    if (ps.every((p) => p.o.days === days)) return fail(`days 沒有跟著紀錄走：換一份紀錄，它還是 ${days}。天數要從 tram_log 數出來（拿 delay_min 跟 need_min 比，再數 TRUE 有幾個），不要直接填數字。`)
    if (ps.every((p) => p.o.days === count(p.d, (x) => x < need)) || ps.every((p) => p.o.days === count(p.d, (x) => x <= need)))
      return fail('days 數到的是比 need_min 快的日子（方向反了）。要數慢到門檻的日子，用 >= 或 > 去比。')
    return fail('days 不是拿 tram_log$delay_min 跟 need_min 比出來的：換一份紀錄，它數出來的天數不會跟著門檻走。門檻寫在 need_min，比較時就用 need_min。')
  }
  const shareOk = (p: { d: number[]; o: TramObs }) => p.o.share !== null && p.o.days !== null && Math.abs(p.o.share - p.o.days / n) < SHARE_TOL
  if (!ps.every(shareOk)) {
    if (ps.every((p) => p.o.share !== null && p.o.days !== null && Math.abs(p.o.share - (1 - p.o.days / n)) < SHARE_TOL))
      return fail(`share 算到的是「不符合」那一邊的比例。這份紀錄兩邊剛好都是 ${days} 天，數字才會一樣；換一份紀錄就對不上了。比例請算符合的那一邊，例如 mean(hit) 或 days / ${n}。`)
    if (ps.every((p) => p.o.share === share)) return fail(`share 沒有跟著紀錄走：換一份紀錄，天數變了，它還是 ${share}。比例要從符合的天數算出來，例如 mean(hit) 或 days / ${n}，不要直接填數字。`)
    return fail(`share 沒有跟著符合的天數走：換一份紀錄，它就不等於 days / ${n} 了。比例請用 mean(hit) 或 days / ${n}。`)
  }
  if (ps.some((p) => p.o.hit && !([false, true] as const).some((strict) => p.d.every((x, i) => (strict ? x > need : x >= need) === p.o.hit![i]))))
    return fail('hit 不是拿 tram_log$delay_min 跟 need_min 比出來的：換一份紀錄，它標出來的日子就對不上了。門檻寫在 need_min，比較時就用 need_min。')
  return fail('看不出這段程式是「等於門檻也算」還是「超過才算」：days、share 和 hit 用的不是同一種比法。請直接寫 tram_log$delay_min >= need_min 或 > need_min，再用同一個結果去數。')
}

/** 一段查詢程式單獨跑（只有 tram_log 的乾淨環境，跟遊戲裡送出時一樣）：下令、存讀檔都用這個把查詢重新讀出來 */
export function runTramQuery(truth: Truth, code: string): TramVerdict {
  const it = new Interp(new Map(tramEnv(truth.tram_log.delay_min)))
  if (!code.trim() || !it.run(code)) return { ok: false, msg: 'R 沒跑完。' }
  return analyzeTram(truth, it, code)
}

export function taskTram(truth: Truth, initCode?: string): RTask {
  const delays = truth.tram_log.delay_min
  const n = delays.length
  const maxDelay = truth.tram_log.summary.max_delay
  return {
    id: 'tram',
    goal: '多留半分鐘，過去九十天有幾天來得及站好？',
    logTitle: 'R 實作 1｜七號車過去 90 天：照門檻數天數',
    file: 'tram_log.R',
    brief: {
      title: '七號車進站紀錄',
      lines: [`tram_log：七號車過去 ${n} 天，每天一班。day 是日期序號，delay_min 是比表定晚幾分鐘進站（最慢的一天 ${maxDelay} 分鐘）。`, '門檻妳自己訂：左邊現場的時間是秒，紀錄是分鐘。可以改門檻再查。'],
      note: '這份紀錄只有日期序號和延誤，沒有記天氣。它回答的是「過去九十天裡有幾天」，今晚這一班不在裡面。營運單位把晚 2 分鐘以上才記成誤點，那是另一個門檻。',
      fields: [
        ['day', '日期序號 1–' + n],
        ['delay_min', '比表定晚幾分鐘'],
      ],
    },
    template:
      '# 七號車進站紀錄 / delay_min 的單位是分鐘\nneed_min <- ⟦need⟧\nhit      <- tram_log$delay_min ⟦op⟧ need_min\ndays     <- ⟦cnt⟧(hit)\nshare    <- ⟦rate⟧(hit)\nc("天數" = days, "總天數" = length(hit), "比例" = round(share, 3))',
    blanks: [
      {
        id: 'need',
        answer: '0.5',
        unit: '分鐘',
        ordered: true,
        chips: ['0', '0.5', '1', '2', '30'].map((v) => ({ v, zh: '' })),
      },
      {
        id: 'op',
        answer: '>=',
        chips: [
          { v: '>=', zh: '剛好等於門檻也算' },
          { v: '>', zh: '要超過門檻才算' },
        ],
      },
      {
        id: 'cnt',
        answer: 'sum',
        chips: [
          { v: 'sum', zh: '加總（數 TRUE 有幾個）' },
          { v: 'mean', zh: '平均（TRUE 佔幾成）' },
          { v: 'length', zh: '總長度（全部幾天）' },
        ],
      },
      {
        id: 'rate',
        answer: 'mean',
        chips: [
          { v: 'mean', zh: '平均（TRUE 佔幾成）' },
          { v: 'sum', zh: '加總（數 TRUE 有幾個）' },
          { v: 'length', zh: '總長度（全部幾天）' },
        ],
      },
    ],
    freeStart:
      '# 可用：tram_log$delay_min（過去 90 天，每天晚幾分鐘）\n# 留下三個數：need_min（妳的門檻，分鐘）、days（符合的天數）、share（佔全部的比例）\n',
    concept: '照他想走的時間出發，到販賣機時比表定進站晚幾秒？把秒數除以 60。剛好一起到的那幾天，妳算進去了嗎？',
    syntax: '例：車要慢 30 秒，就寫 need_min <- 30 / 60。hit <- tram_log$delay_min >= need_min 會得到一串 TRUE／FALSE；sum(hit) 把 TRUE 加成天數，mean(hit) 是佔幾成。length() 只會回答總共幾天。',
    initCode,
    rerunnable: true,
    tool: true,
    runLabel: '執行',
    continueLabel: '回覆奧斯卡',
    freshVars: tramEnv(delays),
    clearVars: TRAM_OUTPUTS,
    check: (it, code = '') => {
      const r = analyzeTram(truth, it, code)
      return r.ok ? true : r.msg
    },
    resultCard: (it, code) => {
      const r = analyzeTram(truth, it, code)
      if (!r.ok) return null
      const q = r.q
      return {
        title: '',
        cells: [
          { label: '條件', value: `慢 ${opText(q.strict)} ${needText(q.need)} 分鐘` },
          { label: '符合', value: `${q.days} 天` },
          { label: '紀錄天數', value: `${q.n} 天` },
          { label: '比例', value: `${(q.share * 100).toFixed(1)}%` },
        ],
        note: q.need > maxDelay ? `紀錄裡最慢的一天是 ${maxDelay} 分鐘。` : `只統計過去 ${q.n} 天，紀錄裡沒有天氣資料。`,
      }
    },
    after: (it, code) => {
      const r = analyzeTram(truth, it, code)
      return tramPlotCode(r.ok ? r.q.strict : false)
    },
  }
}

/** 90 天延誤分布：著色用的比較符號跟這次查詢同一個 */
export function tramPlotCode(strict: boolean): string {
  const op = opR(strict)
  return [
    `# 90 天延誤分布：酒紅＝這次查到的日子（delay_min ${op} need_min），虛線＝門檻`,
    'plot(tram_log$day, tram_log$delay_min, pch = 19, ylim = c(0, 5),',
    `     col = ifelse(tram_log$delay_min ${op} need_min, "#6B2F2C", "#8A9095"),`,
    `     main = sprintf("慢 ${op} %.2f 分鐘：%.0f / %.0f 天", need_min, days, length(tram_log$delay_min)), xlab = "day", ylab = "delay_min")`,
    'abline(h = need_min, lty = 2, col = "#6B2F2C")',
  ].join('\n')
}

/** 七號車進站那一刻寫進主控台與匯出腳本的對帳：今晚慢多少、有沒有落在她查的條件裡 */
export function arrivalCode(tramLabel: string, lateS: number, q: TramQuery | null): string {
  return [
    `# 今晚：七號車 ${tramLabel} 進站，比表定慢 ${lateS} 秒。這是今晚的一班，不在那 90 天的紀錄裡`,
    `tonight_min <- ${lateS} / 60`,
    ...(q
      ? [
          'c("今晚慢(分)" = tonight_min, "妳查的門檻(分)" = need_min)',
          `tonight_min ${opR(q.strict)} need_min   # 今晚有沒有落在妳查的條件裡（慢 ${opText(q.strict)} ${needText(q.need)} 分鐘）`,
          '# 這跟他有沒有站定是兩件事：站定看的是指令那一段的 need_in_place，同時到也算',
        ]
      : ['tonight_min']),
  ].join('\n')
}

// ----------------------------------------------------------------- R 實作 2：基本向量評分（貝氏更新）
const BAR = 'barplot(prob, ylim = c(0, 1), col = pal, main = "誰是真正的交貨人？")'

/** CH1_020 之後才執行：只定義 prob（20 / 20 / 60），不預先洩露任何線索倍率。 */
export function platformBaseline(): string {
  return [
    '# 奧斯卡的第一手觀察：只有灰風衣一直摸內袋（4 次）→ 基準佔比：灰風衣 60%、另兩人各 20%',
    `prob <- ${START_R}   # 目前評分佔比（統計稱先驗 prior）`,
    `pal  <- ${PAL}`,
    'round(prob, 3)',
    BAR,
  ].join('\n')
}
export const BASELINE_BRIEF: RBrief = {
  title: '基本向量評分 ・ 月台起點',
  lines: ['只憑「灰風衣摸了四次內袋」：先給三人基準佔比 prob（20% / 20% / 60%）。', '他很緊張，先算 2 倍；沒摸口袋的兩個人算 2/3 倍。', '之後每查到一條線索，就用向量乘法幫三人重新計分。'],
}

/** 每條線索的來源說明（倍率從哪來）。 */
const EV_SOURCE: Record<'E2' | 'E3' | 'E4', { obs: string; calc: string; brief: string; note: string }> = {
  E2: {
    obs: '米洛的閘口監視器：綠圍巾、灰風衣從港區側進站，帽子從舊城側',
    calc: '交貨人 90% 走港區側、其他人 40% → 港區側 0.9 ÷ 0.4 = ×2.25 (9/4)；舊城側 0.1 ÷ 0.6 = ×0.17 (1/6)',
    brief: '閘口監視器：港區側進站的人權重 ×2.25 (9/4)、舊城側 ×0.17 (1/6)。',
    note: '交貨人 90% 走港區側、其他人 40% → 0.9 ÷ 0.4 = 9/4；舊城側 0.1 ÷ 0.6 = 1/6',
  },
  E3: {
    obs: '奧斯卡看鞋：綠圍巾、灰風衣穿久站的軟底黑鞋，帽子穿銀行硬底鞋',
    calc: '交貨人 90% 穿軟底鞋、其他人 30% → 軟底 0.9 ÷ 0.3 = ×3；硬底 0.1 ÷ 0.7 = ×0.14 (1/7)',
    brief: '看鞋：穿久站軟底鞋的人權重 ×3、硬底鞋 ×0.14 (1/7)。',
    note: '交貨人 90% 穿軟底鞋、其他人 30% → 0.9 ÷ 0.3 = 3；硬底 0.1 ÷ 0.7 = 1/7',
  },
  E4: {
    obs: '奧斯卡丟籌碼：只有綠圍巾的眼睛先落到地磚上',
    calc: '發牌員聽到籌碼落地 85% 會看、路人 15% → 看了 ×5.67 (17/3)；沒看 ×0.18 (3/17)',
    brief: '丟籌碼：本能看籌碼的人權重 ×5.67 (17/3)、沒看的人 ×0.18 (3/17)。',
    note: '發牌員 85% 會看、路人 15% → 0.85 ÷ 0.15 = 17/3；沒看 0.15 ÷ 0.85 = 3/17',
  },
}

/** 奧斯卡／米洛回報完畢後，才在 Console 定義這條線索的倍率向量。 */
export function defineEvidence(truth: Truth, ev: Ev): string {
  const s = EV_SOURCE[ev as 'E2' | 'E3' | 'E4']
  const vn = CLUE_VAR[ev]
  return `# ${s.obs}\n# 倍率：${s.calc}（統計稱概似比 LR）\n${vn} <- ${vecR(truth, truthVec(truth, ev))}`
}

function probCheck(truth: Truth, key: string, prevKey?: string, ev?: Ev): (it: Interp) => true | string {
  const want = probs(truth, key)
  return (it) => {
    const p = get(it, 'prob')
    if (approxEq(p, want)) return true
    if (p && p.length === 3) {
      if (approxEq(p, probs(truth, key, 'posteriors_independent_ref')))
        return '這正是「獨立連乘」的誤算——閘口和鞋子都在問「是不是賭場員工」，員工證據被重複計分了。'
      if (prevKey && ev) {
        const prev = probs(truth, prevKey)
        const lr = truth.r_lab.vectors[truthVec(truth, ev)]
        if (approxEq(p, norm(prev.map((x, i) => x + lr[i]))))
          return '用 + 是把倍率「加」上去——倍率的意思是「放大幾倍」，要用乘的：×2.25 就是可能性放大 2.25 倍。'
        if (approxEq(p, norm(prev.map((x, i) => x * (i === 1 ? 1 : 0)))) || p.filter((x) => Math.abs(x) < 1e-12).length === 2)
          return 'c(0, 1, 0) 等於直接把另外兩人歸零——單一條線索不是鐵證，倍率只會放大或縮小，不會武斷排除任何人。'
        if (approxEq(p, norm(prev.map((x) => x * x))))
          return 'prob 是目前機率，不是這條線索的倍率。要乘的是剛定義的 clue_ 向量。'
      }
      const s = sum(p)
      if (Math.abs(s - 3) < 1e-6) return 'prob 加總變成 3（300%）——mean() 是「平均」，除以平均會讓三人加總變 3。要除以總和才會回到 100%。'
      if (Math.abs(s - 1) > 1e-6) return `prob 加總是 ${s.toFixed(3)}，不是 1——length() 只是人數 3；要除以三人的總和才會回到 100%。`
      return `prob 算出 ${p.map(pctTxt).join(' / ')}，和這條線索的結果不符；乘上的倍率選對了嗎？`
    }
    return 'prob 應該是三個人的機率（長度 3 的向量）。'
  }
}

const OP_CHIPS: RChip[] = [
  { v: '*', zh: '乘（套用倍率）' },
  { v: '+', zh: '加（直接相加）' },
]
const SUM_CHIPS: RChip[] = [
  { v: 'sum', zh: '加總（讓合計＝100%）' },
  { v: 'mean', zh: '平均' },
  { v: 'length', zh: '人數（3 個）' },
]

/** 第一次主動線索：挖空 3 格（乘 vs 加、倍率 vs 武斷歸零、正規化）；積木預填線索名只考 2 格。 */
export function taskFirstUpdate(truth: Truth, ev: Ev, key: string, prevKey: string): RTask {
  const vn = CLUE_VAR[ev]
  const src = EV_SOURCE[ev as 'E2' | 'E3' | 'E4']
  const head = '# 讓線索倍率作用在目前的機率上，再讓三人加總回到 100%'
  const tail = '\nprob  <- score / ⟦norm⟧(score)   # 更新後的機率（統計稱後驗 posterior）\nround(prob, 3)'
  return {
    id: `upd1_${ev}`,
    approxNote: CH1_APPROX_NOTE,
    goal: `把「${EV_NATURAL[ev]}」寫進 R：更新三個人的機率`,
    logTitle: `R 實作 2｜第一次機率更新（${EV_NATURAL[ev]}）`,
    brief: { title: '艾達的資料簡報 ・ R 實作 2', lines: [src.brief, `${vn} 是這條線索的倍率：乘上去、再除以總和，三人加起來仍是 100%。`], note: src.note },
    setup: defineEvidence(truth, ev),
    template: `${head}\nscore <- prob ⟦op⟧ ⟦clue⟧${tail}`,
    blocksTemplate: `${head}\nscore <- prob ⟦op⟧ ${vn}${tail}`,
    blanks: [
      { id: 'op', answer: '*', chips: OP_CHIPS },
      {
        id: 'clue',
        answer: vn,
        chips: [
          { v: vn, zh: '這條線索的倍率' },
          { v: 'c(0, 1, 0)', zh: '直接把另兩人歸零' },
          { v: 'prob', zh: '目前機率（自己再乘一次）' },
        ],
      },
      { id: 'norm', answer: 'sum', chips: SUM_CHIPS },
    ],
    freeStart: `# 目標：用線索倍率 ${vn} 更新 prob（三人機率），更新後加總仍為 1\n# 可用：prob（目前機率）、${vn}（線索倍率）\n`,
    concept: '「目前的可能性 × 這條線索讓它放大幾倍」，再全部除以總和，讓三個人加起來回到 100%。',
    syntax: `乘法運算子 *；倍率向量 ${vn}；加總函式 sum。`,
    check: probCheck(truth, key, prevKey, ev),
    after: BAR,
  }
}

/** 第二次起的一般線索：積木＝一鍵覆核；挖空／自由＝1 格 which.max 找頭號目標。 */
export function taskOneClick(truth: Truth, ev: Ev, key: string): RTask {
  const vn = CLUE_VAR[ev]
  const p = truth.platform.posteriors[key]
  const top = CAND_ORDER.reduce((a, c) => ((p[c] ?? 0) > (p[a] ?? 0) ? c : a), 'A' as Cand)
  const base = probCheck(truth, key)
  const src = EV_SOURCE[ev as 'E2' | 'E3' | 'E4']
  return {
    id: `updn_${ev}`,
    approxNote: CH1_APPROX_NOTE,
    goal: `新線索「${EV_NATURAL[ev]}」到手——更新 prob，找出目前的頭號目標`,
    logTitle: `R 實作 2｜更新（${EV_NATURAL[ev]}）`,
    brief: { title: '艾達的資料簡報 ・ 線索更新', lines: [src.brief, '同樣兩步：乘上倍率、除以總和；再讓 R 直接說出誰最可能。'], note: src.note },
    setup: defineEvidence(truth, ev),
    template: `# ${EV_NATURAL[ev]}：同樣的步驟\nscore <- prob * ${vn}; prob <- score / sum(score)\nround(prob, 3)\nnames(⟦top⟧(prob))   # 目前的頭號目標是誰？`,
    blanks: [
      {
        id: 'top',
        answer: 'which.max',
        chips: [
          { v: 'which.max', zh: '找出最大的是「誰」' },
          { v: 'max', zh: '最大的「數值」（名字會掉）' },
          { v: 'sort', zh: '由小到大全部排好' },
        ],
      },
    ],
    oneClickIn: ['blocks'],
    freeStart: `# 目標：用 ${vn} 更新 prob，並印出目前機率最高的人名\n# 可用：prob、${vn}；names()、which.max()\nscore <- prob * ${vn}; prob <- score / sum(score)\n`,
    concept: 'max() 給的是最大值本身（名字會掉）；which.max() 給的是「第幾個」並保留名字。',
    syntax: '空格填「找出最大值位置」的函式 which.max。',
    runLabel: '執行 R 更新',
    check: (it) => {
      const b = base(it)
      if (b !== true) return b
      const lv = it.lastVisible
      if (!lv || lv.t === 'num') return true // 自由模式只更新 prob、沒印名字也接受
      if (lv.t === 'chr' && lv.v.length === 1 && lv.v[0] === ZH[top]) return true
      if (lv.t === 'null') return 'names(max(prob)) 是 NULL——max() 只回傳最大值本身，名字掉了；which.max() 才會保留名字。'
      if (lv.t === 'chr' && lv.v.length > 1) return 'sort() 會把三個人全部由小到大排好；只要頭號目標，用 which.max()。'
      return `prob 已更新；最後一行要印出機率最高者的名字（目前是「${ZH[top]}」）。`
    },
    after: BAR,
  }
}

/** 相依陷阱：閘口＋鞋子同時到手。setup 精簡 3 行印出「獨立連乘 6.75x vs 合併計算 3.14x」，再從 base 乘一次合併倍率。 */
export function taskDependent(truth: Truth, ev: Ev, key: string, prevKey: string, hasChip: boolean): RTask {
  const indepB = truth.r_lab.vectors.lr_gate[1] * truth.r_lab.vectors.lr_shoes[1]
  const jointB = truth.r_lab.vectors.joint_employ[1]
  const want = probs(truth, key)
  const prev = probs(truth, prevKey)
  const joint = truth.r_lab.vectors.joint_employ
  const head = '# 從還沒算過任何員工線索的起點 base 出發，只乘一次「合併倍率」'
  const tail = '\nprob  <- score / sum(score)\nround(prob, 3)'
  return {
    id: `dep_${ev}`,
    approxNote: CH1_APPROX_NOTE,
    goal: '相依警告：閘口和鞋子在問同一件事——改用合併倍率重新計算',
    logTitle: 'R 實作 2｜相依陷阱：閘口＋鞋子改用合併倍率',
    warn: 'Warning: 閘口與鞋子都在篩選「是不是賭場員工」，不可當成兩條獨立線索連乘',
    brief: {
      title: '艾達的資料簡報 ・ 相依陷阱',
      lines: [
        `員工幾乎一定「港區進站＋軟底鞋」兩樣都有：直接連乘是 ×${indepB.toFixed(2)}，合併計算只有 ×${jointB.toFixed(2)} (22/7)——灌水逾 2 倍。`,
        `base＝還沒算進員工線索的起點${hasChip ? '（已含丟籌碼）' : '（只看口袋）'}。`,
      ],
      note: '聯合表：兩樣同時出現 交貨人 0.88 vs 其他人 0.28 → 22/7；都沒有 0.08 vs 0.58 → 4/29',
    },
    setup: [
      defineEvidence(truth, ev),
      `clue_both <- ${vecR(truth, 'joint_employ')}   # 閘口＋鞋子一起看的合併倍率`,
      `base <- ${START_R}${hasChip ? ' * clue_chip' : ''}   # 還沒算員工線索的起點`,
    ].join('\n'),
    template: `${head}\nscore <- ⟦from⟧ * ⟦lr⟧${tail}`,
    blocksTemplate: `${head}\nscore <- base * ⟦lr⟧${tail}`,
    blanks: [
      {
        id: 'from',
        answer: 'base',
        chips: [
          { v: 'base', zh: '還沒算員工線索的起點' },
          { v: 'prob', zh: '目前機率（已含一次員工線索）' },
        ],
      },
      {
        id: 'lr',
        answer: 'clue_both',
        chips: [
          { v: 'clue_both', zh: `合併倍率 ×${jointB.toFixed(2)}` },
          { v: 'clue_gate * clue_shoes', zh: `兩條各乘一次 ×${indepB.toFixed(2)}` },
        ],
      },
    ],
    freeStart: '# 目標：用合併倍率重新算 prob（員工資訊只能算一次）\n# 可用：base、clue_both、prob（已含一次員工線索）\n',
    concept: '兩條線索若在回答同一個問題，就不能各自相乘——要用「兩個一起出現」的合併倍率，而且只乘一次。',
    syntax: '起點用 base；倍率用 clue_both。',
    check: (it) => {
      const p = get(it, 'prob')
      // 已經丟過籌碼時，更新前後只差 0.0001，落在近似容差裡：prob 完全沒動過就不算
      if (p && p.length === 3 && p.every((x, i) => Math.abs(x - prev[i]) < 1e-12)) return 'prob 還是上一步的數字，這次還沒有重算。從 base 出發，乘一次合併倍率，再除以總和。'
      if (approxEq(p, want)) return true
      if (p && p.length === 3) {
        if (approxEq(p, norm(prev.map((x, i) => x * joint[i]))))
          return '這樣員工資訊會被算三次！prob 裡已經算過一次閘口或鞋子，合併倍率又把兩樣都算進去——要從 base 出發。'
        if (approxEq(p, probs(truth, key, 'posteriors_independent_ref')))
          return `這正是「重複連乘」：clue_gate * clue_shoes 是 ×${indepB.toFixed(2)}，真實只有 ×${jointB.toFixed(2)}——同一件事被算了兩次，員工證據灌水了。`
        return `prob 算出 ${p.map(pctTxt).join(' / ')}，和合併計算的結果不符。`
      }
      return 'prob 應該是三個人的機率（長度 3 的向量）。'
    },
    after:
      'indep <- base * clue_gate * clue_shoes; indep <- indep / sum(indep)   # 重複連乘的誤算（對照）\ncmp <- rbind("合併計算（正確）" = prob, "重複連乘（灌水）" = indep)\nround(cmp, 3)\nbarplot(cmp, beside = TRUE, ylim = c(0, 1), col = c("#3E6B53", "#B87333"), legend.text = TRUE, main = "合併計算 vs 重複連乘")',
  }
}

/** 6B 補救：排除錯誤對象（先補 names 防呆，再歸零並正規化），用 lab.exec() 即時刷新圖表。 */
export function remedyNote(truth: Truth, excluded: Cand): string {
  void truth
  return [
    `# 排除錯誤對象後重新正規化（${ZH[excluded]}不是交貨人）`,
    `names(prob) <- ${CAND_NAMES_R}`,
    `prob["${ZH[excluded]}"] <- 0; prob <- prob / sum(prob)`,
    'round(prob, 3)',
    BAR,
  ].join('\n')
}
export function remedyChipNote(truth: Truth): string {
  return [
    '# 車門口補救：丟籌碼，只有發牌員會看（看了 ×5.67 (17/3)、沒看 ×0.18 (3/17)）',
    `clue_chip <- ${vecR(truth, 'lr_chip')}`,
    `names(prob) <- ${CAND_NAMES_R}`,
    'score <- prob * clue_chip; prob <- score / sum(score)',
    'round(prob, 3)',
    BAR,
  ].join('\n')
}

// ----------------------------------------------------------------- 出站（方案 1）：與 R2 同款的 2 行向量寫法
const PLOT_PATH =
  'plot(path, type = "b", pch = 19, ylim = c(0, 1), col = "#6B2F2C", main = sprintf("被跟機率 %.1f%%", 100 * path[length(path)]), xlab = "回報", ylab = "被跟機率")\nabline(h = 0.5, lty = 2, col = "#6B2F2C")'
export const EXIT_FRAC: Record<'N' | 'R' | 'S', string> = { N: '4/7', R: '10/3', S: '15/11' }

export function taskExitRisk(truth: Truth, cls: 'R' | 'S'): RTask {
  const lr = EXIT_FRAC[cls]
  const want = truth.exit.sequences[cls === 'R' ? 'arcade_R' : 'arcade_S'][0]
  const otherCls = cls === 'R' ? 'S' : 'R'
  const other = truth.exit.sequences[cls === 'R' ? 'arcade_S' : 'arcade_R'][0]
  const label = truth.exit.class_label[cls]
  return {
    id: `exit_${cls}`,
    approxNote: CH1_APPROX_NOTE,
    goal: '和算嫌疑人一模一樣：把兩支監視器的判讀寫進 R，看被跟機率有沒有衝破 50%',
    logTitle: `出站｜CAM-01 ＋ CAM-02 判讀（${label}）`,
    brief: {
      title: '艾達的資料簡報 ・ 出站',
      lines: [`同一套寫法：被跟 25% / 沒被跟 75% 乘上倍率、再除以總和。妳判讀為「${label}」：${lrText(lr)}。`],
      note: '重複目擊：真被跟的人 20% 會被兩支鏡頭拍到、沒被跟只有 6% → 10/3；單次可疑 0.30 ÷ 0.22 = 15/11',
    },
    template:
      '# 和剛才算嫌疑人一模一樣：把「被跟 25% / 沒被跟 75%」乘上倍率再除以總和\nrisk  <- c("被跟" = 0.25, "沒被跟" = 0.75)\nscore <- risk * c(⟦lr⟧, 1)\nrisk  <- score / ⟦norm⟧(score)\nround(risk["被跟"], 3)',
    blanks: [
      {
        id: 'lr',
        answer: lr,
        chips: [
          { v: '10/3', zh: '重複目擊 ×3.3' },
          { v: '15/11', zh: '單次可疑 ×1.4' },
        ],
      },
      {
        id: 'norm',
        answer: 'sum',
        chips: [
          { v: 'sum', zh: '加總（讓兩項合計＝100%）' },
          { v: 'mean', zh: '平均' },
        ],
      },
    ],
    freeStart: `# 目標：risk ＝ c(被跟, 沒被跟) 在這次判讀（${label}）之後的機率\n# 可用：起點 被跟 0.25 / 沒被跟 0.75；倍率 重複目擊 10/3、單次可疑 15/11\n`,
    concept: '和月台上一樣：可能性 × 倍率，再除以總和。只有「被跟」這一項要乘倍率，「沒被跟」乘 1。',
    syntax: `倍率填 ${lr}；正規化用 sum。`,
    runLabel: '執行 R',
    check: (it) => {
      const r = get(it, 'risk')
      if (r && r.length === 2 && approxEq([r[0]], [want]) && approxEq([r[0] + r[1]], [1])) return true
      if (r && r.length === 2) {
        if (approxEq([r[0]], [other]))
          return `妳把兩支鏡頭判讀為「${label}」，倍率要用 ${lr}（${truth.exit.class_label[otherCls]}才是 ${EXIT_FRAC[otherCls]}）。`
        const s = r[0] + r[1]
        if (Math.abs(s - 2) < 1e-6) return 'risk 加總變成 2（200%）——除以平均會讓兩項加總變 2。要除以總和（sum）。'
        if (Math.abs(s - 1) > 1e-6) return `risk 加總是 ${s.toFixed(3)}，不是 1——要除以兩項的總和。`
        return `被跟機率算出 ${pctTxt(r[0])}；倍率要對應妳的判讀「${label}」。`
      }
      return 'risk 應該是「被跟／沒被跟」兩個機率（長度 2 的向量）。'
    },
    after: `path <- c(0.25, risk[["被跟"]])   # 被跟機率的折線\ncat(sprintf("小知識：統計學把 p / (1 - p) 叫做「勝算 odds」：%.3f / %.3f = %.2f\\n", risk[["被跟"]], risk[["沒被跟"]], risk[["被跟"]] / risk[["沒被跟"]]))\n${PLOT_PATH}`,
  }
}

/** 逃脫實況：每推進一段，背景靜默把同款向量更新寫進 Console 與 sp1_session.R。 */
export function exitUpdateCode(truth: Truth, title: string, classes: ('N' | 'R')[]): string {
  const lines = classes.map(
    (c) => `risk <- risk * c(${EXIT_FRAC[c]}, 1); risk <- risk / sum(risk); path <- c(path, risk[["被跟"]])   # ${truth.exit.class_label[c]} ${lrText(EXIT_FRAC[c])}`,
  )
  return `# ${title}\n${lines.join('\n')}\nround(path, 3)\n${PLOT_PATH}`
}

// ----------------------------------------------------------------- 環境變數條（精簡換行，最多 5 個核心變數）
const ENV_PRIORITY = ['risk', 'path', 'prob', 'base', 'clue_both', 'clue_chip', 'clue_shoes', 'clue_gate', 'need_min', 'days', 'share', 'tram_log']
export function describeEnv(env: Map<string, RVal>): string[] {
  const out: string[] = []
  const pct = (v: number) => `${roundR4(v * 100, 1)}%`
  const short = (v: number) => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2))
  for (const k of ENV_PRIORITY) {
    const v = env.get(k)
    if (!v || out.length >= 5) continue
    if (v.t === 'df') out.push(`${k} (${v.nrow}×${v.cols.length})`)
    else if (v.t === 'num') {
      if (k === 'risk' && v.v.length === 2) out.push(`risk 被跟 ${pct(v.v[0])}`)
      else if (k === 'path') out.push(`path ${v.v.map(pct).join('→')}`)
      else if (v.v.length === 1) out.push(`${k} = ${short(v.v[0])}`)
      else if (v.v.length === 3 && Math.abs(sum(v.v) - 1) < 1e-6) out.push(`${k} ${v.v.map((x) => Math.round(x * 100)).join('/')}%`)
      else if (v.v.length <= 4) out.push(`${k} ×${v.v.map(short).join('/')}`)
      else out.push(`${k} [${v.v.length}]`)
    }
  }
  return out
}

// ----------------------------------------------------------------- 匯出 sp1_session.R
export interface LogChunk { title: string; code: string }

export function buildSessionScript(truth: Truth, chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string }): string {
  const delays = truth.tram_log.delay_min.map((d) => String(d))
  const rows: string[] = []
  for (let i = 0; i < delays.length; i += 15) rows.push('    ' + delays.slice(i, i + 15).join(', '))
  const header = [
    '# =============================================================================',
    '# sp1_session.R — 《信賴區間》CH1 換座・SP1《月台上的三個人》本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    '# 用法：Rscript sp1_session.R（圖存成 sp1_session_01.png …）或在 RStudio 中 Source',
    '# 資料：tram_log 為固定種子 20261119 的合成資料；月台／出站數值與遊戲內 Python + R 驗證表一致',
    '# 變數對照（白話名 ↔ 統計學名）：',
    '#   prob  ＝ 目前機率（先驗 prior／後驗 posterior）    score ＝ 乘完倍率、還沒正規化的分數',
    '#   clue_ ＝ 線索倍率（概似比 likelihood ratio, LR）  clue_both ＝ 相依線索的合併倍率（聯合 LR）',
    '#   risk  ＝ c(被跟, 沒被跟) 的機率                  path  ＝ 每次回報後的被跟機率',
    '#   need_min ＝ 妳訂的延誤門檻（分鐘）   days／share ＝ 過去 90 天達到門檻的天數與比例（今晚這一班不在裡面）',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp1_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    `tram_log <- data.frame(`,
    `  day       = 1:${truth.tram_log.day.length},`,
    `  delay_min = c(`,
    rows.join(',\n'),
    '  )',
    ')',
  ].join('\n')
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n')
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp1_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
