// CH3 主賭廳舞台：極簡高質感歐陸諜報桌面（少字、重層次、懸停即懂）。
// 無 R 任務時展開為 56:44 寬屏（左：16:9 完整實景＋潮牌與簡潔結算｜右：剩餘牌格＋三列精算表，懸停下注鈕即時點亮對應贏牌）；
// 寫 R1／R2 時收合為左欄精簡版，把中欄讓給 R 分析終端，且隱藏精算數值保留手算樂趣。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { KIND_ZH, SUITS, fmtMoney, mult, net100 } from './core'
import { blockNums } from './betrow'
import type { Card, Kind } from './core'
import { TideCard } from './Plates'
import type { FeltState } from './felt'
import { TableStage, Tweed } from './TableFelt'
import type { CamZoom } from './TableFelt'
import { CARD_LINES, CARD_TITLE } from './TheoCard'
import type { ToolView } from './tool'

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
  /** 玩家自己的程式這一手算出來的東西（分析欄只顯示這個） */
  tool: ToolView
  /** 程式最近一次是用第幾手的牌跑的 */
  toolHand: number | null
  bank: number
  hand: number
  last: LastMainFlip | null
  blocked: boolean
  tapGhost: number | null
  flash: string | null
  spot: number | null
  montage: boolean
  /** 敲杯記下的點數跟攝影機後來拍到的不一樣：牌格照玩家記的顯示，等玩家自己更正 */
  mismatch: { heard: number; actual: Card } | null
  /** 下令面板上正在疊的注（還在奧斯卡手邊） */
  stack: { kind: Kind; amt: number } | null
  /** 通訊鍵按下：這一注推出去了（id 每次遞增，觸發推注演出） */
  push: { kind: Kind; amt: number; id: number } | null
  /** 桌上實際的牌（袖扣鏡頭畫面）。沒有就只畫空桌 */
  felt?: FeltState
  /** 開牌後的收付演出（輸＝收走、贏＝賠過來再收回） */
  settle?: 'lose' | 'win' | null
  /** 第 6 手多推過來的那一枚 */
  extra?: 'out' | 'back' | null
  /** 鏡頭推近（第 8 手） */
  zoom?: CamZoom | null
  /** 敲杯：每敲一次（含重播）加一，粗花呢上浮出「叮」 */
  dings?: number
}

const keyOf = (c: Card) => `${c.r}${c.s}`

/** 押一百押中了實際淨賺多少（賠付以十元為單位捨去）：「+30」「+300」「+1,000」 */
export const netShort = (kind: Kind, t: number) => `+${fmtMoney(net100(kind, t))}`

/** 絨布上印的理論倍率（規則卡用）：「×3」「×0.33」「×10」 */
export function multShort(kind: Kind, t: number): string {
  if (kind === 'TIE') return '×10'
  const m = mult(kind, t)
  if (Math.abs(m - Math.round(m)) < 1e-6) return `×${Math.round(m)}`
  return `×${m.toFixed(2)}`
}

const OUTCOME_ZH: Record<'UP' | 'DOWN' | 'TIE', string> = { UP: '漲', DOWN: '退', TIE: '平' }

