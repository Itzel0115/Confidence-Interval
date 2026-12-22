/* P46-03：船內攝影機的台詞跟剖面圖同一件事：誰在畫面裡，就說誰；沒有人就說沒有人。 */
import { camLine } from '../../chapters/ch4/briefFlow'
import { camSeen } from '../../chapters/ch4/core'
import { must } from '../harness'
import type { Check } from '../harness'

const SAYS: Record<string, string[]> = { CH4_098_CAM: ['glove'], CH4_098_CASINO: ['scarf'], CH4_098_SIX: [], CH4_098_SIX_GLOVE: ['glove'], CH4_098_SIX_FLAT: ['flat'], CH4_098_CAM_NONE: [], CH4_098_CASINO_NONE: [] }
const BASE: Record<string, string> = { gangway: 'CH4_098_CAM', casino: 'CH4_098_CASINO', cam6: 'CH4_098_SIX' }
export default [
  {
    name: '修正 P46-03：船內三支攝影機在每一個決定點，台詞點到的人都在畫面裡；說「沒有追兵」時畫面裡真的沒有',
    run: (ctx) => {
      const ids = new Set((JSON.parse(ctx.file('public/data/ch4_script.json')) as { lines: { id: string }[] }).lines.map((l) => l.id))
      let n = 0
      for (const m of [0, 1, 2]) for (const st of [3, 4, 10]) for (const cam of ['gangway', 'casino', 'cam6']) {
        const id = camLine(cam, st, m) ?? BASE[cam]
        must(ids.has(id), `${id} 不在劇本`)
        const seen = Object.entries(camSeen(cam, st, m)).filter(([, v]) => v).map(([k]) => k)
        for (const w of SAYS[id]) must(seen.includes(w), `${cam} 第 ${st} 步：${id} 說有 ${w}，畫面是 ${seen}`)
        if (!SAYS[id].length) must(!seen.length, `${cam} 第 ${st} 步：${id} 說沒有人，畫面是 ${seen}`)
        n += 1
      }
      return `${n} 種`
    },
  },
] as Check[]
