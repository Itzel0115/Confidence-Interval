// DOC-01「提奧多的便條」：Tab 鍵或頂部鈕隨時開關。
// CH2 起預設顯示《紅隼簡報・今晚行動備忘》（隨劇情進度補上），可切回 11/19 提奧多便條。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { useEngine } from '../engine'
import type { GS } from '../engine'

const NOTE = `11/19（四）　鐘樓站 3號月台
7號往港區　22:04（門開40秒）
目標：賭場派來交貨的內部人員（暗號：手拿摺成三折的報紙）。
線報：賭場的人。發牌員？
東西是「試用品」。不知道是什麼。不要讓他帶上車。

O 會自己先講他看到的。
　「在說謊」——聽。
　「很緊張」——聽一半。
　「我就是知道」——叫他再看一次。

可以叫的：
　閘口攝影機（米洛，一分鐘）
　　港區那側進站的，很多是碼頭跟賭場的人。
　鞋（O，一分鐘）
　　他看鞋很準。看得出在哪上班，看不出是誰。
　丟籌碼（O，一分半）
　　發牌員聽到籌碼落地一定會看。要靠很近。
　　他口袋那枚是金錨的五十，客人給的，他不會去換。

出站：交貨那天，四次有一次會被跟。
　五成以上就繞。他知道路。
外勤：奧斯卡（前安布拉飯店首席禮賓）。

22:04 七號車`

/** CH2 備忘：只寫玩家此刻已經知道的事（不爆雷） */
function ch2Memo(gs: GS): string {
  const c = gs.ch2
  const out = [
    '紅隼簡報（記憶卡印出：簡報＋價目表）',
    '　宣稱：辨識準確率 93%（抓到自己人的比例）',
    '　　　　無辜旅客只誤標 0.2%（誤報率）',
    '　試行：本市港口，一週約 3,500 名商務客',
    '　附錄：12 週名單長度',
    '　　11、14、16、12、15、13、10、17、13、14、12、15',
    '　價目表：完整授權僅售一份，週日私人場合說明',
    '',
  ]
  if (c.reply) out.push('給處長：「' + (c.reply === 'B' ? '十個裡抓得到九個' : '每週十四個名字，一半是我們的人') + '」')
  out.push('今晚')
  if (c.wall) {
    out.push('　子午線號・九號碼頭（羅許的船）')
    out.push('　週日船長晚宴＝？（米洛）')
  } else out.push('　處長在簡報桌等一句話')
  if (c.partnerCard) {
    out.push('　21:10 登船・藍廳贏晚宴邀請卡')
    out.push('　判讀卡：說謊 ×4・緊張 ×1.5・直覺 ×1')
  }
  return out.join('\n')
}

export function TheoNote() {
  const { noteOpen, setNoteOpen, gs } = useEngine()
  const isCh2 = gs.phase.startsWith('CH2_')
  const [doc, setDoc] = useState<'memo' | 'theo'>('theo')
  useEffect(() => {
    if (noteOpen) setDoc(isCh2 ? 'memo' : 'theo')
  }, [noteOpen, isCh2])
  const showMemo = isCh2 && doc === 'memo'
  const lines = (showMemo ? ch2Memo(gs) : NOTE).split('\n')
  return (
    <AnimatePresence>
      {noteOpen && (
        <motion.div
          key="note"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17222C]/70"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setNoteOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-label={showMemo ? '紅隼簡報・今晚行動備忘' : '提奧多的便條'}
            data-testid="theo-note"
            data-doc={showMemo ? 'memo' : 'theo'}
            className="relative w-[min(560px,92vw)] max-h-[86vh] overflow-auto px-8 pb-7 shadow-2xl"
            style={{
              background: 'repeating-linear-gradient(#e2dccd 0 27px, #bfb7a6 27px 28px)',
              backgroundAttachment: 'local',
              paddingTop: 28,
              color: '#25303a',
              fontFamily: '"Kaiti TC","DFKai-SB","BiauKai","Noto Serif TC",serif',
            }}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute left-6 top-0 bottom-0 w-px bg-[#6B2F2C]/40" />
            <div className="flex h-[28px] items-center gap-3 font-sans text-xs leading-[28px] tracking-widest text-[#5F463B]">
              {isCh2 ? (
                ([
                  ['memo', '紅隼簡報・今晚行動備忘'],
                  ['theo', '11/19 提奧多便條'],
                ] as const).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => {
                      if (doc !== k) audio.paperFlip()
                      setDoc(k)
                    }}
                    className={`tracking-widest ${doc === k ? 'font-bold text-[#25303a] underline decoration-[#6B2F2C] decoration-2 underline-offset-4' : 'text-[#7A6A5C] hover:text-[#25303a]'}`}
                    data-testid={`note-tab-${k}`}
                  >
                    {label}
                  </button>
                ))
              ) : (
                <span>提奧多的便條</span>
              )}
            </div>
            <pre className="whitespace-pre-wrap text-[15px] leading-[28px] font-[inherit]">
              {lines.map((l, i) => {
                                const last = i === lines.length - 1
                return (
                  <div key={i} className="min-h-[28px]">
                    {last && !showMemo ? (
                      <span>
                        22:04 七號
                        <span className="inline-block align-middle ml-1 h-px w-40 bg-[#25303a] origin-left rotate-[8deg]" />
                      </span>
                    ) : (
                      l || ' '
                    )}
                  </div>
                )
              })}
            </pre>
            <div className="h-[28px] text-right font-sans text-xs leading-[28px] text-[#5F463B]">按 Tab、Esc 或點外側關閉</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
