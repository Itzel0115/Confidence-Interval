/* CH5 Wave 10 插畫 A54 到 A59 與配角肖像：
   有圖（media_manifest 判定）就以 BASE_URL 相對路徑載入，載入失敗 onError 靜默降級；
   圖檔未到位時以深色紙感 SVG 版畫備援（零 404、零 console 錯誤），到位後重新掃描清單即自動亮起。 */
import { motion } from 'framer-motion'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { NoirAtmosphereCanvas } from '../../components/Comic'
import { ASSET, MediaImage, hasMedia } from '../../components/Media'
import { BASE } from './data'

export type Ch5PlateId =
  | 'il_sp5_01_laundry_quiet'
  | 'il_sp5_02_blue_thumb'
  | 'il_sp5_03_car_outside'
  | 'il_sp5_04_canal_umbrella'
  | 'il_sp5_05_night_shift'
  | 'il_sp5_06_laundry_window'

export const PLATE_ZH: Record<Ch5PlateId, string> = {
  il_sp5_01_laundry_quiet: '白鴿洗衣店・深夜',
  il_sp5_02_blue_thumb: '藍廳・牌頂的拇指',
  il_sp5_03_car_outside: '對街的深色轎車',
  il_sp5_04_canal_umbrella: '運河步道・黑傘',
  il_sp5_05_night_shift: '投幣洗衣店・隔一台',
  il_sp5_06_laundry_window: '二樓窗口・港口三煙囪',
}

const INK = '#0D141A'
const AMBER = '#D79563'
const WINE = '#7A2926'

function Svg({ children, bg = INK }: { children: ReactNode; bg?: string }) {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width="1600" height="900" fill={bg} />
      {children}
    </svg>
  )
}
const Figure = ({ x, y, s = 1, fill = '#0A0F14', op = 0.95 }: { x: number; y: number; s?: number; fill?: string; op?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={op}>
    <circle cx="0" cy="-150" r="26" fill={fill} />
    <path d="M-48 0 q2 -112 48 -118 q46 6 48 118 Z" fill={fill} />
  </g>
)
const Car = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-210" y="-70" width="420" height="80" rx="26" fill="#161C22" />
    <path d="M-130 -70 L-90 -128 L95 -128 L140 -70 Z" fill="#1B232A" />
    <path d="M-112 -74 L-82 -118 L0 -118 L0 -74 Z" fill="#2A3640" opacity="0.7" />
    <path d="M10 -74 L10 -118 L86 -118 L118 -74 Z" fill="#2A3640" opacity="0.7" />
    <circle cx="-130" cy="14" r="28" fill="#07090C" />
    <circle cx="130" cy="14" r="28" fill="#07090C" />
    <circle cx="200" cy="-40" r="8" fill="#E9D9B4" opacity="0.35" />
  </g>
)
const Laundry = ({ lit = true }: { lit?: boolean }) => (
  <g>
    <rect x="420" y="120" width="760" height="560" fill="#1A2229" />
    <rect x="470" y="170" width="300" height="190" fill={lit ? AMBER : '#2A3640'} opacity={lit ? 0.55 : 0.6} />
    <rect x="830" y="170" width="300" height="190" fill="#2A3640" opacity="0.6" />
    <rect x="420" y="420" width="760" height="260" fill="#121A20" />
    <rect x="470" y="460" width="660" height="180" fill="#E9D9B4" opacity="0.08" />
    <rect x="420" y="392" width="760" height="24" fill={WINE} opacity="0.7" />
  </g>
)

