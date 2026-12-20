// CH3 主賭廳桌面（Wave12 A70～A80）的純邏輯：桌面透視、兩個牌位上各放哪一張、每翻一張牌的事件。
// 畫面在 TableFelt.tsx；這裡不碰 React，npm run check 直接驗。
import type { Card, MainTable } from './core'

/** A70 底圖的原尺寸。桌面上的牌、籌碼、手都用這個座標系，跟底圖一起縮放。 */
export const WORLD_W = 1672
export const WORLD_H = 941

/** 牌面圖（A71、A74～A77）的原尺寸與牌身的範圍（四周留透明邊） */
export const CARD_W = 700
export const CARD_H = 1000
const CARD_BOX = { x0: 13, y0: 19, x1: 686, y1: 982 }
/** 右牌位在桌面座標上離左牌位多遠（跟左牌位同一張桌面，平移即可） */
export const SLOT_DX = 870

/** A37 原畫上兩張牌的四個角（底圖座標，左上、右上、右下、左下）。A70 就是 A37 拿掉這兩張牌，所以牌位照這裡放。 */
export const A37_QUADS: [number, number][][] = [
  [
    [632, 655],
    [825, 659],
    [732, 846],
    [479, 826],
  ],
  [
    [877, 659],
    [1088, 662],
    [1096, 852],
    [818, 845],
  ],
]

type M3 = [number, number, number, number, number, number, number, number, number]

/** 解 8 個未知數的最小平方（正規方程，高斯消去）：src→dst 的投影變換 */
function homography(src: [number, number][], dst: [number, number][]): M3 {
  const rows: number[][] = []
  const rhs: number[] = []
  src.forEach(([x, y], i) => {
    const [u, v] = dst[i]
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y])
    rhs.push(u)
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y])
    rhs.push(v)
  })
  const n = 8
  const A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (j < n ? rows.reduce((s, r) => s + r[i] * r[j], 0) : rows.reduce((s, r, k) => s + r[i] * rhs[k], 0))))
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = A[r][c] / A[c][c]
      for (let j = c; j <= n; j++) A[r][j] -= f * A[c][j]
    }
  }
  const h = A.map((r, i) => r[n] / r[i])
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1]
}

/** 桌面座標（左牌位＝牌面圖原座標，右牌位往右平移 SLOT_DX）→ 底圖座標。兩張牌一起擬合，誤差約 4 px。 */
export const FELT_H: M3 = (() => {
  const { x0, y0, x1, y1 } = CARD_BOX
  const rect: [number, number][] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]
  const src = [...rect, ...rect.map(([x, y]) => [x + SLOT_DX, y] as [number, number])]
  return homography(src, [...A37_QUADS[0], ...A37_QUADS[1]])
})()

export function feltToWorld(x: number, y: number, H: M3 = FELT_H): [number, number] {
  const w = H[6] * x + H[7] * y + H[8]
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]
}

/** CSS matrix3d（transform-origin 0 0）：桌面那一層的子元素照桌面座標排，畫出來就躺在絨布上 */
export function feltMatrix3d(H: M3 = FELT_H): string {
  const [a, b, c, d, e, f, g, h, i] = H
  return `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, i].map((v) => +v.toPrecision(10)).join(',')})`
}

// ---------------------------------------------------------------- 牌位
/** 一張翻開那一刻：剛翻的牌（右牌位）跟它要比的那張潮（左牌位）並排。at＝剛翻的牌在牌盒揭露順序裡是第幾張（0 起算） */
export interface FeltCmp {
  prev: Card
  card: Card
  at: number
  dead: boolean
}
export interface FeltState {
  /** 牌盒已經翻開幾張（含第一張潮與死潮重翻） */
  n: number
  cmp: FeltCmp | null
  /** 袖扣鏡頭被擋住（敲杯那一手，從開牌到鏡頭回來）：桌上一張牌面都不能畫 */
  camOff: boolean
}
/** 一個牌位：id＝這張牌在牌盒揭露順序裡的位置（同一張牌從右牌位移到左牌位是同一個元件）；face＝null 是牌背 */
export interface FeltSlot {
  id: number
  slot: 0 | 1
  face: Card | null
}

/**
 * 桌上兩個牌位各是哪一張。
 * 平常：左＝當前潮（跟「當前潮」資訊列同一張），右＝下一張，牌背。
 * 翻牌那一刻：左＝上一張潮（或被翻掉的死潮），右＝剛翻開的牌。
 * 鏡頭被擋住：位置照樣算，牌面一律不給（只剩牌背，而且上面還蓋著粗花呢）。
 */
export function feltSlots(f: FeltState, tide: Card | null): FeltSlot[] {
  if (f.n <= 0) return []
  const hide = (c: Card | null) => (f.camOff ? null : c)
  if (f.cmp) {
    const { prev, card, at } = f.cmp
    return [
      { id: at - 1, slot: 0, face: hide(prev) },
      { id: at, slot: 1, face: hide(card) },
    ]
  }
  return [
    { id: f.n - 1, slot: 0, face: hide(tide) },
    { id: f.n, slot: 1, face: null },
  ]
}

// ---------------------------------------------------------------- 翻牌事件
/** 每翻開一張牌發一次（照 core 揭露的順序）。之後的場次要在某一張牌翻開時接台詞，就掛在這裡。 */
export interface FlipEvent {
  /** 本局第幾次翻牌（從 1 起算；開局第一張潮不算） */
  seq: number
  /** 這張牌屬於第幾手（死潮重翻算在剛打完的那一手後面） */
  hand: number
  kind: 'HAND' | 'DEAD'
  card: Card
  prev: Card
  at: number
  /** 鏡頭有沒有拍到（敲杯那一手是 false） */
  seen: boolean
}
export const FLIP_EVENT = 'ch3-flip'

/** 剛打完一手（t.play 之後）：這一手開出來的那一張 */
export function handFlip(t: MainTable, prev: Card): FeltCmp {
  return { prev, card: t.tide, at: t.revealed.length - 1, dead: false }
}
/** 潮是 1 或 9：一張一張重翻（t.redrawDead 一次翻完，這裡拆成一張一張給畫面與事件用） */
export function deadFlips(t: MainTable): FeltCmp[] {
  return t.redrawDead().map((d) => ({ prev: d.dead, card: d.next, at: t.revealed.indexOf(d.next), dead: true }))
}

// ---------------------------------------------------------------- 籌碼
/** 注額級距 → 籌碼塔（沿用第一輪的級距）：≤300 一座矮塔、≤1,000 一座中塔、≤2,500 中＋矮、再大是高＋中＋矮。0＝矮、1＝中、2＝高 */
export function stacksFor(amt: number): number[] {
  if (amt <= 300) return [0]
  if (amt <= 1000) return [1]
  if (amt <= 2500) return [1, 0]
  return [2, 1, 0]
}
