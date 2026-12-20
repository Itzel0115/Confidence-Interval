/* 純邏輯檢查的小工具（scripts/run-checks.mjs 執行；不進遊戲的打包結果）。 */
import type { ScriptFile, Truth } from '../data/types'

/** 執行腳本從 public/data 讀進來的資料 */
export interface Ctx {
  sp1: Truth
  ch1Script: ScriptFile
  ch2Script: ScriptFile
  /** CH2 的 sp2_truth.json（3.1 只用 travel_weeks 的 week、travelers） */
  sp2: { travel_weeks: { rows: { week: number; travelers: number }[] } }
  ch2ScriptContract: string
  ch2ScriptPublic: string
  /** 讀 BUILD/game 底下的文字檔（相對路徑） */
  file: (rel: string) => string
}
export interface Check {
  name: string
  /** 沒過就 throw；回傳字串會印在通過的那一行後面 */
  run: (ctx: Ctx) => string | void
}

export function must(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

export function same<T>(got: T, want: T, what: string) {
  const a = JSON.stringify(got)
  const b = JSON.stringify(want)
  if (a !== b) throw new Error(`${what}：得到 ${a}，應為 ${b}`)
}

export function near(got: number, want: number, what: string, tol = 1e-9) {
  if (!(Math.abs(got - want) <= tol)) throw new Error(`${what}：得到 ${got}，應為 ${want}（容許 ${tol}）`)
}
