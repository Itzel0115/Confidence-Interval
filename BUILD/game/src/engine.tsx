// 遊戲引擎：全域狀態、台詞播放器（VO 或字幕計時自動降級）、選項提示、可中止的演出序列。
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from './audio/AudioManager'
import type { Cand, Ev, Expression, ScriptLine, ScriptFile, TimeMode, Truth } from './data/types'
import type { LeavePlan, TramQuery } from './logic/tram'
import type { BlueRound, Kind, MainHand } from './chapters/ch3/core'
import type { HarborResult, Sp4aPlan, Sp4aResult } from './chapters/ch4/core'
import { initialDesk } from './chapters/ch2/desk'
import type { DeskProgress } from './chapters/ch2/desk'
import { initialK31 } from './chapters/ch2/k31'
import type { K31State } from './chapters/ch2/k31'
import type { State32 } from './chapters/ch2/n32'
import type { AmbraState } from './chapters/ch2/ambra33'

export type Phase =
  | 'START'
  | 'COLD_OPEN'
  | 'HUB_ARRIVE'
  | 'WORKSTATION_BOOT'
  | 'FIRST_CONTACT'
  | 'PLATFORM_ASSESS'
  | 'LIFT_OK'
  | 'LIFT_WRONG'
  | 'REMEDY_RT'
  | 'EXIT_SEG1'
  | 'ROUTE_DECISION'
  | 'EXIT_ARCADE'
  | 'EXIT_HARBOR'
  | 'CAFE_REVEAL'
  | 'TITLE_CARD'
  | 'HUB_EPILOGUE'
  | 'SUMMARY_CARD'
  // CH2 行李員・SP2《樣本與校準》
  | 'CH2_OPENING'
  | 'CH2_HUB_BRIEF'
  | 'CH2_WS_KESTREL'
  | 'CH2_HUB_NOTEBOOK'
  | 'CH2_WS_CALIB'
  | 'CH2_SUMMARY'
  // CH3 潮線・SP3《潮線賭桌》
  | 'CH3_OPENING'
  | 'CH3_WS_MAIN'
  | 'CH3_CORRIDOR'
  | 'CH3_WS_BLUE'
  | 'CH3_HUB_EPILOGUE'
  | 'CH3_SUMMARY'
  // CH4 兩位阿爾托博士・SP4A《假博士與夜車》＋SP4B《船內脫逃與港區追逐》
  | 'CH4_OPENING'
  | 'CH4_HUB_BRIEF'
  | 'CH4_WS_BRIEFING'
  | 'CH4_WS_SHIP'
  | 'CH4_WS_HARBOR'
  | 'CH4_HUB_EPILOGUE'
  | 'CH4_SUMMARY'
  // CH5 捷徑・SP5（自包含根元件）
  | 'CH5'
  // CH6 子午線・SP6（含終章《燙平的報紙》，自包含根元件）
  | 'CH6'

export const WORKSTATION_PHASES: Phase[] = [
  'WORKSTATION_BOOT', 'FIRST_CONTACT', 'PLATFORM_ASSESS', 'LIFT_OK', 'LIFT_WRONG', 'REMEDY_RT',
  'EXIT_SEG1', 'ROUTE_DECISION', 'EXIT_ARCADE', 'EXIT_HARBOR', 'CAFE_REVEAL',
]
/** CH2 工作站階段（全螢幕動態漫畫可在這兩段展開） */
export const CH2_WS_PHASES: Phase[] = ['CH2_WS_KESTREL', 'CH2_WS_CALIB']
/** CH3 工作站與過場階段（八上面的九、藍廳門口、立轉籌碼在這三段展開；甲板簡訊另在深夜 2304 室展開） */
export const CH3_WS_PHASES: Phase[] = ['CH3_WS_MAIN', 'CH3_CORRIDOR', 'CH3_WS_BLUE']
/** CH4 工作站階段（夜車、兩位阿爾托、開合橋、末班纜車在這三段展開） */
export const CH4_WS_PHASES: Phase[] = ['CH4_WS_BRIEFING', 'CH4_WS_SHIP', 'CH4_WS_HARBOR']

