// CH6 子午線・純計算層（無 UI）：與 BUILD/stats_py/sp6_model.py、BUILD/stats_r/verify_sp6.R 同一套公式。
// 6A 紅隼分數／存根排法精確枚舉、6B 示範與奧斯卡可以做的事、6C 撤單賽跑、6D 對好時間、6E 轉彎習慣與骰子、各子段評價。

export type PlanGuest = 'K' | 'D' | 'P' | 'V' | 'R' | 'W'
export type GuestId = 'O' | PlanGuest | 'S'
export type Grade = 'A' | 'B' | 'C'
export interface SubGrade {
  outcome: Grade
  judgment: Grade
  analysis: Grade
}
export type Alloc = Record<PlanGuest, number>
export type Tier = 'ROUT' | 'COLLAPSE' | 'REMEDY' | 'SAFETY_NET'
export type ExitRoute = 'FRONT_DOOR' | 'SUPPLY_DOOR' | 'PILOT_LADDER' | 'VDB_LAUNCH' | 'SWIM'
export type Exit3 = '3A' | '3B' | '3C'

export const PLAN_GUESTS: PlanGuest[] = ['K', 'D', 'P', 'V', 'R', 'W']
export const SCAN_ORDER: GuestId[] = ['O', 'K', 'D', 'P', 'V', 'S', 'R']
export const TOKENS = 5
export const THR_MAIN = 0.8
export const THR_LOW = 0.5
export const P_OK = 0.9

// ----------------------------------------------------------------- 真理表（sp6_truth.json）
export interface Sp6Truth {
  meta: { version: string; seed: number }
  guests: Record<GuestId, { zh: string; features: number[]; scores: number[]; need80: number | null; need50: number | null; w: number | null; bits: number }>
  plans: Record<string, { crash: number; exp_dmg: number; rout: number; near_miss: number; exp_clean: number; front: boolean; wasted: number; label: string }>
  front: string[]
  remedy: Record<string, Record<'none' | 'I2' | 'I3', number>>
  fixed_6a: { u: Record<PlanGuest, number[]>; u_retry: Record<PlanGuest, number[]>; ref_k: number[] }
  fixed_6c: { X: number[]; S: number[]; A120: number[] }
  norm_6c: { mean_T: number; var_T: number; mean_O: number; var_O: number; p_safe_k: number }
  mc_6c: Record<'two_cards' | 'one_card' | 'no_card' | 'by_score' | 'over_remedy', number>
  drives: Record<DriveId, { win: string; raw: number[]; cache: number[]; call: number[]; scan: Record<'raw' | 'all', { M: number; n_call: number; n_q: number; ochiai: number; tau_lo: number; tau_hi: number; curve: number[] }> }>
  d_flash: number[]
  minimax: { noR4: Minimax; R4: Minimax; r: number[]; r_R4: number[] }
  best_die: Record<'noR4' | 'R4', { w: number[]; g: number }>
  fixed_6e: { u1: number; u2: number; die: number; u3: number; die_reroll: number; u3_reroll: number; v3: number }
}
export interface Minimax {
  a: number[]
  p_star: number[]
  v_star: number
  q_star: number[]
}

// ----------------------------------------------------------------- 6A 紅隼
export const FEATURES: Record<GuestId, [number, number, number, number, number]> = {
  O: [3, 8, 0.3, 1, 9],
  K: [0, 3, 0.1, 0, 20],
  D: [0, 12, 0.4, 1, 5],
  P: [0, 24, 0.6, 1, 2],
  V: [0, 6, 0.1, 1, 30],
  S: [0, 10, 0.2, 1, 10],
  R: [0, 15, 0.2, 1, 14],
  W: [0, 1, 0.0, 0, 40],
}
export const WEIGHT: Record<PlanGuest, number> = { K: 5, D: 3, P: 2, V: 3, R: 1, W: 3 }
export const GUEST_ZH: Record<GuestId, string> = {
  O: '奧斯卡・林德',
  K: '巴斯蒂安・克羅爾',
  D: '伊沃・達斯克',
  P: '尼爾斯・佩爾',
  V: '伊爾莎・范德堡',
  S: '奧雷爾・塞爾溫',
  R: '卡西米爾・羅許',
  W: '安德烈',
}
export const GUEST_SHORT: Record<GuestId, string> = { O: '奧斯卡', K: '克羅爾', D: '達斯克', P: '佩爾', V: '范德堡', S: '塞爾溫', R: '羅許', W: '侍酒師' }
export const GUEST_ROLE: Record<GuestId, string> = {
  O: '羅許的示範品',
  K: '子午線號保全主管',
  D: '軍方買家・少校',
  P: '新創情報公司執行長',
  V: '北海承保人協會',
  S: '資深買家・上校',
  R: '船東',
  W: '侍酒師・奧斯卡的舊識',
}

