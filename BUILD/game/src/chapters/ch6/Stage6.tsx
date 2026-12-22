// CH6 全章共用的三樣東西：船剖面圖（全章的地圖）、「今晚桌上的人」名牌列、本章的說話者名字。
// 船剖面沿用第四章的 A113、A114r 和樓層座標（從 ch4/shipGeo.ts 抄過來，不跨章匯入）；
// 每次換地方先出現幾秒，頂部工具列的「船剖面」按鈕可以回看最近一次。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { SPEAKER_ZH } from '../../components/Comms'
import { useEngine } from '../../engine'
import type { Seq } from '../../engine'
import type { GuestId } from './core'
import { assetUrl, Ch6Portrait } from './Plates'
import type { Ch6PortraitId } from './Plates'

// ----------------------------------------------------------------- 說話者名字（只在第六章掛載時換，離開還原）
const CH6_NAMES: Record<string, string> = {
  SABINE: '海爾',
  DASK: '達斯克少校',
  SELWYN: '塞爾溫上校',
  VDB: '范德堡夫人',
  ROCHE: '羅許',
  KROLL: '克羅爾',
  PELL: '佩爾',
  ANDRE: '安德烈',
}
export function useCh6SpeakerNames() {
  useEffect(() => {
    const map = SPEAKER_ZH as Record<string, string>
    const old: Record<string, string | undefined> = {}
    for (const [k, v] of Object.entries(CH6_NAMES)) {
      old[k] = map[k]
      map[k] = v
    }
    return () => {
      for (const [k, v] of Object.entries(old)) {
        if (v === undefined) delete map[k]
        else map[k] = v
      }
    }
  }, [])
}

// ----------------------------------------------------------------- 船剖面幾何（A113 原圖座標，與 ch4/shipGeo.ts 同一組）
export const CUT_SRC = 'assets/ch4stage/ch4_meridian_cutaway_A113.webp'
export const HULL_RIM_SRC = 'assets/ch4stage/ch4_meridian_hull_rim_A114r.webp'
const CUT_W = 1672
const CUT_H = 941
/** 取景：整艘船加上八層頂上的無線電室小屋，下方留一點碼頭 */
const VB = { x: 84, y: 236, w: 1520, h: 584 }
export type Deck = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
/** 每一層的上下緣（A113 的 y）；九層是八層頂上的無線電室小屋 */
export const DECK_BAND: Record<Deck, [number, number]> = { 9: [252, 300], 8: [302, 369], 7: [369, 426], 6: [426, 484], 5: [484, 542], 4: [542, 602], 3: [602, 661], 2: [661, 720] }
/** 每一層船殼裡面的左右 */
const DECK_X: Record<Deck, [number, number]> = { 9: [440, 512], 8: [360, 1372], 7: [142, 1572], 6: [170, 1545], 5: [191, 1533], 4: [206, 1527], 3: [218, 1523], 2: [230, 1515] }
export interface Pt {
  x: number
  y: number
}
const floor = (d: Deck) => DECK_BAND[d][1] - 5
/** 地點：點的位置在那一層的地板上 */
export const PLACE = {
  dining: { x: 650, y: floor(8), deck: 8 as Deck, label: '八層 船長餐廳' },
  radio: { x: 476, y: floor(9), deck: 9 as Deck, label: '九層 無線電室' },
  purser: { x: 614, y: floor(4), deck: 4 as Deck, label: '四層 事務長辦公室・登船口' },
  front: { x: 300, y: floor(4), deck: 4 as Deck, label: '四層 登船口' },
  casino: { x: 600, y: floor(5), deck: 5 as Deck, label: '五層 大賭廳' },
  laundry: { x: 1180, y: floor(3), deck: 3 as Deck, label: '三層 洗衣房・船員餐廳' },
  supply: { x: 850, y: floor(2), deck: 2 as Deck, label: '二層 補給門' },
  pilot: { x: 1420, y: floor(6), deck: 6 as Deck, label: '六層 引水梯' },
} as const
export type PlaceKey = keyof typeof PLACE
/** 上下樓的樓梯井：船頭、船尾兩口（每一層都通）；九層只從八層船頭那一段上去 */
const STAIRS = [340, 1350]
const deckOf = (p: Pt): Deck => {
  for (const d of [9, 8, 7, 6, 5, 4, 3, 2] as Deck[]) if (p.y <= DECK_BAND[d][1] + 1) return d
  return 2
}
/** 兩點之間沿甲板走、在樓梯井換層 */
export function walk(a: Pt, b: Pt): Pt[] {
  const da = deckOf(a)
  const db = deckOf(b)
  if (da === db) return [a, b]
  if (da === 9) return [a, ...walk({ x: a.x, y: floor(8) }, b)]
  if (db === 9) return [...walk(a, { x: b.x, y: floor(8) }), b]
  const sx = STAIRS.reduce((best, s) => (Math.abs(a.x - s) + Math.abs(b.x - s) < Math.abs(a.x - best) + Math.abs(b.x - best) ? s : best), STAIRS[0])
  return [a, { x: sx, y: a.y }, { x: sx, y: b.y }, b]
}
export const walkVia = (...pts: Pt[]): Pt[] => pts.slice(1).reduce<Pt[]>((acc, p, i) => [...acc, ...walk(pts[i], p).slice(1)], [pts[0]])

