// CH2 第一段（Batch 3.0-D）：簡報桌 → 擴音電話 → 三筆接送 → 情報牆 → 回座位。
// 這裡只放純資料與純函式（不碰 React），讓 npm run check 能直接驗：進度只往前、讀檔不壞、台詞 id 都在劇本裡。

/** 第一段的進度節點。讀檔一律回到該節點的開頭（同一段的台詞重講一次，已查過的東西保留）。 */
export type DeskBeat =
  | 'enter' // 剛進 2304 室，還沒走到簡報桌
  | 'open' // 在簡報桌：賴納推來簡報，還沒接通奧斯卡
  | 'call' // 擴音中：羅許、熟客習慣，到米洛遞第一張抄件
  | 'note1' // 安布拉那張在桌上：等玩家看出目的地，到「還有兩張」
  | 'notes' // 三張都在桌上：另兩位客人，到賴納叫她帶上牆
  | 'wall' // 情報牆：釘抄件、連到碼頭、問奧斯卡，到船長晚宴
  | 'done' // 牆上的事做完：回北側平台入座

export const DESK_BEATS: DeskBeat[] = ['enter', 'open', 'call', 'note1', 'notes', 'wall', 'done']
export const beatIndex = (b: DeskBeat) => DESK_BEATS.indexOf(b)
/** 進度只往前：重看、讀檔重播都不會把節點退回去 */
export const laterBeat = (a: DeskBeat, b: DeskBeat): DeskBeat => (beatIndex(b) > beatIndex(a) ? b : a)

export type NoteField = 'date' | 'time' | 'port' | 'dest' | 'room'
export type WallAsk = 'supper' | 'payer' | 'know'

/** 已經播完的一組話（讀檔不重講；必要資訊只補一次）。與 beat 分開：問過晚宴不等於聽完答案。 */
export type DeskSaid =
  | 'opening' // B001～004
  | 'offer' // B005「要接進來嗎？」
  | 'price' // B006b～f 價目表（含 B006a 賴納推近）
  | 'greet' // B008 接通問候
  | 'ship' // 已知子午線號是羅許家的船（B009a 或 B010a）
  | 'roche' // 已知奧斯卡替羅許送了十一年報（B010 或 B015a）
  | 'funnel' // B007 假煙囪
  | 'paper' // B011～012 或 B012a
  | 'steam' // B013～015 燙襯衫
  | 'sunday' // B016～019
  | 'handoff' // B020～021 米洛遞第一張
  | 'twoMore' // B027～029
  | 'others' // B030～031
  | 'carry' // B033
  | 'linkTalk' // B032、B035
  | 'supper' // B036 晚宴的答案（不是「問過」）
  | 'invite' // B039～B040 邀請卡與登船
  | 'leave' // B041（3.1 未整合時才用）

export interface DeskProgress {
  beat: DeskBeat
  /** 簡報翻到過的最後一頁（0＝封面） */
  page: number
  /** 拿起來看過的東西 */
  seen: { p5: boolean; price: boolean; ship: boolean; roche: boolean }
  /** 安布拉那張抄件上她讀過的欄位（只記真的點過的；房號推出目的地不會把 dest 記成已讀） */
  fields: NoteField[]
  /** 已看出他不回飯店、直接去九號碼頭（點「送往」或「房號」都算） */
  solved: boolean
  /** 情報牆：三張抄件已釘上、已連到泊位 */
  pinned: boolean
  linked: boolean
  /** 情報牆上問過奧斯卡的話。晚宴選了就記（讀檔重播 B036，答案有沒有聽完看 said）；
   *  車錢與誰知道答完才記，回答中重整還能再問 */
  asked: WallAsk[]
  said: DeskSaid[]
  /** 情報牆：B036 之後親手把價目表拿近讀過（接著才播 B039） */
  priceRead: boolean
}

export const initialDesk = (): DeskProgress => ({
  beat: 'enter',
  page: 0,
  seen: { p5: false, price: false, ship: false, roche: false },
  fields: [],
  solved: false,
  pinned: false,
  linked: false,
  asked: [],
  said: [],
  priceRead: false,
})

const FIELDS: NoteField[] = ['date', 'time', 'port', 'dest', 'room']
const ASKS: WallAsk[] = ['supper', 'payer', 'know']
export const DESK_SAID: DeskSaid[] = ['opening', 'offer', 'price', 'greet', 'ship', 'roche', 'funnel', 'paper', 'steam', 'sunday', 'handoff', 'twoMore', 'others', 'carry', 'linkTalk', 'supper', 'invite', 'leave']

