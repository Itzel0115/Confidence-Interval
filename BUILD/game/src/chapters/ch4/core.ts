// CH4 兩位阿爾托博士・核心規則（與 BUILD/stats_py/sp4_model.py 同一套公式，逐條移植）：
// 1. SP4A 說明會狀態機（Phase H：S／D／E、詞塊評級、表格停留時間、撤離餘裕）
// 2. 子午線號 39 格 HMM 前向濾波（追兵機率雲、路線三分鐘內被發現機率）
// 3. 港區固定種子追逐（對數常態路段、開合橋、甲乙兩車、纜車月台）
// 4. 章末評級與習慣計數（習慣只寫入 localStorage，任何畫面都不顯示）

// ============================================================================ 共用
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const pad2 = (n: number) => String(n).padStart(2, '0')
/** 21:00 起算秒數 → HH:MM:SS */
export function hhmmss(sec21: number): string {
  const t = Math.round(sec21) + 21 * 3600
  return `${pad2(Math.floor(t / 3600) % 24)}:${pad2(Math.floor((t % 3600) / 60))}:${pad2(t % 60)}`
}
export const hhmm = (sec21: number) => hhmmss(sec21).slice(0, 5)
/** 22:00 起算分鐘 → HH:MM:SS */
export function clock22(min22: number): string {
  return hhmmss(3600 + Math.round(min22 * 60))
}
export const sec21 = (hh: number, mm: number, ss = 0) => (hh - 21) * 3600 + mm * 60 + ss

// ============================================================================ 1. SP4A
export type Win = 'B1' | 'B4' | 'B6' | 'B7' | 'B10' | 'B5W'
export type ChipPick = [number, number, number] | 'timeout'
export type Grade5 = 'precise' | 'soft' | 'hard' | 'half' | 'wrong' | 'wrong2' | 'timeout'

interface ChipRule {
  A: ('ok' | 'half' | 'wrong')[]
  N: ('ok' | 'half' | 'wrong')[]
  H: number[]
  target: number[]
  pair: Record<number, number> | null
}
export const CHIP_RULES: Record<Win, ChipRule> = {
  B1: { A: ['ok', 'half', 'wrong'], N: ['ok', 'half', 'wrong'], H: [1, 0, 2], target: [1], pair: null },
  B4: { A: ['ok', 'ok', 'wrong'], N: ['ok', 'ok', 'wrong'], H: [0, 1, 2], target: [0], pair: { 1: 2, 2: 1 } },
  B6: { A: ['ok', 'wrong', 'half'], N: ['ok', 'ok', 'wrong'], H: [0, 1, 2], target: [0], pair: null },
  B7: { A: ['ok', 'wrong', 'ok'], N: ['ok', 'ok', 'half'], H: [1, 0, 2], target: [1], pair: null },
  B10: { A: ['ok', 'wrong', 'wrong'], N: ['ok', 'ok', 'wrong'], H: [1, 2, 0], target: [1, 2], pair: null },
  B5W: { A: ['ok', 'wrong', 'ok'], N: ['ok', 'ok', 'wrong'], H: [1, 0, 1], target: [0, 1, 2], pair: null },
}

/** a, n, h ∈ {1, 2, 3} */
export function gradeChips(win: Win, a: number, n: number, h: number): Exclude<Grade5, 'timeout'> {
  const c = CHIP_RULES[win]
  const ca = c.A[a - 1]
  const cn = c.N[n - 1]
  if (ca === 'wrong' || cn === 'wrong') return 'wrong'
  if (ca === 'half' || cn === 'half' || (c.pair && c.pair[a] !== n)) return 'half'
  const w = c.H[h - 1]
  if (c.target.includes(w)) return 'precise'
  const hi = Math.max(...c.target)
  const lo = Math.min(...c.target)
  const d = w > hi ? w - hi : w - lo
  return d === 1 ? 'soft' : d === -1 ? 'hard' : 'wrong2'
}
/** 保留語份量 → 語氣刻度（0 硬、1 穩、2 軟） */
export const WEIGHT_ZH = ['硬', '穩', '軟'] as const
export const hedgeWeight = (win: Win, h: number) => CHIP_RULES[win].H[h - 1]

export type AskWin = 'B1' | 'B2' | 'B4' | 'B5' | 'B6' | 'B7' | 'qa_start' | 'wait'
export interface Sp4aPlan {
  B1?: ChipPick
  B2?: 'counter' | 'grace' | 'explain' | 'timeout'
  roc?: 'press' | 'timeout'
  B4?: ChipPick
  B5?: 'you' | 'word' | 'timeout' | [number, number, number]
  B6?: ChipPick
  B7?: ChipPick
  B10?: ChipPick
  mangle_b7?: 'better' | 'ok' | 'fail'
  ask?: AskWin
  early_asks?: string[]
  qa?: 'interrupt' | 'vdb_first' | 'let_finish'
  late_ask?: number
  b9?: 'A' | 'B' | 'C'
  b9_go?: boolean
  dask_reply?: 'curve' | 'agree' | 'timeout'
  exit_dir?: 'left' | 'bookwall' | 'timeout'
  stall?: string[]
  skip_case?: boolean
  ask_seven?: boolean
  remedy_B1?: boolean
  remedy_B4?: boolean
  remedy_B5?: boolean
  force_D?: number
  /** 擷取中問「gv7_n 是什麼」（表格已開，只加 S） */
  gv7?: boolean
  /** 第二輪場四「最晚離開」那條線（21:00 起算秒）；沒有就照舊的算法（離席＝自然講完） */
  line?: number
  /** 場二有沒有告訴奧斯卡那條線 */
  told?: boolean
}
export const REFERENCE_PLAN: Required<Pick<Sp4aPlan, 'B1' | 'B2' | 'roc' | 'B4' | 'B5' | 'B6' | 'B7' | 'mangle_b7' | 'ask' | 'b9' | 'B10' | 'exit_dir'>> = {
  B1: [1, 1, 1], B2: 'grace', roc: 'press', B4: [2, 1, 1], B5: 'you', B6: [1, 1, 1], B7: [1, 1, 1], mangle_b7: 'better', ask: 'B7', b9: 'A', B10: [1, 1, 1], exit_dir: 'left',
}

