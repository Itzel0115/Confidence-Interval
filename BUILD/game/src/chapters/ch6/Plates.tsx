// CH6 插畫 A62–A69 與肖像 A60–A61：Wave 11 實圖以 BASE_URL 相對路徑載入；
// 未入庫（媒體清單沒有）時直接畫紙感剪影 SVG，零 404；入庫後若仍載入失敗（onError）也靜默退回同一張 SVG。
import { motion } from 'framer-motion'
import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { NoirAtmosphereCanvas } from '../../components/Comic'
import { hasMedia } from '../../components/Media'

export type Ch6PlateId =
  | 'il_sp6_01_pier_boarding'
  | 'il_sp6_02_captains_table'
  | 'il_sp6_03_kroll_doorway'
  | 'il_sp6_04_dinner_collapse'
  | 'il_sp6_05_server_rack'
  | 'il_sp6_06_sabine_radio'
  | 'il_sp6_07_gangway_exit'
  | 'il_sp6_08_ironed_paper'

const INK = '#0D141A'
const BRASS = '#C89A5B'
const STEEL = '#3A4650'
const WINE = '#6B2F2C'

const BASE = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || "./").replace(/\/?$/, "/")
export const assetUrl = (path: string) => `${BASE}${path}`

/** 共用載圖：媒體清單有才發請求；onError 靜默改畫備援。 */
export function Ch6Img({ path, alt, className = '', style, fallback }: { path: string; alt: string; className?: string; style?: CSSProperties; fallback: ReactNode }) {
  const [bad, setBad] = useState(false)
  if (bad || !hasMedia(path)) return <>{fallback}</>
  return <img src={assetUrl(path)} alt={alt} className={className} style={style} draggable={false} onError={() => setBad(true)} />
}

