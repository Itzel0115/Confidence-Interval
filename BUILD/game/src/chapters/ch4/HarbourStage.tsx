// CH4 港區追逐（場六）的地圖舞台：A149 雨夜港城當底，三台車（A117）、電車（A150）、開合橋欄杆（A151）、
// 從 A149 原位切出的遮罩（機廠、城門、屋簷）。每一刻的位置都由 harbourTrace（= harborRun 逐行重走）決定。
// 鏡頭：全景先看清九號碼頭閘門和纜車下站；開始追逐後背景壓暗、1.65 倍前看；岔路前稍拉遠、只亮可選的路，選完退光。
// 減少動態（作業系統設定）時鏡頭固定在全景，車照樣照時間軸走。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { pct } from './BridgeStrip'
import { SEGS, SEG_ZH, clock22, doorClosesAt, tramWait } from './core'
import type { HarborPolicy } from './core'
import { sp4 } from './data'
import {
  BARRIER,
  BRIDGE_T,
  CAR,
  DECK_OPEN_HULL,
  FRAME,
  GREY_SPOT,
  HARBOUR_BRIDGE_OPEN,
  HARBOUR_CARS,
  HARBOUR_FISH,
  HARBOUR_MAP,
  HARBOUR_OCCLUSION,
  HARBOUR_OCCLUSION_OPEN,
  BRIDGE_DECK_FADE_MS,
  HARBOUR_PARTS,
  HARBOUR_PLAZA,
  HARBOUR_ROADLIGHT,
  HARBOUR_TRAM,
  IMG_H,
  IMG_W,
  LABEL_F,
  NODE_PT,
  ROUTE,
  TRAM,
  atArc,
  carW,
  choiceSegs,
  joinRounded,
  nearestArc,
  polyOf,
  segEnds,
  visualPts,
  X_HOLD,
  tramH,
} from './harbourGeo'
import type { CarSprite, Poly, Pt } from './harbourGeo'
import { harbourTrace, lagAt, oscAt } from './harbourTrace'
import type { HarbourTrace, LagKey } from './harbourTrace'

/** 一分鐘模擬時間演幾秒；一段最長演 9 秒，超過就等比例加快 */
const SEC_PER_MIN = 0.9
const MAX_SEC = 9
const DARK = 0.72
const CHASE_ZOOM = 1.65
/** 追車最近只能貼到奧斯卡後面這麼遠（沿線 px），不會疊在一起 */
const GAP = 100
/** 全景的左右範圍：九號碼頭閘門到纜車下站，連站名一起 */
const FULL_W = 1410
const FULL_CX = 805

export interface StageChoice {
  key: string
  ids: string[]
}
export interface StageProps {
  at: string
  g0: number
  pol: Partial<HarborPolicy>
  choice: StageChoice | null
  /** 懸停／預選中的岔路選項（即時繪製導航軌跡與冷暗風險牌） */
  hoverOption?: string | null
  /** 攝影機或米洛報過的灰車位置 */
  aAt: string | null
  /** 右下角的港區攝影機小窗 */
  inset?: 'fish' | 'plaza' | null
  /** 底部毛玻璃 HUD 橫條用的已跑路段、雨天狀態與切換按鈕 */
  hudLegs?: [string, number][]
  rain?: boolean
  onRain?: () => void
}

