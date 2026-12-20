// 場六的亂數：二十面骰真的擲、她守哪個門與攔不攔得到真的抽；開發與檢查用 ?ch6r3=骰子,v3,u3 指定。
// 算法照舊（dieExit、herR3Block、R_WIN），這裡只把「從哪裡拿亂數」與「被攔以後走哪條路」抽成純函數。
import type { Exit3, ExitRoute } from './core'
import { EXIT_IDX, herR3Block } from './core'

export interface R3Override {
  die?: number
  v3?: number
  u3?: number
}
/** 解析網址的 ?ch6r3=骰子,v3,u3（骰子 1–20，v3、u3 在 [0, 1)）；不合法的欄位當作沒給 */
export function parseR3Override(search: string): R3Override {
  const raw = new URLSearchParams(search).get('ch6r3')
  if (!raw) return {}
  const [d, v, u] = raw.split(',').map((x) => Number(x))
  const ok01 = (x: number) => Number.isFinite(x) && x >= 0 && x < 1
  return { die: Number.isInteger(d) && d >= 1 && d <= 20 ? d : undefined, v3: ok01(v) ? v : undefined, u3: ok01(u) ? u : undefined }
}
/** 一次真的擲：勾了「擲到 19、20 重擲」就只會出 1 到 18 */
export const rollDie = (reroll: boolean, rnd: () => number = Math.random) => 1 + Math.floor(rnd() * (reroll ? 18 : 20))
/** 指定的骰子在勾了重擲時若是 19、20 就不用（照真的擲） */
export const pickDie = (ov: R3Override, reroll: boolean, rnd: () => number = Math.random) => (ov.die !== undefined && (!reroll || ov.die <= 18) ? ov.die : rollDie(reroll, rnd))
/** 第三回合：她守哪個門（b3）、奧斯卡走的門有沒有被攔（守住的門八成、沒守的門照來不及的機會） */
export function r3Outcome(exit: Exit3, v3: number, u3: number, qHer: number[], rr: number[]): { b3: Exit3; fail3: boolean } {
  const b3 = herR3Block(v3, qHer)
  return { b3, fail3: exit === b3 ? u3 < 0.8 : u3 < rr[EXIT_IDX[exit]] }
}
/** 被攔以後：前門或補給門被攔，范德堡夫人的小艇出手；引水梯被攔就游上九號碼頭 */
export function exitRouteOf(exit: Exit3, fail3: boolean): ExitRoute {
  if (!fail3) return ({ '3A': 'FRONT_DOOR', '3B': 'SUPPLY_DOOR', '3C': 'PILOT_LADDER' } as const)[exit]
  return exit !== '3C' ? 'VDB_LAUNCH' : 'SWIM'
}
