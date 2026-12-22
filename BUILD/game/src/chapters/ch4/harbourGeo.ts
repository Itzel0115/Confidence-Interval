// CH4 港區追逐（場六）・A149 雨夜北海港城地圖上的幾何：節點、16 條路的中心線、遮罩、橋、電車、三台車的切圖。
// 座標一律是 A149 原圖像素（1536×1024，左上原點）。車、路、遮罩共用同一個變換；畫面 16:9 的取景預設 y 80–944。
// 下面 GEO 這一段是 JSON（鍵名加引號），BUILD/tools/harbour_masks.py 直接讀它來產生遮罩圖，兩邊不會各寫一份。
// 拓撲、時間一律以 core.ts 的 SEGS 與 harborRun 為準；這裡的線只管畫在哪裡，不管跑幾分鐘。

// @geo-begin
export const GEO = {
  "image": [1536, 1024],
  "frame": [0, 80, 1536, 944],
  "nodes": {
    "G": [179, 504], "Y": [404, 333], "Y'": [404, 543], "S": [638, 465], "X": [752, 388],
    "F": [953, 334], "T": [914, 722], "H": [1106, 549], "O": [1302, 418], "L": [1433, 262]
  },
  "roads": {
    "e1a": ["G", [192, 478], [200, 445], [205, 420], [216, 385], [237, 357], [262, 340], [292, 333], [350, 333], "Y"],
    "e1b": ["G", [200, 515], [225, 530], [255, 540], [300, 543], "Y'"],
    "e2a": ["Y", [446, 336], [500, 365], [551, 404], [598, 446], "S"],
    "e2b": ["Y'", [485, 541], [524, 529], [592, 477], "S"],
    "e3": ["S", [662, 458], [690, 440], [716, 405], [735, 392], "X"],
    "e4": ["X", [775, 377], [817, 363], [858, 350], [900, 340], "F"],
    "e3d": ["S", [638, 560], [641, 615], [655, 648], [685, 673], [730, 688], [790, 690], [850, 693], [888, 704], "T"],
    "eXT": ["X", [762, 405], [763, 450], [763, 650], [768, 680], [790, 690], [850, 693], [888, 704], "T"],
    "e5a": ["F", [962, 342], [995, 392], [1027, 440], [1060, 487], [1092, 530], "H"],
    "e5b": ["F", [1000, 333], [1050, 334], [1073, 337], [1100, 357], [1122, 382], [1133, 412], [1134, 445], [1130, 480], [1117, 517], "H"],
    "e5c": ["T", [945, 712], [972, 690], [991, 662], [999, 636], [1000, 617], [1001, 595], [1012, 578], [1035, 574], [1056, 580], [1080, 592], [1093, 570], "H"],
    "e5d": ["T", [960, 722], [1000, 718], [1025, 705], [1042, 685], [1058, 655], [1072, 625], [1083, 595], [1095, 570], "H"],
    "e6a": ["H", [1117, 517], [1130, 480], [1134, 445], [1137, 410], [1160, 393], [1190, 383], [1225, 383], [1248, 388], [1266, 396], [1285, 408], "O"],
    "e6b": ["H", [1140, 553], [1170, 563], [1195, 585], [1213, 600], [1245, 600], [1268, 578], [1268, 550], [1265, 525], [1275, 490], [1288, 462], [1296, 440], "O"],
    "e7a": ["O", [1307, 398], [1318, 375], [1357, 320], [1395, 275], [1415, 262], "L"],
    "e7b": ["O", [1318, 428], [1338, 430], [1360, 426], [1430, 407], [1478, 392], [1494, 375], [1484, 330], [1478, 290], [1462, 265], "L"]
  },
  "occluders": {
    "depot": [[944, 527], [1063, 527], [1066, 560], [1062, 590], [1056, 622], [944, 622]],
    "gate": [[1262, 372], [1290, 366], [1336, 370], [1340, 410], [1338, 466], [1318, 470], [1312, 459], [1309, 436], [1296, 422], [1284, 432], [1281, 459], [1262, 460]]
  },
  "clear": []
}
// @geo-end

export type Pt = [number, number]
export const IMG_W = GEO.image[0]
export const IMG_H = GEO.image[1]
export const FRAME = { x0: GEO.frame[0], y0: GEO.frame[1], x1: GEO.frame[2], y1: GEO.frame[3] }
export const NODE_PT = GEO.nodes as unknown as Record<string, Pt>
export const SEG_KEYS = Object.keys(GEO.roads)

