// CH4 簡報線（場一到場四）的台詞順序：每一拍播哪幾句、畫面上同時發生什麼。
// 元件照這裡播，checks/ch4-briefing.ts 也照這裡驗，兩邊不會各寫一份。台詞的字在劇本檔裡，這裡只有編號。
import { camSeen } from './core'
import type { Pursuer } from './core'

/** 停播的八句（留在劇本檔，程式不再呼叫） */
export const RETIRED = ['CH4_001', 'CH4_002', 'CH4_003', 'CH4_004', 'CH4_029_SUSP', 'CH4_050_RAP', 'CH4_050_RAP2', 'CH4_050_RAP3'] as const

// ============================================================================ 場一：簡報桌
/** 簡報桌上的一拍：先改畫面（電話上多一行夫人、圖滑到桌上），再播這幾句 */
export interface DeskBeat {
  /** 這一拍開始時電話上有沒有夫人那一行 */
  vdb: boolean
  /** 桌上已經有幾張圖（0、1 夜車、3 夜車加船和圖書室） */
  photos: 0 | 1 | 3
  lines: string[]
}
/** 夫人的懷疑 0 到 3 → 017 的四個版本 */
export const line017 = (susp: 0 | 1 | 2 | 3) => `CH4_017_S${susp}`
/** 按擴音鍵接通奧斯卡之後，一直到 008（拍 3 到拍 5，場一最後一節的表） */
export function deskBeats(susp: 0 | 1 | 2 | 3): DeskBeat[] {
  return [
    { vdb: false, photos: 0, lines: ['CH4_016', line017(susp)] },
    { vdb: true, photos: 0, lines: ['CH4_010', 'CH4_011', 'CH4_012', 'CH4_013'] },
    // 講到夜車（014）時夜車那張滑到桌上；講到船和圖書室（015）時另外兩張滑到桌上
    { vdb: true, photos: 1, lines: ['CH4_014'] },
    { vdb: true, photos: 3, lines: ['CH4_015', 'CH4_018', 'CH4_019', 'CH4_019A', 'CH4_019B', 'CH4_019C'] },
    // 夫人掛斷，剩奧斯卡在線上
    { vdb: false, photos: 3, lines: ['CH4_026', 'CH4_027', 'CH4_027A', 'CH4_006', 'CH4_007', 'CH4_009D', 'CH4_009B', 'CH4_008'] },
  ]
}
/** 簡報桌上播的全部台詞（照順序） */
export const deskLines = (susp: 0 | 1 | 2 | 3) => deskBeats(susp).flatMap((b) => b.lines)
/** 簡報桌上那通電話裡字幕的名字：夫人是打進奧斯卡擴音的電話（場一「字幕的名字寫『范德堡夫人（電話）』」）；
 *  其他人照全遊戲的寫法（名字加效果欄位）。進圖書室以後夫人的句子不經過這裡，照舊。 */
export const DESK_SPEAKER: Partial<Record<string, string>> = { VDB: '范德堡夫人（電話）' }
/** 簡報桌左上的目標：接通之前「走到簡報桌，接通奧斯卡」；接通之後收掉；008 播完換成今晚的目標 */
export function deskGoal(beat: 'enter' | 'desk' | 'seat', connected: boolean): { label: string; text: string } | null {
  if (beat === 'seat') return { label: '今晚的目標', text: TONIGHT_GOAL }
  if (connected) return null
  return { label: '當前目標', text: '走到簡報桌，接通奧斯卡' }
}
/** 「今晚的目標」：008 播完出現在 2304 室，工作站上一直留著 */
export const TONIGHT_GOAL = '讓海爾把驗證紅隼的原始表格投出來，替米洛留 90 秒'

// ============================================================================ 場一：工作站（21:06 之前）
/** 卷宗收起來之後，左欄是夜車時刻條：020B 時出現，020 時瓦恩站那一列填上 */
export const VAERN_LINES = ['CH4_020A', 'CH4_020B', 'CH4_020', 'CH4_021', 'CH4_021A', 'CH4_021B'] as const
/** 21:05 登船：009A 時袖扣鏡頭小畫面跳出來；022B 時小畫面裡的人亮一下；023 到 025 在圖書室門口 */
export const BOARDING_LINES = ['CH4_009A', 'CH4_022', 'CH4_022A', 'CH4_022B'] as const
export const DOOR_LINES = ['CH4_023', 'CH4_024', 'CH4_025'] as const

/** 登船的船剖面小圖（場一第 8 節，船內線的 ShipCutaway 的 cover）：009A 時整艘蓋著船殼；
 *  022 起奧斯卡從登船口沿大樓梯往上走，走到哪一格揭開哪一格，指到的手下在那一格裡出現、亮一下、掛上標籤。
 *  格子是船內線格子圖的編號（core 的 NODES），手下站的位置照場五一開始的位置（core 的 START），戴戒指的跟在少校後面往圖書室走。 */
