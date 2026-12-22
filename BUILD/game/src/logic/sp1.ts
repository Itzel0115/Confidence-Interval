// SP1 純函式邏輯：所有機率只「查表」sp1_truth.json（由 Python Fraction 精確產出、R 交叉驗證）。
// 規則與 BUILD/stats_py/sp1_model.py 一一對應（grade / remedy ledger / speak_prob）。
import type { Cand, Ev, ExitClass, ProbMap, Truth } from '../data/types'
import { fixedR } from '../rlab/rmini'

export const CANDS: Cand[] = ['A', 'B', 'C']
export const EVS: Ev[] = ['E1', 'E2', 'E3', 'E4']
export const GT_COURIER: Cand = 'B'
export const CAND_LABEL: Record<Cand, string> = { A: '帽子', B: '綠圍巾', C: '灰風衣' }
export const CAND_SPOKEN: Record<Cand, string> = { A: '帽子', B: '綠圍巾', C: '灰風衣' }

export function evKey(acq: Iterable<Ev>): string {
  const s = new Set(acq)
  if (s.size === 0) return 'NONE'
  return EVS.filter((e) => s.has(e)).join('+')
}

export function posteriorFor(truth: Truth, acq: Iterable<Ev>, excluded: Cand[] = []): ProbMap {
  const key = evKey(acq)
  const ex = [...new Set(excluded)]
  if (ex.length === 0) return truth.platform.posteriors[key]
  if (ex.length === 2) {
    const left = CANDS.find((c) => !ex.includes(c))!
    return { [left]: 1 }
  }
  if (ex[0] === 'C') return truth.platform.remedy_exclude_C[key]
  if (ex[0] === 'A') return truth.platform.remedy_exclude_A[key]
  throw new Error('B 不會被排除（真實信差）')
}

export function argmax(p: ProbMap): Cand {
  let best: Cand = 'A'
  let bv = -1
  for (const c of CANDS) {
    const v = p[c]
    if (v !== undefined && v > bv) {
      bv = v
      best = c
    }
  }
  return best
}

/** deadlineS＝這一局奧斯卡離開柱子的時間（第二輪起由玩家下令；沒給就用 truth 的 22:03:30） */
export function canRequest(truth: Truth, ev: Ev, clockS: number, acq: Ev[], deadlineS: number = truth.platform.deadline_s): boolean {
  if (ev === 'E1' || acq.includes(ev)) return false
  return clockS + truth.platform.evidence[ev].cost_s <= deadlineS + 1e-9
}