export interface Sp4aResult {
  S: number
  D: number
  E: number
  open: string | null
  open_sec: number | null
  H: number | null
  capture: 'FULL' | 'PARTIAL' | null
  rows: number | null
  wrap: string | null
  wrap_sec: number | null
  margin: 0 | 1 | 2
  precise: number
  windows: number
  wrong: number
  log: string[]
  cap_sec: number | null
  S_open: number
  D_open: number
  E_open: number
  refused: boolean
  /** 停在哪一拍（stopAt 時） */
  at: string
  /** 表格擋住的時段結束、夫人的問題開始 */
  block_end: number | null
  vdb_start: number | null
  b10_counted: boolean
  /** 真正的離席時間（第二輪場四）；舊存檔沒有這幾欄 */
  depart?: string
  depart_sec?: number
  depart_by?: 'done' | 'line'
  /** B9 微即時是否會出現（表格在中央站到站之後才結束） */
  b9_needed: boolean
}

const BEAT_END: Record<string, number> = { B1: sec21(21, 14), B2: sec21(21, 16), B4: sec21(21, 25), B5: sec21(21, 31), B6: sec21(21, 38), B7: sec21(21, 43) }
export const T_ARRIVAL = sec21(21, 47)
export const T_GANG = sec21(21, 58)

class St {
  S = 25
  D = 30
  E = 0
  soft = 0
  aalto = false
  refused = false
  precise = 0
  wrong = 0
  windows = 0
  offset = 0
  open_t: number | null = null
  block_end: number | null = null
  H: number | null = null
  cap_sec: number | null = null
  rows: number | null = null
  capture: 'FULL' | 'PARTIAL' | null = null
  snap: [number, number, number] = [0, 0, 0]
  log: string[] = []
  add(dS = 0, dD = 0, dE = 0) {
    this.S = clamp(this.S + dS, 0, 95)
    this.D = clamp(this.D + dD, 0, 95)
    this.E = clamp(this.E + dE, 0, 5)
  }
}
function softHit(st: St) {
  st.soft += 1
  if (st.soft === 2 && !st.aalto) {
    st.aalto = true
    st.add(5, 0, -1)
    st.log.push('aalto_line')
  }
}
function applyGrade(st: St, win: string, g: Grade5, remedy?: boolean | null) {
  st.windows += 1
  if (g === 'precise') {
    st.precise += 1
    st.add(-3, 0, 1)
  } else if (g === 'soft') {
    st.add(0, 0, -1)
    softHit(st)
  } else if (g === 'hard') st.add(5)
  else if (g === 'half') st.add(2)
  else if (g === 'wrong' || g === 'wrong2') {
    st.wrong += 1
    st.add(10, 8)
    if (g === 'wrong2') softHit(st)
    if (remedy) st.add(-5)
  } else if (g === 'timeout') st.add(6, 3)
  st.log.push(`${win}:${g}`)
}
function openTable(st: St, askT: number, dask: Sp4aPlan['dask_reply']) {
  st.open_t = askT + 60
  st.block_end = askT + 240
  st.snap = [st.S, st.D, st.E]
  let H = clamp(240 - 3 * st.S, 30, 240)
  if (st.D >= 60) {
    if (dask === 'curve') {
      H -= 10
      st.add(0, 5)
    } else if (dask === 'agree') H = Math.min(H, 40)
    else st.add(0, 10)
  }
  st.H = H
  st.cap_sec = Math.max(0, Math.min(H, T_GANG - st.open_t))
  const prog = Math.min(1, st.cap_sec / 90)
  st.rows = Math.floor(prog * 600 + 1e-9)
  st.capture = prog >= 1 ? 'FULL' : 'PARTIAL'
}

/**
 * 與 sp4_model.sp4a_run 逐行一致；stopAt 指定時在該拍結束後回傳當下狀態（右欄對手條即時更新用）。
 * stopAt ∈ B1 / B2 / B4 / B5 / B6 / B7 / open（表格打開之前）
 */
