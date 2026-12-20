// 左欄（第四幕）：提奧多的藍色筆記本。頂部分頁籤 [判讀卡] [第 1–2 頁紀錄] [第 3 頁核對] 切換，不再上下硬擠：
// 第 1–2 頁＝40 筆判讀（可依類型分組）；第 3 頁＝三張「一眼懂比例條對比卡」（原始 2×2 收進每卡小展開鈕）；
// 判讀卡＝R6 鎖定後的行動速查牌（倍率＋白話規則＋已鎖定印章；完整森林圖只留在中欄圖紙）。
import { AnimatePresence, motion } from 'framer-motion'
import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { READ_LEVELS, sp2 } from './data'
import { CARD_SUB, CARD_TITLE, cardRow } from './ambra33'
import type { Calib, ReadType } from './data'

const NB_BLUE = '#22364A'
const PAPER = '#E2DAC9'
const INK = '#1D252D'
const WINE = '#7A2926'
const TYPE_INK: Record<ReadType, string> = { 說謊: '#7A2926', 緊張: '#8A5A2B', 直覺: '#55606A' }

export type NotebookPage = 'card' | 'log' | 'check'
/** 第 1–2 頁的列高（橫格線同週期） */
const ROW_H = 22

export function BlueNotebook({
  page,
  onPage,
  checkOpen,
  flash,
  group,
  onGroup,
  lrRevealed = false,
  card = null,
}: {
  page: NotebookPage
  onPage: (p: NotebookPage) => void
  /** R4 踩破 5:1 之後才能翻到核對頁 */
  checkOpen: boolean
  flash: boolean
  group: ReadType | 'all'
  onGroup: (g: ReadType | 'all') => void
  /** R5 算出真實倍率之後，核對卡才亮出「= 4.0 倍」（之前只列兩個比例，不爆雷） */
  lrRevealed?: boolean
  /** R6 之後的搭檔判讀卡（有值才出現第一個分頁籤） */
  card?: ReactNode
}) {
  const [sheet, setSheet] = useState<1 | 2>(1)
  const view: NotebookPage = page === 'card' && !card ? 'log' : page
  const log = sp2().oscar_log
  const rows = group === 'all' ? log.filter((r) => (sheet === 1 ? r.read_id <= 20 : r.read_id > 20)) : log.filter((r) => r.read_type === group)
  return (
    <div className="relative flex min-h-0 flex-1 flex-col" data-testid="blue-notebook">
      {/* 藍色硬殼與分頁耳 */}
      <div className="flex shrink-0 items-end gap-1 pl-1" role="tablist" aria-label="藍色筆記本分頁">
        {card && (
          <Tab on={view === 'card'} onClick={() => onPage('card')} testid="nb-tab-card" wine>
            判讀卡
          </Tab>
        )}
        <Tab on={view === 'log'} onClick={() => onPage('log')} testid="nb-tab-log">
          {card ? '第 1–2 頁紀錄' : '第 1–2 頁・判讀紀錄'}
        </Tab>
        <motion.div animate={flash ? { y: [0, -3, 0] } : {}} transition={{ repeat: flash ? Infinity : 0, duration: 1.1 }}>
          <Tab on={view === 'check'} disabled={!checkOpen} onClick={() => checkOpen && onPage('check')} accent={flash} testid="nb-tab-check">
            {!checkOpen ? '第 3 頁（摺著）' : card ? '第 3 頁核對' : '第 3 頁：核對頁'}
          </Tab>
        </motion.div>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col p-1.5 shadow-[0_14px_30px_rgba(0,0,0,0.55)]" style={{ background: NB_BLUE }}>
        {view === 'card' ? (
          <motion.div key="card" className="flex min-h-0 flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {card}
          </motion.div>
        ) : (
        <div className="paper-sheet relative flex min-h-0 flex-1 flex-col px-3 py-2.5" style={{ backgroundColor: PAPER, color: INK }}>
          <AnimatePresence mode="wait">
            {view === 'log' ? (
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
                <CheckPage revealed={lrRevealed} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        )}
      </div>
    </div>
  )
}

function Tab({ on, disabled, accent, wine, onClick, children, testid }: { on: boolean; disabled?: boolean; accent?: boolean; wine?: boolean; onClick: () => void; children: ReactNode; testid: string }) {
  return (
    <button
      role="tab"
      aria-selected={on}
      onClick={onClick}
      disabled={disabled}
      className="px-3 pb-1.5 pt-1.5 font-serif-tc text-[12px] font-bold tracking-[0.1em] disabled:cursor-not-allowed"
      style={{
        background: on ? (wine ? '#E8E0CF' : PAPER) : accent ? '#C89A5B' : wine ? '#C9A48C' : '#B9AF9A',
        color: on ? (wine ? WINE : INK) : disabled ? 'rgba(29,37,45,0.45)' : INK,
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

/** 第 3 頁核對頁：三張「一眼懂比例條對比卡」。上條＝真的有事時他抓到幾成；下條＝其實沒事時他誤判幾成；右側大字＝兩者相除。 */
const BAR_TRUE = '#7A2926'
const BAR_FALSE = '#6F8796'
const pct = (v: number) => `${Math.round(v * 1000) / 10}%`.replace('.0%', '%')

function CheckPage({ revealed }: { revealed: boolean }) {
  const cal = sp2().calibration
  return (
    <div className="relative flex min-h-0 flex-1 flex-col" data-testid="check-page">
      <div className="flex shrink-0 items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] font-bold tracking-[0.12em]">核對頁</span>
        <span className="truncate font-serif-tc text-[10.5px] text-[#5B6670]">他說了的，和在場、可以說卻沒說的，兩邊都記</span>
      </div>
      <div className="mt-1.5 grid min-h-0 flex-1 grid-rows-3 gap-1.5">
        {cal.map((c) => (
          <RatioCard key={c.key} c={c} revealed={revealed} />
        ))}
      </div>
    </div>
  )
}

function RatioCard({ c, revealed }: { c: Calib; revealed: boolean }) {
  const [raw, setRaw] = useState(false)
  const tpr = c.said_true / c.n_true
  const fpr = c.said_false / c.n_false
  return (
    <div className="relative flex min-h-0 flex-col justify-center bg-[#1D252D]/[0.045] px-2.5 py-1.5" data-check={c.key}>
      <div className="flex items-baseline gap-2">
        <span className="whitespace-nowrap font-serif-tc text-[13px] font-bold" style={{ color: TYPE_INK[c.label] }}>
          {c.phrase}
        </span>
        <span className="min-w-0 truncate text-[10px] text-[#5B6670]">{c.unit}</span>
        <button
          className="ml-auto shrink-0 whitespace-nowrap font-serif-tc text-[10px] text-[#4F5A62] underline decoration-dotted underline-offset-2 hover:text-[#1D252D]"
          onClick={() => setRaw((v) => !v)}
          data-testid={`check-raw-${c.key}`}
        >
          {raw ? '收起細數' : '看原始 2×2 細數'}
        </button>
      </div>
      <div className="mt-1 grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
        {raw ? (
          <div className="grid grid-cols-[auto_1fr_1fr] gap-x-1.5 gap-y-0.5 whitespace-nowrap text-[10.5px]" data-testid={`check-2x2-${c.key}`}>
            <span />
            <span className="text-center font-serif-tc text-[#5B473C]">他說了</span>
            <span className="text-center font-serif-tc text-[#5B473C]">他沒說</span>
            <span className="font-serif-tc text-[#3B454D]">{c.true_label}</span>
            <span className="bg-[#7A2926]/12 text-center font-mono text-[13px] font-bold">{c.said_true}</span>
            <span className="bg-[#7A2926]/5 text-center font-mono text-[13px]">{c.n_true - c.said_true}</span>
            <span className="font-serif-tc text-[#3B454D]">{c.false_label}</span>
            <span className="bg-[#22364A]/12 text-center font-mono text-[13px] font-bold">{c.said_false}</span>
            <span className="bg-[#22364A]/6 text-center font-mono text-[13px]">{c.n_false - c.said_false}</span>
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-1">
            <RatioBar label={`${c.true_label}時，他抓到`} n={c.said_true} d={c.n_true} v={tpr} color={BAR_TRUE} />
            <RatioBar label={`${c.false_label}時，他誤判`} n={c.said_false} d={c.n_false} v={fpr} color={BAR_FALSE} />
          </div>
        )}
        <div className="flex flex-col items-end whitespace-nowrap text-right" data-testid={`check-ratio-${c.key}`}>
          <span className="font-mono text-[10.5px] text-[#4F5A62]">
            <span style={{ color: BAR_TRUE }}>{pct(tpr)}</span> ÷ <span style={{ color: BAR_FALSE }}>{pct(fpr)}</span>
          </span>
          <span className="font-serif-tc text-[22px] font-bold leading-none" style={{ color: revealed ? INK : 'rgba(29,37,45,0.35)' }}>
            {revealed ? (
              <>
                {c.lr_pos.toFixed(1)}
                <span className="ml-0.5 text-[12px]">倍</span>
              </>
            ) : (
              <>
                ?<span className="ml-0.5 text-[12px]">倍</span>
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  )
}

function RatioBar({ label, n, d, v, color }: { label: string; n: number; d: number; v: number; color: string }) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-[10.5px] leading-tight">
        <span className="truncate font-serif-tc text-[#3B454D]">{label}</span>
        <span className="shrink-0 font-mono text-[#1D252D]">
          {n}/{d} = <b>{pct(v)}</b>
        </span>
      </div>
      <div className="relative mt-[2px] h-[7px] bg-[#1D252D]/10">
        <motion.div className="absolute inset-y-0 left-0" style={{ background: color, width: `${v * 100}%`, transformOrigin: '0 50%' }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} />
      </div>
    </div>
  )
}

// ----------------------------------------------------------------- 搭檔判讀卡（R6 後鎖定；全劇沿用）
// R2：卡上只有三樣東西：說法、倍數、一句白話；數字都從 sp2().calibration 算。下半頁（今晚這一題）平常摺在後面，
// 回電決定時才翻出來，由 tonight 傳進來（Callback33 的 CardTonight）；一道鉛筆線把「他在說謊」那一行連到下半頁。
const CARD_INK: Record<Calib['key'], string> = { lying: WINE, nervous: '#6E4A28', gut: '#4E5861' }

export function PartnerCard({ locked, tonight }: { locked: boolean; tonight?: ReactNode }) {
  const cal = sp2().calibration
  const root = useRef<HTMLDivElement>(null)
  const lyingRef = useRef<HTMLDivElement>(null)
  const [link, setLink] = useState<{ y0: number; y1: number; h: number } | null>(null)
  // 鉛筆線的兩端：「他在說謊」那一行的中間 → 下半頁第一行
  useLayoutEffect(() => {
    const el = root.current
    if (!el || !tonight) {
      setLink(null)
      return
    }
    const measure = () => {
      const r = el.getBoundingClientRect()
      const a = lyingRef.current?.getBoundingClientRect()
      const b = el.querySelector('[data-tonight-q]')?.getBoundingClientRect()
      if (!a || !b) return
      setLink({ y0: a.top - r.top + a.height * 0.32, y1: b.top - r.top + b.height / 2, h: r.height })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [tonight])
  return (
    <motion.div
      ref={root}
      initial={{ opacity: 0, y: 14, rotate: -0.6 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative flex shrink-0 flex-col"
      style={{ color: INK }}
      data-testid="partner-card"
      data-locked={locked}
    >
      <div className="paper-sheet relative flex flex-col px-[clamp(20px,2.8vh,30px)] pb-[clamp(16px,2.2vh,24px)] pt-[clamp(14px,1.95vh,21px)] shadow-[0_14px_30px_rgba(0,0,0,0.6)]" style={{ backgroundColor: '#E8E0CF' }}>
        <div className="font-serif-tc text-[clamp(21px,2.95vh,32px)] font-bold leading-tight tracking-[0.12em]" data-testid="partner-title">
          {CARD_TITLE}
        </div>
        <div className="mt-1 font-serif-tc text-[clamp(14px,1.95vh,21px)] leading-tight text-[#4A4038]">{CARD_SUB}</div>
        <div className="mt-2 flex flex-col">
          {cal.map((c, i) => {
            const r = cardRow(c)
            const top = c.key === 'lying'
            return (
              <motion.div
                key={c.key}
                ref={top ? lyingRef : undefined}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.12 }}
                className={`grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 ${top ? 'py-[clamp(10px,1.4vh,15px)]' : 'py-[clamp(8px,1.1vh,12px)]'}`}
                data-card={c.key}
              >
                <div className="min-w-0">
                  <div className={`whitespace-nowrap font-serif-tc leading-tight ${top ? 'text-[clamp(25px,3.5vh,38px)] font-black' : 'text-[clamp(21px,2.95vh,32px)] font-bold'}`} style={{ color: CARD_INK[c.key] }} data-card-saying>
                    {r.saying}
                  </div>
                  <div className={`mt-0.5 whitespace-nowrap font-serif-tc leading-snug ${top ? 'text-[clamp(15.5px,2.15vh,23px)] font-semibold text-[#2A2622]' : 'text-[clamp(15px,2.1vh,22px)] text-[#3A3631]'}`} data-card-plain>
                    {r.plain}
                  </div>
                </div>
                <div className={`whitespace-nowrap text-right font-serif-tc font-bold leading-none ${top ? 'text-[clamp(38px,5.3vh,57px)]' : 'text-[clamp(29px,4vh,43px)]'}`} style={{ color: CARD_INK[c.key] }} data-card-times>
                  {r.times.replace(' 倍', '')}
                  <span className={top ? 'ml-1 text-[clamp(19px,2.65vh,28px)]' : 'ml-1 text-[clamp(16px,2.2vh,24px)]'}>倍</span>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
      {tonight}
      {link && (
        <svg className="pointer-events-none absolute left-0 top-0 z-[3] overflow-visible" width="24" height={link.h} aria-hidden data-testid="card-link">
          <motion.path
            d={`M 17 ${link.y0} C 4 ${link.y0 + 18}, 9 ${(link.y0 + link.y1) / 2}, 7 ${link.y1 - 16} S 12 ${link.y1}, 21 ${link.y1}`}
            fill="none"
            stroke="#6a6762"
            strokeWidth={1.5}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.7, delay: 0.25 }}
          />
        </svg>
      )}
    </motion.div>
  )
}
