// CH2 插畫 A18–A22 與配角頭像 A15–A17 的優雅佔位：實繪入庫前以手繪感 SVG 版畫呈現（零 404），入庫後由 MediaImage 自動換上實圖。
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { LivingComicFrame, NoirAtmosphereCanvas } from '../../components/Comic'
import type { Region } from '../../components/Comic'
import { ASSET, MediaImage } from '../../components/Media'

export type Ch2PlateId = 'il_sp2_01_meridian_ship' | 'il_sp2_02_briefing_desk' | 'il_sp2_03_drawer_dice' | 'il_sp2_04_tie_crimson' | 'il_sp2_05_tie_navy'

const INK = '#0D141A'
const PAPER = '#DBD3C3'
const WINE = '#6B2F2C'
const BRASS = '#C89A5B'

function Svg({ children, bg = INK }: { children: ReactNode; bg?: string }) {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width="1600" height="900" fill={bg} />
      {children}
    </svg>
  )
}

/** A18 九號碼頭・子午線號：三支煙囪，最右一支不冒煙（是裝飾）。 */
function ShipSvg() {
  return (
    <Svg>
      <defs>
        <linearGradient id="p18sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B1218" />
          <stop offset="0.62" stopColor="#1B2A35" />
          <stop offset="1" stopColor="#0E161D" />
        </linearGradient>
        <radialGradient id="p18glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={BRASS} stopOpacity="0.55" />
          <stop offset="1" stopColor={BRASS} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#p18sky)" />
      {/* 遠岸燈 */}
      {Array.from({ length: 26 }, (_, i) => (
        <circle key={i} cx={40 + i * 61} cy={548 + ((i * 37) % 9)} r={1.6 + (i % 3) * 0.5} fill="#C8A679" opacity={0.35 + (i % 4) * 0.1} />
      ))}
      {/* 船體 */}
      <path d="M260 560 L1380 560 L1330 640 L330 640 Z" fill="#141D25" />
      <path d="M380 470 L1240 470 L1260 560 L360 560 Z" fill="#1A2630" />
      <path d="M470 420 L1130 420 L1140 470 L460 470 Z" fill="#1F2D38" />
      {Array.from({ length: 30 }, (_, i) => (
        <rect key={i} x={400 + i * 28} y={505} width="9" height="6" fill={BRASS} opacity={(i * 7) % 5 === 0 ? 0.15 : 0.6} />
      ))}
      {Array.from({ length: 22 }, (_, i) => (
        <rect key={i} x={490 + i * 29} y={438} width="8" height="5" fill={BRASS} opacity={(i * 3) % 4 === 0 ? 0.12 : 0.5} />
      ))}
      {/* 三支煙囪 */}
      {[620, 800, 980].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 420 L${x + 6} 300 L${x + 74} 300 L${x + 80} 420 Z`} fill="#22313C" />
          <rect x={x + 6} y={312} width="68" height="14" fill={WINE} opacity="0.85" />
          {i < 2 && (
            <motion.ellipse
              cx={x + 40}
              cy={262}
              rx={46}
              ry={22}
              fill="#5A6670"
              initial={{ opacity: 0.3, y: 0 }}
              animate={{ opacity: [0.32, 0.12, 0.32], y: [-4, -36, -4] }}
              transition={{ repeat: Infinity, duration: 7 + i * 1.6, ease: 'easeInOut' }}
            />
          )}
        </g>
      ))}
      {/* 九號碼頭燈與倒影 */}
      <rect x="0" y="640" width="1600" height="260" fill="#0C141A" />
      <circle cx="1420" cy="520" r="90" fill="url(#p18glow)" />
      <rect x="1416" y="520" width="6" height="140" fill="#26323C" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={1380 + ((i * 13) % 50)} y={668 + i * 22} width={60 - i * 5} height="2" fill={BRASS} opacity={0.4 - i * 0.04} />
      ))}
      <text x="1394" y="700" fill="#8FA1AB" fontSize="22" fontFamily="serif" letterSpacing="6" opacity="0.6">
        9
      </text>
    </Svg>
  )
}

/** A19 二三零四室簡報桌：三疊紙、兩支排平的鋼筆、記憶卡。 */
function DeskSvg() {
  return (
    <Svg bg="#1A1512">
      <defs>
        <radialGradient id="p19lamp" cx="0.46" cy="0.42" r="0.6">
          <stop offset="0" stopColor="#E9D9B4" stopOpacity="0.32" />
          <stop offset="1" stopColor="#1A1512" stopOpacity="0" />
        </radialGradient>
      </defs>
      {Array.from({ length: 14 }, (_, i) => (
        <rect key={i} x="0" y={i * 66} width="1600" height="2" fill="#2A211B" opacity="0.6" />
      ))}
      <rect width="1600" height="900" fill="url(#p19lamp)" />
      {/* 三疊紙本 */}
      {[
        { x: 330, y: 250, r: -4, label: '紅隼', sub: '12 頁' },
        { x: 680, y: 230, r: 2, label: '價目表', sub: '1 頁' },
        { x: 1010, y: 270, r: -1, label: '入境底數', sub: '12 週' },
      ].map((p) => (
        <g key={p.label} transform={`rotate(${p.r} ${p.x + 140} ${p.y + 190})`}>
          {[10, 5, 0].map((o) => (
            <rect key={o} x={p.x + o} y={p.y + o} width="280" height="380" fill={o ? '#BDB4A3' : PAPER} />
          ))}
          <text x={p.x + 28} y={p.y + 58} fill="#1D252D" fontSize="30" fontFamily="serif" fontWeight="bold" letterSpacing="4">
            {p.label}
          </text>
          <text x={p.x + 28} y={p.y + 92} fill="#5B473C" fontSize="18" fontFamily="serif">
            {p.sub}
          </text>
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={p.x + 28} y={p.y + 122 + i * 24} width={220 - ((i * 37) % 70)} height="5" fill="#8A8172" opacity="0.6" />
          ))}
        </g>
      ))}
      {/* 兩支排平的鋼筆（處長從六點五十排到現在） */}
      {[690, 722].map((y) => (
        <g key={y}>
          <rect x="560" y={y} width="460" height="14" rx="7" fill="#11181E" />
          <rect x="560" y={y} width="70" height="14" rx="7" fill={BRASS} opacity="0.85" />
        </g>
      ))}
      {/* 記憶卡 */}
      <g transform="rotate(12 1180 720)">
        <rect x="1150" y="690" width="58" height="72" rx="4" fill="#2C3A44" />
        <rect x="1160" y="700" width="38" height="12" fill={BRASS} opacity="0.7" />
      </g>
    </Svg>
  )
}

/** A20 提奧多的抽屜：黃銅鑰匙、迴紋針、未拆口香糖、深紅二十面骰。 */
export function DrawerSvg({ dice = true }: { dice?: boolean }) {
  return (
    <Svg bg="#120E0B">
      <path d="M120 140 L1480 140 L1400 820 L200 820 Z" fill="#2B2019" />
      <path d="M200 200 L1400 200 L1350 780 L250 780 Z" fill="#3A2B21" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${230 + i * 6} ${260 + i * 64} L${1370 - i * 6} ${260 + i * 64}`} stroke="#2E2219" strokeWidth="3" />
      ))}
      {/* 黃銅鑰匙 */}
      <g transform="rotate(-18 520 420)">
        <circle cx="430" cy="420" r="44" fill="none" stroke={BRASS} strokeWidth="16" />
        <rect x="470" y="412" width="220" height="16" fill={BRASS} />
        <rect x="640" y="428" width="16" height="34" fill={BRASS} />
        <rect x="670" y="428" width="12" height="24" fill={BRASS} />
      </g>
      {/* 迴紋針 */}
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={`M${860 + i * 46} ${300 + i * 20} l0 120 a16 16 0 0 0 32 0 l0 -100 a10 10 0 0 0 -20 0 l0 86`}
          fill="none"
          stroke="#9AA3A8"
          strokeWidth="5"
          transform={`rotate(${i * 14 - 10} ${880 + i * 46} ${360 + i * 20})`}
        />
      ))}
      {/* 未拆的口香糖 */}
      <g transform="rotate(8 1130 600)">
        <rect x="1020" y="560" width="230" height="80" fill="#5E7A6B" />
        <rect x="1020" y="590" width="230" height="16" fill={PAPER} opacity="0.8" />
      </g>
      {/* 深紅二十面骰 */}
      {dice && (
        <motion.g initial={{ rotate: -30, x: -60 }} animate={{ rotate: 0, x: 0 }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} style={{ transformOrigin: '700px 640px' }}>
          <polygon points="700,560 770,600 770,680 700,720 630,680 630,600" fill="#7A2926" />
          <polygon points="700,590 745,665 655,665" fill="#913532" stroke="#4A1A18" strokeWidth="3" />
          <path d="M700 560 L700 590 M770 600 L745 665 M770 680 L745 665 M700 720 L700 690 M630 680 L655 665 M630 600 L655 665" stroke="#4A1A18" strokeWidth="3" />
          <text x="700" y="652" textAnchor="middle" fill={PAPER} fontSize="26" fontFamily="serif" fontWeight="bold">
            20
          </text>
        </motion.g>
      )}
    </Svg>
  )
}