export function sp4aRun(plan: Sp4aPlan = {}, stopAt?: 'B1' | 'B2' | 'B4' | 'B5' | 'B6' | 'B7' | 'open'): Sp4aResult {
  const p: Sp4aPlan = { ...REFERENCE_PLAN, ...plan }
  const st = new St()
  const stalls = new Set(p.stall ?? [])
  const early = new Set(p.early_asks ?? [])
  let vdbStart: number | null = null
  let b10Counted = true
  let b9Needed = false
  const snapshot = (at: string, wrap: number | null = null, margin: 0 | 1 | 2 = 0, dep: { sec: number; by: 'done' | 'line' } | null = null): Sp4aResult => ({
    S: st.S, D: st.D, E: st.E, open: st.open_t !== null ? hhmmss(st.open_t) : null, open_sec: st.open_t, H: st.H, capture: st.capture, rows: st.rows,
    wrap: wrap !== null ? hhmmss(wrap) : null, wrap_sec: wrap, margin, precise: st.precise, windows: b10Counted ? 7 : 6, wrong: st.wrong, log: [...st.log],
    cap_sec: st.cap_sec, S_open: st.snap[0], D_open: st.snap[1], E_open: st.snap[2], refused: st.refused, at, block_end: st.block_end, vdb_start: vdbStart,
    b10_counted: b10Counted, b9_needed: b9Needed,
    ...(dep ? { depart: hhmmss(dep.sec), depart_sec: dep.sec, depart_by: dep.by } : {}),
  })

  const chipWindow = (win: 'B1' | 'B4' | 'B6' | 'B7') => {
    const v = p[win]!
    if (stalls.has(win)) {
      st.add(5)
      st.offset += 60
    }
    if (v === 'timeout') {
      applyGrade(st, win, 'timeout')
      return
    }
    const [a, n, h] = v
    const g = gradeChips(win, a, n, h)
    const remedy = (win === 'B1' || win === 'B4') && g === 'wrong' && (win === 'B4' || n === 3) ? !!p[`remedy_${win}` as 'remedy_B1'] : null
    applyGrade(st, win, g, remedy)
    if (win === 'B4' && g === 'precise' && a === 2 && h === 1) st.add(0, -10)
    if (win === 'B7') {
      if (g === 'wrong') st.add(0, -5)
      if (n === 1) {
        const m = p.mangle_b7 ?? 'better'
        if (m === 'better') st.add(-3)
        else if (m === 'fail') st.add(10, 8)
      }
    }
  }
  const maybeAsk = (win: 'B1' | 'B2' | 'B4' | 'B5' | 'B6' | 'B7') => {
    if (early.has(win) && st.open_t === null) {
      if (win === 'B1' || win === 'B2' || win === 'B4' || (win === 'B5' && st.E < 4) || (win === 'B6' && st.E < 3)) {
        st.add(25)
        st.refused = true
        st.log.push(`refused@${win}`)
        return
      }
    }
    if (p.ask !== win || st.open_t !== null) return
    const end = BEAT_END[win] + st.offset
    if (win === 'B1' || win === 'B2' || win === 'B4') {
      st.add(25)
      st.refused = true
      return
    }
    if (win === 'B5' || win === 'B6') {
      if (st.E >= (win === 'B5' ? 4 : 3)) {
        st.add(10)
        openTable(st, end, p.dask_reply)
        st.offset += 240
      } else {
        st.add(25)
        st.refused = true
      }
      return
    }
    if (st.E >= 3) {
      st.add(0, 5)
      openTable(st, end, p.dask_reply)
      st.offset += 240
    } else {
      st.log.push('b7_declined')
      p.ask = 'wait'
      p.qa = p.qa ?? 'interrupt'
    }
  }

  chipWindow('B1')
  maybeAsk('B1')
  if (stopAt === 'B1') return snapshot('B1')
  if (stalls.has('B2')) {
    st.add(5)
    st.offset += 60
  }
  const b2 = p.B2!
  st.windows += 1
  if (b2 === 'counter' || b2 === 'grace') {
    st.precise += 1
    st.add(-3, b2 === 'counter' ? 15 : 5, 1)
    if (p.roc === 'timeout') st.add(2)
  } else if (b2 === 'explain') {
    st.add(0, 5, -1)
    softHit(st)
  } else st.add(2, -5)
  st.log.push(`B2:${b2}`)
  maybeAsk('B2')
  if (stopAt === 'B2') return snapshot('B2')
  chipWindow('B4')
  maybeAsk('B4')
  if (stopAt === 'B4') return snapshot('B4')
  const b5 = p.B5!
  st.windows += 1
  if (b5 === 'you' || b5 === 'word') {
    st.precise += 1
    st.add(-3, 0, 2)
  } else if (b5 === 'timeout') st.add(2)
  else {
    const g = gradeChips('B5W', b5[0], b5[1], b5[2])
    if (g === 'wrong') {
      st.wrong += 1
      st.add(10, 8)
      if (p.remedy_B5) st.add(-5)
    } else st.add(5)
  }
  st.log.push(`B5:${typeof b5 === 'string' ? b5 : 'scripted'}`)
  maybeAsk('B5')
  if (stopAt === 'B5') return snapshot('B5')
  if (p.skip_case) {
    st.add(5)
    if (st.E >= 2) st.offset -= 240
  }
  chipWindow('B6')
  if (p.ask_seven) {
    st.add(5)
    st.offset += 60
  }
  maybeAsk('B6')
  if (stopAt === 'B6') return snapshot('B6')
  chipWindow('B7')
  maybeAsk('B7')
  if (stopAt === 'B7') return snapshot('B7')
  const qa = BEAT_END.B7 + st.offset
  let b9 = p.b9 ?? 'A'
  if (p.b9_go && b9 === 'C') b9 = 'A'
  const qaCost = (interrupt: boolean) => (st.E < 3 ? 10 : 0) + (st.refused ? 10 : 0) + (interrupt && st.E >= 3 ? 5 : 0)
  if (st.open_t === null) {
    if (stopAt === 'open') return snapshot('open')
    if (p.ask === 'qa_start') {
      st.add(qaCost(false), 5)
      openTable(st, qa, p.dask_reply)
    } else {
      st.add(0, -10)
      const pellEnd = qa + 360
      const mode = p.qa ?? 'let_finish'
      if (mode === 'interrupt' && qa + 180 <= T_ARRIVAL && T_ARRIVAL < pellEnd) {
        st.add(qaCost(true), 5)
        openTable(st, T_ARRIVAL, p.dask_reply)
      } else if (mode === 'interrupt') {
        st.add(qaCost(true), 5)
        openTable(st, Math.max(T_ARRIVAL, qa + 180), p.dask_reply)
      } else if (mode === 'vdb_first') {
        vdbStart = pellEnd
        st.add(15)
        const askT = p.late_ask ?? vdbStart + 180
        st.add(qaCost(false))
        openTable(st, askT, p.dask_reply)
      } else {
        const askT = p.late_ask ?? pellEnd
        st.add(qaCost(false))
        openTable(st, askT, p.dask_reply)
      }
      b9 = 'A'
    }
  } else if (stopAt === 'open') return snapshot('open')
  if (p.gv7) st.add(15)
  const tb = st.block_end!
  let wrap: number
  let askB10 = true
  if (vdbStart !== null) {
    wrap = Math.max(tb, vdbStart + 180)
  } else if (tb < T_ARRIVAL) {
    wrap = tb + 180
  } else {
    b9Needed = true
    if (b9 === 'A') {
      wrap = Math.max(tb, T_ARRIVAL) + 180
    } else if (b9 === 'B') {
      st.add(0, -10)
      wrap = Math.max(tb, T_ARRIVAL) + 360
    } else {
      wrap = Math.max(tb, T_ARRIVAL)
      askB10 = false
    }
  }
  // 第二輪場四「最晚離開照線走」（製作人選甲）：告訴過奧斯卡，線一到就走；沒告訴，晚 2 分鐘才走得了。
  // 擷取進行中不打斷（不早於擷取結束），也不晚於自然講完。夫人的問題（自然講完前 3 分鐘開始）還沒問就到線：跳過提詞，照「直接收尾」計分。
  let depart = wrap
  let departBy: 'done' | 'line' = 'done'
  if (p.line !== undefined) {
    const line = p.line + (p.told ? 0 : 120)
    if (line < wrap) {
      const capEnd = st.open_t! + st.cap_sec!
      depart = Math.min(wrap, Math.max(line, capEnd))
      departBy = depart < wrap ? 'line' : 'done'
      if (askB10 && depart <= wrap - 180) askB10 = false
    }
  }
  if (askB10) b10(st, p)
  else b10Counted = false
  if (p.force_D !== undefined) st.D = p.force_D
  let margin: 0 | 1 | 2 = depart > T_GANG ? 0 : depart <= sec21(21, 50) ? 2 : depart <= sec21(21, 55) ? 1 : 0
  if (st.D >= 80 && p.exit_dir !== 'bookwall') margin = Math.max(0, margin - 1) as 0 | 1 | 2
  return snapshot('end', wrap, margin, { sec: depart, by: departBy })
}
function b10(st: St, p: Sp4aPlan) {
  const v = p.B10 ?? [1, 1, 1]
  if (v === 'timeout') {
    applyGrade(st, 'B10', 'timeout')
    return
  }
  const [a, n, h] = v
  const g = gradeChips('B10', a, n, h)
  applyGrade(st, 'B10', g)
  if (h === 1 && g === 'precise') st.add(-3)
}

