// SC2-09～10。存進度，不存臉、未取出的身分、三千五百筆資料或動畫計時器。
import { bind31, expected31, route31, SELLER, STRESS, tally31, week31, CAP } from './kestrel31'

type Answer = 'yes' | 'hair' | 'exercise'
type Phase = 'shut' | 'returned' | 'match' | 'answer' | 'open' | 'lamp' | 'report'
export type Action31 = 'delegate' | 'tick' | 'reveal' | 'pair' | Answer | 'file' | 'look'
export interface Folder31 {
  v: 1
  week: number
  fpr: number
  cursor: number
  phase: Phase
  auto: boolean
  // 第一輪的選擇跨週保留。是否本輪看過由已歸檔與當前動作決定。
  prior: Answer | null
  answer: Answer | null
}
type Cue = 'pass' | 'photo' | 'known' | Answer | 'match' | 'dental' | 'watch' | 'offer'
  | 'half' | 'remaining' | 'noneLeft' | 'leftAll' | 'someLeft' | 'stress'
const phases: Phase[] = ['shut','returned','match','answer','open','lamp','report']
const valid = (x: unknown) => x === null || x === 'yes' || x === 'hair' || x === 'exercise'

// 只有 R 驗過並列印後才建立。重建時與列印結果相同，畫面僅取 view 的欄位。
export function folders31(week: number, fpr: number, initial: Answer | null = null) {
  if (!valid(initial) || (fpr !== SELLER && fpr !== STRESS)) throw Error('scenario')
  const w = week31(week)
  const flagged = route31(w,expected31(w,fpr).keep)
  const {printOrder: files} = bind31(w,flagged,flagged.slice(0,CAP),fpr)
  const n = files.length, oscar = w.staff[0], pos = files.indexOf(oscar)
  const demo = week === 1 && fpr === SELLER
  const start: Folder31 = {v:1,week,fpr,cursor:0,phase:n ? 'shut' : 'lamp',auto:false,prior:initial,answer:null}
  // 讀檔時用存檔的 prior 建此輪。不可用上一輪的 cursor 套到新週。
  function restore(raw: unknown): Folder31 | null {
    if (!raw || typeof raw !== 'object') return null
    const s = raw as Folder31
    const {cursor:i,phase:p,auto,answer} = s
    if (s.v !== 1 || s.week !== week || s.fpr !== fpr || s.prior !== initial ||
        !Number.isInteger(i) || i < 0 || i > n || !phases.includes(p) ||
        typeof auto !== 'boolean' || !valid(answer)) return null
    if ((i === n) !== (p === 'lamp' || p === 'report')) return null
    if (auto && (p !== 'shut' || (demo && i === 0))) return null
    if (p === 'match' && (!demo || i !== 1)) return null
    if ((p === 'returned' || p === 'answer') && (i !== pos || (demo && i === 0))) return null
    if (p === 'answer' && initial !== null) return null
    const answered = pos >= 0 && (pos < i || (pos === i && p === 'open'))
    if ((answer !== null) !== (answered && initial === null)) return null
    return {...start,cursor:i,phase:p,auto,answer}
  }
  function view(s: Folder31) {
    const i = s.cursor
    const opened = s.phase === 'open' || s.phase === 'match' || s.phase === 'answer'
    const filed = files.slice(0,i)
    const totals = tally31(w,filed)
    const current = opened ? files[i] : null
    return {
      phase:s.phase, auto:s.auto, leftToOpen:n-i-Number(opened),
      // 只有已翻的卷可見，燈下相背不帶姓名。總結等點燈下再印。
      filed:filed.map(id=>({id,ours:w.staff.includes(id)})),
      current:current === null ? null : {id:current,ours:w.staff.includes(current),portrait:current === oscar},
      backs:totals.left, summary:s.phase === 'report' ? {...totals,checked:n,marked:flagged.length,pending:flagged.length-n} : null,
      copy:s.phase === 'report' && totals.oscar,
      canDelegate:s.phase === 'shut' && !s.auto && (!demo || i > 0)
    }
  }
  // 每個動作附上畫面當時的游標，過期的動畫回呼不能再翻一份。
  function step(s: Folder31, action: Action31, cursor: number): {state:Folder31,cues:Cue[]} {
    const cues: Cue[] = []
    const stay = {state:s,cues}
    const set = (patch: Partial<Folder31>) => ({state:{...s,...patch},cues})
    if (cursor !== s.cursor) return stay
    const i = s.cursor, p = s.phase
    function file(auto: boolean) {
      const done = i+1 === n
      if (demo && done) cues.push('half','remaining')
      else if (demo && i === 4 && !auto) cues.push('offer')
      if (week === 1 && fpr === STRESS && done) cues.push('stress')
      return set({cursor:i+1,phase:done?'lamp':'shut',auto:auto && !done})
    }
    if (action === 'delegate' && view(s).canDelegate) return set({auto:true})
    if (s.auto) {
      if (action !== 'tick' || p !== 'shut') return stay
      if (i !== pos) return file(true)
      if (!s.prior) cues.push('pass')
      return set({auto:false,phase:'returned'})
    }
    if (action === 'reveal' && (p === 'shut' || p === 'returned')) {
      if (i === pos) {
        cues.push(s.prior ? 'known' : 'photo')
        return set({phase:s.prior ? 'open':'answer'})
      }
      if (demo && i === 0) cues.push('dental')
      if (demo && i === 1) { cues.push('watch'); return set({phase:'match'}) }
      return set({phase:'open'})
    }
    if (action === 'pair' && p === 'match') { cues.push('match'); return set({phase:'open'}) }
    if (p === 'answer' && (action === 'yes' || action === 'hair' || action === 'exercise')) {
      cues.push(action)
      return set({phase:'open',answer:action})
    }
    if (p === 'open' && action === 'file') return file(false)
    if (p === 'lamp' && action === 'look') {
      const left = tally31(w,files).left
      cues.push(left === 0 ? 'noneLeft' : left === 7 ? 'leftAll' : 'someLeft')
      return set({phase:'report'})
    }
    return stay
  }
  return {start,restore,view,step}
}