function LaundryQuiet() {
  return (
    <Svg bg="#0E151B">
      <Laundry />
      <Figure x={560} y={350} s={0.7} fill="#3A2A22" op={0.8} />
      <rect x="0" y="680" width="1600" height="220" fill="#0A1014" />
      {Array.from({ length: 14 }, (_, i) => (
        <rect key={i} x={i * 120} y={760 + (i % 3) * 30} width="80" height="4" fill="#3C464A" opacity="0.45" />
      ))}
    </Svg>
  )
}
function BlueThumb() {
  return (
    <Svg bg="#101A24">
      <ellipse cx="800" cy="980" rx="1100" ry="520" fill="#1E3A3A" />
      <circle cx="800" cy="120" r="260" fill={AMBER} opacity="0.08" />
      <rect x="640" y="520" width="200" height="280" rx="12" fill="#E3DAC7" transform="rotate(-8 740 660)" />
      <rect x="660" y="500" width="200" height="280" rx="12" fill="#D6CCB6" transform="rotate(-4 760 640)" />
      <path d="M900 470 q90 -30 160 20 q30 40 -10 70 q-90 20 -160 -10 Z" fill="#2A1E1A" />
      <path d="M800 500 q60 -40 110 -20 q20 30 -10 50 q-50 10 -100 -5 Z" fill="#33241E" />
    </Svg>
  )
}
function CarOutside() {
  return (
    <Svg bg="#0C1318">
      <rect x="0" y="560" width="1600" height="340" fill="#0A1014" />
      <rect x="0" y="0" width="1600" height="90" fill="#141C22" />
      <rect x="0" y="0" width="90" height="900" fill="#141C22" />
      <rect x="1510" y="0" width="90" height="900" fill="#141C22" />
      <Car x={820} y={640} s={1.1} />
      <Figure x={760} y={600} s={0.45} fill="#05080B" />
      <circle cx="1240" cy="300" r="90" fill={AMBER} opacity="0.06" />
    </Svg>
  )
}
function CanalUmbrella() {
  return (
    <Svg bg="#0B1218">
      <rect x="0" y="520" width="1600" height="380" fill="#0B1A22" />
      <path d="M0 520 L1600 470 L1600 520 L0 560 Z" fill="#26313A" />
      <Figure x={980} y={520} s={0.55} fill="#06090C" />
      <g transform="translate(520 470)">
        <path d="M-90 0 q90 -90 180 0 Z" fill="#06090C" />
        <rect x="-3" y="0" width="6" height="80" fill="#06090C" />
        <Figure x={0} y={150} s={0.5} fill="#06090C" />
      </g>
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={i * 170 + 40} y={600 + (i % 2) * 40} width="90" height="3" fill={AMBER} opacity="0.18" />
      ))}
    </Svg>
  )
}
function NightShift() {
  return (
    <Svg bg="#121A20">
      <rect x="0" y="0" width="1600" height="900" fill="#E9D9B4" opacity="0.04" />
      {[260, 620, 980].map((x) => (
        <g key={x}>
          <rect x={x} y="300" width="300" height="340" fill="#2A3640" />
          <circle cx={x + 150} cy="450" r="96" fill="#111820" />
          <circle cx={x + 150} cy="450" r="70" fill="#E9D9B4" opacity="0.08" />
        </g>
      ))}
      <Figure x={410} y={760} s={1.05} fill="#0B1016" />
      <Figure x={1130} y={760} s={1.05} fill="#0B1016" />
      <rect x="760" y="770" width="46" height="26" fill={WINE} opacity="0.85" />
      <rect x="0" y="760" width="1600" height="140" fill="#0D1318" />
    </Svg>
  )
}
function LaundryWindow() {
  return (
    <Svg bg="#0B1116">
      <rect x="200" y="80" width="1200" height="660" fill="#16202A" />
      <rect x="260" y="130" width="1080" height="560" fill="#1D2A36" />
      {[860, 980, 1100].map((x, i) => (
        <rect key={x} x={x} y={250 + i * 6} width="44" height="260" fill="#0E151B" />
      ))}
      <rect x="260" y="510" width="1080" height="180" fill="#0E151B" />
      <Car x={520} y={640} s={0.42} />
      <rect x="796" y="130" width="8" height="560" fill="#0A0F14" />
      <rect x="260" y="406" width="1080" height="8" fill="#0A0F14" />
      <Figure x={560} y={900} s={2.2} fill="#06090C" />
      <circle cx="600" cy="250" r="160" fill={AMBER} opacity="0.05" />
    </Svg>
  )
}

const FALLBACK: Record<Ch5PlateId, () => ReactNode> = {
  il_sp5_01_laundry_quiet: LaundryQuiet,
  il_sp5_02_blue_thumb: BlueThumb,
  il_sp5_03_car_outside: CarOutside,
  il_sp5_04_canal_umbrella: CanalUmbrella,
  il_sp5_05_night_shift: NightShift,
  il_sp5_06_laundry_window: LaundryWindow,
}

