// CH4 入口：首頁檔案室「肆・兩位阿爾托博士」與 CH3 結算卡「繼續下一章」共用。
import { useCallback } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { loadCh1Flags } from '../ch2/start'
import type { Habit } from './core'
import { ch4Env, describeCh4, hasSp4 } from './data'

export interface Ch3FlagsIn {
  reached20k?: boolean
  vdbSuspicion?: number
  rapport?: number
  blueNet?: number
}
export interface Ch4Flags {
  capture: 'FULL' | 'PARTIAL'
  capturedRows: number
  exitMargin: 0 | 1 | 2
  carDamage: 0 | 1 | 2 | 3
  rapport: number
  rocheGuardsNoticed: boolean
  askedSevenFeatures: boolean
  rainSecondAdjust: boolean
  habit: Habit
  /** 船尾樓梯（22:00）是誰決定的。選「讓奧斯卡自己選」是 OSCAR；舊存檔沒有這一欄，讀的時候當成 ADA（readStairDecidedBy） */
  stairDecidedBy: 'ADA' | 'OSCAR'
}

const CH2_FLAGS_KEY = 'ci_ch2_flags'
const CH3_FLAGS_KEY = 'ci_ch3_flags'

/** 只讀 CH2 的領帶旗標（不經過 ch3 模組，避免章節分包互相依賴） */
function loadTie(): 'CRIMSON' | 'NAVY' | 'SELF' | null {
  try {
    const raw = localStorage.getItem(CH2_FLAGS_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as { sp2Tie?: string }
    return v.sp2Tie === 'NAVY' || v.sp2Tie === 'SELF' ? v.sp2Tie : 'CRIMSON'
  } catch {
    return null
  }
}
const CH4_FLAGS_KEY = 'ci_ch4_flags'

export function loadCh3Flags(): Ch3FlagsIn | null {
  try {
    const raw = localStorage.getItem(CH3_FLAGS_KEY)
    return raw ? (JSON.parse(raw) as Ch3FlagsIn) : null
  } catch {
    return null
  }
}
export function saveCh4Flags(f: Ch4Flags) {
  try {
    localStorage.setItem(CH4_FLAGS_KEY, JSON.stringify(f))
  } catch {
    /* private mode */
  }
}

/** 讀 ci_ch4_flags 的「誰決定的」：沒有這一欄（舊存檔）或值不對，一律當成艾達 */
export function readStairDecidedBy(f: Record<string, unknown> | null | undefined): 'ADA' | 'OSCAR' {
  return f?.stairDecidedBy === 'OSCAR' ? 'OSCAR' : 'ADA'
}

const susp = (v: unknown): 0 | 1 | 2 | 3 => (v === 0 || v === 1 || v === 2 || v === 3 ? v : 2)

/** 換章：清空引擎狀態與 R 直譯器，帶入 CH3／CH2 旗標（沒給就讀 localStorage），進入 CH4 序幕。 */
export function useStartCh4() {
  const eng = useEngine()
  const lab = useRLab()
  return useCallback(
    async (flags?: Ch3FlagsIn, tie?: 'CRIMSON' | 'NAVY' | 'SELF') => {
      if (!hasSp4()) return false
      await audio.unlock()
      const f3 = flags ?? loadCh3Flags()
      const t2 = loadTie()
      const ch1 = loadCh1Flags()
      eng.reset()
      lab.resetEnv(ch4Env(), { describe: describeCh4 })
      eng.patch((g) => ({
        wrongFirst: !!ch1?.wrongFirst,
        tookCoat: !!ch1?.tookCoat,
        ch1Known: !!ch1,
        ch4: {
          ...g.ch4,
          tie: tie ?? t2 ?? 'CRIMSON',
          vdbSusp: susp(f3?.vdbSuspicion),
          rapportIn: typeof f3?.rapport === 'number' ? f3.rapport : 2,
          reached20k: !!f3?.reached20k,
          blueNet: typeof f3?.blueNet === 'number' ? f3.blueNet : 0,
        },
        phase: 'CH4_OPENING',
      }))
      return true
    },
    [eng, lab],
  )
}
