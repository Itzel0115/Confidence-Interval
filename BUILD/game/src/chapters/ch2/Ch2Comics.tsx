// CH2 全螢幕動態漫畫：SC2-07 提奧多的抽屜與深紅二十面骰（A20）、SC2-08 白鴿洗衣店樓上的領帶定格（A21／A22）。
import { motion } from 'framer-motion'
import { registerComicScene } from '../../components/Comic'
import type { ComicState } from '../../engine'
import { Ch2Plate } from './Plates'

function DrawerDice({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch2-dice">
      <Ch2Plate id="il_sp2_03_drawer_dice" kenBurns={0.07} className="absolute inset-0 h-full w-full" />
      {/* 抽屜關上時骰子在底板滾動：影子貼在骰子正下方的抽屜底板（約 51%, 68%），由左滾入後停住 */}
      <motion.div
        className="pointer-events-none absolute left-[47.5%] top-[65.6%] h-[4.8%] w-[7%] rounded-[50%] bg-[#070B0F]/55 blur-[6px]"
        initial={{ x: '-140%', opacity: 0 }}
        animate={step >= 1 ? { x: ['-140%', '-30%', '0%'], opacity: [0, 0.9, 0.75] } : {}}
        transition={{ duration: 1.1, times: [0, 0.6, 1], ease: [0.22, 1, 0.36, 1] }}
        data-testid="ch2-dice-shadow"
      />
    </div>
  )
}

function TieStill({ tone }: { tone: 'crimson' | 'navy' }) {
  return (
    <div className="absolute inset-0" data-testid={`ch2-tie-${tone}`}>
      <Ch2Plate id={tone === 'navy' ? 'il_sp2_05_tie_navy' : 'il_sp2_04_tie_crimson'} kenBurns={0.035} className="absolute inset-0 h-full w-full" />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 200px 60px rgba(11,17,23,0.75)' }} />
    </div>
  )
}

let registered = false
export function registerCh2Comics() {
  if (registered) return
  registered = true
  registerComicScene('ch2_dice', {
    tag: () => '20:35 提奧多的抽屜',
    render: (c: ComicState) => <DrawerDice step={c.step} />,
  })
  registerComicScene('ch2_tie', {
    tag: () => '20:45 白鴿洗衣店樓上',
    render: (c: ComicState) => <TieStill tone={c.param === 'navy' ? 'navy' : 'crimson'} />,
  })
}