/** 素材路徑（public/ 底下）；A117、A118、A119 在美術 A 已匯入，這一批換成綠車版 */
export const HARBOUR_MAP = 'assets/ch4stage/ch4_harbour_map_A149.webp'
export const HARBOUR_OCCLUSION = 'assets/ch4stage/ch4_harbour_occlusion_A149a.png'
export const HARBOUR_ROADLIGHT = 'assets/ch4stage/ch4_harbour_roadlight_A149b.webp'
export const HARBOUR_CARS = 'assets/ch4stage/ch4_harbour_cars_A117.webp'
export const HARBOUR_TRAM = 'assets/ch4stage/ch4_tram_sprite_A150.webp'
export const HARBOUR_PARTS = 'assets/ch4stage/ch4_harbour_parts_A151.webp'
export const HARBOUR_FISH = 'assets/ch4stage/ch4_fishmarket_alley_A118.webp'
export const HARBOUR_PLAZA = 'assets/ch4stage/ch4_tram_square_A119.webp'

// ------------------------------------------------------------------ 中心線：控制點 → 向心 Catmull-Rom 取樣（彎道平滑）
const ctrl = (seg: string): Pt[] => (GEO.roads as Record<string, (string | number[])[]>)[seg].map((p) => (typeof p === 'string' ? NODE_PT[p] : (p as Pt)))

function catmull(pts: Pt[], step = 3): Pt[] {
  const P = [pts[0], ...pts, pts[pts.length - 1]]
  const out: Pt[] = [pts[0]]
  const tj = (ti: number, a: Pt, b: Pt) => ti + Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), 1e-3) ** 0.5
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]]
    const t0 = 0
    const t1 = tj(t0, p0, p1)
    const t2 = tj(t1, p1, p2)
    const t3 = tj(t2, p2, p3)
    const n = Math.max(2, Math.floor(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step))
    for (let k = 1; k <= n; k++) {
      const t = t1 + ((t2 - t1) * k) / n
      const L = (a: Pt, b: Pt, ta: number, tb: number): Pt => (tb - ta < 1e-9 ? a : [((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta), ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta)])
      const A1 = L(p0, p1, t0, t1)
      const A2 = L(p1, p2, t1, t2)
      const A3 = L(p2, p3, t2, t3)
      out.push(L(L(A1, A2, t0, t2), L(A2, A3, t1, t3), t1, t2))
    }
  }
  return out
}

export interface Poly {
  pts: Pt[]
  cum: number[]
  len: number
}
export function polyOf(pts: Pt[]): Poly {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  return { pts, cum, len: cum[cum.length - 1] }
}
export const ROUTE: Record<string, Poly> = Object.fromEntries(SEG_KEYS.map((k) => [k, polyOf(catmull(ctrl(k)))]))

/** 沿線距離 s 的位置與車頭角度（度；0 是車頭朝上，順時針為正，跟 A117 的車頭方向一致） */
export function atArc(p: Poly, s: number): { x: number; y: number; a: number } {
  const L = Math.max(0, Math.min(p.len, s))
  let lo = 0
  let hi = p.cum.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (p.cum[mid] <= L) lo = mid
    else hi = mid
  }
  const [a, b] = [p.pts[lo], p.pts[hi]]
  const d = p.cum[hi] - p.cum[lo] || 1
  const f = (L - p.cum[lo]) / d
  // 角度用前後 12 px 的弦，轉彎時車頭不會抖
  const back = Math.max(0, L - 12)
  const fwd = Math.min(p.len, L + 12)
  const pa = back === L ? a : atArcRaw(p, back)
  const pb = fwd === L ? b : atArcRaw(p, fwd)
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, a: (Math.atan2(pb[0] - pa[0], -(pb[1] - pa[1])) * 180) / Math.PI }
}
function atArcRaw(p: Poly, s: number): Pt {
  let i = 1
  while (i < p.cum.length - 1 && p.cum[i] < s) i++
  const d = p.cum[i] - p.cum[i - 1] || 1
  const f = (s - p.cum[i - 1]) / d
  return [p.pts[i - 1][0] + (p.pts[i][0] - p.pts[i - 1][0]) * f, p.pts[i - 1][1] + (p.pts[i][1] - p.pts[i - 1][1]) * f]
}
export const routeAt = (seg: string, f: number) => atArc(ROUTE[seg], f * ROUTE[seg].len)
export const segEnds = (seg: string): [string, string] => {
  const r = (GEO.roads as Record<string, (string | number[])[]>)[seg]
  return [r[0] as string, r[r.length - 1] as string]
}

