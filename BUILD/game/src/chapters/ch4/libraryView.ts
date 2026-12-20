// 袖扣鏡頭・七層圖書室的取景與投影片字級（CH4_LIBRARY_Claude.md）。純邏輯，LibraryCam、BriefingStage 和檢查共用。
// 座標一律是 A108 原圖像素（1672×941）。銀幕是正面的：上緣 y≈102、下緣 y≈609，左右各處一樣，沒有透視，投影片直接放平。

export const IW = 1672
export const IH = 941
export type Rect = { x: number; y: number; w: number; h: number }

/** A108 銀幕的範圍（量自原圖） */
export const LIB_SCREEN: Rect = { x: 598, y: 100, w: 938, h: 508 }
/** 投影的光落在銀幕裡面，四邊各縮 2 px，不壓到銀幕的木框 */
export const LIB_LIGHT: Rect = { x: LIB_SCREEN.x + 2, y: LIB_SCREEN.y + 2, w: LIB_SCREEN.w - 4, h: LIB_SCREEN.h - 4 }

/** 寬版的鏡頭一律 16:9 */
export const CAM_ASPECT = 16 / 9

/** 遠景＝整個房間；近景＝銀幕填滿鏡頭、四周留一圈外框；註腳＝再拉近到銀幕最下面那一行 */
export type Zoom = 'far' | 'near' | 'foot'

const NEAR_TARGET: Rect = { x: LIB_SCREEN.x - 40, y: LIB_SCREEN.y - 30, w: LIB_SCREEN.w + 80, h: LIB_SCREEN.h + 60 }
/** 寫 R 時的窄鏡頭：銀幕左右各留 28 px 外框，上下整張（天花板到椅背、酒杯） */
export const NARROW_TARGET: Rect = { x: LIB_SCREEN.x - 28, y: 0, w: LIB_SCREEN.w + 56, h: IH }

/** 投影片的設計寬（近景在 1280×720 時銀幕約 857 px 寬）；字級表的第一個數字是這個寬度下的 px */
export const SLIDE_REF_W = 850
/** 投影片的內距（設計寬下的 px）；dense＝寫 R 時窄鏡頭用的實際 px */
export const SLIDE_PAD = { x: 34, y: 22, denseX: 10, denseY: 7 }

/**
 * 字級表：[設計寬 850 下的 px（隨銀幕寬等比）, 寫 R 窄鏡頭的下限（實際 px）]。
 * 遠景、近景、註腳純等比，構圖一樣，只有大小不同；寫 R 的窄鏡頭也等比，但每一級不低於下限（最小 12 px）。
 * 窄鏡頭的銀幕比 TIGHT_W 還窄時，間距改用最緊的那一組、表頭拆兩行。
 */
export const TYPE = {
  title: [26, 15],
  code: [14, 12],
  foot: [15, 12],
  label: [15, 12],
  body: [15, 12],
  sub: [16, 12],
  big: [64, 26],
  hero: [104, 40],
  cell: [26, 16],
  score: [18, 13],
  axis: [14, 12],
} as const satisfies Record<string, readonly [number, number]>
export type TypeKey = keyof typeof TYPE

export const TIGHT_W = 420

export function typePx(k: TypeKey, screenW: number, narrow: boolean): number {
  const p = (TYPE[k][0] * screenW) / SLIDE_REF_W
  return narrow ? Math.max(TYPE[k][1], p) : p
}
export function minTypePx(screenW: number, narrow: boolean): number {
  return Math.min(...(Object.keys(TYPE) as TypeKey[]).map((k) => typePx(k, screenW, narrow)))
}

/** 把目標範圍撐成指定比例（以中心為準），再收進原圖裡；比原圖還大就整張 */
export function cover(t: Rect, aspect: number): Rect {
  let w = t.w
  let h = t.h
  if (w / h < aspect) w = h * aspect
  else h = w / aspect
  if (w > IW) {
    w = IW
    h = w / aspect
  }
  if (h > IH) {
    h = IH
    w = h * aspect
  }
  const cx = t.x + t.w / 2
  const cy = t.y + t.h / 2
  const x = Math.min(IW - w, Math.max(0, cx - w / 2))
  const y = Math.min(IH - h, Math.max(0, cy - h / 2))
  return { x, y, w, h }
}

