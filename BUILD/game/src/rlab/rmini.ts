// 艾達的 R 終端：Base R 子集直譯器（純前端、離線）。
// 目的：讓「自由」模式真的執行玩家寫的 R，接受多種等價寫法；輸出格式比照 R 4.x 的 print。
// 支援：數值／邏輯／字元向量（含 names）、data.frame、rbind 矩陣、<- / = 指派、x[i] / x[i] <- v、
//       df$col、df[["col"]]、df[i, ]、subset()/with() 非標準求值、常用彙總函式與 plot/barplot/abline。
// 不支援 if / for / function（CH1 只教基本功，遇到會給清楚的中文錯誤）。

export type RVal = RNum | RLgl | RChr | RDf | RMat | RNull | RList
/** attr：額外屬性（例如 t.test()$conf.int 的 conf.level），列印時比照 R 顯示 attr(,"name")。 */
export interface RNum { t: 'num'; v: number[]; names?: string[]; attr?: [string, RVal][]; /** 整數型（1:n、資料框序號欄）：str() 顯示 int */ int?: boolean }
export interface RLgl { t: 'lgl'; v: boolean[]; names?: string[] }
/** levels：因子（factor）的水準順序；tapply／table 依此排序（比照 R 的 factor）。 */
export interface RChr { t: 'chr'; v: string[]; names?: string[]; levels?: string[] }
export interface RDf { t: 'df'; cols: [string, RVal][]; nrow: number; rows: number[] }
export interface RMat { t: 'mat'; v: number[]; nrow: number; ncol: number; rownames?: string[]; colnames?: string[] }
export interface RNull { t: 'null' }
/**
 * 具名清單（$name／[["name"]] 存取）；pretty＝自訂列印行（例如 t.test 的標準摘要）。
 * cls：R 的 class 標記（'lm'、'summary.lm'、'htest'、'formula'、'call'）；
 * lm：lm() 擬合的內部數值（sigma、hat 值等，供 summary／rstandard／abline 使用）；
 * fnode：公式物件（y ~ x）保留的語法樹，讓 f <- y ~ x; lm(f) 也能用。
 */
export interface RList { t: 'list'; items: [string, RVal][]; pretty?: string[]; cls?: string; lm?: LmInfo; fnode?: Node }
/** lm(y ~ x) 簡單線性迴歸的內部結果（數值與 R 4.3.1 誤差 < 1e-12）。 */
export interface LmInfo {
  call: string
  yname: string
  xname: string
  x: number[]
  y: number[]
  /** 觀測值名稱（資料框列名或 1..n） */
  rn: string[]
  /** [截距, 斜率] */
  coef: [number, number]
  fitted: number[]
  resid: number[]
  /** hat 值（槓桿） */
  hat: number[]
  n: number
  rdf: number
  sigma: number
  se: [number, number]
  tval: [number, number]
  pval: [number, number]
  r2: number
  adjr2: number
  fstat: number
  fpval: number
  sxx: number
  xbar: number
}
type RAtomic = RNum | RLgl | RChr

export interface ConsoleLine { kind: 'in' | 'out' | 'err' | 'warn' | 'note'; text: string }

// ----------------------------------------------------------------- 繪圖規格（交給暖紙 Plot Pane）
export interface BarSpec { k: 'bars'; heights: number[][]; groupLabels: string[]; seriesLabels: string[]; colors: string[]; legend: boolean }
export interface XYSpec { k: 'xy'; x: number[]; y: number[]; type: string; colors: string[]; pch: number }
export interface HLineSpec { k: 'hline'; h: number; color: string; lty: number }
export interface VLineSpec { k: 'vline'; v: number; color: string; lty: number }
/** 線段（誤差棒／信賴區間）：暖紙圖紙會在兩端加短帽。 */
export interface SegSpec { k: 'seg'; x0: number[]; y0: number[]; x1: number[]; y1: number[]; colors: string[]; lwd: number }
/** 資料標籤：pos 比照 R（1 下、2 左、3 上、4 右；0＝置中）。 */
export interface TextSpec { k: 'text'; x: number[]; y: number[]; labels: string[]; colors: string[]; pos: number }
/** 自訂座標軸刻度：side 1＝下方 x 軸、2＝左側 y 軸。 */
export interface AxisSpec { k: 'axis'; side: number; at: number[]; labels: string[] }
/** abline(a, b)／abline(fit)：直線 y = a + b x，於圖框內精確裁切（x 對數尺度時為曲線）。 */
export interface ABLineSpec { k: 'abline'; a: number; b: number; color: string; lty: number; lwd?: number }
export type PlotLayer = BarSpec | XYSpec | HLineSpec | VLineSpec | SegSpec | TextSpec | AxisSpec | ABLineSpec
export interface PlotSpec {
  kind: 'bar' | 'xy'
  xlim: [number, number]
  ylim: [number, number]
  main?: string
  xlab?: string
  ylab?: string
  /** log = "x"：x 軸取對數尺度（森林圖） */
  xlog?: boolean
  /** xaxt／yaxt = "n"：不畫預設刻度（改由 axis() 自訂） */
  xaxt?: boolean
  yaxt?: boolean
  layers: PlotLayer[]
}

// ----------------------------------------------------------------- 錯誤
export class RError extends Error {
  call?: string
  constructor(msg: string, call?: string) {
    super(msg)
    this.call = call
  }
}

// ----------------------------------------------------------------- 詞法
interface Tok { t: 'num' | 'str' | 'id' | 'op' | 'nl' | 'eof'; v: string; pos: number }
const OPS = ['<<-', '%in%', '%/%', '<-', '->', '<=', '>=', '==', '!=', '&&', '||', '%%', '[[', '+', '-', '*', '/', '^', '<', '>', '!', '&', '|', '(', ')', '[', ']', '{', '}', ',', '$', ':', '=', '~', '?', '@']

function tokenize(src: string): Tok[] {
  const out: Tok[] = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (ch === '#') {
      while (i < src.length && src[i] !== '\n') i++
      continue
    }
    if (ch === '\n' || ch === ';') {
      out.push({ t: 'nl', v: ch, pos: i })
      i++
      continue
    }
    if (/\s/.test(ch)) {
      i++
      continue
    }
    const num = /^(?:\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)L?/.exec(src.slice(i))
    if (num && !(ch === '.' && /^\.[\p{L}_.]/u.test(src.slice(i)))) {
      out.push({ t: 'num', v: num[0].replace(/L$/, ''), pos: i })
      i += num[0].length
      continue
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1
      let s = ''
      while (j < src.length && src[j] !== ch) {
        if (src[j] === '\\' && j + 1 < src.length) {
          const e = src[j + 1]
          s += e === 'n' ? '\n' : e === 't' ? '\t' : e
          j += 2
        } else s += src[j++]
      }
      if (j >= src.length) throw new RError('unexpected INCOMPLETE_STRING')
      out.push({ t: 'str', v: s, pos: i })
      i = j + 1
      continue
    }
    if (ch === '`') {
      const j = src.indexOf('`', i + 1)
      if (j < 0) throw new RError("unexpected '`'")
      out.push({ t: 'id', v: src.slice(i + 1, j), pos: i })
      i = j + 1
      continue
    }
    const id = /^[\p{L}.][\p{L}\p{N}._]*/u.exec(src.slice(i))
    if (id) {
      out.push({ t: 'id', v: id[0], pos: i })
      i += id[0].length
      continue
    }
    if (ch === '_') throw new RError('空格 ___ 還沒填')
    const op = OPS.find((o) => src.startsWith(o, i))
    if (op) {
      out.push({ t: 'op', v: op, pos: i })
      i += op.length
      continue
    }
    throw new RError(`unexpected input "${ch}"`)
  }
  out.push({ t: 'eof', v: '', pos: src.length })
  return out
}

// ----------------------------------------------------------------- 語法
export type Node =
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'lgl'; v: boolean }
  | { k: 'null' }
  | { k: 'id'; name: string }
  | { k: 'un'; op: string; e: Node }
  | { k: 'bin'; op: string; l: Node; r: Node }
  | { k: 'assign'; target: Node; value: Node }
  | { k: 'call'; fn: string; args: Arg[] }
  | { k: 'index'; obj: Node; args: (Node | null)[]; dbl: boolean }
  | { k: 'dollar'; obj: Node; name: string }
  | { k: 'paren'; e: Node }
interface Arg { name?: string; value: Node | null }

const BIN_BP: Record<string, [number, number]> = {
  // [左結合力, 右結合力]
  '~': [2, 3],
  '||': [4, 5], '|': [4, 5],
  '&&': [6, 7], '&': [6, 7],
  '==': [10, 11], '!=': [10, 11], '<': [10, 11], '>': [10, 11], '<=': [10, 11], '>=': [10, 11],
  '+': [12, 13], '-': [12, 13],
  '*': [14, 15], '/': [14, 15],
  '%%': [16, 17], '%/%': [16, 17], '%in%': [16, 17],
  ':': [18, 19],
  '^': [23, 22],
}
const NOT_BP = 8
const UNARY_BP = 20

class Parser {
  toks: Tok[]
  i = 0
  depth = 0
  src: string
  constructor(src: string) {
    this.src = src
    this.toks = tokenize(src)
  }
  peek() {
    return this.toks[this.i]
  }
  next() {
    return this.toks[this.i++]
  }
  isOp(v: string) {
    const t = this.peek()
    return t.t === 'op' && t.v === v
  }
  expectOp(v: string) {
    const t = this.next()
    if (t.t !== 'op' || t.v !== v) throw this.unexpected(t)
  }
  skipNl() {
    while (this.peek().t === 'nl') this.i++
  }
  unexpected(t: Tok): RError {
    if (t.t === 'eof') return new RError('unexpected end of input')
    const what = t.t === 'num' ? 'numeric constant' : t.t === 'str' ? 'string constant' : t.t === 'id' ? 'symbol' : t.t === 'nl' ? 'end of line' : `'${t.v}'`
    return new RError(`unexpected ${what}`)
  }
  program(): Node[] {
    const out: Node[] = []
    this.skipNl()
    while (this.peek().t !== 'eof') {
      out.push(this.statement())
      const t = this.peek()
      if (t.t === 'nl') this.skipNl()
      else if (t.t !== 'eof') throw this.unexpected(t)
    }
    return out
  }
  statement(): Node {
    const t = this.peek()
    if (t.t === 'id' && ['if', 'for', 'while', 'function', 'repeat'].includes(t.v))
      throw new RError(`這台終端只開放向量運算的基本功（不含 ${t.v}）；用向量一次算完就能完成這一步`)
    return this.assignment()
  }
  assignment(): Node {
    const lhs = this.expr(0)
    if (this.isOp('<-') || this.isOp('<<-') || this.isOp('=')) {
      this.next()
      this.skipNl()
      const rhs = this.assignment()
      return { k: 'assign', target: lhs, value: rhs }
    }
    if (this.isOp('->')) {
      this.next()
      const tgt = this.expr(0)
      return { k: 'assign', target: tgt, value: lhs }
    }
    return lhs
  }
  expr(minBp: number): Node {
    let lhs = this.prefix()
    for (;;) {
      if (this.depth > 0) this.skipNl()
      const t = this.peek()
      if (t.t !== 'op') break
      // 後綴：呼叫、索引、$
      if (t.v === '(' || t.v === '[' || t.v === '[[' || t.v === '$') {
        lhs = this.postfix(lhs)
        continue
      }
      const bp = BIN_BP[t.v]
      if (!bp || bp[0] < minBp) break
      this.next()
      this.skipNl()
      const rhs = this.expr(bp[1])
      lhs = { k: 'bin', op: t.v, l: lhs, r: rhs }
    }
    return lhs
  }
  postfix(lhs: Node): Node {
    const t = this.next()
    if (t.v === '$') {
      const n = this.next()
      if (n.t !== 'id' && n.t !== 'str') throw this.unexpected(n)
      return { k: 'dollar', obj: lhs, name: n.v }
    }
    if (t.v === '(') {
      if (lhs.k !== 'id') throw new RError('attempt to apply non-function')
      const args = this.args(')')
      return { k: 'call', fn: lhs.name, args }
    }
    const dbl = t.v === '[['
    const args = this.args(']').map((a) => a.value)
    if (dbl) this.expectOp(']')
    return { k: 'index', obj: lhs, args, dbl }
  }
  args(close: string): Arg[] {
    this.depth++
    const out: Arg[] = []
    this.skipNl()
    if (this.isOp(close)) {
      this.next()
      this.depth--
      return out
    }
    for (;;) {
      this.skipNl()
      let name: string | undefined
      const t = this.peek()
      const t2 = this.toks[this.i + 1]
      if ((t.t === 'id' || t.t === 'str') && t2.t === 'op' && t2.v === '=') {
        name = t.v
        this.i += 2
        this.skipNl()
      }
      let value: Node | null = null
      if (!(this.isOp(',') || this.isOp(close))) value = this.assignment()
      // 函式呼叫多打一個逗號：真 R 報 argument is empty；x[1, ] 這種索引照舊可以留空
      else if (close === ')' && name === undefined) throw new RError(`argument ${out.length + 1} is empty`)
      out.push({ name, value })
      this.skipNl()
      if (this.isOp(',')) {
        this.next()
        continue
      }
      if (this.isOp(close)) {
        this.next()
        break
      }
      throw this.unexpected(this.peek())
    }
    this.depth--
    return out
  }
  prefix(): Node {
    const t = this.next()
    if (t.t === 'num') return { k: 'num', v: Number(t.v) }
    if (t.t === 'str') return { k: 'str', v: t.v }
    if (t.t === 'id') {
      if (t.v === 'TRUE' || t.v === 'T') return { k: 'lgl', v: true }
      if (t.v === 'FALSE' || t.v === 'F') return { k: 'lgl', v: false }
      if (t.v === 'NULL') return { k: 'null' }
      if (t.v === 'Inf') return { k: 'num', v: Infinity }
      if (['if', 'for', 'while', 'function', 'repeat'].includes(t.v))
        throw new RError(`這台終端只開放向量運算的基本功（不含 ${t.v}）`)
      return { k: 'id', name: t.v }
    }
    if (t.t === 'op') {
      if (t.v === '(') {
        this.depth++
        this.skipNl()
        const e = this.assignment()
        this.skipNl()
        this.expectOp(')')
        this.depth--
        return { k: 'paren', e }
      }
      if (t.v === '-' || t.v === '+') return { k: 'un', op: t.v, e: this.expr(UNARY_BP) }
      if (t.v === '!') return { k: 'un', op: '!', e: this.expr(NOT_BP) }
    }
    throw this.unexpected(t)
  }
}

export function parse(src: string): Node[] {
  return new Parser(src).program()
}

// ----------------------------------------------------------------- 值工具
export const num = (v: number[], names?: string[]): RNum => (names ? { t: 'num', v, names } : { t: 'num', v })
const lgl = (v: boolean[], names?: string[]): RLgl => (names ? { t: 'lgl', v, names } : { t: 'lgl', v })
const chr = (v: string[], names?: string[]): RChr => (names ? { t: 'chr', v, names } : { t: 'chr', v })
const NULLV: RNull = { t: 'null' }
const isAtomic = (x: RVal): x is RAtomic => x.t === 'num' || x.t === 'lgl' || x.t === 'chr'

function asNum(x: RVal, what = 'argument'): number[] {
  if (x.t === 'num') return x.v
  if (x.t === 'lgl') return x.v.map((b) => (b ? 1 : 0))
  if (x.t === 'mat') return x.v
  if (x.t === 'null') return []
  if (x.t === 'chr') {
    const out = x.v.map(Number)
    if (out.some((n) => Number.isNaN(n))) throw new RError(`non-numeric ${what}`)
    return out
  }
  throw new RError(`(list) object cannot be coerced to type 'double'`)
}
function asLgl(x: RVal): boolean[] {
  if (x.t === 'lgl') return x.v
  if (x.t === 'num') return x.v.map((n) => n !== 0)
  throw new RError('invalid argument type')
}
function asStr(x: RVal): string[] {
  if (x.t === 'chr') return x.v
  if (x.t === 'num') return x.v.map((n) => fmtScalar(n))
  if (x.t === 'lgl') return x.v.map((b) => (b ? 'TRUE' : 'FALSE'))
  if (x.t === 'null') return []
  throw new RError('cannot coerce to character')
}
function len(x: RVal): number {
  if (isAtomic(x)) return x.v.length
  if (x.t === 'df') return x.cols.length
  if (x.t === 'mat') return x.v.length
  if (x.t === 'list') return x.items.length
  return 0
}
function names(x: RVal): string[] | undefined {
  return isAtomic(x) ? x.names : undefined
}
function scalarNum(x: RVal, what: string): number {
  const v = asNum(x, what)
  if (v.length < 1) throw new RError(`argument "${what}" is of length zero`)
  return v[0]
}

/** C 的 "%.nf"（R 的 sprintf 與列印都用它）：二進位剛好落在正中間時取偶數位；JS 的 toFixed 一律進位（0.3125 → 0.313，R 是 0.312）。 */
export function fixedR(x: number, d: number): string {
  const s = x.toFixed(d)
  if (!Number.isFinite(x) || Math.abs(x) >= 1e15 || d > 60) return s
  const long = x.toFixed(Math.min(100, d + 40))
  const cut = long.includes('.') ? long.indexOf('.') + 1 + d : long.length
  if (!/^50*$/.test(long.slice(cut))) return s // 不是剛好一半
  const lo = long.slice(0, cut).replace(/\.$/, '')
  return Number(lo[lo.length - 1]) % 2 === 0 ? lo : s
}
/** R 4 的 round(x, digits)：在上下兩個候選值裡取比較近的，一樣近就取偶數。 */
export function roundR4(x: number, k: number): number {
  if (!Number.isFinite(x) || x === 0) return x
  if (k + Math.log10(Math.abs(x)) > 15) return x
  const a = Math.abs(x)
  const p = 10 ** Math.abs(k)
  const up = (i: number) => (k >= 0 ? i / p : i * p)
  const t = k >= 0 ? a * p : a / p
  const i = Math.floor(t)
  const lo = up(i)
  const hi = up(Math.ceil(t))
  const dLo = a - lo
  const dHi = hi - a
  return Math.sign(x) * (dLo < dHi || (dLo === dHi && i % 2 === 0) ? lo : hi)
}

// ----------------------------------------------------------------- 數字格式（比照 R print，digits = 7）
function decimalsFor(x: number, digits = 7): number {
  if (!Number.isFinite(x) || x === 0) return 0
  const e = Math.floor(Math.log10(Math.abs(x)))
  const d = Math.min(15, Math.max(0, digits - 1 - e))
  let s = Math.abs(x).toFixed(d)
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '')
  return s.includes('.') ? s.split('.')[1].length : 0
}
function fmtFinite(x: number, d: number): string {
  if (Number.isNaN(x)) return 'NaN'
  if (x === Infinity) return 'Inf'
  if (x === -Infinity) return '-Inf'
  const s = x.toFixed(d)
  return s === '-0' || /^-0\.0*$/.test(s) ? s.slice(1) : s
}
export function formatNums(xs: number[], digits = 7): string[] {
  const d = xs.reduce((m, x) => Math.max(m, decimalsFor(x, digits)), 0)
  return xs.map((x) => fmtFinite(x, d))
}
function fmtScalar(x: number): string {
  return formatNums([x], 15)[0]
}
const wide = (ch: string) => /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(ch)
export function dispWidth(s: string): number {
  let w = 0
  for (const ch of s) w += wide(ch) ? 2 : 1
  return w
}
const padL = (s: string, w: number) => ' '.repeat(Math.max(0, w - dispWidth(s))) + s
const padR = (s: string, w: number) => s + ' '.repeat(Math.max(0, w - dispWidth(s)))