/** A21／A22 白鴿洗衣店樓上：鏡前，脖子以下；酒紅絲質或深藍針織。 */
function TieSvg({ tone }: { tone: 'crimson' | 'navy' }) {
  const tie = tone === 'crimson' ? '#7A2926' : '#23354A'
  const sheen = tone === 'crimson' ? '#9B3A35' : '#30465E'
  return (
    <Svg bg="#151B20">
      <rect x="380" y="40" width="840" height="820" fill="#1E262D" stroke="#5B4A36" strokeWidth="18" />
      <rect x="400" y="60" width="800" height="780" fill="#26313A" />
      {/* 外套與襯衫 */}
      <path d="M480 860 L560 380 L800 300 L1040 380 L1120 860 Z" fill="#141B21" />
      <path d="M690 300 L800 330 L910 300 L960 860 L640 860 Z" fill="#D6D0C4" />
      <path d="M690 300 L800 360 L760 420 L660 330 Z" fill="#E7E1D5" />
      <path d="M910 300 L800 360 L840 420 L940 330 Z" fill="#E7E1D5" />
      {/* 領帶 */}
      <polygon points="770,360 830,360 845,410 755,410" fill={tie} />
      <polygon points="755,410 845,410 880,780 800,840 720,780" fill={tie} />
      {tone === 'crimson' ? (
        <path d="M770 430 L790 800" stroke={sheen} strokeWidth="10" opacity="0.6" />
      ) : (
        Array.from({ length: 16 }, (_, i) => <rect key={i} x="735" y={430 + i * 24} width="130" height="4" fill={sheen} opacity="0.7" />)
      )}
      {/* 窗外洗衣店招牌的倒光 */}
      <rect x="1060" y="120" width="110" height="40" fill={BRASS} opacity="0.16" />
    </Svg>
  )
}

