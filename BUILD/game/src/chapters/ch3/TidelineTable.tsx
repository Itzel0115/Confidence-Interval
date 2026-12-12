// CH3 主賭廳舞台：極簡高質感歐陸諜報桌面（少字、重層次、懸停即懂）。
// 無 R 任務時展開為 56:44 寬屏（左：16:9 完整實景＋潮牌與簡潔結算｜右：剩餘牌格＋三列精算表，懸停下注鈕即時點亮對應贏牌）；
// 寫 R1／R2 時收合為左欄精簡版，把中欄讓給 R 分析終端，且隱藏精算數值保留手算樂趣。
import { AnimatePresence, motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { KIND_ZH, SUITS, fmtMoney, mult } from './core'
import type { Card, Kind, Probs } from './core'
import { Ch3Plate, TideCard } from './Plates'

export type MainTab = 'live' | 'grid' | 'docs'
export type DocId = 'doc10' | 'doc11' | 'doc12'

export interface LastMainFlip {
  prevTide: number
  card: Card
  kind: Kind
  amt: number
  net: number
  outcome: 'UP' | 'DOWN' | 'TIE'
}

export interface TrackerView {
  tide: Card | null
  counts: number[]
  gone: Set<string>
  p: Probs | null
  ev: Record<Kind, number> | null
  bank: number
  hand: number
  last: LastMainFlip | null
  blocked: boolean
  tapGhost: number | null
  flash: string | null
  spot: number | null
  montage: boolean
}

const keyOf = (c: Card) => `${c.r}${c.s}`

/** 極簡零歧義倍率標示：「×3」「×0.33」「×10」 */
export function multShort(kind: Kind, t: number): string {
  if (kind === 'TIE') return '×10'
  const m = mult(kind, t)
  if (Math.abs(m - Math.round(m)) < 1e-6) return `×${Math.round(m)}`
  return `×${m.toFixed(2)}`
}

const fmtEv = (ev: number) => {
  const val = ev * 100
  if (Math.abs(val) < 0.05) return '0.0'
  return `${val > 0 ? '+' : ''}${val.toFixed(1)}`
}

const OUTCOME_ZH: Record<'UP' | 'DOWN' | 'TIE', string> = { UP: '漲', DOWN: '退', TIE: '平' }

export function TidelineTable({
  tab,
  onTab,
  v,
  doc,
  onDoc,
  calc = true,
  wide = false,
  hoverKind = null,
  tableName = '五號桌',
  briefOpen = false,
  onBriefDone,
}: {
  tab: MainTab
  onTab: (t: MainTab) => void
  v: TrackerView
  doc: DocId
  onDoc: (d: DocId) => void
  calc?: boolean
  wide?: boolean
  hoverKind?: Kind | null
  tableName?: string
  briefOpen?: boolean
  onBriefDone?: () => void
}) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-2" data-testid="tideline-table">
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {wide ? (
          <>
            <button
              className={`btn whitespace-nowrap !px-2.5 !py-1 !text-[12px] ${tab !== 'docs' ? 'btn-on' : ''}`}
              onClick={() => onTab('grid')}
              data-testid="tab-grid"
            >
              賭桌與牌格
            </button>
            <button
              className={`btn whitespace-nowrap !px-2.5 !py-1 !text-[12px] ${tab === 'docs' ? 'btn-on' : ''}`}
              onClick={() => onTab('docs')}
              data-testid="tab-docs"
            >
              桌卡筆記
            </button>
          </>
        ) : (
          (
            [
              ['live', '實景'],
              ['grid', '牌格'],
              ['docs', '筆記'],
            ] as [MainTab, string][]
          ).map(([k, label]) => (
            <button key={k} className={`btn whitespace-nowrap !px-2 !py-1 !text-[12px] ${tab === k ? 'btn-on' : ''}`} onClick={() => onTab(k)} data-testid={`tab-${k}`}>
              {label}
            </button>
          ))
        )}
        <div className="ml-auto flex items-center gap-3 whitespace-nowrap font-mono text-[12px] tabular text-[#D6CEBE]" data-testid="tracker-bank">
          <span>
            <span className="mr-1 font-serif-tc text-[11px] text-[#8E9BA3]">籌碼</span>
            <span className={v.bank >= 20000 ? 'text-[#9fc3a9]' : 'text-[#F0E9DC]'}>{fmtMoney(v.bank)}</span>
            {wide && <span className="ml-1 text-[11px] text-[#6E7D87]">/ 20,000</span>}
          </span>
          <span className="text-[#8E9BA3]">H{Math.max(1, v.hand)} / 24</span>
        </div>
      </div>

      {wide ? (
        <div className="grid min-h-0 flex-1 grid-cols-[56fr_44fr] gap-3 overflow-hidden" data-testid="tideline-wide">
          <LiveView v={v} tableName={tableName} wide />
          {tab === 'docs' ? <Docs doc={doc} onDoc={onDoc} /> : <GridView v={v} calc={calc} wide hoverKind={hoverKind} />}
        </div>
      ) : (
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={tab} className="absolute inset-0 flex flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              {tab === 'live' && <LiveView v={v} tableName={tableName} />}
              {tab === 'grid' && <GridView v={v} calc={calc} hoverKind={hoverKind} />}
              {tab === 'docs' && <Docs doc={doc} onDoc={onDoc} />}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {briefOpen && onBriefDone && <MainRuleCard onDone={onBriefDone} />}
      </AnimatePresence>
    </div>
  )
}

/** 進主賭廳坐下時的極簡桌卡：一張圖解＋三行短句，清爽不囉唆。 */
function MainRuleCard({ onDone }: { onDone: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-20 flex items-center justify-center bg-[#090F15]/78 p-4"
      data-testid="main-rule-card"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        className="paper-sheet w-full max-w-[480px] px-6 py-5 text-[#222B33] shadow-[0_24px_48px_rgba(0,0,0,0.65)]"
        style={{ background: '#E2DAC9' }}
      >
        <div className="flex items-baseline justify-between pb-2" style={{ boxShadow: '0 1px 0 rgba(34,43,51,0.2)' }}>
          <span className="font-serif-tc text-[15px] font-bold tracking-[0.28em]">潮線・桌規速讀</span>
          <span className="font-mono text-[11px] text-[#7A2926]">五號桌</span>
        </div>

        <div className="mt-3.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-[#16202A] px-3.5 py-2.5 text-center text-[#E4DFD4]">
          <div>
            <div className="font-serif-tc text-[12.5px] text-[#9EB2C0]">← 退（比潮小）</div>
            <div className="mt-0.5 font-mono text-[11px] text-[#7F8E98]">1 2 3 4 5 6</div>
          </div>
          <div className="bg-[#C89A5B] px-3 py-1 text-[#131B22]">
            <div className="text-[9.5px] tracking-[0.2em]">當前潮</div>
            <div className="font-mono text-[17px] font-bold leading-tight">7</div>
          </div>
          <div>
            <div className="font-serif-tc text-[12.5px] text-[#9fc3a9]">漲（比潮大）→</div>
            <div className="mt-0.5 font-mono text-[11px] text-[#7F8E98]">8 9</div>
          </div>
        </div>

        <ul className="mt-3.5 space-y-1.5 font-serif-tc text-[13px] leading-[1.6]">
          <li>
            <strong className="text-[#7A2926]">看大小：</strong>猜下一張比「潮」大（漲）、小（退）或同點（平潮）；1／9 死潮重翻。
          </li>
          <li>
            <strong className="text-[#7A2926]">看綠點：</strong>右側精算表亮綠代表這手有利可加注；全暗時押最低 100 過場。
          </li>
          <li>
            <strong className="text-[#7A2926]">破門檻：</strong>24 手內從 5,000 贏到 <strong>20,000</strong> 進藍廳（滑鼠移到下注鈕會點亮對應牌格）。
          </li>
        </ul>

        <div className="mt-4 flex justify-end">
          <button
            className="bg-[#1C2731] px-5 py-2 font-serif-tc text-[13px] tracking-[0.18em] text-[#EFE9DC] transition-colors hover:bg-[#273644]"
            onClick={onDone}
            data-testid="main-rule-ok"
          >
            先看兩手示範牌 ▸
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

function LastFlipStrip({ last, compact = false }: { last: LastMainFlip; compact?: boolean }) {
  const win = last.net >= 0
  return (
    <div
      className={`flex items-center justify-between gap-2 bg-[#0D141A]/85 px-3 ${compact ? 'py-1 text-[11px]' : 'py-1.5 text-[12px]'}`}
      data-testid="last-flip-strip"
    >
      <span className="flex items-center gap-1.5 font-serif-tc text-[#D6CEBE]">
        <span className="text-[#7F8E98]">上局</span>
        <span className="font-mono text-[#E9D9B4]">{last.prevTide}</span>
        <span className="text-[#6E7D87]">→</span>
        <span className="font-mono text-[#F0E9DC]">
          {last.card.s}
          {last.card.r}
        </span>
        <span className="bg-[#1B2732] px-1.5 py-0.5 text-[10.5px] text-[#C8D3DA]">{OUTCOME_ZH[last.outcome]}</span>
      </span>
      <span className={`font-mono tabular ${win ? 'text-[#9fc3a9]' : 'text-[#E7A39B]'}`}>
        押{KIND_ZH[last.kind]} {win ? '+' : ''}
        {fmtMoney(last.net)}
      </span>
    </div>
  )
}

function Tweed() {
  return (
    <div
      className="absolute inset-0 z-10 flex items-end justify-center pb-4"
      style={{
        background: 'repeating-linear-gradient(45deg, #4A3F35 0 6px, #5A4D40 6px 12px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.25) 0 6px, transparent 6px 12px)',
        backgroundBlendMode: 'multiply',
      }}
      data-testid="cam-blocked"
    >
      <span className="bg-[#0D141A]/80 px-2 py-0.5 font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">畫面被西裝擋住</span>
    </div>
  )
}

function LiveView({ v, tableName, wide = false }: { v: TrackerView; tableName: string; wide?: boolean }) {
  const pct = Math.min(100, Math.round((v.bank / 20000) * 100))
  if (wide) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden" data-testid="live-view">
        <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-[#0B1410]">
          <Ch3Plate id="il_sp3_01_main_hall" kenBurns={0.025} className="absolute inset-0 h-full w-full" />
          <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 80px 18px rgba(8,12,10,0.65)' }} />
          <div className="absolute left-2.5 top-2 flex items-center gap-1.5 bg-[#0D141A]/80 px-2 py-0.5 text-[11px] tracking-[0.18em] text-[#D6CEBE]">
            <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9B3430]" animate={{ opacity: [1, 0.25, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} />
            袖扣攝影機・{tableName}
          </div>
          {v.blocked && <Tweed />}
        </div>

        <div className="flex min-h-0 flex-1 flex-col justify-center bg-[#0F171E]/86 px-3.5 py-2.5">
          <div className="flex items-center gap-4">
            <div className="flex shrink-0 flex-col items-center gap-1">
              <span className="text-[10px] tracking-[0.28em] text-[#C8A679]">當前潮</span>
              {v.tide ? (
                <TideCard key={keyOf(v.tide)} r={v.tide.r} s={v.tide.s} size="md" testid="live-tide" />
              ) : v.tapGhost ? (
                <TideCard r={v.tapGhost} size="md" glow testid="live-tide" />
              ) : (
                <TideCard hidden size="md" testid="live-tide" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              {v.last ? (
                <LastFlipStrip last={v.last} />
              ) : (
                <div className="bg-[#0D141A]/75 px-3 py-1.5 font-serif-tc text-[12px] text-[#8E9BA3]">等待開牌</div>
              )}
              <div className="space-y-1">
                <div className="flex items-baseline justify-between text-[11px]">
                  <span className="font-serif-tc tracking-[0.12em] text-[#8E9BA3]">藍廳門檻</span>
                  <span className="font-mono text-[#D6CEBE]">{fmtMoney(v.bank)} / 20,000</span>
                </div>
                <div className="h-[5px] w-full bg-[#1A2530]">
                  <motion.div className="h-full bg-[#C89A5B]" initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.45 }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0B1410]" data-testid="live-view">
      <Ch3Plate id="il_sp3_01_main_hall" kenBurns={0.03} className="absolute inset-0 h-full w-full" />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 120px 30px rgba(8,12,10,0.75)' }} />
      <div className="absolute left-2.5 top-2 flex items-center gap-1.5 bg-[#0D141A]/75 px-2 py-0.5 text-[11px] tracking-[0.18em] text-[#D6CEBE]">
        <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9B3430]" animate={{ opacity: [1, 0.25, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} />
        袖扣攝影機・{tableName}
      </div>
      <div className="relative z-[1] mt-auto flex flex-col gap-1.5 p-2.5">
        <div className="flex items-end justify-center gap-4 self-center bg-[#0D141A]/78 px-4 py-2">
          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] tracking-[0.28em] text-[#C8A679]">當前潮</span>
            {v.tide ? (
              <TideCard key={keyOf(v.tide)} r={v.tide.r} s={v.tide.s} size="md" testid="live-tide" />
            ) : v.tapGhost ? (
              <TideCard r={v.tapGhost} size="md" glow testid="live-tide" />
            ) : (
              <TideCard hidden size="md" testid="live-tide" />
            )}
          </div>
          {v.last && (
            <div className="flex flex-col items-start gap-0.5 pb-1">
              <span className="text-[10px] tracking-[0.2em] text-[#8E9BA3]">上局</span>
              <span className={`font-mono text-[15px] tabular ${v.last.net >= 0 ? 'text-[#9fc3a9]' : 'text-[#E7A39B]'}`}>
                {v.last.net >= 0 ? '+' : ''}
                {fmtMoney(v.last.net)}
              </span>
            </div>
          )}
        </div>
        {v.last && <LastFlipStrip last={v.last} compact />}
      </div>
      {v.blocked && <Tweed />}
    </div>
  )
}

function GridView({ v, calc, wide = false, hoverKind = null }: { v: TrackerView; calc: boolean; wide?: boolean; hoverKind?: Kind | null }) {
  const t = v.tide?.r ?? v.tapGhost ?? null
  const validTide = !!t && t > 1 && t < 9
  const leftRemain = v.counts.reduce((a, b) => a + b, 0)
  const nDn = validTide ? v.counts.slice(0, t! - 1).reduce((a, b) => a + b, 0) : 0
  const nUp = validTide ? v.counts.slice(t!).reduce((a, b) => a + b, 0) : 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 bg-[#0F171E]/86 px-3.5 py-3" data-testid="grid-view">
      {/* 頂部極簡狀態列：剩牌數＋左右退漲視覺方向 */}
      <div className="flex shrink-0 items-center justify-between text-[11px]" data-testid="tide-split-bar">
        <span className="font-serif-tc tracking-[0.14em] text-[#8E9BA3]">
          牌盒餘 <span className="font-mono text-[#E4DFD4]">{leftRemain}</span> 張
          {v.blocked && <span className="ml-2 text-[#E7A39B]">未拍到</span>}
          {v.tapGhost && !v.tide && <span className="ml-2 text-[#C8A679]">敲杯 {v.tapGhost}</span>}
        </span>
        {validTide ? (
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className={`transition-colors ${hoverKind === 'DOWN' ? 'text-[#DCEAF4]' : 'text-[#7F95A6]'}`}>← 退 {nDn}</span>
            <span className="bg-[#C89A5B]/20 px-1.5 py-0.5 text-[#E9D9B4]">潮 {t}</span>
            <span className={`transition-colors ${hoverKind === 'UP' ? 'text-[#BFE3CB]' : 'text-[#7FA390]'}`}>漲 {nUp} →</span>
          </div>
        ) : (
          <span className="font-serif-tc text-[#C8A679]">{t === 1 || t === 9 ? `死潮 ${t}` : '待開牌'}</span>
        )}
      </div>

      {/* 九欄 × 四花色 剩牌矩陣（懸停右側下注按鈕即時亮出贏牌區） */}
      <div className="grid shrink-0 grid-cols-[20px_repeat(9,1fr)] gap-x-1 gap-y-1">
        <span />
        {Array.from({ length: 9 }, (_, i) => {
          const rank = i + 1
          const isT = t === rank
          const empty = v.counts[i] === 0
          const litCol = validTide && ((hoverKind === 'UP' && rank > t!) || (hoverKind === 'DOWN' && rank < t!) || (hoverKind === 'TIE' && rank === t!))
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
          <Row key={s} suit={s} v={v} t={t} validTide={validTide} wide={wide} hoverKind={hoverKind} />
        ))}
        <span />
        {v.counts.map((c, i) => (
          <div key={i} className={`pt-0.5 text-center font-mono text-[11.5px] tabular ${c === 0 ? 'text-[#3C4A54]' : 'text-[#C8D0D6]'}`} data-testid={`remain-${i + 1}`}>
            {c === 0 ? '·' : c}
          </div>
        ))}
      </div>

      {/* 極簡三列精算表：方向 ｜ 命中率 ｜ 倍率 ｜ 每百期望（亮綠＝有利，暗灰＝不利） */}
      {!calc ? (
        <div className="shrink-0 bg-[#141F28] py-3 text-center font-serif-tc text-[12px] tracking-[0.12em] text-[#C8A679]" data-testid="calc-hidden">
          精算數值已收起，請在右側 R 終端手算
        </div>
      ) : v.p && validTide ? (
        <div className="shrink-0 space-y-1.5 border-t border-white/10 pt-2.5" data-testid="prob-bars">
          <div className="grid grid-cols-[34px_1fr_44px_42px_58px] items-center gap-2 text-[10px] tracking-[0.12em] text-[#6E7D87]">
            <span>方向</span>
            <span>命中</span>
            <span className="text-right">機率</span>
            <span className="text-right">倍率</span>
            <span className="text-right">每百期望</span>
          </div>
          {(
            [
              ['UP', '漲', v.p.up, v.ev?.UP ?? -1],
              ['DOWN', '退', v.p.dn, v.ev?.DOWN ?? -1],
              ['TIE', '平潮', v.p.tie, v.ev?.TIE ?? -1],
            ] as [Kind, string, number, number][]
          ).map(([k, label, p, ev]) => {
            const pos = ev > 0.0005
            const hovered = hoverKind === k
            return (
              <div
                key={k}
                className={`grid grid-cols-[34px_1fr_44px_42px_58px] items-center gap-2 px-1 py-1 text-[12px] transition-colors ${
                  hovered ? 'bg-[#1D2C38]' : pos ? 'bg-[#152521]/85' : ''
                }`}
                data-testid={pos ? `ev-pos-${k}` : undefined}
              >
                <span className={`font-serif-tc ${pos || hovered ? 'text-[#F0E9DC]' : 'text-[#8E9BA3]'}`}>{label}</span>
                <div className="h-[7px] bg-[#1B2630]">
                  <motion.div
                    className="h-full"
                    style={{ background: pos ? '#72A88B' : hovered ? '#9AAAB6' : '#586975' }}
                    initial={false}
                    animate={{ width: `${(p * 100).toFixed(1)}%` }}
                    transition={{ duration: 0.35 }}
                  />
                </div>
                <span className={`text-right font-mono tabular ${pos || hovered ? 'text-[#EFE9DC]' : 'text-[#8E9BA3]'}`}>{(p * 100).toFixed(1)}%</span>
                <span className={`text-right font-mono tabular text-[11.5px] ${pos ? 'text-[#E9D9B4]' : 'text-[#7F8E98]'}`}>{multShort(k, t!)}</span>
                <span className={`flex items-center justify-end gap-1 font-mono tabular ${pos ? 'font-semibold text-[#9fc3a9]' : 'text-[#6E7D87]'}`} data-testid={`ev-${k}`}>
                  {fmtEv(ev)}
                  {pos && <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#7FD1A1]" aria-label="有利" />}
                </span>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="shrink-0 py-3 text-center font-serif-tc text-[12px] text-[#8E9BA3]">{t === 1 || t === 9 ? '死潮重翻' : '等待開牌'}</div>
      )}

      {!wide && v.last && <LastFlipStrip last={v.last} compact />}

      <div className="mt-auto flex shrink-0 items-center justify-between text-[10.5px] text-[#6E7D87]">
        <span>{v.montage ? '示範／常規進行中' : '綠點＝有利可加注 · 全暗＝押 100 過場'}</span>
        <span>花色無關輸贏</span>
      </div>
    </div>
  )
}

function Row({
  suit,
  v,
  t,
  validTide,
  wide,
  hoverKind,
}: {
  suit: string
  v: TrackerView
  t: number | null
  validTide: boolean
  wide: boolean
  hoverKind: Kind | null
}) {
  return (
    <>
      <span className="self-center font-serif-tc text-[11px] text-[#7D8A92]">{suit}</span>
      {Array.from({ length: 9 }, (_, i) => {
        const rank = i + 1
        const k = `${rank}${suit}`
        const gone = v.gone.has(k)
        const isTide = !!v.tide && v.tide.r === rank && v.tide.s === suit
        const spot = v.spot === rank && !gone
        const matchesHover =
          !gone &&
          validTide &&
          ((hoverKind === 'UP' && rank > t!) || (hoverKind === 'DOWN' && rank < t!) || (hoverKind === 'TIE' && rank === t!))
        const dimmedByHover = !gone && !!hoverKind && validTide && !matchesHover && !isTide
        const bg = isTide
          ? '#C89A5B'
          : gone
            ? '#172028'
            : spot
              ? '#E9D9B4'
              : matchesHover
                ? hoverKind === 'UP'
                  ? '#72A88B'
                  : hoverKind === 'DOWN'
                    ? '#7BA0BA'
                    : '#D4B07A'
                : validTide && rank > t!
                  ? '#445C56'
                  : validTide && rank < t!
                    ? '#435563'
                    : '#5D5A52'
        return (
          <motion.div
            key={k}
            className={wide ? 'h-[26px]' : 'h-[22px]'}
            style={{
              background: bg,
              opacity: gone && !isTide ? 0.45 : dimmedByHover ? 0.38 : 1,
              boxShadow: v.flash === k ? '0 0 0 2px #E9D9B4' : undefined,
            }}
            initial={false}
            animate={{ scale: v.flash === k ? [1, 1.15, 1] : 1 }}
            transition={{ duration: 0.35 }}
            data-cell={k}
            data-gone={gone ? 1 : 0}
          />
        )
      })}
    </>
  )
}

// ---------------------------------------------------------------- 桌卡與筆記（實體紙感）
function Sheet({ title, tag, children }: { title: string; tag: string; children: ReactNode }) {
  return (
    <div className="paper-sheet min-h-0 flex-1 overflow-y-auto px-5 py-4 text-[#242D35]" style={{ background: '#E2DAC9' }}>
      <div className="flex items-baseline justify-between pb-2" style={{ boxShadow: '0 1px 0 rgba(36,45,53,0.2)' }}>
        <span className="font-serif-tc text-[15px] font-bold tracking-[0.2em]">{title}</span>
        <span className="font-mono text-[11px] text-[#7A2926]">{tag}</span>
      </div>
      <div className="mt-3 font-serif-tc text-[13px] leading-[1.75]">{children}</div>
    </div>
  )
}

function Docs({ doc, onDoc }: { doc: DocId; onDoc: (d: DocId) => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="docs-view">
      <div className="flex shrink-0 flex-wrap gap-1.5">
        {(
          [
            ['doc10', 'DOC-10 規則'],
            ['doc11', 'DOC-11 倍率表'],
            ['doc12', 'DOC-12 牌桌上的 O.'],
          ] as [DocId, string][]
        ).map(([k, label]) => (
          <button key={k} className={`btn !px-2 !py-0.5 !text-[11.5px] ${doc === k ? 'btn-on' : ''}`} onClick={() => onDoc(k)} data-testid={`doc-${k}`}>
            {label}
          </button>
        ))}
      </div>
      {doc === 'doc10' && (
        <Sheet title="潮線・本桌規則" tag="DOC-10">
          <ol className="space-y-1.5">
            <li>一、牌盒 36 張：1 到 9 各四張，花色不影響輸贏。</li>
            <li>二、翻開的基準牌叫「潮」：下一張比它大是漲、小是退、同點是平潮。</li>
            <li>三、開出的牌成為新潮；1 或 9 算死潮直接重翻。</li>
            <li>四、每手最低 100，上限 5,000；押漲／退遇平潮輸一半。</li>
          </ol>
        </Sheet>
      )}
      {doc === 'doc11' && (
        <Sheet title="潮線・倍率表" tag="DOC-11">
          <div className="grid grid-cols-[44px_1fr_1fr] gap-x-3 gap-y-0.5 font-mono text-[12.5px]">
            <span className="font-serif-tc text-[#5B473C]">潮</span>
            <span className="font-serif-tc text-[#5B473C]">押漲</span>
            <span className="font-serif-tc text-[#5B473C]">押退</span>
            {[2, 3, 4, 5, 6, 7, 8].map((t) => (
              <Frag key={t} t={t} />
            ))}
          </div>
          <div className="mt-2.5 text-[12px] text-[#4F5A62]">平潮另押：×10。新牌時每格皆負期望，須靠算剩牌找亮綠機會。</div>
        </Sheet>
      )}
      {doc === 'doc12' && (
        <Sheet title="牌桌上的 O.（提奧多的索引卡）" tag="DOC-12">
          <ul className="space-y-1.5">
            <li>他給小費會比該給的多一點。別攔，那是他在記人。</li>
            <li>他說「我有感覺」的時候，請他報一個數字。</li>
            <li>他輸了會微笑，贏了會道歉。贏太多的晚上要特別注意他。</li>
            <li>他記得每一個發牌員的名字。發牌員也會記得他。</li>
          </ul>
          <div className="mt-3 text-right text-[12px] italic text-[#5B473C]">提奧多，鉛筆字</div>
        </Sheet>
      )}
    </div>
  )
}

function Frag({ t }: { t: number }) {
  return (
    <>
      <span>{t}</span>
      <span>{multShort('UP', t)}</span>
      <span>{multShort('DOWN', t)}</span>
    </>
  )
}
