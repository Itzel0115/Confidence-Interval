// 左欄（第四幕）：提奧多的藍色筆記本（第 1–2 頁 40 筆判讀、依類型分組檢視）、摺角第 3 頁核對頁（三張 2×2）、搭檔判讀卡。
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { READ_LEVELS, sp2 } from './data'
import type { Calib, ReadType } from './data'

const NB_BLUE = '#22364A'
const PAPER = '#E2DAC9'
const INK = '#1D252D'
const WINE = '#7A2926'
const TYPE_INK: Record<ReadType, string> = { 說謊: '#7A2926', 緊張: '#8A5A2B', 直覺: '#55606A' }

export type NotebookPage = 'log' | 'check'
/** 第 1–2 頁的列高（橫格線同週期） */
const ROW_H = 22

export function BlueNotebook({
  page,
  onPage,
  checkOpen,
  flash,
  group,
  onGroup,
}: {
  page: NotebookPage
  onPage: (p: NotebookPage) => void
  /** R4 踩破 5:1 之後才能翻到核對頁 */
  checkOpen: boolean
  flash: boolean
  group: ReadType | 'all'
  onGroup: (g: ReadType | 'all') => void
}) {
  const [sheet, setSheet] = useState<1 | 2>(1)
  const log = sp2().oscar_log
  const rows = group === 'all' ? log.filter((r) => (sheet === 1 ? r.read_id <= 20 : r.read_id > 20)) : log.filter((r) => r.read_type === group)
  return (
    <div className="relative flex min-h-0 flex-1 flex-col" data-testid="blue-notebook">
      {/* 藍色硬殼與分頁耳 */}
      <div className="flex shrink-0 items-end gap-1 pl-1">
        <Tab on={page === 'log'} onClick={() => onPage('log')} testid="nb-tab-log">
          第 1–2 頁・判讀紀錄
        </Tab>
        <motion.div animate={flash ? { y: [0, -3, 0] } : {}} transition={{ repeat: flash ? Infinity : 0, duration: 1.1 }}>
          <Tab on={page === 'check'} disabled={!checkOpen} onClick={() => checkOpen && onPage('check')} accent={flash} testid="nb-tab-check">
            {checkOpen ? '第 3 頁：核對頁' : '第 3 頁（摺著）'}
          </Tab>
        </motion.div>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col p-1.5 shadow-[0_14px_30px_rgba(0,0,0,0.55)]" style={{ background: NB_BLUE }}>
        <div className="paper-sheet relative flex min-h-0 flex-1 flex-col px-3 py-2.5" style={{ backgroundColor: PAPER, color: INK }}>
          <AnimatePresence mode="wait">
            {page === 'log' ? (
              <motion.div key="log" className="relative flex min-h-0 flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 pb-1.5">
                  {(['all', ...READ_LEVELS] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => onGroup(g)}
                      className={`px-2 py-0.5 font-serif-tc text-[11.5px] tracking-[0.08em] transition-colors ${group === g ? 'bg-[#22364A] text-[#EFE9DC]' : 'bg-[#22364A]/10 text-[#2B3740] hover:bg-[#22364A]/20'}`}
                      data-testid={`nb-group-${g}`}
                    >
                      {g === 'all' ? '依頁序' : g}
                    </button>
                  ))}
                  {group === 'all' && (
                    <span className="ml-auto flex items-center gap-1 text-[11px]">
                      {[1, 2].map((p) => (
                        <button key={p} onClick={() => setSheet(p as 1 | 2)} className={`px-1.5 font-mono ${sheet === p ? 'bg-[#22364A]/85 text-[#EFE9DC]' : 'text-[#4F5A62]'}`} data-testid={`nb-sheet-${p}`}>
                          p.{p}
                        </button>
                      ))}
                    </span>
                  )}
                </div>
                <div className="grid shrink-0 grid-cols-[26px_40px_44px_1fr_40px] gap-x-1.5 pb-0.5 font-serif-tc text-[10.5px] tracking-[0.1em] text-[#5B473C]">
                  <span>#</span>
                  <span>行動</span>
                  <span>判讀</span>
                  <span>對象</span>
                  <span className="text-right">事後</span>
                </div>
                <div
                  className="min-h-0 flex-1 overflow-y-auto pr-1"
                  style={{
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#B9AE98 transparent',
                    // 橫格線跟著列一起捲動，且與 22px 列高對齊
                    backgroundImage: `repeating-linear-gradient(180deg, transparent 0 ${ROW_H - 1}px, rgba(34,54,74,0.16) ${ROW_H - 1}px ${ROW_H}px)`,
                    backgroundAttachment: 'local',
                  }}
                  data-testid="nb-rows"
                >
                  {rows.map((r) => (
                    <div key={r.read_id} className="grid grid-cols-[26px_40px_44px_1fr_40px] items-center gap-x-1.5 text-[11.5px]" style={{ height: ROW_H, lineHeight: `${ROW_H}px` }} data-nb-row={r.read_id}>
                      <span className="font-mono text-[10.5px] text-[#5B6670]">{r.read_id}</span>
                      <span className="truncate font-serif-tc text-[#4F5A62]">{r.op}</span>
                      <span className="font-serif-tc font-bold" style={{ color: TYPE_INK[r.read_type] }}>
                        {r.read_type}
                      </span>
                      <span className="truncate font-serif-tc" title={`${r.subject}（${r.verify_by}）`}>
                        {r.subject}
                      </span>
                      <span className={`text-right font-serif-tc text-[11px] ${r.verified ? 'text-[#2F5B44]' : 'text-[#7A2926]'}`}>{r.verified ? '證實' : '落空'}</span>
                    </div>
                  ))}
                </div>
                {group !== 'all' && <GroupTally type={group} />}
              </motion.div>
            ) : (
              <motion.div key="check" className="relative flex min-h-0 flex-1 flex-col" initial={{ opacity: 0, rotateY: -8 }} animate={{ opacity: 1, rotateY: 0 }} exit={{ opacity: 0 }}>
                <CheckPage />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

function Tab({ on, disabled, accent, onClick, children, testid }: { on: boolean; disabled?: boolean; accent?: boolean; onClick: () => void; children: ReactNode; testid: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-3 pb-1.5 pt-1.5 font-serif-tc text-[12px] font-bold tracking-[0.1em] disabled:cursor-not-allowed"
      style={{
        background: on ? PAPER : accent ? '#C89A5B' : '#B9AF9A',
        color: on ? INK : disabled ? 'rgba(29,37,45,0.45)' : INK,
        clipPath: 'polygon(5px 0, calc(100% - 7px) 0, 100% 100%, 0 100%)',
        transform: on ? 'translateY(1px)' : 'translateY(3px)',
      }}
      data-testid={testid}
    >
      {children}
    </button>
  )
}

function GroupTally({ type }: { type: ReadType }) {
  const rows = sp2().oscar_log.filter((r) => r.read_type === type)
  const ok = rows.filter((r) => r.verified).length
  return (
    <div className="mt-1 shrink-0 font-serif-tc text-[11.5px] text-[#3B454D]">
      「{type}」說了 {rows.length} 次，事後證實 {ok} 次。
    </div>
  )
}

/** 第 3 頁核對頁：每類一張 2×2（列：真的有事／其實沒事；欄：他說了／他沒說）。 */
function CheckPage() {
  const cal = sp2().calibration
  return (
    <div className="relative flex min-h-0 flex-1 flex-col" data-testid="check-page">
      <div className="shrink-0 font-serif-tc text-[13px] font-bold tracking-[0.12em]">核對頁</div>
      <div className="shrink-0 pb-1.5 font-serif-tc text-[11px] leading-snug text-[#4F5A62]">提奧多的字：他說了的，還有他在場、可以說、沒說的——兩邊都記。</div>
      <div className="grid min-h-0 flex-1 grid-rows-3 gap-1.5">
        {cal.map((c) => (
          <TwoByTwo key={c.key} c={c} />
        ))}
      </div>
    </div>
  )
}

function TwoByTwo({ c }: { c: Calib }) {
  const cell = 'flex items-center justify-center font-mono text-[14px]'
  return (
    <div className="grid grid-cols-[minmax(104px,auto)_1fr] items-center gap-2" data-check={c.key}>
      <div className="min-w-0">
        <div className="whitespace-nowrap font-serif-tc text-[13px] font-bold" style={{ color: TYPE_INK[c.label] }}>
          {c.phrase}
        </div>
        <div className="sub-balance text-[10px] leading-snug text-[#5B6670]">{c.unit}</div>
      </div>
      <div className="grid grid-cols-[auto_1fr_1fr] gap-x-1.5 whitespace-nowrap text-[10.5px]">
        <span />
        <span className="text-center font-serif-tc text-[#5B473C]">他說了</span>
        <span className="text-center font-serif-tc text-[#5B473C]">他沒說</span>
        <span className="font-serif-tc text-[#3B454D]">{c.true_label}</span>
        <span className={`${cell} bg-[#22364A]/12 font-bold`}>{c.said_true}</span>
        <span className={`${cell} bg-[#22364A]/6`}>{c.n_true - c.said_true}</span>
        <span className="font-serif-tc text-[#3B454D]">{c.false_label}</span>
        <span className={`${cell} bg-[#7A2926]/12 font-bold`}>{c.said_false}</span>
        <span className={`${cell} bg-[#7A2926]/5`}>{c.n_false - c.said_false}</span>
      </div>
    </div>
  )
}

// ----------------------------------------------------------------- 搭檔判讀卡（R6 後鎖定；全劇沿用）
const LOG_MIN = Math.log(0.25)
/** 與 R6 森林圖 xlim = c(0.25, 15) 同步 */
const LOG_MAX = Math.log(15)
/** 搭檔判讀卡底部白話（「直覺」那句區間跨過 1：證據不足） */
const CARD_PLAIN: Record<Calib['key'], string> = { lying: '說謊 乘四', nervous: '緊張 乘一點五', gut: '直覺 證據不足（跨過 1）' }
const xPct = (v: number) => ((Math.log(v) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 100

export function PartnerCard({ locked }: { locked: boolean }) {
  const cal = sp2().calibration
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, rotate: -0.6 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="paper-sheet relative shrink-0 px-3.5 py-2.5 shadow-[0_14px_30px_rgba(0,0,0,0.6)]"
      style={{ backgroundColor: '#E8E0CF', color: INK }}
      data-testid="partner-card"
    >
      <div className="flex min-h-[24px] items-center justify-between gap-2">
        <span className="whitespace-nowrap font-serif-tc text-[13px] font-bold tracking-[0.2em]">搭檔判讀卡・奧斯卡</span>
        <span className="flex items-center gap-2.5">
          <span className="whitespace-nowrap text-[10px] text-[#5B473C]">四年 40 筆・95% 信賴區間</span>
          {locked && (
            <motion.span
              className="pointer-events-none inline-block whitespace-nowrap border-2 px-1.5 py-0 font-serif-tc text-[12px] font-bold tracking-[0.3em]"
              style={{ color: WINE, borderColor: WINE, opacity: 0.85, maskImage: 'radial-gradient(circle at 30% 35%, #000 55%, rgba(0,0,0,.7) 85%)', WebkitMaskImage: 'radial-gradient(circle at 30% 35%, #000 55%, rgba(0,0,0,.7) 85%)' }}
              initial={{ scale: 1.6, opacity: 0, rotate: -14 }}
              animate={{ scale: 1, opacity: 0.85, rotate: -6 }}
              transition={{ type: 'spring', stiffness: 380, damping: 18, delay: 0.5 }}
              data-testid="partner-locked"
            >
              已鎖定
            </motion.span>
          )}
        </span>
      </div>
      <div className="mt-1.5 space-y-1">
        {cal.map((c) => (
          <div key={c.key} className="grid grid-cols-[104px_34px_1fr] items-center gap-2" data-card={c.key}>
            <span className="whitespace-nowrap font-serif-tc text-[12px] font-bold" style={{ color: TYPE_INK[c.label] }}>
              {c.phrase}
            </span>
            <span className="text-right font-mono text-[13px] font-bold">{c.lr_pos.toFixed(1)}</span>
            <div className="relative h-4">
              <div className="absolute inset-y-[7px] left-0 right-0 bg-[#1D252D]/10" />
              <div className="absolute inset-y-0 w-px bg-[#7A2926]/70" style={{ left: `${xPct(1)}%` }} />
              <motion.div
                className="absolute inset-y-[6px] bg-[#1D252D]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                style={{ left: `${xPct(c.ci95_lo)}%`, width: `${xPct(c.ci95_hi) - xPct(c.ci95_lo)}%`, transformOrigin: `${((xPct(c.lr_pos) - xPct(c.ci95_lo)) / (xPct(c.ci95_hi) - xPct(c.ci95_lo))) * 100}% 50%` }}
              />
              <div className="absolute top-[3px] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#7A2926]" style={{ left: `${xPct(c.lr_pos)}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-0.5 grid grid-cols-[104px_34px_1fr] gap-x-2 text-[9.5px] text-[#5B6670]">
        <span />
        <span />
        <span className="relative h-3">
          <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${xPct(1)}%` }}>
            1＝沒有資訊
          </span>
        </span>
      </div>
      <div className="mt-0.5 whitespace-nowrap text-[10px] text-[#4F5A62]" data-testid="partner-plain">
        {cal.map((c) => CARD_PLAIN[c.key]).join(' ・ ')}
      </div>
    </motion.div>
  )
}
