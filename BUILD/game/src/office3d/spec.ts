// 2304 室 2.5D 代理幾何規格。
// 移植自製作人的 2.5D 場景實驗。所有數字都是從原畫 bg_office_room_clean（1920×1080）上量出來的螢幕座標，
// 由下面的投影關係換算成世界座標。原則只有一條：
//   「垂直的東西，放在它落地那條線的深度上，往上長到畫裡的高度。」
//
// 相機：正交投影，俯角 PITCH。世界座標 x 向右、Y 向上、D 向北（進畫面），three.js 的 z = -D。
//   screenX = x
//   screenY = 1080 - D*sin(PITCH) - Y*cos(PITCH)
// 1 世界單位 = 原畫 1 px，約 1 公分（桌高 76、門高 217）。

export const IMG_W = 1920
export const IMG_H = 1080
export const PITCH = (28 * Math.PI) / 180
export const C = Math.cos(PITCH)
export const S = Math.sin(PITCH)

/** 螢幕 y 上、位於高度 Y 的點，深度是多少 */
export const Dof = (sy: number, Y = 0) => (IMG_H - sy - Y * C) / S
/** 螢幕 y 上、位於深度 D 的點，高度是多少 */
export const Yof = (sy: number, D: number) => (IMG_H - sy - D * S) / C
export const screenOf = (x: number, Y: number, D: number): [number, number] => [x, IMG_H - D * S - Y * C]

type Span = [number, number]
type Common = { n: string; solid?: boolean; g?: 'shell'; lvl?: number }
export type Piece = Common &
  (
    | { t: 'wbox'; x: Span; D: Span; Y: Span }
    | { t: 'box'; x: Span; base: number; h: number; d: number; lift?: number }
    | { t: 'prism'; pts: Span[]; h: number }
    | { t: 'card'; pts: Span[]; base: number }
  )
export interface Lamp {
  n: string
  at: Span
  base: number
  lvl: number
  col: [number, number, number]
  I: number
  r: number
}

// ---- 樓層 -------------------------------------------------------------
export const PLAT = 58 // 北側平台比下層地板高 58（四階，每階 14.5）
export const D_STAIR_TOP = Dof(385, PLAT) // 平台前緣（樓梯口）
export const D_STAIR_BOTTOM = D_STAIR_TOP - 78 // 三塊踏板，每塊深 26
export const D_NORTH_WALL = Dof(222, PLAT) // 拱窗牆腳
export const STAIR_X: Span = [548, 1372]
const DESK_TOP = PLAT + 67 / C
const TABLE_TOP = 105 / C
const BENCH_TOP = 87 / C
const SIDEBOARD_TOP = 78 / C

