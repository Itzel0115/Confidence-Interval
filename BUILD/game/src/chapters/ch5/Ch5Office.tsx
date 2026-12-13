/* CH5 2304 室半燈舞台：HUB_OPEN（01:30 到 01:36，米洛端來外送麵、總結頁最後一行）與 HUB_EPILOGUE（04:40，燙好的白襯衫）。
   重用 bg_office_room_clean 夜景＋DialogueStage 半身立繪；不走動，點擊或 Space 推進。 */
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { DialogueStage } from '../../components/DialogueStage'
import { ASSET, MediaImage } from '../../components/Media'
import { TopBar } from '../../components/TopBar'
import { useEngine, useSequence } from '../../engine'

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

/** 情報牆便條與技術台小物：外送麵、晚宴時刻、GV-7 便條（尾聲才釘上） */
function WallNotes({ mode, partial }: { mode: Ch5OfficeMode; partial: boolean }) {
  return (
    <div className="pointer-events-none absolute left-6 top-[136px] z-20 flex flex-col gap-3">
      <motion.div className="w-[190px] -rotate-2 bg-[#E3DAC7] px-3 py-2 font-serif-tc text-[12.5px] leading-snug text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.55)]" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <div className="text-[10.5px] tracking-[0.3em] text-[#6B2F2C]">情報牆</div>
        <div className="mt-0.5 font-bold">週日 21:00 船長晚宴</div>
        <div className="text-[11px] text-[#4F5A62]">20:00 資料同步</div>
      </motion.div>
      <motion.div className="w-[190px] rotate-1 bg-[#DBD3C3] px-3 py-2 font-serif-tc text-[12px] leading-snug text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.55)]" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
        <div className="text-[10.5px] tracking-[0.3em] text-[#6B2F2C]">技術台</div>
        <div>驗證表 {partial ? '前半截・簡報與附錄完整' : '600 列・11 欄'}</div>
        <div className="text-[11px] text-[#4F5A62]">外送麵兩碗，溫的</div>
      </motion.div>
      {mode === 'epilogue' && (
        <motion.div className="w-[120px] -rotate-3 bg-[#E8C766] px-3 py-2 font-mono text-[18px] font-bold text-[#1D252D] shadow-[0_10px_24px_rgba(0,0,0,0.55)]" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }}>
          GV-7
        </motion.div>
      )}
    </div>
  )
}

/** 衣架上的兩件白襯衫（尾聲） */
function ShirtRack() {
  return (
    <motion.svg viewBox="0 0 320 260" className="absolute bottom-[170px] right-[9%] z-20 w-[min(300px,24vw)]" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.8 }} aria-hidden data-testid="ch5-shirts">
      <rect x="20" y="18" width="280" height="6" fill="#8A9095" />
      {[90, 220].map((x, i) => (
        <g key={x} transform={`translate(${x} 24)`}>
          <path d="M0 0 q0 -10 8 -12" stroke="#8A9095" strokeWidth="3" fill="none" />
          <path d="M-56 30 L-20 10 L20 10 L56 30 L46 64 L32 58 L32 210 L-32 210 L-32 58 L-46 64 Z" fill={i === 0 ? '#EDE6D8' : '#E2DACB'} opacity="0.95" />
          <path d="M-12 10 L0 30 L12 10" stroke="#B9AF9E" strokeWidth="2" fill="none" />
          <rect x="-36" y="0" width="72" height="8" fill="#C9C0AF" opacity="0.6" />
        </g>
      ))}
    </motion.svg>
  )
}

export function Ch5Office({ mode, partial, onDone }: { mode: Ch5OfficeMode; partial: boolean; onDone: () => void }) {
  const eng = useEngine()
  const [ready, setReady] = useState(false)
  useSequence(
    async (s) => {
      audio.setRain('indoor')
      await s.wait(500)
      if (mode === 'open') {
        await s.say(partial ? 'CH5_005_PARTIAL' : 'CH5_005_FULL', 'CH5_006', 'CH5_007', 'CH5_008')
      } else {
        await s.wait(400)
        await s.say('CH5_071')
      }
      setReady(true)
    },
    [mode],
  )
  const goal = mode === 'open' ? '拆開那份零點九七三' : '04:40・天快亮了'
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
        <div className="flex items-baseline gap-3 font-serif-tc text-[11px] tracking-[0.35em] text-[#C8A679]/85" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}>
          <span>當前目標</span>
          <span className="font-mono tracking-normal text-[#D6CEBE]/80">{mode === 'open' ? '01:34' : '04:40'}</span>
        </div>
        <div className="font-serif-tc mt-0.5 text-[15.5px] text-[#F2ECE0]" style={{ textShadow: '0 2px 12px rgba(0,0,0,0.95)' }} data-testid="ch5-office-goal">
          {goal}
        </div>
      </div>
      <WallNotes mode={mode} partial={partial} />
      {mode === 'epilogue' && <ShirtRack />}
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
