// CH4 下半場二左欄：港區地圖（A149 雨夜港城，HarbourStage）＋統一底部毛玻璃 HUD 橫條＋一千次模擬點陣。
import { AnimatePresence, motion } from 'framer-motion'
import type { HarborPolicy } from './core'
import type { CondOpt } from './data'
import { HarbourStage } from './HarbourStage'
import type { StageChoice } from './HarbourStage'

export interface HarborView {
  /** 奧斯卡目前所在節點 */
  at: string
  /** 22:00 起算分鐘 */
  t: number
  /** 黑車落後分鐘（甩掉後為 null）；地圖上的狀態改由 harborRun 的時間軸算，這個欄位留給工作站自己的判斷 */
  bLag: number | null
  /** 灰車最後已知位置（攝影機、米洛報過的地方） */
  aAt: string | null
  /** 起跑差距與到目前為止的路線選擇：地圖照 harborRun 重走一遍 */
  g0: number
  pol: Partial<HarborPolicy>
  /** 已跑完的路段（實跑分鐘） */
  legs: [string, number][]
  rain: boolean
  rainReady: boolean
  /** 一千次模擬的兩個選項（D1–D6） */
  mc: { label: string; opt: CondOpt }[] | null
  waiting: 'cam' | 'mc' | null
  title: string
  /** 右下角的港區攝影機小窗（卸貨巷 A118、電車廣場 A119），跟著台詞開關 */
  inset: 'fish' | 'plaza' | null
}

export function HarborChaseMap({
  v,
  onRain,
  choice,
  hoverOption = null,
}: {
  v: HarborView
  onRain?: () => void
  choice?: StageChoice | null
  hoverOption?: string | null
}) {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-1.5 border border-[#B59E78]/20 bg-[#0C141B] px-3 py-2.5"
      data-testid="ch4-harbor-map"
    >
      <div className="flex shrink-0 items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#DCD4C4]">港區夜路・上城纜車線</span>
        <span className="truncate font-serif-tc text-[12px] text-[#7F8D96]">{v.title}</span>
      </div>
      <div className="relative min-h-0 flex-1 border border-[#B59E78]/20 bg-[#080D12]">
        <HarbourStage
          at={v.at}
          g0={v.g0}
          pol={v.pol}
          choice={choice ?? null}
          hoverOption={hoverOption}
          aAt={v.aAt}
          inset={v.inset}
          hudLegs={v.legs}
          rain={v.rain}
          onRain={onRain}
        />
        <AnimatePresence>
          {v.waiting && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-x-0 top-2 z-20 mx-auto w-fit border border-[#B59E78]/40 bg-[#090E13]/92 px-3 py-1 font-serif-tc text-[12px] text-[#DCD4C4]"
              data-testid="harbor-waiting"
            >
              {v.waiting === 'cam' ? '路口停著，米洛切港區攝影機……' : '路口停著，跑一千次模擬……'}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {v.mc && <McStrip mc={v.mc} />}
    </div>
  )
}

/** 一千次模擬：上車時刻分布（22:30 起算秒）＋車損計數 */
function McStrip({ mc }: { mc: { label: string; opt: CondOpt }[] }) {
  const X = (sec: number) => 10 + ((sec - 300) / 420) * 380
  return (
    <div className="shrink-0 border border-[#B59E78]/20 bg-[#101922] px-2.5 py-1.5" data-testid="harbor-mc">
      {mc.map(({ label, opt }) => (
        <div key={label} className="flex items-center gap-2">
          <span className="w-[86px] shrink-0 truncate font-serif-tc text-[11.5px] text-[#DCD4C4]">{label}</span>
          <svg viewBox="0 0 400 22" className="h-[22px] min-w-0 flex-1">
            <line x1={X(660)} y1="0" x2={X(660)} y2="22" stroke="#88A49E" strokeDasharray="3 3" />
            {opt.dots.slice(0, 1000).map(([s, , c], i) => (
              <circle key={i} cx={Math.max(4, Math.min(396, X(s)))} cy={4 + ((i * 7) % 15)} r="1.1" fill={c ? '#B59E78' : '#657580'} opacity="0.7" />
            ))}
          </svg>
          <span className="w-[150px] shrink-0 font-mono text-[10.5px] text-[#D4CEC2]">
            趕上 {(opt.on_time * 100).toFixed(0)}% ・ 乾淨 {(opt.clean * 100).toFixed(0)}% ・ 車損 {opt.mean_damage.toFixed(2)}
          </span>
        </div>
      ))}
      <div className="font-serif-tc text-[10.5px] text-[#7F8D96]">每個點是一次模擬的上車時刻；冷綠虛線是 22:41 末班。</div>
    </div>
  )
}
