// CH4 下半場一左欄：子午線號 2–8 層側剖面（39 格）。
// 四位追兵以低飽和色塊的機率雲呈現；羅許保全為冷灰靜止菱形；懸停選項時點亮路線並列出「會經過」的追兵；
// 合成機率預設不給，按「合起來算」等 10 秒才揭曉。
import { AnimatePresence, motion } from 'framer-motion'
import { NODES, PURSUERS, PURSUER_ZH, laneOf, routeRisk } from './core'
import type { Beliefs, Pursuer } from './core'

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
}

const P_COLOR: Record<Pursuer, string> = { ring: '#B08A64', flat: '#6F8FA3', scarf: '#A07488', glove: '#8E9E6A' }
const GUARDS = ['7PA', '5PF', '4PM']
const DECKS = [8, 7, 6, 5, 4, 3, 2]
const DECK_ZH: Record<number, string> = { 8: '八層 廚房', 7: '七層 圖書室', 6: '六層 套房', 5: '五層 賭場', 4: '四層 舷梯', 3: '三層', 2: '二層 補給門' }
const CELL_W = 52
const CELL_H = 40
const X0 = 96
const Y0 = 22
function cellXY(n: string): [number, number] {
  const d = Number(n[0])
  const row = DECKS.indexOf(d)
  const lane = laneOf(n)
  const s = n.slice(-1)
  const col = lane === 'X' ? 7.4 : (lane === 'P' ? 0 : 3.4) + ('FMA'.indexOf(s) as number)
  return [X0 + col * CELL_W, Y0 + row * CELL_H]
}
const IDX = Object.fromEntries(NODES.map((n, i) => [n, i]))

export function passesBy(bs: Beliefs, route: string[]): Pursuer[] {
  return PURSUERS.filter((p) => route.reduce((a, c) => a + bs[p][IDX[c]], 0) > 0.04)
}

export function ShipEscapeMap({ v }: { v: ShipView }) {
  const hov = v.options.find((o) => o.id === v.hover) ?? null
  const routeSet = new Set(hov?.route ?? [])
  const risks = v.combined ? Object.fromEntries(v.options.map((o) => [o.id, routeRisk(v.beliefs, o.route)])) : null
  const by = hov ? passesBy(v.beliefs, hov.route) : []
  const W = X0 + 8.6 * CELL_W
  const H = Y0 + DECKS.length * CELL_H + 8
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5 bg-[#0F171E] px-3 py-2.5" data-testid="ch4-ship-map">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#E9D9B4]">子午線號・側剖面</span>
        <span className="truncate font-serif-tc text-[12px] text-[#D6CEBE]">{v.title}</span>
      </div>
      <div className="relative min-h-0 flex-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet">
          <text x={X0 + CELL_W * 1.0} y="14" textAnchor="middle" fontSize="10" fill="#8E9BA3">
            乘客區
          </text>
          <text x={X0 + CELL_W * 4.4} y="14" textAnchor="middle" fontSize="10" fill="#8E9BA3">
            船員巷子
          </text>
          <text x={X0 + CELL_W * 7.4 + CELL_W / 2 - 6} y="14" textAnchor="middle" fontSize="10" fill="#8E9BA3">
            外甲板
          </text>
          {DECKS.map((d, i) => (
            <text key={d} x={X0 - 8} y={Y0 + i * CELL_H + CELL_H / 2 + 4} textAnchor="end" fontSize="10.5" fill="#B9B2A4">
              {DECK_ZH[d]}
            </text>
          ))}
          {NODES.map((n) => {
            const [x, y] = cellXY(n)
            const on = routeSet.has(n)
            return <rect key={n} x={x + 2} y={y + 2} width={CELL_W - 4} height={CELL_H - 4} rx="3" fill={on ? '#3A3226' : '#16212A'} stroke={on ? '#C8A679' : '#24313B'} strokeWidth={on ? 1.6 : 1} data-cell={n} />
          })}
          {/* 機率雲：每格四色小團，透明度＝機率 */}
          {NODES.map((n) => {
            const [x, y] = cellXY(n)
            return PURSUERS.map((p, k) => {
              const pr = v.beliefs[p][IDX[n]] ?? 0
              if (pr < 0.01) return null
              const cx = x + 12 + (k % 2) * 26
              const cy = y + 12 + Math.floor(k / 2) * 16
              return <motion.circle key={`${n}${p}`} cx={cx} cy={cy} r={4 + Math.sqrt(pr) * 11} fill={P_COLOR[p]} initial={false} animate={{ opacity: Math.min(0.85, 0.15 + pr * 1.6) }} transition={{ duration: 0.6 }} />
            })
          })}
          {GUARDS.map((g) => {
            const [x, y] = cellXY(g)
            return <rect key={g} x={x + CELL_W - 15} y={y + CELL_H - 15} width="9" height="9" fill="#9AA6AE" transform={`rotate(45 ${x + CELL_W - 10.5} ${y + CELL_H - 10.5})`} opacity="0.85" data-guard={g} />
          })}
          {(() => {
            const [x, y] = cellXY(v.oscar)
            return (
              <g data-testid="ship-oscar">
                <motion.circle cx={x + CELL_W / 2} cy={y + CELL_H / 2} r="7" fill="#F2ECE0" initial={false} animate={{ cx: x + CELL_W / 2, cy: y + CELL_H / 2 }} transition={{ duration: 0.8 }} />
                <motion.circle cx={x + CELL_W / 2} cy={y + CELL_H / 2} r="7" fill="none" stroke="#F2ECE0" initial={{ r: 7, opacity: 0.7 }} animate={{ r: [7, 16], opacity: [0.7, 0] }} transition={{ repeat: Infinity, duration: 1.6 }} />
              </g>
            )
          })()}
        </svg>
        <AnimatePresence>
          {v.waiting && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-x-0 top-1 mx-auto w-fit bg-[#0D141A]/90 px-3 py-1 font-serif-tc text-[12px] text-[#E9D9B4]" data-testid="ship-waiting">
              {v.waiting === 'combine' ? '奧斯卡站著不動，米洛在算……' : '米洛切攝影機中……'}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
        {PURSUERS.map((p) => (
          <span key={p} className="flex items-center gap-1 text-[#D6CEBE]">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: P_COLOR[p] }} />
            {PURSUER_ZH[p]}
          </span>
        ))}
        <span className="flex items-center gap-1 text-[#9AA6AE]">
          <span className="inline-block h-2 w-2 rotate-45 bg-[#9AA6AE]" />
          羅許保全
        </span>
      </div>
      <div className="min-h-[34px] shrink-0 font-serif-tc text-[12px] leading-snug text-[#D6CEBE]" data-testid="ship-route-info">
        {hov ? (
          <span>
            {hov.label} ・ 會經過：{by.length ? by.map((p) => PURSUER_ZH[p]).join('、') : '沒有人'}
            {risks && <span className="ml-2 font-mono text-[#E9D9B4]">三分鐘內被發現 {(risks[hov.id].total * 100).toFixed(1)}%</span>}
          </span>
        ) : risks ? (
          <span className="font-mono">
            {v.options.map((o) => `${o.label} ${(risks[o.id].total * 100).toFixed(1)}%`).join(' ・ ')}
          </span>
        ) : (
          <span className="text-[#8E9BA3]">游標移到右邊的選項上，看路線會經過誰。</span>
        )}
        {v.guardsNoticed && <div className="text-[#9AA6AE]">羅許保全座標：21:58 與 22:06 完全重疊</div>}
      </div>
    </div>
  )
}
