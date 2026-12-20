// CH2 3.1 · 純推演。每週一批旅客，查核順序和推演列號用不同排列。
// 只有 queue、trial 可給玩家。局內索引、核對結果和重播腳本留在外層。
export const CAP = 14
export const POP = 3500
export const SELLER = 0.002
export const STRESS = 0.01
export const K31_R = {
  size: 'n <- mean(travel_weeks$travelers)\nn',
  blind: 'check <- head(queue, 14)\ncheck',
  mark: 'p <- ifelse(trial$agent, 0.93, 0.002)\nkeep <- trial$draw < p\nsum(keep)',
  take: 'check <- head(flagged, 14)\ncheck',
}
function rng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
function shuffle(ids: number[], next: () => number) {
  const copy = ids.slice()
  for (let j = copy.length - 1; j > 0; --j) {
    const i = Math.floor(next() * (j + 1))
    const v = copy[j]
    copy[j] = copy[i]
    copy[i] = v
  }
  return copy
}
const ids = Array.from({ length: POP }, (_, i) => i + 1)
export function week31(week: number) {
  if (!Number.isSafeInteger(week) || week < 1 || week > 1000000) throw Error('week')
  const seed = 20261120 + (week === 1 ? 3 : week <= 4 ? week - 2 : week - 1)
  const next = rng(seed)
  const staff = shuffle(ids, next).slice(0, 7)
  const queue = shuffle(ids, next)
  const u = ids.map(next)
  const key = shuffle(ids, rng(seed ^ 0x3e91105b))
  const trial = { agent: key.map(id => staff.includes(id)), draw: key.map(id => u[id - 1]) }
  return { week, staff, queue, key, trial }
}
export type Week31 = ReturnType<typeof week31>
export function blindQueue(w: Week31, repeat = 0) {
  if (!Number.isSafeInteger(repeat) || repeat < 0 || repeat > 1000000) throw Error('repeat')
  if (repeat === 0) return w.queue.slice()
  return shuffle(ids, rng(Math.imul(w.week, 0x85ebca6b) ^ repeat ^ 0x74b31ee5))
}
export function expected31(w: Week31, fpr: number, sens = 0.93) {
  if (![sens, fpr].every(x => x >= 0 && x <= 1)) throw Error('rate')
  const p = w.trial.agent.map(a => a ? sens : fpr)
  return { p, keep: p.map((v,i) => w.trial.draw[i] < v) }
}
export function same31(a: readonly unknown[], b: readonly unknown[]) {
  return a.length === b.length && a.every((x, i) => x === b[i])
}
// 用玩家執行後的 R 向量，不能只比對 sum(keep)。
export function route31(w: Week31, keep: boolean[]) {
  if (keep.length !== POP || !keep.every(b => typeof b === 'boolean')) throw Error('keep')
  const marked = new Set(w.key.filter((_,i) => keep[i]))
  return w.queue.filter(id => marked.has(id))
}
// 先核查名額再摞紙夾。示範週的裝訂次序不參與人選或其他週。
export function bind31(w: Week31, flagged: number[], check: number[], fpr: number) {
  if (!same31(check, flagged.slice(0,CAP))) throw Error('check')
  const printOrder = w.week === 1 && fpr === SELLER && check.length === CAP
    ? [2,0,3,1,6,4,5,7,8,9,10,11,12,13].map(i => check[i]) : check.slice()
  return { printOrder, pending: flagged.slice(CAP) }
}
// 只在玩家打開當份後使用。交辦時先遇到 stop 就停，不回傳後方臉孔。
export function handoff31(w: Week31, files: number[], cursor: number) {
  if (!Number.isInteger(cursor) || cursor < 0 || cursor > files.length) throw Error('cursor')
  let end = cursor
  while (end < files.length && files[end] !== w.staff[0]) ++end
  return { turn: files.slice(cursor,end), stop: end < files.length, cursor: end }
}
export function tally31(w: Week31, opened: readonly number[]) {
  const found = w.staff.filter(id => opened.includes(id)).length
  return { found, other: opened.length - found, left: 7 - found, oscar: opened.includes(w.staff[0]) }
}
// 結算才組裝。輸出以整數 / 2^32 精確還原抽數。支援記錄玩家實際程式。
function vector(v: number[]) {
  const rows: string[] = []
  for (let i = 0; i < v.length; i += 24) rows.push(v.slice(i,i+24).join(','))
  return 'c(\n' + rows.join(',\n') + '\n)'
}
// blind 可給每次盲抽各自的程式（與 repeats 同長），保留玩家每一次實際寫的那一段。
export function replay31(w: Week31, fpr: number, repeats: number[], mark = K31_R.mark.replace('0.002', String(fpr)), take = K31_R.take, blind: string | string[] = K31_R.blind) {
  return [
    '# Internal exercise only. Synthetic inputs, week ' + w.week,
    'staff <- ' + vector(w.staff),
    'key <- ' + vector(w.key),
    'priority <- ' + vector(w.queue),
    'trial <- data.frame(agent = key %in% staff, draw = ' + vector(w.trial.draw.map(u => u*4294967296)) + '/4294967296)',
    ...repeats.flatMap((r, j) => ['queue <- ' + (r === 0 ? 'priority' : vector(blindQueue(w,r))), typeof blind === 'string' ? blind : blind[j] ?? K31_R.blind,
      'stopifnot(identical(as.numeric(check), as.numeric(head(queue, 14))))','print(sum(check %in% staff))']),
    'queue <- priority', mark,
    'flagged <- priority[priority %in% key[keep]]', take,
    'stopifnot(identical(as.numeric(check), as.numeric(head(flagged,14))))',
    'print(c(marked=length(flagged), checked=length(check), found=sum(check %in% staff), oscar=staff[1] %in% check))'
  ].join('\n') + '\n'
}
