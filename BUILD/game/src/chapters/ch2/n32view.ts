// 3.2《兩個座位》SC2-12～15 的膠水層：n32 狀態機（劇本給的，不改）之外，畫面、時鐘、存檔與藍本版面都由這裡推出來。
// 純函式，不碰 React；檢查（checks/ch2-n32.ts）與元件（Seats32.tsx）共用。
import type { ScriptLine } from '../../data/types'
import { did32, init32, restore32, topics32 } from './n32'
import type { Action32, State32 } from './n32'
import type { Calib, OscarRead } from './data'

// ---------------------------------------------------------------- 畫面
/** 這一刻鏡頭在哪：由已演到的字幕（pending）和 trail 推回來，讀檔後回到同一個鏡頭 */
export type View32 = 'board' | 'room' | 'phone' | 'drawer' | 'shelf' | 'book'

const last = (s: State32): Action32 | undefined => s.trail[s.trail.length - 1]

export function view32(s: State32): View32 {
  const busy = s.pending.length > 0
  switch (s.at) {
    case 'slip':
    case 'questions':
      return 'board'
    case 'room':
      // 放下抄件後，賴納和奧斯卡那兩句還在牆前說完
      return busy && last(s) === 'finish' ? 'board' : 'room'
    case 'phone':
      // 走到空位途中問米洛，說完才低頭看電話
      return busy ? 'room' : 'phone'
    case 'ward':
    case 'memory':
      return 'phone'
    case 'shut':
      // 提奧多報出鑰匙在哪的那幾句還在電話旁
      return busy && last(s) === 'recall' ? 'phone' : 'drawer'
    case 'stuck':
    case 'lifted':
    case 'open':
      return 'drawer'
    case 'key':
      return busy ? 'drawer' : 'room'
    case 'shelf':
      return 'shelf'
    case 'chair':
      return 'room'
    case 'book':
    case 'handoff':
      return 'book'
  }
}

/** 20:00 → 20:05 病房 → 20:12 取本 → 20:20 工作站，只往前 */
export function clock32(s: State32): string {
  if (did32(s, 'sit')) return '20:20'
  if (did32(s, 'blue')) return '20:12'
  if (did32(s, 'dial408')) return '20:05'
  return '20:00'
}

/** 2304 室左上的當前目標（短句；不預告解法） */
export function goal32(s: State32): string {
  switch (s.at) {
    case 'slip':
    case 'questions':
      return '安布拉的原單'
    case 'room':
      return '提奧多的空位'
    case 'phone':
      return '提奧多桌上的電話'
    case 'ward':
    case 'memory':
      return '市立醫院 408 病房'
    case 'shut':
    case 'stuck':
    case 'lifted':
    case 'open':
      return '提奧多的抽屜'
    case 'key':
    case 'shelf':
      return '檔案籠第三格'
    case 'chair':
      return '回座位'
    case 'book':
    case 'handoff':
      return '提奧多的藍本'
  }
}

/** 檔案室「繼續」按鈕上的說明 */
export function describe32(s: State32): string {
  switch (s.at) {
    case 'slip':
    case 'questions':
      return '安布拉改口'
    case 'room':
    case 'phone':
      return '提奧多的空位'
    case 'ward':
    case 'memory':
      return '408 病房'
    case 'shut':
    case 'stuck':
    case 'lifted':
    case 'open':
    case 'key':
      return '提奧多的抽屜'
    case 'shelf':
    case 'chair':
      return '檔案籠第三格'
    case 'book':
      return '藍本'
    case 'handoff':
      return '回座位・校準'
  }
}

/** 奧斯卡那條線：放下抄件、N016 說完才熄；在藍本裡按「問奧斯卡」才接回 */
export function oscarLive32(s: State32): boolean {
  if (did32(s, 'askShoes')) return true
  if (!did32(s, 'finish')) return true
  return s.pending.includes('CH2_N016') || s.pending.includes('CH2_N015')
}
/** 408 病房那條線：撥通（第一句「喂？」）後一直保持到校準 */
export const wardLive32 = (s: State32) => did32(s, 'dial408') && !(s.at === 'ward' && s.pending[0] === 'CH2_N022')

// ---------------------------------------------------------------- 讀檔
/** undefined／null＝這份存檔還沒到 3.2；壞值退回 3.2 開頭（上一批的進度保留） */
export function sanitizeN32(raw: unknown): State32 | null {
  if (raw === undefined || raw === null) return null
  return restore32(raw) ?? init32()
}

