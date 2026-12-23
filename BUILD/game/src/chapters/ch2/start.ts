// CH2 入口：首頁檔案室「貳・行李員」與 CH1 結算卡「繼續下一章」共用。
import { useCallback } from 'react'
import { audio } from '../../audio/AudioManager'
import { initialCh2, useEngine } from '../../engine'
import type { Ch2State } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { ch2Env, describeCh2, hasSp2 } from './data'
import { CH2_SAVE_PHASES, describeDesk, sanitizeDesk } from './desk'
import type { Ch2SavePhase } from './desk'
import { describeK31, k31Chunks, sanitizeK31 } from './k31'
import { init32 } from './n32'
import { describe32, sanitizeN32 } from './n32view'
import { describeAmbra, sanitizeAmbra } from './ambra33'

export interface Ch1Flags {
  wrongFirst?: boolean
  tookCoat?: boolean
  /** 第一章真的翻過灰風衣的口袋（CH2_065 才接得上）；舊存檔沒有這一欄，當作沒翻過 */
  greyPocket?: boolean
}

const CH1_FLAGS_KEY = 'ci_ch1_flags'

/** CH1 結算卡寫入：之後從檔案室直接進 CH2 也能讀回 */
export function saveCh1Flags(f: Ch1Flags) {
  try {
    localStorage.setItem(CH1_FLAGS_KEY, JSON.stringify({ wrongFirst: !!f.wrongFirst, tookCoat: !!f.tookCoat, greyPocket: !!f.greyPocket }))
  } catch {
    /* private mode */
  }
}

export function loadCh1Flags(): Ch1Flags | null {
  try {
    const raw = localStorage.getItem(CH1_FLAGS_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Ch1Flags
    return { wrongFirst: !!v.wrongFirst, tookCoat: !!v.tookCoat, greyPocket: !!v.greyPocket }
  } catch {
    return null
  }
}

// ----------------------------------------------------------------- 中途存檔
// 第一段（簡報桌到情報牆）每過一個節點存一次，入座進工作站時再存一次。讀檔回到該節點的開頭：
// 已翻過的頁、看過的照片、點過的欄位、牆上釘好連好的都還在。
// 3.2（CH2_HUB_NOTEBOOK）每次有效事件與每句字幕推掉都存；交棒後仍留著，讀檔直接回校準，直到結算或明確重開才清。
export interface Ch2Checkpoint {
  v: 1
  phase: Ch2SavePhase
  ch2: Ch2State
  savedAt: string
}
const CH2_CHECKPOINT_KEY = 'ci_ch2_checkpoint'
export function saveCh2Checkpoint(phase: Ch2SavePhase, ch2: Ch2State) {
  try {
    localStorage.setItem(CH2_CHECKPOINT_KEY, JSON.stringify({ v: 1, phase, ch2, savedAt: new Date().toISOString() }))
  } catch {
    /* private mode */
  }
}
/** 讀回並驗過的存檔；壞掉或版本不符回傳 null（之後由檔案室照常從頭開始） */
export function parseCh2Checkpoint(raw: string | null): Ch2Checkpoint | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<Ch2Checkpoint>
    if (!v || v.v !== 1 || !v.ch2 || typeof v.ch2 !== 'object') return null
    if (!CH2_SAVE_PHASES.includes(v.phase as Ch2SavePhase)) return null
    const desk = sanitizeDesk((v.ch2 as Partial<Ch2State>).desk)
    if (!desk) return null
    // 3.0 的存檔沒有 k31：補成初始值（舊 done 由工作站就地接回）
    const k31 = sanitizeK31((v.ch2 as Partial<Ch2State>).k31)
    if (!k31) return null
    // 3.2 之前的存檔沒有 n32（照舊）；壞值退回 3.2 開頭，上一批的進度保留
    const n32 = v.phase === 'CH2_HUB_NOTEBOOK' ? (sanitizeN32((v.ch2 as Partial<Ch2State>).n32) ?? init32()) : sanitizeN32((v.ch2 as Partial<Ch2State>).n32)
    // 回電決定只在 3.2 交棒之後才有；之前的存檔沒有 ambra（照舊從校準開頭接）
    const handed = v.phase === 'CH2_HUB_NOTEBOOK' && n32?.at === 'handoff' && !n32.pending.length
    const ambra = handed ? sanitizeAmbra((v.ch2 as Partial<Ch2State>).ambra) : null
    return { v: 1, phase: v.phase as Ch2SavePhase, ch2: { ...initialCh2(), ...v.ch2, desk, k31, n32, ambra }, savedAt: String(v.savedAt ?? '') }
  } catch {
    return null
  }
}
export function loadCh2Checkpoint(): Ch2Checkpoint | null {
  try {
    return parseCh2Checkpoint(localStorage.getItem(CH2_CHECKPOINT_KEY))
  } catch {
    return null
  }
}
export function clearCh2Checkpoint() {
  try {
    localStorage.removeItem(CH2_CHECKPOINT_KEY)
  } catch {
    /* private mode */
  }
}
export const describeCh2Checkpoint = (c: Ch2Checkpoint) =>
  c.ch2.ambra ? describeAmbra(c.ch2.ambra) : c.phase === 'CH2_HUB_NOTEBOOK' && c.ch2.n32 ? describe32(c.ch2.n32) : c.phase === 'CH2_WS_KESTREL' ? describeK31(c.ch2.k31) : describeDesk(c.phase, c.ch2.desk)

/** 換章：清空引擎狀態與 R 直譯器（CH1、CH2 互不污染），帶入 CH1 旗標（沒給就讀 localStorage），進入 CH2 序幕。opts.resume：從中途存檔接續。 */
export function useStartCh2() {
  const eng = useEngine()
  const lab = useRLab()
  return useCallback(
    async (flags?: Ch1Flags, opts?: { resume?: boolean }) => {
      if (!hasSp2()) return false
      await audio.unlock()
      const cp = opts?.resume ? loadCh2Checkpoint() : null
      if (cp) {
        const ch1 = loadCh1Flags()
        eng.reset()
        lab.resetEnv(ch2Env(), { describe: describeCh2 })
        // 3.1 之後（3.2 起）：終端已換回完整第二章環境，匯出腳本接回十四份檔案那一段的重建輸入（錯答數存在 k31.fails，不重加）
        // 已走到回電決定：R4～R6 也接回（存在 ambra.log）
        if (cp.phase === 'CH2_HUB_NOTEBOOK') lab.loadLog(cp.ch2.ambra?.log.length ? cp.ch2.ambra.log : k31Chunks(cp.ch2.k31))
        // 3.2 已交棒：直接回校準（安全點）
        const phase = cp.phase === 'CH2_HUB_NOTEBOOK' && cp.ch2.n32?.at === 'handoff' && !cp.ch2.n32.pending.length ? 'CH2_WS_CALIB' : cp.phase
        eng.patch({ wrongFirst: !!ch1?.wrongFirst, tookCoat: !!ch1?.tookCoat, greyPocket: !!ch1?.greyPocket, ch1Known: !!ch1, ch2: cp.ch2, phase })
        return true
      }
      clearCh2Checkpoint()
      const f = flags ?? loadCh1Flags()
      eng.reset()
      lab.resetEnv(ch2Env(), { describe: describeCh2 })
      eng.patch({ wrongFirst: !!f?.wrongFirst, tookCoat: !!f?.tookCoat, greyPocket: !!f?.greyPocket, ch1Known: !!f, phase: 'CH2_OPENING' })
      return true
    },
    [eng, lab],
  )
}
