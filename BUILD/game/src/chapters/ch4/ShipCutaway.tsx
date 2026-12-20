// CH4 船剖面小圖：A113 全船剖面當底，A114 當船殼邊（或整艘蓋著、逐格揭開）。
// 奧斯卡是走路的小人影（A08 走路的四格），走到哪一層哪一層亮；上校的四個手下是四色剪影（A28 站姿的輪廓），
// 站在機率雲裡機率最大的那一層，越不確定越淡；被台詞提到時閃一下；看攝影機時那一層亮出小鏡頭、跳出小截圖；
// 斷訊時蓋一層雜訊、人影變問號；滑過格子圖那一層跟著亮，滑過選項畫出那條路的虛線；寫 R 時收成只剩奧斯卡那一層的一條。
// 位置全部來自 core 的格子圖和機率雲（shipGeo.ts），這裡不另外算。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ASSET, MediaImage } from '../../components/Media'
import type { Beliefs, Pursuer } from './core'
import { CAM_VIEW, CROP, CUT_H, CUT_SRC, CUT_W, DECKS, DECK_BAND, DECK_X, DECK_ZH, HULL_RIM_SRC, HULL_SRC, cellPoint, fitCrop, fitDeck, standOf, standOpacity } from './shipGeo'
import type { Deck } from './shipGeo'

/** 四個手下的顏色：低飽和復古油畫色，融入冷暗船艙 */
export const P_COLOR: Record<Pursuer, string> = { ring: '#A6845E', flat: '#658199', scarf: '#8E6E7F', glove: '#6A8270' }
export const ROCHE_COLOR = '#8B969E'
export const OSCAR_INK = '#F2ECE0'
/** 走一格的時間（秒） */
export const STEP_S = 0.62
/** 「整艘蓋著船殼、逐格揭開」：每層橫切幾格 */
export const COVER_COLS = 6
export const coverCellRect = (deck: Deck, col: number) => {
  const [x0, x1] = DECK_X[deck]
  const w = (x1 - x0) / COVER_COLS
  const [y0, y1] = DECK_BAND[deck]
  return { x: x0 + col * w, y: y0, w, h: y1 - y0 }
}

export interface CutawayProps {
  /** 奧斯卡現在的格子（core 的 NODES） */
  oscar: string
  /** 正在沿路走（人影換腳） */
  walking?: boolean
  beliefs?: Beliefs | null
  /** 台詞提到誰：key 換了就閃一次 */
  flash?: { ids: Pursuer[]; key: number } | null
  /** 滑過格子圖的那一層 */
  hoverDeck?: number | null
  /** 滑過選項：那條路（已經是 walkPath 走出來的格子） */
  route?: string[] | null
  /** 預覽路線顏色（安全冷霧銅綠／中等舊黃銅／高危封蠟紅） */
  routeColor?: string
  /** 是否在船艙內疊加低飽和追兵機率光霧 */
  heatCloud?: boolean
  /** 看攝影機：哪一支；shot 為真時跳出小截圖 */
  cam?: { cam: string; key: number; shot: boolean } | null
  /** 斷訊：蓋雜訊、人影變問號 */
  drop?: boolean
  /** 寫 R 時：收成只剩奧斯卡那一層 */
  collapsed?: boolean
  /** 整艘蓋著船殼，只揭開這些格（`${層}:${0–5}`）。不給就只用船殼當邊 */
  cover?: { revealed: string[] } | null
  className?: string
  style?: CSSProperties
}

