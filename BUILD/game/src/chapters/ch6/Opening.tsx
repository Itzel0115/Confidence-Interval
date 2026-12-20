// CH6 序幕：登船口一格（il_sp6_01），奧斯卡上船時認出克羅爾；接章節卡。
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { useEngine, useSequence } from '../../engine'
import { ComicCell, PaperTag } from '../../phases/Cards'
import { Ch6Plate } from './Plates'

const DARK = '#0D141A'
const G = 8
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200

export function Ch6Opening({ onDone }: { onDone: () => void }) {
  const eng = useEngine()
  const [step, setStep] = useState(0)
  const [chapter, setChapter] = useState(false)
  useSequence(
    async (s) => {
      if (!chapter) {
        audio.setRain('platform')
        await s.wait(450)
        setStep(1)
        await s.wait(420)
        // 登船口一格：001、002，接著奧斯卡在登船口認出克羅爾（001B～001F）
        await s.say('CH6_001')
        await s.say('CH6_002')
        await s.say('CH6_001B')
        await s.say('CH6_001C')
        await s.say('CH6_001D')
        await s.say('CH6_001E')
        await s.say('CH6_001F')
        await s.wait(260)
        setChapter(true)
        return
      }
      setStep(1)
      audio.sceneSwell()
      await s.wait(CHAPTER_IN + CHAPTER_HOLD + 300)
      onDone()
    },
    [chapter],
  )
  const advance = () => {
    if (chapter) onDone()
    else if (eng.speaking || eng.awaiting) eng.skipLine()
  }
  return (
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="ch6-prologue">
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        <ComicCell show={step >= 1} style={{ left: G, top: G, right: G, bottom: G }} clip="polygon(0 0, 100% 0, 100% 100%, 0 100%)" testid="ch6-prologue-1">
          <Ch6Plate id="il_sp6_01_pier_boarding" rain="heavy" kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="left-3 top-3">17:30・九號碼頭・登船口</PaperTag>
        </ComicCell>
      </motion.div>
      <AnimatePresence>
        {chapter && (
          <motion.div className="absolute inset-0 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: CHAPTER_IN / 1000, delay: 0.3 }} data-testid="ch6-chapter-card">
            <div className="text-center">
              <div className="text-[13px] tracking-[0.6em] text-[#8FA1AB]">第六章</div>
              <div className="font-serif-tc mt-2 text-[46px] font-bold tracking-[0.3em] text-[#E4DFD4]">子午線</div>
              <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">THE MERIDIAN</div>
              <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
              <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月22日 星期日 17:30 九號碼頭・子午線號</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!chapter && (
        <div className="absolute bottom-8 left-1/2 z-10 w-[min(720px,88vw)] -translate-x-1/2">
          <Subtitles variant="overlay" />
        </div>
      )}
      <button
        className="btn btn-ghost absolute right-4 top-3 z-20 !text-[12px] text-[#8FA1AB]"
        onClick={(e) => {
          e.stopPropagation()
          if (chapter) onDone()
          else setChapter(true)
        }}
        data-testid="ch6-skip-prologue"
      >
        {chapter ? '略過 ▸▸' : '跳過序幕 ▸▸'}
      </button>
    </div>
  )
}
