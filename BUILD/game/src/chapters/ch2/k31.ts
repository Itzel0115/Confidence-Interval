// CH2 Batch 3.1《十四份檔案》：進度、台詞索引、四題 R 與結算重播。純資料與純函式（不碰 React），npm run check 直接驗。
// 推演本身在 kestrel31.ts（週、抽查、排序），翻卷在 folders31.ts；這裡只接上存檔、劇本與終端。
// 終端只拿得到玩家該有的東西：每週旅客數、亂序查核順序、匿名的 agent／draw 兩欄、排好的標記名單。
// key、staff、對照欄、list_size 與藍本資料一律不進這一段的終端。
import { CAP, K31_R, SELLER, STRESS, blindQueue, expected31, replay31, route31, tally31, week31 } from './kestrel31'
import type { Week31 } from './kestrel31'
import { folders31 } from './folders31'
import type { Folder31 } from './folders31'
import { Interp } from '../../rlab/rmini'
import type { RDf, RVal } from '../../rlab/rmini'
import type { RTask } from '../../rlab/tasks'
import type { LogChunk } from '../../rlab/tasks'

// ---------------------------------------------------------------- 台詞（ch2_31.json 的 beats；劇本本身不寫 beats）
export const BEATS = {
  hotel: ['CH2_K001', 'CH2_K002', 'CH2_K003', 'CH2_K004', 'CH2_K005'],
  /** 同一段，給沒聽過 B013 蒸氣聲的路線（K005 去掉「又」）；存檔鍵仍是 hotel */
  hotelDry: ['CH2_K001', 'CH2_K002', 'CH2_K003', 'CH2_K004', 'CH2_K005a'],
  hold: ['CH2_K006', 'CH2_K007', 'CH2_K008'],
  resume: ['CH2_K009', 'CH2_K010'],
  question: ['CH2_K011', 'CH2_K012', 'CH2_K013', 'CH2_K014', 'CH2_K015'],
  buy: ['CH2_K016', 'CH2_K017', 'CH2_K018'],
  errors: ['CH2_K019', 'CH2_K020'],
  proof: ['CH2_K021', 'CH2_K022', 'CH2_K023'],
  request: ['CH2_K024', 'CH2_K025', 'CH2_K026', 'CH2_K027', 'CH2_K028'],
  leave: ['CH2_K029'],
  sandwich: ['CH2_K030', 'CH2_K031', 'CH2_K032', 'CH2_K033'],
  askBoss: ['CH2_K034', 'CH2_K035'],
  mean: ['CH2_K036'],
  seven: ['CH2_K037', 'CH2_K038', 'CH2_K039', 'CH2_K040', 'CH2_K041', 'CH2_K042'],
  printer: ['CH2_K043', 'CH2_K044', 'CH2_K045', 'CH2_K046', 'CH2_K047', 'CH2_K048', 'CH2_K049', 'CH2_K050', 'CH2_K051'],
  mix: ['CH2_K052', 'CH2_K053', 'CH2_K054'],
  zero: ['CH2_K055', 'CH2_K056', 'CH2_K057', 'CH2_K058'],
  again: ['CH2_K059'],
  paper: ['CH2_K060'],
  one: ['CH2_K061', 'CH2_K062', 'CH2_K063', 'CH2_K064'],
  several: ['CH2_K065', 'CH2_K066', 'CH2_K067'],
  blindOscar: ['CH2_K068', 'CH2_K069'],
  paid: ['CH2_K070', 'CH2_K071', 'CH2_K072', 'CH2_K073'],
  backwards: ['CH2_K074'],
  equal: ['CH2_K075', 'CH2_K076', 'CH2_K077', 'CH2_K078'],
  overflow: ['CH2_K079'],
  short: ['CH2_K080'],
  empty: ['CH2_K081'],
  source: ['CH2_K082'],
  dental: ['CH2_K083', 'CH2_K084', 'CH2_K085'],
  watch: ['CH2_K086'],
  match: ['CH2_K087', 'CH2_K088'],
  offer: ['CH2_K089'],
  pass: ['CH2_K090'],
  photo: ['CH2_K091', 'CH2_K092'],
  yes: ['CH2_K093', 'CH2_K094', 'CH2_K095'],
  hair: ['CH2_K096', 'CH2_K097', 'CH2_K098', 'CH2_K099', 'CH2_K100', 'CH2_K101', 'CH2_K102', 'CH2_K103'],
  exercise: ['CH2_K104', 'CH2_K105', 'CH2_K106', 'CH2_K107'],
  known: ['CH2_K108'],
  half: ['CH2_K109', 'CH2_K110'],
  remaining: ['CH2_K111', 'CH2_K112', 'CH2_K113'],
  noneLeft: ['CH2_K114'],
  someLeft: ['CH2_K115'],
  leftAll: ['CH2_K116'],
  recall: ['CH2_K117'],
  withdraw: ['CH2_K118', 'CH2_K119', 'CH2_K120', 'CH2_K121'],
  doubt: ['CH2_K122', 'CH2_K123', 'CH2_K124', 'CH2_K125'],
  doubtLater: ['CH2_K126', 'CH2_K127', 'CH2_K128'],
  load: ['CH2_K129', 'CH2_K130', 'CH2_K131', 'CH2_K132'],
  another: ['CH2_K133', 'CH2_K134'],
  stress: ['CH2_K135', 'CH2_K136'],
  compare: ['CH2_K137', 'CH2_K138'],
  probe: ['CH2_K139', 'CH2_K140', 'CH2_K141', 'CH2_K142'],
  sail: ['CH2_K143', 'CH2_K144', 'CH2_K145', 'CH2_K146'],
  copy: ['CH2_K147', 'CH2_K148', 'CH2_K149', 'CH2_K150', 'CH2_K151'],
  ring: ['CH2_K152', 'CH2_K153'],
  back: ['CH2_K154', 'CH2_K155', 'CH2_K156'],
  keep: ['CH2_K157', 'CH2_K158'],
} as const
export type Beat = keyof typeof BEATS
export const isBeat = (x: unknown): x is Beat => typeof x === 'string' && Object.prototype.hasOwnProperty.call(BEATS, x)

