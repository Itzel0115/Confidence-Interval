import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { audio } from './audio/AudioManager'
import { setMediaManifest } from './components/Media'
import { FullscreenComicStage } from './components/Comic'
import { TheoNote } from './components/TheoNote'
import { EngineProvider, WORKSTATION_PHASES, useEngine } from './engine'
import type { ScriptFile, Truth } from './data/types'
import { ChapterCard, ColdOpen, StartScreen, TitleCard } from './phases/Cards'
import { Office25D } from './phases/Office25D'
import { SummaryCard } from './phases/SummaryCard'
import { Workstation } from './phases/Workstation'
import { RLabProvider } from './rlab/RLab'
import { DialogueLog } from './components/Comms'

type Loaded = { truth: Truth; script: ScriptFile }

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
    ])
      .then(([truth, script, media]) => {
        setMediaManifest(media.files)
        audio.setManifest(media.files)
        setData({ truth, script })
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
        <DialogueLog />
        <GlobalKeys />
      </RLabProvider>
    </EngineProvider>
  )
}

function Router() {
  const { gs } = useEngine()
  const p = gs.phase
  const key = WORKSTATION_PHASES.includes(p) ? 'workstation' : p === 'HUB_ARRIVE' || p === 'HUB_EPILOGUE' ? p : p
  let view
  if (p === 'START') view = <StartScreen />
  else if (p === 'COLD_OPEN') view = <ColdOpen />
  else if (p === 'CHAPTER_CARD') view = <ChapterCard />
  else if (p === 'HUB_ARRIVE') view = <Office25D mode="arrive" />
  else if (p === 'HUB_EPILOGUE') view = <Office25D mode="epilogue" />
  else if (p === 'TITLE_CARD') view = <TitleCard />
  else if (p === 'SUMMARY_CARD') view = <SummaryCard />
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
  const { setNoteOpen, setLogOpen, skipLine, awaiting, speaking, comic, dismissComic, gs } = useEngine()
  // 離開工作站（例如咖啡館終幕 → 標題卡）時，全螢幕動態漫畫直接淡出
  useEffect(() => {
    if (!WORKSTATION_PHASES.includes(gs.phase)) dismissComic(true)
  }, [gs.phase, dismissComic])
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      if (e.key === 'Tab' && !typing) {
        e.preventDefault()
        setNoteOpen((v) => !v)
      } else if (e.key === 'Escape') {
        if (comic) dismissComic()
        setNoteOpen(false)
        setLogOpen(false)
      } else if ((e.key === ' ' || e.code === 'Space') && !typing && el?.tagName !== 'BUTTON' && !e.repeat) {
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
  }, [setNoteOpen, setLogOpen, skipLine, awaiting, speaking, comic, dismissComic])
  return null
}
