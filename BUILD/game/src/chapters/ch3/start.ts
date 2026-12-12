// CH3 入口：首頁檔案室「參・潮線」與 CH2 結算卡「繼續下一章」共用。
import { useCallback } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine } from '../../engine'
import type { Ch3State } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { loadCh1Flags } from '../ch2/start'
import { ch3Env, describeCh3, hasSp3 } from './data'
import type { BlueRound, MainHand } from './core'

export interface Ch2Flags {
  sp2Tie?: 'CRIMSON' | 'NAVY' | 'SELF'
  partnerCard?: { lying: number; nervous: number; gut: number }
}
export interface Ch3Flags {
  reached20k: boolean
  flaggedLuck: boolean
  vdbSuspicion: 0 | 1 | 2 | 3
  rapport: number
  blueNet: number
}

const CH2_FLAGS_KEY = 'ci_ch2_flags'
const CH3_FLAGS_KEY = 'ci_ch3_flags'
const DEFAULT_PARTNER = { lying: 4, nervous: 1.5, gut: 1 }

export function loadCh2Flags(): Ch2Flags | null {
  try {
    const raw = localStorage.getItem(CH2_FLAGS_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Ch2Flags
    const tie = v.sp2Tie === 'NAVY' || v.sp2Tie === 'SELF' ? v.sp2Tie : 'CRIMSON'
    const pc = v.partnerCard && typeof v.partnerCard.nervous === 'number' ? v.partnerCard : DEFAULT_PARTNER
    return { sp2Tie: tie, partnerCard: pc }
  } catch {
    return null
  }
}

export function saveCh3Flags(f: Ch3Flags) {
  try {
    localStorage.setItem(CH3_FLAGS_KEY, JSON.stringify(f))
  } catch {
    /* private mode */
  }
}

/** 換章：清空引擎狀態與 R 直譯器，帶入 CH2 旗標（沒給就讀 localStorage），進入 CH3 序幕。 */
export function useStartCh3() {
  const eng = useEngine()
  const lab = useRLab()
  return useCallback(
    async (flags?: Ch2Flags) => {
      if (!hasSp3()) return false
      await audio.unlock()
      const f = flags ?? loadCh2Flags()
      const ch1 = loadCh1Flags()
      eng.reset()
      lab.resetEnv(ch3Env(), { describe: describeCh3 })
      eng.patch((g) => ({
        wrongFirst: !!ch1?.wrongFirst,
        tookCoat: !!ch1?.tookCoat,
        ch1Known: !!ch1,
        ch3: { ...g.ch3, tie: f?.sp2Tie ?? 'CRIMSON', partner: f?.partnerCard ?? DEFAULT_PARTNER },
        phase: 'CH3_OPENING',
      }))
      return true
    },
    [eng, lab],
  )
}

export type { Ch3State, MainHand, BlueRound }