/** 選項文字：玩家說出口的那句（第一句台詞），只說一次，選了就不再重播成台詞 */
export const SAID: Partial<Record<Beat, string>> = {
  buy: '能認出 93%，我會買。',
  errors: '要看它會認錯多少普通旅客。',
  proof: '我要先看測試紀錄。',
  yes: '有。',
  hair: '你那時候頭髮真多。',
  exercise: '奧斯卡，這只是推演。',
  withdraw: '先把他們叫回來。',
  doubt: '先等一下，要是紅隼認錯的人比簡報說的還多呢？',
  doubtLater: '這一週也用 1% 試試看。',
  another: '換一週看看。',
}

/** 3.1-A 停播：保留行號與 BEATS（讀檔的 line 不位移），播放時跳過，不進字幕、不進紀錄 */
export const MUTED: ReadonlySet<string> = new Set(
  [8, 12, 17, 22, 25, 26, 27, 30, 36, 37, 40, 43, 44, 46, 47, 50, 51, 53, 54, 55, 57, 58, 62, 63, 64, 66, 67, 71, 72, 73, 76, 77, 78, 84, 85, 86, 87, 91, 94, 99, 100, 101, 102, 105, 110, 112, 113, 123, 124, 127, 129, 130, 131, 132, 134, 147, 148, 151, 154, 155].map(
    (n) => `CH2_K${String(n).padStart(3, '0')}`,
  ),
)
/** 這一段實際開口的句子（停播的拿掉） */
export const spoken = (beat: Beat) => BEATS[beat].filter((id) => !MUTED.has(id))

// ---------------------------------------------------------------- 進度
export type Verdict = 'buy' | 'errors' | 'proof'
export type Decision = 'withdraw' | 'doubt' | 'another' | 'probe'
const VERDICTS: Verdict[] = ['buy', 'errors', 'proof']
const DECISIONS: Decision[] = ['withdraw', 'doubt', 'another', 'probe']

export interface BlindDraw {
  repeat: number
  /** 玩家這一次實際送出的程式（結算重播逐次保留） */
  code: string
  found: number
  oscar: boolean
}
export interface K31Round {
  week: number
  fpr: number
  /** 盲查存根：第一張保留，重抽只留作旁證（加試輪沿用同週，不再盲查） */
  blind: BlindDraw[]
  /** 玩家按下「照他們說的試」：不再重抽 */
  blindDone: boolean
  mark: string | null
  take: string | null
  folder: Folder31 | null
  decision: Decision | null
  /** 本輪已點過紙尾問米洛 */
  compared: boolean
}
export interface Cue {
  /** 唯一鍵（同一句不重播）：多半是「r輪次:段名」 */
  key: string
  beat: Beat
}
export interface K31State {
  v: 1
  verdict: Verdict | null
  extras: { sandwich: boolean; askBoss: boolean }
  /** 第一題（每週平均）玩家寫的程式 */
  size: string | null
  rounds: K31Round[]
  /** 聽完的段落 */
  heard: string[]
  /** 待播：頭一段從 line 開始（讀檔只重播當句） */
  queue: Cue[]
  line: number
  /** 收尾：已翻回第五頁、已取走那疊、已回到牆前 */
  p5: boolean
  /** 情報牆：點了安布拉那張原單，停在「先別收」 */
  ambraHold: boolean
  /** 這一段 R 未通過的累計次數（讀檔後終端重新起算，這裡累加） */
  fails: number
}

export const initialK31 = (): K31State => ({
  v: 1,
  verdict: null,
  extras: { sandwich: false, askBoss: false },
  size: null,
  rounds: [],
  heard: [],
  queue: [],
  line: 0,
  p5: false,
  ambraHold: false,
  fails: 0,
})

export const newRound = (week: number, fpr: number): K31Round => ({
  week,
  fpr,
  blind: [],
  blindDone: fpr === STRESS,
  mark: null,
  take: null,
  folder: null,
  decision: null,
  compared: false,
})