export interface BoardStop {
  /** 奧斯卡走到這一格 */
  cell: string
  /** 在這一格指給艾達看的手下 */
  who?: Pursuer
}
export const BOARD_START = '4PM'
export const BOARD_BEATS: { line: string; stops: BoardStop[]; roche?: boolean }[] = [
  { line: 'CH4_022', stops: [{ cell: '4PM', who: 'flat' }, { cell: '5PM', who: 'scarf' }, { cell: '6PM', who: 'glove' }] },
  { line: 'CH4_022A', stops: [{ cell: '7PM', who: 'ring' }] },
  // 022B「羅許的人也站了四個位置」：灰色標記出現，袖扣鏡頭小畫面裡的人亮一下
  { line: 'CH4_022B', stops: [], roche: true },
]
/** 023 到 025 在圖書室門口（場五奧斯卡從圖書室出發的那一格） */
export const BOARD_DOOR = '7PA'
/** 手下站在哪裡：格子和權重（權重決定剖面上的 x，跟船內線的 standOf 同一個算法）。平頭的站在登船口旁邊，戴戒指的在圖書室門口再往船尾一點 */
export const BOARD_STAND: Record<Pursuer, Record<string, number>> = {
  flat: { '4PM': 0.6, '4PF': 0.4 },
  scarf: { '5PF': 1 },
  glove: { '6PA': 1 },
  ring: { '7PA': 0.4, '7CA': 0.6 },
}
/** 羅許的人：樓梯口一個、賭場一個、登船口兩個（場一 022 原句；格子跟船內線格子圖的灰色菱形同一組），dx 是剖面上往右挪多少免得疊在人身上 */
export const BOARD_ROCHE: { cell: string; dx: number }[] = [
  { cell: '4PM', dx: -30 },
  { cell: '4PM', dx: 10 },
  { cell: '5PF', dx: 60 },
  { cell: '7PA', dx: 90 },
]
/** 剖面上的字（場一「畫面上新加或改的字」：手下的標籤照船剖面上的叫法，羅許的人是灰色標記） */
export const BOARD_ROCHE_LABEL = '羅許的保全'

// ============================================================================ 場二到場四：拼不精準時誰回應
export type Reaction = 'precise' | 'soft' | 'hard' | 'half' | 'wrong' | 'wrong2' | 'timeout'
/** 混淆矩陣、個案、外部驗證三窗照零誤報那一窗的做法：太軟或逾時播 _SOFT，太硬或半對播 _HARD，說錯播 _WRONG，份量差太多也播 _SOFT */
export function reactionLine(win: 'B1' | 'B4' | 'B6' | 'B7', g: Reaction): string | null {
  const stem = win === 'B1' ? 'CH4_039' : win === 'B4' ? 'CH4_055' : win === 'B6' ? 'CH4_064' : 'CH4_069'
  if (g === 'precise') return null
  if (g === 'soft' || g === 'timeout' || g === 'wrong2') return `${stem}_SOFT`
  if (g === 'hard' || g === 'half') return `${stem}_HARD`
  return `${stem}_WRONG`
}

// ============================================================================ 場四：21:58 前後的順序
export type LeaveCase = 'early' | 'pell' | 'seated'
/** 離席時間（21:00 起算秒）決定 21:58 奧斯卡在哪裡：21:50 以前走廊上；21:50 到 21:58 出門時被佩爾攔了一下；21:58 以後還坐在圖書室 */
export function leaveCase(departSec: number): LeaveCase {
  if (departSec < 50 * 60) return 'early'
  if (departSec < 58 * 60) return 'pell'
  return 'seated'
}
/** 三種情況各自的順序：'door' 是「從哪個門出去」那一題，'comic' 是 21:58 漫畫開始，'A112' 是切到少校接電話那一格，'end' 是漫畫收起來 */
export function leaveOrder(c: LeaveCase): string[] {
  if (c === 'early') return ['door', 'CH4_085_M2', 'comic', 'CH4_082', 'CH4_083', 'A112', 'CH4_083A', 'CH4_084_EMPTY', 'end', 'CH4_086']
  if (c === 'pell') return ['door', 'CH4_085_PELL', 'CH4_085_M1', 'CH4_085_M1A', 'comic', 'CH4_082', 'CH4_083', 'A112', 'CH4_083A', 'CH4_084_EMPTY', 'end', 'CH4_086']
  return ['comic', 'CH4_082', 'CH4_083', 'A112', 'CH4_083A', 'CH4_084', 'door', 'CH4_085_M0', 'end', 'CH4_086']
}

