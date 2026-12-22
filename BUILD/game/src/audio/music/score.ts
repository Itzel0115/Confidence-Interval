// 《信賴區間》配樂譜。全部原創，以 D 為中心：前面都是 D 小調，到晨光與片尾才轉 D 大調。
// 主題動機四個音：A–D–F–E（小調）；尾聲變成 A–D–F♯–E（大調）。
// 音高用 MIDI 編號（60 = 中央 C），時間用拍。
import type { Voice } from './voices'

export type Layer = 'pad' | 'keys' | 'bass' | 'melody' | 'kit' | 'pulse'
export const LAYERS: Layer[] = ['pad', 'keys', 'bass', 'melody', 'kit', 'pulse']
export type Cue = 'title' | 'duty' | 'casino' | 'briefing' | 'dawn' | 'credits'

/** 一個音：b 起拍、n 音高、g 力度、d 拍長（只有 pad 用得到） */
export interface Note {
  b: number
  v: Voice | 'pad'
  n: number
  g: number
  l: Layer
  d?: number
}

export interface Piece {
  bpm: number
  beats: number
  bars: number
  loop: boolean
  /** 整體響度校正（量測後定的，讓各曲一致） */
  trim: number
  /** 每一級張力下各層的音量；往上加層，曲子不重來 */
  levels: Partial<Record<Layer, number>>[]
  /** 每小節的和弦（分析與檢查用） */
  chords: string[]
  bar: (i: number, cycle: number) => Note[]
}

/** 旋律音正下方半音或小九度的和聲音拿掉：同一小節裡不讓它們相撞 */
const clear = (ns: Note[]) => {
  const top = ns.filter((n) => n.l === 'melody').map((n) => n.n)
  return ns.filter((n) => (n.l !== 'pad' && n.l !== 'keys') || !top.some((m) => m - n.n === 1 || m - n.n === 13))
}

// 和聲：[電鋼琴／弦樂的配置, 低音]
const V: Record<string, [number[], number]> = {
  Dm9: [[53, 57, 60, 64], 38],
  Dm11: [[53, 60, 64, 67], 38],
  Dm69: [[53, 59, 64, 69], 38],
  Dmadd9: [[53, 57, 62, 64], 38],
  Gm9: [[53, 58, 62, 69], 43],
  GmD: [[55, 58, 62, 69], 38],
  Bbmaj7: [[53, 57, 62, 65], 46],
  Bbmaj9: [[50, 57, 60, 65], 34],
  Fmaj7: [[57, 60, 64, 67], 41],
  Em7b5: [[55, 58, 62, 64], 40],
  A7sus: [[55, 57, 62, 64], 45],
  A7b9: [[55, 58, 61, 64], 33],
  A7b13: [[55, 61, 65, 70], 33],
  G13: [[53, 59, 64, 69], 43],
  C13: [[52, 58, 64, 69], 36],
  Am7: [[55, 60, 64, 71], 33],
  Ebmaj7: [[55, 58, 62, 65], 39],
  // 晨光與片尾（D 大調）
  Dmaj9: [[54, 57, 61, 64], 38],
  'A/C#': [[52, 57, 61, 64], 37],
  Bm9: [[50, 57, 61, 66], 35],
  Gmaj9: [[54, 57, 59, 62], 43],
  'D/F#': [[54, 57, 62, 64], 42],
  Em9: [[55, 59, 62, 66], 40],
  'G/A': [[55, 59, 62, 66], 33],
  A7: [[55, 57, 61, 64], 33],
  C69: [[55, 57, 62, 64], 36],
  'Gm6/D': [[55, 58, 62, 64], 38],
}
export const voicing = (c: string) => V[c]

type Tune = [bar: number, beat: number, midi: number, vel?: number][]
const tune = (t: Tune, i: number, v: Voice, g: number, up = 0): Note[] =>
  t.filter((x) => x[0] === i).map((x) => ({ b: x[1], v, n: x[2] + up, g: g * (x[3] ?? 1), l: 'melody' }))

const pad = (c: string, beats: number, g = 1, b = 0): Note[] => V[c][0].map((n) => ({ b, v: 'pad', n, g, l: 'pad', d: beats }))
/** 電鋼琴和弦：由下往上微微琶開 */
const keys = (c: string, b: number, g: number, v: Voice = 'ep'): Note[] => V[c][0].map((n, k) => ({ b: b + k * 0.03, v, n, g: g * (1 - k * 0.07), l: 'keys' }))
const bass = (n: number, b: number, g: number): Note => ({ b, v: 'bass', n, g, l: 'bass' })
const kit = (v: Voice, b: number, g: number): Note => ({ b, v, n: 60, g, l: 'kit' })

