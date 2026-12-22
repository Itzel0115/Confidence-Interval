// CH4 船剖面小圖（A113 全船剖面＋A114 船殼）的幾何：甲板分界、每格在剖面上的位置、奧斯卡走的路、追兵站哪一層。
// 位置全部來自 core 的格子圖和機率雲，這裡不另外算機率。甲板分界量自 A113。
import { EDGES, NODES, PURSUERS, laneOf } from './core'
import type { Beliefs, Pursuer } from './core'

export const CUT_SRC = 'assets/ch4stage/ch4_meridian_cutaway_A113.webp'
export const HULL_SRC = 'assets/ch4stage/ch4_meridian_hull_overlay_A114.webp'
/** A114 只留外緣一圈（BUILD/tools/ship_hull_rim.py 產生） */
export const HULL_RIM_SRC = 'assets/ch4stage/ch4_meridian_hull_rim_A114r.webp'
export const DOOR_CLOSED_SRC = 'assets/ch4stage/ch4_stairwell_closed_A115.webp'
export const DOOR_OPEN_SRC = 'assets/ch4stage/ch4_stairwell_open_A116.webp'
/** A113、A114 同一張畫布 */
export const CUT_W = 1672
export const CUT_H = 941

export const DECKS = [8, 7, 6, 5, 4, 3, 2] as const
export type Deck = (typeof DECKS)[number]
export const DECK_ZH: Record<number, string> = { 8: '八層 廚房', 7: '七層 圖書室', 6: '六層 套房', 5: '五層 賭場', 4: '四層 登船口', 3: '三層', 2: '二層 補給門' }
/** 冷暗船圖印記用的短標籤 */
export const DECK_SHORT: Record<Deck, { code: string; name: string }> = {
  8: { code: '8F', name: '廚房' },
  7: { code: '7F', name: '圖書室' },
  6: { code: '6F', name: '套房' },
  5: { code: '5F', name: '賭場' },
  4: { code: '4F', name: '登船口' },
  3: { code: '3F', name: '船員艙' },
  2: { code: '2F', name: '補給門' },
}
/** 每一層的上下緣（A113 的 y） */
export const DECK_BAND: Record<Deck, [number, number]> = { 8: [302, 369], 7: [369, 426], 6: [426, 484], 5: [484, 542], 4: [542, 602], 3: [602, 661], 2: [661, 720] }
/** 每一層船殼裡面的左右（A114 在這一層中線的邊緣往內 13 px；八層只有中間那一段上層建築） */
export const DECK_X: Record<Deck, [number, number]> = { 8: [360, 1372], 7: [142, 1572], 6: [170, 1545], 5: [191, 1533], 4: [206, 1527], 3: [218, 1523], 2: [230, 1515] }
/** 樓層標示精準座標（A113 原圖座標）：垂直置中於 DECK_BAND，水平貼齊船首鋼板內緣 +18px，絕不凸出船身 */
export function deckLabelPos(deck: Deck): { x: number; y: number } {
  const [y0, y1] = DECK_BAND[deck]
  return { x: DECK_X[deck][0] + 18, y: (y0 + y1) / 2 }
}
/** 小圖取景：整艘船身（含船底弧線），左右多留的部分照 A113 自己的海 */
export const CROP = { x: 84, y: 296, w: 1520, h: 510 }

/** 格子在剖面上的 x：乘客區照前中後三段，大樓梯在中間；船員巷子靠兩頭的樓梯井；外甲板在船尾外側那一格 */
const LANE_X: Record<string, Record<string, number>> = {
  P: { F: 520, M: 845, A: 1170 },
  C: { F: 360, M: 690, A: 1378 },
}
export const X_DECK_X = 1478
/** 一格在剖面上的位置：x 和這一層的地板 y */
export function cellPoint(n: string): { x: number; y: number; deck: Deck } {
  const deck = Number(n[0]) as Deck
  const lane = laneOf(n)
  const x = lane === 'X' ? X_DECK_X : LANE_X[lane][n.slice(-1)]
  return { x, y: DECK_BAND[deck][1] - 5, deck }
}

const NB: Record<string, string[]> = Object.fromEntries(NODES.map((n) => [n, [] as string[]]))
for (const [a, b] of EDGES) {
  NB[a].push(b)
  NB[b].push(a)
}
/** 格子圖上的最短路（含兩端） */
export function shortest(a: string, b: string): string[] {
  if (a === b) return [a]
  const prev: Record<string, string | null> = { [a]: null }
  const q = [a]
  while (q.length) {
    const x = q.shift()!
    for (const y of NB[x]) {
      if (y in prev) continue
      prev[y] = x
      if (y === b) {
        const out = [b]
        let c = x
        while (c !== null) {
          out.unshift(c)
          c = prev[c] as string
        }
        return out
      }
      q.push(y)
    }
  }
  return [a, b]
}
const dist = (a: string, b: string) => shortest(a, b).length - 1

