// CH6 一局的共用狀態（Ch6Chapter 以 useState 持有，各幕讀寫）；全部欄位都有參考預設值。
import type { Alloc, DemoState, ExitRoute, ImportLine, PlanGuest, SubGrade, Sp6Truth, Tier } from './core'
import { emptyAlloc } from './core'
import type { Ch6FlagsIn } from './flags'

export type Stage = 'OPENING' | 'ACT_6A' | 'ACT_6B' | 'ACT_6C' | 'ACT_6D' | 'ACT_6E' | 'EPILOGUE' | 'SUMMARY'
export type ActKey = '6A' | '6B' | '6C' | '6D' | '6E'

export interface Run {
  alloc: Alloc
  slots: PlanGuest[]
  importLines: ImportLine[]
  k: number[]
  demo: DemoState | null
  tier: Tier
  i1Good: boolean
  i1Early: boolean
  overRemedy: boolean
  i3Backfire: boolean
  remedyRight: boolean
  d0: number
  discovered6C: boolean
  driveFirstTry: boolean
  exitRoute: ExitRoute
  rolledDie: boolean
  dieValue: number | null
  weights: number[]
  sabineReply: 'WEIGHTED' | 'CUSTOM' | 'SILENT'
  customReply: string
  grades: Partial<Record<ActKey, SubGrade>>
  /** 本局重點（總結算卡的數字列） */
  notes: Partial<Record<string, string>>
}

export const initialRun = (): Run => ({
  alloc: emptyAlloc(),
  slots: [],
  importLines: [],
  k: [0, 0, 0, 0, 0, 0],
  demo: null,
  tier: 'SAFETY_NET',
  i1Good: false,
  i1Early: false,
  overRemedy: false,
  i3Backfire: false,
  remedyRight: true,
  d0: 180,
  discovered6C: false,
  driveFirstTry: true,
  exitRoute: 'FRONT_DOOR',
  rolledDie: false,
  dieValue: null,
  weights: [7, 6, 7],
  sabineReply: 'SILENT',
  customReply: '',
  grades: {},
  notes: {},
})

export interface ActProps {
  t: Sp6Truth
  f: Ch6FlagsIn
  run: Run
  setRun: (p: Partial<Run> | ((r: Run) => Partial<Run>)) => void
  next: () => void
}
