// 動態漫畫系統（BUILD_SPEC v2.3 §6）：
// <LivingComicFrame>：清晰靜態原圖＋羽化遮罩局部布料微擺（SVG feTurbulence + feDisplacementMap，只裁衣角／圍巾區）＋
//                     三景深 Canvas 雨霧＋實繪燈源呼吸光暈＋（偵測到 A12 時）獨立前景大衣層讓雨霧穿過人物與背景之間。
// <FullscreenComicStage>：讀取左監視器 getBoundingClientRect() 原位展開至全螢幕；點擊或 Esc 原路縮回。
// 零影片依賴、缺圖無縫降級（只請求 media_manifest 內存在的檔案 → 零 404）。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useEngine } from '../engine'
import type { ComicState } from '../engine'
import { ASSET, hasMedia } from './Media'
import { Subtitles } from './Comms'
import { RouteMap } from './Field'

export interface Region { x: number; y: number; w: number; h: number }
/** 局部微擺遮罩（圖片百分比座標） */
export interface Sway { x0: number; x1: number; y0: number; y1: number; amp?: number }
/** 燈源呼吸光暈（圖片百分比座標；r＝半徑佔圖寬 %） */
export interface Light { x: number; y: number; r: number; lo?: number; hi?: number; flicker?: boolean }

export const FG_COAT = 'assets/illustrations/fg_comic_oscar_coat.webp'
export const PROLOGUE_CHAIR = 'assets/illustrations/il_prologue_empty_chair.webp'
const FULL: Region = { x: 0, y: 0, w: 1, h: 1 }

// ---------------------------------------------------------------- 預設遮罩與燈源座標（§6.1）
export const SWAY = {
  platform: [{ x0: 4.6, x1: 8.4, y0: 65, y1: 75 }] as Sway[],
  lift: [
    { x0: 36, x1: 50, y0: 52, y1: 72 },
    { x0: 35, x1: 42, y0: 40, y1: 52, amp: 1.2 },
  ] as Sway[],
  poster: [{ x0: 43, x1: 49, y0: 66, y1: 77 }] as Sway[],
}
export const LIGHTS = {
  platform: [
    { x: 22.3, y: 50.5, r: 7 },
    { x: 50.9, y: 52, r: 7 },
    { x: 74.0, y: 54, r: 6 },
    { x: 92.5, y: 62.5, r: 2.2, lo: 0.1, hi: 0.3, flicker: true },
  ] as Light[],
  lift: [
    { x: 8.5, y: 57, r: 6, lo: 0.14, hi: 0.26 },
    { x: 21.4, y: 57, r: 6, lo: 0.14, hi: 0.26 },
    { x: 62, y: 15, r: 6 },
  ] as Light[],
  arcade: [{ x: 42.6, y: 62.6, r: 5 }] as Light[],
  cafe: [{ x: 17, y: 22, r: 9, flicker: true }] as Light[],
}

// ---------------------------------------------------------------- 等比鋪滿（保證 crop 區域盡量完整可見，畫面永遠鋪滿容器）
function usePlane(aspect: number, crop: Region, contain = false) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ W: 0, H: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const upd = () => setBox({ W: el.clientWidth, H: el.clientHeight })
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const { W, H } = box
  const cw = crop.w * aspect
  const ch = crop.h
  const cover = Math.max(W / aspect, H)
  // contain：照常鋪滿，但絕不窄於 crop 寬度——窄欄也保證三個人都入鏡（必要時上下留墨藍邊）
  const fill = Math.max(Math.min(W / (cw || 1), H / (ch || 1)), cover)
  const s = contain ? Math.min(fill, W / (cw || 1)) : fill
  const pw = aspect * s
  const ph = s
  let left = -(crop.x + crop.w / 2) * pw + W / 2
  let top = -(crop.y + crop.h / 2) * ph + H / 2
  left = pw <= W ? (W - pw) / 2 : Math.min(0, Math.max(W - pw, left))
  top = ph <= H ? (H - ph) / 2 : Math.min(0, Math.max(H - ph, top))
  if (contain) {
    // 讓 crop 本身置中（圖比框大時仍以 crop 為準，不被邊界夾回）
    if (pw > W) left = Math.min(0, Math.max(W - pw, -(crop.x + crop.w / 2) * pw + W / 2))
    if (ph > H) top = Math.min(0, Math.max(H - ph, -(crop.y + crop.h / 2) * ph + H / 2))
  }
  return { ref, W, H, pw, ph, left, top, ready: W > 0 && H > 0 }
}

