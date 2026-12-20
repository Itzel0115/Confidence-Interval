// CH4 場一登船（21:05，022 到 025）：左欄「船剖面」分頁。用船內線的 ShipCutaway（cover 用法），這裡不改它：
// 009A 時整艘船蓋著船殼（A114）；022 起奧斯卡從登船口沿大樓梯往上走，走到哪一格揭開哪一格（A113），
// 指到的手下在揭開的格子裡出現、亮一下、掛上標籤；022B 時羅許的人是四個灰色標記。
// 人站在哪裡、走哪幾格照 briefFlow 的 BOARD_*；剖面上的位置全部用 shipGeo 的算法（cellPoint、standOf、fitCrop），跟船內那一幕對得上。
import { AnimatePresence, motion } from 'framer-motion'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { NODES, PURSUERS, PURSUER_ZH } from './core'
import type { Beliefs, Pursuer } from './core'
import { BOARD_ROCHE, BOARD_ROCHE_LABEL, BOARD_STAND } from './briefFlow'
import { CROP_ASPECT, COVER_COLS, GUARD_H, P_COLOR, ROCHE_COLOR, ShipCutaway, guardSize } from './ShipCutaway'
import { DECK_BAND, DECK_SHORT, DECK_X, cellPoint, deckLabelPos, fitCrop, standOf } from './shipGeo'
import type { Deck } from './shipGeo'

export interface BoardView {
  /** 奧斯卡在哪一格 */
  oscar: string
  walking: boolean
  /** 揭開的格子（ShipCutaway cover 的 `${層}:${0–5}`） */
  revealed: string[]
  /** 已經指過的手下（照出現的順序） */
  shown: Pursuer[]
  /** 022B 之後：羅許的人 */
  roche: boolean
  flash: { ids: Pursuer[]; key: number } | null
}

/** 剖面上一個 x 在這一層的第幾格（cover 每層橫切 COVER_COLS 格） */
export function coverCol(deck: Deck, x: number) {
  const [x0, x1] = DECK_X[deck]
  return Math.max(0, Math.min(COVER_COLS - 1, Math.floor(((x - x0) / (x1 - x0)) * COVER_COLS)))
}
/** 手下們的機率雲：每個人都是確定的位置（還沒揭開的格子蓋著船殼，看不到） */
export const BOARD_BELIEFS: Beliefs = Object.fromEntries(PURSUERS.map((p) => [p, NODES.map((n) => BOARD_STAND[p][n] ?? 0)])) as Beliefs
export const BOARD_STANDS = standOf(BOARD_BELIEFS)
/** 奧斯卡走到 cell（指著 who）時要揭開的格子：同一層裡從他到被指的人（或羅許的人）之間的每一格 */
export function revealAt(cell: string, who?: Pursuer): string[] {
  const at = cellPoint(cell)
  const xs = [at.x]
  if (who) {
    const st = BOARD_STANDS.find((s) => s.p === who)!
    if (st.deck === at.deck) xs.push(st.x)
  }
  for (const r of BOARD_ROCHE) {
    const q = cellPoint(r.cell)
    if (q.deck === at.deck && r.cell === cell) xs.push(q.x + r.dx)
  }
  const cols = xs.map((x) => coverCol(at.deck, x))
  const out: string[] = []
  for (let c = Math.min(...cols); c <= Math.max(...cols); c++) out.push(`${at.deck}:${c}`)
  return out
}
/** 羅許的人在剖面上的點 */
export const rochePoints = () => BOARD_ROCHE.map((r) => ({ ...r, x: cellPoint(r.cell).x + r.dx, deck: cellPoint(r.cell).deck }))

/** 大樓梯在剖面上的 x（乘客區中段）：標籤放在離它遠的那一邊 */
const STAIR_X = cellPoint('5PM').x

/** 登船階段顯示的樓層標示（7F～4F） */
const BOARD_DECKS: Deck[] = [7, 6, 5, 4]

/** 底部五格情資圖例條 */
const INTEL_ITEMS: { key: Pursuer | 'roche'; title: string; sub: string; color: string; diamond?: boolean }[] = [
  { key: 'flat', title: PURSUER_ZH.flat, sub: '4F 登船口旁', color: P_COLOR.flat },
  { key: 'scarf', title: PURSUER_ZH.scarf, sub: '5F 賭場門口', color: P_COLOR.scarf },
  { key: 'glove', title: PURSUER_ZH.glove, sub: '6F 套房走廊', color: P_COLOR.glove },
  { key: 'ring', title: PURSUER_ZH.ring, sub: '7F 圖書室口', color: P_COLOR.ring },
  { key: 'roche', title: BOARD_ROCHE_LABEL, sub: '4 處定點站崗', color: ROCHE_COLOR, diamond: true },
]