/** 這一輪翻卷用的 prior：前面幾輪親手答過的那一句（answer ?? prior 往下傳） */
export function priorFor(rounds: K31Round[], i: number) {
  let p: Folder31['prior'] = null
  for (let j = 0; j < i; j++) p = rounds[j].folder?.answer ?? p
  return p
}

/** 推演模組（同週同率的結果每次重建都一樣；不存臉、不存三千五百筆） */
const cache = new Map<string, ReturnType<typeof folders31>>()
export function foldersOf(rounds: K31Round[], i: number) {
  const r = rounds[i]
  const prior = priorFor(rounds, i)
  const key = `${r.week}|${r.fpr}|${prior}`
  let m = cache.get(key)
  if (!m) {
    m = folders31(r.week, r.fpr, prior)
    cache.set(key, m)
  }
  return m
}
const weeks = new Map<number, Week31>()
export function weekOf(n: number): Week31 {
  let w = weeks.get(n)
  if (!w) {
    w = week31(n)
    weeks.set(n, w)
  }
  return w
}
/** 這一輪的標記名單（按原查核順序）與上桌次序 */
export function printOf(round: K31Round) {
  const w = weekOf(round.week)
  const flagged = route31(w, expected31(w, round.fpr).keep)
  const check = flagged.slice(0, CAP)
  const files = folderFiles(round)
  return { flagged, check, files, pending: flagged.slice(CAP) }
}
function folderFiles(round: K31Round) {
  const w = weekOf(round.week)
  const flagged = route31(w, expected31(w, round.fpr).keep)
  const check = flagged.slice(0, CAP)
  const demo = w.week === 1 && round.fpr === SELLER && check.length === CAP
  return demo ? [2, 0, 3, 1, 6, 4, 5, 7, 8, 9, 10, 11, 12, 13].map((i) => check[i]) : check
}
/** 存根：只用來印紙（盲查的圈記、紅隼名單的實際結果）；身分不在這裡 */
export function stubOf(round: K31Round) {
  const { flagged, files } = printOf(round)
  const t = tally31(weekOf(round.week), files)
  return { marked: flagged.length, checked: files.length, other: t.other, found: t.found, left: t.left, pending: Math.max(0, flagged.length - CAP), oscar: t.oscar }
}
/** 結算卡前兩格：取最後完成的那一週。第一格是該週 0.2%；第二格先用同週 1%，沒加試才用該週第一張盲查存根 */
export interface K31Tile {
  label: string
  found: number
  sub: string
}
export function k31Tiles(k: K31State): [K31Tile, K31Tile] | null {
  const done = k.rounds.filter((r) => r.mark && r.take)
  const last = done.at(-1)
  if (!last) return null
  const week = last.week
  const base = done.find((r) => r.week === week && r.fpr === SELLER)
  if (!base) return null
  const stress = done.find((r) => r.week === week && r.fpr === STRESS)
  const line = (r: K31Round) => {
    const s = stubOf(r)
    return `標記 ${s.marked} 人，查完 ${s.checked} 人${s.pending ? `，${s.pending} 人未查` : ''}`
  }
  const a: K31Tile = { label: `第 ${week} 週・紅隼 0.2%`, found: stubOf(base).found, sub: line(base) }
  const b: K31Tile = stress
    ? { label: `第 ${week} 週・誤報率 1%`, found: stubOf(stress).found, sub: line(stress) }
    : { label: `第 ${week} 週・首次盲查`, found: base.blind[0]?.found ?? 0, sub: `隨機抽查 ${CAP} 人` }
  return [a, b]
}

/** 標記數決定米洛拿紙出來時說哪一句 */
export function takeBeat(marked: number): Beat {
  return marked === CAP ? 'equal' : marked > CAP ? 'overflow' : marked > 0 ? 'short' : 'empty'
}
/** 盲查結果的台詞：零人依「到目前為止第幾次零人」zero → again → paper，之後不再開口 */
export function blindBeat(d: { found: number; oscar: boolean }, zerosBefore: number): Beat | null {
  if (d.oscar) return 'blindOscar'
  if (d.found === 1) return 'one'
  if (d.found > 1) return 'several'
  return zerosBefore === 0 ? 'zero' : zerosBefore === 1 ? 'again' : zerosBefore === 2 ? 'paper' : null
}
export function blindDraw(week: number, repeat: number, code: string): BlindDraw {
  const w = weekOf(week)
  const t = tally31(w, blindQueue(w, repeat).slice(0, CAP))
  return { repeat, code, found: t.found, oscar: t.oscar }
}
export const zerosIn = (rounds: K31Round[]) => rounds.reduce((n, r) => n + r.blind.filter((b) => b.found === 0).length, 0)

/** 下一個新週次（換週一律往後，不回到看過的週） */
export const nextWeek = (rounds: K31Round[]) => Math.max(0, ...rounds.map((r) => r.week)) + 1
/** 同一週已經做過加試 */
export const stressed = (rounds: K31Round[], week: number) => rounds.some((r) => r.week === week && r.fpr === STRESS)

// ---------------------------------------------------------------- 讀檔
const str = (x: unknown): x is string => typeof x === 'string'
const okWeek = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 1 && (x as number) <= 1000000

