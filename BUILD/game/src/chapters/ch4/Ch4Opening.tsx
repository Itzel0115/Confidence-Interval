// CH4 序幕（第二輪場一）：白鴿洗衣店樓上一格，不配台詞（001 到 004 停播）＋章節卡。
// 船、夜車、圖書室三格移到夫人的電話裡（簡報桌上滑出來的三張圖）。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine, useSequence } from '../../engine'
import { ComicCell, PaperTag } from '../../phases/Cards'
import { useRLab } from '../../rlab/RLab'
import { Ch2Plate } from '../ch2/Plates'
import { ch4Env, describeCh4 } from './data'

const DARK = '#0D141A'
const G = 8
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200
/** 序幕那一格停多久才換章節卡 */
const PANEL_HOLD = 3200

export function Ch4Opening() {
  const eng = useEngine()
  const lab = useRLab()
  const { go, gs } = eng
  const navy = gs.ch4.tie === 'NAVY'
  const [step, setStep] = useState(0)
  const [chapter, setChapter] = useState(false)
  useEffect(() => {
    if (!lab.hasVar('claim')) lab.resetEnv(ch4Env(), { describe: describeCh4 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useSequence(
    async (s) => {
      if (!chapter) {
        audio.setRain('indoor')
        await s.wait(450)
        setStep(1)
        await s.wait(PANEL_HOLD)
        setChapter(true)
        return
      }
      setStep(1)
      audio.sceneSwell()
      await s.wait(CHAPTER_IN + CHAPTER_HOLD + 300)
      go('CH4_HUB_BRIEF')
    },
    [chapter],
  )
  const advance = () => {
    if (chapter) go('CH4_HUB_BRIEF')
    else setChapter(true)
  }
  return (
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="ch4-prologue">
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        <ComicCell show={step >= 1} style={{ left: G, top: G, right: G, bottom: G }} clip="polygon(0 0, 100% 0, 98.5% 100%, 0 100%)" testid="ch4-prologue-1">
          <Ch2Plate id={navy ? 'il_sp2_05_tie_navy' : 'il_sp2_04_tie_crimson'} kenBurns={0.04} className="h-full w-full" />
          <PaperTag className="left-4 top-4">週六 20:30・白鴿洗衣店樓上</PaperTag>
        </ComicCell>
      </motion.div>
      <AnimatePresence>
        {chapter && (
          <motion.div className="absolute inset-0 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: CHAPTER_IN / 1000, delay: 0.3 }} data-testid="ch4-chapter-card">
            <div className="text-center">
              <div className="text-[13px] tracking-[0.6em] text-[#8FA1AB]">第四章</div>
              <div className="font-serif-tc mt-2 text-[46px] font-bold tracking-[0.3em] text-[#E4DFD4]">兩位阿爾托博士</div>
              <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">TWO DOCTORS</div>
              <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
              <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月21日 星期六 20:40 ・ 子午線號・七層圖書室</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        className="btn btn-ghost absolute right-4 top-3 z-20 !text-[12px] text-[#8FA1AB]"
        onClick={(e) => {
          e.stopPropagation()
          if (chapter) go('CH4_HUB_BRIEF')
          else setChapter(true)
        }}
        data-testid="ch4-skip-prologue"
      >
        {chapter ? '略過 ▸▸' : '跳過序幕 ▸▸'}
      </button>
    </div>
  )
}
