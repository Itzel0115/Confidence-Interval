// R 實驗室狀態：一局共用一個直譯器環境；Console 紀錄、繪圖、待解任務、本局腳本紀錄。
// 任務嘗試在「沙盒副本」執行：答錯不會污染 post / odds 等變數；答對才提交並寫入 sp1_session.R。
// T-12h：進題時 setup 靜默載入（主控台保持乾淨）；答對採三拍節奏：只印玩家那段 → 停住（solvedPending）→ confirmSolved() 才跑 after、出圖、resolve。
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../audio/AudioManager'
import { useEngine } from '../engine'
import { echo, judgeSubmission, runEchoed } from './judge'
import { Interp, numValue } from './rmini'
import type { ConsoleLine, PlotSpec, RVal } from './rmini'
import { afterCode, describeEnv, initialEnv, solution } from './tasks'
import type { LogChunk, RBrief, RMode, RResultCard, RTask } from './tasks'
import type { Cand } from '../data/types'

const MODE_KEY = 'ci_r_mode_v17'

/** 最近一次執行的結果：固定顯示在程式正下方。失敗的執行顯示這次的失敗，不留上一次成功的數字。
    ok＝跑完且通過；rejected＝跑完了但結果對不上；error＝R 回報錯誤；try＝自由試跑（不判題） */
export interface RunReport {
  /** auto＝劇情自己執行的那一段（不是玩家送出的） */
  status: 'ok' | 'rejected' | 'error' | 'try' | 'auto'
  /** 程式在這次執行之後被改過：這份結果是上一次的，不能再拿來下令 */
  stale?: boolean
  /** 自由試跑自己畫的圖（不動任務的圖） */
  plot?: PlotSpec | null
  /** 判題回饋或錯誤說明 */
  message?: string
  /** 這次執行印出來的內容（不含回顯的程式碼） */
  out: ConsoleLine[]
  card?: RResultCard | null
  /** 第幾次執行（讓畫面知道換了一份結果） */
  n: number
}
const outOf = (lines: ConsoleLine[]) => lines.filter((l) => l.kind !== 'in')

/** 輸出區的分頁：結果（只有這一次）／圖表／變數／紀錄（完整回顯與先前的輸出） */
export type OutTab = 'result' | 'plot' | 'vars' | 'log'
export interface VarRow { name: string; text: string }
/** 暫時佔用輸出區的一張對帳卡（例如七號車進站那一刻）：這段時間收起試跑編輯器、舊簡報與圖，只留這張卡和「紀錄」。
    試跑草稿、任務結果與環境都不動；拿掉之後終端照常。 */
export interface RSpot {
  title: string
  sections: { head: string; lines: { text: string; tone?: 'key' | 'dim' }[] }[]
  foot?: string
}

