// CH3 插畫 A37–A43 與肖像 A34–A36 的優雅佔位：實繪入庫前以手繪感 SVG 版畫呈現（零 404），入庫後由 MediaImage／LivingComicFrame 自動換上實圖。
// 另含本章共用的潮線牌面（紙牌＋花色字，不用任何圖示字元）。
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { LivingComicFrame, NoirAtmosphereCanvas } from '../../components/Comic'
import type { Region } from '../../components/Comic'
import { ASSET, MediaImage } from '../../components/Media'

export type Ch3PlateId =
  | 'il_sp3_01_main_hall'
  | 'il_sp3_02_eight_nine'
  | 'il_sp3_03_roche_door_crimson'
  | 'il_sp3_03_roche_door_navy'
  | 'il_sp3_04_blue_room'
  | 'il_sp3_05_lady_chip'
  | 'il_sp3_06_deck_night'

const INK = '#0D141A'
const FELT = '#1F3A30'
const FELT_HI = '#2C4E40'
const PAPER = '#DBD3C3'
const WINE = '#6B2F2C'
const BRASS = '#C89A5B'
const NAVY = '#1B2A44'

function Svg({ children, bg = INK }: { children: ReactNode; bg?: string }) {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width="1600" height="900" fill={bg} />
      {children}
    </svg>
  )
}