function formatAtomic(x: RAtomic): string[] {
  if (x.t === 'num') return formatNums(x.v)
  if (x.t === 'lgl') return x.v.map((b) => (b ? 'TRUE' : 'FALSE'))
  return (x as RChr & { factorCells?: boolean }).factorCells ? x.v : x.v.map((s) => `"${s}"`)
}

export const CONSOLE_WIDTH = 58

export function printValue(x: RVal, width = CONSOLE_WIDTH): string[] {
  if (x.t === 'null') return ['NULL']
  if (x.t === 'df') return printDf(x)
  if (x.t === 'mat') return printMat(x)
  if (x.t === 'list') {
    if (x.pretty) return x.pretty
    const out: string[] = []
    x.items.forEach(([k, v]) => out.push(`$${k}`, ...printValue(v, width), ''))
    return out
  }
  if (x.t === 'chr' && x.levels) {
    // 因子：不加引號，最後列出 Levels
    const lv = x.levels
    return [...printValue({ t: 'chr', v: x.v, names: x.names, levels: undefined, factorCells: true } as RChr, width), `Levels: ${lv.join(' ')}`]
  }
  if (x.t === 'num' && x.attr?.length) {
    const base = printValue({ t: 'num', v: x.v, names: x.names }, width)
    return [...base, ...x.attr.flatMap(([k, v]) => [`attr(,"${k}")`, ...printValue(v, width)])]
  }
  const cells = formatAtomic(x)
  if (cells.length === 0) return [x.t === 'num' ? 'numeric(0)' : x.t === 'lgl' ? 'logical(0)' : 'character(0)']
  const left = x.t === 'chr'
  if (x.names) {
    const w = Math.max(...cells.map(dispWidth), ...x.names.map(dispWidth))
    const per = Math.max(1, Math.floor((width + 1) / (w + 1)))
    const lines: string[] = []
    for (let i = 0; i < cells.length; i += per) {
      lines.push(x.names.slice(i, i + per).map((n) => padL(n, w)).join(' '))
      lines.push(cells.slice(i, i + per).map((c) => (left ? padR(c, w) : padL(c, w))).join(' '))
    }
    return lines
  }
  const w = Math.max(...cells.map(dispWidth))
  const pw = `[${cells.length}]`.length
  const per = Math.max(1, Math.floor((width - pw) / (w + 1)))
  const lines: string[] = []
  for (let i = 0; i < cells.length; i += per) {
    const items = cells.slice(i, i + per).map((c) => (left ? padR(c, w) : padL(c, w)))
    lines.push(padL(`[${i + 1}]`, pw) + ' ' + items.join(' '))
  }
  return lines
}

function printDf(df: RDf): string[] {
  if (df.cols.length === 0) return ['data frame with 0 columns and 0 rows']
  const rn = df.rows.map(String)
  const rw = Math.max(...rn.map(dispWidth))
  const cols = df.cols.map(([n, v]) => {
    const cells = isAtomic(v) ? (v.t === 'chr' ? v.v : formatAtomic(v)) : []
    const w = Math.max(dispWidth(n), ...cells.map(dispWidth))
    return { n, cells, w }
  })
  const lines = [' '.repeat(rw) + cols.map((c) => ' ' + padL(c.n, c.w)).join('')]
  if (df.nrow === 0) return [`[1] ${df.cols.map(([n]) => n).join(' ')}`, '<0 rows> (or 0-length row.names)']
  for (let i = 0; i < df.nrow; i++) lines.push(padR(rn[i], rw) + cols.map((c) => ' ' + padL(c.cells[i], c.w)).join(''))
  return lines
}

function printMat(m: RMat): string[] {
  const rn = m.rownames ?? Array.from({ length: m.nrow }, (_, i) => `[${i + 1},]`)
  const cn = m.colnames ?? Array.from({ length: m.ncol }, (_, j) => `[,${j + 1}]`)
  const rw = Math.max(...rn.map(dispWidth))
  const cols = cn.map((n, j) => {
    const cells = formatNums(m.v.slice(j * m.nrow, (j + 1) * m.nrow))
    return { n, cells, w: Math.max(dispWidth(n), ...cells.map(dispWidth)) }
  })
  const lines = [' '.repeat(rw) + cols.map((c) => ' ' + padL(c.n, c.w)).join('')]
  for (let i = 0; i < m.nrow; i++) lines.push(padR(rn[i], rw) + cols.map((c) => ' ' + padL(c.cells[i], c.w)).join(''))
  return lines
}

// ----------------------------------------------------------------- 色彩（暖紙圖紙配色）
export const PAPER = { ink: '#1D252D', wine: '#6B2F2C', green: '#3E6B53', amber: '#B87333', grey: '#8A9095', paper: '#DBD3C3' }
const COLOR_NAMES: Record<string, string> = {
  black: PAPER.ink, red: PAPER.wine, darkred: PAPER.wine, firebrick: PAPER.wine, green: PAPER.green, darkgreen: PAPER.green,
  forestgreen: PAPER.green, orange: PAPER.amber, darkorange: PAPER.amber, gold: PAPER.amber, grey: PAPER.grey, gray: PAPER.grey,
  blue: '#2F4A5E', steelblue: '#2F4A5E', navy: PAPER.ink, white: '#F4F1EA',
}
function colorOf(s: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s
  return COLOR_NAMES[s.toLowerCase()] ?? PAPER.ink
}

// ----------------------------------------------------------------- 直譯器
interface EvalArg { name?: string; val: RVal; node: Node | null }
type Builtin = (args: EvalArg[], it: Interp, raw: Arg[]) => RVal | { invisible: RVal }

function argOf(args: EvalArg[], name: string, pos: number): RVal | undefined {
  const named = args.find((a) => a.name === name)
  if (named) return named.val
  const positional = args.filter((a) => !a.name)
  return positional[pos]?.val
}
function strArg(args: EvalArg[], name: string): string | undefined {
  const v = args.find((a) => a.name === name)?.val
  return v ? asStr(v)[0] : undefined
}

function recycle2(a: RVal, b: RVal, f: (x: number, y: number) => number, op: string): RNum {
  const x = asNum(a, 'argument to binary operator')
  const y = asNum(b, 'argument to binary operator')
  if (x.length === 0 || y.length === 0) return num([])
  const n = Math.max(x.length, y.length)
  const out = Array.from({ length: n }, (_, i) => f(x[i % x.length], y[i % y.length]))
  const nm = names(a)?.length === n ? names(a) : names(b)?.length === n ? names(b) : undefined
  void op
  return num(out, nm)
}

function matArith(a: RVal, b: RVal, f: (x: number, y: number) => number): RVal | null {
  const m = a.t === 'mat' ? a : b.t === 'mat' ? b : null
  if (!m) return null
  const x = asNum(a)
  const y = asNum(b)
  const n = Math.max(x.length, y.length)
  return { ...m, v: Array.from({ length: n }, (_, i) => f(x[i % x.length], y[i % y.length])) }
}

export class Interp {
  env = new Map<string, RVal>()
  out: ConsoleLine[] = []
  plot: PlotSpec | null = null
  plotChanged = false
  lastVisible: RVal | null = null

  constructor(init?: Map<string, RVal>) {
    if (init) init.forEach((v, k) => this.env.set(k, v))
  }

  /** 執行一段程式碼；回傳是否成功（錯誤會寫入 out）。 */
  run(src: string): boolean {
    this.plotChanged = false
    let prog: Node[]
    try {
      prog = parse(src)
    } catch (e) {
      this.out.push({ kind: 'err', text: `Error: ${(e as Error).message}` })
      return false
    }
    for (const st of prog) {
      try {
        this.top(st)
      } catch (e) {
        if (e instanceof RError) this.out.push({ kind: 'err', text: e.call ? `Error in ${e.call} : ${e.message}` : `Error: ${e.message}` })
        else this.out.push({ kind: 'err', text: `Error: ${(e as Error).message}` })
        this.flushWarnings()
        return false
      }
      this.flushWarnings()
    }
    return true
  }

  /** 待印警告（比照 R：頂層呼叫結束、結果印出後才顯示）。 */
  pendingWarnings: { call: string; msg: string }[] = []
  warn(call: string, msg: string) {
    this.pendingWarnings.push({ call, msg })
  }
  flushWarnings() {
    const ws = this.pendingWarnings
    if (!ws.length) return
    this.pendingWarnings = []
    // R 的 PrintWarnings：呼叫＋訊息太長（> 75）時，訊息換到下一行並縮排兩格
    const line = (w: { call: string; msg: string }, pre: string) =>
      (pre ? 10 : 6) + w.call.length + w.msg.length > 75 ? [`${pre}In ${w.call} :`, `  ${w.msg}`] : [`${pre}In ${w.call} : ${w.msg}`]
    const lines = ws.length === 1 ? ['Warning message:', ...line(ws[0], '')] : ['Warning messages:', ...ws.flatMap((w, i) => line(w, `${i + 1}: `))]
    lines.forEach((text) => this.out.push({ kind: 'warn', text }))
  }

  top(n: Node) {
    if (n.k === 'assign') {
      this.assign(n.target, this.eval(n.value))
      return
    }
    const r = this.evalVis(n)
    if (r.visible) {
      this.lastVisible = r.val
      printValue(r.val).forEach((t) => this.out.push({ kind: 'out', text: t }))
    }
  }

  evalVis(n: Node): { val: RVal; visible: boolean } {
    if (n.k === 'call') {
      const r = this.call(n)
      if ('invisible' in r) return { val: r.invisible, visible: false }
      return { val: r, visible: true }
    }
    if (n.k === 'paren' && n.e.k === 'assign') {
      const v = this.eval(n.e.value)
      this.assign(n.e.target, v)
      return { val: v, visible: true }
    }
    return { val: this.eval(n), visible: true }
  }

  eval(n: Node): RVal {
    switch (n.k) {
      case 'num':
        return num([n.v])
      case 'str':
        return chr([n.v])
      case 'lgl':
        return lgl([n.v])
      case 'null':
        return NULLV
      case 'id': {
        const v = this.env.get(n.name)
        if (!v) {
          if (/^_+$/.test(n.name)) throw new RError('空格 ___ 還沒填')
          if (n.name === 'pi') return num([Math.PI])
          if (n.name === 'NaN') return num([NaN])
          if (n.name === 'NA') throw new RError('此終端不支援直接寫 NA')
          throw new RError(`object '${n.name}' not found`)
        }
        return v
      }
      case 'paren':
        return n.e.k === 'assign' ? this.evalVis(n).val : this.eval(n.e)
      case 'assign': {
        const v = this.eval(n.value)
        this.assign(n.target, v)
        return v
      }
      case 'un': {
        const v = this.eval(n.e)
        if (n.op === '!') return lgl(asLgl(v).map((b) => !b), names(v))
        if (n.op === '-') return v.t === 'mat' ? { ...v, v: v.v.map((x) => -x) } : num(asNum(v).map((x) => -x), names(v))
        return v
      }
      case 'bin':
        // 公式 y ~ x 不求值兩側：回傳帶語法樹的 formula 物件（lm 直接讀 AST）
        if (n.op === '~') return { t: 'list', items: [], cls: 'formula', fnode: n, pretty: [deparse(n)] }
        return this.binary(n.op, this.eval(n.l), this.eval(n.r))
      case 'call': {
        const r = this.call(n)
        return 'invisible' in r ? r.invisible : r
      }
      case 'dollar': {
        const o = this.eval(n.obj)
        if (o.t === 'df') {
          const c = o.cols.find(([k]) => k === n.name)
          return c ? c[1] : NULLV
        }
        if (o.t === 'list') {
          // R 的 $ 支援名稱前綴部分比對；此處先找完全相同，再找唯一前綴
          const exact = o.items.find(([k]) => k === n.name)
          if (exact) return exact[1]
          const pre = o.items.filter(([k]) => k.startsWith(n.name))
          return pre.length === 1 ? pre[0][1] : NULLV
        }
        if (isAtomic(o)) throw new RError('$ operator is invalid for atomic vectors')
        return NULLV
      }
      case 'index':
        return this.index(this.eval(n.obj), n.args, n.dbl)
    }
  }

  binary(op: string, a: RVal, b: RVal): RVal {
    const arith: Record<string, (x: number, y: number) => number> = {
      '+': (x, y) => x + y,
      '-': (x, y) => x - y,
      '*': (x, y) => x * y,
      '/': (x, y) => x / y,
      '^': (x, y) => x ** y,
      '%%': (x, y) => x - Math.floor(x / y) * y,
      '%/%': (x, y) => Math.floor(x / y),
    }
    if (arith[op]) {
      if (a.t === 'chr' || b.t === 'chr') throw new RError('non-numeric argument to binary operator', `${op}`)
      return matArith(a, b, arith[op]) ?? recycle2(a, b, arith[op], op)
    }
    if (op === ':') {
      const from = scalarNum(a, 'from')
      const to = scalarNum(b, 'to')
      const out: number[] = []
      if (from <= to) for (let x = from; x <= to + 1e-10; x++) out.push(x)
      else for (let x = from; x >= to - 1e-10; x--) out.push(x)
      return Number.isInteger(from) ? { t: 'num', v: out, int: true } : num(out)
    }
    const cmp: Record<string, (x: number | string, y: number | string) => boolean> = {
      '==': (x, y) => x === y,
      '!=': (x, y) => x !== y,
      '<': (x, y) => x < y,
      '>': (x, y) => x > y,
      '<=': (x, y) => x <= y,
      '>=': (x, y) => x >= y,
    }
    if (cmp[op]) {
      const useStr = a.t === 'chr' || b.t === 'chr'
      const x: (number | string)[] = useStr ? asStr(a) : asNum(a)
      const y: (number | string)[] = useStr ? asStr(b) : asNum(b)
      if (x.length === 0 || y.length === 0) return lgl([])
      const n = Math.max(x.length, y.length)
      const nm = names(a)?.length === n ? names(a) : names(b)?.length === n ? names(b) : undefined
      return lgl(Array.from({ length: n }, (_, i) => cmp[op](x[i % x.length], y[i % y.length])), nm)
    }
    if (op === '&' || op === '|') {
      const x = asLgl(a)
      const y = asLgl(b)
      const n = Math.max(x.length, y.length)
      return lgl(Array.from({ length: n }, (_, i) => (op === '&' ? x[i % x.length] && y[i % y.length] : x[i % x.length] || y[i % y.length])))
    }
    if (op === '&&' || op === '||') {
      const x = asLgl(a)[0]
      if (op === '&&' && !x) return lgl([false])
      if (op === '||' && x) return lgl([true])
      return lgl([asLgl(b)[0]])
    }
    if (op === '%in%') {
      const set = new Set(asStr(b))
      return lgl(asStr(a).map((s) => set.has(s)))
    }
    throw new RError(`operator ${op} 尚未支援`)
  }

  // ------------------------------------------------------------- 索引
  resolveIdx(iv: RVal, n: number, nms?: string[]): number[] {
    if (iv.t === 'lgl') {
      const out: number[] = []
      const m = Math.max(n, iv.v.length)
      for (let i = 0; i < m; i++) if (iv.v[i % iv.v.length]) out.push(i)
      return out
    }
    if (iv.t === 'chr') {
      return iv.v.map((s) => {
        const k = nms?.indexOf(s) ?? -1
        if (k < 0) throw new RError('subscript out of bounds')
        return k
      })
    }
    const v = asNum(iv).map(Math.trunc).filter((x) => x !== 0)
    if (v.length && v.every((x) => x < 0)) {
      const drop = new Set(v.map((x) => -x - 1))
      return Array.from({ length: n }, (_, i) => i).filter((i) => !drop.has(i))
    }
    if (v.some((x) => x < 0)) throw new RError("can't mix positive and negative subscripts")
    return v.map((x) => x - 1)
  }

  pick(x: RAtomic, idx: number[]): RAtomic {
    const nm = x.names ? idx.map((i) => x.names![i] ?? '<NA>') : undefined
    if (x.t === 'num') return num(idx.map((i) => (i < x.v.length ? x.v[i] : NaN)), nm)
    if (x.t === 'lgl') return lgl(idx.map((i) => x.v[i] ?? false), nm)
    return chr(idx.map((i) => x.v[i] ?? 'NA'), nm)
  }

  index(o: RVal, argNodes: (Node | null)[], dbl: boolean): RVal {
    if (o.t === 'list') {
      const a = argNodes[0]
      if (!a) return o
      const keys = o.items.map(([k]) => k)
      const idx = this.resolveIdx(this.eval(a), keys.length, keys)
      if (dbl) {
        const it = o.items[idx[0]]
        if (!it) throw new RError('subscript out of bounds')
        return it[1]
      }
      return { t: 'list', items: idx.map((i) => o.items[i]) }
    }
    if (o.t === 'df') {
      if (dbl || argNodes.length === 1) {
        const a = argNodes[0]
        if (!a) return o
        const iv = this.eval(a)
        const colNames = o.cols.map(([k]) => k)
        const idx = this.resolveIdx(iv, colNames.length, colNames)
        if (dbl) {
          const c = o.cols[idx[0]]
          if (!c) throw new RError('subscript out of bounds')
          return c[1]
        }
        return { ...o, cols: idx.map((i) => o.cols[i]) }
      }
      const [ra, ca] = argNodes
      const rows = ra ? this.resolveIdx(this.eval(ra), o.nrow) : Array.from({ length: o.nrow }, (_, i) => i)
      let cols = o.cols
      if (ca) {
        const colNames = o.cols.map(([k]) => k)
        cols = this.resolveIdx(this.eval(ca), colNames.length, colNames).map((i) => o.cols[i])
        if (cols.length === 1) return this.pick(cols[0][1] as RAtomic, rows)
      }
      return { t: 'df', cols: cols.map(([k, v]) => [k, this.pick(v as RAtomic, rows)]), nrow: rows.length, rows: rows.map((i) => o.rows[i]) }
    }
    if (o.t === 'mat') {
      const [ra, ca] = argNodes
      if (argNodes.length !== 2) throw new RError('矩陣請用 m[列, 欄]')
      const rows = ra ? this.resolveIdx(this.eval(ra), o.nrow, o.rownames) : Array.from({ length: o.nrow }, (_, i) => i)
      const cols = ca ? this.resolveIdx(this.eval(ca), o.ncol, o.colnames) : Array.from({ length: o.ncol }, (_, i) => i)
      if (rows.length === 1 || cols.length === 1) {
        const v: number[] = []
        const nm: string[] = []
        for (const j of cols) for (const i of rows) {
          v.push(o.v[j * o.nrow + i])
          nm.push(rows.length === 1 ? o.colnames?.[j] ?? '' : o.rownames?.[i] ?? '')
        }
        // m[i, j] 單一元素：比照 R 不帶名稱
        return num(v, rows.length === 1 && cols.length === 1 ? undefined : nm.every((s) => s) ? nm : undefined)
      }
      const v: number[] = []
      for (const j of cols) for (const i of rows) v.push(o.v[j * o.nrow + i])
      return { t: 'mat', v, nrow: rows.length, ncol: cols.length, rownames: o.rownames && rows.map((i) => o.rownames![i]), colnames: o.colnames && cols.map((j) => o.colnames![j]) }
    }
    if (!isAtomic(o)) throw new RError('object is not subsettable')
    if (argNodes.length > 1) throw new RError('incorrect number of dimensions')
    const a = argNodes[0]
    if (!a) return o
    const idx = this.resolveIdx(this.eval(a), o.v.length, o.names)
    const r = this.pick(o, idx)
    if (dbl) return { ...r, names: undefined } as RAtomic
    return r
  }

