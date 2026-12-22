// CH6《子午線》自包含根元件：掛載時載入 sp6_truth.json 與 ch6_script.json，
// 以巢狀 EngineProvider（外層同一份 truth、合併後的本章劇本）讓 useEngine() 在本章子樹內說得出 CH6 台詞，不改動任何共用檔；
// 內部狀態機 OPENING → ACT_6A → ACT_6B → ACT_6C → ACT_6D → ACT_6E → EPILOGUE → SUMMARY。
// RLab 沿用外層 Provider（三拍節奏與 Space 確認由外層 GlobalKeys 處理）。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { clickedByMouse } from '../../components/clickedButton'
import { audio } from '../../audio/AudioManager'
import { STAGE_CUE } from '../../audio/music/cues'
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
import { REF_ALLOC, d0Of, demoInit, importRun } from './core'
import { Ch6Epilogue } from './Epilogue'
import { loadCh6Flags } from './flags'
import { buildCh6Script, registerCh6Speakers } from './lines'
import { Ch6Opening } from './Opening'
import { assetUrl } from './Plates'
import type { Run, Stage } from './run'
import { initialRun } from './run'
import { Ch6UIProvider, useCh6SpeakerNames } from './Stage6'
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
      <Ch6UIProvider>
        <Ch6Inner {...props} t={data.truth} timeMode={outer.gs.timeMode} />
      </Ch6UIProvider>
    </EngineProvider>
  )
}

const ORDER: Stage[] = ['OPENING', 'ACT_6A', 'ACT_6B', 'ACT_6C', 'ACT_6D', 'ACT_6E', 'EPILOGUE', 'SUMMARY']

/** QA 直跳時以參考局補齊前段結果（克3＋達1＋佩1，FIXED 串流八點抓訂位後 D = 8、m = 2） */
function seedRun(stage: Stage, t: Sp6Truth): Run {
  const r = initialRun()
  if (ORDER.indexOf(stage) <= ORDER.indexOf('ACT_6A')) return r
  const k = [3, 1, 0, 0, 0, 0]
  const slots = ['D', 'P', 'K', 'K', 'K'] as Run['slots']
  const base = { ...r, alloc: { ...REF_ALLOC }, k, slots, importLines: importRun(slots, t).lines }
  if (stage === 'ACT_6B') return base
  const demo = demoInit(k)
  return { ...base, demo, tier: 'ROUT', d0: d0Of(demo.m, true, false, false) }
}

function Ch6Inner({ onExitArchive, startAt = 'OPENING', t, timeMode }: Ch6ChapterProps & { t: Sp6Truth; timeMode: 'standard' | 'relaxed' | 'untimed' }) {
  const eng = useEngine()
  const lab = useRLab()
  useCh6SpeakerNames()
  const [stage, setStage] = useState<Stage>(startAt)
  const [replayCredits, setReplayCredits] = useState(false)
  const [run, setRunState] = useState<Run>(() => seedRun(startAt, t))
  const f = useMemo(() => loadCh6Flags(), [])
  const setRun = useCallback((p: Partial<Run> | ((r: Run) => Partial<Run>)) => setRunState((r) => ({ ...r, ...(typeof p === 'function' ? p(r) : p) })), [])
  const booted = useRef(false)
  // 尾聲自己控制配樂（安靜 → 晨光 → 片尾）
  useEffect(() => {
    if (stage !== 'EPILOGUE') audio.setMusic(STAGE_CUE[`ch6:${stage}`])
  }, [stage])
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
  const stageRef = useRef(stage)
  stageRef.current = stage
  const runRef = useRef(run)
  runRef.current = run
  // QA（?qa=1）：讓自動測試讀到這一章播過哪些句子（完整，不像通話紀錄只留最後 120 句）、現在在哪一幕、run 的內容
  const heardAll = useRef<string[]>([])
  const lastHeard = eng.transcript[eng.transcript.length - 1]
  useEffect(() => {
    if (eng.qa && lastHeard) heardAll.current.push(lastHeard.id)
  }, [eng.qa, lastHeard])
  useEffect(() => {
    if (!eng.qa) return
    ;(window as unknown as { __ch6: unknown }).__ch6 = { heard: () => [...heardAll.current], stage: () => stageRef.current, run: () => runRef.current }
  }, [eng.qa])
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const el = e.target as HTMLElement | null
      const typing = !!el && ((el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range' && (el as HTMLInputElement).type !== 'checkbox') || el.tagName === 'TEXTAREA' || el.isContentEditable)
      const g = engRef.current
      if (e.key === 'Escape') g.setLogOpen(false)
      else if ((e.key === ' ' || e.code === 'Space') && !typing && (el?.tagName !== 'BUTTON' || clickedByMouse(el)) && !e.repeat && (g.awaiting || g.speaking)) {
        e.preventDefault()
        if (clickedByMouse(el)) el?.blur()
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
      {stage === 'ACT_6E' && <Act6E {...props} next={() => { setReplayCredits(false); setStage('EPILOGUE') }} />}
      {stage === 'EPILOGUE' && (
        <Ch6Epilogue
          f={f}
          run={run}
          setRun={setRun}
          creditsOnly={replayCredits}
          onDone={() => {
            setReplayCredits(false)
            setStage('SUMMARY')
          }}
        />
      )}
      {stage === 'SUMMARY' && (
        <Ch6Summary
          f={f}
          run={run}
          onExitArchive={onExitArchive}
          onReplayEnding={() => {
            setReplayCredits(true)
            setStage('EPILOGUE')
          }}
        />
      )}
      <DialogueLog />
    </div>
  )
}