function Svg({ children, bg = INK }: { children: ReactNode; bg?: string }) {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width="1600" height="900" fill={bg} />
      {children}
    </svg>
  )
}
const Figure = ({ x, y, s = 1, fill = '#0A0F14', op = 0.95, coat = false }: { x: number; y: number; s?: number; fill?: string; op?: number; coat?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={op}>
    <circle cx="0" cy="-150" r="26" fill={fill} />
    <path d={coat ? 'M-56 0 q4 -116 56 -122 q52 6 56 122 Z' : 'M-48 0 q2 -112 48 -118 q46 6 48 118 Z'} fill={fill} />
  </g>
)
const Rain = () => (
  <g opacity="0.18" stroke="#B9C4CC" strokeWidth="2">
    {Array.from({ length: 70 }, (_, i) => (
      <line key={i} x1={(i * 97) % 1600} y1={(i * 53) % 900} x2={((i * 97) % 1600) - 14} y2={((i * 53) % 900) + 46} />
    ))}
  </g>
)

/** A62 九號碼頭雨夜登船口：燈下的大衣剪影 */
function PierSvg() {
  return (
    <Svg bg="#0C1318">
      <rect x="760" y="80" width="840" height="520" fill="#141D24" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={800 + i * 86} y="160" width="52" height="30" fill="#E9D9B4" opacity={0.25 + (i % 3) * 0.12} />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={800 + i * 86} y="260" width="52" height="30" fill="#E9D9B4" opacity={0.18 + ((i + 1) % 3) * 0.1} />
      ))}
      <path d="M300 760 L900 420 L930 440 L340 790 Z" fill={STEEL} />
      {Array.from({ length: 7 }, (_, i) => (
        <circle key={i} cx={360 + i * 84} cy={735 - i * 48} r="7" fill="#F5E7C4" opacity="0.85" />
      ))}
      <rect x="0" y="760" width="1600" height="140" fill="#0A0F13" />
      <Figure x={620} y={612} s={1.05} coat />
      <path d="M560 470 L680 470 L740 760 L500 760 Z" fill="#F5E7C4" opacity="0.06" />
      <Rain />
    </Svg>
  )
}
/** A63 船長餐廳：水晶燈與長桌全員剪影 */
function CaptainsTableSvg({ empty = false }: { empty?: boolean }) {
  return (
    <Svg bg="#15110F">
      <rect x="0" y="0" width="1600" height="420" fill="#1B1714" />
      {[340, 800, 1260].map((x) => (
        <g key={x}>
          <line x1={x} y1="0" x2={x} y2="90" stroke={BRASS} strokeWidth="3" opacity="0.6" />
          <path d={`M${x - 90} 90 L${x + 90} 90 L${x + 50} 170 L${x - 50} 170 Z`} fill="#E9D9B4" opacity="0.22" />
          <circle cx={x} cy="140" r="150" fill="#E9D9B4" opacity="0.05" />
        </g>
      ))}
      {[180, 420, 1180, 1420].map((x) => (
        <rect key={x} x={x} y="120" width="120" height="200" fill="#26323C" opacity="0.55" />
      ))}
      <rect x="160" y="560" width="1280" height="40" rx="6" fill="#DCCFB4" opacity="0.8" />
      <rect x="160" y="600" width="1280" height="300" fill="#100D0B" />
      {Array.from({ length: 8 }, (_, i) => (
        <Figure key={i} x={250 + i * 160} y={570} s={0.78} op={empty && i % 3 === 1 ? 0.25 : 0.95} />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <circle key={i} cx={250 + i * 160} cy="548" r="9" fill={BRASS} opacity="0.5" />
      ))}
    </Svg>
  )
}
/** A64 門邊的寬肩剪影，臉轉向長桌 */
function KrollDoorSvg() {
  return (
    <Svg bg="#120F0E">
      <rect x="1060" y="80" width="360" height="820" fill="#1E1A17" />
      <rect x="1090" y="110" width="300" height="790" fill="#2A241F" />
      <path d="M1120 900 L1240 170 L1360 900 Z" fill="#E9D9B4" opacity="0.07" />
      <g transform="translate(1240 900) scale(1.9)">
        <circle cx="-6" cy="-310" r="34" fill="#080B0E" />
        <path d="M-92 0 q2 -230 86 -262 q88 26 92 262 Z" fill="#080B0E" />
      </g>
      <rect x="0" y="600" width="900" height="40" rx="6" fill="#DCCFB4" opacity="0.6" />
      {Array.from({ length: 5 }, (_, i) => (
        <Figure key={i} x={120 + i * 170} y={610} s={0.7} op={0.75} />
      ))}
    </Svg>
  )
}
/** A65 拍賣垮了：有人起身離席，主位的人摺起餐巾 */
function CollapseSvg() {
  return (
    <Svg bg="#15110F">
      <rect x="160" y="560" width="1280" height="40" rx="6" fill="#DCCFB4" opacity="0.75" />
      <rect x="160" y="600" width="1280" height="300" fill="#100D0B" />
      <Figure x={300} y={470} s={1.0} />
      <Figure x={560} y={570} s={0.78} op={0.5} />
      <Figure x={880} y={450} s={1.05} />
      <Figure x={1100} y={570} s={0.78} op={0.5} />
      <g transform="translate(1340 570) scale(0.86)">
        <circle cx="0" cy="-150" r="26" fill="#0A0F14" />
        <path d="M-48 0 q2 -112 48 -118 q46 6 48 118 Z" fill="#0A0F14" />
        <path d="M-30 -40 L30 -40 L22 -10 L-22 -10 Z" fill="#E9E1CF" opacity="0.85" />
      </g>
      <circle cx="800" cy="120" r="200" fill="#E9D9B4" opacity="0.05" />
      <path d="M1180 520 L1240 470 L1270 500" stroke={WINE} strokeWidth="6" fill="none" opacity="0.8" />
    </Svg>
  )
}
/** A66 機櫃 R-2：六顆硬碟的微小綠燈 */
function RackSvg() {
  return (
    <Svg bg="#0B1013">
      <rect x="560" y="80" width="480" height="760" rx="6" fill="#151C21" />
      {['A', 'B', 'C', 'D', 'E', 'F'].map((d, i) => (
        <g key={d}>
          <rect x="600" y={130 + i * 112} width="400" height="84" rx="4" fill="#1D262C" />
          <circle cx="960" cy={172 + i * 112} r="9" fill="#7FD9A0" opacity={i === 0 ? 0.95 : 0.5} />
          <text x="626" y={182 + i * 112} fill="#8E9BA3" fontSize="30" fontFamily="monospace">
            {d}
          </text>
        </g>
      ))}
      <Figure x={360} y={830} s={1.1} coat />
      <circle cx="960" cy="400" r="260" fill="#7FD9A0" opacity="0.03" />
    </Svg>
  )
}
/** A67 九層無線電室：三聯冷光螢幕與按著耳機的剪影 */
function SabineRadioSvg() {
  return (
    <Svg bg="#0A1016">
      <rect x="200" y="120" width="1200" height="640" rx="320" fill="#101820" />
      {[420, 720, 1020].map((x, i) => (
        <rect key={x} x={x} y="260" width="240" height="160" fill="#9FB7C9" opacity={0.18 + i * 0.05} />
      ))}
      <g transform="translate(800 760) scale(1.5)">
        <circle cx="0" cy="-150" r="26" fill="#05080B" />
        <path d="M-48 0 q2 -112 48 -118 q46 6 48 118 Z" fill="#05080B" />
        <path d="M18 -176 q22 6 22 30" stroke="#05080B" strokeWidth="12" fill="none" />
        <rect x="30" y="-150" width="10" height="80" fill="#05080B" />
      </g>
      <Rain />
    </Svg>
  )
}
/** A68 登船口的跳板收起、距碼頭半公尺，大衣剪影踏上雨夜碼頭 */
function GangwayExitSvg() {
  return (
    <Svg bg="#0C1318">
      <rect x="760" y="60" width="840" height="560" fill="#131B22" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={800 + i * 96} y="180" width="54" height="30" fill="#E9D9B4" opacity={0.22 + (i % 3) * 0.1} />
      ))}
      <path d="M820 520 L1040 640 L1030 660 L810 540 Z" fill={STEEL} />
      <rect x="0" y="700" width="1600" height="200" fill="#0A0F13" />
      <rect x="0" y="690" width="760" height="14" fill="#2A343C" />
      <Figure x={560} y={700} s={1.05} coat />
      <g opacity="0.5">
        <rect x="80" y="610" width="140" height="40" rx="10" fill="#1A232A" />
        <rect x="260" y="620" width="120" height="34" rx="10" fill="#1A232A" />
      </g>
      <path d="M0 620 q200 -60 400 0" stroke="#B9C4CC" strokeWidth="18" opacity="0.06" fill="none" />
      <Rain />
    </Svg>
  )
}
/** A69 七天後 2304 室：兩把椅子、燙平的報紙、一顆二十面骰 */
function IronedPaperSvg() {
  return (
    <Svg bg="#101820">
      <rect x="980" y="80" width="520" height="520" fill="#1A2630" />
      <Rain />
      <rect x="160" y="560" width="1100" height="30" rx="4" fill="#3A2D24" />
      <rect x="160" y="590" width="1100" height="310" fill="#120F0D" />
      <g transform="translate(520 500) rotate(-4)">
        <rect x="0" y="0" width="360" height="60" fill="#E6DECB" />
        {Array.from({ length: 5 }, (_, i) => (
          <rect key={i} x="20" y={10 + i * 9} width={300 - i * 30} height="3" fill="#8A8170" />
        ))}
      </g>
      <polygon points="1000,520 1030,500 1060,520 1052,552 1008,552" fill="#DCCFB4" opacity="0.85" />
      {[300, 1180].map((x) => (
        <g key={x}>
          <rect x={x} y="600" width="150" height="20" fill="#2A221C" />
          <rect x={x + 10} y="440" width="16" height="170" fill="#2A221C" />
          <rect x={x + 10} y="440" width="130" height="16" fill="#2A221C" />
        </g>
      ))}
    </Svg>
  )
}