// ------------------------------------------------------------------ 畫法：魚市街接港邊路不折返、路口轉彎
/** 沿線最接近 q 的那一點的距離 */
export function nearestArc(p: Poly, q: Pt): number {
  let best = 0
  let bd = Infinity
  for (let i = 0; i < p.pts.length; i++) {
    const d = Math.hypot(p.pts[i][0] - q[0], p.pts[i][1] - q[1])
    if (d < bd) {
      bd = d
      best = p.cum[i]
    }
  }
  return best
}
/** 取一條線從 s0 到 s1 的那一截（含兩端的內插點） */
export function slicePts(p: Poly, s0: number, s1: number): Pt[] {
  const a = atArcRaw(p, Math.max(0, s0))
  const b = atArcRaw(p, Math.min(p.len, s1))
  const mid = p.pts.filter((_, i) => p.cum[i] > s0 && p.cum[i] < s1)
  return [a, ...mid, b]
}
/**
 * 魚市街（e5b）和港邊路（e6a）共用 J 到 H 那一段（試驗圖就是這樣，拓撲不改）。
 * 從 e5b 來時「舊城下」的停車點畫在 J；選 e6a 從 J 直接往東，選 e6b 才從 J 繼續開下來過 H。時間照舊。
 */
export const FISH_J: Pt = [1135, 410]
const J_E5B = nearestArc(ROUTE.e5b, FISH_J)
const J_E6A = nearestArc(ROUTE.e6a, FISH_J)
/**
 * 西岸橋頭的停點：欄杆放下時停在 X 的車（開橋的局奧斯卡猶豫那 0.5 分、被擋的黑車）畫在這裡，不畫在 X。
 * 是 e3 上的一點，奧斯卡（88 px）停著時車頭離放下的欄杆 4 px 以上，車身不碰 A152 的不透明範圍。
 * 到達、離開的時刻照 harborRun，只是畫出來的位置在欄杆後面（比照 FISH_J）。X 的座標不動。
 */
export const X_HOLD: Pt = [703.3926307868229, 422.2219439887156]
const X_HOLD_E3 = nearestArc(ROUTE.e3, X_HOLD)
/** 從 X_HOLD 轉進 eXT：三次貝茲曲線，起點順著 e3 的方向（控制長 8 px），到 (763,451) 時朝正南（控制長 8 px），之後照 eXT 往南。
 *  車頭不穿過放下的欄杆（最近 6 px），車身不碰 A152 的不透明範圍 */
export const XT_Q: Pt = [763, 451]
const XT_TURN: Pt[] = (() => {
  const back = atArcRaw(ROUTE.e3, X_HOLD_E3 - 6)
  const ux = X_HOLD[0] - back[0]
  const uy = X_HOLD[1] - back[1]
  const un = Math.hypot(ux, uy)
  const P1: Pt = [X_HOLD[0] + (ux / un) * 8, X_HOLD[1] + (uy / un) * 8]
  const P2: Pt = [XT_Q[0], XT_Q[1] - 8]
  const out: Pt[] = []
  const n = 59
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const w = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3]
    out.push([w[0] * X_HOLD[0] + w[1] * P1[0] + w[2] * P2[0] + w[3] * XT_Q[0], w[0] * X_HOLD[1] + w[1] * P1[1] + w[2] * P2[1] + w[3] * XT_Q[1]])
  }
  return out
})()
const XT_Q_EXT = nearestArc(ROUTE.eXT, XT_Q)
/** 一段路實際畫出來的樣子：prev、next 是同一局緊接在前面、後面的那一段 */
export function visualPts(seg: string, prev: string | null, next: string | null = null): Pt[] {
  if (seg === 'e5b') return slicePts(ROUTE.e5b, 0, J_E5B)
  if (prev === 'e5b' && seg === 'e6a') return slicePts(ROUTE.e6a, J_E6A, ROUTE.e6a.len)
  // 開合橋打開的局：e3 停在欄杆後面的 X_HOLD，從那裡轉進 eXT（不經過 X）
  if (seg === 'e3' && next === 'eXT') return slicePts(ROUTE.e3, 0, X_HOLD_E3)
  if (prev === 'e3' && seg === 'eXT') return [...XT_TURN, ...slicePts(ROUTE.eXT, XT_Q_EXT + 2, ROUTE.eXT.len)]
  // 過 H 那個彎也圓角（不是路段的接點，所以在這裡先接好）
  if (prev === 'e5b' && seg === 'e6b') return joinRounded([slicePts(ROUTE.e5b, J_E5B, ROUTE.e5b.len), ROUTE.e6b.pts]).poly.pts
  return ROUTE[seg].pts
}
/**
 * 把幾段路接成一條，路口用二次貝茲曲線圓角（兩邊各退 d px），車沿彎道轉向，不在路口原地轉頭。
 * 回傳整條線和每個接點（圓角中點）在線上的距離。keep 裡的接點（pieces 的索引）已經自己接好彎道，不再圓角。
 */
