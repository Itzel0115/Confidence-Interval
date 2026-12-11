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

/** 換章：清空引擎狀態與 R 直譯器（CH1、CH2 互不污染），帶入 CH1 旗標，進入 CH2 序幕。 */
export function useStartCh2() {
  const eng = useEngine()
  const lab = useRLab()
  return useCallback(
    async (flags?: Ch1Flags) => {
      if (!hasSp2()) return false
      await audio.unlock()
      eng.reset()
      lab.resetEnv(ch2Env(), { describe: describeCh2 })
      eng.patch({ wrongFirst: !!flags?.wrongFirst, tookCoat: !!flags?.tookCoat, phase: 'CH2_OPENING' })
      return true
    },
    [eng, lab],
  )
}
