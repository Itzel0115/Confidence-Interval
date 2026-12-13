/* CH5《捷徑》自包含根元件：掛載時載入 sp5_truth.json 與 ch5_script.json，
   以巢狀 EngineProvider（同一份 truth、合併後的本章劇本）讓 useEngine() 在本章子樹內說得出 CH5 台詞，不必改動任何共用檔；
   內部狀態機 OPENING → HUB_OPEN → WS_MAIN → HUB_EPILOGUE → SUMMARY。RLab 沿用外層 Provider（三拍節奏與 Space 確認照舊）。 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { DialogueLog } from '../../components/Comms'
import { EngineProvider, useEngine } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { Ch5Office } from './Ch5Office'
import { Ch5Opening } from './Ch5Opening'
import { Ch5Summary } from './Ch5Summary'
import { Ch5Workstation } from './Ch5Workstation'
import { ch5Env, ch5Script, describeCh5, hasSp5, loadSp5 } from './data'
import { loadCh5Inputs } from './flags'
import type { Ch5Flags } from './flags'
import type { Ch5Run } from './grade'
import { mergeCh5Script } from './lines'

export type Ch5Stage = 'OPENING' | 'HUB_OPEN' | 'WS_MAIN' | 'HUB_EPILOGUE' | 'SUMMARY'
export interface Ch5ChapterProps {
  /** 返回首頁檔案室 */
  onExitArchive: () => void
  /** 結算卡「繼續下一章：陸・子午線」 */
  onContinueCh6?: (flags: Ch5Flags) => void
  /** QA：直接從某一段開始（預設 OPENING） */
  startAt?: Ch5Stage
}

export function Ch5Chapter(props: Ch5ChapterProps) {
  const outer = useEngine()
  const [ready, setReady] = useState(hasSp5())
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (ready) return
    let alive = true
    loadSp5().then((ok) => {
      if (!alive) return
      if (ok) setReady(true)
      else setFailed(true)
    })
    return () => {
      alive = false
    }
  }, [ready])
  const scriptFile = useMemo(() => (ready ? mergeCh5Script(ch5Script()) : null), [ready])

  if (!scriptFile)
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#0D141A]" data-testid="ch5-loading">
        <div className="text-center font-serif-tc text-[14px] tracking-[0.3em] text-[#8FA1AB]">
          {failed ? (
            <>
              <div>第五章資料載入失敗</div>
              <button className="btn mt-4" onClick={props.onExitArchive}>
                返回檔案室
              </button>
            </>
          ) : (
            '第五章・捷徑'
          )}
        </div>
      </div>
    )
  return (
    <EngineProvider truth={outer.truth} scriptFile={scriptFile}>
      <Ch5Inner {...props} timeMode={outer.gs.timeMode} />
    </EngineProvider>
  )
}

function Ch5Inner({ onExitArchive, onContinueCh6, startAt = 'OPENING', timeMode }: Ch5ChapterProps & { timeMode: 'standard' | 'relaxed' | 'untimed' }) {
  const eng = useEngine()
  const lab = useRLab()
  const [stage, setStage] = useState<Ch5Stage>(startAt)
  const [run, setRun] = useState<Ch5Run | null>(null)
  const inputs = useMemo(() => loadCh5Inputs(), [])
  const booted = useRef(false)

  useEffect(() => {
    if (booted.current) return
    booted.current = true
    eng.patch({ timeMode })
    lab.resetEnv(ch5Env(), { describe: describeCh5 })
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [])

  /* 本章對話的 Space 推進與 Esc 關閉對話紀錄（外層 GlobalKeys 先處理 R 三拍確認，已處理者略過） */
  const engRef = useRef(eng)
  engRef.current = eng
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const el = e.target as HTMLElement | null
      const typing = !!el && ((el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range') || el.tagName === 'TEXTAREA' || el.isContentEditable)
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

  return (
    <div className="relative" data-testid="ch5-root" data-stage={stage}>
      {stage === 'OPENING' && <Ch5Opening onDone={() => setStage('HUB_OPEN')} />}
      {stage === 'HUB_OPEN' && <Ch5Office mode="open" partial={inputs.capture === 'PARTIAL'} onDone={() => setStage('WS_MAIN')} />}
      {stage === 'WS_MAIN' && (
        <Ch5Workstation
          inputs={inputs}
          onDone={(r) => {
            setRun(r)
            setStage('HUB_EPILOGUE')
          }}
        />
      )}
      {stage === 'HUB_EPILOGUE' && <Ch5Office mode="epilogue" partial={inputs.capture === 'PARTIAL'} onDone={() => setStage('SUMMARY')} />}
      {stage === 'SUMMARY' && <Ch5Summary run={run ?? fallbackRun()} inputs={inputs} onExitArchive={onExitArchive} onContinueCh6={onContinueCh6} />}
      <DialogueLog />
    </div>
  )
}

/* QA 直跳結算時的參考局 */
function fallbackRun(): Ch5Run {
  return {
    circularEarly: false,
    circularAt: 'B09',
    intel: ['cam', 'log'],
    classify: 'GUARD',
    carOutcome: 'STAY',
    micro1Timeout: false,
    micro2: 'PICK',
    b05: 'good',
    b09: 'worst',
    hashMisses: 1,
    hashAuto: false,
    rFails: {},
    note: '水。每一次。',
    b14: 'C',
    ev4: false,
  }
}