/** 對手神情（零冰冷數字）：平靜 < 40 ≤ 打量 < 70 ≤ 冷下來 */
export const faceOf = (v: number) => (v >= 70 ? '冷下來' : v >= 40 ? '打量' : '平靜')
export const postureOf = (E: number) => (E >= 4 ? '身體前傾' : E >= 2 ? '雙手扶台' : '靠講台')

// ============================================================================ 2. 子午線號 HMM
export const PURSUERS = ['ring', 'flat', 'scarf', 'glove'] as const
export type Pursuer = (typeof PURSUERS)[number]
/** 上校的四個手下：畫面上的叫法（場五） */
export const PURSUER_ZH: Record<Pursuer, string> = { ring: '戴戒指的', flat: '平頭的', scarf: '戴圍巾的', glove: '戴灰手套的' }
/** 圖例那一行小字：奧斯卡第一次在哪裡看到他（場一 022） */
export const PURSUER_SEEN: Record<Pursuer, string> = { ring: '跟在少校後面', flat: '登船口', scarf: '賭場門口', glove: '六層套房' }
const W_LANE: Record<string, number> = { P: 1.0, X: 0.6, C: 0.3 }
const DET_LANE: Record<string, number> = { P: 0.5, X: 0.8, C: 0.9 }
export const NODES: string[] = (() => {
  const out: string[] = []
  for (let d = 4; d <= 8; d++) for (const s of 'FMA') out.push(`${d}P${s}`)
  for (let d = 2; d <= 8; d++) for (const s of 'FMA') out.push(`${d}C${s}`)
  return [...out, '6X', '5X', '3X']
})()
export const EDGES: [string, string][] = (() => {
  const E: [string, string][] = []
  for (let d = 4; d <= 8; d++) E.push([`${d}PF`, `${d}PM`], [`${d}PM`, `${d}PA`])
  for (let d = 2; d <= 8; d++) E.push([`${d}CF`, `${d}CM`], [`${d}CM`, `${d}CA`])
  for (let d = 4; d < 8; d++) E.push([`${d}PM`, `${d + 1}PM`])
  for (let d = 2; d < 8; d++) E.push([`${d}CF`, `${d + 1}CF`], [`${d}CA`, `${d + 1}CA`])
  for (let d = 4; d <= 8; d++) for (const s of 'FMA') E.push([`${d}P${s}`, `${d}C${s}`])
  E.push(['6X', '6PM'])
  for (const s of 'FMA') E.push(['5X', `5P${s}`])
  E.push(['3X', '3CA'], ['3X', '5X'])
  return E
})()
const IDX: Record<string, number> = Object.fromEntries(NODES.map((n, i) => [n, i]))
const NB: Record<string, string[]> = Object.fromEntries(NODES.map((n) => [n, [] as string[]]))
for (const [a, b] of EDGES) {
  NB[a].push(b)
  NB[b].push(a)
}
export const laneOf = (n: string) => (n.endsWith('X') ? 'X' : n[1])
const TM: number[][] = NODES.map((n) => {
  const row = new Array(39).fill(0)
  const w: [string, number][] = [[n, 1.0], ...NB[n].map((j) => [j, W_LANE[laneOf(j)]] as [string, number])]
  const tot = w.reduce((s, [, v]) => s + v, 0)
  for (const [j, v] of w) row[IDX[j]] += v / tot
  return row
})
export type Belief = number[]
const point = (n: string): Belief => NODES.map((m) => (m === n ? 1 : 0))
function push(b: Belief, k = 1): Belief {
  let x = b
  for (let s = 0; s < k; s++) {
    const y = new Array(39).fill(0)
    for (let i = 0; i < 39; i++) {
      if (!x[i]) continue
      const r = TM[i]
      for (let j = 0; j < 39; j++) y[j] += x[i] * r[j]
    }
    x = y
  }
  return x
}
const norm = (b: Belief) => {
  const s = b.reduce((a, v) => a + v, 0)
  return b.map((v) => v / s)
}
const visibleSet = (cell: string) => [cell, ...NB[cell].filter((j) => laneOf(j) === laneOf(cell) && j[0] === cell[0])]
function obsNeg(b: Belief, cell: string): Belief {
  const x = [...b]
  for (const c of visibleSet(cell)) x[IDX[c]] *= 0.1
  return norm(x)
}
function obsReport(b: Belief, cell: string, acc: number): Belief {
  const L = new Array(39).fill(0)
  L[IDX[cell]] = acc
  for (const j of NB[cell]) L[IDX[j]] = (1 - acc) / NB[cell].length
  return norm(b.map((v, i) => v * L[i]))
}
const CAMS: Record<string, string[]> = { cam6: ['6PF', '6PM', '6PA'], casino: ['5PF', '5PM', '5PA'], deck5: ['5X'], gangway: ['4PF', '4PM', '4PA'] }
function obsCctv(b: Belief, cover: string[], seen: string | null): Belief {
  if (seen !== null) return point(seen)
  const x = [...b]
  for (const c of cover) x[IDX[c]] *= 0.05
  return norm(x)
}
export const ROUTES: Record<string, string[]> = {
  P1_staff: ['7CA', '6CA', '5CA'], P1_public: ['7PM', '6PM', '5PM'], P2_down: ['6CA', '5CA'], P2_up: ['8CA', '8CA', '7CA', '6CA', '5CA'],
  P3_casino: ['5PA', '5PA', '5X', '3X'], P3_alley: ['5CM', '5CF', '4CF', '3CF'], P4_supply: ['3CA', '2CA', '2CM'], P4_gangway: ['3CA', '4CA', '4PA', '4PM'], P4_pilot: ['5X', '5PM', '6PM', '6X'],
}
const GT_POS: Record<Pursuer, string[]> = {
  ring: ['5PM', '6PM', '7PM', '7PA', '7CA', '6CA', '5CA', '5PA', '5PM', '5PM', '4PM', '4PM', '4PM', '4PM', '4PM'],
  flat: ['4PM', '4PM', '4PA', '4CA', '4CA', '5CA', '6CA', '7CA', '7PA', '7PM', '6PM', '5PM', '4PM', '4PM', '4PM'],
  scarf: ['5PF', '5PF', '5PM', '5PM', '5PF', '5PM', '5PM', '5PM', '5PA', '5X', '5X', '5PA', '5PM', '4PM', '4PM'],
  glove: ['6PA', '6PA', '6PA', '6PM', '5PM', '4PM', '4PM', '4PM', '4PM', '4PM', '4PM', '4PM', '4PM', '4PM', '4PM'],
}
const RING_START: Record<number, string> = { 0: '7PM', 1: '6PM', 2: '5PM' }
const START: Record<Exclude<Pursuer, 'ring'>, string> = { flat: '4PM', scarf: '5PF', glove: '6PA' }
export function gtPos(p: Pursuer, step: number, margin = 2): string {
  if (p === 'ring' && step <= 1) return ({ 0: ['7PM', '7PM'], 1: ['6PM', '7PM'], 2: ['5PM', '6PM'] } as Record<number, string[]>)[margin][step]
  return GT_POS[p][Math.min(step, 14)]
}
export type Beliefs = Record<Pursuer, Belief>
const mapB = (bs: Beliefs, f: (b: Belief, p: Pursuer) => Belief): Beliefs => Object.fromEntries(PURSUERS.map((p) => [p, f(bs[p], p)])) as Beliefs
export function camSeen(cam: string, step: number, margin = 2): Record<Pursuer, string | null> {
  const cover = CAMS[cam]
  return Object.fromEntries(PURSUERS.map((p) => [p, cover.includes(gtPos(p, step, margin)) ? gtPos(p, step, margin) : null])) as Record<Pursuer, string | null>
}
export function applyCam(bs: Beliefs, cam: string, step: number, margin = 2): Beliefs {
  const seen = camSeen(cam, step, margin)
  return mapB(bs, (b, p) => obsCctv(b, CAMS[cam], seen[p]))
}
export function beliefP1(margin = 2): Beliefs {
  const starts: Record<Pursuer, string> = { ...START, ring: RING_START[margin] }
  return mapB({ ring: [], flat: [], scarf: [], glove: [] }, (_, p) => {
    let b = push(point(starts[p]), 2)
    b = obsNeg(b, '7PA')
    b = push(b)
    b = obsNeg(b, '7PA')
    if (p === 'ring') b = margin === 2 ? obsReport(b, '6PM', 0.8) : obsReport(b, '7PM', 0.95)
    return b
  })
}
export function beliefP2(margin = 2): Beliefs {
  const bs = mapB(beliefP1(margin), (b) => push(b))
  bs.glove = obsReport(bs.glove, '6PA', 0.8)
  if (margin === 2) bs.ring = obsReport(bs.ring, '7PM', 0.8)
  return bs
}
export function beliefP3(margin = 2, casinoCam = false, misdiag = false): Beliefs {
  let bs = mapB(beliefP2(margin), (b) => obsNeg(push(b), '6CA'))
  bs = mapB(bs, (b) => obsNeg(push(b), '5CA'))
  bs.flat = obsReport(bs.flat, '4CA', 0.8)
  if (casinoCam) bs = applyCam(bs, 'casino', 4, margin)
  if (misdiag) bs = mapB(bs, (b) => obsNeg(push(b), '5CA'))
  return bs
}
export function beliefP4(margin = 2, casinoCam = false, via: 'P3_casino' | 'P3_alley' = 'P3_casino', misdiag = false): Beliefs {
  let bs = beliefP3(margin, casinoCam, misdiag)
  ROUTES[via].forEach((cell, k) => {
    bs = mapB(bs, (b) => push(b))
    if (k === 0 && via === 'P3_casino') bs.scarf = obsReport(bs.scarf, '5PM', 0.95)
    bs = mapB(bs, (b) => obsNeg(b, cell))
  })
  return bs
}
export function routeRisk(bs: Beliefs, route: string[]): Record<Pursuer | 'total', number> {
  const out = {} as Record<Pursuer | 'total', number>
  let survAll = 1
  for (const p of PURSUERS) {
    let b = bs[p]
    for (const c of route) {
      b = push(b)
      b = b.map((v, i) => (i === IDX[c] ? v * (1 - DET_LANE[laneOf(c)]) : v))
    }
    const s = b.reduce((a, v) => a + v, 0)
    out[p] = 1 - s
    survAll *= s
  }
  out.total = 1 - survAll
  return out
}
export const CAM_COVER = CAMS

