// CH3 藍廳舞台：極簡高質感歐陸諜報寬屏（左：16:9 完整實景＋當前潮與上局結果｜右：剩餘牌格懸停聯動＋極簡異常監測條）。
// 寫 R3–R6 時收合為左欄精簡版，把中欄讓給 R 分析終端。
import { AnimatePresence, motion } from 'framer-motion'
import { SUITS, fmtMoney } from './core'
import type { BlueRound, Call, Card } from './core'
import { Ch3Plate, TideCard } from './Plates'

export type BlueTab = 'live' | 'grid'

export interface BlueView {
  tide: Card | null
  counts: number[]
  gone: Set<string>
  rounds: BlueRound[]
  round: number
  stake: number
  flash: string | null
  flagged: boolean
  canAct: boolean
  askedNoor: boolean
  askedVdb: boolean
}

export function BlueRoomTable({
  tab,
  onTab,
  v,
  wide = false,
  hoverCall = null,
  briefOpen = false,
  onBriefDone,
  onFlag,
  onAsk,
}: {
  tab: BlueTab
  onTab: (t: BlueTab) => void
  v: BlueView
  wide?: boolean
  hoverCall?: Call | null
  briefOpen?: boolean
  onBriefDone?: () => void
  onFlag: () => void
  onAsk: (who: 'noor' | 'vdb') => void
}) {
  const last = v.rounds[v.rounds.length - 1]
  const exp = last?.expWins ?? 0
  const obs = last?.wins ?? 0
  const net = last?.cum ?? 0
  const odd = !!last && last.tail < 0.05
  const scale = Math.max(6, Math.ceil(Math.max(exp, obs) + 1))

  const livePane = wide ? (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden" data-testid="blue-live">
      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-[#0E1626]">
        <Ch3Plate id="il_sp3_04_blue_room" kenBurns={0.02} className="absolute inset-0 h-full w-full" />
        <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 80px 18px rgba(8,12,20,0.65)' }} />
        <div className="absolute left-2.5 top-2 flex items-center gap-1.5 bg-[#0D141A]/80 px-2 py-0.5 text-[11px] tracking-[0.18em] text-[#D6CEBE]">
          <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#4E7A9E]" animate={{ opacity: [1, 0.35, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} />
          私人藍廳・努兒
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center bg-[#0F171E]/86 px-3.5 py-2.5">
        <div className="flex items-center gap-4">
          <div className="flex shrink-0 flex-col items-center gap-1">
            <span className="text-[10px] tracking-[0.28em] text-[#C8A679]">當前潮</span>
            {v.tide ? <TideCard key={`${v.tide.r}${v.tide.s}`} r={v.tide.r} s={v.tide.s} size="md" testid="blue-tide" /> : <TideCard hidden size="md" />}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            {last ? (
              <LastBlueStrip r={last} />
            ) : (
              <div className="bg-[#0D141A]/75 px-3 py-1.5 font-serif-tc text-[12px] text-[#8E9BA3]">目標：禮貌輸給夫人，同時盯緊發牌異常</div>
            )}
            <div className="flex items-center gap-2 text-[11px] text-[#7F8E98]">
              <span className="shrink-0">紀錄</span>
              <div className="flex flex-wrap gap-1">
                {v.rounds.length === 0 ? (
                  <span className="text-[#56646E]">尚無</span>
                ) : (
                  v.rounds.slice(-8).map((r) => (
                    <span
                      key={r.round}
                      className={`px-1.5 py-0.5 font-mono text-[10.5px] ${r.win ? 'bg-[#3C2224] text-[#E7A39B]' : 'bg-[#22332C] text-[#9fc3a9]'}`}
                      title={r.win ? '你贏了' : '夫人贏'}
                    >
                      {r.call === 'UP' ? '漲' : '退'}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  ) : (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0E1626]" data-testid="blue-live">
      <Ch3Plate id="il_sp3_04_blue_room" kenBurns={0.025} className="absolute inset-0 h-full w-full" />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 120px 30px rgba(8,12,20,0.75)' }} />
      <div className="absolute left-2.5 top-2 flex items-center gap-1.5 bg-[#0D141A]/75 px-2 py-0.5 text-[11px] tracking-[0.18em] text-[#D6CEBE]">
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

  const anomalyBox = (
    <div className="shrink-0 bg-[#0F171E]/88 px-3.5 py-2.5" data-testid="exp-obs">
      <div className="mb-1.5 flex items-baseline justify-between text-[11.5px]">
        <span className="font-serif-tc tracking-[0.14em] text-[#D6CEBE]">發牌異常監測</span>
        <AnimatePresence>
          {odd && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="whitespace-nowrap font-serif-tc text-[11px] font-semibold text-[#E7A39B]" data-testid="odd-hint">
              異常！請標記
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      {(
        [
          ['照機率該贏', exp, '#7A8C99'],
          ['實際竟然贏', obs, '#A84844'],
        ] as [string, number, string][]
      ).map(([label, val, c]) => (
        <div key={label} className="grid grid-cols-[66px_1fr_38px] items-center gap-2 py-0.5 text-[11.5px]">
          <span className="text-[#8E9BA3]">{label}</span>
          <div className="relative h-[8px] bg-[#1B2630]">
            <motion.div className="h-full" style={{ background: c }} initial={false} animate={{ width: `${(val / scale) * 100}%` }} transition={{ duration: 0.45 }} />
            {odd && label === '實際竟然贏' && <div className="absolute -top-[3px] h-[14px] w-px bg-[#E7A39B]" style={{ left: `${(exp / scale) * 100}%` }} />}
          </div>
          <span className={`text-right font-mono tabular ${label === '實際竟然贏' && odd ? 'text-[#E7A39B]' : 'text-[#E4DFD4]'}`}>
            {label === '照機率該贏' ? val.toFixed(2) : val}
          </span>
        </div>
      ))}
      <div className="mt-2 flex flex-nowrap items-center gap-1.5">
        <button
          className={`btn whitespace-nowrap !px-2.5 !py-0.5 !text-[11px] ${v.flagged ? 'btn-on' : ''} ${odd && !v.flagged ? 'hint-pulse' : ''}`}
          disabled={v.flagged || !v.canAct || v.rounds.length === 0}
          onClick={onFlag}
          data-testid="flag-luck"
        >
          {v.flagged ? '已標記異常' : '標記：勝率異常'}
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
          <span>R{Math.min(12, v.round + 1)} / 12</span>
          <span className="text-[#8E9BA3]">注 {v.stake.toLocaleString('en-US')}</span>
        </div>
      </div>

      {wide ? (
        <div className="grid min-h-0 flex-1 grid-cols-[56fr_44fr] gap-3 overflow-hidden" data-testid="blue-wide">
          {livePane}
          <div className="flex min-h-0 flex-col gap-2.5 overflow-hidden">
            <BlueGrid v={v} wide hoverCall={hoverCall} />
            {anomalyBox}
          </div>
        </div>
      ) : (
        <>
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} className="absolute inset-0 flex flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                {tab === 'live' ? livePane : <BlueGrid v={v} hoverCall={hoverCall} />}
              </motion.div>
            </AnimatePresence>
          </div>
          {anomalyBox}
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
            <strong className="text-[#E9D9B4]">抓出異常：</strong>若一直想輸卻一直贏，馬上按<strong>「標記：勝率異常」</strong>。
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
  const eerie = r.win && r.intent === 'LOSE'
  return (
    <div className="flex items-center justify-between gap-2 bg-[#0D141A]/85 px-3 py-1.5 text-[12px]" data-testid="blue-last-strip">
      <span className="flex items-center gap-1.5 font-serif-tc text-[#D6CEBE]">
        <span className="text-[#7F8E98]">R{r.round}</span>
        <span className="font-mono text-[#E9D9B4]">{r.tide}</span>
        <span className="text-[#6E7D87]">→</span>
        <span className="font-mono text-[#F0E9DC]">{r.card}</span>
        <span className="bg-[#1B2732] px-1.5 py-0.5 text-[10.5px] text-[#C8D3DA]">{outZh}</span>
      </span>
      <span className={`font-mono tabular ${eerie ? 'text-[#E7A39B]' : r.win ? 'text-[#D6CEBE]' : 'text-[#9fc3a9]'}`}>
        喊{callZh} · {eerie ? `竟贏 +${fmtMoney(r.net)}` : r.win ? `贏 +${fmtMoney(r.net)}` : `夫人贏`}
      </span>
    </div>
  )
}

function BlueGrid({ v, wide = false, hoverCall = null }: { v: BlueView; wide?: boolean; hoverCall?: Call | null }) {
  const t = v.tide?.r ?? null
  const validTide = !!t && t > 1 && t < 9
  const nDn = validTide ? v.counts.slice(0, t! - 1).reduce((a, b) => a + b, 0) : 0
  const nUp = validTide ? v.counts.slice(t!).reduce((a, b) => a + b, 0) : 0
  const leftRemain = v.counts.reduce((a, b) => a + b, 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 bg-[#0F171E]/86 px-3.5 py-2.5" data-testid="blue-grid">
      <div className="flex shrink-0 items-center justify-between text-[11px]" data-testid="blue-split-bar">
        <span className="font-serif-tc tracking-[0.12em] text-[#8E9BA3]">
          餘 <span className="font-mono text-[#E4DFD4]">{leftRemain}</span> 張
        </span>
        {validTide ? (
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className={`transition-colors ${hoverCall === 'DOWN' ? 'text-[#DCEAF4]' : 'text-[#7F95A6]'}`}>← 退 {nDn}</span>
            <span className="bg-[#C89A5B]/20 px-1.5 py-0.5 text-[#E9D9B4]">潮 {t}</span>
            <span className={`transition-colors ${hoverCall === 'UP' ? 'text-[#BFE3CB]' : 'text-[#7FA390]'}`}>漲 {nUp} →</span>
          </div>
        ) : (
          <span className="font-serif-tc text-[#8E9BA3]">剩牌矩陣</span>
        )}
      </div>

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
          <Row key={s} suit={s} v={v} t={t} validTide={validTide} wide={wide} hoverCall={hoverCall} />
        ))}
        <span />
        {v.counts.map((c, i) => (
          <div key={i} className={`pt-0.5 text-center font-mono text-[11.5px] tabular ${c === 0 ? 'text-[#3C4A54]' : 'text-[#C8D0D6]'}`}>
            {c === 0 ? '·' : c}
          </div>
        ))}
      </div>

      <div className="mt-auto text-[10.5px] text-[#6E7D87]">剩越少張那側越容易輸 · 滑鼠移到喊注鈕可預覽</div>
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
      <span className="self-center font-serif-tc text-[11px] text-[#7D8A92]">{suit}</span>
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
