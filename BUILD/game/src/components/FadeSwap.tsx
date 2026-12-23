// 一次只顯示一個內容：id 換了，舊的先淡出，再換上「當下最新」的內容淡入。
// 不用 AnimatePresence mode="wait"：舊句退場結束的同一刻又換句時，中間那一句會以「已經離場」的狀態掛上去，
// 淡入之後永遠等不到退場完成，後面的句子就都出不來（連按 Space 會遇到）。這裡只靠一個計時器，換得再快也會換到最新的。
import { motion } from 'framer-motion'
import type { TargetAndTransition, Transition } from 'framer-motion'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

export interface FadeItem {
  id: string
  className?: string
  /** 顯示時的樣子（預設完全不透明） */
  show?: TargetAndTransition
  from?: TargetAndTransition
  transition?: Transition
  fit?: string
  node: ReactNode
}

export function FadeSwap({ item, outMs = 200 }: { item: FadeItem; outMs?: number }) {
  const [shownId, setShownId] = useState(item.id)
  const latest = useRef(item)
  const last = useRef(item)
  const leaving = shownId !== item.id
  useLayoutEffect(() => {
    latest.current = item
    if (!leaving) last.current = item
  })
  useEffect(() => {
    if (!leaving) return
    // 淡出期間又換句不重新計時；時間到就換上當下最新的那一句
    const t = window.setTimeout(() => setShownId(latest.current.id), outMs)
    return () => window.clearTimeout(t)
  }, [leaving, shownId, outMs])
  const it = leaving ? last.current : item
  return (
    <motion.div key={shownId} initial={it.from ?? { opacity: 0 }} animate={leaving ? { opacity: 0 } : it.show ?? { opacity: 1 }} transition={it.transition} className={it.className} data-fit={it.fit}>
      {it.node}
    </motion.div>
  )
}