export interface LivingFrameProps {
  src: string
  aspect?: number
  crop?: Region
  sway?: Sway[]
  lights?: Light[]
  rain?: 'heavy' | 'normal' | 'light' | 'none'
  /** 前景大衣層（A12）：偵測到才疊加 */
  fg?: boolean
  kenBurns?: number
  /** 保證整個 crop 入鏡（窄欄用） */
  contain?: boolean
  className?: string
  style?: CSSProperties
  imgStyle?: CSSProperties
  /** 疊在圖片座標系（% of image）的子元素 */
  children?: ReactNode
  /** 疊在容器座標系的子元素：map(x%, y%) → 容器像素 */
  overlay?: (map: (x: number, y: number) => [number, number], box: { W: number; H: number }) => ReactNode
  fallback?: ReactNode
  alt?: string
}

/** 讓厚塗靜畫「活著呼吸」的動態漫畫格。 */
export function LivingComicFrame({
  src, aspect = 16 / 9, crop = FULL, sway = [], lights = [], rain = 'normal', fg = false, kenBurns = 0, contain = false,
  className = '', style, imgStyle, children, overlay, fallback, alt = '',
}: LivingFrameProps) {
  const P = usePlane(aspect, crop, contain)
  const fid = useId().replace(/:/g, '')
  const has = hasMedia(src)
  const fgOn = fg && hasMedia(FG_COAT)
  const map = (x: number, y: number): [number, number] => [P.left + (x / 100) * P.pw, P.top + (y / 100) * P.ph]
  return (
    <div ref={P.ref} className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}overflow-hidden bg-[#111A22] ${className}`} style={style}>
      {!has ? (
        fallback ?? null
      ) : (
        P.ready && (
          <motion.div
            className="absolute"
            style={{ left: P.left, top: P.top, width: P.pw, height: P.ph, transformOrigin: `${(crop.x + crop.w / 2) * 100}% ${(crop.y + crop.h / 2) * 100}%` }}
            initial={{ scale: 1 }}
            animate={{ scale: 1 + kenBurns }}
            transition={{ duration: 14, ease: 'linear' }}
          >
            <img src={`./${src}`} alt={alt} draggable={false} className="absolute inset-0 h-full w-full select-none" style={imgStyle} />
            {sway.length > 0 && <SwayLayers src={src} sway={sway} fid={fid} imgStyle={imgStyle} />}
            {lights.map((l, i) => (
              <motion.div
                key={i}
                className="pointer-events-none absolute rounded-full"
                style={{
                  left: `${l.x}%`,
                  top: `${l.y}%`,
                  width: `${l.r * 2}%`,
                  aspectRatio: '1',
                  transform: 'translate(-50%, -50%)',
                  background: 'radial-gradient(circle, rgba(222,170,110,0.75) 0%, rgba(200,140,80,0.32) 35%, transparent 70%)',
                }}
                animate={{ opacity: l.flicker ? [l.lo ?? 0.12, l.hi ?? 0.24, (l.lo ?? 0.12) + 0.04, l.hi ?? 0.24, l.lo ?? 0.12] : [l.lo ?? 0.12, l.hi ?? 0.24, l.lo ?? 0.12] }}
                transition={{ repeat: Infinity, duration: l.flicker ? 2.6 : 4.2 + i * 0.7, ease: 'easeInOut' }}
              />
            ))}
            {children}
          </motion.div>
        )
      )}
      {rain !== 'none' && <NoirAtmosphereCanvas intensity={rain} layer={fgOn ? 'back' : 'all'} />}
      {fgOn && (
        <motion.img
          src={`./${FG_COAT}`}
          alt=""
          draggable={false}
          className="pointer-events-none absolute bottom-0 left-[3%] h-[72%] w-auto select-none"
          initial={{ x: 0 }}
          animate={{ x: [0, 6, 0] }}
          transition={{ repeat: Infinity, duration: 9, ease: 'easeInOut' }}
        />
      )}
      {fgOn && rain !== 'none' && <NoirAtmosphereCanvas intensity={rain} layer="front" />}
      {overlay && P.ready && overlay(map, { W: P.W, H: P.H })}
    </div>
  )
}