/** CH2 章節狀態：與 CH1 欄位分開，換章 reset() 時一併歸零。 */
export interface Ch2State {
  /** CH2_003 之後的第一個表態（004A/B/C） */
  brief: 'A' | 'B' | 'C' | null
  /** 擴音電話後的追問（018A/B/C） */
  follow: 'A' | 'B' | 'C' | null
  wall: boolean
  mug: boolean
  coffee: boolean
  /** R2 後回給處長的一句話：A 名單／B 覆蓋／C 名單＋前提 */
  reply: 'A' | 'B' | 'C' | null
  /** R2 把敏感度與誤報率放反過 */
  trap: boolean
  /** 抽屜與檔案籠：看了綠色筆記本（稅務草稿） */
  green: boolean
  /** R4 前對奧斯卡的提問（055A/B/C） */
  ask: 'A' | 'B' | 'C' | null
  /** R4 後「這句話直接值 5 倍嗎？」：A 直接當 5 倍／B 還要看現場本來有多少騙子 */
  five: 'A' | 'B' | null
  tie: 'CRIMSON' | 'NAVY' | 'SELF' | null
  /** R5 完成後封存的搭檔判讀卡（概似比） */
  partnerCard: { lying: number; nervous: number; gut: number } | null
  /** 本章 R 未通過次數（結算用；換章後由 RLab.fails 帶入） */
  rFails: number
  /** 第一段（簡報桌、擴音、三張抄件、情報牆）的進度與已查過的東西；中途存檔也存這一份 */
  desk: DeskProgress
  /** Batch 3.1《十四份檔案》：初判、每週平均、盲查存根、標記、翻卷、回報處長與安布拉原單；中途存檔也存這一份 */
  k31: K31State
  /** Batch 3.2《兩個座位》：n32 狀態機（位置、做過的事、待播字幕、藍本頁碼）；還沒走到安布拉改口＝null。中途存檔也存這一份 */
  n32: State32 | null
  /** 回電決定（校準 CH2_069 之後）：刻度、打不打、走到哪一拍；還沒走到＝null。中途存檔也存這一份 */
  ambra: AmbraState | null
}
export const initialCh2 = (): Ch2State => ({
  brief: null, follow: null, wall: false, mug: false, coffee: false,
  reply: null, trap: false, green: false, ask: null, five: null, tie: null, partnerCard: null, rFails: 0, desk: initialDesk(), k31: initialK31(), n32: null, ambra: null,
})

/** CH3 章節狀態：與 CH1／CH2 欄位分開，換章 reset() 時一併歸零。 */
export interface Ch3State {
  /** CH2 結算帶入：領帶（SELF 視同酒紅）與搭檔判讀卡 */
  tie: 'CRIMSON' | 'NAVY' | 'SELF'
  partner: { lying: number; nervous: number; gut: number }
  table: 'A' | 'B' | 'C' | null
  mainHands: MainHand[]
  bank: number
  reached: boolean
  h8: 'A' | 'B' | 'C' | null
  oldman: 'A' | 'B' | 'C' | null
  tap: number | null
  h20: 'A' | 'B' | 'C' | 'SKIP' | null
  roche: 'A' | 'B' | 'C' | null
  blueRounds: BlueRound[]
  blueNet: number
  susp: number
  /** 藍廳：玩家按了「把這手留著」的回合（留給第五章的問題，不計分） */
  kept: number[]
  /** 主賭廳：玩家自己的那段 R（每手重跑）；null＝還沒寫 */
  toolCode: string | null
  /** 玩家下令的手：[程式算對的手數, 可比的手數] */
  toolHits: [number, number]
  /** 敲杯聽錯後有沒有自己把牌格更正回來（聽對＝true） */
  ledgerClean: boolean
  /** 敲杯那張牌在牌格上的狀態（讀檔後要和連續玩一模一樣）：WAIT＝開了牌還沒填；GHOST＝照聽到的記了、鏡頭還沒回來；
   *  MISMATCH＝鏡頭回來發現對不上、等玩家更正；FIXED＝已更正。聽對或還沒到那一手＝null。actual＝桌上真正那張。 */
  tapLedger: { phase: 'WAIT' | 'GHOST' | 'MISMATCH' | 'FIXED'; heard: number | null; actual: { r: number; s: string } | null } | null
  /** 從中途存檔接續：工作站依存下來的逐手下注把牌桌重打回原位（用過即清） */
  resume: boolean
  lady: 'A' | 'B' | 'C' | null
  askNoor: boolean
  askVdb: boolean
  /** 洗手間「我的七還是妳的七」 */
  r2: 'A' | 'B' | 'C' | null
  rFails: number
  deckMsg: boolean
  /** 第二輪 CH3 全章（2026-12-17）新增；舊存檔沒有這些欄位，讀檔時由 ch3/start.ts 補預設值 */
  /** 提奧多的卡片讀過了（讀過才播 CH3_005；之後收在螢幕邊） */
  cardRead: boolean
  /** 示範兩手玩家按了幾次「開牌」（0 到 4；4＝示範結束） */
  demoFlips: number
  /** 已經走過的拍（台詞播完、玩家動作做完就記一筆）：重新整理後回到同一拍，播過的不重播 */
  beats: string[]
  /** 第 4 手玩家報的數字（1 到 9；奧斯卡不評） */
  conf4: number | null
  /** 第 20 手押漲之後、等玩家指理由時的那一注（重新整理後不用重押） */
  h20Bet: { kind: Kind; amt: number } | null
  /** 藍廳門口選了「在手牌紀錄加註」 */
  rocheNote: boolean
}
export const initialCh3 = (): Ch3State => ({
  tie: 'CRIMSON', partner: { lying: 4, nervous: 1.5, gut: 1 }, table: null, mainHands: [], bank: 5000, reached: false,
  h8: null, oldman: null, tap: null, h20: null, roche: null, blueRounds: [], blueNet: 0, susp: 0, kept: [], toolCode: null, toolHits: [0, 0], ledgerClean: true, tapLedger: null, resume: false,
  lady: null, askNoor: false, askVdb: false, r2: null, rFails: 0, deckMsg: false,
  cardRead: false, demoFlips: 0, beats: [], conf4: null, h20Bet: null, rocheNote: false,
})

