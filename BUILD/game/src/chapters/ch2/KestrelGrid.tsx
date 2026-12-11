// 左欄：紅隼基率人口網格（50 列 × 70 欄 = 3,500 名一週商務客）。種子 20261120 固定點位；
// 酒紅實心＝被標記的我們的人（小數部分畫成半填點）、酒紅空心＝漏抓的我們的人、銅色＝被誤標的無辜旅客、淡灰＝未標記。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { listModel } from './data'

export const GRID_COLS = 70
export const GRID_ROWS = 50
export const N_WEEK = GRID_COLS * GRID_ROWS

const C_WINE = '#8E2F2B'
const C_AMBER = '#B87333'
const C_IDLE = 'rgba(214,206,190,0.22)'

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** 固定種子的點位排列：前段給「我們的人」，其後依序是會被誤標的無辜旅客。 */
const PERM: number[] = (() => {
  const r = mulberry32(20261120)
  const p = Array.from({ length: N_WEEK }, (_, i) => i)
  for (let i = p.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  return p
})()

export interface GridParams {
  ours: number
  sens: number
  fpr: number
}
export const CLAIM: GridParams = { ours: 7, sens: 0.93, fpr: 0.002 }
/** 滑桿旁三顆快速情境（對應賴納問的「如果」） */
const QUICK: [string, Partial<GridParams>][] = [
  ['20 人', { ours: 20 }],
  ['誤報 1%', { fpr: 0.01 }],
  ['準確率 80%', { sens: 0.8 }],
]

/** 0：只有人群 1：標出我們的人 2：紅隼標記（R2 後） */
export type GridStage = 0 | 1 | 2

export function KestrelGrid({
  stage,
  params,
  trap,
  sliders,
  onParams,
  onFinish,
}: {
  stage: GridStage
  params: GridParams
  trap: boolean
  /** R3 解出後解鎖三條滑桿 */
  sliders: boolean
  onParams?: (p: GridParams) => void
  onFinish?: () => void
}) {
  const shown = trap ? { ours: params.ours, sens: params.fpr, fpr: params.sens } : params
  const m = listModel(shown.ours, shown.sens, shown.fpr, N_WEEK)
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [reveal, setReveal] = useState(1)
  const key = `${stage}|${trap}|${shown.ours}|${shown.sens}|${shown.fpr}`
  const lastKey = useRef(key)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const upd = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // 情境改變：標記點依排列順序快速掃入（拖滑桿時不重播，避免閃爍）
  useEffect(() => {
    if (lastKey.current === key) return
    const replay = !sliders || trap
    lastKey.current = key
    if (!replay) return
    let raf = 0
    const t0 = performance.now()
    const dur = trap ? 900 : 700
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / dur)
      setReveal(k)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    setReveal(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [key, sliders, trap])

  useEffect(() => {
    const cv = canvasRef.current
    if (!cv || box.w < 10 || box.h < 10) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const step = Math.min(box.w / GRID_COLS, box.h / GRID_ROWS)
    const gw = step * GRID_COLS
    const gh = step * GRID_ROWS
    cv.width = Math.round(gw * dpr)
    cv.height = Math.round(gh * dpr)
    cv.style.width = `${gw}px`
    cv.style.height = `${gh}px`
    const ctx = cv.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, gw, gh)
    const r = Math.max(1, step * 0.34)
    const ours = stage >= 1 ? Math.round(shown.ours) : 0
    const tpFull = Math.floor(m.tp)
    const tpFrac = m.tp - tpFull
    const fpFull = Math.floor(m.fp)
    const fpFrac = m.fp - fpFull
    const showFlags = stage >= 2 || trap
    const fpShown = showFlags ? Math.floor(fpFull * reveal) : 0
    const dot = (idx: number, fill: string | null, ring: string | null, part = 1) => {
      const cx = (idx % GRID_COLS) * step + step / 2
      const cy = Math.floor(idx / GRID_COLS) * step + step / 2
      if (fill && part >= 1) {
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.fill()
      } else if (fill && part > 0) {
        // 期望值的小數部分：下半圓填色＋外圈
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI)
        ctx.fill()
        ctx.strokeStyle = fill
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(cx, cy, r - 0.4, 0, Math.PI * 2)
        ctx.stroke()
      }
      if (ring) {
        ctx.strokeStyle = ring
        ctx.lineWidth = Math.max(1, step * 0.13)
        ctx.beginPath()
        ctx.arc(cx, cy, r + step * 0.06, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    for (let k = 0; k < N_WEEK; k++) {
      const idx = PERM[k]
      if (k < ours) {
        if (showFlags && k < tpFull) dot(idx, C_WINE, null)
        else if (showFlags && k === tpFull && tpFrac > 0.001) dot(idx, C_WINE, null, 0.5)
        else dot(idx, null, C_WINE)
      } else {
        const j = k - ours
        if (j < fpShown) dot(idx, C_AMBER, null)
        else if (showFlags && reveal >= 1 && j === fpFull && fpFrac > 0.001) dot(idx, C_AMBER, null, 0.5)
        else dot(idx, C_IDLE, null)
      }
    }
  }, [box, stage, trap, shown.ours, m.tp, m.fp, reveal])

  const set = (p: Partial<GridParams>) => onParams?.({ ...params, ...p })
  const isClaim = params.ours === CLAIM.ours && params.sens === CLAIM.sens && params.fpr === CLAIM.fpr
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="kestrel-grid">
      <div className="flex shrink-0 items-baseline justify-between px-0.5">
        <span className="font-serif-tc text-[12.5px] tracking-[0.2em] text-[#D6CEBE]">一週 3,500 名商務客</span>
        <span className="text-[11px] text-[#8E9BA3]">一點＝一個人</span>
      </div>
      <div ref={wrapRef} className="relative min-h-[120px] flex-1 bg-[#0E151C]/80 shadow-[inset_0_0_22px_rgba(0,0,0,0.55)]">
        <div className="absolute inset-0 flex items-center justify-center">
          <canvas ref={canvasRef} aria-label={`網格：名單 ${m.len.toFixed(1)} 人，我們的人佔 ${(m.ppv * 100).toFixed(1)}%`} />
        </div>
        <AnimatePresence>
          {trap && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#0D141A]/88 px-5 py-3 text-center shadow-xl"
              data-testid="grid-trap"
            >
              <div className="font-mono text-[30px] leading-none text-[#E0A66B]">{Math.round(m.fp).toLocaleString('en-US')}</div>
              <div className="mt-1 whitespace-nowrap font-serif-tc text-[12.5px] tracking-[0.18em] text-[#E4DFD4]">一週名單——這是電話簿</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* 名單摘要 */}
      <div className="grid shrink-0 grid-cols-3 gap-2 text-center" data-testid="grid-summary">
        {(
          [
            ['名單長度', stage >= 2 || trap ? `${m.len.toFixed(1)} 人` : '—', '#E4DFD4'],
            ['我們的人佔比', stage >= 2 || trap ? `${(m.ppv * 100).toFixed(1)}%` : '—', '#E7A39B'],
            ['濃縮倍數', (stage >= 2 || trap) && m.enrich !== null ? `×${Math.round(m.enrich)}` : '—', '#D6CEBE'],
          ] as [string, string, string][]
        ).map(([k, v, c]) => (
          <div key={k} className="bg-[#111820]/85 px-1 py-1.5">
            <div className="text-[10.5px] tracking-[0.18em] text-[#8E9BA3]">{k}</div>
            <div className="font-mono text-[17px] leading-tight" style={{ color: c }}>
              {v}
            </div>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-0.5 px-0.5 text-[10.5px] text-[#8E9BA3]">
        <Legend fill={C_WINE} label="被標記的我們的人" />
        <Legend ring={C_WINE} label="漏抓的我們的人" />
        <Legend fill={C_AMBER} label="被誤標的旅客" />
        <span className="ml-auto">半填點＝期望值的小數</span>
      </div>
      {sliders && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="shrink-0 space-y-1.5 bg-[#111820]/85 px-3 py-2" data-testid="grid-sliders">
          <Slider label="我們的人" value={params.ours} min={0} max={60} step={1} fmt={(v) => `${v} 人`} onChange={(v) => set({ ours: v })} testid="sl-ours" />
          <Slider label="誤報率" value={params.fpr} min={0} max={0.05} step={0.0005} fmt={(v) => `${(v * 100).toFixed(2)}%`} onChange={(v) => set({ fpr: v })} testid="sl-fpr" />
          <Slider label="辨識準確率" value={params.sens} min={0.5} max={1} step={0.01} fmt={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ sens: v })} testid="sl-sens" />
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button className="btn !px-2 !py-0.5 !text-[11.5px]" disabled={isClaim} onClick={(e) => { e.currentTarget.blur(); onParams?.(CLAIM) }} data-testid="sl-reset">
              簡報宣稱
            </button>
            {QUICK.map(([label, p]) => (
              <button key={label} className="btn !px-2 !py-0.5 !text-[11.5px]" onClick={(e) => { e.currentTarget.blur(); onParams?.({ ...CLAIM, ...p }) }} data-testid={`sl-quick-${label}`}>
                {label}
              </button>
            ))}
            {onFinish && (
              <button
                className="choice choice-accent ml-auto !w-auto !px-3 !py-1 !text-[12.5px]"
                onClick={(e) => {
                  e.currentTarget.blur()
                  onFinish()
                }}
                data-testid="sl-finish"
              >
                結束試算 ▸
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  )
}

function Legend({ fill, ring, label }: { fill?: string; ring?: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: fill ?? 'transparent', boxShadow: ring ? `inset 0 0 0 1.5px ${ring}` : undefined }} />
      {label}
    </span>
  )
}

function Slider({ label, value, min, max, step, fmt, onChange, testid }: { label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void; testid: string }) {
  return (
    <label className="flex items-center gap-2 text-[11.5px] text-[#C8C0B2]">
      <span className="w-14 shrink-0 whitespace-nowrap font-serif-tc tracking-[0.06em]">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={(e) => e.currentTarget.blur()}
        className="h-1 flex-1 cursor-pointer accent-[#8E2F2B]"
        data-testid={testid}
      />
      <span className="w-14 shrink-0 text-right font-mono text-[#E4DFD4]">{fmt(value)}</span>
    </label>
  )
}

/** 給 useMemo 外部使用的情境 PPV（R3 迷你長條） */
export const useGridModel = (p: GridParams) => useMemo(() => listModel(p.ours, p.sens, p.fpr, N_WEEK), [p.ours, p.sens, p.fpr])