/** 驗過的進度；壞掉的輪次從那裡截掉（之後的輪次不可信），整份不可用回 null */
export function sanitizeK31(raw: unknown): K31State | null {
  if (raw === undefined || raw === null) return initialK31()
  if (typeof raw !== 'object') return null
  const k = raw as Partial<K31State>
  if (k.v !== 1) return null
  const base = initialK31()
  const ex = (k.extras ?? {}) as Partial<K31State['extras']>
  const rounds: K31Round[] = []
  const src = Array.isArray(k.rounds) ? (k.rounds as Partial<K31Round>[]) : []
  for (let i = 0; i < src.length; i++) {
    const r = src[i]
    if (!r || typeof r !== 'object' || !okWeek(r.week) || (r.fpr !== SELLER && r.fpr !== STRESS)) break
    const prev = rounds[i - 1]
    // 第一輪是示範週 0.2%；加試只能接同週 0.2%；換週一律往後
    if (i === 0 && (r.week !== 1 || r.fpr !== SELLER)) break
    if (i > 0 && !prev.decision) break
    if (r.fpr === STRESS && (prev.week !== r.week || prev.fpr !== SELLER || stressed(rounds, r.week))) break
    if (r.fpr === SELLER && i > 0 && r.week !== nextWeek(rounds)) break
    const blind: BlindDraw[] = []
    if (r.fpr === SELLER && Array.isArray(r.blind)) {
      for (const b of r.blind as Partial<BlindDraw>[]) {
        if (!b || !Number.isSafeInteger(b.repeat) || (b.repeat as number) < 0 || !str(b.code)) break
        blind.push(blindDraw(r.week, b.repeat as number, b.code))
      }
    }
    const round: K31Round = {
      ...newRound(r.week, r.fpr),
      blind,
      blindDone: r.fpr === STRESS || (!!r.blindDone && blind.length > 0),
      mark: str(r.mark) && (r.fpr === STRESS || blind.length > 0) ? r.mark : null,
      take: null,
      folder: null,
      decision: null,
      compared: false,
    }
    round.blindDone = round.blindDone || !!round.mark
    round.take = round.mark && str(r.take) ? r.take : null
    rounds.push(round)
    if (round.take) {
      const m = foldersOf(rounds, i)
      round.folder = r.folder ? m.restore(JSON.parse(JSON.stringify(r.folder))) : null
      if (r.folder && !round.folder) round.folder = m.start
    }
    round.compared = !!r.compared && !!round.folder
    const done = round.folder?.phase === 'report'
    round.decision = done && DECISIONS.includes(r.decision as Decision) ? (r.decision as Decision) : null
    // 已經做過加試，不能再選「查千分之二」；換週之後才有下一輪
    if (round.decision === 'doubt' && (r.fpr === STRESS || stressed(rounds, r.week))) round.decision = null
    if (!round.decision) break
  }
  const heard = Array.isArray(k.heard) ? [...new Set((k.heard as unknown[]).filter(str))] : []
  const queue = Array.isArray(k.queue) ? (k.queue as Partial<Cue>[]).filter((c): c is Cue => !!c && str(c.key) && isBeat(c.beat) && !heard.includes(c.key)) : []
  const line = queue.length && Number.isSafeInteger(k.line) && (k.line as number) >= 0 && (k.line as number) < BEATS[queue[0].beat].length ? (k.line as number) : 0
  const verdict = VERDICTS.includes(k.verdict as Verdict) ? (k.verdict as Verdict) : null
  const last = rounds.at(-1)
  const ended = !!last && (last.decision === 'withdraw' || last.decision === 'probe')
  return {
    ...base,
    verdict,
    extras: { sandwich: !!ex.sandwich, askBoss: !!ex.askBoss },
    size: verdict && str(k.size) ? k.size : null,
    rounds: verdict && str(k.size) ? rounds : [],
    heard,
    queue,
    line,
    p5: ended && !!k.p5,
    ambraHold: ended && !!k.p5 && !!k.ambraHold,
    fails: Number.isSafeInteger(k.fails) && (k.fails as number) >= 0 ? (k.fails as number) : 0,
  }
}

/** 檔案室按鈕上的說明 */
export function describeK31(k: K31State): string {
  if (!k.verdict) return '工作站・紅隼'
  if (!k.size) return '工作站・每週旅客'
  const r = k.rounds.at(-1)
  if (!r) return '工作站・盲查'
  const tag = `第 ${r.week} 週${r.fpr === STRESS ? '・1%' : ''}`
  if (k.ambraHold) return '情報牆・安布拉原單'
  if (r.decision === 'withdraw' || r.decision === 'probe') return '向處長回報之後'
  if (!r.blindDone) return `${tag}・盲查存根`
  if (!r.mark) return `${tag}・照賣方數字試算`
  if (!r.take) return `${tag}・列印名單`
  const f = r.folder
  if (!f || f.phase !== 'report') return `${tag}・十四份檔案`
  return `${tag}・回報處長`
}

