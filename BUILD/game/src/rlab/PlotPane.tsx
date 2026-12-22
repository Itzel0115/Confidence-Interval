// 暖紙 R 繪圖區：把直譯器產生的 PlotSpec 畫成「貼在情報桌上的實體統計圖紙」。
// v2.2：陳舊製圖紙 #DBD3C3、沉降暗槽內陰影、極淡 16px 製圖方格與角落檔案標記 FIG. / R-4.3。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconGrid } from '../components/Analysis'
import type { Cand } from '../data/types'
import type { PlotSpec } from './rmini'
import { PAPER, fixedR, formatNums, pretty } from './rmini'
import { useRLab } from './RLab'

export interface GridData {
  probs: number[]
  labels: string[]
  colors: string[]
  seed: number
  caption: string
}

const VW = 600
const VH = 300
/** 左邊界 58：四位數刻度（3700）不撞旋轉的 y 軸標籤 */
const M = { l: 58, r: 18, t: 44, b: 44 }
const LABEL_CAND: Record<string, Cand> = { 帽子: 'A', 綠圍巾: 'B', 灰風衣: 'C' }

/** 無圖時折疊成 28px 紙緣細條。 */
export function PlotStrip() {
  return (
    <div
      className="flex h-[28px] shrink-0 items-center justify-between px-3 font-serif-tc text-[11px] tracking-[0.18em] text-[#283038]/75 shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
      style={{ background: '#DFD5C0' }}
      data-testid="plot-strip"
    >
      <span>2304 分析科・圖紙</span>
      <span className="opacity-70">執行後繪製於此</span>
    </div>
  )
}

