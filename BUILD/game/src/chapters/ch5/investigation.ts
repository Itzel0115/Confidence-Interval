/* CH5 藍廳調查的純邏輯（不碰 React）：
   一、藍廳那十二手：只用玩家那晚的逐手紀錄（chapters/ch3/replay.ts），算「這條喊注路徑」在規規矩矩發牌下的累積參考值，對實際勝場。
       每手的公平勝率都是看過前面的牌、選好邊之後才知道的，所以「平常起伏」只是粗估尺度，不宣稱整局的精確尾機率。
       0.5 與 2 只是芬克追問的節奏，不是證明門檻：這十二手最多只能讓她寫「值得調錄影」，不能寫「荷官偏袒」，也不能寫「牌沒有問題」。
       存檔裡沒有那晚的逐手紀錄（demo-fallback）時，訓練牌局只當練習：不對那晚的牌或荷官下任何結論，藍廳那張卡不上桌。
   二、羅許為什麼邀他：另一個問題。每張卡在動機天平上的分量（p_h1、p_h2）與事前三成，都是芬克審查紀錄上的假設，不是從資料算出來的；
       所以畫面與 R5 都附一組「分量看輕一半／看重一倍」的對照。
   三、四點的會只放得下兩張卡；兩張同一個來源時芬克翻掉比較重的那張。兩張來源不同，也只是「當作可以相乘」的假設，單張的數字照樣要看。 */
import { fairCount, fairSummary } from '../ch3/replay'
import type { Ch3Replay, HandLog } from '../ch3/replay'
import type { Sp5Truth } from './data'

export type ReplayOrigin = 'player' | 'demo-qa' | 'demo-fallback'
export interface Ch5Replay {
  data: Ch3Replay
  origin: ReplayOrigin
}

/** 芬克追問的節奏（不是證明門檻）：strong＝差距超過粗估起伏的兩倍；weak＝多贏但在起伏範圍內；none＝貼近參考值；reverse＝贏得比參考值少 */
export type Strength = 'strong' | 'weak' | 'none' | 'reverse'
export type Claim = 'rigged' | 'unsure' | 'fair'

export interface BlueFacts {
  n: number
  wins: number
  exp: number
  /** 粗估的平常起伏（手） */
  sd: number
  diff: number
  z: number
  strength: Strength
  kept: number[]
  p: number[]
  won: number[]
}

export function strengthOf(z: number): Strength {
  if (z >= 2) return 'strong'
  if (z >= 0.5) return 'weak'
  if (z > -0.5) return 'none'
  return 'reverse'
}

export function blueFacts(hands: HandLog[]): BlueFacts {
  const s = fairSummary(hands)
  return { n: hands.length, wins: s.wins, exp: s.exp, sd: s.sd, diff: s.diff, z: s.z, strength: strengthOf(s.z), kept: hands.filter((h) => h.kept).map((h) => h.n), p: s.p, won: s.won }
}

/** 芬克寫進筆錄的那一句（四種強弱各一句）。沒有一句說「偏袒」，也沒有一句說「公平」。 */
export const RECORD_ZH: Record<Strength, string> = {
  strong: '值得調錄影',
  weak: '先不下結論',
  none: '這份紀錄看不出異常',
  reverse: '少贏，看不出有人幫他',
}
/** 存檔裡沒有那晚的逐手紀錄時，筆錄上藍廳那一欄 */
export const RECORD_NO_LOG = '沒有紀錄，不下結論'

/* 玩家對芬克的三種說法（Claim）不評對錯、不進評價（grade.ts）：strength 只挑芬克回哪一句（CH5_X08_強弱_說法）與筆錄寫哪一行。 */

/* ----------------------------------------------------------------- 證據卡與兩個證據位 */
export type EvSource = 'ROCHE' | 'SABINE'
export interface EvCard {
  id: string
  zh: string
  src: EvSource
  srcZh: string
  p_h1: number
  p_h2: number
  lr: number
  /** 卡片上的一行說明 */
  note: string
  /** 這張卡的 p_h1、p_h2 是誰給的判斷值（都是審查假設，不是從資料算出來的） */
  by: string
  /** 今晚不上桌（存檔裡沒有那晚的逐手紀錄時的藍廳卡）：看得到、選不了 */
  off?: boolean
}

const BLUE_CARD: Record<Strength, { zh: string; p_h1: number; p_h2: number; note: string }> = {
  strong: { zh: '藍廳：值得調錄影', p_h1: 0.15, p_h2: 0.9, note: '分量是假設錄影會證實才給的；十二手本身到不了動機' },
  weak: { zh: '藍廳：先不下結論', p_h1: 0.5, p_h2: 0.6, note: '多贏的那幾手手氣也做得到，這張只算一點點' },
  none: { zh: '藍廳：紀錄看不出異常', p_h1: 0.5, p_h2: 0.5, note: '照這組假設，這張卡放上去，數字不會動' },
  reverse: { zh: '藍廳：少贏，看不出有人幫他', p_h1: 0.5, p_h2: 0.5, note: '照這組假設，這張卡放上去，數字不會動' },
}
const BLUE_OFF = { zh: '藍廳：沒有那晚的紀錄', p_h1: 0.5, p_h2: 0.5, note: '訓練牌局不算數，這張今晚不上桌' }
const BY_BLUE = '芬克今晚的假設'
const BY_FILE = '芬克紀錄的假設'
const SRC_ZH: Record<EvSource, string> = { ROCHE: '羅許那邊的安排', SABINE: '海爾自己改的名單' }
/** 卡面上的字（第二輪定稿；sp5_truth 的 zh 是審查紀錄的舊稱，不改真值檔） */
const ZH_OF: Record<string, string> = { 'EV-2': '樓下那台車只守不追', 'EV-3': '示範名單 23:40 改過', 'EV-4': '沒贏到兩萬也被請上晚宴' }
const SRC_OF: Record<string, EvSource> = { 'EV-1': 'ROCHE', 'EV-2': 'ROCHE', 'EV-3': 'SABINE', 'EV-4': 'ROCHE' }
const NOTE_OF: Record<string, string> = {
  'EV-2': '樓下那台車只守不追，跟昨晚羅許的保全同一種走法',
  'EV-3': '月台出事後 95 分鐘，示範名單改過',
  'EV-4': '主賭廳沒贏到兩萬，邀請卡照樣送來',
}