export function kestrelLogit(g: GuestId, k: number): number {
  const [gv7, trips, oneway, corp, lead] = FEATURES[g]
  const n = gv7 + k
  return -4.6 + 3.2 * (n >= 1 ? 1 : 0) + 1.2 * Math.min(n, 3) + 0.1 * trips + 1.5 * oneway + 0.8 * corp - 0.05 * lead
}
export const kestrelScore = (g: GuestId, k: number) => 1 / (1 + Math.exp(-kestrelLogit(g, k)))
export function needFor(g: GuestId, thr: number): number | null {
  for (let k = 0; k < 4; k++) if (kestrelScore(g, k) >= thr) return k
  return null
}
const flaggedAt = (g: GuestId, k: number, thr: number) => kestrelScore(g, Math.min(k, 3)) >= thr
const choose = (n: number, k: number) => {
  let r = 1
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
  return r
}
export const dbinom = (k: number, n: number, p: number) => choose(n, k) * p ** k * (1 - p) ** (n - k)
export const pCross = (need: number | null, n: number) => {
  if (need === null || need > n) return 0
  let s = 0
  for (let k = 0; k < need; k++) s += dbinom(k, n, P_OK)
  return 1 - s
}

export const emptyAlloc = (): Alloc => ({ K: 0, D: 0, P: 0, V: 0, R: 0, W: 0 })
export const allocKey = (a: Alloc) => PLAN_GUESTS.map((g) => a[g]).join(',')
export const allocTotal = (a: Alloc) => PLAN_GUESTS.reduce((s, g) => s + a[g], 0)
export const allocLabel = (a: Alloc) => {
  const zh: Record<PlanGuest, string> = { K: '克', D: '達', P: '佩', V: '范', R: '羅', W: '侍' }
  const parts = PLAN_GUESTS.filter((g) => a[g] > 0).map((g) => `${zh[g]}${a[g]}`)
  return parts.length ? parts.join('＋') : '未配置'
}
export const REF_ALLOC: Alloc = { K: 3, D: 1, P: 1, V: 0, R: 0, W: 0 }
export const ALL_K5: Alloc = { K: 5, D: 0, P: 0, V: 0, R: 0, W: 0 }

export function demoFlags(ks: number[], thr: number) {
  const fl = PLAN_GUESTS.filter((g, i) => flaggedAt(g, ks[i], thr))
  return { D: fl.reduce((s, g) => s + WEIGHT[g], 0), m: fl.length, fl }
}
export const isCrash = (D: number, m: number) => D >= 5 && m >= 2

export interface PlanMetrics {
  crash: number
  expDmg: number
  rout: number
  nearMiss: number
  expClean: number
}
/** 精確枚舉各賓客成功筆數（最多 2⁵＝32 種組合以內），毫秒級 */
export function planEval(a: Alloc): PlanMetrics {
  const ns = PLAN_GUESTS.map((g) => a[g])
  let crash = 0
  let ed = 0
  let rout = 0
  let near = 0
  let clean = 0
  const ks = ns.map(() => 0)
  const rec = (i: number, p: number) => {
    if (i === ns.length) {
      const { D, m, fl } = demoFlags(ks, THR_MAIN)
      const c = isCrash(D, m)
      crash += p * (c ? 1 : 0)
      ed += p * D
      rout += p * (c && D >= 8 ? 1 : 0)
      near += p * (!c && D >= 3 ? 1 : 0)
      clean += p * PLAN_GUESTS.reduce((s, g, j) => s + (fl.includes(g) && g !== 'V' ? ks[j] : 0), 0)
      return
    }
    for (let k = 0; k <= ns[i]; k++) {
      ks[i] = k
      rec(i + 1, p * dbinom(k, ns[i], P_OK))
    }
    ks[i] = 0
  }
  rec(0, 1)
  return { crash, expDmg: ed, rout, nearMiss: near, expClean: clean }
}
/** 表上看得出過不了 0.80 的存根（侍酒師、需要三張的人只放一兩張） */
export function wastedTokens(a: Alloc): number {
  return PLAN_GUESTS.reduce((s, g) => {
    const need = needFor(g, THR_MAIN)
    return s + (a[g] > 0 && (need === null || a[g] < need) ? a[g] : 0)
  }, 0)
}