/** 局部布料微擺：每個遮罩區只對自己的小塊做位移濾鏡（省效能），羽化邊緣，絕不扭曲牆面或人臉。 */
function SwayLayers({ src, sway, fid, imgStyle }: { src: string; sway: Sway[]; fid: string; imgStyle?: CSSProperties }) {
  return (
    <>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id={`sway-${fid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.035" numOctaves="2" seed="7" result="n">
            <animate attributeName="baseFrequency" dur="7s" values="0.012 0.035;0.0135 0.04;0.012 0.035" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G">
            <animate attributeName="scale" dur="3.4s" values="5;7;5" repeatCount="indefinite" />
          </feDisplacementMap>
        </filter>
      </svg>
      {sway.map((r, i) => {
        const w = r.x1 - r.x0
        const h = r.y1 - r.y0
        const mask = 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 42%, transparent 100%)'
        return (
          <motion.div
            key={i}
            className="pointer-events-none absolute overflow-hidden"
            style={{
              left: `${r.x0}%`,
              top: `${r.y0}%`,
              width: `${w}%`,
              height: `${h}%`,
              filter: `url(#sway-${fid})`,
              maskImage: mask,
              WebkitMaskImage: mask,
              transformOrigin: '50% 0%',
            }}
            animate={{ rotate: [-0.7 * (r.amp ?? 1), 0.7 * (r.amp ?? 1), -0.7 * (r.amp ?? 1)] }}
            transition={{ repeat: Infinity, duration: 3.8 + i * 0.9, ease: 'easeInOut' }}
          >
            <img
              src={`./${src}`}
              alt=""
              draggable={false}
              className="absolute max-w-none select-none"
              style={{ ...imgStyle, width: `${10000 / w}%`, height: `${10000 / h}%`, left: `${(-r.x0 * 100) / w}%`, top: `${(-r.y0 * 100) / h}%` }}
            />
          </motion.div>
        )
      })}
    </>
  )
}

