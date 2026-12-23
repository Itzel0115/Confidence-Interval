// 左欄（現場情報）：v2.3 §7——實景監視器為主舞台（動態漫畫格＋目標框＋機率柱＋望遠微距＋就地確認）、
// CCTV 空鏡取代 NO FEED、出站雙鏡頭判讀；平面作戰藍圖與路網藍圖保留為切換檢視。
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Cand, ProbMap } from '../data/types'
import { CANDS, CAND_LABEL, pct } from '../logic/sp1'
import { useRLab } from '../rlab/RLab'
import { CAND_CROP, CctvFeed, LIGHTS, LivingComicFrame, STAIRS_CROP, SWAY } from './Comic'
import type { Light, Region, Sway } from './Comic'
import { ASSET, PANEL_INFO, Placeholder, hasMedia } from './Media'
import { useRainOverlay } from './TopBar'

const BRASS = '#C89A5B'
const INK = '#8FA1AB'
const LINE = '#2F404B'
const PLAT = ASSET.illustration('il_sp1_01_platform')
const LIFT = ASSET.illustration('il_sp1_02_tram_lift')

// 以函式延遲取值：Comic ↔ Field 互相 import，模組初始化時 SWAY／LIGHTS 可能尚未就緒
type PanelFx = { sway?: Sway[]; lights?: Light[]; crop?: Region; rain?: 'heavy' | 'normal' | 'light' | 'none' }
const PLATFORM_CROP: Region = { x: 0.04, y: 0.42, w: 0.72, h: 0.4 }
/** 實景監視器：緊貼三位候選人（x 20–66%），寫 R 縮成 30fr 窄欄也不裁掉灰風衣 */
const LIVE_CROP: Region = { x: 0.17, y: 0.42, w: 0.52, h: 0.4 }
const panelFx = (): Record<string, PanelFx> => ({
  il_sp1_01_platform: { sway: SWAY.platform, lights: LIGHTS.platform, crop: PLATFORM_CROP },
  il_sp1_02_tram_lift: { sway: SWAY.lift, lights: LIGHTS.lift, crop: { x: 0.05, y: 0.2, w: 0.6, h: 0.7 } },
  il_sp1_03_arcade_escape: { lights: LIGHTS.arcade, rain: 'heavy' },
  il_sp1_04_plaque_reveal: { lights: LIGHTS.cafe, rain: 'none', crop: { x: 0.25, y: 0.35, w: 0.6, h: 0.6 } },
})