export function joinRounded(pieces: Pt[][], d = 26, keep: ReadonlySet<number> = new Set()): { poly: Poly; joints: number[] } {
  const out: Pt[] = []
  const marks: number[] = []
  let cur: Pt[] = pieces[0].slice()
  for (let i = 1; i < pieces.length; i++) {
    const a = polyOf(cur)
    const b = polyOf(pieces[i])
    const dd = Math.min(d, a.len * 0.45, b.len * 0.45)
    const P = cur[cur.length - 1]
    const A = atArcRaw(a, a.len - dd)
    const B = atArcRaw(b, dd)
    const u1 = [P[0] - A[0], P[1] - A[1]]
    const u2 = [B[0] - P[0], B[1] - P[1]]
    const turn = Math.abs(Math.atan2(u1[0] * u2[1] - u1[1] * u2[0], u1[0] * u2[0] + u1[1] * u2[1]))
    if (dd < 2 || turn < 0.15 || keep.has(i)) {
      out.push(...cur)
      marks.push(out.length - 1)
      cur = pieces[i].slice(1)
      continue
    }
    out.push(...slicePts(a, 0, a.len - dd))
    const n = 14
    for (let k = 1; k < n; k++) {
      const t = k / n
      const w0 = (1 - t) * (1 - t)
      const w1 = 2 * (1 - t) * t
      const w2 = t * t
      out.push([w0 * A[0] + w1 * P[0] + w2 * B[0], w0 * A[1] + w1 * P[1] + w2 * B[1]])
      if (k === n / 2) marks.push(out.length - 1)
    }
    cur = slicePts(b, dd, b.len)
  }
  out.push(...cur)
  // 去掉重複點，標記跟著移
  const pts: Pt[] = []
  const idx: number[] = []
  for (let i = 0; i < out.length; i++) {
    const last = pts[pts.length - 1]
    if (!last || Math.hypot(out[i][0] - last[0], out[i][1] - last[1]) > 1e-6) pts.push(out[i])
    idx.push(pts.length - 1)
  }
  const poly = polyOf(pts)
  return { poly, joints: marks.map((m) => poly.cum[idx[m]]) }
}
/** 路名標在線上的哪一點（0–1）：避開兩端的路口 */
export const LABEL_F: Record<string, number> = { e1a: 0.55, e1b: 0.6, e3: 0.45, e3d: 0.35, e5a: 0.5, e5b: 0.35, e5c: 0.3, e5d: 0.55, e6a: 0.42, e6b: 0.4, e7a: 0.55, e7b: 0.45 }

// ------------------------------------------------------------------ 決策：只亮可選的路
/** 每一個岔路選項對應的路段；D2（躲或衝）不是選路，不亮線 */
export function choiceSegs(key: string, at: string): Record<string, string[]> {
  switch (key) {
    case 'D1':
      return { quay: ['e1a'], customs: ['e1b'] }
    case 'D3':
      return { cross: ['e3', 'e4'], detour: ['e3d'] }
    case 'D4':
      return at === 'T' ? { staff: ['e5c'], public: ['e5d'] } : { staff: ['e5a'], public: ['e5b'] }
    case 'D5':
      return { harbor: ['e6a'], bell: ['e6b'] }
    case 'D6':
      return { canal: ['e7a'], uphill: ['e7b'] }
    default:
      return {}
  }
}

