// 章節入口登記處：後面章節在自己的分包載入時登記「開始本章」的 hook，
// 前面章節的結算卡與首頁檔案室只透過這裡取用，避免分包之間互相 import 形成循環。
type StartFn = (flags?: never, tie?: 'CRIMSON' | 'NAVY' | 'SELF') => Promise<boolean>
interface Entry {
  useStart: () => (...args: never[]) => Promise<boolean>
  ready: () => boolean
}
const entries: Record<number, Entry> = {}
export function registerChapterEntry(n: number, e: Entry) {
  entries[n] = e
}
const useNone = () => async () => false
/** 取得第 n 章的入口（未登記時 ready＝false、start 一律回傳 false） */
export function useChapterEntry<F extends (...args: never[]) => Promise<boolean> = StartFn>(n: number): { start: F; ready: boolean } {
  const e = entries[n]
  const use = e?.useStart ?? useNone
  return { start: use() as unknown as F, ready: e?.ready() ?? false }
}