/** 船內四個決定加上斷訊診斷，累積的被看見次數（kSpot）與延誤（dDelay）。站太久另計。 */
export interface ShipPicks {
  p1: 'alley' | 'second' | 'side'
  p2: 'down' | 'up'
  diag: 'bulkhead' | 'wait' | 'other'
  p4: 'supply' | 'gangway' | 'pilot'
}
export function shipTally(c: Partial<ShipPicks>): { spot: number; delay: number } {
  const k = { spot: 0, delay: 0 }
  if (c.p1 === 'side') {
    k.spot += 1
    k.delay += 1
  }
  if (c.p2 === 'up') k.delay += 3
  if (c.diag === 'other') {
    k.spot += 1
    k.delay += 1
  }
  if (c.p4 === 'gangway') k.spot += 1
  if (c.p4 === 'pilot') {
    k.spot += 1
    k.delay += 2
  }
  return k
}

// ============================================================================ 3. 港區追逐（固定種子）
export const M_RAIN = 1.3
export const S_RAIN = 1.5
export const D_MU = 6
export const D_SD = 2
export const D_MIN = 1
export const SEGS: Record<string, [string, string, number, number, number, number]> = {
  e1a: ['G', 'Y', 3.0, 0.12, 0.85, 0.412], e1b: ['G', "Y'", 2.5, 0.1, 0.85, 0.25], e2a: ['Y', 'S', 4.0, 0.12, 0.85, 0.887], e2b: ["Y'", 'S', 4.0, 0.1, 0.85, 0.25],
  e3: ['S', 'X', 3.0, 0.1, 0.85, 0.169], e4: ['X', 'F', 1.5, 0.08, 0.85, 0.211], e3d: ['S', 'T', 4.5, 0.12, 0.85, 0.25], eXT: ['X', 'T', 1.5, 0.1, 0.85, 0.25],
  e5a: ['F', 'H', 1.6, 0.15, 1.3, 0.249], e5b: ['F', 'H', 1.5, 0.1, 0.85, 0.25], e5c: ['T', 'H', 2.0, 0.15, 1.3, 0.25], e5d: ['T', 'H', 1.2, 0.1, 0.85, 0.25],
  e6a: ['H', 'O', 1.5, 0.12, 0.85, 0.141], e6b: ['H', 'O', 2.0, 0.12, 0.85, 0.25], e7a: ['O', 'L', 1.4, 0.15, 0.85, 0.25], e7b: ['O', 'L', 1.7, 0.12, 0.85, 0.222],
}
export const SEG_ZH: Record<string, string> = {
  e1a: '碼頭便道', e1b: '海關路', e2a: '貨櫃場出口', e2b: '海關舊倉', e3: '往開合橋', e4: '過橋到魚市', e3d: '鹽倉街往內陸', eXT: '沿水道',
  e5a: '魚市卸貨巷', e5b: '魚市街', e5c: '電車機廠', e5d: '廣場平交道', e6a: '港邊路', e6b: '鐘樓街', e7a: '運河堤', e7b: '上坡巷',
}
export const segParams = (seg: string, rain = true): [number, number] => {
  const [, , m, s] = SEGS[seg]
  return rain ? [Math.log(m * M_RAIN), s * S_RAIN] : [Math.log(m), s]
}
/** numpy round(x, 2)（銀行家捨入對 2 位小數的實作差異在此資料上不出現） */
const round2 = (x: number) => Math.round(x * 100) / 100
export const segFixed = (seg: string) => {
  const [mu, s] = segParams(seg, true)
  return round2(Math.exp(mu + SEGS[seg][5] * s))
}
const TRAM_TIMES = [3, 13, 23, 33, 43, 7, 17, 27, 37, 47, 5, 20, 35, 50].sort((a, b) => a - b)
export function tramWait(t: number): number {
  for (const c of TRAM_TIMES) if (c <= t && t < c + 0.75) return c + 0.75 - t
  return 0
}
const FIXED_DRAWS: Record<string, number | string> = {
  D: 6.4, u_hide: 0.62, u_guess: 0.4, A_state: 'NORTH', u_plaza: 0.5, z_A_plaza: -0.5, z_A_d5: 0.0, z_A_d6: -1.304, z_A_plat: -1.242,
  z_B_lost: Math.log(7.6 / 7.0) / 0.2, u_mirror: 0.71, u_skid: 0.18, u_seen: 0.3,
}
export interface HarborPolicy {
  d1: 'quay' | 'customs'
  d2: 'hide' | 'go'
  d3: 'cross' | 'detour'
  d4: 'staff' | 'public'
  d5: 'harbor' | 'bell'
  d6: 'canal' | 'uphill'
  pre_waits: number
  rain_ready: boolean
}
export const DEFAULT_POLICY: HarborPolicy = { d1: 'quay', d2: 'hide', d3: 'cross', d4: 'staff', d5: 'harbor', d6: 'uphill', pre_waits: 0, rain_ready: true }
export interface HarborResult {
  board: number
  t_L: number
  A_plat: number
  B_plat: number
  first: number
  damage: number
  clean: boolean
  on_time: boolean
  B_lost: boolean
  bridge: 'none' | 'scrape' | 'open'
  t_gate: number | null
  side: 'F' | 'T'
  events: [string, number][]
  g_final: number
  t_d3: number
  /** 實跑各段（用來在 X8 畫殘差） */
  legs: [string, number][]
}

