// CH4 場六：開合橋決定面板上的「開橋紙帶」（製作人 2026-12-18 同意）。
// 一條固定在 22:30 的開橋線，晴天和雨天兩條行車時間的分布從線下滑過，超過線的那一截塗斜紋、標出趕不上的機率。
// 機率直接拿 R5 判題用的真值（sp4_truth.json harbor.r5 的 p_dry、p_rain），不另外算；曲線形狀照 R5 的參數畫。
// 沒切雨天模型的時候雨天那一條也畫，只是淡一點。紙帶不佔決定的時間：15 秒倒數照舊。
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useRef, useState } from 'react'
import { sp4 } from './data'

/** R5 的參數（tasks.ts taskR5 的 setup）：晴天中位數 3.0 分、對數標準差 0.10；雨天倍率 1.30、1.50；離開橋還剩 4.2 分 */
export const STRIP = { m_dry: 3.0, s_dry: 0.1, M_rain: 1.3, S_rain: 1.5, t_limit: 4.2, depart: '22:25:48' } as const
const X0 = 2.2
const X1 = 5.7
const dlnorm = (x: number, mu: number, sd: number) => Math.exp(-((Math.log(x) - mu) ** 2) / (2 * sd * sd)) / (x * sd * Math.sqrt(2 * Math.PI))
const PEAK = dlnorm(Math.exp(Math.log(STRIP.m_dry) - STRIP.s_dry ** 2), Math.log(STRIP.m_dry), STRIP.s_dry)

/** 0.000383 → 0.04%；0.3106 → 31.1% */
export const pct = (p: number) => (p < 0.01 ? `${(p * 100).toFixed(2)}%` : `${(p * 100).toFixed(1)}%`)