  assign(target: Node, v: RVal) {
    if (target.k === 'id' || target.k === 'str') {
      const name = target.k === 'id' ? target.name : target.v
      this.env.set(name, v)
      return
    }
    if (target.k === 'call' && target.fn === 'names' && target.args[0]?.value?.k === 'id') {
      const nm = target.args[0].value.name
      const x = this.env.get(nm)
      if (!x || !isAtomic(x)) throw new RError(`object '${nm}' not found`)
      const ns = asStr(v)
      this.env.set(nm, { ...x, names: x.v.map((_, i) => ns[i] ?? '') } as RAtomic)
      return
    }
    if (target.k === 'index' && target.obj.k === 'id' && target.args.length === 1 && target.args[0]) {
      const nm = target.obj.name
      const x = this.env.get(nm)
      if (!x || !isAtomic(x)) throw new RError(`object '${nm}' not found`)
      const idx = this.resolveIdx(this.eval(target.args[0]), x.v.length, x.names)
      if (x.t === 'chr' || v.t === 'chr') throw new RError('此終端只支援數值向量的索引指派')
      const vals = asNum(v)
      const out = [...asNum(x)]
      idx.forEach((i, k) => (out[i] = vals[k % vals.length]))
      this.env.set(nm, num(out, x.names))
      return
    }
    if (target.k === 'dollar' && target.obj.k === 'id') {
      const nm = target.obj.name
      const x = this.env.get(nm)
      if (!x || x.t !== 'df') throw new RError(`object '${nm}' not found`)
      const cols = x.cols.filter(([k]) => k !== target.name)
      const n = len(v)
      if (n !== x.nrow && n !== 1) throw new RError(`replacement has ${n} rows, data has ${x.nrow}`)
      const val = n === 1 && isAtomic(v) ? this.pick(v, Array(x.nrow).fill(0)) : v
      this.env.set(nm, { ...x, cols: [...cols, [target.name, val]] })
      return
    }
    throw new RError('invalid assignment target')
  }

  // ------------------------------------------------------------- 函式呼叫
  call(n: Extract<Node, { k: 'call' }>): RVal | { invisible: RVal } {
    const f = BUILTINS[n.fn]
    if (!f) {
      if (this.env.has(n.fn)) throw new RError(`could not find function "${n.fn}"`)
      throw new RError(`could not find function "${n.fn}"`)
    }
    const lazy = NSE.has(n.fn)
    const args: EvalArg[] = lazy
      ? []
      : n.args.filter((a) => a.value).map((a) => ({ name: a.name, val: this.eval(a.value!), node: a.value }))
    try {
      return f(args, this, n.args)
    } catch (e) {
      if (e instanceof RError && !e.call) e.call = `${n.fn}(${n.args.length ? '...' : ''})`
      throw e
    }
  }

  newPlot(p: PlotSpec) {
    this.plot = p
    this.plotChanged = true
  }
  addLayer(l: PlotLayer, fn: string) {
    if (!this.plot) throw new RError('plot.new has not been called yet', fn)
    this.plot = { ...this.plot, layers: [...this.plot.layers, l] }
    this.plotChanged = true
  }
}

const NSE = new Set(['subset', 'with', 'tapply', 'lm'])

// ----------------------------------------------------------------- 機率分配（高精度，與 R 4.3.1 誤差 < 1e-12）
/** 標準常態反函數：Wichura AS241（PPND16），即 R 的 qnorm.c 演算法。 */
export function qnormStd(p: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1) return NaN
  if (p === 0) return -Infinity
  if (p === 1) return Infinity
  const q = p - 0.5
  let val: number
  if (Math.abs(q) <= 0.425) {
    const r = 0.180625 - q * q
    val =
      (q *
        (((((((r * 2509.0809287301226727 + 33430.575583588128105) * r + 67265.770927008700853) * r + 45921.953931549871457) * r + 13731.693765509461125) * r +
          1971.5909503065514427) *
          r +
          133.14166789178437745) *
          r +
          3.387132872796366608)) /
      (((((((r * 5226.495278852545925 + 28729.085735721942674) * r + 39307.89580009271061) * r + 21213.794301586595867) * r + 5394.1960214247511077) * r +
        687.1870074920579083) *
        r +
        42.313330701600911252) *
        r +
        1)
    return val
  }
  let r = q < 0 ? p : 1 - p
  r = Math.sqrt(-Math.log(r))
  if (r <= 5) {
    r -= 1.6
    val =
      (((((((r * 7.7454501427834140764e-4 + 0.0227238449892691845833) * r + 0.24178072517745061177) * r + 1.27045825245236838258) * r + 3.64784832476320460504) * r +
        5.7694972214606914055) *
        r +
        4.6303378461565452959) *
        r +
        1.42343711074968357734) /
      (((((((r * 1.05075007164441684324e-9 + 5.475938084995344946e-4) * r + 0.0151986665636164571966) * r + 0.14810397642748007459) * r + 0.68976733498510000455) * r +
        1.6763848301838038494) *
        r +
        2.05319162663775882187) *
        r +
        1)
  } else {
    r -= 5
    val =
      (((((((r * 2.01033439929228813265e-7 + 2.71155556874348757815e-5) * r + 0.0012426609473880784386) * r + 0.026532189526576123093) * r + 0.29656057182850489123) * r +
        1.7848265399172913358) *
        r +
        5.4637849111641143699) *
        r +
        6.6579046435011037772) /
      (((((((r * 2.04426310338993978564e-15 + 1.4215117583164458887e-7) * r + 1.8463183175100546818e-5) * r + 7.868691311456132591e-4) * r + 0.0148753612908506148525) * r +
        0.13692988092273580531) *
        r +
        0.59983220655588793769) *
        r +
        1)
  }
  return q < 0 ? -val : val
}

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012,
  9.9843695780195716e-6, 1.5056327351493116e-7,
]
/** log Γ(x)（Lanczos g = 7，相對誤差 ~1e-15）。 */
export function lgammaFn(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgammaFn(1 - x)
  x -= 1
  let a = LANCZOS[0]
  const t = x + 7.5
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i)
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a)
}
/** 不完全 Beta 連分式（修正 Lentz 法）。 */
function betacf(a: number, b: number, x: number): number {
  const TINY = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < TINY) d = TINY
  d = 1 / d
  let h = d
  for (let m = 1; m <= 2000; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < TINY) d = TINY
    c = 1 + aa / c
    if (Math.abs(c) < TINY) c = TINY
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < TINY) d = TINY
    c = 1 + aa / c
    if (Math.abs(c) < TINY) c = TINY
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 1e-16) break
  }
  return h
}
/** 正則化不完全 Beta I_x(a, b)。 */
function ibeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const lbt = lgammaFn(a + b) - lgammaFn(a) - lgammaFn(b) + a * Math.log(x) + b * Math.log1p(-x)
  const bt = Math.exp(lbt)
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a
  return 1 - (bt * betacf(b, a, 1 - x)) / b
}
/** Student t 上尾機率 P(T > t)，t ≥ 0。 */
function ptUpper(t: number, df: number): number {
  const x = df / (df + t * t)
  return 0.5 * ibeta(x, df / 2, 0.5)
}
export function ptFn(t: number, df: number): number {
  if (!Number.isFinite(t)) return t > 0 ? 1 : 0
  return t >= 0 ? 1 - ptUpper(t, df) : ptUpper(-t, df)
}
function dtFn(t: number, df: number): number {
  return Math.exp(lgammaFn((df + 1) / 2) - lgammaFn(df / 2) - 0.5 * Math.log(df * Math.PI) - ((df + 1) / 2) * Math.log1p((t * t) / df))
}
/** Student t 反函數：以常態近似起步，於尾機率上做 Newton＋二分保護（與 R 4.3.1 誤差 < 1e-12）。 */
export function qtFn(p: number, df: number): number {
  if (Number.isNaN(p) || Number.isNaN(df) || p < 0 || p > 1 || df <= 0) return NaN
  if (p === 0.5) return 0
  if (p === 0) return -Infinity
  if (p === 1) return Infinity
  if (!Number.isFinite(df)) return qnormStd(p)
  const upper = p > 0.5
  const tail = upper ? 1 - p : p // 目標上尾機率（以 |t| 計）
  let lo = 0
  let hi = 1
  while (ptUpper(hi, df) > tail) {
    lo = hi
    hi *= 2
    if (hi > 1e300) break
  }
  let t = Math.min(Math.max(Math.abs(qnormStd(p)), lo), hi)
  for (let i = 0; i < 200; i++) {
    const f = ptUpper(t, df) - tail
    if (f > 0) lo = t
    else hi = t
    let next = t + f / dtFn(t, df)
    if (!(next > lo && next < hi)) next = (lo + hi) / 2
    if (Math.abs(next - t) <= 1e-15 * Math.max(1, Math.abs(t))) {
      t = next
      break
    }
    t = next
  }
  return upper ? t : -t
}
const M_LN_SQRT_2PI_N = 0.918938533204672741780329736406
/** 常態密度（與 R dnorm 相同定義；log = TRUE 時回傳對數密度）。 */
export function dnormFn(x: number, mu: number, sd: number, lg = false): number {
  if (Number.isNaN(x) || Number.isNaN(mu) || Number.isNaN(sd) || sd < 0) return NaN
  if (sd === 0) return x === mu ? Infinity : lg ? -Infinity : 0
  const z = (x - mu) / sd
  const d = -(M_LN_SQRT_2PI_N + 0.5 * z * z + Math.log(sd))
  return lg ? d : Math.exp(d)
}
export function pnormStd(x: number): number {
  // 互補誤差函數（W. J. Cody 有理逼近的簡化：以 t 分配大自由度不夠精確，故採 erfc 連分式）
  if (!Number.isFinite(x)) return x > 0 ? 1 : 0
  const z = Math.abs(x) / Math.SQRT2
  let erfc: number
  if (z < 3) {
    // 泰勒級數求 erf
    let sum = z
    let term = z
    for (let n = 1; n < 200; n++) {
      term *= (-z * z) / n
      const add = term / (2 * n + 1)
      sum += add
      if (Math.abs(add) < 1e-17 * Math.abs(sum)) break
    }
    erfc = 1 - (2 / Math.sqrt(Math.PI)) * sum
  } else {
    // 連分式求 erfc
    let f = 0
    for (let n = 60; n >= 1; n--) f = n / 2 / (z + f)
    erfc = Math.exp(-z * z) / Math.sqrt(Math.PI) / (z + f)
  }
  return x >= 0 ? 1 - erfc / 2 : erfc / 2
}

/** R 的 format(x, digits = d)：有效位數格式（供 t.test 摘要列印）。 */
function signifStr(x: number, d: number): string {
  if (!Number.isFinite(x)) return fmtScalar(x)
  if (x !== 0 && (Math.abs(x) < 1e-4 || Math.abs(x) >= 1e15)) {
    const [m, e] = x.toExponential(d - 1).split('e')
    const mm = m.includes('.') ? m.replace(/0+$/, '').replace(/\.$/, '') : m
    const ee = Number(e)
    return `${mm}e${ee < 0 ? '-' : '+'}${String(Math.abs(ee)).padStart(2, '0')}`
  }
  return formatNums([Number(x.toPrecision(d))], d)[0]
}
function formatPval(p: number): string {
  if (p < 2.2e-16) return '< 2.2e-16'
  return `= ${signifStr(p, 4)}`
}
/** 以 R 的 factor 規則取得分組水準：有 levels 用 levels，否則排序後的唯一值。 */
function groupKeys(x: RVal): { keys: string[]; codes: string[] } {
  if (x.t === 'chr') return { keys: x.levels ?? [...new Set(x.v)].sort(), codes: x.v }
  if (x.t === 'lgl') {
    const codes: string[] = x.v.map((b) => (b ? 'TRUE' : 'FALSE'))
    return { keys: ['FALSE', 'TRUE'].filter((k) => codes.includes(k)), codes }
  }
  const xs = asNum(x)
  const uniq = [...new Set(xs)].sort((a, b) => a - b)
  return { keys: uniq.map(fmtScalar), codes: xs.map(fmtScalar) }
}

function concat(args: EvalArg[]): RVal {
  const vals = args.filter((a) => a.val.t !== 'null')
  if (vals.length === 0) return NULLV
  const hasNames = vals.some((a) => a.name || names(a.val))
  const kind = vals.some((a) => a.val.t === 'chr') ? 'chr' : vals.some((a) => a.val.t === 'num' || a.val.t === 'mat') ? 'num' : 'lgl'
  const nm: string[] = []
  const out: (number | string | boolean)[] = []
  for (const a of vals) {
    const v = a.val
    if (v.t === 'df') throw new RError('c() 不能合併 data.frame')
    const items = kind === 'chr' ? asStr(v) : kind === 'num' ? asNum(v) : asLgl(v)
    items.forEach((x, i) => {
      out.push(x)
      const own = names(v)?.[i] ?? ''
      nm.push(a.name ? (items.length > 1 ? `${a.name}${own || i + 1}` : a.name) : own)
    })
  }
  const ns = hasNames ? nm : undefined
  if (kind === 'chr') return chr(out as string[], ns)
  if (kind === 'num') return num(out as number[], ns)
  return lgl(out as boolean[], ns)
}

const SUMMARY_LABELS = ['Min.', '1st Qu.', 'Median', 'Mean', '3rd Qu.', 'Max.'] as const
function quantile7(xs: number[], p: number): number {
  const v = [...xs].sort((a, b) => a - b)
  if (v.length === 0) return NaN
  const h = (v.length - 1) * p
  const lo = Math.floor(h)
  const hi = Math.min(v.length - 1, lo + 1)
  return v[lo] + (h - lo) * (v[hi] - v[lo])
}
function summaryNums(xs: number[]): number[] {
  const mean = xs.reduce((a, b) => a + b, 0) / (xs.length || 1)
  return [quantile7(xs, 0), quantile7(xs, 0.25), quantile7(xs, 0.5), mean, quantile7(xs, 0.75), quantile7(xs, 1)]
}
/** R 的 summary 列印採 4 位有效數字。 */
function signif4(x: number): number {
  if (!Number.isFinite(x) || x === 0) return x
  const d = 4 - 1 - Math.floor(Math.log10(Math.abs(x)))
  const k = 10 ** d
  return Math.round(x * k) / k
}

/** 彙總函式的數值：資料框攤平所有欄（比照 R 的 max(df)），na.rm 不算資料。 */
function flatNums(args: EvalArg[]): number[] {
  return args.filter((a) => a.name !== 'na.rm').flatMap((a) => (a.val.t === 'df' ? a.val.cols.flatMap(([, v]) => asNum(v)) : asNum(a.val)))
}
function summaryFn(f: (xs: number[]) => number, empty?: number): Builtin {
  return (args) => {
    const xs = flatNums(args)
    if (xs.length === 0 && empty !== undefined) return num([empty])
    return num([f(xs)])
  }
}
function mapFn(f: (x: number) => number): Builtin {
  return (args) => {
    const x = args[0]?.val ?? NULLV
    if (x.t === 'mat') return { ...x, v: x.v.map(f) }
    return num(asNum(x).map(f), names(x))
  }
}
function headTail(fromEnd: boolean): Builtin {
  return (args) => {
    const x = args[0].val
    const nArg = argOf(args, 'n', 1)
    const kRaw = nArg ? scalarNum(nArg, 'n') : 6
    // head(x, -n)：去掉最後 n 個；tail(x, -n)：去掉最前 n 個
    const size = x.t === 'df' ? x.nrow : isAtomic(x) ? x.v.length : 0
    const k = kRaw < 0 ? Math.max(0, size + kRaw) : kRaw
    if (x.t === 'df') {
      const rows = fromEnd ? Array.from({ length: Math.min(k, x.nrow) }, (_, i) => x.nrow - Math.min(k, x.nrow) + i) : Array.from({ length: Math.min(k, x.nrow) }, (_, i) => i)
      return { t: 'df', cols: x.cols.map(([c, v]) => [c, pickAny(v, rows)]), nrow: rows.length, rows: rows.map((i) => x.rows[i]) }
    }
    if (!isAtomic(x)) return x
    const n = x.v.length
    const idx = fromEnd ? Array.from({ length: Math.min(k, n) }, (_, i) => n - Math.min(k, n) + i) : Array.from({ length: Math.min(k, n) }, (_, i) => i)
    return pickAny(x, idx)
  }
}
function pickAny(v: RVal, idx: number[]): RVal {
  if (!isAtomic(v)) return v
  const nm = v.names ? idx.map((i) => v.names![i]) : undefined
  if (v.t === 'num') {
    const out = num(idx.map((i) => v.v[i]), nm)
    return v.int ? { ...out, int: true } : out
  }
  if (v.t === 'lgl') return lgl(idx.map((i) => v.v[i]), nm)
  const out = chr(idx.map((i) => v.v[i]), nm)
  return v.levels ? { ...out, levels: v.levels } : out
}

// ----------------------------------------------------------------- str()（比照 R 4.3.1 str.default，vec.len = 4）
/** format(x, digits = 3, drop0trailing = TRUE) */
function strNums(xs: number[]): string[] {
  const d = xs.reduce((m, x) => Math.max(m, decimalsFor(x, 3)), 0)
  return xs.map((x) => {
    const s = fmtFinite(x, d)
    return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s
  })
}
function strVec(x: RVal): { type: string; cells: string[]; n: number } {
  if (x.t === 'lgl') return { type: 'logi', cells: x.v.slice(0, 6).map((b) => (b ? 'TRUE' : 'FALSE')), n: x.v.length }
  if (x.t === 'chr') {
    if (x.levels) {
      const lev = x.levels.map((l) => `"${l}"`)
      const lenl: number[] = []
      lev.forEach((l, i) => lenl.push((i ? lenl[i - 1] : 0) + 3 + dispWidth(l) - 2))
      const ml = lev.length <= 1 || lenl[lev.length - 1] <= 13 ? lev.length : lenl.findIndex((w) => w > 13) + 1
      const shown = lev.slice(0, ml).join(',') + (ml < lev.length ? ',..' : '')
      const codes = x.v.slice(0, 10).map((s) => String(x.levels!.indexOf(s) + 1))
      return { type: `Factor w/ ${lev.length} level${lev.length === 1 ? '' : 's'} ${shown}:`, cells: codes, n: x.v.length }
    }
    return { type: 'chr', cells: x.v.slice(0, 4).map((s) => `"${s}"`), n: x.v.length }
  }
  if (x.t === 'num') {
    if (x.int) return { type: 'int', cells: x.v.slice(0, 10).map((v) => String(v)), n: x.v.length }
    const first = x.v.slice(0, 10)
    const simple = first.every((v) => v === 0 || Math.abs(v - Number(v.toPrecision(3))) <= 1e-12 * Math.max(1, Math.abs(v)))
    return { type: 'num', cells: strNums(x.v.slice(0, simple ? 10 : 5)), n: x.v.length }
  }
  return { type: x.t, cells: [], n: 0 }
}
const more = (s: { cells: string[]; n: number }) => (s.n > s.cells.length ? ' ...' : '')
function strLines(x: RVal): string[] {
  if (x.t === 'null') return [' NULL']
  if (x.t === 'df') {
    const w = Math.max(0, ...x.cols.map(([k]) => dispWidth(k)))
    return [
      `'data.frame':\t${x.nrow} obs. of  ${x.cols.length} variable${x.cols.length === 1 ? '' : 's'}:`,
      ...x.cols.map(([k, v]) => {
        const s = strVec(v)
        return ` $ ${padR(k, w)}: ${s.type}${s.type.startsWith('Factor') ? ' ' : '  '}${s.cells.join(' ')}${more(s)}`
      }),
    ]
  }
  if (x.t === 'mat') {
    const s = strVec({ t: 'num', v: x.v })
    return [` ${s.type} [1:${x.nrow}, 1:${x.ncol}] ${s.cells.join(' ')}${more(s)}`]
  }
  if (x.t === 'list') return [`List of ${x.items.length}`, ...x.items.map(([k, v]) => ` $ ${k}: ${strLines(v)[0].trim()}`)]
  const s = strVec(x)
  if (s.type.startsWith('Factor')) return [` ${s.type} ${s.cells.join(' ')}${more(s)}`]
  const named = 'names' in x && x.names ? ' Named' : ''
  return [`${named} ${s.type} ${s.n > 1 ? `[1:${s.n}] ` : ''}${s.cells.join(' ')}${more(s)}`]
}

