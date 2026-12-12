// 中欄：艾達的 R 分析終端（T-12g／T-12h：正宗 RStudio 格局）。
// 上＝R 語法編輯區：唯一寫程式的地方（任務填空，或頂欄一鍵切「自由試跑」任意 Base R；無任務時常駐試跑腳本）；
// 下＝純唯讀主控台：只呈現執行結果，不放任何輸入框；進新題時保持乾淨。
// 三拍節奏：送出通過 → 只印玩家那段的結果並停住（唯讀通過態）→ Space／「繼續 ▸」才出圖、進下一段。
// 積木模式：點空格 → 在該空格正下方（或上方防裁切處）浮出 2–3 項自動補全，點選即填入並跳下一格；不再佔用底部高度。
// 寫 R 時「分析終端／檢視圖紙」智慧切換（執行成功自動亮出圖紙）；無圖時 PlotPane 折疊成 28px 狀態條。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { PlotPane, PlotStrip } from './PlotPane'
import type { GridData } from './PlotPane'
import { useRLab } from './RLab'
import { BLANK_RE, MODE_LABEL, MODE_SUB, answers, blankIds, fillTemplate, isOneClick, parseFree, solution, templateFor } from './tasks'
import type { RMode, RTask } from './tasks'

const C_TEXT = '#E4DFD4'
const C_FN = '#8EB0B8'
const C_NOTE = '#729684'
const C_PROMPT = '#D6CEBE'
const C_ERR = '#D0837B'
const BRASS = '#C89A5B'
const FN_RE = /([A-Za-z_.][A-Za-z0-9_.]*)(?=\()/g
const WRAP = { overflowWrap: 'break-word', wordBreak: 'normal', whiteSpace: 'pre-wrap' } as const

/** 三色語法著色：註解鼠尾草綠、函式名冷青冰藍、其餘冷象牙白。 */
export function Code({ text }: { text: string }) {
  const hash = (() => {
    let inStr: string | null = null
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]
      if (inStr) {
        if (ch === inStr) inStr = null
      } else if (ch === '"' || ch === "'") inStr = ch
      else if (ch === '#') return i
    }
    return -1
  })()
  const body = hash >= 0 ? text.slice(0, hash) : text
  const note = hash >= 0 ? text.slice(hash) : ''
  const parts: ReactNode[] = []
  let last = 0
  for (const m of body.matchAll(FN_RE)) {
    parts.push(body.slice(last, m.index))
    parts.push(
      <span key={m.index} style={{ color: C_FN }}>
        {m[0]}
      </span>,
    )
    last = (m.index ?? 0) + m[0].length
  }
  parts.push(body.slice(last))
  return (
    <>
      {parts}
      {note && <span style={{ color: C_NOTE }}>{note}</span>}
    </>
  )
}