// ------------------------------------------------------------------ 主題（首頁、序幕、標題卡、結算卡）
const THEME: Tune = [
  [0, 0, 69], [0, 1, 74], [0, 2, 77, 1.1], [0, 3.5, 76, 0.8],
  [1, 0, 74], [1, 3, 72, 0.75],
  [2, 0, 70], [2, 1.5, 69, 0.8], [2, 2, 67],
  [3, 0, 69, 0.9], [3, 2, 73], [3, 3, 76, 0.9],
  [4, 0, 77, 1.1], [4, 1.5, 76, 0.8], [4, 2, 74],
  [5, 0, 65, 0.8], [5, 1, 69, 0.9], [5, 2, 74],
  [6, 0, 67, 0.8], [6, 1, 70, 0.9], [6, 2, 69], [6, 3, 73, 0.9],
  [7, 0, 74, 0.95],
]
const THEME_CH = ['Dm9', 'Bbmaj9', 'Gm9', 'A7b9', 'Dm9', 'Bbmaj9', 'Em7b5|A7b9', 'Dmadd9']
const TITLE_B = ['Gm9', 'Dm9', 'Bbmaj9', 'Fmaj7', 'Gm9', 'Dm69', 'A7sus', 'A7b9']
const TITLE_CH = [...THEME_CH, ...TITLE_B, ...THEME_CH]

const title: Piece = {
  bpm: 58, beats: 4, bars: 24, loop: true, trim: 1.78,
  levels: [{ pad: 0.8, keys: 0.6, bass: 0.65, melody: 1 }],
  chords: TITLE_CH,
  bar: (i) => {
    const cs = TITLE_CH[i].split('|')
    const len = 4 / cs.length
    const o: Note[] = []
    cs.forEach((c, k) => {
      o.push(...pad(c, len, 1, k * len), bass(V[c][1], k * len, 0.9))
      if (i >= 8) o.push(...keys(c, k * len + (i % 2 ? 0.5 : 0), 0.5))
    })
    if (i < 8) o.push(...tune(THEME, i, 'piano', 0.75))
    // 中段只留動機的影子
    if (i >= 8 && i < 16) o.push(...tune([[9, 1, 69], [9, 2, 74], [11, 1, 72, 0.8], [13, 2, 71, 0.8], [15, 2, 73, 0.8]], i, 'piano', 0.5))
    // 再現：鐵琴接手，鋼琴只在句尾回應
    if (i >= 16) o.push(...tune(THEME, i - 16, 'vibes', 0.5), ...(i === 23 ? tune([[23, 2, 69, 0.7], [23, 3, 64, 0.6]], i, 'piano', 0.6) : []))
    return clear(o)
  },
}

