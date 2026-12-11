// 中欄：艾達的 R 分析終端。
// v2.3 §8：零捲動大空間——上方 .r-console 專職唯讀歷史輸出、下方 <TaskCell> 永遠釘死可見（含空格、積木選卡、執行 R、回饋）；
//          寫 R 時「寫 R 程式碼／看圖表 FIG.」智慧切換（執行成功自動亮出圖表）；無圖時 PlotPane 折疊成 28px 狀態條；
//          預設「積木（點選）」只顯示當前聚焦那一格的 2–3 個帶中文白話副標選項；切換難度同步草稿。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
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
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 470))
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
        className={`relative flex min-h-0 flex-col bg-[#090E13] shadow-[inset_0_3px_14px_rgba(0,0,0,0.85)] transition-shadow duration-500 ${hasTask ? 'flex-1' : lab.plot ? 'flex-[1]' : 'flex-1'}`}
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
          {hasHiddenHistory && (
            <button
              onClick={() => lab.setShowAllHistory(!lab.showAllHistory)}
              className={`shrink-0 whitespace-nowrap py-0.5 font-serif-tc text-[11px] transition-colors ${narrow ? 'px-0.5 tracking-normal' : 'px-1.5 tracking-[0.1em]'} ${lab.showAllHistory ? 'text-[#F2ECE0] underline decoration-[#C8A679] underline-offset-4' : 'text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
              title="切換顯示整局 R 歷史或僅顯示本階段"
              data-testid="r-history-toggle"
            >
              {lab.showAllHistory ? '僅看本段' : narrow ? `紀錄 (${lab.viewStart})` : `先前紀錄 (${lab.viewStart})`}
            </button>
          )}
          <ModeSwitch narrow={narrow} />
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
          <div
            ref={scroller}
            className="r-console min-h-[72px] flex-1 overflow-y-auto overflow-x-hidden px-3 py-2 font-mono text-[12.5px] leading-[1.5]"
            style={{ color: C_TEXT }}
            data-testid="r-history"
          >
            {shownLines.length === 0 && !lab.task && <div style={{ color: C_NOTE }}># 工作站待命中</div>}
            {shownLines.map((l, i) => (
              <ConsoleLineView key={i} kind={l.kind} text={l.text} />
            ))}
          </div>
          <AnimatePresence mode="wait">{lab.task && <TaskCell key={lab.task.id} task={lab.task} />}</AnimatePresence>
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
                {src ? '收起來源' : '數字從哪來？'}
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

// ----------------------------------------------------------------- 待解任務格（永遠釘死在中欄下方）
function TaskCell({ task }: { task: RTask }) {
  const lab = useRLab()
  const [vals, setVals] = useState<Record<string, string>>({})
  const [focusId, setFocusId] = useState<string | null>(null)
  const [free, setFree] = useState<string | null>(null)
  const [hint, setHint] = useState(0)
  const oneClick = isOneClick(task, lab.mode)
  const mode: RMode = oneClick ? 'cloze' : lab.mode
  const tpl = templateFor(task, mode)
  const ids = useMemo(() => blankIds(tpl), [tpl])
  const segments = useMemo(() => tpl.split(BLANK_RE), [tpl])
  const inputs = useRef<Record<string, HTMLInputElement | null>>({})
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
    lab.submit(code)
  }
  const fillAll = () => {
    const ans = answers(task)
    setVals(ans)
    setFree(fillTemplate(task.template, ans))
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex max-h-[78%] shrink-0 flex-col border-t border-[#E3DAC7]/12 bg-[#0E161E] px-3.5 pb-2.5 pt-2"
      data-testid="r-task"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          run()
        }
      }}
    >
      <div className="min-h-0 overflow-y-auto overflow-x-hidden" data-testid="r-task-code">
        {oneClick ? (
          <div className="font-mono text-[12.5px] leading-[1.7]" style={WRAP}>
            {code.split('\n').map((ln, i) => (
              <div key={i}>
                <span style={{ color: C_PROMPT, opacity: 0.6 }}>{'> '}</span>
                <Code text={ln} />
              </div>
            ))}
          </div>
        ) : mode === 'free' ? (
          <textarea
            value={free ?? ''}
            onChange={(e) => setFree(e.target.value)}
            spellCheck={false}
            rows={Math.max(4, Math.min(8, (free ?? '').split('\n').length + 1))}
            className="r-console w-full resize-none border border-[#2F404B] bg-[#0E151B] p-1.5 font-mono text-[12.5px] leading-[1.45] text-[#E4DFD4] outline-none focus:border-[#D6CEBE]/60"
            aria-label="自由輸入 R 程式碼"
            data-testid="r-free"
          />
        ) : (
          <div className="font-mono text-[12.5px] leading-[1.85]" style={WRAP}>
            {segments.map((seg, i) => {
              if (i % 2 === 0) {
                return seg.split('\n').map((ln, j, arr) => (
                  <span key={`${i}-${j}`}>
                    {j === 0 && i === 0 && <span style={{ color: C_PROMPT, opacity: 0.6 }}>{'> '}</span>}
                    <Code text={ln} />
                    {j < arr.length - 1 && (
                      <>
                        <br />
                        <span style={{ color: C_PROMPT, opacity: 0.6 }}>{'> '}</span>
                      </>
                    )}
                  </span>
                ))
              }
              const id = seg
              const b = task.blanks.find((x) => x.id === id)!
              const n = ids.indexOf(id) + 1
              if (mode === 'blocks') {
                const filled = !!vals[id]
                const on = focusId === id
                return (
                  <button
                    key={`b${i}`}
                    data-blank={id}
                    onClick={() => {
                      if (filled) setVals({ ...vals, [id]: '' })
                      setFocusId(id)
                    }}
                    className="mx-0.5 inline-block px-1.5 text-center align-baseline transition-colors"
                    style={{
                      minWidth: '7ch',
                      color: filled ? C_TEXT : on ? '#E4DFD4' : '#7F929C',
                      background: on ? '#202D38' : '#0E151B',
                      borderBottom: `2px solid ${on || !filled ? BRASS : '#2F404B'}`,
                      opacity: !filled && !on ? 0.75 : 1,
                    }}
                    title={filled ? '點一下重選' : `第 ${n} 格`}
                  >
                    {filled ? vals[id] : `[ 第 ${n} 格 ]`}
                  </button>
                )
              }
              return (
                <input
                  key={`b${i}`}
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
                  className="mx-0.5 inline-block border border-[#2F404B] bg-[#0E151B] px-1 text-center font-mono text-[12.5px] text-[#E4DFD4] outline-none focus:border-[#D6CEBE]/70"
                  style={{ width: `${Math.max(5, b.answer.length + 2, (vals[id] ?? '').length + 2)}ch` }}
                />
              )
            })}
          </div>
        )}
      </div>

      {mode === 'blocks' && !oneClick && focusBlank && (
        <div className="mt-1.5 shrink-0" aria-label="積木選項">
          <div className="mb-1 text-[11px] text-[#8FA1AB]">
            第 {ids.indexOf(focusBlank.id) + 1} 格要放什麼？<span className="opacity-70">（點一個）</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {chipOrder(focusBlank.id, focusBlank.chips).map((c) => (
              <button
                key={c.v}
                data-chip={c.v}
                onClick={() => place(c.v)}
                className="file-tag !items-baseline gap-1.5 !px-2.5 !py-1 transition-colors hover:!border-[#4B616E] hover:!bg-[#283743]"
              >
                <span className="font-mono text-[12.5px] text-[#E4DFD4]">{c.v}</span>
                <span className="text-[11px] text-[#8FA1AB]">{c.zh}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-1.5 flex shrink-0 flex-wrap items-center gap-1.5">
        <button ref={runBtn} className="r-run" onClick={run} data-testid="r-run">
          {task.runLabel ?? '執行 R'} <span aria-hidden>▸</span>
        </button>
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
        <span className="ml-auto font-mono text-[10px] text-[#5E717C]">{mode === 'cloze' && !oneClick ? 'Enter 下一格／執行' : 'Ctrl+Enter 執行'}</span>
      </div>
      {hint >= 1 && task.concept && (
        <div className="mt-1 shrink-0 text-[12px] leading-snug" style={{ color: C_NOTE }}>
          — {task.concept}
        </div>
      )}
      {hint >= 2 && task.syntax && (
        <div className="mt-0.5 shrink-0 text-[12px] leading-snug" style={{ color: C_NOTE }}>
          — {task.syntax}
        </div>
      )}
      {lab.feedback && (
        <div className="mt-1 shrink-0 text-[12.5px] leading-snug" style={{ color: C_ERR }} data-testid="r-feedback">
          — {lab.feedback}
        </div>
      )}
    </motion.div>
  )
}

/** 積木範本中被預填（不考）的空格 → 正解 */
function prefilled(task: RTask): Record<string, string> {
  if (!task.blocksTemplate) return {}
  const inBlocks = new Set(blankIds(task.blocksTemplate))
  return Object.fromEntries(task.blanks.filter((b) => !inBlocks.has(b.id)).map((b) => [b.id, b.answer]))
}