/** 奧斯卡選完路後在剖面上走的格子：從現在的格子沿選的路走到下一個停點。
    停點就在路上：走到第一次碰到它為止；不在路上：走到外甲板的死路（引水梯）就整條走完再繞回去，
    否則從路上離停點最近的那一格轉過去（側門大樓梯：走到六層再鑽進員工門）。每一步都是格子圖上相鄰的兩格。 */
export function walkPath(from: string, route: string[], to: string): string[] {
  const seq = [from]
  for (const c of route) if (c !== seq[seq.length - 1]) seq.push(...shortest(seq[seq.length - 1], c).slice(1))
  const hit = seq.indexOf(to, 1)
  if (hit > 0) return seq.slice(0, hit + 1)
  let cut = seq.length - 1
  if (laneOf(route[route.length - 1]) !== 'X') {
    let best = Infinity
    seq.forEach((c, i) => {
      const d = dist(c, to)
      if (i > 0 && d < best) {
        best = d
        cut = i
      }
    })
  }
  return seq.slice(0, cut + 1).concat(shortest(seq[cut], to).slice(1))
}

/** 追兵站哪一層：機率雲裡機率加起來最大的那一層；x 照那一層裡的機率加權；conf＝那一層的機率（越小越淡） */
export interface Stand {
  p: Pursuer
  deck: Deck
  x: number
  conf: number
}
export function standOf(bs: Beliefs): Stand[] {
  const out = PURSUERS.map((p) => {
    const mass: Record<number, number> = {}
    const wx: Record<number, number> = {}
    NODES.forEach((n, i) => {
      const v = bs[p][i] ?? 0
      const { x, deck } = cellPoint(n)
      mass[deck] = (mass[deck] ?? 0) + v
      wx[deck] = (wx[deck] ?? 0) + v * x
    })
    let deck: Deck = 8
    for (const d of DECKS) if ((mass[d] ?? 0) > (mass[deck] ?? 0)) deck = d
    const m = mass[deck] ?? 0
    return { p, deck, x: m > 0 ? wx[deck] / m : (DECK_X[deck][0] + DECK_X[deck][1]) / 2, conf: m }
  })
  // 同一層站得太近就左右讓開
  for (const d of DECKS) {
    const on = out.filter((s) => s.deck === d).sort((a, b) => a.x - b.x)
    for (let i = 1; i < on.length; i++) if (on[i].x - on[i - 1].x < 34) on[i].x = on[i - 1].x + 34
  }
  return out
}
/** 淡到多淡：最確定 1，最不確定 0.28 */
export const standOpacity = (conf: number) => 0.28 + 0.72 * Math.max(0, Math.min(1, conf))

/** 哪幾句台詞提到哪幾個手下（剪影閃一下） */
export const NAMED: Record<string, Pursuer[]> = {
  CH4_087: ['ring'],
  CH4_089_SPOT2: ['ring'],
  CH4_090: ['glove', 'ring'],
  CH4_094_MISS: ['flat'],
  CH4_095: ['flat'],
  CH4_096_CASINO: ['scarf'],
  CH4_098_CAM: ['glove'],
  CH4_098_CASINO: ['scarf'],
  CH4_099_PILOT: ['scarf'],
}

/** 船上攝影機：在哪一層、跳出哪一張截圖（賭場用主賭廳，登船口用登船口守衛；六層走廊沒有指定，暫用員工走廊那張） */
export const CAM_VIEW: Record<string, { deck: Deck; shot: string; zh: string }> = {
  cam6: { deck: 6, shot: 'il_sp4_04_service_corridor', zh: '六層走廊' },
  casino: { deck: 5, shot: 'il_sp3_01_main_hall', zh: '五層賭場' },
  gangway: { deck: 4, shot: 'il_sp4_05_gangway_guards', zh: '四層登船口' },
}

/** 小圖在一個盒子裡的縮放和位移：盒子高度放下整個取景，左右置中（多出來的照 A113 自己的海） */
export function fitCrop(boxW: number, boxH: number) {
  const s = boxH / CROP.h
  return { s, ox: boxW / 2 - (CROP.x + CROP.w / 2) * s, oy: -CROP.y * s }
}
/** 寫 R 時收成一條：只剩奧斯卡那一層，盒子的高度放下那一層，左右跟著奧斯卡 */
export function fitDeck(boxW: number, boxH: number, deck: Deck, x: number) {
  const [y0, y1] = DECK_BAND[deck]
  const s = boxH / (y1 - y0 + 8)
  const [lo, hi] = [CROP.x, CROP.x + CROP.w]
  const cx = Math.max(lo + boxW / 2 / s, Math.min(hi - boxW / 2 / s, x))
  return { s, ox: boxW / 2 - cx * s, oy: -(y0 - 4) * s }
}
/** 小圖每一層的螢幕高度（px） */
export const deckPx = (s: number, deck: Deck = 5) => (DECK_BAND[deck][1] - DECK_BAND[deck][0]) * s
