import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { clickedByMouse } from './components/clickedButton'
import { audio } from './audio/AudioManager'
import { PHASE_CUE } from './audio/music/cues'
import { setMediaManifest } from './components/Media'
import { FullscreenComicStage } from './components/Comic'
import { AdaNotebook } from './components/AdaNotebook'
import { TheoNote } from './components/TheoNote'
import { CH2_WS_PHASES, CH3_WS_PHASES, CH4_WS_PHASES, EngineProvider, WORKSTATION_PHASES, useEngine } from './engine'
import { Ch2Office, Ch2Opening, Ch2Summary, Ch2Workstation, registerCh2Comics, setSp2Truth } from './chapters/ch2'
import type { Sp2Truth } from './chapters/ch2'
import { Ch3Office, Ch3Opening, Ch3Summary, Ch3Workstation, registerCh3Comics, setSp3Truth } from './chapters/ch3'
import type { Sp3Truth } from './chapters/ch3'
import { Ch4Epilogue, Ch4Office, Ch4Opening, Ch4Summary, Ch4Workstation, registerCh4Comics, setSp4Truth } from './chapters/ch4'
import type { Sp4Truth } from './chapters/ch4'
import { Ch5Chapter } from './chapters/ch5'
import type { Ch5Stage } from './chapters/ch5'
import { Ch6Chapter } from './chapters/ch6'
import type { Ch6Stage } from './chapters/ch6'
import { registerChapterEntry } from './chapters/entries'
import type { ScriptFile, Truth } from './data/types'
import { ColdOpen, StartScreen, TitleCard } from './phases/Cards'
import { Office25D } from './phases/Office25D'
import { SummaryCard } from './phases/SummaryCard'
import { Workstation } from './phases/Workstation'
import { RLabProvider, useRLab } from './rlab/RLab'
import { DialogueLog } from './components/Comms'

type Loaded = { truth: Truth; script: ScriptFile }

registerCh2Comics()
registerCh3Comics()
registerCh4Comics()
registerChapterEntry(5, {
  useStart: () => {
    const { reset, go } = useEngine()
    return async () => {
      await audio.unlock()
      reset()
      go('CH5')
      return true
    }
  },
  ready: () => true,
})
registerChapterEntry(6, {
  useStart: () => {
    const { reset, go } = useEngine()
    return async () => {
      await audio.unlock()
      reset()
      go('CH6')
      return true
    }
  },
  ready: () => true,
})
const COMIC_PHASES = [...WORKSTATION_PHASES, ...CH2_WS_PHASES, ...CH3_WS_PHASES, 'CH3_HUB_EPILOGUE', ...CH4_WS_PHASES, 'CH4_HUB_EPILOGUE']

async function loadJson<T>(path: string): Promise<T> {
  const r = await fetch(path, { cache: 'no-cache' })
  if (!r.ok) throw new Error(`${path} → HTTP ${r.status}`)
  return (await r.json()) as T
}

export default function App() {
  const [data, setData] = useState<Loaded | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    Promise.all([
      loadJson<Truth>('./data/sp1_truth.json'),
      loadJson<ScriptFile>('./data/ch1_script.json'),
      loadJson<{ files: string[] }>('./media_manifest.json').catch(() => ({ files: [] as string[] })),
      // CH2：缺檔時不影響 CH1（檔案室與結算卡的入口自動停用）
      loadJson<ScriptFile>('./data/ch2_script.json').catch(() => null),
      loadJson<Sp2Truth>('./data/sp2_truth.json').catch(() => null),
      // CH3：同上，缺檔時入口停用
      loadJson<ScriptFile>('./data/ch3_script.json').catch(() => null),
      loadJson<Sp3Truth>('./data/sp3_truth.json').catch(() => null),
      // CH4：同上，缺檔時入口停用
      loadJson<ScriptFile>('./data/ch4_script.json').catch(() => null),
      loadJson<Sp4Truth>('./data/sp4_truth.json').catch(() => null),
    ])
      .then(([truth, script, media, ch2Script, sp2, ch3Script, sp3, ch4Script, sp4t]) => {
        setMediaManifest(media.files)
        audio.setManifest(media.files)
        setSp2Truth(ch2Script && sp2 ? sp2 : null)
        setSp3Truth(ch3Script && sp3 ? sp3 : null)
        setSp4Truth(ch4Script && sp4t ? sp4t : null)
        const merged = { ...script, lines: [...script.lines, ...(ch2Script?.lines ?? []), ...(ch3Script?.lines ?? []), ...(ch4Script?.lines ?? [])] }
        setData({ truth, script: merged })
      })
      .catch((e: Error) => setErr(e.message))
  }, [])
  if (err)
    return (
      <div className="flex h-screen items-center justify-center p-8 text-center text-[#E4DFD4]">
        無法載入資料：{err}
        <br />
        請先執行 BUILD/stats_py/generate_truth.py 產生 public/data/sp1_truth.json。
      </div>
    )
  if (!data) return <div className="flex h-screen items-center justify-center text-[#8FA1AB]">載入中…</div>
  return (
    <EngineProvider truth={data.truth} scriptFile={data.script}>
      <RLabProvider>
        <Router />
        <FullscreenComicStage />
        <TheoNote />
        <AdaNotebook />
        <DialogueLog />
        <GlobalKeys />
      </RLabProvider>
    </EngineProvider>
  )
}