// ---- 幾何 -------------------------------------------------------------
// wbox ：直接給世界座標的方塊        { x:[a,b], D:[a,b], Y:[a,b] }
// box  ：用螢幕量測值給的方塊        { x:[a,b], base, h, d, lvl?, lift? }
//         base＝正面底邊的螢幕 y；h＝正面在螢幕上的高；d＝頂面在螢幕上的深；lift＝離地的螢幕高
// prism：落地輪廓（螢幕座標多邊形）往上擠 h   { pts:[[sx,sy]...], h, lvl? }
// card ：站在 base 那條線上的直立薄片，輪廓是螢幕座標多邊形  { pts, base, lvl? }
// solid:false 的不當成實心物件（人站進輪廓時不必往前挪）；g:'shell' 是房間本體。
// 走路範圍由遊戲決定（phases/Office25D.tsx 的 walkable），這裡的幾何只管遮擋與受光。
export const GEOMETRY: Piece[] = [
  // 地板與平台
  { n: 'floor', t: 'wbox', x: [-160, 2080], D: [-140, D_STAIR_BOTTOM + 4], Y: [-30, 0], solid: false, g: 'shell' },
  { n: 'floor-under-platform', t: 'wbox', x: [-160, 2080], D: [D_STAIR_BOTTOM, D_NORTH_WALL + 40], Y: [-30, -1], solid: false, g: 'shell' },
  { n: 'platform', t: 'wbox', x: [60, 1860], D: [D_STAIR_TOP, D_NORTH_WALL], Y: [0, PLAT], solid: false, g: 'shell' },
  { n: 'platform-west', t: 'wbox', x: [60, 540], D: [1244, D_STAIR_TOP], Y: [0, PLAT], solid: false, g: 'shell' },
  { n: 'platform-east', t: 'wbox', x: [1380, 1860], D: [1095, D_STAIR_TOP], Y: [0, PLAT], solid: false, g: 'shell' },
  // 樓梯：三塊踏板（第四階就是平台前緣）
  ...[1, 2, 3].map((i): Piece => ({
    n: `stair-${i}`,
    t: 'wbox',
    x: STAIR_X,
    D: [D_STAIR_TOP - (i * (D_STAIR_TOP - D_STAIR_BOTTOM)) / 3, D_STAIR_TOP - ((i - 1) * (D_STAIR_TOP - D_STAIR_BOTTOM)) / 3],
    Y: [0, PLAT - (i * PLAT) / 4],
    solid: false,
    g: 'shell',
  })),
  // 北牆（三扇拱窗是原畫的透明區，shader 直接鏤空）與柱子
  { n: 'north-wall', t: 'wbox', x: [60, 1860], D: [D_NORTH_WALL, D_NORTH_WALL + 24], Y: [PLAT, 760], g: 'shell' },
  { n: 'pilaster-w', t: 'box', x: [395, 452], base: 236, h: 330, d: 8, lvl: PLAT, g: 'shell' },
  { n: 'pillar-1', t: 'box', x: [452, 512], base: 243, h: 330, d: 21, lvl: PLAT, g: 'shell' },
  { n: 'pillar-2', t: 'box', x: [745, 800], base: 243, h: 330, d: 21, lvl: PLAT, g: 'shell' },
  { n: 'pillar-3', t: 'box', x: [1120, 1182], base: 243, h: 330, d: 21, lvl: PLAT, g: 'shell' },
  { n: 'pillar-4', t: 'box', x: [1407, 1475], base: 243, h: 330, d: 21, lvl: PLAT, g: 'shell' },
  { n: 'pilaster-e', t: 'box', x: [1475, 1527], base: 236, h: 330, d: 8, lvl: PLAT, g: 'shell' },
  // 平台兩側的高牆（檔案室、技術台靠著它）
  { n: 'wing-wall-w', t: 'wbox', x: [95, 520], D: [1204, 1244], Y: [0, 167], g: 'shell' },
  { n: 'wing-wall-e', t: 'wbox', x: [1402, 1835], D: [1057, 1095], Y: [0, 245], g: 'shell' },
  { n: 'stair-curb-w', t: 'wbox', x: [500, 548], D: [1240, 1420], Y: [0, 96], g: 'shell' },
  { n: 'stair-curb-e', t: 'wbox', x: [1372, 1402], D: [1272, 1420], Y: [0, 96], g: 'shell' },
  // 東西外牆
  { n: 'west-wall-low', t: 'prism', pts: [[-160, 1140], [28, 1140], [100, 520], [-160, 520]], h: 165, g: 'shell' },
  { n: 'west-wall-up', t: 'prism', pts: [[-160, 360], [108, 360], [165, 222], [-160, 222]], h: 205, lvl: PLAT, g: 'shell' },
  { n: 'west-pier', t: 'box', x: [90, 157], base: 350, h: 295, d: 33, lvl: PLAT, g: 'shell' },
  { n: 'east-wall-low', t: 'prism', pts: [[1850, 584], [2080, 584], [2080, 1140], [1905, 1140]], h: 230, g: 'shell' },
  { n: 'east-wall-up', t: 'prism', pts: [[1767, 222], [2080, 222], [2080, 360], [1835, 360]], h: 205, lvl: PLAT, g: 'shell' },
  { n: 'east-pier', t: 'box', x: [1767, 1830], base: 350, h: 310, d: 20, lvl: PLAT, g: 'shell' },

  // 平台上
  { n: 'blueprint-cabinet', t: 'box', x: [170, 388], base: 295, h: 95, d: 22, lvl: PLAT },
  { n: 'blueprint-rolls', t: 'box', x: [196, 330], base: 192, h: 30, d: 8, lvl: PLAT + 95 / C, solid: false },
  { n: 'desk', t: 'box', x: [745, 1225], base: 327, h: 67, d: 38, lvl: PLAT },
  { n: 'monitors', t: 'box', x: [779, 1147], base: 226, h: 112, d: 5, lvl: DESK_TOP, solid: false },
  { n: 'desk-lamp-stand', t: 'card', pts: [[1190, 249], [1225, 249], [1225, 237], [1215, 233], [1240, 190], [1204, 160], [1188, 157], [1186, 166], [1200, 170], [1228, 191], [1205, 232], [1190, 237]], base: 243, lvl: DESK_TOP, solid: false },
  { n: 'desk-lamp-shade', t: 'card', pts: [[1155, 187], [1165, 175], [1186, 170], [1198, 180], [1201, 203], [1178, 202]], base: 243, lvl: DESK_TOP, solid: false },
  { n: 'desk-chair', t: 'box', x: [937, 1013], base: 356, h: 104, d: 16, lvl: PLAT },
  { n: 'cart', t: 'box', x: [1503, 1615], base: 308, h: 112, d: 18, lvl: PLAT },
  { n: 'plant-pot', t: 'box', x: [1700, 1755], base: 294, h: 62, d: 14, lvl: PLAT },
  { n: 'plant-leaves', t: 'card', pts: [[1680, 240], [1640, 190], [1652, 120], [1700, 62], [1760, 70], [1790, 150], [1775, 235]], base: 290, lvl: PLAT, solid: false },

  // 檔案室
  { n: 'bookcase', t: 'box', x: [250, 372], base: 532, h: 148, d: 16 },
  { n: 'safe', t: 'box', x: [372, 452], base: 533, h: 128, d: 18 },
  { n: 'archive-cabinets-n', t: 'box', x: [105, 250], base: 535, h: 108, d: 22 },
  { n: 'archive-cabinets-w', t: 'prism', pts: [[100, 540], [205, 540], [150, 652], [84, 652]], h: 100 },
  { n: 'glass-partition', t: 'prism', pts: [[497, 534], [509, 534], [467, 646], [455, 646]], h: 190 },

  // 情報板與簡報桌
  { n: 'board', t: 'box', x: [722, 1150], base: 697, h: 204, d: 5, lift: 50 },
  { n: 'board-leg-w', t: 'box', x: [722, 734], base: 702, h: 56, d: 18, solid: false },
  { n: 'board-leg-e', t: 'box', x: [1140, 1152], base: 702, h: 56, d: 18, solid: false },
  { n: 'board-light', t: 'box', x: [880, 1003], base: 697, h: 219, d: 9, lift: 204, solid: false },
  { n: 'file-cabinet', t: 'box', x: [1162, 1218], base: 692, h: 85, d: 22 },
  { n: 'table', t: 'box', x: [690, 1165], base: 950, h: 105, d: 103 },
  { n: 'table-lamp-stand', t: 'card', pts: [[741, 789], [781, 789], [781, 773], [764, 768], [750, 724], [776, 692], [797, 694], [797, 684], [770, 681], [740, 720], [754, 768], [741, 773]], base: 782, lvl: TABLE_TOP, solid: false },
  { n: 'table-lamp-shade', t: 'card', pts: [[776, 725], [780, 707], [795, 696], [822, 700], [829, 716], [782, 736]], base: 782, lvl: TABLE_TOP, solid: false },
  { n: 'chair-1', t: 'box', x: [750, 835], base: 975, h: 105, d: 22 },
  { n: 'chair-2', t: 'box', x: [885, 968], base: 975, h: 105, d: 22 },
  { n: 'chair-3', t: 'box', x: [1047, 1180], base: 996, h: 116, d: 30 },

  // 沙發區
  { n: 'sideboard', t: 'box', x: [113, 218], base: 842, h: 80, d: 40 },
  { n: 'coffee-machine', t: 'box', x: [133, 185], base: 745, h: 72, d: 12, lvl: SIDEBOARD_TOP, solid: false },
  { n: 'briefcases', t: 'box', x: [86, 147], base: 915, h: 70, d: 17 },
  { n: 'floor-lamp-pole', t: 'card', pts: [[253, 863], [263, 863], [264, 748], [282, 724], [302, 726], [302, 714], [280, 712], [258, 726], [253, 748]], base: 863, solid: false },
  { n: 'floor-lamp-shade', t: 'card', pts: [[276, 768], [334, 768], [336, 744], [318, 726], [294, 722], [278, 740]], base: 863, solid: false },
  { n: 'sofa', t: 'prism', pts: [[143, 1035], [320, 1035], [320, 995], [385, 925], [385, 865], [227, 857], [143, 962]], h: 55 },
  { n: 'coffee-table', t: 'prism', pts: [[410, 940], [482, 941], [458, 1015], [377, 1013]], h: 48 },
  { n: 'armchair', t: 'box', x: [483, 597], base: 1035, h: 88, d: 35 },

  // 技術台
  { n: 'bench', t: 'box', x: [1410, 1700], base: 632, h: 87, d: 45 },
  { n: 'bench-wing', t: 'box', x: [1690, 1790], base: 672, h: 87, d: 85 },
  { n: 'bench-lamp-stand', t: 'card', pts: [[1427, 514], [1457, 514], [1457, 502], [1446, 499], [1440, 446], [1474, 415], [1487, 417], [1488, 407], [1470, 404], [1429, 442], [1436, 499], [1427, 502]], base: 508, lvl: BENCH_TOP, solid: false },
  { n: 'bench-lamp-shade', t: 'card', pts: [[1479, 431], [1490, 415], [1506, 421], [1516, 436], [1483, 451]], base: 508, lvl: BENCH_TOP, solid: false },
  { n: 'server-rack', t: 'box', x: [1785, 1850], base: 675, h: 250, d: 20 },
  { n: 'stool', t: 'box', x: [1570, 1620], base: 656, h: 72, d: 23 },

  // 電梯門廳
  { n: 'lobby-wall-coats', t: 'box', x: [1537, 1660], base: 968, h: 226, d: 20 },
  { n: 'lobby-wall-lift', t: 'box', x: [1660, 1905], base: 988, h: 288, d: 23 },
  { n: 'umbrella-stand', t: 'box', x: [1507, 1549], base: 1026, h: 135, d: 20 },
]

