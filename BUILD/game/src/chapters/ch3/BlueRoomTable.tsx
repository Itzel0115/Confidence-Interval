// CH3 藍廳舞台：看桌時跟主賭廳同一個骨架（左：16:9 鏡頭＋貼在正下方的喊注列｜右：小肖像與狀態、懷疑表、牌格、手牌紀錄，在 Ch3Workstation 組）。
// 第二輪：不再即時算「照機率該贏幾手」，也沒有「標記異常」；玩家只決定把哪幾手留著，那是留給第五章的問題。
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { SUITS, fmtMoney } from './core'
import type { BlueRound, Call, Card } from './core'
import { Ch3Plate, TideCard } from './Plates'
import { StageFit } from './TidelineTable'

export type BlueTab = 'live' | 'grid'

export interface BlueView {
  tide: Card | null
  counts: number[]
  gone: Set<string>
  rounds: BlueRound[]
  round: number
  stake: number
  flash: string | null
  /** 玩家留著的回合 */
  kept: number[]
  canAct: boolean
  askedNoor: boolean
  askedVdb: boolean
  /** 手牌紀錄最上面的註記（羅許門口選加註才有） */
  note?: string | null
  /** 066 播的時候鏡頭切到努兒的拇指（A81） */
  thumb?: boolean
}

/** 066：鏡頭切到努兒壓牌頂的拇指，播完切回 */
function NoorThumb({ on }: { on: boolean }) {
  return (
    <AnimatePresence>
      {on && (
        <motion.img
          key="thumb"
          src="assets/ch3table/ch3_noor_thumb.webp"
          alt=""
          className="absolute inset-0 z-[2] h-full w-full object-cover"
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          data-testid="noor-thumb"
        />
      )}
    </AnimatePresence>
  )
}

