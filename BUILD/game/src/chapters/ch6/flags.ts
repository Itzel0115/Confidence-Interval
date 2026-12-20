// CH6 跨章旗標：讀 ci_ch2_flags（領帶）、ci_ch4_flags（SP4B 習慣計數）、ci_ch5_flags（前門暗語、便條、默契）；
// 結算時寫入 ci_ch6_flags。全部欄位都有參考預設值，供首頁檔案室直開本章。
import type { ExitRoute, Habit, PlanGuest, SubGrade, Tier } from './core'
import { REF_HABIT } from './core'

export type Tie = 'CRIMSON' | 'NAVY' | 'SELF'
export type Ch5Note = '水' | '水。每一次。' | '她也看得到'
export interface Ch6FlagsIn {
  tie: Tie
  habit: Habit
  habitKnown: boolean
  hasFrontDoorCode: boolean
  note: Ch5Note
  rapport: number
  /** 已解鎖暗語（搭檔默契頁顯示） */
  codes: string[]
  chaptersDone: number[]
}

export interface Ch6Flags {
  complete: true
  plan: Record<PlanGuest, number>
  krollFlagged: boolean
  vdbFlagged: boolean
  collapseTier: Tier
  discovered6C: boolean
  driveFirstTry: boolean
  exitRoute: ExitRoute
  rolledDie: boolean
  dieValue: number | null
  sabineReply: 'WEIGHTED' | 'CUSTOM' | 'SILENT'
  subGrades: Record<'6A' | '6B' | '6C' | '6D' | '6E', SubGrade>
}

const read = (key: string): Record<string, unknown> | null => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null
  } catch {
    return null
  }
}
const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d)

export function loadCh6Flags(): Ch6FlagsIn {
  const c2 = read('ci_ch2_flags')
  const c4 = read('ci_ch4_flags')
  const c5 = read('ci_ch5_flags')
  const tie: Tie = c2?.sp2Tie === 'NAVY' || c2?.sp2Tie === 'SELF' ? c2.sp2Tie : 'CRIMSON'
  const h = (c4?.habit ?? null) as Partial<Habit> | null
  const habit: Habit = h
    ? { W: int(h.W, 0, 6, REF_HABIT.W), nW: 6, S: int(h.S, 0, 5, REF_HABIT.S), nS: 5, D: int(h.D, 0, 4, REF_HABIT.D), nD: 4 }
    : REF_HABIT
  const note: Ch5Note = c5?.note === '水' || c5?.note === '她也看得到' ? c5.note : '水。每一次。'
  const front = c5?.hasFrontDoorCode === true
  const codes = ['七', '我的七', ...(front ? ['前門'] : [])]
  const chaptersDone = [1, 2, 3, 4, 5].filter((n) => !!read(`ci_ch${n}_flags`))
  return {
    tie,
    habit,
    habitKnown: !!h,
    hasFrontDoorCode: front,
    note,
    rapport: typeof c5?.rapport === 'number' ? c5.rapport : 3,
    codes,
    chaptersDone,
  }
}

export function saveCh6Flags(f: Ch6Flags) {
  try {
    localStorage.setItem('ci_ch6_flags', JSON.stringify(f))
  } catch {
    /* private mode */
  }
}