// ------------------------------------------------------------------ 值班（0：2304 室；1：外勤通話；2：追逐與倒數）
const DUTY_CH = [
  'Dm9', 'Dm9', 'Gm9', 'Gm9', 'Dm9', 'Bbmaj7', 'Em7b5', 'A7b13',
  'Dm11', 'Dm11', 'Bbmaj7', 'Bbmaj7', 'Gm9', 'Gm9', 'A7sus', 'A7b9',
  'Dm9', 'Dm69', 'Gm9', 'Gm9', 'Bbmaj9', 'Bbmaj9', 'Em7b5', 'A7b13',
  'Dm11', 'Dm11', 'Fmaj7', 'Fmaj7', 'Gm9', 'Gm9', 'A7sus', 'A7b9',
]
const DUTY_MEL: Tune = [
  [4, 1, 69, 0.8], [4, 2, 74, 0.9], [5, 0, 77], [5, 1.5, 76, 0.75], [5, 2, 74, 0.85],
  [9, 2.5, 72, 0.7], [10, 0, 74, 0.9], [10, 2, 69, 0.8],
  [14, 1, 76, 0.8], [14, 2, 74, 0.8], [15, 1, 73, 0.9],
  [20, 1, 69, 0.8], [20, 2, 74, 0.9], [21, 0, 72, 0.9], [22, 0, 70, 0.8], [22, 2, 67, 0.7],
  [27, 1, 72, 0.7], [27, 2, 76, 0.8], [28, 0, 74, 0.9], [28, 2, 70, 0.75], [29, 0, 69, 0.8],
]
const duty: Piece = {
  bpm: 60, beats: 4, bars: 32, loop: true, trim: 1.8,
  levels: [
    { pad: 0.75, keys: 0.95, bass: 0.35, melody: 0.8 },
    { pad: 0.68, keys: 1, bass: 0.67, melody: 0.8, kit: 0.72 },
    { pad: 0.95, keys: 0.5, bass: 0.6, melody: 0, kit: 0.9, pulse: 1 },
  ],
  chords: DUTY_CH,
  bar: (i, cycle) => {
    const c = DUTY_CH[i]
    const root = V[c][1]
    const held = i > 0 && DUTY_CH[i - 1] === c
    const next = DUTY_CH[(i + 1) % 32]
    const o: Note[] = []
    if (!held) o.push(...pad(c, next === c ? 8 : 4))
    // 電鋼琴：換和弦時落在第一拍，同一和弦的第二小節晚一拍半，只彈上面兩個音
    if (!held) o.push(...keys(c, 0, 0.7))
    else o.push(...keys(c, 1.5, 0.42).slice(2))
    o.push(bass(root, 0, 0.9))
    if (i % 2) o.push(bass(c.startsWith('A7') ? 40 : c === 'Em7b5' ? 46 : root < 40 ? root + 7 : root - 5, 2.5, 0.55))
    // 旋律每兩輪才出現一次：長時間寫程式時不會一直重複
    if (cycle % 2 === 0) o.push(...tune(DUTY_MEL, i, 'piano', 0.62))
    // 一級：鼓刷
    o.push(kit('brush', 1, 0.42), kit('brush', 3, 0.5), kit('hat', 2, 0.16))
    if (i % 4 === 3) o.push(kit('brush', 3.5, 0.28))
    // 二級：八分音符的悶弦心跳、掛鐘、細碎沙鈴；每八小節最後一小節留空，讓耳朵休息
    if (i % 8 !== 7) {
      for (let k = 0; k < 8; k++) o.push({ b: k / 2, v: 'pulse', n: root < 36 ? root + 12 : root, g: k === 0 || k === 3 || k === 6 ? 0.9 : 0.5, l: 'pulse' })
      for (let k = 0; k < 16; k++) if (k % 4) o.push({ b: k / 4, v: 'shaker', n: 60, g: k % 4 === 2 ? 0.24 : 0.12, l: 'pulse' })
      if (!held) o.push({ b: 0, v: 'pad', n: 69, g: 0.7, l: 'pulse', d: next === c ? 8 : 4 })
    } else o.push({ b: 0, v: 'pulse', n: root < 36 ? root + 12 : root, g: 0.9, l: 'pulse' })
    for (let k = 0; k < 4; k++) o.push({ b: k, v: 'tick', n: 60, g: k ? 0.16 : 0.26, l: 'pulse' })
    return clear(o)
  },
}