/** CH4 章節狀態：與 CH1–CH3 欄位分開，換章 reset() 時一併歸零。 */
export interface Ch4State {
  /** CH2／CH3 結算帶入 */
  tie: 'CRIMSON' | 'NAVY' | 'SELF'
  vdbSusp: 0 | 1 | 2 | 3
  rapportIn: number
  reached20k: boolean
  blueNet: number
  /** 2304 室：問過米洛哪幾題、看過 DOC-15 */
  miloAsked: string[]
  doc15: boolean
  /** SP4A：玩家一路的選擇（sp4aRun 的 plan）與結算 */
  plan: Sp4aPlan
  b0: 'good' | 'ok' | null
  trend: boolean
  /** 收尾線（21:00 起算分鐘） */
  wrapLine: number
  trendTold: boolean
  footnote: boolean
  sp4a: Sp4aResult | null
  /** SP4B 第一部：船內 */
  r3: boolean
  p1: 'alley' | 'second' | 'side' | null
  p2: 'down' | 'up' | null
  /** 船尾樓梯是誰決定的：選「讓奧斯卡自己選」是 oscar，其他是 ada（舊狀態沒有這一欄就當 ada） */
  p2By: 'ada' | 'oscar'
  dropExtra: ('noise' | 'batt' | 'wifi')[]
  diag: 'bulkhead' | 'wait' | 'other' | null
  p3: 'casino' | 'alley' | null
  callout: boolean | null
  p4: 'supply' | 'gangway' | 'pilot' | null
  shipCams: string[]
  combines: number
  kSpot: number
  dDelay: number
  /** SP4B 第二部：港區 */
  d1: 'quay' | 'customs' | null
  d2: 'hide' | 'go' | null
  d3: 'cross' | 'detour' | null
  d4: 'staff' | 'public' | null
  d5: 'harbor' | 'bell' | null
  d6: 'canal' | 'uphill' | null
  /** 第一次切到雨天模式的節拍（D2／B10／D3 之後／從沒切） */
  rainAt: 'D2' | 'B10' | 'late' | null
  preWaits: number
  harborCams: number
  mcRuns: number
  rainSecondAdjust: boolean
  harbor: HarborResult | null
  order: 'drink' | 'shoes' | 'dryer' | null
  rFails: number
  /** 十一個判斷點是否合理（P1–P4、斷訊診斷、D1–D6） */
  judg: Record<string, boolean>
  /** SP4A 判斷三項 */
  sp4aJ: { askedEarlyOk: boolean; trendWrap: boolean; b9Right: boolean; tableBeforeVdb: boolean } | null
  casinoCam: boolean
}
export const initialCh4 = (): Ch4State => ({
  tie: 'CRIMSON', vdbSusp: 2, rapportIn: 2, reached20k: false, blueNet: 0, miloAsked: [], doc15: false,
  plan: {}, b0: null, trend: false, wrapLine: 65, trendTold: false, footnote: false, sp4a: null,
  r3: false, p1: null, p2: null, p2By: 'ada', dropExtra: [], diag: null, p3: null, callout: null, p4: null, shipCams: [], combines: 0, kSpot: 0, dDelay: 0,
  d1: null, d2: null, d3: null, d4: null, d5: null, d6: null, rainAt: null, preWaits: 0, harborCams: 0, mcRuns: 0, rainSecondAdjust: false, harbor: null,
  order: null, rFails: 0, judg: {}, sp4aJ: null, casinoCam: false,
})

