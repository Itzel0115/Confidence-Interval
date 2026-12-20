// CH1《換座》開場：奧斯卡最晚幾點離開柱子（純邏輯，不碰 React）。
// 現場的事實都以「22:00:00 起算的秒數」表示，和月台時鐘 gs.clockS 同一把尺；tram_log 記的是分鐘，換算留給玩家自己做。
//   表定進站 22:04:00、車門停 40 秒、柱子走到上車處 60 秒；他跟車同時到，算先到。
//   兩道指令：22:03:00 離開（查證到 22:03:00）或留到 22:03:30（查證到 22:03:30）。
//   今晚這班車實際慢 18 秒（0.3 分鐘）：兩條路遇到的是同一個到站事件，差別只在奧斯卡那一刻站在哪裡。
// 歷史比例來自 tram_log 的 90 天；資料沒有記天氣，今晚這一班不在裡面。

export const TRAM_PLAN = {
  /** 表定進站 22:04:00 */
  schedS: 240,
  /** 車門停留 */
  dwellS: 40,
  /** 柱子走到上車處（貼牆繞開人） */
  walkS: 60,
  /** 今晚實際慢幾秒 */
  tonightDelayS: 18,
  /** 月台查證從 21:59:40 開始（下完指令那一刻）。三條線索共 210 秒：留到 22:03:30 查得完（還有 20 秒餘裕給思考時慢慢走的時鐘），
      22:03:00 就走的話第三條放不進去。兩道指令差的那 30 秒，換的就是「多查一條」的機會。 */
  assessStartS: -20,
} as const

export type LeavePlan = 'early' | 'late'
/** 離開柱子的時間＝月台查證的截止時間 */
export const LEAVE_AT: Record<LeavePlan, number> = { early: 180, late: 210 }
export const PLANS: LeavePlan[] = ['early', 'late']

/** 目標：in_place＝趕在進站前站定；door＝只求關門前趕到 */
export type TramGoal = 'in_place' | 'door'

/** 照這個時間離開柱子，車至少要慢幾秒才來得及（0 或負數＝準點也來得及）。剛好相等算來得及。 */
export function needDelayS(leaveS: number, goal: TramGoal): number {
  return leaveS + TRAM_PLAN.walkS - TRAM_PLAN.schedS - (goal === 'door' ? TRAM_PLAN.dwellS : 0)
}

export interface Arrival {
  /** 車實際進站 */
  tramS: number
  /** 奧斯卡走到上車處 */
  atSpotS: number
  /** 正數＝他比車早到幾秒；負數＝車先到、他還差幾秒路程 */
  leadS: number
  inPlace: boolean
  /** 他到上車處時，車門還開著幾秒（先到就是整段停站時間） */
  doorLeftS: number
  /** 車進站那一刻他走完了幾成的路（0 到 1） */
  walked: number
}

/** 同一個到站事件下，某道指令的結果 */
export function arrivalFor(plan: LeavePlan, delayS: number = TRAM_PLAN.tonightDelayS): Arrival {
  const tramS = TRAM_PLAN.schedS + delayS
  const leaveS = LEAVE_AT[plan]
  const atSpotS = leaveS + TRAM_PLAN.walkS
  const leadS = tramS - atSpotS
  const inPlace = leadS >= 0
  const doorLeftS = Math.max(0, tramS + TRAM_PLAN.dwellS - Math.max(atSpotS, tramS))
  const walked = Math.max(0, Math.min(1, (tramS - leaveS) / TRAM_PLAN.walkS))
  return { tramS, atSpotS, leadS, inPlace, doorLeftS, walked }
}

/** 過去紀錄裡符合門檻的天數與比例。strict＝要超過才算；否則剛好等於也算。比較方式與 R 的 >=、> 相同（不加容差）。 */
export function countDelays(delayMin: number[], needMin: number, strict = false): { days: number; n: number; share: number } {
  const days = delayMin.filter((d) => (strict ? d > needMin : d >= needMin)).length
  return { days, n: delayMin.length, share: delayMin.length ? days / delayMin.length : 0 }
}

/** 玩家最後一次查詢留下的結果（寫進 gs，選項提示、結算卡與存檔都讀這一份） */
export interface TramQuery {
  need: number
  strict: boolean
  days: number
  n: number
  share: number
}

/** 門檻顯示用：最多三位小數（30 / 60 → 0.5；-10 / 60 → -0.167） */
export const needText = (need: number) => String(Number(need.toFixed(3)))
export const queryText = (q: TramQuery) => `慢 ${q.strict ? '>' : '≥'} ${needText(q.need)} 分鐘：${q.days}／${q.n} 天`