export function BoardingCutaway({ v }: { v: BoardView }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const f = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    const ro = new ResizeObserver(f)
    ro.observe(el)
    f()
    return () => ro.disconnect()
  }, [])
  const cw = box.w
  const sh = cw && box.h ? Math.max(0, Math.round(Math.min(cw / CROP_ASPECT, box.h))) : 0
  const fit = useMemo(() => (cw && sh > 0 ? fitCrop(cw, sh) : null), [cw, sh])
  const roche = useMemo(rochePoints, [])
  const shown = new Set(v.shown)

  return (
    <div
      className="absolute inset-0 flex flex-col gap-2 border border-[#B59E78]/20 bg-[#0C141B] p-2.5"
      data-testid="ch4-board"
      data-oscar={v.oscar}
      data-shown={v.shown.join(',')}
      data-roche={v.roche ? 1 : 0}
    >
      <div className="flex shrink-0 items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#DCD4C4]">子午線號・側剖面</span>
        <span className="font-serif-tc text-[12px] tracking-[0.08em] text-[#7F8D96]">21:05 登船情資</span>
      </div>
      <div ref={ref} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#0D1A24]">
        {fit && (
          <div className="relative w-full" style={{ height: sh }} data-testid="ch4-board-strip" data-scale={fit.s.toFixed(4)}>
            <ShipCutaway oscar={v.oscar} walking={v.walking} beliefs={BOARD_BELIEFS} flash={v.flash} cover={{ revealed: v.revealed }} style={{ height: sh }} />
            {/* 樓層標示：垂直置中 DECK_BAND、水平內縮貼齊船首鋼板內緣，絕不凸出船身 */}
            {BOARD_DECKS.map((d) => {
              const pos = deckLabelPos(d)
              const x = pos.x * fit.s + fit.ox
              const y = pos.y * fit.s + fit.oy
              return (
                <div
                  key={d}
                  className="pointer-events-none absolute whitespace-nowrap border-l-2 border-[#B59E78]/60 bg-[#090E13]/75 px-1.5 py-px font-serif-tc text-[12px] leading-[1.2] tracking-[0.06em] text-[#DCD4C4]/90"
                  style={{ left: x, top: y, transform: 'translateY(-50%)' }}
                  data-board-deck={d}
                >
                  <b className="mr-1 font-mono font-semibold text-[#B59E78]">{DECK_SHORT[d].code}</b>
                  {DECK_SHORT[d].name}
                </div>
              )
            })}
            {/* 羅許的保全：冷鐵灰菱形，登船口旁標一次 */}
            <AnimatePresence>
              {v.roche &&
                roche.map((r, i) => {
                  const x = r.x * fit.s + fit.ox
                  const y = (DECK_BAND[r.deck][1] - 5) * fit.s + fit.oy
                  return (
                    <motion.div
                      key={i}
                      className="pointer-events-none absolute"
                      style={{ left: x - 6, top: y - 13, width: 12, height: 12 }}
                      initial={{ opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.4, delay: i * 0.18 }}
                      data-board-roche={r.cell}
                    >
                      <div className="h-full w-full rotate-45" style={{ background: ROCHE_COLOR, boxShadow: '0 0 0 1.5px #090E13, 0 0 8px rgba(139,150,158,0.7)' }} />
                    </motion.div>
                  )
                })}
            </AnimatePresence>
            <AnimatePresence>
              {v.roche &&
                (() => {
                  const pair = roche.filter((r) => r.cell === roche[0].cell)
                  const x = Math.max(...pair.map((r) => r.x)) * fit.s + fit.ox
                  const y = (DECK_BAND[pair[0].deck][1] - 5) * fit.s + fit.oy
                  return (
                    <motion.div
                      className="pointer-events-none absolute whitespace-nowrap bg-[#090E13]/90 px-1.5 py-px font-serif-tc text-[12px] leading-[1.35] text-[#B9C2C8] 2xl:text-[14px]"
                      style={{ left: x + 10, top: y - 17, boxShadow: `inset 2px 0 0 ${ROCHE_COLOR}` }}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.4, delay: 0.5 }}
                      data-testid="ch4-board-roche-label"
                    >
                      {BOARD_ROCHE_LABEL}
                    </motion.div>
                  )
                })()}
            </AnimatePresence>
            {/* 手下的標籤：站在剪影旁邊、同一層裡，往大樓梯反方向放 */}
            <AnimatePresence>
              {BOARD_STANDS.filter((st) => shown.has(st.p)).map((st) => {
                const x = st.x * fit.s + fit.ox
                const half = (guardSize().w / 2) * fit.s + 3
                const mid = (DECK_BAND[st.deck][1] - 5 - GUARD_H * 0.62) * fit.s + fit.oy
                const left = st.x < STAIR_X
                return (
                  <motion.div
                    key={st.p}
                    className="pointer-events-none absolute whitespace-nowrap bg-[#090E13]/90 px-1.5 py-px font-serif-tc text-[12px] leading-[1.35] text-[#DCD4C4] 2xl:text-[14px]"
                    style={{ left: left ? x - half : x + half, top: mid - 9, translateX: left ? '-100%' : 0, boxShadow: `inset ${left ? -3 : 3}px 0 0 ${P_COLOR[st.p]}` }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, delay: 0.35 }}
                    data-board-tag={st.p}
                    data-side={left ? 'left' : 'right'}
                  >
                    {PURSUER_ZH[st.p]}
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
      {/* 底部 52px 登船情資圖例條（5 格橫排） */}
      <div className="grid min-h-[52px] shrink-0 grid-cols-5 gap-2" data-testid="ch4-board-intel">
        {INTEL_ITEMS.map((item) => {
          const lit = item.key === 'roche' ? v.roche : shown.has(item.key)
          return (
            <div
              key={item.key}
              className="flex items-center gap-2 border px-2 py-1.5 transition-all duration-300"
              style={{
                opacity: lit ? 1 : 0.34,
                background: lit ? '#15202A' : '#101820',
                borderColor: lit ? 'rgba(181,158,120,0.40)' : 'rgba(181,158,120,0.14)',
              }}
              data-intel={item.key}
              data-lit={lit ? 1 : 0}
            >
              <span
                className={item.diamond ? 'h-2 w-2 shrink-0 rotate-45' : 'h-2.5 w-2.5 shrink-0 rounded-full'}
                style={{ background: item.color }}
              />
              <div className="min-w-0 leading-tight">
                <div className="truncate font-serif-tc text-[12px] font-medium text-[#DCD4C4]">{item.title}</div>
                <div className="truncate font-serif-tc text-[12px] text-[#7F8D96]">{item.sub}</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