/** 量盒子的大小 */
function useBox() {
  const ref = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setBox({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  return [ref, box] as const
}

/** A08 艾達走路四格當奧斯卡的人影（只取輪廓，上色）；A28 站姿當手下的剪影 */
const WALK = { src: ASSET.veraSprite, sheetW: 1024, sheetH: 256, frameW: 256, y0: 12, y1: 244 }
const STAND = { src: ASSET.npc('milo'), sheetW: 1024, sheetH: 1536, x0: 332, x1: 697, y0: 29, y1: 1507 }
export const OSCAR_H = 52
export const GUARD_H = 50
function maskStyle(src: string, sizeW: number, sizeH: number, posX: number, posY: number) {
  const m = `url(./${src})`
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
export const walkerSize = (h = OSCAR_H) => {
  const k = h / (WALK.y1 - WALK.y0)
  return { w: WALK.frameW * k, h, k }
}
export const guardSize = (h = GUARD_H) => {
  const k = h / (STAND.y1 - STAND.y0)
  return { w: (STAND.x1 - STAND.x0) * k, h, k }
}

/** 斷訊雜訊：低解析度的灰點，約每 80 ms 換一次；減少動態時只畫一張 */
function Noise({ still }: { still: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const g = c.getContext('2d')
    if (!g) return
    const img = g.createImageData(c.width, c.height)
    const draw = () => {
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 40 + Math.random() * 150
        img.data[i] = v
        img.data[i + 1] = v * 1.02
        img.data[i + 2] = v * 1.06
        img.data[i + 3] = 150 + Math.random() * 90
      }
      g.putImageData(img, 0, 0)
    }
    draw()
    if (still) return
    let last = 0
    let raf = 0
    const tick = (t: number) => {
      if (t - last > 80) {
        last = t
        draw()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [still])
  return <canvas ref={ref} width={220} height={72} className="absolute inset-0 h-full w-full" style={{ imageRendering: 'auto', opacity: 0.62, mixBlendMode: 'screen' }} data-testid="cut-noise" />
}

export function ShipCutaway(p: CutawayProps) {
  const reduce = useReducedMotion() ?? false
  const [ref, box] = useBox()
  const uid = useId().replace(/:/g, '')
  const at = cellPoint(p.oscar)
  const deck = at.deck
  const fit = useMemo(() => (box.w && box.h ? (p.collapsed ? fitDeck(box.w, box.h, deck, at.x) : fitCrop(box.w, box.h)) : null), [box.w, box.h, p.collapsed, deck, at.x])

  // 人影換腳、朝向
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (!p.walking || reduce) {
      setFrame(0)
      return
    }
    const id = window.setInterval(() => setFrame((f) => (f + 1) % 4), 150)
    return () => window.clearInterval(id)
  }, [p.walking, reduce])
  const lastX = useRef(at.x)
  const [faceLeft, setFaceLeft] = useState(false)
  useEffect(() => {
    if (at.x !== lastX.current) setFaceLeft(at.x < lastX.current)
    lastX.current = at.x
  }, [at.x])

  const stands = useMemo(() => (p.beliefs ? standOf(p.beliefs) : []), [p.beliefs])
  const camV = p.cam ? CAM_VIEW[p.cam.cam] : null
  const ws = walkerSize()
  const gs = guardSize()
  const dur = reduce ? 0 : STEP_S

  const routePts = p.route && p.route.length > 1 ? p.route.map((c) => cellPoint(c)).map((q) => `${q.x},${q.y - 18}`).join(' ') : null

  return (
    <div ref={ref} className={`relative overflow-hidden bg-[#152331] ${p.className ?? ''}`} style={p.style} data-testid="ship-cutaway" data-collapsed={p.collapsed ? 1 : 0} data-deck={deck} data-drop={p.drop ? 1 : 0}>
      {fit && (
        <motion.div
          className="absolute left-0 top-0"
          style={{ width: CUT_W, height: CUT_H, originX: 0, originY: 0 }}
          initial={false}
          animate={{ x: fit.ox, y: fit.oy, scale: fit.s }}
          transition={{ duration: p.collapsed ? dur : 0, ease: 'linear' }}
          data-testid="cut-plane"
          data-scale={fit.s.toFixed(4)}
        >
          <MediaImage path={CUT_SRC} alt="子午線號全船剖面" className="absolute left-0 top-0 h-full w-full" fallback={<div className="absolute inset-0 bg-[#1B2A36]" />} />

          {/* 每一層：奧斯卡在的那一層亮（暖光照著他），其他層壓暗；滑過格子圖的那一層描一圈 */}
          {DECKS.map((d) => {
            const [x0, x1] = DECK_X[d]
            const [y0, y1] = DECK_BAND[d]
            const on = d === deck
            const hov = p.hoverDeck === d
            return (
              <div key={d} className="absolute" style={{ left: x0, top: y0 + 2, width: x1 - x0, height: y1 - y0 - 4 }} data-cut-deck={d} data-on={on ? 1 : 0} data-hover={hov ? 1 : 0}>
                <div className="absolute inset-0" style={{ background: 'rgba(4,8,12,0.55)', opacity: on || hov ? 0 : 1, transition: 'opacity 450ms' }} />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `radial-gradient(ellipse 34% 120% at ${((at.x - x0) / (x1 - x0)) * 100}% 85%, rgba(255,206,140,0.42), rgba(255,190,120,0.14) 55%, rgba(255,190,120,0.07))`,
                    mixBlendMode: 'screen',
                    opacity: on && !p.drop ? 1 : 0,
                    transition: 'opacity 450ms',
                  }}
                />
                <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 0 3px rgba(233,217,180,0.75)', background: 'rgba(233,217,180,0.10)', opacity: hov ? 1 : 0, transition: 'opacity 200ms' }} />
              </div>
            )
          })}

          {/* 攝影機：那一層天花板上一個小鏡頭，往下打一片光 */}
          <AnimatePresence>
            {camV && (
              <motion.svg key={`cam${p.cam!.key}`} className="pointer-events-none absolute left-0 top-0" width={CUT_W} height={CUT_H} viewBox={`0 0 ${CUT_W} ${CUT_H}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} data-testid="cut-cam" data-cam={p.cam!.cam}>
                <defs>
                  <linearGradient id={`cone${uid}`} x1="1" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#E9D9B4" stopOpacity="0.42" />
                    <stop offset="1" stopColor="#E9D9B4" stopOpacity="0.03" />
                  </linearGradient>
                </defs>
                {(() => {
                  const [y0, y1] = DECK_BAND[camV.deck]
                  const cx = 1252
                  const cy = y0 + 9
                  return (
                    <g>
                      <polygon points={`${cx - 10},${cy + 4} ${470},${y1 - 4} ${1215},${y1 - 4}`} fill={`url(#cone${uid})`} />
                      <rect x={cx - 15} y={cy - 6} width="24" height="13" rx="2" fill="#0D141A" stroke="#E9D9B4" strokeWidth="2.2" />
                      <circle cx={cx - 15} cy={cy + 0.5} r="4.6" fill="#E9D9B4" />
                      <motion.circle cx={cx + 4} cy={cy - 1} r="2.4" fill="#E7A39B" animate={reduce ? undefined : { opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 0.9 }} />
                    </g>
                  )
                })()}
              </motion.svg>
            )}
          </AnimatePresence>

          {/* 滑過選項：那條路的虛線 */}
          {routePts && (
            <svg className="pointer-events-none absolute left-0 top-0" width={CUT_W} height={CUT_H} viewBox={`0 0 ${CUT_W} ${CUT_H}`} data-testid="cut-route">
              <polyline points={routePts} fill="none" stroke="#090E13" strokeOpacity="0.78" strokeWidth="6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
              <motion.polyline
                points={routePts}
                fill="none"
                stroke={p.routeColor ?? '#C4AB82'}
                strokeWidth="3"
                strokeDasharray="8 6"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                initial={{ strokeDashoffset: 0 }}
                animate={reduce ? undefined : { strokeDashoffset: -28 }}
                transition={{ repeat: Infinity, duration: 1.0, ease: 'linear' }}
              />
              {(() => {
                const q = cellPoint(p.route![p.route!.length - 1])
                return <circle cx={q.x} cy={q.y - 18} r="7" fill={p.routeColor ?? '#C4AB82'} stroke="#090E13" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              })()}
            </svg>
          )}

          {/* 低飽和模糊機率光霧：直接疊在對應艙室 */}
          {p.heatCloud &&
            !p.collapsed &&
            stands.map((st) => {
              const [y0, y1] = DECK_BAND[st.deck]
              const cy = (y0 + y1) / 2
              const op = Math.min(0.46, 0.14 + st.conf * 0.34)
              return (
                <motion.div
                  key={`fog-${st.p}`}
                  className="pointer-events-none absolute rounded-full"
                  style={{
                    left: 0,
                    top: 0,
                    width: 170,
                    height: 44,
                    background: P_COLOR[st.p],
                    filter: 'blur(18px)',
                  }}
                  initial={false}
                  animate={{ x: st.x - 85, y: cy - 22, opacity: op }}
                  transition={{ duration: reduce ? 0 : 0.65, ease: 'easeInOut' }}
                  data-heat-fog={st.p}
                />
              )
            })}

          {/* 上校的四個手下 */}
          {stands.map((st) => {
            const fl = !!p.flash?.ids.includes(st.p)
            const y = DECK_BAND[st.deck][1] - 5
            return (
              <motion.div
                key={st.p}
                className="absolute"
                style={{ width: gs.w, height: gs.h, left: 0, top: 0 }}
                initial={false}
                animate={{ x: st.x - gs.w / 2, y: y - gs.h, opacity: standOpacity(st.conf) }}
                transition={{ duration: reduce ? 0 : 0.7, ease: 'easeInOut' }}
                data-guard-stand={st.p}
                data-deck={st.deck}
                data-conf={st.conf.toFixed(3)}
              >
                <div className="absolute" style={{ left: gs.w / 2 - 20, top: gs.h - 7, width: 40, height: 12, borderRadius: '50%', background: `radial-gradient(closest-side, ${P_COLOR[st.p]}, transparent)`, opacity: 0.85 }} />
                <motion.div
                  key={fl ? `f${p.flash!.key}` : 'n'}
                  className="absolute inset-0"
                  style={{ filter: `drop-shadow(0 0 4px ${P_COLOR[st.p]})` }}
                  initial={fl && !reduce ? { scale: 1.5, filter: `drop-shadow(0 0 10px ${P_COLOR[st.p]}) brightness(1.9)` } : false}
                  animate={{ scale: 1, filter: `drop-shadow(0 0 4px ${P_COLOR[st.p]}) brightness(1)` }}
                  transition={{ duration: 1.1, ease: 'easeOut' }}
                >
                  <div className="absolute inset-0" style={{ background: P_COLOR[st.p], ...maskStyle(STAND.src, STAND.sheetW * gs.k, STAND.sheetH * gs.k, -STAND.x0 * gs.k, -STAND.y0 * gs.k) }} />
                </motion.div>
                {fl && !reduce && (
                  <motion.div
                    key={`r${p.flash!.key}`}
                    className="absolute rounded-full"
                    style={{ left: gs.w / 2 - 22, top: gs.h / 2 - 22, width: 44, height: 44, border: `3px solid ${P_COLOR[st.p]}` }}
                    initial={{ scale: 0.4, opacity: 0.95 }}
                    animate={{ scale: 2.1, opacity: 0 }}
                    transition={{ duration: 1.0, ease: 'easeOut', repeat: 1 }}
                    data-testid="cut-flash"
                  />
                )}
              </motion.div>
            )
          })}

          {/* 奧斯卡：斷訊時換成問號 */}
          <motion.div
            className="absolute"
            style={{ width: ws.w, height: ws.h, left: 0, top: 0 }}
            initial={false}
            animate={{ x: at.x - ws.w / 2, y: at.y - ws.h }}
            transition={{ duration: dur, ease: 'linear' }}
            data-testid="cut-oscar"
            data-cell={p.oscar}
            data-walking={p.walking ? 1 : 0}
          >
            {p.drop ? (
              <motion.div
                className="absolute inset-0 flex items-end justify-center font-serif-tc font-bold leading-none"
                style={{ fontSize: ws.h * 0.92, color: OSCAR_INK, textShadow: '0 0 8px rgba(242,236,224,0.8)' }}
                animate={reduce ? undefined : { opacity: [1, 0.35, 0.9, 0.5, 1] }}
                transition={{ repeat: Infinity, duration: 1.6 }}
                data-testid="cut-oscar-q"
              >
                ？
              </motion.div>
            ) : (
              <div className="absolute inset-0" style={{ filter: 'drop-shadow(0 0 4px rgba(255,226,170,0.95)) drop-shadow(0 0 1px #000)', transform: faceLeft ? 'scaleX(-1)' : undefined }}>
                <div className="absolute inset-0" style={{ background: OSCAR_INK, ...maskStyle(WALK.src, WALK.sheetW * ws.k, WALK.sheetH * ws.k, -frame * WALK.frameW * ws.k, -WALK.y0 * ws.k) }} />
              </div>
            )}
          </motion.div>

          {/* 船殼：只留邊（A114r，A114 往內 14 px 的一圈，ship_hull_rim.py 先算好），或整艘蓋著 A114、逐格揭開 */}
          <svg className="pointer-events-none absolute left-0 top-0" width={CUT_W} height={CUT_H} viewBox={`0 0 ${CUT_W} ${CUT_H}`} data-testid="cut-hull" data-mode={p.cover ? 'cover' : 'rim'}>
            <defs>
              {p.cover && (
                <mask id={`cov${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width={CUT_W} height={CUT_H}>
                  <rect width={CUT_W} height={CUT_H} fill="white" />
                  {p.cover.revealed.map((k) => {
                    const [d, c] = k.split(':').map(Number)
                    if (!(d in DECK_BAND)) return null
                    const r = coverCellRect(d as Deck, c)
                    return <motion.rect key={k} x={r.x} y={r.y} width={r.w} height={r.h} fill="black" initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
                  })}
                </mask>
              )}
            </defs>
            <image href={`./${p.cover ? HULL_SRC : HULL_RIM_SRC}`} x="0" y="0" width={CUT_W} height={CUT_H} mask={p.cover ? `url(#cov${uid})` : undefined} />
          </svg>
        </motion.div>
      )}

      {/* 斷訊雜訊（螢幕座標） */}
      <AnimatePresence>
        {p.drop && (
          <motion.div className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <Noise still={reduce} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 攝影機的小截圖（螢幕座標，跳在那一層上方） */}
      <AnimatePresence>
        {fit && camV && p.cam!.shot && !p.collapsed && (
          (() => {
            const tw = Math.max(112, Math.min(210, box.w * 0.19))
            const th = (tw * 9) / 16
            const left = Math.max(4, Math.min(box.w - tw - 4, 1210 * fit.s + fit.ox - tw))
            const top = Math.max(4, DECK_BAND[camV.deck][0] * fit.s + fit.oy - th - 8)
            return (
              <motion.div
                key={`shot${p.cam!.key}`}
                className="pointer-events-none absolute overflow-hidden"
                style={{ left, top, width: tw, height: th, boxShadow: '0 8px 22px rgba(0,0,0,0.65), 0 0 0 2px #E9D9B4' }}
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                data-testid="cut-shot"
                data-shot={camV.shot}
              >
                <MediaImage path={ASSET.illustration(camV.shot)} alt={camV.zh} className="absolute inset-0 h-full w-full object-cover" fallback={<div className="absolute inset-0 bg-[#101A16]" />} />
                <div className="absolute inset-0" style={{ background: 'linear-gradient(transparent 55%, rgba(8,12,16,0.85))', mixBlendMode: 'multiply' }} />
                <div className="absolute bottom-0.5 left-1.5 flex items-center gap-1 font-mono text-[12px] tracking-[0.1em] text-[#E9D9B4]">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#E7A39B]" />
                  {camV.zh}
                </div>
              </motion.div>
            )
          })()
        )}
      </AnimatePresence>

      {/* 收成一條時：左邊寫第幾層 */}
      {p.collapsed && (
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center bg-gradient-to-r from-[#0B1117] via-[#0B1117]/85 to-transparent pl-2 pr-6 font-serif-tc text-[12px] tracking-[0.14em] text-[#E9D9B4]" data-testid="cut-deck-label">
          {p.drop ? '斷訊中' : DECK_ZH[deck]}
        </div>
      )}
    </div>
  )
}

/** 取景的長寬比（給外面決定盒子大小） */
export const CROP_ASPECT = CROP.w / CROP.h
