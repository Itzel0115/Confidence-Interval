// 中欄：艾達的 R 分析終端（各章共用）。
// 第二輪 Batch 2.1：資訊重新配置，一條閱讀順序、同一份結果只出現一次。
//   檔名與輸入方式 → 有行號與語法色的程式 → 程式正下方的執行列 → 唯一的輸出區。
//   輸出區四個分頁共用同一塊地方：「結果」只放這一次的數值或這一次的錯誤（有摘要的題目放一份緊湊摘要，其餘照實顯示 R 印出的值）；
//   「圖表」有圖才出現；「變數」取代常駐變數列；「紀錄」收完整的程式回顯與先前的輸出。
//   資料簡報收進「查閱資料」，只留一行欄位與單位；任務那句話只出現在終端上方一次。
// 操作跟著玩家：改了程式，上一份結果立刻標成待執行；查詢型的題目連數字與圖一起收回紀錄，沒重新執行就沒有東西可以拿去下令。
//   固定答案題維持三拍：送出通過 → 停住看結果（唯讀）→ Space／「繼續 ▸」才收尾出圖、進下一段。
//   自由試跑有自己的結果、圖與紀錄，不動任務的草稿、結果與匯出腳本。
// 積木：點空格 → 在該空格正下方（或上方防裁切處）浮出選項，點選即填入並跳下一格。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { audio } from '../audio/AudioManager'
import { PlotPane } from './PlotPane'
import type { GridData } from './PlotPane'
import { useRLab } from './RLab'
import type { OutTab, RSpot, RunReport } from './RLab'
import { BLANK_RE, MODE_LABEL, MODE_SUB, answers, blankIds, fillTemplate, isOneClick, parseFree, solution, templateFor } from './tasks'
import type { RBlank, RBrief, RMode, RTask } from './tasks'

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

