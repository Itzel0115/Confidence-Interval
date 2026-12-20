// CH4 港區追逐・畫面用的時間軸。core.ts 的 harborRun 只回結果（上車時刻、車損、事件時刻），
// 畫面還要知道「每一刻奧斯卡在哪條路的哪裡、黑車灰車落後幾分」。這裡照 harborRun 逐行再走一遍，只多記下時間軸，
// 不改任何數字：時間、車損、追車差距與結局必須跟 harborRun 一模一樣（src/checks/ch4-harbour.ts 對全部組合逐項比）。
// harborRun、SEGS、FIXED_DRAWS 一個字都沒動；固定抽樣在這裡照抄一份，抄錯檢查就會不過。
import { DEFAULT_POLICY, M_RAIN, SEGS, segFixed, tramWait } from './core'
import type { HarborPolicy, HarborResult } from './core'

const DRAW = {
  D: 6.4, u_hide: 0.62, u_guess: 0.4, A_state: 'NORTH', u_plaza: 0.5, z_A_plaza: -0.5, z_A_d5: 0.0, z_A_d6: -1.304, z_A_plat: -1.242,
  z_B_lost: Math.log(7.6 / 7.0) / 0.2, u_mirror: 0.71, u_skid: 0.18, u_seen: 0.3,
} as const

/** 奧斯卡的一段：開某條路（可能中途停一下），或停在節點 */
export type OscPhase =
  | { kind: 'drive'; seg: string; t0: number; t1: number; holds: { f: number; dt: number; why: string }[] }
  | { kind: 'stop'; node: string; t0: number; t1: number; why: string }
/** 追車落後（分鐘）的關鍵影格；null 表示這一刻沒有在跟 */
export type LagKey = { t: number; g: number | null }
export interface HarbourTrace {
  res: HarborResult
  osc: OscPhase[]
  /** 黑車落後 */
  b: LagKey[]
  /** 黑車確定失聯的時刻（B_lost 變成真） */
  bLostAt: number | null
  /** 灰車跟在後面時的落後；不跟時是 null */
  a: LagKey[]
  /** 撞擊、擦撞、攔截等一次性事件（畫火花或閃光） */
  hits: { t: number; why: string }[]
  /** 開合橋：奧斯卡抵達西岸停線的時刻、開橋多久 */
  bridgeD: number
  /** 黑車在橋頭停線被開橋擋下的時刻（沒被擋是 null） */
  bBlockAt: number | null
  /** 電車平交道等了多久（只有走 e5d） */
  tramWait: { t0: number; dt: number } | null
}