// ------------------------------------------------------------------ 賭廳（0：大賭廳；1：藍廳門口與藍廳）
const CAS_A = ['Dm9', 'G13', 'Dm9', 'G13', 'Gm9', 'C13', 'Fmaj7', 'Em7b5|A7b13']
const CAS_B = ['Bbmaj7', 'Bbmaj7', 'Am7', 'Am7', 'Gm9', 'Gm9', 'Em7b5', 'A7b9']
const CAS_CH = [...CAS_A, ...CAS_A, ...CAS_B, ...CAS_A, ...CAS_A, ...CAS_B]
const S = 2 / 3
const CAS_MEL_A: Tune = [
  [0, 1, 69, 0.8], [0, 1 + S, 74, 0.9], [0, 2, 77], [0, 3 + S, 76, 0.8],
  [1, 2, 74, 0.9], [1, 3, 71, 0.8], [2, 0, 69, 0.9],
  [3, 2 + S, 74, 0.7], [3, 3, 77, 0.9], [4, 0, 77, 0.9], [4, 1 + S, 74, 0.8], [4, 2, 70, 0.9],
  [5, S, 69, 0.8], [5, 2, 67, 0.8], [6, 0, 69, 0.9], [6, 1 + S, 72, 0.8], [6, 2 + S, 76, 0.9],
  [7, 0, 74, 0.9], [7, 2, 73, 0.9], [7, 3, 70, 0.8],
]
const CAS_MEL_B: Tune = [
  [0, 0, 77, 0.9], [1, 1, 74, 0.8], [1, 1 + S, 77, 0.8], [1, 2, 81, 0.9],
  [2, 0, 79, 0.9], [3, 1, 76, 0.8], [3, 2, 72, 0.8],
  [4, 0, 74, 0.9], [4, 2 + S, 77, 0.8], [5, 0, 70, 0.9],
  [6, 0, 67, 0.8], [6, 1, 70, 0.8], [6, 2, 74, 0.9], [7, 0, 73, 0.9], [7, 2 + S, 76, 0.8],
]
/** 行走低音：根音、和弦內音、和弦內音、再用半音靠到下一個根音 */
const CHORD_PC: Record<string, number[]> = {
  Dm9: [3, 7, 10], G13: [4, 7, 10], Gm9: [3, 7, 10], C13: [4, 7, 10], Fmaj7: [4, 7, 9], Em7b5: [3, 6, 10], A7b13: [4, 7, 10], A7b9: [4, 7, 10], Bbmaj7: [4, 7, 9], Am7: [3, 7, 10],
}
function walk(i: number): Note[] {
  const cs = CAS_CH[i].split('|')
  const nextRoot = low(V[CAS_CH[(i + 1) % CAS_CH.length].split('|')[0]][1])
  const vel = [0.95, 0.75, 0.85, 0.75]
  if (cs.length === 2) {
    const [a, b] = cs.map((c) => low(V[c][1]))
    return [a, a + 6, b, nextRoot + (nextRoot > b ? -1 : 1)].map((n, k) => bass(n, k, vel[k]))
  }
  const r = low(V[cs[0]][1])
  const t = CHORD_PC[cs[0]]
  const up = i % 2 === 0
  const line = up ? [r, r + t[0], r + t[1]] : [r, r + t[1], r + t[0]]
  // 靠近音：從第三拍那一側走進去；同一個和弦連兩小節時改用第五音，避免原地踏步
  const same = nextRoot === r
  const ap = same ? r + t[1] - 12 : nextRoot + (line[2] > nextRoot ? 1 : -1)
  return [...line, ap < 28 ? ap + 12 : ap].map((n, k) => bass(n, k, vel[k]))
}
const low = (n: number) => (n > 43 ? n - 12 : n)
const COMP = [[0, 1 + S], [1 + S, 3], [S, 2 + S], [0, 3 + S]]
const casino: Piece = {
  bpm: 104, beats: 4, bars: 48, loop: true, trim: 1.46,
  levels: [
    { keys: 0.9, bass: 0.55, melody: 1, kit: 0.8 },
    { pad: 0.95, keys: 0.82, bass: 0.48, melody: 0.47, kit: 0.42, pulse: 0.7 },
  ],
  chords: CAS_CH,
  bar: (i, cycle) => {
    const sec = Math.floor(i / 8)
    const k = i % 8
    const cs = CAS_CH[i].split('|')
    const o: Note[] = walk(i)
    if (cs.length === 2) o.push(...keys(cs[0], 0, 0.5), ...keys(cs[1], 2, 0.55))
    else COMP[(i * 3 + sec) % 4].forEach((b, j) => {
      // 第四拍反拍屬於下一小節的和弦（搶拍）
      const c = b > 3 ? CAS_CH[(i + 1) % 48].split('|')[0] : cs[0]
      if (sec < 4 || j === 0) o.push(...keys(c, b, j ? 0.42 : 0.52))
    })
    // AABA 主旋律；第二個 A 只有句尾，後兩段讓給低音與鼓刷
    if (cycle % 2 === 0 || sec === 2) {
      if (sec === 0 || sec === 3) o.push(...tune(CAS_MEL_A, k, 'vibes', 0.6))
      if (sec === 1 && k >= 4) o.push(...tune(CAS_MEL_A, k, 'vibes', 0.5))
      if (sec === 2) o.push(...tune(CAS_MEL_B, k, 'vibes', 0.6))
    }
    // 搖擺鈸型＋鼓刷二四拍
    ;[0, 1, 1 + S, 2, 3, 3 + S].forEach((b) => o.push(kit('ride', b, b === 1 || b === 3 ? 0.3 : b % 1 ? 0.15 : 0.22)))
    o.push(kit('brush', 0, 0.22), kit('brush', 1, 0.36), kit('brush', 2, 0.22), kit('brush', 3, 0.36), kit('hat', 1, 0.2), kit('hat', 3, 0.2))
    // 一級：弦樂墊底、第一拍與第三拍反拍的悶弦、鐘聲
    cs.forEach((c, j) => o.push(...pad(c, 4 / cs.length, 0.9, (j * 4) / cs.length)))
    const root = V[cs[0]][1]
    ;[0, 1 + S, 2].forEach((b) => cs.length === 1 && o.push({ b, v: 'pulse', n: root < 36 ? root + 12 : root, g: b === 0 ? 0.9 : 0.55, l: 'pulse' }))
    ;[0, 2].forEach((b) => o.push({ b, v: 'tick', n: 60, g: 0.2, l: 'pulse' }))
    return clear(o)
  },
}