export function PlotPane({ plot, tagsFor, gridData }: { plot: PlotSpec | null; tagsFor?: (label: string) => string[]; gridData?: GridData | null }) {
  const [mode, setMode] = useState<'chart' | 'grid'>('chart')
  const [zoom, setZoom] = useState(false)
  useEffect(() => {
    if (!gridData) setMode('chart')
  }, [gridData])
  useEffect(() => {
    if (!zoom) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setZoom(false)
      }
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [zoom])
  const showGrid = mode === 'grid' && !!gridData
  return (
    <div
      className="relative h-full w-full overflow-hidden shadow-[0_14px_32px_rgba(0,0,0,0.65)]"
      style={{
        background: '#DFD5C0',
        backgroundImage: 'linear-gradient(rgba(29,37,45,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(29,37,45,0.05) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
      aria-label="R 繪圖區"
    >
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.18]" aria-hidden>
        <filter id="paper-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0.6 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#paper-grain)" />
      </svg>
      {plot && !showGrid && (
        <button
          className="absolute left-2.5 top-1.5 z-10 font-serif-tc text-[11px] tracking-[0.12em] text-[#54606A] underline decoration-[#7A2926]/50 underline-offset-4 hover:text-[#1D252D]"
          onClick={() => setZoom(true)}
          data-testid="plot-zoom"
        >
          放大圖紙
        </button>
      )}
      {zoom &&
        plot &&
        createPortal(
          <AnimatePresence>
            <motion.div
              className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0C131A]/82 p-8"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => setZoom(false)}
              data-testid="plot-zoom-layer"
            >
              <motion.div
                className="relative aspect-[2/1] w-[min(1120px,92vw)] max-h-[86vh] shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
                style={{ background: '#DFD5C0', backgroundImage: 'linear-gradient(rgba(29,37,45,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(29,37,45,0.05) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
                initial={{ scale: 0.94 }}
                animate={{ scale: 1 }}
                onClick={(e) => e.stopPropagation()}
              >
                <svg viewBox={`0 0 ${VW} ${VH}`} className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet">
                  <Chart p={plot} tagsFor={tagsFor} />
                </svg>
                <button className="absolute right-3 top-2 font-serif-tc text-[12px] text-[#54606A] underline underline-offset-4 hover:text-[#1D252D]" onClick={() => setZoom(false)} data-testid="plot-zoom-close">
                  收起（Esc）
                </button>
                <div className="absolute bottom-1.5 right-3 font-serif-tc text-[10px] tracking-[0.22em] text-[#1D252D]/45">2304 分析科</div>
              </motion.div>
            </motion.div>
          </AnimatePresence>,
          document.body,
        )}
      {plot && gridData && (
        <div className="absolute right-2.5 top-1.5 z-10 flex items-center gap-2 font-serif-tc text-[11px] tracking-[0.12em]" role="tablist" aria-label="圖紙檢視">
          {(
            [
              ['chart', '統計圖'],
              ['grid', '千次網格'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={mode === k}
              data-plotmode={k}
              onClick={() => setMode(k)}
              className={`pb-0.5 transition-colors ${mode === k ? 'font-bold text-[#1D252D] underline decoration-[#7A2926] decoration-2 underline-offset-4' : 'text-[#54606A] hover:text-[#1D252D]'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="absolute bottom-1 right-2.5 font-serif-tc text-[10px] tracking-[0.22em] text-[#1D252D]/45">2304 分析科</div>
      {showGrid && gridData ? (
        <div className="relative z-[1] h-full w-full pt-4" data-testid="paper-icon-grid">
          <IconGrid {...gridData} paper />
        </div>
      ) : plot ? (
        <motion.svg
          key={plot.main ?? 'plot'}
          viewBox={`0 0 ${VW} ${VH}`}
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid meet"
          initial={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35 }}
        >
          <Chart p={plot} tagsFor={tagsFor} />
        </motion.svg>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center font-mono text-[12px] text-[#1D252D]/45">
          執行 R 後，圖會畫在這張圖紙上
        </div>
      )}
    </div>
  )
}

/** 數值是否全落在 0–1（CH1 機率圖：標籤顯示百分比；其餘顯示原始數值）。 */
const isProb = (v: number[]) => v.length > 0 && v.every((x) => x >= 0 && x <= 1)
/** 一般數值標籤：最多 2 位小數、去尾 0。 */
const numLabel = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : String(Number(v.toFixed(Math.abs(v) >= 10 ? 1 : 2))))
/** 對數軸刻度（1–2–5 序列）。 */
function logTicks(lo: number, hi: number): number[] {
  const out: number[] = []
  for (let e = Math.floor(Math.log10(lo)) - 1; e <= Math.ceil(Math.log10(hi)) + 1; e++)
    for (const m of [1, 2, 5]) {
      const t = m * 10 ** e
      if (t >= lo * (1 - 1e-9) && t <= hi * (1 + 1e-9)) out.push(Number(t.toPrecision(6)))
    }
  return out
}

function Chart({ p, tagsFor }: { p: PlotSpec; tagsFor?: (label: string) => string[] }) {
  const [x0, x1] = p.kind === 'bar' ? [0, 1] : p.xlim
  const [y0, y1] = p.ylim
  const pw = VW - M.l - M.r
  const ph = VH - M.t - M.b
  const lx0 = p.xlog ? Math.log10(x0) : x0
  const lx1 = p.xlog ? Math.log10(x1) : x1
  const sx = (x: number) => M.l + (((p.xlog ? Math.log10(x) : x) - lx0) / (lx1 - lx0 || 1)) * pw
  const sy = (y: number) => M.t + ph - ((y - y0) / (y1 - y0 || 1)) * ph
  const customY = p.layers.some((l) => l.k === 'axis' && l.side === 2)
  const customX = p.layers.some((l) => l.k === 'axis' && l.side === 1)
  const yt = p.yaxt || customY ? [] : pretty(y0, y1, 5).filter((t) => t >= y0 - 1e-9 && t <= y1 + 1e-9)
  const ytl = formatNums(yt)
  const ink = PAPER.ink
  return (
    <g fontFamily='"IBM Plex Mono","Consolas",monospace'>
      {p.main && (
        <text x={VW / 2} y={22} textAnchor="middle" fontSize="15" fill={ink} fontFamily='"Noto Serif TC","Songti TC",serif' fontWeight="700">
          {p.main}
        </text>
      )}
      {/* y 軸與刻度 */}
      <line x1={M.l} x2={M.l} y1={sy(y0)} y2={sy(y1)} stroke={ink} strokeWidth="1" />
      {yt.map((t, i) => (
        <g key={i}>
          <line x1={M.l - 5} x2={M.l} y1={sy(t)} y2={sy(t)} stroke={ink} />
          <text x={M.l - 8} y={sy(t) + 4} fontSize="11" textAnchor="end" fill={ink}>
            {ytl[i]}
          </text>
        </g>
      ))}
      {p.ylab && (
        <text x={14} y={M.t + ph / 2} fontSize="11" fill={ink} textAnchor="middle" transform={`rotate(-90 14 ${M.t + ph / 2})`}>
          {p.ylab}
        </text>
      )}
      {p.xlab && (
        <text x={M.l + pw / 2} y={VH - 6} fontSize="11" fill={ink} textAnchor="middle">
          {p.xlab}
        </text>
      )}
      {p.kind === 'xy' && !p.xaxt && !customX && <XAxis x0={x0} x1={x1} sx={sx} y={sy(y0)} log={!!p.xlog} />}
      {p.kind === 'xy' && <rect x={M.l} y={M.t} width={pw} height={ph} fill="none" stroke={ink} strokeWidth="0.8" />}
      {p.layers.map((l, i) => {
        if (l.k === 'bars') return <Bars key={i} l={l} sy={sy} y0={y0} tagsFor={tagsFor} />
        if (l.k === 'hline')
          return <line key={i} x1={M.l} x2={M.l + pw} y1={sy(l.h)} y2={sy(l.h)} stroke={l.color} strokeWidth="1.4" strokeDasharray={l.lty === 1 ? undefined : '6 4'} />
        if (l.k === 'vline')
          return <line key={i} y1={M.t} y2={M.t + ph} x1={sx(l.v)} x2={sx(l.v)} stroke={l.color} strokeWidth="1.4" strokeDasharray={l.lty === 1 ? undefined : '6 4'} />
        if (l.k === 'abline') {
          // 長條圖的 x 軸是組別位置，斜線沒有意義：安靜略過
          if (p.kind === 'bar') return null
          const pts = ablinePoints(l.a, l.b, p)
          if (!pts) return null
          return (
            <polyline
              key={i}
              points={pts.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ')}
              fill="none"
              stroke={l.color}
              strokeWidth={1.6 * (l.lwd ?? 1)}
              strokeDasharray={l.lty === 1 ? undefined : '6 4'}
              strokeLinejoin="round"
            />
          )
        }
        if (l.k === 'seg')
          return (
            <g key={i}>
              {l.x0.map((_, j) => {
                const ax = sx(l.x0[j])
                const ay = sy(l.y0[j])
                const bx = sx(l.x1[j])
                const by = sy(l.y1[j])
                const horiz = Math.abs(ay - by) < 0.5
                const vert = Math.abs(ax - bx) < 0.5
                const cap = 6
                const w = 1.2 + l.lwd * 0.9
                return (
                  <g key={j} stroke={l.colors[j]} strokeWidth={w} strokeLinecap="butt">
                    <motion.line x1={ax} y1={ay} x2={bx} y2={by} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: j * 0.12 }} />
                    {horiz && <line x1={ax} x2={ax} y1={ay - cap} y2={ay + cap} strokeWidth={w * 0.8} />}
                    {horiz && <line x1={bx} x2={bx} y1={by - cap} y2={by + cap} strokeWidth={w * 0.8} />}
                    {vert && <line y1={ay} y2={ay} x1={ax - cap} x2={ax + cap} strokeWidth={w * 0.8} />}
                    {vert && <line y1={by} y2={by} x1={bx - cap} x2={bx + cap} strokeWidth={w * 0.8} />}
                  </g>
                )
              })}
            </g>
          )
        if (l.k === 'text')
          return (
            <g key={i} fontSize="11.5" fontFamily='"Noto Sans TC",sans-serif'>
              {l.x.map((x, j) => {
                const dx = l.pos === 2 ? -8 : l.pos === 4 ? 8 : 0
                const dy = l.pos === 1 ? 15 : l.pos === 3 ? -9 : 4
                const anchor = l.pos === 2 ? 'end' : l.pos === 4 ? 'start' : 'middle'
                return (
                  <text key={j} x={sx(x) + dx} y={sy(l.y[j]) + dy} textAnchor={anchor} fill={l.colors[j]}>
                    {l.labels[j]}
                  </text>
                )
              })}
            </g>
          )
        if (l.k === 'axis')
          return (
            <g key={i}>
              {l.at.map((t, j) =>
                l.side === 2 ? (
                  <g key={j}>
                    <line x1={M.l - 5} x2={M.l} y1={sy(t)} y2={sy(t)} stroke={ink} />
                    <text x={M.l - 8} y={sy(t) + 4} fontSize="12" textAnchor="end" fill={ink} fontFamily='"Noto Sans TC",sans-serif'>
                      {l.labels[j]}
                    </text>
                  </g>
                ) : (
                  <g key={j}>
                    <line x1={sx(t)} x2={sx(t)} y1={sy(y0)} y2={sy(y0) + 5} stroke={ink} />
                    <text x={sx(t)} y={sy(y0) + 17} fontSize="11" textAnchor="middle" fill={ink}>
                      {l.labels[j]}
                    </text>
                  </g>
                ),
              )}
            </g>
          )
        const pts = l.x.map((x, j) => [sx(x), sy(l.y[j])] as const)
        // plot(type = "n")：只開座標框，不畫點也不畫線（森林圖先畫框、再疊參考線與區間、最後點）
        const line = l.type === 'l' || l.type === 'b' || l.type === 'o'
        const dots = l.type !== 'l' && l.type !== 'n'
        return (
          <g key={i}>
            {line && (
              <motion.polyline
                points={pts.map((q) => q.join(',')).join(' ')}
                fill="none"
                stroke={l.colors[0]}
                strokeWidth="1.6"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.6 }}
              />
            )}
            {dots &&
              pts.map(([cx, cy], j) => {
                const filled = l.pch === 19 || l.pch === 16 || l.pch === 20
                const r = l.x.length > 40 ? 2.6 : 4
                return <circle key={j} cx={cx} cy={cy} r={r} fill={filled ? l.colors[j] : PAPER.paper} stroke={l.colors[j]} strokeWidth="1.2" />
              })}
            {line && l.x.length <= 12 && isProb(l.y) &&
              pts.map(([cx, cy], j) => (
                <text key={`t${j}`} x={cx} y={cy - 9} fontSize="10.5" textAnchor="middle" fill={ink}>
                  {fixedR(l.y[j] * 100, 1)}%
                </text>
              ))}
          </g>
        )
      })}
    </g>
  )
}

/**
 * abline(a, b)：把 y = a + b x 精確裁切到圖框 [xlim] x [ylim]，回傳資料座標的折線點。
 * y 對 x 是線性的，所以「y 落在 ylim 內」的 x 範圍是一個區間，可直接解出端點後與 xlim 取交集；
 * 一般座標兩個端點就是直線；x 為對數尺度時畫面上是曲線，於 log10(x) 等距取 60 點。
 * 完全不經過圖框時回傳 null。
 */
function ablinePoints(a: number, b: number, p: PlotSpec): [number, number][] | null {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  const xlo = Math.min(p.xlim[0], p.xlim[1])
  const xhi = Math.max(p.xlim[0], p.xlim[1])
  const ylo = Math.min(p.ylim[0], p.ylim[1])
  const yhi = Math.max(p.ylim[0], p.ylim[1])
  let lo = xlo
  let hi = xhi
  if (b === 0) {
    if (a < ylo || a > yhi) return null
  } else {
    const xa = (ylo - a) / b
    const xb = (yhi - a) / b
    lo = Math.max(lo, Math.min(xa, xb))
    hi = Math.min(hi, Math.max(xa, xb))
  }
  if (p.xlog) {
    lo = Math.max(lo, xlo)
    if (!(lo > 0) || !(hi > lo)) return null
    const l0 = Math.log10(lo)
    const l1 = Math.log10(hi)
    const N = 60
    return Array.from({ length: N + 1 }, (_, k) => {
      const x = k === 0 ? lo : k === N ? hi : 10 ** (l0 + ((l1 - l0) * k) / N)
      // 端點以 ylim 夾住，避免浮點誤差溢出圖框一像素
      return [x, Math.min(yhi, Math.max(ylo, a + b * x))] as [number, number]
    })
  }
  if (!(hi >= lo)) return null
  const clampY = (x: number) => Math.min(yhi, Math.max(ylo, a + b * x))
  return [
    [lo, clampY(lo)],
    [hi, clampY(hi)],
  ]
}

function XAxis({ x0, x1, sx, y, log = false }: { x0: number; x1: number; sx: (x: number) => number; y: number; log?: boolean }) {
  // 回報序號這類整數 x：只標整數刻度（1, 2, 3 …）
  const intRange = !log && Number.isInteger(x0) && Number.isInteger(x1) && x1 - x0 <= 12
  const xt = log ? logTicks(x0, x1) : intRange ? Array.from({ length: x1 - x0 + 1 }, (_, i) => x0 + i) : pretty(x0, x1, 6).filter((t) => t >= x0 && t <= x1)
  const lab = log ? xt.map((t) => String(t)) : formatNums(xt)
  return (
    <g>
      {xt.map((t, i) => (
        <g key={i}>
          <line x1={sx(t)} x2={sx(t)} y1={y} y2={y + 5} stroke={PAPER.ink} />
          <text x={sx(t)} y={y + 17} fontSize="11" textAnchor="middle" fill={PAPER.ink}>
            {lab[i]}
          </text>
        </g>
      ))}
    </g>
  )
}

function Bars({ l, sy, y0, tagsFor }: { l: Extract<PlotSpec['layers'][number], { k: 'bars' }>; sy: (y: number) => number; y0: number; tagsFor?: (label: string) => string[] }) {
  const lab = useRLab()
  const hovered = lab.hoverCand
  const pw = VW - M.l - M.r
  const groups = l.heights.length
  const series = l.heights[0]?.length ?? 1
  const slot = pw / groups
  const barW = Math.min(70, (slot * 0.62) / series)
  const base = sy(Math.max(0, y0))
  const prob = isProb(l.heights.flat())
  return (
    <g>
      {l.heights.map((g, gi) => {
        const cx = M.l + slot * (gi + 0.5)
        const cand = LABEL_CAND[l.groupLabels[gi]]
        const hot = !!cand && hovered === cand
        const dim = !!hovered && !!cand && !hot
        const tags = hot && tagsFor ? tagsFor(l.groupLabels[gi]) : []
        return (
          <g
            key={gi}
            data-bar-cand={cand}
            style={{ cursor: cand ? 'pointer' : 'default', opacity: dim ? 0.5 : 1, transition: 'opacity .2s' }}
            onMouseEnter={() => cand && lab.setHoverCand(cand)}
            onMouseLeave={() => cand && lab.setHoverCand(null)}
          >
            <rect x={cx - slot / 2} y={M.t} width={slot} height={base - M.t + 22} fill="transparent" />
            {g.map((h, si) => {
              const x = cx - (barW * series) / 2 + si * barW
              const y = sy(h)
              const color = series > 1 ? l.colors[si % l.colors.length] : l.colors[gi % l.colors.length]
              return (
                <g key={si}>
                  <motion.rect
                    x={x + 1}
                    width={barW - 2}
                    fill={color}
                    stroke={PAPER.ink}
                    strokeWidth={hot ? 2.2 : 0.8}
                    initial={false}
                    animate={{ y: Math.min(y, base), height: Math.max(0, Math.abs(base - y)) }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <text x={x + barW / 2} y={Math.max(M.t + 10, Math.min(y, base) - 5)} fontSize={series > 1 ? 9.5 : 11.5} textAnchor="middle" fill={PAPER.ink}>
                    {prob ? `${fixedR(h * 100, 1)}%` : numLabel(h)}
                  </text>
                </g>
              )
            })}
            <text x={cx} y={base + 17} fontSize="12.5" textAnchor="middle" fill={PAPER.ink} fontFamily='"Noto Sans TC",sans-serif' fontWeight={hot ? 700 : 400}>
              {l.groupLabels[gi]}
            </text>
            {tags.length > 0 && (
              <text x={cx} y={base + 31} fontSize="9.5" textAnchor="middle" fill={PAPER.wine} fontFamily='"Noto Sans TC",sans-serif'>
                {tags.join('・')}
              </text>
            )}
          </g>
        )
      })}
      <line x1={M.l} x2={M.l + pw} y1={base} y2={base} stroke={PAPER.ink} strokeWidth="0.8" />
      {l.legend && l.seriesLabels.length > 0 && (
        <g transform={`translate(${M.l + pw - 120}, ${M.t + 2})`}>
          {l.seriesLabels.map((s, i) => (
            <g key={s} transform={`translate(0, ${i * 16})`}>
              <rect width="11" height="11" fill={l.colors[i % l.colors.length]} stroke={PAPER.ink} strokeWidth="0.6" />
              <text x="16" y="10" fontSize="11.5" fill={PAPER.ink} fontFamily='"Noto Sans TC",sans-serif'>
                {s}
              </text>
            </g>
          ))}
        </g>
      )}
    </g>
  )
}
