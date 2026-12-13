// CH4 序幕：4 格非對稱動態漫畫（洗衣店鏡前領帶 → 九號碼頭雨夜子午線號 → 暴雨夜車過倫德鐵橋 → 投影光柱裡的薩賓娜）＋章節卡。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { useEngine, useSequence } from '../../engine'
import { ComicCell, PaperTag } from '../../phases/Cards'
import { useRLab } from '../../rlab/RLab'
import { Ch2Plate } from '../ch2/Plates'
import { ch4Env, describeCh4 } from './data'
import { Ch4Plate } from './Plates'

const DARK = '#0D141A'
const G = 8
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200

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
        await s.wait(420)
        await s.say('CH4_001')
        setStep(2)
        audio.setRain('platform')
        await s.wait(380)
        await s.say('CH4_002')
        setStep(3)
        await s.wait(300)
        audio.trainWhistle()
        await s.say('CH4_003')
        setStep(4)
        audio.setRain('indoor')
        await s.wait(380)
        await s.say('CH4_004')
        await s.wait(260)
        setChapter(true)
        return
      }
      setStep(4)
      await s.wait(CHAPTER_IN + CHAPTER_HOLD + 300)
      go('CH4_HUB_BRIEF')
    },
    [chapter],
  )
  const advance = () => {
    if (chapter) go('CH4_HUB_BRIEF')
    else if (eng.speaking || eng.awaiting) eng.skipLine()
  }
  return (
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="ch4-prologue">
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        <ComicCell show={step >= 1} style={{ left: G, top: G, bottom: G, width: `calc(28% - ${G}px)` }} clip="polygon(0 0, 100% 0, 86% 100%, 0 100%)" testid="ch4-prologue-1">
          <Ch2Plate id={navy ? 'il_sp2_05_tie_navy' : 'il_sp2_04_tie_crimson'} kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="left-3 top-3">20:30・白鴿洗衣店樓上</PaperTag>
        </ComicCell>
        <ComicCell
          show={step >= 2}
          style={{ left: `calc(28% - 3% + ${G}px)`, top: G, width: `calc(40% - ${G}px)`, height: `calc(50% - ${G * 1.5}px)` }}
          clip="polygon(5% 0, 100% 0, 96% 100%, 0 100%)"
          testid="ch4-prologue-2"
        >
          <Ch2Plate id="il_sp2_01_meridian_ship" rain="heavy" kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="bottom-3 left-[8%]">九號碼頭・子午線號</PaperTag>
        </ComicCell>
        <ComicCell
          show={step >= 3}
          style={{ left: `calc(68% - 4% + ${G}px)`, top: G, right: G, height: `calc(50% - ${G * 1.5}px)` }}
          clip="polygon(6% 0, 100% 0, 100% 100%, 0 100%)"
          testid="ch4-prologue-3"
        >
          <Ch4Plate id="il_sp4_02_night_train" rain="heavy" kenBurns={0.07} className="h-full w-full" />
          <PaperTag className="bottom-3 right-3">N37・倫德鐵橋</PaperTag>
        </ComicCell>
        <ComicCell
          show={step >= 4}
          style={{ left: `calc(28% - 4% + ${G}px)`, top: `calc(50% + ${G / 2}px)`, right: G, bottom: G }}
          clip="polygon(3% 0, 100% 0, 100% 100%, 0 100%)"
          testid="ch4-prologue-4"
        >
          <Ch4Plate id="il_sp4_01_library" kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="left-[6%] top-3">七層圖書室・紅隼技術說明會</PaperTag>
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
      {!chapter && (
        <div className="absolute bottom-8 left-1/2 z-10 w-[min(720px,88vw)] -translate-x-1/2">
          <Subtitles variant="overlay" />
        </div>
      )}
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
