/* CH5 中途存檔（ci_ch5_checkpoint）：每一幕開始時寫一次，重新整理後可從該幕接續。
   存的是：到第幾幕、本局紀錄（run）、通訊鍵狀態、接續前已完成的 R 段落（匯出 .R 用）、以及當時用的是哪一份藍廳紀錄。
   藍廳紀錄換了（例如玩家回去重打第三章）就不接續，避免拿舊牌局的結論接新牌局。
   開發用示範局（origin＝demo-qa）一律不讀、不寫、不清這份存檔：玩家自己的進度不會被示範資料蓋掉。 */
import type { LogChunk } from '../../rlab/tasks'
import type { Ch5Run } from './grade'
import type { Ch5Replay } from './investigation'

export type TellState = 'hidden' | 'armed' | 'early' | 'mid'
export interface Ch5Checkpoint {
  v: 1
  /** 從第幾幕開始（2 樓下的車、3 藍廳與天平、4 反下毒決議） */
  act: 2 | 3 | 4
  run: Ch5Run
  tell: TellState
  chunks: LogChunk[]
  replaySig: string
  savedAt: string
}
export const CH5_CHECKPOINT_KEY = 'ci_ch5_checkpoint'
export const ACT_ZH: Record<number, string> = { 2: '貳 樓下的車', 3: '參 芬克的審查', 4: '肆 四點的會' }

export const replaySig = (r: Ch5Replay) => `${r.origin}:${r.data.blue.map((h) => `${h.call[0]}${h.card}${h.result}${h.kept ? 'k' : ''}`).join('')}`

/** 這份藍廳資料能不能碰玩家的存檔（中途存檔與跨章旗標） */
export const writesSaves = (r: Ch5Replay) => r.origin !== 'demo-qa'

export function loadCheckpoint(r: Ch5Replay): Ch5Checkpoint | null {
  if (!writesSaves(r)) return null
  try {
    const raw = localStorage.getItem(CH5_CHECKPOINT_KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as Ch5Checkpoint
    if (!c || c.v !== 1 || ![2, 3, 4].includes(c.act) || !c.run || typeof c.run !== 'object') return null
    if (c.replaySig !== replaySig(r)) return null
    return { ...c, chunks: Array.isArray(c.chunks) ? c.chunks : [] }
  } catch {
    return null
  }
}
export function saveCheckpoint(c: Omit<Ch5Checkpoint, 'v' | 'savedAt'>, r: Ch5Replay) {
  if (!writesSaves(r)) return
  try {
    localStorage.setItem(CH5_CHECKPOINT_KEY, JSON.stringify({ ...c, v: 1, savedAt: new Date().toISOString() }))
  } catch {
    /* 私密模式：略過 */
  }
}
export function clearCheckpoint(r: Ch5Replay) {
  if (!writesSaves(r)) return
  try {
    localStorage.removeItem(CH5_CHECKPOINT_KEY)
  } catch {
    /* 私密模式：略過 */
  }
}

/* 接續前就完成的 R 段落：結算卡匯出 sp5_session.R 時接在本次開機的段落前面 */
let PRIOR: LogChunk[] = []
export const setPriorChunks = (c: LogChunk[]) => {
  PRIOR = c
}
export const priorChunks = () => PRIOR