// ------------------------------------------------------------------ 三台車（A117 車頭朝上；長度是 A149 上的像素）
export interface CarSprite {
  box: [number, number, number, number]
  len: number
}
export const CAR: Record<'oscar' | 'grey' | 'black', CarSprite> = {
  oscar: { box: [121, 101, 460, 968], len: 88 },
  grey: { box: [582, 57, 954, 976], len: 85 },
  black: { box: [1089, 65, 1416, 978], len: 80 },
}
export const carW = (c: CarSprite) => ((c.box[2] - c.box[0]) / (c.box[3] - c.box[1])) * c.len

// ------------------------------------------------------------------ 鹽倉開合橋（A151 欄杆、程式畫的警燈）
/** 欄杆擺在西岸橋頭：樞軸在路的北緣，放下時橫過整條路。A151 原圖欄杆框與樞軸 */
export const BARRIER = {
  src: [213, 767, 1322, 896] as [number, number, number, number],
  pivotSrc: [274, 831] as Pt,
  /** 樞軸在 A149 上的位置與欄杆長度 */
  pivot: [748, 371] as Pt,
  len: 32,
  /** 放下時的角度（度，0 = 沿 +x）：垂直橫過活動橋前的引道；抬起時貼著北側欄杆 */
  downDeg: 60,
  upDeg: -33,
  lights: [
    [741, 371],
    [768, 396],
  ] as Pt[],
}
/**
 * 橋面轉開的圖（A152，跟 A149 同畫布的透明圖，疊在原位）：合著的橋蓋成水面，橋面順著運河停在水道中間。
 * 由 BUILD/tools/harbour_bridge_open.py 從 ChatGPT 的原檔處理（只改透明度：邊緣外是水往內 4 px 淡出、是石頭約 1.3 px 柔邊）。
 * 開橋的局、黑車被擋的局疊上去，擦車的局在奧斯卡過橋後才疊；圖層在路面光之上、車子之下。
 */
export const HARBOUR_BRIDGE_OPEN: string | null = 'assets/ch4stage/ch4_harbour_bridge_open_A152.png'
/**
 * A152 不透明範圍的凸包（像素方格的角，1536×1024 座標），由 BUILD/tools/harbour_bridge_open.py 印出。
 * 擦車的局判斷「奧斯卡的車身完全離開橋面範圍」用；檢查會對每個不透明像素都在這個凸包裡。
 */
export const DECK_OPEN_HULL: Pt[] = [
  [757, 353], [771, 295], [772, 292], [830, 292], [845, 306], [856, 359], [856, 396],
  [854, 397], [851, 398], [844, 400], [833, 403], [829, 404], [783, 404], [757, 355],
]
/** 橋打開時的遮擋層（A149c）：A149a 在 A152 不透明範圍裡挖掉（舊橋的南側牆面、鐵架），範圍外跟 A149a 一模一樣 */
export const HARBOUR_OCCLUSION_OPEN = 'assets/ch4stage/ch4_harbour_occlusion_open_A149c.png'
/** 橋面出現、消失的淡入淡出（減少動態時直接換） */
export const BRIDGE_DECK_FADE_MS = 600
/** 22:30 開橋；開多久照 harborRun 的 D（固定抽樣 6.4 分鐘），柵欄在 29.75 開始放下 */
export const BRIDGE_T = { lower: 29.75, open: 30.0 }

// ------------------------------------------------------------------ 電車（A150 車頭朝右，輪底貼廣場主線）
export const TRAM = {
  src: [164, 122, 2013, 632] as [number, number, number, number],
  len: 140,
  railY: 702,
  /** 平交道（e5d 過軌處）的 x；電車車頭在發車時刻到這裡，0.75 分鐘後車尾離開 */
  crossX: 1030,
  x0: 1000,
  x1: 1320,
}
export const tramH = () => ((TRAM.src[3] - TRAM.src[1]) / (TRAM.src[2] - TRAM.src[0])) * TRAM.len

// ------------------------------------------------------------------ 灰車只畫在已知位置
/** 攝影機或米洛報過的位置：在節點旁邊靠路邊停，不擋奧斯卡的線 */
export const GREY_SPOT: Record<string, { x: number; y: number; a: number }> = {
  /** 海關路，Y' 西邊的北半條路 */
  "Y'": { x: 330, y: 533, a: 90 },
  /** 電車廣場北半邊（電車軌上），奧斯卡從南緣經過 */
  T: { x: 935, y: 664, a: 90 },
  /** 鐘樓東邊往碼頭的小街，不在 e6b 上 */
  O: { x: 1345, y: 574, a: 92 },
}
