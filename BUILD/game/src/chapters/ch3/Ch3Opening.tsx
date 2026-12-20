// CH3 序幕：4 格非對稱動態漫畫（領帶定格 → 雨停的子午線號 → 大賭廳綠絨 → 藍色筆記本的索引卡）＋章節卡「潮線」。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { useEngine, useSequence } from '../../engine'
import { ComicCell, PaperTag } from '../../phases/Cards'
import { useRLab } from '../../rlab/RLab'
import { Ch2Plate } from '../ch2/Plates'
import { CH3_ENV_MARK, ch3Env, describeCh3 } from './data'
import { Ch3Plate } from './Plates'
import { CARD_LINES } from './TheoCard'

const DARK = '#0D141A'
const G = 8
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200
/** 第 1 格不配台詞（CH3_001 停播），只停這麼久再換格；點一下可以略過 */
const PANEL1_HOLD = 2400

export function Ch3Opening() {
  const eng = useEngine()
  const lab = useRLab()
  const { go, gs } = eng
  const navy = gs.ch3.tie === 'NAVY'
  const [step, setStep] = useState(0)
  const [chapter, setChapter] = useState(false)
  /** 第 1 格靜默停留時，點一下直接換下一格 */
  const holdSkip = useRef<(() => void) | null>(null)
  // QA 直跳或舊環境殘留：確保 R 直譯器是 CH3 的乾淨環境
  useEffect(() => {
    if (!lab.hasVar(CH3_ENV_MARK)) lab.resetEnv(ch3Env(), { describe: describeCh3 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useSequence(
    async (s) => {
      if (!chapter) {
        audio.setRain('platform')
        await s.wait(450)
        setStep(1)
        await s.until(
          new Promise<void>((res) => {
            const t = window.setTimeout(res, PANEL1_HOLD)
            holdSkip.current = () => {
              window.clearTimeout(t)
              res()
            }
          }),
        )
        holdSkip.current = null
        setStep(2)
        audio.setRain('off')
        await s.wait(380)
        await s.say('CH3_002')
        setStep(3)
        await s.wait(380)
        audio.chipClink()
        await s.say('CH3_003')
        setStep(4)
        await s.wait(380)
        await s.say('CH3_004')
        await s.wait(260)
        setChapter(true)
        return
      }
      setStep(4)
      audio.sceneSwell()
      await s.wait(CHAPTER_IN + CHAPTER_HOLD + 300)
      go('CH3_WS_MAIN')
    },
    [chapter],
  )
  const advance = () => {
    if (chapter) go('CH3_WS_MAIN')
    else if (holdSkip.current) holdSkip.current()
    else if (eng.speaking || eng.awaiting) eng.skipLine()
  }
  return (
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="ch3-prologue">
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        {/* 格 1：左側直幅，白鴿洗衣店樓上的領帶定格（不配台詞） */}
        <ComicCell show={step >= 1} style={{ left: G, top: G, bottom: G, width: `calc(30% - ${G}px)` }} clip="polygon(0 0, 100% 0, 88% 100%, 0 100%)" testid="ch3-prologue-1">
          <Ch2Plate id={navy ? 'il_sp2_05_tie_navy' : 'il_sp2_04_tie_crimson'} kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="left-3 top-3">20:45・白鴿洗衣店樓上</PaperTag>
        </ComicCell>
        {/* 格 2：右上寬幅，雨停後的九號碼頭 */}
        <ComicCell
          show={step >= 2}
          style={{ left: `calc(30% - 3% + ${G}px)`, top: G, right: G, height: `calc(46% - ${G * 1.5}px)` }}
          clip="polygon(4% 0, 100% 0, 100% 100%, 0 100%)"
          testid="ch3-prologue-2"
        >
          <Ch2Plate id="il_sp2_01_meridian_ship" rain="light" kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="bottom-3 right-3">21:10・九號碼頭・子午線號</PaperTag>
        </ComicCell>
        {/* 格 3：右中，大賭廳綠絨潮線桌（CH3_003） */}
        <ComicCell
          show={step >= 3}
          style={{ left: `calc(30% - 4% + ${G}px)`, top: `calc(46% + ${G / 2}px)`, width: `calc(42% - ${G}px)`, bottom: G }}
          clip="polygon(5% 0, 100% 0, 94% 100%, 0 100%)"
          testid="ch3-prologue-3"
        >
          <Ch3Plate id="il_sp3_01_main_hall" kenBurns={0.06} className="h-full w-full" />
          <PaperTag className="left-[8%] top-3">第五層・大賭廳</PaperTag>
        </ComicCell>
        {/* 格 4：右下，藍色筆記本封底滑出的索引卡（CH3_004） */}
        <ComicCell
          show={step >= 4}
          style={{ left: `calc(68% - 1% + ${G}px)`, top: `calc(46% + ${G / 2}px)`, right: G, bottom: G }}
          clip="polygon(6% 0, 100% 0, 100% 100%, 0 100%)"
          testid="ch3-prologue-4"
        >
          <Ch2Plate id="il_sp2_02_briefing_desk" kenBurns={0.05} className="h-full w-full" />
          <motion.div
            className="absolute left-[18%] top-[30%] w-[58%] px-3 py-2 text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.6)]"
            style={{ background: '#E2DAC9', rotate: -4 }}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.6 }}
          >
            <div className="font-serif-tc text-[13px] font-bold tracking-[0.2em]">牌桌上的 O.</div>
            <div className="mt-1 font-serif-tc text-[11px] leading-snug text-[#4F5A62]">{CARD_LINES[0]}</div>
          </motion.div>
          <PaperTag className="bottom-3 right-3">21:05・2304 室</PaperTag>
        </ComicCell>
      </motion.div>
      <AnimatePresence>
        {chapter && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: CHAPTER_IN / 1000, delay: 0.3 }}
            data-testid="ch3-chapter-card"
          >
            <div className="text-center">
              <div className="text-[13px] tracking-[0.6em] text-[#8FA1AB]">第三章</div>
              <div className="font-serif-tc mt-2 text-[46px] font-bold tracking-[0.4em] text-[#E4DFD4]">潮線</div>
              <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">TIDELINE</div>
              <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
              <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月20日 星期五 21:10 ・ 九號碼頭・子午線號</div>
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
          if (chapter) go('CH3_WS_MAIN')
          else setChapter(true)
        }}
        data-testid="ch3-skip-prologue"
      >
        {chapter ? '略過 ▸▸' : '跳過序幕 ▸▸'}
      </button>
    </div>
  )
}