/** 註腳那一行在原圖上的位置：投影片下內距之上、一行字高（照 SLIDE_PAD 與 TYPE.foot 換算） */
export function footLine(): Rect {
  const k = LIB_LIGHT.w / SLIDE_REF_W
  const lineH = TYPE.foot[0] * 1.35 * k
  return { x: LIB_LIGHT.x + SLIDE_PAD.x * k, y: LIB_LIGHT.y + LIB_LIGHT.h - SLIDE_PAD.y * k - lineH, w: 380 * k, h: lineH }
}
/** 註腳的取景：寬 600，註腳那一行落在畫面六成高的地方，左邊看得到銀幕的木框 */
export function footView(aspect: number): Rect {
  const f = footLine()
  const w = 600
  const h = w / aspect
  const cx = f.x + f.w / 2 + 20
  const cy = f.y + f.h / 2
  return cover({ x: cx - w / 2, y: cy - 0.62 * h, w, h }, aspect)
}

export function viewFor(zoom: Zoom, aspect: number, narrow = false): Rect {
  if (narrow) return cover(NARROW_TARGET, aspect)
  if (zoom === 'far') return cover({ x: 0, y: 0, w: IW, h: IH }, aspect)
  if (zoom === 'near') return cover(NEAR_TARGET, aspect)
  return footView(aspect)
}

/** 原圖上的一塊 → 鏡頭裡的 px（鏡頭用 cover：取景填滿鏡頭） */
export function toCam(r: Rect, view: Rect, camW: number, camH: number): Rect {
  const s = Math.max(camW / view.w, camH / view.h)
  const ox = (camW - view.w * s) / 2
  const oy = (camH - view.h * s) / 2
  return { x: ox + (r.x - view.x) * s, y: oy + (r.y - view.y) * s, w: r.w * s, h: r.h * s }
}

/** 版面：「實景與投影片」分頁裡鏡頭的位置。寬版＝16:9 置中；寫 R（窄）＝欄寬，高照窄鏡頭的取景，靠上 */
export function camRect(areaW: number, areaH: number, narrow: boolean): Rect {
  if (narrow) {
    const h = Math.min(areaH, (areaW * NARROW_TARGET.h) / NARROW_TARGET.w)
    return { x: 0, y: 0, w: areaW, h }
  }
  const w = Math.min(areaW, areaH * CAM_ASPECT)
  const h = w / CAM_ASPECT
  return { x: (areaW - w) / 2, y: (areaH - h) / 2, w, h }
}

/** 取表時左上角的遠景子畫面：鏡頭寬的四分之一（窄欄時至少 160 px），16:9 */
export function miniRect(camW: number): Rect {
  const w = Math.round(Math.max(camW * 0.25, Math.min(160, camW * 0.45)))
  return { x: 8, y: 8, w, h: Math.round(w / CAM_ASPECT) }
}

/**
 * 什麼時候拉近、拉遠：
 * - 提詞器的三排詞塊出現（prompt-on）→ 近景；這一窗結束（prompt-off）→ 遠景。小題、選項不送事件。
 * - 點銀幕或角落的按鈕（toggle）：遠 → 近、近 → 遠、註腳 → 近。
 * - 按下「放大註腳」、註腳變清楚（footnote）→ 註腳。
 * - 離開 S6（leave-s6）時，註腳的取景退回近景。
 */
export type ZoomEvent = 'prompt-on' | 'prompt-off' | 'toggle' | 'footnote' | 'leave-s6'
export function nextZoom(z: Zoom, e: ZoomEvent): Zoom {
  switch (e) {
    case 'prompt-on':
      return 'near'
    case 'prompt-off':
      return 'far'
    case 'footnote':
      return 'foot'
    case 'toggle':
      return z === 'far' ? 'near' : z === 'near' ? 'far' : 'near'
    case 'leave-s6':
      return z === 'foot' ? 'near' : z
  }
}
/** 寫 R 時固定在近景（窄鏡頭） */
export const effectiveZoom = (z: Zoom, narrow: boolean): Zoom => (narrow ? 'near' : z)
