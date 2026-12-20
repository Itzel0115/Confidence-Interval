// CH4 下半場一左欄：徹底移除 39 格示意圖，以《子午線號》戰術側剖面為唯一主舞台。
// 8F～2F 樓層牌嚴格貼齊船殼內緣（deckLabelPos），低飽和追兵機率光霧與機率小牌直接整合進船艙，
// 羅許的保全以冷鐵灰靜止菱形標註；懸停右側選項直接在船艙畫出風險著色路線並點亮沿途追兵脈衝框；
// 船身正下方為單條 56px 戰術資訊列。
import { AnimatePresence, motion } from 'framer-motion'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { NODES, PURSUERS, PURSUER_SEEN, PURSUER_ZH, routeRisk } from './core'
import type { Beliefs, Pursuer } from './core'
import { CROP_ASPECT, GUARD_H, OSCAR_H, P_COLOR, ROCHE_COLOR, ShipCutaway, guardSize, walkerSize } from './ShipCutaway'
import { DECKS, DECK_BAND, DECK_SHORT, DECK_X, cellPoint, deckLabelPos, fitCrop, standOf, walkPath } from './shipGeo'
import type { Deck } from './shipGeo'

export interface ShipOption {
  id: string
  label: string
  route: string[]
}
export interface ShipView {
  beliefs: Beliefs
  oscar: string
  options: ShipOption[]
  hover: string | null
  /** 合起來算已揭曉 */
  combined: boolean
  waiting: 'combine' | 'cam' | null
  camsSeen: string[]
  guardsNoticed: boolean
  title: string
  /** 小圖：奧斯卡正在沿路走 */
  walking?: boolean
  /** 小圖：斷訊中 */
  drop?: boolean
  /** 小圖：正在看（或剛看完）哪一支攝影機 */
  cam?: { cam: string; key: number; shot: boolean } | null
  /** 小圖：台詞提到誰 */
  flash?: { ids: Pursuer[]; key: number } | null
  /** 寫 R：小圖收成一條 */
  collapsed?: boolean
}

export { P_COLOR }
const GUARDS = ['7PA', '5PF', '4PM'] as const
const IDX = Object.fromEntries(NODES.map((n, i) => [n, i]))
const SHORT_ZH: Record<Pursuer, string> = { ring: '戴戒指', flat: '平頭', scarf: '戴圍巾', glove: '灰手套' }

export function passesBy(bs: Beliefs, route: string[]): Pursuer[] {
  return PURSUERS.filter((p) => route.reduce((a, c) => a + bs[p][IDX[c]], 0) > 0.04)
}

/** 戰術船剖面高度：一般狀態等比吃滿左欄主區；寫 R4 時收成精簡單層橫帶與下方斷訊波形共存 */
export function stripHeight(w: number, h: number, collapsed: boolean) {
  if (collapsed) return Math.max(64, Math.min(120, Math.round(h * 0.72)))
  return Math.max(0, Math.round(Math.min(w / CROP_ASPECT, h)))
}

/** 依路線風險決定冷暗諜戰配色：安全冷霧銅綠、中等舊黃銅、高危封蠟暗紅 */
function routeTone(byCount: number, risk?: number): string {
  if (risk !== undefined) {
    if (risk < 0.12) return '#88A49E'
    if (risk < 0.28) return '#C4AB82'
    return '#BF7A76'
  }
  if (byCount === 0) return '#88A49E'
  if (byCount === 1) return '#C4AB82'
  return '#BF7A76'
}

