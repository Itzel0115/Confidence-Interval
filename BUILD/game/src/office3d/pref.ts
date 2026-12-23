// 2304 室要不要用 2.5D 畫：網址參數 > 玩家設定 > 預設。畫不出來就回到平面圖層，遊戲不受影響。
import { useCallback, useEffect, useState } from 'react'

const KEY = 'ci_office_view'
export type OfficeView = '25d' | 'flat'
/** 沒有設定過的人看到哪一種 */
export const DEFAULT_VIEW: OfficeView = '25d'

export interface ViewPlan {
  /** 要不要試著載入 2.5D */
  want: boolean
  /** 玩家或網址指定的：不因為顯示卡慢就自動換回平面 */
  forced: boolean
}
/** 純函式：param＝網址的 ?office=；stored＝玩家在設定裡選的；broken＝這次開遊戲已經失敗過 */
export function planView(param: string | null, stored: string | null, broken: boolean): ViewPlan {
  if (param === '2d' || param === 'flat') return { want: false, forced: true }
  if (broken) return { want: false, forced: false }
  if (param === '25d' || param === '3d') return { want: true, forced: true }
  if (stored === 'flat') return { want: false, forced: true }
  if (stored === '25d') return { want: true, forced: true }
  return { want: DEFAULT_VIEW === '25d', forced: false }
}

let broken = false
let losses = 0
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())
const readParam = () => new URLSearchParams(window.location.search).get('office')
let memory: OfficeView | null = null // localStorage 不能用時，至少這一次記得
const readStored = () => {
  try {
    return localStorage.getItem(KEY) ?? memory
  } catch {
    return memory
  }
}
export const currentPlan = () => planView(readParam(), readStored(), broken)

/** 建不起來、貼圖載不到、太慢：這次開遊戲都用平面。繪圖環境被收走可能只是一時的，第二次才算壞掉 */
export function reportOfficeFailure(why: string) {
  if (why !== 'context-lost' || ++losses >= 2) broken = true
  console.info(`[2304] 改用平面圖層：${why}`)
  notify()
}

export function useOfficeView(): { plan: ViewPlan; shown: OfficeView; locked: boolean; set: (v: OfficeView) => void } {
  const [plan, setPlan] = useState(currentPlan)
  useEffect(() => {
    const f = () => setPlan((p) => {
      const n = currentPlan()
      return n.want === p.want && n.forced === p.forced ? p : n
    })
    subs.add(f)
    f()
    return () => {
      subs.delete(f)
    }
  }, [])
  const set = useCallback((v: OfficeView) => {
    memory = v
    try {
      localStorage.setItem(KEY, v)
    } catch {
      /* 存不了就只記在 memory */
    }
    // 玩家自己選 2.5D 時再試一次
    if (v === '25d') {
      broken = false
      losses = 0
    }
    notify()
  }, [])
  return { plan, shown: plan.want ? '25d' : 'flat', locked: typeof window !== 'undefined' && !!readParam(), set }
}
