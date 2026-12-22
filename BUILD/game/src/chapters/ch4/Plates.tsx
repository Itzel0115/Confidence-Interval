// CH4 插畫 A47–A53 與肖像 A44–A46 的優雅佔位：實繪入庫前以手繪感 SVG 版畫呈現（零 404），入庫後由 MediaImage／LivingComicFrame 自動換上實圖。
import type { ReactNode } from 'react'
import { LivingComicFrame, NoirAtmosphereCanvas } from '../../components/Comic'
import type { Region } from '../../components/Comic'
import { ASSET, MediaImage } from '../../components/Media'

export type Ch4PlateId =
  | 'il_sp4_01_library'
  | 'il_sp4_02_night_train'
  | 'il_sp4_03_aalto_gangway'
  | 'il_sp4_04_service_corridor'
  | 'il_sp4_05_gangway_guards'
  | 'il_sp4_06_drawbridge'
  | 'il_sp4_07_funicular_doors'

const INK = '#0D141A'
const PAPER = '#DBD3C3'
const WINE = '#6B2F2C'
const BRASS = '#C89A5B'
const STEEL = '#3A4650'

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

/** A47 七層圖書室：書牆、皮椅、投影光柱裡的講者 */
function LibrarySvg() {
  return (
    <Svg bg="#121A20">
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <rect x={i * 180 - 20} y="60" width="160" height="560" fill="#1A232A" />
          {Array.from({ length: 7 }, (_, k) => (
            <rect key={k} x={i * 180 - 12} y={80 + k * 76} width="144" height="62" fill={k % 2 ? '#24302A' : '#2B2A24'} opacity="0.75" />
          ))}
        </g>
      ))}
      <path d="M1080 80 L1420 80 L1600 900 L860 900 Z" fill="#E9D9B4" opacity="0.07" />
      <rect x="1060" y="150" width="380" height="220" fill="#D9CFB8" opacity="0.18" />
      <Figure x={1250} y={700} s={1.4} fill="#0B1016" />
      <rect x="0" y="620" width="1600" height="280" fill="#0E1418" />
      {[220, 480, 740].map((x) => (
        <g key={x}>
          <rect x={x} y="640" width="170" height="150" rx="30" fill="#3A221E" />
          <rect x={x + 10} y="600" width="150" height="80" rx="24" fill="#4A2A24" />
        </g>
      ))}
      <circle cx="560" cy="250" r="140" fill="#E9D9B4" opacity="0.05" />
    </Svg>
  )
}
/** A48 雨夜 N37 過倫德鐵橋 */
function NightTrainSvg() {
  return (
    <Svg bg="#0C1318">
      <path d="M0 640 L1600 560 L1600 900 L0 900 Z" fill="#0A0F13" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${i * 140} 520 L${i * 140 + 70} 420 L${i * 140 + 140} 520`} stroke={STEEL} strokeWidth="6" fill="none" opacity="0.8" />
      ))}
      <rect x="0" y="512" width="1600" height="14" fill={STEEL} />
      <g>
        <rect x="260" y="430" width="1100" height="78" rx="10" fill="#1A232A" />
        {Array.from({ length: 16 }, (_, i) => (
          <rect key={i} x={290 + i * 66} y="446" width="44" height="26" fill="#E9D9B4" opacity={0.55 + ((i * 37) % 5) / 14} />
        ))}
        <circle cx="1350" cy="470" r="16" fill="#F5E7C4" opacity="0.9" />
        <path d="M1366 470 L1600 420 L1600 520 Z" fill="#F5E7C4" opacity="0.12" />
      </g>
    </Svg>
  )
}
/** A49 雨中舷梯：兩個身影，上面那個扶眼鏡 */
function AaltoGangwaySvg() {
  return (
    <Svg bg="#0E151B">
      <rect x="0" y="0" width="1600" height="520" fill="#141E26" />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={120 + i * 140} y="120" width="70" height="44" fill="#E9D9B4" opacity="0.18" />
      ))}
      <path d="M380 900 L1180 360 L1240 380 L470 900 Z" fill="#26313A" />
      {Array.from({ length: 14 }, (_, i) => (
        <line key={i} x1={420 + i * 55} y1={870 - i * 37} x2={470 + i * 55} y2={880 - i * 37} stroke="#3A4650" strokeWidth="4" />
      ))}
      <Figure x={980} y={560} s={1.1} fill="#121A20" />
      <rect x="954" y="390" width="52" height="10" rx="5" fill="#9AA6AE" opacity="0.65" />
      <Figure x={700} y={760} s={1.2} fill="#0A0F14" op={0.7} />
    </Svg>
  )
}
/** A50 第二條走廊：不鏽鋼檯面、防火門 */
function CorridorSvg() {
  return (
    <Svg bg="#151D23">
      <path d="M0 0 L620 300 L980 300 L1600 0 Z" fill="#1C252C" />
      <path d="M0 900 L620 600 L980 600 L1600 900 Z" fill="#20292F" />
      <rect x="620" y="300" width="360" height="300" fill="#2A353D" />
      <rect x="720" y="340" width="160" height="260" fill="#3A4650" />
      <rect x="840" y="460" width="14" height="40" fill={BRASS} opacity="0.7" />
      <path d="M0 520 L560 560 L560 600 L0 580 Z" fill="#8C979E" opacity="0.45" />
      <path d="M1600 520 L1040 560 L1040 600 L1600 580 Z" fill="#8C979E" opacity="0.35" />
      {[0.28, 0.5, 0.72].map((k) => (
        <rect key={k} x={1600 * k - 70} y={30 + k * 120} width="140" height="12" fill="#E9D9B4" opacity="0.22" />
      ))}
    </Svg>
  )
}
/** A51 雨中舷梯口不動的人 */
function GuardsSvg() {
  return (
    <Svg bg="#0D141A">
      <rect x="0" y="560" width="1600" height="340" fill="#0A1015" />
      <rect x="560" y="200" width="480" height="380" fill="#E9D9B4" opacity="0.06" />
      {[640, 800, 960].map((x, i) => (
        <Figure key={x} x={x} y={600} s={i === 1 ? 1.35 : 1.2} fill="#070B0F" />
      ))}
      <rect x="0" y="590" width="1600" height="8" fill="#3A4650" opacity="0.6" />
    </Svg>
  )
}
/** A52 鹽倉開合橋：柵欄橫桿擦過老轎車 */
function DrawbridgeSvg() {
  return (
    <Svg bg="#0C1216">
      <rect x="0" y="560" width="1600" height="340" fill="#0B1A22" />
      <path d="M0 520 L900 520 L1160 260 L1220 300 L960 560 L0 560 Z" fill="#26313A" />
      <rect x="760" y="420" width="16" height="140" fill="#1A232A" />
      <rect x="560" y="410" width="440" height="16" fill={WINE} transform="rotate(-14 776 420)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={590 + i * 90} y="402" width="40" height="16" fill={PAPER} opacity="0.85" transform="rotate(-14 776 420)" />
      ))}
      <g>
        <rect x="260" y="450" width="380" height="80" rx="28" fill="#2B2620" />
        <rect x="320" y="410" width="230" height="60" rx="22" fill="#2B2620" />
        <circle cx="330" cy="534" r="30" fill="#0A0F13" />
        <circle cx="570" cy="534" r="30" fill="#0A0F13" />
        <circle cx="636" cy="480" r="10" fill="#F5E7C4" opacity="0.9" />
      </g>
      <circle cx="1240" cy="180" r="12" fill="#D0837B" opacity="0.9" />
    </Svg>
  )
}
/** A53 末班纜車：車門合上，玻璃外的手 */
function FunicularSvg() {
  return (
    <Svg bg="#10171C">
      <rect x="200" y="120" width="1200" height="700" fill="#1A232A" />
      <rect x="260" y="180" width="520" height="560" fill="#E9D9B4" opacity="0.1" />
      <rect x="820" y="180" width="520" height="560" fill="#E9D9B4" opacity="0.1" />
      <rect x="792" y="160" width="16" height="600" fill="#0A0F13" />
      {[[980, 420], [1120, 460]].map(([x, y]) => (
        <g key={x} opacity="0.55">
          <rect x={x} y={y} width="70" height="90" rx="20" fill="#0A0F13" />
          {[0, 1, 2, 3].map((f) => (
            <rect key={f} x={x + 4 + f * 17} y={y - 36} width="12" height="44" rx="6" fill="#0A0F13" />
          ))}
        </g>
      ))}
      <Figure x={480} y={700} s={1.25} fill="#0B1016" />
    </Svg>
  )
}

const FALLBACK: Record<Ch4PlateId, () => ReactNode> = {
  il_sp4_01_library: LibrarySvg,
  il_sp4_02_night_train: NightTrainSvg,
  il_sp4_03_aalto_gangway: AaltoGangwaySvg,
  il_sp4_04_service_corridor: CorridorSvg,
  il_sp4_05_gangway_guards: GuardsSvg,
  il_sp4_06_drawbridge: DrawbridgeSvg,
  il_sp4_07_funicular_doors: FunicularSvg,
}
export function Ch4PlateFallback({ id, rain = 'none' }: { id: Ch4PlateId; rain?: 'none' | 'light' | 'normal' | 'heavy' }) {
  return (
    <div className="relative h-full w-full overflow-hidden" data-plate-fallback={id}>
      {FALLBACK[id]()}
      {rain !== 'none' && <NoirAtmosphereCanvas intensity={rain === 'heavy' ? 'heavy' : rain === 'light' ? 'light' : 'normal'} layer="all" />}
      <div className="pointer-events-none absolute bottom-1.5 right-2 font-mono text-[9.5px] text-[#8FA1AB]/45">待入庫 {id}.webp</div>
    </div>
  )
}
export function Ch4Plate({ id, className = '', crop, kenBurns = 0.04, rain = 'none' }: { id: Ch4PlateId; className?: string; crop?: Region; kenBurns?: number; rain?: 'none' | 'light' | 'normal' | 'heavy' }) {
  return <LivingComicFrame src={ASSET.illustration(id)} crop={crop} rain={rain} kenBurns={kenBurns} className={className} fallback={<Ch4PlateFallback id={id} rain={rain} />} />
}

// ----------------------------------------------------------------- 肖像 A44–A46
export type Ch4PortraitId = 'sabine' | 'dask' | 'pell' | 'vanderbilt'
// 名牌上的名字和身分（第二輪場二「名牌和畫面上的字」，製作人 12/18）：進圖書室的介紹卡、工作站右欄都用這裡的字
const MONO: Record<Ch4PortraitId, { name: string; full: string; role: string; tag: string; tagCol: string; memo: string; ink: string; bg: string }> = {
  sabine: {
    name: '薩賓娜',
    full: '薩賓娜・海爾',
    role: '羅許的首席分析師，以前是精算師',
    tag: '主講人・紅隼開發者',
    tagCol: '#A6845E',
    memo: '簡報對手：讓她覺得遇到內行，才會放出 600 列原表。',
    ink: '#3E4A58',
    bg: '#131B24',
  },
  dask: {
    name: '達斯克少校',
    full: '達斯克少校',
    role: '塞爾溫上校的副官',
    tag: '敵方・上校副官',
    tagCol: '#BF7A76',
    memo: '緊盯博士真偽，一旦起疑會立刻聯絡登船口核對。',
    ink: '#3A4238',
    bg: '#121A16',
  },
  pell: {
    name: '佩爾',
    full: '佩爾先生',
    role: '情報公司的老闆，買家',
    tag: '中立・船方代表',
    tagCol: '#7F99AD',
    memo: '在意 22:05 準時散會與各方顏面，離席太晚會攔住奧斯卡。',
    ink: '#4A4036',
    bg: '#1A1712',
  },
  vanderbilt: {
    name: '范德堡夫人',
    full: '范德堡夫人',
    role: '北海承保人協會，買家',
    tag: '買家・付錢驗貨',
    tagCol: '#B59E78',
    memo: '付錢請阿爾托博士把關，只聽真話，對推銷話術零耐性。',
    ink: '#4A4856',
    bg: '#151822',
  },
}
export function Ch4Portrait({ id, className = '' }: { id: Ch4PortraitId; className?: string }) {
  const m = MONO[id]
  return (
    <MediaImage
      path={ASSET.portraitById(id)}
      alt={m.name}
      className={`object-cover ${className}`}
      fallback={
        <div className={`relative overflow-hidden ${className}`} style={{ background: m.bg }} data-portrait-fallback={id}>
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
            {id === 'sabine' && <path d="M30 40 q20 -32 40 0 l2 22 q-22 -6 -44 0 Z" fill="#20262E" opacity="0.9" />}
            <circle cx="50" cy="42" r="15" fill={m.ink} />
            <path d="M18 100 q4 -36 32 -38 q28 2 32 38 Z" fill={m.ink} />
            {id === 'dask' && <rect x="36" y="70" width="28" height="4" fill={BRASS} opacity="0.7" />}
          </svg>
        </div>
      }
    />
  )
}
export const PORTRAIT_ROLE = (id: Ch4PortraitId) => MONO[id].role
export const PORTRAIT_NAME = (id: Ch4PortraitId) => MONO[id].full
export const PORTRAIT_SHORT = (id: Ch4PortraitId) => MONO[id].name
export const PORTRAIT_META = (id: Ch4PortraitId) => ({
  name: MONO[id].full,
  short: MONO[id].name,
  role: MONO[id].role,
  tag: MONO[id].tag,
  tagCol: MONO[id].tagCol,
  memo: MONO[id].memo,
})