export interface GS {
  phase: Phase
  timeMode: TimeMode
  bootStage: number
  panel: string | null
  leftMode: 'platform' | 'route'
  acquired: Ev[]
  /** 已在 R 中完成更新、顯示在畫面上的線索（R 任務待解時落後 acquired 一步） */
  shownAcq: Ev[]
  clockS: number
  previewEv: Ev | null
  busy: boolean
  signal: 'green' | 'yellow'
  designation: Cand | null
  designatedAcq: Ev[] | null
  timedOut: boolean
  excluded: Cand[]
  remedyBy: 'player' | 'oscar' | null
  wrongFirst: boolean
  /** 第一章翻過灰風衣的口袋（小費）：第二章 CH2_065 的條件 */
  greyPocket: boolean
  plaque: boolean
  exitP: number | null
  exitHist: number[]
  seg1Class: 'R' | 'S' | null
  routeChoice: 'arcade' | 'harbor' | 'oscar' | null
  routeLit: 'arcade' | 'harbor' | null
  offPlan: boolean
  arrival: string | null
  tookCoat: boolean
  /** 是否讀得到 CH1 結算旗標（直接從檔案室進 CH2 且沒玩過 CH1 時為 false：外套文案改中性） */
  ch1Known: boolean
  expression: Expression
  pinStep: number
  remedyRemaining: number | null
  remedyTotal: number | null
  /** CH1 開場：玩家叫奧斯卡幾點離開柱子（null＝還沒下令；舊流程與 QA 跳關視為留到 22:03:30） */
  leavePlan: LeavePlan | null
  /** CH1 開場：玩家最後一次查 tram_log 的條件與結果 */
  tramQuery: TramQuery | null
  ch2: Ch2State
  ch3: Ch3State
  ch4: Ch4State
}

export const initialGS = (timeMode: TimeMode = 'standard'): GS => ({
  phase: 'START',
  timeMode,
  bootStage: 0,
  panel: null,
  leftMode: 'platform',
  acquired: [],
  shownAcq: [],
  clockS: 0,
  previewEv: null,
  busy: false,
  signal: 'green',
  designation: null,
  designatedAcq: null,
  timedOut: false,
  excluded: [],
  remedyBy: null,
  wrongFirst: false,
  greyPocket: false,
  plaque: false,
  exitP: null,
  exitHist: [],
  seg1Class: null,
  routeChoice: null,
  routeLit: null,
  offPlan: false,
  arrival: null,
  tookCoat: false,
  ch1Known: false,
  expression: 'listening',
  pinStep: 0,
  remedyRemaining: null,
  remedyTotal: null,
  leavePlan: null,
  tramQuery: null,
  ch2: initialCh2(),
  ch3: initialCh3(),
  ch4: initialCh4(),
})

export interface ChoiceOption {
  id: string
  label: string
  sub?: string
  disabled?: boolean
  accent?: boolean
}
export interface Choice {
  prompt?: string
  options: ChoiceOption[]
  resolve: (id: string) => void
}

/** 全螢幕動態漫畫（§6.3）：由左監視器原位展開；點擊或 Esc 原路縮回。 */
export type ComicSceneId = 'platform_lock' | 'chip_flash' | 'lift_ok' | 'lift_wrong' | 'route_escape' | 'harbor_tail' | 'cafe' | 'ch2_dice' | 'ch2_tie' | 'ch3_eight_nine' | 'ch3_roche_door' | 'ch3_lady_chip' | 'ch3_deck_msg' | 'ch4_night_train' | 'ch4_pier_boarding' | 'ch4_aalto_gangway' | 'ch4_drawbridge' | 'ch4_funicular'
export interface ComicState {
  id: ComicSceneId
  key: number
  step: number
  /** 場景參數（例如路線 arcade／harbor） */
  param?: string
  /** 演出完畢、等待玩家點擊返回工作站 */
  waiting: boolean
}
export type Cinema = 'full' | 'lite'