/** 今晚盤子裡的證據卡：藍廳那張的分量跟著玩家自己的牌局走（芬克今晚給的假設）；其餘沿用審查紀錄上的判斷值。
    blueOff＝存檔裡沒有那晚的逐手紀錄：藍廳那張留在盤子裡但不能上桌。 */
export function evidenceCards(t: Sp5Truth, strength: Strength, withEv4: boolean, blueOff = false): EvCard[] {
  return t.fink.cards.slice(0, withEv4 ? 4 : 3).map((c) => {
    const src = SRC_OF[c.id] ?? 'ROCHE'
    if (c.id === 'EV-1') {
      const b = blueOff ? BLUE_OFF : BLUE_CARD[strength]
      return { id: c.id, zh: b.zh, src, srcZh: SRC_ZH[src], p_h1: b.p_h1, p_h2: b.p_h2, lr: b.p_h2 / b.p_h1, note: b.note, by: BY_BLUE, ...(blueOff ? { off: true } : {}) }
    }
    return { id: c.id, zh: ZH_OF[c.id] ?? c.zh, src, srcZh: SRC_ZH[src], p_h1: c.p_h1, p_h2: c.p_h2, lr: c.p_h2 / c.p_h1, note: NOTE_OF[c.id] ?? '', by: BY_FILE }
  })
}

export const PRIOR_H1 = 0.3
/** 假說一（他已被吸收）的事後機率；lrs＝各張卡偏向假說二的倍數 */
export function postH1(lrs: number[], prior = PRIOR_H1): number {
  const o = prior / (1 - prior) / lrs.reduce((a, b) => a * b, 1)
  return o / (1 + o)
}

export interface TableOutcome {
  slots: [EvCard, EvCard]
  sameSource: boolean
  /** 芬克翻過去的那張（比較重的；一樣重翻第二格） */
  flipped: EvCard
  left: EvCard
  /** ev_fink 裡被翻掉那張是第幾列（1 或 2） */
  flipIdx: 1 | 2
  postTwo: number
  postOne: number
}
export function tableOutcome(a: EvCard, b: EvCard): TableOutcome {
  const flipIdx: 1 | 2 = a.lr > b.lr ? 1 : 2
  const flipped = flipIdx === 1 ? a : b
  const left = flipIdx === 1 ? b : a
  return { slots: [a, b], sameSource: a.src === b.src, flipped, left, flipIdx, postTwo: postH1([a.lr, b.lr]), postOne: postH1([left.lr]) }
}
/** 芬克最後記在筆錄上的那個數：兩張來源不同就用兩張都算的（當作可以相乘的假設），同一個來源（含玩家堅持照乘被賴納擋下）就用只剩一張的 */
export const acceptedPost = (o: TableOutcome) => (o.sameSource ? o.postOne : o.postTwo)
/** 判斷值是審查假設：把採計的每張卡的分量（對數倍數）看輕一半、照紀錄、看重一倍，事後機率各是多少 */
export interface TableSens {
  half: number
  base: number
  double: number
}
export function tableSens(o: TableOutcome): TableSens {
  const lrs = o.sameSource ? [o.left.lr] : [o.slots[0].lr, o.slots[1].lr]
  const at = (k: number) => postH1(lrs.map((x) => Math.pow(x, k)))
  return { half: at(0.5), base: at(1), double: at(2) }
}
export type Verdict = 'LOW' | 'MID' | 'HIGH'
export const verdictOf = (postOne: number): Verdict => (postOne < 0.1 ? 'LOW' : postOne < 0.2 ? 'MID' : 'HIGH')

/* ----------------------------------------------------------------- R 資料框的欄位（玩家看得到的只有這些） */
export interface HandRow {
  hand: number
  tide: number
  call: string
  n_win: number
  n_left: number
  won: number
  stake: number
  kept: boolean
  auto: boolean
}
export const CALL_R: Record<HandLog['call'], string> = { UP: 'up', DOWN: 'down', TIE: 'tie' }
export function handRows(hands: HandLog[]): HandRow[] {
  return hands.map((h) => {
    const c = fairCount(h)
    return { hand: h.n, tide: h.tide, call: CALL_R[h.call], n_win: c.win, n_left: c.left, won: h.result === 'W' ? 1 : 0, stake: h.stake, kept: h.kept, auto: h.auto }
  })
}