// ------------------------------------------------------------------ 說明會（圖書室簡報、晚宴示範）
const BRI_CH = ['Dm69', 'Dm69', 'Dm69', 'Dm69', 'Dm9', 'Dm9', 'Dm9', 'Dm9', 'GmD', 'GmD', 'GmD', 'GmD', 'Dm69', 'Dm69', 'Dm69', 'Dm69', 'Ebmaj7', 'Ebmaj7', 'Ebmaj7', 'Ebmaj7', 'Dm9', 'Dm9', 'Dm9', 'Dm9', 'A7sus', 'A7sus', 'A7b9', 'A7b9', 'Dm69', 'Dm69', 'Dm69', 'Dm69']
/** 撥奏固定音型（拍 0、1.5、2.5、3），第一個音盡量守在 D 上 */
const BRI_OST: Record<string, number[]> = { Dm69: [38, 45, 41, 40], Dm9: [38, 45, 43, 41], GmD: [38, 43, 46, 45], Ebmaj7: [39, 46, 43, 41], A7sus: [33, 40, 43, 45], A7b9: [33, 40, 43, 37] }
/** 兩小節一次、越掃越低的三個音，像儀器在讀數 */
const BRI_SCAN: Record<string, number[]> = { Dm69: [76, 71, 69], Dm9: [77, 76, 69], GmD: [74, 70, 69], Ebmaj7: [74, 70, 67], A7sus: [76, 74, 69], A7b9: [76, 73, 70] }
const briefing: Piece = {
  bpm: 76, beats: 4, bars: 32, loop: true, trim: 1.97,
  levels: [{ pad: 0.75, keys: 0.85, bass: 0.5, melody: 0.95, kit: 0.8 }],
  chords: BRI_CH,
  bar: (i) => {
    const c = BRI_CH[i]
    const o: Note[] = []
    if (i % 4 === 0 && BRI_CH[i + 3] === c) o.push(...pad(c, 16, 0.9))
    else if (c.startsWith('A7') && i % 2 === 0) o.push(...pad(c, 8, 0.9))
    ;[0, 1.5, 2.5, 3].forEach((b, k) => o.push(bass(BRI_OST[c][k], b, k ? 0.6 : 0.85)))
    if (i % 2 === 1) o.push(...keys(c, 2.5, 0.45))
    if (i % 2 === 0) [0, 0.75, 1.5].forEach((b, k) => o.push({ b, v: 'vibes', n: BRI_SCAN[c][k], g: 0.6 - k * 0.1, l: 'melody' }))
    for (let k = 0; k < 4; k++) o.push(kit('tick', k, k ? 0.14 : 0.22))
    o.push(kit('brush', 1, 0.3), kit('brush', 3, 0.3))
    return clear(o)
  },
}