/** A17 市立醫院 外科病房：聽筒與一小杯綠色果凍。 */
export function PhoneSvg() {
  return (
    <Svg bg="#16202A">
      <rect x="0" y="560" width="1600" height="340" fill="#1E2A35" />
      <path d="M520 360 q-60 -150 80 -190 l70 -18 q40 -8 52 30 l20 70 q8 32 -22 46 l-44 20 q-14 8 -6 30 q36 104 120 190 q18 18 36 6 l40 -30 q26 -20 50 4 l52 52 q28 30 -2 58 l-54 50 q-100 80 -280 -120 q-90 -100 -112 -198 Z" fill="#C9C2B6" />
      <rect x="1040" y="470" width="200" height="140" rx="10" fill={PAPER} opacity="0.85" />
      <path d="M1060 520 q90 -60 160 0 l-14 80 l-132 0 Z" fill="#5E9C6E" opacity="0.85" />
      <ellipse cx="1140" cy="520" rx="80" ry="16" fill="#86C496" opacity="0.6" />
    </Svg>
  )
}

const FALLBACK: Record<Ch2PlateId, () => ReactNode> = {
  il_sp2_01_meridian_ship: () => <ShipSvg />,
  il_sp2_02_briefing_desk: () => <DeskSvg />,
  il_sp2_03_drawer_dice: () => <DrawerSvg />,
  il_sp2_04_tie_crimson: () => <TieSvg tone="crimson" />,
  il_sp2_05_tie_navy: () => <TieSvg tone="navy" />,
}