// ---------------------------------------------------------------- 動態漫畫格（左監視器）
export function MotionPanel({ panel, className = '' }: { panel: string | null; className?: string }) {
  const [rain] = useRainOverlay()
  const info = panel ? PANEL_INFO[panel] : null
  const fx = (panel && panelFx()[panel]) || {}
  return (
    <div className={`relative h-full overflow-hidden bg-[#080C10] shadow-[0_14px_38px_rgba(0,0,0,0.68),inset_0_0_0_2px_rgba(255,255,255,0.04)] ${className}`}>
      <AnimatePresence mode="wait">
        {panel && info ? (
          <motion.div
            key={panel}
            className="absolute inset-0"
            initial={{ clipPath: 'polygon(0 0, 0 0, -20% 100%, -20% 100%)' }}
            animate={{ clipPath: 'polygon(0 0, 120% 0, 100% 100%, -20% 100%)' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
          >
            <LivingComicFrame
              src={ASSET.illustration(panel)}
              crop={fx.crop}
              sway={fx.sway}
              lights={fx.lights}
              rain={rain ? fx.rain ?? 'normal' : 'none'}
              kenBurns={0.04}
              alt={info.title}
              className="h-full w-full"
              fallback={<Placeholder className="h-full w-full" label={`插畫格 ${info.id}｜${info.title}`} sub={info.desc} file={`${panel}.webp`} />}
            />
          </motion.div>
        ) : (
          <motion.div key="cctv" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <CctvIdle />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="film-grain pointer-events-none absolute inset-0" />
    </div>
  )
}

/** 開機至 CH1_018：雨夜月台空鏡 CCTV（取代 NO FEED）。 */
export function CctvIdle() {
  return <CctvFeed src={PLAT} crop={{ x: 0.66, y: 0.36, w: 0.34, h: 0.46 }} label="3 號月台・待機" sub="鐘樓站" baseTime="21:59" className="h-full w-full !border-0" />
}

// ---------------------------------------------------------------- 月台實景監視器（目標框＋機率柱＋望遠微距＋就地確認）
export const CAND_X: Record<Cand, number> = { A: 23.5, B: 44.5, C: 62.5 }
export interface PickConfirm {
  c: Cand
  title: string
  options: { id: string; label: string; accent?: boolean }[]
  onChoose: (id: string) => void
}

export function PlatformLive({ post, excluded, onPick, disabled, pickLabel = '指定', target, tagsFor, confirm, secondScarf, showProb = true }: {
  showProb?: boolean
  post: ProbMap
  excluded: Cand[]
  onPick?: (c: Cand) => void
  disabled?: boolean
  pickLabel?: string
  target: Cand | null
  tagsFor: (c: Cand) => string[]
  confirm: PickConfirm | null
  secondScarf?: boolean
}) {
  const lab = useRLab()
  const [rain] = useRainOverlay()
  const hover = lab.hoverCand
  return (
    <div className="relative h-full overflow-hidden bg-[#080C10] shadow-[0_14px_38px_rgba(0,0,0,0.68),inset_0_0_0_2px_rgba(255,255,255,0.04)]" data-testid="platform-live">
      <LivingComicFrame
        src={PLAT}
        crop={LIVE_CROP}
        contain
        sway={SWAY.platform}
        lights={LIGHTS.platform}
        rain={rain ? 'normal' : 'none'}
        className="h-full w-full"
        alt="鐘樓站 3 號月台"
        fallback={<Placeholder className="h-full w-full" label="插畫格 A04｜鐘樓站 3 號月台" file="il_sp1_01_platform.webp" />}
        overlay={(map, box) => (
          <>
            {CANDS.map((c) => {
              const [x1, y1] = map(CAND_X[c] - 2.4, 61.5)
              const [x2, y2] = map(CAND_X[c] + 2.4, 75.5)
              const gone = excluded.includes(c) || (showProb && post[c] === undefined)
              const v = post[c] ?? 0
              const can = !!onPick && !disabled && !gone
              const hot = hover === c || target === c
              const barH = Math.max(2, v * Math.min(90, y1 - 34))
              return (
                <div key={c}>
                  <div
                    role={can ? 'button' : undefined}
                    tabIndex={can ? 0 : -1}
                    aria-label={`${pickLabel} ${CAND_LABEL[c]}`}
                    data-cand-live={c}
                    onMouseEnter={() => lab.setHoverCand(c)}
                    onMouseLeave={() => lab.setHoverCand(null)}
                    onClick={() => can && onPick?.(c)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && can && onPick?.(c)}
                    className="absolute transition-colors"
                    style={{
                      left: x1,
                      top: y1,
                      width: x2 - x1,
                      height: y2 - y1,
                      cursor: can ? 'pointer' : 'default',
                      border: `1px solid ${hot && !gone ? '#D6CEBE' : 'rgba(214,206,190,0.35)'}`,
                      background: hot && !gone ? 'rgba(214,206,190,0.08)' : 'transparent',
                      boxShadow: target === c && !gone ? `0 0 0 1px ${BRASS}` : undefined,
                    }}
                  >
                    {gone && (
                      <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-[#6B2F2C]/45">
                        <div className="absolute inset-0" style={{ background: 'linear-gradient(to top right, transparent 47%, #D0837B 48%, #D0837B 52%, transparent 53%)' }} />
                        <span className="relative rotate-[-62deg] font-mono text-[9px] tracking-[0.2em] text-[#E4DFD4]">EXCLUDED</span>
                      </div>
                    )}
                  </div>
                  {!gone && showProb && (
                    <div className="pointer-events-none absolute flex flex-col items-center" style={{ left: (x1 + x2) / 2 - 22, width: 44, top: y1 - 6 - 92, height: 92, justifyContent: 'flex-end' }}>
                      <motion.div className="font-mono text-[12px] leading-none tabular text-[#E4DFD4]" style={{ textShadow: '0 1px 3px #0D141A' }} data-testid={`live-prob-${c}`}>
                        {pct(v, v > 0 && v < 1 && (v < 0.005 || v >= 0.995) ? 1 : 0)}
                      </motion.div>
                      <motion.div
                        className="mt-1 w-[7px]"
                        style={{ background: hot ? '#D6CEBE' : 'rgba(214,206,190,0.62)', boxShadow: '0 0 0 1px rgba(13,20,26,0.6)' }}
                        initial={false}
                        animate={{ height: barH }}
                        transition={{ type: 'spring', stiffness: 170, damping: 14 }}
                      />
                    </div>
                  )}
                  <div
                    className="pointer-events-none absolute whitespace-nowrap px-1 text-[10.5px] tracking-wider"
                    style={{ left: (x1 + x2) / 2, top: y2 + 3, transform: 'translateX(-50%)', background: 'rgba(13,20,26,0.72)', color: hot ? '#E4DFD4' : '#8FA1AB' }}
                  >
                    {CAND_LABEL[c]}
                  </div>
                </div>
              )
            })}
            {secondScarf && (() => {
              const [x, y] = map(51, 70)
              return <div className="pointer-events-none absolute h-1 w-6 bg-[#6E9481]/80" style={{ left: x, top: y }} />
            })()}
            <AnimatePresence>
              {hover && !confirm && !excluded.includes(hover) && <Loupe key={hover} c={hover} map={map} box={box} tags={tagsFor(hover)} />}
            </AnimatePresence>
            <AnimatePresence>{confirm && <InlineConfirm key={confirm.c} confirm={confirm} map={map} box={box} />}</AnimatePresence>
          </>
        )}
      />
      <div
        className="pointer-events-none absolute left-3.5 top-2.5 px-2.5 py-0.5 font-serif-tc text-[11.5px] tracking-[0.2em] text-[#222930] shadow-md"
        style={{ background: '#DFD5C0', transform: 'rotate(-1.1deg)' }}
      >
        3 號月台・實景{onPick && !disabled ? `（點人物${pickLabel}）` : ''}
      </div>
    </div>
  )
}

/** 望遠微距線索檢視：滑過人物時放大該人並列出已取得的線索標籤。 */
function Loupe({ c, map, box, tags }: { c: Cand; map: (x: number, y: number) => [number, number]; box: { W: number; H: number }; tags: string[] }) {
  const [cx, cy] = map(CAND_X[c], 61)
  const w = 132
  const h = 150
  const left = Math.min(box.W - w - 6, Math.max(6, cx - w / 2))
  const top = Math.max(22, cy - h - 104)
  return (
    <motion.div
      className="pointer-events-none absolute z-10 border border-[#D6CEBE]/60 bg-[#0D141A]"
      style={{ left, top, width: w }}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      data-testid="loupe"
    >
      <div style={{ height: h }} className="relative">
        <LivingComicFrame src={PLAT} crop={CAND_CROP[c]} rain="none" className="h-full w-full" />
        <div className="absolute left-1 top-0.5 font-mono text-[9px] tracking-[0.2em] text-[#D6CEBE]/80">×4 微距</div>
      </div>
      <div className="px-1.5 py-1 text-[10.5px] leading-snug">
        <div className="text-[#E4DFD4]">{CAND_LABEL[c]}</div>
        {tags.length ? tags.map((t) => <div key={t} className="text-[#9fc3a9]">◆ {t}</div>) : <div className="text-[#8FA1AB]">尚無線索</div>}
      </div>
    </motion.div>
  )
}

/** 點擊人物就地彈出精簡確認話術（不再把視線甩回右欄）。 */
function InlineConfirm({ confirm, map, box }: { confirm: PickConfirm; map: (x: number, y: number) => [number, number]; box: { W: number; H: number } }) {
  const [cx] = map(CAND_X[confirm.c], 61)
  const w = Math.min(300, box.W - 12)
  const left = Math.min(box.W - w - 6, Math.max(6, cx - w / 2))
  return (
    <motion.div
      className="absolute z-20 border border-[#D6CEBE]/50 bg-[#111A22]/95 p-1.5 shadow-2xl"
      style={{ left, top: 26, width: w }}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      data-testid="inline-confirm"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-1 px-1 text-[11.5px] text-[#8FA1AB]">{confirm.title}</div>
      <div className="space-y-1">
        {confirm.options.map((o) => (
          <button key={o.id} data-confirm-opt={o.id} className={`choice !py-1 !text-[12.5px] ${o.accent ? 'choice-accent' : ''}`} onClick={() => confirm.onChoose(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </motion.div>
  )
}

/** 監視器下方：C2 實體紙本嫌疑人便籤（聚焦／選中亮起泛黃紙質，點擊直接指定）。 */
export function CandidateStrip({ post, excluded, onPick, disabled, pickLabel = '指定', target }: {
  post: ProbMap
  excluded: Cand[]
  onPick?: (c: Cand) => void
  disabled?: boolean
  pickLabel?: string
  target: Cand | null
}) {
  const lab = useRLab()
  const topCand = CANDS.filter((c) => !excluded.includes(c)).reduce<Cand | null>((best, c) => {
    if (!best) return c
    return (post[c] ?? 0) > (post[best] ?? 0) ? c : best
  }, null)
  return (
    <div className="grid shrink-0 grid-cols-3 gap-2" aria-label="候選人">
      {CANDS.map((c) => {
        const gone = excluded.includes(c) || post[c] === undefined
        const v = post[c]
        const can = !!onPick && !disabled && !gone
        const paper = !gone && (lab.hoverCand === c || target === c || (!lab.hoverCand && !target && topCand === c && (v ?? 0) >= 0.5))
        return (
          <button
            key={c}
            data-pick={c}
            disabled={!can}
            onMouseEnter={() => lab.setHoverCand(c)}
            onMouseLeave={() => lab.setHoverCand(null)}
            onClick={() => can && onPick?.(c)}
            className={`flex items-baseline justify-between gap-1 px-2.5 py-1.5 text-left transition-all ${
              paper ? 'paper-sheet shadow-[0_8px_20px_rgba(0,0,0,0.55)]' : 'bg-[#161F28] text-[#D8D1C4] shadow-[0_4px_12px_rgba(0,0,0,0.4)]'
            } ${can ? 'cursor-pointer hover:-translate-y-0.5' : 'cursor-default'} ${gone ? 'opacity-30' : ''}`}
          >
            <span className={`font-serif-tc text-[13px] font-bold tracking-[0.12em] ${paper ? 'text-[#1D242B]' : 'text-[#D6CEBE]'}`}>{CAND_LABEL[c]}</span>
            <span className={`font-mono text-[15px] font-semibold tabular ${paper ? 'text-[#1D242B]' : 'text-[#F0E9DC]'}`} data-testid={`prob-${c}`}>
              {gone ? '排除' : v === undefined ? '—' : pct(v, v > 0 && v < 1 && (v < 0.005 || v >= 0.995) ? 1 : 0)}
            </span>
            {onPick && <span className={`font-serif-tc text-[10.5px] ${paper ? 'text-[#7A2926]' : can ? 'text-[#C8A679]' : 'text-[#8FA1AB]/45'}`}>{pickLabel}▸</span>}
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- 出站：樓梯 vs 通道雙鏡頭
/** marked＝米洛切到這兩支鏡頭之後才框出跟蹤的人 */
export function DualCams({ children, marked = true }: { children?: ReactNode; marked?: boolean }) {
  return (
    <div className="flex h-full flex-col gap-2" data-testid="dual-cams">
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2">
        <CctvFeed src={LIFT} crop={STAIRS_CROP} label="一號鏡・月台樓梯" baseTime="22:05" alert={marked} className="h-full">
          {marked && <div className="pointer-events-none absolute inset-x-[30%] inset-y-[14%] border border-dashed border-[#D0837B]/80" />}
        </CctvFeed>
        <CctvFeed src={LIFT} crop={{ x: 0.83, y: 0.3, w: 0.17, h: 0.34 }} label="二號鏡・站內通道" baseTime="22:05" alert={marked} mirror className="h-full">
          {marked && <div className="pointer-events-none absolute inset-x-[28%] inset-y-[16%] border border-dashed border-[#D0837B]/80" />}
        </CctvFeed>
      </div>
      {children}
    </div>
  )
}

/** SVG 細製圖格線。 */
function GridDefs({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-minor`} width="10" height="10" patternUnits="userSpaceOnUse">
        <path d="M10 0H0V10" fill="none" stroke="#8FA1AB" strokeOpacity="0.06" strokeWidth="0.6" />
      </pattern>
      <pattern id={`${id}-major`} width="50" height="50" patternUnits="userSpaceOnUse">
        <rect width="50" height="50" fill={`url(#${id}-minor)`} />
        <path d="M50 0H0V50" fill="none" stroke="#8FA1AB" strokeOpacity="0.12" strokeWidth="0.7" />
      </pattern>
    </defs>
  )
}

// ---------------------------------------------------------------- 月台作戰藍圖
const POS: Record<Cand, { x: number; y: number; prop: string; n: string }> = {
  A: { x: 80, y: 92, prop: '柱子', n: '01' },
  B: { x: 190, y: 100, prop: '長椅', n: '02' },
  C: { x: 300, y: 92, prop: '販賣機', n: '03' },
}

export function PlatformMap({ post, excluded, onPick, pickLabel, disabled, signal, target, secondScarf }: {
  post: ProbMap
  excluded: Cand[]
  onPick?: (c: Cand) => void
  pickLabel?: string
  disabled?: boolean
  signal: 'green' | 'yellow'
  target: Cand | null
  secondScarf?: boolean
}) {
  const [hover, setHover] = useState<Cand | null>(null)
  const aim = hover ?? target
  return (
    <div className="border border-[#2F404B] bg-[#111A22] p-2" aria-label="鐘樓站 3 號月台">
      <div className="panel-title flex justify-between">
        <span>鐘樓站 3 號月台 ・ 平面</span>
        <span className="font-mono tracking-normal text-[#8FA1AB]/60">PLAT-3 / 1:200</span>
      </div>
      <svg viewBox="0 0 400 162" className="w-full">
        <GridDefs id="plat" />
        <rect x="0" y="0" width="400" height="162" fill="url(#plat-major)" />
        {/* 月台輪廓（製圖細線） */}
        <rect x="10" y="60" width="360" height="70" fill="none" stroke={INK} strokeOpacity="0.55" strokeWidth="0.9" />
        <path d="M10 126 H370" stroke="#D6CEBE" strokeOpacity="0.35" strokeDasharray="5 3" strokeWidth="0.8" />
        <text x="366" y="123" fontSize="6.5" fill={INK} textAnchor="end" opacity="0.7">黃線</text>
        {/* 軌道 */}
        <path d="M10 141 H390 M10 151 H390" stroke={INK} strokeOpacity="0.4" strokeWidth="0.8" />
        {Array.from({ length: 19 }, (_, i) => (
          <path key={i} d={`M${16 + i * 20} 139 v14`} stroke={INK} strokeOpacity="0.18" strokeWidth="0.8" />
        ))}
        {/* 隧道與號誌 */}
        <path d="M372 40 h26 v112 h-26" fill="none" stroke={INK} strokeOpacity="0.5" strokeWidth="0.9" />
        <text x="385" y="34" fontSize="7.5" fill={INK} textAnchor="middle">隧道</text>
        <path d="M384 45 l5 5 l-5 5 l-5 -5z" fill={signal === 'yellow' ? '#D0837B' : '#6E9481'} />
        {/* 樓梯 */}
        <path d="M14 60 l14 -26 h26 l-14 26" fill="none" stroke={INK} strokeOpacity="0.55" strokeWidth="0.9" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${18 + i * 3.5} ${53 - i * 6} h26`} stroke={INK} strokeOpacity="0.3" strokeWidth="0.7" />
        ))}
        <text x="34" y="28" fontSize="7.5" fill={INK}>樓梯</text>
        {/* 柱子、長椅、販賣機 */}
        <rect x="58" y="64" width="8" height="62" fill="none" stroke={INK} strokeOpacity="0.5" strokeWidth="0.8" />
        <rect x="160" y="113" width="60" height="7" fill="none" stroke={INK} strokeOpacity="0.5" strokeWidth="0.8" />
        <rect x="318" y="66" width="22" height="28" fill="none" stroke={INK} strokeOpacity="0.5" strokeWidth="0.8" />
        {/* 奧斯卡（柱後） */}
        <path d="M44 84 l5 5 l-5 5 l-5 -5z" fill="none" stroke="#D6CEBE" strokeOpacity="0.7" strokeWidth="0.9" />
        <text x="44" y="104" fontSize="6.5" fill={INK} textAnchor="middle">奧斯卡</text>
        {secondScarf && <path d="M210 110 q6 4 12 0" stroke="#6E9481" strokeWidth="2.2" fill="none" opacity="0.8" />}
        {CANDS.map((c) => {
          const gone = excluded.includes(c) || post[c] === undefined
          const p = POS[c]
          const can = !!onPick && !disabled && !gone
          return (
            <g
              key={c}
              data-cand-map={c}
              role={can ? 'button' : undefined}
              tabIndex={can ? 0 : -1}
              aria-label={`${pickLabel ?? '指定'} ${CAND_LABEL[c]}`}
              onMouseEnter={() => can && setHover(c)}
              onMouseLeave={() => setHover(null)}
              onClick={() => can && onPick?.(c)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && can && onPick?.(c)}
              style={{ cursor: can ? 'pointer' : 'default', opacity: gone ? 0.3 : 1 }}
            >
              <circle cx={p.x} cy={p.y} r="11" fill="#17222C" stroke="#E4DFD4" strokeOpacity="0.75" strokeWidth="1" />
              <text x={p.x} y={p.y + 3.3} fontSize="9" fill="#E4DFD4" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">
                {p.n}
              </text>
              <path d={`M${p.x + 8} ${p.y - 8} l10 -12 h22`} fill="none" stroke={INK} strokeOpacity="0.55" strokeWidth="0.7" />
              <text x={p.x + 20} y={p.y - 22} fontSize="9" fill="#E4DFD4">
                {CAND_LABEL[c]}
              </text>
              {gone && <path d={`M${p.x - 9} ${p.y - 9} L${p.x + 9} ${p.y + 9} M${p.x + 9} ${p.y - 9} L${p.x - 9} ${p.y + 9}`} stroke="#D0837B" strokeWidth="1.2" />}
              {aim === c && !gone && (
                <g stroke={BRASS} strokeWidth="1.1" fill="none">
                  <circle cx={p.x} cy={p.y} r="17" />
                  <path d={`M${p.x - 23} ${p.y} h8 M${p.x + 15} ${p.y} h8 M${p.x} ${p.y - 23} v8 M${p.x} ${p.y + 15} v8`} />
                </g>
              )}
            </g>
          )
        })}
      </svg>
      <div className="mt-1 grid grid-cols-3 gap-1" aria-label="候選人">
        {CANDS.map((c) => {
          const gone = excluded.includes(c) || post[c] === undefined
          const v = post[c]
          const can = !!onPick && !disabled && !gone
          return (
            <button
              key={c}
              data-pick={c}
              disabled={!can}
              onMouseEnter={() => setHover(c)}
              onMouseLeave={() => setHover(null)}
              onClick={() => can && onPick?.(c)}
              className={`flex flex-col items-center border px-1 py-1 transition-colors ${aim === c && !gone ? 'border-[#D6CEBE]/60 bg-[#283743]' : 'border-[#2F404B]'} ${can ? 'cursor-pointer hover:border-[#4B616E] hover:bg-[#283743]' : 'cursor-default'} ${gone ? 'opacity-35' : ''}`}
            >
              <span className="text-[12px] text-[#8FA1AB]">
                <span className="font-mono text-[10px] text-[#8FA1AB]/70">{POS[c].n} </span>
                {CAND_LABEL[c]}
              </span>
              <span className="font-mono text-[17px] tabular text-[#E4DFD4]" data-testid={`prob-${c}`}>
                {gone ? '排除' : v === undefined ? '—' : pct(v, v > 0 && v < 1 && (v < 0.005 || v >= 0.995) ? 1 : 0)}
              </span>
              {onPick && <span className={`text-[11px] ${can ? 'text-[#D6CEBE]' : 'text-[#8FA1AB]/50'}`}>{pickLabel ?? '指定'} ▸</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 路網藍圖
type Pt = [number, number]
const NODES: Record<string, Pt> = {
  station: [60, 130],
  oldGate: [125, 88],
  harborGate: [125, 175],
  customs: [205, 205],
  tram11: [262, 205],
  alley: [255, 145],
  arcade: [235, 72],
  ambra: [290, 88],
  cafe: [352, 74],
  laundry: [345, 226],
}
export const ROUTE_STEPS: Record<'arcade' | 'harbor', string[]> = {
  arcade: ['station', 'oldGate', 'arcade', 'ambra', 'cafe'],
  harbor: ['station', 'harborGate', 'customs', 'tram11', 'alley', 'arcade', 'ambra', 'cafe'],
}
/** 11 號電車的時刻：CH1_077 艾達說「30 秒後進站，只停 20 秒」的來源 */
const TRAM11_NEXT = '下一班 22:08・停 20 秒'
const LABEL: Record<string, string> = {
  station: '鐘樓站',
  oldGate: '舊城閘口',
  harborGate: '港區閘口',
  customs: '海關路口',
  tram11: '11 號車站',
  alley: '舊城巷弄',
  arcade: '聖艾琳拱廊',
  ambra: '安布拉後門',
  cafe: '咖啡館',
  laundry: '白鴿洗衣店（安全屋）',
}
const CAMS: { id: string; at: Pt; label: string }[] = [
  { id: 'stairs', at: [44, 110], label: '3號月台樓梯' },
  { id: 'concourse', at: [88, 150], label: '站內通道' },
  { id: 'customs', at: [205, 228], label: '海關路口' },
]

export function RouteMap({ lit, step, activeCams, onRoute }: {
  lit: 'arcade' | 'harbor' | null
  step: number
  activeCams: string[]
  onRoute?: (r: 'arcade' | 'harbor') => void
}) {
  const path = (r: 'arcade' | 'harbor') => ROUTE_STEPS[r].map((n, i) => `${i ? 'L' : 'M'}${NODES[n][0]} ${NODES[n][1]}`).join(' ')
  const harborDirect = `M${NODES.station.join(' ')} L${NODES.harborGate.join(' ')} L${NODES.customs.join(' ')} L${NODES.laundry.join(' ')}`
  const pinNode = lit ? NODES[ROUTE_STEPS[lit][Math.min(step, ROUTE_STEPS[lit].length - 1)]] : NODES.station
  return (
    <div className="border border-[#2F404B] bg-[#111A22] p-2" aria-label="港區與舊城路網">
      <div className="panel-title flex justify-between">
        <span>港區／舊城路網</span>
        <span className="font-mono tracking-normal text-[#8FA1AB]/60">OST-NET</span>
      </div>
      <svg viewBox="0 0 400 250" className="w-full">
        <GridDefs id="route" />
        <rect width="400" height="250" fill="url(#route-major)" />
        <path d="M0 238 H400" stroke="#283743" strokeWidth="14" opacity="0.8" />
        <text x="8" y="246" fontSize="8" fill={INK}>港區水岸</text>
        <path d={harborDirect} stroke={LINE} strokeWidth="2.5" fill="none" strokeDasharray="5 4" />
        {(['arcade', 'harbor'] as const).map((r) => (
          <g key={r}>
            {/* 加寬的透明點擊熱區 */}
            {onRoute && <path d={path(r)} fill="none" stroke="transparent" strokeWidth="14" style={{ cursor: 'pointer' }} onClick={() => onRoute(r)} />}
            <path
              d={path(r)}
              fill="none"
              stroke={lit === r ? BRASS : onRoute ? '#4B616E' : '#2F404B'}
              strokeWidth={lit === r ? 2.6 : 2}
              style={{ cursor: onRoute ? 'pointer' : 'default' }}
              onClick={() => onRoute?.(r)}
              data-route={r}
            />
          </g>
        ))}
        {Object.entries(NODES).map(([k, [x, y]], i) => (
          <g key={k}>
            <circle cx={x} cy={y} r={k === 'station' || k === 'cafe' ? 4.5 : 3.2} fill="#17222C" stroke={k === 'laundry' ? '#964641' : '#E4DFD4'} strokeOpacity="0.8" strokeWidth="1" />
            <text x={x} y={y - 8} fontSize="8.5" fill="#E4DFD4" textAnchor="middle">
              {LABEL[k]}
            </text>
            {k === 'tram11' && (
              <text x={x} y={y + 19} fontSize="7" fill="#C8A679" textAnchor="middle" data-testid="tram11-next">
                {TRAM11_NEXT}
              </text>
            )}
            <text x={x + 6} y={y + 9} fontSize="5.5" fill={INK} opacity="0.6" fontFamily="IBM Plex Mono, monospace">
              {String(i + 1).padStart(2, '0')}
            </text>
          </g>
        ))}
        {CAMS.map((c) => {
          const on = activeCams.includes(c.id)
          return (
            <g key={c.id}>
              <motion.rect
                x={c.at[0] - 7}
                y={c.at[1] - 5}
                width="14"
                height="10"
                fill="none"
                stroke={on ? '#D0837B' : '#2F404B'}
                strokeWidth="1.3"
                animate={on ? { opacity: [1, 0.3, 1] } : { opacity: 1 }}
                transition={on ? { repeat: Infinity, duration: 0.9 } : {}}
              />
              <text x={c.at[0]} y={c.at[1] + 15} fontSize="7" fill={on ? '#D0837B' : INK} textAnchor="middle">
                {c.label}
              </text>
            </g>
          )
        })}
        <motion.g animate={{ x: pinNode[0], y: pinNode[1] }} transition={{ duration: 1.2, ease: 'easeInOut' }}>
          <path d="M0 -12 l5 5 l-5 5 l-5 -5z" fill={BRASS} stroke="#111A22" strokeWidth="1" />
          <path d="M0 -2 v2" stroke={BRASS} strokeWidth="1" />
        </motion.g>
      </svg>
      <div className="text-[10px] text-[#8FA1AB]">銅線＝選定路線 ・ 虛線＝原訂海關路直達安全屋 ・ 拱廊為私人產權，無市政攝影機</div>
    </div>
  )
}

// ---------------------------------------------------------------- CH1 開場與到站：整條月台（奧斯卡的柱子 → 販賣機那頭的上車處）
/** 開場：連柱子旁的奧斯卡一起入鏡 */
const PLAN_CROP: Region = { x: 0.025, y: 0.42, w: 0.775, h: 0.4 }
/** 到站那一刻：鏡頭往上車處帶（柱子在畫面外，他的位置改由標記表示） */
const ARRIVE_CROP: Region = { x: 0.2, y: 0.42, w: 0.6, h: 0.4 }
const OSCAR_X = 6.5
const SPOT_X = 70.8
const FOOT_Y = 76.8

/** mode＝plan：奧斯卡在柱子旁、上車處與步行時間標在實景上；mode＝arrive：七號車進站那一刻他走到哪裡（walked 0–1）。 */
export function PlatformPlanView({ mode, walked = 0, showSpot = true, stamp, caption, glow = false }: {
  mode: 'plan' | 'arrive'
  walked?: number
  showSpot?: boolean
  /** 右上角的時間戳 */
  stamp?: string
  /** 畫面下緣的一行說明 */
  caption?: string
  /** 隧道口的車燈 */
  glow?: boolean
}) {
  const [rain] = useRainOverlay()
  const ox = OSCAR_X + Math.max(0, Math.min(1, walked)) * (SPOT_X - OSCAR_X)
  const arrive = mode === 'arrive'
  return (
    <div className="relative h-full overflow-hidden bg-[#080C10] shadow-[0_14px_38px_rgba(0,0,0,0.68),inset_0_0_0_2px_rgba(255,255,255,0.04)]" data-testid="platform-plan" data-mode={mode} data-walked={walked.toFixed(2)}>
      <LivingComicFrame
        src={PLAT}
        crop={arrive ? ARRIVE_CROP : PLAN_CROP}
        contain
        sway={SWAY.platform}
        lights={LIGHTS.platform}
        rain={rain ? 'normal' : 'none'}
        className="h-full w-full"
        alt="鐘樓站 3 號月台全景"
        fallback={<Placeholder className="h-full w-full" label="插畫格 A04｜鐘樓站 3 號月台" file="il_sp1_01_platform.webp" />}
        overlay={(map, box) => {
          const [sx] = map(SPOT_X, FOOT_Y)
          const [, fy] = map(SPOT_X, FOOT_Y)
          const [, hy] = map(SPOT_X, 61.5)
          const [oxp] = map(ox, FOOT_Y)
          const [o0] = map(OSCAR_X, FOOT_Y)
          const tag = 'pointer-events-none absolute whitespace-nowrap px-1 text-[10.5px] tracking-wider'
          return (
            <>
              {glow && (
                <motion.div
                  className="pointer-events-none absolute rounded-full"
                  style={{ right: -box.W * 0.06, top: hy - box.H * 0.04, width: box.W * 0.34, height: box.H * 0.42, background: 'radial-gradient(ellipse at 80% 50%, rgba(226,170,104,0.55) 0%, rgba(200,140,80,0.2) 40%, transparent 72%)' }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.9, 0.7, 0.95] }}
                  transition={{ duration: 2.4, ease: 'easeOut' }}
                />
              )}
              {showSpot && (
                <>
                  {!arrive && (
                    <>
                      <div className="pointer-events-none absolute border-t border-dashed border-[#D6CEBE]/55" style={{ left: o0, top: fy + 4, width: Math.max(0, sx - o0) }} />
                      <div className={tag} style={{ left: (o0 + sx) / 2, top: fy + 8, transform: 'translateX(-50%)', background: 'rgba(13,20,26,0.78)', color: '#D6CEBE' }} data-testid="plan-walk">
                        貼牆走過去 60 秒
                      </div>
                    </>
                  )}
                  <div className="pointer-events-none absolute w-px bg-[#C89A5B]/80" style={{ left: sx, top: hy, height: fy - hy + 4 }} />
                  <div className={tag} style={{ left: sx, top: hy - 18, transform: 'translateX(-50%)', background: 'rgba(13,20,26,0.78)', color: '#E9C58D' }} data-testid="plan-spot">
                    上車處
                  </div>
                </>
              )}
              {arrive && sx - oxp > 6 && (
                <>
                  <div className="pointer-events-none absolute border-t border-dashed border-[#E9C58D]/70" style={{ left: oxp, top: fy + 9, width: sx - oxp }} />
                  <div className={tag} style={{ left: (oxp + sx) / 2, top: fy + 13, transform: 'translateX(-50%)', background: 'rgba(13,20,26,0.82)', color: '#E9C58D' }} data-testid="plan-gap">
                    還沒走完
                  </div>
                </>
              )}
              <motion.div className="pointer-events-none absolute" initial={false} animate={{ left: oxp }} transition={{ duration: 1.1, ease: 'easeInOut' }} style={{ top: hy }} data-testid="plan-oscar">
                {arrive ? (
                  /* 到站那一刻他不在原畫裡：用腳邊的一枚黃銅標記表示位置，不框人（避免跟畫裡的灰風衣混在一起） */
                  <div className="absolute h-[9px] w-[9px] rotate-45 bg-[#E9C58D] shadow-[0_0_0_2px_rgba(13,20,26,0.85)]" style={{ left: -4.5, top: fy - hy + 4.5 }} />
                ) : (
                  <div className="absolute border border-[#D6CEBE]/70" style={{ left: -box.W * 0.024, width: box.W * 0.048, height: fy - hy }} />
                )}
                <div className={tag} style={{ left: 0, top: fy - hy + (arrive ? -16 : 22), transform: 'translateX(-50%)', background: 'rgba(13,20,26,0.82)', color: '#F0E9DC' }}>
                  奧斯卡
                </div>
              </motion.div>
            </>
          )
        }}
      />
      <div className="pointer-events-none absolute left-3.5 top-2.5 px-2.5 py-0.5 font-serif-tc text-[11.5px] tracking-[0.2em] text-[#222930] shadow-md" style={{ background: '#DFD5C0', transform: 'rotate(-1.1deg)' }}>
        3 號月台・實景
      </div>
      {stamp && (
        <div className="pointer-events-none absolute right-3 top-2.5 bg-[#0D141A]/80 px-2 py-0.5 font-mono text-[13px] tracking-[0.12em] text-[#F0E9DC]" data-testid="plan-stamp">
          {stamp}
        </div>
      )}
      {caption && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#0D141A]/82 px-3 py-1.5 text-center font-serif-tc text-[13px] tracking-[0.08em] text-[#F0E9DC]" data-testid="plan-caption">
          {caption}
        </div>
      )}
    </div>
  )
}

/** 22:04:18 七號車進站的兩張實景（A82＝他已在販賣機右側站定；A83＝他剛過長椅、還在走）。兩張是互斥的分支，不在彼此之間溶接。 */
export const ARRIVAL_ART = { early: ASSET.illustration('il_sp1_01_arrival_early'), late: ASSET.illustration('il_sp1_01_arrival_late') } as const
/** 兩張共用的取景：左邊留住帽子，右邊留住車頭雙燈與車門邊（舊的 20%–80% 會切掉 88% 才出現的車頭與下車的人） */
const ARRIVAL_CROP: Region = { x: 0.18, y: 0.42, w: 0.82, h: 0.4 }
/** 圖在不在清單裡、載不載得起來。載入失敗或逾時回 false，呼叫端退回原圖與舊標記。 */
export function preloadArrival(inPlace: boolean, timeoutMs = 2500): Promise<boolean> {
  const src = inPlace ? ARRIVAL_ART.early : ARRIVAL_ART.late
  if (!hasMedia(src)) return Promise.resolve(false)
  return new Promise((resolve) => {
    const img = new Image()
    const t = window.setTimeout(() => resolve(false), timeoutMs)
    const done = (ok: boolean) => {
      window.clearTimeout(t)
      resolve(ok)
    }
    img.onload = () => done(true)
    img.onerror = () => done(false)
    img.src = `./${src}`
  })
}

/** 七號車進站那一刻：畫面自己交代他站在哪裡，不疊標記、路徑或車燈；只留時間與一行字幕（貼在畫框下緣，不蓋到腳步）。 */
export function PlatformArrivalView({ inPlace, stamp, caption, onError }: { inPlace: boolean; stamp?: string; caption?: string; onError?: () => void }) {
  const [rain] = useRainOverlay()
  const src = inPlace ? ARRIVAL_ART.early : ARRIVAL_ART.late
  return (
    <div className="relative h-full overflow-hidden bg-[#080C10] shadow-[0_14px_38px_rgba(0,0,0,0.68),inset_0_0_0_2px_rgba(255,255,255,0.04)]" data-testid="platform-arrival" data-art={inPlace ? 'early' : 'late'}>
      <LivingComicFrame
        src={src}
        aspect={1672 / 941}
        crop={ARRIVAL_CROP}
        contain
        rain={rain ? 'normal' : 'none'}
        className="h-full w-full"
        alt={inPlace ? '七號車進站，奧斯卡已經站在販賣機旁' : '七號車進站，奧斯卡剛走過長椅'}
        fallback={<Placeholder className="h-full w-full" label="插畫格｜七號車進站" file={`${src.split('/').pop()}`} />}
      />
      {/* 只為了接住載入失敗：圖本身由上面的畫格顯示 */}
      <img src={`./${src}`} alt="" className="hidden" onError={onError} />
      <div className="film-grain pointer-events-none absolute inset-0" />
      {stamp && (
        <div className="pointer-events-none absolute right-3 top-2.5 bg-[#0D141A]/80 px-2 py-0.5 font-mono text-[13px] tracking-[0.12em] text-[#F0E9DC]" data-testid="plan-stamp">
          {stamp}
        </div>
      )}
      {caption && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#0D141A]/82 px-3 py-1.5 text-center font-serif-tc text-[13px] tracking-[0.08em] text-[#F0E9DC]" data-testid="plan-caption">
          {caption}
        </div>
      )}
    </div>
  )
}

/** 現場備忘：時刻、位置、步行與停站時間，加上一條把兩個離開時間排在表定進站旁邊的時間軸。只給事實，不給門檻。 */
export function TramFacts({ picked }: { picked?: 'early' | 'late' | null }) {
  // 時間軸：22:02:45 – 22:05:00（135 秒）
  const T0 = 165
  const SPAN = 135
  const pos = (s: number) => `${((s - T0) / SPAN) * 100}%`
  const wid = (s: number) => `${(s / SPAN) * 100}%`
  const rows: { id: 'early' | 'late'; leave: number; label: string }[] = [
    { id: 'early', leave: 180, label: '22:03:00 離開' },
    { id: 'late', leave: 210, label: '22:03:30 離開' },
  ]
  return (
    <div className="shrink-0 bg-[#131C25] px-3 py-2 shadow-[0_6px_16px_rgba(0,0,0,0.45)]" data-testid="tram-facts">
      <div className="flex items-baseline justify-between">
        <span className="font-serif-tc text-[11px] tracking-[0.22em] text-[#C8A679]">現場備忘</span>
        <span className="text-[10.5px] text-[#8E9BA3]">他跟車同時到，算先到</span>
      </div>
      <div className="mt-1 grid grid-cols-3 gap-x-2 text-[11px] leading-snug text-[#8E9BA3]">
        <div>
          表定進站
          <div className="font-mono text-[14px] tabular text-[#F0E9DC]">22:04:00</div>
        </div>
        <div>
          車門停留
          <div className="font-mono text-[14px] tabular text-[#F0E9DC]">40 秒</div>
        </div>
        <div>
          柱子到上車處
          <div className="font-mono text-[14px] tabular text-[#F0E9DC]">60 秒</div>
        </div>
      </div>
      <div className="relative mt-2 h-[58px]" aria-label="時間軸">
        {/* 表定車門開著的那 40 秒 */}
        <div className="absolute top-0 h-[40px] bg-[#C89A5B]/14" style={{ left: pos(240), width: wid(40) }} />
        <div className="absolute top-0 h-[40px] w-px bg-[#C89A5B]/80" style={{ left: pos(240) }} />
        <div className="absolute top-0 h-[40px] w-px bg-[#C89A5B]/45" style={{ left: pos(280) }} />
        {rows.map((r, i) => {
          const on = picked === r.id
          const dim = picked && !on
          return (
            <div key={r.id} className="absolute h-[14px]" style={{ top: 4 + i * 18, left: pos(r.leave), width: wid(60), opacity: dim ? 0.35 : 1 }} data-plan-row={r.id}>
              <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2" style={{ background: on ? '#E4DFD4' : '#6E8794' }} />
              <div className="absolute left-0 top-1/2 h-[9px] w-[2px] -translate-y-1/2 bg-[#E4DFD4]" />
              <div className="absolute right-0 top-1/2 h-[9px] w-[2px] -translate-y-1/2 bg-[#E4DFD4]" />
              <div className="absolute right-full top-1/2 mr-1 -translate-y-1/2 whitespace-nowrap font-mono text-[9.5px] text-[#C9C2B3]">{r.label.slice(3, 8)} 走</div>
              <div className="absolute left-full top-1/2 ml-1 -translate-y-1/2 whitespace-nowrap font-mono text-[9.5px] text-[#C9C2B3]">到</div>
            </div>
          )
        })}
        <div className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap font-mono text-[9.5px] text-[#E9C58D]" style={{ left: pos(240) }}>
          22:04:00 表定進站
        </div>
        <div className="absolute bottom-0 whitespace-nowrap font-mono text-[9.5px] text-[#B49568]" style={{ left: `calc(${pos(280)} + 3px)` }}>
          :40 關門
        </div>
      </div>
    </div>
  )
}