function evalWithDf(it: Interp, dfNode: Arg | undefined, exprNode: Arg | undefined): { df: RDf; val: RVal } {
  if (!dfNode?.value) throw new RError('argument "x" is missing')
  const df = it.eval(dfNode.value)
  if (df.t !== 'df') throw new RError('第一個參數必須是 data.frame')
  if (!exprNode?.value) return { df, val: lgl(Array(df.nrow).fill(true)) }
  const saved = new Map(it.env)
  df.cols.forEach(([k, v]) => it.env.set(k, v))
  try {
    return { df, val: it.eval(exprNode.value) }
  } finally {
    it.env = saved
  }
}

function sprintfOne(fmt: string, vals: RVal[], i: number): string {
  let k = 0
  return fmt.replace(/%(%|[-+ 0]*\d*(?:\.\d+)?[dfsieg])/g, (_m, spec: string) => {
    if (spec === '%') return '%'
    const v = vals[k++]
    if (!v) throw new RError('too few arguments')
    const type = spec[spec.length - 1]
    const prec = /\.(\d+)/.exec(spec)?.[1]
    const width = /^[-+ 0]*(\d+)/.exec(spec)?.[1]
    let s: string
    if (type === 's') s = asStr(v)[i % len(v)]
    else {
      const x = asNum(v)[i % len(v)]
      if (type === 'd' || type === 'i') {
        if (!Number.isInteger(x)) throw new RError("invalid format '%d'; use format %f, %e, %g or %a for numeric objects")
        s = String(x)
      } else if (type === 'e') s = x.toExponential(prec ? Number(prec) : 6)
      else if (type === 'g') s = formatNums([x], prec ? Number(prec) : 6)[0]
      else s = fixedR(x, prec ? Number(prec) : 6)
    }
    if (width) s = spec.startsWith('-') ? padR(s, Number(width)) : padL(s, Number(width))
    return s
  })
}

function plotRange(xs: number[], expand = 0.04): [number, number] {
  const f = xs.filter(Number.isFinite)
  if (!f.length) return [0, 1]
  let lo = Math.min(...f)
  let hi = Math.max(...f)
  if (lo === hi) {
    lo -= 0.5
    hi += 0.5
  }
  const d = (hi - lo) * expand
  return [lo - d, hi + d]
}
function limArg(args: EvalArg[], name: string): [number, number] | undefined {
  const v = args.find((a) => a.name === name)?.val
  if (!v) return undefined
  const x = asNum(v)
  return x.length >= 2 ? [x[0], x[1]] : undefined
}
function colorsArg(args: EvalArg[], n: number, dflt: string): string[] {
  const v = args.find((a) => a.name === 'col')?.val
  const cs = v ? asStr(v).map(colorOf) : [dflt]
  return Array.from({ length: n }, (_, i) => cs[i % cs.length])
}

// ----------------------------------------------------------------- deparse（比照 R 的 deparse：data.name、Call 列印、係數名稱）
/** R deparse 時兩側不加空白的運算子 */
const DEPARSE_TIGHT = new Set(['^', ':', '/', '%%', '%/%'])
const SYNTACTIC_NAME = /^(?:[\p{L}][\p{L}\p{N}._]*|\.(?:[\p{L}._][\p{L}\p{N}._]*)?)$/u
export function deparse(n: Node | null): string {
  if (!n) return ''
  switch (n.k) {
    case 'num':
      return formatR([n.v], 15)[0]
    case 'str':
      return JSON.stringify(n.v)
    case 'lgl':
      return n.v ? 'TRUE' : 'FALSE'
    case 'null':
      return 'NULL'
    case 'id':
      return SYNTACTIC_NAME.test(n.name) ? n.name : `\`${n.name}\``
    case 'un':
      return `${n.op}${deparse(n.e)}`
    case 'bin':
      return DEPARSE_TIGHT.has(n.op) ? `${deparse(n.l)}${n.op}${deparse(n.r)}` : `${deparse(n.l)} ${n.op} ${deparse(n.r)}`
    case 'assign':
      return `${deparse(n.target)} <- ${deparse(n.value)}`
    case 'call':
      return `${n.fn}(${n.args.map((a) => (a.name !== undefined ? `${a.name} = ` : '') + deparse(a.value)).join(', ')})`
    case 'index':
      return `${deparse(n.obj)}${n.dbl ? '[[' : '['}${n.args.map(deparse).join(', ')}${n.dbl ? ']]' : ']'}`
    case 'dollar':
      return `${deparse(n.obj)}$${n.name}`
    case 'paren':
      return `(${deparse(n.e)})`
  }
}
function deparseCall(fn: string, raw: Arg[]): string {
  return deparse({ k: 'call', fn, args: raw })
}

// ----------------------------------------------------------------- R 的 formatReal（print.c）：固定／科學記號擇短、共同小數位、右對齊
function sciParts(x: number, digits: number): { kp: number; nsig: number } {
  if (x === 0) return { kp: 0, nsig: 1 }
  const [m, e] = Math.abs(x).toExponential(Math.max(0, digits - 1)).split('e')
  const ds = m.replace('.', '')
  let nsig = ds.length
  for (let j = ds.length - 1; j > 0 && ds[j] === '0'; j--) nsig--
  return { kp: Number(e), nsig }
}
/** R 的 format(x, digits = d)：整個向量共用一種格式並補到共同寬度。 */
export function formatR(xs: number[], digits = 7): string[] {
  let rgt = 0
  let mxsl = 1
  let mxe = -Infinity
  let mne = Infinity
  let mxns = 0
  let neg = 0
  let wSpecial = 0
  let nFinite = 0
  for (const x of xs) {
    if (!Number.isFinite(x)) {
      wSpecial = Math.max(wSpecial, x === -Infinity ? 4 : 3)
      continue
    }
    nFinite++
    const { kp, nsig } = sciParts(x, digits)
    const isNeg = x < 0 ? 1 : 0
    if (isNeg) neg = 1
    const left = kp + 1
    mxsl = Math.max(mxsl, isNeg + (left <= 0 ? 1 : left))
    rgt = Math.max(rgt, nsig - kp - 1)
    mxe = Math.max(mxe, kp)
    mne = Math.min(mne, kp)
    mxns = Math.max(mxns, nsig)
  }
  let fixed = true
  let w = 0
  let d = 0
  let e = 1
  if (nFinite) {
    const wF = mxsl + rgt + (rgt ? 1 : 0)
    e = mxe >= 100 || mne <= -99 ? 2 : 1
    d = mxns - 1
    const wE = neg + (d > 0 ? 1 : 0) + d + 4 + e
    fixed = wF <= wE
    w = fixed ? wF : wE
  }
  w = Math.max(w, wSpecial)
  return xs.map((x) => {
    let s: string
    if (Number.isNaN(x)) s = 'NaN'
    else if (!Number.isFinite(x)) s = x > 0 ? 'Inf' : '-Inf'
    else if (fixed) s = x.toFixed(rgt)
    else {
      const [m, ex] = x.toExponential(d).split('e')
      const en = Number(ex)
      s = `${m}e${en < 0 ? '-' : '+'}${String(Math.abs(en)).padStart(e + 1, '0')}`
    }
    return padL(s, w)
  })
}
const fmtR = (x: number, digits = 7) => formatR([x], digits)[0]
/** R 的 round(x, digits)：digits 先四捨五入成整數。 */
function roundR(x: number, digits: number): number {
  const k = Math.floor(digits + 0.5)
  if (!Number.isFinite(x)) return x
  if (k > 20) return x
  if (k >= 0) return Number(x.toFixed(k))
  const p = 10 ** -k
  return Math.round(x / p) * p
}
const signifR = (x: number, d: number) => (Number.isFinite(x) ? Number(x.toPrecision(Math.max(1, d))) : x)
/** formatC(x, digits = d)：C 的 "%.dg"。 */
function fmtG(x: number, d: number): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'NaN' : x > 0 ? 'Inf' : '-Inf'
  if (x === 0) return '0'
  const [m, e] = x.toExponential(d - 1).split('e')
  const E = Number(e)
  const strip = (s: string) => (s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s)
  if (E < -4 || E >= d) return `${strip(m)}e${E < 0 ? '-' : '+'}${String(Math.abs(E)).padStart(2, '0')}`
  return strip(x.toFixed(d - 1 - E))
}
const DBL_EPS = 2.220446049250313e-16
/** R 的 format.pval(pv, digits)。 */
function formatPvalR(pv: number[], digits: number): string[] {
  const is0 = pv.map((p) => p < DBL_EPS)
  const r = pv.map(() => '')
  const idx = pv.map((_, i) => i).filter((i) => !is0[i])
  if (idx.length) {
    const expo = idx.map((i) => Math.floor(Math.log10(pv[i] > 0 ? pv[i] : 1e-50)))
    const fixp = expo.map((e) => e >= -3 || (e === -4 && digits > 1))
    for (const want of [true, false]) {
      const sub = idx.filter((_, j) => fixp[j] === want)
      formatR(sub.map((i) => pv[i]), digits).forEach((s, k) => (r[sub[k]] = s))
    }
  }
  if (is0.some(Boolean)) {
    let dg = Math.max(1, digits - 2)
    let sep: string
    if (idx.length) {
      const nc = Math.max(...idx.map((i) => r[i].length))
      if (dg > 1 && dg + 6 > nc) dg = Math.max(1, nc - 7)
      sep = dg === 1 && nc <= 6 ? '' : ' '
    } else sep = dg === 1 ? '' : ' '
    const s = `<${sep}${fmtR(DBL_EPS, dg)}`
    is0.forEach((z, i) => z && (r[i] = s))
  }
  return r
}
/** R 的 print(具名向量)：每格右對齊到共同寬度，後接 gap 個空白（比照 printNamedVector）。 */
function namedVecLines(nms: string[], cells: string[], gap = 1, width = 80): string[] {
  const w = Math.max(0, ...nms.map(dispWidth), ...cells.map(dispWidth))
  const per = Math.max(1, Math.floor(width / (w + gap)))
  const out: string[] = []
  for (let i = 0; i < cells.length; i += per) {
    out.push(nms.slice(i, i + per).map((s) => padL(s, w) + ' '.repeat(gap)).join(''))
    out.push(cells.slice(i, i + per).map((s) => padL(s, w) + ' '.repeat(gap)).join(''))
  }
  return out
}
/** R 的 strwrap(x, width)：每行寬度小於 width。 */
function strwrapR(text: string, width = 72): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const out: string[] = []
  let cur = ''
  for (const wd of words) {
    if (!cur) cur = wd
    else if (cur.length + 1 + wd.length < width) cur += ' ' + wd
    else {
      out.push(cur)
      cur = wd
    }
  }
  if (cur) out.push(cur)
  return out
}
/** R 的 print.htest。 */
function htestPretty(h: {
  method: string
  dataName: string
  stat?: [string, number]
  param?: [string, number]
  pval: number
  alternative?: string
  nullValue?: [string, number]
  ci?: number[]
  level?: number
  estimate?: [string, number]
}): string[] {
  const out = ['', ...strwrapR(h.method).map((s) => '\t' + s), '', `data:  ${h.dataName}`]
  const parts: string[] = []
  if (h.stat) parts.push(`${h.stat[0]} = ${fmtR(h.stat[1], 5)}`)
  if (h.param) parts.push(`${h.param[0]} = ${fmtR(h.param[1], 5)}`)
  const fp = formatPvalR([h.pval], 4)[0]
  parts.push(`p-value ${fp.startsWith('<') ? fp : `= ${fp}`}`)
  out.push(...strwrapR(parts.join(', ')))
  if (h.alternative) {
    if (h.nullValue) {
      const alt = h.alternative === 'less' ? 'less than' : h.alternative === 'greater' ? 'greater than' : 'not equal to'
      out.push(`alternative hypothesis: true ${h.nullValue[0]} is ${alt} ${fmtR(h.nullValue[1], 7)}`)
    } else out.push(`alternative hypothesis: ${h.alternative}`)
  }
  if (h.ci && h.level !== undefined) out.push(`${fmtR(100 * h.level, 7)} percent confidence interval:`, ` ${formatR(h.ci, 7).join(' ')}`)
  if (h.estimate) out.push('sample estimates:', ...namedVecLines([h.estimate[0]], formatR([h.estimate[1]], 7), 1))
  out.push('')
  return out
}

/** 參數比對（比照 R：完全名稱 → 唯一前綴 → 依位置補上）。 */
function matchArgs<T extends { name?: string }>(args: T[], formals: string[], show: (a: T) => string): Record<string, T | undefined> {
  const out: Record<string, T | undefined> = {}
  const left = new Set(formals)
  const rest: T[] = []
  for (const a of args) {
    if (a.name !== undefined && left.has(a.name)) {
      out[a.name] = a
      left.delete(a.name)
    } else rest.push(a)
  }
  const posArgs: T[] = []
  for (const a of rest) {
    if (a.name === undefined) {
      posArgs.push(a)
      continue
    }
    const cand = [...left].filter((f) => f.startsWith(a.name!))
    if (cand.length !== 1) throw new RError(`unused argument (${a.name} = ${show(a)})`)
    out[cand[0]] = a
    left.delete(cand[0])
  }
  const order = formals.filter((f) => left.has(f))
  posArgs.forEach((a, i) => {
    if (i >= order.length) throw new RError(`unused argument (${show(a)})`)
    out[order[i]] = a
  })
  return out
}
const showEval = (a: EvalArg) => deparse(a.node)
function matchAlt(v: RVal | undefined): string {
  if (!v) return 'two.sided'
  const s = asStr(v)[0] ?? ''
  const all = ['two.sided', 'less', 'greater']
  const hit = all.filter((k) => s !== '' && k.startsWith(s))
  if (hit.length !== 1) throw new RError(`'arg' should be one of "two.sided", "less", "greater"`)
  return hit[0]
}

// ----------------------------------------------------------------- 二項／Beta／卡方分配（Loader 的 dbinom_raw，與 R 4.3.1 誤差 < 1e-12）
const M_LN_SQRT_2PI = 0.918938533204672741780329736406
const M_LN_2PI = 1.837877066409345483560659472811
/** Stirling 公式誤差項 log(n!) - log(sqrt(2πn) (n/e)^n)（n 為非負整數）。 */
function stirlerr(n: number): number {
  if (n <= 15) {
    if (n === 0) return 0
    let f = 1
    for (let k = 2; k <= n; k++) f *= k
    return Math.log(f) - (n + 0.5) * Math.log(n) + n - M_LN_SQRT_2PI
  }
  const S0 = 1 / 12
  const S1 = 1 / 360
  const S2 = 1 / 1260
  const S3 = 1 / 1680
  const S4 = 1 / 1188
  const nn = n * n
  if (n > 500) return (S0 - S1 / nn) / n
  if (n > 80) return (S0 - (S1 - S2 / nn) / nn) / n
  if (n > 35) return (S0 - (S1 - (S2 - S3 / nn) / nn) / nn) / n
  return (S0 - (S1 - (S2 - (S3 - S4 / nn) / nn) / nn) / nn) / n
}
/** 偏差項 x log(x/np) + np - x（小差距時用級數避免相消）。 */
function bd0(x: number, np: number): number {
  if (Math.abs(x - np) < 0.1 * (x + np)) {
    let v = (x - np) / (x + np)
    let s = (x - np) * v
    if (Math.abs(s) < Number.MIN_VALUE) return s
    let ej = 2 * x * v
    v = v * v
    for (let j = 1; j < 1000; j++) {
      ej *= v
      const s1 = s + ej / (2 * j + 1)
      if (s1 === s) return s1
      s = s1
    }
  }
  return x * Math.log(x / np) + np - x
}
function dbinomRaw(x: number, n: number, p: number, q: number): number {
  if (p === 0) return x === 0 ? 1 : 0
  if (q === 0) return x === n ? 1 : 0
  if (x === 0) {
    if (n === 0) return 1
    return Math.exp(p < 0.1 ? -bd0(n, n * q) - n * p : n * Math.log(q))
  }
  if (x === n) return Math.exp(q < 0.1 ? -bd0(n, n * p) - n * q : n * Math.log(p))
  if (x < 0 || x > n) return 0
  const lc = stirlerr(n) - stirlerr(x) - stirlerr(n - x) - bd0(x, n * p) - bd0(n - x, n * q)
  const lf = M_LN_2PI + Math.log(x) + Math.log1p(-x / n)
  return Math.exp(lc - 0.5 * lf)
}
const isWhole = (v: number) => Math.abs(v - Math.round(v)) <= 1e-7 * Math.max(1, Math.abs(v))
export function dbinomFn(x: number, n: number, p: number): number {
  if ([x, n, p].some(Number.isNaN) || p < 0 || p > 1 || n < 0 || !isWhole(n)) return NaN
  if (x < 0 || !Number.isFinite(x) || !isWhole(x)) return 0
  return dbinomRaw(Math.round(x), Math.round(n), p, 1 - p)
}
export function pbinomFn(q: number, n: number, p: number, lower = true): number {
  if ([q, n, p].some(Number.isNaN) || p < 0 || p > 1 || n < 0 || !isWhole(n)) return NaN
  n = Math.round(n)
  const x = Math.floor(q + 1e-7)
  if (x < 0) return lower ? 0 : 1
  if (x >= n) return lower ? 1 : 0
  if (n > 100000) return lower ? pbetaFn(1 - p, n - x, x + 1) : pbetaFn(p, x + 1, n - x)
  let s = 0
  if (lower) for (let k = x; k >= 0; k--) s += dbinomRaw(k, n, p, 1 - p)
  else for (let k = x + 1; k <= n; k++) s += dbinomRaw(k, n, p, 1 - p)
  return s
}
/** 正則化不完全 Beta；整數參數時改用二項分配精確加總（I_x(a, b) = P(Bin(a+b-1, x) >= a)）。 */
export function pbetaFn(x: number, a: number, b: number, lower = true): number {
  if (x <= 0) return lower ? 0 : 1
  if (x >= 1) return lower ? 1 : 0
  if (Number.isInteger(a) && Number.isInteger(b) && a >= 1 && b >= 1 && a + b - 1 <= 100000) {
    const N = a + b - 1
    const q = 1 - x
    let s = 0
    if (lower) for (let k = N; k >= a; k--) s += dbinomRaw(k, N, x, q)
    else for (let k = 0; k < a; k++) s += dbinomRaw(k, N, x, q)
    return s
  }
  return lower ? ibeta(x, a, b) : ibeta(1 - x, b, a)
}
function dbetaFn(x: number, a: number, b: number): number {
  if (x <= 0 || x >= 1) return 0
  if (Number.isInteger(a) && Number.isInteger(b) && a >= 1 && b >= 1) return (a + b - 1) * dbinomRaw(a - 1, a + b - 2, x, 1 - x)
  return Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log1p(-x) + lgammaFn(a + b) - lgammaFn(a) - lgammaFn(b))
}
/** Beta 分位數：Newton 法＋二分保護，收斂到機器精度。 */
export function qbetaFn(p: number, a: number, b: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1 || !(a > 0) || !(b > 0)) return NaN
  if (p === 0) return 0
  if (p === 1) return 1
  let lo = 0
  let hi = 1
  let x = a / (a + b)
  for (let i = 0; i < 400; i++) {
    const f = pbetaFn(x, a, b) - p
    if (f === 0) return x
    if (f < 0) lo = x
    else hi = x
    const d = dbetaFn(x, a, b)
    let nx = d > 0 && Number.isFinite(d) ? x - f / d : NaN
    if (!(nx > lo && nx < hi)) nx = (lo + hi) / 2
    if (Math.abs(nx - x) <= 2e-16 * nx || hi - lo <= 2e-16 * hi) return nx
    x = nx
  }
  return x
}
/** 正則化不完全 Gamma：回傳 [P(a, y), Q(a, y)]（級數／Lentz 連分式）。 */
function pgammaReg(a: number, y: number): [number, number] {
  if (Number.isNaN(y) || Number.isNaN(a)) return [NaN, NaN]
  if (y <= 0) return [0, 1]
  if (!Number.isFinite(y)) return [1, 0]
  const lpre = -y + a * Math.log(y) - lgammaFn(a)
  if (y < a + 1) {
    let ap = a
    let del = 1 / a
    let sum = del
    for (let k = 0; k < 100000; k++) {
      ap += 1
      del *= y / ap
      sum += del
      if (Math.abs(del) < Math.abs(sum) * 1e-17) break
    }
    const P = sum * Math.exp(lpre)
    return [P, 1 - P]
  }
  const TINY = 1e-300
  let bb = y + 1 - a
  let c = 1 / TINY
  let d = 1 / bb
  let h = d
  for (let i = 1; i < 100000; i++) {
    const an = -i * (i - a)
    bb += 2
    d = an * d + bb
    if (Math.abs(d) < TINY) d = TINY
    c = bb + an / c
    if (Math.abs(c) < TINY) c = TINY
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 1e-16) break
  }
  const Q = Math.exp(lpre) * h
  return [1 - Q, Q]
}
export function pchisqFn(q: number, df: number, lower = true): number {
  if (Number.isNaN(q) || !(df >= 0)) return NaN
  if (df === 0) return lower ? (q >= 0 ? 1 : 0) : q >= 0 ? 0 : 1
  const [P, Q] = pgammaReg(df / 2, q / 2)
  return lower ? P : Q
}
function qchisqFn(p: number, df: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1 || !(df > 0)) return NaN
  if (p === 0) return 0
  if (p === 1) return Infinity
  let lo = 0
  let hi = Math.max(1, df)
  while (pchisqFn(hi, df) < p) hi *= 2
  let x = (lo + hi) / 2
  for (let i = 0; i < 400; i++) {
    const f = pchisqFn(x, df) - p
    if (f === 0) return x
    if (f < 0) lo = x
    else hi = x
    const d = Math.exp((df / 2 - 1) * Math.log(x) - x / 2 - (df / 2) * Math.LN2 - lgammaFn(df / 2))
    let nx = d > 0 && Number.isFinite(d) ? x - f / d : NaN
    if (!(nx > lo && nx < hi)) nx = (lo + hi) / 2
    if (Math.abs(nx - x) <= 2e-16 * nx || hi - lo <= 2e-16 * hi) return nx
    x = nx
  }
  return x
}

