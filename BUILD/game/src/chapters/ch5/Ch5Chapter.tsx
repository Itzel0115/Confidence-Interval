/* CH5《捷徑》自包含根元件：掛載時載入 sp5_truth.json、ch5_script.json 與玩家第三章的逐手紀錄（沒有就用標明的示範牌局），
   以巢狀 EngineProvider（同一份 truth、合併並依本局數字填字後的本章劇本）讓 useEngine() 在本章子樹內說得出 CH5 台詞，不必改動任何共用檔；
   內部狀態機 OPENING → HUB_OPEN → WS_MAIN → HUB_EPILOGUE → SUMMARY。RLab 沿用外層 Provider（三拍節奏與 Space 確認照舊）。
   中途存檔：工作站每一幕開始寫 ci_ch5_checkpoint；再進本章時先問要不要接續。開發跳轉：?qa&stage=WS_MAIN&act=2|3|4（可加 demo=1|2|3）。 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { clickedByMouse } from '../../components/clickedButton'
import { audio } from '../../audio/AudioManager'
import { STAGE_CUE } from '../../audio/music/cues'
import { DialogueLog } from '../../components/Comms'
import { EngineProvider, useEngine } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { Ch5Office } from './Ch5Office'
import { Ch5Opening } from './Ch5Opening'
import { Ch5Summary } from './Ch5Summary'
import { Ch5Workstation } from './Ch5Workstation'
import type { Ch5Start } from './Ch5Workstation'
import { ACT_ZH, clearCheckpoint, loadCheckpoint, setPriorChunks } from './checkpoint'
import type { Ch5Checkpoint } from './checkpoint'
import { ch5Env, ch5Replay, ch5Script, describeCh5, loadSp5, qaParams } from './data'
import { loadCh5Inputs } from './flags'
import type { Ch5Flags } from './flags'
import { emptyRun } from './grade'
import type { Ch5Run } from './grade'
import { blueFacts, evidenceCards, tableOutcome } from './investigation'
import type { Ch5Replay, Claim } from './investigation'
import { sp5 } from './data'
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
  /* 每次進章都重讀一次：玩家可能剛重打過第三章，逐手紀錄換了 */
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    loadSp5().then((ok) => {
      if (!alive) return
      if (ok) setReady(true)
      else setFailed(true)
    })
    return () => {
      alive = false
    }
  }, [])
  const replay = useMemo(() => (ready ? ch5Replay() : null), [ready])
  const scriptFile = useMemo(() => (replay ? mergeCh5Script(ch5Script()) : null), [replay])

  if (!scriptFile || !replay)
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
      <Ch5Inner {...props} replay={replay} timeMode={outer.gs.timeMode} />
    </EngineProvider>
  )
}

/** 開發跳轉用的本局紀錄：前面幾幕當作照最穩的走法走完（藍廳照實回答、桌上放兩個不同來源的證據） */
function qaRun(act: number, replay: Ch5Replay, withEv4: boolean): Ch5Run {
  const r: Ch5Run = { ...emptyRun(), ev4: withEv4 }
  if (act >= 3) {
    r.intel = ['cam', 'log']
    r.classify = 'GUARD'
    r.carOutcome = 'STAY'
    r.hashMisses = 1
  }
  if (act >= 4) {
    const f = blueFacts(replay.data.blue)
    /* 最穩的說法：差距再大也只說還看不出來；貼近參考值才說看不出偏袒。沒有那晚的紀錄時這一題留白。 */
    const claim: Claim | null = replay.origin === 'demo-fallback' ? null : f.strength === 'strong' || f.strength === 'weak' ? 'unsure' : 'fair'
    r.blue = { exp: f.exp, wins: f.wins, sd: f.sd, strength: f.strength, claim, origin: replay.origin }
    const cards = evidenceCards(sp5(), f.strength, withEv4, replay.origin === 'demo-fallback')
    const out = tableOutcome(cards.find((c) => c.id === 'EV-2')!, cards.find((c) => c.id === 'EV-3')!)
    r.b09 = 'indep'
    r.table = { slots: ['EV-2', 'EV-3'], flipped: out.flipped.id, same: false, postTwo: out.postTwo, postOne: out.postOne }
  }
  return r
}