// ---------------------------------------------------------------- 終端
const num = (v: number[], int = false): RVal => (int ? { t: 'num', v, int: true } : { t: 'num', v })
export interface WeekRow {
  week: number
  travelers: number
}
/** 這一段終端的 travel_weeks 只有 week、travelers 兩欄（不帶舊 list_size） */
export function weeksDf(rows: WeekRow[]): RDf {
  return { t: 'df', cols: [['week', num(rows.map((r) => r.week), true)], ['travelers', num(rows.map((r) => r.travelers))]], nrow: rows.length, rows: rows.map((_, i) => i + 1) }
}
/** 匿名試算欄：只有「是不是我們的人」與這一列抽到的數，沒有編號 */
export function trialDf(w: Week31): RDf {
  return { t: 'df', cols: [['agent', { t: 'lgl', v: w.trial.agent.slice() }], ['draw', num(w.trial.draw.slice())]], nrow: w.trial.agent.length, rows: w.trial.agent.map((_, i) => i + 1) }
}
export function k31Env(rows: WeekRow[]): Map<string, RVal> {
  return new Map<string, RVal>([['travel_weeks', weeksDf(rows)]])
}
/** 終端頂部環境條 */
export function describeK31Env(env: Map<string, RVal>): string[] {
  const out: string[] = []
  const tw = env.get('travel_weeks')
  if (tw?.t === 'df') out.push(`travel_weeks (${tw.nrow}×${tw.cols.length})`)
  const n = env.get('n')
  if (n?.t === 'num' && n.v.length === 1) out.push(`n = ${Number.isInteger(n.v[0]) ? n.v[0] : n.v[0].toFixed(1)}`)
  for (const k of ['queue', 'flagged', 'check']) {
    const v = env.get(k)
    if (v?.t === 'num') out.push(`${k} [${v.v.length}]`)
  }
  const t = env.get('trial')
  if (t?.t === 'df') out.push(`trial (${t.nrow}×${t.cols.length})`)
  const keep = env.get('keep')
  if (keep?.t === 'lgl') out.push(`keep：${keep.v.filter(Boolean).length} 個 TRUE`)
  return out.slice(0, 5)
}

/** 換一批輸入把同一段程式再跑一次（拒絕寫死的答案） */
function rerun(code: string, vars: [string, RVal][]) {
  const it = new Interp(new Map(vars))
  try {
    return it.run(code) ? it : null
  } catch {
    return null
  }
}
const vecOf = (it: Interp, name: string): number[] | null => {
  const v = it.env.get(name)
  if (!v) return null
  if (v.t === 'num') return v.v
  if (v.t === 'lgl') return v.v.map(Number)
  return null
}
const sameNums = (a: number[] | null, b: number[]) => !!a && a.length === b.length && a.every((x, i) => x === b[i])

// ---------- 第一題：一週平均多少人
export function taskSize(rows: WeekRow[]): RTask {
  const mean = rows.reduce((s, r) => s + r.travelers, 0) / rows.length
  // 另一組旅客數：同樣十二週，數字不同（平均不是 3500）
  const alt = rows.map((r, i) => ({ week: r.week, travelers: r.travelers + ((i * 37) % 90) - 20 }))
  const altMean = alt.reduce((s, r) => s + r.travelers, 0) / alt.length
  return {
    id: 'ch2_k31_size',
    goal: '港口平均每週有幾名商務旅客？',
    logTitle: '十四份檔案｜每週平均旅客',
    brief: {
      title: '過去十二週 ・ 每週商務旅客',
      lines: ['travel_weeks：米洛傳來的十二週，每週一列。', '先看平常一週的規模；推演就用這個人數。'],
      fields: [
        ['week', '週次'],
        ['travelers', '商務旅客（人）'],
      ],
    },
    template: 'n <- ⟦f⟧(travel_weeks$travelers)\nn',
    blanks: [
      {
        id: 'f',
        answer: 'mean',
        chips: [
          { v: 'mean', zh: '平均（一週典型人數）' },
          { v: 'sum', zh: '加總（十二週合計）' },
          { v: 'max', zh: '最大值（最忙的一週）' },
        ],
      },
    ],
    freeStart: '# 目標：n ＝ 平常一週經過這座港口的商務旅客人數\n# 可用：travel_weeks$travelers（十二個數字）\n',
    concept: '十二週各有多少人，取它們的平均，就是「平常的一週」。',
    syntax: '對 travel_weeks$travelers 用平均函式，存進 n。',
    freshVars: [['travel_weeks', weeksDf(rows)]],
    continueLabel: '就用這個人數',
    check: (it, code) => {
      const n = vecOf(it, 'n')
      if (!n) return '把一週的人數存進 n。'
      if (n.length !== 1) return `n 有 ${n.length} 個數字。要的是一週一個數。`
      if (Math.abs(n[0] - mean * rows.length) < 1e-6) return `n 算出 ${n[0]}：這是十二週加起來。問的是一週。`
      if (Math.abs(n[0] - Math.max(...rows.map((r) => r.travelers))) < 1e-6) return `n 算出 ${n[0]}：這是最忙的那一週。`
      if (!Number.isFinite(n[0]) || Math.abs(n[0] - mean) > 1e-6) return `n 算出 ${n[0]}，和十二週的紀錄對不上。`
      const again = rerun(code ?? '', [['travel_weeks', weeksDf(alt)]])
      const m = again && vecOf(again, 'n')
      if (!m || m.length !== 1 || Math.abs(m[0] - altMean) > 1e-6) return 'n 要從 travel_weeks 算出來，換了一批週數也要對。不要直接填數字。'
      return true
    },
  }
}

