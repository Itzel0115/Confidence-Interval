/* CH5 序幕：4 格非對稱動態漫畫（白鴿洗衣店深夜 → 2304 室半燈夜班 → 藍廳壓牌拇指 → 對街怠速轎車）＋章節卡。 */
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { ASSET, MediaImage } from '../../components/Media'
import { useEngine, useSequence } from '../../engine'
import { ComicCell, PaperTag } from '../../phases/Cards'
import { Ch5Plate } from './Plates'

const DARK = '#0D141A'
const G = 8
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200

export function Ch5Opening({ onDone }: { onDone: () => void }) {
  const eng = useEngine()
  const [step, setStep] = useState(0)
  const [chapter, setChapter] = useState(false)
  useSequence(
    async (s) => {
      if (!chapter) {
        audio.setRain('street')
        await s.wait(450)
        setStep(1)
        await s.wait(420)
        await s.say('CH5_001')
        setStep(2)
        audio.setRain('indoor')
        await s.wait(380)
        await s.say('CH5_002')
        setStep(3)
        await s.wait(300)
        await s.say('CH5_003')
        setStep(4)
        audio.setRain('street')
        await s.wait(380)
        await s.say('CH5_004')
        await s.wait(260)
        setChapter(true)
        return
      }
      setStep(4)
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
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="ch5-prologue">
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        <ComicCell show={step >= 1} style={{ left: G, top: G, bottom: G, width: `calc(30% - ${G}px)` }} clip="polygon(0 0, 100% 0, 86% 100%, 0 100%)" testid="ch5-prologue-1">
          <Ch5Plate id="il_sp5_01_laundry_quiet" rain="normal" kenBurns={0.05} className="h-full w-full" position="40% 50%" />
          <PaperTag className="left-3 top-3">01:30・白鴿洗衣店</PaperTag>
        </ComicCell>
        <ComicCell
          show={step >= 2}
          style={{ left: `calc(30% - 3% + ${G}px)`, top: G, width: `calc(38% - ${G}px)`, height: `calc(50% - ${G * 1.5}px)` }}
          clip="polygon(5% 0, 100% 0, 96% 100%, 0 100%)"
          testid="ch5-prologue-2"
        >
          <div className="relative h-full w-full">
            <MediaImage path={ASSET.officeRoom} alt="2304 室" className="absolute inset-0 h-full w-full object-cover" fallback={<div className="absolute inset-0 bg-[#16202A]" />} />
            <div className="absolute inset-0" style={{ background: 'radial-gradient(60% 70% at 45% 55%, rgba(215,149,99,0.18), rgba(8,12,16,0.78) 75%)' }} />
          </div>
          <PaperTag className="bottom-3 left-[8%]">2304 室・半燈夜班</PaperTag>
        </ComicCell>
        <ComicCell
          show={step >= 3}
          style={{ left: `calc(68% - 4% + ${G}px)`, top: G, right: G, height: `calc(50% - ${G * 1.5}px)` }}
          clip="polygon(6% 0, 100% 0, 100% 100%, 0 100%)"
          testid="ch5-prologue-3"
        >
          <Ch5Plate id="il_sp5_02_blue_thumb" kenBurns={0.07} className="h-full w-full" />
          <PaperTag className="bottom-3 right-3">藍廳・牌頂</PaperTag>
        </ComicCell>
        <ComicCell
          show={step >= 4}
          style={{ left: `calc(30% - 4% + ${G}px)`, top: `calc(50% + ${G / 2}px)`, right: G, bottom: G }}
          clip="polygon(3% 0, 100% 0, 100% 100%, 0 100%)"
          testid="ch5-prologue-4"
        >
          <Ch5Plate id="il_sp5_03_car_outside" rain="light" kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="left-[6%] top-3">對街・距晚宴十九小時</PaperTag>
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
        data-testid="ch5-skip-prologue"
      >
        {chapter ? '略過 ▸▸' : '跳過序幕 ▸▸'}
      </button>
    </div>
  )
}
