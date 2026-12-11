// R 實驗室狀態：一局共用一個直譯器環境；Console 紀錄、繪圖、待解任務、本局腳本紀錄。
// 任務嘗試在「沙盒副本」執行：答錯不會污染 post / odds 等變數；答對才提交並寫入 sp1_session.R。
// T-12h：進題時 setup 靜默載入（主控台保持乾淨）；答對採三拍節奏：只印玩家那段 → 停住（solvedPending）→ confirmSolved() 才跑 after、出圖、resolve。
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useEngine } from '../engine'
import { CHECK_TOL, Interp } from './rmini'
import type { ConsoleLine, PlotSpec, RVal } from './rmini'
import { describeEnv, initialEnv, solution } from './tasks'
import type { LogChunk, RBrief, RMode, RTask } from './tasks'
import type { Cand } from '../data/types'

const MODE_KEY = 'ci_r_mode_v17'

interface RLab {
  lines: ConsoleLine[]
  /** 目前視圖起點（換階段自動清空視覺畫面，仍完整保留於 lines 與 sp1_session.R） */
  viewStart: number
  showAllHistory: boolean
  setShowAllHistory: (v: boolean) => void
  clearView: () => void
  /** 換幕清場：清空可視 Console、圖紙與資料簡報（紀錄仍保留於「先前紀錄」與 .R 腳本） */
  clearStage: () => void
  plot: PlotSpec | null
  task: RTask | null
  feedback: string | null
  log: LogChunk[]
  mode: RMode
  setMode: (m: RMode) => void
  exec: (code: string, title: string) => boolean
  record: (title: string, code: string) => void
  warn: (text: string) => void
  request: (t: RTask) => Promise<void>
  submit: (code: string) => boolean
  cancel: (autoFill: boolean) => void
  solvedCount: number
  /** 艾達的資料簡報（Preamble Card） */
  brief: RBrief | null
  setBrief: (b: RBrief | null) => void
  /** Console 頂部環境變數條 */
  envStrip: string[]
  /** 寫 R 任務時中欄的智慧切換：寫程式碼／看圖表 */
  view: 'code' | 'plot'
  setView: (v: 'code' | 'plot') => void
  /** 左欄人物 ↔ 中欄圖表長條的雙向 Hover 高亮 */
  hoverCand: Cand | null
  setHoverCand: (c: Cand | null) => void
  /** 換章：清空 lines／viewStart／plot／task／log／brief，載入該章初始變數（CH1 ↔ CH2 零污染） */
  resetEnv: (env: Map<string, RVal>, opts?: { describe?: (env: Map<string, RVal>) => string[] }) => void
  /** 本章送出 R 後判定未通過（含執行錯誤）的次數 */
  fails: number
  /** 目前直譯器環境是否已有某變數（換章防呆用） */
  hasVar: (name: string) => boolean
  /** 上半部「自由試跑」：沙盒執行、不判題、不計答錯、不寫入 .R 腳本、不改動任務變數；結果印在下半部主控台 */
  repl: (code: string) => void
  /** 答對送出後停住看結果：此時尚未執行 task.after、未出圖、未進下一段劇情 */
  solvedPending: { code: string } | null
  /** 按 Space／「繼續 ▸」：執行 task.after（出圖）並 resolve 進下一段 */
  confirmSolved: () => void
}

const Ctx = createContext<RLab | null>(null)
export function useRLab(): RLab {
  const c = useContext(Ctx)
  if (!c) throw new Error('RLab missing')
  return c
}

/** 依 R 的回顯規則加上提示字元：新敘述 "> "，括號未闔或行尾為運算子時 "+ "。 */
export function echo(code: string): ConsoleLine[] {
  const out: ConsoleLine[] = []
  let depth = 0
  let cont = false
  for (const raw of code.split('\n')) {
    const prompt = depth > 0 || cont ? '+ ' : '> '
    out.push({ kind: 'in', text: prompt + raw })
    // 先抹掉字串（色碼 "#B87333" 裡的 # 不是註解），再去掉註解
    const noComment = raw.replace(/"[^"]*"|'[^']*'/g, '""').replace(/#.*$/, '')
    for (const ch of noComment) {
      if (ch === '(' || ch === '[' || ch === '{') depth++
      else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    }
    cont = /(<-|[-+*/^,=&|]|%%)\s*$/.test(noComment.trim()) && noComment.trim() !== ''
  }
  return out
}