/** 積木選項的固定亂序：同一格每次順序一樣，但正解不會永遠排在第一個。ordered 的格子（數值門檻）照原順序。 */
function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
function chipOrder(blank: RBlank): RBlank['chips'] {
  if (blank.ordered) return blank.chips
  return blank.chips
    .slice(0, 3)
    .map((c) => ({ c, k: hashStr(`${blank.id}::${c.v}`) }))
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

const GUTTER = '#46565F'
const BAR = 'flex shrink-0 flex-nowrap items-center whitespace-nowrap bg-[#121C25] py-1'

export function RTerminal({ lit, tagsFor, gridData }: { lit: boolean; tagsFor?: (label: string) => string[]; gridData?: GridData | null }) {
  const lab = useRLab()
  /** 自由試跑腳本：跨題保留（像 RStudio 的 Untitled 腳本） */
  const [scratch, setScratch] = useState('')
  /** 任務進行中暫時切到自由試跑（任務草稿與結果原封不動） */
  const [scratchOn, setScratchOn] = useState(false)
  const [briefOpen, setBriefOpen] = useState(false)
  const taskKey = lab.task ? lab.task.id + (lab.task.initCode ? ':again' : '') : ''
  useEffect(() => {
    setScratchOn(false)
    setBriefOpen(false)
  }, [taskKey])
  // 中欄變窄（敘事權重 34fr）時工具列改精簡，確保永遠單行
  const boxRef = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 590))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const runScratch = () => {
    if (!scratch.trim()) return
    audio.terminalKey()
    lab.repl(scratch)
  }

  return (
    <div
      ref={boxRef}
      className="relative flex min-h-0 flex-1 flex-col bg-[#090E13] transition-shadow duration-500"
      style={{ boxShadow: lit ? 'inset 0 3px 16px rgba(0,0,0,0.88), 0 0 0 1px rgba(227,218,199,0.08)' : 'inset 0 3px 14px rgba(0,0,0,0.85)' }}
      aria-label="艾達的 R 分析終端"
      data-testid="r-terminal"
    >
      <AnimatePresence mode="wait" initial={false}>
        {lab.task ? (
          <ScriptEditor
            key={taskKey}
            task={lab.task}
            narrow={narrow}
            scratch={scratch}
            setScratch={setScratch}
            scratchOn={scratchOn}
            setScratchOn={setScratchOn}
            onBrief={() => setBriefOpen((v) => !v)}
          />
        ) : lab.spot ? (
          /* 對帳卡佔用終端的這段時間：試跑編輯器、舊簡報都先收起來（草稿留在 scratch 裡，卡片拿掉就回來） */
          <motion.div key="spot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex shrink-0 flex-col bg-[#0E161E]" data-testid="r-spot-bar">
            <div className={`${BAR} ${narrow ? 'gap-1.5 pl-2 pr-1.5' : 'gap-2 pl-3 pr-2'}`}>
              <span className="font-mono text-[11.5px] font-bold text-[#8EB0B8]" aria-hidden>
                R
              </span>
              <span className="truncate font-serif-tc text-[12px] tracking-[0.12em] text-[#E4DFD4]">{lab.spot.title}</span>
            </div>
          </motion.div>
        ) : (
          <motion.div key="scratch" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex shrink-0 flex-col bg-[#0E161E]" data-testid="r-scratch">
            <div className={`${BAR} ${narrow ? 'gap-1.5 pl-2 pr-1.5' : 'gap-2 pl-3 pr-2'}`} data-testid="r-editor-bar">
              <FileName name="scratch.R" sub={narrow ? undefined : '自由試跑'} />
              <span className="ml-auto" />
              <ModeSwitch narrow={narrow} />
            </div>
            <DataStrip brief={lab.brief} onOpen={() => setBriefOpen((v) => !v)} />
            <ScratchArea value={scratch} onChange={setScratch} onRun={runScratch} minRows={2} maxRows={5} />
            <div className="flex shrink-0 items-center gap-x-2 border-y border-[#05080B] px-2.5 py-1" data-testid="r-actions">
              <TryButton onRun={runScratch} />
              <span className="min-w-0 truncate font-serif-tc text-[11px] text-[#6F818B]">試跑不計分、不留紀錄</span>
              <span className="ml-auto font-mono text-[10px] text-[#5E717C]">Ctrl+Enter</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <OutputPane tryView={!lab.task || scratchOn} tagsFor={tagsFor} gridData={gridData} narrow={narrow} />
      <AnimatePresence>{briefOpen && lab.brief && !(lab.spot && !lab.task) && <BriefPanel brief={lab.brief} onClose={() => setBriefOpen(false)} />}</AnimatePresence>
    </div>
  )
}

function FileName({ name, sub }: { name: string; sub?: string }) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className="font-mono text-[11.5px] font-bold text-[#8EB0B8]" aria-hidden>
        R
      </span>
      <span className="truncate font-mono text-[12px] text-[#E4DFD4]" data-testid="r-file">
        {name}
      </span>
      {sub && <span className="truncate font-serif-tc text-[11px] text-[#8E9BA3]">・{sub}</span>}
    </span>
  )
}