// ------------------------------------------------------------------ 整條路線：把開過的路接成一條，沿線距離 ↔ 時間
export interface RunPath {
  poly: Poly
  /** 每段開車在整條線上的起訖距離 */
  legs: { seg: string; s0: number; s1: number }[]
  /** 西岸橋頭停點 X_HOLD 在這條線上的距離（走 e3 過橋或轉 eXT 的局）；其他局是 null */
  hold: number | null
}
export function runPath(tr: HarbourTrace): RunPath {
  // 碼頭棧橋：奧斯卡從船上下來的那一段，追車在 22:13 以前還在這上面
  const pre: Pt[] = [
    [166, 300],
    [166, 420],
    [170, 470],
    NODE_PT.G,
  ]
  const segs = tr.osc.filter((ph) => ph.kind === 'drive').map((ph) => (ph as { seg: string }).seg)
  const pieces: Pt[][] = [pre, ...segs.map((k, i) => visualPts(k, i ? segs[i - 1] : null, segs[i + 1] ?? null))]
  // 路口圓角：車沿彎道轉，不在路口原地轉頭；停車點是圓角的中點
  // 開合橋打開的局：e3 停在 X_HOLD、從那裡轉進 eXT 的彎道是 XT_TURN 自己畫好的，不再圓角
  const keep = new Set(segs.flatMap((k, i) => (k === 'eXT' && segs[i - 1] === 'e3' ? [i + 1] : [])))
  const { poly, joints } = joinRounded(pieces, 26, keep)
  const legs = segs.map((seg, i) => ({ seg, s0: joints[i], s1: i + 1 < joints.length ? joints[i + 1] : poly.len }))
  const i3 = segs.indexOf('e3')
  const hold = i3 >= 0 && (segs[i3 + 1] === 'e4' || segs[i3 + 1] === 'eXT') ? nearestArc(poly, X_HOLD) : null
  return { poly, legs, hold }
}
/** 運河堤打滑那半分鐘的起訖時刻（沒打滑是 null） */
export function skidSpan(tr: HarbourTrace): [number, number] | null {
  for (const p of tr.osc) {
    if (p.kind !== 'drive') continue
    const h = p.holds.find((x) => x.why === 'skid')
    if (!h) continue
    const T = p.t1 - p.t0 - p.holds.reduce((a, x) => a + x.dt, 0)
    const t0 = p.t0 + h.f * T
    return [t0, t0 + h.dt]
  }
  return null
}
/** 奧斯卡在 t 時刻沿整條線走了多遠 */
function oscArc(tr: HarbourTrace, rp: RunPath, t: number): number {
  const o = oscAt(tr, t)
  if (o.seg === null) return rp.legs.length ? rp.legs[0].s0 : 0
  // 同一條路在一局裡只會走一次
  const lg = rp.legs.find((l) => l.seg === o.seg)
  if (!lg) return 0
  return lg.s0 + (lg.s1 - lg.s0) * o.f
}
/** 車頭角度：開動中看前後各 20 px 的弦（彎道上車頭跟著弧線慢慢轉）；停著看剛開來那一截（圓角之前），岔路上不先轉向要選的路 */
function headingAt(p: Poly, s: number, moving: boolean): number {
  const [u, v] = moving ? [Math.max(0, s - 20), Math.min(p.len, s + 20)] : [Math.max(0, s - 46), Math.max(4, s - 28)]
  const a = atArc(p, u)
  const b = atArc(p, Math.max(v, u + 2))
  return (Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI
}
/** 追車在 t 時刻：落後 g 分鐘 → 它現在在奧斯卡 t−g 時刻的位置（g 是 harborRun 的落後，含開橋擋下、等電車） */
function chaserArc(tr: HarbourTrace, rp: RunPath, keys: LagKey[], t: number): number | null {
  const g = lagAt(keys, t)
  if (g === null) return null
  const tau = t - g
  const pre = rp.legs.length ? rp.legs[0].s0 : 0
  // 22:13 以前：還在棧橋上，用 e1 的平均速度往回推
  const s = tau < 13 ? pre - (13 - tau) * 45 : oscArc(tr, rp, tau)
  return Math.min(s, oscArc(tr, rp, t) - GAP)
}
/**
 * 被擋的黑車停在欄杆後面的 X_HOLD：e3 那一段（到 X）照比例壓到 X_HOLD，下一段從 X_HOLD 拉開，
 * 到達、離開停點的時刻不變，一路順著開。轉 eXT 的局接點本來就在 X_HOLD，不用壓。
 */
function holdRemap(rp: RunPath, s: number): number {
  if (rp.hold === null) return s
  const i = rp.legs.findIndex((l) => l.seg === 'e3')
  if (i < 0 || i + 1 >= rp.legs.length) return s
  const e3 = rp.legs[i]
  const nx = rp.legs[i + 1]
  const j = e3.s1
  if (rp.hold >= j - 1e-6 || s <= e3.s0 || s >= nx.s1) return s
  if (s <= j) return e3.s0 + ((s - e3.s0) * (rp.hold - e3.s0)) / (j - e3.s0)
  return rp.hold + ((s - j) * (nx.s1 - rp.hold)) / (nx.s1 - j)
}

/** 一台車在地圖上的車身（長方形四個角；車頭方向 a 度，0 朝上、順時針） */
export function carRect(c: CarSprite, x: number, y: number, a: number): Pt[] {
  const r = (a * Math.PI) / 180
  const f: Pt = [Math.sin(r), -Math.cos(r)]
  const n: Pt = [-f[1], f[0]]
  const L = c.len / 2
  const W = carW(c) / 2
  return [
    [x + f[0] * L + n[0] * W, y + f[1] * L + n[1] * W],
    [x + f[0] * L - n[0] * W, y + f[1] * L - n[1] * W],
    [x - f[0] * L - n[0] * W, y - f[1] * L - n[1] * W],
    [x - f[0] * L + n[0] * W, y - f[1] * L + n[1] * W],
  ]
}
/** 兩個凸多邊形有沒有重疊（分離軸） */
export function convexOverlap(A: Pt[], B: Pt[]): boolean {
  for (const P of [A, B])
    for (let i = 0; i < P.length; i++) {
      const p = P[i]
      const q = P[(i + 1) % P.length]
      const ax = -(q[1] - p[1])
      const ay = q[0] - p[0]
      let a0 = Infinity
      let a1 = -Infinity
      let b0 = Infinity
      let b1 = -Infinity
      for (const v of A) {
        const d = v[0] * ax + v[1] * ay
        a0 = Math.min(a0, d)
        a1 = Math.max(a1, d)
      }
      for (const v of B) {
        const d = v[0] * ax + v[1] * ay
        b0 = Math.min(b0, d)
        b1 = Math.max(b1, d)
      }
      if (a1 <= b0 || b1 <= a0) return false
    }
  return true
}

export interface StagePoses {
  oNow: ReturnType<typeof oscAt>
  /** 行進方向（打滑轉圈、橫停時車頭不是行進方向；鏡頭往前看用這個） */
  travelA: number
  osc: { x: number; y: number; a: number }
  bVisible: boolean
  bS: number | null
  aS: number | null
  bLag: number | null
}
/** 某一刻三台車的位置（畫面和檢查共用同一份算法） */
export function stagePoses(tr: HarbourTrace, rp: RunPath, skid: [number, number] | null, t: number): StagePoses {
  const oscS = oscArc(tr, rp, t)
  const oNow = oscAt(tr, t)
  // 車頭：開動中沿彎道慢慢轉；停著看剛開來那一截（圓角之前）
  const travelA = headingAt(rp.poly, oscS, oNow.moving)
  let oscA = travelA
  // 纜車下站：打滑的局（運河堤）車橫在月台前的坡頂，照 e7a 最後 16 px 的方向（橫的）；其他局順著上坡巷停（斜的）
  if (skid && !oNow.moving && oNow.node === 'L' && t >= tr.res.t_L) {
    const a = atArc(rp.poly, oscS - 16)
    const b = atArc(rp.poly, oscS)
    oscA = (Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI
  }
  // 運河堤打滑（109_SKID）：在斜坡道上轉了半圈又擺回來；到纜車下站橫停在月台前（e7a 最後一段是橫的）。
  // 走上坡巷的局順著 e7b 停（斜的），兩種停法看得出來
  if (oNow.why === 'skid') {
    const k = oNow.hk ?? 1
    oscA += k < 0.6 ? 110 * (1 - (1 - k / 0.6) ** 3) : 110 * (1 - ((k - 0.6) / 0.4) ** 2)
  }
  const osc = { ...atArc(rp.poly, oscS), a: oscA }
  const bVisible = !(tr.bLostAt !== null && t >= tr.bLostAt)
  let bS = chaserArc(tr, rp, tr.b, t)
  if (bS !== null && tr.bBlockAt !== null) bS = holdRemap(rp, bS)
  let aS = chaserArc(tr, rp, tr.a, t)
  const bLag = lagAt(tr.b, t)
  // 兩台追車同時咬在後面（例：走海關）：落後較多的那台排在另一台後面一個車距，不疊在一起
  const aLag0 = lagAt(tr.a, t)
  if (bS !== null && aS !== null && bLag !== null && aLag0 !== null && bVisible) {
    if (aLag0 >= bLag) aS = Math.min(aS, bS - GAP)
    else bS = Math.min(bS, aS - GAP)
  }
  return { oNow, travelA, osc, bVisible, bS, aS, bLag }
}

/**
 * 橋面什麼時候可以打開：奧斯卡的車身要完全離開 A152 的範圍（凸包）。擦車的局他在 22:30 還在橋上，
 * 等他開過去才打開；其他局他不在橋上，22:30 就開。回傳最早可以打開的時刻。
 */
export function deckClearT(tr: HarbourTrace, rp: RunPath, skid: [number, number] | null): number {
  if (!tr.osc.some((p) => p.kind === 'drive' && p.seg === 'e4')) return -Infinity
  const end = BRIDGE_T.open + tr.bridgeD
  let last = -Infinity
  for (let t = BRIDGE_T.open; t < end; t += 0.005) {
    const o = stagePoses(tr, rp, skid, t).osc
    if (convexOverlap(carRect(CAR.oscar, o.x, o.y, o.a), DECK_OPEN_HULL)) last = t
  }
  return last === -Infinity ? -Infinity : last + 0.005
}
/** 開合橋這一刻的樣子：22:29:45 放柵欄，22:30 開橋，開 D 分鐘 */
export function bridgeAt(tr: HarbourTrace, t: number, clearT: number) {
  const bridgeOpenEnd = BRIDGE_T.open + tr.bridgeD
  const barrierDown = t < BRIDGE_T.lower ? 0 : t < BRIDGE_T.open ? (t - BRIDGE_T.lower) / (BRIDGE_T.open - BRIDGE_T.lower) : t < bridgeOpenEnd ? 1 : Math.max(0, 1 - (t - bridgeOpenEnd) / 0.3)
  const bridgeAlarm = t >= BRIDGE_T.lower - 0.25 && t < bridgeOpenEnd
  // 橋面轉開的圖：開橋的局、黑車被擋的局、擦車的局在開橋那幾分鐘疊上去，但要等奧斯卡的車身離開橋面範圍（擦車的局）
  const deckOpen = t >= BRIDGE_T.open && t < bridgeOpenEnd && t >= clearT && (tr.res.bridge === 'open' || tr.res.bridge === 'scrape' || tr.bBlockAt !== null)
  return { bridgeOpenEnd, barrierDown, bridgeAlarm, deckOpen }
}

// ------------------------------------------------------------------ 時間軸上的目標時刻
function targetT(tr: HarbourTrace, at: string): number {
  const ev = (n: string) => tr.res.events.find(([k]) => k === n)?.[1]
  if (at === 'G') return 13
  if (at === 'L') return Math.min(46, Math.max(tr.res.board, tr.res.first, 41) + 0.6)
  return ev(at) ?? 13
}

// ------------------------------------------------------------------ 元件
export function HarbourStage(props: StageProps) {
  // QA（?qa=1）可以整組換掉 props 截各條路線；正式遊戲不會有 override
  const [qaProps, setQaProps] = useState<Partial<StageProps> | null>(null)
  const { at, g0, pol, choice, hoverOption = null, aAt, inset: insetKey = null, hudLegs = [], rain = false, onRain } = qaProps ? { ...props, ...qaProps } : props
  const reduced = useReducedMotion() ?? false
  const tr = useMemo(() => harbourTrace(g0, pol), [g0, pol])
  const rp = useMemo(() => runPath(tr), [tr])
  const target = targetT(tr, at)

  // ---------------- 模擬時鐘（畫面用）：換節點時從目前時刻照時間軸往前跑
  const [tv, setTv] = useState(target)
  const tvRef = useRef(target)
  const [intro, setIntro] = useState(target <= 13 + 1e-9)
  const qaT = useRef<number | null>(null)
  useEffect(() => {
    if (target <= tvRef.current + 1e-9) {
      // 重新整理、讀檔或往回：直接跳過去
      if (target < tvRef.current - 1e-9) {
        tvRef.current = target
        setTv(target)
      }
      return
    }
    setIntro(false)
    const from = tvRef.current
    const span = target - from
    const dur = Math.min(MAX_SEC, span * SEC_PER_MIN) * 1000
    const t0 = performance.now()
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / Math.max(1, dur))
      const t = from + span * k
      tvRef.current = t
      if (qaT.current === null) setTv(t)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  // QA：網址有 ?qa=1 時可以把畫面停在某一刻（截圖用；不影響遊戲邏輯）
  useEffect(() => {
    if (!/[?&]qa=1/.test(window.location.search)) return
    const w = window as unknown as { __harbour?: unknown }
    w.__harbour = {
      scene: (o: Partial<StageProps> | null) => setQaProps(o),
      setT: (t: number | null) => {
        qaT.current = t
        setIntro(t !== null && t <= 13)
        setTv(t ?? tvRef.current)
      },
      trace: () => tr,
      now: () => tvRef.current,
    }
  }, [tr])
  const t = tv

  // ---------------- 位置
  const skid = useMemo(() => skidSpan(tr), [tr])
  const { oNow, travelA, osc, bVisible, bS, aS, bLag } = stagePoses(tr, rp, skid, t)
  const lastSeg = rp.legs.length ? rp.legs[rp.legs.length - 1].seg : null
  const atL = oNow.node === 'L' && t >= tr.res.t_L
  // 纜車下站：沒在跟的追車從另一條上坡路開過來，在上月台前半分鐘停好
  const otherE7 = lastSeg === 'e7a' ? 'e7b' : 'e7a'
  const arrival = (plat: number): { x: number; y: number; a: number; o: number } | null => {
    if (!atL || t < plat - 1.0) return null
    const r = ROUTE[otherE7]
    const k = Math.max(0, Math.min(1, (t - (plat - 1.0)) / 0.6))
    const s = r.len * 0.62 + (r.len - 70 - r.len * 0.62) * k
    return { ...atArc(r, s), o: Math.min(1, k * 3) }
  }
  const aTail = lagAt(tr.a, t) !== null
  const bArrive = !bVisible ? arrival(tr.res.B_plat) : null
  const aArrive = !aTail && tr.res.A_plat < 46 ? arrival(tr.res.A_plat) : null

  // ---------------- 開合橋：22:29:45 放柵欄，22:30 開橋，開 D 分鐘
  const clearT = useMemo(() => deckClearT(tr, rp, skid), [tr, rp, skid])
  const { barrierDown, bridgeAlarm, deckOpen } = bridgeAt(tr, t, clearT)

  // ---------------- 撞擊閃光（0.35 分鐘內）
  // 打滑的 hit 記在抵達纜車站那一刻（harborRun 的時間）；閃光畫在斜坡道上開始打滑的時候
  const hit = tr.hits.map((h) => (h.why === 'skid' && skid ? { ...h, t: skid[0] } : h)).find((h) => t >= h.t && t < h.t + 0.35)

  // ---------------- 鏡頭
  const box = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ w: 800, h: 450 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  const fw = FRAME.x1 - FRAME.x0
  const fh = FRAME.y1 - FRAME.y0
  // 全景：16:9 取景蓋滿；畫面比 16:9 窄時至少看得到 G 到 L 和兩個站名（x 100–1510）
  const sFull = Math.min(Math.max(size.w / fw, size.h / fh), size.w / FULL_W)
  const choiceMap = choice ? choiceSegs(choice.key, at) : {}
  const litSegEntries = choice
    ? choice.ids.flatMap((optId) => (choiceMap[optId] ?? []).map((seg) => ({ key: seg, optId })))
    : []
  const litSegs = litSegEntries.map((e) => e.key)
  // 亮的線照實際畫法：從魚市街來時，港邊路從路口北端 J 開始，鐘樓街從 J 開下來過 H
  const arrivedOn = rp.legs.find((l) => segEnds(l.seg)[1] === at)?.seg ?? null
  const litPieces: LitPiece[] = litSegEntries.map(({ key: k, optId }) => ({ key: k, optId, pts: visualPts(k, arrivedOn) }))
  let cam: { x: number; y: number; s: number }
  if (reduced || intro) cam = { x: FULL_CX, y: (FRAME.y0 + FRAME.y1) / 2, s: sFull }
  else if (litSegs.length) {
    // 岔路：把奧斯卡和可選的路全框進來，比追逐鏡頭拉遠一點
    let [x0, y0, x1, y1] = [osc.x, osc.y, osc.x, osc.y]
    for (const lp of litPieces)
      for (const [x, y] of lp.pts) {
        x0 = Math.min(x0, x)
        y0 = Math.min(y0, y)
        x1 = Math.max(x1, x)
        y1 = Math.max(y1, y)
      }
    const pad = 70
    const s = Math.max(sFull, Math.min(sFull * CHASE_ZOOM * 0.8, size.w / (x1 - x0 + pad * 2), size.h / (y1 - y0 + pad * 2)))
    cam = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, s }
  } else if (oNow.node === 'L' && t >= tr.res.t_L) {
    // 纜車下站：停好以後鏡頭對著車和月台（月台在 L 的北邊），不再往前看
    cam = { x: osc.x - 10, y: osc.y - 30, s: sFull * CHASE_ZOOM }
  } else {
    // 往前看用行進方向（打滑轉圈、橫停時車頭不是行進方向）
    const look = 110
    const rad = (travelA * Math.PI) / 180
    cam = { x: osc.x + Math.sin(rad) * look, y: osc.y - Math.cos(rad) * look, s: sFull * CHASE_ZOOM }
  }
  // 鏡頭不出 A149 的邊
  const clampCam = (c: { x: number; y: number; s: number }) => {
    const hw = size.w / 2 / c.s
    const hh = size.h / 2 / c.s
    return {
      s: c.s,
      x: hw * 2 >= IMG_W ? IMG_W / 2 : Math.max(hw, Math.min(IMG_W - hw, c.x)),
      y: hh * 2 >= IMG_H ? IMG_H / 2 : Math.max(hh, Math.min(IMG_H - hh, c.y)),
    }
  }
  const want = clampCam(cam)
  const [view, setView] = useState(want)
  const viewRef = useRef(want)
  const wantRef = useRef(want)
  wantRef.current = want
  useEffect(() => {
    if (reduced) {
      viewRef.current = want
      setView(want)
      return
    }
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const w = wantRef.current
      const v = viewRef.current
      const k = 1 - Math.exp(-dt * 3.2)
      const n = { x: v.x + (w.x - v.x) * k, y: v.y + (w.y - v.y) * k, s: v.s + (w.s - v.s) * k }
      const done = Math.abs(n.x - w.x) < 0.3 && Math.abs(n.y - w.y) < 0.3 && Math.abs(n.s - w.s) < 0.0005
      viewRef.current = done ? w : n
      setView(viewRef.current)
      if (!done) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
    // 目標一變就重新追；位置在動畫時每一格都變
  }, [want.x, want.y, want.s, reduced])

  const dark = !intro
  const bright = dark ? DARK : 1
  const worldTf = `translate(${size.w / 2 - view.x * view.s}px, ${size.h / 2 - view.y * view.s}px) scale(${view.s})`

  // 攝影機小窗：由工作站跟著台詞開關（卸貨巷 107_ALLEY 配 A118；電車廣場 106_DETOUR、107_T 配 A119）；岔路亮線時收起來
  const inset =
    insetKey && !litSegs.length
      ? insetKey === 'fish'
        ? { src: HARBOUR_FISH, tag: '港區攝影機・魚市卸貨巷' }
        : { src: HARBOUR_PLAZA, tag: '港區攝影機・電車廣場' }
      : null

  // 灰車：在跟就照時間軸，不在跟就只畫已知位置
  const greyKnown = !aTail && !aArrive && aAt && GREY_SPOT[aAt] ? GREY_SPOT[aAt] : null
  const trams = tramsAt(t)

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden bg-[#0B1218]" data-testid="harbor-stage" data-t={t.toFixed(3)} data-intro={intro ? 1 : 0} data-deck-open={deckOpen ? 1 : 0}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: IMG_W, height: IMG_H, transform: worldTf }}>
        <img src={HARBOUR_MAP} alt="" draggable={false} className="absolute inset-0 h-full w-full select-none" style={{ filter: `brightness(${bright})`, transition: 'filter 900ms ease' }} />
        <img src={HARBOUR_ROADLIGHT} alt="" draggable={false} className="absolute inset-0 h-full w-full select-none" style={{ opacity: dark ? 1 : 0, filter: 'brightness(0.95)', transition: 'opacity 900ms ease' }} />
        {/* 橋面打開：一直掛著（先載入），用透明度淡入淡出；減少動態時直接換 */}
        {HARBOUR_BRIDGE_OPEN && (
          <img
            src={HARBOUR_BRIDGE_OPEN}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full select-none"
            style={{ opacity: deckOpen ? 1 : 0, filter: `brightness(${bright})`, transition: reduced ? 'filter 900ms ease' : `opacity ${BRIDGE_DECK_FADE_MS}ms ease, filter 900ms ease` }}
            data-testid="harbor-deck-open"
            data-open={deckOpen ? 1 : 0}
          />
        )}
        <Highlights pieces={litPieces} hoverOption={hoverOption} reduced={reduced} />
        {trams.map((x, i) => (
          <TramSprite key={i} x={x.front} o={x.o} />
        ))}
        {greyKnown && <Car c={CAR.grey} x={greyKnown.x} y={greyKnown.y} a={greyKnown.a} kind="grey" moving={false} known />}
        {aTail && aS !== null && <ChaserCar c={CAR.grey} kind="grey" s={aS} rp={rp} />}
        {aArrive && <Car c={CAR.grey} x={aArrive.x} y={aArrive.y} a={aArrive.a} kind="grey" moving o={aArrive.o} />}
        {bVisible && bS !== null && bLag !== null && <ChaserCar c={CAR.black} kind="black" s={bS} rp={rp} />}
        {bArrive && <Car c={CAR.black} x={bArrive.x} y={bArrive.y} a={bArrive.a} kind="black" moving o={bArrive.o} />}
        <Car c={CAR.oscar} x={osc.x} y={osc.y} a={osc.a} kind="oscar" moving={oNow.moving} />
        {/* 遮擋層：底下一直是挖洞的 A149c（範圍外跟 A149a 相同），上面疊完整的 A149a；橋打開時 A149a 跟著橋面一起淡出，
            挖掉的舊橋牆面、鐵架就不會浮在打開的橋面上 */}
        <img src={HARBOUR_OCCLUSION_OPEN} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full select-none" style={{ filter: `brightness(${bright})`, transition: 'filter 900ms ease' }} data-testid="harbor-occlusion-open" />
        <img
          src={HARBOUR_OCCLUSION}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full select-none"
          style={{ opacity: HARBOUR_BRIDGE_OPEN && deckOpen ? 0 : 1, filter: `brightness(${bright})`, transition: reduced ? 'filter 900ms ease' : `opacity ${BRIDGE_DECK_FADE_MS}ms ease, filter 900ms ease` }}
          data-testid="harbor-occlusion"
        />
        {/* 柵欄是架高的桿子：畫在遮擋層和車上面 */}
        <Barrier down={barrierDown} />
        {bridgeAlarm && <BridgeLights still={reduced} />}
        {hit && <HitFlash x={osc.x} y={osc.y} a={osc.a} why={hit.why} />}
        <Locator x={osc.x} y={osc.y} a={osc.a} s={view.s} />
        <MapLabels t={t} departAt={doorClosesAt(tr.res)} intro={intro} s={view.s} pieces={litPieces} choiceKey={choice?.key ?? null} at={at} hoverOption={hoverOption} />
        {greyKnown && <TagLabel x={greyKnown.x} y={greyKnown.y - 34} s={view.s} text="灰車" tone="#C9CFD2" />}
      </div>
      <AnimatePresence>
        {inset && (
          <motion.figure
            key={inset.src}
            className="pointer-events-none absolute bottom-[52px] right-2.5 m-0 w-[34%] min-w-[150px] max-w-[360px] border border-[#B59E78]/35 bg-[#090E13] p-[3px] shadow-[0_6px_18px_rgba(0,0,0,0.72)]"
            initial={{ opacity: 0, y: reduced ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            data-testid="harbor-inset"
            data-src={inset.src}
          >
            <img src={inset.src} alt="" draggable={false} className="block aspect-video w-full select-none object-cover" />
            <figcaption className="absolute left-[3px] top-[3px] bg-[#090E13]/85 px-1.5 font-serif-tc text-[10.5px] text-[#DCD4C4]">{inset.tag}</figcaption>
          </motion.figure>
        )}
      </AnimatePresence>
      {/* 統一底部毛玻璃 HUD 橫條：整合時鐘、黑車距離、雨天模式與路段行程 */}
      <HarborHud t={t} bVisible={bVisible} bLag={bLag} legs={hudLegs} rain={rain} onRain={onRain} />
    </div>
  )
}

function segBand(seg: string, rain: boolean) {
  const [, , m, s] = SEGS[seg]
  const mu = Math.log(m * (rain ? 1.3 : 1))
  const sd = s * (rain ? 1.5 : 1)
  return { med: Math.exp(mu), lo: Math.exp(mu - 1.645 * sd), hi: Math.exp(mu + 1.645 * sd) }
}

function HarborHud({
  t,
  bVisible,
  bLag,
  legs,
  rain,
  onRain,
}: {
  t: number
  bVisible: boolean
  bLag: number | null
  legs: [string, number][]
  rain: boolean
  onRain?: () => void
}) {
  const anyRed = legs.some(([k, T]) => T > segBand(k, false).hi)
  return (
    <div
      className="absolute inset-x-2.5 bottom-2.5 z-[15] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border border-[#B59E78]/25 bg-[#090E13]/86 px-3 py-1.5 backdrop-blur-[8px]"
      data-testid="harbor-hud"
    >
      <div className="flex shrink-0 items-center gap-3 text-[12px]" data-testid="harbor-status">
        <span className="font-mono text-[12.5px] text-[#DCD4C4]">{clock22(Math.min(t, 46))}</span>
        <span className="font-serif-tc text-[12px]" style={{ color: !bVisible || bLag === null ? '#88A49E' : '#BF7A76' }} data-testid="harbor-status-black">
          {!bVisible || bLag === null ? '黑車：甩掉了' : `黑車：落後約 ${Math.max(0, bLag).toFixed(1)} 分`}
        </span>
        <span className="border border-[#B59E78]/25 bg-[#121B23] px-1.5 py-px font-serif-tc text-[10.5px] text-[#7F8D96]">
          {rain ? '雨天模式' : '晴天模式'}
        </span>
        {anyRed && !rain && onRain && (
          <button
            type="button"
            className="border border-[#B59E78] bg-[#1F2C38] px-2 py-0.5 font-serif-tc text-[11px] text-[#DCD4C4] transition-colors hover:bg-[#273846]"
            style={{ boxShadow: 'inset 0 -2px 0 #B59E78' }}
            onClick={onRain}
            data-testid="harbor-rain"
          >
            切換雨天模式
          </button>
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2 overflow-x-auto font-serif-tc text-[11.5px] text-[#7F8D96]" data-testid="harbor-segments">
        {legs.length === 0 ? (
          <span>還沒開出閘門</span>
        ) : (
          legs.map(([k, T], idx) => {
            const b = segBand(k, rain)
            const out = T > b.hi || T < b.lo
            return (
              <span key={k} className="inline-flex shrink-0 items-baseline gap-1 whitespace-nowrap" data-seg={k} data-out={out ? 1 : 0}>
                {idx > 0 && <span className="mr-1 text-[#B59E78]/35">｜</span>}
                <span>{SEG_ZH[k]}</span>
                <b className="font-mono font-normal" style={{ color: out ? '#BF7A76' : '#88A49E' }}>
                  實跑 {T.toFixed(1)} 分
                </b>
              </span>
            )
          })
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 車
function ChaserCar({ c, kind, s, rp }: { c: CarSprite; kind: 'grey' | 'black'; s: number; rp: RunPath }) {
  const p = atArc(rp.poly, s)
  // 還在棧橋更北邊（畫面外的船邊）就先不畫
  if (s < 0) return null
  return <Car c={c} x={p.x} y={p.y} a={p.a} kind={kind} moving />
}

function Car({ c, x, y, a, kind, moving, known, o = 1 }: { c: CarSprite; x: number; y: number; a: number; kind: 'oscar' | 'grey' | 'black'; moving: boolean; known?: boolean; o?: number }) {
  const w = carW(c)
  const L = c.len
  const sc = L / (c.box[3] - c.box[1])
  const braking = !moving && !known
  // 雨夜電影雙錐羽化前大燈：綠車暖琥珀、灰車冷灰白、黑車冰冷白；移除舊版車底漂浮暖光墊
  const beamBg =
    kind === 'oscar'
      ? 'linear-gradient(0deg, rgba(246,226,184,0.74) 0%, rgba(226,194,134,0.30) 35%, rgba(210,175,118,0.08) 70%, rgba(210,175,118,0) 100%)'
      : kind === 'grey'
        ? 'linear-gradient(0deg, rgba(232,236,238,0.52) 0%, rgba(210,220,226,0.20) 40%, rgba(200,210,218,0) 100%)'
        : 'linear-gradient(0deg, rgba(208,224,240,0.64) 0%, rgba(155,188,222,0.24) 40%, rgba(130,170,210,0) 100%)'
  const coreCol = kind === 'oscar' ? '#F8EFD9' : kind === 'grey' ? '#E4E8EC' : '#DCE8F5'
  const coreGlow = kind === 'oscar' ? 'rgba(235,210,155,0.8)' : kind === 'grey' ? 'rgba(215,222,228,0.65)' : 'rgba(175,205,235,0.75)'
  const coneW = Math.round(w * 0.92)
  const coneH = kind === 'oscar' ? 92 : kind === 'grey' ? 84 : 88

  return (
    <div
      className="pointer-events-none absolute left-0 top-0"
      style={{ transform: `translate(${x}px, ${y}px) rotate(${a}deg)`, opacity: known ? 0.92 * o : o }}
      data-car={kind}
      data-lights="v2"
      data-braking={braking ? 1 : 0}
      data-x={x.toFixed(1)}
      data-y={y.toFixed(1)}
    >
      {/* 雙錐外擴羽化前大燈（左右獨立光束＋mix-blend-mode: screen） */}
      {!known &&
        ([-1, 1] as const).map((side) => (
          <div
            key={`beam-${side}`}
            className="absolute"
            style={{
              left: side < 0 ? -w * 0.56 - coneW * 0.34 : w * 0.56 - coneW * 0.66,
              top: -L / 2 - coneH + 5,
              width: coneW,
              height: coneH,
              background: beamBg,
              clipPath: 'polygon(36% 100%, 64% 100%, 100% 0%, 0% 0%)',
              filter: 'blur(4px)',
              mixBlendMode: 'screen',
              transformOrigin: 'bottom center',
              transform: `rotate(${side * 6}deg)`,
            }}
          />
        ))}
      {/* 車尾濕地微紅散射反光（行駛中微弱，煞車停等時增強） */}
      {!known &&
        ([-1, 1] as const).map((side) => (
          <div
            key={`wash-${side}`}
            className="absolute"
            style={{
              left: side < 0 ? -w / 2 - 4 : w / 2 - 14,
              top: L / 2 - 2,
              width: 18,
              height: braking ? 34 : 20,
              background: 'radial-gradient(ellipse 55% 85% at 50% 10%, rgba(205,52,44,0.55), rgba(175,38,32,0.16) 55%, transparent 100%)',
              filter: 'blur(3px)',
              mixBlendMode: 'screen',
              opacity: braking ? 0.88 : 0.24,
              transition: 'opacity 200ms ease, height 200ms ease',
            }}
          />
        ))}
      {/* 車身主圖 */}
      <div
        className="absolute"
        style={{
          left: -w / 2,
          top: -L / 2,
          width: w,
          height: L,
          backgroundImage: `url(${HARBOUR_CARS})`,
          backgroundSize: `${1536 * sc}px ${1024 * sc}px`,
          backgroundPosition: `${-c.box[0] * sc}px ${-c.box[1] * sc}px`,
          filter: `drop-shadow(3px 4px 2.5px rgba(0,0,0,0.68))${known ? ' brightness(0.85)' : ''}`,
        }}
      />
      {/* 雙前大燈燈芯 */}
      {!known &&
        ([-1, 1] as const).map((side) => (
          <div
            key={`core-${side}`}
            className="absolute rounded-full"
            style={{
              left: side * (w / 2 - 6) - 2.5,
              top: -L / 2 - 1,
              width: 5,
              height: 4,
              background: coreCol,
              boxShadow: `0 0 7px 2px ${coreGlow}`,
            }}
          />
        ))}
      {/* 雙點煞車尾燈 */}
      {!known &&
        ([-1, 1] as const).map((side) => (
          <div
            key={`tail-${side}`}
            className="absolute rounded-[2px]"
            style={{
              left: side * (w / 2 - 6) - 3,
              top: L / 2 - 2,
              width: 6,
              height: 3.5,
              background: braking ? '#E34C44' : '#C93B34',
              boxShadow: braking ? '0 0 11px 2.5px rgba(220,58,48,0.92)' : '0 0 5px 1px rgba(201,59,52,0.65)',
              transition: 'all 200ms ease',
            }}
          />
        ))}
      {/* 黑車車頂的冷反光：灰階也分得出黑車和綠車 */}
      {kind === 'black' && <div className="absolute" style={{ left: -w / 2 + 4, top: -L * 0.18, width: w - 8, height: L * 0.34, background: 'linear-gradient(115deg, rgba(190,215,250,0) 20%, rgba(190,215,250,0.38) 48%, rgba(190,215,250,0) 72%)', borderRadius: 4 }} />}
    </div>
  )
}

/** 奧斯卡的象牙定位角：畫在遮罩上面，進機廠、城門時也找得到他 */
function Locator({ x, y, a, s }: { x: number; y: number; a: number; s: number }) {
  // 角的長度、粗細在螢幕上至少 9 px、2 px：全景縮小時也看得到
  const k = Math.max(1, 0.95 / s)
  const w = carW(CAR.oscar) + 8 + 4 * k
  const L = CAR.oscar.len + 8 + 4 * k
  const arm = 9.5 * k
  const bw = 2.4 * k
  const st = { position: 'absolute' as const, borderColor: '#EFE3C4', borderStyle: 'solid', width: arm, height: arm, filter: `drop-shadow(0 0 ${1.6 * k}px rgba(0,0,0,0.95))` }
  return (
    <div className="pointer-events-none absolute left-0 top-0" style={{ transform: `translate(${x}px, ${y}px) rotate(${a}deg)` }} data-testid="harbor-oscar">
      <div style={{ ...st, left: -w / 2, top: -L / 2, borderWidth: `${bw}px 0 0 ${bw}px` }} />
      <div style={{ ...st, left: w / 2 - arm, top: -L / 2, borderWidth: `${bw}px ${bw}px 0 0` }} />
      <div style={{ ...st, left: -w / 2, top: L / 2 - arm, borderWidth: `0 0 ${bw}px ${bw}px` }} />
      <div style={{ ...st, left: w / 2 - arm, top: L / 2 - arm, borderWidth: `0 ${bw}px ${bw}px 0` }} />
    </div>
  )
}

// ------------------------------------------------------------------ 開合橋
function Barrier({ down }: { down: number }) {
  const [bx0, by0, bx1, by1] = BARRIER.src
  const sc = BARRIER.len / (bx1 - bx0)
  const ang = BARRIER.upDeg + (BARRIER.downDeg - BARRIER.upDeg) * down
  const px = (BARRIER.pivotSrc[0] - bx0) * sc
  const py = (BARRIER.pivotSrc[1] - by0) * sc
  return (
    <div
      className="pointer-events-none absolute left-0 top-0"
      style={{
        width: (bx1 - bx0) * sc,
        height: (by1 - by0) * sc,
        transformOrigin: `${px}px ${py}px`,
        transform: `translate(${BARRIER.pivot[0] - px}px, ${BARRIER.pivot[1] - py}px) rotate(${ang}deg) scaleY(1.7)`,
        backgroundImage: `url(${HARBOUR_PARTS})`,
        backgroundSize: `${1536 * sc}px ${1024 * sc}px`,
        backgroundPosition: `${-bx0 * sc}px ${-by0 * sc}px`,
        filter: 'drop-shadow(1.5px 2px 1.5px rgba(0,0,0,0.7)) brightness(0.92)',
      }}
      data-testid="harbor-barrier"
      data-down={down.toFixed(2)}
    />
  )
}
function BridgeLights({ still }: { still: boolean }) {
  return (
    <>
      {BARRIER.lights.map(([x, y], i) => (
        <motion.div
          key={i}
          className="pointer-events-none absolute rounded-full"
          style={{ left: x - 9, top: y - 9, width: 18, height: 18, background: 'radial-gradient(circle, rgba(255,90,70,0.95) 0 22%, rgba(255,70,60,0.35) 45%, rgba(255,70,60,0) 72%)' }}
          animate={still ? { opacity: 0.85 } : { opacity: [0.25, 1, 0.25] }}
          transition={still ? undefined : { repeat: Infinity, duration: 0.84, delay: i * 0.42 }}
          data-testid="harbor-bridge-light"
        />
      ))}
    </>
  )
}

// ------------------------------------------------------------------ 電車：照 core.ts 的發車時刻表，在平交道上佔 0.75 分鐘
const TRAM_STARTS = Array.from({ length: 60 }, (_, m) => m).filter((m) => Math.abs(tramWait(m) - 0.75) < 1e-9)
const TRAM_SPEED = TRAM.len / 0.75
function tramsAt(t: number): { front: number; o: number }[] {
  const out: { front: number; o: number }[] = []
  for (const c of TRAM_STARTS) {
    const front = TRAM.crossX + TRAM_SPEED * (t - c)
    if (front < TRAM.x0 || front > TRAM.x1 + TRAM.len) continue
    const fin = Math.min(1, (front - TRAM.x0) / 40)
    const fout = Math.min(1, (TRAM.x1 + TRAM.len - front) / 60)
    out.push({ front, o: Math.max(0, Math.min(fin, fout)) })
  }
  return out
}
function TramSprite({ x, o }: { x: number; o: number }) {
  const [sx0, sy0, sx1] = TRAM.src
  const sc = TRAM.len / (sx1 - sx0)
  const h = tramH()
  return (
    <div
      className="pointer-events-none absolute left-0 top-0"
      style={{
        width: TRAM.len,
        height: h,
        opacity: o,
        transform: `translate(${x - TRAM.len}px, ${TRAM.railY - h}px)`,
        backgroundImage: `url(${HARBOUR_TRAM})`,
        backgroundSize: `${2172 * sc}px ${724 * sc}px`,
        backgroundPosition: `${-sx0 * sc}px ${-sy0 * sc}px`,
        filter: 'drop-shadow(2px 4px 3px rgba(0,0,0,0.6))',
      }}
      data-testid="harbor-tram"
    />
  )
}

// ------------------------------------------------------------------ 岔路：懸停即時高亮雙層流動導航軌跡，未選岔路壓暗
const DETOUR_OPTS = new Set(['detour', 'quay', 'public', 'bell', 'uphill'])

function Highlights({ pieces, hoverOption, reduced }: { pieces: LitPiece[]; hoverOption: string | null; reduced: boolean }) {
  return (
    <svg className="pointer-events-none absolute inset-0" width={IMG_W} height={IMG_H} viewBox={`0 0 ${IMG_W} ${IMG_H}`}>
      <defs>
        <filter id="hb-glow" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <AnimatePresence>
        {pieces.map(({ key: k, optId, pts }) => {
          const d = 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')
          const isHot = hoverOption === optId
          const isDim = hoverOption !== null && !isHot
          const alt = DETOUR_OPTS.has(optId)
          const glowCol = alt ? 'rgba(100,128,122,0.45)' : 'rgba(216,204,180,0.38)'
          const lineCol = alt ? '#88A49E' : '#DCD2BE'
          return (
            <motion.g
              key={k}
              initial={{ opacity: 0 }}
              animate={{ opacity: isHot ? 1 : isDim ? 0.16 : 0.68 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.25 }}
              data-lit={k}
              data-opt={optId}
              data-hot={isHot ? 1 : 0}
            >
              <path d={d} stroke={glowCol} strokeWidth={isHot ? 16 : 12} fill="none" strokeLinecap="round" strokeLinejoin="round" filter="url(#hb-glow)" />
              <motion.path
                d={d}
                stroke={lineCol}
                strokeOpacity={isHot ? 0.96 : 0.8}
                strokeWidth={isHot ? 3.4 : 2.3}
                fill="none"
                strokeDasharray="9 7"
                strokeLinecap="round"
                initial={{ strokeDashoffset: 0 }}
                animate={!reduced && isHot ? { strokeDashoffset: -32 } : { strokeDashoffset: 0 }}
                transition={!reduced && isHot ? { repeat: Infinity, duration: 0.9, ease: 'linear' } : undefined}
              />
            </motion.g>
          )
        })}
      </AnimatePresence>
    </svg>
  )
}

function TagLabel({
  x,
  y,
  s,
  text,
  sub,
  tone = '#DCD4C4',
  border,
  testid,
}: {
  x: number
  y: number
  s: number
  text: string
  sub?: string
  tone?: string
  border?: string
  testid?: string
}) {
  // 字在螢幕上維持 11–12 px：抵銷鏡頭縮放
  const k = 1 / s
  return (
    <div className="pointer-events-none absolute left-0 top-0" style={{ transform: `translate(${x}px, ${y}px) scale(${k})` }} data-testid={testid}>
      <div
        className={`-translate-x-1/2 -translate-y-1/2 bg-[#0A1016]/92 px-2 font-serif-tc text-[11.5px] shadow-[0_3px_10px_rgba(0,0,0,0.65)] ${sub ? 'py-[3px] text-center leading-[1.3]' : 'whitespace-nowrap py-[2px] leading-tight'}`}
        style={{ color: tone, border: border ? `1px solid ${border}` : undefined }}
      >
        <div className={sub ? 'whitespace-nowrap font-bold' : undefined}>{text}</div>
        {sub && <div className="whitespace-nowrap text-[11px] opacity-90">{sub}</div>}
      </div>
    </div>
  )
}

function riskNoteFor(choiceKey: string | null, at: string, optId: string): { text: string; sub?: string; tone: string; border: string } | null {
  if (!choiceKey) return null
  if (choiceKey === 'D1')
    return optId === 'quay'
      ? { text: '碼頭便道・避開灰車視線', tone: '#9FBAB4', border: '#64807A' }
      : { text: '海關路寬・灰車停在北邊', tone: '#CFA09D', border: '#9E4F4C' }
  if (choiceKey === 'D3')
    return optId === 'cross'
      ? { text: '22:30 開橋', sub: `雨天估計有 ${pct(sp4().harbor.r5.p_rain)} 的機會趕不上`, tone: '#CFA09D', border: '#9E4F4C' }
      : { text: '繞過開合橋・多花約 1.8 分', tone: '#9FBAB4', border: '#64807A' }
  if (choiceKey === 'D4' && at === 'F')
    return optId === 'staff'
      ? { text: '卸貨巷寬 2.1 米・易擦後照鏡', tone: '#CFA09D', border: '#9E4F4C' }
      : { text: '魚市街・可能等魚貨車 1 分', tone: '#DCD4C4', border: '#B59E78' }
  if (choiceKey === 'D4' && at === 'T')
    return optId === 'staff'
      ? { text: '電車機廠・路面窄暗', tone: '#DCD4C4', border: '#B59E78' }
      : { text: '廣場平交道・可能要等電車', tone: '#CFA09D', border: '#9E4F4C' }
  if (choiceKey === 'D5')
    return optId === 'bell'
      ? { text: '鐘樓街・繞開直道拉開視距', tone: '#9FBAB4', border: '#64807A' }
      : { text: '港邊路・直衝靠岸', tone: '#DCD4C4', border: '#B59E78' }
  if (choiceKey === 'D6')
    return optId === 'canal'
      ? { text: '運河堤・雨天石磚易打滑', tone: '#CFA09D', border: '#9E4F4C' }
      : { text: '上坡巷・穩妥直上纜車站', tone: '#9FBAB4', border: '#64807A' }
  return null
}

type LitPiece = { key: string; optId: string; pts: Pt[] }
function MapLabels({
  t,
  departAt,
  intro,
  s,
  pieces,
  choiceKey,
  at,
  hoverOption,
}: {
  t: number
  departAt: number
  intro: boolean
  s: number
  pieces: LitPiece[]
  choiceKey: string | null
  at: string
  hoverOption: string | null
}) {
  const [gx, gy] = NODE_PT.G
  const [lx, ly] = NODE_PT.L
  const [xx, xy] = NODE_PT.X
  // 每個選項只在代表路段上浮出一張白話風險牌（避免 D3 cross 的 e3/e4 重複兩張）
  const seenRiskOpt = new Set<string>()
  return (
    <>
      <TagLabel x={gx + 44} y={gy + 64} s={s} text="九號碼頭閘門" />
      <TagLabel x={lx - 34} y={ly - 38} s={s} text={t >= departAt ? '纜車下站・22:41 已發車' : '纜車下站・末班 22:41'} tone="#88A49E" />
      {(intro || (t > 24 && t < 37)) && !pieces.length && <TagLabel x={xx + 20} y={xy - 80} s={s} text="鹽倉開合橋・22:30 開橋" tone="#BF7A76" border="#9E4F4C" />}
      {pieces.map(({ key: k, optId, pts }) => {
        const pl = polyOf(pts)
        const p = atArc(pl, (LABEL_F[k] ?? 0.5) * pl.len)
        const isHot = hoverOption === optId
        if (hoverOption !== null && !isHot) return null
        const risk = isHot && !seenRiskOpt.has(optId) ? riskNoteFor(choiceKey, at, optId) : null
        if (risk) seenRiskOpt.add(optId)
        return (
          <TagLabel
            key={k}
            x={p.x}
            y={p.y - (risk?.sub ? 32 : 24)}
            s={s}
            text={risk ? risk.text : SEG_ZH[k]}
            sub={risk?.sub}
            tone={risk ? risk.tone : '#DCD4C4'}
            border={risk ? risk.border : 'rgba(181,158,120,0.35)'}
            testid={risk ? 'harbor-risk-badge' : undefined}
          />
        )
      })}
    </>
  )
}

function HitFlash({ x, y, a, why }: { x: number; y: number; a: number; why: string }) {
  // 擦撞的位置：柵欄打後車廂、後照鏡在側面，其餘在車頭
  const off = why === 'scrape' ? CAR.oscar.len * 0.38 : why === 'mirror' ? 0 : -CAR.oscar.len * 0.4
  const side = why === 'mirror' ? carW(CAR.oscar) * 0.55 : 0
  const rad = (a * Math.PI) / 180
  const hx = x - Math.sin(rad) * off + Math.cos(rad) * side
  const hy = y + Math.cos(rad) * off + Math.sin(rad) * side
  return (
    <motion.div
      key={why}
      className="pointer-events-none absolute rounded-full"
      style={{ left: hx - 22, top: hy - 22, width: 44, height: 44, background: 'radial-gradient(circle, rgba(255,246,220,0.95) 0 12%, rgba(255,214,150,0.5) 34%, rgba(255,200,120,0) 70%)' }}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: [0, 1, 0], scale: [0.6, 1.15, 1.3] }}
      transition={{ duration: 0.5 }}
      data-testid="harbor-hit"
      data-why={why}
    />
  )
}