const short = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(5))))
/** 「變數」分頁的一列：名稱＋一眼看得完的內容 */
function describeVar(v: RVal): string {
  if (v.t === 'df') return `${v.nrow} × ${v.cols.length}　${v.cols.map((c) => c[0]).join('  ')}`
  if (v.t === 'mat') return `矩陣 ${v.nrow} × ${v.ncol}`
  if (v.t === 'null') return 'NULL'
  if (v.t === 'list') return v.fnode ? 'function' : v.cls ?? `list（${v.items.length} 項）`
  const vals = v.t === 'num' ? v.v.slice(0, 6).map(short) : v.t === 'lgl' ? v.v.slice(0, 8).map((b) => (b ? 'TRUE' : 'FALSE')) : v.v.slice(0, 4).map((x) => `"${x}"`)
  const more = v.v.length > vals.length ? ` …（共 ${v.v.length} 個）` : ''
  return vals.join('  ') + more
}
export function listVars(env: Map<string, RVal>): VarRow[] {
  return [...env].map(([name, v]) => ({ name, text: describeVar(v) }))
}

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
  /** opts.record＝false：只把環境與圖補回來（讀檔接續用），不寫進匯出腳本 */
  /** opts.keepResult＝照樣印進「紀錄」與匯出，但不佔用「結果」分頁（畫面另外有整理過的呈現時用） */
  exec: (code: string, title: string, opts?: { record?: boolean; quiet?: boolean; keepResult?: boolean }) => boolean
  record: (title: string, code: string) => void
  warn: (text: string) => void
  /** 開一題；玩家送出通過並按「繼續」後 resolve，帶回玩家實際送出的那段程式 */
  request: (t: RTask) => Promise<string>
  /** 玩家自己的程式換一批輸入再跑一次：輸入變數寫進環境、程式在沙盒跑完才提交；主控台只留這一次的結果，舊的收進「先前紀錄」。不判題、不計錯。 */
  rerun: (code: string, vars: [string, RVal][], opts?: { record?: string; inputsR?: string; quiet?: boolean }) => { ok: boolean; err: string | null; env: Map<string, RVal> }
  /** 從中途存檔接續時，把先前累積的匯出段落放回來 */
  loadLog: (chunks: LogChunk[]) => void
  submit: (code: string) => boolean
  cancel: (autoFill: boolean) => void
  solvedCount: number
  /** 艾達的資料簡報（Preamble Card） */
  brief: RBrief | null
  setBrief: (b: RBrief | null) => void
  /** Console 頂部環境變數條 */
  envStrip: string[]
  /** 輸出區目前的分頁（每次執行回到「結果」；劇情出圖時切到「圖表」） */
  outTab: OutTab
  setOutTab: (t: OutTab) => void
  /** 「變數」分頁：目前環境裡的每個變數 */
  vars: VarRow[]
  /** 自由試跑的結果與紀錄：跟任務的結果分開放，試跑不會蓋掉任務的結果、圖與紀錄 */
  tryRun: RunReport | null
  tryLines: ConsoleLine[]
  /** 玩家改了任務的程式：上一份結果作廢（查詢型的題目連圖和數字一起收回紀錄），要重新執行才能往下走 */
  noteEdit: () => void
  spot: RSpot | null
  setSpot: (s: RSpot | null) => void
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
  /** 最近一次執行的結果（固定顯示在程式下方） */
  lastRun: RunReport | null
  /** 查詢型的題目：這次結果留著，回到可編輯狀態改條件再查 */
  reopen: () => void
  /** 讀環境裡某個數值變數（章節要把玩家算出來的數字接回劇情時用） */
  value: (name: string) => number[] | null
}

const Ctx = createContext<RLab | null>(null)
export function useRLab(): RLab {
  const c = useContext(Ctx)
  if (!c) throw new Error('RLab missing')
  return c
}

