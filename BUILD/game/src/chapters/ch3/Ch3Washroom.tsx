// 場六：藍廳收局之後的洗手間（實作單第 11 節）。
// 鏡頭換成洗手間的圖（A105）；077 播完有人敲門（看得見的「叩、叩」加木頭敲擊聲）；079 時圖暗下去、邀請卡滑進畫面中間；
// 079 播完換成十二手紀錄單：點一手用鉛筆圈起來，再點一次取消（存在「把這手留著」同一個地方，第五章照舊從這裡讀），按「收進卷宗」收。
// 紙本四條規則：最多一兩條線、不用「／」、不是每行左標籤右數值、層次靠字的大小和留白。
import { AnimatePresence, motion } from 'framer-motion'
import type { BlueRound } from './core'

export type WashStage = 'room' | 'invite' | 'sheet'

export const WASHROOM_SRC = 'assets/ch3table/il_sp3_07_washroom.webp'
export const SHEET_HEAD = '想之後再問的那幾手，圈起來'
export const SHEET_DONE = '收進卷宗'
export const KNOCK_TEXT = '叩、叩'

/** 邀請卡：就是原本程式排的那張紙，放大 */
export function InviteCard({ big = true }: { big?: boolean }) {
  return (
    <div
      className={`paper-sheet text-[#262E36] shadow-[0_18px_40px_rgba(0,0,0,0.6)] ${big ? 'w-[min(420px,86%)] px-6 py-5' : 'px-3 py-2.5'}`}
      style={{ background: '#E8E0CF' }}
      data-testid="doc13-invite"
    >
      <div className="flex items-baseline justify-between">
        <span className={`font-serif-tc font-bold tracking-[0.24em] ${big ? 'text-[20px]' : 'text-[13px]'}`}>船長晚宴</span>
        <span className={`font-mono text-[#7A2926] ${big ? 'text-[12px]' : 'text-[10.5px]'}`}>DOC-13</span>
      </div>
      <div className={`font-serif-tc leading-relaxed ${big ? 'mt-3 text-[16px]' : 'mt-1 text-[12px]'}`}>敬請林德先生光臨。星期日晚上九點，子午線號船長餐廳。</div>
      <div className={`text-right font-serif-tc italic text-[#5B473C] ${big ? 'mt-3 text-[14px]' : 'mt-1 text-[11px]'}`}>船東 卡西米爾・羅許 敬邀</div>
    </div>
  )
}

const callZh = (r: BlueRound) => (r.call === 'UP' ? '喊漲' : '喊退')

/** 十二手紀錄單：一手一行，圈起來的那幾手用鉛筆圈 */
function RecordSheet({ rounds, kept, note, onKeep, onDone }: { rounds: BlueRound[]; kept: number[]; note: string | null; onKeep: (round: number) => void; onDone: () => void }) {
  return (
    <motion.div
      key="sheet"
      initial={{ opacity: 0, y: 26, rotate: -0.6 }}
      animate={{ opacity: 1, y: 0, rotate: -0.6 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.2, 0.8, 0.3, 1] }}
      className="paper-sheet relative flex max-h-[94%] w-[min(470px,92%)] flex-col px-6 pb-4 pt-4 text-[#2A3036] shadow-[0_18px_40px_rgba(0,0,0,0.6)]"
      style={{ background: '#ECE5D4' }}
      data-testid="record-sheet"
    >
      <div className="font-serif-tc text-[15px] tracking-[0.08em] text-[#3A3F44]">{SHEET_HEAD}</div>
      {note && (
        <div className="mt-2 font-serif-tc text-[13px] italic text-[#5B5048]" data-testid="sheet-roche-note">
          {note}
        </div>
      )}
      <div className="mt-2 border-t border-[#2A3036]/25" />
      <div className="mt-1.5 flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-1">
        {rounds.map((r) => {
          const on = kept.includes(r.round)
          return (
            <button
              key={r.round}
              onClick={() => onKeep(r.round)}
              className="group relative flex items-baseline gap-3 px-1.5 py-0 text-left hover:bg-[#2A3036]/[0.05] focus:outline-none focus-visible:bg-[#2A3036]/[0.08]"
              aria-pressed={on}
              data-sheet-row={r.round}
              data-kept={on ? 1 : 0}
            >
              <span className="w-6 shrink-0 text-right font-mono text-[12px] text-[#7B7468]">{r.round}</span>
              <span className="font-serif-tc text-[14px] leading-tight">
                潮 {r.tide}，{callZh(r)}，開出 {r.card}
              </span>
              <span className={`ml-auto font-serif-tc text-[13px] ${r.win ? 'text-[#7A2926]' : 'text-[#4E5A52]'}`}>{r.win ? '奧斯卡贏' : '夫人贏'}</span>
              {on && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="pointer-events-none absolute inset-x-0 -inset-y-[1px] rounded-[50%] border-[1.6px] border-[#4A4C50]/80"
                  style={{ transform: `rotate(${r.round % 2 ? -1.2 : 0.9}deg)` }}
                  data-testid="sheet-circle"
                />
              )}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex justify-end">
        <button className="bg-[#2A3036] px-5 py-1.5 font-serif-tc text-[14px] tracking-[0.2em] text-[#ECE5D4] shadow-[0_2px_6px_rgba(0,0,0,0.25)] hover:bg-[#3A4249] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C89A5B]" autoFocus onClick={onDone} data-testid="sheet-done">
          {SHEET_DONE}
        </button>
      </div>
    </motion.div>
  )
}

export function WashroomPane({
  stage,
  knock,
  rounds,
  kept,
  note,
  onKeep,
  onDone,
}: {
  stage: WashStage
  knock: boolean
  rounds: BlueRound[]
  kept: number[]
  note: string | null
  onKeep: (round: number) => void
  onDone: () => void
}) {
  const dim = stage !== 'room'
  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-[#0B0F14]" data-testid="washroom" data-stage={stage}>
      <motion.img
        src={WASHROOM_SRC}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        initial={{ opacity: 0, scale: 1.03 }}
        animate={{ opacity: 1, scale: 1, filter: dim ? 'brightness(0.32) saturate(0.7)' : 'brightness(1) saturate(1)' }}
        transition={{ opacity: { duration: 0.8 }, scale: { duration: 6 }, filter: { duration: 0.7 } }}
      />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 110px 26px rgba(6,9,13,0.72)' }} />
      <AnimatePresence>
        {knock && (
          <motion.div
            key="knock"
            className="pointer-events-none absolute right-[9%] top-[30%] font-serif-tc text-[34px] tracking-[0.3em] text-[#EFE9DC]"
            style={{ textShadow: '0 2px 14px rgba(0,0,0,0.85)' }}
            initial={{ opacity: 0, x: 6 }}
            animate={{ opacity: [0, 1, 1, 0.9], x: [6, 0, -2, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            data-testid="wash-knock"
          >
            {KNOCK_TEXT}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute inset-0 flex items-center justify-center p-4 [@media(min-width:1700px)_and_(min-height:960px)]:scale-[1.4]">
        <AnimatePresence mode="wait">
          {stage === 'invite' && (
            <motion.div
              key="invite"
              className="flex w-full justify-center"
              initial={{ opacity: 0, x: 80, rotate: 2 }}
              animate={{ opacity: 1, x: 0, rotate: -1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.6, ease: [0.2, 0.8, 0.3, 1] }}
            >
              <InviteCard />
            </motion.div>
          )}
          {stage === 'sheet' && <RecordSheet rounds={rounds} kept={kept} note={note} onKeep={onKeep} onDone={onDone} />}
        </AnimatePresence>
      </div>
    </div>
  )
}
