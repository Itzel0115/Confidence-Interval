// 判題（純函式，不碰 React）：把玩家送出的程式在沙盒裡跑一次，回報這次執行算不算數。
// RLab.submit 與 npm run check 的回歸檢查共用同一份，畫面上看到的判定跟檢查驗的是同一段程式。
import { CHECK_TOL, Interp } from './rmini'
import type { ConsoleLine, PlotSpec, RVal } from './rmini'
import { solution } from './tasks'
import type { RMode, RTask } from './tasks'

/** 依 R 的回顯規則加上提示字元：新敘述 "> "，括號未闔或行尾為運算子時 "+ "。 */
export function echo(code: string): ConsoleLine[] {
  const out: ConsoleLine[] = []
  let depth = 0
  let cont = false
  for (const raw of code.split('\n')) {
    const prompt = depth > 0 || cont ? '+ ' : '> '
    out.push({ kind: 'in', text: prompt + raw })
    // 先抹掉字串（色碼 "#B87333" 裡的 # 不是註解），再去掉註解
    const noComment = raw.replace(/"[^"]*"|'[^']*'/g, '""').replace(/#.*$/, '')
    for (const ch of noComment) {
      if (ch === '(' || ch === '[' || ch === '{') depth++
      else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    }
    cont = /(<-|[-+*/^,=&|]|%%)\s*$/.test(noComment.trim()) && noComment.trim() !== ''
  }
  return out
}

/** 依頂層敘述切段（括號闔上且行尾不是運算子才算一段結束）。 */
function splitStatements(code: string): string[] {
  const chunks: string[] = []
  let cur: string[] = []
  let depth = 0
  for (const raw of code.split('\n')) {
    cur.push(raw)
    const noComment = raw.replace(/"[^"]*"|'[^']*'/g, '""').replace(/#.*$/, '')
    for (const ch of noComment) {
      if (ch === '(' || ch === '[' || ch === '{') depth++
      else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    }
    const cont = /(<-|[-+*/^,=&|]|%%)\s*$/.test(noComment.trim()) && noComment.trim() !== ''
    if (depth === 0 && !cont) {
      chunks.push(cur.join('\n'))
      cur = []
    }
  }
  if (cur.length) chunks.push(cur.join('\n'))
  return chunks
}

/** 像真 R 一樣逐敘述回顯：每段程式碼後面緊接它自己的輸出；遇錯即停。 */
export function runEchoed(it: Interp, code: string): { ok: boolean; lines: ConsoleLine[]; plotChanged: boolean } {
  const lines: ConsoleLine[] = []
  let plotChanged = false
  let ok = true
  it.out = []
  for (const chunk of splitStatements(code)) {
    lines.push(...echo(chunk))
    ok = it.run(chunk)
    plotChanged ||= it.plotChanged
    lines.push(...it.out)
    it.out = []
    if (!ok) break
  }
  it.plotChanged = plotChanged
  return { ok, lines, plotChanged }
}

export interface Judged {
  status: 'ok' | 'rejected' | 'error'
  /** 判題回饋或錯誤說明（ok 時沒有） */
  message?: string
  /** 這次算數的程式。近似通過的固定答案題會換成精確解答；其餘一律是玩家送出的那一段 */
  code: string
  /** code 跑出來的回顯與輸出 */
  lines: ConsoleLine[]
  /** 跑完 code 的沙盒（ok 時由呼叫端併回主環境） */
  sandbox: Interp
  /** 以近似小數通過、已改用精確解答重算 */
  approx: boolean
  /** 玩家原本那一段的回顯與輸出（approx 時跟 lines 不同） */
  ownLines: ConsoleLine[]
}

const DEFAULT_ERR = 'R 回報錯誤。改好再執行一次；需要的話打開提示，或換一種輸入方式。'

/** 在沙盒裡跑一次並判定。不改動 mainEnv。 */
export function judgeSubmission(t: RTask, mode: RMode, mainEnv: Map<string, RVal>, mainPlot: PlotSpec | null, code: string): Judged {
  // 受控環境的題目（玩家自己的工具）：只給這一手的輸入，舊變數不能替新程式過關
  const sandbox = new Interp(t.freshVars ? new Map(t.freshVars) : new Map(mainEnv))
  sandbox.plot = mainPlot
  const { ok, lines } = runEchoed(sandbox, code)
  const base = { code, lines, sandbox, approx: false, ownLines: lines }
  if (!ok) {
    const err = [...lines].reverse().find((l) => l.kind === 'err')?.text ?? ''
    return { ...base, status: 'error', message: t.explainError?.(err, code) ?? DEFAULT_ERR }
  }
  let verdict = t.check(sandbox, code)
  t.probe?.(sandbox, verdict)
  if (verdict === true) return { ...base, status: 'ok' }
  // 挖空／自由的固定答案題：依統計表輸入近似小數（如 3.333）也算對（tol = 5e-4），改用精確分數重算。
  // 查詢題與玩家自己的工具沒有「標準解答」：門檻、比法和寫法都是她的，絕不拿範本解答去換。
  let approx = false
  if (mode !== 'blocks' && !t.tool && !t.rerunnable) {
    CHECK_TOL.v = 5e-4
    try {
      approx = t.check(sandbox, code) === true
    } finally {
      CHECK_TOL.v = 1e-9
    }
  }
  if (approx) {
    const exact = solution(t)
    const sb2 = new Interp(new Map(mainEnv))
    sb2.plot = mainPlot
    const r2 = runEchoed(sb2, exact)
    if (r2.ok && t.check(sb2, exact) === true) return { status: 'ok', code: exact, lines: r2.lines, sandbox: sb2, approx: true, ownLines: lines }
    verdict = '數值接近但仍有誤差，請再檢查一次。'
  }
  return { ...base, status: 'rejected', message: verdict }
}
