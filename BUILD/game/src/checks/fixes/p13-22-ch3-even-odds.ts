/* P13-22、P13-23：藍廳兩邊同率時不說「我喊的是勝率低的那一邊」；高低交替喊的時候不說「一直」。 */
import { BlueTable, blueLinesAfter } from '../../chapters/ch3/core'
import type { BlueRound, Card } from '../../chapters/ch3/core'
import { must, same } from '../harness'
import type { Check } from '../harness'

const rd = (round: number, win: boolean, lose: boolean, tide = 5, counts?: number[]): BlueRound => ({ round, win, intent: lose ? 'LOSE' : 'WIN', susp: 0, pCall: 0.35, timeout: false, tide, counts }) as BlueRound
const EVEN = [4, 4, 4, 4, 3, 4, 4, 4, 4]
const LOW = [4, 4, 4, 4, 3, 4, 4, 4, 1]
const said = (rs: BlueRound[]) => rs.flatMap((_, i) => blueLinesAfter(rs, i + 1).map((id) => `${i + 1}:${id}`))
export default [
  {
    name: '修正 P13-22／23：同率的一手不播 060W，也不算進 068；一直喊低的那一邊照舊在第三次贏時播 068',
    run: (ctx) => {
      must(!said([rd(1, true, true, 5, EVEN)]).includes('1:CH3_060W'), '同率還在播 060W')
      must(said([rd(1, true, true, 5, LOW)]).includes('1:CH3_060W'), '真的喊低的那一邊沒播 060W')
      const all = [1, 2, 3, 4].map((i) => rd(i, true, true, 5, LOW))
      same(said(all).filter((x) => x.includes('068')), ['3:CH3_068'], '一直喊低')
      const alt = Array.from({ length: 12 }, (_, i) => rd(i + 1, true, i % 2 === 0, 5, LOW))
      same(said(alt).filter((x) => x.includes('068')), [], '高低交替')
      // 真的牌盒：第 1 手同率，喊退
      const deck = (JSON.parse(ctx.file('public/data/sp3_truth.json')) as { decks: { blue: [number, string][] } }).decks.blue.map(([r, s]) => ({ r, s }) as Card)
      const b = new BlueTable(deck)
      b.redrawDead()
      const s = b.sides()
      if (s.up.w === s.dn.w) for (const call of ['UP', 'DOWN'] as const) {
        const t = new BlueTable(deck)
        t.redrawDead()
        t.play(call)
        must(!blueLinesAfter(t.rounds, 1).includes('CH3_060W'), `第 1 手喊 ${call} 播了 060W`)
      }
      return `第 1 手 ${s.up.w}／${s.dn.w}`
    },
  },
] as Check[]