// ============================================================================ 場二：進圖書室到倫德站
/** 進場：028 時亮夫人、少校、佩爾的卡；030 時亮海爾的卡；接著插畫縮進左欄，031、032，然後暖身 */
export const ENTRY_SEAT_LINE = 'CH4_028'
export const ENTRY_STAGE_LINE = 'CH4_030'
export const WARMUP_LINES = ['CH4_031', 'CH4_032'] as const
/** 21:10 海爾開場（036 時左欄換成正式簡報的樣子），036E 時投影片換到「效能預覽」 */
export const OPENING_LINES = ['CH4_036', 'CH4_036C', 'CH4_036D', 'CH4_034', 'CH4_035', 'CH4_035A'] as const
export const S1_LINE = 'CH4_036E'
/** 零誤報：038 播完，玩家點註腳才進 R1 */
export const ZERO_LINES = ['CH4_036A', 'CH4_036B', 'CH4_037', 'CH4_038'] as const
export const B1_PRECISE = ['CH4_039_P', 'CH4_040_P', 'CH4_041_P', 'CH4_041_V'] as const
/** AUC：044A、044 之後玩家選態度 */
export const AUC_LINES = ['CH4_042', 'CH4_043', 'CH4_044A', 'CH4_044'] as const
export const AUC_PROMPT = '海爾在等博士開口'
export const AUC_OPTIONS = [
  { id: 'counter', label: '當場糾正少校' },
  { id: 'grace', label: '先給少校台階，再糾正' },
  { id: 'explain', label: '從頭解釋一遍' },
  { id: 'pass', label: '放過少校' },
] as const
/** 選了哪一個 → 先播哪一句（「從頭解釋」直接講完 ROC，再接少校的反應；放過或逾時播 045_PASS） */
export function aucLines(pick: string): string[] {
  if (pick === 'counter') return ['CH4_045_COUNTER']
  if (pick === 'grace') return ['CH4_045_SOFT_GIVE']
  if (pick === 'explain') return ['CH4_045_ROC_OK', 'CH4_045_DASK']
  return ['CH4_045_PASS']
}
/** 倫德站：046 在夜車過鐵橋的漫畫上，047 到 049 之後進 R2；R2 做完才出現兩個估計和「最晚離開」，049A 先說那條線是什麼 */
export const LUND_LINES = ['CH4_047', 'CH4_048', 'CH4_049'] as const
export const LUND_PROMPT = '訂好奧斯卡最晚離開的時間'
export const LUND_OPTIONS = [
  { id: 'tell', label: '告訴奧斯卡' },
  { id: 'keep', label: '先不說' },
] as const
/** 告訴奧斯卡：一律 050A、051_OSCAR，不再看默契 */
export const TELL_LINES = ['CH4_050A', 'CH4_051_OSCAR'] as const

// ============================================================================ 場三：混淆矩陣到開口要表格
/** 混淆矩陣說錯之後的補救小題：答對 055_DASK，答錯 055_W2 */
export const B4_REMEDY = {
  prompt: '替奧斯卡回答海爾：',
  options: [
    { id: 'ok', label: '因為測的人一半是情報員，一半是一般旅客' },
    { id: 'no', label: '因為紅隼真的很強' },
  ],
} as const
export const B5_PROMPT = '奧斯卡想自己問她一件事。'
export const B5_OPTIONS = [
  { id: 'you', label: '讓他自己問' },
  { id: 'word', label: '給他一個詞：保費' },
  { id: 'script', label: '替他寫整句' },
] as const
/** 「讓他自己問」和「給他一個詞」都播這三句 */
export const B5_LET_LINES = ['CH4_059_LET', 'CH4_059_LET2', 'CH4_060_LET'] as const
export const B6_EXTRA_ASK = '問她：說好七個特徵，卡片上怎麼只有五個？'
/** 船內攝影機：台詞說的要跟畫面同一件事。原本三句對得上就回 null，對不上才換一句 */
export function camLine(cam: string, step: number, margin: number): string | null {
  const seen = camSeen(cam, step, margin)
  if (cam === 'gangway') return seen.glove ? null : 'CH4_098_CAM_NONE'
  if (cam === 'casino') return seen.scarf ? null : 'CH4_098_CASINO_NONE'
  return seen.glove ? 'CH4_098_SIX_GLOVE' : seen.flat ? 'CH4_098_SIX_FLAT' : null
}
export const B7_MANGLE = {
  prompt: '奧斯卡說成「打五折」了，替他改口：',
  options: [
    { id: 'better', label: '同一批人，切五份，自己考自己' },
    { id: 'ok', label: '五折交叉驗證' },
  ],
} as const
/** 改口小題：自己考自己 → 069_BETTER、069_SAB；五折交叉驗證 → 069_OK；逾時 → 069_FAIL */
export function mangleLines(m: string): string[] {
  if (m === 'better') return ['CH4_069_BETTER', 'CH4_069_SAB']
  if (m === 'ok') return ['CH4_069_OK']
  return ['CH4_069_FAIL']
}
export const TABLE_TIMING = {
  prompt: '什麼時候跟海爾要原始表格？',
  options: [
    { id: 'now', label: '現在要表格', sub: '大家還在想那行小字，可是海爾不一定肯給' },
    { id: 'later', label: '等問答', sub: '21:43 海爾開放提問，可是夜車還在路上' },
  ],
} as const
/** 問答由海爾主持（070A），佩爾搶著第一個發問；選項下面各一行時間，計時不變 */
export const QA_PROMPT = '海爾開放提問，佩爾搶著舉手。妳要：'
export const QA_OPTIONS = [
  { id: 'qa_start', label: '搶在佩爾前面舉手', sub: '21:43' },
  { id: 'interrupt', label: '佩爾問到一半時插話', sub: '大約 21:46' },
  { id: 'let_finish', label: '等佩爾問完', sub: '大約 21:49' },
] as const