export interface MapRoute {
  pts: Pt[]
  label: string
  /** pick：選中的路；hot：她派人守；plain：其他可走的路 */
  tone: 'pick' | 'hot' | 'plain'
  /** 給了 id、地圖又有 onRoute，這條路就可以點 */
  id?: string
}
export interface MapBeat {
  key: string
  time: string
  title: string
  /** 亮起來的樓層 */
  decks: Deck[]
  oscar?: Pt[]
  haier?: Pt[]
  /** 場五保全站位（以剪影繪製，不重複貼區名） */
  guards?: { pt: Pt; label?: string }[]
  /** 場六范德堡夫人的小艇（站姿剪影＋小艇輪廓） */
  vdb?: Pt[]
  places?: PlaceKey[]
  routes?: MapRoute[]
  /** 小字：例如「米洛聽到：兩個人，去 B 區」 */
  note?: string
  /** 船離開碼頭（場五）／開過防波堤、奧斯卡站在碼頭上（場六） */
  ship?: 'pier' | 'leaving' | 'breakwater'
  /** 圈起來的地方（例如她派人去的那一區）；區名只標一次在 zoneLabel */
  marks?: { pt: Pt; label?: string }[]
  /** 區域單一標記（例如「B 區・兩個保全」只標一次，避免重疊） */
  zoneLabel?: { pt: Pt; text: string }
}

// ----------------------------------------------------------------- 全章 UI 狀態
interface Ch6UI {
  beat: MapBeat | null
  open: boolean
  replay: boolean
  showMap: (s: Seq, beat: MapBeat, holdMs?: number) => Promise<void>
  /** 不等、只把地圖放上去（例如場五的路線，留在畫面上直到下一次） */
  setBeat: (beat: MapBeat, open?: boolean) => void
  openReplay: () => void
  close: () => void
}
const Ctx = createContext<Ch6UI | null>(null)
export function Ch6UIProvider({ children }: { children: ReactNode }) {
  const [beat, setBeatState] = useState<MapBeat | null>(null)
  const [open, setOpen] = useState(false)
  const [replay, setReplay] = useState(false)
  const done = useRef<(() => void) | null>(null)
  const close = useCallback(() => {
    setOpen(false)
    setReplay(false)
    const d = done.current
    done.current = null
    d?.()
  }, [])
  const showMap = useCallback(
    (s: Seq, b: MapBeat, holdMs = 5200) => {
      setBeatState(b)
      setReplay(false)
      setOpen(true)
      const p = new Promise<void>((res) => {
        const t = window.setTimeout(() => close(), holdMs)
        done.current = () => {
          window.clearTimeout(t)
          res()
        }
      })
      return s.until(p)
    },
    [close],
  )
  const setBeat = useCallback((b: MapBeat, o = false) => {
    setBeatState(b)
    if (o) {
      setReplay(false)
      setOpen(true)
    }
  }, [])
  const openReplay = useCallback(() => {
    setReplay(true)
    setOpen(true)
  }, [])
  const v = useMemo(() => ({ beat, open, replay, showMap, setBeat, openReplay, close }), [beat, open, replay, showMap, setBeat, openReplay, close])
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>
}
const NOOP: Ch6UI = { beat: null, open: false, replay: false, showMap: async () => {}, setBeat: () => {}, openReplay: () => {}, close: () => {} }
export const useCh6UI = () => useContext(Ctx) ?? NOOP

