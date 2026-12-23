// 遊戲的邏輯座標（1000×562.5）↔ 原畫座標（1920×1080）↔ 2.5D 世界座標。全部是純函式，不碰 three.js 與 DOM。
// 艾達的位置由遊戲算（phases/Office25D.tsx 的 walkable、planPath），這裡只把「腳底在畫面上的哪一點」換成「踩在哪個面上」。
import { C, D_STAIR_BOTTOM, D_STAIR_TOP, Dof, GEOMETRY, PLAT, S, STAIR_X, Yof, screenOf } from './spec'
import type { Piece } from './spec'

/** 邏輯座標 → 原畫 px */
export const K = 1.92
export const toScreen = (p: { x: number; y: number }): [number, number] => [p.x * K, p.y * K]

export interface Stand {
  x: number
  /** 腳底高度 */
  Y: number
  /** 往北的深度 */
  D: number
  zone: 'platform' | 'stairs' | 'floor'
}

const STEPS = 4 // 三塊踏板加平台前緣，共四階
const RISE = PLAT / STEPS
const RUN = (D_STAIR_TOP - D_STAIR_BOTTOM) / (STEPS - 1)
const SY_TOP = screenOf(0, PLAT, D_STAIR_TOP)[1]
const SY_BOTTOM = screenOf(0, 0, D_STAIR_BOTTOM)[1]

/**
 * 腳底在畫面上的 (sx, sy)，實際踩在哪裡。
 * 樓梯沿著「立面、踏面、立面…」這條折線走：畫面位置和遊戲算的完全一樣，深度等於眼睛看到的那個面。
 */
export function standAt(sx: number, sy: number): Stand {
  if (sy <= SY_TOP + 1e-6) return { x: sx, Y: PLAT, D: Dof(sy, PLAT), zone: 'platform' }
  if (sy < SY_BOTTOM && sx >= STAIR_X[0] && sx <= STAIR_X[1]) {
    let Y = PLAT
    let D = D_STAIR_TOP
    for (let i = 0; i < STEPS; i++) {
      // 立面：深度不變，高度往下一階
      if (sy <= screenOf(0, Y - RISE, D)[1] || i === STEPS - 1) return { x: sx, Y: Yof(sy, D), D, zone: 'stairs' }
      Y -= RISE
      // 踏面：高度不變，深度往前
      if (sy <= screenOf(0, Y, D - RUN)[1]) return { x: sx, Y, D: Dof(sy, Y), zone: 'stairs' }
      D -= RUN
    }
  }
  return { x: sx, Y: 0, D: Dof(sy), zone: 'floor' }
}
export const standOf = (p: { x: number; y: number }) => standAt(p.x * K, p.y * K)
/** 世界座標 → 邏輯座標（standOf 的反函數） */
export function toLogic(w: { x: number; Y: number; D: number }) {
  const [sx, sy] = screenOf(w.x, w.Y, w.D)
  return { x: sx / K, y: sy / K }
}

// ---------------------------------------------------------------- 站進家具輪廓時往前挪
type Foot = { n: string; plat: boolean; poly: [number, number][]; front: (x: number) => number }
function footOf(g: Piece): Foot | null {
  if (g.solid === false || g.t === 'card') return null
  const lvl = g.t === 'wbox' ? g.Y[0] : (g.lvl ?? 0)
  const rect = (x: [number, number], a: number, b: number): Foot => ({
    n: g.n,
    plat: lvl >= PLAT - 1,
    poly: [
      [x[0], a],
      [x[1], a],
      [x[1], b],
      [x[0], b],
    ],
    front: () => a,
  })
  if (g.t === 'wbox') return rect(g.x, g.D[0], g.D[1])
  if (g.t === 'box') {
    const D = Dof(g.base, lvl)
    return rect(g.x, D, D + Math.max(g.d / S, 3))
  }
  const poly = g.pts.map(([sx, sy]): [number, number] => [sx, Dof(sy, lvl)])
  return { n: g.n, plat: lvl >= PLAT - 1, poly, front: (x) => frontAt(poly, x) }
}
/** 多邊形在 x 這條線上最靠近鏡頭的深度 */
function frontAt(poly: [number, number][], x: number) {
  let best = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, di] = poly[i]
    const [xj, dj] = poly[j]
    if (xi === xj || x < Math.min(xi, xj) || x > Math.max(xi, xj)) continue
    best = Math.min(best, di + ((dj - di) * (x - xi)) / (xj - xi))
  }
  return best
}
function inPoly(x: number, D: number, poly: [number, number][]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, di] = poly[i]
    const [xj, dj] = poly[j]
    if (di > D !== dj > D && x < ((xj - xi) * (D - di)) / (dj - di) + xi) inside = !inside
  }
  return inside
}
const FEET = GEOMETRY.map(footOf).filter((f): f is Foot => !!f)

/** 平常就讓人往鏡頭方向浮出一點，鞋尖才不會切進地板 */
export const BASE_PULL = 14
/**
 * 沿視線把人往鏡頭拉多少（世界單位）。畫面位置不變，只影響誰擋誰。
 * 遊戲的可走範圍比家具輪廓寬鬆，會踩進椅子、傘架這類小東西的輪廓；這時拉到它前面，和平面版一樣畫在上層。
 */
export function pullAt(w: Stand): number {
  let pull = BASE_PULL
  for (const f of FEET) {
    if (f.plat !== (w.zone === 'platform')) continue
    if (inPoly(w.x, w.D, f.poly)) pull = Math.max(pull, (w.D - f.front(w.x)) / C + BASE_PULL)
  }
  return pull
}

// ---------------------------------------------------------------- 八方向
/** 畫面上的移動量 → 朝向；0＝朝鏡頭（南），π/2＝朝右（東）。往北一步在畫面上只剩 sin28°，要還原回去 */
export const headingOf = (dx: number, dy: number) => Math.atan2(dx, dy / S)
/** 朝向 → −4…4（0 南、2 東、±4 北，負的朝西）；交界留約 6° 遲滯，不會來回跳 */
export function sectorOf(heading: number, prev: number) {
  const off = Math.atan2(Math.sin(heading - (prev * Math.PI) / 4), Math.cos(heading - (prev * Math.PI) / 4))
  return Math.abs(off) > Math.PI / 8 + 0.1 ? Math.round(heading / (Math.PI / 4)) : prev
}
/** 圖集五列：南、東南、東、東北、北；朝西三個方向用鏡射 */
export function atlasRow(sector: number) {
  const row = Math.min(4, Math.abs(sector))
  return { row, flip: sector < 0 && row < 4 }
}