// ---------- 第二題：盲查，照亂序取前十四份
export function taskBlind(week: number, repeat: number, initCode?: string): RTask {
  const w = weekOf(week)
  const queue = blindQueue(w, repeat)
  const alt = blindQueue(w, repeat + 7919)
  return {
    id: `ch2_k31_blind_${week}_${repeat}`,
    goal: '先盲查。取亂序名冊的前 14 人。',
    logTitle: `十四份檔案｜第 ${week} 週盲查`,
    brief: {
      title: '局內推演 ・ 盲查',
      lines: ['queue：這一週三千五百人，無放回打亂後的查核順序。', '一週只查得完十四份；照順序取前面那幾個。'],
      fields: [['queue', '旅客編號（亂序）']],
    },
    template: 'check <- ⟦h⟧(queue, ⟦k⟧)\ncheck',
    blanks: [
      {
        id: 'h',
        answer: 'head',
        chips: [
          { v: 'head', zh: '從頭取（照查核順序）' },
          { v: 'tail', zh: '從尾取（最後才輪到的）' },
        ],
      },
      {
        id: 'k',
        answer: '14',
        ordered: true,
        unit: '份',
        chips: [
          { v: '7', zh: '我們的人數' },
          { v: '14', zh: '兩個人一週查得完的' },
          { v: '3500', zh: '整週旅客' },
        ],
      },
    ],
    freeStart: '# 目標：check ＝ 照 queue 的順序，這一週查得完的那十四份\n# 可用：queue（3,500 個旅客編號，已打亂）\n',
    concept: '盲查不挑人：順序已經打亂，照順序查到人手用完為止。',
    syntax: '從 queue 開頭取十四個，存進 check。',
    initCode,
    freshVars: [['queue', num(queue)]],
    continueLabel: '列印',
    check: (it, code) => {
      const c = vecOf(it, 'check')
      if (!c) return '把這一週要查的編號存進 check。'
      if (c.length < queue.length && sameNums(c, queue.slice(-c.length)) && c.length) return 'check 取的是排在最後的那幾個。照查核順序，從頭取。'
      if (c.length !== CAP) return `check 有 ${c.length} 個編號。兩個人一週查得完的是十四份。`
      if (!sameNums(c, queue.slice(0, CAP))) return 'check 和 queue 開頭的十四個對不上。順序已經打亂，照順序取就好。'
      const a = rerun(code ?? '', [['queue', num(alt)]])
      if (!a || !sameNums(vecOf(a, 'check'), alt.slice(0, CAP))) return 'check 要從 queue 取出來。換一批順序也要對，不要直接抄編號。'
      return true
    },
  }
}

