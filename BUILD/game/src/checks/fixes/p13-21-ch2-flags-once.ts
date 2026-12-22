/* P13-21：第二章結算只在進場時寫一次 ci_ch2_flags；第六章讀到的領帶跟寫進去的一樣。 */
import { loadCh6Flags } from '../../chapters/ch6/flags'
import { must, same } from '../harness'
import type { Check } from '../harness'

export default [
  {
    name: '修正 P13-21：第二章旗標不跟著 gs.ch2 重存；三種領帶第六章都讀得到，舊存檔沒有領帶時照舊是酒紅',
    run: (ctx) => {
      const src = ctx.file('src/chapters/ch2/Ch2Summary.tsx').replace(/\r\n/g, '\n')
      const at = src.indexOf("localStorage.setItem('ci_ch2_flags'")
      must(at > 0, '找不到寫旗標的那一行')
      must(/^[^\]]*\n  \}, \[\]\)/.test(src.slice(at).replace(/^.*?\n/, '')), '寫旗標的 useEffect 相依陣列不是空的')
      const g = globalThis as unknown as { localStorage?: unknown }
      const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
      let v: string | null = null
      Object.defineProperty(g, 'localStorage', { configurable: true, value: { getItem: (k: string) => (k === 'ci_ch2_flags' ? v : null) } })
      try {
        for (const tie of ['NAVY', 'SELF', 'CRIMSON']) {
          v = JSON.stringify({ sp2Tie: tie })
          same(loadCh6Flags().tie, tie, tie)
        }
        v = '{}'
        same(loadCh6Flags().tie, 'CRIMSON', '沒有領帶欄位')
        v = null
        same(loadCh6Flags().tie, 'CRIMSON', '沒有存檔')
      } finally {
        if (old) Object.defineProperty(globalThis, 'localStorage', old)
        else delete g.localStorage
      }
    },
  },
] as Check[]