// ---------------------------------------------------------------- 三景深 Canvas 雨霧（取代 .rain-overlay 斜紋）
const DENSITY = { heavy: 1.6, normal: 1, light: 0.5 }
export function NoirAtmosphereCanvas({ intensity = 'normal', layer = 'all', className = '' }: { intensity?: 'heavy' | 'normal' | 'light'; layer?: 'all' | 'back' | 'front'; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const k = DENSITY[intensity]
    let W = 1
    let H = 1
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const resize = () => {
      const r = cv.getBoundingClientRect()
      W = Math.max(1, r.width)
      H = Math.max(1, r.height)
      cv.width = Math.floor(W * dpr)
      cv.height = Math.floor(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)
    const back = layer !== 'front'
    const front = layer !== 'back'
    const area = () => (W * H) / (1280 * 720)
    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    const streaks = Array.from({ length: back ? Math.round(150 * k) : Math.round(30 * k) }, () => ({ x: Math.random(), y: Math.random(), v: rnd(0.9, 1.4), l: rnd(12, 26), a: rnd(0.1, 0.24) }))
    const drops = Array.from({ length: front ? Math.round(12 * k) : 0 }, () => ({ x: Math.random(), y: Math.random(), v: rnd(0.08, 0.18), r: rnd(5, 13), a: rnd(0.04, 0.09) }))
    const mist = Array.from({ length: back ? 4 : 0 }, (_, i) => ({ x: Math.random(), y: rnd(0.15, 0.7), r: rnd(0.25, 0.45), v: rnd(0.004, 0.01) * (i % 2 ? 1 : -1) }))
    let fogX = 0
    let raf = 0
    let last = performance.now()
    const draw = (dt: number) => {
      ctx.clearRect(0, 0, W, H)
      const sc = Math.sqrt(area())
      if (back) {
        // 遠景微霧
        for (const m of mist) {
          m.x += m.v * dt
          if (m.x < -0.5) m.x = 1.5
          if (m.x > 1.5) m.x = -0.5
          const g = ctx.createRadialGradient(m.x * W, m.y * H, 0, m.x * W, m.y * H, m.r * W)
          g.addColorStop(0, 'rgba(143,161,171,0.07)')
          g.addColorStop(1, 'rgba(143,161,171,0)')
          ctx.fillStyle = g
          ctx.fillRect(0, 0, W, H)
        }
        // 站台低空橫移冷霧（opacity 0.08–0.12）
        fogX = (fogX + dt * 0.012) % 1
        const fy = H * 0.72
        const fg = ctx.createLinearGradient(0, fy, 0, H)
        fg.addColorStop(0, 'rgba(160,176,186,0)')
        fg.addColorStop(0.5, `rgba(160,176,186,${0.08 + 0.04 * Math.sin(fogX * Math.PI * 2)})`)
        fg.addColorStop(1, 'rgba(160,176,186,0.03)')
        ctx.fillStyle = fg
        ctx.fillRect(0, fy, W, H - fy)
      }
      // 中景斜落雨絲
      ctx.lineWidth = 1
      ctx.lineCap = 'round'
      for (const s of streaks) {
        s.y += s.v * dt * (H > 0 ? 1 : 0)
        s.x += s.v * dt * 0.16
        if (s.y > 1.05) {
          s.y = -0.05
          s.x = Math.random() * 1.1 - 0.1
        }
        const x = s.x * W
        const y = s.y * H
        const l = s.l * sc
        ctx.strokeStyle = `rgba(184,200,208,${s.a})`
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + l * 0.2, y + l)
        ctx.stroke()
      }
      // 前景散焦雨滴
      for (const d of drops) {
        d.y += d.v * dt
        if (d.y > 1.1) {
          d.y = -0.1
          d.x = Math.random()
        }
        const g = ctx.createRadialGradient(d.x * W, d.y * H, 0, d.x * W, d.y * H, d.r * sc)
        g.addColorStop(0, `rgba(200,214,220,${d.a})`)
        g.addColorStop(1, 'rgba(200,214,220,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(d.x * W, d.y * H, d.r * sc, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    const loop = () => {
      const now = performance.now()
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!document.hidden) draw(dt)
      raf = requestAnimationFrame(loop)
    }
    if (reduce) draw(0)
    else raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [intensity, layer])
  return <canvas ref={ref} className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden />
}

// ---------------------------------------------------------------- CCTV 監視器畫面（冷青、低飽和；無掃描線）
export function CctvFeed({ src, crop, label, sub, baseTime = '22:01', alert = false, mirror = false, className = '', children }: {
  src: string
  crop: Region
  label: string
  sub?: string
  baseTime?: string
  alert?: boolean
  mirror?: boolean
  className?: string
  children?: ReactNode
}) {
  const [t, setT] = useState(() => Date.now())
  useEffect(() => {
    const iv = window.setInterval(() => setT(Date.now()), 1000)
    return () => window.clearInterval(iv)
  }, [])
  const sec = Math.floor(t / 1000) % 60
  return (
    <div className={`relative overflow-hidden bg-[#080C10] shadow-[0_10px_28px_rgba(0,0,0,0.6)] ${alert ? 'ring-1 ring-[#964641]' : ''} ${className}`} data-cctv={label}>
      <div className="absolute inset-0" style={{ transform: mirror ? 'scaleX(-1)' : undefined }}>
        <LivingComicFrame
          src={src}
          crop={crop}
          rain="light"
          className="h-full w-full"
          imgStyle={{ filter: 'grayscale(0.75) contrast(1.15) brightness(0.78) sepia(0.2) hue-rotate(160deg)' }}
          fallback={<div className="h-full w-full bg-[#17222C]" />}
        />
      </div>
      <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(60,110,120,0.16), rgba(17,26,34,0.3))' }} />
      <div className="film-grain pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute left-2 top-1.5 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-[#C9D6DA]/90">
        <motion.span className="inline-block h-1.5 w-1.5 rotate-45" style={{ background: alert ? '#D0837B' : '#6E9481' }} animate={{ opacity: [1, 0.25, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} />
        {label}
      </div>
      <div className="pointer-events-none absolute bottom-1.5 right-2 font-mono text-[9.5px] tracking-wider text-[#C9D6DA]/75">
        {sub ?? '11/19'} {baseTime}:{String(sec).padStart(2, '0')}
      </div>
      {alert && <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 0 2px rgba(150,70,65,0.85)' }} />}
      {children}
    </div>
  )
}

// ---------------------------------------------------------------- 全螢幕動態漫畫舞台
const EASE = [0.22, 1, 0.36, 1] as const
export function FullscreenComicStage() {
  const eng = useEngine()
  const { comic, comicFade, monitorRef } = eng
  const rectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null)
  const readRect = () => {
    const el = monitorRef.current
    if (!el) return null
    const r = el.getBoundingClientRect()
    if (r.width < 4 || r.height < 4) return null
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  }
  if (comic) rectRef.current = readRect()
  const r = rectRef.current
  const full = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, opacity: 1 }
  const from = r ? { ...r, opacity: 1 } : { ...full, opacity: 0 }
  return (
    <AnimatePresence>
      {comic && (
        <motion.div
          key={comic.key}
          className="fixed z-[60] cursor-pointer overflow-hidden bg-[#0D141A]"
          initial={from}
          animate={full}
          exit={comicFade || !r ? { opacity: 0, transition: { duration: 0.8 } } : { ...from, transition: { duration: 0.52, ease: EASE } }}
          transition={{ duration: 0.52, ease: EASE }}
          onClick={() => {
            if (eng.speaking || eng.awaiting) eng.skipLine()
            else if (comic.waiting) eng.dismissComic()
          }}
          data-testid="comic-stage"
          data-comic={comic.id}
          role="dialog"
          aria-label="全螢幕動態漫畫"
        >
          <ComicScene c={comic} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44" style={{ background: 'linear-gradient(0deg, rgba(11,17,23,0.9), transparent)' }} />
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center px-4">
            <div className="pointer-events-auto w-[min(880px,90vw)]">
              <Subtitles variant="overlay" />
            </div>
          </div>
          <div className="absolute right-4 top-3 z-10 flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#8FA1AB]/80">
            <span className="font-mono">{LIVE_SCENES.includes(comic.id) ? `LIVE ・ ${sceneTag(comic)}` : sceneTag(comic)}</span>
            <button
              className="btn btn-ghost !px-1.5 !py-0 !text-[11px]"
              onClick={(e) => {
                e.stopPropagation()
                eng.dismissComic()
              }}
              data-testid="comic-close"
            >
              返回工作站 <kbd className="kbd">Esc</kbd>
            </button>
          </div>
          <AnimatePresence>
            {comic.waiting && !eng.speaking && !eng.awaiting && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="hint-pulse absolute bottom-6 right-8 z-10 text-[12px] tracking-[0.25em] text-[#D6CEBE]"
                data-testid="comic-return-hint"
              >
                點擊返回工作站 ▸
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** 章節外掛場景（CH2 起）：由章節模組註冊，避免 Comic ↔ 章節循環相依。 */
export interface ExtraComicScene {
  tag: (c: ComicState) => string
  render: (c: ComicState) => ReactNode
}
const EXTRA_SCENES: Partial<Record<ComicState['id'], ExtraComicScene>> = {}
export function registerComicScene(id: ComicState['id'], def: ExtraComicScene) {
  EXTRA_SCENES[id] = def
}
/** 只有監視器（CCTV）畫面才標 LIVE；CH2 抽屜與領帶等室內定格只顯示時刻地點 */
const LIVE_SCENES: ComicState['id'][] = ['platform_lock', 'harbor_tail']
const sceneTag = (c: ComicState) => SCENE_TAG[c.id] ?? EXTRA_SCENES[c.id]?.tag(c) ?? ''

const SCENE_TAG: Partial<Record<ComicState['id'], string>> = {
  platform_lock: 'CAM-03 鐘樓站 3 號月台',
  chip_flash: 'PLAT-3 籌碼落地',
  lift_ok: '22:04 七號電車・車門口',
  lift_wrong: '22:04 七號電車・車門口',
  route_escape: 'OST-NET 撤離路線',
  harbor_tail: 'CAM-07 海關路口',
  cafe: '22:14 咖啡館',
}

/** 斜切方向性擦除進場的分鏡小格。 */
function Inset({ show, children, className = '', style, delay = 0, dir = 1 }: { show: boolean; children: ReactNode; className?: string; style?: CSSProperties; delay?: number; dir?: 1 | -1 }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className={`absolute overflow-hidden ${className}`}
          style={{ boxShadow: '0 0 0 6px #0D141A, 0 0 0 7px rgba(214,206,190,0.28), 0 12px 40px rgba(0,0,0,0.5)', ...style }}
          initial={{ clipPath: dir > 0 ? 'polygon(0 0, 0 0, -20% 100%, -20% 100%)' : 'polygon(120% 0, 120% 0, 100% 100%, 100% 100%)' }}
          animate={{ clipPath: 'polygon(0 0, 120% 0, 100% 100%, -20% 100%)' }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, delay, ease: [0.65, 0, 0.35, 1] }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function useAutoStep(times: number[]) {
  const [k, setK] = useState(0)
  useEffect(() => {
    const ts = times.map((t, i) => window.setTimeout(() => setK(i + 1), t))
    return () => ts.forEach(window.clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return k
}

const PLAT = ASSET.illustration('il_sp1_01_platform')
const LIFT = ASSET.illustration('il_sp1_02_tram_lift')
const ARCADE = ASSET.illustration('il_sp1_03_arcade_escape')
const CAFE = ASSET.illustration('il_sp1_04_plaque_reveal')
const fb = (label: string) => (
  <div className="flex h-full w-full items-center justify-center bg-[#17222C] font-mono text-[12px] text-[#8FA1AB]">{label}</div>
)

export const CAND_CROP: Record<'A' | 'B' | 'C', Region> = {
  A: { x: 0.205, y: 0.6, w: 0.06, h: 0.17 },
  B: { x: 0.415, y: 0.62, w: 0.07, h: 0.14 },
  C: { x: 0.595, y: 0.6, w: 0.06, h: 0.17 },
}
export const STAIRS_CROP: Region = { x: 0.88, y: 0.33, w: 0.12, h: 0.24 }

function ComicScene({ c }: { c: ComicState }) {
  switch (c.id) {
    case 'platform_lock':
      return <PlatformLock step={c.step} />
    case 'chip_flash':
      return <ChipFlash />
    case 'lift_ok':
    case 'lift_wrong':
      return <Lift ok={c.id === 'lift_ok'} />
    case 'route_escape':
      return <RouteEscape route={c.param === 'harbor' ? 'harbor' : 'arcade'} />
    case 'harbor_tail':
      return <HarborTail />
    case 'cafe':
      return <Cafe step={c.step} />
    default:
      return <>{EXTRA_SCENES[c.id]?.render(c) ?? null}</>
  }
}

/** ① 首度鎖定三人：全月台＋上方依序斜切彈出 3 個特寫小格。 */
function PlatformLock({ step }: { step: number }) {
  const k = useAutoStep([700, 1250, 1800])
  const names: ['A' | 'B' | 'C', string, string][] = [
    ['A', '01 帽子', '柱子旁'],
    ['B', '02 綠圍巾', '長椅上'],
    ['C', '03 灰風衣', '販賣機前'],
  ]
  return (
    <>
      <LivingComicFrame src={PLAT} crop={{ x: 0, y: 0.3, w: 1, h: 0.6 }} sway={SWAY.platform} lights={LIGHTS.platform} rain="normal" fg kenBurns={0.04} className="absolute inset-0" fallback={fb('il_sp1_01_platform.webp')} />
      <div className="absolute inset-x-[4%] top-[7%] flex h-[34%] gap-[1.4%]">
        {names.map(([cand, n, where], i) => (
          <div key={cand} className="relative flex-1">
            <Inset show={k > i} className="inset-0" dir={1}>
              <LivingComicFrame src={PLAT} crop={CAND_CROP[cand]} rain="light" lights={[]} className="h-full w-full" fallback={fb(n)} />
              <div className={`absolute bottom-0 left-0 px-2 py-0.5 text-[13px] tracking-[0.2em] ${step >= 1 && cand === 'C' ? 'bg-[#6B2F2C] text-[#E4DFD4]' : 'bg-[#0D141A]/85 text-[#D6CEBE]'}`}>
                {n} <span className="text-[11px] tracking-normal text-[#8FA1AB]">— {where}</span>
              </div>
            </Inset>
          </div>
        ))}
      </div>
    </>
  )
}

/** ② 高光線索：籌碼落地漣漪＋綠圍巾低頭特寫（快節奏雙格閃切）。 */
function ChipFlash() {
  const k = useAutoStep([120, 900])
  return (
    <div className="absolute inset-0 bg-[#0D141A]">
      <Inset show={k >= 1} className="inset-y-[6%] left-[3%] w-[52%]" dir={1}>
        <LivingComicFrame src={PLAT} crop={{ x: 0.36, y: 0.64, w: 0.22, h: 0.16 }} rain="light" className="h-full w-full" fallback={fb('籌碼落地')} overlay={(map) => {
          const [x, y] = map(47.5, 74)
          return (
            <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
              {[0, 1, 2].map((i) => (
                <motion.ellipse
                  key={i}
                  cx={x}
                  cy={y}
                  fill="none"
                  stroke="#D6CEBE"
                  strokeWidth="1.5"
                  initial={{ rx: 4, ry: 1.5, opacity: 0.9 }}
                  animate={{ rx: 90, ry: 26, opacity: 0 }}
                  transition={{ duration: 1.4, delay: 0.2 + i * 0.35, repeat: Infinity, repeatDelay: 0.3 }}
                />
              ))}
              <circle cx={x} cy={y} r="5" fill="#C89A5B" />
            </svg>
          )
        }} />
        <div className="absolute left-2 top-1.5 font-mono text-[11px] tracking-[0.25em] text-[#D6CEBE]/80">CLINK.</div>
      </Inset>
      <Inset show={k >= 2} className="inset-y-[10%] right-[3%] w-[40%]" dir={-1}>
        <motion.div className="h-full w-full" initial={{ scale: 1.15 }} animate={{ scale: 1.32 }} transition={{ duration: 2.6, ease: 'easeOut' }}>
          <LivingComicFrame src={PLAT} crop={CAND_CROP.B} rain="light" className="h-full w-full" fallback={fb('綠圍巾')} />
        </motion.div>
        <div className="absolute left-0 top-0 bg-[#6B2F2C]/95 px-2.5 py-1 text-[13px] tracking-[0.2em] text-[#E4DFD4] shadow-md">02 綠圍巾 — 眼神先落到地磚</div>
      </Inset>
    </div>
  )
}

/** ③ 七號電車進站下手：雙頭燈光束＋大衣下擺＆綠圍巾微擺；OK 浮現樓梯伏筆、WRONG 微震＋酒紅快門。 */
function Lift({ ok }: { ok: boolean }) {
  const k = useAutoStep(ok ? [2600] : [900, 1050, 1200])
  return (
    <motion.div className="absolute inset-0" animate={!ok && k >= 1 ? { x: [0, -8, 7, -5, 3, 0] } : { x: 0 }} transition={{ duration: 0.45 }}>
      <LivingComicFrame src={LIFT} sway={SWAY.lift} lights={LIGHTS.lift} rain="normal" kenBurns={0.05} className="absolute inset-0" fallback={fb('il_sp1_02_tram_lift.webp')} />
      {ok && (
        <Inset show={k >= 1} className="bottom-[16%] right-[4%] h-[30%] w-[18%]" dir={-1}>
          <LivingComicFrame src={LIFT} crop={STAIRS_CROP} rain="light" className="h-full w-full" imgStyle={{ filter: 'brightness(0.75) saturate(0.6)' }} fallback={fb('樓梯口')} />
          <div className="absolute bottom-0 left-0 bg-[#0D141A]/85 px-2 py-0.5 text-[11px] tracking-[0.2em] text-[#8FA1AB]">樓梯口 ・ 寬肩的背影</div>
        </Inset>
      )}
      {!ok && (
        <AnimatePresence>
          {k >= 1 && k < 3 && (
            <motion.div key={k} className="pointer-events-none absolute inset-0 bg-[#6B2F2C]" initial={{ opacity: 0.55 }} animate={{ opacity: 0 }} transition={{ duration: 0.22 }} />
          )}
        </AnimatePresence>
      )}
    </motion.div>
  )
}

/** ④ 選路：路線圖展開全螢幕 → 交叉溶解成實景街道（拱廊線＝拱廊雨夜；海關路線＝雨夜石板街，徹底淡出地圖零殘影）。 */
function RouteEscape({ route }: { route: 'arcade' | 'harbor' }) {
  const k = useAutoStep([1100])
  const harbor = route === 'harbor'
  return (
    <div className="absolute inset-0 bg-[#111A22]">
      <motion.div
        className="pointer-events-none absolute inset-0 flex items-center justify-center p-[6%]"
        animate={{ opacity: k >= 1 ? 0 : 1, scale: k >= 1 ? 1.08 : 1 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      >
        <div className="w-[min(900px,80vw)]">
          <RouteMap lit={route} step={1} activeCams={[]} />
        </div>
      </motion.div>
      <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: k >= 1 ? 1 : 0 }} transition={{ duration: 1.35, ease: 'easeInOut' }}>
        {harbor ? (
          <LivingComicFrame
            src={ASSET.poster}
            aspect={1024 / 1536}
            crop={{ x: 0.06, y: 0.54, w: 0.88, h: 0.44 }}
            sway={SWAY.poster}
            lights={[{ x: 53.6, y: 61, r: 8 }]}
            rain="heavy"
            kenBurns={0.06}
            className="absolute inset-0"
            fallback={fb('海關路雨夜石板街')}
          />
        ) : (
          <LivingComicFrame src={ARCADE} lights={LIGHTS.arcade} rain="heavy" fg kenBurns={0.06} className="absolute inset-0" fallback={fb('il_sp1_03_arcade_escape.webp')} />
        )}
        <div className="absolute left-[4%] top-[7%] border border-[#1D252D]/30 bg-[#DBD3C3]/92 px-3.5 py-1 text-[13px] tracking-[0.22em] text-[#1D252D] shadow-lg" style={{ fontFamily: 'var(--font-serif)' }}>
          {harbor ? '22:06・港區閘口 → 海關路' : '22:06・舊城閘口 → 聖艾琳拱廊'}
        </div>
      </motion.div>
    </div>
  )
}

/** 海關路遇跟蹤：1.8 秒雙格緊迫閃切（紅框地圖＋樓梯寬肩背影）。 */
function HarborTail() {
  const k = useAutoStep([80, 520])
  return (
    <div className="absolute inset-0 bg-[#0D141A]">
      <Inset show={k >= 1} className="inset-y-[8%] left-[3%] w-[47%]" dir={1} style={{ boxShadow: '0 0 0 6px #0D141A, 0 0 0 8px #964641' }}>
        <div className="flex h-full w-full items-center bg-[#111A22] p-3">
          <RouteMap lit="harbor" step={2} activeCams={['customs']} />
        </div>
      </Inset>
      <Inset show={k >= 2} className="inset-y-[14%] right-[3%] w-[44%]" dir={-1} style={{ boxShadow: '0 0 0 6px #0D141A, 0 0 0 8px #964641' }}>
        <CctvFeed src={LIFT} crop={STAIRS_CROP} label="CAM-07 海關路口" sub="11/19" baseTime="22:07" alert className="h-full w-full" />
      </Inset>
    </div>
  )
}

/** ⑤ 咖啡館撬開籌碼牌：吧台暖燈微閃＋窗外傾盆雨＋撬開微震。 */
function Cafe({ step }: { step: number }) {
  return (
    <motion.div className="absolute inset-0" animate={step === 1 ? { x: [0, -5, 4, -2, 0], y: [0, 2, -2, 0, 0] } : { x: 0 }} transition={{ duration: 0.35 }}>
      <LivingComicFrame src={CAFE} lights={LIGHTS.cafe} rain="none" kenBurns={0.05} className="absolute inset-0" fallback={fb('il_sp1_04_plaque_reveal.webp')}>
        {/* 只在窗外下傾盆雨 */}
        <div className="absolute overflow-hidden" style={{ left: '47%', top: 0, width: '53%', height: '24%' }}>
          <NoirAtmosphereCanvas intensity="heavy" layer="back" />
        </div>
      </LivingComicFrame>
    </motion.div>
  )
}