/** 頂部工具列「船剖面」按鈕（場二起；沒有地圖時不出現） */
export function MapButton() {
  const ui = useCh6UI()
  if (!ui.beat) return null
  return (
    <button
      className={`inline-flex items-center gap-1.5 font-serif-tc text-[13px] tracking-[0.16em] transition-colors ${ui.open ? 'text-[#F5EFE3] underline decoration-[#8C2D2A] decoration-2 underline-offset-4' : 'text-[#A6B1B8] hover:text-[#F5EFE3]'}`}
      onClick={(e) => {
        e.stopPropagation()
        if (ui.open) ui.close()
        else ui.openReplay()
      }}
      data-testid="ch6-map-button"
    >
      船剖面
    </button>
  )
}

// F7：照第四章 ShipCutaway.tsx 的做法，以 mask-image 把現成角色輪廓填成單色剪影（不跨章匯入）
const WALK = { src: 'assets/office/sprite_vera_walk.webp', sheetW: 1024, sheetH: 256, frameW: 256, y0: 12, y1: 244 }
const STAND = { src: 'assets/office/npc_milo_tech.webp', sheetW: 1024, sheetH: 1536, x0: 332, x1: 697, y0: 29, y1: 1507 }
const OSCAR_INK = '#F2ECE0'
const HAIER_INK = '#9E4F4C'
const ROCHE_COLOR = '#8B969E'
const VDB_INK = '#9A92B4'

function maskStyle(src: string, sizeW: number, sizeH: number, posX: number, posY: number) {
  const m = `url(${assetUrl(src)})`
  return {
    WebkitMaskImage: m,
    maskImage: m,
    WebkitMaskSize: `${sizeW}px ${sizeH}px`,
    maskSize: `${sizeW}px ${sizeH}px`,
    WebkitMaskPosition: `${posX}px ${posY}px`,
    maskPosition: `${posX}px ${posY}px`,
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
  } as const
}

const pct = (p: Pt) => ({ left: `${((p.x - VB.x) / VB.w) * 100}%`, top: `${((p.y - VB.y) / VB.h) * 100}%` })
const footPt = (p: Pt): Pt => (p.y <= 725 ? { x: p.x, y: DECK_BAND[deckOf(p)][1] } : p)
const segLen = (pts: Pt[]) => pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y))
const pathD = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')

function FigureSilhouette({
  kind,
  color,
  heightPx,
  frame = 0,
  faceLeft = false,
}: {
  kind: 'walk' | 'stand'
  color: string
  heightPx: number
  frame?: number
  faceLeft?: boolean
}) {
  if (kind === 'walk') {
    const k = heightPx / (WALK.y1 - WALK.y0)
    const w = WALK.frameW * k
    return (
      <span
        className="block shrink-0"
        style={{
          width: w,
          height: heightPx,
          backgroundColor: color,
          transform: faceLeft ? 'scaleX(-1)' : undefined,
          filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.9))',
          ...maskStyle(WALK.src, WALK.sheetW * k, WALK.sheetH * k, -frame * WALK.frameW * k, -WALK.y0 * k),
        }}
      />
    )
  }
  const k = heightPx / (STAND.y1 - STAND.y0)
  const w = (STAND.x1 - STAND.x0) * k
  return (
    <span
      className="block shrink-0"
      style={{
        width: w,
        height: heightPx,
        backgroundColor: color,
        transform: faceLeft ? 'scaleX(-1)' : undefined,
        filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.9))',
        ...maskStyle(STAND.src, STAND.sheetW * k, STAND.sheetH * k, -STAND.x0 * k, -STAND.y0 * k),
      }}
    />
  )
}

