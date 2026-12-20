// 提奧多寫的卡片「牌桌上的 O.」：序幕第 4 格、工作站落在鍵盤上的那張、桌卡筆記的第三頁，三處同一份字（製作人 2026-12-17 定稿）。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect } from 'react'
export const CARD_TITLE = '牌桌上的 O.'
export const CARD_LINES = [
  '他給小費會比該給的多一點。別攔他，那是他在記人。',
  '上了牌桌他會戴戒指。',
  '他說「我有感覺」的時候，請他報一個數字。',
  '他輸了會微笑，贏了會道歉。贏太多的晚上要特別注意他。',
  '他記得每一個發牌員的名字，發牌員也記得他。',
] as const

// ---------------------------------------------------------------- 工作站上的那張卡片
// 進工作站時落在鍵盤上（程式排的紙，不畫新圖）。點開讀完、收起來以後收在螢幕左緣，整章隨時可以再打開。
// 跟頂列「提奧多的便條」是兩樣東西：不搶 Tab 鍵，不合併。

/** 收在螢幕邊的標籤（待審） */
export const CARD_TAB_LABEL = '提奧多的卡片'
/** 讀完收起來的按鈕（待審） */
export const CARD_CLOSE_LABEL = '收起來'

function CardFace({ big = false }: { big?: boolean }) {
  return (
    <div
      className={`paper-sheet text-[#262E36] ${big ? 'w-[min(520px,86vw)] px-7 py-6' : 'w-[230px] px-4 py-3'}`}
      style={{ background: '#EAE2D0', boxShadow: '0 18px 40px rgba(0,0,0,0.6)' }}
    >
      <div className={`font-serif-tc font-bold tracking-[0.2em] ${big ? 'text-[18px]' : 'text-[14px]'}`}>{CARD_TITLE}</div>
      {big ? (
        <ul className="mt-3 space-y-2 font-serif-tc text-[15px] leading-[1.7]" data-testid="theo-card-lines">
          {CARD_LINES.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : (
        <div className="mt-2 space-y-1.5" aria-hidden>
          {[0.92, 0.7, 0.84, 0.6].map((w, i) => (
            <div key={i} className="h-[3px] bg-[#5B473C]/35" style={{ width: `${w * 100}%` }} />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * mode：drop＝剛落在鍵盤上、等她點開；open＝攤開來讀；tab＝收在螢幕左緣（點了再打開）；null＝不顯示。
 * 讀完收起來（open → 收起來）才算讀過；之後的 open 由標籤打開，收起來回到 tab。
 */
export function TheoCardLayer({ mode, onOpen, onClose }: { mode: 'drop' | 'open' | 'tab' | null; onOpen: () => void; onClose: () => void }) {
  const reduced = useReducedMotion()
  useEffect(() => {
    if (mode !== 'open') return
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [mode, onClose])
  return (
    <AnimatePresence>
      {mode === 'drop' && (
        <motion.button
          key="drop"
          className="fixed bottom-[9vh] left-1/2 z-[60] -ml-[115px] cursor-pointer"
          initial={reduced ? { opacity: 0 } : { y: '-70vh', rotate: -18, opacity: 1 }}
          animate={reduced ? { opacity: 1 } : { y: 0, rotate: -4, opacity: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={reduced ? { duration: 0.2 } : { type: 'spring', stiffness: 120, damping: 15, mass: 0.9 }}
          whileHover={{ y: -6, rotate: -2 }}
          onClick={onOpen}
          data-testid="theo-card-drop"
          aria-label={CARD_TITLE}
        >
          <CardFace />
        </motion.button>
      )}
      {mode === 'open' && (
        <motion.div key="open" className="fixed inset-0 z-[70] flex items-center justify-center bg-[#080D12]/72" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} data-testid="theo-card-open">
          <motion.div className="flex flex-col items-end gap-3" initial={{ y: 14, rotate: -2 }} animate={{ y: 0, rotate: -1 }} transition={{ duration: 0.3 }}>
            <CardFace big />
            <button className="bg-[#1C2731] px-5 py-2 font-serif-tc text-[13px] tracking-[0.18em] text-[#EFE9DC] hover:bg-[#273644]" onClick={onClose} autoFocus data-testid="theo-card-close">
              {CARD_CLOSE_LABEL}
            </button>
          </motion.div>
        </motion.div>
      )}
      {mode === 'tab' && (
        <motion.button
          key="tab"
          className="fixed left-0 top-[58%] z-[55] -translate-y-1/2 bg-[#E2DAC9] px-[2px] py-2.5 font-serif-tc text-[11px] leading-[1.15] tracking-[0.2em] text-[#262E36] shadow-[0_6px_16px_rgba(0,0,0,0.5)] hover:bg-[#EEE6D6]"
          style={{ writingMode: 'vertical-rl' }}
          initial={{ x: -40 }}
          animate={{ x: 0 }}
          exit={{ x: -40 }}
          onClick={onOpen}
          data-testid="theo-card-tab"
        >
          {CARD_TAB_LABEL}
        </motion.button>
      )}
    </AnimatePresence>
  )
}