export function Ch5PlateFallback({ id }: { id: Ch5PlateId }) {
  return (
    <div className="absolute inset-0 overflow-hidden" data-plate-fallback={id}>
      {FALLBACK[id]()}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(70% 70% at 50% 40%, transparent 40%, rgba(6,10,14,0.7) 100%)' }} />
    </div>
  )
}

/** 16:9 敘事插畫：object-cover＋緩慢推鏡；rain 疊加既有雨霧層 */
export function Ch5Plate({ id, className = '', kenBurns = 0.04, rain = 'none', position = '50% 50%' }: { id: Ch5PlateId; className?: string; kenBurns?: number; rain?: 'none' | 'light' | 'normal' | 'heavy'; position?: string }) {
  const path = ASSET.illustration(id)
  const [failed, setFailed] = useState(false)
  const show = hasMedia(path) && !failed
  return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? '' : 'relative '}overflow-hidden bg-[#0D141A] ${className}`} data-plate={id} data-plate-live={show ? 1 : 0}>
      {show ? (
        <motion.img
          src={`${BASE}${path}`}
          alt={PLATE_ZH[id]}
          draggable={false}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: position }}
          initial={{ scale: 1 + kenBurns }}
          animate={{ scale: 1 }}
          transition={{ duration: 14, ease: 'linear' }}
        />
      ) : (
        <motion.div className="absolute inset-0" initial={{ scale: 1 + kenBurns }} animate={{ scale: 1 }} transition={{ duration: 14, ease: 'linear' }}>
          <Ch5PlateFallback id={id} />
        </motion.div>
      )}
      {rain !== 'none' && <NoirAtmosphereCanvas intensity={rain === 'heavy' ? 'heavy' : rain === 'light' ? 'light' : 'normal'} layer="all" />}
    </div>
  )
}

/* ----------------------------------------------------------------- 配角相紙（右欄主相框） */
export type Ch5Who = 'MILO' | 'RAINER' | 'FINK' | 'TEODOR' | 'VERA'
const WHO: Record<Ch5Who, { name: string; role: string; path: string }> = {
  MILO: { name: '米洛', role: '技術官・2304 室', path: ASSET.portraitById('milo') },
  RAINER: { name: '賴納', role: '處長', path: ASSET.portraitById('rainer') },
  FINK: { name: '芬克', role: '內部審查官', path: ASSET.portraitById('fink') },
  TEODOR: { name: '提奧多', role: '醫院病房・電話', path: ASSET.portraitById('teodor_phone') },
  VERA: { name: '艾達', role: '分析師', path: ASSET.bust('ada', 'calm') },
}
export function SidePortrait({ who, compact }: { who: Ch5Who; compact: boolean }) {
  const w = WHO[who]
  return (
    <motion.div className="paper-sheet relative w-full shrink-0 p-1.5 pb-2 shadow-[0_12px_28px_rgba(0,0,0,0.62)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} data-testid="ch5-side-portrait" data-who={who}>
      <motion.div className="relative w-full overflow-hidden bg-[#111A22]" animate={{ height: compact ? 'clamp(124px, 20vh, 186px)' : 'clamp(182px, 31vh, 256px)' }} transition={{ duration: 0.38 }}>
        <MediaImage
          path={w.path}
          alt={w.name}
          className="h-full w-full object-cover object-[50%_20%]"
          fallback={
            <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
              <rect width="100" height="100" fill="#131B24" />
              <circle cx="50" cy="40" r="15" fill="#3E4A58" />
              <path d="M18 100 q4 -36 32 -38 q28 2 32 38 Z" fill="#3E4A58" />
            </svg>
          }
        />
      </motion.div>
      <div className="mt-1.5 flex items-baseline justify-between px-1">
        <span className="font-serif-tc text-[12px] font-bold tracking-[0.28em] text-[#262E36]">{w.name}</span>
        <span className="font-serif-tc text-[12px] tracking-[0.16em] text-[#665C50]">{w.role}</span>
      </div>
    </motion.div>
  )
}