export function harbourTrace(g0: number, policy: Partial<HarborPolicy> = {}): HarbourTrace {
  const pol: HarborPolicy = { ...DEFAULT_POLICY, ...policy }
  const seg = (k: string) => segFixed(k)
  const osc: OscPhase[] = []
  const bK: LagKey[] = []
  const aK: LagKey[] = []
  const hits: HarbourTrace['hits'] = []
  let bLostAt: number | null = null
  let tram: HarbourTrace['tramWait'] = null
  let t = 13.0
  let g = g0
  let gA: number | null = null
  let Blost = false
  let dmg = 0
  const ev: [string, number][] = [['start', t]]
  const legs: [string, number][] = []
  // 黑車的關鍵影格只往後加：開合橋那一段會預先放一個未來的影格，之後比它早的影格略過
  const keyB = () => {
    const last = bK[bK.length - 1]
    if (!last || t >= last.t) bK.push({ t, g })
  }
  let bBlockAt: number | null = null
  const keyA = () => aK.push({ t, g: gA })
  const lose = () => {
    if (!Blost && g >= 5.0) {
      Blost = true
      // 被開橋擋下才失聯的：畫面先讓它開到橋頭停住，再撤
      bLostAt = bBlockAt !== null ? Math.max(t, bBlockAt + 0.6) : t
    }
  }
  const stop = (node: string, dt: number, why: string) => {
    if (dt > 0) osc.push({ kind: 'stop', node, t0: t - dt, t1: t, why })
  }
  const hit = (why: string) => {
    dmg = Math.min(3, dmg + 1)
    hits.push({ t, why })
  }
  keyB()
  keyA()
  const leg = (k: string, extra = 0, hold?: { f: number; why: string }) => {
    const T = seg(k)
    legs.push([k, T])
    const rho = SEGS[k][4]
    const t0 = t
    t += T + extra
    osc.push({ kind: 'drive', seg: k, t0, t1: t, holds: extra > 0 && hold ? [{ f: hold.f, dt: extra, why: hold.why }] : [] })
    if (!Blost) g += (rho - 1) * T
    if (gA !== null) gA += (rho - 1) * T
    keyB()
    keyA()
    return T
  }
  const collide = (node: string) => {
    let bump = false
    if (!Blost && g < 0.25) {
      hit(`collide-B@${node}`)
      g = 1.5
      bump = true
    }
    if (gA !== null && gA < 0.25) {
      hit(`collide-A@${node}`)
      gA = 1.5
      bump = true
    }
    if (bump) {
      t += 0.5
      ev.push([`collide@${node}`, t])
      stop(node, 0.5, 'collide')
      keyB()
      keyA()
    }
  }
  if (pol.d1 === 'quay') {
    leg('e1a')
    collide('Y')
    ev.push(['Y', t])
  } else {
    leg('e1b')
    if (DRAW.u_seen < 0.85) {
      gA = 0.4
      ev.push(['A_tail', t])
      keyA()
    }
    collide("Y'")
    ev.push(["Y'", t])
  }
  const yNode = pol.d1 === 'quay' ? 'Y' : "Y'"
  if (pol.d2 === 'hide') {
    const pOk = gA !== null ? 0.5 : g > 1.0 ? 0.8 : 0.55
    if (DRAW.u_hide < pOk) {
      t += 2.5
      g = Math.max(g, 3.5)
      gA = null
      ev.push(['hide_ok', t])
      stop(yNode, 2.5, 'hide_ok')
    } else {
      t += 1.0
      hit('hide_fail')
      g = 1.5
      ev.push(['hide_fail', t])
      stop(yNode, 1.0, 'hide_fail')
    }
    keyB()
    keyA()
  }
  leg(pol.d1 === 'quay' ? 'e2a' : 'e2b')
  collide('S')
  ev.push(['S', t])
  const w = 0.25 * pol.pre_waits
  t += w
  if (!Blost) g -= w
  stop('S', w, 'pre_wait')
  keyB()
  keyA()
  const tD3 = t
  const Astate: string = gA === null ? DRAW.A_state : 'TAIL'
  const Aplaza = Astate === 'NORTH' ? tD3 + Math.exp(Math.log(6.0 * M_RAIN) + 0.25 * DRAW.z_A_plaza) : null
  if (!Blost && g > 1.5 && DRAW.u_guess >= 0.7) g += 2.0
  let side: 'F' | 'T' = 'F'
  let tGate: number | null = null
  let bridge: HarborResult['bridge'] = 'none'
  if (pol.d3 === 'cross') {
    leg('e3')
    tGate = t
    const D = DRAW.D
    if (t >= 29.75 && t < 30.0) {
      hit('scrape')
      bridge = 'scrape'
    } else if (t >= 30.0 && t < 30.0 + D) bridge = 'open'
    const blockB = () => {
      if (!Blost) {
        const bx = (tGate as number) + g
        if (bx >= 30.0 && bx < 30.0 + D) {
          // 黑車在橋頭停線等橋放下：在它抵達停線那一刻到放下那一刻之間，落後一路拉長（畫面上它停著不動）
          bBlockAt = bx
          keyB()
          bK.push({ t: bx, g })
          g = 30.0 + D - (tGate as number)
          bK.push({ t: 30.0 + D, g })
        }
      }
    }
    if (bridge === 'open') {
      if (!pol.rain_ready) {
        t += 0.5
        stop('X', 0.5, 'open_hesitate')
      }
      blockB()
      leg('eXT')
      side = 'T'
    } else {
      blockB()
      lose()
      keyB()
      leg('e4')
      side = 'F'
    }
    ev.push(['gate', tGate])
  } else {
    leg('e3d')
    side = 'T'
  }
  lose()
  keyB()
  if (side === 'T' && gA === null) {
    if (Astate === 'AT_T') {
      if (DRAW.u_plaza < 0.85) {
        hit('intercept@T')
        aK.push({ t, g: 0 })
        t += 1.5
        gA = 0.5
        ev.push(['intercept@T', t])
        stop('T', 1.5, 'intercept')
        keyA()
      }
    } else if (Aplaza !== null && Aplaza <= t) {
      hit('intercept@T')
      aK.push({ t, g: 0 })
      t += 1.5
      gA = 0.5
      ev.push(['intercept@T', t])
      stop('T', 1.5, 'intercept')
      keyA()
    }
  }
  collide(side)
  ev.push([side, t])
  const staff = pol.d4 === 'staff'
  if (side === 'F') {
    if (staff) {
      leg('e5a')
      if (DRAW.u_mirror < 0.3) {
        hits.push({ t: t - seg('e5a') * 0.45, why: 'mirror' })
        dmg = Math.min(3, dmg + 1)
        ev.push(['mirror', t])
      }
    } else {
      if (!Blost) g += Math.max(0, 1.0 - g) - 1.0
      keyB()
      leg('e5b', 1.0, { f: 0.3, why: 'fish_truck' })
    }
  } else if (staff) leg('e5c')
  else {
    const wo = tramWait(t)
    if (!Blost) g += tramWait(t + g) - wo
    t += wo
    if (wo > 0) tram = { t0: t - wo, dt: wo }
    stop('T', wo, 'tram')
    keyB()
    leg('e5d')
  }
  lose()
  keyB()
  collide('H')
  ev.push(['H', t])
  if (pol.d5 === 'harbor') leg('e6a')
  else {
    const T = seg('e6b')
    legs.push(['e6b', T])
    const a5 = 1.4 * M_RAIN * Math.exp(0.35 * DRAW.z_A_d5)
    const tH = t
    t += T
    let caught = false
    if (!Blost) g += (SEGS.e6b[4] - 1) * T
    if (gA !== null) gA += (SEGS.e6b[4] - 1) * T
    else if (a5 <= 0.6 * T) {
      dmg = Math.min(3, dmg + 1)
      hits.push({ t: tH + 0.6 * T, why: 'intercept@bell' })
      aK.push({ t: tH + 0.6 * T, g: 0 })
      t += 1.5
      gA = 0.5
      ev.push(['intercept@bell', tH + 0.6 * T])
      caught = true
    }
    osc.push({ kind: 'drive', seg: 'e6b', t0: tH, t1: t, holds: caught ? [{ f: 0.6, dt: 1.5, why: 'intercept' }] : [] })
    keyB()
    keyA()
  }
  collide('O')
  ev.push(['O', t])
  let ramp = 0
  let walk: number
  if (pol.d6 === 'canal') {
    leg('e7a')
    if (DRAW.u_skid < 0.25) {
      t += 0.5
      hit('skid')
      ev.push(['skid', t])
      // 打滑發生在纜車下站前的斜坡道上：把這半分鐘放進 e7a 的 75% 處（畫法），抵達時刻不變
      const ph = osc[osc.length - 1]
      if (ph.kind === 'drive' && ph.seg === 'e7a') {
        ph.t1 = t
        ph.holds.push({ f: 0.75, dt: 0.5, why: 'skid' })
      }
    }
    walk = 0.4
    ramp = 0.8
  } else {
    const T = seg('e7b')
    legs.push(['e7b', T])
    const a6 = 1.7 * M_RAIN * Math.exp(0.35 * DRAW.z_A_d6)
    const tO = t
    t += T
    let caught = false
    if (!Blost) g += (SEGS.e7b[4] - 1) * T
    if (gA !== null) gA += (SEGS.e7b[4] - 1) * T
    else if (a6 <= 0.5 * T) {
      dmg = Math.min(3, dmg + 1)
      hits.push({ t: tO + 0.5 * T, why: 'intercept@uphill' })
      aK.push({ t: tO + 0.5 * T, g: 0 })
      t += 1.5
      gA = 0.5
      ev.push(['intercept@uphill', tO + 0.5 * T])
      caught = true
    }
    osc.push({ kind: 'drive', seg: 'e7b', t0: tO, t1: t, holds: caught ? [{ f: 0.5, dt: 1.5, why: 'intercept' }] : [] })
    keyB()
    keyA()
    walk = 0.5
  }
  collide('L')
  const tL = t
  const board = tL + walk
  const Aplat = gA === null ? 35.5 + Math.exp(Math.log(5.0 * M_RAIN) + 0.12 * DRAW.z_A_plat) + ramp : tL + Math.max(gA, 0.3) + 0.4 + ramp
  const Bplat = Blost ? 35.0 + Math.exp(Math.log(7.0) + 0.2 * DRAW.z_B_lost) + ramp : tL + Math.max(g, 0.3) + 0.4 + ramp
  const first = Math.min(Aplat, Bplat)
  const clean = board <= 41.0 && first >= 41.0
  ev.push(['board', board])
  osc.push({ kind: 'stop', node: 'L', t0: tL, t1: Math.max(board, Aplat, Bplat) + 2, why: 'board' })
  const res: HarborResult = { board, t_L: tL, A_plat: Aplat, B_plat: Bplat, first, damage: dmg, clean, on_time: board <= 41.0, B_lost: Blost, bridge, t_gate: tGate, side, events: ev, g_final: g, t_d3: tD3, legs }
  return { res, osc, b: bK, bLostAt, a: aK, hits, bridgeD: DRAW.D, bBlockAt, tramWait: tram }
}