/** 依頂層敘述切段（括號闔上且行尾不是運算子才算一段結束）。 */
function splitStatements(code: string): string[] {
  const chunks: string[] = []
  let cur: string[] = []
  let depth = 0
  for (const raw of code.split('\n')) {
    cur.push(raw)
    const noComment = raw.replace(/"[^"]*"|'[^']*'/g, '""').replace(/#.*$/, '')
    for (const ch of noComment) {
      if (ch === '(' || ch === '[' || ch === '{') depth++
      else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    }
    const cont = /(<-|[-+*/^,=&|]|%%)\s*$/.test(noComment.trim()) && noComment.trim() !== ''
    if (depth === 0 && !cont) {
      chunks.push(cur.join('\n'))
      cur = []
    }
  }
  if (cur.length) chunks.push(cur.join('\n'))
  return chunks
}

/** 像真 R 一樣逐敘述回顯：每段程式碼後面緊接它自己的輸出；遇錯即停。 */
export function runEchoed(it: Interp, code: string): { ok: boolean; lines: ConsoleLine[]; plotChanged: boolean } {
  const lines: ConsoleLine[] = []
  let plotChanged = false
  let ok = true
  it.out = []
  for (const chunk of splitStatements(code)) {
    lines.push(...echo(chunk))
    ok = it.run(chunk)
    plotChanged ||= it.plotChanged
    lines.push(...it.out)
    it.out = []
    if (!ok) break
  }
  it.plotChanged = plotChanged
  return { ok, lines, plotChanged }
}