export { echo, runEchoed }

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
  const [vars, setVars] = useState<VarRow[]>([])
  const refreshEnv = useCallback(() => {
    setEnvStrip(describeRef.current(interp.current.env))
    setVars(listVars(interp.current.env))
  }, [])
  const [mode, setModeState] = useState<RMode>(() => {
    try {
      const m = localStorage.getItem(MODE_KEY)
      return m === 'blocks' || m === 'free' || m === 'cloze' ? m : 'blocks'
    } catch {
      return 'blocks'
    }
  })
  const taskRef = useRef<{ t: RTask; resolve: (code: string) => void } | null>(null)
  const [solvedPending, setSolvedPending] = useState<{ code: string } | null>(null)
  const pendingRef = useRef<{ code: string; plot: PlotSpec | null; plotChanged: boolean; afterDone?: boolean; after?: string } | null>(null)
  const [lastRun, setLastRun] = useState<RunReport | null>(null)
  const runN = useRef(0)
  const report = useCallback((r: Omit<RunReport, 'n'>) => {
    setLastRun({ ...r, n: ++runN.current })
    setOutTab('result')
  }, [])
  const [outTab, setOutTab] = useState<OutTab>('result')
  const [tryRun, setTryRun] = useState<RunReport | null>(null)
  const [tryLines, setTryLines] = useState<ConsoleLine[]>([])
  const [spot, setSpot] = useState<RSpot | null>(null)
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
    setLastRun(null)
    setTryRun(null)
    setTryLines([])
    setSpot(null)
    setOutTab('result')
    setEnvStrip(describeEnv(interp.current.env))
    setVars(listVars(interp.current.env))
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
    setLastRun(null)
    setTryRun(null)
    setTryLines([])
    setSpot(null)
    setOutTab('result')
    setEnvStrip(describeRef.current(interp.current.env))
    setVars(listVars(interp.current.env))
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
    setLastRun(null)
  }, [])

  const clearStage = useCallback(() => {
    setViewStart(linesLen.current)
    setShowAllHistory(false)
    setPlot(null)
    setBrief(null)
    setFeedback(null)
    setLastRun(null)
    setSpot(null)
    setOutTab('result')
  }, [])

  const record = useCallback((title: string, code: string) => setLog((l) => [...l, { title, code }]), [])
  const loadLog = useCallback((chunks: LogChunk[]) => setLog(chunks), [])

  const exec = useCallback(
    (code: string, title: string, opts?: { record?: boolean; quiet?: boolean; keepResult?: boolean }) => {
      const it = interp.current
      const { ok, lines, plotChanged } = runEchoed(it, code)
      if (!opts?.quiet) push(lines)
      if (plotChanged) setPlot(it.plot)
      // 劇情自己跑的這一段：沒有任務在寫的時候，輸出區的「結果」就是它印出來的值；有圖就先看圖
      if (!opts?.quiet && !opts?.keepResult && !taskRef.current) {
        setLastRun({ status: ok ? 'auto' : 'error', out: outOf(lines), n: ++runN.current })
        setOutTab(plotChanged ? 'plot' : 'result')
      }
      if (ok && opts?.record !== false) record(title, code)
      refreshEnv()
      return ok
    },
    [push, record, refreshEnv],
  )
  const readValue = useCallback((name: string) => numValue(interp.current.env.get(name)), [])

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
      const { ok, lines, plotChanged } = runEchoed(sb, code)
      if (!ok) audio.terminalErr()
      // 試跑的輸出、圖和紀錄都只留在試跑自己這一邊：任務的結果、圖、主控台紀錄與匯出腳本都不動
      setTryLines((prev) => [...prev, ...lines].slice(-200))
      setTryRun({ status: ok ? 'try' : 'error', out: outOf(lines), message: ok ? undefined : '試跑：R 回報錯誤。改一改再跑，不計分。', plot: plotChanged ? sb.plot : null, n: ++runN.current })
      setOutTab('result')
      sb.env.forEach((v, k) => {
        if (env.get(k) !== v) replLocals.current.set(k, { val: v, base: main.env.get(k) })
      })
    },
    [],
  )

  const rerun = useCallback(
    (code: string, vars: [string, RVal][], opts?: { record?: string; inputsR?: string; quiet?: boolean }) => {
      const main = interp.current
      vars.forEach(([k, v]) => main.env.set(k, v))
      // 每次重跑都從只有輸入的全新環境開始（與送出、快轉、讀檔後重算同一套），不沿用上一手算出來的東西
      const sandbox = new Interp(new Map(vars))
      sandbox.plot = main.plot
      const { ok, lines } = runEchoed(sandbox, code)
      // quiet＝快轉的常規手：照樣在同一個受控環境裡跑、照樣更新上方的變數列，只是不洗主控台
      if (!opts?.quiet) {
        setViewStart(linesLen.current)
        setShowAllHistory(false)
        push(opts?.inputsR ? [...echo(opts.inputsR), ...lines] : lines)
      }
      const err = ok ? null : ([...lines].reverse().find((l) => l.kind === 'err')?.text ?? 'R 回報錯誤')
      if (!opts?.quiet) report({ status: ok ? 'ok' : 'error', out: outOf(lines), message: ok ? undefined : '這一手換了新牌，妳的程式跑不完。改好再跑。' })
      if (ok) {
        sandbox.env.forEach((v, k) => main.env.set(k, v))
        main.lastVisible = sandbox.lastVisible
        if (opts?.record) setLog((l) => [...l, { title: opts.record!, code: [opts.inputsR, code].filter(Boolean).join('\n') }])
      }
      refreshEnv()
      return { ok, err, env: ok ? sandbox.env : main.env }
    },
    [push, refreshEnv, report],
  )

  const finishTask = useCallback(
    (code: string) => {
      const cur = taskRef.current
      if (!cur) return
      const t = cur.t
      const it = interp.current
      const after = pendingRef.current?.after ?? afterCode(t, it, code)
      const chunk = [t.setup, code, after].filter(Boolean).join('\n')
      if (!t.noLog) setLog((l) => [...l, { title: t.logTitle, code: chunk }])
      let drew = !!pendingRef.current?.afterDone
      if (after && !pendingRef.current?.afterDone) {
        const r = runEchoed(it, after)
        push(r.lines)
        if (r.plotChanged) setPlot(it.plot)
        drew = r.plotChanged
        // 收尾那一段有印東西（對照表、小知識）：接在這一次的結果後面
        const extra = outOf(r.lines)
        if (extra.length) setLastRun((prev) => (prev ? { ...prev, out: [...prev.out, ...extra], card: null } : prev))
      }
      taskRef.current = null
      pendingRef.current = null
      setSolvedPending(null)
      setTask(null)
      setFeedback(null)
      setSolved((n) => n + 1)
      // 這一題畫了圖：題目收起來之後先看圖（圖表分頁）；沒有圖就留在這次的結果
      setOutTab(drew ? 'plot' : 'result')
      refreshEnv()
      cur.resolve(code)
    },
    [push, refreshEnv],
  )

  /** 答對當下停住：環境已提交、變數列更新，但不跑 after、不出圖、不 resolve */
  const hold = useCallback(
    (code: string, plotNow: PlotSpec | null, plotChanged: boolean) => {
      pendingRef.current = { code, plot: plotNow, plotChanged }
      // 查詢型的題目：每次成功的執行都立刻把圖畫出來（不印進主控台），結果、圖與環境同一個時間點
      const t = taskRef.current?.t
      if (t?.rerunnable && t.after) {
        const it = interp.current
        const after = afterCode(t, it, code)
        const r = runEchoed(it, after)
        if (r.ok && r.plotChanged) {
          setPlot(it.plot)
          pendingRef.current = { code, plot: it.plot, plotChanged: true, afterDone: true, after }
        }
      }
      setFeedback(null)
      setSolvedPending({ code })
      refreshEnv()
    },
    [refreshEnv],
  )

  const reopen = useCallback(() => {
    const cur = taskRef.current
    const p = pendingRef.current
    if (!cur || !p || !cur.t.rerunnable) return
    // 改條件之前，這一次查詢先記進匯出腳本（之後每一個門檻都留得下來）
    setLog((l) => [...l, { title: `${cur.t.logTitle}（先前的查詢）`, code: [cur.t.setup, p.code].filter(Boolean).join('\n') }])
    pendingRef.current = null
    setSolvedPending(null)
    // 上一輪的數字和圖收回紀錄：環境裡的輸出變數、圖與結果都拿掉，改過的程式沒跑之前沒有東西可以拿去下令
    cur.t.clearVars?.forEach((k) => interp.current.env.delete(k))
    setPlot(null)
    setLastRun(null)
    setOutTab('result')
    refreshEnv()
  }, [refreshEnv])

  const noteEdit = useCallback(() => {
    const cur = taskRef.current
    if (!cur) return
    if (pendingRef.current) {
      if (cur.t.rerunnable) reopen()
      return
    }
    setLastRun((prev) => (prev && !prev.stale ? { ...prev, stale: true } : prev))
  }, [reopen])

  const request = useCallback(
    (t: RTask) =>
      new Promise<string>((resolve) => {
        taskRef.current = { t, resolve }
        setFeedback(null)
        setLastRun(null)
        // 每進入新 R 任務自動清空可視 Console（Ctrl+L 體驗），仍可點「先前紀錄」回看
        setViewStart(linesLen.current)
        setShowAllHistory(false)
        if (t.brief) setBrief(t.brief)
        t.clearVars?.forEach((k) => interp.current.env.delete(k))
        // 查詢型的題目重新打開：上一輪的圖跟著上一輪的數字一起收掉，沒執行之前不留舊圖
        if (t.rerunnable) setPlot(null)
        // 前置變數靜默載入環境（只更新上方「變數」列）：主控台保持乾淨，不再自動倒出 setup 的程式碼與輸出
        if (t.setup) {
          const it = interp.current
          const r = runEchoed(it, t.setup)
          if (!r.ok) push(r.lines.filter((l) => l.kind === 'err'))
          if (r.plotChanged) setPlot(it.plot)
        }
        refreshEnv()
        setOutTab('result')
        setTask(t)
      }),
    [push, refreshEnv],
  )

  const submit = useCallback(
    (code: string) => {
      const cur = taskRef.current
      if (!cur) return false
      if (/___/.test(code)) {
        audio.terminalErr()
        setFeedback('還有空格 ___ 沒填。')
        report({ status: 'rejected', out: [], message: '還有空格 ___ 沒填。' })
        return false
      }
      const main = interp.current
      // 每一次執行只留這一次的輸出在主控台（上一次的收進「先前紀錄」）；失敗時連同上一次成功留下的變數與圖一起拿掉，
      // 畫面上不會出現「程式沒跑成、數字卻還在」的情況
      setViewStart(linesLen.current)
      setShowAllHistory(false)
      const fail = (status: 'rejected' | 'error', message: string, out: ConsoleLine[]) => {
        setFeedback(message)
        setFails((n) => n + 1)
        report({ status, message, out })
        if (cur.t.rerunnable) {
          cur.t.clearVars?.forEach((k) => main.env.delete(k))
          setPlot(null)
          refreshEnv()
        }
      }
      const j = judgeSubmission(cur.t, modeRef.current, main.env, main.plot, code)
      push(j.ownLines)
      if (j.status !== 'ok') {
        audio.terminalErr()
        fail(j.status, j.message ?? '', outOf(j.ownLines))
        return false
      }
      audio.terminalPass()
      if (j.approx) {
        setViewStart(linesLen.current)
        setShowAllHistory(false)
        push([{ kind: 'note', text: cur.t.approxNote ?? '# 近似小數也算對！不過讓 R 直接算出精確值更準——已改用精確值重算，讓之後每一步都精確：' }, ...j.lines])
      }
      // 受控環境：結果併回主環境只是為了讓玩家在試跑裡看得到；下一次執行仍從乾淨的輸入開始
      if (cur.t.freshVars && !j.approx) j.sandbox.env.forEach((v, k) => main.env.set(k, v))
      else main.env = j.sandbox.env
      main.plot = j.sandbox.plot
      main.lastVisible = j.sandbox.lastVisible
      report({ status: 'ok', out: outOf(j.lines), card: cur.t.resultCard?.(j.sandbox, j.code) ?? null })
      hold(j.code, j.sandbox.plot, j.sandbox.plotChanged)
      return true
    },
    [push, hold, report, refreshEnv],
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
      rerun,
      loadLog,
      submit,
      cancel,
      solvedCount,
      brief,
      setBrief,
      envStrip,
      outTab,
      setOutTab,
      vars,
      tryRun,
      tryLines,
      noteEdit,
      spot,
      setSpot,
      hoverCand,
      setHoverCand,
      resetEnv,
      fails,
      hasVar,
      repl,
      solvedPending,
      confirmSolved,
      lastRun,
      reopen,
      value: readValue,
    }),
    [lines, viewStart, showAllHistory, clearView, clearStage, plot, task, feedback, log, mode, setMode, exec, record, warn, request, rerun, loadLog, submit, cancel, solvedCount, brief, envStrip, outTab, vars, tryRun, tryLines, noteEdit, spot, hoverCand, resetEnv, fails, hasVar, repl, solvedPending, confirmSolved, lastRun, reopen, readValue],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