// ----------------------------------------------------------------- lm(y ~ x)：簡單線性迴歸（比照 R 4.3.1 的 lm／summary.lm／print）
function fitLm(x: number[], y: number[], rn: string[], call: string, yname: string, xname: string): LmInfo {
  const n = x.length
  const mean = (v: number[]) => v.reduce((s, t) => s + t, 0) / v.length
  const xbar = mean(x)
  const ybar = mean(y)
  let sxx = 0
  let sxy = 0
  for (let i = 0; i < n; i++) {
    const dx = x[i] - xbar
    sxx += dx * dx
    sxy += dx * (y[i] - ybar)
  }
  const b1 = sxy / sxx
  const b0 = ybar - b1 * xbar
  const fitted = x.map((v) => b0 + b1 * v)
  const resid = y.map((v, i) => v - fitted[i])
  const rdf = n - 2
  const rss = resid.reduce((s, r) => s + r * r, 0)
  const fm = mean(fitted)
  const mss = fitted.reduce((s, f) => s + (f - fm) ** 2, 0)
  const resvar = rss / rdf
  const sigma = Math.sqrt(resvar)
  const se: [number, number] = [Math.sqrt(resvar * (1 / n + (xbar * xbar) / sxx)), Math.sqrt(resvar / sxx)]
  const tval: [number, number] = [b0 / se[0], b1 / se[1]]
  const pval = tval.map((t) => (rdf > 0 ? 2 * ptUpper(Math.abs(t), rdf) : NaN)) as [number, number]
  const r2 = mss / (mss + rss)
  const fstat = mss / resvar
  return {
    call,
    yname,
    xname,
    x,
    y,
    rn,
    coef: [b0, b1],
    fitted,
    resid,
    hat: x.map((v) => 1 / n + (v - xbar) ** 2 / sxx),
    n,
    rdf,
    sigma,
    se,
    tval,
    pval,
    r2,
    adjr2: 1 - (1 - r2) * ((n - 1) / rdf),
    fstat,
    fpval: rdf > 0 ? ibeta(rdf / (rdf + fstat), rdf / 2, 0.5) : NaN,
    sxx,
    xbar,
  }
}
const COEF_COLS = ['Estimate', 'Std. Error', 't value', 'Pr(>|t|)']
function lmList(L: LmInfo, rows: number[]): RList {
  const cn = ['(Intercept)', L.xname]
  const intNum = (v: number): RNum => ({ t: 'num', v: [v], int: true })
  return {
    t: 'list',
    cls: 'lm',
    lm: L,
    items: [
      ['coefficients', num([...L.coef], cn)],
      ['residuals', num(L.resid, L.rn)],
      ['rank', intNum(2)],
      ['fitted.values', num(L.fitted, L.rn)],
      ['df.residual', intNum(L.rdf)],
      ['call', { t: 'list', items: [], cls: 'call', pretty: [L.call] }],
      ['model', { t: 'df', cols: [[L.yname, num(L.y)], [L.xname, num(L.x)]], nrow: L.n, rows }],
    ],
    // print.lm：format(coef, digits = 4)，print.gap = 2
    pretty: ['', 'Call:', L.call, '', 'Coefficients:', ...namedVecLines(cn, formatR([...L.coef], 4), 2), ''],
  }
}
/** printCoefmat(coefs, digits = 4)（含顯著性星號與 Signif. codes）。 */
function coefmatLines(rn: string[], est: number[], se: number[], tv: number[], pv: number[], digits = 4): string[] {
  const nr = rn.length
  const cs = [...est, ...se]
  const acs = cs.map(Math.abs).filter((v) => Number.isFinite(v) && v !== 0)
  let csCells = cs.map((v) => fmtR(v, digits))
  if (cs.some((v) => Number.isFinite(v))) {
    const digmin = acs.length ? [1 + Math.floor(Math.log10(Math.min(...acs))), 1 + Math.floor(Math.log10(Math.max(...acs)))] : [1]
    const rd = Math.max(1, ...digmin.map((dm) => digits - dm))
    csCells = formatR(cs.map((v) => roundR(v, rd)), digits)
  }
  // 非零值被格式化成 0 時，改用 digits - 1 重新格式化（比照 printCoefmat）
  const bad = cs.map((_, i) => i).filter((i) => Number.isFinite(cs[i]) && (cs[i] === 0) !== (Number(csCells[i]) === 0))
  if (bad.length) formatR(bad.map((i) => cs[i]), Math.max(1, digits - 1)).forEach((s, k) => (csCells[bad[k]] = s))
  const digTst = Math.max(1, Math.min(5, digits - 1))
  const tCells = formatR(tv.map((v) => roundR(v, digTst)), digits)
  const okP = pv.map((_, i) => i).filter((i) => !Number.isNaN(pv[i]))
  const pCells = pv.map(() => 'NaN')
  formatPvalR(okP.map((i) => pv[i]), digTst).forEach((s, k) => (pCells[okP[k]] = s))
  const stars = okP.some((i) => pv[i] < 0.1)
  const cols: { name: string; cells: string[] }[] = [
    { name: COEF_COLS[0], cells: csCells.slice(0, nr) },
    { name: COEF_COLS[1], cells: csCells.slice(nr) },
    { name: COEF_COLS[2], cells: tCells },
    { name: COEF_COLS[3], cells: pCells },
  ]
  if (stars) {
    const sym = pv.map((p) => (Number.isNaN(p) ? '' : p <= 0.001 ? '***' : p <= 0.01 ? '**' : p <= 0.05 ? '*' : p <= 0.1 ? '.' : ' '))
    const sw = Math.max(...sym.map((s) => s.length))
    cols.push({ name: '', cells: sym.map((s) => padR(s, sw)) })
  }
  const rw = Math.max(...rn.map(dispWidth))
  const ws = cols.map((c) => Math.max(dispWidth(c.name), ...c.cells.map(dispWidth)))
  const lines = [' '.repeat(rw) + cols.map((c, j) => ' ' + padL(c.name, ws[j])).join('')]
  for (let i = 0; i < nr; i++) lines.push(padR(rn[i], rw) + cols.map((c, j) => ' ' + padL(c.cells[i], ws[j])).join(''))
  if (stars) lines.push('---', "Signif. codes:  0 '***' 0.001 '**' 0.01 '*' 0.05 '.' 0.1 ' ' 1")
  return lines
}
function summaryLm(L: LmInfo): RList {
  const cn = ['(Intercept)', L.xname]
  let resid: string[]
  if (L.rdf > 5) {
    const q = [0, 0.25, 0.5, 0.75, 1].map((p) => quantile7(L.resid, p))
    const mx = Math.max(...q.map(Math.abs))
    const zz = q.map((v) => roundR(v, mx > 0 ? Math.max(0, 5 - Math.log10(mx)) : 5))
    resid = namedVecLines(['Min', '1Q', 'Median', '3Q', 'Max'], formatR(zz, 4), 1)
  } else if (L.rdf > 0) resid = namedVecLines(L.rn, formatR(L.resid, 4), 1)
  else resid = [`ALL ${L.n} residuals are 0: no residual degrees of freedom!`]
  const pretty = [
    '',
    'Call:',
    L.call,
    '',
    'Residuals:',
    ...resid,
    '',
    'Coefficients:',
    ...coefmatLines(cn, [...L.coef], [...L.se], [...L.tval], [...L.pval]),
    '',
    `Residual standard error: ${fmtR(signifR(L.sigma, 4))} on ${L.rdf} degrees of freedom`,
    `Multiple R-squared:  ${fmtG(L.r2, 4)},\tAdjusted R-squared:  ${fmtG(L.adjr2, 4)} `,
    `F-statistic: ${fmtG(L.fstat, 4)} on 1 and ${L.rdf} DF,  p-value: ${formatPvalR([L.fpval], 4)[0]}`,
    '',
  ]
  const cu = [1 / L.n + (L.xbar * L.xbar) / L.sxx, -L.xbar / L.sxx, -L.xbar / L.sxx, 1 / L.sxx]
  return {
    t: 'list',
    cls: 'summary.lm',
    lm: L,
    pretty,
    items: [
      ['call', { t: 'list', items: [], cls: 'call', pretty: [L.call] }],
      ['residuals', num(L.resid, L.rn)],
      ['coefficients', { t: 'mat', v: [...L.coef, ...L.se, ...L.tval, ...L.pval], nrow: 2, ncol: 4, rownames: cn, colnames: [...COEF_COLS] }],
      ['aliased', lgl([false, false], cn)],
      ['sigma', num([L.sigma])],
      ['df', { t: 'num', v: [2, L.rdf, 2], int: true }],
      ['r.squared', num([L.r2])],
      ['adj.r.squared', num([L.adjr2])],
      ['fstatistic', num([L.fstat, 1, L.rdf], ['value', 'numdf', 'dendf'])],
      ['cov.unscaled', { t: 'mat', v: cu, nrow: 2, ncol: 2, rownames: cn, colnames: cn }],
    ],
  }
}
function lmOf(x: RVal | undefined, fn: string): LmInfo {
  if (x && x.t === 'list' && x.lm && (x.cls === 'lm' || x.cls === 'summary.lm')) return x.lm
  throw new RError(`${fn}() 需要 lm() 的擬合結果，例如 ${fn}(fit)`)
}
function listItem(x: RVal | undefined, key: string, fn: string): RVal {
  if (x && x.t === 'list') {
    const hit = x.items.find(([k]) => k === key)
    if (hit) return hit[1]
    return NULLV
  }
  throw new RError(`${fn}() 需要模型或檢定的結果（例如 lm() 的 fit）`)
}
/** 取出向量參數並循環到共同長度（d／p 系列函式用）。 */
function recycleN(vs: number[][]): { n: number; at: (j: number, i: number) => number } {
  const n = vs.some((v) => v.length === 0) ? 0 : Math.max(...vs.map((v) => v.length))
  return { n, at: (j, i) => vs[j][i % vs[j].length] }
}