export interface ImportLine {
  g: PlanGuest
  n: number
  u: number
  ok: boolean
}
/** 各筆成敗只依（對象, 第幾筆）的固定串流值決定；slots 只決定回條行序 */
export function importRun(slots: PlanGuest[], t: Sp6Truth): { lines: ImportLine[]; k: number[] } {
  const seen: Partial<Record<PlanGuest, number>> = {}
  const lines = slots.map((g) => {
    const n = (seen[g] = (seen[g] ?? 0) + 1)
    const u = t.fixed_6a.u[g][n - 1]
    return { g, n, u, ok: u >= 0.1 }
  })
  const k = PLAN_GUESTS.map((g) => lines.filter((l) => l.g === g && l.ok).length)
  return { lines, k }
}

// ----------------------------------------------------------------- 6B 示範
export interface DemoState {
  k: number[]
  thr: number
  D: number
  m: number
  fl: PlanGuest[]
  i1: boolean
  i1Wasted: boolean
  adj: number
  usedI2: boolean
  usedI3: boolean
  baseCrash: boolean
  retried: ImportLine[]
}
export function scoreOf(g: GuestId, k: number[]): number {
  if (g === 'O' || g === 'S') return kestrelScore(g, 0)
  return kestrelScore(g, Math.min(k[PLAN_GUESTS.indexOf(g)], 3))
}
export function demoInit(k: number[]): DemoState {
  const f = demoFlags(k, THR_MAIN)
  return { k: [...k], thr: THR_MAIN, D: f.D, m: f.m, fl: f.fl, i1: false, i1Wasted: false, adj: 0, usedI2: false, usedI3: false, baseCrash: isCrash(f.D, f.m), retried: [] }
}
const recompute = (s: DemoState): DemoState => {
  const f = demoFlags(s.k, s.thr)
  return { ...s, D: f.D + (s.i1 ? 1 : 0) + s.adj, m: f.m, fl: f.fl }
}
/** I1：至少有一個人被認錯以後才計 +1；太早說就浪費了（本局不再計） */
export function applyI1(s: DemoState, absurdSeen: boolean): DemoState {
  if (s.i1 || s.i1Wasted) return s
  if (!absurdSeen) return { ...s, i1Wasted: true }
  const n = recompute({ ...s, i1: true })
  return { ...n, baseCrash: s.baseCrash || isCrash(n.D, n.m) }
}
export function applyI2(s: DemoState, alloc: Alloc, t: Sp6Truth): DemoState {
  if (s.usedI2) return s
  const k = [...s.k]
  const retried: ImportLine[] = []
  PLAN_GUESTS.forEach((g, i) => {
    for (let n = 1; n <= alloc[g]; n++) {
      if (t.fixed_6a.u[g][n - 1] < 0.1) {
        const u = t.fixed_6a.u_retry[g][n - 1]
        retried.push({ g, n, u, ok: u >= 0.1 })
        if (u >= 0.1) k[i] += 1
      }
    }
  })
  return recompute({ ...s, k, usedI2: true, retried })
}
export function applyI3(s: DemoState): DemoState {
  if (s.usedI3) return s
  const before = demoFlags(s.k, s.thr).fl.length
  const after = demoFlags(s.k, THR_LOW).fl.length
  return recompute({ ...s, thr: THR_LOW, adj: s.adj + (after > before ? 1 : -1), usedI3: true })
}
export const demoCrash = (s: DemoState) => isCrash(s.D, s.m)
export function tierOf(s: DemoState): Tier {
  if (s.baseCrash) return s.D >= 8 ? 'ROUT' : 'COLLAPSE'
  return demoCrash(s) ? 'REMEDY' : 'SAFETY_NET'
}

