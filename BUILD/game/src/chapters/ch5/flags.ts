/* CH5 跨章旗標：讀 ci_ch4_flags／ci_ch3_flags／ci_ch2_flags（皆有完整預設值），寫 ci_ch5_flags 給 CH6。
   本章只取 CH4 旗標裡明列的四個欄位，其餘欄位一律不讀、不顯示。
   藍廳的逐手紀錄不走旗標：由 data.ts 的 loadSp5() 讀 ci_ch3_replay（chapters/ch3/replay.ts）。 */

/** 第四章抓到幾列，分三段：FULL＝600 列；MID＝280 到 599 列（斷掉的地方有抓到）；PARTIAL＝不到 280 列 */
export type CaptureTier = 'FULL' | 'MID' | 'PARTIAL'
export const tierOf = (rows: number): CaptureTier => (rows >= 600 ? 'FULL' : rows >= 280 ? 'MID' : 'PARTIAL')

export interface Ch5FlagsIn {
  capture: CaptureTier
  /** 第四章實際抓到的列數（0 到 600），照原樣帶進來；沒有第四章旗標當成 600 */
  capturedRows: number
  rocheGuardsNoticed: boolean
  rapport: number
  reached20k: boolean
  sp2Tie: 'CRIMSON' | 'NAVY' | 'SELF'
  /** 第三章有沒有問過努兒（ci_ch3_flags.askedNoor；舊存檔沒有這一欄，當成沒問過） */
  askedNoor: boolean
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
  /* 第二輪：capturedRows 照原樣用（600、280 到 599、不到 280 三段），不再把 280 列以上一律當成 600 */
  const raw = typeof f4?.capturedRows === 'number' && Number.isFinite(f4.capturedRows as number) ? (f4.capturedRows as number) : 600
  const rows = Math.max(0, Math.min(600, Math.round(raw)))
  const tie = f2?.sp2Tie === 'NAVY' || f2?.sp2Tie === 'SELF' ? (f2.sp2Tie as 'NAVY' | 'SELF') : 'CRIMSON'
  return {
    capture: tierOf(rows),
    capturedRows: rows,
    rocheGuardsNoticed: typeof f4?.rocheGuardsNoticed === 'boolean' ? (f4.rocheGuardsNoticed as boolean) : true,
    rapport: typeof f4?.rapport === 'number' ? (f4.rapport as number) : 3,
    reached20k: typeof f3?.reached20k === 'boolean' ? (f3.reached20k as boolean) : true,
    sp2Tie: tie,
    askedNoor: f3?.askedNoor === true,
  }
}

export function saveCh5Flags(f: Ch5Flags) {
  try {
    localStorage.setItem(CH5_FLAGS_KEY, JSON.stringify(f))
  } catch {
    /* 私密模式：略過 */
  }
}