// ---- 光源 -------------------------------------------------------------
// at＝燈泡在畫上的位置；base＝燈泡正下方落在 lvl 平面上的螢幕 y；r＝半衰距離；I＝強度
export const LAMPS: Lamp[] = [
  { n: '工作站檯燈', at: [1180, 195], base: 243, lvl: DESK_TOP, col: [1.0, 0.66, 0.32], I: 1.5, r: 150 },
  { n: '技術台檯燈', at: [1497, 440], base: 508, lvl: BENCH_TOP, col: [1.0, 0.64, 0.3], I: 1.5, r: 150 },
  { n: '工具牆燈', at: [1568, 398], base: 500, lvl: BENCH_TOP, col: [1.0, 0.68, 0.36], I: 1.0, r: 130 },
  { n: '情報板燈', at: [940, 492], base: 699, lvl: 0, col: [1.0, 0.7, 0.4], I: 1.1, r: 170 },
  { n: '簡報桌檯燈', at: [805, 722], base: 782, lvl: TABLE_TOP, col: [1.0, 0.66, 0.32], I: 1.7, r: 170 },
  { n: '沙發立燈', at: [305, 754], base: 863, lvl: 0, col: [1.0, 0.64, 0.3], I: 1.6, r: 170 },
  { n: '電梯頂燈', at: [1768, 734], base: 992, lvl: 0, col: [1.0, 0.7, 0.42], I: 1.2, r: 160 },
  { n: '保險箱燈', at: [418, 398], base: 540, lvl: 0, col: [1.0, 0.66, 0.34], I: 0.9, r: 120 },
]

// ---- 角色 -------------------------------------------------------------
export const CHAR_SCREEN_H = 176 // 人物在畫面上的身高（原畫 px；同一張畫裡的門高 217）