// ----------------------------------------------------------------- 6C 清除競速
const round3 = (x: number) => Math.round(x * 1000) / 1000
export const bitsOf = (g: GuestId) => -Math.log2(round3(kestrelScore(g, 0)))
export function auditOrder(fl: PlanGuest[]): PlanGuest[] {
  const rest = fl.filter((g) => g !== 'R').sort((a, b) => bitsOf(b) - bitsOf(a))
  return [...(fl.includes('R') ? (['R'] as PlanGuest[]) : []), ...rest]
}
export function d0Of(m: number, rout: boolean, roche: boolean, usedI2: boolean): number {
  let d0 = roche ? 20 : 180 - 30 * m + (rout ? 60 : 0)
  if (usedI2) d0 -= 30
  return Math.max(0, d0)
}
export interface Rec {
  id: string
  g: PlanGuest
}
const recsFor = (g: PlanGuest, k: number[]): Rec[] => Array.from({ length: k[PLAN_GUESTS.indexOf(g)] }, (_, i) => ({ id: `${g}${i + 1}`, g }))
/** 正解佇列：依她翻的順序（最早期限優先）；夫人的紀錄她會自己作證，不用撤 */
export const herQueue = (fl: PlanGuest[], k: number[]): Rec[] => auditOrder(fl).filter((g) => g !== 'V').flatMap((g) => recsFor(g, k))
/** 米洛的預設佇列：依現在分數由高到低（同分依意外程度） */
export function scoreQueue(fl: PlanGuest[], k: number[]): Rec[] {
  const gs = fl.filter((g) => g !== 'V').sort((a, b) => scoreOf(b, k) - scoreOf(a, k) || bitsOf(b) - bitsOf(a))
  return gs.flatMap((g) => recsFor(g, k))
}
export const KROLL_WIN: [number, number] = [100, 140]
export const canStall = (t: number) => !(t >= KROLL_WIN[0] && t <= KROLL_WIN[1])

/** 純函數版本的整局賽跑（與 Python race() 同規則）：queue＝米洛撤單的順序、order＝她翻的順序 */
export function raceAll(queue: Rec[], order: PlanGuest[], d0: number, X: number[], S: number[], A: number[], stalls: number[]) {
  const done: Record<string, number> = {}
  let t = 10
  queue.forEach((r, i) => {
    t += X[i] + (i === 1 ? 30 : 0)
    done[r.id] = t
  })
  const valid = [...stalls].sort((a, b) => a - b).filter(canStall).slice(0, 2)
  const used = valid.map(() => false)
  let nxt = d0
  let firstDisc: number | null = null
  const opens = order.map((g, j) => {
    let changed = true
    while (changed) {
      changed = false
      valid.forEach((ts, si) => {
        if (!used[si] && ts <= nxt) {
          used[si] = true
          nxt += S[si]
          changed = true
        }
      })
    }
    const at = nxt
    const disc = g !== 'V' && queue.some((r) => r.g === g && done[r.id] > at)
    if (disc && firstDisc === null) firstDisc = j + 1
    nxt = at + A[j]
    return { g, t: at, disc }
  })
  return { done, opens, discovered: firstDisc !== null, firstDisc }
}
export const scaleA = (A120: number[], kroll: boolean) => A120.map((a) => (kroll ? a : Math.round(a * 0.75 * 10) / 10))

// ----------------------------------------------------------------- 6D 對好時間（奧斯卡晚了幾秒）
export type DriveId = 'B' | 'C' | 'E' | 'F'
export const DRIVES: DriveId[] = ['B', 'C', 'E', 'F']
const units = (x: number) => Math.round(x * 20)
/** 一對一貪婪配對（容許 ±0.3 秒；以 0.05 秒為單位轉整數，與 Python／R 逐位一致） */
export function matchPairs(calls: number[], qs: number[], tau: number): [number, number][] {
  const cu = [...calls].sort((a, b) => a - b)
  const used = cu.map(() => false)
  const tu = units(tau)
  const pairs: [number, number][] = []
  for (const q of [...qs].sort((a, b) => a - b)) {
    const target = units(q) + tu
    const i = cu.findIndex((c, j) => !used[j] && Math.abs(units(c) - target) <= 6)
    if (i >= 0) {
      used[i] = true
      pairs.push([q, cu[i]])
    }
  }
  return pairs
}
export const ochiai = (m: number, nc: number, nq: number) => (nc && nq ? m / Math.sqrt(nc * nq) : 0)