// ---------- 第三題：照賣方說的兩個率，逐列標記
export const MARK_RATES = { sens: 0.93 }
export function taskMark(week: number, fpr: number, initCode: string | undefined, onBackwards: () => void): RTask {
  const w = weekOf(week)
  const want = expected31(w, fpr)
  const swapped = expected31(w, MARK_RATES.sens, fpr).keep
  const alt = weekOf(week + 101)
  const altWant = expected31(alt, fpr)
  // 再亂一次列序：同一批人，換個排列也要逐列對得上
  const order = alt.trial.agent.map((_, i) => i).sort((a, b) => alt.trial.draw[(a * 7 + 3) % alt.trial.draw.length] - alt.trial.draw[(b * 7 + 3) % alt.trial.draw.length])
  const shuffled: RDf = {
    t: 'df',
    cols: [['agent', { t: 'lgl', v: order.map((i) => alt.trial.agent[i]) }], ['draw', num(order.map((i) => alt.trial.draw[i]))]],
    nrow: order.length,
    rows: order.map((_, i) => i + 1),
  }
  const shuffledKeep = order.map((i) => altWant.keep[i])
  const stress = fpr === STRESS
  return {
    id: `ch2_k31_mark_${week}_${fpr}`,
    goal: stress ? '只把一般旅客誤報率改成 1%。' : '照第五頁的兩個比率，列出紅隼會標記的人。',
    logTitle: `十四份檔案｜第 ${week} 週照賣方數字標記（誤報率 ${fpr}）`,
    brief: {
      title: stress ? '局內推演 ・ 加試' : '局內推演 ・ 紅隼',
      lines: stress
        ? ['同一週、同一批人、同樣的抽數。', '情報人員那一欄不動；一般旅客被認錯的機率改成百分之一。']
        : ['trial：同一批人重新排過列序，沒有編號。agent＝是不是我們的人；draw＝這一列抽到的數。', '抽到的數比這個人被標記的機率小，就上名單。'],
      fields: [
        ['agent', 'TRUE＝我們的人'],
        ['draw', '0～1 之間的抽數'],
      ],
    },
    template: 'p <- ifelse(trial$agent, ⟦sens⟧, ⟦fpr⟧)\nkeep <- trial$draw < p\nsum(keep)',
    blanks: [
      {
        id: 'sens',
        answer: '0.93',
        chips: [
          { v: '0.93', zh: '情報人員辨識率' },
          { v: '0.002', zh: '一般旅客誤報率' },
          ...(stress ? [{ v: '0.01', zh: '加試：一般旅客百分之一' }] : []),
        ],
      },
      {
        id: 'fpr',
        answer: String(fpr),
        chips: [
          { v: '0.002', zh: '一般旅客誤報率' },
          { v: '0.93', zh: '情報人員辨識率' },
          ...(stress ? [{ v: '0.01', zh: '加試：一般旅客百分之一' }] : []),
        ],
      },
    ],
    freeStart: stress
      ? '# 目標：keep ＝ 每一列是否被標記（TRUE／FALSE），一般旅客改用百分之一\n# 可用：trial$agent、trial$draw\n'
      : '# 目標：keep ＝ 每一列是否被紅隼標記（TRUE／FALSE）\n# 可用：trial$agent（是不是我們的人）、trial$draw（這一列的抽數）\n',
    concept: '每個人被標記的機率，看他是誰：我們的人用辨識率，一般旅客用誤報率。抽數比機率小就上名單。',
    syntax: 'ifelse 依 agent 給每一列一個機率；draw 比它小就是 TRUE。',
    initCode,
    freshVars: [['trial', trialDf(w)]],
    continueLabel: '交給米洛排序',
    probe: (it) => {
      const k = vecOf(it, 'keep')
      if (k && sameNums(k, swapped.map(Number))) onBackwards()
    },
    check: (it, code) => {
      const p = vecOf(it, 'p')
      if (p) {
        if (p.length !== want.p.length || !p.every(Number.isFinite)) return 'p 要是每一列一個機率，而且都是有限的數。'
        if (!p.every((x, i) => Math.abs(x - want.p[i]) < 1e-9)) {
          const keep = vecOf(it, 'keep')
          if (keep && sameNums(keep, swapped.map(Number))) return '兩個率放反了：九成三給了一般旅客。'
          return 'p 和每一列該有的機率對不上。我們的人用辨識率，一般旅客用誤報率。'
        }
      }
      const keep = it.env.get('keep')
      if (!keep) return '把每一列是否上名單存進 keep（TRUE／FALSE），不是只算總數。'
      if (keep.t !== 'lgl') return 'keep 要是一整欄 TRUE／FALSE。'
      if (keep.v.length !== want.keep.length) return `keep 有 ${keep.v.length} 列，trial 有 ${want.keep.length} 列。`
      if (keep.v.every((b, i) => b === swapped[i])) return '兩個率放反了：九成三給了一般旅客。'
      if (!keep.v.every((b, i) => b === want.keep[i])) return 'keep 和逐列該有的結果對不上。抽數比機率小才上名單。'
      const a = rerun(code ?? '', [['trial', trialDf(alt)]])
      const ak = a?.env.get('keep')
      if (!ak || ak.t !== 'lgl' || !ak.v.every((b, i) => b === altWant.keep[i])) return 'keep 要從 trial 算出來；換一批抽數也要對。'
      const s = rerun(code ?? '', [['trial', shuffled]])
      const sk = s?.env.get('keep')
      if (!sk || sk.t !== 'lgl' || !sk.v.every((b, i) => b === shuffledKeep[i])) return 'keep 要逐列跟著 trial 走；列序換過也要對。'
      return true
    },
  }
}

// ---------- 第四題：照米洛排好的順序，取查得完的那幾份
export function taskTake(round: K31Round, initCode?: string): RTask {
  const { flagged } = printOf(round)
  const altLong = route31(weekOf(round.week + 211), expected31(weekOf(round.week + 211), STRESS).keep)
  const altShort = flagged.slice(0, Math.min(5, flagged.length))
  return {
    id: `ch2_k31_take_${round.week}_${round.fpr}`,
    goal: '按名單順序取件，最多 14 份。',
    logTitle: `十四份檔案｜第 ${round.week} 週取出要查的檔案`,
    brief: {
      title: '局內推演 ・ 取件',
      lines: ['flagged：被標記的人，照原來的查核順序排好。', '照順序取；名單不到十四份就只查名單上的人。'],
      fields: [['flagged', '被標記的旅客編號']],
    },
    template: 'check <- ⟦h⟧(flagged, ⟦k⟧)\ncheck',
    blanks: [
      {
        id: 'h',
        answer: 'head',
        chips: [
          { v: 'head', zh: '從頭取（照查核順序）' },
          { v: 'tail', zh: '從尾取（最後才輪到的）' },
        ],
      },
      {
        id: 'k',
        answer: '14',
        ordered: true,
        unit: '份',
        chips: [
          { v: '7', zh: '我們的人數' },
          { v: '14', zh: '兩個人一週查得完的' },
          { v: '3500', zh: '整週旅客' },
        ],
      },
    ],
    freeStart: '# 目標：check ＝ 名單上這一週查得完的那幾份（最多十四份）\n# 可用：flagged（被標記的旅客編號，照查核順序）\n',
    concept: '人手只有那麼多：名單再長，一週也只查得完十四份；不到十四份就全查。',
    syntax: '和盲查同一種寫法，換成 flagged。',
    initCode,
    freshVars: [['flagged', num(flagged)]],
    continueLabel: '列印',
    check: (it, code) => {
      const c = vecOf(it, 'check')
      if (!c) return '把要查的編號存進 check。'
      if (c.some((x) => !Number.isFinite(x))) return 'check 裡有空位。名單不到十四份就只查名單上的人，不要補。'
      const want = flagged.slice(0, CAP)
      if (c.length && c.length === want.length && sameNums(c, flagged.slice(-c.length)) && !sameNums(c, want)) return 'check 取的是名單最後面的幾份。照查核順序，從頭取。'
      if (c.length !== want.length) return `check 有 ${c.length} 份；這一週查得完的是 ${want.length} 份。`
      if (!sameNums(c, want)) return 'check 和名單開頭對不上。照米洛排好的順序取。'
      const a = rerun(code ?? '', [['flagged', num(altLong)]])
      const s = rerun(code ?? '', [['flagged', num(altShort)]])
      if (!a || !sameNums(vecOf(a, 'check'), altLong.slice(0, CAP))) return 'check 要從 flagged 取出來；換一份名單也要對。'
      if (!s || !sameNums(vecOf(s, 'check'), altShort)) return '名單不到十四份的時候，就只查名單上的人。'
      return true
    },
  }
}