export const ABORT = Symbol('abort')
export interface SayOpts {
  /** 不等玩家點擊：用於 6B 補救、開機過場、背景提醒 */
  auto?: boolean
}
const PREF_AUTO = 'ci_autoplay'
/** 英文字幕還是改稿前的舊稿，很多句跟中文不是同一件事，也寫死了年份：對過之前開關先藏起來，改成 true 就回來 */
export const SUB_EN_READY: boolean = false
const PREF_SUB_EN = 'ci_sub_en'
const PREF_CINEMA = 'ci_cinema_lite'
const readPref = (k: string) => {
  try {
    return localStorage.getItem(k) === '1'
  } catch {
    return false
  }
}
const writePref = (k: string, v: boolean) => {
  try {
    localStorage.setItem(k, v ? '1' : '0')
  } catch {
    /* private mode */
  }
}

interface Engine {
  truth: Truth
  script: Record<string, ScriptLine>
  gs: GS
  gsRef: React.MutableRefObject<GS>
  patch: (p: Partial<GS> | ((g: GS) => Partial<GS>)) => void
  go: (phase: Phase) => void
  reset: () => void
  // dialogue
  line: ScriptLine | null
  transcript: ScriptLine[]
  say: (id: string, opts?: SayOpts) => Promise<void>
  /** 執行時加入台詞（帶玩家當下數字的句子）；同 id 後加的蓋掉先加的，不會蓋掉劇本檔裡的句子 */
  registerLines: (lines: ScriptLine[]) => void
  /** 只寫進對話紀錄、不上字幕：玩家從選項說出口的那句（選項只說一次） */
  logLine: (id: string) => void
  /** 目前這句已說完、等待玩家點擊或按 Space 繼續 */
  awaiting: boolean
  speaking: boolean
  skipLine: () => void
  autoPlay: boolean
  setAutoPlay: (v: boolean) => void
  /** 暫停自動播放（例如拿起照片細看時）：這段期間說完的句子停住等玩家；放開後若仍在自動播放就接著走。不改玩家的偏好設定。 */
  holdAuto: (v: boolean) => void
  subEn: boolean
  setSubEn: (v: boolean) => void
  logOpen: boolean
  setLogOpen: (v: boolean | ((x: boolean) => boolean)) => void
  replayLast: () => void
  stopDialogue: () => void
  // choice
  choice: Choice | null
  ask: (options: ChoiceOption[], prompt?: string) => Promise<string>
  clearChoice: () => void
  /** 立即清空畫面上殘留的台詞（例如入座時） */
  clearLine: () => void
  // 動態漫畫
  cinema: Cinema
  setCinema: (c: Cinema) => void
  comic: ComicState | null
  /** 左監視器（展開起點／縮回終點） */
  monitorRef: React.MutableRefObject<HTMLElement | null>
  openComic: (id: ComicSceneId, param?: string) => boolean
  comicStep: (n: number) => void
  /** 演出完畢：autoMs 有值則自動收回，否則等玩家點擊／Esc */
  endComic: (opts?: { autoMs?: number; fade?: boolean }) => Promise<void>
  dismissComic: (fade?: boolean) => void
  comicFade: boolean
  // ui
  activeChapter: 0 | 1 | 2 | 3 | 4 | 5 | 6
  noteOpen: boolean
  setNoteOpen: (v: boolean | ((x: boolean) => boolean)) => void
  notebookOpen: boolean
  setNotebookOpen: (v: boolean | ((x: boolean) => boolean)) => void
  notebookUnread: boolean
  markNotebookRead: () => void
  qa: boolean
}

export function chapterOfPhase(phase: Phase): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  if (phase === 'START') return 0
  if (phase.startsWith('CH2_')) return 2
  if (phase.startsWith('CH3_')) return 3
  if (phase.startsWith('CH4_')) return 4
  if (phase === 'CH5') return 5
  if (phase === 'CH6') return 6
  return 1
}

const EngineCtx = createContext<Engine | null>(null)

export function useEngine(): Engine {
  const e = useContext(EngineCtx)
  if (!e) throw new Error('EngineCtx missing')
  return e
}

/** 無音檔時依字數計算閱讀節拍（中文約 5.5 字/秒，最短 1.4s）。 */
export function readingMs(line: ScriptLine): number {
  const chars = [...line.zh.replace(/[，。、？！……—「」《》\s]/g, '')].length
  return Math.min(9000, Math.max(1400, 900 + chars * 185))
}