// ----------------------------------------------------------------- 6E 習慣模型與二十面骰
export interface Habit {
  W: number
  nW: number
  S: number
  nS: number
  D: number
  nD: number
}
export const REF_HABIT: Habit = { W: 5, nW: 6, S: 4, nS: 5, D: 3, nD: 4 }
export const ROUND_ATTR: Record<1 | 2 | 3, Record<string, [number, number, number]>> = {
  1: { '1A': [1, 1, 1], '1B': [1, 0, 0], '1C': [0, 0, 0] },
  2: { '2A': [1, 1, 1], '2B': [0, 1, 0], '2C': [0, 0, 0] },
  3: { '3A': [0, 0, 0], '3B': [1, 1, 1], '3C': [1, 1, 0] },
}
export const ROUTE_ZH: Record<string, string> = {
  '1A': '巷子往下，到三層洗衣房',
  '1B': '右舷散步甲板，沿船舷往船艉',
  '1C': '中央大樓梯往上，到五層大賭廳',
  '2A': '機艙旁的巷子往下，到二層',
  '2B': '員工樓梯，經過三層船員餐廳',
  '2C': '穿過五層大賭廳的人群',
  '3A': '前門・四層登船口',
  '3B': '二層補給門',
  '3C': '六層右舷引水梯',
}
export const ZONE_R1: Record<string, 'B' | 'D'> = { '1A': 'B', '1B': 'D', '1C': 'B' }
export const thetaOf = (h: Habit) => [(h.W + 1) / (h.nW + 2), (h.S + 1) / (h.nS + 2), (h.D + 1) / (h.nD + 2)]
export const habitScore = (th: number[], a: number[]) => th.reduce((s, t, i) => s * (a[i] ? t : 1 - t), 1)
export function roundRank(th: number[], rnd: 1 | 2 | 3): { o: string; s: number }[] {
  return Object.entries(ROUND_ATTR[rnd])
    .map(([o, a]) => ({ o, s: habitScore(th, a), water: a[0] }))
    .sort((x, y) => Math.round((y.s - x.s) * 1e12) || y.water - x.water || x.o.localeCompare(y.o))
    .map(({ o, s }) => ({ o, s }))
}
export function r1Posterior(th: number[], intel: 'B' | 'D' | null): Record<string, number> {
  const top = roundRank(th, 1)[0].o
  const prior = Object.fromEntries(Object.keys(ROUND_ATTR[1]).map((o) => [o, 0.1 + (o === top ? 0.7 : 0)]))
  if (!intel) return prior
  const z = Object.keys(prior).reduce((s, o) => s + prior[o] * (ZONE_R1[o] === intel ? 1 : 0), 0)
  return Object.fromEntries(Object.keys(prior).map((o) => [o, (prior[o] * (ZONE_R1[o] === intel ? 1 : 0)) / z]))
}
export function r2Block(th: number[], r1Choice: string): string {
  const r1 = roundRank(th, 1).map((x) => x.o)
  return roundRank(th, 2)[r1.indexOf(r1Choice)].o
}
export const R_WIN = [0.1, 0.05, 0.15]
export const R_WIN_R4 = [0.05, 0.05, 0.15]
export function minimax(r: number[]): Minimax {
  const a = r.map((x) => 0.8 - x)
  const s = a.reduce((t, x) => t + 1 / x, 0)
  const p = a.map((x) => 1 / x / s)
  const v = 1 / s + p.reduce((t, pi, i) => t + pi * r[i], 0)
  return { a, p_star: p, v_star: v, q_star: r.map((ri, i) => (v - ri) / a[i]) }
}
export function dieFail(w: number[], r: number[]): number[] {
  const tot = w.reduce((s, x) => s + x, 0)
  const p = w.map((x) => x / tot)
  const base = p.reduce((s, pi, i) => s + pi * r[i], 0)
  return p.map((pi, i) => pi * (0.8 - r[i]) + base)
}
export const dieGuarantee = (w: number[], r: number[]) => Math.max(...dieFail(w, r))
export function bestDie(r: number[], faces = 20): number[] {
  let best: number[] = [faces, 0, 0]
  let g = Infinity
  for (let a = 0; a <= faces; a++)
    for (let b = 0; b <= faces - a; b++) {
      const w = [a, b, faces - a - b]
      const x = dieGuarantee(w, r)
      if (x < g - 1e-15) {
        g = x
        best = w
      }
    }
  return best
}
export const dieExit = (die: number, w: number[]): Exit3 => (die <= w[0] ? '3A' : die <= w[0] + w[1] ? '3B' : '3C')
export const herR3Block = (v3: number, q: number[]): Exit3 => (v3 < q[0] ? '3A' : v3 < q[0] + q[1] ? '3B' : '3C')
export const EXIT_IDX: Record<Exit3, number> = { '3A': 0, '3B': 1, '3C': 2 }

