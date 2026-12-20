/* CH5 序幕（第二輪，場一）：一格白鴿洗衣店樓上的夜，不說話，停一下就接章節卡；點一下可以跳過。
   第一輪的四格與 001 到 004 四句已退場（branch: retired_round2），noLog 時的 X01_DEMO 移到場五芬克的桌上。 */
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useSequence } from '../../engine'
import { ComicCell, PaperTag } from '../../phases/Cards'
import { Ch5Plate } from './Plates'

const DARK = '#0D141A'
const G = 8
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200
const CELL_HOLD = 3600

export function Ch5Opening({ onDone, noLog = false }: { onDone: () => void; noLog?: boolean }) {
  const [step, setStep] = useState(0)
  const [chapter, setChapter] = useState(false)
  useSequence(
    async (s) => {
      if (!chapter) {
        audio.setRain('street')
        await s.wait(450)
        setStep(1)
        await s.wait(CELL_HOLD)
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
    else setChapter(true)
  }
  return (
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="ch5-prologue" data-no-log={noLog ? 1 : 0}>
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        <ComicCell show={step >= 1} style={{ left: G, top: G, right: G, bottom: G }} clip="polygon(0 0, 100% 0, 100% 100%, 0 100%)" testid="ch5-prologue-1">
          <Ch5Plate id="il_sp5_01_laundry_quiet" rain="normal" kenBurns={0.05} className="h-full w-full" position="50% 50%" />
          <PaperTag className="left-5 top-5">週日凌晨 01:30・白鴿洗衣店樓上</PaperTag>
        </ComicCell>
      </motion.div>
      <AnimatePresence>
        {chapter && (
          <motion.div className="absolute inset-0 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: CHAPTER_IN / 1000, delay: 0.3 }} data-testid="ch5-chapter-card">
            <div className="text-center">
              <div className="text-[13px] tracking-[0.6em] text-[#8FA1AB]">第五章</div>
              <div className="font-serif-tc mt-2 text-[46px] font-bold tracking-[0.3em] text-[#E4DFD4]">捷徑</div>
              <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">SHORTCUT</div>
              <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
              <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月22日 星期日 01:30 ・ 第四處 2304 室</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        className="btn btn-ghost absolute right-4 top-3 z-20 !text-[12px] text-[#8FA1AB]"
        onClick={(e) => {
          e.stopPropagation()
          if (chapter) onDone()
          else setChapter(true)
        }}
        data-testid="ch5-skip-prologue"
      >
        {chapter ? '略過 ▸▸' : '跳過序幕 ▸▸'}
      </button>
    </div>
  )
}