export function PlateFallback({ id, rain = 'none' }: { id: Ch2PlateId; rain?: 'none' | 'light' | 'normal' | 'heavy' }) {
  return (
    <div className="relative h-full w-full overflow-hidden" data-plate-fallback={id}>
      {FALLBACK[id]()}
      {rain !== 'none' && <NoirAtmosphereCanvas intensity={rain === 'heavy' ? 'heavy' : rain === 'light' ? 'light' : 'normal'} layer="all" />}
      <div className="pointer-events-none absolute bottom-1.5 right-2 font-mono text-[9.5px] text-[#8FA1AB]/45">待入庫 {id}.webp</div>
    </div>
  )
}

/** CH2 動態漫畫格：實圖入庫前顯示版畫佔位。 */
export function Ch2Plate({
  id,
  className = '',
  crop,
  kenBurns = 0.04,
  rain = 'none',
}: {
  id: Ch2PlateId
  className?: string
  crop?: Region
  kenBurns?: number
  rain?: 'none' | 'light' | 'normal' | 'heavy'
}) {
  return (
    <LivingComicFrame
      src={ASSET.illustration(id)}
      crop={crop}
      rain={rain}
      kenBurns={kenBurns}
      className={className}
      fallback={<PlateFallback id={id} rain={rain} />}
    />
  )
}

// ----------------------------------------------------------------- 配角頭像（A15 賴納／A16 米洛／A17 提奧多聽筒）
const MONO: Record<string, { name: string; role: string; ink: string }> = {
  rainer: { name: '賴納', role: '處長・六十二歲', ink: '#3E4A52' },
  milo: { name: '米洛', role: '技術台', ink: '#3E6B53' },
  teodor_phone: { name: '提奧多', role: '市立醫院・通話中', ink: '#5E7A6B' },
  fink: { name: '芬克', role: '走廊', ink: '#5B473C' },
}

export function SidePortrait({ id, className = '' }: { id: 'rainer' | 'milo' | 'teodor_phone' | 'fink'; className?: string }) {
  const m = MONO[id]
  return (
    <MediaImage
      path={ASSET.portraitById(id)}
      alt={m.name}
      className={`object-cover ${className}`}
      fallback={
        id === 'teodor_phone' ? (
          <div className={`relative overflow-hidden ${className}`}>
            <PhoneSvg />
          </div>
        ) : (
          <div className={`relative flex items-center justify-center overflow-hidden ${className}`} style={{ background: '#1B252E' }}>
            <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
              <circle cx="50" cy="40" r="17" fill={m.ink} opacity="0.8" />
              <path d="M18 100 q4 -38 32 -40 q28 2 32 40 Z" fill={m.ink} opacity="0.8" />
            </svg>
            <span className="relative mt-[52%] font-serif-tc text-[11px] tracking-[0.3em] text-[#E4DFD4]/85">{m.name}</span>
          </div>
        )
      }
    />
  )
}
export const SIDE_ROLE = (id: keyof typeof MONO) => MONO[id].role
