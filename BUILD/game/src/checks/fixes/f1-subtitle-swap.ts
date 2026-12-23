import { must } from '../harness'
import type { Check } from '../harness'

export default [
  {
    name: '修正 F1：工作站底部字幕不用 AnimatePresence mode="wait"，換句走 FadeSwap（連按 Space 不會停在舊句子）',
    run: (ctx) => {
      const c = ctx.file('src/components/Comms.tsx')
      const cinema = c.slice(c.indexOf("if (variant === 'cinema')"), c.indexOf("if (variant === 'overlay')"))
      must(cinema.length > 200 && cinema.includes('<FadeSwap'), '底部字幕用 FadeSwap')
      must(!cinema.includes('AnimatePresence'), '底部字幕不再用 AnimatePresence')
      const f = ctx.file('src/components/FadeSwap.tsx')
      must(f.includes('setShownId(latest.current.id)') && /\[leaving, shownId, outMs\]/.test(f), '時間到換上當下最新的一句，淡出期間換句不重新計時')
    },
  },
] as Check[]