// ----------------------------------------------------------------- 評價（V2 SP6 §4）
export function grade6A(a: Alloc, t: Sp6Truth, tier: Tier, remedyRight: boolean): SubGrade {
  const p = t.plans[allocKey(a)]
  const crash = p?.crash ?? planEval(a).crash
  const wasted = wastedTokens(a)
  const outcome: Grade = tier === 'ROUT' || tier === 'COLLAPSE' ? 'A' : tier === 'REMEDY' ? 'B' : 'C'
  const judgment: Grade = crash < 0.7 || wasted >= 2 ? 'C' : p?.front ? 'A' : 'B'
  const miss = (wasted > 0 ? 1 : 0) + (remedyRight ? 0 : 1)
  return { outcome, judgment, analysis: miss === 0 ? 'A' : miss === 1 ? 'B' : 'C' }
}
export function grade6B(tier: Tier, i1Good: boolean, overRemedy: boolean, i3Backfire: boolean, i1Early: boolean): SubGrade {
  const outcome: Grade = (tier === 'ROUT' || tier === 'COLLAPSE') && i1Good ? 'A' : tier === 'SAFETY_NET' ? 'C' : 'B'
  const judgment: Grade = overRemedy ? 'C' : i3Backfire ? 'B' : 'A'
  const analysis: Grade = i1Good && !i1Early ? 'A' : i1Good || i1Early ? 'B' : 'C'
  return { outcome, judgment, analysis }
}
export function grade6C(firstDisc: number | null, queueOk: boolean, cardsOk: boolean, predictOk: boolean, queueChanged: boolean): SubGrade {
  const outcome: Grade = firstDisc === null ? 'A' : firstDisc >= 2 ? 'B' : 'C'
  const n = (queueOk ? 1 : 0) + (cardsOk ? 1 : 0)
  const judgment: Grade = n === 2 ? 'A' : n === 1 ? 'B' : 'C'
  const analysis: Grade = predictOk && queueChanged ? 'A' : predictOk ? 'B' : 'C'
  return { outcome, judgment, analysis }
}
export function grade6D(firstTry: boolean, rawWhenPicked: boolean, pickedC: boolean, tauOnPeak: boolean): SubGrade {
  return {
    outcome: firstTry ? 'A' : 'B',
    judgment: !pickedC ? 'C' : rawWhenPicked ? 'A' : 'B',
    analysis: !pickedC ? 'C' : tauOnPeak ? 'A' : 'B',
  }
}
export function grade6E(contacts: number, fail3: boolean, r1Best: boolean, guarantee: number, beliefAvoided: boolean, weightsClose: boolean, rankKnown: boolean): SubGrade {
  const bad = contacts + (fail3 ? 1 : 0)
  const outcome: Grade = bad === 0 ? 'A' : bad === 1 ? 'B' : 'C'
  const g3 = guarantee <= 0.36
  const judgment: Grade = r1Best && g3 ? 'A' : r1Best || g3 || (r1Best && beliefAvoided) ? 'B' : 'C'
  const an = (rankKnown ? 1 : 0) + (weightsClose ? 1 : 0)
  return { outcome, judgment, analysis: an === 2 ? 'A' : an === 1 ? 'B' : 'C' }
}
export const gradeCount = (gs: SubGrade[], g: Grade) => gs.reduce((s, x) => s + (x.outcome === g ? 1 : 0) + (x.judgment === g ? 1 : 0) + (x.analysis === g ? 1 : 0), 0)