function Ch5Inner({ onExitArchive, onContinueCh6, startAt = 'OPENING', timeMode, replay }: Ch5ChapterProps & { timeMode: 'standard' | 'relaxed' | 'untimed'; replay: Ch5Replay }) {
  const eng = useEngine()
  const lab = useRLab()
  const inputs = useMemo(() => loadCh5Inputs(), [])
  const qa = useMemo(() => qaParams(), [])
  const qaAct = startAt === 'WS_MAIN' && qa.act ? (qa.act as 2 | 3 | 4) : null
  /* 中途存檔：只在正常從頭進章時詢問（開發跳轉不問） */
  const [saved, setSaved] = useState<Ch5Checkpoint | null>(() => (startAt === 'OPENING' ? loadCheckpoint(replay) : null))
  const [stage, setStage] = useState<Ch5Stage>(startAt)
  const [start, setStart] = useState<Ch5Start | undefined>(() => (qaAct ? { act: qaAct, run: qaRun(qaAct, replay, !inputs.reached20k), tell: qaAct >= 3 ? 'armed' : 'hidden' } : undefined))
  const [run, setRun] = useState<Ch5Run | null>(null)
  const booted = useRef(false)
  useEffect(() => audio.setMusic(STAGE_CUE[`ch5:${stage}`]), [stage])

  useEffect(() => {
    if (booted.current) return
    booted.current = true
    setPriorChunks([])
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
      else if ((e.key === ' ' || e.code === 'Space') && !typing && (el?.tagName !== 'BUTTON' || clickedByMouse(el)) && !e.repeat && (g.awaiting || g.speaking)) {
        e.preventDefault()
        if (clickedByMouse(el)) el?.blur()
        g.skipLine()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  if (saved)
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#0D141A]" data-testid="ch5-resume">
        <div className="w-[min(520px,92vw)] bg-[#111A22] px-7 py-6 shadow-[inset_0_0_0_1px_rgba(200,154,91,0.22)]">
          <div className="font-serif-tc text-[15px] font-bold tracking-[0.3em] text-[#E4DFD4]">第五章・捷徑</div>
          <div className="mt-3 font-serif-tc text-[13.5px] leading-relaxed text-[#C9D0D4]">
            上次停在「{ACT_ZH[saved.act]}」開始的地方（{new Date(saved.savedAt).toLocaleString('zh-TW', { hour12: false })}）。前面幾幕的決定與寫過的 R 都還在。
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              className="choice !w-auto px-5"
              onClick={() => {
                clearCheckpoint(replay)
                setSaved(null)
              }}
              data-testid="ch5-resume-restart"
            >
              從頭開始這一章
            </button>
            <button
              className="choice choice-accent !w-auto px-5"
              onClick={() => {
                setPriorChunks(saved.chunks)
                setStart({ act: saved.act, run: saved.run, tell: saved.tell })
                setStage('WS_MAIN')
                setSaved(null)
              }}
              data-testid="ch5-resume-continue"
            >
              接續上次進度 ▸
            </button>
          </div>
        </div>
      </div>
    )

  return (
    <div className="relative" data-testid="ch5-root" data-stage={stage} data-blue-origin={replay.origin}>
      {stage === 'OPENING' && <Ch5Opening noLog={replay.origin === 'demo-fallback'} onDone={() => setStage('HUB_OPEN')} />}
      {stage === 'HUB_OPEN' && <Ch5Office mode="open" rows={inputs.capturedRows} tier={inputs.capture} onDone={() => setStage('WS_MAIN')} />}
      {stage === 'WS_MAIN' && (
        <Ch5Workstation
          inputs={inputs}
          replay={replay}
          start={start}
          onExitArchive={onExitArchive}
          onDone={(r) => {
            setRun(r)
            clearCheckpoint(replay)
            setStage('HUB_EPILOGUE')
          }}
        />
      )}
      {stage === 'HUB_EPILOGUE' && <Ch5Office mode="epilogue" rows={inputs.capturedRows} tier={inputs.capture} onDone={() => setStage('SUMMARY')} />}
      {stage === 'SUMMARY' && <Ch5Summary run={run ?? qaRun(4, replay, !inputs.reached20k)} inputs={inputs} replay={replay} onExitArchive={onExitArchive} onContinueCh6={onContinueCh6} />}
      <DialogueLog />
    </div>
  )
}