export function ShipEscapeMap({ v }: { v: ShipView }) {
  const hov = v.options.find((o) => o.id === v.hover) ?? null
  const risks = useMemo(
    () => (v.combined ? Object.fromEntries(v.options.map((o) => [o.id, routeRisk(v.beliefs, o.route)])) : null),
    [v.combined, v.beliefs, v.options],
  )
  const by = useMemo(() => (hov ? passesBy(v.beliefs, hov.route) : []), [hov, v.beliefs])
  const dangerSet = useMemo(() => new Set(by), [by])
  const hovRisk = hov && risks ? risks[hov.id]?.total : undefined
  const hovColor = hov ? routeTone(by.length, hovRisk) : '#C4AB82'
  const hovWalk = hov ? walkPath(v.oscar, hov.route, hov.route[hov.route.length - 1]) : null
  const stands = useMemo(() => standOf(v.beliefs), [v.beliefs])
  const oscPt = useMemo(() => cellPoint(v.oscar), [v.oscar])

  const vpRef = useRef<HTMLDivElement | null>(null)
  const [vp, setVp] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = vpRef.current
    if (!el) return
    const f = () => setVp({ w: el.clientWidth, h: el.clientHeight })
    const ro = new ResizeObserver(f)
    ro.observe(el)
    f()
    return () => ro.disconnect()
  }, [])
  const sh = vp.w && vp.h ? stripHeight(vp.w, vp.h, !!v.collapsed) : 0
  const fit = useMemo(() => (!v.collapsed && vp.w && sh > 0 ? fitCrop(vp.w, sh) : null), [v.collapsed, vp.w, sh])
  const narrow = vp.w > 0 && vp.w < 580

  // 同層貼身標籤配置：奧斯卡與四名手下的小牌皆留在自己所在樓層內，緊貼剪影左或右側，絕不跨層壓到上下樓人物
  const chipLayout = useMemo(() => {
    if (!fit || v.drop) return null
    const gHalfW = guardSize().w / 2
    const oHalfW = walkerSize().w / 2
    type Fig = {
      key: string
      deck: Deck
      cx: number
      cy: number
      half: number
      chipW: number
    }
    const figs: Fig[] = [
      {
        key: 'oscar',
        deck: oscPt.deck,
        cx: oscPt.x * fit.s + fit.ox,
        cy: (oscPt.y - OSCAR_H * 0.54) * fit.s + fit.oy,
        half: oHalfW * fit.s + 4,
        chipW: 48,
      },
      ...[...stands]
        .sort((a, b) => a.x - b.x)
        .map((st) => ({
          key: st.p,
          deck: st.deck,
          cx: st.x * fit.s + fit.ox,
          cy: (DECK_BAND[st.deck][1] - 5 - GUARD_H * 0.54) * fit.s + fit.oy,
          half: gHalfW * fit.s + 4,
          chipW: 82,
        })),
    ]
    const placed: { deck: Deck; x0: number; x1: number; y: number }[] = []
    const out: Record<string, { left: number; top: number; side: 'left' | 'right' }> = {}
    const overlapLen = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))

    for (const f of figs) {
      const sameDeckFigs = figs.filter((o) => o.deck === f.deck && o.key !== f.key)
      const sameDeckChips = placed.filter((b) => b.deck === f.deck)
      const minX = deckLabelPos(f.deck).x * fit.s + fit.ox + 76
      const maxX = DECK_X[f.deck][1] * fit.s + fit.oy * 0 + fit.ox - 6
      const cand = {
        right: { x0: f.cx + f.half, x1: f.cx + f.half + f.chipW },
        left: { x0: f.cx - f.half - f.chipW, x1: f.cx - f.half },
      }
      const scoreSide = (side: 'left' | 'right') => {
        const { x0, x1 } = cand[side]
        let s = 0
        if (x0 < minX) s += (minX - x0) * 14
        if (x1 > maxX) s += (x1 - maxX) * 14
        for (const o of sameDeckFigs) {
          const ov = overlapLen(x0, x1, o.cx - o.half - 3, o.cx + o.half + 3)
          if (ov > 0) s += 600 + ov * 20
        }
        for (const b of sameDeckChips) {
          const ov = overlapLen(x0, x1, b.x0 - 4, b.x1 + 4)
          if (ov > 0) s += 260 + ov * 10
        }
        // 微微偏好遠離同層最近鄰的一側
        if (sameDeckFigs.length > 0) {
          const nearest = sameDeckFigs.reduce((best, cur) => (Math.abs(cur.cx - f.cx) < Math.abs(best.cx - f.cx) ? cur : best))
          const towardNearest = (nearest.cx > f.cx && side === 'right') || (nearest.cx < f.cx && side === 'left')
          if (towardNearest) s += 15
        }
        return s
      }
      const side: 'left' | 'right' = scoreSide('right') <= scoreSide('left') ? 'right' : 'left'
      const box = cand[side]
      let top = f.cy
      const [dy0, dy1] = DECK_BAND[f.deck]
      const yMin = dy0 * fit.s + fit.oy + 11
      const yMax = dy1 * fit.s + fit.oy - 11
      const collidesChip = sameDeckChips.some((b) => overlapLen(box.x0, box.x1, b.x0 - 2, b.x1 + 2) > 0 && Math.abs(b.y - top) < 17)
      if (collidesChip) {
        const up = Math.max(yMin, top - 11)
        const dn = Math.min(yMax, top + 11)
        const upClear = !sameDeckChips.some((b) => overlapLen(box.x0, box.x1, b.x0 - 2, b.x1 + 2) > 0 && Math.abs(b.y - up) < 15)
        top = upClear ? up : dn
      }
      placed.push({ deck: f.deck, x0: box.x0, x1: box.x1, y: top })
      out[f.key] = { left: side === 'right' ? f.cx + f.half : f.cx - f.half, top, side }
    }
    return out
  }, [fit, oscPt, stands, v.drop])

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-2 border border-[#B59E78]/20 bg-[#0C141B] px-3 py-2.5"
      data-testid="ch4-ship-map"
    >
      <div className="flex shrink-0 items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#DCD4C4]">子午線號・戰術側剖面</span>
        <span className="truncate font-serif-tc text-[12px] text-[#7F8D96]">{v.title}</span>
      </div>

      {/* 唯一主舞台：《子午線號》側剖面 */}
      <div ref={vpRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#0D1A24]">
        {sh > 0 && (
          <div className="relative w-full" style={{ height: sh }} data-testid="ship-tactical-stage">
            <ShipCutaway
              oscar={v.oscar}
              walking={v.walking}
              beliefs={v.beliefs}
              flash={v.flash}
              route={hovWalk}
              routeColor={hovColor}
              heatCloud
              cam={v.cam}
              drop={v.drop}
              collapsed={v.collapsed}
              style={{ height: sh }}
            />

            {/* 8F～2F 內緣樓層牌、羅許保全靜止菱形、奧斯卡與追兵機率小牌（非收折狀態） */}
            {fit && !v.collapsed && (
              <>
                {DECKS.map((d) => {
                  const pos = deckLabelPos(d)
                  return (
                    <div
                      key={d}
                      className="pointer-events-none absolute z-[6] whitespace-nowrap border-l-2 border-[#B59E78]/60 bg-[#090E13]/75 px-1.5 py-px font-serif-tc text-[11px] leading-[1.2] tracking-[0.06em] text-[#DCD4C4]/90"
                      style={{ left: pos.x * fit.s + fit.ox, top: pos.y * fit.s + fit.oy, transform: 'translateY(-50%)' }}
                      data-deck-label={d}
                    >
                      <b className="mr-1 font-mono font-semibold text-[#B59E78]">{DECK_SHORT[d].code}</b>
                      {DECK_SHORT[d].name}
                    </div>
                  )
                })}

                {/* 羅許的保全：冷鐵灰靜止菱形 */}
                {GUARDS.map((g) => {
                  const pt = cellPoint(g)
                  const x = pt.x * fit.s + fit.ox
                  const y = (DECK_BAND[pt.deck][1] - 10) * fit.s + fit.oy
                  return (
                    <div
                      key={g}
                      className="pointer-events-none absolute z-[7] h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rotate-45"
                      style={{ left: x, top: y, background: ROCHE_COLOR, boxShadow: '0 0 0 1.5px #090E13' }}
                      data-guard={g}
                    />
                  )
                })}

                {/* 奧斯卡定位小牌（同層貼身） */}
                {!v.drop && chipLayout?.oscar && (
                  <div
                    className="pointer-events-none absolute z-[10] whitespace-nowrap border border-[#DCD4C4]/75 bg-[#090E13]/92 px-1.5 py-px font-serif-tc text-[11px] leading-[1.2] text-[#ECE5D8]"
                    style={{
                      left: chipLayout.oscar.left,
                      top: chipLayout.oscar.top,
                      transform: chipLayout.oscar.side === 'right' ? 'translateY(-50%)' : 'translate(-100%, -50%)',
                      boxShadow: `inset ${chipLayout.oscar.side === 'right' ? '2.5px' : '-2.5px'} 0 0 #DCD4C4, 0 2px 6px rgba(0,0,0,0.6)`,
                    }}
                    data-testid="ship-oscar"
                    data-side={chipLayout.oscar.side}
                  >
                    奧斯卡
                  </div>
                )}

                {/* 四名手下機率小牌（嚴格留在同層剪影旁，懸停路線會撞上時亮封蠟紅脈衝框） */}
                {!v.drop &&
                  chipLayout &&
                  stands.map((st) => {
                    const pos = chipLayout[st.p]
                    if (!pos) return null
                    const hit = dangerSet.has(st.p)
                    const baseTransform = pos.side === 'right' ? 'translateY(-50%)' : 'translate(-100%, -50%)'
                    return (
                      <div
                        key={st.p}
                        className="pointer-events-none absolute z-[10] whitespace-nowrap border bg-[#090E13]/92 px-1.5 py-px font-mono text-[11px] leading-[1.2] transition-all duration-200"
                        style={{
                          left: pos.left,
                          top: pos.top,
                          borderColor: hit ? '#BF7A76' : `${P_COLOR[st.p]}B8`,
                          color: hit ? '#F4EFE4' : '#DCD4C4',
                          transform: hit ? `${baseTransform} scale(1.06)` : baseTransform,
                          boxShadow: hit
                            ? `inset ${pos.side === 'right' ? '3px' : '-3px'} 0 0 #BF7A76, 0 0 12px rgba(158,79,76,0.78)`
                            : `inset ${pos.side === 'right' ? '3px' : '-3px'} 0 0 ${P_COLOR[st.p]}, 0 2px 6px rgba(0,0,0,0.65)`,
                        }}
                        data-prob-chip={st.p}
                        data-side={pos.side}
                        data-danger={hit ? 1 : 0}
                      >
                        <span className="font-serif-tc" style={{ color: hit ? '#F4EFE4' : P_COLOR[st.p] }}>
                          {SHORT_ZH[st.p]}
                        </span>{' '}
                        <span>{Math.round(st.conf * 100)}%</span>
                      </div>
                    )
                  })}
              </>
            )}
          </div>
        )}

        <AnimatePresence>
          {v.waiting && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute top-2 z-20 border border-[#B59E78]/45 bg-[#090E13]/92 px-3 py-1 font-serif-tc text-[12px] text-[#DCD4C4]"
              data-testid="ship-waiting"
            >
              {v.waiting === 'combine' ? '奧斯卡站著不動，米洛在算……' : '米洛切攝影機中……'}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 底部單條 56px 戰術資訊列（左：五色圖例；右：懸停路線情報與風險） */}
      {!v.collapsed && (
        <div
          className={`flex min-h-[56px] shrink-0 items-center justify-between gap-3 border border-[#B59E78]/20 bg-[#101922] px-3.5 py-1.5 ${narrow ? 'flex-col items-start' : 'flex-row'}`}
          data-testid="ship-tac-bar"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-serif-tc text-[11.5px] text-[#B9C0C4]" data-testid="ship-legend">
            <span className="tracking-[0.14em] text-[#B59E78]">上校的手下</span>
            {PURSUERS.map((p) => (
              <span key={p} className="inline-flex items-center gap-1.5" title={`${PURSUER_ZH[p]}（${PURSUER_SEEN[p]}）`} data-legend={p}>
                <i className="inline-block h-2 w-2 rounded-full" style={{ background: P_COLOR[p] }} />
                <span>{SHORT_ZH[p]}</span>
                {!narrow && <span className="sr-only">{PURSUER_SEEN[p]}</span>}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5 text-[#8B969E]" data-legend="roche">
              <i className="inline-block h-2 w-2 rotate-45" style={{ background: ROCHE_COLOR }} />
              羅許的保全（不動）
            </span>
          </div>

          <div className="text-right font-serif-tc text-[12px] leading-snug text-[#DCD4C4]" data-testid="ship-route-info">
            {hov ? (
              <span>
                {hov.label} ・ 會經過：
                <span style={{ color: by.length ? '#BF7A76' : '#88A49E' }}>
                  {by.length ? by.map((p) => PURSUER_ZH[p]).join('、') : '沒有人'}
                </span>
                {risks && (
                  <b className="ml-2 font-mono text-[13.5px]" style={{ color: hovColor }}>
                    3 分鐘內風險 {(risks[hov.id].total * 100).toFixed(1)}%
                  </b>
                )}
              </span>
            ) : risks ? (
              <span className="font-mono text-[11.5px] text-[#D4CEC2]">
                {v.options.map((o) => `${o.label} ${(risks[o.id].total * 100).toFixed(1)}%`).join(' ・ ')}
              </span>
            ) : (
              <span className="text-[#7F8D96]">游標移到右側選項，直接在船剖面上預覽路線與風險</span>
            )}
            {v.guardsNoticed && <div className="text-[11px] text-[#8B969E]">羅許的保全座標：21:58 與 22:06 完全重疊</div>}
          </div>
        </div>
      )}
    </div>
  )
}