export function EngineProvider({ truth, scriptFile, children }: { truth: Truth; scriptFile: ScriptFile; children: ReactNode }) {
  const parent = useContext(EngineCtx)
  const script = useMemo(() => Object.fromEntries(scriptFile.lines.map((l) => [l.id, l])), [scriptFile])
  const [gs, setGs] = useState<GS>(() => initialGS())
  const gsRef = useRef(gs)
  const patch = useCallback((p: Partial<GS> | ((g: GS) => Partial<GS>)) => {
    const next = { ...gsRef.current, ...(typeof p === 'function' ? p(gsRef.current) : p) }
    gsRef.current = next
    setGs(next)
  }, [])

  const [line, setLine] = useState<ScriptLine | null>(null)
  const [transcript, setTranscript] = useState<ScriptLine[]>([])
  const finishRef = useRef<(() => void) | null>(null)
  const timerRef = useRef<number | null>(null)
  const [awaiting, setAwaiting] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [autoPlay, setAutoPlayState] = useState(() => readPref(PREF_AUTO))
  const autoRef = useRef(autoPlay)
  const [subEnPref, setSubEnState] = useState(() => readPref(PREF_SUB_EN))
  const subEn = SUB_EN_READY && subEnPref
  const [logOpen, setLogOpen] = useState(false)
  const setAutoPlay = useCallback((v: boolean) => {
    autoRef.current = v
    setAutoPlayState(v)
    writePref(PREF_AUTO, v)
    if (v && awaitingRef.current) finishRef.current?.()
  }, [])
  const setSubEn = useCallback((v: boolean) => {
    setSubEnState(v)
    writePref(PREF_SUB_EN, v)
  }, [])
  const holdRef = useRef(false)
  const awaitingRef = useRef(false)
  const holdAuto = useCallback((v: boolean) => {
    holdRef.current = v
    if (!v && autoRef.current && awaitingRef.current) finishRef.current?.()
  }, [])
  const setAwait = (v: boolean) => {
    awaitingRef.current = v
    setAwaiting(v)
  }

  const stopDialogue = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = null
    audio.stopVo()
    const f = finishRef.current
    finishRef.current = null
    f?.()
  }, [])

  const extraLines = useRef<Record<string, ScriptLine>>({})
  const registerLines = useCallback((lines: ScriptLine[]) => {
    lines.forEach((l) => (extraLines.current[l.id] = l))
  }, [])
  const say = useCallback(
    (id: string, opts?: SayOpts) => {
      const l = script[id] ?? extraLines.current[id]
      if (!l) return Promise.reject(new Error(`unknown line ${id}`))
      stopDialogue()
      setLine(l)
      setTranscript((t) => [...t.slice(-120), l])
      if (l.expression && l.speaker === 'OSCAR') patch({ expression: l.expression })
      const forced = !!opts?.auto
      const auto = forced || autoRef.current
      setSpeaking(true)
      setAwait(false)
      return new Promise<void>((resolve) => {
        let done = false
        const finish = () => {
          if (done) return
          done = true
          if (timerRef.current) window.clearTimeout(timerRef.current)
          timerRef.current = null
          if (finishRef.current === finish) finishRef.current = null
          setSpeaking(false)
          setAwait(false)
          resolve()
        }
        finishRef.current = finish
        const ms = readingMs(l)
        // 說完：自動播放 → 直接下一句；手動（預設）→ 停住等點擊／Space
        const spoken = () => {
          if (done) return
          setSpeaking(false)
          if (forced || (autoRef.current && !holdRef.current)) finish()
          else setAwait(true)
        }
        audio
          .playLine(l, ms)
          .then((h) => {
            if (done) {
              h?.stop()
              return
            }
            if (h) h.ended.then(() => window.setTimeout(spoken, 250))
            else timerRef.current = window.setTimeout(spoken, auto || autoRef.current ? ms : Math.min(ms, 1600))
          })
          .catch(() => {
            timerRef.current = window.setTimeout(spoken, ms)
          })
      })
    },
    [script, stopDialogue, patch],
  )

  // 換階段時，前一段「已說完、等點擊」的台詞不再有效：直接收掉，避免殘留的繼續提示
  useEffect(() => {
    if (awaitingRef.current) finishRef.current?.()
  }, [gs.phase])

  const skipLine = useCallback(() => {
    audio.stopVo()
    finishRef.current?.()
  }, [])

  const replayLast = useCallback(() => {
    const last = transcript[transcript.length - 1]
    if (last && !finishRef.current) void audio.playLine(last, readingMs(last))
  }, [transcript])

  const [choice, setChoice] = useState<Choice | null>(null)
  const ask = useCallback((options: ChoiceOption[], prompt?: string) => {
    return new Promise<string>((resolve) => {
      setChoice({
        prompt,
        options,
        resolve: (id) => {
          setChoice(null)
          audio.uiTick()
          resolve(id)
        },
      })
    })
  }, [])
  const clearChoice = useCallback(() => setChoice(null), [])

  const go = useCallback(
    (phase: Phase) => {
      setChoice(null)
      patch({ phase })
    },
    [patch],
  )

  const reset = useCallback(() => {
    stopDialogue()
    setChoice(null)
    comicRef.current = null
    setComic(null)
    setTranscript([])
    setLine(null)
    const tm = gsRef.current.timeMode
    gsRef.current = initialGS(tm)
    setGs(gsRef.current)
  }, [stopDialogue])

  const clearLine = useCallback(() => {
    stopDialogue()
    setLine(null)
  }, [stopDialogue])

  // ---------------------------------------------------------------- 動態漫畫
  const [cinema, setCinemaState] = useState<Cinema>(() => (readPref(PREF_CINEMA) ? 'lite' : 'full'))
  const cinemaRef = useRef(cinema)
  const setCinema = useCallback((c: Cinema) => {
    cinemaRef.current = c
    setCinemaState(c)
    writePref(PREF_CINEMA, c === 'lite')
  }, [])
  const [comic, setComic] = useState<ComicState | null>(null)
  const [comicFade, setComicFade] = useState(false)
  const comicRef = useRef<ComicState | null>(null)
  const comicWait = useRef<(() => void) | null>(null)
  const comicTimer = useRef<number | null>(null)
  const monitorRef = useRef<HTMLElement | null>(null)
  const comicKey = useRef(0)
  const setComicBoth = (c: ComicState | null) => {
    comicRef.current = c
    setComic(c)
  }
  const dismissComic = useCallback((fade = false) => {
    if (comicTimer.current) window.clearTimeout(comicTimer.current)
    comicTimer.current = null
    if (!comicRef.current) return
    setComicFade(fade)
    setComicBoth(null)
    const w = comicWait.current
    comicWait.current = null
    w?.()
  }, [])
  const openComic = useCallback((id: ComicSceneId, param?: string) => {
    if (cinemaRef.current === 'lite') return false
    comicKey.current += 1
    setComicFade(false)
    setComicBoth({ id, key: comicKey.current, step: 0, param, waiting: false })
    return true
  }, [])
  const comicStep = useCallback((n: number) => {
    const c = comicRef.current
    if (c) setComicBoth({ ...c, step: n })
  }, [])
  const endComic = useCallback(
    (opts?: { autoMs?: number; fade?: boolean }) => {
      const c = comicRef.current
      if (!c) return Promise.resolve()
      return new Promise<void>((resolve) => {
        comicWait.current = resolve
        if (opts?.autoMs !== undefined) comicTimer.current = window.setTimeout(() => dismissComic(!!opts.fade), opts.autoMs)
        else setComicBoth({ ...c, waiting: true })
      })
    },
    [dismissComic],
  )

  const [ownNoteOpen, setOwnNoteOpen] = useState(false)
  const [ownNotebookOpen, setOwnNotebookOpen] = useState(false)
  const [seenNbCh, setSeenNbCh] = useState(1)
  const ownChapter = chapterOfPhase(gs.phase)
  const activeChapter = parent ? parent.activeChapter : ownChapter
  const noteOpen = parent ? parent.noteOpen : ownNoteOpen
  const setNoteOpen = parent ? parent.setNoteOpen : setOwnNoteOpen
  const notebookOpen = parent ? parent.notebookOpen : ownNotebookOpen
  const setNotebookOpen = parent ? parent.setNotebookOpen : setOwnNotebookOpen
  const ownMarkRead = useCallback(() => {
    const cap = Math.min(chapterOfPhase(gsRef.current.phase), 5)
    setSeenNbCh((prev) => Math.max(prev, cap))
  }, [])
  const markNotebookRead = parent ? parent.markNotebookRead : ownMarkRead
  const notebookUnread = parent ? parent.notebookUnread : activeChapter >= 2 && Math.min(activeChapter, 5) > seenNbCh
  // 回到首頁時關閉便條與筆記本
  useEffect(() => {
    if (parent) return
    if (gs.phase === 'START') {
      setOwnNoteOpen(false)
      setOwnNotebookOpen(false)
      setSeenNbCh(1)
    }
  }, [gs.phase, parent])
  const qa = useMemo(() => new URLSearchParams(window.location.search).has('qa'), [])
  // QA 模式（?qa=1）：暴露除錯掛鉤；按 ] 跳過目前台詞（焦點在輸入框時不搶按鍵）
  useEffect(() => {
    if (!qa) return
    ;(window as unknown as { __ci: unknown }).__ci = { gs: () => gsRef.current, patch, skip: () => finishRef.current?.() }
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.key === ']') {
        audio.stopVo()
        finishRef.current?.()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [qa, patch])

  const logLine = useCallback(
    (id: string) => {
      const l = script[id] ?? extraLines.current[id]
      if (l) setTranscript((t) => [...t.slice(-120), l])
    },
    [script],
  )

  const value: Engine = {
    truth, script, gs, gsRef, patch, go, reset,
    line, transcript, say, awaiting, speaking, skipLine, replayLast, stopDialogue,
    autoPlay, setAutoPlay, holdAuto, subEn, setSubEn, logOpen, setLogOpen,
    choice, ask, clearChoice, clearLine,
    cinema, setCinema, comic, monitorRef, openComic, comicStep, endComic, dismissComic, comicFade,
    activeChapter, noteOpen, setNoteOpen, notebookOpen, setNotebookOpen, notebookUnread, markNotebookRead, qa, registerLines, logLine,
  }
  return <EngineCtx.Provider value={value}>{children}</EngineCtx.Provider>
}

