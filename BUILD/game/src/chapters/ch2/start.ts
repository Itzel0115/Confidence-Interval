// CH2 入口：首頁檔案室「貳・行李員」與 CH1 結算卡「繼續下一章」共用。
import { useCallback } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { ch2Env, describeCh2, hasSp2 } from './data'

export interface Ch1Flags {
  wrongFirst?: boolean
  tookCoat?: boolean
}

const CH1_FLAGS_KEY = 'ci_ch1_flags'

/** CH1 結算卡寫入：之後從檔案室直接進 CH2 也能讀回 */
export function saveCh1Flags(f: Ch1Flags) {
  try {
    localStorage.setItem(CH1_FLAGS_KEY, JSON.stringify({ wrongFirst: !!f.wrongFirst, tookCoat: !!f.tookCoat }))
  } catch {
    /* private mode */
  }
}

export function loadCh1Flags(): Ch1Flags | null {
  try {
    const raw = localStorage.getItem(CH1_FLAGS_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Ch1Flags
    return { wrongFirst: !!v.wrongFirst, tookCoat: !!v.tookCoat }
  } catch {
    return null
  }
}

/** 換章：清空引擎狀態與 R 直譯器（CH1、CH2 互不污染），帶入 CH1 旗標（沒給就讀 localStorage），進入 CH2 序幕。 */
export function useStartCh2() {
  const eng = useEngine()
  const lab = useRLab()
  return useCallback(
    async (flags?: Ch1Flags) => {
      if (!hasSp2()) return false
      await audio.unlock()
      const f = flags ?? loadCh1Flags()
      eng.reset()
      lab.resetEnv(ch2Env(), { describe: describeCh2 })
      eng.patch({ wrongFirst: !!f?.wrongFirst, tookCoat: !!f?.tookCoat, ch1Known: !!f, phase: 'CH2_OPENING' })
      return true
    },
    [eng, lab],
  )
}