// ---------------------------------------------------------------- 艾達說出口的選項（只進紀錄一次，不上字幕）
export const SAY32: Partial<Record<Action32, string>> = {
  tell: topics32.tell,
  friend: topics32.friend,
  others: topics32.others,
  cost: topics32.cost,
  story: '你怎麼會記這些？',
}
/** 先問過代價，交情那題改問法 */
export const FRIEND_AFTER_COST = '你們怎麼認識的？'
export const sayId32 = (a: Action32, s: State32) => `CH2_N32_${a}${a === 'friend' && did32(s, 'cost') ? '_late' : ''}`
export function sayLines32(): ScriptLine[] {
  const mk = (id: string, zh: string): ScriptLine => ({
    id, scene: 'SC2-12', branch: 'n32_say', speaker: 'VERA', radio: false, audio_fx: 'room', expression: null, panel: null, zh, en_draft: '', en_final: null, voice_direction: '3.2 選項，玩家說出口',
  })
  return [
    ...Object.entries(SAY32).map(([a, zh]) => mk(`CH2_N32_${a}`, zh!)),
    mk('CH2_N32_friend_late', FRIEND_AFTER_COST),
  ]
}

// ---------------------------------------------------------------- 藍本
/** 兩個跨頁各二十筆：第 1 頁＝1～20，第 2 頁＝21～40；第 3 頁是另摺的核對頁 */
export const LEAF_ROWS = 20
export function leafRows(log: OscarRead[], page: 1 | 2): OscarRead[] {
  return [...log].sort((a, b) => a.read_id - b.read_id).slice((page - 1) * LEAF_ROWS, page * LEAF_ROWS)
}
/** 單面十筆（左、右） */
export const sideRows = (rows: OscarRead[], side: 0 | 1) => rows.slice(side * 10, side * 10 + 10)

const YEAR = ['', '第一年', '第二年', '第三年', '第四年', '第五年']
/** 頁眉：這一面出現的年次與行動（依原順序，不重複） */
export function sideHeader(rows: OscarRead[]): string {
  const parts: string[] = []
  let y = -1
  for (const r of rows) {
    if (r.year !== y) {
      parts.push(`${YEAR[r.year] ?? `第${r.year}年`}　${r.op}`)
      y = r.year
    } else if (!parts[parts.length - 1].endsWith(r.op) && !parts[parts.length - 1].includes(`・${r.op}`)) parts[parts.length - 1] += `・${r.op}`
  }
  return parts.join('　／　')
}

/** 對象是女性的幾筆（只影響「他／她」） */
const SHE = /女侍|女服務生|女人|夫人|小姐|太太/
/** 墨水：當時的原話。說謊、緊張用奧斯卡那句話（照對象改他／她）；直覺本身就是原話 */
export function inkWords(r: OscarRead): string | null {
  const p = SHE.test(r.subject) ? '她' : '他'
  if (r.read_type === '說謊') return `「${p}在說謊。」`
  if (r.read_type === '緊張') return `「${p}很緊張。」`
  return null
}

/** 第 3 頁角下的 2×2：欄＝他說了／沒說，列＝對方確實說謊／說實話（由資料算，不寫死） */
export interface Fold32 {
  cols: [string, string]
  rows: [string, string]
  cells: number[][]
  foot: string
}
export function foldTable(c: Calib, fold: (c: Calib) => number[][]): Fold32 {
  return {
    cols: ['他說了「他在說謊」', '沒有這樣說'],
    rows: ['對方確實說謊', '說實話'],
    cells: fold(c),
    foot: '在場，事後查得到。',
  }
}

/** 第二跨頁的獨立邊註 */
export const SHOE_NOTE = ['安布拉。晚餐。皮鞋。', '再問，仍不肯說。'] as const
/** 電話旁米洛留的手寫便條 */
export const WARD_NOTE = ['市立醫院　408 病房', '探病至 20:00', '別帶水果，他已經有兩籃了。'] as const
/** 安布拉邊欄的鉛筆（N001 定稿是奧斯卡打過去的：不寫誰打給誰） */
export const AMBRA_PENCIL = '夜班改口　車不用去？'
/** 節目單只印兩個相鄰座號（排版暫值，非線索） */
export const SEATS = ['11', '12'] as const