/** 末班表定 22:41:00 發車（on_time、clean 都用這個時刻判） */
export const LAST_CAR = 41.0
/** 車門真正合上的時刻：表定 22:41:00；奧斯卡晚幾秒才到的局，班諾等他上車才關門。結算卡與地圖都讀這裡 */
export const doorClosesAt = (h: Pick<HarborResult, 'board'>) => Math.max(LAST_CAR, h.board)

/** 與 sp4_model.harbor_run（FixedProvider）逐行一致。時間為 22:00 起算分鐘。 */
export function harborRun(g0: number, policy: Partial<HarborPolicy> = {}): HarborResult {
  const pol: HarborPolicy = { ...DEFAULT_POLICY, ...policy }
  const seg = (k: string) => segFixed(k)
  const draw = (k: string) => FIXED_DRAWS[k]
  let t = 13.0
  let g = g0
  let gA: number | null = null
  let Blost = false
  let dmg = 0
  const ev: [string, number][] = [['start', t]]
  const legs: [string, number][] = []
  const hit = () => void (dmg = Math.min(3, dmg + 1))
  const leg = (k: string, extra = 0) => {
    const T = seg(k)
    legs.push([k, T])
    const rho = SEGS[k][4]
    t += T + extra
    if (!Blost) g += (rho - 1) * T
    if (gA !== null) gA += (rho - 1) * T
    return T
  }
  const collide = (node: string) => {
    let bump = false
    if (!Blost && g < 0.25) {
      hit()
      g = 1.5
      bump = true
    }
    if (gA !== null && gA < 0.25) {
      hit()
      gA = 1.5
      bump = true
    }
    if (bump) {
      t += 0.5
      ev.push([`collide@${node}`, t])
    }
  }
  if (pol.d1 === 'quay') {
    leg('e1a')
    collide('Y')
    ev.push(['Y', t])
  } else {
    leg('e1b')
    if ((draw('u_seen') as number) < 0.85) {
      gA = 0.4
      ev.push(['A_tail', t])
    }
    collide("Y'")
    ev.push(["Y'", t])
  }
  if (pol.d2 === 'hide') {
    const pOk = gA !== null ? 0.5 : g > 1.0 ? 0.8 : 0.55
    if ((draw('u_hide') as number) < pOk) {
      t += 2.5
      g = Math.max(g, 3.5)
      gA = null
      ev.push(['hide_ok', t])
    } else {
      t += 1.0
      hit()
      g = 1.5
      ev.push(['hide_fail', t])
    }
  }
  leg(pol.d1 === 'quay' ? 'e2a' : 'e2b')
  collide('S')
  ev.push(['S', t])
  const w = 0.25 * pol.pre_waits
  t += w
  if (!Blost) g -= w
  const tD3 = t
  const Astate = gA === null ? (draw('A_state') as string) : 'TAIL'
  const Aplaza = Astate === 'NORTH' ? tD3 + Math.exp(Math.log(6.0 * M_RAIN) + 0.25 * (draw('z_A_plaza') as number)) : null
  if (!Blost && g > 1.5 && (draw('u_guess') as number) >= 0.7) g += 2.0
  let side: 'F' | 'T' = 'F'
  let tGate: number | null = null
  let bridge: HarborResult['bridge'] = 'none'
  if (pol.d3 === 'cross') {
    leg('e3')
    tGate = t
    const D = draw('D') as number
    if (t >= 29.75 && t < 30.0) {
      hit()
      bridge = 'scrape'
    } else if (t >= 30.0 && t < 30.0 + D) bridge = 'open'
    if (bridge === 'open') {
      if (!pol.rain_ready) t += 0.5
      if (!Blost) {
        const bx = tGate + g
        g = bx >= 30.0 && bx < 30.0 + D ? 30.0 + D - tGate : g
      }
      leg('eXT')
      side = 'T'
    } else {
      if (!Blost) {
        const bx = tGate + g
        if (bx >= 30.0 && bx < 30.0 + D) g = 30.0 + D - tGate
      }
      if (!Blost && g >= 5.0) Blost = true
      leg('e4')
      side = 'F'
    }
    ev.push(['gate', tGate])
  } else {
    leg('e3d')
    side = 'T'
  }
  if (!Blost && g >= 5.0) Blost = true
  if (side === 'T' && gA === null) {
    if (Astate === 'AT_T') {
      if ((draw('u_plaza') as number) < 0.85) {
        hit()
        t += 1.5
        gA = 0.5
        ev.push(['intercept@T', t])
      }
    } else if (Aplaza !== null && Aplaza <= t) {
      hit()
      t += 1.5
      gA = 0.5
      ev.push(['intercept@T', t])
    }
  }
  collide(side)
  ev.push([side, t])
  const staff = pol.d4 === 'staff'
  if (side === 'F') {
    if (staff) {
      leg('e5a')
      if ((draw('u_mirror') as number) < 0.3) {
        hit()
        ev.push(['mirror', t])
      }
    } else {
      if (!Blost) g += Math.max(0, 1.0 - g) - 1.0
      leg('e5b', 1.0)
    }
  } else if (staff) leg('e5c')
  else {
    const wo = tramWait(t)
    if (!Blost) g += tramWait(t + g) - wo
    t += wo
    leg('e5d')
  }
  if (!Blost && g >= 5.0) Blost = true
  collide('H')
  ev.push(['H', t])
  if (pol.d5 === 'harbor') leg('e6a')
  else {
    const T = seg('e6b')
    legs.push(['e6b', T])
    const a5 = 1.4 * M_RAIN * Math.exp(0.35 * (draw('z_A_d5') as number))
    const tH = t
    t += T
    if (!Blost) g += (SEGS.e6b[4] - 1) * T
    if (gA !== null) gA += (SEGS.e6b[4] - 1) * T
    else if (a5 <= 0.6 * T) {
      hit()
      t += 1.5
      gA = 0.5
      ev.push(['intercept@bell', tH + 0.6 * T])
    }
  }
  collide('O')
  ev.push(['O', t])
  let ramp = 0
  let walk: number
  if (pol.d6 === 'canal') {
    leg('e7a')
    if ((draw('u_skid') as number) < 0.25) {
      t += 0.5
      hit()
      ev.push(['skid', t])
    }
    walk = 0.4
    ramp = 0.8
  } else {
    const T = seg('e7b')
    legs.push(['e7b', T])
    const a6 = 1.7 * M_RAIN * Math.exp(0.35 * (draw('z_A_d6') as number))
    const tO = t
    t += T
    if (!Blost) g += (SEGS.e7b[4] - 1) * T
    if (gA !== null) gA += (SEGS.e7b[4] - 1) * T
    else if (a6 <= 0.5 * T) {
      hit()
      t += 1.5
      gA = 0.5
      ev.push(['intercept@uphill', tO + 0.5 * T])
    }
    walk = 0.5
  }
  collide('L')
  const tL = t
  const board = tL + walk
  const Aplat = gA === null ? 35.5 + Math.exp(Math.log(5.0 * M_RAIN) + 0.12 * (draw('z_A_plat') as number)) + ramp : tL + Math.max(gA, 0.3) + 0.4 + ramp
  const Bplat = Blost ? 35.0 + Math.exp(Math.log(7.0) + 0.2 * (draw('z_B_lost') as number)) + ramp : tL + Math.max(g, 0.3) + 0.4 + ramp
  const first = Math.min(Aplat, Bplat)
  const clean = board <= 41.0 && first >= 41.0
  ev.push(['board', board])
  return { board, t_L: tL, A_plat: Aplat, B_plat: Bplat, first, damage: dmg, clean, on_time: board <= 41.0, B_lost: Blost, bridge, t_gate: tGate, side, events: ev, g_final: g, t_d3: tD3, legs }
}
export const g0Value = (margin: number, kSpot: number, dDelay: number) => clamp(1.5 + 0.5 * margin - 0.5 * kSpot - 0.25 * dDelay, 0.5, 2.5)