/** 讀檔用：欄位不齊、型別不對就補成初始值；回傳 null 表示整份不可用。3.0-D 的舊檔沒有 solved／said，依節點補回。 */
export function sanitizeDesk(v: unknown): DeskProgress | null {
  if (!v || typeof v !== 'object') return null
  const d = v as Partial<DeskProgress>
  if (!d.beat || !DESK_BEATS.includes(d.beat)) return null
  const base = initialDesk()
  const seen = (d.seen ?? {}) as Partial<DeskProgress['seen']>
  const fields = Array.isArray(d.fields) ? FIELDS.filter((f) => d.fields!.includes(f)) : base.fields
  const b = beatIndex(d.beat)
  let said: DeskSaid[] = Array.isArray(d.said) ? DESK_SAID.filter((k) => d.said!.includes(k)) : []
  if (!Array.isArray(d.said)) {
    // 舊檔：節點之前的話都算聽過（只重講所在節點）
    const upTo: [DeskBeat, DeskSaid[]][] = [
      ['call', ['opening', 'offer']],
      ['note1', ['price', 'greet', 'ship', 'roche', 'paper', 'steam', 'sunday', 'handoff']],
      ['notes', ['twoMore']],
      ['wall', ['others', 'carry']],
      ['done', ['linkTalk', 'supper', 'invite', 'leave']],
    ]
    for (const [k, list] of upTo) if (b >= beatIndex(k)) said = [...said, ...list]
  }
  const pinned = !!d.pinned
  return {
    beat: d.beat,
    page: typeof d.page === 'number' && d.page >= 0 && d.page <= 5 ? Math.floor(d.page) : 0,
    seen: { p5: !!seen.p5, price: !!seen.price, ship: !!seen.ship, roche: !!seen.roche },
    fields,
    solved: typeof d.solved === 'boolean' ? d.solved : fields.includes('dest') || b > beatIndex('note1'),
    pinned,
    linked: pinned && !!d.linked,
    asked: Array.isArray(d.asked) ? ASKS.filter((a) => d.asked!.includes(a)) : base.asked,
    said,
    priceRead: typeof d.priceRead === 'boolean' ? d.priceRead : said.includes('invite') || d.beat === 'done',
  }
}

// ---------------------------------------------------------------- 台詞
// 3.0-E：依 CH2_30E_Claude.md 重排。B006（舊旁白）與 B041 以外的 B 台詞都在這裡；B041 只在 3.1 未整合時用。
export const DESK_LINES = {
  opening: ['CH2_B001', 'CH2_B002', 'CH2_B003', 'CH2_B004'],
  /** 尚未接通才播 */
  offer: 'CH2_B005',
  /** 漏看價目表：賴納推近 */
  pricePush: 'CH2_B006a',
  price: ['CH2_B006b', 'CH2_B006c', 'CH2_B006d', 'CH2_B006e', 'CH2_B006f'],
  /** 拿著船照點第三支煙囪 */
  funnel: 'CH2_B007',
  greet: 'CH2_B008',
  ship: ['CH2_B009', 'CH2_B009a'],
  askRoche: 'CH2_B009b',
  roche: 'CH2_B010',
  /** 先拿人像、還沒交代船東 */
  owner: 'CH2_B010a',
  paperTouch: ['CH2_B011', 'CH2_B012'],
  paperPlain: 'CH2_B012a',
  steam: ['CH2_B013', 'CH2_B014', 'CH2_B015'],
  /** 快走缺前情 */
  background: 'CH2_B015a',
  sunday: ['CH2_B016', 'CH2_B017', 'CH2_B018', 'CH2_B019'],
  handoff: 'CH2_B020',
  wait: 'CH2_B021',
  /** 日期、時間、接客：短回應，不推主線 */
  field: { date: 'CH2_B022', time: 'CH2_B022', port: 'CH2_B023' } as Record<'date' | 'time' | 'port', string>,
  room: ['CH2_B024', 'CH2_B024a', 'CH2_B024b'],
  dest: ['CH2_B025', 'CH2_B026'],
  twoMore: ['CH2_B027', 'CH2_B028', 'CH2_B029'],
  /** B030b 停播（定稿 B030a 已把話講完，直接接 B031）；句子留在劇本檔 */
  others: ['CH2_B030', 'CH2_B030a', 'CH2_B031'],
  carry: 'CH2_B033',
  wallLinked: ['CH2_B032', 'CH2_B035'],
  ask: { supper: 'CH2_B036', payer: 'CH2_B037', know: 'CH2_B038' } as Record<WallAsk, string>,
  invite: ['CH2_B039', 'CH2_B039a', 'CH2_B039b', 'CH2_B039c', 'CH2_B039d', 'CH2_B039e', 'CH2_B040'],
  /** 3.1 未整合時的離牆句 */
  leave: 'CH2_B041',
  wrongAirport: 'CH2_B042',
  wrongTown: 'CH2_B043',
  mapHint: 'CH2_B044',
} as const

