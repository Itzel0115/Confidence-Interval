/* B01：第三段不留 win_pay 這個名字，過關後每一手照樣重跑得動。 */
import { evalTool, taskTool, V3_AFTER } from '../../chapters/ch3/tool'
import { must, near, same } from '../harness'
import type { Check } from '../harness'
import { afterError } from './_util'

const HEAD =
  'up_cards <- ranks > tide\np_up <- sum(remain[up_cards]) / sum(remain)\np_down <- sum(remain[ranks < tide]) / sum(remain)\np_tie <- remain[tide] / sum(remain)\nev_up <- p_up * net_up[tide] - p_down * 100 - p_tie * 50\nev_down <- p_down * net_down[tide] - p_up * 100 - p_tie * 50\n'
const PAY = 'floor(stakes * (tide - 1) / (10 * (9 - tide))) * 10'
const rest = (pay: string) => `up_times <- (1 + ${pay} / bank)^p_up * (1 - stakes / 2 / bank)^p_tie * (1 - stakes / bank)^p_down\nbest <- stakes[which.max(up_times)]`
export default [
  {
    name: '修正 B01：第三段把賠付一行算完（沒有 win_pay），過關後每一手的三塊下注數字照算',
    run: () => {
      const remain = [2, 3, 4, 2, 3, 2, 3, 4, 3]
      const money = { bank: 5000, hand: 12 }
      const own = HEAD + rest(PAY)
      const tpl = HEAD + `win_pay <- ${PAY}\n` + rest('win_pay')
      must(!V3_AFTER.includes('win_pay'), '自動接上的部分還在用玩家的 win_pay')
      const t = taskTool(3, 6, remain, HEAD, money)
      same(afterError(t, own, new Map(t.freshVars)), '', '收尾')
      const a = evalTool(own, 6, remain, money)
      const b = evalTool(tpl, 6, remain, money)
      same(a.state, 'ok', '重跑狀態')
      same(JSON.stringify(a), JSON.stringify(b), '兩種寫法的數字')
      near(a.p.UP ?? -1, 10 / 26, '押漲的機率')
    },
  },
] as Check[]
