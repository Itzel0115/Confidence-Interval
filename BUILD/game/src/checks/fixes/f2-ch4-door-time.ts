/* F2：第四章結算的上車與關門時刻同一個來源。全部路線組合裡，車門不會比奧斯卡上車還早合上。 */
import { LAST_CAR, clock22, doorClosesAt, harborRun } from '../../chapters/ch4/core'
import type { HarborPolicy } from '../../chapters/ch4/core'
import { must, same } from '../harness'
import type { Check } from '../harness'

export default [
  {
    name: '修正 F2：第四章結算的關門時刻不早於上車時刻；晚到的局不算乾淨上車',
    run: (ctx) => {
      let n = 0
      let late = 0
      let max = 0
      for (let gi = 0; gi <= 8; gi++)
        for (const d1 of ['quay', 'customs'] as const)
          for (const d2 of ['hide', 'go'] as const)
            for (const d3 of ['cross', 'detour'] as const)
              for (const d4 of ['staff', 'public'] as const)
                for (const d5 of ['harbor', 'bell'] as const)
                  for (const d6 of ['canal', 'uphill'] as const)
                    for (let pre_waits = 0; pre_waits <= 3; pre_waits++)
                      for (const rain_ready of [true, false]) {
                        const pol: Partial<HarborPolicy> = { d1, d2, d3, d4, d5, d6, pre_waits, rain_ready }
                        const h = harborRun(0.5 + gi * 0.25, pol)
                        const door = doorClosesAt(h)
                        n += 1
                        max = Math.max(max, h.board)
                        must(clock22(door) >= clock22(h.board), `${clock22(h.board)} 上車，${clock22(door)} 關門 ${JSON.stringify(pol)}`)
                        same(h.on_time, door === LAST_CAR, '準時的局照表定關門，晚到的局等他')
                        if (!h.on_time) {
                          late += 1
                          must(!h.clean, '晚到的局不算乾淨上車')
                        }
                      }
      const sum = ctx.file('src/chapters/ch4/Ch4Summary.tsx')
      must(sum.includes('clock22(doorClosesAt(h))') && !sum.includes('22:41:00'), '結算卡的關門時刻不寫死')
      return `${n} 組，晚到 ${late} 組，最晚 ${clock22(max)} 上車`
    },
  },
] as Check[]