function Walker({
  pts,
  kind,
  color,
  label,
  reduce,
  scaleH,
  delay = 0.35,
  labelSide,
}: {
  pts: Pt[]
  kind: 'walk' | 'stand'
  color: string
  label?: string
  reduce: boolean
  scaleH: number
  delay?: number
  labelSide?: 'left' | 'right'
}) {
  const fpts = useMemo(() => pts.map(footPt), [pts])
  const lens = segLen(fpts)
  const tot = lens.reduce((s, x) => s + x, 0) || 1
  const times = [0, ...lens.map((_, i) => lens.slice(0, i + 1).reduce((s, x) => s + x, 0) / tot)]
  const end = fpts[fpts.length - 1]
  const dur = Math.min(2.8, 0.9 + tot / 900)
  const moving = kind === 'walk' && fpts.length > 1 && !reduce
  const faceLeft = fpts.length > 1 ? end.x < fpts[0].x : false
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (!moving) {
      setFrame(0)
      return
    }
    let iv: number | null = null
    const tStart = window.setTimeout(() => {
      iv = window.setInterval(() => setFrame((f) => (f + 1) % 4), 150)
    }, delay * 1000)
    const tStop = window.setTimeout(() => {
      if (iv !== null) window.clearInterval(iv)
      setFrame(0)
    }, (delay + dur) * 1000)
    return () => {
      window.clearTimeout(tStart)
      window.clearTimeout(tStop)
      if (iv !== null) window.clearInterval(iv)
    }
  }, [moving, delay, dur, fpts])

  const d = deckOf(end)
  const deckH = d === 9 ? DECK_BAND[9][1] - DECK_BAND[9][0] : 59
  const figH = Math.max(20, Math.round(deckH * 0.7 * scaleH))
  const side = labelSide ?? (end.x > 1300 ? 'left' : 'right')

  return (
    <motion.div className="pointer-events-none absolute inset-0" initial={false} data-silhouette={label || 'guard'}>
      <motion.div
        className="absolute"
        initial={reduce || fpts.length < 2 ? pct(end) : pct(fpts[0])}
        animate={reduce || fpts.length < 2 ? pct(end) : { left: fpts.map((p) => pct(p).left), top: fpts.map((p) => pct(p).top) }}
        transition={reduce || fpts.length < 2 ? { duration: 0 } : { duration: dur, times, ease: 'easeInOut', delay }}
      >
        <div className="relative -translate-x-1/2 -translate-y-full">
          <FigureSilhouette kind={kind} color={color} heightPx={figH} frame={frame} faceLeft={faceLeft} />
          {label && (
            <span
              className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap px-1.5 py-[1px] font-serif-tc text-[12px] leading-tight tracking-[0.1em] text-[#F2EBDD] ${
                side === 'left' ? 'right-[calc(100%+4px)]' : 'left-[calc(100%+4px)]'
              }`}
              style={{ background: 'rgba(7,11,15,0.84)', borderLeft: `2px solid ${color}` }}
            >
              {label}
            </span>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

/** 船剖面圖本體（也給場五的路線用） */
export function ShipMapView({ beat, compact = false, onRoute }: { beat: MapBeat; compact?: boolean; onRoute?: (id: string) => void }) {
  const reduce = !!useReducedMotion()
  const uid = useId().replace(/:/g, '')
  const boxRef = useRef<HTMLDivElement>(null)
  const [boxH, setBoxH] = useState(340)
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBoxH(el.clientHeight || 340))
    ro.observe(el)
    setBoxH(el.clientHeight || 340)
    return () => ro.disconnect()
  }, [])
  const scaleH = boxH / VB.h
  const lit = new Set(beat.decks)
  const shipX = beat.ship === 'breakwater' ? 260 : beat.ship === 'leaving' ? 70 : 0
  const oscarEnd = beat.oscar?.[beat.oscar.length - 1]
  const haierEnd = beat.haier?.[beat.haier.length - 1]
  // 奧斯卡若在碼頭／水線上（例如防波堤幕或夫人小艇），不隨船身右移
  const oscarOnPier = !!(beat.oscar && beat.oscar.length === 1 && beat.oscar[0].y > 725)
  // 若有路線標或與海爾同層相近，把奧斯卡名牌往左放避免壓到路名或對方
  const oscarSide =
    (beat.routes && beat.routes.length > 0 && oscarEnd && oscarEnd.x > 360) ||
    (oscarEnd && haierEnd && deckOf(oscarEnd) === deckOf(haierEnd) && oscarEnd.x < haierEnd.x)
      ? 'left'
      : undefined
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#141C21]" style={{ containerType: 'size' }} data-testid="ch6-ship-map" data-beat={beat.key}>
      <div
        ref={boxRef}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ aspectRatio: `${VB.w} / ${VB.h}`, width: `min(100cqw, calc(100cqh * ${VB.w} / ${VB.h}))` }}
      >
        <svg viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={`fadeY-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="black" />
              <stop offset="6%" stopColor="white" />
              <stop offset="93%" stopColor="white" />
              <stop offset="100%" stopColor="black" />
            </linearGradient>
            <linearGradient id={`fadeX-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="black" />
              <stop offset="3%" stopColor="white" />
              <stop offset="97%" stopColor="white" />
              <stop offset="100%" stopColor="black" />
            </linearGradient>
            <mask id={`cutMask-${uid}`}>
              <rect x={VB.x} y={VB.y} width={VB.w} height={VB.h} fill={`url(#fadeY-${uid})`} />
            </mask>
          </defs>
          {/* 夜空與海面鋪滿整個舞台（延伸超出 viewBox，徹底消除上下黑邊） */}
          <rect x={VB.x - 1600} y={VB.y - 1600} width={VB.w + 3200} height={792 - (VB.y - 1600)} fill="#141C21" />
          <rect x={VB.x - 1600} y={792} width={VB.w + 3200} height={2200} fill="#10181C" />
          <line x1={VB.x - 1600} y1={792} x2={VB.x + VB.w + 1600} y2={792} stroke="#23323C" strokeWidth={1.5} opacity={0.55} />
          {beat.ship && (
            <g>
              <rect x={VB.x - 600} y={786} width={beat.ship === 'pier' ? 2100 : 1220} height={14} fill="#2A2F33" />
              {beat.ship === 'breakwater' && <rect x={1420} y={760} width={784} height={30} fill="#262B2E" />}
            </g>
          )}
          {/* 夫人的小艇（水線上的快艇剪影） */}
          {beat.vdb && beat.vdb.length > 0 && (
            <g transform={`translate(${beat.vdb[0].x}, ${beat.vdb[0].y})`}>
              <path d="M-56 0 L48 0 L60 -12 L-42 -12 Z" fill="#2A333C" stroke="#9A92B4" strokeWidth={1.6} opacity={0.92} />
              <path d="M-24 -12 L14 -12 L8 -21 L-18 -21 Z" fill="#1F272E" stroke="#9A92B4" strokeWidth={1.2} />
            </g>
          )}
          <motion.g initial={false} animate={{ x: shipX }} transition={{ duration: reduce ? 0 : 2.4, ease: 'easeInOut' }}>
            <image href={assetUrl(CUT_SRC)} x={0} y={0} width={CUT_W} height={CUT_H} preserveAspectRatio="none" mask={`url(#cutMask-${uid})`} style={{ filter: 'saturate(0.7) brightness(0.62)' }} />
            {/* 沒亮的樓層再壓暗一層 */}
            {(Object.keys(DECK_BAND) as unknown as string[]).map((k) => {
              const d = Number(k) as Deck
              if (lit.has(d)) return null
              const [y0, y1] = DECK_BAND[d]
              const [x0, x1] = DECK_X[d]
              return <rect key={d} x={x0 - 20} y={y0} width={x1 - x0 + 40} height={y1 - y0} fill="#05080B" opacity={0.5} />
            })}
            {[...lit].map((d) => {
              const [y0, y1] = DECK_BAND[d]
              const [x0, x1] = DECK_X[d]
              return <rect key={`l${d}`} x={x0} y={y0 + 1} width={x1 - x0} height={y1 - y0 - 2} fill="#D79563" opacity={0.1} />
            })}
            <image href={assetUrl(HULL_RIM_SRC)} x={0} y={0} width={CUT_W} height={CUT_H} preserveAspectRatio="none" opacity={0.85} />
            {(beat.routes ?? []).map((r, i) => (
              <path
                key={i}
                d={pathD(r.pts)}
                fill="none"
                stroke={r.tone === 'pick' ? '#C8A679' : r.tone === 'hot' ? '#9E4F4C' : '#7E8C96'}
                strokeWidth={r.tone === 'pick' ? 6 : 4}
                strokeDasharray={r.tone === 'pick' ? '0' : '14 10'}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={r.tone === 'plain' ? 0.75 : 0.95}
              />
            ))}
            {onRoute &&
              (beat.routes ?? []).map((r, i) =>
                r.id ? <path key={`hit${i}`} d={pathD(r.pts)} fill="none" stroke="transparent" strokeWidth={34} strokeLinecap="round" style={{ cursor: 'pointer', pointerEvents: 'stroke' }} onClick={() => onRoute(r.id!)} data-route={r.id} /> : null,
              )}
            {(beat.marks ?? []).map((m, i) => (
              <ellipse key={`m${i}`} cx={m.pt.x} cy={m.pt.y - 22} rx={76} ry={30} fill="#9E4F4C" opacity={0.2} stroke="#C46A62" strokeWidth={2.5} strokeDasharray="8 6" />
            ))}
            {beat.oscar && beat.oscar.length > 1 && <path d={pathD(beat.oscar)} fill="none" stroke="#C8A679" strokeWidth={3} strokeDasharray="10 9" opacity={0.75} />}
          </motion.g>
        </svg>
        {/* 字和剪影用 HTML 疊，字級固定不小於 12 px */}
        <motion.div className="absolute inset-0" initial={false} animate={{ x: `${(shipX / VB.w) * 100}%` }} transition={{ duration: reduce ? 0 : 2.4, ease: 'easeInOut' }}>
          {(beat.places ?? []).map((k) => {
            const p = PLACE[k]
            return (
              <div key={k} className="pointer-events-none absolute -translate-x-1/2 translate-y-1.5" style={pct(p)}>
                <span className="whitespace-nowrap bg-[#070B0F]/82 px-1.5 py-[1px] font-serif-tc text-[12px] tracking-[0.1em] text-[#D8CDB8]">{p.label}</span>
              </div>
            )
          })}
          {(beat.routes ?? []).map((r, i) => {
            const end = r.pts[r.pts.length - 1]
            return (
              <div key={`r${i}`} className={`absolute -translate-x-1/2 translate-y-2.5 ${onRoute && r.id ? '' : 'pointer-events-none'}`} style={pct(end)}>
                <span
                  role={onRoute && r.id ? 'button' : undefined}
                  className={`block whitespace-nowrap px-1.5 py-[1px] font-serif-tc text-[12px] tracking-[0.08em] ${onRoute && r.id ? 'cursor-pointer ring-1 ring-[#C8A679]/50 hover:ring-[#C8A679]' : ''}`}
                  style={{ background: 'rgba(7,11,15,0.88)', color: r.tone === 'hot' ? '#E2A9A4' : r.tone === 'pick' ? '#E8D3A8' : '#C3CDD3' }}
                  onClick={onRoute && r.id ? () => onRoute(r.id!) : undefined}
                  data-route-label={r.id}
                >
                  {r.label}
                </span>
              </div>
            )
          })}
          {(beat.marks ?? []).map((m, i) =>
            m.label ? (
              <div key={`ml${i}`} className="pointer-events-none absolute -translate-x-1/2 -translate-y-[185%]" style={pct(m.pt)}>
                <span className="whitespace-nowrap bg-[#5B2724]/90 px-1.5 py-[1px] font-serif-tc text-[12px] tracking-[0.1em] text-[#F0E4CC]">{m.label}</span>
              </div>
            ) : null,
          )}
          {beat.zoneLabel && (
            <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={pct(beat.zoneLabel.pt)} data-testid="zone-guard-label">
              <span className="whitespace-nowrap bg-[#5B2724]/92 px-2 py-[2px] font-serif-tc text-[12px] tracking-[0.1em] text-[#F0E4CC] shadow-[0_2px_6px_rgba(0,0,0,0.6)]">
                {beat.zoneLabel.text}
              </span>
            </div>
          )}
          {(beat.guards ?? []).map((g, i) => (
            <Walker key={`gd${i}`} pts={[g.pt]} kind="stand" color={ROCHE_COLOR} label={g.label} reduce={reduce} scaleH={scaleH} />
          ))}
          {beat.haier && <Walker pts={beat.haier} kind="stand" color={HAIER_INK} label="海爾" reduce={reduce} scaleH={scaleH} />}
          {beat.oscar && !oscarOnPier && <Walker pts={beat.oscar} kind="walk" color={OSCAR_INK} label="奧斯卡" reduce={reduce} scaleH={scaleH} delay={0.6} labelSide={oscarSide} />}
        </motion.div>
        {/* 碼頭／水線上的人物不隨船身右移 */}
        {beat.oscar && oscarOnPier && <Walker pts={beat.oscar} kind="walk" color={OSCAR_INK} label="奧斯卡" reduce={reduce} scaleH={scaleH} delay={0.3} labelSide="right" />}
        {beat.vdb && <Walker pts={beat.vdb} kind="stand" color={VDB_INK} label="范德堡夫人" reduce={reduce} scaleH={scaleH} labelSide="right" />}
        {beat.ship === 'pier' || beat.ship === 'breakwater' ? (
          <div className="pointer-events-none absolute" style={{ ...pct({ x: 110, y: 806 }) }}>
            <span className="whitespace-nowrap font-serif-tc text-[12px] tracking-[0.16em] text-[#9AA6AE]">九號碼頭</span>
          </div>
        ) : null}
        {beat.ship === 'breakwater' && (
          <div className="pointer-events-none absolute -translate-x-full" style={{ ...pct({ x: 1600, y: 800 }) }}>
            <span className="whitespace-nowrap font-serif-tc text-[12px] tracking-[0.16em] text-[#9AA6AE]">防波堤</span>
          </div>
        )}
      </div>
      {!compact && beat.note && (
        <div className="pointer-events-none absolute bottom-1 left-2 max-w-[70%] bg-[#070B0F]/85 px-2 py-1 font-serif-tc text-[13px] tracking-[0.06em] text-[#E2D6BF]" style={{ borderLeft: '2px solid #9E4F4C' }}>
          {beat.note}
        </div>
      )}
    </div>
  )
}

/** 疊在左欄上的船剖面（換地方時出現幾秒；點一下或按 Enter 繼續） */
export function ShipMapOverlay() {
  const ui = useCh6UI()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ui.open) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault()
        ui.close()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [ui])
  return (
    <AnimatePresence>
      {ui.open && ui.beat && (
        <motion.div
          ref={box}
          key="ch6-map"
          className="absolute inset-0 z-30 flex cursor-pointer flex-col bg-[#070B0F]/95 px-3 pb-2 pt-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          onClick={(e) => {
            e.stopPropagation()
            ui.close()
          }}
          data-testid="ch6-map-overlay"
          role="dialog"
          aria-label="船剖面"
        >
          <div className="flex shrink-0 items-baseline gap-3 pb-1">
            <span className="font-mono text-[14px] tracking-[0.12em] text-[#C8A679]">{ui.beat.time}</span>
            <span className="font-serif-tc text-[15px] tracking-[0.14em] text-[#EDE4D2]">{ui.beat.title}</span>
            <span className="ml-auto font-serif-tc text-[12px] tracking-[0.12em] text-[#8E9BA3]">{ui.replay ? '回看・點一下收起' : '點一下或按 Enter 繼續'}</span>
          </div>
          <div className="relative min-h-0 flex-1">
            <ShipMapView beat={ui.beat} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ----------------------------------------------------------------- 名牌列
export const STRIP_ORDER: GuestId[] = ['K', 'D', 'P', 'V', 'R', 'W', 'S']
export const STRIP_NAME: Partial<Record<GuestId, string>> = { K: '克羅爾', D: '達斯克', P: '佩爾', V: '范德堡夫人', R: '羅許', W: '安德烈', S: '塞爾溫', O: '奧斯卡' }
export const STRIP_ROLE: Partial<Record<GuestId, string>> = { K: '保全主管', D: '上校的副官', P: '情報公司老闆', V: '承保人協會', R: '船東', W: '侍酒師', S: '上校', O: '羅許的示範品' }
export const STRIP_PORTRAIT: Partial<Record<GuestId, Ch6PortraitId>> = { K: 'kroll', D: 'dask', P: 'pell', V: 'vanderbilt', R: 'roche', W: 'andre', S: 'selwyn' }
/** 點名牌看奧斯卡在場一說的那句話 */
export const STRIP_LINE: Partial<Record<GuestId, string>> = { K: 'CH6_008_K', D: 'CH6_008_D', P: 'CH6_008_P', V: 'CH6_008_V', R: 'CH6_008_R', W: 'CH6_008_W', S: 'CH6_008', O: 'CH6_008_O' }

export function StripFace({ g, size = 34 }: { g: GuestId; size?: number }) {
  const id = STRIP_PORTRAIT[g]
  return (
    <div className="relative shrink-0 overflow-hidden bg-[#121A20]" style={{ width: size, height: size }}>
      {id ? (
        <Ch6Portrait id={id} className="absolute inset-0 h-full w-full" />
      ) : (
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
          <rect width="100" height="100" fill="#161C21" />
          <circle cx="50" cy="40" r="17" fill="#0A0E12" />
          <path d="M16 100 q4 -38 34 -40 q30 2 34 40 Z" fill="#0A0E12" />
        </svg>
      )}
    </div>
  )
}

export interface StripBadge {
  text: string
  tone?: 'brass' | 'wine' | 'dim' | 'green'
}
/** 「今晚桌上的人」：場一到場三掛在主畫面頂部。onPick 給了就可以點（場三猜她先翻誰也是點這裡）。 */
export function GuestStrip({
  badge,
  onPick,
  pickable,
  testid = 'ch6-guest-strip',
}: {
  badge?: (g: GuestId) => StripBadge | null
  onPick?: (g: GuestId) => void
  pickable?: (g: GuestId) => boolean
  testid?: string
}) {
  const [card, setCard] = useState<GuestId | null>(null)
  const eng = useEngine()
  const heardLine = (g: GuestId) => {
    const id = STRIP_LINE[g]
    return id && eng.transcript.some((l) => l.id === id) ? eng.script[id]?.zh : undefined
  }
  return (
    <div className="relative shrink-0" data-testid={testid}>
      <div className="flex items-stretch gap-1.5 bg-[#0B1116]/90 px-2 py-1.5">
        <div className="flex shrink-0 flex-col justify-center pr-0.5 font-serif-tc text-[12px] leading-tight tracking-[0.1em] text-[#8E9BA3]">
          <span>今晚</span>
          <span>桌上的人</span>
        </div>
        {STRIP_ORDER.map((g) => {
          const b = badge?.(g) ?? null
          const can = !pickable || pickable(g)
          return (
            <button
              key={g}
              className={`group relative flex min-w-0 flex-1 basis-0 items-center gap-1.5 px-1 py-0.5 text-left transition-colors ${can ? 'hover:bg-[#1A242C]' : 'opacity-60'}`}
              style={{ borderBottom: `2px solid ${card === g ? '#C8A679' : 'transparent'}` }}
              onClick={(e) => {
                e.stopPropagation()
                if (onPick && can) onPick(g)
                else setCard((c) => (c === g ? null : g))
              }}
              data-guest={g}
              data-badge={b?.text ?? ''}
            >
              <StripFace g={g} size={30} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-serif-tc text-[13px] text-[#EDE4D2]">{STRIP_NAME[g]}</span>
                {b ? (
                  <span
                    className="self-start whitespace-nowrap px-1 font-serif-tc text-[12px] leading-[16px]"
                    style={{
                      background: b.tone === 'wine' ? '#5B2724' : b.tone === 'green' ? '#2B3F36' : b.tone === 'dim' ? '#20282E' : '#3A3120',
                      color: b.tone === 'dim' ? '#AEB8BF' : '#F0E4CC',
                    }}
                  >
                    {b.text}
                  </span>
                ) : (
                  <span className="truncate font-serif-tc text-[12px] text-[#8E9BA3]">{STRIP_ROLE[g]}</span>
                )}
              </span>
            </button>
          )
        })}
      </div>
      <AnimatePresence>
        {card && (
          <motion.div
            className="absolute left-2 right-2 top-full z-20 mt-1 flex gap-3 bg-[#10171D]/97 px-3 py-2 shadow-[0_10px_24px_rgba(0,0,0,0.55)]"
            style={{ borderLeft: '2px solid #C8A679' }}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              e.stopPropagation()
              setCard(null)
            }}
            data-testid="ch6-guest-card"
          >
            <StripFace g={card} size={54} />
            <div className="min-w-0 flex-1">
              <div className="font-serif-tc text-[14px] tracking-[0.1em] text-[#EDE4D2]">
                {STRIP_NAME[card]}　<span className="text-[12px] text-[#8E9BA3]">{STRIP_ROLE[card]}</span>
              </div>
              {heardLine(card) && <div className="mt-1 font-serif-tc text-[13px] leading-relaxed text-[#CFC4AE]">「{heardLine(card)}」</div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** 黃銅滑桿（取代原生滑桿）：拖、點軌道、方向鍵、Home／End 都可以。 */
export function BrassSlider({
  value,
  min,
  max,
  step,
  onChange,
  label,
  testid,
  disabled = false,
  className = '',
}: {
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  label: string
  testid?: string
  disabled?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const cur = useRef(value)
  cur.current = value
  const snap = (v: number) => Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min))
  const fromX = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return value
    return snap(min + ((clientX - r.left) / r.width) * (max - min))
  }
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      data-testid={testid}
      className={`relative h-6 cursor-pointer touch-none select-none outline-none focus-visible:ring-1 focus-visible:ring-[#C8A679] ${disabled ? 'pointer-events-none opacity-50' : ''} ${className}`}
      onPointerDown={(e) => {
        if (disabled) return
        ;(e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId)
        onChange(fromX(e.clientX))
      }}
      onPointerMove={(e) => {
        if (e.buttons & 1) onChange(fromX(e.clientX))
      }}
      onKeyDown={(e) => {
        const big = (max - min) / 10
        const k = e.key
        const value = cur.current
        let v: number | null = null
        if (k === 'ArrowRight' || k === 'ArrowUp') v = value + step
        else if (k === 'ArrowLeft' || k === 'ArrowDown') v = value - step
        else if (k === 'PageUp') v = value + big
        else if (k === 'PageDown') v = value - big
        else if (k === 'Home') v = min
        else if (k === 'End') v = max
        if (v === null) return
        e.preventDefault()
        e.stopPropagation()
        cur.current = snap(v)
        onChange(cur.current)
      }}
    >
      <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[#2A333B]" />
      <div className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 bg-gradient-to-r from-[#7C6440] to-[#C8A679]" style={{ width: `${pct}%` }} />
      <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#E8D3A8] bg-[radial-gradient(circle_at_35%_35%,#F1DDB2,#B08B57_60%,#6E5733)] shadow-[0_2px_5px_rgba(0,0,0,0.6)]" style={{ left: `${pct}%` }} />
    </div>
  )
}