/** 積木選項的固定亂序：同一格每次順序一樣，但正解不會永遠排在第一個。 */
function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
function chipOrder<T extends { v: string }>(blankId: string, chips: T[]): T[] {
  return chips
    .slice(0, 3)
    .map((c) => ({ c, k: hashStr(`${blankId}::${c.v}`) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.c)
}

function ConsoleLineView({ kind, text }: { kind: string; text: string }) {
  if (kind === 'in') {
    const prompt = text.slice(0, 2)
    return (
      <div style={WRAP}>
        <span style={{ color: C_PROMPT, opacity: 0.6 }}>{prompt}</span>
        <Code text={text.slice(2)} />
      </div>
    )
  }
  const color = kind === 'err' || kind === 'warn' ? C_ERR : kind === 'note' ? C_NOTE : C_TEXT
  return <div style={{ ...WRAP, color, opacity: kind === 'out' ? 0.92 : 1 }}>{text}</div>
}

export function RTerminal({ lit, tagsFor, gridData }: { lit: boolean; tagsFor?: (label: string) => string[]; gridData?: GridData | null }) {
  const lab = useRLab()
  const scroller = useRef<HTMLDivElement>(null)
  /** 自由試跑腳本：跨題保留（像 RStudio 的 Untitled 腳本） */
  const [scratch, setScratch] = useState('')
  const hasTask = !!lab.task
  const plotTab = hasTask && !!lab.plot
  const showPlotInTask = plotTab && lab.view === 'plot'
  const shownLines = lab.showAllHistory ? lab.lines : lab.lines.slice(lab.viewStart)
  const hasHiddenHistory = lab.viewStart > 0
  // 中欄變窄（敘事權重 34fr）時標頭改精簡：縮短「先前紀錄」、收緊間距，確保永遠單行
  const headRef = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const el = headRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 590))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [shownLines.length, lab.task?.id, lab.feedback, showPlotInTask, lab.showAllHistory])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5" aria-label="艾達的 R 分析終端">
      <Brief />
      <div
        className="relative flex min-h-0 flex-1 flex-col bg-[#090E13] shadow-[inset_0_3px_14px_rgba(0,0,0,0.85)] transition-shadow duration-500"
        style={{ boxShadow: lit ? 'inset 0 3px 16px rgba(0,0,0,0.88), 0 0 0 1px rgba(227,218,199,0.08)' : 'inset 0 3px 14px rgba(0,0,0,0.85)' }}
      >
        <div ref={headRef} className={`flex shrink-0 flex-nowrap items-center whitespace-nowrap border-b border-[#E3DAC7]/10 py-1.5 ${narrow ? 'gap-1.5 px-2' : 'gap-2 px-3'}`} data-testid="r-head">
          {plotTab ? (
            <div className={`flex shrink-0 items-center ${narrow ? 'gap-2' : 'gap-3'}`} role="tablist" aria-label="中欄檢視">
              {(
                [
                  ['code', '分析終端'],
                  ['plot', '檢視圖紙'],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={lab.view === v}
                  data-view={v}
                  onClick={() => lab.setView(v)}
                  className={`font-serif-tc shrink-0 whitespace-nowrap pb-0.5 text-[12px] transition-colors ${narrow ? 'tracking-[0.06em]' : 'tracking-[0.18em]'} ${lab.view === v ? 'text-[#F2ECE0] underline decoration-[#9B3430] decoration-2 underline-offset-4' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <span className="min-w-0 truncate whitespace-nowrap font-serif-tc text-[12px] tracking-[0.22em] text-[#8E9BA3]" title="R 分析終端">分析終端 ・ R 4.3</span>
          )}
          <span className="ml-auto" />
          {!hasTask && <ModeSwitch narrow={narrow} />}
        </div>
        {lab.envStrip.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-0 bg-[#0D141B] px-3 py-1 font-mono text-[10.5px] leading-[1.55] text-[#8FA1AB]" aria-label="可用變數" data-testid="r-env">
            <span className="text-[#729684]">變數</span>
            {lab.envStrip.map((v) => (
              <span key={v} className="text-[#C9C2B3]">
                {v}
              </span>
            ))}
          </div>
        )}
        {showPlotInTask && (
          <div className="min-h-0 flex-1 p-1.5" data-testid="task-plot-view">
            <PlotPane plot={lab.plot} tagsFor={tagsFor} gridData={gridData} />
          </div>
        )}
        <div className={`flex min-h-0 flex-1 flex-col ${showPlotInTask ? 'hidden' : ''}`}>
          {/* 上：R 語法編輯區（腳本）；下：統一輸出結果區（主控台）＋常駐 `>` 自由試跑列 */}
          <AnimatePresence mode="wait" initial={false}>
            {lab.task ? (
              <ScriptEditor key={lab.task.id} task={lab.task} narrow={narrow} hidden={showPlotInTask} scratch={scratch} setScratch={setScratch} />
            ) : (
              <motion.div key="scratch" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex shrink-0 flex-col border-b-2 border-[#05080B] bg-[#0E161E]" data-testid="r-scratch">
                <div className={`flex shrink-0 flex-nowrap items-center whitespace-nowrap bg-[#121C25] py-1 ${narrow ? 'gap-1.5 pl-2 pr-1.5' : 'gap-2 pl-3 pr-2'}`}>
                  <span className="font-serif-tc text-[11.5px] tracking-[0.16em] text-[#D6CEBE]">腳本</span>
                  <span className="truncate font-serif-tc text-[11px] text-[#8E9BA3]">・自由試跑</span>
                  <span className="ml-auto" />
                  <TryButton onRun={() => scratch.trim() && lab.repl(scratch)} />
                </div>
                <ScratchArea value={scratch} onChange={setScratch} onRun={() => scratch.trim() && lab.repl(scratch)} minRows={2} maxRows={5} />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex min-h-[78px] flex-1 flex-col" data-testid="r-console-pane">
            <div className="flex shrink-0 items-center gap-2 bg-[#0B1218] px-3 py-[3px]">
              <span className="font-serif-tc text-[10.5px] tracking-[0.24em] text-[#6F818B]">主控台</span>
              <span className="font-mono text-[10px] text-[#4B5D68]">R 4.3.1</span>
              <span className="ml-auto" />
              {hasHiddenHistory && (
                <button
                  onClick={() => lab.setShowAllHistory(!lab.showAllHistory)}
                  className={`shrink-0 whitespace-nowrap font-serif-tc text-[10.5px] transition-colors ${narrow ? 'tracking-normal' : 'tracking-[0.1em]'} ${lab.showAllHistory ? 'text-[#F2ECE0] underline decoration-[#C8A679] underline-offset-4' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
                  title="切換顯示整局 R 歷史或僅顯示本階段"
                  data-testid="r-history-toggle"
                >
                  {lab.showAllHistory ? '僅看本段' : narrow ? `紀錄 (${lab.viewStart})` : `先前紀錄 (${lab.viewStart})`}
                </button>
              )}
            </div>
            <div
              ref={scroller}
              className="r-console min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-1.5 font-mono text-[12.5px] leading-[1.5]"
              style={{ color: C_TEXT }}
              data-testid="r-history"
            >
              {shownLines.length === 0 && <div style={{ color: C_NOTE, opacity: 0.75 }}># 在上方填寫或輸入 R，按下「執行 R」後結果會顯示在這裡</div>}
              {shownLines.map((l, i) => (
                <ConsoleLineView key={i} kind={l.kind} text={l.text} />
              ))}
            </div>
          </div>
        </div>
      </div>
      {!hasTask &&
        (lab.plot ? (
          <div className="min-h-[150px] flex-[1.15]">
            <PlotPane plot={lab.plot} tagsFor={tagsFor} gridData={gridData} />
          </div>
        ) : (
          <PlotStrip />
        ))}
    </div>
  )
}

/** 自由試跑按鈕：不判題、不計答錯，結果印在下半部主控台 */
function TryButton({ onRun }: { onRun: () => void }) {
  return (
    <button
      className="shrink-0 whitespace-nowrap bg-[#22303C] px-3 py-1 font-serif-tc text-[12px] tracking-[0.12em] text-[#E4DFD4] shadow-[0_4px_12px_rgba(0,0,0,0.4)] transition-colors hover:bg-[#2C3D4B]"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onRun}
      data-testid="r-try"
    >
      試跑 R <span aria-hidden>▸</span>
    </button>
  )
}

/** 可直接打字的 R 腳本區（行號槽＋Ctrl+Enter 試跑）；高度隨行數伸縮，零捲動。 */
function ScratchArea({ value, onChange, onRun, minRows, maxRows, autoFocus = false }: { value: string; onChange: (v: string) => void; onRun: () => void; minRows: number; maxRows: number; autoFocus?: boolean }) {
  const lab = useRLab()
  const eg = lab.hasVar('travel_weeks') ? 'dim(travel_weeks)、summary(oscar_log)' : lab.hasVar('tram_log') ? 'summary(tram_log$delay_min)、head(tram_log)' : 'summary(...)、head(...)'
  const lines = value.split('\n').length
  const rows = Math.max(minRows, Math.min(maxRows, lines + 1))
  return (
    <div className="flex py-1.5 pr-3 font-mono text-[12.5px] leading-[1.45]">
      <div className="flex flex-col pt-[3px]">
        {Array.from({ length: rows }, (_, i) => (
          <span key={i} className="w-[2.4ch] select-none pr-[1.2ch] text-right text-[11px] leading-[1.45]" style={{ color: GUTTER }} aria-hidden>
            {i + 1}
          </span>
        ))}
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            e.stopPropagation()
            onRun()
          }
        }}
        autoFocus={autoFocus}
        spellCheck={false}
        wrap="off"
        rows={rows}
        placeholder={`輸入任意 Base R，例如 ${eg}；Ctrl+Enter 試跑`}
        className={`r-console min-w-0 flex-1 resize-none overflow-x-auto border border-[#2F404B] bg-[#0B1218] px-1.5 py-[2px] font-mono text-[12.5px] leading-[1.45] text-[#E4DFD4] outline-none placeholder:font-sans placeholder:text-[11.5px] placeholder:text-[#4F626D] focus:border-[#D6CEBE]/60 ${lines + 1 > maxRows ? 'overflow-y-auto' : 'overflow-y-hidden'}`}
        aria-label="自由試跑 R 腳本"
        data-testid="r-scratch-input"
      />
    </div>
  )
}

/** 艾達的資料簡報：精簡 1–2 行，可收合；分數來源收進 inline 小提示。 */
function Brief() {
  const lab = useRLab()
  const [collapsed, setCollapsed] = useState(false)
  const [src, setSrc] = useState(false)
  const b = lab.brief
  useEffect(() => {
    setCollapsed(false)
    setSrc(false)
  }, [b?.title, b?.lines[0]])
  return (
    <AnimatePresence mode="wait">
      {b && (
        <motion.div
          key={b.title + b.lines[0]}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="shrink-0 bg-[#141D26] px-3 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.38)]"
          data-testid="r-brief"
        >
          <div className="flex items-center gap-2.5">
            <div className="font-serif-tc text-[11px] tracking-[0.22em] text-[#C8A679]">{b.title}</div>
            {b.note && !collapsed && (
              <button className="text-[10.5px] text-[#729684] underline decoration-dotted underline-offset-2 hover:text-[#9fc3a9]" onClick={() => setSrc((v) => !v)}>
                {src ? '收起說明' : '補充說明'}
              </button>
            )}
            <button className="ml-auto text-[10.5px] text-[#8FA1AB] hover:text-[#E4DFD4]" onClick={() => setCollapsed((v) => !v)} data-testid="brief-toggle">
              {collapsed ? '展開' : '收合'}
            </button>
          </div>
          {!collapsed && (
            <>
              {b.lines.map((l, i) => (
                <div key={i} className="mt-0.5 text-[12.5px] leading-[1.52] text-[#E4DFD4]">
                  {l}
                </div>
              ))}
              {src && b.note && <div className="mt-0.5 font-mono text-[11px] leading-snug text-[#729684]"># {b.note}</div>}
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function ModeSwitch({ narrow = false }: { narrow?: boolean }) {
  const lab = useRLab()
  return (
    <div className={`flex shrink-0 flex-nowrap items-center whitespace-nowrap ${narrow ? 'gap-0.5' : 'gap-1'}`} role="radiogroup" aria-label="R 難度">
      {(['blocks', 'cloze', 'free'] as RMode[]).map((m, i) => (
        <span key={m} className={`flex shrink-0 items-center ${narrow ? 'gap-0.5' : 'gap-1'}`}>
          {i > 0 && <span className="text-[#4B616E]">·</span>}
          <button
            role="radio"
            aria-checked={lab.mode === m}
            data-mode={m}
            onClick={() => lab.setMode(m)}
            className={`shrink-0 whitespace-nowrap py-0.5 font-serif-tc text-[11.5px] transition-colors ${narrow ? 'px-0.5 tracking-[0.04em]' : 'px-1 tracking-[0.12em]'} ${lab.mode === m ? 'text-[#F2ECE0] underline decoration-[#9B3430] decoration-2 underline-offset-4' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
            title={`${MODE_LABEL[m]}（${MODE_SUB[m]}）`}
          >
            {MODE_LABEL[m]}
          </button>
        </span>
      ))}
    </div>
  )
}

// ----------------------------------------------------------------- R 語法編輯區（腳本）：中欄上方，含執行鈕與難度切換
const GUTTER = '#46565F'
function ScriptEditor({ task, narrow, hidden, scratch, setScratch }: { task: RTask; narrow: boolean; hidden: boolean; scratch: string; setScratch: (v: string) => void }) {
  const lab = useRLab()
  /** 頂欄一鍵切換：任務腳本（判題）／自由試跑（只看結果、不交卷） */
  const [tab, setTab] = useState<'task' | 'try'>('task')
  const passed = !!lab.solvedPending
  const [vals, setVals] = useState<Record<string, string>>({})
  const [focusId, setFocusId] = useState<string | null>(null)
  const [free, setFree] = useState<string | null>(null)
  const [hint, setHint] = useState(0)
  const oneClick = isOneClick(task, lab.mode)
  const mode: RMode = oneClick ? 'cloze' : lab.mode
  const tpl = templateFor(task, mode)
  const ids = useMemo(() => blankIds(tpl), [tpl])
  const rows = useMemo(() => tpl.split('\n').map((ln) => ln.split(BLANK_RE)), [tpl])
  const inputs = useRef<Record<string, HTMLInputElement | null>>({})
  const chipBtns = useRef<Record<string, HTMLButtonElement | null>>({})
  const runBtn = useRef<HTMLButtonElement>(null)
  const prevMode = useRef<RMode>(mode)

  // 切換難度同步草稿：積木預填格 → 挖空可見；挖空／積木 → 自由沿用；自由 → 挖空／積木反推回空格
  useEffect(() => {
    const from = prevMode.current
    prevMode.current = mode
    if (from === mode) {
      if (mode === 'free' && free === null) setFree(task.freeStart ?? fillTemplate(task.template, vals))
      return
    }
    if (mode === 'free') {
      const any = Object.values(vals).some((v) => v.trim())
      const merged = from === 'blocks' ? { ...prefilled(task), ...vals } : vals
      if (any) setFree(fillTemplate(task.template, merged))
      else if (free === null) setFree(task.freeStart ?? fillTemplate(task.template, vals))
      return
    }
    if (from === 'free' && free !== null) {
      const parsed = parseFree(task, free)
      if (parsed) setVals((v) => ({ ...v, ...parsed }))
    }
    if (from === 'blocks' && mode === 'cloze') setVals((v) => ({ ...prefilled(task), ...v }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  useEffect(() => {
    if (mode === 'cloze' && !oneClick && ids[0]) inputs.current[ids.find((id) => !vals[id]) ?? ids[0]]?.focus({ preventScroll: true })
    if (mode === 'blocks' && !oneClick) setFocusId((f) => (f && ids.includes(f) ? f : ids.find((id) => !vals[id]) ?? ids[0] ?? null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, oneClick, ids])

  const code = oneClick ? solution(task) : mode === 'free' && free !== null ? free : fillTemplate(tpl, vals)
  const run = () => {
    if (passed) {
      lab.confirmSolved()
      return
    }
    if (tab === 'try') {
      if (scratch.trim()) lab.repl(scratch)
      return
    }
    setFocusId(null)
    // 送出通過 → 主動 blur，讓 Space 交給全域「繼續」（不被按鈕或輸入框吃掉）
    if (lab.submit(code)) (document.activeElement as HTMLElement | null)?.blur?.()
  }
  const fillAll = () => {
    const ans = answers(task)
    setVals(ans)
    setFree(fillTemplate(task.template, ans))
    setFocusId(null)
    setHint(3)
  }
  const loadTemplate = () => setFree(fillTemplate(task.template, vals))
  const focusBlank = focusId ? task.blanks.find((b) => b.id === focusId) : undefined
  const place = (v: string) => {
    if (!focusId) return
    const next = { ...vals, [focusId]: v }
    setVals(next)
    const after = ids.slice(ids.indexOf(focusId) + 1).find((id) => !next[id]) ?? ids.find((id) => !next[id])
    if (after) setFocusId(after)
    else {
      setFocusId(null)
      window.setTimeout(() => runBtn.current?.focus({ preventScroll: true }), 30)
    }
  }
  const short = task.logTitle.split('｜')[0]
  const freeLines = (free ?? '').split('\n').length

  const gutter = (n: number) => (
    <span className="w-[2.4ch] shrink-0 select-none pr-[1.2ch] text-right font-mono text-[11px]" style={{ color: GUTTER }} aria-hidden>
      {n}
    </span>
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className={`flex shrink-0 flex-col border-b-2 border-[#05080B] bg-[#0E161E] transition-[max-height] duration-300 ${passed ? 'max-h-[34%]' : 'max-h-[72%]'}`}
      data-testid="r-task"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          run()
        }
      }}
    >
      {/* 編輯區工具列：腳本分頁＋難度切換＋執行鈕（永遠在同一列、零捲動可見） */}
      <div className={`flex shrink-0 flex-nowrap items-center whitespace-nowrap bg-[#121C25] py-1 ${narrow ? 'gap-1 pl-2 pr-1.5' : 'gap-2 pl-3 pr-2'}`} data-testid="r-editor-bar">
        {!narrow && <span className="font-serif-tc text-[11.5px] tracking-[0.16em] text-[#D6CEBE]">腳本</span>}
        {!narrow && <span className="min-w-0 truncate font-serif-tc text-[11px] text-[#8E9BA3]">・{short}</span>}
        <div className={`${narrow ? '' : 'ml-1.5'} flex shrink-0 items-center bg-[#0B1218] p-[2px]`} role="tablist" aria-label="腳本區切換">
          {(
            [
              ['task', narrow ? '任務' : '任務腳本'],
              ['try', narrow ? '試跑' : '自由試跑'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              disabled={passed}
              onClick={() => {
                setTab(k)
                setFocusId(null)
              }}
              className={`whitespace-nowrap ${narrow ? 'px-1.5' : 'px-2'} py-[1px] font-serif-tc text-[11px] tracking-[0.06em] transition-colors disabled:opacity-50 ${tab === k ? 'bg-[#2A3946] text-[#F2ECE0]' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
              data-testid={`r-tab-${k}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="ml-auto" />
        {tab === 'task' && !passed && <ModeSwitch narrow={narrow} />}
        {passed ? (
          <button ref={runBtn} className="r-run shrink-0 whitespace-nowrap !px-3 !py-1 !text-[12px] !tracking-[0.12em]" onClick={() => lab.confirmSolved()} data-testid="r-continue">
            繼續 <span aria-hidden>▸</span>
          </button>
        ) : tab === 'try' ? (
          <TryButton onRun={run} />
        ) : (
          <button
            ref={runBtn}
            className={`r-run shrink-0 whitespace-nowrap ${narrow ? '!px-2 !py-1 !text-[11.5px] !tracking-[0.04em]' : '!px-2.5 !py-1 !text-[12px] !tracking-[0.08em]'}`}
            onClick={(e) => {
              run()
              e.currentTarget.blur()
            }}
            data-testid="r-run"
          >
            {narrow ? '送出' : '執行並送出'} <span aria-hidden>▸</span>
          </button>
        )}
      </div>

      {task.warn && tab === 'task' && !passed && (
        <div className="shrink-0 bg-[#1A1414] px-3 py-1 text-[11.5px] leading-snug" style={{ color: C_ERR }} data-testid="r-task-warn">
          {task.warn}
        </div>
      )}

      {tab === 'try' && !passed ? (
        <ScratchArea value={scratch} onChange={setScratch} onRun={run} minRows={4} maxRows={9} autoFocus />
      ) : (
      <div className={`min-h-0 overflow-y-auto overflow-x-hidden py-1.5 pr-3 ${passed ? 'pointer-events-none opacity-80' : ''}`} data-testid="r-task-code" aria-readonly={passed}>
        {oneClick ? (
          <div className="font-mono text-[12.5px] leading-[1.7]">
            {code.split('\n').map((ln, i) => (
              <div key={i} className="flex" style={WRAP}>
                {gutter(i + 1)}
                <span className="min-w-0 flex-1">
                  <Code text={ln} />
                </span>
              </div>
            ))}
          </div>
        ) : mode === 'free' ? (
          <div className="flex font-mono text-[12.5px] leading-[1.45]">
            <div className="flex flex-col pt-[3px]">
              {Array.from({ length: Math.max(4, freeLines + 1) }, (_, i) => (
                <span key={i} className="leading-[1.45]">
                  {gutter(i + 1)}
                </span>
              ))}
            </div>
            <textarea
              value={free ?? ''}
              onChange={(e) => setFree(e.target.value)}
              spellCheck={false}
              wrap="off"
              rows={Math.max(4, freeLines + 1)}
              className="r-console min-w-0 flex-1 resize-none overflow-x-auto overflow-y-hidden border border-[#2F404B] bg-[#0B1218] px-1.5 py-[2px] font-mono text-[12.5px] leading-[1.45] text-[#E4DFD4] outline-none focus:border-[#D6CEBE]/60"
              aria-label="自由輸入 R 程式碼"
              data-testid="r-free"
            />
          </div>
        ) : (
          <div className="font-mono text-[12.5px] leading-[1.72]">
            {rows.map((parts, r) => (
              <div key={r} className="flex" style={WRAP}>
                {gutter(r + 1)}
                <span className="min-w-0 flex-1">
                  {parts.map((seg, i) => {
                    if (i % 2 === 0) return <Code key={i} text={seg} />
                    const id = seg
                    const b = task.blanks.find((x) => x.id === id)!
                    const n = ids.indexOf(id) + 1
                    if (mode === 'blocks') {
                      const filled = !!vals[id]
                      const on = focusId === id
                      return (
                        <button
                          key={i}
                          ref={(el) => {
                            chipBtns.current[id] = el
                          }}
                          data-blank={id}
                          aria-expanded={on}
                          onClick={() => {
                            if (filled) setVals({ ...vals, [id]: '' })
                            setFocusId(on && !filled ? null : id)
                          }}
                          className="mx-0.5 inline-block px-1.5 text-center align-baseline leading-[1.5] transition-colors"
                          style={{
                            minWidth: '7ch',
                            color: filled ? C_TEXT : on ? '#F2ECE0' : '#7F929C',
                            background: on ? '#22303C' : '#0B1218',
                            borderBottom: `2px solid ${on || !filled ? BRASS : '#2F404B'}`,
                            opacity: !filled && !on ? 0.8 : 1,
                          }}
                          title={filled ? '點一下重選' : `第 ${n} 格：點一下選`}
                        >
                          {filled ? vals[id] : `[ 第 ${n} 格 ]`}
                        </button>
                      )
                    }
                    return (
                      <input
                        key={i}
                        ref={(el) => {
                          inputs.current[id] = el
                        }}
                        data-blank={id}
                        value={vals[id] ?? ''}
                        placeholder="___"
                        spellCheck={false}
                        onFocus={() => setFocusId(id)}
                        onChange={(e) => setVals({ ...vals, [id]: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
                            e.preventDefault()
                            const k = ids.indexOf(id)
                            const nextEmpty = ids.slice(k + 1).find((x) => !(vals[x] ?? '').trim()) ?? ids.find((x) => !(vals[x] ?? '').trim())
                            if (nextEmpty && nextEmpty !== id) inputs.current[nextEmpty]?.focus()
                            else run()
                          }
                        }}
                        className="mx-0.5 inline-block border border-[#2F404B] bg-[#0B1218] px-1 text-center font-mono text-[12.5px] leading-[1.5] text-[#E4DFD4] outline-none focus:border-[#D6CEBE]/70"
                        style={{ width: `${Math.max(5, b.answer.length + 2, (vals[id] ?? '').length + 2)}ch` }}
                      />
                    )
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      )}

      {mode === 'blocks' && !oneClick && focusBlank && !hidden && tab === 'task' && !passed && (
        <ChipPopover
          key={focusBlank.id}
          anchor={chipBtns.current[focusBlank.id] ?? null}
          n={ids.indexOf(focusBlank.id) + 1}
          blankId={focusBlank.id}
          chips={focusBlank.chips}
          onPick={place}
          onClose={() => setFocusId(null)}
        />
      )}

      {passed ? (
        <div className="flex shrink-0 items-center gap-2 bg-[#14211B] px-3 py-1.5" role="status" data-testid="r-passed">
          <span className="h-1.5 w-1.5 shrink-0 bg-[#9FC3A9]" aria-hidden="true" />
          <span className="font-serif-tc text-[12.5px] tracking-[0.06em] text-[#9FC3A9]">執行完成：查看下方結果後，按 Space 或點</span>
          <button className="font-serif-tc text-[12.5px] text-[#F2ECE0] underline decoration-[#9B3430] decoration-2 underline-offset-4 hover:text-white" onClick={() => lab.confirmSolved()} data-testid="r-continue-inline">
            繼續 ▸
          </button>
        </div>
      ) : tab === 'try' ? (
        <div className="flex shrink-0 items-center px-3 pb-1">
          <span className="font-serif-tc text-[11px] text-[#6F818B]">試跑不交卷、不計分；切回「任務腳本」再按「執行並送出」才判題。</span>
          <span className="ml-auto font-mono text-[10px] text-[#5E717C]">Ctrl+Enter 試跑</span>
        </div>
      ) : (
      <div className="flex shrink-0 flex-wrap items-center gap-x-1 gap-y-0 px-2 pb-1">
        {!oneClick && (
          <>
            {mode === 'free' && (
              <button className="r-help" onClick={loadTemplate} data-testid="r-load-template">
                帶入挖空範本
              </button>
            )}
            <button className="r-help" onClick={() => setHint((h) => Math.max(h, 1))} disabled={!task.concept}>
              概念提示
            </button>
            <button className="r-help" onClick={() => setHint((h) => Math.max(h, 2))} disabled={!task.syntax}>
              語法提示
            </button>
            <button className="r-help" onClick={fillAll} data-testid="r-fill">
              填入解答
            </button>
          </>
        )}
        <span className="ml-auto font-mono text-[10px] text-[#5E717C]">{mode === 'cloze' && !oneClick ? 'Enter 下一格／送出' : mode === 'blocks' && !oneClick ? '點空格選積木・Ctrl+Enter 送出' : 'Ctrl+Enter 送出'}</span>
      </div>
      )}
      {!passed && tab === 'task' && (hint >= 1 || lab.feedback) && (
        <div className="shrink-0 px-3 pb-1.5">
          {hint >= 1 && task.concept && (
            <div className="text-[12px] leading-snug" style={{ color: C_NOTE }}>
              # {task.concept}
            </div>
          )}
          {hint >= 2 && task.syntax && (
            <div className="mt-0.5 text-[12px] leading-snug" style={{ color: C_NOTE }}>
              # {task.syntax}
            </div>
          )}
          {lab.feedback && (
            <div className="mt-0.5 text-[12.5px] leading-snug" style={{ color: C_ERR }} data-testid="r-feedback">
              {lab.feedback}
            </div>
          )}
        </div>
      )}
    </motion.div>
  )
}

/** 積木：行內浮動自動補全。貼在該空格正下方；下方空間不夠（會壓到底部字幕帶）就翻到上方；左右夾在視窗內。 */
const SUB_BAND = 82
function ChipPopover({
  anchor,
  n,
  blankId,
  chips,
  onPick,
  onClose,
}: {
  anchor: HTMLElement | null
  n: number
  blankId: string
  chips: { v: string; zh: string }[]
  onPick: (v: string) => void
  onClose: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean; show: boolean }>({ left: -9999, top: -9999, above: false, show: false })
  useLayoutEffect(() => {
    let raf = 0
    const tick = () => {
      const el = box.current
      if (anchor && el) {
        const r = anchor.getBoundingClientRect()
        const show = r.width > 0 && r.height > 0
        const pw = el.offsetWidth
        const ph = el.offsetHeight
        const vw = window.innerWidth
        const vh = window.innerHeight
        const left = Math.round(Math.min(Math.max(8, r.left), vw - pw - 8))
        const above = r.bottom + 4 + ph > vh - SUB_BAND && r.top - 4 - ph > 8
        const top = Math.round(above ? r.top - 4 - ph : r.bottom + 4)
        setPos((p) => (p.left === left && p.top === top && p.above === above && p.show === show ? p : { left, top, above, show }))
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [anchor])
  useEffect(() => {
    const down = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null
      if (!t || box.current?.contains(t) || t.closest('[data-blank]')) return
      onClose()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', down)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      window.removeEventListener('keydown', key)
    }
  }, [onClose])
  return createPortal(
    <motion.div
      ref={box}
      role="listbox"
      aria-label={`第 ${n} 格的積木選項`}
      initial={{ opacity: 0, y: -3 }}
      animate={{ opacity: pos.show ? 1 : 0, y: 0 }}
      transition={{ duration: 0.14 }}
      className="fixed z-[58] flex w-max min-w-[180px] max-w-[320px] flex-col bg-[#18232D] py-1 shadow-[0_14px_30px_rgba(0,0,0,0.62)]"
      style={{ left: pos.left, top: pos.top, pointerEvents: pos.show ? 'auto' : 'none' }}
      data-testid="r-chip-popover"
      data-above={pos.above ? '1' : '0'}
    >
      <div className="px-2.5 pb-0.5 font-serif-tc text-[10.5px] tracking-[0.12em] text-[#8E9BA3]">第 {n} 格</div>
      {chipOrder(blankId, chips).map((c) => (
        <button
          key={c.v}
          role="option"
          aria-selected={false}
          data-chip={c.v}
          onClick={() => onPick(c.v)}
          className="flex items-baseline gap-2.5 px-2.5 py-[5px] text-left transition-colors hover:bg-[#283743] focus:bg-[#283743] focus:outline-none"
        >
          <span className="shrink-0 font-mono text-[12.5px] text-[#F2ECE0]">{c.v}</span>
          <span className="min-w-0 text-[11px] leading-snug text-[#9AABB4]">{c.zh}</span>
        </button>
      ))}
    </motion.div>,
    document.body,
  )
}

/** 積木範本中被預填（不考）的空格 → 正解 */
function prefilled(task: RTask): Record<string, string> {
  if (!task.blocksTemplate) return {}
  const inBlocks = new Set(blankIds(task.blocksTemplate))
  return Object.fromEntries(task.blanks.filter((b) => !inBlocks.has(b.id)).map((b) => [b.id, b.answer]))
}