// ------------------------------------------------------------------ 查詢：某一刻在哪裡
/** 奧斯卡在 t 時刻：第幾段、沿線比例（0–1）、是否停著 */
/** hk：停在路中間（holds）時，這一次停了多少（0–1），打滑轉圈用 */
export function oscAt(tr: HarbourTrace, t: number): { seg: string | null; node: string | null; f: number; moving: boolean; why: string | null; hk?: number } {
  const ph = tr.osc
  if (!ph.length || t <= ph[0].t0) {
    const p0 = ph[0]
    return p0 && p0.kind === 'drive' ? { seg: p0.seg, node: null, f: 0, moving: false, why: null } : { seg: null, node: 'G', f: 0, moving: false, why: null }
  }
  for (const p of ph) {
    if (t > p.t1) continue
    if (p.kind === 'stop') return { seg: lastSegBefore(tr, p.t0), node: p.node, f: 1, moving: false, why: p.why }
    // 開車：扣掉中途停的時間
    const hold = p.holds.reduce((s, h) => s + h.dt, 0)
    const T = p.t1 - p.t0 - hold
    let el = t - p.t0
    for (const h of [...p.holds].sort((a, b) => a.f - b.f)) {
      const at = h.f * T
      if (el <= at) break
      if (el <= at + h.dt) return { seg: p.seg, node: null, f: h.f, moving: false, why: h.why, hk: h.dt > 0 ? (el - at) / h.dt : 1 }
      el -= h.dt
    }
    return { seg: p.seg, node: null, f: Math.max(0, Math.min(1, el / T)), moving: true, why: null }
  }
  const last = ph[ph.length - 1]
  return { seg: lastSegBefore(tr, last.t1), node: last.kind === 'stop' ? last.node : null, f: 1, moving: false, why: null }
}
function lastSegBefore(tr: HarbourTrace, t: number): string | null {
  let s: string | null = null
  for (const p of tr.osc) if (p.kind === 'drive' && p.t0 < t) s = p.seg
  return s
}

/** 追車在 t 時刻的落後（分鐘）；關鍵影格之間線性內插；null＝這一刻沒有在跟 */
export function lagAt(keys: LagKey[], t: number): number | null {
  if (!keys.length) return null
  let prev = keys[0]
  if (t <= prev.t) return prev.g
  for (const k of keys) {
    if (k.t >= t) {
      if (prev.g === null || k.g === null) return k.t === t ? k.g : prev.g
      const d = k.t - prev.t
      return d <= 1e-9 ? k.g : prev.g + ((k.g - prev.g) * (t - prev.t)) / d
    }
    prev = k
  }
  return prev.g
}

/** 一條路線上出現過的所有路段（照順序） */
export const tracedSegs = (tr: HarbourTrace) => tr.osc.filter((p) => p.kind === 'drive').map((p) => (p as { seg: string }).seg)
