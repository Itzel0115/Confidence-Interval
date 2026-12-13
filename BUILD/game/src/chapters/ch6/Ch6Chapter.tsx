// CH6《子午線》自包含根元件：掛載時載入 sp6_truth.json 與 ch6_script.json，
// 以巢狀 EngineProvider（外層同一份 truth、合併後的本章劇本）讓 useEngine() 在本章子樹內說得出 CH6 台詞，不改動任何共用檔；
// 內部狀態機 OPENING → ACT_6A → ACT_6B → ACT_6C → ACT_6D → ACT_6E → EPILOGUE → SUMMARY。
// RLab 沿用外層 Provider（三拍節奏與 Space 確認由外層 GlobalKeys 處理）。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DialogueLog } from '../../components/Comms'
import { EngineProvider, useEngine } from '../../engine'
import type { ScriptFile } from '../../data/types'
import { useRLab } from '../../rlab/RLab'
import { Act6A } from './Act6A'
import { Act6B } from './Act6B'
import { Act6C } from './Act6C'
import { Act6D } from './Act6D'
import { Act6E } from './Act6E'
import type { Sp6Truth } from './core'
import { REF_ALLOC, d0Of, demoInit } from './core'
import { Ch6Epilogue } from './Epilogue'
import { loadCh6Flags } from './flags'
import { buildCh6Script, registerCh6Speakers } from './lines'
import { Ch6Opening } from './Opening'
import { assetUrl } from './Plates'
import type { Run, Stage } from './run'
import { initialRun } from './run'
import { Ch6Summary } from './Summary'
import { ch6Env, describeCh6 } from './tasks'

export interface Ch6ChapterProps {
  /** 返回首頁檔案室 */
  onExitArchive: () => void
  /** QA：直接從某一段開始（預設 OPENING） */
  startAt?: Stage
}

interface Loaded {
  truth: Sp6Truth
  script: ScriptFile
}
let cache: Loaded | null = null
async function loadCh6(): Promise<Loaded | null> {
  if (cache) return cache
  try {
    const [t, s] = await Promise.all([fetch(assetUrl('data/sp6_truth.json')).then((r) => (r.ok ? r.json() : null)), fetch(assetUrl('data/ch6_script.json')).then((r) => (r.ok ? r.json() : null))])
    if (!t || !s) return null
    cache = { truth: t as Sp6Truth, script: buildCh6Script(s as ScriptFile) }
    return cache
  } catch {
    return null
  }
}

export function Ch6Chapter(props: Ch6ChapterProps) {
  const outer = useEngine()
  const [data, setData] = useState<Loaded | null>(cache)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    registerCh6Speakers()
    if (data) return
    let alive = true
    loadCh6().then((d) => {
      if (!alive) return
      if (d) setData(d)
      else setFailed(true)
    })
    return () => {
      alive = false
    }
  }, [data])

  if (!data)
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#0D141A]" data-testid="ch6-loading">
        <div className="text-center font-serif-tc text-[14px] tracking-[0.3em] text-[#8FA1AB]">
          {failed ? (
            <>
              <div>第六章資料載入失敗</div>
              <button className="btn mt-4" onClick={props.onExitArchive}>
                返回檔案室
              </button>
            </>
          ) : (
            '第六章・子午線'
          )}
        </div>
      </div>
    )
  return (
    <EngineProvider truth={outer.truth} scriptFile={data.script}>
      <Ch6Inner {...props} t={data.truth} timeMode={outer.gs.timeMode} />
    </EngineProvider>
  )
}

const ORDER: Stage[] = ['OPENING', 'ACT_6A', 'ACT_6B', 'ACT_6C', 'ACT_6D', 'ACT_6E', 'EPILOGUE', 'SUMMARY']

/** QA 直跳時以參考局補齊前段結果（克3＋達1＋佩1，FIXED 串流同步後 D = 8、m = 2） */
function seedRun(stage: Stage): Run {
  const r = initialRun()
  if (ORDER.indexOf(stage) <= ORDER.indexOf('ACT_6A')) return r
  const k = [3, 1, 0, 0, 0, 0]
  const base = { ...r, alloc: { ...REF_ALLOC }, k, slots: ['D', 'P', 'K', 'K', 'K'] as Run['slots'] }
  if (stage === 'ACT_6B') return base
  const demo = demoInit(k)
  return { ...base, demo, tier: 'ROUT', d0: d0Of(demo.m, true, false, false) }
}

function Ch6Inner({ onExitArchive, startAt = 'OPENING', t, timeMode }: Ch6ChapterProps & { t: Sp6Truth; timeMode: 'standard' | 'relaxed' | 'untimed' }) {
  const eng = useEngine()
  const lab = useRLab()
  const [stage, setStage] = useState<Stage>(startAt)
  const [run, setRunState] = useState<Run>(() => seedRun(startAt))
  const f = useMemo(() => loadCh6Flags(), [])
  const setRun = useCallback((p: Partial<Run> | ((r: Run) => Partial<Run>)) => setRunState((r) => ({ ...r, ...(typeof p === 'function' ? p(r) : p) })), [])
  const booted = useRef(false)
  useEffect(() => {
    if (booted.current) return
    booted.current = true
    eng.patch({ timeMode })
    lab.resetEnv(ch6Env(), { describe: describeCh6 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // 換幕清場：可視 Console、圖紙、資料簡報（紀錄仍保留於 .R 腳本）
  const labRef = useRef(lab)
  labRef.current = lab
  useEffect(() => {
    if (stage !== 'OPENING' && stage !== 'ACT_6A' && stage !== 'SUMMARY') labRef.current.clearStage()
  }, [stage])

  // 本章對話的 Space 推進與 Esc 關閉對話紀錄（外層 GlobalKeys 先處理 R 三拍確認，已處理者略過）
  const engRef = useRef(eng)
  engRef.current = eng
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const el = e.target as HTMLElement | null
      const typing = !!el && ((el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range' && (el as HTMLInputElement).type !== 'checkbox') || el.tagName === 'TEXTAREA' || el.isContentEditable)
      const g = engRef.current
      if (e.key === 'Escape') g.setLogOpen(false)
      else if ((e.key === ' ' || e.code === 'Space') && !typing && el?.tagName !== 'BUTTON' && !e.repeat && (g.awaiting || g.speaking)) {
        e.preventDefault()
        g.skipLine()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const go = (s: Stage) => () => setStage(s)
  const props = { t, f, run, setRun }
  return (
    <div className="relative" data-testid="ch6-root" data-stage={stage}>
      {stage === 'OPENING' && <Ch6Opening onDone={go('ACT_6A')} />}
      {stage === 'ACT_6A' && <Act6A {...props} next={go('ACT_6B')} />}
      {stage === 'ACT_6B' && <Act6B {...props} next={go('ACT_6C')} />}
      {stage === 'ACT_6C' && <Act6C {...props} next={go('ACT_6D')} />}
      {stage === 'ACT_6D' && <Act6D {...props} next={go('ACT_6E')} />}
      {stage === 'ACT_6E' && <Act6E {...props} next={go('EPILOGUE')} />}
      {stage === 'EPILOGUE' && <Ch6Epilogue f={f} run={run} setRun={setRun} onDone={go('SUMMARY')} />}
      {stage === 'SUMMARY' && <Ch6Summary f={f} run={run} onExitArchive={onExitArchive} />}
      <DialogueLog />
    </div>
  )
}