// ============================================================================ 場四：取表到第二位博士
export const DASK_PROMPT = '少校想切回 ROC，表格還沒抓完。替奧斯卡接一句：'
export const DASK_OPTIONS = [
  { id: 'curve', label: '曲線是結論，表格是證詞' },
  { id: 'agree', label: '好主意，少校' },
] as const
/** 少校那一題三種結果各播一句（逾時取代提示字「少校等她捲完；他的耐心掉了一截」） */
export const daskLine = (d: string) => (d === 'curve' ? 'CH4_073_CURVE' : d === 'agree' ? 'CH4_073_AGREE' : 'CH4_073_WAIT')
export const QUICK_PROMPT = '表格還在捲，奧斯卡可以隨口問一句：'
export const QUICK_OPTIONS = [
  { id: 'gv7', label: 'gv7_n 是什麼？' },
  { id: 'slow', label: '請慢慢捲，我年紀大了' },
  { id: 'page', label: '這一頁先停一下' },
] as const
/** 隨口問的三個選項各播一句，不再跳提示字 */
export function quickLines(id: string): string[] {
  if (id === 'gv7') return ['CH4_071_GV7', 'CH4_071_GV7B']
  if (id === 'slow') return ['CH4_071_SLOW']
  return ['CH4_071_PAGE']
}
/** 中央車站：兩個地方都播到 077A */
export const arrivalLines = (trend: boolean) => ['CH4_074', trend ? 'CH4_075_TREND' : 'CH4_075_NOTREND', 'CH4_076', 'CH4_077', 'CH4_077A']
export const B9_PROMPT = '博士快到了，奧斯卡接下來：'
export const B9_OPTIONS = [
  { id: 'A', label: '馬上問夫人的問題' },
  { id: 'B', label: '讓少校先問' },
  { id: 'C', label: '現在就走' },
] as const
export const B9_DASK_LINES = ['CH4_077_DASK', 'CH4_077_SAB'] as const
export const B9_GO = { prompt: '奧斯卡要走了，夫人的問題還沒問：', options: [{ id: 'go', label: '先問完再走' }] } as const
export const B10_PRECISE = ['CH4_079_P', 'CH4_080_P', 'CH4_081_VDB'] as const
/** 拼得不精準、沒時間問，或選了「現在就走」：夫人自己問，海爾回答 */
export const B10_SELF = ['CH4_081_SELF', 'CH4_081_SAB'] as const
export const DOOR_PROMPT = (sec: number | null) => (sec ? `從哪個門出去？（${sec} 秒）` : '從哪個門出去？')
export const DOOR_OPTIONS = [
  { id: 'left', label: '左手邊的備餐間' },
  { id: 'bookwall', label: '書牆後面的小門，繞到備餐間' },
] as const
/** 艾達叫他走：到了那條線（場二告訴過他 080_TIME、沒告訴 080_TIME_LATE），或還沒到線就講完（080_DONE） */
export type DepartBy = 'done' | 'line'
export const callLine = (by: DepartBy, told: boolean) => (by === 'done' ? 'CH4_080_DONE' : told ? 'CH4_080_TIME' : 'CH4_080_TIME_LATE')
/** 模擬結果 → 真正的離席時間（21:00 起算秒）和原因；舊存檔沒有離席時間就用自然講完的時間 */
export function departure(r: { wrap_sec: number | null; depart_sec?: number; depart_by?: DepartBy }): { sec: number; by: DepartBy } {
  return { sec: r.depart_sec ?? r.wrap_sec ?? 0, by: r.depart_by ?? 'done' }
}