function Router() {
  const { gs, reset, go, qa } = useEngine()
  const p = gs.phase
  useEffect(() => {
    const cue = PHASE_CUE[p]
    if (cue !== undefined) audio.setMusic(cue)
  }, [p])
  // 瀏覽器要等玩家第一次點擊或按鍵才准出聲：首頁的主題曲從那一刻開始
  useEffect(() => {
    const f = () => void audio.unlock()
    const o = { once: true, capture: true }
    window.addEventListener('pointerdown', f, o)
    window.addEventListener('keydown', f, o)
    return () => {
      window.removeEventListener('pointerdown', f, o)
      window.removeEventListener('keydown', f, o)
    }
  }, [])
  const qaStage = qa ? new URLSearchParams(window.location.search).get('stage') : null
  const key = WORKSTATION_PHASES.includes(p) ? 'workstation' : p === 'HUB_ARRIVE' || p === 'HUB_EPILOGUE' ? p : p
  let view
  if (p === 'START') view = <StartScreen />
  else if (p === 'COLD_OPEN') view = <ColdOpen />
  else if (p === 'HUB_ARRIVE') view = <Office25D mode="arrive" />
  else if (p === 'HUB_EPILOGUE') view = <Office25D mode="epilogue" />
  else if (p === 'TITLE_CARD') view = <TitleCard />
  else if (p === 'SUMMARY_CARD') view = <SummaryCard />
  else if (p === 'CH2_OPENING') view = <Ch2Opening />
  else if (p === 'CH2_HUB_BRIEF') view = <Ch2Office mode="brief" />
  else if (p === 'CH2_WS_KESTREL') view = <Ch2Workstation act="kestrel" />
  else if (p === 'CH2_HUB_NOTEBOOK') view = <Ch2Office mode="notebook" />
  else if (p === 'CH2_WS_CALIB') view = <Ch2Workstation act="calib" />
  else if (p === 'CH2_SUMMARY') view = <Ch2Summary />
  else if (p === 'CH3_OPENING') view = <Ch3Opening />
  else if (p === 'CH3_WS_MAIN') view = <Ch3Workstation act="main" />
  else if (p === 'CH3_CORRIDOR') view = <Ch3Workstation act="corridor" />
  else if (p === 'CH3_WS_BLUE') view = <Ch3Workstation act="blue" />
  else if (p === 'CH3_HUB_EPILOGUE') view = <Ch3Office />
  else if (p === 'CH3_SUMMARY') view = <Ch3Summary />
  else if (p === 'CH4_OPENING') view = <Ch4Opening />
  else if (p === 'CH4_HUB_BRIEF') view = <Ch4Office mode="brief" />
  else if (p === 'CH4_WS_BRIEFING') view = <Ch4Workstation act="briefing" />
  else if (p === 'CH4_WS_SHIP') view = <Ch4Workstation act="ship" />
  else if (p === 'CH4_WS_HARBOR') view = <Ch4Workstation act="harbor" />
  else if (p === 'CH4_HUB_EPILOGUE') view = <Ch4Epilogue />
  else if (p === 'CH4_SUMMARY') view = <Ch4Summary />
  else if (p === 'CH5')
    view = (
      <Ch5Chapter
        startAt={(qaStage as Ch5Stage | null) ?? undefined}
        onExitArchive={() => {
          reset()
          go('START')
        }}
        onContinueCh6={() => {
          reset()
          go('CH6')
        }}
      />
    )
  else if (p === 'CH6')
    view = (
      <Ch6Chapter
        startAt={(qaStage as Ch6Stage | null) ?? undefined}
        onExitArchive={() => {
          reset()
          go('START')
        }}
      />
    )
  else view = <Workstation />
  return (
    <AnimatePresence mode="wait">
      <motion.div key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
        {view}
      </motion.div>
    </AnimatePresence>
  )
}

function GlobalKeys() {
  const { activeChapter, setNoteOpen, setNotebookOpen, setLogOpen, skipLine, awaiting, speaking, comic, dismissComic, gs } = useEngine()
  const { solvedPending, confirmSolved } = useRLab()
  // 離開工作站（例如咖啡館終幕 → 標題卡）時，全螢幕動態漫畫直接淡出
  useEffect(() => {
    if (!COMIC_PHASES.includes(gs.phase)) dismissComic(true)
  }, [gs.phase, dismissComic])
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const mouseOnly = clickedByMouse(el) && (awaiting || speaking || !!comic?.waiting)
      // 滑桿（range）不是打字欄位：拉完後 Space 仍要能推進字幕
      const typing = !!el && ((el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range') || el.tagName === 'TEXTAREA' || el.isContentEditable)
      // R 三拍節奏：答對後停住看結果，Space 優先交給「繼續 ▸」（出圖、進下一段）
      if ((e.key === ' ' || e.code === 'Space') && solvedPending && !typing) {
        e.preventDefault()
        if (!e.repeat) confirmSolved()
        return
      }
      if (e.key === 'Tab' && !typing && (activeChapter === 1 || activeChapter === 2)) {
        e.preventDefault()
        audio.paperFlip()
        setNoteOpen((v) => !v)
      } else if ((e.key === 'n' || e.key === 'N') && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && activeChapter >= 1 && !e.repeat) {
        e.preventDefault()
        audio.folderOpen()
        setNotebookOpen((v) => !v)
      } else if (e.key === 'Escape') {
        if (comic) dismissComic()
        setNoteOpen(false)
        setNotebookOpen(false)
        setLogOpen(false)
      } else if ((e.key === ' ' || e.code === 'Space') && !typing && (el?.tagName !== 'BUTTON' || mouseOnly) && !e.repeat) {
        if (el?.tagName === 'INPUT' || mouseOnly) el?.blur()
        // 手動推進對話：Space 繼續；動態漫畫演完後 Space 返回工作站
        if (awaiting || speaking) {
          e.preventDefault()
          skipLine()
        } else if (comic?.waiting) {
          e.preventDefault()
          dismissComic()
        }
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [activeChapter, setNoteOpen, setNotebookOpen, setLogOpen, skipLine, awaiting, speaking, comic, dismissComic, solvedPending, confirmSolved])
  return null
}
