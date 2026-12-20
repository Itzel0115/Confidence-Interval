// CH3 逐手紀錄（第三章下注 → 第五章調查的資料契約）。
// 只記「當時在攝影機前看得到的東西」與玩家自己的決定：潮、當時還沒出現的各點張數、押哪邊、是不是逾時自動喊的、
// 注碼、翻出來的牌、輸贏、玩家有沒有把這手留著。牌盒次序、努兒看過的牌頂兩張、發第幾張這類荷官內部狀態一律不進這份紀錄。
// 每打完一手就寫進 localStorage（ci_ch3_replay），中途重新整理也還在；第五章從這裡讀。
import { BlueTable, MainTable } from './core'
import type { BlueRound, Card, Kind, MainHand } from './core'

export interface HandLog {
  /** 第幾手（1 起算；主賭廳 1 到 24、藍廳 1 到 12） */
  n: number
  clock: string
  tide: number
  /** 翻這張牌之前，還沒出現的 1 到 9 各有幾張（長度 9） */
  rem: number[]
  call: Kind
  /** 不是艾達下的令：主賭廳的常規手、藍廳逾時奧斯卡自己喊的 */
  auto: boolean
  stake: number
  card: number
  suit: string
  /** W 贏、L 輸、T 遇平潮（漲退注輸一半） */
  result: 'W' | 'L' | 'T'
  net: number
  /** 玩家按了「把這手留著」 */
  kept: boolean
  /** 主賭廳：下令當下，玩家自己的程式對這個方向算出的機率（沒算或程式壞了＝null） */
  pTool?: number | null
}

export interface Ch3Replay {
  v: 2
  /** player＝玩家自己打的；demo＝開發用示範牌局（不是玩家的紀錄，畫面上必須標明） */
  source: 'player' | 'demo'
  /** demo 時：是哪一組示範喊注 */
  demoSeq?: string
  main: HandLog[]
  blue: HandLog[]
  /** 藍廳十二手是否打完 */
  blueDone: boolean
  /** 藍廳手牌紀錄最上面玩家自己加的註記（羅許門口選加註才有；舊紀錄沒有這一欄，第五章不讀也不會壞） */
  blueNote?: string
  savedAt: string
}

export const CH3_REPLAY_KEY = 'ci_ch3_replay'

/** 這個方向當時有幾張會贏、總共剩幾張（公平發牌的勝率＝win / left） */
export function fairCount(h: Pick<HandLog, 'tide' | 'rem' | 'call'>): { win: number; left: number } {
  let win = 0
  let left = 0
  h.rem.forEach((c, i) => {
    const r = i + 1
    left += c
    if (h.call === 'UP' ? r > h.tide : h.call === 'DOWN' ? r < h.tide : r === h.tide) win += c
  })
  return { win, left }
}
export const fairP = (h: Pick<HandLog, 'tide' | 'rem' | 'call'>) => {
  const { win, left } = fairCount(h)
  return left > 0 ? win / left : 0
}

export function logOfBlue(r: BlueRound, kept = false): HandLog {
  return { n: r.round, clock: r.clock, tide: r.tide, rem: [...r.counts], call: r.call, auto: r.timeout, stake: r.stake, card: r.card, suit: r.suit, result: r.win ? 'W' : 'L', net: r.net, kept }
}
export function logOfMain(h: MainHand, pTool: number | null = null, kept = false): HandLog {
  return {
    n: h.hand,
    clock: h.clock,
    tide: h.tide,
    rem: [...h.counts],
    call: h.kind,
    auto: h.mode === 'MONTAGE',
    stake: h.amt,
    card: h.card,
    suit: h.suit,
    result: h.card === h.tide && h.kind !== 'TIE' ? 'T' : h.win ? 'W' : 'L',
    net: h.net,
    kept,
    pTool,
  }
}

const isHand = (x: unknown): x is HandLog => {
  const h = x as HandLog
  return !!h && typeof h.n === 'number' && typeof h.tide === 'number' && Array.isArray(h.rem) && h.rem.length === 9 && (h.call === 'UP' || h.call === 'DOWN' || h.call === 'TIE') && typeof h.card === 'number'
}

/** 讀玩家的逐手紀錄；沒有、格式不對或是舊版存檔（只有摘要旗標）時回 null，呼叫端必須明說「這不是妳那晚的牌」。 */
export function loadCh3Replay(): Ch3Replay | null {
  try {
    const raw = localStorage.getItem(CH3_REPLAY_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Ch3Replay
    if (!v || v.v !== 2 || !Array.isArray(v.blue) || !Array.isArray(v.main)) return null
    if (!v.blue.every(isHand) || !v.main.every(isHand)) return null
    return { ...v, source: v.source === 'demo' ? 'demo' : 'player', blueDone: !!v.blueDone, blueNote: typeof v.blueNote === 'string' ? v.blueNote : undefined }
  } catch {
    return null
  }
}
export function saveCh3Replay(r: Omit<Ch3Replay, 'v' | 'savedAt'>) {
  try {
    localStorage.setItem(CH3_REPLAY_KEY, JSON.stringify({ ...r, v: 2, savedAt: new Date().toISOString() }))
  } catch {
    /* 私密模式：略過 */
  }
}
export function clearCh3Replay() {
  try {
    localStorage.removeItem(CH3_REPLAY_KEY)
  } catch {
    /* 私密模式：略過 */
  }
}

/** 三組驗收用喊注（＋漲、－退）；固定藍廳牌盒下的實贏手數與公平期望見 QA 報告。 */
export const DEMO_SEQS = ['--++++-++-+-', '+++-+-+--+++', '+--+--++-++-'] as const

/** 開發用：照指定喊注把固定牌盒重打一遍，產生一份示範紀錄（source: 'demo'）。seq 長度必須是 12。 */
export function demoReplay(seq: string, decks: { main: Card[]; blue: Card[] }, keep: number[] = []): Ch3Replay {
  const m = new MainTable(decks.main)
  while (!m.done) {
    m.redrawDead()
    const q = m.quote()
    const b = m.routine(q)
    m.play(b.kind, b.amt)
  }
  const b = new BlueTable(decks.blue)
  for (const ch of seq.slice(0, 12)) {
    b.redrawDead()
    b.play(ch === '+' ? 'UP' : 'DOWN')
  }
  return {
    v: 2,
    source: 'demo',
    demoSeq: seq,
    main: m.hands.map((h) => logOfMain({ ...h, mode: 'MONTAGE' })),
    blue: b.rounds.map((r) => logOfBlue(r, keep.includes(r.round))),
    blueDone: b.rounds.length === 12,
    savedAt: new Date().toISOString(),
  }
}

/** 公平發牌下逐手的勝率、累積期望與實際累積勝場（第五章的第一版統計：不宣稱整局的精確尾機率）。 */
export function fairSummary(hands: HandLog[]) {
  const p = hands.map(fairP)
  const won = hands.map((h) => (h.result === 'W' ? 1 : 0))
  const exp = p.reduce((a, b) => a + b, 0)
  const wins = won.reduce<number>((a, b) => a + b, 0)
  const sd = Math.sqrt(p.reduce((a, b) => a + b * (1 - b), 0))
  return { p, won, exp, wins, diff: wins - exp, sd, z: sd > 0 ? (wins - exp) / sd : 0 }
}
