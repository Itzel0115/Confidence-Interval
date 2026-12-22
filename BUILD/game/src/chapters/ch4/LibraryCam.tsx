// 袖扣鏡頭・七層圖書室（CH4 圖書室鏡頭改版，CH4_LIBRARY_Claude.md）：整張橫的圖書室，投影片投在畫裡的銀幕上。
// 三層合成照舊：1. A108 淨景當底；2. A109 薩賓娜站在銀幕左邊，腿被椅背擋住；3. A110 桌沿和雪莉酒杯蓋在最上面。
// 投影片在 A108 和薩賓娜之間：照 LIB_SCREEN 換算到鏡頭的 px，用實際的 px 排字（不是把小版面放大或縮小）。
// 拉近拉遠：整個場景（底圖、投影、人、前景）照取景重新排到目標大小，再用 framer-motion 的 layout 動畫從原本的位置過去，
// 動畫結束後沒有殘留的縮放，近景的字是重新排出來的。A108 載不到時退回 il_sp4_01_library（A47）。
import { motion, useReducedMotion } from 'framer-motion'
import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { hasMedia } from '../../components/Media'
import { IH, IW, LIB_LIGHT, LIB_SCREEN, toCam } from './libraryView'
import type { Rect } from './libraryView'
import { Ch4Plate } from './Plates'

export { LIB_SCREEN }

const DIR = 'assets/ch4stage/'
export const LIB_BG = `${DIR}ch4_library_clean_A108.webp`
export const LIB_SABINE = `${DIR}ch4_sabine_presenter_A109.webp`
export const LIB_FG = `${DIR}ch4_library_foreground_A110.webp`

/** A109（1024×1536）放在 A108 上的位置（A108 原圖像素）：縮成 0.38 倍，頭頂約在 y 260，手停在銀幕左緣（x 598）之前 */
export const SABINE_BOX = { x: 90, y: 231, w: 1024 * 0.38, h: 1536 * 0.38 }
/** A108 椅背上緣（由右往左，A108 原圖像素）。這條線以下是椅子，薩賓娜被裁掉 */
export const CHAIR_TOP: [number, number][] = [
  [720, 768],
  [650, 771],
  [600, 775],
  [550, 779],
  [500, 788],
  [460, 797],
  [438, 805],
  [425, 795],
  [400, 781],
  [350, 768],
  [300, 764],
  [250, 765],
  [200, 768],
  [180, 776],
  [150, 783],
  [100, 776],
  [0, 773],
]

const P = (x: number, y: number) => `${((x / IW) * 100).toFixed(2)}% ${((y / IH) * 100).toFixed(2)}%`
const CLIP = `polygon(${[P(0, 0), P(IW, 0), P(IW, CHAIR_TOP[0][1]), ...CHAIR_TOP.map(([x, y]) => P(x, y))].join(', ')})`
const pct = (r: { x: number; y: number; w: number; h: number }) => ({ left: `${(r.x / IW) * 100}%`, top: `${(r.y / IH) * 100}%`, width: `${(r.w / IW) * 100}%`, height: `${(r.h / IH) * 100}%` })

/** 鏡頭的實際大小（px） */
function useCamBox() {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const upd = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, box] as const
}

/** 投在牆上的光：暖色的淺底，邊緣稍微暗，牆上的筆觸透一點出來；銀幕外圍有一圈很淡的溢光 */
function ScreenLight() {
  return (
    <>
      <div
        className="pointer-events-none absolute"
        style={{
          ...pct({ x: LIB_LIGHT.x - 60, y: LIB_LIGHT.y - 50, w: LIB_LIGHT.w + 120, h: LIB_LIGHT.h + 100 }),
          background: 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(232,204,156,0.16) 70%, rgba(232,204,156,0) 100%)',
          mixBlendMode: 'screen',
        }}
      />
      {/* screen 混合：銀幕本身的筆觸透得出來，中間亮、四邊暗下去 */}
      <div
        className="pointer-events-none absolute"
        style={{
          ...pct(LIB_LIGHT),
          background: 'radial-gradient(ellipse 66% 72% at 50% 44%, rgba(250,216,156,0.86) 0%, rgba(236,198,138,0.78) 48%, rgba(200,158,102,0.62) 82%, rgba(150,112,72,0.46) 100%)',
          mixBlendMode: 'screen',
        }}
        data-testid="lib-light"
      />
    </>
  )
}

export function LibraryCam({
  view,
  zoomKey,
  screen,
  onScreenClick,
  className = '',
  testId = 'lib-cam',
}: {
  /** 取景：原圖上的一塊（照鏡頭比例） */
  view: Rect
  /** 換這個值才做拉近拉遠的動畫（鏡頭本身變大變小時不做） */
  zoomKey: string
  /** 銀幕上的內容；參數是銀幕在鏡頭裡的實際大小（px） */
  screen?: (px: { w: number; h: number }) => ReactNode
  onScreenClick?: () => void
  className?: string
  testId?: string
}) {
  const [ref, box] = useCamBox()
  const reduced = useReducedMotion()
  const has = hasMedia(LIB_BG)
  // 整張原圖在鏡頭裡的位置與大小；銀幕在鏡頭裡的 px
  const world = box.w > 0 ? toCam({ x: 0, y: 0, w: IW, h: IH }, view, box.w, box.h) : null
  const light = world ? { w: (LIB_LIGHT.w / IW) * world.w, h: (LIB_LIGHT.h / IH) * world.h } : null
  const fallback = <Ch4Plate id="il_sp4_01_library" kenBurns={0} className="absolute inset-0 h-full w-full" />
  return (
    <div ref={ref} className={`overflow-hidden bg-[#111A22] ${className}`} data-testid={testId} data-zoom={zoomKey}>
      {world && light && (
        <motion.div
          layout
          layoutDependency={zoomKey}
          transition={{ duration: reduced ? 0 : 0.6, ease: [0.45, 0, 0.2, 1] }}
          className="absolute"
          style={{ left: world.x, top: world.y, width: world.w, height: world.h }}
          data-testid="lib-world"
        >
          {has ? <img src={`./${LIB_BG}`} alt="七層圖書室" draggable={false} className="absolute inset-0 h-full w-full select-none" /> : fallback}
          <ScreenLight />
          <div
            className={`absolute overflow-hidden ${onScreenClick ? 'cursor-pointer' : ''}`}
            style={pct(LIB_LIGHT)}
            onClick={onScreenClick}
            data-testid="lib-screen"
            data-screen-w={light.w.toFixed(1)}
            data-screen-h={light.h.toFixed(1)}
          >
            {screen?.(light)}
          </div>
          {has && hasMedia(LIB_SABINE) && (
            <div className="pointer-events-none absolute inset-0" style={{ clipPath: CLIP }} data-testid="lib-sabine-clip">
              <img src={`./${LIB_SABINE}`} alt="薩賓娜" draggable={false} className="absolute select-none" style={{ ...pct(SABINE_BOX), filter: 'brightness(0.9) saturate(0.95)' }} data-testid="lib-sabine" />
            </div>
          )}
          {has && hasMedia(LIB_FG) && <img src={`./${LIB_FG}`} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full select-none" data-testid="lib-fg" />}
        </motion.div>
      )}
    </div>
  )
}