/** 資料簡報只留一行：有欄位表就列欄位與單位，否則列第一句（完整內容在「查閱資料」）。 */
function DataStrip({ brief, onOpen }: { brief: RBrief | null; onOpen: () => void }) {
  if (!brief) return null
  return (
    <div className="flex shrink-0 items-baseline gap-2 border-t border-[#05080B] bg-[#0D141B] px-3 py-[3px]" data-testid="r-brief">
      <span className="shrink-0 font-serif-tc text-[10.5px] tracking-[0.2em] text-[#C8A679]">資料</span>
      {brief.fields ? (
        <span className="min-w-0 flex-1 truncate text-[11px] text-[#9AABB4]">
          {brief.fields.map(([k, v], i) => (
            <span key={k}>
              {i > 0 && <span className="mx-1.5 text-[#4B616E]">·</span>}
              <span className="font-mono text-[#C9C2B3]">{k}</span> {v}
            </span>
          ))}
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[11px] text-[#9AABB4]" title={brief.lines.join('\n')}>
          {brief.lines[0]}
        </span>
      )}
      <button className="shrink-0 font-serif-tc text-[11px] tracking-[0.08em] text-[#C8A679] underline decoration-[#C8A679]/40 underline-offset-4 hover:text-[#F2ECE0]" onClick={onOpen} data-testid="brief-toggle">
        查閱資料
      </button>
    </div>
  )
}

/** 查閱資料：完整的資料定義、判讀依據與補充說明。蓋在程式上方，不推動版面；Esc 或點「收起」回到腳本。 */
function BriefPanel({ brief, onClose }: { brief: RBrief; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [onClose])
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="r-console absolute inset-x-0 top-[30px] z-30 max-h-[72%] overflow-y-auto bg-[#141D26] px-3.5 py-2.5 shadow-[0_16px_34px_rgba(0,0,0,0.7)]"
      role="dialog"
      aria-label="查閱資料"
      data-testid="r-brief-panel"
    >
      <div className="flex items-baseline gap-2">
        <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#C8A679]">{brief.title}</span>
        <button className="ml-auto text-[11px] text-[#8FA1AB] hover:text-[#F2ECE0]" onClick={onClose} data-testid="r-brief-close">
          收起 ×
        </button>
      </div>
      {brief.lines.map((l, i) => (
        <div key={i} className="mt-1 text-[12.5px] leading-[1.55] text-[#E4DFD4]">
          {l}
        </div>
      ))}
      {brief.fields && (
        <div className="mt-1.5 grid gap-x-3 gap-y-0.5 font-mono text-[12px]" style={{ gridTemplateColumns: 'max-content 1fr' }}>
          {brief.fields.map(([k, v]) => (
            <div key={k} className="contents">
              <span className="text-[#C9C2B3]">{k}</span>
              <span className="font-sans text-[#9AABB4]">{v}</span>
            </div>
          ))}
        </div>
      )}
      {brief.note && <div className="mt-1.5 text-[11.5px] leading-[1.5] text-[#8FB09C]">{brief.note}</div>}
    </motion.div>
  )
}

/** 自由試跑按鈕：不判題、不計答錯，結果只留在試跑自己的輸出區 */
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

/** 可直接打字的 R 腳本區（行號槽＋Ctrl+Enter 試跑）；高度隨行數伸縮。 */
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