export function BlueRoomTable({
  tab,
  onTab,
  v,
  wide = false,
  hoverCall = null,
  briefOpen = false,
  onBriefDone,
  onKeep,
  onAsk,
  betRow,
  oddsOn = false,
  onOdds,
}: {
  tab: BlueTab
  onTab: (t: BlueTab) => void
  v: BlueView
  wide?: boolean
  hoverCall?: Call | null
  briefOpen?: boolean
  onBriefDone?: () => void
  onKeep: (round: number) => void
  onAsk: (who: 'noor' | 'vdb') => void
  /** 看桌時貼在鏡頭正下方的喊注列 */
  betRow?: ReactNode
  /** 玩家按過「查勝率」 */
  oddsOn?: boolean
  onOdds?: () => void
}) {
  const last = v.rounds[v.rounds.length - 1]
  const net = last?.cum ?? 0

  const livePane = wide ? (
    <div className="absolute inset-0 overflow-hidden bg-[#0E1626]" data-testid="blue-live">
      <Ch3Plate id="il_sp3_04_blue_room" kenBurns={0.02} className="absolute inset-0 h-full w-full" />
      <NoorThumb on={!!v.thumb} />
      <div className="pointer-events-none absolute inset-0 z-[3]" style={{ boxShadow: 'inset 0 0 90px 20px rgba(8,12,20,0.6)' }} />
      <div className="absolute left-2.5 top-2 z-[4] flex items-center gap-1.5 bg-[#0D141A]/80 px-2 py-0.5 text-[12px] tracking-[0.18em] text-[#D6CEBE]">
        <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#4E7A9E]" animate={{ opacity: [1, 0.35, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} />
        私人藍廳・努兒
      </div>
    </div>
  ) : (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0E1626]" data-testid="blue-live">
      <Ch3Plate id="il_sp3_04_blue_room" kenBurns={0.025} className="absolute inset-0 h-full w-full" />
      <NoorThumb on={!!v.thumb} />
      <div className="pointer-events-none absolute inset-0 z-[3]" style={{ boxShadow: 'inset 0 0 120px 30px rgba(8,12,20,0.75)' }} />
      <div className="absolute left-2.5 top-2 z-[4] flex items-center gap-1.5 bg-[#0D141A]/75 px-2 py-0.5 text-[11px] tracking-[0.18em] text-[#D6CEBE]">
        <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#4E7A9E]" animate={{ opacity: [1, 0.35, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} />
        私人藍廳・努兒
      </div>
      <div className="relative z-[1] mt-auto flex flex-col gap-1.5 p-2.5">
        <div className="flex items-end justify-center gap-3 self-center bg-[#0D141A]/78 px-4 py-2">
          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] tracking-[0.28em] text-[#C8A679]">當前潮</span>
            {v.tide ? <TideCard key={`${v.tide.r}${v.tide.s}`} r={v.tide.r} s={v.tide.s} size="md" testid="blue-tide" /> : <TideCard hidden size="md" />}
          </div>
          {v.rounds.length > 0 && (
            <div className="flex gap-1 pb-1">
              {v.rounds.slice(-6).map((r) => (
                <span key={r.round} className={`px-1.5 py-0.5 font-mono text-[11px] ${r.win ? 'bg-[#3C2224] text-[#E7A39B]' : 'bg-[#22332C] text-[#9fc3a9]'}`}>
                  {r.call === 'UP' ? '漲' : '退'}
                </span>
              ))}
            </div>
          )}
        </div>
        {last && <LastBlueStrip r={last} />}
      </div>
    </div>
  )

  // 手牌紀錄：每一手喊哪邊、誰贏。玩家覺得哪一手有話要問，就把它留著（留幾手、留不留都可以，不計分；第五章從留著的手開始翻）。
  const keepBox = (
    <div className="shrink-0 bg-[#0F171E]/88 px-3.5 py-2.5" data-testid="blue-record-narrow">
      <div className="mb-1.5 flex items-baseline justify-between text-[11.5px]">
        <span className="font-serif-tc tracking-[0.14em] text-[#D6CEBE]">手牌紀錄</span>
        <span className="font-serif-tc text-[11px] text-[#8E9BA3]" data-testid="kept-count">
          {v.kept.length ? `留著 ${v.kept.length} 手` : '點任何一手可以留著'}
        </span>
      </div>
      {v.note && (
        <div className="mb-1 bg-[#131C24] px-2 py-0.5 font-serif-tc text-[11px] text-[#C8B79A]" data-testid="blue-roche-note">
          {v.note}
        </div>
      )}
      <div className="grid grid-cols-6 gap-1">
        {Array.from({ length: 12 }, (_, i) => {
          const r = v.rounds[i]
          const kept = v.kept.includes(i + 1)
          if (!r)
            return (
              <div key={i} className="flex h-[26px] items-center justify-center bg-[#131C24] font-mono text-[10.5px] text-[#3F4C56]">
                {i + 1}
              </div>
            )
          return (
            <button
              key={i}
              onClick={() => onKeep(r.round)}
              className={`relative flex h-[26px] items-center justify-center gap-1 font-serif-tc text-[11px] transition-colors ${r.win ? 'bg-[#3C2224] text-[#E7A39B]' : 'bg-[#22332C] text-[#9fc3a9]'}`}
              style={{ boxShadow: kept ? 'inset 0 0 0 2px #C89A5B' : undefined }}
              aria-pressed={kept}
              title={`第 ${r.round} 手：潮 ${r.tide}，喊${r.call === 'UP' ? '漲' : '退'}，開 ${r.card}，${r.win ? '奧斯卡贏' : '夫人贏'}${kept ? '（留著）' : ''}`}
              data-keep={r.round}
              data-kept={kept ? 1 : 0}
            >
              <span className="font-mono text-[9.5px] opacity-60">{r.round}</span>
              {r.call === 'UP' ? '漲' : '退'}
              {kept && <span className="absolute -right-0.5 -top-1 bg-[#C89A5B] px-[3px] text-[9px] leading-[1.25] text-[#131B22]">留</span>}
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex flex-nowrap items-center gap-1.5">
        <button
          className={`btn whitespace-nowrap !px-2.5 !py-0.5 !text-[11px] ${last && v.kept.includes(last.round) ? 'btn-on' : ''}`}
          disabled={!last}
          onClick={() => last && onKeep(last.round)}
          data-testid="keep-last"
        >
          {last && v.kept.includes(last.round) ? '這手留著了' : '把這手留著'}
        </button>
        <button className="btn btn-ghost whitespace-nowrap !px-1.5 !py-0.5 !text-[11px]" disabled={!v.canAct || v.askedNoor} onClick={() => onAsk('noor')} data-testid="ask-noor">
          發牌員？
        </button>
        <button className="btn btn-ghost whitespace-nowrap !px-1.5 !py-0.5 !text-[11px]" disabled={!v.canAct || v.askedVdb} onClick={() => onAsk('vdb')} data-testid="ask-vdb">
          夫人？
        </button>
      </div>
    </div>
  )

  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-2" data-testid="blue-room-table">
      <div className="flex shrink-0 items-center gap-1.5">
        {wide ? (
          <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#D6CEBE]">藍廳對潮</span>
        ) : (
          (
            [
              ['live', '實景'],
              ['grid', '牌格'],
            ] as [BlueTab, string][]
          ).map(([k, label]) => (
            <button key={k} className={`btn !px-2.5 !py-1 !text-[12px] ${tab === k ? 'btn-on' : ''}`} onClick={() => onTab(k)} data-testid={`blue-tab-${k}`}>
              {label}
            </button>
          ))
        )}
        <div className="ml-auto flex items-center gap-3 font-mono text-[12px] tabular text-[#D6CEBE]">
          {wide && (
            <span className={net > 0 ? 'text-[#E7A39B]' : 'text-[#9fc3a9]'}>
              {net >= 0 ? '+' : ''}
              {fmtMoney(net)}
            </span>
          )}
          <span className="font-serif-tc" data-testid="blue-hand">
            第 {Math.min(12, v.round + 1)} 手，共 12 手
          </span>
          <span className="text-[#8E9BA3]">注 {v.stake.toLocaleString('en-US')}</span>
        </div>
      </div>

      {wide ? (
        <StageFit row={betRow}>{livePane}</StageFit>
      ) : (
        <>
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} className="absolute inset-0 flex flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                {tab === 'live' ? livePane : <BlueGrid v={v} hoverCall={hoverCall} oddsOn={oddsOn} onOdds={onOdds} />}
              </motion.div>
            </AnimatePresence>
          </div>
          {keepBox}
        </>
      )}

      <AnimatePresence>
        {briefOpen && onBriefDone && <BlueBriefCard onDone={onBriefDone} />}
      </AnimatePresence>
    </div>
  )
}

/** 藍廳開局前極簡備忘：三行短句講清規則反轉，按確認才開始對潮。 */
function BlueBriefCard({ onDone }: { onDone: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-20 flex items-center justify-center bg-[#090F15]/80 p-4"
      data-testid="blue-brief-card"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        className="w-full max-w-[470px] border border-[#C8A679]/35 bg-[#111A24] px-6 py-5 text-[#E4DFD4] shadow-[0_24px_48px_rgba(0,0,0,0.7)]"
      >
        <div className="flex items-baseline justify-between pb-2" style={{ boxShadow: '0 1px 0 rgba(200,166,121,0.22)' }}>
          <span className="font-serif-tc text-[15px] font-bold tracking-[0.26em] text-[#E9D9B4]">藍廳對潮・三件事</span>
          <span className="font-mono text-[11px] text-[#8E9BA3]">12 回合</span>
        </div>

        <ul className="mt-3.5 space-y-2 font-serif-tc text-[13px] leading-[1.6] text-[#D6CEBE]">
          <li>
            <strong className="text-[#E9D9B4]">禮貌輸球：</strong>優先喊勝率較低的<strong>〔想輸〕</strong>，讓夫人開心贏錢。
          </li>
          <li>
            <strong className="text-[#E9D9B4]">壓住懷疑：</strong>偶爾混一次<strong>〔掩護〕</strong>，別讓右側夫人懷疑度爆表。
          </li>
          <li>
            <strong className="text-[#E9D9B4]">留下問題：</strong>哪一手妳有話想問，就按<strong>「把這手留著」</strong>。留幾手、留不留，都由妳。
          </li>
        </ul>

        <div className="mt-3 text-[11px] text-[#7F8E98]">不押平潮（平算夫人贏）· 固定注額 · 第 5 回合起倒數</div>

        <div className="mt-4 flex justify-end">
          <button
            className="choice choice-accent !w-auto !px-5 !py-2 font-serif-tc text-[13px] tracking-[0.18em]"
            onClick={onDone}
            data-testid="blue-brief-ok"
          >
            收到，開始對潮 ▸
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

function LastBlueStrip({ r }: { r: BlueRound }) {
  const outZh = r.card > r.tide ? '漲' : r.card < r.tide ? '退' : '平'
  const callZh = r.call === 'UP' ? '漲' : '退'
  return (
    <div className="flex items-center justify-between gap-2 bg-[#0D141A]/85 px-3 py-1.5 text-[12px]" data-testid="blue-last-strip">
      <span className="flex items-center gap-1.5 font-serif-tc text-[#D6CEBE]">
        <span className="text-[#7F8E98]">第 {r.round} 手</span>
        <span className="font-mono text-[#E9D9B4]">{r.tide}</span>
        <span className="text-[#6E7D87]">→</span>
        <span className="font-mono text-[#F0E9DC]">{r.card}</span>
        <span className="bg-[#1B2732] px-1.5 py-0.5 text-[12px] text-[#C8D3DA]">{outZh}</span>
      </span>
      <span className={`font-mono tabular ${r.win ? 'text-[#E7A39B]' : 'text-[#9fc3a9]'}`}>
        喊{callZh} · {r.win ? `贏 +${fmtMoney(r.net)}` : `夫人贏`}
      </span>
    </div>
  )
}

export function BlueGrid({ v, wide = false, slim = false, hoverCall = null, oddsOn = false, onOdds }: { v: BlueView; wide?: boolean; slim?: boolean; hoverCall?: Call | null; oddsOn?: boolean; onOdds?: () => void }) {
  const t = v.tide?.r ?? null
  const validTide = !!t && t > 1 && t < 9
  const nDn = validTide ? v.counts.slice(0, t! - 1).reduce((a, b) => a + b, 0) : 0
  const nUp = validTide ? v.counts.slice(t!).reduce((a, b) => a + b, 0) : 0
  const leftRemain = v.counts.reduce((a, b) => a + b, 0)
  // 勝率不印在喊注鈕上：想知道就自己在這裡查，查不查由玩家決定（看桌時查了以後勝率寫在喊注列那兩塊）
  const showP = oddsOn
  const pct = (n: number) => (leftRemain ? `${((n / leftRemain) * 100).toFixed(1)}%` : '－')

  return (
    <div className={`flex flex-col bg-[#0F171E]/86 ${slim ? 'shrink-0 gap-2 px-3 py-2' : 'min-h-0 flex-1 gap-2.5 px-3.5 py-2.5'}`} data-testid="blue-grid">
      <div className="flex shrink-0 items-center justify-between text-[12px]" data-testid="blue-split-bar">
        <span className="font-serif-tc tracking-[0.12em] text-[#8E9BA3]">
          餘 <span className="font-mono text-[#E4DFD4]">{leftRemain}</span> 張
        </span>
        {validTide ? (
          <div className="flex items-center gap-2 font-mono text-[12px]">
            <span className={`transition-colors ${hoverCall === 'DOWN' ? 'text-[#DCEAF4]' : 'text-[#7F95A6]'}`}>← 退 {nDn}</span>
            <span className="bg-[#C89A5B]/20 px-1.5 py-0.5 text-[#E9D9B4]">潮 {t}</span>
            <span className={`transition-colors ${hoverCall === 'UP' ? 'text-[#BFE3CB]' : 'text-[#7FA390]'}`}>漲 {nUp} →</span>
            <button className="btn btn-ghost !px-1.5 !py-0 !text-[12px]" onClick={onOdds} data-testid="blue-odds-toggle">
              {showP ? '收起勝率' : '查勝率'}
            </button>
          </div>
        ) : (
          <span className="font-serif-tc text-[#8E9BA3]">剩牌矩陣</span>
        )}
      </div>

      {showP && validTide && !slim && (
        <div className="flex shrink-0 items-center justify-between bg-[#0B1218] px-2 py-1 font-mono text-[12px] tabular text-[#C8D0D6]" data-testid="blue-odds">
          <span>
            喊退 {nDn}/{leftRemain}・{pct(nDn)}
          </span>
          <span>
            喊漲 {nUp}/{leftRemain}・{pct(nUp)}
          </span>
        </div>
      )}

      <div className="grid shrink-0 grid-cols-[20px_repeat(9,1fr)] gap-x-1 gap-y-1">
        <span />
        {Array.from({ length: 9 }, (_, i) => {
          const rank = i + 1
          const isT = t === rank
          const empty = v.counts[i] === 0
          const litCol = validTide && ((hoverCall === 'UP' && rank > t!) || (hoverCall === 'DOWN' && rank < t!))
          return (
            <div
              key={i}
              className={`pb-0.5 text-center font-mono text-[12.5px] transition-colors ${
                isT ? 'bg-[#C89A5B] font-bold text-[#131B22]' : litCol ? 'text-[#F4EFE4]' : empty ? 'text-[#42505A]' : 'text-[#8E9BA3]'
              }`}
            >
              {rank}
            </div>
          )
        })}
        {SUITS.map((s) => (
          <Row key={s} suit={s} v={v} t={t} validTide={validTide} wide={wide && !slim} hoverCall={hoverCall} />
        ))}
        <span />
        {v.counts.map((c, i) => (
          <div key={i} className={`pt-0.5 text-center font-mono text-[12px] tabular ${c === 0 ? 'text-[#3C4A54]' : 'text-[#C8D0D6]'}`}>
            {c === 0 ? '·' : c}
          </div>
        ))}
      </div>

      {!slim && <div className="mt-auto text-[12px] text-[#6E7D87]">剩越少張那側越容易輸 · 滑鼠移到喊注鈕可預覽</div>}
    </div>
  )
}

function Row({
  suit,
  v,
  t,
  validTide,
  wide,
  hoverCall,
}: {
  suit: string
  v: BlueView
  t: number | null
  validTide: boolean
  wide: boolean
  hoverCall: Call | null
}) {
  return (
    <>
      <span className="self-center font-serif-tc text-[12px] text-[#7D8A92]">{suit}</span>
      {Array.from({ length: 9 }, (_, i) => {
        const rank = i + 1
        const k = `${rank}${suit}`
        const gone = v.gone.has(k)
        const isTide = !!v.tide && v.tide.r === rank && v.tide.s === suit
        const matchesHover = !gone && validTide && ((hoverCall === 'UP' && rank > t!) || (hoverCall === 'DOWN' && rank < t!))
        const dimmedByHover = !gone && !!hoverCall && validTide && !matchesHover && !isTide
        const bg = isTide
          ? '#C89A5B'
          : gone
            ? '#172028'
            : matchesHover
              ? hoverCall === 'UP'
                ? '#72A88B'
                : '#7BA0BA'
              : validTide && rank > t!
                ? '#445C56'
                : validTide && rank < t!
                  ? '#435563'
                  : '#5D5A52'
        return (
          <motion.div
            key={k}
            className={wide ? 'h-[24px]' : 'h-[20px]'}
            style={{
              background: bg,
              opacity: gone && !isTide ? 0.45 : dimmedByHover ? 0.38 : 1,
              boxShadow: v.flash === k ? '0 0 0 2px #E9D9B4' : undefined,
            }}
            initial={false}
            animate={{ scale: v.flash === k ? [1, 1.15, 1] : 1 }}
            transition={{ duration: 0.35 }}
          />
        )
      })}
    </>
  )
}

/** 看桌時右邊的手牌紀錄：門口加註那一行在最上面；點任何一手可以留著（留著的按鈕和問話在喊注列） */
export function BlueRecord({ v, onKeep }: { v: BlueView; onKeep: (round: number) => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0F171E]/88 px-3 py-2" data-testid="blue-record">
      {v.note && (
        <div className="mb-1.5 shrink-0 bg-[#131C24] px-2 py-0.5 font-serif-tc text-[12px] text-[#C8B79A]" data-testid="blue-roche-note">
          {v.note}
        </div>
      )}
      <div className="mb-1.5 flex shrink-0 items-baseline justify-between text-[12px]">
        <span className="font-serif-tc tracking-[0.14em] text-[#D6CEBE]">手牌紀錄</span>
        <span className="font-serif-tc text-[12px] text-[#8E9BA3]" data-testid="kept-count">
          {v.kept.length ? `留著 ${v.kept.length} 手` : '點任何一手可以留著'}
        </span>
      </div>
      <div className="grid shrink-0 grid-cols-6 gap-1">
        {Array.from({ length: 12 }, (_, i) => {
          const r = v.rounds[i]
          const kept = v.kept.includes(i + 1)
          if (!r)
            return (
              <div key={i} className="flex h-[26px] items-center justify-center bg-[#131C24] font-mono text-[12px] text-[#3F4C56]">
                {i + 1}
              </div>
            )
          return (
            <button
              key={i}
              onClick={() => onKeep(r.round)}
              className={`relative flex h-[26px] items-center justify-center gap-1 font-serif-tc text-[12px] transition-colors ${r.win ? 'bg-[#3C2224] text-[#E7A39B]' : 'bg-[#22332C] text-[#9fc3a9]'}`}
              style={{ boxShadow: kept ? 'inset 0 0 0 2px #C89A5B' : undefined }}
              aria-pressed={kept}
              title={`第 ${r.round} 手：潮 ${r.tide}，喊${r.call === 'UP' ? '漲' : '退'}，開 ${r.card}，${r.win ? '奧斯卡贏' : '夫人贏'}${kept ? '（留著）' : ''}`}
              data-keep={r.round}
              data-kept={kept ? 1 : 0}
            >
              <span className="font-mono text-[12px] opacity-60">{r.round}</span>
              {r.call === 'UP' ? '漲' : '退'}
              {kept && <span className="absolute -right-0.5 -top-1 bg-[#C89A5B] px-[3px] text-[12px] leading-[1.1] text-[#131B22]">留</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** 看桌時右邊的狀態：第幾手、當前潮、這一晚的淨額、上一手 */
export function BlueStatus({ v, onCard }: { v: BlueView; onCard?: ReactNode }) {
  const last = v.rounds[v.rounds.length - 1]
  const net = last?.cum ?? 0
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1" data-testid="blue-status">
      <div className="flex items-center gap-2.5">
        {v.tide ? <TideCard key={`${v.tide.r}${v.tide.s}`} r={v.tide.r} s={v.tide.s} size="sm" testid="blue-tide" /> : <TideCard hidden size="sm" />}
        <div className="min-w-0 leading-tight">
          <div className="font-serif-tc text-[15px] tracking-[0.06em] text-[#F0E9DC]" data-testid="side-hand">
            第 {Math.min(12, v.round + 1)} 手，共 12 手
          </div>
          <div className="font-serif-tc text-[12px] text-[#8E9BA3]">{v.tide ? `當前潮 ${v.tide.r}` : '當前潮'}</div>
        </div>
      </div>
      <div className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="font-serif-tc text-[12px] text-[#8E9BA3]">今晚</span>
        <span className={`font-mono text-[15px] tabular ${net > 0 ? 'text-[#E7A39B]' : 'text-[#9fc3a9]'}`} data-testid="blue-net">
          {net >= 0 ? '+' : ''}
          {fmtMoney(net)}
        </span>
      </div>
      {last ? <LastBlueStrip r={last} /> : <div className="font-serif-tc text-[12px] text-[#8E9BA3]">目標：禮貌輸給夫人</div>}
      {onCard}
    </div>
  )
}
