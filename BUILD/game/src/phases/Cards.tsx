// 開始畫面、4 格非對稱動態漫畫序幕（v2.3 §6.2，取代黑底白字冷開場＋銜接章節卡）、章節卡、標題卡。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { audio } from '../audio/AudioManager'
import { Subtitles } from '../components/Comms'
import { CAND_CROP, LIGHTS, LivingComicFrame, NoirAtmosphereCanvas, PROLOGUE_CHAIR, SWAY } from '../components/Comic'
import { ASSET, Placeholder, hasMedia } from '../components/Media'
import { useEngine, useSequence } from '../engine'
import type { TimeMode } from '../data/types'

const SEEN_KEY = 'ci_meridian_cold_open_seen'
const DARK = '#0D141A' // 合約禁止純黑 #000 大面積死塊

export function StartScreen() {
  const { go, gs, patch } = useEngine()
  const [busy, setBusy] = useState(false)
  const modes: [TimeMode, string, string][] = [
    ['standard', '標準', '思考時現場時鐘 1/10 流速；車門口補救 40 秒'],
    ['relaxed', '寬鬆', '1/20 流速；車門口補救 80 秒'],
    ['untimed', '不計時', '行動節拍：只有請求線索會推進時鐘'],
  ]
  return (
    <div className="relative flex h-screen overflow-hidden" style={{ background: '#111A22' }}>
      {/* 左：主視覺海報，向右漸隱進 #111A22 */}
      <div className="relative h-full shrink-0" style={{ width: 'min(52vw, calc(100vh * 2 / 3 + 12vw))' }}>
        <LivingComicFrame
          src={ASSET.poster}
          aspect={1024 / 1536}
          crop={{ x: 0, y: 0.05, w: 1, h: 0.5 }}
          sway={SWAY.poster}
          lights={[{ x: 53.6, y: 61, r: 6 }]}
          rain="light"
          alt="《信賴區間》主視覺"
          className="h-full w-full"
          fallback={<Placeholder className="h-full w-full" label="主視覺海報" sub="1024×1536" file="key_art_poster.png" tone="dark" />}
        >
          {/* §10-4 防穿幫：中央螢幕套極低調冷暗漸層（新版無 Python 字樣海報入庫後即被覆蓋） */}
          <div
            className="pointer-events-none absolute overflow-hidden"
            style={{
              left: '23.4%',
              top: '11.6%',
              width: '21.6%',
              height: '17.4%',
              background: 'linear-gradient(180deg, rgba(20,30,38,0.93), rgba(24,36,45,0.95))',
              boxShadow: '0 0 10px 6px rgba(20,30,38,0.75)',
            }}
            data-testid="poster-screen-mask"
          >
            <div className="absolute left-[10%] top-[16%] font-mono leading-[1.9] text-[#8EB0B8]" style={{ fontSize: 'clamp(5px, 0.55vw, 9px)', opacity: 0.42 }}>
              <div><span className="text-[#729684]"># 霍芬分析科</span></div>
              <div>prob &lt;- c(1, 1, 3) / 5</div>
              <div>score &lt;- prob * clue</div>
              <div>prob &lt;- score / sum(score)</div>
            </div>
          </div>
        </LivingComicFrame>
        <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(17,26,34,0) 38%, rgba(17,26,34,.55) 70%, #111A22 100%)' }} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4" style={{ background: 'linear-gradient(0deg, #111A22, rgba(17,26,34,0))' }} />
      </div>
      {/* 右：標題、副標、開始值班 */}
      <div className="relative z-10 -ml-[6vw] flex min-w-0 flex-1 flex-col justify-center pr-[7vw]">
        <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1.1, ease: 'easeOut' }}>
          <div className="text-[12px] tracking-[0.55em] text-[#8FA1AB]">行動代號・子午線</div>
          <h1 className="font-serif-tc mt-3 text-[clamp(40px,6.2vw,76px)] font-bold leading-none tracking-[0.22em] text-[#E4DFD4]">信賴區間</h1>
          <div className="mt-3 text-[13px] tracking-[0.42em] text-[#8FA1AB]">CONFIDENCE INTERVAL</div>
          <div className="mt-8 h-px w-16 bg-[#C89A5B]/70" />
          <div className="font-serif-tc mt-5 text-[15px] leading-relaxed text-[#E4DFD4]/90">
            第一章　換座
            <br />
            <span className="text-[#8FA1AB]">月台上的三個人——今晚，耳機在妳手上。</span>
          </div>
          <button
            className="group mt-9 inline-flex items-center gap-3 border border-[#2F404B] bg-[#17222C]/60 px-8 py-3 text-[17px] tracking-[0.3em] text-[#E4DFD4] transition-colors hover:bg-[#283743] hover:text-[#D6CEBE] disabled:opacity-50"
            style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,91,.7)' }}
            disabled={busy}
            data-testid="start-btn"
            onClick={async () => {
              setBusy(true)
              await audio.unlock()
              go('COLD_OPEN')
            }}
          >
            開始值班 <span className="text-[#C89A5B] transition-transform group-hover:translate-x-1">▸</span>
          </button>
          <div className="mt-3 text-[12px] text-[#8FA1AB]/80">建議戴耳機 ・ 隨時按 <kbd className="kbd">Tab</kbd> 看提奧多的便條</div>
        </motion.div>
      </div>
      {/* 底部：細線時間設定 */}
      <div className="absolute bottom-0 right-0 z-10 flex items-center gap-4 px-[7vw] pb-5 text-[12px]" role="radiogroup" aria-label="無障礙時間">
        <span className="tracking-widest text-[#8FA1AB]/70">時間設定</span>
        {modes.map(([id, label, hint]) => (
          <button
            key={id}
            role="radio"
            aria-checked={gs.timeMode === id}
            title={hint}
            onClick={() => patch({ timeMode: id })}
            className={`border-b pb-px transition-colors ${gs.timeMode === id ? 'border-[#D6CEBE] text-[#D6CEBE]' : 'border-transparent text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
          >
            {label}
          </button>
        ))}
        <span className="hidden text-[#8FA1AB]/60 lg:inline">— {modes.find((m) => m[0] === gs.timeMode)?.[2]}</span>
      </div>
    </div>
  )
}

/** 4 格非對稱動態漫畫序幕：每格隨點擊／Space 推進；右上角首輪即常駐「跳過序幕 ▸▸」；完成後壓暗浮現章節卡溶入辦公室。 */
export function ColdOpen() {
  const eng = useEngine()
  const { go } = eng
  const [step, setStep] = useState(0)
  const [chapter, setChapter] = useState(false)
  useSequence(
    async (s) => {
      if (!chapter) {
        audio.setRain('platform')
        await s.wait(500)
        const ids = ['CH1_001', 'CH1_002', 'CH1_003', 'CH1_004']
        for (let k = 1; k <= 4; k++) {
          setStep(k)
          await s.wait(k === 3 ? 520 : 380)
          await s.say(ids[k - 1])
        }
        try {
          localStorage.setItem(SEEN_KEY, '1')
        } catch {
          /* private mode */
        }
        await s.wait(300)
        setChapter(true)
        return
      }
      setStep(4)
      await s.wait(CHAPTER_IN + CHAPTER_HOLD + 500)
      go('HUB_ARRIVE')
    },
    [chapter],
  )
  const advance = () => {
    if (chapter) go('HUB_ARRIVE')
    else if (eng.speaking || eng.awaiting) eng.skipLine()
  }
  return (
    <div className="relative h-screen w-screen cursor-pointer overflow-hidden select-none" style={{ background: DARK }} onClick={advance} data-testid="prologue">
      <motion.div className="absolute inset-0" animate={{ opacity: chapter ? 0.16 : 1 }} transition={{ duration: 0.9 }}>
        {/* 格 1：上方橫幅 34%（CH1_001） */}
        <ComicCell show={step >= 1} style={{ left: G, top: G, right: G, height: `calc(34% - ${G * 1.5}px)` }} clip="polygon(0 0, 100% 0, 100% 100%, 0 100%)" testid="prologue-1">
          <motion.div className="absolute inset-y-0 left-0 w-[112%]" initial={{ x: 0 }} animate={{ x: '-7%' }} transition={{ duration: 16, ease: 'linear' }}>
            <LivingComicFrame src={ASSET.illustration('il_sp1_01_platform')} crop={{ x: 0, y: 0.34, w: 1, h: 0.62 }} lights={LIGHTS.platform} sway={SWAY.platform} rain="heavy" className="h-full w-full" fallback={<Placeholder className="h-full w-full" label="鐘樓站 3 號月台" file="il_sp1_01_platform.png" />} />
          </motion.div>
          <PaperTag className="left-3 top-3">11月19日・21:58・鐘樓站 3 號月台</PaperTag>
        </ComicCell>
        {/* 格 2：左下（CH1_002） */}
        <ComicCell show={step >= 2} style={{ left: G, top: `calc(34% + ${G / 2}px)`, bottom: G, width: '36%' }} clip="polygon(0 0, 100% 0, 92% 100%, 0 100%)" testid="prologue-2">
          <LivingComicFrame src={ASSET.poster} aspect={1024 / 1536} crop={{ x: 0.18, y: 0.55, w: 0.64, h: 0.3 }} sway={SWAY.poster} lights={[{ x: 53.6, y: 61, r: 6 }]} rain="heavy" kenBurns={0.05} className="h-full w-full" fallback={<Placeholder className="h-full w-full" label="石板街雨夜" file="key_art_poster.png" />} />
          <div className="absolute bottom-3 left-3 font-mono text-[11px] tracking-[0.25em] text-[#D0837B]">
            <motion.span className="mr-1.5 inline-block h-1.5 w-1.5 rotate-45 bg-[#D0837B]" animate={{ opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 1 }} />
            CH-04 // NO RESPONSE
          </div>
        </ComicCell>
        {/* 格 3：中下三聯窄條（CH1_003，快門三連切 150ms） */}
        <div className="absolute" style={{ left: `calc(36% - 2% + ${G}px)`, width: '24%', top: `calc(34% + ${G / 2}px)`, bottom: G }}>
          {(['A', 'B', 'C'] as const).map((c, i) => (
            <ComicCell
              key={c}
              show={step >= 3}
              delay={i * 0.15}
              style={{ left: `calc(${i * 33.33}% + ${i ? G / 2 : 0}px)`, width: `calc(33.33% - ${G / 2}px)`, top: 0, bottom: 0 }}
              clip="polygon(8% 0, 100% 0, 92% 100%, 0 100%)"
              testid={`prologue-3${c}`}
            >
              <LivingComicFrame src={ASSET.illustration('il_sp1_01_platform')} crop={CAND_CROP[c]} rain="light" className="h-full w-full" fallback={<Placeholder className="h-full w-full" label={c} />} />
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#0D141A]/80 px-1.5 text-[11px] tracking-[0.2em] text-[#D6CEBE]">{['帽子', '綠圍巾', '灰風衣'][i]}</div>
            </ComicCell>
          ))}
        </div>
        {/* 格 4：右下（CH1_004）：A11 空椅特寫；缺檔降級為 2304 室北側空轉椅近景 */}
        <ComicCell show={step >= 4} style={{ right: G, top: `calc(34% + ${G / 2}px)`, bottom: G, width: `calc(40% + 2% - ${G * 2}px)` }} clip="polygon(5% 0, 100% 0, 100% 100%, 0 100%)" testid="prologue-4">
          {hasMedia(PROLOGUE_CHAIR) ? (
            <LivingComicFrame src={PROLOGUE_CHAIR} rain="light" kenBurns={0.05} className="h-full w-full" />
          ) : (
            <LivingComicFrame src={ASSET.officeRoom} crop={{ x: 0.42, y: 0.02, w: 0.2, h: 0.3 }} lights={[{ x: 61.7, y: 16, r: 4 }]} rain="none" kenBurns={0.06} className="h-full w-full" fallback={<Placeholder className="h-full w-full" label="空著的工作站" file="il_prologue_empty_chair.png" />}>
              {/* 只在實繪中央拱窗內下雨 */}
              <div className="absolute overflow-hidden" style={{ left: '43.2%', top: '1.5%', width: '13.8%', height: '17.5%', borderRadius: '45% 45% 0 0 / 22% 22% 0 0' }}>
                <NoirAtmosphereCanvas intensity="heavy" layer="back" />
              </div>
            </LivingComicFrame>
          )}
          <PaperTag className="bottom-3 right-3">2304 室・北側工作站——空著</PaperTag>
        </ComicCell>
      </motion.div>
      <AnimatePresence>
        {chapter && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: CHAPTER_IN / 1000, delay: 0.3 }}
            data-testid="chapter-card"
          >
            <div className="text-center">
              <div className="text-[13px] tracking-[0.6em] text-[#8FA1AB]">第一章</div>
              <div className="font-serif-tc mt-2 text-[46px] font-bold tracking-[0.4em] text-[#E4DFD4]">換座</div>
              <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">CHANGING SEATS</div>
              <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
              <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月19日 星期四 21:58 霍芬</div>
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
          if (chapter) go('HUB_ARRIVE')
          else setChapter(true)
        }}
        data-testid="skip-prologue"
      >
        {chapter ? '略過 ▸▸' : '跳過序幕 ▸▸'}
      </button>
    </div>
  )
}

const G = 8 // 深墨藍留白槽
const CHAPTER_IN = 600
const CHAPTER_HOLD = 3200

function ComicCell({ show, style, clip, children, delay = 0, testid }: { show: boolean; style: CSSProperties; clip: string; children: ReactNode; delay?: number; testid?: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="absolute overflow-hidden"
          style={{ ...style, clipPath: clip }}
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
          data-testid={testid}
        >
          <motion.div
            className="absolute inset-0"
            initial={{ clipPath: 'polygon(0 0, 0 0, -30% 100%, -30% 100%)' }}
            animate={{ clipPath: 'polygon(0 0, 130% 0, 100% 100%, -30% 100%)' }}
            transition={{ duration: 0.55, delay, ease: [0.65, 0, 0.35, 1] }}
          >
            {children}
          </motion.div>
          <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 0 1px rgba(214,206,190,0.32)' }} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function PaperTag({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`absolute bg-[#DBD3C3]/92 px-2.5 py-0.5 text-[12.5px] tracking-[0.12em] text-[#1D252D] shadow-md ${className}`} style={{ fontFamily: 'var(--font-serif)' }}>
      {children}
    </div>
  )
}

export function ChapterCard() {
  const { go } = useEngine()
  const HOLD = 3200 // 完全清晰的停留時間；前後各加淡入 0.6s、淡出 0.5s
  const TOTAL = HOLD + 1100
  useSequence(async (s) => {
    await s.wait(TOTAL)
    go('HUB_ARRIVE')
  }, [])
  return (
    <div className="flex h-screen cursor-pointer items-center justify-center" style={{ background: DARK }} onClick={() => go('HUB_ARRIVE')} title="點擊繼續">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: TOTAL / 1000, times: [0, 600 / TOTAL, (600 + HOLD) / TOTAL, 1] }} className="text-center">
        <div className="font-serif-tc text-[44px] font-bold tracking-[0.4em] text-[#E4DFD4]">換座</div>
        <div className="mt-2 text-[14px] tracking-[0.5em] text-[#8FA1AB]">CHANGING SEATS</div>
        <div className="mx-auto mt-6 h-px w-12 bg-[#C89A5B]/60" />
        <div className="mt-4 font-mono text-[13px] tracking-wider text-[#D6CEBE]">11月19日 星期四 21:58 霍芬</div>
      </motion.div>
      <div className="absolute bottom-6 right-8 text-[11px] tracking-widest text-[#8FA1AB]/50">點擊略過</div>
    </div>
  )
}

export function TitleCard() {
  const { go } = useEngine()
  const [skippable, setSkippable] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setSkippable(true), 800)
    return () => window.clearTimeout(t)
  }, [])
  useSequence(async (s) => {
    audio.setRain('title')
    await s.wait(3000)
    go('HUB_EPILOGUE')
  }, [])
  return (
    <div className={`flex h-screen items-center justify-center ${skippable ? 'cursor-pointer' : ''}`} style={{ background: DARK }} onClick={() => skippable && go('HUB_EPILOGUE')}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 3, times: [0, 0.25, 0.8, 1] }} className="text-center">
        <div className="font-serif-tc text-5xl font-bold tracking-[0.35em] text-[#E4DFD4]">信賴區間</div>
        <div className="mt-3 text-[15px] tracking-[0.5em] text-[#8FA1AB]">CONFIDENCE INTERVAL</div>
      </motion.div>
    </div>
  )
}