function ModeSwitch({ narrow = false }: { narrow?: boolean }) {
  const lab = useRLab()
  return (
    <div className={`flex shrink-0 flex-nowrap items-center whitespace-nowrap ${narrow ? 'gap-0.5' : 'gap-1'}`} role="radiogroup" aria-label="輸入方式">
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

// ----------------------------------------------------------------- 任務腳本：檔名列 → 程式 → 執行列
function ScriptEditor({
  task, narrow, scratch, setScratch, scratchOn, setScratchOn, onBrief,
}: {
  task: RTask
  narrow: boolean
  scratch: string
  setScratch: (v: string) => void
  scratchOn: boolean
  setScratchOn: (v: boolean) => void
  onBrief: () => void
}) {
  const lab = useRLab()
  const passed = !!lab.solvedPending
  /** 固定答案題通過後唯讀停住；查詢型的題目通過後仍可直接改條件（一改就回到待執行） */
  const locked = passed && !task.rerunnable
  // 玩家自己的工具再次打開：從上一版接著改（能反推回空格就還原各格；自由模式直接帶回全文）
  const [vals, setVals] = useState<Record<string, string>>(() => (task.initCode ? parseFree(task, task.initCode) ?? {} : {}))
  const [focusId, setFocusId] = useState<string | null>(null)
  const [free, setFree] = useState<string | null>(() => task.initCode ?? null)
  const [hint, setHint] = useState(0)
  const [hintOpen, setHintOpen] = useState(false)
  const oneClick = isOneClick(task, lab.mode)
  const mode: RMode = oneClick ? 'cloze' : lab.mode
  const tpl = templateFor(task, mode)
  const ids = useMemo(() => blankIds(tpl), [tpl])
  const rows = useMemo(() => tpl.split('\n').map((ln) => ln.split(BLANK_RE)), [tpl])
  const inputs = useRef<Record<string, HTMLInputElement | null>>({})
  const chipBtns = useRef<Record<string, HTMLButtonElement | null>>({})
  const runBtn = useRef<HTMLButtonElement>(null)
  const prevMode = useRef<RMode>(mode)

  // 切換輸入方式同步草稿：積木預填格 → 挖空可見；挖空／積木 → 自由沿用；自由 → 挖空／積木反推回空格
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

  // 打開題目時把第一個還沒填的空格捲進畫面：接著寫的程式，要填的常在最下面
  useEffect(() => {
    if (oneClick || mode === 'free') return
    const id = ids.find((x) => !vals[x])
    const el = id ? (chipBtns.current[id] ?? inputs.current[id]) : null
    el?.scrollIntoView({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task, mode])

  const code = oneClick ? solution(task) : mode === 'free' && free !== null ? free : fillTemplate(tpl, vals)
  // 程式一改，上一份結果就不算數了（查詢型的題目連數字與圖一起收回紀錄）
  const seenCode = useRef(code)
  useEffect(() => {
    if (seenCode.current === code) return
    seenCode.current = code
    lab.noteEdit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])
  /** 畫面上這一版程式就是剛剛通過的那一段（查詢型的題目：可以拿去回覆了）。以終端記下的那一段為準，不靠這個元件自己記 */
  const ranOk = !locked && lab.solvedPending?.code === code

  const run = () => {
    if (scratchOn) {
      if (scratch.trim()) {
        audio.terminalKey()
        lab.repl(scratch)
      }
      return
    }
    if (locked) {
      lab.confirmSolved()
      return
    }
    if (ranOk) return
    audio.terminalKey()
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
    setHintOpen(true)
  }
  const loadTemplate = () => setFree(fillTemplate(task.template, vals))
  const focusBlank = focusId ? task.blanks.find((b) => b.id === focusId) : undefined
  const place = (v: string) => {
    if (!focusId) return
    audio.terminalKey()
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
    <span className="min-w-[3.4ch] shrink-0 select-none whitespace-nowrap pr-[1.2ch] text-right font-mono text-[11px]" style={{ color: GUTTER }} aria-hidden>
      {n}
    </span>
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex max-h-[60%] shrink-0 flex-col bg-[#0E161E]"
      data-testid="r-task"
      data-state={scratchOn ? 'try' : locked ? 'passed' : ranOk ? 'ran' : 'edit'}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          run()
        }
      }}
    >
      {/* 檔名與輸入方式（永遠單行） */}
      <div className={`${BAR} ${narrow ? 'gap-1.5 pl-2 pr-1.5' : 'gap-2 pl-3 pr-2'}`} data-testid="r-editor-bar">
        <FileName name={scratchOn ? 'scratch.R' : task.file ?? 'analysis.R'} sub={narrow ? undefined : scratchOn ? '自由試跑' : short} />
        <span className="ml-auto" />
        <button
          className={`shrink-0 whitespace-nowrap px-1.5 py-0.5 font-serif-tc text-[11.5px] tracking-[0.06em] transition-colors disabled:opacity-40 ${scratchOn ? 'bg-[#2A3946] text-[#F2ECE0]' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
          disabled={locked}
          aria-pressed={scratchOn}
          onClick={() => {
            setScratchOn(!scratchOn)
            setFocusId(null)
          }}
          data-testid="r-tab-try"
        >
          {scratchOn ? '返回任務' : '自由試跑'}
        </button>
        {!scratchOn && !locked && <ModeSwitch narrow={narrow} />}
      </div>
      {!scratchOn && <DataStrip brief={lab.brief} onOpen={onBrief} />}

      {task.warn && !scratchOn && !locked && (
        <div className="shrink-0 bg-[#1A1414] px-3 py-1 text-[11.5px] leading-snug" style={{ color: C_ERR }} data-testid="r-task-warn">
          {task.warn}
        </div>
      )}

      {scratchOn ? (
        <ScratchArea value={scratch} onChange={setScratch} onRun={run} minRows={4} maxRows={9} autoFocus />
      ) : (
        <div className={`r-console min-h-0 overflow-y-auto overflow-x-hidden py-1.5 pr-3 ${locked ? 'pointer-events-none opacity-80' : ''}`} data-testid="r-task-code" aria-readonly={locked}>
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
                onChange={(e) => setFree(e.target.value.replace(/\u00a0/g, ' '))}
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

      {mode === 'blocks' && !oneClick && focusBlank && !scratchOn && !locked && (
        <ChipPopover
          key={focusBlank.id}
          anchor={chipBtns.current[focusBlank.id] ?? null}
          n={ids.indexOf(focusBlank.id) + 1}
          blank={focusBlank}
          onPick={place}
          onClose={() => setFocusId(null)}
        />
      )}

      {/* 執行列：貼在程式正下方，結果就在它下面 */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-y border-[#05080B] px-2.5 py-1" data-testid="r-actions">
        {scratchOn ? (
          <>
            <TryButton onRun={run} />
            <span className="min-w-0 truncate font-serif-tc text-[11px] text-[#6F818B]">試跑不計分、不留紀錄；任務的草稿和結果都還在</span>
            <span className="ml-auto font-mono text-[10px] text-[#5E717C]">Ctrl+Enter</span>
          </>
        ) : locked ? (
          <>
            <button ref={runBtn} className="r-run shrink-0 whitespace-nowrap !px-3 !py-1 !text-[12.5px] !tracking-[0.1em]" onClick={() => lab.confirmSolved()} data-testid="r-continue">
              {task.continueLabel ?? '繼續'} <span aria-hidden>▸</span>
            </button>
            <span className="ml-auto font-mono text-[10px] text-[#5E717C]">Space 繼續</span>
          </>
        ) : (
          <>
            <button
              ref={runBtn}
              className={
                ranOk
                  ? 'shrink-0 cursor-default whitespace-nowrap border border-[#32464C] px-3 py-[3px] font-serif-tc text-[12.5px] tracking-[0.1em] text-[#93ADAD]'
                  : 'r-run shrink-0 whitespace-nowrap !px-3 !py-1 !text-[12.5px] !tracking-[0.1em]'
              }
              disabled={ranOk}
              onClick={(e) => {
                run()
                e.currentTarget.blur()
              }}
              data-testid="r-run"
            >
              {ranOk ? '已執行 ✓' : task.runLabel ?? '執行'} {!ranOk && <span aria-hidden>▸</span>}
            </button>
            <span className="font-mono text-[10px] text-[#5E717C]">{ranOk ? '改程式可以再查' : mode === 'cloze' && !oneClick ? 'Enter 下一格／執行' : mode === 'blocks' && !oneClick ? '點空格選積木' : 'Ctrl+Enter'}</span>
            <span className="ml-auto" />
            {mode === 'free' && !oneClick && !ranOk && (
              <button className="r-help" onClick={loadTemplate} data-testid="r-load-template">
                帶入挖空範本
              </button>
            )}
            {!oneClick && (task.concept || task.syntax || !task.tool) && (
              <button
                className="r-help"
                aria-expanded={hintOpen}
                onClick={() => {
                  setHintOpen((v) => !v)
                  setHint((h) => Math.max(h, 1))
                }}
                data-testid="r-hint-toggle"
              >
                提示 <span aria-hidden>{hintOpen ? '▴' : '▾'}</span>
              </button>
            )}
            {ranOk && (
              <button className="r-run shrink-0 whitespace-nowrap !px-3 !py-1 !text-[12.5px] !tracking-[0.1em]" onClick={() => lab.confirmSolved()} data-testid="r-continue">
                {task.continueLabel ?? '繼續'} <span aria-hidden>▸</span>
              </button>
            )}
          </>
        )}
      </div>
      {!locked && !scratchOn && hintOpen && !oneClick && (
        <div className="shrink-0 border-b border-[#05080B] bg-[#0C1319] px-3 py-1.5" data-testid="r-hints">
          {task.concept && (
            <div className="text-[12px] leading-snug" style={{ color: C_NOTE }}>
              # {task.concept}
            </div>
          )}
          {hint >= 2 && task.syntax && (
            <div className="mt-0.5 text-[12px] leading-snug" style={{ color: C_NOTE }}>
              # {task.syntax}
            </div>
          )}
          <div className="mt-0.5 flex items-center gap-1">
            {hint < 2 && task.syntax && (
              <button className="r-help" onClick={() => setHint(2)} data-testid="r-hint-more">
                再多一點
              </button>
            )}
            {!task.tool && (hint >= 2 || !task.syntax) && (
              <button className="r-help" onClick={fillAll} data-testid="r-fill">
                填入解答
              </button>
            )}
            <button className="r-help ml-auto" onClick={() => setHintOpen(false)}>
              收起
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}

// ----------------------------------------------------------------- 唯一的輸出區：結果／圖表／變數／紀錄
const TAB_LABEL: Record<OutTab, string> = { result: '結果', plot: '圖表', vars: '變數', log: '紀錄' }

function OutputPane({ tryView, tagsFor, gridData, narrow }: { tryView: boolean; tagsFor?: (label: string) => string[]; gridData?: GridData | null; narrow: boolean }) {
  const lab = useRLab()
  const hasTask = !!lab.task
  // 這一區現在該看哪一份：任務的結果；切到自由試跑看試跑的；沒有任務時看最近的那一份
  const r: RunReport | null = hasTask ? (tryView ? lab.tryRun : lab.lastRun) : (lab.tryRun?.n ?? 0) > (lab.lastRun?.n ?? 0) ? lab.tryRun : lab.lastRun
  const isTry = r?.status === 'try' || (tryView && hasTask) || (!!r && r === lab.tryRun)
  /** 對帳卡：只留「結果」（這張卡）與「紀錄」（原始的 R 輸出），圖和變數先收起來 */
  const spot = !hasTask ? lab.spot : null
  const plot = spot ? null : isTry && r?.plot ? r.plot : isTry && hasTask ? null : lab.plot
  const tabs: OutTab[] = spot ? ['result', 'log'] : plot ? ['result', 'plot', 'vars', 'log'] : ['result', 'vars', 'log']
  // 卡片剛出現時一律先看卡片
  const spotKey = spot?.title ?? ''
  useEffect(() => {
    if (spotKey) lab.setOutTab('result')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spotKey])
  const tab: OutTab = tabs.includes(lab.outTab) ? lab.outTab : 'result'
  const failed = r?.status === 'rejected' || r?.status === 'error'
  const status = spot
    ? null
    : !r
    ? hasTask && !tryView ? { text: '待執行', ink: '#C8A679' } : null
    : r.stale
      ? { text: '程式改過了 ・ 待執行', ink: '#C8A679' }
      : r.status === 'ok'
        ? { text: '已執行', ink: '#9FC3A9' }
        : r.status === 'try'
          ? { text: '試跑', ink: '#8EB0B8' }
          : r.status === 'rejected'
            ? { text: '結果對不上', ink: C_ERR }
            : r.status === 'error'
              ? { text: 'R 回報錯誤', ink: C_ERR }
              : null
  const tryLog = !spot && isTry && (hasTask || r === lab.tryRun)
  const logLines = tryLog ? lab.tryLines : lab.showAllHistory ? lab.lines : lab.lines.slice(lab.viewStart)
  const hiddenHistory = !tryLog && lab.viewStart > 0
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    if (tab === 'log') el.scrollTo({ top: el.scrollHeight })
    else el.scrollTo({ top: 0 })
  }, [tab, logLines.length, r?.n])

  return (
    <div className="flex min-h-[128px] flex-1 flex-col" data-testid="r-output" data-tab={tab}>
      <div className={`flex shrink-0 items-center border-b border-[#E3DAC7]/8 bg-[#0B1218] ${narrow ? 'gap-0.5 px-1.5' : 'gap-1 px-2'}`} role="tablist" aria-label="輸出區">
        {tabs.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            data-out-tab={t}
            onClick={() => lab.setOutTab(t)}
            className={`shrink-0 whitespace-nowrap border-b-2 px-2 py-1 font-serif-tc text-[11.5px] tracking-[0.14em] transition-colors ${tab === t ? 'border-[#9B3430] text-[#F2ECE0]' : 'border-transparent text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
        <span className="ml-auto" />
        {status && (
          <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap font-serif-tc text-[11px] tracking-[0.1em]" style={{ color: status.ink }} role="status" aria-live="polite" data-testid="r-status">
            <span className="h-1.5 w-1.5" style={{ background: status.ink }} aria-hidden />
            {status.text}
          </span>
        )}
      </div>
      {tab === 'plot' && plot ? (
        <div className="min-h-0 flex-1 p-1.5" data-testid="r-plot-view">
          <PlotPane plot={plot} tagsFor={tagsFor} gridData={isTry ? null : gridData} />
        </div>
      ) : (
        <div ref={scroller} className="r-console min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-2" data-testid={tab === 'log' ? 'r-history' : tab === 'vars' ? 'r-env' : 'r-result'} data-status={r?.status ?? 'idle'} data-stale={r?.stale ? '1' : '0'} data-run={r?.n ?? 0}>
          {tab === 'result' && (spot ? <SpotCard spot={spot} /> : <ResultBody r={r} failed={failed} hasTask={hasTask} tryView={tryView} />)}
          {tab === 'vars' && (
            <div className="font-mono text-[12px] leading-[1.6]">
              {lab.envStrip.length > 0 && <div className="mb-1 font-sans text-[11px] text-[#7F9388]">{lab.envStrip.join('　')}</div>}
              {lab.vars.length === 0 && <div style={{ color: C_NOTE, opacity: 0.75 }}># 環境裡還沒有變數</div>}
              <div className="grid gap-x-4" style={{ gridTemplateColumns: 'max-content 1fr' }}>
                {lab.vars.map((v) => (
                  <div key={v.name} className="contents">
                    <span className="text-[#D9BE91]">{v.name}</span>
                    <span className="min-w-0 truncate text-[#C9C2B3]" title={v.text}>
                      {v.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {tab === 'log' && (
            <div className="font-mono text-[12.5px] leading-[1.5]" style={{ color: C_TEXT }}>
              {hiddenHistory && (
                <button
                  onClick={() => lab.setShowAllHistory(!lab.showAllHistory)}
                  className="mb-1 font-serif-tc text-[11px] tracking-[0.08em] text-[#8FA1AB] underline decoration-[#4B616E] underline-offset-4 hover:text-[#E4DFD4]"
                  data-testid="r-history-toggle"
                >
                  {lab.showAllHistory ? '只看這一段' : `更早的紀錄（${lab.viewStart} 行）`}
                </button>
              )}
              {logLines.length === 0 && <div style={{ color: C_NOTE, opacity: 0.75 }}># 每次執行的完整程式回顯與原始輸出收在這裡</div>}
              {logLines.map((l, i) => (
                <ConsoleLineView key={i} kind={l.kind} text={l.text} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** 對帳卡：一段一件事（查詢歸查詢，行動歸行動），不把 R 的 TRUE／FALSE 當成任務成敗來呈現。 */
function SpotCard({ spot }: { spot: RSpot }) {
  return (
    <div data-testid="r-spot">
      {spot.sections.map((sec, i) => (
        <div key={sec.head} className={i > 0 ? 'mt-2.5 border-t border-[#E3DAC7]/8 pt-2.5' : ''} data-spot-section={sec.head}>
          <div className="font-serif-tc text-[10.5px] tracking-[0.2em] text-[#7F9388]">{sec.head}</div>
          {sec.lines.map((l, k) => (
            <div
              key={k}
              className={l.tone === 'key' ? 'mt-0.5 font-serif-tc text-[14.5px] leading-[1.6] tracking-[0.02em] text-[#F2ECE0]' : l.tone === 'dim' ? 'mt-0.5 text-[11.5px] leading-[1.5] text-[#8FA1AB]' : 'mt-0.5 text-[13px] leading-[1.6] text-[#E4DFD4]'}
            >
              {l.text}
            </div>
          ))}
        </div>
      ))}
      {spot.foot && <div className="mt-2.5 text-[11px] leading-snug text-[#5E717C]">{spot.foot}</div>}
    </div>
  )
}

/** 「結果」分頁：只有這一次。成功＝一份緊湊摘要或 R 印出的值；失敗＝這次的錯誤與回饋；改過程式＝標成上一次的。 */
function ResultBody({ r, failed, hasTask, tryView }: { r: RunReport | null; failed: boolean; hasTask: boolean; tryView: boolean }) {
  if (!r)
    return (
      <div className="text-[11.5px] text-[#5E717C]">
        {tryView && hasTask ? '試跑的輸出只留在這裡，回到任務可以接著寫。' : hasTask ? '還沒執行。執行後，這裡只顯示這一次的結果。' : '這裡只顯示最近一次的結果；完整的程式回顯在「紀錄」。'}
      </div>
    )
  return (
    <div style={{ opacity: r.stale ? 0.55 : 1 }}>
      {r.stale && <div className="mb-1 font-serif-tc text-[11px] tracking-[0.06em] text-[#C8A679]">這是上一次執行的回饋。程式改過了，要重新執行。</div>}
      {r.message && (
        <div className="text-[12.5px] leading-snug" style={{ color: failed ? '#E7B3AC' : C_TEXT }} data-testid="r-feedback">
          {r.message}
        </div>
      )}
      {r.card && r.status === 'ok' ? (
        <div data-testid="r-result-card">
          {r.card.title && <div className="mb-1.5 font-mono text-[12px] tracking-[0.02em] text-[#A5BEB9]">{r.card.title}</div>}
          <div className="grid max-w-[36em] gap-x-4" style={{ gridTemplateColumns: `repeat(${r.card.cells.length}, minmax(0, 1fr))` }}>
            {r.card.cells.map((c) => (
              <div key={c.label} className="min-w-0">
                <div className="font-serif-tc text-[10.5px] tracking-[0.14em] text-[#7F9388]">{c.label}</div>
                <div className="break-words font-mono text-[16px] leading-snug tabular text-[#F2ECE0]" title={c.value}>
                  {c.value}
                </div>
              </div>
            ))}
          </div>
          {r.card.note && <div className="mt-1.5 text-[11px] leading-snug text-[#7F9388]">{r.card.note}</div>}
        </div>
      ) : r.out.length > 0 ? (
        <div className={`font-mono text-[12.5px] leading-[1.5] ${r.message ? 'mt-1.5' : ''}`} style={{ opacity: failed ? 0.85 : 1 }} data-testid="r-result-out">
          {r.status === 'rejected' && <div className="font-sans text-[10.5px] text-[#8E9BA3]">妳的程式這次印出：</div>}
          {r.out.map((l, i) => (
            <ConsoleLineView key={i} kind={l.kind} text={l.text} />
          ))}
        </div>
      ) : (
        !r.message && <div className="text-[11.5px] text-[#5E717C]">執行完畢，沒有印出東西。</div>
      )}
    </div>
  )
}

/** 積木：行內浮動自動補全。貼在該空格正下方；下方空間不夠（會壓到底部字幕帶）就翻到上方；左右夾在視窗內。 */
const SUB_BAND = 82
function ChipPopover({
  anchor,
  n,
  blank,
  onPick,
  onClose,
}: {
  anchor: HTMLElement | null
  n: number
  blank: RBlank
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
        const termRect = anchor.closest('[data-testid="r-terminal"]')?.getBoundingClientRect()
        const minLeft = termRect ? Math.max(8, termRect.left + 8) : 8
        const maxRight = termRect ? Math.min(vw - 8, termRect.right - 8) : vw - 8
        const maxLeft = Math.max(minLeft, maxRight - pw)
        const left = Math.round(Math.min(Math.max(minLeft, r.left), maxLeft))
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
      className="fixed z-[58] flex w-max max-w-[320px] flex-col bg-[#18232D] py-1 shadow-[0_14px_30px_rgba(0,0,0,0.62)]"
      style={{ left: pos.left, top: pos.top, pointerEvents: pos.show ? 'auto' : 'none', minWidth: blank.unit ? 128 : 180 }}
      data-testid="r-chip-popover"
      data-above={pos.above ? '1' : '0'}
    >
      <div className="px-2.5 pb-0.5 font-serif-tc text-[10.5px] tracking-[0.12em] text-[#8E9BA3]">
        第 {n} 格{blank.unit && <span className="ml-1.5 text-[#C8A679]">單位：{blank.unit}</span>}
      </div>
      {chipOrder(blank).map((c) => (
        <button
          key={c.v}
          role="option"
          aria-selected={false}
          data-chip={c.v}
          onClick={() => onPick(c.v)}
          className="flex items-baseline gap-2.5 px-2.5 py-[5px] text-left transition-colors hover:bg-[#283743] focus:bg-[#283743] focus:outline-none"
        >
          <span className="shrink-0 font-mono text-[12.5px] text-[#F2ECE0]">{c.v}</span>
          {c.zh && <span className="min-w-0 text-[11px] leading-snug text-[#9AABB4]">{c.zh}</span>}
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