// ============================================================================ 4. 評級與習慣
export type Grade = 'A' | 'B' | 'C'
const HABIT_ATTR: Record<string, Record<string, Partial<Record<'W' | 'S' | 'D', 0 | 1>>>> = {
  P1: { staff: { S: 1 }, public: { S: 0 } },
  P2: { down: { D: 1 }, up: { D: 0 } },
  P3: { casino: { W: 1, S: 0 }, alley: { W: 0, S: 1 } },
  P4: { supply: { W: 1, S: 1, D: 1 }, gangway: { W: 0, S: 0, D: 0 }, pilot: { W: 1, S: 1, D: 0 } },
  D1: { quay: { W: 1, S: 1 }, customs: { W: 0, S: 0 } },
  D3: { cross: { W: 1 }, detour: { W: 0 } },
  D4: { staff: { S: 1 }, public: { S: 0 } },
  D5: { harbor: { W: 1, D: 1 }, bell: { W: 0, D: 0 } },
  D6: { canal: { W: 1, D: 1 }, uphill: { W: 0, D: 0 } },
}
export const HABIT_DEFAULT: Record<string, string> = { P1: 'staff', P2: 'down', P3: 'casino', P4: 'supply', D1: 'quay', D3: 'cross', D4: 'staff', D5: 'harbor', D6: 'uphill' }
export interface Habit {
  W: number
  nW: 6
  S: number
  nS: 5
  D: number
  nD: 4
  log: { cp: string; W?: 0 | 1; S?: 0 | 1; D?: 0 | 1 }[]
}
export function habitOf(choices: Record<string, string>): Habit {
  const c = { ...HABIT_DEFAULT, ...choices }
  const k = { W: 0, S: 0, D: 0 }
  const log: Habit['log'] = []
  for (const cp of ['P1', 'P2', 'P3', 'P4', 'D1', 'D3', 'D4', 'D5', 'D6']) {
    const a = HABIT_ATTR[cp][c[cp]] ?? {}
    log.push({ cp, ...a })
    for (const [key, v] of Object.entries(a)) k[key as 'W'] += v as number
  }
  return { W: k.W, nW: 6, S: k.S, nS: 5, D: k.D, nD: 4, log }
}

