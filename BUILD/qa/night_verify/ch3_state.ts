/* 給 browser_ch3.py：參考局打到第 10 手的下注與玩家前兩段程式，寫成 JSON。 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MainTable } from '@game/chapters/ch3/core'
import { mainDeck } from '@game/chapters/ch3/data'
import { solution } from '@game/rlab/tasks'
import * as tool from '@game/chapters/ch3/tool'
import { loadTruths } from './common'
export async function main(ctx: any) {
  loadTruths(ctx)
  const s1 = solution(tool.taskTool(1, 7, [2, 3, 4, 3, 4, 4, 3, 4, 4])), code = solution(tool.taskTool(2, 7, [2, 3, 4, 3, 4, 4, 3, 4, 4], s1))
  const t = new MainTable(mainDeck())
  while (t.hand < 10) { t.redrawDead(); const b = t.routine(); t.play(b.kind, b.amt) }
  writeFileSync(join(ctx.out, 'ch3_state.json'), JSON.stringify({ mainHands: t.hands, bank: t.bank, toolCode: code }))
}
