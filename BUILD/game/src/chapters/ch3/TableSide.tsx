// CH3 看桌時右邊那一塊（主賭廳與藍廳同一個骨架）：奧斯卡的小肖像和這一手的狀態 → 牌格 → 她的程式（藍廳是懷疑表與手牌紀錄）。
// 用 WorkstationShell 現有的 portrait 插槽放進右欄，不動共用元件。
import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useEngine } from '../../engine'
import { ASSET, MediaImage } from '../../components/Media'
import { KIND_ZH, fmtMoney } from './core'
import type { Kind } from './core'
import { TideCard } from './Plates'
import { GridView } from './TidelineTable'
import type { TrackerView } from './TidelineTable'

/** 奧斯卡的小肖像（CH3 自己的小版本，跟大相紙同一張圖） */
export function OscarThumb() {
  const { gs, line, speaking } = useEngine()
  const oscar = line?.speaker === 'OSCAR'
  return (
    <motion.div
      className="paper-sheet relative h-full w-[112px] shrink-0 p-1 shadow-[0_8px_20px_rgba(0,0,0,0.55)]"
      animate={{ opacity: oscar ? 1 : 0.86 }}
      transition={{ duration: 0.35 }}
      data-testid="oscar-thumb"
    >
      <div className="relative h-full w-full overflow-hidden bg-[#111A22]">
        <MediaImage path={ASSET.portrait(gs.expression)} alt="奧斯卡" className="h-full w-full object-cover object-top" fallback={<div className="h-full w-full bg-[#1B2630]" />} />
        {oscar && speaking && (
          <div className="absolute bottom-1 right-1 flex items-end gap-0.5 bg-[#0A1016]/55 px-1 py-0.5" aria-label="語音聲波">
            {[0, 1, 2].map((i) => (
              <motion.span key={i} className="w-[3px] bg-[#F2ECE0]/90" animate={{ height: [3, 10, 4, 8, 3] }} transition={{ repeat: Infinity, duration: 0.7 + i * 0.13 }} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )
}

/** 提奧多的卡片的入口（收在狀態旁邊，取代螢幕左緣那一張） */
function CardLink({ onCard }: { onCard?: () => void }) {
  if (!onCard) return null
  return (
    <button className="self-start font-serif-tc text-[12px] text-[#9AA6AE] underline decoration-[#9AA6AE]/40 underline-offset-[3px] hover:text-[#E9D9B4]" onClick={onCard} data-testid="side-theo-card">
      提奧多的卡片
    </button>
  )
}

const OUT_ZH: Record<'UP' | 'DOWN' | 'TIE', string> = { UP: '漲', DOWN: '退', TIE: '平' }

/** 主賭廳：這是第幾手、當前潮、籌碼和兩萬的進度、上一手、提示、卡片入口 */
function MainStatus({ v, note, onCard }: { v: TrackerView; note?: string | null; onCard?: () => void }) {
  const pct = Math.min(100, Math.round((v.bank / 20000) * 100))
  const tr = v.tide?.r ?? v.tapGhost ?? null
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1" data-testid="main-status">
      <div className="flex items-center gap-2.5">
        {v.tide ? (
          <TideCard key={`${v.tide.r}${v.tide.s}`} r={v.tide.r} s={v.tide.s} size="sm" testid="live-tide" />
        ) : v.tapGhost ? (
          <TideCard r={v.tapGhost} size="sm" glow testid="live-tide" />
        ) : (
          <TideCard hidden size="sm" testid="live-tide" />
        )}
        <div className="min-w-0 leading-tight">
          <div className="font-serif-tc text-[15px] tracking-[0.06em] text-[#F0E9DC]" data-testid="side-hand">
            第 {Math.max(1, v.hand)} 手
          </div>
          <div className="font-serif-tc text-[12px] text-[#8E9BA3]">{tr ? `當前潮 ${tr}` : v.blocked ? '當前潮 未拍到' : '當前潮'}</div>
        </div>
      </div>
      <div className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="font-serif-tc text-[12px] text-[#8E9BA3]">籌碼</span>
        <span className={`font-mono text-[15px] tabular ${v.bank >= 20000 ? 'text-[#9fc3a9]' : 'text-[#F0E9DC]'}`} data-testid="side-bank">
          {fmtMoney(v.bank)}
        </span>
        <span className="font-mono text-[12px] text-[#6E7D87]">/ 20,000</span>
      </div>
      <div className="h-[5px] w-full bg-[#1A2530]" data-testid="side-progress">
        <motion.div className="h-full bg-[#C89A5B]" initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.45 }} />
      </div>
      <div className="truncate whitespace-nowrap font-serif-tc text-[12px] text-[#D6CEBE]" data-testid="last-flip-strip">
        {v.last ? (
          <>
            <span className="text-[#7F8E98]">上局</span> <span className="font-mono text-[#E9D9B4]">{v.last.prevTide}</span>
            <span className="text-[#6E7D87]"> → </span>
            <span className="font-mono">
              {v.last.card.s}
              {v.last.card.r}
            </span>{' '}
            {OUT_ZH[v.last.outcome]}・押{KIND_ZH[v.last.kind]}{' '}
            <span className={`font-mono tabular ${v.last.net >= 0 ? 'text-[#9fc3a9]' : 'text-[#E7A39B]'}`}>
              {v.last.net >= 0 ? '+' : ''}
              {fmtMoney(v.last.net)}
            </span>
          </>
        ) : (
          <span className="text-[#7F8E98]">等待開牌</span>
        )}
      </div>
      {note && (
        <div className="truncate font-serif-tc text-[12px] text-[#C8A679]" title={note} data-testid="side-note">
          {note}
        </div>
      )}
      <CardLink onCard={onCard} />
    </div>
  )
}

/** 她的程式：哪幾行在算哪一塊（等號左邊的名字含 up／down／tie） */
const LINE_KIND: Record<Kind, RegExp> = {
  UP: /^\s*[\w.]*up[\w.]*\s*(<-|=[^=])/i,
  DOWN: /^\s*[\w.]*(down|dn)[\w.]*\s*(<-|=[^=])/i,
  TIE: /^\s*[\w.]*tie[\w.]*\s*(<-|=[^=])/i,
}

function ProgramPanel({
  v,
  code,
  hoverKind,
  canEdit,
  editHi,
  onEditTool,
  onExtendTool,
}: {
  v: TrackerView
  code: string | null
  hoverKind: Kind | null
  canEdit: boolean
  editHi: boolean
  onEditTool?: () => void
  onExtendTool?: () => void
}) {
  const tool = v.tool
  const status = tool.state === 'none' ? (code ? '已寫好' : '還沒寫') : tool.state === 'error' ? '這一手跑不動' : v.toolHand ? `第 ${v.toolHand} 手・已重跑` : '已執行'
  const hasEv = tool.ev.UP !== undefined || tool.ev.DOWN !== undefined || tool.ev.TIE !== undefined
  const lines = (code ?? '').replace(/\s+$/, '').split('\n')
  const lit = (l: string) => !!hoverKind && LINE_KIND[hoverKind].test(l)
  const box = useRef<HTMLDivElement>(null)
  // 滑到某一塊：把算它的第一行捲進看得到的地方（只捲這一塊，不動整頁）
  useEffect(() => {
    const el = box.current
    if (!el || !hoverKind) return
    const first = el.querySelector<HTMLElement>('[data-lit="1"]')
    if (!first) return
    const top = first.offsetTop - el.offsetTop
    if (top < el.scrollTop || top + first.offsetHeight > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, top - 6)
  }, [hoverKind])
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5 bg-[#0F171E]/86 px-3 py-2" data-testid="tool-panel" data-tool={tool.state}>
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-serif-tc text-[13px] tracking-[0.16em] text-[#C8A679]">我的程式</span>
        <motion.span key={status} initial={{ opacity: 0.2 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} className={`text-[12px] ${tool.state === 'error' ? 'text-[#E7A39B]' : 'text-[#7F8E98]'}`} data-testid="tool-status">
          {status}
        </motion.span>
        <span className="ml-auto" />
        {canEdit && tool.state === 'ok' && !hasEv && onExtendTool && (
          <button className="btn whitespace-nowrap !px-2 !py-0.5 !text-[12px]" onClick={onExtendTool} data-testid="tool-extend">
            押一百平均賺多少？
          </button>
        )}
        {(canEdit || editHi) && tool.state !== 'none' && onEditTool && (
          <motion.button
            className={`btn whitespace-nowrap !px-2 !py-0.5 !text-[12px] ${editHi ? '!border-[#E9D9B4] !text-[#F4EFE4]' : 'btn-ghost'}`}
            animate={editHi ? { boxShadow: ['0 0 0 0 rgba(233,217,180,0.0)', '0 0 0 3px rgba(233,217,180,0.55)', '0 0 0 0 rgba(233,217,180,0.0)'] } : { boxShadow: '0 0 0 0 rgba(0,0,0,0)' }}
            transition={editHi ? { repeat: Infinity, duration: 1.4 } : { duration: 0.2 }}
            disabled={!canEdit}
            onClick={onEditTool}
            data-testid="tool-edit"
            data-hi={editHi ? 1 : 0}
          >
            改程式
          </motion.button>
        )}
      </div>
      {tool.state === 'error' && (
        <div className="shrink-0 truncate font-mono text-[12px] text-[#E7A39B]" title={tool.err} data-testid="tool-error">
          {tool.err}
        </div>
      )}
      <div ref={box} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden" data-testid="tool-code">
        {code &&
          lines.map((l, i) => {
            const on = lit(l)
            const comment = /^\s*#/.test(l)
            return (
              <div
                key={i}
                className={`whitespace-pre px-1.5 font-mono text-[12px] leading-[18px] transition-colors ${on ? 'bg-[#1D3328] text-[#EFE9DC]' : comment ? 'text-[#5F6E78]' : hoverKind ? 'text-[#6E7D87]' : 'text-[#A9B4BB]'}`}
                data-lit={on ? 1 : 0}
              >
                {l || ' '}
              </div>
            )
          })}
      </div>
    </div>
  )
}

/** 主賭廳右邊那一塊 */
export function MainSide({
  v,
  code,
  hoverKind,
  canEdit,
  editHi,
  onEditTool,
  onExtendTool,
  onFixLedger,
  onPickNine,
  note,
  onCard,
  program = true,
}: {
  v: TrackerView
  code: string | null
  hoverKind: Kind | null
  canEdit: boolean
  editHi: boolean
  onEditTool?: () => void
  onExtendTool?: () => void
  onFixLedger?: () => void
  onPickNine?: () => void
  note?: string | null
  onCard?: () => void
  /** 有選項要選的時候收起程式，把右欄下半讓給選項 */
  program?: boolean
}) {
  return (
    <div className="flex min-h-0 flex-col gap-2.5" style={{ flex: program ? '100 1 0%' : '0 1 auto' }} data-testid="main-side">
      <div className="flex h-[128px] shrink-0 gap-3">
        <OscarThumb />
        <MainStatus v={v} note={note} onCard={onCard} />
      </div>
      <GridView v={v} wide slim hoverKind={hoverKind} onFixLedger={onFixLedger} onPickNine={onPickNine} />
      {program && <ProgramPanel v={v} code={code} hoverKind={hoverKind} canEdit={canEdit} editHi={editHi} onEditTool={onEditTool} onExtendTool={onExtendTool} />}
    </div>
  )
}

/** 藍廳右邊那一塊：小肖像和這一手的狀態 → 懷疑表 → 牌格 → 手牌紀錄 */
export function BlueSide({ status, meter, grid, record, program = true }: { status: ReactNode; meter: ReactNode; grid: ReactNode; record: ReactNode; program?: boolean }) {
  return (
    <div className="flex min-h-0 flex-col gap-2.5" style={{ flex: program ? '100 1 0%' : '0 1 auto' }} data-testid="blue-side">
      <div className="flex h-[112px] shrink-0 gap-3">
        <OscarThumb />
        {status}
      </div>
      {meter}
      {grid}
      {program && record}
    </div>
  )
}

export { CardLink }
