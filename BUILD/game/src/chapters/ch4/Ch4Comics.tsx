// CH4 全螢幕動態漫畫：倫德鐵橋夜車（A48）、兩位阿爾托博士（A49）、鹽倉開合橋（A52）、末班纜車（A53）。
// 撤離方向、開合橋與點酒三處在漫畫裡直接給選項（同步出現在右欄，任一邊點選即可）。
import { AnimatePresence, motion } from 'framer-motion'
import { useRef } from 'react'
import { registerComicScene } from '../../components/Comic'
import { useEngine } from '../../engine'
import type { ComicState } from '../../engine'
import { Ch4Plate } from './Plates'

function ComicChoices() {
  const { choice } = useEngine()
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

const Vignette = ({ k = 0.8 }: { k?: number }) => <div className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 230px 80px rgba(9,13,18,${k})` }} />

function NightTrain({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch4-night-train">
      <Ch4Plate id="il_sp4_02_night_train" rain="heavy" kenBurns={0.06} className="absolute inset-0 h-full w-full" />
      <motion.div
        className="pointer-events-none absolute inset-y-0 w-[30%]"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(245,231,196,0.10), transparent)' }}
        initial={{ left: '-30%' }}
        animate={{ left: step >= 1 ? '110%' : '60%' }}
        transition={{ duration: 2.6, ease: 'easeInOut' }}
      />
      <Vignette />
    </div>
  )
}
function AaltoGangway({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch4-aalto-gangway">
      <Ch4Plate id="il_sp4_03_aalto_gangway" rain="normal" kenBurns={0.05} className="absolute inset-0 h-full w-full" />
      <AnimatePresence>
        {step >= 1 && (
          <motion.div
            className="absolute right-[7%] top-[14%] w-[min(300px,34vw)] bg-[#E8E0CF] px-4 py-3 text-[#242D35] shadow-[0_20px_44px_rgba(0,0,0,0.6)]"
            initial={{ opacity: 0, y: -10, rotate: 2 }}
            animate={{ opacity: 1, y: 0, rotate: 1 }}
            data-testid="ch4-gangway-checkin"
          >
            <div className="font-serif-tc text-[12px] font-bold tracking-[0.3em]">舷梯簽到・21:58</div>
            <div className="mt-1.5 font-mono text-[12px] leading-relaxed">
              <div>21:05　P. AALTO　已登船</div>
              <div className="text-[#7A2926]">21:58　P. AALTO　重複</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Vignette />
      <ComicChoices />
    </div>
  )
}
function Drawbridge({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch4-drawbridge">
      <Ch4Plate id="il_sp4_06_drawbridge" rain="heavy" kenBurns={0.05} className="absolute inset-0 h-full w-full" />
      <motion.div
        className="pointer-events-none absolute right-[22%] top-[18%] h-4 w-4 rounded-full"
        style={{ background: '#D0837B' }}
        animate={{ opacity: [0.2, 1, 0.2] }}
        transition={{ repeat: Infinity, duration: 0.42 }}
      />
      {step >= 1 && (
        <motion.div className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.4, 0] }} transition={{ duration: 0.6 }} style={{ background: 'rgba(233,217,180,0.5)' }} />
      )}
      <Vignette />
      <ComicChoices />
    </div>
  )
}
function Funicular({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch4-funicular">
      <Ch4Plate id="il_sp4_07_funicular_doors" rain="normal" kenBurns={0.04} className="absolute inset-0 h-full w-full" />
      {/* 車門：step 1 合上 */}
      <motion.div className="pointer-events-none absolute inset-y-[12%] left-[24%] bg-[#0B1116]/70" initial={{ width: '0%' }} animate={{ width: step >= 1 ? '26%' : '6%' }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
      <motion.div className="pointer-events-none absolute inset-y-[12%] right-[24%] bg-[#0B1116]/70" initial={{ width: '0%' }} animate={{ width: step >= 1 ? '26%' : '6%' }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
      <Vignette k={0.7} />
      <ComicChoices />
    </div>
  )
}

let registered = false
export function registerCh4Comics() {
  if (registered) return
  registered = true
  registerComicScene('ch4_night_train', { tag: () => '21:16 倫德鐵橋・N37', render: (c: ComicState) => <NightTrain step={c.step} /> })
  registerComicScene('ch4_aalto_gangway', { tag: () => '21:58 子午線號舷梯', render: (c: ComicState) => <AaltoGangway step={c.step} /> })
  registerComicScene('ch4_drawbridge', { tag: () => '22:29 鹽倉開合橋', render: (c: ComicState) => <Drawbridge step={c.step} /> })
  registerComicScene('ch4_funicular', { tag: () => '22:41 上城纜車下站', render: (c: ComicState) => <Funicular step={c.step} /> })
}
