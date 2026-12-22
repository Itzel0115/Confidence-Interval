// CH3 潮線・SP3《潮線賭桌》核心邏輯（與 BUILD/stats_py/sp3_model.py 同一套規則；固定牌盒讓每條路線可重演）：
// 主賭廳＝不放回條件機率、期望值、Kelly 比例（二次方程封閉解）、§2.0 注碼級距與蒙太奇「艾達的常規」；
// 藍廳＝努兒看牌頂兩張、只要其中一張讓客人贏就發那一張；X5 懷疑值、F7 信念更新的努兒模型勝率與累積概似比。

export type Kind = 'UP' | 'DOWN' | 'TIE'
export type Call = 'UP' | 'DOWN'
export type Tier = 'min' | 'small' | 'mid' | 'big'
export interface Card {
  r: number
  s: string
}

export const SUITS = ['錨', '鷗', '鐘', '鑰'] as const
export const KIND_ZH: Record<Kind, string> = { UP: '漲', DOWN: '退', TIE: '平潮' }
export const TIER_ZH: Record<Tier, string> = { min: '最低', small: '小', mid: '中', big: '大' }
export const TIER_ORDER: Tier[] = ['min', 'small', 'mid', 'big']
const TIER_PCT: Record<Exclude<Tier, 'min'>, number> = { small: 5, mid: 15, big: 30 }

export const START_BANK = 5000
export const TARGET = 20000
export const MIN_BET = 100
export const TABLE_MAX = 5000
export const MAX_HANDS = 24
export const PLAYABLE = [3, 4, 8, 11, 13, 14, 15, 18, 20, 21, 22]
export const BLUE_STAKES = [1000, 1000, 1000, 1000, 2000, 2000, 2000, 2000, 3000, 3000, 3000, 3000]
export const HAND_CLOCK = ['21:22', '21:25', '21:29', '21:32', '21:35', '21:38', '21:42', '21:45', '21:48', '21:51', '21:55', '21:58', '22:01', '22:05', '22:08', '22:11', '22:14', '22:18', '22:21', '22:25', '22:29', '22:32', '22:35', '22:38']
export const BLUE_CLOCK = ['22:52', '22:59', '23:06', '23:13', '23:20', '23:27', '23:34', '23:41', '23:53', '00:00', '00:07', '00:14']

export const cardText = (c: Card) => `${c.s}${c.r}`
export const fmtMoney = (v: number) => v.toLocaleString('en-US')