// ------------------------------------------------------------------ 晨光（七天後）
const DAWN_CH8 = ['Dmaj9', 'A/C#', 'Bm9', 'Gmaj9', 'D/F#', 'Em9', 'G/A', 'A7']
const DAWN_CH = [...DAWN_CH8, ...DAWN_CH8, ...DAWN_CH8]
const DAWN: Tune = [
  [0, 0, 69, 0.9], [0, 1, 74], [0, 2, 78, 1.05], [0, 3.5, 76, 0.8],
  [1, 0, 76, 0.9], [1, 3, 73, 0.8],
  [2, 0, 74], [2, 1.5, 73, 0.75], [2, 2, 71, 0.9],
  [3, 0, 69, 0.85], [3, 2, 71, 0.85], [3, 3, 74, 0.9],
  [4, 0, 78, 1.05], [4, 1.5, 76, 0.8], [4, 2, 74, 0.95],
  [5, 0, 67, 0.8], [5, 1, 71, 0.85], [5, 2, 74, 0.95],
  [6, 0, 71, 0.85], [6, 1, 74, 0.9], [6, 2, 76, 0.95],
  [7, 0, 76, 0.85], [7, 2, 73, 0.8],
]
const ARP: Record<string, number[]> = {
  Dmaj9: [50, 57, 64, 66], 'A/C#': [49, 57, 64, 69], Bm9: [47, 54, 61, 66], Gmaj9: [43, 50, 57, 59], 'D/F#': [54, 57, 62, 66], Em9: [52, 59, 62, 66], 'G/A': [45, 55, 59, 62], A7: [45, 55, 57, 64],
  Bbmaj7: [46, 53, 57, 62], C69: [48, 55, 62, 64], 'Gm6/D': [50, 55, 58, 64],
}
const arp = (c: string, g: number): Note[] => [0, 0.5, 1, 1.5, 2, 3].map((b, k) => ({ b, v: 'piano', n: ARP[c][[0, 1, 2, 3, 2, 1][k]], g: g * (k ? 0.7 : 1), l: 'keys' }))
const dawn: Piece = {
  bpm: 62, beats: 4, bars: 24, loop: true, trim: 1.95,
  levels: [{ pad: 0.7, keys: 0.6, bass: 0.3, melody: 0.9 }],
  chords: DAWN_CH,
  bar: (i) => {
    const c = DAWN_CH[i]
    const o: Note[] = [...pad(c, 4), ...arp(c, 0.55), bass(V[c][1], 0, 0.7)]
    if (i < 8) o.push(...tune(DAWN, i, 'piano', 0.7))
    if (i >= 16) o.push(...tune(DAWN, i - 16, 'vibes', 0.4))
    return clear(o)
  },
}

// ------------------------------------------------------------------ 片尾（單次，配合蒙太奇分鏡；一小節 3.5 秒）
// 每鏡換景對到小節：月台＝第 2 小節、報攤＝第 4、泊位＝第 6、港區全景後半＝第 9、片名浮現＝第 11、名單＝第 13。
const CRE_CH = ['Dmaj9', 'Dmaj9', 'A/C#', 'Bm9', 'Gmaj9', 'D/F#', 'Em9', 'G/A', 'A7', 'Bbmaj7', 'C69', 'Dmaj9', 'Gm6/D', 'Dmaj9', 'Dmaj9']
/** 第 1 小節（第一次完整主題）落在音樂開始後 2.9 秒 */
export const CREDITS_LEAD = 0.6
const credits: Piece = {
  bpm: 240 / 3.5, beats: 4, bars: 15, loop: false, trim: 1.95,
  levels: [{ pad: 0.95, keys: 0.6, bass: 0.55, melody: 1 }],
  chords: CRE_CH,
  bar: (i) => {
    const c = CRE_CH[i]
    if (i === 14) return []
    const o: Note[] = []
    if (i === 0) return [...pad(c, 3.2, 0.8, 0.8), { b: 0.9, v: 'piano', n: 62, g: 0.35, l: 'keys' }, { b: 2.2, v: 'piano', n: 57, g: 0.3, l: 'keys' }]
    o.push(...pad(c, i === 13 ? 7.5 : 4, i >= 9 && i <= 11 ? 1.15 : 1), bass(V[c][1], 0, i >= 9 ? 0.95 : 0.8))
    if (i <= 8) o.push(...arp(c, 0.5), ...tune(DAWN, i - 1, 'piano', 0.75))
    else if (i <= 12) o.push(...arp(c, 0.55))
    // 降六、降七級推到片名，最後借一次小調四級，回到 D 大調
    o.push(...tune([
      [9, 0, 74], [9, 1, 77], [9, 2, 81, 1.1], [10, 0, 79], [10, 1.5, 76, 0.9], [10, 2, 74, 0.9], [10, 3, 76, 0.9],
      [11, 0, 78, 1.15], [11, 1, 69, 0.7], [11, 2, 74, 0.8], [11, 3, 78, 0.85],
      [12, 0, 76, 0.9], [12, 1.5, 74, 0.8], [12, 2, 70, 0.9],
      [13, 0, 69, 0.9], [13, 1, 74, 0.8], [13, 2, 78, 0.8], [13, 3.5, 76, 0.6],
    ], i, 'piano', 0.78))
    if (i === 11) o.push(...tune([[11, 0, 78], [11, 2, 74, 0.8]], i, 'vibes', 0.35))
    if (i === 13) o.push(...ARP.Dmaj9.map((n, k): Note => ({ b: k * 0.12, v: 'piano', n, g: 0.45, l: 'keys' })))
    return clear(o)
  },
}

export const PIECES: Record<Cue, Piece> = { title, duty, casino, briefing, dawn, credits }