export function BridgeStrip({ rain }: { rain: boolean }) {
  const reduce = useReducedMotion()
  const uid = useId().replace(/:/g, '')
  const h = sp4().harbor.r5
  // 用實際寬度當座標（一個單位一個 px），字不會跟著面板縮小
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(260)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const fs = Math.min(15, Math.max(12, W / 22))
  const L = 4
  const R = W - 4
  const TOP = Math.round(fs * 1.5)
  const BASE = TOP + Math.round(fs * 4.6)
  const H = BASE + Math.round(fs * 1.5)
  const X = (m: number) => L + ((m - X0) / (X1 - X0)) * (R - L)
  const Y = (d: number) => BASE - (d / PEAK) * (BASE - TOP)
  const curve = (mu: number, sd: number) => {
    const pts: [number, number][] = []
    for (let i = 0; i <= 160; i++) {
      const m = X0 + ((X1 - X0) * i) / 160
      pts.push([X(m), Y(dlnorm(m, mu, sd))])
    }
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
    return { line, area: `${line} L${R} ${BASE} L${L} ${BASE} Z` }
  }
  const dry = curve(Math.log(STRIP.m_dry), STRIP.s_dry)
  const wet = curve(Math.log(STRIP.m_dry * STRIP.M_rain), STRIP.s_dry * STRIP.S_rain)
  const xl = X(STRIP.t_limit)
  // 分布從左邊滑到定位，經過開橋線；斜紋只畫在線的右邊，所以滑過去的時候那一截才長出來
  const slide = reduce ? {} : { initial: { x: -Math.round(W * 0.38) }, animate: { x: 0 }, transition: { duration: 1.1, ease: [0.2, 0.7, 0.3, 1] as const } }
  const later = reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay: 0.95, duration: 0.35 } }
  const wetOp = rain ? 1 : 0.38
  const ticks = [
    { m: 2.2, t: '22:28' },
    { m: 3.2, t: '22:29' },
    { m: 5.2, t: '22:31' },
  ]
  return (
    <div ref={box} className="border border-[#2A3944] bg-[#0B1218] pb-0.5 pt-1" data-testid="bridge-strip" data-p-dry={h.p_dry} data-p-rain={h.p_rain} data-rain={rain ? 1 : 0}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="img" aria-label={`22:30 開橋。晴天趕不上 ${pct(h.p_dry)}，雨天趕不上 ${pct(h.p_rain)}`}>
        <defs>
          <clipPath id={`${uid}-beyond`}>
            <rect x={xl} y={0} width={R - xl + 1} height={BASE} />
          </clipPath>
          <clipPath id={`${uid}-plot`}>
            <rect x={L} y={0} width={R - L} height={BASE + 0.5} />
          </clipPath>
          <pattern id={`${uid}-wet`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" fill="#79B08E" fillOpacity="0.16" />
            <line x1="0" y1="0" x2="0" y2="5" stroke="#79B08E" strokeWidth="1.6" />
          </pattern>
          <pattern id={`${uid}-dry`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="#D08A4E" strokeWidth="1.6" />
          </pattern>
        </defs>
        {/* 時間軸：抵達開合橋的時刻（22:25:48 從鹽倉街口出發） */}
        <line x1={L} x2={R} y1={BASE} y2={BASE} stroke="#3A4A55" strokeWidth="1" />
        {ticks.map((k) => (
          <g key={k.t}>
            <line x1={X(k.m)} x2={X(k.m)} y1={BASE} y2={BASE + 3} stroke="#3A4A55" />
            <text x={X(k.m)} y={BASE + fs + 1} textAnchor={k.m === X0 ? 'start' : 'middle'} className="font-mono" fontSize={fs} fill="#8E9BA3">
              {k.t}
            </text>
          </g>
        ))}
        <g clipPath={`url(#${uid}-plot)`}>
          {/* 超過開橋線的那一截：斜紋 */}
          <g clipPath={`url(#${uid}-beyond)`}>
            <motion.g {...slide} opacity={wetOp}>
              <path d={wet.area} fill={`url(#${uid}-wet)`} />
            </motion.g>
            <motion.g {...slide}>
              <path d={dry.area} fill={`url(#${uid}-dry)`} />
            </motion.g>
          </g>
          <motion.g {...slide} opacity={wetOp} data-curve="rain">
            <path d={wet.line} fill="none" stroke="#79B08E" strokeWidth="1.8" strokeDasharray={rain ? undefined : '4 3'} />
          </motion.g>
          <motion.g {...slide} data-curve="dry">
            <path d={dry.line} fill="none" stroke="#D08A4E" strokeWidth="1.8" />
          </motion.g>
        </g>
        {/* 22:30 開橋線：固定不動 */}
        <line x1={xl} x2={xl} y1={TOP - 8} y2={BASE + 3} stroke="#E7A39B" strokeWidth="1.6" />
        <text x={xl} y={BASE + fs + 1} textAnchor="middle" className="font-mono" fontSize={fs} fill="#E7A39B">
          22:30
        </text>
        <text x={xl - 4} y={TOP - 1} textAnchor="end" className="font-serif-tc" fontSize={fs} fill="#E7A39B">
          開橋
        </text>
        {/* 曲線的名字跟著曲線，趕不上的機率寫在線的右邊 */}
        <motion.g {...later}>
          <text x={X(2.62)} y={Y(dlnorm(2.62, Math.log(STRIP.m_dry), STRIP.s_dry)) - 4} textAnchor="end" className="font-serif-tc" fontSize={fs} fill="#D08A4E">
            晴天
          </text>
          <text x={xl + 6} y={TOP + fs * 0.3} className="font-serif-tc" fontSize={fs} fill="#D6CEBE">
            趕不上
          </text>
          <text x={xl + 6} y={TOP + fs * 1.65} className="font-serif-tc" fontSize={fs + 0.5} fill="#79B08E" opacity={rain ? 1 : 0.6} data-p="rain">
            雨天 {pct(h.p_rain)}
          </text>
          <text x={xl + 6} y={TOP + fs * 2.95} className="font-serif-tc" fontSize={fs + 0.5} fill="#D08A4E" data-p="dry">
            晴天 {pct(h.p_dry)}
          </text>
        </motion.g>
      </svg>
    </div>
  )
}