const FALLBACK: Record<Ch6PlateId, () => ReactNode> = {
  il_sp6_01_pier_boarding: PierSvg,
  il_sp6_02_captains_table: () => <CaptainsTableSvg />,
  il_sp6_03_kroll_doorway: KrollDoorSvg,
  il_sp6_04_dinner_collapse: CollapseSvg,
  il_sp6_05_server_rack: RackSvg,
  il_sp6_06_sabine_radio: SabineRadioSvg,
  il_sp6_07_gangway_exit: GangwayExitSvg,
  il_sp6_08_ironed_paper: IronedPaperSvg,
}

type RainLevel = 'none' | 'light' | 'normal' | 'heavy'
export function Ch6PlateFallback({ id, rain = 'none' }: { id: Ch6PlateId; rain?: RainLevel }) {
  return (
    <div className="absolute inset-0 overflow-hidden" data-plate-fallback={id}>
      {FALLBACK[id]()}
      {rain !== 'none' && <NoirAtmosphereCanvas intensity={rain === 'heavy' ? 'heavy' : rain === 'light' ? 'light' : 'normal'} layer="all" />}
      <div className="pointer-events-none absolute bottom-1.5 right-2 font-mono text-[12px] text-[#8FA1AB]/45">待入庫 {id}.webp</div>
    </div>
  )
}