export function TidelineTable({
  tab,
  onTab,
  v,
  doc,
  onDoc,
  wide = false,
  onFixLedger,
  hoverKind = null,
  tableName = '五號桌',
  briefOpen = false,
  onBriefDone,
  camOverlay,
  onPickNine,
  betRow,
  camIntro = false,
}: {
  tab: MainTab
  onTab: (t: MainTab) => void
  v: TrackerView
  doc: DocId
  onDoc: (d: DocId) => void
  wide?: boolean
  onFixLedger?: () => void
  hoverKind?: Kind | null
  tableName?: string
  briefOpen?: boolean
  onBriefDone?: () => void
  /** 疊在袖扣鏡頭畫面上的東西（示範的「開牌」、第 4 手的 1 到 9） */
  camOverlay?: ReactNode
  /** 第 20 手：牌格裡剩下的 9 可以點 */
  onPickNine?: () => void
  /** 看桌時貼在鏡頭正下方的下注列 */
  betRow?: ReactNode
  /** 第一段寫完第一次回到看桌：鏡頭從角落推到最大 */
  camIntro?: boolean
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
          <span className="font-serif-tc text-[#8E9BA3]" data-testid="tracker-hand">
            第 {Math.max(1, v.hand)} 手，共 24 手
          </span>
        </div>
      </div>

      {wide ? (
        <StageFit row={betRow} intro={camIntro}>
          {tab === 'docs' ? (
            <div className="absolute inset-0 flex flex-col">
              <Docs doc={doc} onDoc={onDoc} />
            </div>
          ) : (
            <LiveCam v={v} tableName={tableName} overlay={camOverlay} />
          )}
        </StageFit>
      ) : (
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={tab} className="absolute inset-0 flex flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              {tab === 'live' && <LiveView v={v} tableName={tableName} overlay={camOverlay} />}
              {tab === 'grid' && <GridView v={v} hoverKind={hoverKind} onFixLedger={onFixLedger} onPickNine={onPickNine} />}
              {tab === 'docs' && <Docs doc={doc} onDoc={onDoc} />}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {briefOpen && onBriefDone && <MainRuleCard tableName={tableName} onDone={onBriefDone} />}
      </AnimatePresence>
    </div>
  )
}

/** 進主賭廳坐下時的極簡桌卡：一張圖解＋三行短句，清爽不囉唆。 */
function MainRuleCard({ tableName, onDone }: { tableName: string; onDone: () => void }) {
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
          <span className="font-serif-tc text-[11px] text-[#7A2926]" data-testid="rule-card-table">{tableName}</span>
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
          <li data-testid="rule-card-tie">押漲或押退時開出平潮，只輸一半。</li>
          <li>
            <strong className="text-[#7A2926]">看牌格：</strong>右側的牌格記著每個點數還剩幾張。勝算要妳自己算，下面三塊的數字一開始是空的。
          </li>
          <li>
            <strong className="text-[#7A2926]">破門檻：</strong>24 手內從 5,000 贏到 <strong>20,000</strong> 進藍廳。押多少由妳定，按通訊鍵奧斯卡才會推注。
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

/** 看桌時的鏡頭與下注列：鏡頭維持 16:9，寬度取「欄寬」和「扣掉下注列之後的高度」兩者能放下的最大值，下注列跟鏡頭同寬 */
export const BET_ROW_H = 92
export function StageFit({ row, intro = false, children }: { row?: ReactNode; intro?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState<number | null>(null)
  const reduced = useReducedMotion()
  const hasRow = !!row
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setW(Math.floor(Math.min(el.clientWidth, ((el.clientHeight - (hasRow ? BET_ROW_H + 8 : 0)) * 16) / 9)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [hasRow])
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col items-center gap-2" data-testid="tideline-wide">
      <motion.div
        className="relative shrink-0 overflow-hidden bg-[#0B1410]"
        style={{ width: w ?? '100%', aspectRatio: '16 / 9', transformOrigin: '0% 0%' }}
        initial={intro && !reduced ? { scale: 0.42, opacity: 0.55 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        data-testid="cam-box"
      >
        {children}
      </motion.div>
      {row && (
        <div className="relative z-[5] shrink-0" style={{ width: w ?? '100%', height: BET_ROW_H }} data-testid="bet-row-box">
          {row}
        </div>
      )}
    </div>
  )
}

/** 看桌時的袖扣鏡頭（放大版；當前潮、上局、籌碼都收到右邊那一塊） */
function LiveCam({ v, tableName, overlay }: { v: TrackerView; tableName: string; overlay?: ReactNode }) {
  const chips = { stack: v.stack, push: v.push, settle: v.settle, extra: v.extra }
  return (
    <div className="absolute inset-0 overflow-hidden" data-testid="live-view">
      {/* 袖扣攝影機戴在他推注的那隻手上：推出去的瞬間整個畫面（底圖、牌、籌碼、手）跟著往前一頓 */}
      <TableStage felt={v.felt} tide={v.tide} chips={chips} kenBurns={0.025} zoom={v.zoom} />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 90px 20px rgba(8,12,10,0.6)' }} />
      <div className="absolute left-2.5 top-2 flex items-center gap-1.5 bg-[#0D141A]/80 px-2 py-0.5 text-[12px] tracking-[0.18em] text-[#D6CEBE]">
        <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9B3430]" animate={{ opacity: [1, 0.25, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} />
        袖扣攝影機{tableName && `・${tableName}`}
      </div>
      {(v.felt ? v.felt.camOff : v.blocked) && <Tweed className="z-10" dings={v.dings} />}
      {overlay}
    </div>
  )
}

function LiveView({ v, tableName, overlay }: { v: TrackerView; tableName: string; overlay?: ReactNode }) {
  const chips = { stack: v.stack, push: v.push, settle: v.settle, extra: v.extra }
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0B1410]" data-testid="live-view">
      <TableStage felt={v.felt} tide={v.tide} chips={chips} kenBurns={0.03} narrow zoom={v.zoom} />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 120px 30px rgba(8,12,10,0.75)' }} />
      {/* 窄版的粗花呢在資訊列下面：被擋住時資訊列照樣看得到（上面本來就不會有真正的牌） */}
      {(v.felt ? v.felt.camOff : v.blocked) && <Tweed dings={v.dings} />}
      {overlay}
      <div className="absolute left-2.5 top-2 flex items-center gap-1.5 bg-[#0D141A]/75 px-2 py-0.5 text-[11px] tracking-[0.18em] text-[#D6CEBE]">
        <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9B3430]" animate={{ opacity: [1, 0.25, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} />
        袖扣攝影機{tableName && `・${tableName}`}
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
    </div>
  )
}

export function GridView({
  v,
  wide = false,
  slim = false,
  hoverKind = null,
  onFixLedger,
  onPickNine,
}: {
  v: TrackerView
  wide?: boolean
  /** 看桌時右邊那一塊：只放牌格（上局、程式另外排） */
  slim?: boolean
  hoverKind?: Kind | null
  onFixLedger?: () => void
  onPickNine?: () => void
}) {
  const t = v.tide?.r ?? v.tapGhost ?? null
  const validTide = !!t && t > 1 && t < 9
  const leftRemain = v.counts.reduce((a, b) => a + b, 0)

  return (
    <div className={`flex flex-col bg-[#0F171E]/86 ${slim ? 'shrink-0 gap-2 px-3 py-2' : 'min-h-0 flex-1 gap-3 px-3.5 py-3'}`} data-testid="grid-view">
      {/* 頂部極簡狀態列：剩牌數＋左右退漲視覺方向 */}
      <div className="flex shrink-0 items-center justify-between text-[12px]" data-testid="tide-split-bar">
        <span className="font-serif-tc tracking-[0.14em] text-[#8E9BA3]">
          牌盒餘 <span className="font-mono text-[#E4DFD4]">{leftRemain}</span> 張
          {v.blocked && <span className="ml-2 text-[#E7A39B]">未拍到</span>}
          {v.tapGhost && !v.tide && <span className="ml-2 text-[#C8A679]">敲杯 {v.tapGhost}</span>}
        </span>
        {validTide ? (
          <div className="flex items-center gap-2 font-mono text-[12px]">
            <span className={`transition-colors ${hoverKind === 'DOWN' ? 'text-[#DCEAF4]' : 'text-[#7F95A6]'}`}>← 退</span>
            <span className="bg-[#C89A5B]/20 px-1.5 py-0.5 text-[#E9D9B4]">潮 {t}</span>
            <span className={`transition-colors ${hoverKind === 'UP' ? 'text-[#BFE3CB]' : 'text-[#7FA390]'}`}>漲 →</span>
          </div>
        ) : (
          <span className="font-serif-tc text-[#C8A679]">{t === 1 || t === 9 ? `死潮 ${t}` : '待開牌'}</span>
        )}
      </div>

      {v.mismatch && (
        <div className="flex shrink-0 items-center justify-between gap-2 bg-[#1C1616] px-2.5 py-1.5 text-[12px]" data-testid="ledger-mismatch">
          <span className="font-serif-tc text-[#E4DFD4]">
            牌格上記的是 <span className="font-mono text-[#E9D9B4]">{v.mismatch.heard}</span>，鏡頭補拍到桌上那張是{' '}
            <span className="font-mono text-[#E9D9B4]">
              {v.mismatch.actual.s}
              {v.mismatch.actual.r}
            </span>
          </span>
          {onFixLedger && (
            <button className="btn whitespace-nowrap !px-2 !py-0.5 !text-[12px]" onClick={onFixLedger} data-testid="ledger-fix">
              更正牌格
            </button>
          )}
        </div>
      )}

      {/* 九欄 × 四花色 剩牌矩陣（懸停下注列某一塊即時亮出她的程式算進去的牌） */}
      <div className="grid shrink-0 grid-cols-[20px_repeat(9,1fr)] gap-x-1 gap-y-1">
        <span />
        {Array.from({ length: 9 }, (_, i) => {
          const rank = i + 1
          const isT = t === rank
          const empty = v.counts[i] === 0
          const litCol = (hoverKind === 'UP' && !!v.tool.up?.[i]) || (hoverKind === 'DOWN' && !!v.tool.down?.[i]) || (hoverKind === 'TIE' && validTide && rank === t!)
          return (
            <div
              key={i}
              className={`pb-0.5 text-center font-mono text-[12.5px] transition-colors ${
                isT ? 'bg-[#C89A5B] font-bold text-[#131B22]' : litCol ? 'text-[#F4EFE4]' : empty ? 'text-[#42505A]' : 'text-[#8E9BA3]'
              }`}
              style={{ boxShadow: v.tool.up?.[i] ? 'inset 0 -3px 0 #72A88B' : v.tool.down?.[i] ? 'inset 0 -3px 0 #7BA0BA' : undefined }}
              data-tool-mark={v.tool.up?.[i] ? 'up' : v.tool.down?.[i] ? 'down' : undefined}
            >
              {rank}
            </div>
          )
        })}
        {SUITS.map((s) => (
          <Row key={s} suit={s} v={v} t={t} validTide={validTide} wide={wide && !slim} hoverKind={hoverKind} onPickNine={onPickNine} />
        ))}
        <span />
        {v.counts.map((c, i) => (
          <div key={i} className={`pt-0.5 text-center font-mono text-[12px] tabular ${c === 0 ? 'text-[#3C4A54]' : 'text-[#C8D0D6]'}`} data-testid={`remain-${i + 1}`}>
            {c === 0 ? '·' : c}
          </div>
        ))}
      </div>

      {!slim && v.last && <LastFlipStrip last={v.last} compact />}

      {!slim && (
        <div className="mt-auto flex shrink-0 items-center justify-between gap-2 text-[12px] text-[#6E7D87]">
          <span className="min-w-0 truncate">
            {v.montage ? '快轉：奧斯卡照妳的程式押' : v.tool.up ? (
              <>
                <span className="mr-1 inline-block h-[3px] w-3 align-middle" style={{ background: '#72A88B' }} />
                程式圈作漲的點數
                {v.tool.down && (
                  <>
                    <span className="ml-2 mr-1 inline-block h-[3px] w-3 align-middle" style={{ background: '#7BA0BA' }} />
                    圈作退的
                  </>
                )}
              </>
            ) : '最下面一列＝各點數還剩幾張'}
          </span>
          <span className="shrink-0">花色無關輸贏</span>
        </div>
      )}
    </div>
  )
}

const MINUS = '\u2212'
const signed = (x: number) => (x > 0 ? `+${fmtMoney(x)}` : x < 0 ? `${MINUS}${fmtMoney(-x)}` : '0')

/**
 * 下注列的一塊（押退、押平潮、押漲）。三行：名稱和中的機率｜中了拿多少、沒中賠多少｜平均賺賠。
 * 機率和平均只來自她的程式（沒算就空著）；中了和沒中只來自 settle（桌規）。不標哪一塊比較好。
 */
export function BetBlock({
  k,
  v,
  amt,
  blank = false,
  on = false,
  hovered = false,
  win,
}: {
  k: Kind
  v: TrackerView
  /** 這一塊照多少錢算（選了或滑到哪一疊籌碼；都沒有＝100） */
  amt: number
  /** 示範兩手：不顯示字 */
  blank?: boolean
  on?: boolean
  hovered?: boolean
  /** 第 20 手：「中了」換成可以點的理由 */
  win?: (text: string) => ReactNode
}) {
  const tool = v.tool
  const t = v.tide?.r ?? v.tapGhost ?? null
  const fresh = tool.state === 'ok'
  // 三行的數字全部走 blockNums（機率、平均＝她的程式；中了、沒中＝settle）
  const { p, gain, loss, avg } = blockNums(k, v.tool, t, amt)
  const winText = gain === null ? '' : `中了 ${signed(gain)}`
  return (
    <div
      className={`relative flex h-full min-w-0 flex-col justify-center gap-0.5 px-2.5 py-1.5 transition-colors ${on ? 'bg-[#1F2B33]' : hovered ? 'bg-[#18232B]' : 'bg-[#0F171E]/92'}`}
      style={{ boxShadow: on ? 'inset 0 0 0 1.5px #C89A5B' : 'inset 0 0 0 1px rgba(214,206,190,0.12)' }}
      data-testid={`bet-block-${k}`}
    >
      {!blank && (
        <>
          <div className="flex items-baseline justify-between gap-2 whitespace-nowrap">
            <span className={`font-serif-tc text-[15px] tracking-[0.06em] ${on || hovered ? 'text-[#F0E9DC]' : 'text-[#D6CEBE]'}`}>押{KIND_ZH[k]}</span>
            <span className="text-[15px] tabular-nums text-[#E9D9B4]" data-testid={`bet-p-${k}`}>
              {p === undefined ? '' : `${(p * 100).toFixed(1)}%`}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1.5 whitespace-nowrap text-[12px] tabular-nums" data-testid={`bet-pay-${k}`}>
            {gain === null ? <span>&nbsp;</span> : win ? win(winText) : <span className="text-[#9fc3a9]">{winText}</span>}
            {loss !== null && <span className="text-[#E7A39B]">沒中 {signed(loss)}</span>}
          </div>
          <div className="whitespace-nowrap text-[12px] tabular-nums text-[#C8D0D6]" data-testid={`bet-ev-${k}`}>
            {avg === undefined ? '\u00a0' : `平均 ${Math.abs(avg) < 0.5 ? '0' : signed(Math.round(avg))}`}
          </div>
        </>
      )}
      {!blank && hovered && fresh && tool.stakes && tool.fin?.[k] && <FinalRow fin={tool.fin[k]!} stakes={tool.stakes} amt={amt} />}
    </div>
  )
}

/** 第三段寫完以後：滑鼠停在某一塊時，從那一塊的上緣往上長出來的第 4 行，跟著選的籌碼疊換（還沒選用押一百） */
function FinalRow({ fin, stakes, amt }: { fin: number[]; stakes: number[]; amt: number }) {
  const i = stakes.indexOf(amt)
  if (i < 0) return null
  return (
    <div
      className="pointer-events-none absolute bottom-full left-0 mb-1 whitespace-nowrap bg-[#0D141A]/92 px-2.5 py-1 font-serif-tc text-[12px] text-[#D6CEBE] shadow-[0_6px_14px_rgba(0,0,0,0.5)]"
      data-testid="tool-final"
    >
      照這樣押到最後一手：<span className="font-mono tabular text-[#EFE9DC]">× {fin[i].toFixed(2)}</span>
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
  onPickNine,
}: {
  suit: string
  v: TrackerView
  t: number | null
  validTide: boolean
  wide: boolean
  hoverKind: Kind | null
  onPickNine?: () => void
}) {
  return (
    <>
      <span className="self-center font-serif-tc text-[12px] text-[#7D8A92]">{suit}</span>
      {Array.from({ length: 9 }, (_, i) => {
        const rank = i + 1
        const k = `${rank}${suit}`
        const gone = v.gone.has(k)
        const isTide = !!v.tide && v.tide.r === rank && v.tide.s === suit
        const spot = v.spot === rank && !gone
        // 牌格的底色只跟著玩家自己的程式走：程式把哪些點數算作漲／退，那幾欄才上色。程式寫錯，顏色就跟著錯。
        const markUp = !!v.tool.up?.[i]
        const markDown = !!v.tool.down?.[i]
        const matchesHover = !gone && ((hoverKind === 'UP' && markUp) || (hoverKind === 'DOWN' && markDown) || (hoverKind === 'TIE' && validTide && rank === t!))
        const anyMark = hoverKind === 'UP' ? !!v.tool.up : hoverKind === 'DOWN' ? !!v.tool.down : hoverKind === 'TIE'
        const dimmedByHover = !gone && !!hoverKind && anyMark && !matchesHover && !isTide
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
                : markUp
                  ? '#445C56'
                  : markDown
                    ? '#435563'
                    : '#4B5258'
        const pickable = !!onPickNine && rank === 9 && !gone
        return (
          <motion.div
            key={k}
            className={`${wide ? 'h-[26px]' : 'h-[22px]'} ${pickable ? 'cursor-pointer hover:outline hover:outline-2 hover:outline-[#E9D9B4]' : ''}`}
            role={pickable ? 'button' : undefined}
            tabIndex={pickable ? 0 : undefined}
            onClick={pickable ? onPickNine : undefined}
            onKeyDown={pickable ? (e) => e.key === 'Enter' && onPickNine!() : undefined}
            data-pick-nine={pickable ? 1 : undefined}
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
            ['doc10', '本桌規則'],
            ['doc11', '倍率表'],
            ['doc12', '提奧多的卡片'],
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
            <li>四、每手最低 100，上限 5,000。押漲或押退時開出平潮，只輸一半。</li>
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
          <div className="mt-2.5 text-[12px] text-[#4F5A62]">平潮另押：×10。賠率印死在絨布上，牌盒裡剩什麼牌要自己數。實際付款以十元為單位捨去：押一百、×0.33，桌上只付 30。</div>
        </Sheet>
      )}
      {doc === 'doc12' && (
        <Sheet title={CARD_TITLE} tag="DOC-12">
          <ul className="space-y-1.5" data-testid="theo-card-doc">
            {CARD_LINES.map((l) => (
              <li key={l}>{l}</li>
            ))}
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