// ---------------------------------------------------------------- F1–F5
export interface Probs {
  up: number
  dn: number
  tie: number
  nUp: number
  nDn: number
  nTie: number
  n: number
}
export function probs(t: number, counts: number[]): Probs {
  let nUp = 0
  let nDn = 0
  for (let r = 1; r <= 9; r++) {
    if (r > t) nUp += counts[r - 1]
    else if (r < t) nDn += counts[r - 1]
  }
  const nTie = counts[t - 1]
  const n = nUp + nDn + nTie
  return { up: nUp / n, dn: nDn / n, tie: nTie / n, nUp, nDn, nTie, n }
}
/** 漲／退賠率（比潮小的張數 : 比潮大的張數，新牌）；平潮 10 賠 1 */
export function mult(kind: Kind, t: number) {
  if (kind === 'UP') return (t - 1) / (9 - t)
  if (kind === 'DOWN') return (9 - t) / (t - 1)
  return 10
}
export function multText(kind: Kind, t: number) {
  if (kind === 'TIE') return '10 賠 1'
  const [a, b] = kind === 'UP' ? [t - 1, 9 - t] : [9 - t, t - 1]
  const g = gcd(a, b)
  return `${a / g} 賠 ${b / g}`
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
/** 押一百、押中了，桌上實際付的淨利（元）。漲退的賠付以十元為單位捨去，所以比絨布上的理論賠率少一點（潮 3 押漲：33.3 → 30）。 */
export function net100(kind: Kind, t: number): number {
  if (kind === 'TIE') return 1000
  if (t <= 1 || t >= 9) return 0
  const [num, den] = kind === 'UP' ? [t - 1, 9 - t] : [9 - t, t - 1]
  return Math.floor((10 * num) / den) * 10
}
/** 每押 1 的期望淨利：一律照百元注碼的實際賠付算（分析欄、快轉常規、章評基準都用這一套，和玩家程式對得上帳） */
export function evs(t: number, counts: number[]): Record<Kind, number> {
  const p = probs(t, counts)
  return {
    UP: (p.up * net100('UP', t)) / 100 - p.dn - 0.5 * p.tie,
    DOWN: (p.dn * net100('DOWN', t)) / 100 - p.up - 0.5 * p.tie,
    TIE: 11 * p.tie - 1,
  }
}
/** Kelly 比例 f*：平潮 (11P平−1)/10；漲退＝g'(f)=0 的二次方程在 (0,1) 的根（與三分搜尋一致） */
export function kelly(kind: Kind, t: number, counts: number[]): number {
  return kellyP(kind, t, probs(t, counts))
}
/** 同一條 Kelly 公式，機率由呼叫端給（快轉手用玩家自己程式算出的機率來定注碼級距） */
export function kellyP(kind: Kind, t: number, p: { up: number; dn: number; tie: number }, odds?: number): number {
  if (kind === 'TIE') {
    const v = (11 * p.tie - 1) / 10
    return v > 0 ? v : 0
  }
  const pw = kind === 'UP' ? p.up : p.dn
  const pl = kind === 'UP' ? p.dn : p.up
  // 賠率用百元注碼的實付（跟 evs 同一個基準）；注碼越大捨去的比例越小，所以這是略偏保守的近似
  const m = odds ?? net100(kind, t) / 100
  const A = pw * m
  const B = p.tie / 2
  const C = pl
  const q0 = A - B - C
  if (q0 <= 0) return 0
  if (B === 0 && C === 0) return 1
  const q1 = -1.5 * A - B * (m - 1) - C * (m - 0.5)
  const q2 = 0.5 * A + B * m + (C * m) / 2
  return (2 * q0) / (-q1 + Math.sqrt(q1 * q1 - 4 * q2 * q0))
}
export const tierOf = (f: number): Tier => (f <= 0 ? 'min' : f < 0.1 ? 'small' : f < 0.3 ? 'mid' : 'big')
/** 級距→金額：floor(比例×籌碼, 100)，最少 100，不超過桌上限與手上籌碼；raw＝未套桌上限前的金額（「5,300 → 桌上限 5,000」） */
export function betAmount(tier: Tier, bank: number): { amt: number; raw: number } {
  const raw = tier === 'min' ? MIN_BET : Math.max(MIN_BET, Math.floor(Math.floor((bank * TIER_PCT[tier]) / 100) / 100) * 100)
  return { amt: Math.min(raw, TABLE_MAX, bank), raw: Math.min(raw, bank) }
}
/** 桌上押得下去的幾檔注額：四疊籌碼（最低、小、中、大）的金額，去掉重複、由小到大 */
export function stakeTiers(bank: number): number[] {
  const xs = (['min', 'small', 'mid', 'big'] as const).map((t) => betAmount(t, bank).amt)
  return [...new Set(xs)].sort((x, y) => x - y)
}
export interface Rec {
  kind: Kind
  tier: Tier
  amount: number
  fstar: number
  fs: Record<Kind, number>
}
/** 最佳注（艾達的常規）：方向取 f* 最大；f* 全 ≤ 0 時最低注押期望值較不負的漲／退（同值押退） */
export function recommend(t: number, counts: number[], bank: number): Rec {
  const fs: Record<Kind, number> = { UP: kelly('UP', t, counts), DOWN: kelly('DOWN', t, counts), TIE: kelly('TIE', t, counts) }
  let best: Kind = 'UP'
  for (const k of ['DOWN', 'TIE'] as Kind[]) if (fs[k] > fs[best]) best = k
  if (fs[best] <= 0) {
    const ev = evs(t, counts)
    return { kind: ev.UP > ev.DOWN ? 'UP' : 'DOWN', tier: 'min', amount: betAmount('min', bank).amt, fstar: 0, fs }
  }
  const tier = tierOf(fs[best])
  return { kind: best, tier, amount: betAmount(tier, bank).amt, fstar: fs[best], fs }
}
/** 結算：漲退贏 floor(注×賠率, 10)；遇平潮輸一半；平潮注開平 ＋注×10 */
export function settle(kind: Kind, t: number, card: number, stake: number): number {
  if (kind === 'TIE') return card === t ? stake * 10 : -stake
  if (card === t) return -Math.floor(stake / 2)
  const won = kind === 'UP' ? card > t : card < t
  if (!won) return -stake
  const [num, den] = kind === 'UP' ? [t - 1, 9 - t] : [9 - t, t - 1]
  return Math.floor((stake * num) / (10 * den)) * 10
}
export const outcomeOf = (t: number, card: number): Kind => (card > t ? 'UP' : card < t ? 'DOWN' : 'TIE')

// ---------------------------------------------------------------- 主賭廳
export interface Quote {
  hand: number
  clock: string
  playable: boolean
  tide: number
  tideCard: Card
  counts: number[]
  p: Probs
  ev: Record<Kind, number>
  rec: Rec
  bank: number
}
export interface MainHand {
  hand: number
  clock: string
  mode: 'PLAYABLE' | 'MONTAGE'
  tide: number
  counts: number[]
  pUp: number
  pDn: number
  pTie: number
  evUp: number
  evDn: number
  evTie: number
  rec: Rec
  kind: Kind
  amt: number
  tier: Tier
  card: number
  suit: string
  win: boolean
  pWin: number
  net: number
  bank: number
  /** 方向＝最佳注、注碼在最佳注級距上下一級內（評價「判斷品質」用；蒙太奇手不計） */
  follows: boolean
}

/** 金額落在哪一個級距（跟按鈕換算的金額比對；找不到時取最接近的） */
export function tierForAmount(amt: number, bank: number): Tier {
  let best: Tier = 'min'
  let bd = Infinity
  for (const t of TIER_ORDER) {
    const d = Math.abs(betAmount(t, bank).amt - amt)
    if (d < bd) {
      bd = d
      best = t
    }
  }
  return best
}
/** 第 8 手不跳選單：押哪邊、押多少就是聽不聽奧斯卡。A＝押漲或押平潮（不聽），B＝押退不到一千（聽一半），C＝押退一千以上（全聽）。值的意思跟第一輪三選一相同，gradeCh3 不用改。 */
/** 押漲或押退、開出平潮（只輸一半） */
export const tieHalf = (h: MainHand) => h.kind !== 'TIE' && h.card === h.tide
/** 這一手是不是整晚第一次「押漲或押退、開出平潮」：只看逐手紀錄，讀檔後不會重播 027H */
export const firstTieHalf = (hands: MainHand[], h: MainHand) => tieHalf(h) && hands.find(tieHalf)?.hand === h.hand
export const h8Of = (kind: Kind, amt: number): 'A' | 'B' | 'C' => (kind !== 'DOWN' ? 'A' : amt < 1000 ? 'B' : 'C')
/** 第 20 手不跳選單：押漲才問理由（A＝指牌格的 9、B＝指「中了拿多少」、C＝不解釋再按一次通訊鍵）；沒押漲＝SKIP。值的意思跟第一輪相同 */
export const h20Of = (kind: Kind, reason: 'A' | 'B' | 'C' | null): 'A' | 'B' | 'C' | 'SKIP' | null => (kind === 'UP' ? reason : 'SKIP')
export function followsRec(rec: Rec, kind: Kind, tier: Tier): boolean {
  if (rec.tier === 'min') return tier === 'min' || kind === rec.kind
  return kind === rec.kind && Math.abs(TIER_ORDER.indexOf(tier) - TIER_ORDER.indexOf(rec.tier)) <= 1
}

export class MainTable {
  deck: Card[]
  counts = [4, 4, 4, 4, 4, 4, 4, 4, 4]
  tide: Card
  hand = 0
  bank = START_BANK
  hands: MainHand[] = []
  /** 已翻開的牌（含第一張潮、死潮重翻），依順序 */
  revealed: Card[] = []
  reachedHand: number | null = null
  constructor(deck: Card[]) {
    this.deck = deck.map((c) => ({ ...c }))
    this.tide = this.draw()
  }
  private draw(): Card {
    const c = this.deck.shift()!
    this.counts[c.r - 1] -= 1
    this.revealed.push(c)
    return c
  }
  get done() {
    return this.hand >= MAX_HANDS || this.bank < MIN_BET || this.bank >= TARGET
  }
  /** 潮是 1 或 9：重翻，不算一手。回傳被翻掉的死潮與新潮 */
  redrawDead(): { dead: Card; next: Card }[] {
    const out: { dead: Card; next: Card }[] = []
    while (this.tide.r === 1 || this.tide.r === 9) {
      const dead = this.tide
      this.tide = this.draw()
      out.push({ dead, next: this.tide })
    }
    return out
  }
  quote(): Quote {
    const h = this.hand + 1
    const t = this.tide.r
    const counts = [...this.counts]
    return { hand: h, clock: HAND_CLOCK[h - 1] ?? '22:38', playable: PLAYABLE.includes(h), tide: t, tideCard: this.tide, counts, p: probs(t, counts), ev: evs(t, counts), rec: recommend(t, counts, this.bank), bank: this.bank }
  }
  /** 依蒙太奇規則決定的注（H1–H2 奧斯卡自付座位費漲 100；其餘＝最佳注） */
  routine(q = this.quote()): { kind: Kind; amt: number } {
    if (q.hand <= 2) return { kind: 'UP', amt: 100 }
    return { kind: q.rec.kind, amt: q.rec.amount }
  }
  play(kind: Kind, amount: number): MainHand {
    const q = this.quote()
    const amt = Math.max(MIN_BET, Math.min(amount, TABLE_MAX, this.bank))
    const card = this.draw()
    const net = settle(kind, q.tide, card.r, amt)
    this.bank += net
    this.hand = q.hand
    const tier = tierForAmount(amt, q.bank)
    const win = kind === 'TIE' ? card.r === q.tide : outcomeOf(q.tide, card.r) === kind
    const rec: MainHand = {
      hand: q.hand,
      clock: q.clock,
      mode: q.playable ? 'PLAYABLE' : 'MONTAGE',
      tide: q.tide,
      counts: q.counts,
      pUp: q.p.up,
      pDn: q.p.dn,
      pTie: q.p.tie,
      evUp: q.ev.UP,
      evDn: q.ev.DOWN,
      evTie: q.ev.TIE,
      rec: q.rec,
      kind,
      amt,
      tier,
      card: card.r,
      suit: card.s,
      win,
      pWin: kind === 'UP' ? q.p.up : kind === 'DOWN' ? q.p.dn : q.p.tie,
      net,
      bank: this.bank,
      follows: followsRec(q.rec, kind, tier),
    }
    this.hands.push(rec)
    this.tide = card
    if (this.bank >= TARGET && this.reachedHand === null) this.reachedHand = q.hand
    return rec
  }
}

/** 參考局（全部照最佳注、H8 選 A）：QA 直跳藍廳或缺少主賭廳紀錄時的後備 */
export function referenceMain(deck: Card[]): MainTable {
  const m = new MainTable(deck)
  while (!m.done) {
    m.redrawDead()
    const q = m.quote()
    const b = m.routine(q)
    m.play(b.kind, b.amt)
  }
  return m
}

// ---------------------------------------------------------------- Poisson-binomial
export function pbDist(ps: number[]): number[] {
  let d = [1]
  for (const p of ps) {
    const nx = new Array<number>(d.length + 1).fill(0)
    d.forEach((v, k) => {
      nx[k] += v * (1 - p)
      nx[k + 1] += v * p
    })
    d = nx
  }
  return d
}
export const pbTail = (ps: number[], w: number) => pbDist(ps).slice(w).reduce((a, b) => a + b, 0)

// ---------------------------------------------------------------- 藍廳（努兒）
export function suspInc(w: number, n: number): number {
  if (100 * w >= 55 * n) return -4
  if (100 * w >= 40 * n) return 0
  if (100 * w >= 30 * n) return 6
  if (100 * w >= 20 * n) return 12
  return 25
}
export const suspFlag = (s: number): 0 | 1 | 2 | 3 => (s < 25 ? 0 : s < 50 ? 1 : s < 80 ? 2 : 3)

/** 羅許門口選「在手牌紀錄加註」時，藍廳手牌紀錄最上面那一行（紀錄單、匯出的逐手紀錄也帶著） */
export const ROCHE_NOTE = '22:45 羅許，藍廳門口'

/**
 * 藍廳第 i 回合（1 起算）打完後要播的台詞，照實作單第 10 節的表由上到下。
 * 「只播一次」一律從回合紀錄判斷這一回合是不是第一次符合，不靠記憶體裡的集合：重整後接續、重跑都不會重播。
 * 第 8 回合的轉籌碼漫畫（067、070 到 071）與第一次留著（069B、069C）由呼叫端另外接。
 */
export function blueLinesAfter(rounds: BlueRound[], i: number): string[] {
  const rs = rounds.slice(0, i)
  const rd = rs[i - 1]
  if (!rd) return []
  const first = (ok: (x: BlueRound, k: number) => boolean) => ok(rd, i - 1) && rs.findIndex(ok) === i - 1
  // 兩邊張數一樣時 intent 照舊記成 LOSE（評分與模型用），可是那不是「勝率低的那一邊」，台詞不算它
  const even = (x: BlueRound) => !!x.counts && x.counts.slice(x.tide).reduce((a, b) => a + b, 0) === x.counts.slice(0, x.tide - 1).reduce((a, b) => a + b, 0)
  const weakWin = (x: BlueRound) => x.win && x.intent === 'LOSE' && !even(x)
  // 「我一直喊勝率低的那一邊，卻一直贏」：贏滿三次，而且到這一手為止三手裡至少有兩手真的喊低的那一邊
  const keepsWinning = (x: BlueRound, k: number) => {
    const upTo = rs.slice(0, k + 1)
    return weakWin(x) && upTo.filter(weakWin).length >= 3 && 3 * upTo.filter((r) => r.intent === 'LOSE' && !even(r)).length >= 2 * upTo.length
  }
  const out: string[] = []
  if (i === 1) out.push(rd.win ? 'CH3_060' : 'CH3_060B')
  if (first(weakWin)) out.push('CH3_060W')
  if (first((x) => x.round >= 2 && !x.win && x.intent === 'LOSE')) out.push('CH3_061', 'CH3_061B')
  if (first((x) => !x.timeout && x.pCall < 0.2)) out.push('CH3_062')
  if (first((x) => suspFlag(x.susp) >= 2)) out.push('CH3_062S')
  if (first((x) => suspFlag(x.susp) >= 3)) out.push('CH3_062T')
  if (first((x, k) => x.round >= 5 && weakWin(x) && !!rs[k - 1]?.win)) out.push('CH3_065', 'CH3_065B', 'CH3_065C')
  if (first(keepsWinning)) out.push('CH3_068', 'CH3_069')
  return out
}
/** 藍廳第 i 回合打完、第 8 回合的漫畫之後才播的（072、073） */
export function blueLinesLate(rounds: BlueRound[], i: number): string[] {
  const rs = rounds.slice(0, i)
  const rd = rs[i - 1]
  if (!rd) return []
  const out: string[] = []
  if (i === 9 && rd.win && suspFlag(rd.susp) >= 2) out.push('CH3_072')
  const lost9 = (x: BlueRound) => x.round >= 9 && !x.win
  if (lost9(rd) && rs.findIndex(lost9) === i - 1) out.push('CH3_073')
  return out
}
/** 藍廳收局：淨輸贏贏、輸、打平各一句 */
export const blueCloseLine = (net: number) => (net > 0 ? 'CH3_074' : net < 0 ? 'CH3_074B' : 'CH3_074E')
export const SUSP_FACE = ['愉快', '好奇', '瞇眼', '看穿'] as const

const inSide = (call: Call, t: number, x: number) => (call === 'UP' ? x > t : x < t)

export interface BlueSides {
  tide: number
  tideCard: Card
  counts: number[]
  n: number
  up: { w: number; p: number; inc: number }
  dn: { w: number; p: number; inc: number }
  /** 勝率較低（或相等）的一邊＝〔想輸〕；相等時退 */
  weak: Call
}
export interface BlueRound {
  round: number
  clock: string
  stake: number
  tide: number
  counts: number[]
  n: number
  call: Call
  w: number
  pCall: number
  intent: 'LOSE' | 'WIN'
  timeout: boolean
  T1: number
  T2: number
  dealPos: 1 | 2
  card: number
  suit: string
  win: boolean
  net: number
  cum: number
  inc: number
  susp: number
  q: number
  cumLr: number
  /** 到本回合為止：公平發牌下「至少贏這麼多次」的機率 */
  tail: number
  wins: number
  expWins: number
}

export class BlueTable {
  deck: Card[]
  counts = [4, 4, 4, 4, 4, 4, 4, 4, 4]
  tide: Card
  belief: number[]
  revealed: Card[] = []
  rounds: BlueRound[] = []
  round = 0
  cum = 0
  susp = 0
  lr = 1
  constructor(deck: Card[]) {
    this.deck = deck.map((c) => ({ ...c }))
    this.tide = this.draw(0)
    this.belief = this.free(this.counts)
  }
  private draw(pos: 0 | 1): Card {
    const c = this.deck.splice(pos, 1)[0]
    this.counts[c.r - 1] -= 1
    this.revealed.push(c)
    return c
  }
  private free(counts: number[]) {
    const n = counts.reduce((a, b) => a + b, 0)
    return counts.map((c) => c / n)
  }
  get done() {
    return this.round >= 12
  }
  redrawDead(): { dead: Card; next: Card }[] {
    const out: { dead: Card; next: Card }[] = []
    while (this.tide.r === 1 || this.tide.r === 9) {
      const dead = this.tide
      this.tide = this.draw(0)
      this.belief = this.free(this.counts)
      out.push({ dead, next: this.tide })
    }
    return out
  }
  sides(): BlueSides {
    const t = this.tide.r
    const p = probs(t, this.counts)
    return {
      tide: t,
      tideCard: this.tide,
      counts: [...this.counts],
      n: p.n,
      up: { w: p.nUp, p: p.up, inc: suspInc(p.nUp, p.n) },
      dn: { w: p.nDn, p: p.dn, inc: suspInc(p.nDn, p.n) },
      weak: p.nUp < p.nDn ? 'UP' : 'DOWN',
    }
  }
  play(call: Call, timeout = false): BlueRound {
    const sd = this.sides()
    const t = sd.tide
    const before = sd.counts
    const n = sd.n
    const w = call === 'UP' ? sd.up.w : sd.dn.w
    const other = call === 'UP' ? sd.dn.w : sd.up.w
    const pCall = w / n
    // F7：q＝Σ b(x)[1{x∈W} + 1{x∉W}·w/(N−1)]
    let q = 0
    this.belief.forEach((b, i) => {
      if (!b) return
      q += inSide(call, t, i + 1) ? b : (b * w) / (n - 1)
    })
    const T1 = this.deck[0]
    const T2 = this.deck[1]
    const pos: 1 | 2 = inSide(call, t, T1.r) ? 1 : inSide(call, t, T2.r) ? 2 : 1
    const card = this.draw(pos === 1 ? 0 : 1)
    const d = card.r
    const win = inSide(call, t, d)
    this.round += 1
    const stake = BLUE_STAKES[this.round - 1]
    this.cum += win ? stake : -stake
    const inc = suspInc(w, n)
    this.susp = Math.max(0, Math.min(100, this.susp + inc))
    this.lr *= win ? q / pCall : (1 - q) / (1 - pCall)
    // 看到 d 之後更新信念
    const c2 = this.counts
    const n2 = n - 1
    if (win) {
      const wa = this.belief[d - 1] ?? 0
      const notw = this.belief.map((b, i) => (inSide(call, t, i + 1) ? 0 : b))
      const sNot = notw.reduce((a, b) => a + b, 0)
      const wb = (sNot * before[d - 1]) / (n - 1)
      const mix = c2.map((c, i) => wa * (c / n2) + (sNot > 0 ? (wb * notw[i]) / sNot : 0))
      const s = mix.reduce((a, b) => a + b, 0)
      this.belief = mix.map((v) => v / s)
    } else {
      const nb = c2.map((c, i) => (inSide(call, t, i + 1) ? 0 : c))
      const s = nb.reduce((a, b) => a + b, 0)
      this.belief = s > 0 ? nb.map((v) => v / s) : this.free(c2)
    }
    const prev = this.rounds
    const ps = [...prev.map((r) => r.pCall), pCall]
    const wins = prev.filter((r) => r.win).length + (win ? 1 : 0)
    const r: BlueRound = {
      round: this.round,
      clock: BLUE_CLOCK[this.round - 1],
      stake,
      tide: t,
      counts: before,
      n,
      call,
      w,
      pCall,
      intent: w <= other ? 'LOSE' : 'WIN',
      timeout,
      T1: T1.r,
      T2: T2.r,
      dealPos: pos,
      card: d,
      suit: card.s,
      win,
      net: win ? stake : -stake,
      cum: this.cum,
      inc,
      susp: this.susp,
      q,
      cumLr: this.lr,
      tail: pbTail(ps, wins),
      wins,
      expWins: ps.reduce((a, b) => a + b, 0),
    }
    this.rounds.push(r)
    this.tide = card
    return r
  }
}

/** 參考局（一律喊弱邊）：QA 直跳稽核時的後備 */
export function referenceBlue(deck: Card[]): BlueTable {
  const b = new BlueTable(deck)
  while (!b.done) {
    b.redrawDead()
    b.play(b.sides().weak)
  }
  return b
}

// ---------------------------------------------------------------- 評價（V2 SP3 §4）
export type Grade = 'A' | 'B' | 'C'
const G = (n: number): Grade => (n >= 2 ? 'A' : n === 1 ? 'B' : 'C')
const gv = (g: Grade) => (g === 'A' ? 2 : g === 'B' ? 1 : 0)

export interface Ch3Inputs {
  mainHands: MainHand[]
  reached: boolean
  h8: 'A' | 'B' | 'C' | null
  tap: number | null
  h20: 'A' | 'B' | 'C' | 'SKIP' | null
  blueRounds: BlueRound[]
  susp: number
  /** 敲杯那張：聽對，或聽錯後自己把牌格更正回來 */
  ledgerClean: boolean
  /** 玩家自己下令的手裡，程式對下令方向算出的機率跟牌格對得上的比例（沒有可比的手＝null） */
  toolHit: number | null
}
export interface Ch3Result {
  action: Grade
  judgment: Grade
  analysis: Grade
  overall: Grade
  follow: { ok: number; total: number; rate: number }
  keys: { h8: boolean; tap: boolean; h20: boolean }
  weakCalls: number
  absurd: number
  toolOk: boolean
  mainJ: Grade
  blueJ: Grade
}
export function gradeCh3(x: Ch3Inputs): Ch3Result {
  const flagLevel = suspFlag(x.susp)
  const action = G((x.reached ? 1 : 0) + (flagLevel <= 2 ? 1 : 0))
  const play = x.mainHands.filter((h) => h.mode === 'PLAYABLE')
  const ok = play.filter((h) => h.follows).length
  const rate = play.length ? ok / play.length : 0
  const keys = { h8: x.h8 === 'A' || x.h8 === 'B', tap: x.tap === 2, h20: x.h20 === 'A' || x.h20 === 'B' }
  const keyMiss = [keys.h8, keys.tap, keys.h20].filter((k) => !k).length
  const mainJ: Grade = rate >= 0.8 && keyMiss === 0 ? 'A' : rate >= 0.6 && keyMiss <= 1 ? 'B' : 'C'
  const counted = x.blueRounds.filter((r) => !r.timeout)
  const weakCalls = counted.filter((r) => r.intent === 'LOSE').length
  const absurd = counted.filter((r) => r.pCall < 0.2).length
  const blueJ: Grade = absurd === 0 && weakCalls >= 8 ? 'A' : absurd <= 2 ? 'B' : 'C'
  // 第二輪：把哪幾手留著不計分（那是玩家留給第五章的問題，不是考題）。分析品質看兩件自己動手的事：牌格記得對不對、程式跟不跟得上牌。
  const judgment: Grade = gv(mainJ) < gv(blueJ) ? mainJ : blueJ
  const toolOk = x.toolHit !== null && x.toolHit >= 0.8
  const analysis = G((x.ledgerClean ? 1 : 0) + (toolOk ? 1 : 0))
  const s = gv(action) + gv(judgment) + gv(analysis)
  const overall: Grade = s >= 5 ? 'A' : s >= 3 ? 'B' : 'C'
  return { action, judgment, analysis, overall, follow: { ok, total: play.length, rate }, keys, weakCalls, absurd, toolOk, mainJ, blueJ }
}
