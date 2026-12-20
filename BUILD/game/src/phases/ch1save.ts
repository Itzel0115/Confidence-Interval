// CH1 中途存檔：玩家對奧斯卡下完「幾點離開柱子」的指令、月台查證開始的那一刻存一次。
// 重新整理或關掉瀏覽器後，從檔案室第壹號卷宗「接著上次的月台」回到月台查證的起點（21:59:40）：
// 指令、她最後一次查的條件、R 環境（她的查詢與月台起點）與匯出段落都接得回來。
import { useCallback } from 'react'
import { audio } from '../audio/AudioManager'
import { useEngine } from '../engine'
import { LEAVE_AT, PLANS, TRAM_PLAN } from '../logic/tram'
import type { LeavePlan, TramQuery } from '../logic/tram'
import { clockLabel } from '../logic/sp1'
import { useRLab } from '../rlab/RLab'
import { BASELINE_BRIEF, initialEnv, platformBaseline, runTramQuery } from '../rlab/tasks'
import type { LogChunk } from '../rlab/tasks'

export interface Ch1Checkpoint {
  v: 1
  plan: LeavePlan
  query: TramQuery | null
  /** 她最後一次送出的 tram_log 查詢（接續時重跑回環境，不重複寫進匯出） */
  code: string
  rlog: LogChunk[]
  savedAt: string
}
const KEY = 'ci_ch1_checkpoint'

export function saveCh1Checkpoint(c: Omit<Ch1Checkpoint, 'v' | 'savedAt'>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, ...c, savedAt: new Date().toISOString() }))
  } catch {
    /* private mode */
  }
}
export function loadCh1Checkpoint(): Ch1Checkpoint | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as Ch1Checkpoint
    if (!c || c.v !== 1 || !PLANS.includes(c.plan) || typeof c.code !== 'string' || !Array.isArray(c.rlog)) return null
    return c
  } catch {
    return null
  }
}
export function clearCh1Checkpoint() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* private mode */
  }
}
/** 檔案室按鈕上的說明 */
export const describeCh1Checkpoint = (c: Ch1Checkpoint) => `${clockLabel(LEAVE_AT[c.plan])} 離開柱子`

/** 從存檔回到月台查證的起點。沒有存檔回傳 false。 */
export function useResumeCh1() {
  const eng = useEngine()
  const lab = useRLab()
  return useCallback(async () => {
    const cp = loadCh1Checkpoint()
    if (!cp) return false
    await audio.unlock()
    audio.setRain('indoor')
    eng.reset()
    lab.resetEnv(initialEnv(eng.truth))
    if (cp.code.trim()) lab.exec(cp.code, '', { record: false, quiet: true })
    lab.exec(platformBaseline(), '', { record: false, quiet: true })
    lab.loadLog(cp.rlog)
    // 查詢的條件以她送出的那一段程式為準（重新讀一次）；讀不出來才用存檔裡記的那一份
    const again = cp.code.trim() ? runTramQuery(eng.truth, cp.code) : null
    lab.setBrief(BASELINE_BRIEF)
    eng.patch({
      phase: 'PLATFORM_ASSESS',
      bootStage: 4,
      panel: 'il_sp1_01_platform',
      leftMode: 'platform',
      acquired: ['E1'],
      shownAcq: ['E1'],
      clockS: TRAM_PLAN.assessStartS,
      leavePlan: cp.plan,
      tramQuery: again?.ok ? again.q : cp.query,
    })
    return true
  }, [eng, lab])
}
