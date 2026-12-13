/* CH5 跨章旗標：讀 ci_ch4_flags／ci_ch3_flags／ci_ch2_flags（皆有完整預設值），寫 ci_ch5_flags 給 CH6。
   本章只取 CH4 旗標裡明列的四個欄位，其餘欄位一律不讀、不顯示。 */

export interface Ch5FlagsIn {
  capture: 'FULL' | 'PARTIAL'
  capturedRows: number
  rocheGuardsNoticed: boolean
  rapport: number
  reached20k: boolean
  flaggedLuck: boolean
  sp2Tie: 'CRIMSON' | 'NAVY' | 'SELF'
}

export interface Ch5Flags {
  circularEarly: boolean
  note: '水' | '水。每一次。' | '她也看得到'
  rapport: number
  hasFrontDoorCode: boolean
  carOutcome: 'STAY' | 'DARK' | 'WATER'
  kestrelMimic: {
    intercept: number
    gv7_1: number
    gv7_2: number
    gv7_3p: number
    trips_12m: number
    oneway_ratio: number
    pay_corp: number
    lead_days: number
    refund_rate: number
    loyalty: number
    mae: number
  }
  kroll3Score: number
}

export const CH5_FLAGS_KEY = 'ci_ch5_flags'

function readJson(key: string): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const v = JSON.parse(raw) as unknown
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function loadCh5Inputs(): Ch5FlagsIn {
  const f4 = readJson('ci_ch4_flags')
  const f3 = readJson('ci_ch3_flags')
  const f2 = readJson('ci_ch2_flags')
  const rows = typeof f4?.capturedRows === 'number' ? (f4.capturedRows as number) : 600
  const partial = f4?.capture === 'PARTIAL' && rows < 280
  const tie = f2?.sp2Tie === 'NAVY' || f2?.sp2Tie === 'SELF' ? (f2.sp2Tie as 'NAVY' | 'SELF') : 'CRIMSON'
  return {
    capture: partial ? 'PARTIAL' : 'FULL',
    capturedRows: partial ? rows : 600,
    rocheGuardsNoticed: typeof f4?.rocheGuardsNoticed === 'boolean' ? (f4.rocheGuardsNoticed as boolean) : true,
    rapport: typeof f4?.rapport === 'number' ? (f4.rapport as number) : 3,
    reached20k: typeof f3?.reached20k === 'boolean' ? (f3.reached20k as boolean) : true,
    flaggedLuck: typeof f3?.flaggedLuck === 'boolean' ? (f3.flaggedLuck as boolean) : true,
    sp2Tie: tie,
  }
}

export function saveCh5Flags(f: Ch5Flags) {
  try {
    localStorage.setItem(CH5_FLAGS_KEY, JSON.stringify(f))
  } catch {
    /* 私密模式：略過 */
  }
}