const BUILTINS: Record<string, Builtin> = {
  c: (args) => concat(args),
  sum: summaryFn((xs) => xs.reduce((a, b) => a + b, 0), 0),
  prod: summaryFn((xs) => xs.reduce((a, b) => a * b, 1), 1),
  mean: (args) => {
    const xs = asNum(args[0]?.val ?? NULLV)
    return num([xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN])
  },
  median: (args) => {
    const xs = [...asNum(args[0].val)].sort((a, b) => a - b)
    const n = xs.length
    return num([n % 2 ? xs[(n - 1) / 2] : (xs[n / 2 - 1] + xs[n / 2]) / 2])
  },
  var: (args) => {
    const xs = asNum(args[0].val)
    const m = xs.reduce((a, b) => a + b, 0) / xs.length
    return num([xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)])
  },
  sd: (args, it, raw) => num([Math.sqrt(asNum(BUILTINS.var(args, it, raw) as RVal)[0])]),
  max: summaryFn((xs) => Math.max(...xs), -Infinity),
  min: summaryFn((xs) => Math.min(...xs), Infinity),
  range: (args) => {
    const xs = flatNums(args)
    if (xs.length === 0) return num([Infinity, -Infinity])
    return num([Math.min(...xs), Math.max(...xs)])
  },
  length: (args) => num([len(args[0]?.val ?? NULLV)]),
  nrow: (args) => {
    const x = args[0].val
    if (x.t === 'df' || x.t === 'mat') return num([x.nrow])
    return NULLV
  },
  ncol: (args) => {
    const x = args[0].val
    if (x.t === 'df') return num([x.cols.length])
    if (x.t === 'mat') return num([x.ncol])
    return NULLV
  },
  dim: (args) => {
    const x = args[0].val
    if (x.t === 'df') return num([x.nrow, x.cols.length])
    if (x.t === 'mat') return num([x.nrow, x.ncol])
    return NULLV
  },
  which: (args) => {
    const x = args[0].val
    const b = asLgl(x)
    const idx: number[] = []
    b.forEach((v, i) => v && idx.push(i + 1))
    return num(idx, names(x) ? idx.map((i) => names(x)![i - 1]) : undefined)
  },
  which_max: (args) => {
    const x = args[0].val
    const xs = asNum(x)
    if (xs.length === 0) return num([])
    const i = xs.indexOf(Math.max(...xs))
    const nm = names(x)
    return num([i + 1], nm ? [nm[i]] : undefined)
  },
  which_min: (args) => {
    const x = args[0].val
    const xs = asNum(x)
    if (xs.length === 0) return num([])
    const i = xs.indexOf(Math.min(...xs))
    const nm = names(x)
    return num([i + 1], nm ? [nm[i]] : undefined)
  },
  summary: (args, it) => {
    const x = args[0]?.val ?? NULLV
    if (x.t === 'list' && x.cls === 'lm' && x.lm) return summaryLm(x.lm)
    if (x.t === 'df') {
      const blocks = x.cols.map(([nm, v]) => {
        const s = summaryNums(asNum(v))
        const cells = formatNums(s.map((q) => signif4(q)))
        const w = Math.max(...cells.map(dispWidth))
        const rows = SUMMARY_LABELS.map((l, i) => `${l.padEnd(7)}:${padL(cells[i], w)}  `)
        const cw = Math.max(...rows.map(dispWidth))
        const head = ' '.repeat(Math.max(0, Math.floor((cw - dispWidth(nm)) / 2))) + nm
        return { cw, head, rows }
      })
      it.out.push({ kind: 'out', text: blocks.map((b) => ' ' + padR(b.head, b.cw)).join('') })
      for (let i = 0; i < SUMMARY_LABELS.length; i++) it.out.push({ kind: 'out', text: blocks.map((b) => ' ' + padR(b.rows[i], b.cw)).join('') })
      return { invisible: NULLV }
    }
    if (x.t === 'lgl') {
      const t = x.v.filter(Boolean).length
      return num([x.v.length - t, t], ['FALSE', 'TRUE'])
    }
    return num(summaryNums(asNum(x)).map(signif4), [...SUMMARY_LABELS])
  },
  table: (args) => {
    const x = args[0]?.val ?? NULLV
    const pos = args.filter((a) => !a.name)
    if (pos.length >= 3) throw new RError('all arguments must have the same length')
    if (pos.length === 2) {
      // 二維列聯表：列＝第一個變數的水準、欄＝第二個變數的水準
      const y = pos[1].val
      if (len(x) !== len(y)) throw new RError('all arguments must have the same length')
      const gx = groupKeys(x)
      const gy = groupKeys(y)
      const v = new Array<number>(gx.keys.length * gy.keys.length).fill(0)
      gx.codes.forEach((cx, i) => {
        const r = gx.keys.indexOf(cx)
        const c = gy.keys.indexOf(gy.codes[i])
        if (r >= 0 && c >= 0) v[c * gx.keys.length + r] += 1
      })
      return { t: 'mat', v, nrow: gx.keys.length, ncol: gy.keys.length, rownames: gx.keys, colnames: gy.keys }
    }
    if (x.t === 'chr' && x.levels) {
      const lv = x.levels
      return num(lv.map((k) => x.v.filter((s) => s === k).length), [...lv])
    }
    if (x.t === 'lgl') {
      const t = x.v.filter(Boolean).length
      const keys: [string, number][] = [['FALSE', x.v.length - t], ['TRUE', t]]
      const kept = keys.filter(([, n]) => n > 0)
      return num(kept.map(([, n]) => n), kept.map(([k]) => k))
    }
    if (x.t === 'chr') {
      const m = new Map<string, number>()
      ;[...x.v].sort().forEach((k) => m.set(k, (m.get(k) ?? 0) + 1))
      return num([...m.values()], [...m.keys()])
    }
    const xs = [...asNum(x)].sort((a, b) => a - b)
    const m = new Map<number, number>()
    xs.forEach((k) => m.set(k, (m.get(k) ?? 0) + 1))
    return num([...m.values()], [...m.keys()].map((k) => fmtScalar(k)))
  },
  'prop.table': (args) => {
    const x = args[0]?.val ?? NULLV
    const mg = argOf(args, 'margin', 1)
    const margin = mg && mg.t !== 'null' ? asNum(mg)[0] : 0
    if (x.t === 'mat') {
      const { nrow, ncol } = x
      const sumOf = (pred: (r: number, c: number) => boolean) => x.v.reduce((s, v, i) => (pred(i % nrow, Math.floor(i / nrow)) ? s + v : s), 0)
      const v = x.v.map((val, i) => {
        const r = i % nrow
        const c = Math.floor(i / nrow)
        const d = margin === 1 ? sumOf((rr) => rr === r) : margin === 2 ? sumOf((_, cc) => cc === c) : sumOf(() => true)
        return val / d
      })
      return { ...x, v, nrow, ncol }
    }
    if (margin) throw new RError("'x' is not an array")
    const v = asNum(x)
    const s = v.reduce((a, b) => a + b, 0)
    return num(v.map((a) => a / s), names(x))
  },
  tapply: (_args, it, raw) => {
    const pos = raw.filter((a) => !a.name)
    const xNode = raw.find((a) => a.name === 'X') ?? pos[0]
    const iNode = raw.find((a) => a.name === 'INDEX') ?? pos[1]
    const fNode = raw.find((a) => a.name === 'FUN') ?? pos[2]
    if (!xNode?.value || !iNode?.value) throw new RError('argument "INDEX" is missing, with no default')
    const x = it.eval(xNode.value)
    const g = it.eval(iNode.value)
    if (len(x) !== len(g)) throw new RError('arguments must have same length')
    let fn = 'identity'
    const fv = fNode?.value
    if (fv?.k === 'id') fn = fv.name
    else if (fv?.k === 'str') fn = fv.v
    else if (fv) throw new RError("'FUN' 請直接寫函式名稱（例如 mean）")
    const f = BUILTINS[fn]
    if (!f || fn === 'identity') throw new RError(`could not find function "${fn}"`)
    const { keys, codes } = groupKeys(g)
    const xs = x.t === 'lgl' ? x : num(asNum(x))
    const out = keys.map((k) => {
      const idx = codes.map((c, i) => (c === k ? i : -1)).filter((i) => i >= 0)
      const sub = xs.t === 'lgl' ? lgl(idx.map((i) => xs.v[i])) : num(idx.map((i) => (xs as RNum).v[i]))
      const r = f([{ val: sub, node: null }], it, [])
      const rv = 'invisible' in r ? r.invisible : r
      const n = asNum(rv)
      if (n.length !== 1) throw new RError(`tapply 的 FUN 必須每組回傳一個數字（${fn} 回傳了 ${n.length} 個）`)
      return n[0]
    })
    return num(out, keys)
  },
  factor: (args) => {
    const x = args[0]?.val ?? NULLV
    const lvArg = args.find((a) => a.name === 'levels')
    const v = asStr(x)
    const levels = lvArg ? asStr(lvArg.val) : [...new Set(v)].sort()
    return { t: 'chr', v: v.map((s) => (levels.includes(s) ? s : 'NA')), levels }
  },
  levels: (args) => {
    const x = args[0]?.val ?? NULLV
    return x.t === 'chr' && x.levels ? chr([...x.levels]) : NULLV
  },
  qnorm: (args) => {
    const m = matchArgs(args, ['p', 'mean', 'sd', 'lower.tail'], showEval)
    if (!m.p) throw new RError('argument "p" is missing, with no default')
    const lt = m['lower.tail'] ? asLgl(m['lower.tail'].val)[0] : true
    const r = recycleN([asNum(m.p.val), m.mean ? asNum(m.mean.val) : [0], m.sd ? asNum(m.sd.val) : [1]])
    return num(Array.from({ length: r.n }, (_, i) => r.at(1, i) + r.at(2, i) * qnormStd(lt ? r.at(0, i) : 1 - r.at(0, i))))
  },
  pnorm: (args) => {
    const m = matchArgs(args, ['q', 'mean', 'sd', 'lower.tail'], showEval)
    if (!m.q) throw new RError('argument "q" is missing, with no default')
    const lt = m['lower.tail'] ? asLgl(m['lower.tail'].val)[0] : true
    const r = recycleN([asNum(m.q.val), m.mean ? asNum(m.mean.val) : [0], m.sd ? asNum(m.sd.val) : [1]])
    return num(
      Array.from({ length: r.n }, (_, i) => {
        const z = (r.at(0, i) - r.at(1, i)) / r.at(2, i)
        return pnormStd(lt ? z : -z)
      }),
      r.n === asNum(m.q.val).length ? names(m.q.val) : undefined,
    )
  },
  dnorm: (args) => {
    const m = matchArgs(args, ['x', 'mean', 'sd', 'log'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    const lg = m.log ? asLgl(m.log.val)[0] : false
    const r = recycleN([asNum(m.x.val), m.mean ? asNum(m.mean.val) : [0], m.sd ? asNum(m.sd.val) : [1]])
    return num(Array.from({ length: r.n }, (_, i) => dnormFn(r.at(0, i), r.at(1, i), r.at(2, i), lg)))
  },
  dlnorm: (args) => {
    const m = matchArgs(args, ['x', 'meanlog', 'sdlog', 'log'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    const lg = m.log ? asLgl(m.log.val)[0] : false
    const r = recycleN([asNum(m.x.val), m.meanlog ? asNum(m.meanlog.val) : [0], m.sdlog ? asNum(m.sdlog.val) : [1]])
    return num(Array.from({ length: r.n }, (_, i) => {
      const x = r.at(0, i)
      if (Number.isNaN(x)) return NaN
      if (x <= 0) return lg ? -Infinity : 0
      const d = dnormFn(Math.log(x), r.at(1, i), r.at(2, i), true) - Math.log(x)
      return lg ? d : Math.exp(d)
    }))
  },
  plnorm: (args) => {
    const m = matchArgs(args, ['q', 'meanlog', 'sdlog', 'lower.tail', 'log.p'], showEval)
    if (!m.q) throw new RError('argument "q" is missing, with no default')
    const lt = m['lower.tail'] ? asLgl(m['lower.tail'].val)[0] : true
    const lp = m['log.p'] ? asLgl(m['log.p'].val)[0] : false
    const r = recycleN([asNum(m.q.val), m.meanlog ? asNum(m.meanlog.val) : [0], m.sdlog ? asNum(m.sdlog.val) : [1]])
    return num(Array.from({ length: r.n }, (_, i) => {
      const q = r.at(0, i)
      let p: number
      if (Number.isNaN(q)) p = NaN
      else if (q <= 0) p = lt ? 0 : 1
      else {
        const z = (Math.log(q) - r.at(1, i)) / r.at(2, i)
        p = pnormStd(lt ? z : -z)
      }
      return lp ? Math.log(p) : p
    }))
  },
  qlnorm: (args) => {
    const m = matchArgs(args, ['p', 'meanlog', 'sdlog', 'lower.tail', 'log.p'], showEval)
    if (!m.p) throw new RError('argument "p" is missing, with no default')
    const lt = m['lower.tail'] ? asLgl(m['lower.tail'].val)[0] : true
    const r = recycleN([asNum(m.p.val), m.meanlog ? asNum(m.meanlog.val) : [0], m.sdlog ? asNum(m.sdlog.val) : [1]])
    return num(Array.from({ length: r.n }, (_, i) => {
      const p = r.at(0, i)
      if (Number.isNaN(p) || p < 0 || p > 1) return NaN
      return Math.exp(r.at(1, i) + r.at(2, i) * qnormStd(lt ? p : 1 - p))
    }))
  },
  diff: (args) => {
    const m = matchArgs(args, ['x', 'lag', 'differences'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    const x = asNum(m.x.val)
    const lag = m.lag ? Math.round(scalarNum(m.lag.val, 'lag')) : 1
    const dif = m.differences ? Math.round(scalarNum(m.differences.val, 'differences')) : 1
    if (lag < 1 || dif < 1) throw new RError("'lag' and 'differences' must be integers >= 1")
    let v = x
    for (let k = 0; k < dif; k++) {
      if (v.length <= lag) return num([])
      v = v.slice(lag).map((a, i) => a - v[i])
    }
    return num(v)
  },
  qt: (args) => {
    const p = asNum(argOf(args, 'p', 0) ?? NULLV)
    const dfV = argOf(args, 'df', 1)
    if (!dfV) throw new RError('argument "df" is missing, with no default')
    const df = scalarNum(dfV, 'df')
    const lower = args.find((a) => a.name === 'lower.tail')
    const lt = lower ? asLgl(lower.val)[0] : true
    return num(p.map((x) => qtFn(lt ? x : 1 - x, df)))
  },
  pt: (args) => {
    const m = matchArgs(args, ['q', 'df', 'lower.tail'], showEval)
    if (!m.q) throw new RError('argument "q" is missing, with no default')
    if (!m.df) throw new RError('argument "df" is missing, with no default')
    const df = scalarNum(m.df.val, 'df')
    const lt = m['lower.tail'] ? asLgl(m['lower.tail'].val)[0] : true
    return num(asNum(m.q.val).map((x) => ptFn(lt ? x : -x, df)))
  },
  't.test': (args) => {
    const xv = argOf(args, 'x', 0)
    if (!xv) throw new RError('argument "x" is missing, with no default')
    // 只做單一樣本；其他用法直接說不支援，不要默默算成別的東西
    if (args.filter((a) => !a.name).length > (args.some((a) => a.name === 'x') ? 0 : 1) || args.some((a) => a.name && !['x', 'mu', 'conf.level', 'alternative'].includes(a.name)))
      throw new RError('此終端的 t.test 只支援單一樣本：t.test(x, mu = , conf.level = , alternative = )')
    const alt = matchAlt(args.find((a) => a.name === 'alternative')?.val)
    const xs = asNum(xv)
    const n = xs.length
    if (n < 2) throw new RError('not enough \'x\' observations')
    const cl = args.find((a) => a.name === 'conf.level')
    const level = cl ? scalarNum(cl.val, 'conf.level') : 0.95
    const muA = args.find((a) => a.name === 'mu')
    const mu = muA ? scalarNum(muA.val, 'mu') : 0
    const mean = xs.reduce((a, b) => a + b, 0) / n
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1))
    const se = sd / Math.sqrt(n)
    const df = n - 1
    const tstat = (mean - mu) / se
    const pval = alt === 'less' ? ptFn(tstat, df) : alt === 'greater' ? ptFn(-tstat, df) : 2 * ptFn(-Math.abs(tstat), df)
    const tc = qtFn(alt === 'two.sided' ? 1 - (1 - level) / 2 : level, df)
    const ci = [alt === 'less' ? -Infinity : mean - tc * se, alt === 'greater' ? Infinity : mean + tc * se]
    const dataName = (() => {
      const nd = (args.find((a) => a.name === 'x') ?? args.filter((a) => !a.name)[0])?.node
      if (!nd) return 'x'
      if (nd.k === 'id') return nd.name
      if (nd.k === 'dollar' && nd.obj.k === 'id') return `${nd.obj.name}$${nd.name}`
      return 'x'
    })()
    const ciCells = formatNums(ci)
    const pretty = [
      '',
      '\tOne Sample t-test',
      '',
      `data:  ${dataName}`,
      `t = ${signifStr(tstat, 5)}, df = ${df}, p-value ${formatPval(pval)}`,
      `alternative hypothesis: true mean is ${alt === 'two.sided' ? 'not equal to' : `${alt} than`} ${fmtScalar(mu)}`,
      `${fmtScalar(level * 100)} percent confidence interval:`,
      ` ${ciCells.join(' ')}`,
      'sample estimates:',
      'mean of x ',
      padL(formatNums([mean])[0], 9) + ' ',
      '',
    ]
    return {
      t: 'list',
      pretty,
      items: [
        ['statistic', num([tstat], ['t'])],
        ['parameter', num([df], ['df'])],
        ['p.value', num([pval])],
        ['conf.int', { t: 'num', v: ci, attr: [['conf.level', num([level])]] }],
        ['estimate', num([mean], ['mean of x'])],
        ['null.value', num([mu], ['mean'])],
        ['stderr', num([se])],
        ['alternative', chr([alt])],
        ['method', chr(['One Sample t-test'])],
        ['data.name', chr([dataName])],
      ],
    }
  },
  quantile: (args) => {
    const xs = asNum(args[0].val)
    const pArg = argOf(args, 'probs', 1)
    const ps = pArg ? asNum(pArg) : [0, 0.25, 0.5, 0.75, 1]
    return num(ps.map((p) => quantile7(xs, p)), ps.map((p) => `${formatNums([p * 100])[0]}%`))
  },
  round: (args) => {
    const m = matchArgs(args, ['x', 'digits'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    const x = m.x.val
    const k = m.digits ? scalarNum(m.digits.val, 'digits') : 0
    const f = (v: number) => roundR4(v, Math.floor(k + 0.5))
    if (x.t === 'mat') return { ...x, v: x.v.map(f) }
    return num(asNum(x).map(f), names(x))
  },
  signif: (args) => {
    const m = matchArgs(args, ['x', 'digits'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    const x = m.x.val
    const k = m.digits ? scalarNum(m.digits.val, 'digits') : 6
    return num(asNum(x).map((v) => Number(v.toPrecision(k))), names(x))
  },
  abs: mapFn(Math.abs),
  sqrt: mapFn(Math.sqrt),
  exp: mapFn(Math.exp),
  log: (args) => {
    const base = argOf(args, 'base', 1)
    const b = base ? scalarNum(base, 'base') : Math.E
    return num(asNum(args[0].val).map((v) => Math.log(v) / Math.log(b)), names(args[0].val))
  },
  log10: mapFn(Math.log10),
  log2: mapFn(Math.log2),
  order: (args) => {
    const m = matchArgs(args, ['x', 'decreasing'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    const x = asNum(m.x.val)
    const s = m.decreasing && asLgl(m.decreasing.val)[0] ? -1 : 1
    return num(x.map((_, i) => i).sort((a, b) => s * (x[a] - x[b]) || a - b).map((i) => i + 1))
  },
  cumsum: (args) => {
    let s = 0
    return num(asNum(args[0].val).map((v) => (s += v)))
  },
  cumprod: (args) => {
    let s = 1
    return num(asNum(args[0].val).map((v) => (s *= v)))
  },
  rev: (args) => {
    const x = args[0].val
    if (!isAtomic(x)) return x
    const idx = x.v.map((_, i) => x.v.length - 1 - i)
    return pickAny(x, idx)
  },
  sort: (args) => {
    const x = args[0].val
    const dec = args.find((a) => a.name === 'decreasing')
    if (x.t === 'chr') {
      // 字元向量依字母排序（因子依水準順序）；比照 R 保留 names
      const lv = x.levels
      const ord = x.v
        .map((_, i) => i)
        .sort((a, b) => (lv ? lv.indexOf(x.v[a]) - lv.indexOf(x.v[b]) : x.v[a] < x.v[b] ? -1 : x.v[a] > x.v[b] ? 1 : 0) || a - b)
      if (dec && asLgl(dec.val)[0]) ord.reverse()
      return pickAny(x, ord)
    }
    const xs = asNum(x)
    // R 的 sort() 會保留 names（穩定排序；decreasing 時反向）
    const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b] || a - b)
    if (dec && asLgl(dec.val)[0]) order.sort((a, b) => xs[b] - xs[a] || a - b)
    const nm = names(x)
    return num(order.map((i) => xs[i]), nm ? order.map((i) => nm[i]) : undefined)
  },
  unique: (args) => {
    const x = args[0].val
    if (x.t === 'chr') return x.levels ? { t: 'chr', v: [...new Set(x.v)], levels: x.levels } : chr([...new Set(x.v)])
    if (x.t === 'lgl') return lgl([...new Set(x.v)])
    return num([...new Set(asNum(x))])
  },
  any: (args) => lgl([args.some((a) => asLgl(a.val).some(Boolean))]),
  all: (args) => lgl([args.every((a) => asLgl(a.val).every(Boolean))]),
  'is.na': (args) => lgl(asNum(args[0].val).map(Number.isNaN)),
  'as.numeric': (args) => num(asNum(args[0].val)),
  'as.integer': (args) => num(asNum(args[0].val).map(Math.trunc)),
  'as.character': (args) => chr(asStr(args[0].val)),
  seq_len: (args) => num(Array.from({ length: scalarNum(args[0].val, 'length.out') }, (_, i) => i + 1)),
  seq_along: (args) => num(Array.from({ length: len(args[0].val) }, (_, i) => i + 1)),
  seq: (args) => {
    const from = argOf(args, 'from', 0)
    const to = argOf(args, 'to', 1)
    const by = argOf(args, 'by', 2)
    // seq(10) 是 1 到 10；seq(x) 是 x 的位置
    if (from && !to && !by && args.length === 1) return num(Array.from({ length: len(from) > 1 ? len(from) : Math.max(0, Math.floor(scalarNum(from, 'from'))) }, (_, i) => i + 1))
    const lo = from ? scalarNum(from, 'from') : 1
    const hi = to ? scalarNum(to, 'to') : 1
    const lout = args.find((a) => a.name === 'length.out')
    if (lout) {
      const n = scalarNum(lout.val, 'length.out')
      return num(Array.from({ length: n }, (_, i) => (n === 1 ? lo : lo + ((hi - lo) * i) / (n - 1))))
    }
    const st = by ? scalarNum(by, 'by') : hi >= lo ? 1 : -1
    const out: number[] = []
    for (let x = lo; st > 0 ? x <= hi + 1e-10 : x >= hi - 1e-10; x += st) out.push(Math.round(x * 1e10) / 1e10)
    return num(out)
  },
  rep: (args) => {
    const x = args[0].val
    const t = argOf(args, 'times', 1)
    const each = args.find((a) => a.name === 'each')
    const lout = args.find((a) => a.name === 'length.out')
    const e = each ? scalarNum(each.val, 'each') : 1
    if (!isAtomic(x)) throw new RError('attempt to replicate an object of type list')
    const base: number[] = []
    x.v.forEach((_, i) => { for (let j = 0; j < e; j++) base.push(i) })
    const ts = t ? asNum(t) : [1]
    if (ts.length > 1 && ts.length !== base.length) throw new RError("invalid 'times' argument")
    const idx: number[] = []
    if (lout) for (let i = 0; base.length && i < scalarNum(lout.val, 'length.out'); i++) idx.push(base[i % base.length])
    else if (ts.length > 1) base.forEach((b, i) => { for (let r = 0; r < ts[i]; r++) idx.push(b) })
    else for (let r = 0; r < ts[0]; r++) idx.push(...base)
    const p = pickAny(x, idx) as RAtomic
    return { ...p, names: undefined } as RAtomic
  },
  unname: (args) => {
    const x = args[0].val
    if (!isAtomic(x)) return x
    return { ...x, names: undefined } as RAtomic
  },
  names: (args) => {
    const x = args[0].val
    if (x.t === 'df') return chr(x.cols.map(([k]) => k))
    if (x.t === 'list') return x.items.length && x.cls !== 'formula' && x.cls !== 'call' ? chr(x.items.map(([k]) => k)) : NULLV
    const nm = names(x)
    return nm ? chr(nm) : NULLV
  },
  rownames: (args) => {
    const x = args[0].val
    if (x.t === 'mat') return x.rownames ? chr(x.rownames) : NULLV
    if (x.t === 'df') return chr(x.rows.map(String))
    return NULLV
  },
  colnames: (args) => {
    const x = args[0].val
    if (x.t === 'mat') return x.colnames ? chr(x.colnames) : NULLV
    if (x.t === 'df') return chr(x.cols.map(([k]) => k))
    return NULLV
  },
  ifelse: (args) => {
    const test = asLgl(args[0].val)
    const yes = args[1].val
    const no = args[2].val
    const useStr = yes.t === 'chr' || no.t === 'chr'
    if (useStr) {
      const y = asStr(yes)
      const n = asStr(no)
      return chr(test.map((b, i) => (b ? y[i % y.length] : n[i % n.length])))
    }
    const y = asNum(yes)
    const n = asNum(no)
    return num(test.map((b, i) => (b ? y[i % y.length] : n[i % n.length])))
  },
  paste: (args) => {
    const sep = strArg(args, 'sep') ?? ' '
    const parts = args.filter((a) => a.name !== 'sep' && a.name !== 'collapse').map((a) => asStr(a.val))
    const n = Math.max(0, ...parts.map((p) => p.length))
    const out = Array.from({ length: n }, (_, i) => parts.map((p) => p[i % p.length]).join(sep))
    const col = strArg(args, 'collapse')
    return chr(col !== undefined ? [out.join(col)] : out)
  },
  paste0: (args, it, raw) => BUILTINS.paste([...args, { name: 'sep', val: chr(['']), node: null }], it, raw),
  sprintf: (args) => {
    const fmt = asStr(args[0].val)[0]
    const vals = args.slice(1).map((a) => a.val)
    const n = Math.max(1, ...vals.map(len))
    return chr(Array.from({ length: n }, (_, i) => sprintfOne(fmt, vals, i)))
  },
  print: (args, it) => {
    printValue(args[0].val).forEach((t) => it.out.push({ kind: 'out', text: t }))
    it.lastVisible = args[0].val
    return { invisible: args[0].val }
  },
  cat: (args, it) => {
    const sep = strArg(args, 'sep') ?? ' '
    const text = args.filter((a) => a.name !== 'sep').flatMap((a) => (a.val.t === 'num' ? a.val.v.map((v) => formatNums([v])[0]) : asStr(a.val))).join(sep)
    text.split('\n').forEach((t, i, arr) => (i < arr.length - 1 || t) && it.out.push({ kind: 'out', text: t }))
    return { invisible: NULLV }
  },
  invisible: (args) => ({ invisible: args[0]?.val ?? NULLV }),
  str: (args, it) => {
    strLines(args[0]?.val ?? NULLV).forEach((t) => it.out.push({ kind: 'out', text: t }))
    return { invisible: NULLV }
  },
  class: (args) => {
    const x = args[0]?.val ?? NULLV
    if (x.t === 'mat') return chr(['matrix', 'array'])
    if (x.t === 'list' && x.cls) return chr([x.cls])
    const k = x.t === 'df' ? 'data.frame' : x.t === 'list' ? 'list' : x.t === 'null' ? 'NULL' : x.t === 'lgl' ? 'logical' : x.t === 'chr' ? (x.levels ? 'factor' : 'character') : x.int ? 'integer' : 'numeric'
    return chr([k])
  },
  head: headTail(false),
  tail: headTail(true),
  'data.frame': (args) => {
    const cols = args.filter((a) => a.name).map((a) => [a.name!, a.val] as [string, RVal])
    const n = Math.max(0, ...cols.map(([, v]) => len(v)))
    return { t: 'df', cols: cols.map(([k, v]) => [k, isAtomic(v) && v.v.length === n ? { ...v, names: undefined } as RAtomic : v]), nrow: n, rows: Array.from({ length: n }, (_, i) => i + 1) }
  },
  subset: (_args, it, raw) => {
    const cond = raw.find((a) => a.name === 'subset') ?? raw.filter((a) => !a.name)[1]
    const { df, val } = evalWithDf(it, raw.filter((a) => !a.name)[0] ?? raw.find((a) => a.name === 'x'), cond)
    const b = asLgl(val)
    const rows: number[] = []
    for (let i = 0; i < df.nrow; i++) if (b[i % b.length]) rows.push(i)
    return { t: 'df', cols: df.cols.map(([k, v]) => [k, pickAny(v, rows)]), nrow: rows.length, rows: rows.map((i) => df.rows[i]) }
  },
  with: (_args, it, raw) => {
    const pos = raw.filter((a) => !a.name)
    return evalWithDf(it, pos[0] ?? raw.find((a) => a.name === 'data'), pos[1] ?? raw.find((a) => a.name === 'expr')).val
  },
  rbind: (args) => {
    const rowsV = args.map((a) => ({ name: a.name ?? (a.node?.k === 'id' ? a.node.name : ''), v: asNum(a.val), cn: names(a.val) }))
    const ncol = Math.max(...rowsV.map((r) => r.v.length))
    const nrow = rowsV.length
    const v: number[] = []
    for (let j = 0; j < ncol; j++) for (let i = 0; i < nrow; i++) v.push(rowsV[i].v[j % rowsV[i].v.length])
    return { t: 'mat', v, nrow, ncol, rownames: rowsV.map((r) => r.name), colnames: rowsV.find((r) => r.cn)?.cn }
  },
  cbind: (args) => {
    const colsV = args.map((a) => ({ name: a.name ?? (a.node?.k === 'id' ? a.node.name : ''), v: asNum(a.val), rn: names(a.val) }))
    const nrow = Math.max(...colsV.map((c) => c.v.length))
    const ncol = colsV.length
    const v: number[] = []
    for (let j = 0; j < ncol; j++) for (let i = 0; i < nrow; i++) v.push(colsV[j].v[i % colsV[j].v.length])
    return { t: 'mat', v, nrow, ncol, rownames: colsV.find((c) => c.rn)?.rn, colnames: colsV.map((c) => c.name) }
  },
  // ----------------------------------------------------------- 繪圖（暖紙 Plot Pane）
  barplot: (args, it) => {
    const h = args[0]?.val
    if (!h) throw new RError('argument "height" is missing, with no default')
    const nmArg = args.find((a) => a.name === 'names.arg')
    let heights: number[][]
    let groupLabels: string[]
    let seriesLabels: string[] = []
    if (h.t === 'mat') {
      const beside = asLgl(args.find((a) => a.name === 'beside')?.val ?? lgl([false]))[0]
      if (!beside) throw new RError('此終端的 barplot(矩陣) 請加 beside = TRUE')
      heights = Array.from({ length: h.ncol }, (_, j) => h.v.slice(j * h.nrow, (j + 1) * h.nrow))
      groupLabels = nmArg ? asStr(nmArg.val) : h.colnames ?? heights.map(() => '')
      seriesLabels = h.rownames ?? []
    } else {
      const v = asNum(h)
      heights = v.map((x) => [x])
      groupLabels = nmArg ? asStr(nmArg.val) : names(h) ?? v.map(() => '')
    }
    const nSeries = heights[0]?.length ?? 1
    const nBars = h.t === 'mat' ? nSeries : heights.length
    const colors = colorsArg(args, nBars, PAPER.grey)
    const legendArg = args.find((a) => a.name === 'legend.text')
    const all = heights.flat()
    it.newPlot({
      kind: 'bar',
      xlim: [0, heights.length],
      ylim: limArg(args, 'ylim') ?? [Math.min(0, ...all), Math.max(0, ...all)],
      main: strArg(args, 'main'),
      xlab: strArg(args, 'xlab'),
      ylab: strArg(args, 'ylab'),
      layers: [{ k: 'bars', heights, groupLabels, seriesLabels, colors, legend: !!legendArg && (legendArg.val.t !== 'lgl' || legendArg.val.v[0]) }],
    })
    return { invisible: num(heights.map((_, i) => i + 0.5)) }
  },
  hist: (args, it) => {
    const m = matchArgs(args, ['x', 'breaks', 'main', 'xlab', 'ylab', 'col', 'border', 'ylim', 'xlim', 'right', 'las'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    const x = asNum(m.x.val).filter((v) => Number.isFinite(v))
    if (!x.length) throw new RError("invalid number of 'breaks'")
    let br: number[]
    const bv = m.breaks ? asNum(m.breaks.val) : [10]
    if (bv.length > 1) br = [...bv].sort((a, b) => a - b)
    else {
      const k = Math.max(1, Math.round(bv[0]))
      const lo = Math.min(...x)
      const hi = Math.max(...x)
      const w = (hi - lo || 1) / k
      br = Array.from({ length: k + 1 }, (_, i) => lo + i * w)
    }
    if (x.some((v) => v < br[0] - 1e-12 || v > br[br.length - 1] + 1e-12)) throw new RError("some 'x' not counted; maybe 'breaks' do not span range of 'x'")
    const right = m.right ? asLgl(m.right.val)[0] : true
    const counts = br.slice(1).map((b, i) => {
      const a = br[i]
      return x.filter((v) => (right ? (v > a || (i === 0 && v === a)) && v <= b : v >= a && (v < b || (i === br.length - 2 && v === b)))).length
    })
    const fmt = (v: number) => String(Number(v.toPrecision(6)))
    const xlabV = m.xlab ? asStr(m.xlab.val)[0] : `${deparse(m.x.node)}`
    const mainV = m.main ? asStr(m.main.val)[0] : `Histogram of ${deparse(m.x.node)}`
    const colV = colorsArg(args, counts.length, PAPER.grey)
    it.newPlot({
      kind: 'bar',
      xlim: [0, counts.length],
      ylim: limArg(args, 'ylim') ?? [0, Math.max(1, ...counts)],
      main: mainV,
      xlab: xlabV,
      ylab: m.ylab ? asStr(m.ylab.val)[0] : 'Frequency',
      layers: [{ k: 'bars', heights: counts.map((c) => [c]), groupLabels: br.slice(0, -1).map(fmt), seriesLabels: [],
        colors: colV, legend: false }],
    })
    return { invisible: num(counts) }
  },
  plot: (args, it) => {
    const a = argOf(args, 'x', 0)
    if (!a) throw new RError('argument "x" is missing, with no default')
    const b = argOf(args, 'y', 1)
    const y = b ? asNum(b) : asNum(a)
    const x = b ? asNum(a) : y.map((_, i) => i + 1)
    if (x.length !== y.length) throw new RError("'x' and 'y' lengths differ", 'xy.coords(x, y)')
    const pchV = args.find((a2) => a2.name === 'pch')?.val
    const logArg = strArg(args, 'log') ?? ''
    const xlog = logArg.includes('x')
    if (xlog && x.some((v) => v <= 0)) throw new RError('對數尺度的 x 必須都大於 0')
    const xr = limArg(args, 'xlim') ?? (xlog ? (plotRange(x.map(Math.log10)).map((v) => 10 ** v) as [number, number]) : plotRange(x))
    it.newPlot({
      kind: 'xy',
      xlim: xr,
      ylim: limArg(args, 'ylim') ?? plotRange(y),
      main: strArg(args, 'main'),
      xlab: strArg(args, 'xlab') ?? (b ? undefined : 'Index'),
      ylab: strArg(args, 'ylab'),
      xlog: xlog || undefined,
      xaxt: strArg(args, 'xaxt') === 'n' || undefined,
      yaxt: strArg(args, 'yaxt') === 'n' || undefined,
      layers: [{ k: 'xy', x, y, type: strArg(args, 'type') ?? 'p', colors: colorsArg(args, y.length, PAPER.ink), pch: pchV ? asNum(pchV)[0] : 1 }],
    })
    return { invisible: NULLV }
  },
  points: (args, it) => {
    const a = argOf(args, 'x', 0)!
    const b = argOf(args, 'y', 1)
    const y = b ? asNum(b) : asNum(a)
    const x = b ? asNum(a) : y.map((_, i) => i + 1)
    const pchV = args.find((a2) => a2.name === 'pch')?.val
    it.addLayer({ k: 'xy', x, y, type: 'p', colors: colorsArg(args, y.length, PAPER.ink), pch: pchV ? asNum(pchV)[0] : 1 }, 'points')
    return { invisible: NULLV }
  },
  lines: (args, it) => {
    const a = argOf(args, 'x', 0)!
    const b = argOf(args, 'y', 1)
    const y = b ? asNum(b) : asNum(a)
    const x = b ? asNum(a) : y.map((_, i) => i + 1)
    it.addLayer({ k: 'xy', x, y, type: 'l', colors: colorsArg(args, y.length, PAPER.ink), pch: 1 }, 'lines')
    return { invisible: NULLV }
  },
  abline: (args, it) => {
    const col = colorsArg(args, 1, PAPER.ink)[0]
    const ltyV = args.find((a) => a.name === 'lty')?.val
    const lty = ltyV ? (ltyV.t === 'chr' ? (ltyV.v[0] === 'dashed' ? 2 : 1) : asNum(ltyV)[0]) : 1
    const h = args.find((a) => a.name === 'h')?.val
    const v = args.find((a) => a.name === 'v')?.val
    // 斜線：abline(fit)／abline(reg = fit)／abline(a, b)／abline(a = , b = )／abline(coef = c(a, b))／abline(c(a, b))
    const pos = args.filter((a) => !a.name)
    const aV = args.find((a) => a.name === 'reg')?.val ?? args.find((a) => a.name === 'a')?.val ?? pos[0]?.val
    const bV = args.find((a) => a.name === 'b')?.val ?? (args.some((a) => a.name === 'a') ? pos[0]?.val : pos[1]?.val)
    const coefV = args.find((a) => a.name === 'coef')?.val
    let ab: [number, number] | null = null
    if (coefV) {
      const cv = asNum(coefV)
      if (cv.length < 2) throw new RError('invalid a=, b= specification')
      ab = [cv[0], cv[1]]
    } else if (aV && aV.t === 'list') {
      const cf = aV.items.find(([k]) => k === 'coefficients')?.[1]
      const cv = cf ? asNum(cf) : []
      if (cv.length !== 2) throw new RError('abline(fit) 需要 lm(y ~ x) 的結果（截距與斜率兩個係數）')
      ab = [cv[0], cv[1]]
    } else if (aV) {
      const av = asNum(aV)
      if (!bV) {
        if (av.length !== 2) throw new RError('invalid a=, b= specification')
        ab = [av[0], av[1]]
      } else ab = [av[0], scalarNum(bV, 'b')]
    } else if (bV) throw new RError('invalid a=, b= specification')
    if (!h && !v && !ab) throw new RError('此終端的 abline 請用 h =、v =、a = 與 b =，或 abline(fit)')
    if (ab) {
      const lwdV = args.find((a) => a.name === 'lwd')?.val
      const layer: ABLineSpec = { k: 'abline', a: ab[0], b: ab[1], color: col, lty }
      if (lwdV) layer.lwd = scalarNum(lwdV, 'lwd')
      it.addLayer(layer, 'abline')
    }
    if (h) asNum(h).forEach((y) => it.addLayer({ k: 'hline', h: y, color: col, lty }, 'abline'))
    if (v) asNum(v).forEach((x) => it.addLayer({ k: 'vline', v: x, color: col, lty }, 'abline'))
    return { invisible: NULLV }
  },
  segments: (args, it) => {
    const x0 = asNum(argOf(args, 'x0', 0) ?? NULLV)
    const y0 = asNum(argOf(args, 'y0', 1) ?? NULLV)
    const x1v = argOf(args, 'x1', 2)
    const y1v = argOf(args, 'y1', 3)
    const x1 = x1v ? asNum(x1v) : x0
    const y1 = y1v ? asNum(y1v) : y0
    const n = Math.max(x0.length, y0.length, x1.length, y1.length)
    if (!n) throw new RError('argument "x0" is missing, with no default')
    const rec = (v: number[]) => Array.from({ length: n }, (_, i) => v[i % v.length])
    const lwdV = args.find((a) => a.name === 'lwd')?.val
    it.addLayer({ k: 'seg', x0: rec(x0), y0: rec(y0), x1: rec(x1), y1: rec(y1), colors: colorsArg(args, n, PAPER.ink), lwd: lwdV ? scalarNum(lwdV, 'lwd') : 1 }, 'segments')
    return { invisible: NULLV }
  },
  text: (args, it) => {
    const a = argOf(args, 'x', 0)
    if (!a) throw new RError('argument "x" is missing, with no default')
    const b = argOf(args, 'y', 1)
    const y = b ? asNum(b) : asNum(a)
    const x = b ? asNum(a) : y.map((_, i) => i + 1)
    const lab = argOf(args, 'labels', 2)
    const labels = lab ? asStr(lab) : y.map((v) => fmtScalar(v))
    const n = Math.max(x.length, y.length)
    const posV = args.find((a2) => a2.name === 'pos')?.val
    it.addLayer(
      {
        k: 'text',
        x: Array.from({ length: n }, (_, i) => x[i % x.length]),
        y: Array.from({ length: n }, (_, i) => y[i % y.length]),
        labels: Array.from({ length: n }, (_, i) => labels[i % labels.length]),
        colors: colorsArg(args, n, PAPER.ink),
        pos: posV ? scalarNum(posV, 'pos') : 0,
      },
      'text',
    )
    return { invisible: NULLV }
  },
  axis: (args, it) => {
    const side = scalarNum(argOf(args, 'side', 0) ?? num([1]), 'side')
    const atV = argOf(args, 'at', 1)
    if (!atV) throw new RError('此終端的 axis() 請給 at = 刻度位置')
    const at = asNum(atV)
    const labV = argOf(args, 'labels', 2)
    const labels = labV ? asStr(labV) : formatNums(at)
    it.addLayer({ k: 'axis', side, at, labels: at.map((_, i) => labels[i % labels.length]) }, 'axis')
    return { invisible: NULLV }
  },
  box: () => ({ invisible: NULLV }),
  title: (args, it) => {
    if (!it.plot) throw new RError('plot.new has not been called yet')
    const m = strArg(args, 'main') ?? (args[0] && !args[0].name ? asStr(args[0].val)[0] : undefined)
    it.plot = { ...it.plot, main: m ?? it.plot.main }
    it.plotChanged = true
    return { invisible: NULLV }
  },
  legend: () => ({ invisible: NULLV }),
  grid: () => ({ invisible: NULLV }),
  par: () => ({ invisible: NULLV }),
  png: () => ({ invisible: NULLV }),
  pdf: () => ({ invisible: NULLV }),
  'dev.off': () => ({ invisible: NULLV }),
  'set.seed': () => ({ invisible: NULLV }),
  interactive: () => lgl([true]),
  stopifnot: (args) => {
    for (const a of args) if (!asLgl(a.val).every(Boolean)) throw new RError('檢查未通過（stopifnot）')
    return { invisible: NULLV }
  },
}
// ----------------------------------------------------------------- 迴歸與檢定（lm／binom.test／chisq.test 與分配函式）
const STATS_BUILTINS: Record<string, Builtin> = {
  floor: mapFn(Math.floor),
  ceiling: mapFn(Math.ceil),
  cor: (args) => {
    const m = matchArgs(args, ['x', 'y', 'use', 'method'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    const meth = m.method ? asStr(m.method.val)[0] : 'pearson'
    if (meth !== 'pearson') throw new RError('此終端的 cor 只支援 method = "pearson"')
    const pearson = (a: number[], b: number[]) => {
      if (a.length !== b.length) throw new RError('incompatible dimensions')
      const n = a.length
      const ma = a.reduce((s, v) => s + v, 0) / n
      const mb = b.reduce((s, v) => s + v, 0) / n
      let sab = 0
      let saa = 0
      let sbb = 0
      for (let i = 0; i < n; i++) {
        sab += (a[i] - ma) * (b[i] - mb)
        saa += (a[i] - ma) ** 2
        sbb += (b[i] - mb) ** 2
      }
      return sab / Math.sqrt(saa * sbb)
    }
    const x = m.x.val
    if (!m.y) {
      // cor(資料框／矩陣)：相關矩陣
      let cols: [string, number[]][]
      if (x.t === 'df') cols = x.cols.map(([k, v]) => [k, asNum(v)])
      else if (x.t === 'mat') cols = Array.from({ length: x.ncol }, (_, j) => [x.colnames?.[j] ?? '', x.v.slice(j * x.nrow, (j + 1) * x.nrow)])
      else throw new RError("supply both 'x' and 'y' or a matrix-like 'x'")
      const k = cols.length
      const v: number[] = []
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) v.push(i === j ? 1 : pearson(cols[i][1], cols[j][1]))
      const nm = cols.every(([c]) => c) ? cols.map(([c]) => c) : undefined
      return { t: 'mat', v, nrow: k, ncol: k, rownames: nm, colnames: nm }
    }
    return num([pearson(asNum(x), asNum(m.y.val))])
  },
  dbinom: (args) => {
    const m = matchArgs(args, ['x', 'size', 'prob', 'log'], showEval)
    if (!m.x || !m.size || !m.prob) throw new RError(`argument "${!m.x ? 'x' : !m.size ? 'size' : 'prob'}" is missing, with no default`)
    const lg = m.log ? asLgl(m.log.val)[0] : false
    const r = recycleN([asNum(m.x.val), asNum(m.size.val), asNum(m.prob.val)])
    const v = Array.from({ length: r.n }, (_, i) => dbinomFn(r.at(0, i), r.at(1, i), r.at(2, i)))
    return num(lg ? v.map(Math.log) : v)
  },
  pbinom: (args) => {
    const m = matchArgs(args, ['q', 'size', 'prob', 'lower.tail', 'log.p'], showEval)
    if (!m.q || !m.size || !m.prob) throw new RError(`argument "${!m.q ? 'q' : !m.size ? 'size' : 'prob'}" is missing, with no default`)
    const lt = m['lower.tail'] ? asLgl(m['lower.tail'].val)[0] : true
    const r = recycleN([asNum(m.q.val), asNum(m.size.val), asNum(m.prob.val)])
    return num(Array.from({ length: r.n }, (_, i) => pbinomFn(r.at(0, i), r.at(1, i), r.at(2, i), lt)))
  },
  pchisq: (args) => {
    const m = matchArgs(args, ['q', 'df', 'ncp', 'lower.tail', 'log.p'], showEval)
    if (!m.q || !m.df) throw new RError(`argument "${!m.q ? 'q' : 'df'}" is missing, with no default`)
    if (m.ncp) throw new RError('此終端的 pchisq 不支援非中心參數 ncp')
    const lt = m['lower.tail'] ? asLgl(m['lower.tail'].val)[0] : true
    const r = recycleN([asNum(m.q.val), asNum(m.df.val)])
    return num(Array.from({ length: r.n }, (_, i) => pchisqFn(r.at(0, i), r.at(1, i), lt)))
  },
  qchisq: (args) => {
    const m = matchArgs(args, ['p', 'df', 'ncp', 'lower.tail', 'log.p'], showEval)
    if (!m.p || !m.df) throw new RError(`argument "${!m.p ? 'p' : 'df'}" is missing, with no default`)
    const lt = m['lower.tail'] ? asLgl(m['lower.tail'].val)[0] : true
    const r = recycleN([asNum(m.p.val), asNum(m.df.val)])
    return num(Array.from({ length: r.n }, (_, i) => qchisqFn(lt ? r.at(0, i) : 1 - r.at(0, i), r.at(1, i))))
  },
  'binom.test': (args) => {
    const m = matchArgs(args, ['x', 'n', 'p', 'alternative', 'conf.level'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    let dname = deparse(m.x.node)
    const xv = asNum(m.x.val)
    const xr = xv.map(Math.round)
    if (xv.some((v, i) => Number.isNaN(v) || v < 0 || Math.abs(v - xr[i]) > 1e-7)) throw new RError("'x' must be nonnegative and integer")
    let x: number
    let n: number
    if (xr.length === 2) {
      n = xr[0] + xr[1]
      x = xr[0]
    } else if (xr.length === 1) {
      x = xr[0]
      if (!m.n) throw new RError('argument "n" is missing, with no default')
      const nv = asNum(m.n.val)
      const nr = Math.round(nv[0])
      if (nv.length !== 1 || Number.isNaN(nv[0]) || nv[0] < 1 || Math.abs(nv[0] - nr) > 1e-7 || x > nr) throw new RError("'n' must be a positive integer >= 'x'")
      dname = `${dname} and ${deparse(m.n.node)}`
      n = nr
    } else throw new RError("incorrect length of 'x'")
    let p = 0.5
    if (m.p) {
      const pv = asNum(m.p.val)
      if (pv.length !== 1 || Number.isNaN(pv[0]) || pv[0] < 0 || pv[0] > 1) throw new RError("'p' must be a single number between 0 and 1")
      p = pv[0]
    }
    const alternative = matchAlt(m.alternative?.val)
    const level = m['conf.level'] ? asNum(m['conf.level'].val) : [0.95]
    if (level.length !== 1 || !Number.isFinite(level[0]) || level[0] <= 0 || level[0] >= 1) throw new RError("'conf.level' must be a single number between 0 and 1")
    const cl = level[0]
    const db = (k: number) => dbinomRaw(k, n, p, 1 - p)
    let pval: number
    if (alternative === 'less') pval = pbinomFn(x, n, p)
    else if (alternative === 'greater') pval = pbinomFn(x - 1, n, p, false)
    else if (p === 0) pval = x === 0 ? 1 : 0
    else if (p === 1) pval = x === n ? 1 : 0
    else {
      // R 的雙尾演算法：另一尾中機率不超過 d（相對誤差 1e-7）的點全部加總
      const relErr = 1 + 1e-7
      const d = db(x)
      const mu = n * p
      if (x === mu) pval = 1
      else if (x < mu) {
        let y = 0
        for (let i = Math.ceil(mu); i <= n; i++) if (db(i) <= d * relErr) y++
        pval = pbinomFn(x, n, p) + pbinomFn(n - y, n, p, false)
      } else {
        let y = 0
        for (let i = 0; i <= Math.floor(mu); i++) if (db(i) <= d * relErr) y++
        pval = pbinomFn(y - 1, n, p) + pbinomFn(x - 1, n, p, false)
      }
    }
    const pL = (alpha: number) => (x === 0 ? 0 : qbetaFn(alpha, x, n - x + 1))
    const pU = (alpha: number) => (x === n ? 1 : qbetaFn(1 - alpha, x + 1, n - x))
    const ci = alternative === 'less' ? [0, pU(1 - cl)] : alternative === 'greater' ? [pL(1 - cl), 1] : [pL((1 - cl) / 2), pU((1 - cl) / 2)]
    const est = x / n
    const PS = 'probability of success'
    return {
      t: 'list',
      cls: 'htest',
      pretty: htestPretty({
        method: 'Exact binomial test',
        dataName: dname,
        stat: ['number of successes', x],
        param: ['number of trials', n],
        pval,
        alternative,
        nullValue: [PS, p],
        ci,
        level: cl,
        estimate: [PS, est],
      }),
      items: [
        ['statistic', num([x], ['number of successes'])],
        ['parameter', num([n], ['number of trials'])],
        ['p.value', num([pval])],
        ['conf.int', { t: 'num', v: ci, attr: [['conf.level', num([cl])]] }],
        ['estimate', num([est], [PS])],
        ['null.value', num([p], [PS])],
        ['alternative', chr([alternative])],
        ['method', chr(['Exact binomial test'])],
        ['data.name', chr([dname])],
      ],
    }
  },
  'chisq.test': (args, it, raw) => {
    const m = matchArgs(args, ['x', 'y', 'correct', 'p', 'rescale.p', 'simulate.p.value', 'B'], showEval)
    if (!m.x) throw new RError('argument "x" is missing, with no default')
    let dname = deparse(m.x.node)
    let x: RVal = m.x.val
    if (x.t === 'df') {
      const d = x
      x = { t: 'mat', v: d.cols.flatMap(([, v]) => asNum(v)), nrow: d.nrow, ncol: d.cols.length, rownames: d.rows.map(String), colnames: d.cols.map(([k]) => k) }
    }
    if (x.t === 'mat' && Math.min(x.nrow, x.ncol) === 1) x = num([...x.v])
    if (x.t !== 'mat' && m.y) {
      const y = m.y.val
      if (len(x) !== len(y)) throw new RError("'x' and 'y' must have the same length")
      dname = `${dname} and ${deparse(m.y.node)}`
      x = BUILTINS.table([{ val: x, node: null }, { val: y, node: null }], it, []) as RMat
      if (Math.min(x.nrow, x.ncol) <= 1) throw new RError("'x' and 'y' must have at least 2 levels")
    }
    if (m['simulate.p.value'] && asLgl(m['simulate.p.value'].val)[0]) throw new RError('此終端的 chisq.test 不支援 simulate.p.value（蒙地卡羅模擬）')
    const correct = m.correct ? asLgl(m.correct.val)[0] : true
    const xs = asNum(x)
    if (xs.some((v) => v < 0 || !Number.isFinite(v))) throw new RError("all entries of 'x' must be nonnegative and finite")
    const n = xs.reduce((s, v) => s + v, 0)
    if (n === 0) throw new RError("at least one entry of 'x' must be positive")
    let method: string
    let stat: number
    let df: number
    let E: number[]
    let V: number[]
    let shape: (v: number[]) => RVal
    if (x.t === 'mat') {
      const mx = x
      const { nrow: nr, ncol: nc } = mx
      const sr = Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => xs[j * nr + i]).reduce((s, v) => s + v, 0))
      const sc = Array.from({ length: nc }, (_, j) => xs.slice(j * nr, (j + 1) * nr).reduce((s, v) => s + v, 0))
      E = xs.map((_, k) => (sr[k % nr] * sc[Math.floor(k / nr)]) / n)
      V = xs.map((_, k) => {
        const r = sr[k % nr]
        const c = sc[Math.floor(k / nr)]
        return (c * r * (n - r) * (n - c)) / n ** 3
      })
      method = "Pearson's Chi-squared test"
      let yates = 0
      if (correct && nr === 2 && nc === 2) {
        yates = Math.min(0.5, ...xs.map((v, k) => Math.abs(v - E[k])))
        if (yates > 0) method += " with Yates' continuity correction"
      }
      stat = xs.reduce((s, v, k) => s + (Math.abs(v - E[k]) - yates) ** 2 / E[k], 0)
      df = (nr - 1) * (nc - 1)
      shape = (v) => ({ t: 'mat', v, nrow: nr, ncol: nc, rownames: mx.rownames, colnames: mx.colnames })
    } else {
      if (xs.length === 1) throw new RError("'x' must at least have 2 elements")
      let p = m.p ? asNum(m.p.val) : xs.map(() => 1 / xs.length)
      if (p.length !== xs.length) throw new RError("'x' and 'p' must have the same number of elements")
      if (p.some((v) => v < 0)) throw new RError('probabilities must be non-negative.')
      const ps = p.reduce((s, v) => s + v, 0)
      if (Math.abs(ps - 1) > Math.sqrt(DBL_EPS)) {
        if (m['rescale.p'] && asLgl(m['rescale.p'].val)[0]) p = p.map((v) => v / ps)
        else throw new RError('probabilities must sum to 1.')
      }
      method = 'Chi-squared test for given probabilities'
      E = p.map((v) => n * v)
      V = p.map((v) => n * v * (1 - v))
      stat = xs.reduce((s, v, k) => s + (v - E[k]) ** 2 / E[k], 0)
      df = xs.length - 1
      const nm = names(x)
      shape = (v) => num(v, nm)
    }
    const pval = pchisqFn(stat, df, false)
    if (E.some((e) => e < 5) && Number.isFinite(df)) it.warn(deparseCall('chisq.test', raw), 'Chi-squared approximation may be incorrect')
    return {
      t: 'list',
      cls: 'htest',
      pretty: htestPretty({ method, dataName: dname, stat: ['X-squared', stat], param: ['df', df], pval }),
      items: [
        ['statistic', num([stat], ['X-squared'])],
        ['parameter', num([df], ['df'])],
        ['p.value', num([pval])],
        ['method', chr([method])],
        ['data.name', chr([dname])],
        ['observed', x],
        ['expected', shape(E)],
        ['residuals', shape(xs.map((v, k) => (v - E[k]) / Math.sqrt(E[k])))],
        ['stdres', shape(xs.map((v, k) => (v - E[k]) / Math.sqrt(V[k])))],
      ],
    }
  },
  lm: (_args, it, raw) => {
    const known = ['formula', 'data']
    const badName = raw.find((a) => a.name !== undefined && !known.some((k) => k.startsWith(a.name!)))
    if (badName) throw new RError(`此終端的 lm 只支援 formula 與 data 兩個參數（不支援 ${badName.name} =）`)
    const m = matchArgs(raw, known, (a) => deparse(a.value))
    const fArg = m.formula?.value
    if (!fArg) throw new RError('argument "formula" is missing, with no default')
    let fnode: Extract<Node, { k: 'bin' }> | undefined = fArg.k === 'bin' && fArg.op === '~' ? fArg : undefined
    if (!fnode) {
      const fv = it.eval(fArg)
      if (fv.t === 'list' && fv.cls === 'formula' && fv.fnode?.k === 'bin') fnode = fv.fnode
      else throw new RError('lm() 的第一個參數要是公式，例如 lm(y ~ x) 或 lm(obs ~ exp, data = 資料框)')
    }
    const strip = (nd: Node): Node => (nd.k === 'paren' ? strip(nd.e) : nd)
    const lhs = strip(fnode.l)
    const rhs = strip(fnode.r)
    const MULTI = ['+', '-', '*', ':', '^', '%in%', '|', '/']
    if (rhs.k === 'bin' && MULTI.includes(rhs.op))
      throw new RError('此終端的 lm 只支援一個數值預測變數（簡單線性迴歸，例如 lm(y ~ x)）；多個預測變數（+）、交互作用（*、:）或去掉截距（- 1）都還沒開放')
    if (rhs.k === 'num' || (rhs.k === 'un' && rhs.e.k === 'num')) throw new RError('此終端的 lm 需要一個數值預測變數：只有截距的模型（y ~ 1）還沒開放')
    if (rhs.k === 'id' && rhs.name === '.') throw new RError('此終端的 lm 不支援 y ~ .，請直接寫出預測變數名稱')
    let df: RDf | undefined
    if (m.data?.value) {
      const dv = it.eval(m.data.value)
      if (dv.t !== 'df') throw new RError('lm 的 data 必須是 data.frame')
      df = dv
    }
    const evalIn = (nd: Node): RVal => {
      if (!df) return it.eval(nd)
      const saved = it.env
      it.env = new Map(saved)
      df.cols.forEach(([k, v]) => it.env.set(k, v))
      try {
        return it.eval(nd)
      } finally {
        it.env = saved
      }
    }
    const yname = deparse(lhs)
    const xname = deparse(rhs)
    const yv = evalIn(lhs)
    const xv = evalIn(rhs)
    if (!(yv.t === 'num' || yv.t === 'lgl')) throw new RError(`lm 的反應變數（~ 左邊的 ${yname}）必須是數值向量`)
    if (xv.t !== 'num') throw new RError(`此終端的 lm 只支援數值預測變數（~ 右邊的 ${xname} 不是數值向量）`)
    const yAll = asNum(yv)
    const xAll = asNum(xv)
    if (xAll.length !== yAll.length) throw new RError(`variable lengths differ (found for '${xname}')`, 'model.frame.default(...)')
    const rowIds = df ? df.rows : yAll.map((_, i) => i + 1)
    const rnAll = df ? df.rows.map(String) : (names(yv) ?? rowIds.map(String))
    // na.omit：去掉任一側為 NA／NaN 的觀測值
    const keep = yAll.map((_, i) => i).filter((i) => !Number.isNaN(yAll[i]) && !Number.isNaN(xAll[i]))
    if (keep.length < 2) throw new RError('lm 至少需要 2 個完整的觀測值')
    const x = keep.map((i) => xAll[i])
    const y = keep.map((i) => yAll[i])
    if (x.every((v) => v === x[0])) throw new RError(`預測變數 ${xname} 的值全部相同，無法估計斜率`)
    const call = `lm(formula = ${deparse(fArg)}${m.data?.value ? `, data = ${deparse(m.data.value)}` : ''})`
    const L = fitLm(x, y, keep.map((i) => rnAll[i]), call, yname, xname)
    // 右邊放了左邊那一欄：真 R 會丟掉這一項，只剩截距，解釋比例是 0
    if (xname === yname) {
      it.warn('model.matrix.default(mt, mf, contrasts)', 'the response appeared on the right-hand side and was dropped')
      L.r2 = 0
      L.adjr2 = 0
    }
    return lmList(L, keep.map((i) => rowIds[i]))
  },
  coef: (args) => listItem(args[0]?.val, 'coefficients', 'coef'),
  residuals: (args) => listItem(args[0]?.val, 'residuals', 'residuals'),
  fitted: (args) => listItem(args[0]?.val, 'fitted.values', 'fitted'),
  rstandard: (args) => {
    const L = lmOf(args[0]?.val, 'rstandard')
    return num(L.resid.map((r, i) => r / (L.sigma * Math.sqrt(1 - L.hat[i]))), L.rn)
  },
  hatvalues: (args) => {
    const L = lmOf(args[0]?.val, 'hatvalues')
    return num([...L.hat], L.rn)
  },
}
STATS_BUILTINS.coefficients = STATS_BUILTINS.coef
STATS_BUILTINS.resid = STATS_BUILTINS.residuals
STATS_BUILTINS['fitted.values'] = STATS_BUILTINS.fitted
Object.assign(BUILTINS, STATS_BUILTINS)

BUILTINS['which.max'] = BUILTINS.which_max
BUILTINS['which.min'] = BUILTINS.which_min
delete BUILTINS.which_max
delete BUILTINS.which_min

// ----------------------------------------------------------------- 對外工具
export function dataFrame(cols: [string, number[]][]): RDf {
  const n = cols[0]?.[1].length ?? 0
  return { t: 'df', cols: cols.map(([k, v]) => [k, num(v)]), nrow: n, rows: Array.from({ length: n }, (_, i) => i + 1) }
}

export function numValue(x: RVal | undefined): number[] | null {
  if (!x) return null
  if (x.t === 'num' || x.t === 'lgl') return asNum(x)
  if (x.t === 'mat') return x.v
  return null
}

/** 判斷兩個數值向量是否逐元素相等（容許浮點誤差）。 */
export function approxEq(a: number[] | null, b: number[], tol = CHECK_TOL.v): boolean {
  return !!a && a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < tol)
}
/** 判題容差：預設 1e-9；挖空／自由模式第二輪寬鬆判定時暫時放寬為 5e-4（近似小數）。 */
export const CHECK_TOL = { v: 1e-9 }
export const near = (a: number, b: number) => Math.abs(a - b) < CHECK_TOL.v

/** R 漂亮刻度（pretty() 簡化版）。 */
export function pretty(lo: number, hi: number, n = 5): number[] {
  const span = hi - lo || 1
  const raw = span / n
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n + 0.5) ?? 10 * mag
  const start = Math.ceil(lo / step - 1e-9) * step
  const out: number[] = []
  for (let x = start; x <= hi + step * 1e-9; x += step) out.push(Math.round(x / step) * step)
  return out
}
