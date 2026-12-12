// CH3 全螢幕動態漫畫：H20 八上面的九（A38）、藍廳門口的羅許（A39／A40）、SC3-06 立轉籌碼（A42）、深夜甲板簡訊（A43）。
// 門口與立轉籌碼兩場在漫畫裡直接給三選一（不必縮回工作站），選項同步出現在右欄，任一邊點選即可。
import { AnimatePresence, motion } from 'framer-motion'
import { useRef } from 'react'
import { registerComicScene } from '../../components/Comic'
import { useEngine } from '../../engine'
import type { ComicState } from '../../engine'
import { Ch3Plate } from './Plates'

/** 漫畫內的選項：讀引擎目前的三選一，點擊不會觸發漫畫的「點擊略過」 */
function ComicChoices() {
  const { choice } = useEngine()
  // 淡出中的舊按鈕仍可被點到：只接受目前這一組選項
  const cur = useRef(choice)
  cur.current = choice
  return (
    <AnimatePresence>
      {choice && (
        <motion.div
          className="absolute inset-x-0 bottom-[150px] z-20 flex justify-center px-6"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          data-testid="comic-choices"
        >
          <div className="w-[min(560px,86vw)] space-y-1.5 bg-[#0D141A]/88 px-4 py-3 shadow-[0_18px_40px_rgba(0,0,0,0.6)]">
            {choice.prompt && <div className="font-serif-tc text-[12.5px] tracking-[0.2em] text-[#C8A679]">{choice.prompt}</div>}
            {choice.options.map((o) => (
              <button key={o.id} className="choice" disabled={o.disabled} data-choice={o.id} onClick={() => cur.current === choice && choice.resolve(o.id)}>
                <div>{o.label}</div>
                {o.sub && <div className="text-[11px] text-[#8FA1AB]">{o.sub}</div>}
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function EightNine({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch3-eight-nine">
      <Ch3Plate id="il_sp3_02_eight_nine" kenBurns={0.06} step={step} className="absolute inset-0 h-full w-full" />
      <AnimatePresence>
        {step >= 1 && (
          <motion.div
            className="pointer-events-none absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.55, 0] }}
            transition={{ duration: 0.9, times: [0, 0.2, 1] }}
            style={{ background: 'radial-gradient(40% 40% at 55% 55%, rgba(233,217,180,0.65), transparent 70%)' }}
          />
        )}
      </AnimatePresence>
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 220px 70px rgba(11,17,23,0.8)' }} />
    </div>
  )
}

function RocheDoor({ tone }: { tone: 'crimson' | 'navy' }) {
  return (
    <div className="absolute inset-0" data-testid={`ch3-roche-${tone}`}>
      <Ch3Plate id={tone === 'navy' ? 'il_sp3_03_roche_door_navy' : 'il_sp3_03_roche_door_crimson'} kenBurns={0.03} className="absolute inset-0 h-full w-full" />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 240px 80px rgba(8,12,16,0.85)' }} />
      <ComicChoices />
    </div>
  )
}

function LadyChip({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch3-lady-chip">
      <Ch3Plate id="il_sp3_05_lady_chip" kenBurns={0.04} className="absolute inset-0 h-full w-full" />
      {/* 立起來旋轉的籌碼（放在上半，避開下方的選項框）：寬度在 100% 與 8% 之間來回，像硬幣在桌上轉；step 1 之後慢慢倒下 */}
      <motion.div
        className="pointer-events-none absolute left-1/2 top-[40%] h-[15vh] w-[15vh] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: 'radial-gradient(circle at 40% 35%, #9B4A45, #6B2F2C 62%, #3E1A18)', boxShadow: 'inset 0 0 0 6px rgba(200,154,91,0.55)' }}
        animate={step >= 1 ? { scaleX: [1, 0.3, 1, 0.6, 1], rotate: [0, 8, 0], y: [0, 6, 0] } : { scaleX: [1, 0.08, 1] }}
        transition={step >= 1 ? { duration: 2.4, ease: 'easeOut' } : { repeat: Infinity, duration: 0.42, ease: 'linear' }}
        data-testid="ch3-chip-spin"
      />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 220px 70px rgba(11,17,23,0.75)' }} />
      <ComicChoices />
    </div>
  )
}

function DeckMsg({ step }: { step: number }) {
  return (
    <div className="absolute inset-0 bg-[#0A0F14]" data-testid="ch3-deck-msg">
      <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 0.35 }} transition={{ duration: 1.2 }}>
        <Ch3Plate id="il_sp3_06_deck_night" kenBurns={0.02} rain="light" className="absolute inset-0 h-full w-full" />
      </motion.div>
      {/* 手機：照片＋一則簡訊 */}
      <motion.div
        className="absolute left-1/2 top-1/2 w-[min(300px,62vw)] -translate-x-1/2 -translate-y-1/2 bg-[#111820] p-3 shadow-[0_30px_70px_rgba(0,0,0,0.75)]"
        style={{ borderRadius: 22, boxShadow: '0 0 0 2px #2F404B, 0 30px 70px rgba(0,0,0,0.75)' }}
        initial={{ y: 40, opacity: 0, rotate: -3 }}
        animate={{ y: 0, opacity: 1, rotate: -1.5 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-baseline justify-between px-1 pb-2 text-[11px] text-[#8E9BA3]">
          <span className="font-serif-tc tracking-[0.2em] text-[#E4DFD4]">奧斯卡</span>
          <span className="font-mono">00:41</span>
        </div>
        <div className="relative aspect-[4/3] w-full overflow-hidden" style={{ borderRadius: 10 }}>
          <Ch3Plate id="il_sp3_06_deck_night" kenBurns={0.03} className="absolute inset-0 h-full w-full" />
        </div>
        <AnimatePresence>
          {step >= 1 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 inline-block max-w-[90%] bg-[#2A3742] px-3 py-1.5 font-serif-tc text-[14px] text-[#F0E9DC]"
              style={{ borderRadius: 12 }}
              data-testid="ch3-deck-text"
            >
              艾達，今晚服務不錯。
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}

let registered = false
export function registerCh3Comics() {
  if (registered) return
  registered = true
  registerComicScene('ch3_eight_nine', { tag: () => '22:25 五號桌・H20', render: (c: ComicState) => <EightNine step={c.step} /> })
  registerComicScene('ch3_roche_door', { tag: () => '22:45 藍廳門口', render: (c: ComicState) => <RocheDoor tone={c.param === 'navy' ? 'navy' : 'crimson'} /> })
  registerComicScene('ch3_lady_chip', { tag: () => '23:48 藍廳', render: (c: ComicState) => <LadyChip step={c.step} /> })
  registerComicScene('ch3_deck_msg', { tag: () => '00:41 手機', render: (c: ComicState) => <DeckMsg step={c.step} /> })
}
