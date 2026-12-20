// CH3 入口：首頁檔案室「參・潮線」與 CH2 結算卡「繼續下一章」共用。
import { useCallback } from 'react'
import { audio } from '../../audio/AudioManager'
import { initialCh3, useEngine } from '../../engine'
import type { Ch3State } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import type { LogChunk } from '../../rlab/tasks'
import { loadCh1Flags } from '../ch2/start'
import { ch3Env, describeCh3, hasSp3 } from './data'
import type { BlueRound, MainHand } from './core'

export interface Ch2Flags {
  sp2Tie?: 'CRIMSON' | 'NAVY' | 'SELF'
  partnerCard?: { lying: number; nervous: number; gut: number }
}
export interface Ch3Flags {
  reached20k: boolean
  /** 舊欄位（第一輪「標記勝率異常」）：第二輪起等於「有沒有留著任何一手」；逐手內容在 ci_ch3_replay */
  flaggedLuck: boolean
  /** 玩家在藍廳留著的回合 */
  keptHands?: number[]
  vdbSuspicion: 0 | 1 | 2 | 3
  rapport: number
  blueNet: number
  /** 藍廳有沒有問過努兒（第五章用；舊存檔沒有這一欄，當成沒問過） */
  askedNoor?: boolean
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

// ----------------------------------------------------------------- 中途存檔
// 每打完一手就存：整份第三章狀態（含逐手下注，固定牌盒下可原樣重打回同一個牌面）與所在場景。
// 重新整理或關掉瀏覽器後，從檔案室「接著上次的牌桌」回到同一手。
export type Ch3SavePhase = 'CH3_WS_MAIN' | 'CH3_CORRIDOR' | 'CH3_WS_BLUE' | 'CH3_HUB_EPILOGUE'
export interface Ch3Checkpoint {
  v: 1
  phase: Ch3SavePhase
  ch3: Ch3State
  /** 到存檔為止累積的 R 匯出段落（接續後 .R 匯出才完整） */
  rlog?: LogChunk[]
  savedAt: string
}
const CH3_CHECKPOINT_KEY = 'ci_ch3_checkpoint'
/** 匯出段落只增不減：讀檔後終端還沒把舊段落放回來的那一瞬間存檔，不可以把已存的段落洗掉 */
const keepLonger = (now: LogChunk[] | undefined, prev: LogChunk[] | undefined): LogChunk[] => (now && now.length >= (prev?.length ?? 0) ? now : (prev ?? []))
export function saveCh3Checkpoint(phase: Ch3SavePhase, ch3: Ch3State, rlog?: LogChunk[]) {
  try {
    localStorage.setItem(CH3_CHECKPOINT_KEY, JSON.stringify({ v: 1, phase, ch3, rlog: keepLonger(rlog, loadCh3Checkpoint()?.rlog), savedAt: new Date().toISOString() }))
  } catch {
    /* private mode */
  }
}
export function loadCh3Checkpoint(): Ch3Checkpoint | null {
  try {
    const raw = localStorage.getItem(CH3_CHECKPOINT_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Ch3Checkpoint
    if (!v || v.v !== 1 || !v.ch3 || !Array.isArray(v.ch3.mainHands) || !Array.isArray(v.ch3.blueRounds)) return null
    if (!['CH3_WS_MAIN', 'CH3_CORRIDOR', 'CH3_WS_BLUE', 'CH3_HUB_EPILOGUE'].includes(v.phase)) return null
    return v
  } catch {
    return null
  }
}
/**
 * 讀檔時補上第二輪新增的欄位。44d04fb 以前的存檔沒有這些欄位：已經打過示範兩手（或已經不在主賭廳）就當作卡片讀過、示範結束，
 * 其餘照預設值（第 4 手的數字、門口加註都是「沒有」）。
 */
export function normalizeCh3(c: Partial<Ch3State>, phase: Ch3SavePhase): Ch3State {
  const base = initialCh3()
  const hands = Array.isArray(c.mainHands) ? c.mainHands.length : 0
  const past = phase !== 'CH3_WS_MAIN' || hands >= 2
  // 上一版（44d04fb）存在第一手打完的檔：示範第一手已經開過，登船、選桌、規則與第一手的台詞都播過了，接在第二次「開牌」前
  const oldMid = !Array.isArray(c.beats) && phase === 'CH3_WS_MAIN' && hands === 1
  return {
    ...base,
    ...c,
    cardRead: typeof c.cardRead === 'boolean' ? c.cardRead : past || hands > 0 || !!c.table,
    demoFlips: typeof c.demoFlips === 'number' ? c.demoFlips : past ? 4 : oldMid ? 1 : 0,
    beats: Array.isArray(c.beats) ? c.beats : oldMid ? ['boarded', 'table', 'rules', 'rules-talk', 'demo-1'] : [],
    conf4: typeof c.conf4 === 'number' ? c.conf4 : null,
    h20Bet: c.h20Bet && typeof c.h20Bet.amt === 'number' ? c.h20Bet : null,
    rocheNote: typeof c.rocheNote === 'boolean' ? c.rocheNote : c.roche === 'B',
  }
}
export function clearCh3Checkpoint() {
  try {
    localStorage.removeItem(CH3_CHECKPOINT_KEY)
  } catch {
    /* private mode */
  }
}
/** 存檔停在哪裡（檔案室按鈕上的說明） */
export function describeCh3Checkpoint(c: Ch3Checkpoint): string {
  if (c.phase === 'CH3_WS_MAIN') return `主賭廳第 ${c.ch3.mainHands.length + 1} 手`
  if (c.phase === 'CH3_CORRIDOR') return '藍廳門口'
  if (c.phase === 'CH3_WS_BLUE') return c.ch3.blueRounds.length >= 12 ? '藍廳收桌' : `藍廳第 ${c.ch3.blueRounds.length + 1} 手`
  return '下班前的 2304 室'
}

/** 換章：清空引擎狀態與 R 直譯器，帶入 CH2 旗標（沒給就讀 localStorage），進入 CH3 序幕。opts.resume：從中途存檔接續。 */
export function useStartCh3() {
  const eng = useEngine()
  const lab = useRLab()
  return useCallback(
    async (flags?: Ch2Flags, opts?: { resume?: boolean }) => {
      if (!hasSp3()) return false
      await audio.unlock()
      const cp = opts?.resume ? loadCh3Checkpoint() : null
      if (cp) {
        const ch1 = loadCh1Flags()
        eng.reset()
        lab.resetEnv(ch3Env(), { describe: describeCh3 })
        eng.patch({ wrongFirst: !!ch1?.wrongFirst, tookCoat: !!ch1?.tookCoat, ch1Known: !!ch1, ch3: { ...normalizeCh3(cp.ch3, cp.phase), resume: true }, phase: cp.phase })
        return true
      }
      clearCh3Checkpoint()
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