function SvgCard({ x, y, r, s, rot = 0, w = 120, faceDown = false }: { x: number; y: number; r: number; s: string; rot?: number; w?: number; faceDown?: boolean }) {
  const h = w * 1.42
  return (
    <g transform={`rotate(${rot} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x + 6} y={y + 8} width={w} height={h} rx={8} fill="#000" opacity="0.35" />
      <rect x={x} y={y} width={w} height={h} rx={8} fill={faceDown ? WINE : PAPER} />
      {faceDown ? (
        <rect x={x + 10} y={y + 10} width={w - 20} height={h - 20} rx={4} fill="none" stroke={BRASS} strokeOpacity="0.5" strokeWidth="2" />
      ) : (
        <>
          <text x={x + w / 2} y={y + h * 0.62} textAnchor="middle" fill="#1D252D" fontSize={w * 0.62} fontFamily="serif" fontWeight="bold">
            {r}
          </text>
          <text x={x + 12} y={y + 30} fill={WINE} fontSize={w * 0.2} fontFamily="serif">
            {s}
          </text>
        </>
      )}
    </g>
  )
}

/** A37 大賭廳五號桌俯角：綠絨、潮線刻度、籌碼塔與見習發牌員的手。 */
function MainHallSvg() {
  return (
    <Svg bg="#101A16">
      <defs>
        <radialGradient id="p37lamp" cx="0.5" cy="0.45" r="0.62">
          <stop offset="0" stopColor="#E9D9B4" stopOpacity="0.28" />
          <stop offset="1" stopColor="#101A16" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="800" cy="500" rx="720" ry="360" fill={FELT} />
      <ellipse cx="800" cy="500" rx="690" ry="335" fill="none" stroke={BRASS} strokeOpacity="0.35" strokeWidth="3" />
      <rect width="1600" height="900" fill="url(#p37lamp)" />
      {/* 潮線刻度：1–9 */}
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <rect x={380 + i * 96} y={352} width="70" height="40" fill="none" stroke={PAPER} strokeOpacity="0.25" />
          <text x={415 + i * 96} y={380} textAnchor="middle" fill={PAPER} fillOpacity="0.45" fontSize="24" fontFamily="serif">
            {i + 1}
          </text>
        </g>
      ))}
      <text x="800" y="320" textAnchor="middle" fill={BRASS} fillOpacity="0.55" fontSize="26" fontFamily="serif" letterSpacing="18">
        潮　線
      </text>
      <SvgCard x={700} y={440} r={0} s="" faceDown rot={-3} w={110} />
      <SvgCard x={840} y={432} r={0} s="" faceDown rot={4} w={110} />
      {/* 籌碼塔 */}
      {[
        [470, 600, WINE],
        [520, 615, '#3E4A52'],
        [1100, 610, BRASS],
        [1150, 590, WINE],
      ].map(([x, y, c], i) => (
        <g key={i}>
          {Array.from({ length: 6 + i }, (_, k) => (
            <ellipse key={k} cx={x as number} cy={(y as number) - k * 9} rx="34" ry="12" fill={c as string} stroke="#0D141A" strokeOpacity="0.5" />
          ))}
        </g>
      ))}
      {/* 見習發牌員的手（剪影） */}
      <path d="M760 160 q30 120 60 150 q30 18 52 -8 q-20 -40 -16 -150 Z" fill="#2A221E" opacity="0.9" />
      <path d="M820 306 q16 10 32 6" stroke="#8A7563" strokeWidth="4" fill="none" opacity="0.6" />
    </Svg>
  )
}

/** A38 八上面的九：綠絨上一張 8，一隻手翻開 9，桌邊一圈人影。 */
function EightNineSvg({ flipped }: { flipped: boolean }) {
  return (
    <Svg bg="#0B1410">
      <ellipse cx="800" cy="520" rx="760" ry="420" fill={FELT} />
      <ellipse cx="800" cy="520" rx="420" ry="230" fill={FELT_HI} opacity="0.5" />
      {Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI * (1.08 + (i / 10) * 0.84)
        const x = 800 + Math.cos(a) * 690
        const y = 520 + Math.sin(a) * 380
        return <circle key={i} cx={x} cy={y} r={58 + (i % 3) * 8} fill="#0A0F0C" opacity="0.85" />
      })}
      <SvgCard x={600} y={420} r={8} s="鐘" rot={-5} w={150} />
      {flipped ? <SvgCard x={830} y={408} r={9} s="鑰" rot={6} w={150} /> : <SvgCard x={830} y={408} r={0} s="" faceDown rot={6} w={150} />}
      <path d="M1000 300 q-20 90 -60 130 q-20 20 -50 10 l20 -40 q30 -30 40 -110 Z" fill="#2A221E" opacity="0.92" />
    </Svg>
  )
}

/** A39／A40 藍廳門口的羅許：拉開的深藍門、門縫的光、兩個剪影，奧斯卡的領帶色。 */
function RocheDoorSvg({ tone }: { tone: 'crimson' | 'navy' }) {
  const tie = tone === 'navy' ? '#26385A' : '#7A2926'
  return (
    <Svg bg="#0C1117">
      <rect x="0" y="0" width="1600" height="900" fill="#121A22" />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={i * 170} y={0} width="2" height="900" fill="#1C2630" />
      ))}
      {/* 門與門縫光 */}
      <rect x="880" y="120" width="420" height="700" fill={NAVY} />
      <rect x="880" y="120" width="420" height="700" fill="none" stroke={BRASS} strokeOpacity="0.4" strokeWidth="4" />
      <path d="M880 120 L800 160 L800 800 L880 820 Z" fill="#E9D9B4" opacity="0.22" />
      <text x="1090" y="200" textAnchor="middle" fill={BRASS} fillOpacity="0.6" fontSize="30" fontFamily="serif" letterSpacing="14">
        藍廳
      </text>
      {/* 羅許：高、扶著門把 */}
      <g opacity="0.95">
        <circle cx="1010" cy="330" r="46" fill="#0A0E12" />
        <path d="M940 820 L960 400 q50 -30 100 0 L1080 820 Z" fill="#0A0E12" />
        <path d="M1060 520 l50 6" stroke="#0A0E12" strokeWidth="22" strokeLinecap="round" />
      </g>
      {/* 奧斯卡：近景、半側 */}
      <g>
        <circle cx="520" cy="360" r="62" fill="#151C22" />
        <path d="M390 900 L420 470 q100 -50 200 0 L650 900 Z" fill="#151C22" />
        <path d="M512 470 l-12 140 l20 20 l20 -20 l-12 -140 Z" fill={tie} />
      </g>
    </Svg>
  )
}

/** A41 藍廳對潮遠景：深藍牆面、單桌、吊燈、兩個人與發牌員。 */
function BlueRoomSvg() {
  return (
    <Svg bg="#0E1626">
      <defs>
        <radialGradient id="p41lamp" cx="0.5" cy="0.2" r="0.7">
          <stop offset="0" stopColor="#E9D9B4" stopOpacity="0.32" />
          <stop offset="1" stopColor="#0E1626" stopOpacity="0" />
        </radialGradient>
      </defs>
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={i * 200 + 40} y={60} width="140" height="420" fill="none" stroke="#2A3A58" strokeWidth="3" />
      ))}
      <rect width="1600" height="900" fill="url(#p41lamp)" />
      <ellipse cx="800" cy="620" rx="520" ry="170" fill="#1C3A4A" />
      <ellipse cx="800" cy="620" rx="500" ry="156" fill="none" stroke={BRASS} strokeOpacity="0.35" strokeWidth="3" />
      {/* 吊燈 */}
      <path d="M800 0 L800 90" stroke={BRASS} strokeOpacity="0.5" strokeWidth="3" />
      <ellipse cx="800" cy="110" rx="90" ry="22" fill={BRASS} opacity="0.45" />
      {/* 努兒（中）、夫人（右）、奧斯卡（左背影） */}
      <g fill="#070B12">
        <circle cx="800" cy="390" r="36" />
        <path d="M740 560 L760 430 q40 -24 80 0 L860 560 Z" />
        <circle cx="1170" cy="470" r="40" />
        <path d="M1100 640 L1120 520 q50 -28 100 0 L1240 640 Z" />
        <circle cx="430" cy="500" r="52" />
        <path d="M330 900 L360 580 q70 -40 140 0 L530 900 Z" />
      </g>
      <SvgCard x={770} y={580} r={0} s="" faceDown w={64} />
    </Svg>
  )
}

/** A42 范德堡夫人立轉籌碼：戴戒指的手、綠絨上旋轉的籌碼（旋轉由動態層負責）。 */
function LadyChipSvg() {
  return (
    <Svg bg="#0B1410">
      <rect width="1600" height="900" fill={FELT} />
      <ellipse cx="800" cy="560" rx="520" ry="200" fill={FELT_HI} opacity="0.4" />
      <path d="M1180 260 q-120 80 -230 190 q-30 40 0 60 q60 10 140 -60 q90 -80 160 -110 Z" fill="#3A2D28" />
      <circle cx="1000" cy="455" r="16" fill="none" stroke={BRASS} strokeWidth="7" />
      <ellipse cx="800" cy="640" rx="150" ry="22" fill="#000" opacity="0.35" />
    </Svg>
  )
}

/** A43 甲板夜景照片：欄杆、霧、碼頭燈。 */
function DeckNightSvg() {
  return (
    <Svg bg="#0B1218">
      <rect width="1600" height="560" fill="#13202A" />
      {Array.from({ length: 22 }, (_, i) => (
        <circle key={i} cx={60 + i * 72} cy={520 + ((i * 29) % 14)} r={2 + (i % 3)} fill="#C8A679" opacity={0.25 + (i % 4) * 0.1} />
      ))}
      <rect x="0" y="560" width="1600" height="340" fill="#0A1015" />
      <path d="M0 640 L1600 600" stroke="#4A5A66" strokeWidth="8" />
      <path d="M0 700 L1600 660" stroke="#3A4852" strokeWidth="5" />
      {Array.from({ length: 14 }, (_, i) => (
        <rect key={i} x={i * 120} y={600 - i * 2.5} width="7" height="200" fill="#3A4852" />
      ))}
      <ellipse cx="800" cy="420" rx="900" ry="120" fill="#8FA1AB" opacity="0.08" />
    </Svg>
  )
}

const FALLBACK: Record<Ch3PlateId, (o: { step: number }) => ReactNode> = {
  il_sp3_01_main_hall: () => <MainHallSvg />,
  il_sp3_02_eight_nine: ({ step }) => <EightNineSvg flipped={step >= 1} />,
  il_sp3_03_roche_door_crimson: () => <RocheDoorSvg tone="crimson" />,
  il_sp3_03_roche_door_navy: () => <RocheDoorSvg tone="navy" />,
  il_sp3_04_blue_room: () => <BlueRoomSvg />,
  il_sp3_05_lady_chip: () => <LadyChipSvg />,
  il_sp3_06_deck_night: () => <DeckNightSvg />,
}

export function Ch3PlateFallback({ id, step = 0, rain = 'none' }: { id: Ch3PlateId; step?: number; rain?: 'none' | 'light' | 'normal' | 'heavy' }) {
  return (
    <div className="relative h-full w-full overflow-hidden" data-plate-fallback={id}>
      {FALLBACK[id]({ step })}
      {rain !== 'none' && <NoirAtmosphereCanvas intensity={rain === 'heavy' ? 'heavy' : rain === 'light' ? 'light' : 'normal'} layer="all" />}
      <div className="pointer-events-none absolute bottom-1.5 right-2 font-mono text-[9.5px] text-[#8FA1AB]/45">待入庫 {id}.webp</div>
    </div>
  )
}

export function Ch3Plate({ id, className = '', crop, kenBurns = 0.04, rain = 'none', step = 0 }: { id: Ch3PlateId; className?: string; crop?: Region; kenBurns?: number; rain?: 'none' | 'light' | 'normal' | 'heavy'; step?: number }) {
  return (
    <LivingComicFrame
      src={ASSET.illustration(id)}
      crop={crop}
      rain={rain}
      kenBurns={kenBurns}
      className={className}
      fallback={<Ch3PlateFallback id={id} rain={rain} step={step} />}
    />
  )
}

// ----------------------------------------------------------------- 肖像 A34–A36
const MONO: Record<'vanderbilt' | 'roche' | 'noor', { name: string; role: string; ink: string; bg: string }> = {
  vanderbilt: { name: '范德堡夫人', role: '北海承保人協會・七十一歲', ink: '#4A5470', bg: '#141C2C' },
  roche: { name: '羅許', role: '船東', ink: '#3A3F46', bg: '#11161C' },
  noor: { name: '努兒', role: '藍廳發牌員', ink: '#3E5260', bg: '#121B24' },
}
export function Ch3Portrait({ id, className = '', showLabel = false }: { id: 'vanderbilt' | 'roche' | 'noor'; className?: string; showLabel?: boolean }) {
  const m = MONO[id]
  return (
    <MediaImage
      path={ASSET.portraitById(id)}
      alt={m.name}
      className={`object-cover ${className}`}
      fallback={
        <div className={`relative flex items-center justify-center overflow-hidden ${className}`} style={{ background: m.bg }} data-portrait-fallback={id}>
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
            {id === 'vanderbilt' && <path d="M30 34 q20 -26 40 0 q4 16 -4 24 q-16 -8 -32 0 q-8 -8 -4 -24 Z" fill="#8A8E98" opacity="0.55" />}
            <circle cx="50" cy="42" r="16" fill={m.ink} opacity="0.9" />
            <path d="M16 100 q4 -36 34 -38 q30 2 34 38 Z" fill={m.ink} opacity="0.9" />
            {id === 'vanderbilt' && <circle cx="50" cy="66" r="3" fill={BRASS} opacity="0.8" />}
          </svg>
          {showLabel && <span className="relative mt-[60%] font-serif-tc text-[10.5px] tracking-[0.2em] text-[#E4DFD4]/85">{m.name}</span>}
        </div>
      }
    />
  )
}
export const PORTRAIT_ROLE = (id: keyof typeof MONO) => MONO[id].role

// ----------------------------------------------------------------- 潮線牌面
export function TideCard({ r, s, size = 'md', dim = false, hidden = false, glow = false, testid }: { r?: number; s?: string; size?: 'sm' | 'md' | 'lg'; dim?: boolean; hidden?: boolean; glow?: boolean; testid?: string }) {
  const box = size === 'lg' ? 'h-[74px] w-[52px] text-[34px]' : size === 'sm' ? 'h-[34px] w-[24px] text-[15px]' : 'h-[52px] w-[37px] text-[24px]'
  return (
    <motion.div
      className={`relative flex shrink-0 items-center justify-center font-serif-tc font-bold leading-none ${box}`}
      style={{
        background: hidden ? WINE : PAPER,
        color: '#1D252D',
        opacity: dim ? 0.35 : 1,
        boxShadow: glow ? `0 0 0 2px ${BRASS}, 0 6px 14px rgba(0,0,0,0.5)` : '0 4px 10px rgba(0,0,0,0.45)',
        borderRadius: 4,
      }}
      initial={{ rotateY: 80, opacity: 0 }}
      animate={{ rotateY: 0, opacity: dim ? 0.35 : 1 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      data-testid={testid}
    >
      {hidden ? <span className="text-[#C89A5B]/70" style={{ fontSize: '0.55em' }}>?</span> : r}
      {!hidden && s && (
        <span className="absolute left-[3px] top-[2px] font-normal text-[#6B2F2C]" style={{ fontSize: size === 'sm' ? 8 : size === 'lg' ? 13 : 10 }}>
          {s}
        </span>
      )}
    </motion.div>
  )
}