/** 情報牆上主動問奧斯卡的三題（「彼此認識嗎」B030a 已答，改問三家飯店的安排） */
export const ASK_LABEL: Record<WallAsk, string> = {
  supper: '「船上星期天有什麼活動？」',
  payer: '「誰付的車錢？」',
  know: '「三家飯店，誰知道另外兩家的安排？」',
}
export const ASK_PROMPT = '問奧斯卡（擴音中）'
/** 簡報第五頁第三行：賣方宣稱（K049「一週 14 份」的來源；字由程式排，不用新圖） */
export const P5_CLAIM = '每週名單，兩名調查人員可核對完畢'

/** 所有第一段會用到的台詞 id（檢查用） */
export function allDeskLineIds(): string[] {
  const out: string[] = []
  const walk = (v: unknown) => {
    if (typeof v === 'string') out.push(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk(DESK_LINES)
  return [...new Set(out)]
}

// ---------------------------------------------------------------- 三張抄件
export interface PickupNote {
  hotel: string
  date: string
  time: string
  port: string
  dest: string
  room: string
}
/** 安布拉那張是玩家親手判讀的；另兩張的目的地沿用已讀的結論（不要她再答一次） */
export const NOTES: PickupNote[] = [
  { hotel: '安布拉大飯店', date: '11 月 22 日　星期日', time: '17:30', port: '國際機場', dest: '九號碼頭', room: '—' },
  { hotel: '北岸酒店', date: '11 月 22 日　星期日', time: '17:45', port: '國際機場', dest: '九號碼頭', room: '—' },
  { hotel: '維斯特飯店', date: '11 月 22 日　星期日', time: '18:10', port: '國際機場', dest: '九號碼頭', room: '—' },
]

// ---------------------------------------------------------------- 情報牆：A92 座標（1280×720 舞台）
// A92 原圖 1672×941，等比縮到 1280×720（×0.7656）。地名與熱區都只在這張圖上量過。
export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export const BOARD = {
  /** 九號碼頭：長堤＋地名（含留白；地名中心約 924,408） */
  jetty: { x: 660, y: 330, w: 390, h: 100 } as Box,
  /** 兩條跑道與地名 */
  airport: { x: 90, y: 110, w: 330, h: 205 } as Box,
  /** 舊城與小廣場 */
  town: { x: 330, y: 240, w: 330, h: 210 } as Box,
  /** 三張抄件釘在左下平緩陸地（字幕帶 576 以上） */
  notes: [
    { x: 58, y: 392, w: 132, h: 176 },
    { x: 196, y: 398, w: 132, h: 176 },
    { x: 334, y: 390, w: 132, h: 176 },
  ] as Box[],
  /** 船照在右上安靜水面（照片、題字都算） */
  ship: { x: 976, y: 92, w: 252, h: 186 } as Box,
  /** 晚宴便箋在船照下方 */
  strip: { x: 946, y: 292, w: 288, h: 48 } as Box,
  /** 連線落點：長堤中段 */
  pier: { x: 852, y: 370 },
} as const

export const inBox = (p: { x: number; y: number }, b: Box) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h

/** 點在牆上哪一處：船照與九號碼頭（地名、長堤）都連到同一艘船；碼頭優先（它貼著舊城東緣） */
export function mapRegion(p: { x: number; y: number }): 'ship' | 'jetty' | 'airport' | 'town' | 'none' {
  if (inBox(p, BOARD.ship)) return 'ship'
  if (inBox(p, BOARD.jetty)) return 'jetty'
  if (inBox(p, BOARD.airport)) return 'airport'
  if (inBox(p, BOARD.town)) return 'town'
  return 'none'
}

/** 從抄件右上角到碼頭的彩鉛線：起點、長度與角度 */
export function pencilFrom(i: number): { x: number; y: number; len: number; deg: number } {
  const n = BOARD.notes[i]
  const x = n.x + n.w * 0.78
  const y = n.y + n.h * 0.2
  const dx = BOARD.pier.x - x
  const dy = BOARD.pier.y - y
  return { x, y, len: Math.hypot(dx, dy), deg: (Math.atan2(dy, dx) * 180) / Math.PI }
}

// ---------------------------------------------------------------- 中途存檔
export type Ch2SavePhase = 'CH2_HUB_BRIEF' | 'CH2_WS_KESTREL' | 'CH2_HUB_NOTEBOOK'
export const CH2_SAVE_PHASES: Ch2SavePhase[] = ['CH2_HUB_BRIEF', 'CH2_WS_KESTREL', 'CH2_HUB_NOTEBOOK']

/** 檔案室按鈕上的說明 */
export function describeDesk(phase: Ch2SavePhase, d: DeskProgress): string {
  if (phase === 'CH2_WS_KESTREL') return '工作站・紅隼'
  if (phase === 'CH2_HUB_NOTEBOOK') return '提奧多的藍本'
  switch (d.beat) {
    case 'enter':
      return '剛進 2304 室'
    case 'open':
      return '簡報桌'
    case 'call':
      return '擴音電話'
    case 'note1':
      return '安布拉的抄件'
    case 'notes':
      return '三張抄件'
    case 'wall':
      return '情報牆'
    default:
      return '回座位前'
  }
}
