// 下注列一塊（押退、押平潮、押漲）上的數字：純計算，不碰 React，檢查也直接呼叫這一支。
// 機率和平均只來自她的程式（ToolView）；中了和沒中只來自 settle（桌規）。她的程式沒算的就是 undefined，畫面上空著。
import { settle } from './core'
import type { Kind } from './core'
import type { ToolView } from './tool'

/** 押 kind、潮 t 時押中與沒中各翻出哪一張（只拿來問 settle 桌規怎麼付） */
export const winCard = (kind: Kind, t: number) => (kind === 'UP' ? 9 : kind === 'DOWN' ? 1 : t)
export const loseCard = (kind: Kind) => (kind === 'UP' ? 1 : 9)

export interface BlockNums {
  /** 中的機率（她的程式算的；沒算或跑不動＝undefined） */
  p?: number
  /** 中了拿多少、沒中賠多少（settle；潮不是 2 到 8 或程式跑不動＝null） */
  gain: number | null
  loss: number | null
  /** 平均賺賠（這一注的金額；她的程式沒算＝undefined） */
  avg?: number
}

/**
 * amt＝這一塊照多少錢算（選了或滑到哪一疊籌碼；都沒有＝100）。
 * 程式跑不動時三行都空（錯誤訊息在右邊她的程式那一塊）。
 */
export function blockNums(k: Kind, tool: ToolView, t: number | null, amt: number): BlockNums {
  const validTide = !!t && t > 1 && t < 9
  const err = tool.state === 'error'
  const fresh = tool.state === 'ok'
  const p = fresh ? tool.p[k] : undefined
  /** 第三段寫完、這一注正好是其中一檔：平均改用第三段算的那一檔（跟圖對得上） */
  const stakeAt = fresh && tool.stakes ? tool.stakes.indexOf(amt) : -1
  const ev = stakeAt >= 0 && tool.net?.[k] ? tool.net[k]![stakeAt] : tool.ev[k]
  const avg = !fresh || ev === undefined ? undefined : stakeAt >= 0 && tool.net?.[k] ? ev : (ev * amt) / 100
  const gain = validTide && !err ? settle(k, t!, winCard(k, t!), amt) : null
  const loss = validTide && !err ? settle(k, t!, loseCard(k), amt) : null
  return { p, gain, loss, avg }
}
