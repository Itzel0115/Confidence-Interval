/* CH5 2304 室半燈舞台：HUB_OPEN（01:30 到 01:34，005 到 005B，入座前）與 HUB_EPILOGUE（04:40，衣架 A127：男款套袋掛牌滑走、女款留下）。
   重用 bg_office_room_clean 夜景＋DialogueStage 半身立繪；不走動，點擊或 Space 推進。 */
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { DialogueStage } from '../../components/DialogueStage'
import { ASSET, MediaImage } from '../../components/Media'
import { TopBar } from '../../components/TopBar'
import { useEngine, useSequence } from '../../engine'
import { ShirtRack } from './Desk'
import type { CaptureTier } from './flags'

export type Ch5OfficeMode = 'open' | 'epilogue'

function OfficeBackdrop({ warm }: { warm: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <MediaImage path={ASSET.officeRoom} alt="2304 室" className="absolute inset-0 h-full w-full object-cover" fallback={<div className="absolute inset-0 bg-[#16202A]" />} />
      <div className="absolute inset-0" style={{ background: `radial-gradient(55% 65% at 50% 60%, rgba(215,149,99,${warm}), rgba(8,12,16,0.82) 78%)` }} />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 200px 70px rgba(8,12,16,0.9)' }} />
    </div>
  )
}

/** 情報牆便條：晚宴時刻、驗證表抓到幾列、比米洛早一秒的人（005B 之後才釘上）；尾聲加一張 GV-7 */
function WallNotes({ mode, rows, early }: { mode: Ch5OfficeMode; rows: number; early: boolean }) {
  return (
    <div className="pointer-events-none absolute left-6 top-[136px] z-20 flex flex-col gap-3" data-testid="ch5-office-notes">
      <motion.div className="w-[210px] -rotate-2 bg-[#E3DAC7] px-3 py-2 font-serif-tc text-[13px] leading-snug text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.55)]" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <div className="text-[12px] tracking-[0.3em] text-[#6B2F2C]">情報牆</div>
        <div className="mt-0.5 font-bold">週日 21:00 船長晚宴</div>
        <div className="text-[12px] text-[#4F5A62]">20:00 資料同步</div>
      </motion.div>
      <motion.div className="w-[210px] rotate-1 bg-[#DBD3C3] px-3 py-2 font-serif-tc text-[13px] font-bold leading-snug text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.55)]" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} data-testid="ch5-note-rows">
        驗證表：抓到 {rows} 列
      </motion.div>
      {early && (
        <motion.div className="w-[210px] -rotate-1 bg-[#E3DAC7] px-3 py-2 font-serif-tc text-[13px] leading-snug text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.55)]" initial={{ opacity: 0, y: -10, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 18 }} data-testid="ch5-note-early">
          比米洛早一秒的人：從子午線號連出來
        </motion.div>
      )}
      {mode === 'epilogue' && (
        <motion.div className="w-[120px] -rotate-3 bg-[#C9B27A] px-3 py-2 font-mono text-[18px] font-bold text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.62)]" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }}>
          GV-7
        </motion.div>
      )}
    </div>
  )
}

export function Ch5Office({ mode, rows, tier, onDone }: { mode: Ch5OfficeMode; rows: number; tier: CaptureTier; onDone: () => void }) {
  const eng = useEngine()
  const [ready, setReady] = useState(false)
  const [early, setEarly] = useState(mode === 'epilogue')
  const [bagged, setBagged] = useState(false)
  useSequence(
    async (s) => {
      audio.setRain('indoor')
      await s.wait(500)
      if (mode === 'open') {
        await s.say(`CH5_005_${tier}`, 'CH5_005A')
        setEarly(true)
        await s.say('CH5_005B')
      } else {
        /* 04:40：男款那件套上乾洗袋、掛牌，滑出畫面；女款留在衣架上 */
        await s.wait(1400)
        setBagged(true)
        await s.wait(4400)
        await s.say('CH5_071')
      }
      setReady(true)
    },
    [mode],
  )
  const goal = mode === 'open' ? '入座工作站' : '04:40・天快亮了'
  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0D141A] select-none"
      onClick={() => {
        if (eng.speaking || eng.awaiting) eng.skipLine()
      }}
      data-testid={mode === 'open' ? 'ch5-hub-open' : 'ch5-hub-epilogue'}
    >
      <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
        <OfficeBackdrop warm={mode === 'open' ? 0.16 : 0.1} />
      </motion.div>
      <TopBar floating />
      <div className="pointer-events-none absolute left-6 top-14 z-30 max-w-[44vw]">
        <div className="flex items-baseline gap-3 font-serif-tc text-[12px] tracking-[0.35em] text-[#C8A679]/85" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}>
          <span>當前目標</span>
          <span className="font-mono tracking-normal text-[#D6CEBE]/80">{mode === 'open' ? '01:34' : '04:40'}</span>
        </div>
        <div className="font-serif-tc mt-0.5 text-[15.5px] text-[#F2ECE0]" style={{ textShadow: '0 2px 12px rgba(0,0,0,0.95)' }} data-testid="ch5-office-goal">
          {goal}
        </div>
      </div>
      <WallNotes mode={mode} rows={rows} early={early} />
      {mode === 'epilogue' && <ShirtRack bagged={bagged} />}
      <DialogueStage placeOf={(sp) => (sp === 'MILO' ? '技術台' : sp === 'OSCAR' ? '白鴿洗衣店' : undefined)} />
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[55] flex justify-center px-4">
        <div className="pointer-events-auto w-[min(860px,90vw)]">
          <Subtitles variant="overlay" />
        </div>
      </div>
      <AnimatePresence>
        {ready && (
          <motion.div className="absolute bottom-[150px] right-8 z-[60]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <button
              className="btn btn-on hint-pulse !px-5 !py-2 !text-[14px]"
              onClick={(e) => {
                e.stopPropagation()
                audio.uiTick()
                onDone()
              }}
              data-testid={mode === 'open' ? 'ch5-sit-down' : 'ch5-epilogue-done'}
            >
              {mode === 'open' ? '入座工作站 ▸' : '關燈 ▸'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