// ---------------------------------------------------------------- 結算：重建虛擬輸入，接回 sp2_session.R
export function k31Chunks(k: K31State): LogChunk[] {
  const out: LogChunk[] = []
  if (k.size) out.push({ title: '十四份檔案｜每週平均旅客', code: k.size })
  for (const r of k.rounds) {
    if (!r.mark || !r.take) continue
    const w = weekOf(r.week)
    const repeats = r.blind.map((b) => b.repeat)
    out.push({
      title: `十四份檔案｜第 ${r.week} 週${r.fpr === STRESS ? ' 加試誤報率 1%' : ' 盲查與照賣方數字（誤報率 0.2%）'}`,
      code: replay31(w, r.fpr, repeats, r.mark, r.take, r.blind.map((b) => b.code)),
    })
  }
  return out
}

// ---------------------------------------------------------------- 翻開來的檔案（只在打開那一份之後才排印）
const JOBS = [
  '五金貿易公司採購',
  '保險公估人',
  '船運公司調度',
  '紡織品進口商',
  '醫療器材維修',
  '葡萄酒經銷',
  '會計師事務所查帳員',
  '印刷機械業務',
  '冷凍水產批發',
  '建材公司估價',
  '旅行社領隊',
  '製藥廠業務',
  '港務顧問',
  '家具展覽商',
  '電報公司技師',
  '咖啡豆進口商',
]
const TRIPS = ['每月一趟，住港區', '每季兩趟，住舊城', '每週往返，當天回', '每月兩趟，住車站附近', '不定期，住飯店頂樓', '每月一趟，週末回']
/** 第 1 週的兩份示範檔，臉與身分固定 */
const FIXED: Record<string, { job: string; trip: string }> = {
  '1|269': { job: '牙科器材公司業務', trip: '每月兩趟' },
  // 換身分的事留給米洛對照之後說（K088）；往來欄沒資料就不印
  '1|3146': { job: '鐘錶進口商', trip: '' },
}
export function identity31(week: number, id: number) {
  const f = FIXED[`${week}|${id}`]
  if (f) return f
  const h = Math.imul(id, 2654435761) >>> 0
  return { job: JOBS[h % JOBS.length], trip: TRIPS[(h >>> 7) % TRIPS.length] }
}
/** A96 旅客照（四欄五列）：首兩格綁第 1 週 269、3146；其餘按同週出現的編號依序給格，兩種率看到同一張臉；沒格就用收據 */
export function faceCell31(week: number, id: number): number | null {
  if (week === 1 && id === 269) return 0
  if (week === 1 && id === 3146) return 1
  const w = weekOf(week)
  const seen: number[] = []
  for (const fpr of [SELLER, STRESS]) {
    for (const x of folderFiles(newRound(week, fpr))) if (!seen.includes(x) && x !== w.staff[0] && !(week === 1 && (x === 269 || x === 3146))) seen.push(x)
  }
  const i = seen.indexOf(id)
  const first = week === 1 ? 2 : 0
  return i >= 0 && first + i < 20 ? first + i : null
}

/** 格位落在哪一張圖：A96 四欄五列；第 05、10、12、13、14、17、19 格換成 A96b（四欄兩列）的 01～07，08 備用 */
const A96B_SWAP = [5, 10, 12, 13, 14, 17, 19]
export function faceSheet31(cell: number) {
  const k = A96B_SWAP.indexOf(cell + 1)
  return k >= 0 ? { sheet: 'A96b' as const, cols: 4, rows: 2, col: k % 4, row: Math.floor(k / 4) } : { sheet: 'A96' as const, cols: 4, rows: 5, col: cell % 4, row: Math.floor(cell / 4) }
}

export { CAP, SELLER, STRESS, K31_R }
