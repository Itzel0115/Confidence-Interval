// CH4 下半場二左欄：港區 10 節點路網（暗色手繪風）＋路段行程卡（X8）＋一千次模擬點陣。
import { AnimatePresence, motion } from 'framer-motion'
import { SEGS, SEG_ZH, clock22 } from './core'
import type { CondOpt } from './data'

export interface HarborView {
  /** 奧斯卡目前所在節點 */
  at: string
  /** 22:00 起算分鐘 */
  t: number
  /** 乙車落後分鐘（甩掉後為 null） */
  bLag: number | null
  /** 甲車最後已知位置 */
  aAt: string | null
  /** 已跑完的路段（實跑分鐘） */
  legs: [string, number][]
  rain: boolean
  rainReady: boolean
  /** 一千次模擬的兩個選項（D1–D6） */
  mc: { label: string; opt: CondOpt }[] | null
  waiting: 'cam' | 'mc' | null
  title: string
}

const NODE_XY: Record<string, [number, number]> = {
  G: [60, 200],
  Y: [170, 150],
  "Y'": [170, 260],
  S: [290, 200],
  X: [400, 150],
  T: [400, 270],
  F: [500, 120],
  H: [560, 220],
  O: [650, 200],
  L: [740, 120],
}
const NODE_ZH: Record<string, string> = { G: '九號碼頭閘門', Y: '貨櫃場', "Y'": '海關舊倉', S: '鹽倉街口', X: '鹽倉開合橋', T: '電車廣場', F: '魚市', H: '舊城下', O: '舊城口', L: '纜車下站' }
const LINKS: [string, string, string][] = [
  ['G', 'Y', 'e1a'],
  ['G', "Y'", 'e1b'],
  ['Y', 'S', 'e2a'],
  ["Y'", 'S', 'e2b'],
  ['S', 'X', 'e3'],
  ['X', 'F', 'e4'],
  ['S', 'T', 'e3d'],
  ['X', 'T', 'eXT'],
  ['F', 'H', 'e5a'],
  ['T', 'H', 'e5c'],
  ['H', 'O', 'e6a'],
  ['O', 'L', 'e7a'],
]

const band = (seg: string, rain: boolean) => {
  const [, , m, s] = SEGS[seg]
  const mu = Math.log(m * (rain ? 1.3 : 1))
  const sd = s * (rain ? 1.5 : 1)
  return { med: Math.exp(mu), lo: Math.exp(mu - 1.645 * sd), hi: Math.exp(mu + 1.645 * sd) }
}

