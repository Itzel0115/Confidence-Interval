// CH2 序幕：4 格非對稱動態漫畫（籌碼牌記憶卡 → 子午線號 → 簡報桌）＋章節卡「行李員」。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { LIGHTS, LivingComicFrame } from '../../components/Comic'
import { ASSET, Placeholder } from '../../components/Media'
import { useEngine, useSequence } from '../../engine'
import { ComicCell, PaperTag } from '../../phases/Cards'
import { useRLab } from '../../rlab/RLab'
import { ch2Env, describeCh2 } from './data'
import { Ch2Plate } from './Plates'

const DARK = '#0D141A'
const G = 8
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200

export function Ch2Opening() {
  const eng = useEngine()
  const lab = useRLab()
  const { go } = eng
  const [step, setStep] = useState(0)
  const [chapter, setChapter] = useState(false)
  // QA 直跳或舊環境殘留：確保 R 直譯器是 CH2 的乾淨環境
  useEffect(() => {
    if (!lab.hasVar('travel_weeks')) lab.resetEnv(ch2Env(), { describe: describeCh2 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useSequence(
    async (s) => {
      if (!chapter) {
        audio.setRain('platform')
        await s.wait(450)
        setStep(1)
        await s.wait(420)
        await s.say('CH2_001')
        setStep(2)
        await s.wait(380)
        await s.say('CH2_001b')
        setStep(3)
        // 3.0-E：序幕不再念 CH2_002 的長簡報（進門由米洛的短寒暄接上）
        await s.wait(1600)
        setChapter(true)
        return
      }
      setStep(3)
      audio.setRain('indoor')
      audio.sceneSwell()
      await s.wait(CHAPTER_IN + CHAPTER_HOLD + 300)
      go('CH2_HUB_BRIEF')
    },
    [chapter],
  )
  const advance = () => {
    if (chapter) go('CH2_HUB_BRIEF')
    else if (eng.speaking || eng.awaiting) eng.skipLine()
  }
  return (
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="ch2-prologue">
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        {/* 格 1：左側直幅，昨晚咖啡館撬開的籌碼牌（CH2_001；CH1 兩條路抵達 22:14／22:18，這裡不寫時刻） */}
        <ComicCell show={step >= 1} style={{ left: G, top: G, bottom: G, width: `calc(34% - ${G}px)` }} clip="polygon(0 0, 100% 0, 90% 100%, 0 100%)" testid="ch2-prologue-1">
          <LivingComicFrame
            src={ASSET.illustration('il_sp1_04_plaque_reveal')}
            crop={{ x: 0.3, y: 0.18, w: 0.42, h: 0.72 }}
            lights={LIGHTS.cafe}
            rain="none"
            kenBurns={0.06}
            className="h-full w-full"
            fallback={<Placeholder className="h-full w-full" label="咖啡館・撬開籌碼牌" file="il_sp1_04_plaque_reveal.webp" />}
          />
          <PaperTag className="left-3 top-3">11 月 19 日・咖啡館</PaperTag>
        </ComicCell>
        {/* 格 2：右上寬幅——雨夜九號碼頭・子午線號 */}
        <ComicCell
          show={step >= 2}
          style={{ left: `calc(34% - 3% + ${G}px)`, top: G, right: G, height: `calc(56% - ${G * 1.5}px)` }}
          clip="polygon(5% 0, 100% 0, 100% 100%, 0 100%)"
          testid="ch2-prologue-2"
        >
          <Ch2Plate id="il_sp2_01_meridian_ship" rain="normal" kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="bottom-3 right-3">九號碼頭・子午線號</PaperTag>
        </ComicCell>
        {/* 格 3：右下——18:55 亮燈的簡報桌與兩支排平的鋼筆（CH2_002） */}
        <ComicCell
          show={step >= 3}
          style={{ left: `calc(34% - 4.5% + ${G}px)`, top: `calc(56% + ${G / 2}px)`, right: G, bottom: G }}
          clip="polygon(4% 0, 100% 0, 100% 100%, 0 100%)"
          testid="ch2-prologue-3"
        >
          <Ch2Plate id="il_sp2_02_briefing_desk" kenBurns={0.05} className="h-full w-full" />
          <PaperTag className="left-[7%] top-3">11月20日・18:55・2304 室</PaperTag>
        </ComicCell>
      </motion.div>
      <AnimatePresence>
        {chapter && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: CHAPTER_IN / 1000, delay: 0.3 }}
            data-testid="ch2-chapter-card"
          >
            <div className="text-center">
              <div className="text-[13px] tracking-[0.6em] text-[#8FA1AB]">第二章</div>
              <div className="font-serif-tc mt-2 text-[46px] font-bold tracking-[0.4em] text-[#E4DFD4]">紅隼名單</div>
              <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">KESTREL LIST</div>
              <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
              <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月20日 星期五 18:57 ・ 2304 室</div>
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
          if (chapter) go('CH2_HUB_BRIEF')
          else setChapter(true)
        }}
        data-testid="ch2-skip-prologue"
      >
        {chapter ? '略過 ▸▸' : '跳過序幕 ▸▸'}
      </button>
    </div>
  )
}