export function clockLabel(clockS: number, base = 22 * 3600): string {
  const t = base + Math.floor(clockS + 1e-9)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const DIGITS = '零一二三四五六七八九'
export function speakProb(p: number): string {
  if (p >= 0.85) return '九成'
  const n = Math.floor(p * 10 + 0.5)
  if (n === 0) return '不到一成'
  return (n === 2 ? '兩' : DIGITS[n]) + '成'
}

export function pct(p: number | undefined, digits = 0): string {
  if (p === undefined) return '—'
  return `${fixedR(p * 100, digits)}%`
}

export function followSequence(truth: Truth, route: 'arcade' | 'harbor', seg1: 'R' | 'S'): number[] {
  return truth.exit.sequences[`${route}_${seg1}`]
}

export function exitAfter(truth: Truth, p: number, cls: ExitClass): number {
  const odds = (p / (1 - p)) * truth.exit.lr[cls]
  return odds / (1 + odds)
}

// ---------------------------------------------------------------------------
// 評價（V2 SP1 §4；奧斯卡 C 句依 BUILD_SPEC §3.5）
// ---------------------------------------------------------------------------
export type Grade = 'A' | 'B' | 'C'
export interface RunRecord {
  acquired: Ev[] // 指定（或逾時）當下已取得
  designation: Cand | null // null = 逾時由奧斯卡選
  remedyBy: 'player' | 'oscar' | null
  seg1Class: 'R' | 'S'
  routeChoice: 'arcade' | 'harbor' | 'oscar'
}
export interface GradeResult {
  outcome: Grade
  judgment: Grade
  analysis: Grade
  overall: Grade
  summaryLine: string
  platformItem: 'ok' | 'top_weak' | 'not_top' | 'timeout'
  exitOk: boolean
  route: 'arcade' | 'harbor'
  finalFollow: number
  luck: null | { kind: 'lucky' | 'unlucky'; per1000: number }
  strategyKey: string
  postAtDesignation: ProbMap
}

export function grade(truth: Truth, r: RunRecord): GradeResult {
  const post = posteriorFor(truth, r.acquired)
  const top = argmax(post)
  const firstCorrect = r.designation === GT_COURIER
  const route: 'arcade' | 'harbor' = r.routeChoice === 'arcade' ? 'arcade' : 'harbor'
  const oscarPlatform = r.designation === null || r.remedyBy === 'oscar'
  const remedies = (firstCorrect ? 0 : 1) + (route === 'harbor' ? 1 : 0)
  const outcome: Grade = oscarPlatform || remedies >= 2 ? 'C' : remedies === 1 ? 'B' : 'A'

  const pExit = exitAfter(truth, truth.exit.p0, r.seg1Class)
  let platformItem: GradeResult['platformItem']
  if (r.designation === null) platformItem = 'timeout'
  else if (r.designation !== top) platformItem = 'not_top'
  else if ((post[top] ?? 0) < 0.85) platformItem = 'top_weak'
  else platformItem = 'ok'
  const exitOk = r.routeChoice === 'oscar' ? false : (route === 'arcade') === pExit >= truth.exit.threshold
  let judgment: Grade
  if (platformItem === 'not_top') judgment = 'C'
  else judgment = (['A', 'B', 'C'] as Grade[])[(platformItem !== 'ok' ? 1 : 0) + (exitOk ? 0 : 1)]

  const acq = new Set(r.acquired)
  const aMiss = (acq.has('E2') && acq.has('E3') ? 1 : 0) + (r.seg1Class !== 'R' ? 1 : 0)
  const analysis = (['A', 'B', 'C'] as Grade[])[aMiss]

  const gs = [outcome, judgment, analysis]
  const counts = { A: 0, B: 0, C: 0 } as Record<Grade, number>
  gs.forEach((g) => counts[g]++)
  const bestN = Math.max(...Object.values(counts))
  let overall = (['C', 'B', 'A'] as Grade[]).find((g) => counts[g] === bestN)! // 平手取低
  // v2.1 等第防護：研判 C 的局（例如指錯人卻剛好抓到）總評最高只到 B
  if (judgment === 'C' && overall === 'A') overall = 'B'

  let luck: GradeResult['luck'] = null
  if (r.designation !== null) {
    const pd = post[r.designation] ?? 0
    if (firstCorrect && r.designation !== top) luck = { kind: 'lucky', per1000: Math.round(pd * 1000) }
    else if (!firstCorrect && r.designation === top) luck = { kind: 'unlucky', per1000: Math.round(pd * 1000) }
  }
  const seq = followSequence(truth, route, r.seg1Class)
  return {
    outcome,
    judgment,
    analysis,
    overall,
    summaryLine: truth.summary_lines[overall],
    platformItem,
    exitOk,
    route,
    finalFollow: seq[seq.length - 1],
    luck,
    strategyKey: evKey(r.acquired),
    postAtDesignation: post,
  }
}

// ---------------------------------------------------------------------------
// 千次圖示網格：最大餘數法配額 + 固定種子 20261119 洗牌（只影響圖示位置）
// ---------------------------------------------------------------------------
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function quotas(probs: number[], total = 1000): number[] {
  const raw = probs.map((p) => p * total)
  const base = raw.map(Math.floor)
  let left = total - base.reduce((a, b) => a + b, 0)
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of order) {
    if (left <= 0) break
    base[i]++
    left--
  }
  return base
}

const permCache = new Map<number, number[]>()
export function seededPermutation(seed: number, n = 1000): number[] {
  const k = seed * 7919 + n
  const hit = permCache.get(k)
  if (hit) return hit
  const rnd = mulberry32(seed)
  const arr = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  permCache.set(k, arr)
  return arr
}