export function RLabProvider({ children }: { children: ReactNode }) {
  const { truth, gs } = useEngine()
  const interp = useRef<Interp>(new Interp(initialEnv(truth)))
  const [lines, setLines] = useState<ConsoleLine[]>([])
  const linesLen = useRef(0)
  const [viewStart, setViewStart] = useState(0)
  const [showAllHistory, setShowAllHistory] = useState(false)
  const [plot, setPlot] = useState<PlotSpec | null>(null)
  const [task, setTask] = useState<RTask | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [log, setLog] = useState<LogChunk[]>([])
  const [solvedCount, setSolved] = useState(0)
  const [brief, setBrief] = useState<RBrief | null>(null)
  const [envStrip, setEnvStrip] = useState<string[]>([])
  const [fails, setFails] = useState(0)
  const describeRef = useRef<(env: Map<string, RVal>) => string[]>(describeEnv)
  /** 自由試跑留下的變數：只在 `>` 列看得到；主環境同名變數一旦被任務改寫就作廢 */
  const replLocals = useRef(new Map<string, { val: RVal; base: RVal | undefined }>())
  const refreshEnv = useCallback(() => setEnvStrip(describeRef.current(interp.current.env)), [])
  const [mode, setModeState] = useState<RMode>(() => {
    try {
      const m = localStorage.getItem(MODE_KEY)
      return m === 'blocks' || m === 'free' || m === 'cloze' ? m : 'blocks'
    } catch {
      return 'blocks'
    }
  })
  const taskRef = useRef<{ t: RTask; resolve: () => void } | null>(null)
  const [solvedPending, setSolvedPending] = useState<{ code: string } | null>(null)
  const pendingRef = useRef<{ code: string; plot: PlotSpec | null; plotChanged: boolean } | null>(null)
  const [view, setView] = useState<'code' | 'plot'>('code')
  const [hoverCand, setHoverCand] = useState<Cand | null>(null)
  const modeRef = useRef(mode)
  modeRef.current = mode

  const setMode = useCallback((m: RMode) => {
    setModeState(m)
    try {
      localStorage.setItem(MODE_KEY, m)
    } catch {
      /* private mode */
    }
  }, [])

  // 新的一局（冷開場）→ 全新環境
  useEffect(() => {
    if (gs.phase !== 'COLD_OPEN' && gs.phase !== 'START') return
    describeRef.current = describeEnv
    setFails(0)
    interp.current = new Interp(initialEnv(truth))
    replLocals.current.clear()
    taskRef.current = null
    pendingRef.current = null
    setSolvedPending(null)
    linesLen.current = 0
    setLines([])
    setViewStart(0)
    setShowAllHistory(false)
    setPlot(null)
    setTask(null)
    setFeedback(null)
    setLog([])
    setSolved(0)
    setBrief(null)
    setEnvStrip(describeEnv(interp.current.env))
  }, [gs.phase, truth])

  const resetEnv = useCallback((env: Map<string, RVal>, opts?: { describe?: (env: Map<string, RVal>) => string[] }) => {
    describeRef.current = opts?.describe ?? describeEnv
    interp.current = new Interp(env)
    replLocals.current.clear()
    taskRef.current = null
    pendingRef.current = null
    setSolvedPending(null)
    linesLen.current = 0
    setLines([])
    setViewStart(0)
    setShowAllHistory(false)
    setPlot(null)
    setTask(null)
    setFeedback(null)
    setLog([])
    setSolved(0)
    setFails(0)
    setBrief(null)
    setView('code')
    setEnvStrip(describeRef.current(interp.current.env))
  }, [])
  const hasVar = useCallback((name: string) => interp.current.env.has(name), [])

  const push = useCallback((ls: ConsoleLine[]) => {
    setLines((prev) => {
      const merged = [...prev, ...ls]
      if (merged.length > 400) {
        const drop = merged.length - 400
        linesLen.current = 400
        setViewStart((v) => Math.max(0, v - drop))
        return merged.slice(drop)
      }
      linesLen.current = merged.length
      return merged
    })
  }, [])

  const clearView = useCallback(() => {
    setViewStart(linesLen.current)
    setShowAllHistory(false)
  }, [])

  const clearStage = useCallback(() => {
    setViewStart(linesLen.current)
    setShowAllHistory(false)
    setPlot(null)
    setBrief(null)
    setFeedback(null)
    setView('code')
  }, [])

  const record = useCallback((title: string, code: string) => setLog((l) => [...l, { title, code }]), [])

  const exec = useCallback(
    (code: string, title: string) => {
      const it = interp.current
      const { ok, lines, plotChanged } = runEchoed(it, code)
      push(lines)
      if (plotChanged) setPlot(it.plot)
      if (ok) record(title, code)
      refreshEnv()
      return ok
    },
    [push, record, refreshEnv],
  )

  const warn = useCallback((text: string) => push([{ kind: 'warn', text }]), [push])

  const repl = useCallback(
    (code: string) => {
      const main = interp.current
      const env = new Map(main.env)
      replLocals.current.forEach((loc, k) => {
        if (main.env.get(k) === loc.base) env.set(k, loc.val)
        else replLocals.current.delete(k)
      })
      const sb = new Interp(env)
      sb.plot = main.plot
      const { lines, plotChanged } = runEchoed(sb, code)
      push(lines)
      sb.env.forEach((v, k) => {
        if (env.get(k) !== v) replLocals.current.set(k, { val: v, base: main.env.get(k) })
      })
      if (plotChanged) setPlot(sb.plot)
    },
    [push],
  )

  const finishTask = useCallback(
    (code: string) => {
      const cur = taskRef.current
      if (!cur) return
      const t = cur.t
      const chunk = [t.setup, code, t.after].filter(Boolean).join('\n')
      setLog((l) => [...l, { title: t.logTitle, code: chunk }])
      if (t.after) {
        const it = interp.current
        const r = runEchoed(it, t.after)
        push(r.lines)
        if (r.plotChanged) setPlot(it.plot)
      }
      taskRef.current = null
      pendingRef.current = null
      setSolvedPending(null)
      setTask(null)
      setFeedback(null)
      setSolved((n) => n + 1)
      setView('plot')
      refreshEnv()
      cur.resolve()
    },
    [push, refreshEnv],
  )

  /** 答對當下停住：環境已提交、變數列更新，但不跑 after、不出圖、不 resolve */
  const hold = useCallback(
    (code: string, plotNow: PlotSpec | null, plotChanged: boolean) => {
      pendingRef.current = { code, plot: plotNow, plotChanged }
      setFeedback(null)
      setSolvedPending({ code })
      refreshEnv()
    },
    [refreshEnv],
  )

  const request = useCallback(
    (t: RTask) =>
      new Promise<void>((resolve) => {
        taskRef.current = { t, resolve }
        setFeedback(null)
        // 每進入新 R 任務自動清空可視 Console（Ctrl+L 體驗），仍可點「先前紀錄」回看
        setViewStart(linesLen.current)
        setShowAllHistory(false)
        if (t.brief) setBrief(t.brief)
        // 前置變數靜默載入環境（只更新上方「變數」列）：主控台保持乾淨，不再自動倒出 setup 的程式碼與輸出
        if (t.setup) {
          const it = interp.current
          const r = runEchoed(it, t.setup)
          if (!r.ok) push(r.lines.filter((l) => l.kind === 'err'))
          if (r.plotChanged) setPlot(it.plot)
        }
        refreshEnv()
        setView('code')
        setTask(t)
      }),
    [push, refreshEnv],
  )

  const submit = useCallback(
    (code: string) => {
      const cur = taskRef.current
      if (!cur) return false
      if (/___/.test(code)) {
        setFeedback('還有空格 ___ 沒填。')
        return false
      }
      const main = interp.current
      const sandbox = new Interp(new Map(main.env))
      sandbox.plot = main.plot
      const { ok, lines } = runEchoed(sandbox, code)
      const verdict0 = ok ? cur.t.check(sandbox) : null
      // 通過：先清掉本題的錯誤試跑紀錄（仍留在「先前紀錄」），主控台只留玩家這一段與它的結果
      if (verdict0 === true) {
        setViewStart(linesLen.current)
        setShowAllHistory(false)
      }
      push(lines)
      if (!ok) {
        const err = [...lines].reverse().find((l) => l.kind === 'err')?.text ?? ''
        setFeedback(cur.t.explainError?.(err, code) ?? 'R 回報錯誤（見上方 Console）。可以用提示，或切換難度。')
        setFails((n) => n + 1)
        return false
      }
      let verdict = verdict0 as true | string
      cur.t.probe?.(sandbox, verdict)
      let approx = false
      // 挖空／自由：依統計表輸入近似小數（如 3.333）也算對（tol = 5e-4），改用精確分數重算
      if (verdict !== true && modeRef.current !== 'blocks') {
        CHECK_TOL.v = 5e-4
        try {
          approx = cur.t.check(sandbox) === true
        } finally {
          CHECK_TOL.v = 1e-9
        }
      }
      if (approx) {
        const exact = solution(cur.t)
        const sb2 = new Interp(new Map(main.env))
        sb2.plot = main.plot
        const r2 = runEchoed(sb2, exact)
        if (r2.ok && cur.t.check(sb2) === true) {
          setViewStart(linesLen.current)
          setShowAllHistory(false)
          push([{ kind: 'note', text: cur.t.approxNote ?? '# 近似小數也算對！不過讓 R 直接算出精確值更準——已改用精確值重算，讓之後每一步都精確：' }, ...r2.lines])
          main.env = sb2.env
          main.plot = sb2.plot
          main.lastVisible = sb2.lastVisible
          hold(exact, sb2.plot, sb2.plotChanged)
          return true
        }
        verdict = '數值接近但仍有誤差，請再檢查一次。'
      }
      if (verdict !== true) {
        setFeedback(verdict)
        setFails((n) => n + 1)
        return false
      }
      main.env = sandbox.env
      main.plot = sandbox.plot
      main.lastVisible = sandbox.lastVisible
      hold(code, sandbox.plot, sandbox.plotChanged)
      return true
    },
    [push, hold],
  )

  const confirmSolved = useCallback(() => {
    const p = pendingRef.current
    if (!p || !taskRef.current) return
    pendingRef.current = null
    setSolvedPending(null)
    if (p.plotChanged) setPlot(p.plot)
    finishTask(p.code)
  }, [finishTask])

  const cancel = useCallback(
    (autoFill: boolean) => {
      const cur = taskRef.current
      if (!cur) return
      if (pendingRef.current) {
        const p = pendingRef.current
        pendingRef.current = null
        setSolvedPending(null)
        if (p.plotChanged) setPlot(p.plot)
        finishTask(p.code)
        return
      }
      if (autoFill) {
        const code = solution(cur.t)
        push([{ kind: 'note', text: '# （時間到，系統代為完成這一步）' }])
        const it = interp.current
        const r = runEchoed(it, code)
        push(r.lines)
        if (r.plotChanged) setPlot(it.plot)
        finishTask(code)
      } else {
        taskRef.current = null
        setTask(null)
      }
    },
    [finishTask, push],
  )

  const value = useMemo<RLab>(
    () => ({
      lines,
      viewStart,
      showAllHistory,
      setShowAllHistory,
      clearView,
      clearStage,
      plot,
      task,
      feedback,
      log,
      mode,
      setMode,
      exec,
      record,
      warn,
      request,
      submit,
      cancel,
      solvedCount,
      brief,
      setBrief,
      envStrip,
      view,
      setView,
      hoverCand,
      setHoverCand,
      resetEnv,
      fails,
      hasVar,
      repl,
      solvedPending,
      confirmSolved,
    }),
    [lines, viewStart, showAllHistory, clearView, clearStage, plot, task, feedback, log, mode, setMode, exec, record, warn, request, submit, cancel, solvedCount, brief, envStrip, view, hoverCand, resetEnv, fails, hasVar, repl, solvedPending, confirmSolved],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
