// DOC-01「提奧多的便條」：Tab 鍵或頂部鈕隨時開關。
import { AnimatePresence, motion } from 'framer-motion'
import { useEngine } from '../engine'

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

出站：五成以上就繞。他知道路。
呼號行李員。他會說他是禮賓。讓他說。

22:04 七號——`

export function TheoNote() {
  const { noteOpen, setNoteOpen } = useEngine()
  const lines = NOTE.split('\n')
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
            aria-label="DOC-01 提奧多的便條"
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
            <div className="h-[28px] font-sans text-xs leading-[28px] tracking-widest text-[#5F463B]">提奧多的便條</div>
            <pre className="whitespace-pre-wrap text-[15px] leading-[28px] font-[inherit]">
              {lines.map((l, i) => {
                                const last = i === lines.length - 1
                return (
                  <div key={i} className="h-[28px]">
                    {last ? (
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