export function HarborChaseMap({ v, onRain }: { v: HarborView; onRain?: () => void }) {
  const done = new Set(v.legs.map(([k]) => k))
  const [cx, cy] = NODE_XY[v.at] ?? NODE_XY.G
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5 bg-[#0F171E] px-3 py-2.5" data-testid="ch4-harbor-map">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#E9D9B4]">港區夜路・上城纜車線</span>
        <span className="truncate font-serif-tc text-[12px] text-[#D6CEBE]">{v.title}</span>
      </div>
      <div className="relative min-h-0 flex-1">
        <svg viewBox="0 0 800 320" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
          <path d="M330 0 C350 120 360 210 420 320" stroke="#132A36" strokeWidth="38" fill="none" />
          {LINKS.map(([a, b, k]) => {
            const [x1, y1] = NODE_XY[a]
            const [x2, y2] = NODE_XY[b]
            const ran = done.has(k)
            return (
              <g key={k}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ran ? '#C8A679' : '#2B3944'} strokeWidth={ran ? 3.2 : 2} strokeLinecap="round" />
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle" fontSize="9.5" fill="#6F7E88">
                  {SEG_ZH[k]}
                </text>
              </g>
            )
          })}
          {Object.entries(NODE_XY).map(([n, [x, y]]) => (
            <g key={n}>
              <circle cx={x} cy={y} r={n === 'L' ? 9 : 6} fill={n === 'L' ? '#3E6B53' : '#1E2A33'} stroke="#8E9BA3" strokeWidth="1.2" />
              <text x={x} y={y + 22} textAnchor="middle" fontSize="11" fill="#D6CEBE">
                {NODE_ZH[n]}
              </text>
              {n === 'L' && (
                <text x={x} y={y - 16} textAnchor="middle" fontSize="10.5" fill="#9fc3a9">
                  末班 22:41
                </text>
              )}
              {n === 'X' && (
                <text x={x} y={y - 14} textAnchor="middle" fontSize="10.5" fill="#E7A39B">
                  22:30 開橋
                </text>
              )}
            </g>
          ))}
          {v.aAt && NODE_XY[v.aAt] && (
            <g data-testid="harbor-car-a">
              <rect x={NODE_XY[v.aAt][0] - 11} y={NODE_XY[v.aAt][1] - 26} width="22" height="11" rx="3" fill="#8C979E" />
              <text x={NODE_XY[v.aAt][0]} y={NODE_XY[v.aAt][1] - 30} textAnchor="middle" fontSize="9.5" fill="#8C979E">
                甲車
              </text>
            </g>
          )}
          <motion.g initial={false} animate={{ x: cx, y: cy }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} data-testid="harbor-oscar">
            <rect x="-13" y="-7" width="26" height="14" rx="5" fill="#E9D9B4" />
            <circle cx="-7" cy="8" r="3" fill="#0D141A" />
            <circle cx="7" cy="8" r="3" fill="#0D141A" />
          </motion.g>
        </svg>
        <div className="pointer-events-none absolute left-1 top-1 flex flex-col gap-0.5 bg-[#0D141A]/80 px-2 py-1 font-mono text-[11px] text-[#D6CEBE]" data-testid="harbor-status">
          <span>{clock22(v.t)}</span>
          <span className="font-serif-tc">{v.bLag === null ? '乙車：甩掉了' : `乙車：落後約 ${v.bLag.toFixed(1)} 分`}</span>
        </div>
        <AnimatePresence>
          {v.waiting && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-x-0 top-1 mx-auto w-fit bg-[#0D141A]/90 px-3 py-1 font-serif-tc text-[12px] text-[#E9D9B4]" data-testid="harbor-waiting">
              {v.waiting === 'cam' ? '路口停著，米洛切港區攝影機……' : '路口停著，跑一千次模擬……'}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {v.mc && <McStrip mc={v.mc} />}
      <SegmentCards legs={v.legs} rain={v.rain} onRain={onRain} />
    </div>
  )
}

/** X8 路段行程卡：預估區間 vs 實跑；落在 90% 區間外時紅框 */
function SegmentCards({ legs, rain, onRain }: { legs: [string, number][]; rain: boolean; onRain?: () => void }) {
  const anyRed = legs.some(([k, T]) => T > band(k, false).hi)
  return (
    <div className="shrink-0" data-testid="harbor-segments">
      <div className="mb-1 flex items-center justify-between">
        <span className="font-serif-tc text-[11.5px] tracking-[0.2em] text-[#8E9BA3]">路段行程卡 ・ {rain ? '雨天模式' : '晴天模式'}</span>
        {anyRed && !rain && onRain && (
          <button className="btn btn-on !px-2 !py-0.5 !text-[11.5px]" onClick={onRain} data-testid="harbor-rain">
            切換雨天模式
          </button>
        )}
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {legs.length === 0 && <div className="text-[11.5px] text-[#6F7E88]">還沒開出閘門。</div>}
        {legs.map(([k, T]) => {
          const b = band(k, rain)
          const out = T > b.hi || T < b.lo
          return (
            <div key={k} className="min-w-[112px] bg-[#16212A] px-2 py-1" style={{ boxShadow: out ? 'inset 0 0 0 1.5px #D0837B' : 'inset 0 0 0 1px #24313B' }} data-seg={k} data-out={out ? 1 : 0}>
              <div className="font-serif-tc text-[11.5px] text-[#E4DFD4]">{SEG_ZH[k]}</div>
              <div className="font-mono text-[10.5px] text-[#8E9BA3]">
                估 {b.med.toFixed(1)}（{b.lo.toFixed(1)} 到 {b.hi.toFixed(1)}）
              </div>
              <div className={`font-mono text-[11.5px] ${out ? 'text-[#E7A39B]' : 'text-[#9fc3a9]'}`}>實跑 {T.toFixed(1)} 分</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** 一千次模擬：上車時刻分布（22:30 起算秒）＋車損計數 */
function McStrip({ mc }: { mc: { label: string; opt: CondOpt }[] }) {
  const X = (sec: number) => 10 + ((sec - 300) / 420) * 380
  return (
    <div className="shrink-0 bg-[#111A22] px-2 py-1.5" data-testid="harbor-mc">
      {mc.map(({ label, opt }) => (
        <div key={label} className="flex items-center gap-2">
          <span className="w-[86px] shrink-0 truncate font-serif-tc text-[11.5px] text-[#E4DFD4]">{label}</span>
          <svg viewBox="0 0 400 22" className="h-[22px] min-w-0 flex-1">
            <line x1={X(660)} y1="0" x2={X(660)} y2="22" stroke="#9fc3a9" strokeDasharray="3 3" />
            {opt.dots.slice(0, 1000).map(([s, , c], i) => (
              <circle key={i} cx={Math.max(4, Math.min(396, X(s)))} cy={4 + ((i * 7) % 15)} r="1.1" fill={c ? '#C8A679' : '#6F7E88'} opacity="0.7" />
            ))}
          </svg>
          <span className="w-[150px] shrink-0 font-mono text-[10.5px] text-[#D6CEBE]">
            趕上 {(opt.on_time * 100).toFixed(0)}% ・ 乾淨 {(opt.clean * 100).toFixed(0)}% ・ 車損 {opt.mean_damage.toFixed(2)}
          </span>
        </div>
      ))}
      <div className="font-serif-tc text-[10.5px] text-[#6F7E88]">每個點是一次模擬的上車時刻；綠虛線是 22:41 末班。</div>
    </div>
  )
}