// ---------------------------------------------------------------------------
// 可中止演出序列
// ---------------------------------------------------------------------------
export class Seq {
  aborted = false
  private timers = new Set<number>()
  private engine: Engine
  constructor(engine: Engine) {
    this.engine = engine
  }
  private check() {
    if (this.aborted) throw ABORT
  }
  async say(...ids: string[]) {
    for (const id of ids) {
      this.check()
      await this.engine.say(id)
      this.check()
    }
  }
  /** 不等玩家點擊的台詞（開機過場、6B 補救）。 */
  async sayAuto(...ids: string[]) {
    for (const id of ids) {
      this.check()
      await this.engine.say(id, { auto: true })
      this.check()
    }
  }
  /** 等待外部承諾（例如 R 任務解出）；序列中止時立即拋出。 */
  async until<T>(p: Promise<T>): Promise<T> {
    this.check()
    const r = await Promise.race([
      p,
      new Promise<T>((_, rej) => {
        const iv = window.setInterval(() => {
          if (this.aborted) {
            window.clearInterval(iv)
            rej(ABORT)
          }
        }, 100)
        this.timers.add(iv)
      }),
    ])
    this.check()
    return r
  }
  wait(ms: number) {
    this.check()
    return new Promise<void>((res, rej) => {
      const t = window.setTimeout(() => {
        this.timers.delete(t)
        if (this.aborted) rej(ABORT)
        else res()
      }, ms)
      this.timers.add(t)
    })
  }
  async ask(options: ChoiceOption[], prompt?: string) {
    this.check()
    const r = await Promise.race([
      this.engine.ask(options, prompt),
      new Promise<string>((_, rej) => {
        const iv = window.setInterval(() => {
          if (this.aborted) {
            window.clearInterval(iv)
            rej(ABORT)
          }
        }, 100)
        this.timers.add(iv)
      }),
    ])
    this.check()
    return r
  }
  /** 左監視器展開全螢幕動態漫畫（精簡模式不展開）；等展開動畫完成。 */
  async comic(id: ComicSceneId, param?: string) {
    this.check()
    if (this.engine.openComic(id, param)) {
      this.comicOpen = true
      await this.wait(560)
    }
  }
  /** 演出完畢：等玩家點擊／Esc 返回工作站（或 autoMs 自動收回）。 */
  async comicEnd(opts?: { autoMs?: number; fade?: boolean }) {
    this.check()
    if (!this.comicOpen) return
    this.comicOpen = false
    await this.until(this.engine.endComic(opts))
  }
  private comicOpen = false
  abort() {
    if (this.comicOpen) this.engine.dismissComic()
    this.aborted = true
    this.timers.forEach((t) => {
      window.clearTimeout(t)
      window.clearInterval(t)
    })
    this.timers.clear()
    this.engine.stopDialogue()
    this.engine.clearChoice()
  }
}

/** 在 phase 進入時執行一次演出腳本；離開（unmount / deps 變化）自動中止。 */
export function useSequence(fn: (s: Seq) => Promise<void>, deps: unknown[]) {
  const engine = useEngine()
  const engineRef = useRef(engine)
  engineRef.current = engine
  useEffect(() => {
    const s = new Seq(engineRef.current)
    fn(s).catch((e) => {
      if (e !== ABORT) console.warn('[sequence]', e)
    })
    return () => s.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