/** 16:9 敘事插畫：緩慢推近（Ken Burns），可疊雨。 */
export function Ch6Plate({ id, className = '', kenBurns = 0.04, rain = 'none', children }: { id: Ch6PlateId; className?: string; kenBurns?: number; rain?: RainLevel; children?: ReactNode }) {
  return (
    <div className={`${/\babsolute\b/.test(className) ? "" : "relative "}overflow-hidden bg-[#0D141A] ${className}`} data-plate={id}>
      <motion.div className="absolute inset-0" initial={{ scale: 1 }} animate={{ scale: 1 + kenBurns }} transition={{ duration: 14, ease: 'linear' }}>
        <Ch6Img
          path={`assets/illustrations/${id}.webp`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          fallback={<Ch6PlateFallback id={id} rain={rain} />}
        />
      </motion.div>
      {rain !== 'none' && hasMedia(`assets/illustrations/${id}.webp`) && <NoirAtmosphereCanvas intensity={rain === 'heavy' ? 'heavy' : rain === 'light' ? 'light' : 'normal'} layer="all" />}
      {children}
    </div>
  )
}

// ----------------------------------------------------------------- 肖像
export type Ch6PortraitId = 'selwyn' | 'kroll' | 'roche' | 'vanderbilt' | 'dask' | 'pell' | 'andre' | 'milo' | 'rainer' | 'fink' | 'teodor_phone' | 'sabine'
const MONO: Record<Ch6PortraitId, { name: string; role: string; ink: string; bg: string }> = {
  selwyn: { name: '塞爾溫上校', role: '資深買家', ink: '#3E4448', bg: '#14191D' },
  kroll: { name: '克羅爾', role: '子午線號保全主管', ink: '#3A3A38', bg: '#151614' },
  roche: { name: '羅許', role: '船東', ink: '#4A3E36', bg: '#1A1512' },
  vanderbilt: { name: '范德堡夫人', role: '北海承保人協會', ink: '#4A4856', bg: '#151822' },
  dask: { name: '達斯克少校', role: '軍方買家', ink: '#3A4238', bg: '#121A16' },
  pell: { name: '佩爾', role: '新創情報公司執行長', ink: '#4A4036', bg: '#1A1712' },
  andre: { name: '安德烈', role: '侍酒師', ink: '#463E3A', bg: '#161412' },
  milo: { name: '米洛', role: '技術支援', ink: '#3E4A52', bg: '#121A20' },
  rainer: { name: '賴納', role: '第四處處長', ink: '#40464E', bg: '#131920' },
  fink: { name: '芬克', role: '內部審查', ink: '#45403A', bg: '#171512' },
  teodor_phone: { name: '提奧多', role: '前任搭檔', ink: '#3E4650', bg: '#121820' },
  sabine: { name: '海爾', role: '羅許的首席分析師', ink: '#3E4A58', bg: '#131B24' },
}
export function Ch6Portrait({ id, className = '' }: { id: Ch6PortraitId; className?: string }) {
  const m = MONO[id]
  return (
    <Ch6Img
      path={`assets/portraits/portrait_${id}.webp`}
      alt={m.name}
      className={`object-cover object-[50%_20%] ${className}`}
      fallback={
        <div className={`relative overflow-hidden ${className}`} style={{ background: m.bg }} data-portrait-fallback={id}>
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
            <circle cx="50" cy="42" r={id === 'kroll' ? 17 : 15} fill={m.ink} />
            <path d={id === 'kroll' ? 'M10 100 q4 -38 40 -40 q36 2 40 40 Z' : 'M18 100 q4 -36 32 -38 q28 2 32 38 Z'} fill={m.ink} />
            {id === 'selwyn' && <path d="M38 62 L50 70 L62 62 L62 72 L38 72 Z" fill="#262B2F" />}
          </svg>
        </div>
      }
    />
  )
}
export const portraitName = (id: Ch6PortraitId) => MONO[id].name
export const portraitRole = (id: Ch6PortraitId) => MONO[id].role

/** 6E 海爾切入頻道：冷灰細框＋空白名牌，不畫任何入侵特效 */
export function SabineBlankFrame({ compact = false, speaking = false }: { compact?: boolean; speaking?: boolean }) {
  return (
    <motion.div
      className="relative w-full shrink-0 bg-[#1A2026] p-1.5 pb-2 shadow-[0_12px_28px_rgba(0,0,0,0.62)] ring-1 ring-[#8A9095]/50"
      initial={{ opacity: 0 }}
      animate={{ opacity: speaking ? 1 : 0.86 }}
      transition={{ duration: 0.6 }}
      data-testid="sabine-blank-frame"
    >
      <motion.div className="relative w-full overflow-hidden bg-[#232A30]" animate={{ height: compact ? 'clamp(124px, 20vh, 186px)' : 'clamp(182px, 31vh, 256px)' }} transition={{ duration: 0.38 }}>
        <div className="absolute inset-3 ring-1 ring-[#8A9095]/25" />
      </motion.div>
      <div className="mt-1.5 flex items-baseline justify-between px-1">
        <span className="inline-block h-3 w-20 bg-[#2C343B]" aria-label="空白名牌" />
        <span className="font-mono text-[12px] tracking-[0.2em] text-[#8A9095]/70">{speaking ? '頻道開啟' : ''}</span>
      </div>
    </motion.div>
  )
}

/** 右欄通用人物相紙（非奧斯卡說話者） */
export function SpeakerCard({ id, compact = false, note }: { id: Ch6PortraitId; compact?: boolean; note?: string }) {
  return (
    <div className="paper-sheet relative w-full shrink-0 p-1.5 pb-2 shadow-[0_12px_28px_rgba(0,0,0,0.62)]" data-testid={`speaker-card-${id}`}>
      <motion.div className="relative w-full overflow-hidden bg-[#111A22]" animate={{ height: compact ? 'clamp(124px, 20vh, 186px)' : 'clamp(182px, 31vh, 256px)' }} transition={{ duration: 0.38 }}>
        <Ch6Portrait id={id} className="absolute inset-0 h-full w-full" />
      </motion.div>
      <div className="mt-1.5 flex items-baseline justify-between px-1">
        <span className="font-serif-tc text-[12px] font-bold tracking-[0.28em] text-[#262E36]">{portraitName(id)}</span>
        <span className="font-serif-tc text-[12px] tracking-[0.16em] text-[#665C50]">{note ?? portraitRole(id)}</span>
      </div>
    </div>
  )
}
