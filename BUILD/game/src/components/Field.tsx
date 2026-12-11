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
import { ASSET, PANEL_INFO, Placeholder } from './Media'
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
              fallback={<Placeholder className="h-full w-full" label={`插畫格 ${info.id}｜${info.title}`} sub={info.desc} file={`${panel}.png`} />}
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
  return <CctvFeed src={PLAT} crop={{ x: 0.66, y: 0.36, w: 0.34, h: 0.46 }} label="三號月台・待機" sub="鐘樓站" className="h-full w-full !border-0" />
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
        fallback={<Placeholder className="h-full w-full" label="插畫格 A04｜鐘樓站 3 號月台" file="il_sp1_01_platform.png" />}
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
        三號月台・實景{onPick && !disabled ? `（點人物${pickLabel}）` : ''}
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
export function DualCams({ children }: { children?: ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-2" data-testid="dual-cams">
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2">
        <CctvFeed src={LIFT} crop={STAIRS_CROP} label="一號鏡・月台樓梯" baseTime="22:05" alert className="h-full">
          <div className="pointer-events-none absolute inset-x-[30%] inset-y-[14%] border border-dashed border-[#D0837B]/80" />
        </CctvFeed>
        <CctvFeed src={LIFT} crop={{ x: 0.83, y: 0.3, w: 0.17, h: 0.34 }} label="二號鏡・站內通道" baseTime="22:05" alert mirror className="h-full">
          <div className="pointer-events-none absolute inset-x-[28%] inset-y-[16%] border border-dashed border-[#D0837B]/80" />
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
    <div className="border border-[#2F404B] bg-[#111A22] p-2" aria-label="奧斯塔文路網">
      <div className="panel-title flex justify-between">
        <span>奧斯塔文路網（港區／舊城）</span>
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