/** SP4A 三欄（V2 SP4A §4） */
export function gradeSp4a(r: Sp4aResult, j: { askedEarlyOk: boolean; trendWrap: boolean; b9Right: boolean; tableBeforeVdb: boolean }): { action: Grade; judgment: Grade; analysis: Grade; hits: number } {
  const action: Grade = r.capture === 'FULL' && r.margin === 2 ? 'A' : (r.capture === 'FULL' && r.margin <= 1) || (r.capture === 'PARTIAL' && r.margin === 2) ? 'B' : 'C'
  const hits = (j.askedEarlyOk ? 1 : 0) + (j.trendWrap || j.b9Right ? 1 : 0) + (j.tableBeforeVdb ? 1 : 0)
  const judgment: Grade = hits >= 3 ? 'A' : hits === 2 ? 'B' : 'C'
  const six = !r.b10_counted
  const pA = six ? 5 : 6
  const pB = six ? 3 : 4
  const analysis: Grade = r.precise >= pA && r.wrong === 0 ? 'A' : r.precise >= pB || r.wrong === 1 ? 'B' : 'C'
  return { action, judgment, analysis, hits }
}
export const gradeNum = (g: Grade) => (g === 'A' ? 3 : g === 'B' ? 2 : 1)
export function overallOf(gs: Grade[]): Grade {
  const m = gs.reduce((a, g) => a + gradeNum(g), 0) / gs.length
  return m >= 2.5 ? 'A' : m >= 1.75 ? 'B' : 'C'
}
export const upGrade = (g: Grade): Grade => (g === 'C' ? 'B' : 'A')
